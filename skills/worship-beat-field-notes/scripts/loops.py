#!/usr/bin/env python3
"""Rebuild the beats of a song whose drums are played-back loops (sampler, backing track, drum machine).

  repeat drums.wav --bpm 138                  played-back loop or live drummer?
  solve  drums.wav song.json layers/          recover each loop from all its repeats
         [--mix voice_free.wav]               ... and give it back the tone the separation took away
         [--leftover]                         ... and show what is still unexplained (= a loop you missed)
  pads   song.json layers/ pads/              add the loops back together, one pad per beat
  proof  song.json layers/ pads/              play the pads along the recording

`wb.py check pads/` and `wb.py pack ...` take over from there.
How to write song.json, with a full example: ../references/played-loops.md
"""
import argparse
import json
import os
from concurrent.futures import ThreadPoolExecutor
from functools import partial

import numpy as np
import soundfile as sf
from scipy import fft
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
EDGES = (0, 130, 320, 900, 2500, 6000, 22050)   # the loops are solved band by band
LEAD = 4096                                     # samples kept in front of bar 0
STEPS = 16                                      # steps in a bar, for the "moved by one step" control
SURE = 0.45                                     # a section is only moved on a match at least this strong

rfft, irfft = partial(fft.rfft, workers=3), partial(fft.irfft, workers=3)


# ------------------------------------------------------------------ helpers
def read(path, mono=False):
    x, rate = sf.read(path, dtype="float32", always_2d=True)
    if rate != SR:
        raise SystemExit(f"{path}: expected {SR} Hz, got {rate}")
    return x.mean(1) if mono else (np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2])


def bandpass(x, lo, hi, fs=SR):
    return sosfiltfilt(butter(4, [lo, hi], "band", fs=fs, output="sos"), x, axis=0).astype("f4")


def peak(c):
    """position and height of the top of a curve, read between samples"""
    i = int(np.argmax(c))
    if 0 < i < len(c) - 1:
        a, b, d = c[i - 1], c[i], c[i + 1]
        if a - 2 * b + d < 0:
            s = 0.5 * (a - d) / (a - 2 * b + d)
            return i + s, b - 0.25 * (a - d) * s
    return float(i), float(c[i])


def db(v):
    return 20 * np.log10(max(float(v), 1e-9))


# ------------------------------------------------------------------ repeat
def exact_bar(y, bar):
    """bar length in samples, from how the sound lines up with itself 1 to 32 bars later"""
    n = len(y)
    m = 1 << int(np.ceil(np.log2(2 * n)))
    same = np.fft.irfft(np.abs(np.fft.rfft(y, m)) ** 2, m)
    energy = np.concatenate([[0], np.cumsum(y.astype(float) ** 2)])
    num = den = 0.0
    for k in (1, 2, 3, 4, 6, 8, 12, 16, 24, 32):
        lag = k * bar
        if lag > 0.6 * n:
            break
        w = max(4, min(0.0008 * lag, bar / 64))
        i = np.arange(int(lag - w), int(lag + w) + 2)
        at, height = peak(same[i] / np.sqrt(energy[n - i] * (energy[n] - energy[i]) + 1e-12))
        g = max(height, 0) ** 2
        num += g * k * (i[0] + at)
        den += g * k * k
    return num / den


def compare_bars(y, bar, fs, lags, reach):
    """for every bar b and lag k: likeness of bars b and b+k, and ms off the exact clock"""
    m = max(4, int(reach * fs))
    n = int(bar)
    count = int((len(y) - 2 * m - n - 2) / bar)
    at = (m + np.arange(count) * bar).astype(int)
    seg = np.stack([y[i - m:i + n + m] for i in at])
    run = np.concatenate([np.zeros((count, 1)), np.cumsum(seg.astype(float) ** 2, 1)], 1)
    own = run[:, m + n] - run[:, m]
    loud = np.sqrt(own / n)
    on = loud > 0.05 * np.percentile(loud, 90)
    out = {}
    for k in lags:
        if k >= count:
            break
        a, b = seg[:-k, m:m + n], seg[k:]
        c = np.stack([np.einsum("ij,ij->i", a, b[:, s:s + n])
                      / np.sqrt(own[:-k] * (run[k:, s + n] - run[k:, s]) + 1e-12) for s in range(2 * m + 1)], 1)
        top = np.array([peak(v) for v in c])
        off = top[:, 0] - m + (at[k:] - at[:-k]) - k * bar
        out[k] = top[:, 1], off / fs * 1000, on[:-k] & on[k:]
    return out, on


