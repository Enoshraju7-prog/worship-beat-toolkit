"""Which bars become pads: beats that loop cleanly, and real fillers, laid out in three columns in song order."""
import numpy as np

PLACES = 48                      # places in a bar
BODY = [0, 1, 2, 3, 6, 7, 8, 9]  # kick, toms, body and snare, without sticks and cymbals
DEEP = [0, 1, 6, 7]              # only kick and toms: claps do not reach down there
EVEN = ((0.55, -0.17), (0.45, -0.25), (0.0, -1.0))          # how even a beat must be. If nothing is, the next step takes the best there is
HEARD = 0.2                      # drums 14 dB softer than usual in this song are only a trace of other instruments
CALM = 0.1                       # smaller changes than this share of a bar are not another beat
ROUGH = 0.5                      # below this the bars of a song have so little in common that we tell the listener
NEAT = 0.55                      # a filler from a place less clean than this is only taken if there is nothing else
CLEAN = 14                       # between the hits it gets so many dB quieter: a clean bar. With half of that the holes are full of something else
FULL = 6                         # with 6 beats two columns are full. Until then a beat that is played only for a short time gets a pad, too
RUN_UP = 4                       # in the first bars of a song the band may only get going. A hole there, or a bar like all the others, is not a filler yet
HOLE = 0.6                       # a hole: 4.5 dB softer than the beat around it
OWN = 0.9                        # no two bars of a live drummer are the same. There a beat is even if it is nearly as even as the song usually is


# --------------------------------------------------------------
# Step 1: Make a picture of every bar, so that bars can be compared
# --------------------------------------------------------------
def pictures(bars, d):
    """a picture of every bar: hits and loudness of six drum sounds in 48 places"""
    k = np.hanning(7)[1:-1]
    k /= k.sum()
    smooth = np.stack([np.convolve(v, k, "same") for v in d.env])
    rise = np.zeros_like(smooth)
    rise[:, 3:] = np.maximum(0, smooth[:, 3:] - smooth[:, :-3])
    out = []
    for X, shift in ((rise, .5), (smooth, 0)):
        c = np.concatenate([np.zeros((len(X), 1)), np.cumsum(X, 1)], 1)
        rows = []
        for b in bars:
            n = len(b["beats"]) - 1
            per = PLACES // n
            e = np.concatenate([np.linspace(b["beats"][i], b["beats"][i + 1], per + 1)[:-1] for i in range(n)] + [[b["b"]]])
            e = e - shift * (b["b"] - b["a"]) / PLACES
            j = np.clip((e * d.rate).round().astype(int), 0, c.shape[1] - 1)
            rows.append(np.diff(c[:, j], axis=1) / np.maximum(1, 1 if shift else np.diff(j)[None]))
        v = np.stack(rows)
        out.append(v / (np.percentile(v, 97, axis=(0, 2))[None, :, None] + 1e-9))
    return np.concatenate(out, 1).astype("f4")


def alike(a, b):
    """1 = the same bar, 0 = nothing in common"""
    return np.minimum(a, b).sum((-1, -2)) / (np.maximum(a, b).sum((-1, -2)) + 1e-9)


def table(H, chunk=64):
    n = len(H)
    F = H.reshape(n, -1)
    size = F.sum(1)
    out = np.zeros((n, n), "f4")
    for i in range(0, n, chunk):
        low = np.minimum(F[i:i + chunk, None], F[None]).sum(2)
        out[i:i + chunk] = low / (size[i:i + chunk, None] + size[None] - low + 1e-9)
    return out


def oddness(S, reach=12, top=4):
    """how much a bar differs from the beat around it. Fillers, stops and breaks stand out"""
    n = len(S)
    sup = np.zeros(n)
    for i in range(n):
        lo, hi = max(0, i - reach), min(n, i + reach + 1)
        v = np.delete(S[i, lo:hi], i - lo)
        sup[i] = np.sort(v)[-top:].mean() if len(v) >= top else 0
    usual = np.array([np.median(sup[max(0, i - 8):i + 9]) for i in range(n)])
    return usual - sup, sup


