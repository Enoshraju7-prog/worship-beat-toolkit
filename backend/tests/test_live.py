"""A band without a click track: the drummer gets faster and slower. And beats that take two bars."""
import io
import zipfile

import numpy as np
import pytest
import soundfile as sf

import cut
import grid
import pads
import repeats
from conftest import FPS, HAT, KICK, SNARE, SR, TOM
from test_repeats import run


def drummer(bpm=95.0, bars=48, sway=0.04, human=0.004, pattern=None, seed=3):
    """a made-up live song. sway: how much faster and slower it gets. human: how far single hits wander, in seconds.
    pattern(bar) -> [(sixteenth, sound, how loud)]. Returns the drums, the two curves of the beat network and the true time of every beat"""
    rng = np.random.default_rng(seed)
    k = np.arange(bars * 4 + 4)
    speed = bpm * (1 + sway * np.sin(2 * np.pi * k / 61) + sway / 3 * np.sin(2 * np.pi * k / 17))
    times = 1.3 + np.concatenate([[0], np.cumsum(60 / speed[:-1])])
    n = int((times[bars * 4] + 1) * SR)
    x, beat, down = np.zeros(n, "f4"), np.zeros(int(n / SR * FPS) + 1), np.zeros(int(n / SR * FPS) + 1)
    plain = lambda b: [(s, HAT, 0.13) for s in range(0, 16, 2)] + ([(s, TOM, 0.3 + 0.02 * s) for s in range(0, 16, 2)] if b % 12 == 11 else [(0, KICK, 0.7), (10, KICK, 0.6), (4, SNARE, 0.45), (12, SNARE, 0.45)])
    for i, t in enumerate(times[:bars * 4]):
        f = round(t * FPS)
        near = np.arange(f - 2, f + 3)
        beat[near] = np.maximum(beat[near], 0.95 * np.exp(-(near - t * FPS) ** 2))
        if i % 4 == 0:
            down[near] = np.maximum(down[near], 0.9 * np.exp(-(near - t * FPS) ** 2))
    for b in range(bars):
        for s, sound, gain in (pattern or plain)(b):
            a = int((np.interp(b * 4 + s / 4, k, times) + human * rng.normal()) * SR)
            x[a:a + len(sound)] += (gain * sound[:n - a]).astype("f4")
    return np.stack([x, 0.9 * x], 1), beat, down, times[:bars * 4 + 1]


def clips(song):
    """the sound of every pad, out of the finished file"""
    z = zipfile.ZipFile(io.BytesIO(song.file))
    return {p["number"]: sf.read(io.BytesIO(z.read(f"samples/{p['number']:02d}.wav")), dtype="f4")[0] for p in song.result["pads"]}


# --------------------------------------------------------------
# A drummer without a click
# --------------------------------------------------------------
@pytest.mark.parametrize("sway", [0.02, 0.05])
def test_the_beats_follow_a_live_drummer(sway):
    x, beat, down, times = drummer(sway=sway)
    g = grid.read(beat, down, x)
    ones = np.array([b["a"] for b in g["bars"]])
    far = np.array([np.abs(ones - t).min() for t in times[4:-8:4]])
    assert np.median(far) < 0.008 and np.percentile(far, 90) < 0.02


def test_the_pads_of_a_live_drummer_fit_the_clock():
    """inside every loop the hits stand where an exact clock has its eighths. So the end runs into the start without a jump"""
    x, beat, down, _ = drummer()
    song = run(x, beat, down)
    sound = clips(song)
    for p in song.result["pads"]:
        if p["kind"] == "beat":
            d, n = grid.Drums(np.concatenate([sound[p["number"]]] * 2)), p["bars"] * 8
            places = cut.LEAD + np.arange(1, 2 * n) * len(sound[p["number"]]) / SR / n
            off = np.array([np.argmax(d.all[int((t - 0.045) * d.rate):int((t + 0.045) * d.rate)]) / d.rate - 0.045 for t in places])
            assert np.percentile(np.abs(off - np.median(off)), 90) < 0.014


def test_a_drum_keeps_its_pitch():
    """6 % faster with a tape would be a whole step higher. Here only the echo gets shorter"""
    t = np.arange(int(0.45 * SR)) / SR
    drum = np.stack([np.sin(2 * np.pi * 110 * t) * np.exp(-t / 0.2)] * 2, 1).astype("f4")
    for need in (0.94, 1.0, 1.06):
        y = cut.mend(drum, int(len(drum) * need))
        tone = np.fft.rfft(y[:, 0] * np.hanning(len(y)), 1 << 19)
        assert len(y) == int(len(drum) * need) and np.array_equal(y[:900], drum[:900])
        assert abs(np.argmax(np.abs(tone)) * SR / (1 << 19) - 110) < 1