def cmd_repeat(a):
    x = read(a.drums, mono=True)[int(a.start * SR):int(a.end * SR) if a.end else None]
    fs = SR / 11
    low = bandpass(resample_poly(x, 1, 11), 60, 400, fs)
    bar = exact_bar(low, fs * 60 * a.beats / a.bpm)
    fb = SR / 3
    bright = bandpass(resample_poly(x, 1, 3), 1500, 6000, fb)
    tops, on = compare_bars(bright, bar * 11 / 3, fb, range(1, a.lags + 1), 0.0007)
    # the bright hits place the clock ten times finer: what is left of the tempo error grows with the distance k
    pairs = [(v / k, k) for k, (r, off, ok) in tops.items() for v in off[ok & (r >= 0.2)]]
    slip = 0.0
    if len(pairs) > 20:
        pairs = np.array(sorted(pairs))
        slip = pairs[np.searchsorted(pairs[:, 1].cumsum(), pairs[:, 1].sum() / 2), 0]
    exact = 60 * a.beats / (bar / fs + slip / 1000)
    times, share = np.zeros(len(on), int), {}
    for k, (r, off, ok) in tops.items():
        same = ok & (r >= 0.2) & (np.abs(off - k * slip) <= 0.1)       # the same sound, within a tenth of a millisecond
        times[:-k] += same
        times[k:] += same
        share[k] = 100 * same.sum() / max(ok.sum(), 1)
    lo, mid, hi = np.percentile(times[on], [25, 50, 75])
    print(f"exact tempo {exact:.4f} BPM | {len(on)} bars, {on.sum()} with drums")
    print(f"exact repeats of a bar within {a.lags} bars: {mid:.0f} (middle half of the bars: {lo:.0f} to {hi:.0f}); bars with none: {100 * (times[on] == 0).mean():.0f} %")
    print("share of bars that come back exactly, k bars later (the first high k is the loop length):")
    print("   k " + "".join(f"{k:4d}" for k in list(share)[:16]))
    print("   % " + "".join(f"{share[k]:4.0f}" for k in list(share)[:16]))
    print("PLAYED-BACK LOOPS: rebuild each beat from all its repeats (solve)" if mid >= 3 else
          "LIVE DRUMMER, or only a few copies: cut the best single takes (wb.py)")


# ------------------------------------------------------------------ the song map
def read_song(path):
    with open(path) as f:
        song = json.load(f)
    song.setdefault("beats", 4)
    song.setdefault("exact_bpm", song["bpm"])
    song["bar"] = round(SR * 60 * song["beats"] / song["bpm"])
    names = list(song["loops"])
    first = dict(zip(names, np.cumsum([0] + [song["loops"][n] for n in names])))
    bars, seen = [], set()
    for run, s in enumerate(song["sections"]):
        a, z = s["bars"]
        for i, b in enumerate(range(a, z + 1)):
            if b in seen:
                raise SystemExit(f"bar {b} is in two sections")
            seen.add(b)
            plays = {n: (v[i] - 1 if isinstance(v, list) else (v - 1 + i) % song["loops"][n]) for n, v in s["plays"].items()}
            bars.append(dict(bar=b, run=run, section=s["name"], plays=plays))
    song["names"], song["first"], song["rows"] = names, first, bars
    song["parts"] = list(dict.fromkeys(r["section"] for r in bars))
    return song


def tables(song):
    """column of each loop bar per song bar (-1 = silent), and the section number of each bar"""
    col = np.full((len(song["rows"]), len(song["names"])), -1)
    for i, r in enumerate(song["rows"]):
        for n, j in r["plays"].items():
            col[i, song["names"].index(n)] = song["first"][n] + j
    return col, np.array([song["parts"].index(r["section"]) for r in song["rows"]])


