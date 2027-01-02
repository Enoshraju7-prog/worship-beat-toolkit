"""Cut the chosen bars out of the drum track with the exact length the app expects, number the pads and check them."""
import numpy as np
from scipy.ndimage import minimum_filter1d
from scipy.signal import lfilter

SR = 44100
LEAD = 0.014                     # every pad starts 14 ms before the beat, so that the first hit is complete
CROSS = 441                      # 10 ms: the end of a loop flows into its own start
PEAK = 10 ** (-1 / 20)           # no hit is louder than 1 dB below the most a file can hold
LOUD, LIFT = -13.5, 3.0          # so loud is the loudest beat of every song (in LUFS, the measure of radio and streaming), but never lifted by more than 3 dB
NEARER = 0.5                     # a soft pad comes half of the way up to the loudest beat: a verse stays softer than a chorus, but on a stage it can be heard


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
def hits_in(d, a, b, apart=0.05):
    """where the hits between a and b (seconds) begin. The strong ones are found first, so that no small noise can hide them"""
    v = np.convolve(d.all, np.ones(3) / 3, "same")
    i, j = max(int(a * d.rate), 3), min(int(b * d.rate), len(v) - 4)
    if j <= i:
        return np.zeros(0)
    least, out = 0.18 * np.percentile(v[i:j], 97), []
    tops = [k for k in range(i, j) if v[k] > least and v[k] == v[k - 3:k + 4].max()]
    for k in sorted(tops, key=lambda k: -v[k]):
        if all(abs(k - q) > apart * d.rate for q in out):
            out.append(k)
    return np.sort(out) / d.rate - 0.007                       # the sound rises for a moment before it is strongest


def mend(hit, need, calm=0.022, fade=353, most=529):
    """one hit with its echo, made a little shorter or longer. The start stays as it is. Further back, where two moments sound alike, a few
    milliseconds are left out or played twice. So the drum keeps its pitch, which it would lose if the recording ran faster or slower"""
    while len(hit) != need:
        have = len(hit)
        step = int(np.clip(have - need, -most, most))          # above 0: leave out, below 0: play twice
        first = max(min(int(calm * SR), have // 3), -step)
        last = have - fade - max(step, 0) - 88
        if last <= first:                                      # too short for that
            at = np.arange(need) * (have - 1) / max(need - 1, 1)
            i = np.clip(at.astype(int), 0, have - 2)
            f = (at - i)[:, None]
            return (hit[i] * (1 - f) + hit[i + 1] * f).astype("f4")
        k = np.arange(first, last, 12)
        window = np.lib.stride_tricks.sliding_window_view(hit, fade, 0)[:, :, ::4]
        here, there = window[k], window[k + step]
        k = int(k[int(np.argmin(((here - there) ** 2).sum((1, 2)) + 0.05 * (here ** 2 + there ** 2).sum((1, 2))))])
        f = (np.sin(np.linspace(0, np.pi / 2, fade + 2)[1:-1]) ** 2)[:, None].astype("f4")
        hit = np.concatenate([hit[:k], hit[k:k + fade] * (1 - f) + hit[k + step:k + step + fade] * f, hit[k + step + fade:]])
    return hit


def on_the_clock(x, a, b, beats, frames, d):
    """what a live drummer played from a to b (samples), put on an exact speed. beats: the drummer's own beats from a to b, in samples. Every hit
    moves as a whole, and stays as early or as late inside its beat as it was played"""
    clock = np.linspace(0, frames, len(beats))
    t = hits_in(d, a / SR + 0.03, b / SR - 0.03) * SR
    cuts = np.concatenate([[a], t, [b]]).astype(int)
    outs = np.round(np.interp(cuts, beats, clock)).astype(int)
    outs[0], outs[-1] = 0, frames
    keep = np.r_[True, (np.diff(cuts) > 300) & (np.diff(outs) > 300)]
    keep[-1] = True
    cuts, outs = cuts[keep], outs[keep]
    return np.concatenate([mend(x[i:j], n - m) for i, j, m, n in zip(cuts, cuts[1:], outs, outs[1:])])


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
            beats = np.concatenate([b["beats"][:-1] for b in inside] + [[inside[-1]["b"]]])
            beats = np.append(beats, inside[-1]["b"] + np.arange(1, tail * self.pulses + 1) * self.true / self.pulses)
            beats = np.clip((beats + shift - lead) * SR, 0, len(x) - 1)
            pull = (beats[-1] - beats[0]) / frames - 1
            clip = on_the_clock(x, int(beats[0]), int(beats[-1]), beats, frames, self.d)
            before = x[max(int(beats[0]) - CROSS, 0):int(beats[0])]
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
# Step 4: Every song equally loud
# --------------------------------------------------------------
def loudness(x):
    """how loud it sounds to a person, in LUFS (ITU-R BS.1770): deep tones count less than high ones"""
    y = lfilter([1.5308412, -2.65098, 1.16907908], [1, -1.66365511, 0.71259543], x, axis=0)
    y = lfilter([1, -2, 1], [1, -1.98916967, 0.98919904], y, axis=0)
    return float(-0.691 + 10 * np.log10((y ** 2).mean(0).sum() + 1e-12))


def louder(clip, gain, loop, near=882):
    """the same gain everywhere. Only a single hit that would go over the top is turned down for a moment, 20 ms on both sides"""
    need = np.minimum(1, PEAK / np.maximum(np.abs(clip).max(1) * gain, 1e-9))
    if need.min() < 1:
        edge = "wrap" if loop else "edge"
        k = np.hanning(2 * near + 3)[1:-1]
        low = minimum_filter1d(need, 2 * near + 1, mode="wrap" if loop else "nearest")
        need = np.convolve(np.pad(low, near, mode=edge), k / k.sum(), "valid")
    return (clip * (gain * need)[:, None]).astype("f4")


# --------------------------------------------------------------
# Step 5: Cut and number all pads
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
    peak = [max(float(np.abs(p["clip"]).max()), 1e-9) for p in pads]
    gain = PEAK / max(peak)                                    # first one gain for all pads
    heard = [loudness(p["clip"] * gain) for p in pads]
    best = max(h for h, p in zip(heard, pads) if p["kind"] == "beat")
    gain *= 10 ** (min(max(LOUD - best, 0), LIFT) / 20)
    for p, h, high in zip(pads, heard, peak):                  # then the soft ones come nearer. Their highest hits are turned down by 3 dB at most
        own = min(gain * 10 ** (NEARER * max(best - h, 0) / 20), PEAK / high * 10 ** (LIFT / 20))
        p["clip"] = louder(p["clip"], max(own, gain), p["kind"] == "beat")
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
