"""Put the beats of a practice track on the band's real attacks.

strum_prep's tracker (librosa onset strength) hears an attack ~25 ms late (measured with the app's own guitar samples),
so its grid is late by that much. The detectors here are within ~2 ms.
  - a recording played to a click keeps its perfectly even grid; the whole grid moves
  - a band without a click: each beat with a clear attack goes to it, the rest lie between their neighbours

strum_prep does this by itself. For a track made before that:
    ~/.strum-prep/venv/bin/python refine_beats.py no_vocals.wav IN.sync.json OUT.sync.json
"""
import json, sys
import numpy as np


def attacks(y, sr, H=128, lo=60, hi=9000):
    """how strongly a note starts, at every moment; its local average; frames per second"""
    import librosa
    from scipy.ndimage import gaussian_filter1d
    M = librosa.feature.melspectrogram(y=y, sr=sr, n_fft=1024, hop_length=H, n_mels=48, fmin=lo, fmax=hi)
    d = librosa.power_to_db(M)
    e = np.maximum(0, d[:, 3:] - d[:, :-3]).mean(0)
    e = gaussian_filter1d(np.concatenate([[0, 0], e, [0]]), 1.0)
    return e, np.sqrt(gaussian_filter1d(e ** 2, sr / H * 2)) + 1e-9, sr / H


def rises(y, sr, h=88):
    """a second opinion: plain loudness jumps in the waveform"""
    from scipy.signal import butter, sosfiltfilt
    from scipy.ndimage import gaussian_filter1d
    z = sosfiltfilt(butter(4, 150, "hp", fs=sr, output="sos"), y)
    n = len(z) // h
    r = gaussian_filter1d(np.log(1e-5 + np.sqrt((z[:n * h].reshape(n, h) ** 2).mean(1))), 1.5)
    e = np.roll(np.maximum(0, np.concatenate([np.zeros(4), r[4:] - r[:-4]])), -2)
    return e, np.sqrt(gaussian_filter1d(e ** 2, sr / h * 2)) + 1e-9, sr / h


def hits(e, loc, fr, B, win):
    """offset of the strongest attack near each beat (seconds), and how clear it is"""
    off, clear = np.zeros(len(B)), np.zeros(len(B))
    for i, b in enumerate(B):
        a, z = int((b - win) * fr), int((b + win) * fr) + 1
        if a < 0 or z >= len(e):
            continue
        k = int(e[a:z].argmax())
        if 0 < k < z - a - 1:
            off[i], clear[i] = (a + k) / fr - b, e[a + k] / loc[a + k]
    return off, clear


def refine(y, sr, B, reach=0.035, agree=0.010):
    """(new beats, how much the whole grid moved, which beats sit on their own attack)"""
    B = np.asarray(B, dtype=float)
    A, R = attacks(y, sr), rises(y, sr)
    off, c = hits(*A, B, 0.055)
    if (c > 1.5).sum() < 12:                                    # too little to go by: leave the grid alone
        return B, 0.0, np.zeros(len(B), bool)
    lag = float(np.median(off[c > 1.5]))
    G = B + lag
    o1, c1 = hits(*A, G, reach)
    o2, c2 = hits(*R, G, reach)
    x, m = np.arange(len(B)), (o1 + o2) / 2
    ok = (c1 > 1.3) & (c2 > 1.3) & (abs(o1 - o2) < agree)       # both must hear the same attack
    if np.ptp(np.diff(B)) < 0.002:                              # one steady tempo (a click): stay even
        return G, lag, np.zeros(len(B), bool)
    for _ in range(3):                                          # far from its neighbours = another note, not the beat
        near = np.zeros(len(B))
        for i in x:
            w = ok & (abs(x - i) <= 4) & (x != i)
            near[i] = np.median(m[w]) if w.any() else 0
        ok &= abs(m - near) < 0.020
    if ok.sum() < 8:
        return G, lag, np.zeros(len(B), bool)
    return G + np.interp(x, x[ok], m[ok]), lag, ok


def place16(B, t):
    """recording seconds → the song's 16ths, the way the app does it (straight between beats)"""
    B, t = np.asarray(B, dtype=float), np.asarray(t, dtype=float)
    n = np.arange(len(B))
    q = np.where(t < B[0], (t - B[0]) / (B[1] - B[0]),
        np.where(t > B[-1], n[-1] + (t - B[-1]) / (B[-1] - B[-2]), np.interp(t, B, n)))
    return q * 4


def time_of(B, p):
    """and back: 16ths → recording seconds"""
    B, q = np.asarray(B, dtype=float), np.asarray(p, dtype=float) / 4
    n = np.arange(len(B))
    return np.where(q < 0, B[0] + q * (B[1] - B[0]),
           np.where(q > n[-1], B[-1] + (q - n[-1]) * (B[-1] - B[-2]), np.interp(q, n, B)))


def report(B, N, lag, ok):
    L = np.diff(N)
    how = f"{ok.mean() * 100:.0f}% of beats on their own attack" if ok.any() else "even grid kept"
    return (f"beats moved {abs(lag) * 1e3:.0f} ms {'earlier' if lag < 0 else 'later'}; {how}; "
            f"beat length {L.min() * 1e3:.0f}-{L.max() * 1e3:.0f} ms, biggest change beat to beat {abs(np.diff(L)).max() * 1e3:.0f} ms")


if __name__ == "__main__":
    import librosa
    y, sr = librosa.load(sys.argv[1], sr=44100)
    s = json.load(open(sys.argv[2]))
    B = np.array(s["beats"])
    N, lag, ok = refine(y, sr, B)
    s["voice"]["pts"] = [None if p is None else [round(float(place16(N, time_of(B, p[0]))), 2), p[1]] for p in s["voice"]["pts"]]
    s["beats"] = [round(float(b), 4) for b in N]
    json.dump(s, open(sys.argv[3], "w"), separators=(",", ":"))
    print(report(B, N, lag, ok))