def loudness(Y, col, part):
    """how loud each section is, read from the loop that plays in most bars. 1 = the longest section"""
    main = int(np.argmax((col >= 0).sum(0)))
    here = np.flatnonzero(col[:, main] >= 0)
    power = np.einsum("ij,ij->i", Y, Y)
    out = np.zeros(part.max() + 1)
    for s in range(len(out)):
        i = np.flatnonzero(part == s)
        i = np.intersect1d(i, here) if np.intersect1d(i, here).size else here[np.abs(here - i.mean()).argsort()[:4]]   # silent here: ask the nearest bars
        out[s] = np.sqrt(np.median(power[i]))
    return out / out[np.bincount(part[here], minlength=len(out)).argmax()]


# ------------------------------------------------------------------ solve
def on_grid(path, song):
    """stretch by a few millionths so that a bar is a whole number of samples; bar 0 then starts at LEAD"""
    import soxr
    x = read(path)
    a = int(round(song["start"] * SR)) - LEAD
    x = x[a:] if a >= 0 else np.vstack([np.zeros((-a, 2), "f4"), x])
    exact = SR * 60 * song["beats"] / song["exact_bpm"]
    return x if abs(exact - song["bar"]) < 1e-6 else soxr.resample(x, exact, song["bar"], quality="HQ")


def take_bars(y, song, shift):
    """cut every bar at a position that may fall between two samples -> bars x (left + right)"""
    n, m = song["bar"], 64
    f = fft.rfftfreq(n + 2 * m)[:, None]
    out = np.empty((len(song["rows"]), 2 * n), "f4")
    for i, r in enumerate(song["rows"]):
        p = LEAD + r["bar"] * n + shift[i]
        j = int(np.floor(p))
        s = y[j - m:j + n + m]
        s = np.vstack([s, np.zeros((n + 2 * m - len(s), 2), "f4")])
        out[i] = irfft(rfft(s, axis=0) * np.exp(2j * np.pi * f * (p - j)), n + 2 * m, axis=0)[m:m + n].T.reshape(-1)
    return out


def crossover(n, k):
    """smooth band filter number k; all of them together add up to exactly 1"""
    f = np.maximum(fft.rfftfreq(n, 1 / SR), 1e-3)
    q = np.log(1.12)
    up = lambda e: np.clip((np.log(f / e) / q + 1) / 2, 0, 1) if e else np.ones(len(f))
    return up(EDGES[k]) - (up(EDGES[k + 1]) if k < len(EDGES) - 2 else 0)


def one_band(Y, col, part, level, rounds=14, pull=0.1):
    """weighted least squares: the loops, then their level in each section, in turns. Noisy bars count less.
    `pull` holds a loop near the section's own loudness; without it a loop that is almost silent in this band drifts off"""
    n, count = col.shape
    size, parts = col.max() + 1, part.max() + 1
    energy = np.einsum("ij,ij->i", Y, Y).astype(float)
    gain, weight, noise = np.tile(level[:, None], (1, count)), np.ones(n), np.zeros(n)
    for _ in range(rounds):
        D = np.zeros((n, size))
        for i in range(n):
            for c in range(count):
                if col[i, c] >= 0:
                    D[i, col[i, c]] = gain[part[i], c]
        DW = (D * weight[:, None]).T
        solver = np.linalg.solve(DW @ D + 1e-3 * np.eye(size), DW).astype("f4")
        T = solver @ Y
        TT, YT = (T @ T.T).astype(float), (Y @ T.T).astype(float)
        for s in range(parts):
            rows = np.flatnonzero(part == s)
            live = [c for c in range(count) if (col[rows, c] >= 0).any()]
            M, h = np.zeros((len(live),) * 2), np.zeros(len(live))
            for i in rows:
                for u, c in enumerate(live):
                    if col[i, c] < 0:
                        continue
                    h[u] += weight[i] * YT[i, col[i, c]]
                    for v, e in enumerate(live):
                        if col[i, e] >= 0:
                            M[u, v] += weight[i] * TT[col[i, c], col[i, e]]
            own = np.diag(M) + 1e-12
            gain[s, live] = np.clip(np.linalg.solve(M + pull * np.diag(own), h + pull * own * level[s]), 0, 6)
            for i in rows:
                c = [c for c in live if col[i, c] >= 0]
                k, w = col[i, c], gain[s, c]
                noise[i] = max(energy[i] - 2 * w @ YT[i, k] + w @ TT[np.ix_(k, k)] @ w, 1e-9 * energy[i] + 1e-12)
        weight = 1 / np.maximum(noise, 0.3 * np.median(noise))
        weight /= weight.mean()
    return T, gain, noise / np.maximum(energy, 1e-12), solver


