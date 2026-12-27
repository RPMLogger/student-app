"""strum-prep: make a practice track for Strum & Sing from a recording.

    strum-prep "Song.mp3" "Song.strumsing.json"

Writes a folder next to the song file, "<title> - practice track", with:
    <title> - band.m4a     the recording without the lead vocal
    <title> - vocal.m4a    the lead vocal alone
    <title>.sync.json      where every beat of the song falls in the recording
                           (it follows the band when they speed up or slow down),
                           plus the singer's pitch line for the roll
In Songs → Backing track → Load track…, pick all three files at once.
Everything runs on this Mac; nothing is uploaded.

How the beats are found:
  1. Demucs splits the lead vocal from the band.
  2. The band's 8th-note pulse is tracked through the whole recording.
  3. The song's chords are matched against the band's harmony: that puts
     bar 1 within one pulse.
  4. The written melody (dotPitch) is matched against the sung pitch, phrase
     by phrase; if every phrase agrees bar 1 is a pulse off, it's moved.
  5. The beats go onto the band's real attacks (refine_beats.py): the tracker
     above hears them ~25 ms late.
"""
import argparse, hashlib, json, os, re, subprocess, sys, time
import numpy as np

NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
LETTER = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
WORK = os.path.expanduser("~/.strum-prep/work")
SR, HOP = 22050, 256


def say(*a):
    print(*a, flush=True)


def note_midi(s):
    m = re.match(r"^([A-Ga-g])([#b]?)(-?\d)$", s.strip())
    if not m:
        return None
    v = LETTER[m.group(1).upper()] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)
    return v + 12 * (int(m.group(3)) + 1)


# ---------------------------------------------------------------- the song file
METER = re.compile(r"^([1-9])/4$")


def chord_cells(sec):
    t = (sec.get("chords") or "").strip()
    t = re.sub(r"^\|", "", t)
    t = re.sub(r"\|\s*$", "", t)
    return [] if t == "" else re.split(r"\||\n", t)


