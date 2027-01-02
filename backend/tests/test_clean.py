"""Pads that are good to listen to: from places where nobody claps, a clear filler for every beat, and soft parts that can still be heard."""
import numpy as np

import cut
import grid
import pads
from conftest import HAT, KICK, SNARE, SR, TOM
from test_live import clips, drummer
from test_repeats import run

BPM = 126                                                      # a sixteenth is a whole number of samples here
BAR = 240 / BPM
BEAT = [(0, KICK, 0.7), (10, KICK, 0.6), (4, SNARE, 0.45), (12, SNARE, 0.45)]
HATS = [(s, HAT, 0.13) for s in range(0, 16, 2)]
ROLL = [(s, TOM, 0.3 + 0.02 * s) for s in range(0, 16, 2)]


def song(pattern, bars=48, clap=(), soft=()):
    """clap: bars in which everybody claps along. soft: bars that are played with a quarter of the strength"""
    x, beat, down, _ = drummer(bpm=BPM, bars=bars, sway=0, human=0, pattern=lambda b: [(s, v, g * (0.25 if b in soft else 1)) for s, v, g in pattern(b)])
    rng = np.random.default_rng(4)
    many = rng.normal(size=int(0.6 * SR)) * np.exp(-np.arange(int(0.6 * SR)) / SR / 0.2)             # many hands, and a hall that rings
    for b in clap:
        for s in range(8):
            a = int((1.3 + b * BAR + s * BAR / 8 + 0.012 * rng.normal()) * SR)
            x[a:a + len(many)] += 0.06 * many[:, None].astype("f4")
    return x, beat, down


def starts(made, kind):
    return [(round((p["from"] - 1.3) / BAR), p["bars"]) for p in made.result["pads"] if p["kind"] == kind]


# --------------------------------------------------------------
# Claps
# --------------------------------------------------------------
def test_the_same_beat_is_taken_from_the_place_without_claps():
    clap = range(16, 32)
    made = run(*song(lambda b: HATS + (ROLL if b % 8 == 7 else BEAT), clap=clap))
    beats, fills = starts(made, "beat"), starts(made, "fill")
    assert beats and all(at + n <= 16 or at >= 32 for at, n in beats)
    assert fills and all(at not in clap for at, _ in fills)


def test_how_clean_a_bar_is():
    x, beat, down = song(lambda b: HATS + BEAT, clap=range(16, 32))
    g = grid.read(beat, down, x)
    neat, _ = pads.sound(g["bars"], g["d"])
    where = np.array([round((b["a"] - 1.3) / BAR) for b in g["bars"]])
    assert neat[(where < 15) | (where > 32)].min() > 0.9 and neat[(where > 16) & (where < 31)].max() < 0.5


# --------------------------------------------------------------
# Light beats and the start of a song
# --------------------------------------------------------------
def test_a_light_beat_of_two_bars_gets_its_own_pad():
    """the kick rests in every second bar. In a song that repeats every bar this must not be taken for a filler"""
    light = range(24, 34)
    made = run(*song(lambda b: [(0, KICK, 0.7), (6, TOM, 0.2)] + HATS[:5] if b in light and b % 2 == 0 else [(8, TOM, 0.25)] + HATS[:5] if b in light else HATS + (ROLL if b % 12 == 11 else BEAT)))
    mine = [(at, n) for at, n in starts(made, "beat") if at in light]
    assert mine and all(n % 2 == 0 and at % 2 == 0 for at, n in mine)                          # both bars, and the one with the kick comes first
    assert all(at not in light[1:] for at, _ in starts(made, "fill"))


def test_the_first_bars_are_no_filler():
    """the band only gets going: two hits, a hole, then the song starts"""
    made = run(*song(lambda b: [(0, KICK, 0.45), (12, TOM, 0.37)] if b == 2 else HATS + (ROLL if b % 12 == 11 else BEAT)))
    assert min(at for at, _ in starts(made, "fill")) >= pads.RUN_UP


def test_a_part_from_the_middle_keeps_its_first_filler():
    """somebody chose a part of a song that runs already. Its filler in bar 3 is as good as every other one"""
    made = run(*song(lambda b: HATS + (ROLL if b == 2 else BEAT)))
    assert [at for at, _ in starts(made, "fill")][:1] == [2]


def test_every_beat_has_a_filler():
    other = HATS + [(0, KICK, 0.7), (6, KICK, 0.6), (8, SNARE, 0.45), (14, TOM, 0.3)]
    made = run(*song(lambda b: HATS + (ROLL if b in (11, 23) else BEAT) if b < 24 else other))                           # the second beat never leaves for a filler
    kinds = {p["number"]: p["kind"] for p in made.result["pads"]}
    column = [kinds[n] for n in made.result["columns"][0]]
    assert column[:4] == ["beat", "fill", "beat", "fill"]


# --------------------------------------------------------------
# Loudness
# --------------------------------------------------------------
def heard(made):
    sound = clips(made)
    assert max(np.abs(c).max() for c in sound.values()) < cut.PEAK + 1e-3
    return np.array([cut.loudness(sound[p["number"]]) for p in made.result["pads"] if p["kind"] == "beat"])


def test_soft_parts_come_half_of_the_way(monkeypatch):
    """four beats, each played with another strength. The order of loud and soft stays"""
    how = [0.45, 1.0, 0.25, 0.7]
    ways = [[(6, KICK, 0.6), (8, SNARE, 0.45)], [(10, KICK, 0.6), (4, SNARE, 0.45), (12, SNARE, 0.45)], [(3, TOM, 0.5), (6, TOM, 0.5), (12, SNARE, 0.4)], [(8, KICK, 0.6), (4, TOM, 0.4), (14, SNARE, 0.4)]]
    sound = song(lambda b: [(s, v, g * how[b // 12]) for s, v, g in HATS + [(0, KICK, 0.7)] + ways[b // 12]])
    made = run(*sound)
    after = heard(made)
    monkeypatch.setattr(cut, "NEARER", 0)                      # as it was played
    before = heard(run(*sound))
    assert len(before) == 4 and before.max() - before.min() > 8
    assert np.allclose(after.max() - after, (before.max() - before) / 2, atol=0.8)
    assert min(p["level"] for p in made.result["pads"]) < -8   # the page still tells how it was played