def model(T, gain, col, part):
    M = np.zeros((len(col), T.shape[1]), "f4")
    for i in range(len(col)):
        for c in np.flatnonzero(col[i] >= 0):
            M[i] += (gain[part[i], c] * T[col[i, c]]).astype("f4")
    return M


def drift(b, off, runs, ok):
    """samples per bar that the clock is off, seen inside the sections, so that a section started late cannot tilt it"""
    x, z = b.copy(), off.copy()
    for k in np.unique(runs[ok]):
        i = (runs == k) & ok
        x[runs == k] -= b[i].mean()
        z[runs == k] -= np.median(off[i])
    slope, use = 0.0, ok
    for _ in range(4):
        slope = (x[use] @ z[use]) / max(x[use] @ x[use], 1e-9)
        rest = np.abs(z - slope * x)
        use = ok & (rest <= max(3 * np.median(rest[ok]), 0.3))
    return slope


def common_clock(b, off, runs, ok):
    """the straight line that most bars share"""
    slope = drift(b, off, runs, ok)
    rest = off - slope * b
    start = np.median(rest[ok])
    near = ok & (np.abs(rest - start) <= max(3 * np.median(np.abs(rest[ok] - start)), 0.5))
    if near.sum() >= 8 and np.ptp(b[near]) > 16:        # enough bars on one clock: the long line is the sharper one
        slope, start = np.polyfit(b[near], off[near], 1)
    return slope * b + start


