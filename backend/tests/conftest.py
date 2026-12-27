"""A made-up song whose right answers are known: 120.5 BPM, beat 1 at 1.137 s, fillers in bars 15, 31 and 47. No real recording and no model is needed."""
import os
import sys

import numpy as np
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "app"))

SR, FPS = 44100, 50
BPM, FIRST, BARS = 120.5, 1.137, 56
BEAT = 60 / BPM


def hit(tone, length, noise, seed, size=6000):
    t = np.arange(size) / SR
    rng = np.random.default_rng(seed)
    return ((1 - noise) * np.sin(2 * np.pi * tone * t) + noise * rng.normal(size=size)) * np.exp(-t / length) * np.minimum(t / 0.0015, 1)


KICK, SNARE, HAT, TOM = hit(58, 0.05, 0.05, 1), hit(190, 0.04, 0.6, 2), hit(8000, 0.012, 0.9, 3), hit(110, 0.07, 0.15, 4)


def make_song():
    """returns the drums and the two curves that the beat network would give"""
    n = int((FIRST + (BARS * 4 + 2) * BEAT) * SR)
    x, beat, down = np.zeros(n, "f4"), np.zeros(int(n / SR * FPS) + 1), np.zeros(int(n / SR * FPS) + 1)

    def put(sound, at, gain):
        a = int(round(at * SR))
        x[a:a + len(sound)] += (gain * sound[:max(n - a, 0)]).astype("f4")

    for b in range(BARS):
        t = FIRST + b * 4 * BEAT
        filler, second = b % 16 == 15, b >= 32
        for k in range(4):
            at = t + k * BEAT
            f = round(at * FPS)
            beat[f - 1:f + 2] = np.maximum(beat[f - 1:f + 2], [0.3, 0.95, 0.3])
            if k == 0:
                down[f - 1:f + 2] = np.maximum(down[f - 1:f + 2], [0.3, 0.9, 0.3])
            if filler:
                for s in range(4):
                    put(TOM if k else SNARE, at + s * BEAT / 4, 0.35 + 0.1 * s)
                continue
            put(HAT, at, 0.12)
            put(HAT, at + BEAT / 2, 0.10)
            if k in (0, 2):
                put(KICK, at, 0.7 if k == 0 else 0.55)
            else:
                put(SNARE, at, 0.45)
            if second:                                         # the second half of the song plays another beat
                put(KICK, at + BEAT / 2, 0.4)
                put(HAT, at + BEAT / 4, 0.10)
    rng = np.random.default_rng(9)
    x += (0.002 * rng.normal(size=n)).astype("f4")
    return np.stack([x, 0.9 * x], 1), beat, down


@pytest.fixture(scope="session")
def song():
    return make_song()


@pytest.fixture(scope="session")
def pads_of_song(song):
    import cut
    import grid
    import pads
    drums, beat, down = song
    g = grid.analyse(beat, down, drums)
    c = pads.choose(g["bars"], g["d"], g["bpm"], g["pulses"])
    columns = pads.layout(c, pads.ending(c, g["bars"], g["d"]))
    made, places, order, k = cut.cut(drums, g, c, columns, 0.0)
    return g, made, places, order, k
