"""Cut the chosen bars out of the drum track with the exact length the app expects, number the pads and check them."""
import numpy as np
from scipy.signal import resample_poly

SR = 44100
LEAD = 0.014                     # every pad starts 14 ms before the beat, so that the first hit is complete
CROSS = 441                      # 10 ms: the end of a loop flows into its own start


# --------------------------------------------------------------
# Step 1: The exact length of a bar
# --------------------------------------------------------------
def bar_frames(bpm, pulses):
    """the app counts four beats to a bar. The length must fit the tempo as it is written into the file, with two decimals"""
    tempo = round(bpm * 4 / pulses, 2)
    return int(round(SR * 240 / tempo)), int(tempo) if tempo == int(tempo) else tempo


# --------------------------------------------------------------
# Step 2: Where do the hits really begin?
# --------------------------------------------------------------
def early_or_late(beats, d, reach=0.045):
    """how far the hits really are from the grid here, in seconds: one value for the whole neighbourhood"""
    lags = np.arange(-reach, reach + 1e-9, 0.001)
    axis = np.arange(len(d.all)) / d.rate
    v = np.array([np.minimum(np.interp(beats + s, axis, d.all, left=0, right=0), 1.5).mean() for s in lags])
    v = np.convolve(np.pad(v, 2, mode="edge"), np.ones(5) / 5, "valid")
    return float(lags[int(np.argmax(v))])


def first_attack(x, t):
    """when the first hit near time t really begins, in seconds from t. None if there is no clear hit"""
    a = int((t - 0.05) * SR)
    if a < 0 or a + 4400 > len(x):
        return None
    e = np.abs(x[a:a + 4400]).max(1).reshape(-1, 22).max(1)     # half-millisecond steps, t is step 100
    top = e[80:160].max()
    i = 70 + int(np.argmax(e[70:160] > 0.6 * top))
    while i > 0 and e[i] > 0.25 * top:
        i -= 1
    return (i - 100) / 2000 if i > 20 else None


# --------------------------------------------------------------
# Step 3: Cut one pad, so that its end flows into its start
# --------------------------------------------------------------
def stretch(x, a, b, frames):
    """x from a to b (samples, may be fractions), fitted to a number of frames"""
    pos = a + (b - a) * np.arange(frames) / frames
    lo, hi = max(int(np.floor(a)) - 64, 0), min(int(np.ceil(b)) + 64, len(x))
    y = resample_poly(x[lo:hi], 4, 1, axis=0)                  # four times finer, then straight lines: no audible loss
    at = (pos - lo) * 4
    i = np.clip(np.floor(at).astype(int), 0, len(y) - 2)
    f = (at - i)[:, None]
    return (y[i] * (1 - f) + y[i + 1] * f).astype("f4")