def line_up(y, song, col, part, level):
    """exact position of every section: compare it with the loops as heard in the sections that are already in place.
    One after the other - two sections that both move to meet each other never settle.
    Every loop counts at the section's own loudness, and on a weak match a section stays on the common clock"""
    rows, n = song["rows"], song["bar"]
    b = np.array([r["bar"] for r in rows], float)
    runs = np.array([r["run"] for r in rows])
    bars = np.bincount(runs)
    D = np.zeros((len(rows), col.max() + 1), "f4")
    for i in range(len(rows)):
        D[i, col[i][col[i] >= 0]] = level[part[i]]
    uses = np.array([(D[runs == k] > 0).sum(0) for k in range(len(bars))])
    share = lambda k, others: uses[k][uses[others].any(0)].sum() / uses[k].sum()     # how much of section k do the others know?
    shift, sure, family = np.zeros(len(rows)), np.zeros(len(bars)), np.arange(len(bars))
    f = fft.rfftfreq(n, 1 / SR)
    for turn_no, (lo, hi, reach) in enumerate(((150, 1000, 110), (600, 3000, 110), (1500, 7000, 8), (1500, 7000, 4))):
        keep = (f >= lo) & (f < hi)
        turn = 2j * np.pi * np.tile(f[keep], 2) / SR
        look = np.exp(turn[:, None] * np.arange(-reach, reach + 1)).astype("c8")
        F = rfft(take_bars(y, song, shift).reshape(-1, 2, n))[:, :, keep].reshape(len(rows), -1)
        loud = (np.abs(F) ** 2).sum(1)
        off, ok = np.zeros(len(rows)), np.zeros(len(rows), bool)

        def place(k, others):
            """move section k to where it fits the others best; False when the match is weak"""
            out, rest = runs == k, others[runs]
            known = D[rest].any(0)
            A, want = D[rest][:, known], D[out][:, known]
            M = want @ (np.linalg.solve(A.T @ A + 1e-3 * np.eye(A.shape[1]), A.T).astype("f4") @ F[rest])
            c = np.real((F[out] * np.conj(M)) @ look)
            size = np.maximum(np.sqrt(loud[out] * (np.abs(M) ** 2).sum(1)), 1e-12)
            at, top = peak(c.sum(0))
            if top / size.sum() < SURE or abs(at - reach) > reach - 1:
                return False
            sure[k] = max(sure[k], top / size.sum())
            each = np.array([peak(v) for v in c])
            off[out], ok[out] = each[:, 0] - at, each[:, 1] / size > SURE
            shift[out] += at - reach
            F[out] *= np.exp(turn * (at - reach)).astype("c8")
            return True

        if turn_no == 0:                # build it up from the longest section
            placed, tried = np.zeros(len(bars), bool), np.zeros(len(bars))
            while not placed.all():
                left = [k for k in np.flatnonzero(~placed) if share(k, placed) > tried[k]]
                if not left:            # nothing (new) to compare with: the longest one left stays where it is and starts a family
                    placed[max(np.flatnonzero(~placed), key=lambda k: bars[k])] = True
                    continue
                k = max(left, key=lambda k: (share(k, placed), bars[k]))
                tried[k] = share(k, placed)
                if place(k, placed):
                    family[k] = family[max(np.flatnonzero(placed), key=lambda j: np.minimum(uses[k], uses[j]).sum())]
                    placed[k] = True
        else:
            for k in np.argsort(-bars):
                others = np.arange(len(bars)) != k
                if share(k, others) > 0:
                    place(k, others)
        if ok.sum() >= 8:
            slope = drift(b, off, runs, ok)
            for k in range(len(bars)):
                shift[runs == k] += slope * (b[runs == k] - b[runs == k].mean())
    sure[bars.argmax()] = 1
    main = family[runs] == bars.argmax()
    line = common_clock(b, shift, runs, main & (sure[runs] > SURE))
    for k in set(family) - {bars.argmax()}:         # loops the main family never plays: most of their bars are on the same clock
        i = family[runs] == k
        shift[i] -= np.median((shift - line)[i])
    late = np.array([np.mean((shift - line)[runs == k]) for k in range(len(bars))])
    late[np.abs(late) < 0.0001 * SR] = 0            # under 0.1 ms is measuring error: the clock itself is exact
    strong = np.flatnonzero(sure > SURE)
    for k in np.flatnonzero(sure <= SURE):          # too short or too buried to tell: do as the neighbours do, if they agree
        near = [late[j[0]] for j in (strong[strong < k][::-1], strong[strong > k]) if len(j)]
        late[k] = np.mean(near) if np.ptp(near) < 0.0002 * SR else 0
    return line + late[runs], line


