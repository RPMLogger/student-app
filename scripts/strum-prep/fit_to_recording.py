"""fit-to-recording: move a song's written melody to what the singer actually does.

    strum-prep/fit-to-recording "Song.strumsing.json" "Song - practice track" OUT.strumsing.json

The song file is the guide: it says which syllables there are, in order, with rough notes and rhythm
(read off sheet music). The practice track (from strum-prep) is the boss: for every syllable this
  1. moves its start to where the voice really comes in (a vocal onset within 3 sixteenths of the sheet),
  2. sets its length to how long the voice holds it (until the voice stops or the next syllable),
  3. sets its pitch (and each note of a slide) to the note sung, rounded to the key.
Where the recording can't tell (no onset near, too little voice), the sheet's value stays.
Run strum-prep again afterwards with the new file, so the sync file and the song agree.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np

LETTER = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
SEARCH = 3          # how far (16ths) a start may move
SR, HOP = 22050, 256


def midi(n):
    m = re.match(r"^([A-G])([#b]?)(-?\d)$", n)
    return LETTER[m[1]] + (1 if m[2] == "#" else -1 if m[2] == "b" else 0) + 12 * (int(m[3]) + 1)


def name(m, flats):
    return (FLATS if flats else NAMES)[m % 12] + str(m // 12 - 1)


def parse(txt):
    out = []
    for w in txt.split():
        n, _, ln = w.partition(":")
        out.append([midi(n), int(ln) if ln else None])
    return out


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    song_path, folder, out_path = sys.argv[1:]
    import librosa
    song = json.load(open(song_path))
    sync_path = next(os.path.join(folder, f) for f in os.listdir(folder) if f.endswith(".sync.json"))
    sy = json.load(open(sync_path))
    B = np.array(sy["beats"])
    spb = int(song.get("beats", 4)) * 4
    if any(re.match(r"^\s*\d/4", c) for s in song["sections"] for c in s["chords"].split("|")):
        sys.exit("Short bars (2/4 …) aren't handled yet.")

    # the voice: pitch line (16th positions, written octave) and where new sounds start
    pts = np.array([p for p in sy["voice"]["pts"] if p])
    P, M = pts[:, 0], pts[:, 1]
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, "v.wav")
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16", os.path.join(folder, sy["vocal"]), wav], check=True)
        y, _ = librosa.load(wav, sr=SR, mono=True)
    env = librosa.onset.onset_strength(y=y, sr=SR, hop_length=HOP)
    on_t = librosa.onset.onset_detect(onset_envelope=env, sr=SR, hop_length=HOP, units="time", delta=0.05)
    d0, d1 = B[1] - B[0], B[-1] - B[-2]
    def pos16(t):
        t = np.asarray(t, float)
        return 4 * np.where(t < B[0], (t - B[0]) / d0, np.where(t > B[-1], len(B) - 1 + (t - B[-1]) / d1,
                                                                 np.interp(t, B, np.arange(len(B)))))
    ons = pos16(on_t)
    # voice starts: sound after a gap of at least a 16th
    gaps = np.where(np.diff(P) > 1.0)[0]
    starts = np.concatenate([[P[0]], P[gaps + 1]])
    cands = np.sort(np.concatenate([ons, starts]))

    # the key from the song's chords' first chord is a guess; use the written notes instead: the 7 most used pitch classes
    allp = [m % 12 for s in song["sections"] for t in (s.get("dotPitch") or {}).values() for m, _ in parse(t)]
    key = set(pc for pc, _ in sorted(((pc, allp.count(pc)) for pc in set(allp)), key=lambda x: -x[1])[:7])
    flats = any("b" in t for s in song["sections"] for t in (s.get("dotPitch") or {}).values())

    def sung(a, b):
        sel = (P >= a) & (P < b)
        return M[sel] if sel.sum() >= 3 else None

    def snap(s, written):
        """The sheet's note stays unless the voice clearly sits on another note of the key (or the same note
        in another octave): a demo that's a little sharp or flat shouldn't turn into wrong notes."""
        for octv in (0, 12, -12):                     # same note, other octave (a falsetto line)
            if abs(s - (written + octv)) < 0.7:
                return written + octv
        r = min((k for k in range(int(s) - 2, int(s) + 3) if k % 12 in key), key=lambda k: abs(s - k))
        return r if abs(s - r) < 0.45 else written

    # every syllable in play order, on the song's own 16ths
    notes, off = [], 0
    for si, s in enumerate(song["sections"]):
        for p in sorted(int(d) for d in s["dots"]):
            txt = (s.get("dotPitch") or {}).get(str(p))
            notes.append({"si": si, "p": p, "g": off * spb + p, "len": int(s["dotLen"].get(str(p), 2)),
                          "segs": parse(txt) if txt else None})
        off += s["nbars"]

    report, prev = [], -99
    for i, n in enumerate(notes):
        g, L = n["g"], n["len"]
        nxt_guide = notes[i + 1]["g"] if i + 1 < len(notes) else g + L + 8
        # 1. start: the nearest new sound within reach that keeps the order
        c = cands[(cands >= g - SEARCH) & (cands <= g + SEARCH) & (cands > prev + 0.5)]
        new = g
        if len(c):
            new = int(round(c[np.argmin(np.abs(c - g))]))
            if new <= prev:
                new = prev + 1
        n["new"] = new
        prev = new
    for i, n in enumerate(notes):
        new, L = n["new"], n["len"]
        cap = notes[i + 1]["new"] if i + 1 < len(notes) else new + L + 8
        # 2. length: while the voice keeps going, up to the next syllable
        sel = (P >= new) & (P < cap)
        newL = max(1, min(L, cap - new))
        if sel.sum() >= 3:
            q = P[sel]
            brk = np.where(np.diff(q) > 1.0)[0]
            last = q[brk[0]] if len(brk) else q[-1]
            newL = int(max(1, min(cap - new, round(last - new + 0.5))))
            if newL < 2 and L >= 2 and cap - new >= 2:
                newL = 2
        # 3. pitch: each note of the syllable, over its share of the new length
        if n["segs"]:
            segs, o, outs = n["segs"], 0, []
            lens = [s[1] if s[1] else max(1, L - sum(x[1] for x in segs[:-1])) for s in segs]
            scale = newL / max(1, sum(lens))
            for j, (m, _) in enumerate(segs):
                a = new + o * scale
                b = new + (o + lens[j]) * scale
                o += lens[j]
                v = sung(a + (0.5 if j == 0 and b - a > 1.5 else 0), b)
                outs.append([snap(float(np.median(v)), m) if v is not None else m, lens[j]])
            # back to 16ths that add up to the new length; same notes next to each other become one
            merged = []
            for m, ln in outs:
                if merged and merged[-1][0] == m:
                    merged[-1][1] += ln
                else:
                    merged.append([m, ln])
            tot = sum(x[1] for x in merged)
            parts, acc = [], 0
            for j, (m, ln) in enumerate(merged):
                if j < len(merged) - 1:
                    k = max(1, int(round(ln * newL / tot)))
                    if acc + k >= newL:
                        merged = merged[:j + 1]; parts.append([m, None]); break
                    parts.append([m, k]); acc += k
                else:
                    parts.append([m, None])
            txt = " ".join(name(m, flats) + (f":{k}" if k else "") for m, k in parts)
        else:
            txt = None
        old_txt = " ".join(name(m, flats) + (f":{k}" if k else "") for m, k in n["segs"]) if n["segs"] else None
        report.append((n, new, newL, old_txt, txt))
        n["out"] = (new, newL, txt)

    # do no harm: a changed note must fit the voice at least as well as the sheet's did; else the sheet's comes back
    def expect(start, ln, txt):                       # (pos, midi) pairs the note claims, every quarter 16th
        if not txt: return {}
        segs, o, out = parse(txt), 0, {}
        for j, (m, k) in enumerate(segs):
            k = k if j < len(segs) - 1 else max(1, ln - o)
            for q in np.arange(start + o, start + o + k, 0.25): out[round(q * 4)] = m
            o += k
        return out
    def fit(claim, a, b):
        sel = (P >= a) & (P < b); hit = 0
        for p, m in zip(P[sel], M[sel]):
            w = claim.get(round(p * 4)) or claim.get(round(p * 4) - 1) or claim.get(round(p * 4) + 1)
            hit += w is not None and abs(m - w) < 0.75
        return hit
    kept = 0
    for i, n in enumerate(notes):
        if not n["segs"]: continue
        new, newL, txt = n["out"]
        old_txt = " ".join(name(m, flats) + (f":{k}" if k else "") for m, k in n["segs"])
        if (new, newL, txt) == (n["g"], n["len"], old_txt): continue
        a, b = min(n["g"], new), max(n["g"] + n["len"], new + newL)
        if fit(expect(new, newL, txt), a, b) < fit(expect(n["g"], n["len"], old_txt), a, b):
            prev_s = notes[i - 1]["out"][0] if i else -99
            nxt_s = notes[i + 1]["out"][0] if i + 1 < len(notes) else 10 ** 9
            if prev_s < n["g"] < nxt_s:
                n["out"] = (n["g"], min(n["len"], nxt_s - n["g"]), old_txt); kept += 1
                # and the previous note may not run into it
                if i and notes[i - 1]["out"][0] + notes[i - 1]["out"][1] > n["g"]:
                    ps, pl, pt = notes[i - 1]["out"]; notes[i - 1]["out"] = (ps, max(1, n["g"] - ps), pt)
    report = [(n, n["out"][0], n["out"][1], r[3], n["out"][2]) for n, r in zip(notes, report)]
    print(f"(sheet kept on {kept} notes where the change fit the voice worse)")

    # write the sections back (a start that moved into another section goes with it)
    offs, o = [], 0
    for s in song["sections"]:
        offs.append(o * spb); o += s["nbars"]
    for s in song["sections"]:
        s["dots"], s["dotLen"], s["dotPitch"] = [], {}, {}
    for n in notes:
        new, newL, txt = n["out"]
        si = max(k for k in range(len(offs)) if offs[k] <= new) if new >= 0 else 0
        s = song["sections"][si]
        p = new - offs[si]
        s["dots"].append(p); s["dotLen"][str(p)] = newL
        if txt: s["dotPitch"][str(p)] = txt
    for s in song["sections"]:
        s["dots"].sort()
    out = json.dumps(song, indent=1, ensure_ascii=False)
    out = re.sub(r'\[\s*([\d,\s]+?)\s*\]', lambda m: '[' + ', '.join(x.strip() for x in m.group(1).split(',')) + ']', out)
    open(out_path, "w").write(out + "\n")

    # what changed, per section
    print(f"{'section':13} {'notes':>5} {'moved':>5} {'pitch':>5} {'length':>6}")
    by = {}
    for n, new, newL, a, b in report:
        r = by.setdefault(n["si"], [0, 0, 0, 0, []])
        r[0] += 1; r[1] += new != n["g"]; r[2] += (a or "") != (b or ""); r[3] += newL != n["len"]
        if (a or "") != (b or "") or new != n["g"]:
            bar = (n["g"] - offs[n["si"]]) // spb + 1
            r[4].append(f"bar {bar} slot {(n['g'] - offs[n['si']]) % spb}: "
                        + (f"{new - n['g']:+d} 16ths " if new != n["g"] else "")
                        + (f"{a} → {b}" if (a or '') != (b or '') else ""))
    for si, s in enumerate(song["sections"]):
        r = by.get(si, [0, 0, 0, 0, []])
        print(f"{s['name']:13} {r[0]:5} {r[1]:5} {r[2]:5} {r[3]:6}")
    if "-v" in os.environ.get("FIT_VERBOSE", "-v"):
        for si, s in enumerate(song["sections"]):
            r = by.get(si)
            if r and r[4]:
                print(f"\n{s['name']}:\n  " + "\n  ".join(r[4]))


if __name__ == "__main__":
    main()