def sound(bars, d):
    """how good every bar sounds. First: is it quiet between the hits (1) or never (0)? A drum hit is over quickly. People who clap, cymbals
    that ring all the time and leftovers of a voice fill the holes. Second: how strong the hits are, in dB against the usual of the song"""
    level = 20 * np.log10(d.env[[0, 3, 4, 5]] + 1e-7)          # kick, snare, sticks, cymbals
    low, high = [], []
    for b in bars:
        i = int(b["a"] * d.rate)
        v = level[:, i:max(int(b["b"] * d.rate), i + 3)]
        v = v if v.shape[1] else np.zeros((4, 1))
        low.append(np.percentile(v, 33, axis=1))
        high.append(np.percentile(v, 90, axis=1))
    low, high = np.array(low), np.array(high)
    deep = (high - low)[:, 1:].min(1)
    usual = min(float(np.percentile(deep, 75)), CLEAN)         # in some songs something rings all the time. There only the bars that ring more than usual count
    return 0.15 + 0.85 * np.clip(1 - (usual - deep) / (CLEAN / 2), 0, 1), (high - np.median(high, 0)).clip(-9, 9).mean(1)


def numbers(bars):
    """the number of every bar. Where the bar line has a hole, the missing bars count too"""
    n = [0]
    for a, b in zip(bars, bars[1:]):
        n.append(n[-1] + max(1, round((b["a"] - a["a"]) / (a["b"] - a["a"]))))
    return np.array(n)


def in_twos(S, odd, reach=5):
    """does the beat of this song repeat every bar or every 2 bars? Asked around every bar, and most of them decide"""
    n = len(S) - 2
    calm = np.array([max(odd[i:i + 3]) < 0.045 for i in range(n)], bool)
    more = np.array([S[i, i + 2] - S[i, i + 1] for i in range(n)])
    told = [np.median(more[a:b][calm[a:b]]) for a, b in ((max(0, i - reach), i + reach + 1) for i in range(n)) if calm[a:b].sum() > 3]
    return len(told) > 0 and np.mean(np.array(told) > 0.05) > 0.25


# --------------------------------------------------------------
# Step 2: Split the song where the beat changes
# --------------------------------------------------------------
def split_song(H, bars, odd, m=1, least=4, cost=1.0):
    """cut the song where the beat changes: the best cuts for the whole song at once"""
    n = len(H)
    F = H.reshape(n, -1)
    if m > 1:                                                  # a 2-bar pattern: look at two bars together
        F = np.stack([F[max(0, min(i, n - m)):max(0, min(i, n - m)) + m].mean(0) for i in range(n)])
    F = F - F.mean(0)
    u, s, _ = np.linalg.svd(F, full_matrices=False)
    keep = min(24, len(s))
    X = u[:, :keep] * s[:keep]
    w = np.where(odd > 0.045, 0.15, 1.0)                       # fillers do not decide where a beat changes
    c0 = np.concatenate([[0], np.cumsum(w)])
    c1 = np.concatenate([np.zeros((1, keep)), np.cumsum(X * w[:, None], 0)])
    c2 = np.concatenate([[0], np.cumsum((X ** 2).sum(1) * w)])
    walls = np.zeros(n + 1, int)                               # a part never runs across a hole in the bar line
    for i in range(1, n + 1):
        walls[i] = i - 1 if i > 1 and not bars[i - 1]["joined"] else walls[i - 1]
    step = [((X[i] - X[i - m]) ** 2).sum() for i in range(m, n) if odd[i] < 0.045 and odd[i - m] < 0.045]
    noise = max(np.median(step) if len(step) else 1.0, CALM * np.median((X ** 2).sum(1)))     # a loop is the same every time. Then the smallest thing would count as a change
    fine = cost * 4 * noise
    best, back = np.full(n + 1, np.inf), np.zeros(n + 1, int)
    best[0] = 0
    for j in range(1, n + 1):
        i = np.arange(walls[j], j)
        ww = c0[j] - c0[i]
        sse = c2[j] - c2[i] - ((c1[j] - c1[i]) ** 2).sum(1) / np.maximum(ww, 1e-9)
        v = best[i] + sse + fine + np.where(i > walls[j], np.maximum(0, least - (j - i)) * fine * 0.5, 0)
        k = int(np.argmin(v))
        best[j], back[j] = v[k], i[k]
    cuts, j = [], n
    while j > 0:
        cuts.append((int(back[j]), j))
        j = back[j]
    return cuts[::-1]