def cmd_solve(a):
    song = read_song(a.song)
    col, part = tables(song)
    n, names, bands = song["bar"], song["names"], range(len(EDGES) - 1)
    os.makedirs(a.out, exist_ok=True)
    y = on_grid(a.drums, song)
    split = lambda F, k: irfft(F * crossover(n, k), n).astype("f4").reshape(-1, 2 * n)
    spectra = lambda x, shift: rfft(take_bars(x, song, shift).reshape(-1, 2, n))
    F = spectra(y, np.zeros(len(col)))
    power = (np.abs(F) ** 2).sum((0, 1))
    level = loudness(split(F, int(np.argmax([(power * crossover(n, k) ** 2).sum() for k in bands]))), col, part)
    shift, line = line_up(y, song, col, part, level)
    F = spectra(y, shift)
    first = [i for i, r in enumerate(song["rows"]) if i == 0 or r["run"] != song["rows"][i - 1]["run"]]
    per_bar = (line[-1] - line[0]) / max(song["rows"][-1]["bar"] - song["rows"][0]["bar"], 1)
    print(f"the clock really runs at {song['exact_bpm'] * n / (n + per_bar):.4f} BPM")
    print("section, how late it was started, loudness:")
    print("  " + " | ".join(f"{song['rows'][i]['section']} {(shift[i] - line[i]) / SR * 1000:+.2f} ms {db(level[part[i]]):+.1f} dB" for i in first))
    size = col.max() + 1
    heard = np.bincount(col[col >= 0], minlength=size)
    print("times each loop bar is heard: " + "  ".join(f"{m} {heard[song['first'][m]:song['first'][m] + song['loops'][m]].tolist()}" for m in names))
    if heard.min() < 6:
        print("  under 6 the voice and keys do not cancel well: listen to those bars, or leave them out")
    Fm = spectra(on_grid(a.mix, song), shift) if a.mix else None
    def work(k):
        Y, tone, left = split(F, k), 1.0, 0
        T, gain, noise, solver = one_band(Y, col, part, level)
        if a.mix:       # the same average over the voice-free mix has the true tone of the drums
            V = solver @ split(Fm, k)
            tone = np.clip((heard[:, None] * V * T).sum() / max((heard[:, None] * T ** 2).sum(), 1e-12), 0.9, 1.6)
        if a.leftover and 250 <= EDGES[k] < 6000:
            R = Y - model(T, gain, col, part)
            R /= np.sqrt((R ** 2).sum(1, keepdims=True)) + 1e-9
            left = (R @ R.T) / 3
        return T.reshape(size, 2, n), gain, [1 - noise[part == s].mean() for s in range(len(level))], tone, left

    with ThreadPoolExecutor(3) as pool:
        done = list(pool.map(work, bands))
    save, tone, left = {}, np.array([d[3] for d in done]), sum(d[4] for d in done)
    print("share of the drum track the loops explain, per section:")
    print(" " * 17 + " ".join(f"{s[:9]:>9s}" for s in song["parts"]) + ("     tone" if a.mix else ""))
    for k, d in enumerate(done):
        save[f"T{k}"], save[f"G{k}"] = d[0], d[1]
        print(f"  {EDGES[k]:5d}-{EDGES[k + 1]:5d} Hz " + " ".join(f"{100 * v:8.0f}%" for v in d[2]) + (f"  {db(d[3]):+.1f} dB" if a.mix else ""))
    np.savez(os.path.join(a.out, "layers.npz"), shift=shift, tone=tone, level=level, **save)
    sf.write(os.path.join(a.out, "on_grid.flac"), np.clip(y, -1, 1), SR, subtype="PCM_24")
    for c, m in enumerate(names):       # each loop on its own, every bar as loud as where it is heard most
        z = []
        for j in range(song["first"][m], song["first"][m] + song["loops"][m]):
            s = np.bincount(part[col[:, c] == j], minlength=len(level)).argmax()
            z.append(sum(save[f"T{k}"][j] * save[f"G{k}"][s, c] * tone[k] for k in bands) / level[s])
        sf.write(os.path.join(a.out, f"loop_{m}.wav"), np.concatenate(z, 1).T, SR, subtype="FLOAT")
    if a.leftover:
        show_leftover(song, left)


def show_leftover(song, left):
    """do bars still share a sound that the map does not have? Then the distance between them is the length of the missing loop"""
    bars = np.array([r["bar"] for r in song["rows"]])
    runs = np.array([r["run"] for r in song["rows"]])
    apart = np.where(runs[:, None] == runs[None], bars[None] - bars[:, None], 0)
    lags = [k for k in range(1, 33) if (apart == k).sum() >= 4]
    share = np.array([left[apart == k].mean() for k in lags])
    print("\nleftover: how much bars that are k apart still share, after everything in the map is taken away")
    print("   k " + "".join(f"{k:4d}" for k in lags) + "\n   % " + "".join(f"{100 * v:4.0f}" for v in share))
    if not len(lags) or share.max() < 0.06:
        print("nothing left that repeats: the map is complete")
        return
    k = lags[int(np.flatnonzero(share >= 0.8 * share.max())[0])]
    each = {}
    for i, j in np.argwhere(apart == k):
        each.setdefault(song["rows"][i]["section"], []).append(left[i, j])
    best = sorted(((np.mean(v), s) for s, v in each.items() if len(v) > 1), reverse=True)[:4]
    print(f"A LOOP OF {k} BAR{'S' * (k > 1)} IS MISSING, OR PLAYS WHERE THE MAP DOES NOT SAY SO. Strongest in: " + ", ".join(f"{s} ({100 * v:.0f}%)" for v, s in best))


