"""Tempo and bar lines: where beat 1 is, to a few thousandths of a second.

Beats and bar lines are heard by Beat This! (a trained network) in the full recording.
The drum track then sharpens the tempo, because a loop must be exact to the sample.
"""
import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
FPS = 50.0                       # frames per second of the beat network
MIN_BPM, MAX_BPM = 55, 185


# --------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------
def sigmoid(v):
    return 1 / (1 + np.exp(-np.asarray(v, dtype=float)))


def bandpass(x, lo, hi, fs):
    return sosfiltfilt(butter(4, [lo, hi], "band", fs=fs, output="sos"), x)


# --------------------------------------------------------------
# Before step 1: One song, or several?
# --------------------------------------------------------------
def songs_in(beat, size=24, hop=4, side=15, least=60):
    """a long part can hold several songs. Returns (from, to) in seconds: first the longest one, then the others that have a clear speed of their own.
    Every speed gets a mark for how well it explains the beats of a window. It is one song as long as one speed explains the minute before and the minute after"""
    n, bpms = int(size * FPS), np.arange(MIN_BPM, MAX_BPM * 2, 0.5)
    starts = np.arange(0, max(1, len(beat) - n // 2), int(hop * FPS))
    w = np.stack([np.append(beat[a:a + n], np.zeros(max(0, a + n - len(beat)))) for a in starts], 1)
    heard = w.sum(0)
    clear = heard > 0.4 * size                                 # without the windows where somebody speaks or the band rests
    marks = (np.abs(np.exp(-2j * np.pi * np.outer(bpms / 60, np.arange(n) / FPS)) @ w[:, clear]) / heard[clear]).T
    at = starts[clear] / FPS + size / 2

    def pulse(v):
        """the slowest speed that explains the beats"""
        i = int(np.argmax(v > 0.8 * v.max()))
        while i + 1 < len(v) and v[i + 1] > v[i]:
            i += 1
        return bpms[i]

    def shared(k):
        """1 = one speed explains both sides of window k, 0 = nothing in common"""
        a, b = marks[max(0, k - side):k].mean(0), marks[k:k + side].mean(0)
        same = min(abs(pulse(a) / pulse(b) / q - 1) for q in (1 / 2, 2 / 3, 1, 3 / 2, 2)) < 0.025      # counted twice as fast, or in threes
        return 1.0 if same else np.minimum(a, b).max() / min(a.max(), b.max())

    share = np.ones(len(at) + 1)
    for k in range(side // 2, len(at) - side // 2 + 1):
        share[k] = shared(k)
    edges = np.flatnonzero(np.diff(np.r_[False, share < 0.66, False]))
    cuts = [0] + [a + int(np.argmin(share[a:b])) for a, b in zip(edges[::2], edges[1::2])] + [len(at)]
    time = lambda k: 0.0 if k == 0 else len(beat) / FPS if k == len(at) else float(at[k - 1] + at[k]) / 2
    found = sorted(((b - a) * hop, time(a), time(b), marks[a:b].mean(0).max()) for a, b in zip(cuts, cuts[1:]) if b > a)[::-1]
    others = [(a, b) for long, a, b, steady in found[1:] if long >= least and steady > 0.6]
    return [found[0][1:3]] + sorted(others) if others else [(0.0, len(beat) / FPS)]


# --------------------------------------------------------------
# Step 1: How fast is the song?
# --------------------------------------------------------------
def coarse_tempo(beat, down):
    """the slowest steady pulse that explains the beats. Windows are added without their phase, so a slip does not matter"""
    size, hop = int(16 * FPS), int(8 * FPS)
    starts = range(0, max(1, len(beat) - size // 2), hop)
    bpms = np.arange(MIN_BPM, MAX_BPM * 2, 0.1)
    turn = np.exp(-2j * np.pi * np.outer(bpms / 60, np.arange(size) / FPS))

    def comb(p):
        w = np.stack([np.append(p[a:a + size], np.zeros(max(0, a + size - len(p)))) for a in starts], 1).astype("f8")
        return np.abs(turn @ w[:, w.sum(0) > 1]).sum(1) / max(p.sum(), 1e-9)

    b, d = comb(beat), comb(down)
    best = {}
    top = b.max()
    for i in range(1, len(b) - 1):
        if b[i] >= b[i - 1] and b[i] > b[i + 1] and b[i] > 0.55 * top:
            best[bpms[i]] = b[i]
    # a grid twice as fast scores the same, so take the slowest that still holds the beats
    for bpm in sorted(best):
        if best[bpm] > 0.8 * top or any(abs(o / bpm - 2) < 0.02 and best[o] < 1.12 * best[bpm] for o in best):
            return float(bpm), {round(float(k), 1): round(float(v), 3) for k, v in best.items()}
    k = max(best, key=best.get, default=0)
    return float(k), best


def other_tempos(first, all_, most=3):
    """the other speeds at which the beats could be counted, the clearest first. Double and half are not among them"""
    ways = sorted((k for k in all_ if MIN_BPM <= k <= MAX_BPM), key=lambda k: -all_[k])
    return [k for k in ways if min(abs(k / first - q) for q in (0.5, 1, 2)) > 0.03][:most]


def window_phase(p, bpm, size=16.0, hop=4.0):
    """where the beat falls, window by window, as a share of one beat"""
    t = np.arange(len(p)) / FPS
    out = []
    for a in np.arange(0, max(len(p) / FPS - size / 2, 1), hop):
        i = slice(int(a * FPS), int((a + size) * FPS))
        z = (p[i] * np.exp(-2j * np.pi * t[i] * bpm / 60)).sum()
        w = p[i].sum()
        if w > 2:
            out.append((a + size / 2, -np.angle(z) / (2 * np.pi), abs(z) / w))
    return np.array(out).reshape(-1, 3)


def fit_tempo(p, bpm):
    """follow the phase through the song: the slope corrects the tempo, what is left is drift or a slip"""
    for _ in range(4):
        w = window_phase(p, bpm)
        if len(w) < 3:
            return bpm, 0.0, w
        ph = np.unwrap(w[:, 1] * 2 * np.pi) / (2 * np.pi)
        step = np.diff(ph) / np.diff(w[:, 0])                  # beats per second that the grid is off
        slope = np.median(step)
        bpm = bpm - slope * 60 if abs(slope) > 1e-6 else bpm
    w = window_phase(p, bpm)
    ph = np.unwrap(w[:, 1] * 2 * np.pi) / (2 * np.pi)
    return float(bpm), float(np.ptp(ph)), np.column_stack([w[:, 0], ph, w[:, 2]])


def near(p, t, w=1):
    """the strongest value within w frames of each time (seconds)"""
    i = np.round(np.asarray(t) * FPS).astype(int)
    out = np.zeros(i.shape)
    for k in range(-w, w + 1):
        j = i + k
        ok = (j >= 0) & (j < len(p))
        out[ok] = np.maximum(out[ok], p[j[ok]])
    return out


# --------------------------------------------------------------
# Step 2: How many beats in a bar?
# --------------------------------------------------------------
def heard_threes(down, bpm):
    """does the network hear a bar every 3 beats rather than every 4?"""
    B = 60 / bpm
    t = np.arange(0, len(down) / FPS - 13 * B, 1 / FPS)
    if len(t) < 2:
        return False
    d0 = near(down, t)
    score = {}
    for n in (3, 4):
        same = np.mean([np.minimum(d0, near(down, t + k * n * B)).sum() for k in (1, 2, 3)])
        off = np.mean([np.minimum(d0, near(down, t + k * B)).sum() for k in range(1, 13) if k % n])
        score[n] = same - off
    return score[3] > 1.25 * score[4]


def bar_pulses(parts, down, bpm):
    """how many beats make one bar. The drum pattern tells: it comes back after 4 beats, after 3 or 6, or after 7 or 5 as in many songs from India"""
    r, total = np.zeros(15), 0
    for p in parts:
        F = p["shape"].reshape(len(p["shape"]), -1)
        for lag in range(1, 15):
            if len(F) > lag + 4:
                x, y = F[:-lag], F[lag:]
                r[lag] += (np.minimum(x, y).sum(1) / (np.maximum(x, y).sum(1) + 1e-9)).mean() * len(F)
        total += len(F)
    r /= max(total, 1)
    three, four, six = (r[3] + r[9]) / 2, (r[4] + r[8]) / 2, (r[6] + r[12]) / 2
    five, seven = (r[5] + r[10]) / 2, (r[7] + r[14]) / 2
    if max(five, seven) > max(three, four, six) + 0.03:
        return 7 if seven > five else 5
    if three > four + 0.03 or (three > four - 0.03 and heard_threes(down, bpm)):
        return 3 if 180 / bpm > 1.15 else 6
    return 6 if six > four + 0.05 else 4


# --------------------------------------------------------------
# Step 3: Follow the beats through the whole song
# --------------------------------------------------------------
def follow_beats(beat, bpm, jump=6.0, widest=0.1, turn=0.03):
    """a time for every beat of the song. A band without a click speeds up and slows down, so every beat has a place and a speed of its own. The speed
    changes little from beat to beat and stays within 10 % of the average; it slips only when many beats agree on it"""
    B = 60 / bpm
    n = max(int(round(B / 0.005)), 40)                        # places inside one beat, about 5 ms apart
    total = len(beat) / FPS
    t = np.arange(len(beat)) / FPS
    first = np.array([np.interp(np.arange(s, total, B), t, beat).sum() for s in np.arange(n) * B / n])
    origin = np.argmax(first) * B / n - B / 2                 # the usual place sits in the middle of the table
    count = int((total - origin) / B)
    time = origin + np.arange(count)[:, None] * B + np.arange(n)[None] * B / n
    seen = np.interp(time, t, beat, left=0, right=0)
    seen -= seen.mean(1, keepdims=True)
    speeds = np.arange(-int(widest * n), int(widest * n) + 1)  # how many places a beat comes later (or earlier) than at the average speed
    far = turn * 0.15 * np.abs(speeds)[:, None]
    score = seen[0] - turn * np.abs(speeds)[:, None]
    come, leap, tops = np.zeros((count, len(speeds), n), "i2"), np.zeros((count, len(speeds), n), bool), np.zeros((count, 2), int)
    rows = (np.arange(n)[None] - speeds[:, None]) % n         # the place where this beat was one beat ago
    for k in range(1, count):
        best, way = score, np.repeat(np.arange(len(speeds))[:, None], n, 1)
        for d in (-2, -1, 1, 2):                              # a little faster or slower than before
            i = np.arange(len(speeds)) + d
            ok = (i >= 0) & (i < len(speeds))
            v = np.where(ok[:, None], score[i.clip(0, len(speeds) - 1)] - 2 * turn * abs(d), -np.inf)
            best, way = np.where(v > best, v, best), np.where(v > best, i[:, None], way)
        best, way = np.take_along_axis(best, rows, 1), np.take_along_axis(way, rows, 1)
        tops[k] = np.unravel_index(int(np.argmax(score)), score.shape)
        slip = score[tuple(tops[k])] - jump
        leap[k], come[k] = slip > best, way
        score = np.maximum(best, slip) + seen[k] - far
    path = np.zeros(count, int)
    i, path[-1] = np.unravel_index(int(np.argmax(score)), score.shape)
    for k in range(count - 1, 0, -1):
        j = path[k]
        i, path[k - 1] = tops[k] if leap[k, i, j] else (come[k, i, j], rows[i, j])
    times = origin + np.arange(count) * B + path * B / n
    # the table is a ring: a step over its edge counts one beat twice, or leaves one out
    found = [times[0]]
    for x in times[1:]:
        gap = (x - found[-1]) / B
        if gap < 0.5:
            continue
        if 1.8 < gap < 2.2:
            found.append((found[-1] + x) / 2)
        found.append(x)
    return unbroken(np.array(found), B)


def unbroken(times, B, least=8):
    """cut the list where a beat does not follow the one before it"""
    cuts = np.flatnonzero(np.abs(np.diff(times) / B - 1) >= 0.14) + 1
    return [r for r in np.split(times, cuts) if len(r) >= least]


def other_speed(runs, down, speed):
    """the listener says the song is twice as fast or half as fast. Half as fast: keep every second beat, the ones with the bar lines"""
    if speed == 2:
        return [np.sort(np.concatenate([r, (r[:-1] + r[1:]) / 2])) for r in runs]
    out = []
    for r in runs:
        side = near(down, r, 1) * np.where(np.arange(len(r)) % 2, -1, 1)          # + speaks for the even beats, - for the odd ones
        score, back = np.zeros(2), []
        for v in side:                                                            # a change of side needs three clear bar lines
            stay = score >= score[::-1] - 3
            back.append(np.where(stay, [0, 1], [1, 0]))
            score = np.where(stay, score, score[::-1] - 3) + [v, -v]
        odd = [int(np.argmax(score))]
        for b in back[:0:-1]:
            odd.append(int(b[odd[-1]]))
        odd = np.array(odd[::-1])
        for a, z in zip(np.r_[0, np.flatnonzero(np.diff(odd)) + 1], np.r_[np.flatnonzero(np.diff(odd)) + 1, len(r)]):
            part = r[a:z][(np.arange(a, z) % 2) == odd[a]]
            if len(part) >= 8:
                out.append(part)
    return out


# --------------------------------------------------------------
# Step 4: Put the beats exactly on the drum hits
# --------------------------------------------------------------
def flux(x, fs, lo, hi, hop):
    """rise of the sound in one band; hop samples per step"""
    e = bandpass(x, lo, hi, fs) ** 2
    n = len(e) // hop
    e = np.sqrt(e[:n * hop].reshape(n, hop).mean(1))
    e = np.log1p(e / (np.percentile(e, 95) * 0.02 + 1e-9))
    k = np.hanning(7)[1:-1]
    return np.maximum(0, np.diff(np.convolve(e, k / k.sum(), "same"), prepend=e[:1]))


class Drums:
    """the drum track prepared for measuring: hits in four bands, about 3 ms apart"""
    BANDS = ((35, 110), (150, 450), (900, 3500), (6000, 10500))
    SOUNDS = ((35, 100), (100, 250), (250, 700), (700, 2500), (2500, 6000), (6000, 10500))      # kick, toms, body, snare, sticks, cymbals

    def __init__(self, x):
        m = x.mean(1).astype("f8") if x.ndim > 1 else x.astype("f8")
        self.fs = SR // 2
        half = resample_poly(m, 1, 2)
        self.hop = 64
        self.rate = self.fs / self.hop
        self.hits = np.stack([flux(half, self.fs, lo, hi, self.hop) for lo, hi in self.BANDS])
        self.all = (self.hits / (np.percentile(self.hits, 99, axis=1, keepdims=True) + 1e-9)).clip(0, 1.5).sum(0)
        n = len(half) // self.hop
        self.level = np.stack([np.sqrt((bandpass(half, lo, hi, self.fs)[:n * self.hop] ** 2).reshape(n, -1).mean(1)) for lo, hi in self.BANDS])
        self.loud = np.sqrt((half[:n * self.hop] ** 2).reshape(n, -1).mean(1))
        self.env = np.stack([np.sqrt((bandpass(half, lo, hi, self.fs)[:n * self.hop] ** 2).reshape(n, -1).mean(1)) for lo, hi in self.SOUNDS])


def sharpen(runs, d, reach=0.045):
    """move the beats onto the drum hits: the whole neighbourhood moves together, single early or late hits do not matter"""
    out = []
    step = 1 / d.rate
    lags = np.arange(-reach, reach + step / 2, step)
    axis = np.arange(d.all.shape[0]) * step
    for r in runs:
        at = np.stack([np.interp(r + s, axis, d.all, left=0, right=0) for s in lags], 1)      # beats x lags
        k = np.hanning(35)[1:-1]
        k = k[:len(r) - (len(r) + 1) % 2] if len(r) < len(k) else k
        sm = np.stack([np.convolve(at[:, j], k / k.sum(), "same") for j in range(at.shape[1])], 1)
        idx = np.argmax(sm, 1)
        move = lags[idx]
        good = sm[np.arange(len(r)), idx] > 0.25 * np.median(sm.max(1))
        if good.sum() > 4:
            move = np.interp(np.arange(len(r)), np.flatnonzero(good), move[good])
        else:
            move = move * 0
        out.append(r + move)
    return out


# --------------------------------------------------------------
# Step 5: The exact tempo, and the places where the song jumps
# --------------------------------------------------------------
def gather(beats, weight, cand):
    """how well the beats fall into a few places inside the beat, for each tempo in cand"""
    B = 60 / cand
    share = (beats[None] / B[:, None]) % 1
    bins = 100
    h = np.zeros((len(cand), bins))
    np.add.at(h, (np.arange(len(cand))[:, None], (share * bins).astype(int) % bins), weight[None])
    h = h + 0.5 * (np.roll(h, 1, 1) + np.roll(h, -1, 1))
    return (h ** 2).sum(1)


def exact_tempo(beats, weight, bpm):
    """the tempo of the click track. Clicks are nearly always whole numbers; a live stream's clock is off by up to 0.006 %"""
    span = max(beats[-1] - beats[0], 30)
    step = 0.004 / span                                        # moves the last beat by 4 ms
    rel = np.arange(-0.004, 0.004, step)
    v = np.concatenate([gather(beats, weight, bpm * (1 + rel[a:a + 256])) for a in range(0, len(rel), 256)])
    free, top = float(bpm * (1 + rel[int(np.argmax(v))])), v.max()
    clock = np.arange(-6e-5, 6.1e-5, max(step, 2e-6))
    best = None
    for whole in {round(free), round(free) - 1, round(free) + 1, round(free * 2) / 2}:
        if abs(whole / free - 1) > 0.002:
            continue
        w = gather(beats, weight, whole * (1 + clock))
        if w.max() > 0.8 * top and (best is None or w.max() > best[0]):
            best = (w.max(), float(whole * (1 + clock[int(np.argmax(w))])), float(whole))
    return (best[1], best[2]) if best else (free, round(free, 2))


def running_median(v, n):
    pad = np.pad(v, (n // 2, n // 2), mode="edge")
    return np.median(np.lib.stride_tricks.sliding_window_view(pad, n), 1)


def stretches(runs, d, bpm, close=0.009, least=24):
    """steady stretches with an exact grid, and loose ones (a live drummer without a click) with a bending one"""
    beats = np.concatenate(runs)
    B = 60 / bpm
    first = np.maximum((beats * d.rate).astype(int), 0)        # the first beat can lie a moment before the sound begins
    loud = np.array([d.loud[i:max(int((t + B) * d.rate), i + 1)].mean() if i < len(d.loud) - 1 else 0 for i, t in zip(first, beats)])
    db = 20 * np.log10(loud / (np.percentile(loud, 90) + 1e-12) + 1e-6)
    weight = np.clip((db + 32) / 12, 0, 1)
    if (weight > 0).sum() < least * 2 // 3:
        return bpm, bpm, [], 0.0
    bpm, neat = exact_tempo(beats[weight > 0], weight[weight > 0], bpm)
    B = 60 / bpm
    parts = []
    for r in runs:
        k = np.arange(len(r))
        w = np.interp(r, beats, weight)
        off = r - k * B
        mid = running_median(off, 17)
        i = 0
        while i < len(r):
            j = i + 1
            level = mid[i]
            seen = [mid[i]]
            while j < len(r) and abs(mid[j] - level) < close:
                seen.append(mid[j])
                level = np.median(seen[-200:]) if len(seen) % 8 == 0 else level
                j += 1
            hold = w[i:j] > 0.3
            if j - i >= least and hold.sum() >= least * 2 // 3:
                calm = np.interp(k[i:j], k[i:j][hold], mid[i:j][hold])
                calm = running_median(calm, min(33, (j - i) // 2 * 2 - 1))
                calm = np.convolve(np.pad(calm, 8, mode="edge"), np.ones(17) / 17, "valid")
                parts.append(dict(kind="steady", t=calm + k[i:j] * B))
            i = j
    parts.sort(key=lambda p: p["t"][0])
    # the same grid on both sides of a small gap is one stretch
    joined = []
    for p in parts:
        if joined:
            q = joined[-1]
            gap = (p["t"][0] - q["t"][-1]) / B
            if abs(gap - round(gap)) * B < 0.012 and 0.5 < gap < 24:
                fill = q["t"][-1] + np.arange(1, round(gap)) * B
                q["t"] = np.concatenate([q["t"], fill, p["t"]])
                continue
        joined.append(dict(kind="steady", t=p["t"]))
    # the grid often holds a little longer than the beat network was sure of
    step = 1 / d.rate
    lags = np.arange(-0.045, 0.045, step)
    axis = np.arange(len(d.all)) * step

    def fits(t):
        sm = np.array([np.interp(t + s, axis, d.all, left=0, right=0).mean() for s in lags])
        return np.interp(t, beats, weight).mean() > 0.3 and abs(lags[int(np.argmax(sm))]) < 0.016 and t.min() > 0.05 and t.max() < axis[-1] - B

    for q, p in enumerate(joined):
        lo = joined[q - 1]["t"][-1] + B / 2 if q else 0
        hi = joined[q + 1]["t"][0] - B / 2 if q + 1 < len(joined) else axis[-1]
        for _ in range(8):
            t = p["t"][0] - np.arange(4, 0, -1) * B
            if t[0] < lo or not fits(t):
                break
            p["t"] = np.concatenate([t, p["t"]])
        for _ in range(8):
            t = p["t"][-1] + np.arange(1, 5) * B
            if t[-1] > hi or not fits(t):
                break
            p["t"] = np.concatenate([p["t"], t])
    # what is left over and still has drums: follow it loosely
    covered = lambda t: any(p["t"][0] - B / 2 <= t <= p["t"][-1] + B / 2 for p in joined)
    loose = []
    for r in runs:
        w = np.interp(r, beats, weight)
        free = np.array([not covered(t) for t in r]) & (w > 0.3)
        i = 0
        while i < len(r):
            if not free[i]:
                i += 1
                continue
            j = i
            while j < len(r) and (free[j] or (j + 4 < len(r) and free[j:j + 4].any() and not covered(r[j]))):
                j += 1
            if j - i >= least * 2 // 3:
                loose.append(dict(kind="loose", t=smooth(r[i:j])))
            i = max(j, i + 1)
    total = weight.sum()
    share = sum(np.interp(p["t"], beats, weight).sum() for p in joined) / max(total, 1e-9)
    return bpm, neat, sorted(joined + loose, key=lambda p: p["t"][0]), float(min(share, 1))


def smooth(t, half=3):
    """each beat from a straight line through its neighbours. Only a few of them: a drummer without a click changes the speed within two bars"""
    k = np.arange(len(t))
    out = np.zeros(len(t))
    for i in k:
        a, b = max(0, i - half), min(len(t), i + half + 1)
        kk, tt = k[a:b], t[a:b]
        c = np.polyfit(kk, tt, 1)
        e = np.abs(tt - np.polyval(c, kk))
        ok = e <= max(np.median(e) * 2.5, 0.003)
        out[i] = np.polyval(np.polyfit(kk[ok], tt[ok], 1), i) if ok.sum() > 3 else np.polyval(c, i)
    return out


# --------------------------------------------------------------
# Step 6: Find beat 1
# --------------------------------------------------------------
SLOTS = 12                                                    # places in a beat: fits sixteenths and triplets


def beat_shapes(times, d):
    """what the drums do inside every beat: 4 bands x 12 places. times has one more entry than there are beats"""
    out = np.zeros((len(times) - 1, 4, SLOTS))
    csum = np.concatenate([np.zeros((4, 1)), np.cumsum(d.hits, 1)], 1)
    top = csum.shape[1] - 1
    for i in range(len(times) - 1):
        e = np.linspace(times[i], times[i + 1], SLOTS + 1) - (times[i + 1] - times[i]) / SLOTS / 2
        j = np.clip(np.round(e * d.rate).astype(int), 0, top)
        out[i] = np.diff(csum[:, j], axis=1)
    return out


def find_ones(parts, down, d, pulses=4, change=8.0, votes=2.2):
    """which beat is beat 1. The network hears it, and bars with the same drum pattern vote for each other"""
    scale = np.concatenate([p["shape"] for p in parts]).max(2).reshape(-1, 4)
    scale = np.percentile(scale, 90, axis=0)[None, :, None] + 1e-9
    for p in parts:
        v = np.sqrt((p["shape"] / scale).clip(0, 2))
        n = len(v) - pulses + 1
        v = np.stack([v[i:i + n] for i in range(pulses)], 1).reshape(max(n, 0), -1)            # the bar starting at every beat
        size = np.linalg.norm(v, axis=1, keepdims=True)
        p["bar"], p["size"] = v / (size + 1e-9), size[:, 0]
    whole = np.concatenate([p["size"] for p in parts])
    floor = 0.35 * np.median(whole)

    def decide(p, extra):
        n = len(p["bar"])
        have = p["down"][:n] + extra
        bars = int(np.ceil(n / pulses))
        table = np.full((bars, pulses), 0.0)
        for r in range(pulses):
            v = have[r::pulses]
            table[:len(v), r] = v
        table -= table.mean(1, keepdims=True)
        score, back = table[0].copy(), np.zeros((bars, pulses), int)
        for k in range(1, bars):
            best = int(np.argmax(score))
            leap = score[best] - change > score
            back[k] = np.where(leap, best, np.arange(pulses))
            score = np.where(leap, score[best] - change, score) + table[k]
        path = np.zeros(bars, int)
        path[-1] = int(np.argmax(score))
        for k in range(bars - 1, 0, -1):
            path[k - 1] = back[k, path[k]]
        return path

    for p in parts:
        p["path"] = decide(p, np.zeros(len(p["bar"]))) if len(p["bar"]) >= pulses else np.zeros(0, int)
    for _ in range(4):
        ones, trust = [], []
        for p in parts:
            i = np.array([k * pulses + r for k, r in enumerate(p["path"])], int)
            i = i[i < len(p["bar"])]
            i = i[p["size"][i] > floor]
            ones.append(p["bar"][i])
            trust.append(0.2 + p["down"][i])
        ones, trust = np.concatenate(ones), np.concatenate(trust)
        moved = 0
        for p in parts:
            if len(p["bar"]) < pulses or not len(ones):
                continue
            sim = p["bar"] @ ones.T
            vote = (np.exp((sim - 1) / 0.03) * trust[None]).sum(1)
            vote[p["size"] < floor] = 0
            n = len(vote)
            group = np.stack([np.append(vote[r:], np.zeros(r)) for r in range(pulses)])      # the four candidates of each bar
            share = vote / (group.sum(0) + 0.5)
            new = decide(p, votes * share)
            moved += int((new != p["path"]).sum())
            p["path"], p["share"] = new, share
        if not moved:
            break
    return parts


def bars_of(parts, d, pulses=4, silent=0.0):
    """every bar of the song: when it starts and ends, how loud it is, and what the drums play in it"""
    out = []
    for q, p in enumerate(parts):
        t = np.append(p["t"], 2 * p["t"][-1] - p["t"][-2])
        for k, r in enumerate(p["path"]):
            i = k * pulses + r
            if i + pulses >= len(t):
                continue
            a, b = t[i], t[i + pulses]
            ia, ib = int(a * d.rate), int(b * d.rate)
            if a < 0.02 or ib >= d.level.shape[1]:
                continue
            out.append(dict(part=q, a=float(a), b=float(b), beats=t[i:i + pulses + 1].copy(), kind=p["kind"],
                            loud=float(np.sqrt((d.loud[ia:ib] ** 2).mean())), level=np.sqrt((d.level[:, ia:ib] ** 2).mean(1)),
                            hits=p["shape"][i:i + pulses].transpose(1, 0, 2).reshape(4, -1).copy(), down=float(p["down"][i]),
                            energy=np.stack([np.sqrt((d.level[:, int(x * d.rate):int(y * d.rate)] ** 2).mean(1)) for x, y in zip(t[i:i + pulses], t[i + 1:i + pulses + 1])], 1)))
    # the grid runs on where the drums are silent. Such a bar is no bar for a pad
    floor = max(silent, 0.025 * np.percentile([b["loud"] for b in out], 90)) if out else 0
    kept = [b for b in out if b["loud"] > floor]
    for before, b in zip([None] + kept, kept):
        b["joined"] = bool(before and before["part"] == b["part"] and abs(before["b"] - b["a"]) < 0.02)
    return kept


# --------------------------------------------------------------
# Steps 1 to 6 together
# --------------------------------------------------------------
def analyse(beat, down, drums, speed=1.0, move=0, silent=0.0, tempo=None, pulses=None, least=24):
    """beat and down: the two curves of the beat network (0..1). drums: the separated drum track, or Drums of it.
    speed 2 or 0.5 and move (beats) are corrections by the listener. A bar that is softer than `silent` has no drums.
    tempo and pulses: read the song in another way. least: how many beats a stretch needs"""
    d = drums if isinstance(drums, Drums) else Drums(drums)
    first = tempo or coarse_tempo(beat, down)[0]
    if not first:
        return None
    bpm, _, _ = fit_tempo(beat, first)
    runs = follow_beats(beat, bpm)
    if speed != 1:
        runs, bpm = other_speed(runs, down, speed), bpm * speed
    runs = sharpen(runs, d)
    if sum(len(r) for r in runs) < least:
        return None
    bpm, neat, parts, steady = stretches(runs, d, bpm, least=least)
    parts = [p for p in parts if len(p["t"]) >= max(least // 2, 8)]
    if not parts:
        return None
    for p in parts:
        p["shape"] = beat_shapes(np.append(p["t"], 2 * p["t"][-1] - p["t"][-2]), d)
        p["down"] = near(down, p["t"], 1)
    pulses = pulses or bar_pulses(parts, down, bpm)
    find_ones(parts, down, d, pulses)
    if move:
        for p in parts:
            p["path"] = later(p["path"], move, pulses, len(p["t"]))
    return dict(bpm=neat, exact=bpm, pulses=pulses, steady=steady, parts=parts, bars=bars_of(parts, d, pulses, silent), d=d)


# --------------------------------------------------------------
# Step 7: Is it the right way to read the song?
# --------------------------------------------------------------
def heard(g):
    """how clearly the network hears a beat 1 where we put it. Right: close to 1. Wrong tempo or bar length: about 0.25"""
    return float(np.mean([b["down"] for b in g["bars"]])) if g and len(g["bars"]) > 1 else -1.0


def read(beat, down, drums, speed=1.0, move=0, silent=0.0):
    """the usual way first. Only if beat 1 is not clearly heard: another bar length, then another tempo"""
    d = Drums(drums)
    first, others = coarse_tempo(beat, down)
    if not first:
        return None
    way = (first, None, 24)
    best = analyse(beat, down, d, 1, 0, silent, *way)
    if heard(best) < 0:                                        # a short part, or drums with a long pause
        way = (first, None, 12)
        best = analyse(beat, down, d, 1, 0, silent, *way)
    if heard(best) < 0.6:
        usual, least = heard(best), way[2]
        for tempo, pulses in [(first, 4), (first, 3), (first, 6)] + [(t, None) for t in other_tempos(first, others)]:
            g = analyse(beat, down, d, 1, 0, silent, tempo, pulses, least)
            if heard(g) > max(usual + 0.2, heard(best)):
                best, way = g, (tempo, pulses, least)
    if speed != 1 or move:                                     # a correction starts from what the listener got
        best = analyse(beat, down, d, speed, move, silent, *way)
    return best if heard(best) >= 0 else None


def later(path, move, pulses, n):
    """the listener says beat 1 is `move` beats later"""
    move %= pulses
    out = []
    for k, r in enumerate(path):
        to = r + move
        out.append(to if to < pulses else to - pulses)
    return np.array(out, int)