class Cutter:
    def __init__(self, x, bars, d, bpm, pulses, again=None):
        self.x, self.bars, self.d, self.pulses, self.again = x, bars, d, pulses, again
        self.bar, self.tempo = bar_frames(bpm, pulses)
        self.true = 60 / bpm * pulses

    def around(self, at, n, owner_range):
        """the beats near a pad that belong to the same part"""
        lo, hi = owner_range
        lo, hi = max(lo, at - 8), min(hi, at + n + 8)
        here = self.bars[at]["part"]
        return np.concatenate([b["beats"][:-1] for b in self.bars[lo:hi] if b["part"] == here])

    def piece(self, at, n, loop, owner_range, tail=0):
        """n bars from bar number `at`; `tail` of them may lie after the last bar of the grid"""
        x, bars = self.x, self.bars
        inside = bars[at:at + n - tail]
        steady = all(b["kind"] == "steady" for b in inside)
        shift = early_or_late(self.around(at, n, owner_range), self.d)
        frames = n * self.bar
        early = first_attack(x, inside[0]["a"] + shift)
        lead = LEAD if early is None else min(max(LEAD, 0.003 - early), 0.03)
        a = (inside[0]["a"] + shift - lead) * SR
        pull, takes, before = 0.0, 1, ()
        clean = self.again.pad(at, n, self.bar, a / SR, loop) if self.again and steady and not tail else None
        if clean:                                              # the drums come from a loop: all its repeats on top of each other
            clip, takes = clean
        elif steady:
            s = max(int(round(a)), 0)
            clip = x[s:s + frames].copy()
            before = x[max(s - CROSS, 0):s]
        else:
            b = (inside[-1]["b"] + shift - lead) * SR + tail * self.true * SR
            pull = (b - a) / frames - 1
            clip = stretch(x, max(a, 0), min(b, len(x) - 1), frames)
            before = x[max(int(a) - CROSS, 0):max(int(a), 0)]
        if len(clip) < frames:
            clip = np.vstack([clip, np.zeros((frames - len(clip), 2), "f4")])
        if loop and len(before) == CROSS:
            f = np.sin(np.linspace(0, np.pi / 2, CROSS + 2)[1:-1])[:, None] ** 2
            clip[-CROSS:] = clip[-CROSS:] * (1 - f) + before * f
        elif not loop:
            m = int(SR * (0.35 if tail else 0.006))
            clip[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
        edge = 48                                              # one millisecond, against clicks
        clip[:edge] *= np.linspace(0, 1, edge)[:, None]
        if loop:
            clip[-edge:] *= np.linspace(1, 0, edge)[:, None]
        return clip, dict(start=inside[0]["a"], shift=round(shift * 1000, 1), lead=round(lead * 1000, 1), pull=round(pull * 100, 2), takes=takes)


# --------------------------------------------------------------
# Step 4: Cut and number all pads
# --------------------------------------------------------------
def first_hit(clip):
    """milliseconds until the first hit reaches half of the peak of the first beat, and how full the first 30 ms are"""
    m = np.abs(clip).max(1)
    n = len(m) // 22 * 22
    e = m[:n].reshape(-1, 22).max(1)                           # half-millisecond steps
    peak = e[:300].max() + 1e-12
    hit = int(np.argmax(e > 0.5 * peak)) / 2
    rms = np.sqrt((clip ** 2).mean()) + 1e-12
    return hit, float(np.sqrt((clip[:1323] ** 2).mean()) / rms), float(e[:6].max() / peak), float(peak / (np.percentile(e, 99.5) + 1e-12))


def words(db):
    return "full" if db > -3 else "medium" if db > -8 else "soft"


def cut(x, g, c, columns, offset=0.0, again=None):
    """returns the pads (audio and facts), the grid of pad numbers and the order in which the song plays them"""
    bars, k = g["bars"], Cutter(x, g["bars"], g["d"], g["bpm"], g["pulses"], again)
    parts, owner = c["parts"], c["owner"]
    home = lambda i: next((p.a, p.b) for p in parts if p.a <= i < p.b)
    pads, grid, seen = [], [], {}
    for rows in columns:
        line = []
        for kind, what in rows:
            key = (kind, what if kind == "beat" else what["at"])
            if key not in seen:
                w = c["picked"][what] if kind == "beat" else what
                tail = max(0, w["at"] + w["n"] - len(bars)) if kind == "end" else 0
                if kind == "end":                              # nothing after the last bar belongs to the grid any more
                    tail = w["n"] - sum(1 for q in range(w["at"], min(w["at"] + w["n"], len(bars))) if q == w["at"] or bars[q]["joined"])
                clip, facts = k.piece(w["at"], w["n"], kind == "beat", home(w["at"]), tail)
                seen[key] = len(pads) + 1
                pads.append(dict(number=len(pads) + 1, kind=kind, bars=w["n"], beats=4 * w["n"], clip=clip, at=w["at"], what=what, **facts))
            line.append(seen[key])
        grid.append(line)
    beats = [p for p in pads if p["kind"] == "beat"]
    for p in pads:
        p["rms"] = float(np.sqrt((p["clip"] ** 2).mean()))
    top = max(p["rms"] for p in beats)
    peak = max(float(np.abs(p["clip"]).max()) for p in pads)
    gain = 10 ** (-1 / 20) / max(peak, 1e-9)
    for p in pads:
        p["clip"] = (p["clip"] * gain).astype("f4")
        p["level"] = round(20 * np.log10(p["rms"] / top + 1e-9), 1)
        p["word"] = words(p["level"])
        p["seconds"] = len(p["clip"]) / SR
        p["from"] = round(offset + p["start"], 2)
        hit, head, clipped, rest = first_hit(p["clip"])
        p.update(rest=hit > 45, hit=hit, head=round(head, 2), chopped=round(clipped, 2), opens=round(rest, 2))

    # which pads the song itself plays, in order
    fills = [(p["number"], p["what"]) for p in pads if p["kind"] == "fill"]
    number = {p["what"]: p["number"] for p in pads if p["kind"] == "beat"}
    order = []
    from pads import alike
    for j, p in enumerate(parts):
        beat = number.get(owner[j])
        out = next((f for f in c["fills"] if f["end"] == p.b), None)
        near = None
        if out is not None and fills:
            near = max(fills, key=lambda q: float(alike(q[1]["look"], out["look"])) + (0.08 if q[1]["off"] == owner[j] else 0) + (1 if q[1] is out else 0))[0]
        if order and order[-1]["beat"] == beat and order[-1]["fill"] is None:
            order[-1].update(until=round(offset + bars[p.b - 1]["b"], 1), fill=near)
        elif order and order[-1]["beat"] == beat and order[-1]["fill"] is not None and p.b - p.a < 4 and near is None:
            order[-1]["until"] = round(offset + bars[p.b - 1]["b"], 1)
        else:
            order.append(dict(at=round(offset + bars[p.a]["a"], 1), until=round(offset + bars[p.b - 1]["b"], 1), beat=beat, fill=near))
    end = next((p["number"] for p in pads if p["kind"] == "end"), None)
    if end and order:
        order[-1]["fill"] = end
    return pads, grid, order, k