# ------------------------------------------------------------------ pads
def cmd_pads(a):
    song = read_song(a.song)
    with np.load(os.path.join(a.layers, "layers.npz")) as f:
        data = {k: f[k] for k in f.files}
    col, part = tables(song)
    n, names, bands = song["bar"], song["names"], range(len(EDGES) - 1)
    level = dict(zip(song["parts"], data["level"]))
    y = read(os.path.join(a.layers, "on_grid.flac"))
    made = {}
    for num, p in sorted(song["pads"].items(), key=lambda v: int(v[0])):
        if "raw" in p:                          # heard only once: a plain cut, on the same clock and at the same level
            b0, b1 = p["raw"]
            z = y[LEAD + b0 * n:LEAD + (b1 + 1) * n].astype("f8") / level[p["section"]]
            z = np.vstack([z, np.zeros(((b1 + 1 - b0) * n - len(z), 2))])
            src = b0
        else:
            s = song["parts"].index(p["section"])
            r = next(r for r in song["rows"] if r["section"] == p["section"])
            z = np.zeros((p["bars"] * n, 2))
            for name, j0 in r["plays"].items():
                c = names.index(name)
                for i in range(p["bars"]):
                    j = song["first"][name] + (j0 + i) % song["loops"][name]
                    if not (col[part == s] == j).any():
                        print(f"  note: pad {num} uses bar {j - song['first'][name] + 1} of '{name}', which is never heard in {p['section']}")
                    z[i * n:(i + 1) * n] += sum(data[f"T{k}"][j] * data[f"G{k}"][s, c] * data["tone"][k] for k in bands).T
            z /= level[p["section"]]
            src = r["bar"]
        made[num] = z, p, src
    # one common cut for every pad, in the quietest spot just before beat 1
    fade = int(0.0008 * SR)
    spots = np.arange(int(-0.026 * SR), int(0.004 * SR))
    loops = [z for z, p, _ in made.values() if p.get("mode", "Loop") == "Loop"] or [z for z, _, _ in made.values()]
    worst = np.max([[np.abs(np.take(z, np.arange(c - fade, c + fade), axis=0, mode="wrap")).max() / np.abs(z).max() for c in spots] for z in loops], 0)
    good = np.flatnonzero(worst <= 1.25 * worst.min())
    pick = good[np.abs(spots[good]).argmin()]       # of the quietest spots, the one closest to the beat
    cut = int(spots[pick])
    print(f"every pad is cut {-cut / SR * 1000:.2f} ms before the bar line; loudest sound at any loop point: {100 * worst[pick]:.1f}% of the peak")
    total = 10 ** (-1 / 20) / max(np.abs(z).max() for z, _, _ in made.values())
    edge = (0.5 - 0.5 * np.cos(np.pi * np.arange(fade) / (fade - 1)))[:, None]
    os.makedirs(a.out, exist_ok=True)
    meta = {}
    for num, (z, p, src) in made.items():
        z = np.roll(z, -cut, axis=0) * total
        if p.get("mode", "Loop") != "Loop":     # nothing of the wrapped-round start may sound at the end
            tail = int(0.004 * SR)
            z[-tail:] *= np.linspace(1, 0, tail)[:, None]
        z[:fade] *= edge
        z[-fade:] *= edge[::-1]
        sf.write(os.path.join(a.out, f"{int(num):02d}.wav"), np.clip(z, -1, 1).astype("f4"), SR, subtype="PCM_16")
        t = song["start"] + src * SR * 60 * song["beats"] / song["exact_bpm"] / SR + song.get("zero", 0)
        bars = len(z) // n
        meta[num] = dict(file=f"{int(num):02d}.wav", bar=src, bars=bars, beats=bars * song["beats"], mode=p.get("mode", "Loop"), role=p.get("role", "BEAT"), label=p.get("label", ""),
                         src_start=t, src_tc=f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}", frames=len(z), dur=len(z) / SR, stretch_pct=0.0, offset_ms=cut / SR * 1000)
        print(f"  {int(num):02d}  {bars} bars  {meta[num]['mode']:8s}  level {db(np.sqrt((z ** 2).mean())):6.1f} dB  {meta[num]['src_tc']}  {meta[num]['label']}")
    with open(os.path.join(a.out, "meta.json"), "w") as f:
        json.dump(dict(bpm=song["bpm"], bpb=song["beats"], bar=n / SR, gain=float(total), pads=meta), f, indent=1)