def tidy(cuts, H, odd, bars):
    """move every cut to the bar where the beat really changes"""
    cuts = [list(c) for c in cuts]
    mid = [np.median(H[[i for i in range(a, b) if odd[i] < 0.045] or range(a, b)], 0) for a, b in cuts]
    for x in range(len(cuts) - 1):
        (a, b), (c, e) = cuts[x], cuts[x + 1]
        if b != c or not bars[c]["joined"]:
            continue
        lo, hi = max(a + 3, b - 3), min(e - 3, b + 3)
        if hi <= lo:
            continue
        i = np.arange(lo, hi)
        left, right = alike(H[i], mid[x]), alike(H[i], mid[x + 1])
        best = max(range(lo, hi + 1), key=lambda k: left[:k - lo].sum() + right[k - lo:].sum() + 0.02 * (k == b))
        cuts[x][1] = cuts[x + 1][0] = best
    return [tuple(c) for c in cuts]


def pairs(S, bars, more=0.05, least=3):
    """stretches with a beat of 2 bars in a song that repeats every bar. Often the kick rests in every second bar: a light verse or a break"""
    n, out, i = len(S) - 2, [], 0
    next_, after = np.array([S[k, k + 1] for k in range(n + 1)]), np.array([S[k, k + 2] for k in range(n)])
    two = (after - (next_[:-1] + next_[1:]) / 2 > more) & np.array([bars[k + 1]["joined"] and bars[k + 2]["joined"] for k in range(n)], bool)
    while i < n:
        j = i
        while j < n and two[j]:
            j += 1
        if j - i >= least:                                     # the bars at both ends must belong to it, too
            good = np.flatnonzero(after[i:j] > np.median(after[i:j]) - 0.1) + i
            if good[-1] - good[0] + 1 >= least and np.median(after[i:j]) > 0.8 * np.median(next_):           # and it must really come back after 2 bars
                out.append((int(good[0]), int(good[-1]) + 3))
        i = j + 1
    return out


def insert(cuts, more, bars, least=3):
    """these stretches become parts of their own. A cut that is only a bar or two away from them goes"""
    edges = {0, len(bars)} | {a for a, _ in cuts}
    for a, b in more:
        edges = {e for e in edges if not a - least < e < b + least or e in (0, len(bars)) or not bars[e]["joined"]} | {a, b}
    edges = sorted(edges)
    return list(zip(edges, edges[1:]))