def read_song(song):
    """The app's timeline, in Python: which 16ths are played (short bars skip
    some), the chord on each, and the written melody, on 'live' 16th positions."""
    beats = int(song.get("beats", 4))
    spb = beats * 4
    live_chord, li_of, melody, sec_starts = [], {}, [], []
    g = 0
    cur = None
    for sec in song["sections"]:
        nb_bars = int(sec["nbars"])
        cells = chord_cells(sec)
        sec_starts.append((len(live_chord), sec.get("name", "")))
        base = g
        ends = []                                          # where each bar stops sounding (short bars stop early)
        for b in range(nb_bars):
            toks = (cells[b] if b < len(cells) else "").split()
            nb = min(int(toks[0][0]), beats) if toks and METER.match(toks[0]) else beats
            if toks and METER.match(toks[0]):
                toks = toks[1:]
            ends.append(nb * 4)
            at = {}
            n = len(toks)
            if n == 1:
                if toks[0] not in ("%", "."):
                    at[0] = toks[0]
            elif n == 2:
                if toks[0] != ".":
                    at[0] = toks[0]
                if toks[1] != ".":
                    at[(nb // 2) * 4] = toks[1]
            elif n > 2:
                per = 1 if n == nb * 4 else 2 if n == nb * 2 else 4
                for k, c in enumerate(toks):
                    if k * per < nb * 4 and c not in (".", "%"):
                        at[k * per] = c
            for x in range(spb):
                if x in at:
                    cur = at[x]
                li_of[g] = len(live_chord)
                if x < nb * 4:
                    live_chord.append(cur)
                g += 1
        # the written melody of this section
        dp, dl = sec.get("dotPitch") or {}, sec.get("dotLen") or {}
        dots = sorted(int(d) for d in (sec.get("dots") or []) if int(d) < nb_bars * spb)
        for k, p in enumerate(dots):
            txt = dp.get(str(p))
            gg = base + p
            if not txt or p % spb >= ends[p // spb]:      # no pitch, or in the silent end of a short bar
                continue
            nxt = li_of.get(base + dots[k + 1]) if k + 1 < len(dots) else None
            gap = (nxt - li_of[gg]) if nxt is not None else 8
            L = max(1, int(dl[str(p)]) if str(p) in dl else min(8, gap))
            parts, o = txt.split(), 0
            for j, part in enumerate(parts):
                nm, _, ln = part.partition(":")
                m = note_midi(nm)
                dur = max(1, L - o) if j == len(parts) - 1 else (int(ln) if ln else 1)
                if m is not None:
                    melody.append({"pos": li_of[gg] + o, "len": dur, "midi": m + int(song.get("melShift", 0) or 0)})
                o += dur
    return {"spb": spb, "beats": beats, "chord": live_chord, "melody": melody, "nlive": len(live_chord),
            "sections": sec_starts}


def chord_vec(c):
    if not c:
        return None
    m = re.match(r"^([A-G])([#b]?)(.*)$", c)
    if not m:
        return None
    r = (LETTER[m.group(1)] + (1 if m.group(2) == "#" else -1 if m.group(2) == "b" else 0)) % 12
    q = m.group(3).split("/")[0]
    ivs = [0, 3, 7] if q.startswith("m") and not q.startswith("maj") else [0, 4, 7]
    if q.startswith("sus2"): ivs = [0, 2, 7]
    if q.startswith("sus4") or q == "sus": ivs = [0, 5, 7]
    if "7" in q: ivs.append(11 if "maj" in q else 10)
    v = np.zeros(12)
    v[[(r + i) % 12 for i in ivs]] = 1
    v[r] += 0.5
    return v / np.linalg.norm(v)


# ---------------------------------------------------------------- the recording
def separate(audio):
    h = hashlib.sha1(open(audio, "rb").read()).hexdigest()[:12]
    out = os.path.join(WORK, h)
    name = os.path.splitext(os.path.basename(audio))[0]
    stems = os.path.join(out, "htdemucs", name)
    if not os.path.exists(os.path.join(stems, "vocals.wav")):
        say("· splitting the voice from the band (about a minute)…")
        subprocess.run([sys.executable, "-m", "demucs", "--two-stems", "vocals", "-n", "htdemucs",
                        "-o", out, audio], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        say("· voice and band already split (reusing)")
    return os.path.join(stems, "vocals.wav"), os.path.join(stems, "no_vocals.wav")


def steady_pulse(oenv, tempo, dur):
    """8th-note pulse times if the recording keeps ONE tempo from start to end (played to a click), else None.
    A beat tracker can slip where the band is thin (a quiet intro); a straight grid can't."""
    import librosa
    if dur < 45:
        return None
    t = librosa.times_like(oenv, sr=SR, hop_length=HOP)
    e = oenv / (oenv.max() + 1e-9)
    a, b = 0.05 * dur, 0.95 * dur

    def fit(bpm, lo, hi, n):                               # best place for a 16th grid at this tempo
        T = 60 / bpm / 4
        ph = np.arange(n) * T / n
        k = np.arange(int(lo / T), int(hi / T))
        v = np.interp(ph[:, None] + k * T, t, e).mean(1)
        return v.max(), ph[int(v.argmax())], T

    _, bpm = max((fit(x, a, b, 16)[0], x) for x in np.arange(tempo * 0.94, tempo * 1.06, 0.02))
    top, ph, T = fit(bpm, a, b, 32)
    drift = [((fit(bpm, lo, lo + 20, 32)[1] - ph) / T + 0.5) % 1 * T - 0.5 * T for lo in np.linspace(a, b - 20, 7)]
    if top / e.mean() < 1.7 or max(abs(d) for d in drift) > 0.015:
        return None
    ev = [np.interp(np.arange(ph + j * T, dur, 2 * T), t, e).mean() for j in (0, 1)]
    say(f"  (one steady tempo all the way: {bpm:.2f} BPM)")
    return np.arange(ph + int(np.argmax(ev)) * T, dur, 2 * T)


def band_pulse(band, tempo):
    """8th-note pulse times through the whole recording, following the band."""
    import librosa
    oenv = librosa.onset.onset_strength(y=band, sr=SR, hop_length=HOP)
    p = steady_pulse(oenv, tempo, len(band) / SR)
    if p is not None:
        return p, oenv, librosa.time_to_frames(p, sr=SR, hop_length=HOP)
    _, bf = librosa.beat.beat_track(onset_envelope=oenv, sr=SR, hop_length=HOP, start_bpm=2 * tempo, tightness=50)
    p = librosa.frames_to_time(bf, sr=SR, hop_length=HOP)
    want = 60.0 / (2 * tempo)
    r = np.median(np.diff(p)) / want
    if r > 1.6:                       # tracked quarter notes: put the 8ths in between
        mid = (p[:-1] + p[1:]) / 2
        p = np.sort(np.concatenate([p, mid]))
    elif r < 0.7:                     # tracked 16ths: keep every other one
        p = p[::2]
    return p, oenv, bf


def pitch_line(vocals):
    import librosa
    f0, voiced, _ = librosa.pyin(vocals, fmin=librosa.note_to_hz("C2"), fmax=librosa.note_to_hz("C6"),
                                 sr=SR, frame_length=2048, hop_length=HOP)
    rms = librosa.feature.rms(y=vocals, frame_length=2048, hop_length=HOP)[0]
    gate = rms > max(np.percentile(rms, 60) * 0.25, 1e-4)
    m = librosa.hz_to_midi(f0)
    m[~(voiced & gate)] = np.nan
    t = librosa.times_like(f0, sr=SR, hop_length=HOP)
    # pull lone octave jumps back to the line around them
    from scipy.ndimage import median_filter
    ok = ~np.isnan(m)
    if ok.sum() > 20:
        ref = median_filter(np.where(ok, m, np.nanmedian(m)), size=151)
        m[ok & (m - ref > 9)] -= 12
        m[ok & (m - ref < -9)] += 12
    return t, m


def main():
    ap = argparse.ArgumentParser(description="Make a Strum & Sing practice track (band, vocal, beat sync).")
    ap.add_argument("audio", help="the recording (mp3, m4a, wav…)")
    ap.add_argument("song", help="the song file exported from Strum & Sing (.strumsing.json)")
    ap.add_argument("--out", help="folder to write to (default: next to the song file)")
    a = ap.parse_args()
    import librosa
    t_start = time.time()

    song = json.load(open(a.song))
    if isinstance(song, list):
        song = song[0]
    S = read_song(song)
    title = song.get("title") or os.path.splitext(os.path.basename(a.song))[0]
    safe = re.sub(r'[/\\:*?"<>|]', "-", title).strip()
    out = a.out or os.path.join(os.path.dirname(os.path.abspath(a.song)), f"{safe} - practice track")
    os.makedirs(out, exist_ok=True)
    tempo = float(song.get("tempo") or 90)
    say(f"{title}: {S['nlive'] // S['spb']} bars, {len(S['melody'])} written melody notes")

    vpath, bpath = separate(a.audio)
    say("· tracking the band's beat…")
    band, _ = librosa.load(bpath, sr=SR, mono=True)
    pulse, oenv, bf = band_pulse(band, tempo)
    n8 = S["nlive"] // 2                                   # written 8ths

    def pulse_time(x):                                     # fractional pulse index → seconds (extends past both ends)
        x = np.asarray(x, dtype=float)
        lo_d = np.median(np.diff(pulse[:9])); hi_d = np.median(np.diff(pulse[-9:]))
        return np.where(x < 0, pulse[0] + x * lo_d,
               np.where(x > len(pulse) - 1, pulse[-1] + (x - len(pulse) + 1) * hi_d,
                        np.interp(x, np.arange(len(pulse)), pulse)))

    def time_pulse(t):
        t = np.asarray(t, dtype=float)
        lo_d = np.median(np.diff(pulse[:9])); hi_d = np.median(np.diff(pulse[-9:]))
        return np.where(t < pulse[0], (t - pulse[0]) / lo_d,
               np.where(t > pulse[-1], len(pulse) - 1 + (t - pulse[-1]) / hi_d,
                        np.interp(t, pulse, np.arange(len(pulse)))))

    # ---- bar 1 from the chords
    say("· matching the chords to the band…")
    chroma = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(band), sr=SR, hop_length=HOP)
    pc = librosa.util.sync(chroma, bf if len(bf) == len(pulse) else librosa.time_to_frames(pulse, sr=SR, hop_length=HOP),
                           aggregate=np.median)[:, :len(pulse)]
    pc = pc / (np.linalg.norm(pc, axis=0) + 1e-9)
    vecs = [chord_vec(S["chord"][min(2 * e, S["nlive"] - 1)]) for e in range(n8)]
    have = [e for e, v in enumerate(vecs) if v is not None]
    OFF, harmony = 0, None
    if have:
        V = np.array([vecs[e] for e in have]).T
        E = np.array(have)
        best = None
        for off in range(-n8 // 3, len(pulse) - n8 // 2):
            i = E + off
            ok = (i >= 0) & (i < pc.shape[1])
            if ok.sum() < 0.6 * len(E):
                continue
            sc = float(np.mean(np.sum(V[:, ok] * pc[:, i[ok]], axis=0)))
            if best is None or sc > best[0]:
                best = (sc, off)
        if best:
            harmony, OFF = best

    # ---- the singer
    say("· following the singer's pitch…")
    vox, _ = librosa.load(vpath, sr=SR, mono=True)
    ct, cm = pitch_line(vox)

    mel = S["melody"]
    phrases, cur = [], []
    for n in mel:
        if cur and n["pos"] - (cur[-1]["pos"] + cur[-1]["len"]) >= 4:
            phrases.append(cur); cur = []
        cur.append(n)
    if cur: phrases.append(cur)

    def match(ph, off):
        hit = tot = 0
        for n in ph:
            a_, b_ = pulse_time([n["pos"] / 2 + off, (n["pos"] + n["len"]) / 2 + off])
            sel = (ct >= a_) & (ct < b_)
            s = cm[sel]; s = s[~np.isnan(s)]
            tot += max(int(sel.sum()), 1)
            hit += int(np.sum(np.abs(((s - n["midi"]) + 6) % 12 - 6) < 0.6))
        return hit / max(tot, 1)

    melody_match = None
    if phrases:
        if harmony is None:                                # no chords: let the melody find bar 1 on its own
            sc = [(np.mean([match(ph, o) for ph in phrases]), o) for o in range(-8, len(pulse) - n8 // 2, 1)]
            OFF = max(sc)[1]
        steps = np.arange(-4, 4.01, 0.25)
        for _ in range(2):
            shifts, scores = [], []
            for ph in phrases:
                v = [match(ph, OFF + s) for s in steps]
                k = int(np.argmax(v))
                good = [s for s, x in zip(steps, v) if x >= v[k] - 0.03]
                shifts.append(min(good, key=abs)); scores.append(v[k])
            med = float(np.median(shifts))
            if abs(med) < 0.75:
                break
            OFF += int(round(med))
            say(f"  (the melody moves bar 1 by {int(round(med))} pulse)")
        melody_match = float(np.median(scores))

    # ---- beats: the time of every played beat (and the end of the last one)
    nbeats = S["nlive"] // 4
    beats = pulse_time(OFF + 2 * np.arange(nbeats + 1))
    from refine_beats import refine, place16, report
    fine, fsr = librosa.load(bpath, sr=44100, mono=True)
    was = beats
    beats, lag, own = refine(fine, fsr, was)
    say("  (" + report(was, beats, lag, own) + ")")
    ibi = np.diff(beats)
    local_bpm = 60 / np.convolve(ibi, np.ones(4) / 4, mode="valid") if len(ibi) > 4 else 60 / ibi

    # ---- the singer's line, on the song's own 16ths, in the written octave
    pos16 = place16(beats, ct)
    octv = 0
    if mel:
        diffs = []
        for n in mel:
            sel = (pos16 >= n["pos"]) & (pos16 < n["pos"] + n["len"]) & ~np.isnan(cm)
            if sel.sum() > 3:
                diffs.append(float(np.median(cm[sel])) - n["midi"])
        if diffs:
            octv = int(12 * round(np.median(diffs) / 12))
    pts, last_none = [], True
    for i in range(0, len(ct), 3):
        p, m = pos16[i], cm[i]
        if p < -8 or p > S["nlive"] + 8:
            continue
        if np.isnan(m):
            if not last_none: pts.append(None)
            last_none = True
            continue
        pts.append([round(float(p), 2), round(float(m - octv), 2)])
        last_none = False

    # ---- audio files the app can open
    say("· writing the band and vocal tracks…")
    band_name, vocal_name, sync_name = f"{safe} - band.m4a", f"{safe} - vocal.m4a", f"{safe}.sync.json"
    for src, dst in ((bpath, band_name), (vpath, vocal_name)):
        subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "192000", src, os.path.join(out, dst)], check=True)

    sync = {
        "format": "strumsing-sync", "version": 1,
        "song": {"id": song.get("id"), "title": title},
        "recording": os.path.basename(a.audio),
        "duration": round(len(band) / SR, 2),
        "band": band_name, "vocal": vocal_name,
        "beats": [round(float(b), 4) for b in beats],
        "voice": {"octave": octv, "pts": pts},
        "check": {"harmony": None if harmony is None else round(harmony, 3),
                  "melody": None if melody_match is None else round(melody_match, 3)},
    }
    with open(os.path.join(out, sync_name), "w") as f:
        json.dump(sync, f, separators=(",", ":"))

    mm = lambda s: f"{int(s // 60)}:{s % 60:04.1f}"
    say("")
    say(f"Done in {time.time() - t_start:.0f}s → {out}")
    first = (f"at {mm(beats[0])} in the recording" if beats[0] >= 0      # bar 1 can fall a hair before the recording starts
             else f"{-beats[0]:.1f} s before the recording starts")
    say(f"  bar 1 starts {first}; the last beat ends at {mm(beats[-1])}")
    say(f"  the band plays between {local_bpm.min():.0f} and {local_bpm.max():.0f} BPM (your song file says {tempo:g})")
    if harmony is not None: say(f"  chords match the band: {harmony * 100:.0f}%")
    if melody_match is not None: say(f"  written melody matches the singer: {melody_match * 100:.0f}% (scoops and slides keep this below 100)")
    if octv: say(f"  the singer is {abs(octv) // 12} octave{'s' if abs(octv) > 12 else ''} {'below' if octv < 0 else 'above'} the written notes")
    if beats[-1] > len(band) / SR + 2:
        say("  ! the song file is longer than the recording: check the sections match this version")
    say(f"Load these three in Songs → Backing track → Load track…:\n  {band_name}\n  {vocal_name}\n  {sync_name}")


if __name__ == "__main__":
    main()