# ------------------------------------------------------------------ proof
def cmd_proof(a):
    song = read_song(a.song)
    n = song["bar"]
    y = read(os.path.join(a.layers, "on_grid.flac"), mono=True)
    shift = np.load(os.path.join(a.layers, "layers.npz"))["shift"]
    with open(os.path.join(a.pads, "meta.json")) as f:
        meta = json.load(f)["pads"]
    bands = ((40, 400), (900, 6000))
    song_in = [bandpass(y, *b) for b in bands]
    like = lambda u, v: float(u @ v / np.sqrt((u @ u) * (v @ v) + 1e-12))
    pads = {num: [bandpass(np.tile(read(os.path.join(a.pads, m["file"]), mono=True), 3), *b) for b in bands] for num, m in meta.items()}
    loud = [max(float(z[k].std()) for z in pads.values()) for k in range(len(bands))]
    weak = 0
    print("likeness of each pad to the recording. In brackets: the same pad moved by one step, which must be far lower")
    for num, m in meta.items():
        p, cut, size = song["pads"][num], int(round(m["offset_ms"] / 1000 * SR)), m["frames"]
        if "raw" in p:
            where = [(b, b - p["raw"][0], 0.0) for b in range(p["raw"][0], p["raw"][1] + 1)]
        else:
            r0 = next(r for r in song["rows"] if r["section"] == p["section"])["plays"]
            at = [{k: (j + i) % song["loops"][k] for k, j in r0.items()} for i in range(m["bars"])]
            where = [(r["bar"], at.index(r["plays"]), shift[i]) for i, r in enumerate(song["rows"]) if r["plays"] in at]
        say, bars = [], m["bars"]
        for k, name in enumerate(("low", "bright")):
            z = pads[num][k][size:2 * size]
            turn = np.zeros((len(where), bars))
            moved = []
            for w, (b, i, d) in enumerate(where):
                j = LEAD + b * n + cut + int(round(d))
                v = song_in[k][j:j + n]
                for q in range(bars):
                    h = (i + q) % bars
                    turn[w, q] = like(z[h * n:(h + 1) * n][:len(v)], v)
                moved.append(like(np.roll(z[i * n:(i + 1) * n], n // STEPS)[:len(v)], v))
            fits = np.median(turn, 0)
            quiet = z.std() < 0.1 * loud[k]
            wrong = "raw" not in p and k == 1 and fits.argmax() != 0 and fits.max() > fits[0] + 0.01
            say.append(f"{name} {fits[0]:.2f} ({np.median(moved):+.2f})" + (" almost silent here" if quiet else "") + (f"  <- fits better from its bar {fits.argmax() + 1}" if wrong else ""))
            weak += wrong or (not quiet and fits[0] < np.median(moved) + 0.3)
        print(f"  {m['file']}  {'   '.join(say)}   over {len(where)} bars   {m['label']}")
    print("every pad sits on the recording" if not weak else f"LOOK AGAIN: {weak} result(s) above")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("repeat")
    s.add_argument("drums")
    s.add_argument("--bpm", type=float, required=True)
    s.add_argument("--beats", type=int, default=4)
    s.add_argument("--lags", type=int, default=32)
    s.add_argument("--start", type=float, default=0)
    s.add_argument("--end", type=float, default=0)
    s = sub.add_parser("solve")
    s.add_argument("drums")
    s.add_argument("song")
    s.add_argument("out")
    s.add_argument("--mix")
    s.add_argument("--leftover", action="store_true")
    s = sub.add_parser("pads")
    s.add_argument("song")
    s.add_argument("layers")
    s.add_argument("out")
    s = sub.add_parser("proof")
    s.add_argument("song")
    s.add_argument("layers")
    s.add_argument("pads")
    a = ap.parse_args()
    globals()["cmd_" + a.cmd](a)


if __name__ == "__main__":
    main()