class Part:
    """a stretch of the song with one beat"""

    def __init__(self, a, b, H, odd, m):
        self.a, self.b, self.m = a, b, m
        self.good = np.array([i for i in range(a, b) if odd[i] < 0.045]) if (odd[a:b] < 0.045).sum() >= m else np.arange(a, b)
        self.shape = self.typical(H, self.good)
        self.fit(H)
        core = np.array([i for i in range(a, b) if self.like[i - a] > np.median(self.like) - 0.06])
        if len(core) >= max(2, m):                             # once more, now without the fillers
            self.shape = self.typical(H, core)
            self.fit(H)
        self.usual = float(np.median(np.sort(self.like)[len(self.like) // 3:]))
        self.solid = float(np.median(np.sort(self.body)[len(self.body) // 3:]))
        self.gone = 0.6 * (self.solid - self.body) + 0.4 * (self.usual - self.like)              # how far each bar leaves the beat

    def typical(self, H, idx):
        out = []
        for r in range(self.m):
            i = idx[(idx - self.a) % self.m == r]
            out.append(np.median(H[i], 0) if len(i) else np.median(H[idx], 0))
        return np.stack(out)

    def fit(self, H):
        i = np.arange(self.a, self.b)
        t = self.shape[(i - self.a) % self.m]
        self.like = alike(H[i], t)
        self.body = alike(H[i][:, BODY], t[:, BODY])


def tiled(p):
    return np.concatenate([p.shape] * (2 // p.m))


# --------------------------------------------------------------
# Step 3: Which parts play the same beat?
# --------------------------------------------------------------
def same_beat(p, q, rows=slice(None)):
    """how alike two beats are, whichever of their bars comes first. rows: only these drums"""
    x, y = tiled(p)[:, rows], tiled(q)[:, rows]
    return max(float(alike(x, np.roll(y, k, 0)).mean()) for k in (0, 1))


def first_bars(H, no, parts, fills):
    """a beat of 2 bars: which of them is the first one? The bar with the strong kick on beat 1. All parts of a song are decided together:
    if one pad began with the other bar, the beat would jump by one bar on the way from pad to pad"""
    halves = np.stack([[np.median(H[[i for i in range(p.a, p.b) if no[i] % 2 == r] or [p.a]], 0) for r in (0, 1)] for p in parts])
    kick = halves[:, :, :2, :3].sum((2, 3))                    # kick and low drum at the very start of the bar
    pull = (kick[:, 0] - kick[:, 1]) / (kick.sum(1) + 0.15 * kick.max() + 1e-9)          # above 0: the bars with an even number are the first ones
    for j, p in enumerate(parts):
        near = [(0 if p.a <= f["end"] <= p.b else min(abs(f["end"] - p.a), abs(f["end"] - p.b)), f) for f in fills]
        hint = sum((1 if no[f["end"]] % 2 == 0 else -1) * f["power"] * np.exp(-far / 12) for far, f in near)         # a phrase often starts after a filler
        pull[j] += 0.15 * np.tanh(hint) + 0.03 * (1 if no[p.a] % 2 == 0 else -1)
    same = np.array([[float(alike(x, y).mean() - alike(x, y[::-1]).mean()) for y in halves] for x in halves])       # above 0: both parts count the same way
    long = np.array([min(p.b - p.a, 16) for p in parts], float)
    np.fill_diagonal(same, 0)
    def best(way):
        for _ in range(12):
            old = way.copy()
            for j in range(len(parts)):
                way[j] = 1 if pull[j] + 6 * (same[j] * long * way).sum() / long.sum() >= 0 else -1
            if (way == old).all():
                break
        return float((long * pull * way).sum() + 3 * (way * long) @ same @ (way * long) / long.sum()), way
    _, way = max((best(w) for w in (np.where(pull >= 0, 1, -1), np.ones(len(parts), int), -np.ones(len(parts), int))), key=lambda v: v[0])
    for p, w in zip(parts, way):
        p.first = 0 if w > 0 else 1


def likeness(H, parts):
    """how well the beat of every part describes every bar of the song"""
    out = np.zeros((len(H), len(parts)), "f4")
    i = np.arange(len(H))
    for j, p in enumerate(parts):
        v = np.stack([alike(H, s) for s in tiled(p)])
        ways = np.stack([v[(i + k) % 2, i] for k in (0, 1)])
        soft = np.stack([np.convolve(np.pad(w, 3, mode="edge"), np.ones(7) / 7, "valid") for w in ways])
        out[:, j] = ways[np.argmax(soft, 0), i]
    return out


# --------------------------------------------------------------
# Step 4: The best loop and the real fillers of a part
# --------------------------------------------------------------
def loop_in(p, H, n, count, no, neat, hits):
    """the cleanest n bars of a part. count: how often every bar comes back as the very same recording"""
    best = None
    for k in range(p.a, p.b - n + 1):
        if p.m == 2 and no[k] % 2 != p.first:
            continue
        v = p.like[k - p.a:k - p.a + n]
        back = float(alike(H[k], H[k + n])) if k + n < p.b else p.usual - 0.03                  # what followed the loop is what comes next
        score = 0.42 * v.mean() + 0.43 * v.min() + 0.15 * back + 0.01 * (k + n - p.a) / (p.b - p.a)
        score += 0.004 * float(hits[k:k + n].mean()) - 0.12 * (1 - float(neat[k:k + n].mean()))      # the same beat from the place where it sounds best
        again = int(count[k:k + n].min())
        score += (0.05 + 0.002 * again) * (again > 2)          # it can be cleaned with its repeats
        if best is None or score > best["score"]:
            best = dict(at=k, n=n, score=float(score), worst=float(v.min() - p.usual), proven=again > 2)
    return best


def fills_in(p, bars, usual=0.0):
    """bars that leave the beat for a moment and lead back or on. A crash on beat 1 alone is not a filler. usual: how loud the drums of the song are"""
    out = []
    loud = np.array([b["loud"] for b in bars[p.a:p.b]])
    odd = (p.gone > 0.045) & (loud > max(0.15 * np.median(loud), 0.33 * usual))            # a very soft bar is only a hole on a pad
    i = 0
    while i < len(odd):
        if not odd[i]:
            i += 1
            continue
        j = i
        while j + 1 < len(odd) and odd[j + 1]:
            j += 1
        end = p.a + j + 1
        leads = end < len(bars) and bars[end]["joined"]
        opening = i == 0 and p.a > 0 and bars[p.a]["joined"]
        if (j - i < 4 or end == p.b) and leads and not (opening and j == 0 and p.gone[0] < 0.12):
            g = p.gone[max(i, j - 1):j + 1]
            out.append(dict(run=j - i + 1, end=end, kind=bars[end - 1]["kind"], leaves=end == p.b,
                            power=float(g.max() + 0.03 * ((end - p.a) % 4 == 0) + 0.05 * (end == p.b))))
        i = j + 1
    return out


def opens_well(d, t):
    """a beat that starts with its first hit. Some patterns leave beat 1 empty: hard to start from"""
    i = int(t * d.rate)
    e = d.loud[max(i - 8, 0):i + int(0.25 * d.rate)]
    return len(e) > 20 and e[:8 + int(0.045 * d.rate)].max() > 0.5 * e.max()


def beat_bars(bar):
    """how many bars a beat pad gets: about 5 to 10 seconds"""
    return 4 if bar <= 2.6 else 2


# --------------------------------------------------------------
# Step 5: Choose the pads of the song
# --------------------------------------------------------------
def choose(bars, d, bpm, pulses=4, most=7, count=None):
    count = np.zeros(len(bars), int) if count is None else count
    H = pictures(bars, d)
    S = table(H)
    odd, _ = oddness(S)
    bar = 60 / bpm * pulses
    no, m = numbers(bars), 2 if in_twos(S, odd) else 1
    cuts = tidy(split_song(H, bars, odd, m), H, odd, bars)
    twos = pairs(S, bars) if m == 1 else []
    parts = [Part(a, b, H, odd, min(2 if (a, b) in twos else m, b - a)) for a, b in insert(cuts, twos, bars) if b > a]
    usual = float(np.median([b["loud"] for b in bars]))
    fills = [f for p in parts for f in fills_in(p, bars, usual)]
    first_bars(H, no, parts, fills)
    exact = float(np.median(np.concatenate([[p.usual] * (p.b - p.a) for p in parts])))
    neat, hits = sound(bars, d)
    like = likeness(H, parts)
    n = beat_bars(bar)
    calm = np.mean([b["kind"] == "steady" for b in bars]) > 0.5

    # one candidate loop per part
    loops = []
    for j, p in enumerate(parts):
        best = None
        for size in (n, n // 2, 1):
            w = loop_in(p, H, size, count, no, neat, hits) if size >= p.m and (size > 1 or best is None or n == 2) else None
            if w and (best is None or (best["worst"] < -0.10 and w["score"] > best["score"] + 0.05)):
                best = w
        if best:
            good = np.clip(1 + 2.5 * min(0, best["worst"] + 0.04), 0.4, 1) * np.clip((best["score"] - 0.35) / max(exact - 0.35, 0.1), 0.3, 1.1)
            good *= (1 if best["n"] == n else 0.93) * (0.7 if calm and bars[best["at"]]["kind"] == "loose" else 1)
            good *= 1 if opens_well(d, bars[best["at"]]["a"]) else 0.45
            pure = float(neat[best["at"]:best["at"] + best["n"]].mean())
            best.update(part=j, neat=pure, good=float(good * pure), loud=float(np.median([b["loud"] for b in bars[best["at"]:best["at"] + best["n"]]])))
            loops.append(best)
    loops = [w for w in loops if w["loud"] > HEARD * usual] or loops
    for step, (even, worst) in enumerate(EVEN):
        fine = [w for w in loops if parts[w["part"]].usual > min(even, OWN * exact) and w["worst"] > worst]
        if fine:
            break
    if not fine:
        return None
    clear = [w for w in fine if w["neat"] >= NEAT]             # people clap along, but the same kicks are played somewhere without them: then only that place counts
    fine = [w for w in fine if w["neat"] >= NEAT or not any(same_beat(parts[w["part"]], parts[v["part"]], DEEP) > min(exact - 0.05, 0.8) for v in clear)]

    # take the beats that together describe most of the song
    weight = np.where(odd > 0.045, 0.3, 1.0)
    for a, b in twos:                                          # only a few bars, but they are a beat and not a filler
        weight[a:b] = 1
    have = np.full(len(bars), min(max(0.45, exact - 0.35), 0.7 * exact))
    picked, left = [], fine
    while left and len(picked) < most:
        gain = [float((weight * np.maximum(0, like[:, w["part"]] - have)).sum() * w["good"] ** 1.5) for w in left]
        k = int(np.argmax(gain))
        w = left.pop(k)
        if picked and gain[k] < (0.007 if len(picked) >= FULL else 0.004) * weight.sum():
            break
        have = np.maximum(have, like[:, w["part"]])
        if picked and max(same_beat(parts[w["part"]], parts[v["part"]]) for v in picked) > exact + 0.03:
            continue                                           # the same beat again: no need for a second pad
        w["gain"] = gain[k]
        picked.append(w)
    main = picked[0]
    picked.sort(key=lambda w: w["at"])

    # which pad belongs to which part of the song
    cols = [w["part"] for w in picked]
    owner = [int(np.argmax([np.median(like[p.a:p.b, c]) for c in cols])) for p in parts]
    keep = []
    for f in fills:
        j = next(i for i, p in enumerate(parts) if p.a < f["end"] <= p.b)
        j0 = f["end"] - 2
        size = 2 if bar < 2.0 and f["run"] >= 2 and parts[j].a <= j0 and parts[j].gone[j0 - parts[j].a] > 0.15 else 1    # fast songs: two bars if both are really a filler
        at = f["end"] - size
        if not all(bars[q]["joined"] for q in range(at + 1, f["end"])) or (calm and f["kind"] == "loose"):
            continue
        if (parts[j].a, parts[j].b) in twos and f["power"] < 0.2:
            continue                                           # in a light beat with rests, every second bar looks a little like a filler
        nxt = j + 1 if f["end"] == parts[j].b and j + 1 < len(parts) else j
        sides = [neat[max(0, at - 4):at], neat[f["end"]:f["end"] + 4]]                       # a roll is full of hits itself. The bars next to it tell how clean it is there
        near = np.sort(like[parts[j].a:parts[j].b, cols[owner[j]]])[(parts[j].b - parts[j].a) // 3:]                # how well the pad describes the usual bars around
        f.update(part=j, at=at, n=size, off=owner[j], to=owner[nxt], look=H[f["end"] - 1], clean=float(min(np.median(v) for v in sides if len(v))),
                 real=float(np.median(near) - like[f["end"] - 1, cols[owner[j]]]), loud=float(np.mean([b["loud"] for b in bars[at:f["end"]]])))
        if at >= RUN_UP or (f["loud"] > HOLE * picked[owner[j]]["loud"] and f["real"] > 0.1):
            keep.append(f)
    return dict(H=H, parts=parts, fills=keep, picked=picked, main=picked.index(main), owner=owner, like=like, exact=exact, n=n, bar=bar, odd=odd,
                rough=step or exact < ROUGH)


def ending(c, bars, d):
    """the last filler and the final hit, if the song really ends inside the chosen section"""
    last = len(bars) - 1
    p = c["parts"][-1]
    mid = np.median([b["loud"] for b in bars[p.a:p.b]])
    if mid < 0.25 * np.median([b["loud"] for b in bars]):
        return None                                            # the drums fade out long before the song does
    while last > p.a and bars[last]["loud"] < 0.35 * mid:
        last -= 1
    stop = bars[last]["b"]
    after = d.loud[int((stop + 0.6 * c["bar"]) * d.rate):int((stop + 2.2 * c["bar"]) * d.rate)]
    if len(after) < 0.5 * c["bar"] * d.rate or np.sqrt((after ** 2).mean()) > 0.12 * mid or bars[last]["kind"] == "loose":
        return None
    hit = d.loud[int((stop - 0.03) * d.rate):int((stop + 0.4 * c["bar"]) * d.rate)]
    ring = len(hit) and hit.max() > 0.5 * mid                  # a final hit on the next beat 1, ringing out
    n = 3 if ring else 2
    if last + 1 - (n - (1 if ring else 0)) < p.a:
        return None
    return dict(at=last - 1, n=4 if ring else 2, ring=bool(ring))


# --------------------------------------------------------------
# Step 6: Three columns, in song order
# --------------------------------------------------------------
def layout(c, end=None):
    """three columns, six rows: beat, filler, beat, filler ... in song order. Beats and fillers are never mixed"""
    picked, fills, used = c["picked"], c["fills"], []

    def filler(off, to, at, least=0.09, clean=NEAT, other=False):
        """the best unused filler that leaves this beat, if possible towards the next one. other: one that leaves another beat will do, if it is a clear one"""
        best = None
        for f in fills:
            strong = min(f["power"], f["real"]) if other else f["power"]
            if any(f is u for u in used) or (f["off"] != off) != other or strong < least or f["clean"] < clean:
                continue
            twin = max([float(alike(f["look"], u["look"])) for u in used], default=0)
            v = min(strong, 0.4) + (0.10 if to is not None and f["to"] == to else 0) + 0.06 * np.exp(-abs(f["at"] - at) / 16) - 0.5 * max(0, twin - 0.6)
            v -= 0.12 * abs(np.log2(f["loud"] / picked[off]["loud"])) if other else 0             # as loud as the beat before it
            if best is None or v > best[0]:
                best = (v, f)
        if best:
            used.append(best[1])
            return best[1]

    def after(q, to):
        """a filler for this beat: its own, one of another beat, or a weak one"""
        at = picked[q]["at"]
        return filler(q, to, at + picked[q]["n"]) or filler(q, to, at, 0.12, other=True) or filler(q, to, at, 0.05, 0)

    k = len(picked)
    size = {1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [3, 2, 2]}[k]
    columns, i = [], 0
    for s in size:
        rows = []
        for q in range(i, i + s):
            to = q + 1 if q + 1 < i + s else i if s > 1 else None
            rows.append(("beat", q))
            f = after(q, to)
            if f:
                rows.append(("fill", f))
        columns.append(rows)
        i += s
    order = [c["main"]] + sorted((q for q in range(k) if q != c["main"]), key=lambda q: -picked[q].get("gain", 0))
    def again(q, rows):
        """no new filler left: the best one we already have"""
        have = [f for t, f in rows if t == "fill"]
        rest = [f for f in used if not any(f is h for h in have)]
        return max(rest, key=lambda f: f["power"] + (0.3 if f["off"] == q else 0), default=None)

    while len(columns) < 3:                                    # the same beats with other fillers
        rows = []
        for q in sorted(order[:3 if k > 2 else 2]) if len(columns) == 1 or k < 5 else order[:3]:
            f = filler(q, None, picked[q]["at"]) or again(q, rows)
            rows += [("beat", q)] + ([("fill", f)] if f else [])
        columns.append(rows)
    if end:                                                    # the ending goes last
        if len(columns[-1]) >= 6:
            columns[-1] = columns[-1][:5] if columns[-1][5][0] == "fill" else columns[-1][:4]
    room = lambda rows: 6 - (1 if end and rows is columns[-1] else 0)
    for rows in columns[1:]:                                   # the main beat is within reach in every column
        if ("beat", c["main"]) not in rows and len(rows) < room(rows):
            rows.append(("beat", c["main"]))
    for rows in columns:
        while len(rows) < room(rows):
            last = [q for t, q in rows if t == "beat"]
            f = next((g for g in (filler(q, None, picked[q]["at"]) for q in reversed(last)) if g), None)
            if not f:
                break
            rows.append(("fill", f))
    if end:
        columns[-1].append(("end", end))
    return columns
