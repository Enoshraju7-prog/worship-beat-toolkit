"""Many songs play their drums from a loop: a sampler, a keyboard, a backing track. Then the very same sound comes back again and
again, every time with another voice and another keyboard on top. Laid exactly on top of each other, the drums stay and the rest fades.
"""
import numpy as np
from scipy import fft
from scipy.signal import butter, resample_poly, sosfiltfilt

SR = 44100
LEAD = 0.014                     # every bar is taken from 14 ms before beat 1
PRE = 441                        # ... and 10 ms more, to flow from one bar into the next
EXACT = 0.00015                  # a repeat is on the clock to a seventh of a millisecond. No drummer can do that
FEWEST, MOST = 3, 16             # other takes that are needed, and that are used
SOUNDS = (60, 400, 1500, 6000, 12000)                          # a repeat must be the same in all of these bands
SAME = 0.8                       # ... and nearly all of it in the lowest one, where the bass drum is. If somebody plays along with a loop, it is not
HALF, MOSTLY = 0.5, 0.7          # so much of its sound every strong hit must keep, and the usual one. Or the pad is not built from repeats
EDGES = (0, 130, 320, 900, 2500, 6000, 22050)                  # every band is judged on its own
WINDOW, HOP = 1024, 256


# --------------------------------------------------------------
# Step 1: Which bars are the same recording again?
# --------------------------------------------------------------
class Repeats:
    def __init__(self, x, bars, bar, seeds=24):
        """x: the drum track. bars: from grid.py. bar: its exact length in seconds"""
        self.x, self.bar, self.moved = x, bar, 0
        self.start = np.array([b["a"] for b in bars]) - LEAD
        self.takes = [np.zeros(0, int)] * len(bars)
        loud = np.array([b["loud"] for b in bars])
        step = max(1, len(bars) // seeds) | 1                  # an odd step meets every bar of a loop
        some = np.array([i for i in range(step // 2, len(bars), step) if loud[i] > 0.3 * np.median(loud)])
        if len(some) and self.clock(some, *self.compare(some)):
            F, edge = self.spectra(self.start)
            self.find_takes(likeness(F, F, edge))
            self.straighten(bars, F, edge)
        self.count = np.array([len(t) for t in self.takes])

    def compare(self, some, reach=0.012, rate=SR / 3):
        """how far every bar lies from a few of them, by its bright hits, and how alike the two are"""
        y = sosfiltfilt(butter(4, [1500, 6000], "band", fs=rate, output="sos"), resample_poly(self.x.mean(1), 1, 3)).astype("f4")
        n, w = int(self.bar * rate) - 4, int(reach * rate)
        size = fft.next_fast_len(n + 2 * w, real=True)
        at = np.round(self.start * rate).astype(int)
        y = np.pad(y, (w + 1000, n + 2 * w + 1000))
        seg = np.stack([y[i + 1000:i + 1000 + n + 2 * w] for i in at])
        run = np.concatenate([np.zeros((len(at), 1)), np.cumsum(seg.astype("f8") ** 2, 1)], 1)
        power = run[:, n:] - run[:, :2 * w + 1]
        F = fft.rfft(seg, size)
        k = np.arange(len(at))
        far, high = np.zeros((2, len(some), len(at)))
        for i, b in enumerate(some):
            a = seg[b, w:w + n]
            c = fft.irfft(F * np.conj(fft.rfft(a, size)), size)[:, :2 * w + 1] / np.sqrt(power * float(a.astype("f8") @ a) + 1e-12)
            top = np.clip(np.argmax(c, 1), 1, 2 * w - 1)
            l, o, r = c[k, top - 1], c[k, top], c[k, top + 1]
            bend = np.minimum(l - 2 * o + r, -1e-9)
            s = np.clip(0.5 * (l - r) / bend, -1, 1)           # the top lies between two samples
            far[i], high[i] = (at - at[b] + top - w + s) / rate, o - 0.25 * (l - r) * s
        return far, high

    def clock(self, some, far, high):
        """put every bar on the clock of the machine that played the loops. False: there is no such clock, a person plays"""
        other = np.arange(len(self.start))[None] != some[:, None]
        sure = (high > 0.3) & other
        if sure.sum() < 6:
            return False
        t, h = far[sure], high[sure]                           # the exact length of a bar puts most repeats on the clock
        near = self.bar * (1 + np.arange(-3e-4, 3e-4, 5e-7))
        self.bar = float(near[int(np.argmax([(h * (np.abs(t - np.round(t / b) * b) < EXACT)).sum() for b in near]))])
        off = far - np.round(far / self.bar) * self.bar
        late = np.stack([agree(o, k, h) for o, k, h in zip(off, (high > 0.2) & other, high)])
        late[np.arange(len(some)), some] = np.where(np.isfinite(late).any(1), 0, np.nan)
        # a recording can jump by a millisecond. Start with the bar that knows most others, then add the ones that know the same bars
        jump, left = np.full(len(self.start), np.nan), list(np.argsort(-np.isfinite(late).sum(1)))
        jump = late[left.pop(0)].copy()
        for i in left * 2:
            both = np.isfinite(jump) & np.isfinite(late[i])
            if both.sum() < 2:
                continue
            shift = np.median(jump[both] - late[i][both])
            if np.median(np.abs(jump[both] - late[i][both] - shift)) < EXACT:
                jump = np.where(np.isfinite(jump), jump, late[i] + shift)
        known = np.flatnonzero(np.isfinite(jump))
        if len(known) < 6:
            return False
        jump = jump[known[np.abs(known[:, None] - np.arange(len(jump))[None]).argmin(0)]]                 # the others do as the nearest one
        first = self.start[known[0]]
        # .54 and not .5: a grid that is half a bar off must not fall to one side here and to the other side there
        self.start = first + np.floor((self.start - first - jump) / self.bar + 0.46) * self.bar + jump
        return True

    def spectra(self, start):
        """the sound of the bars that begin at these times, exact to a fraction of a sample"""
        n = int(self.bar * SR)
        size = fft.next_fast_len(n, real=True)
        f = fft.rfftfreq(size, 1 / SR)
        keep = (f >= SOUNDS[0]) & (f < SOUNDS[-1])
        mono = np.pad(self.x.mean(1), (SR, SR + n))
        F = np.zeros((len(start), keep.sum()), "c8")
        for k, t in enumerate(start):
            i = int(np.floor(t * SR))
            if -SR < i < len(self.x):
                F[k] = fft.rfft(mono[SR + i:SR + i + n], size)[keep] * np.exp(2j * np.pi * f[keep] * (t - i / SR))
        return F, np.searchsorted(f[keep], SOUNDS)

    def find_takes(self, v):
        """v: every bar with every other, band by band. The same bar of the loop, with the same layers, is alike in all bands"""
        for k in range(len(v)):
            v[k, k] = -1
            best = np.sort(v[k], 0)[-FEWEST:].mean(0)          # what a true repeat of this bar looks like
            mean = v[k].mean(1)
            if best[0] < SAME or best[1:3].min() < 0.2:
                continue
            good = (v[k] > best - np.maximum(0.12, 0.3 * best)).all(1) & (mean > np.sort(mean)[-FEWEST:].mean() - 0.12)
            order = np.argsort(-mean)
            order = order[good[order]][:MOST]
            if len(order) >= FEWEST:
                self.takes[k] = order

    def straighten(self, bars, F, edge):
        """a loop has one beat 1. Where the same loop seems to start somewhere else in the bar, the grid is wrong there: move it"""
        off = np.array([b["a"] for b in bars]) - LEAD - self.start
        side = np.abs(off) > 0.02
        cuts = np.flatnonzero(np.abs(np.diff(off)) > 0.01) + 1
        for run in np.split(np.arange(len(bars)), cuts):
            if not side[run].all() or side.mean() > 0.4:
                continue
            told = [k for k in run if (~side[self.takes[k]]).sum() >= 2]
            if len(told) < max(2, 0.3 * len(run)):
                continue
            here, _ = self.spectra(self.start[told] + off[told])       # does it fit just as well where it is? Then nothing is proven
            others = [self.takes[k][~side[self.takes[k]]] for k in told]
            stay = np.median([likeness(here[i:i + 1], F[q], edge).mean() for i, q in enumerate(others)])
            go = np.median([likeness(F[k:k + 1], F[q], edge).mean() for k, q in zip(told, others)])
            if go > stay + 0.15:
                for k in run:
                    bars[k].update(a=bars[k]["a"] - off[k], b=bars[k]["b"] - off[k], beats=bars[k]["beats"] - off[k])
                self.moved += len(run)
        if self.moved:
            for p, b in zip(bars, bars[1:]):
                b["joined"] = bool(abs(p["b"] - b["a"]) < 0.02)

    # --------------------------------------------------------------
    # Step 2: Lay the repeats of a pad on top of each other
    # --------------------------------------------------------------
    def pad(self, at, n, frames, start, loop):
        """n bars from bar number `at`, each `frames` long. The pad begins at `start` (seconds). None: play the recording as it is"""
        run = self.start[at:at + n]
        if self.count[at:at + n].min() < FEWEST or np.abs(np.diff(run) - self.bar).max(initial=0) > 0.002:
            return None
        size, move = PRE + frames, start - self.start[at]
        done, gone = [], []
        for k in range(at, at + n):
            X = line_up(np.stack([pieces(at_position(self.x, (self.start[q] + move) * SR - PRE, size)) for q in [k, *self.takes[k]]]).astype("c8"))
            T, g = lay_together(X)
            gone.append(lost(X, T, g, self.bar))
            done.append((X[0], T))
        # where a person plays along with the loop, the average loses the hits. There the sound of the single take comes back
        own = np.clip((np.mean(gone, 0) - 0.65) / 0.13, 0, 1)[BINS]
        own = np.convolve(np.pad(own, 1, mode="edge"), [.25, .5, .25], "valid").astype("f4")
        done = [(one, T * (1 - own) + one * own) for one, T in done]
        left = hits_left(done)
        if left.min() < HALF or np.median(left) < MOSTLY:      # a hit is missing. Somebody plays it here on top of the loop, for example a filler
            return None
        clips = [sound(T, size).T for _, T in done]
        fade = np.sin(np.linspace(0, np.pi / 2, PRE + 2)[1:-1])[:, None].astype("f4") ** 2
        for q in range(n if loop else n - 1):                  # the end of every bar flows into the start of the next one
            clips[q][-PRE:] = clips[q][-PRE:] * (1 - fade) + clips[(q + 1) % n][:PRE] * fade
        return np.concatenate([c[PRE:] for c in clips]), int(min(self.count[at:at + n])) + 1


def agree(off, ok, high, width=0.0002, reach=12):
    """repeats lie on one clock: which distance do most of the bars around have? nan = they do not agree"""
    c = np.flatnonzero(ok)
    out = np.full(len(off), np.nan)
    for i in range(len(off)):
        near = c[np.abs(c - i) <= reach]
        if len(near) < 3:
            continue
        near = near[np.argsort(off[near])]
        x, y = off[near], high[near]
        end = np.searchsorted(x, x + width, "right")
        total = np.concatenate([[0], np.cumsum(y)])
        share = total[end] - total[:len(x)]
        k = int(np.argmax(share))
        if end[k] - k >= 3 and share[k] >= 0.4 * total[-1]:
            out[i] = np.average(x[k:end[k]], weights=y[k:end[k]])
    return out


def likeness(F, G, edge):
    """bars x bars x bands: 1 = the same sound"""
    out = []
    for a, b in zip(edge, edge[1:]):
        f, g = (v[:, a:b] / (np.linalg.norm(v[:, a:b], axis=1, keepdims=True) + 1e-9) for v in (F, G))
        out.append((f @ np.conj(g.T)).real)
    return np.stack(out, 2)


def at_position(x, p, n):
    """n samples from position p, which may lie between two samples -> 2 x n"""
    m, i = 32, int(np.floor(p))
    a, b = i - m, i + n + m
    s = np.zeros((2, n + 2 * m), "f4")
    lo, hi = max(a, 0), min(b, len(x))
    if hi > lo:
        s[:, lo - a:hi - a] = x[lo:hi].T
    k = np.arange(-m + 1, m + 1)
    h = np.sinc(k - (p - i)) * np.hanning(2 * m + 2)[1:-1]
    return np.stack([np.convolve(v, (h[::-1] / h.sum()).astype("f4"), "valid")[1:1 + n] for v in s])


# small pieces of time and pitch, and back again
BELL = np.sqrt(np.hanning(WINDOW + 1)[:-1]).astype("f4")
BINS = np.clip(np.searchsorted(EDGES, fft.rfftfreq(WINDOW, 1 / SR), "right") - 1, 0, len(EDGES) - 2)       # the band of every pitch


def pieces(s):
    """2 x samples -> 2 x moments x pitches"""
    s = np.pad(s, ((0, 0), (WINDOW, WINDOW + HOP)))
    return fft.rfft(np.lib.stride_tricks.sliding_window_view(s, WINDOW, 1)[:, ::HOP] * BELL, axis=2)


def sound(F, n):
    y = fft.irfft(F, WINDOW, axis=2) * BELL / 2
    out = np.zeros((2, (F.shape[1] + 3) * HOP + WINDOW), "f4")
    for r in range(4):                                         # every fourth window does not overlap
        part = y[:, r::4].reshape(2, -1)
        out[:, r * HOP:r * HOP + part.shape[1]] += part
    return out[:, WINDOW:WINDOW + n]


def line_up(X):
    """the last part of a sample: move every take until its bright hits fall together with the others. The bar itself stays in place"""
    f = fft.rfftfreq(WINDOW)
    use = (f * SR > 1500) & (f * SR < 11000)
    T = X[..., use].mean(0)
    C = np.einsum("tcfp,cfp->tp", X[..., use], np.conj(T)) / (np.sqrt((np.abs(T) ** 2).sum((0, 1))) + 1e-9)
    ways = np.arange(-0.6, 0.61, 0.05)
    best = ways[np.argmax((C @ np.exp(2j * np.pi * np.outer(f[use], ways))).real, 1)]
    return X * np.exp(2j * np.pi * np.outer(best - best[0], f))[:, None, None].astype("c8")


def lay_together(X, rounds=2):
    """X: takes x 2 x moments x pitches, the bar itself comes first. The mean, without the places where a take has something else on top"""
    T = X.mean(0)
    for _ in range(rounds):
        g = np.stack([loudness(X[:, :, :, BINS == b], T[:, :, BINS == b]) for b in range(len(EDGES) - 1)], 1)[:, BINS].astype("f4")
        rest = X - g[:, None, None] * T
        p = (rest.real ** 2 + rest.imag ** 2).sum(1)
        p = p + 0.5 * (np.roll(p, 1, 1) + np.roll(p, -1, 1))
        p = p + 0.5 * (np.roll(p, 1, 2) + np.roll(p, -1, 2))
        w = 1 / (p + 0.5 * np.median(p, 0) + 1e-12)
        wg = w * g[:, None]
        T = np.einsum("tfp,tcfp->cfp", wg, X) / np.einsum("tfp,tp->fp", wg, g)[None]
    return T.astype("c8"), g


def loudness(X, T):
    """how loud the drums are in every take, compared with the first one"""
    v = np.einsum("tcfp,cfp->t", X, np.conj(T)).real / (np.vdot(T, T).real + 1e-12)
    return np.clip(v / max(v[0], 1e-6), 0.25, 4)


# --------------------------------------------------------------
# Step 3: Is every hit still there?
# --------------------------------------------------------------
def lost(X, T, g, bar):
    """take the average away from every take. Is there still a drum pattern, bar after bar? Then a person plays along. One share per band"""
    places = np.unique(np.clip((WINDOW / 2 + np.arange(48) * bar * SR / 48) / HOP, 0, X.shape[2] - 1).astype(int))
    bands = np.flatnonzero(np.diff(BINS, prepend=-1))

    def rises(Y):
        e = np.sqrt(np.add.reduceat((Y.real ** 2 + Y.imag ** 2).sum(1), bands, axis=2))
        up = np.zeros_like(e)
        up[:, 2:] = np.maximum(0, e[:, 2:] - e[:, :-2])
        return np.median(np.add.reduceat(up, places, axis=1), 0)                               # what most takes have

    usual, left = rises(X), rises(X - g[:, None, None] * T)
    out = []
    for b in range(usual.shape[1]):
        hit = usual[:, b] > 0.3 * usual[:, b].max()
        floor = np.median(left[~hit, b]) if (~hit).sum() > 4 else 0
        out.append(np.maximum(0, left[hit, b] - floor).sum() / (usual[hit, b].sum() + 1e-12))
    return np.array(out)


def hits_left(pairs, near=8, long=7):
    """pairs: the bar itself and the new one, both 2 x moments x pitches. At the moment of a hit the drums are far louder than the rest of a voice.
    So there the new bar must be as loud as the bar itself. Returns for every strong hit, how much of it is still there (1 = all)"""
    bands = np.flatnonzero(np.diff(BINS, prepend=-1))
    both = [[np.add.reduceat((Y.real ** 2 + Y.imag ** 2).sum(0), bands, axis=1) for Y in p] for p in pairs]
    even = 1 / (np.mean([e.mean(0) for e, _ in both], 0) + 1e-12)                              # every band counts the same, or only the bass drum would
    had, has = [], []
    for e, f in both:
        a, up = np.sqrt(e * even), np.zeros(len(e))
        up[2:] = np.maximum(0, a[2:] - a[:-2]).sum(1)
        for k in np.flatnonzero(up > 0.2 * up.max()):
            if up[k] == up[max(k - near, 0):k + near + 1].max():
                had.append((e[k:k + long] @ even).sum())
                has.append((f[k:k + long] @ even).sum())
    had, has = np.array(had), np.array(has)
    return has[had > 0.15 * had.max()] / had[had > 0.15 * had.max()] if len(had) else np.ones(1)