def test_a_very_short_hit_is_fitted_too():
    assert len(cut.mend(np.ones((500, 2), "f4"), 430)) == 430


# --------------------------------------------------------------
# A beat that takes two bars
# --------------------------------------------------------------
def two_bars(b):
    """bar A has the strong kick on beat 1, bar B answers without one. Every 12 bars another drum joins in, and bar 20 is a rest"""
    if b == 20:
        return []
    hats = [(s, HAT, 0.13) for s in range(0, 16, 2)]
    more = [[], [(6, SNARE, 0.3), (14, SNARE, 0.3)], [(2, TOM, 0.4), (6, TOM, 0.4), (14, TOM, 0.3)], [(3, SNARE, 0.35), (7, TOM, 0.4), (11, SNARE, 0.35)]][b // 12 % 4]
    return hats + more + ([(0, KICK, 0.9), (8, SNARE, 0.45)] if b % 2 == 0 else [(4, TOM, 0.35), (8, SNARE, 0.45), (12, KICK, 0.4)])


def test_every_pad_begins_with_the_same_bar_of_a_two_bar_beat():
    """or the beat would jump by one bar on the way from pad to pad"""
    x, beat, down, _ = drummer(bpm=118, sway=0, human=0, pattern=two_bars)
    song = run(x, beat, down)
    beats = [clips(song)[p["number"]] for p in song.result["pads"] if p["kind"] == "beat"]
    low = [float(np.abs(np.convolve(c[:2600, 0], np.ones(200) / 200, "valid")).max()) for c in beats]       # only the kick is so deep
    assert len(beats) >= 2 and all(len(c) >= 2 * 4 * 60 / 118 * SR - 2 for c in beats)
    assert min(low) > 0.5 * max(low)


def test_a_clean_loop_is_not_cut_into_crumbs():
    """a loop is the same every time. One more small hit here and there is no other beat"""
    small = lambda b: [(s, HAT, 0.13) for s in range(0, 16, 2)] + [(0, KICK, 0.7), (10, KICK, 0.6), (4, SNARE, 0.45), (12, SNARE, 0.45)] + ([(15, HAT, 0.02)] if b % 11 in (3, 4, 5, 9) else [])
    x, beat, down, _ = drummer(bpm=120, sway=0, human=0, pattern=small)
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    c = pads.choose(g["bars"], g["d"], g["bpm"], g["pulses"], count=again.count)
    assert len(c["parts"]) <= 2


# --------------------------------------------------------------
# How loud the pads are
# --------------------------------------------------------------
def test_a_nearly_silent_bar_is_no_filler():
    hole = lambda b: [(0, HAT, 0.02)] if b % 12 == 11 else [(s, HAT, 0.13) for s in range(0, 16, 2)] + [(0, KICK, 0.7), (10, KICK, 0.6), (4, SNARE, 0.45), (12, SNARE, 0.45)]
    x, beat, down, _ = drummer(bpm=120, sway=0, human=0, pattern=hole)
    assert all(p["level"] > -12 for p in run(x, beat, down).result["pads"])


def test_every_song_is_about_equally_loud():
    x, beat, down, _ = drummer()
    song = run(x, beat, down)
    sound = clips(song)
    loudest = max(cut.loudness(sound[p["number"]]) for p in song.result["pads"] if p["kind"] == "beat")
    assert loudest < cut.LOUD + 0.1
    assert max(np.abs(c).max() for c in sound.values()) < cut.PEAK + 1e-3


@pytest.mark.parametrize("loop", [True, False])
def test_only_the_loudest_hits_are_turned_down(loop):
    rng = np.random.default_rng(1)
    x = (0.1 * rng.uniform(-1, 1, (SR, 2))).astype("f4")
    x[20000:20010], x[40:50] = 0.9, 0.8                        # one hit in the middle, one right at the start
    y = cut.louder(x, 1.4, loop)
    assert np.abs(y).max() <= cut.PEAK + 1e-4
    assert np.allclose(y[5000:17000], 1.4 * x[5000:17000], atol=1e-5)
    assert np.allclose(y[-300:], 1.4 * x[-300:], atol=1e-5) is not loop                     # in a loop the end knows that the loud start comes next
