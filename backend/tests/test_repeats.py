"""Loops that come back exactly, drums that change all the time, short parts, songs with 3 beats in a bar: everything with drums gets its pads."""
import numpy as np
import pytest

import cut
import fetch
import grid
import pads
import repeats
import workflow
from conftest import FPS, HAT, KICK, SNARE, SR, TOM


def make(bpm=120.5, beats=4, bars=48, first=1.137, voice=0.0, human=0.0, wild=False, silent=(), tail=0.0, seed=5):
    """a made-up song. voice: how loud somebody sings. human: how far the hits wander (seconds). wild: every bar is another one.
    silent: bars without drums. tail: seconds without drums at the end. Returns the sound, the drums alone and the two curves of the beat network"""
    rng = np.random.default_rng(seed)
    beat_ = 60 / bpm
    n = int((first + (bars * beats + 2) * beat_ + tail) * SR)
    x, beat, down = np.zeros(n, "f4"), np.zeros(int(n / SR * FPS) + 1), np.zeros(int(n / SR * FPS) + 1)

    def put(sound, at, gain):
        a = int(round((at + human * rng.normal()) * SR))
        gain = gain * (1 + 8 * human * rng.normal())
        if 0 <= a < n:
            x[a:a + len(sound)] += (gain * sound[:n - a]).astype("f4")

    for b in range(bars):
        t = first + b * beats * beat_
        for k in range(beats):
            f = round((t + k * beat_) * FPS)
            beat[f - 1:f + 2] = np.maximum(beat[f - 1:f + 2], [0.3, 0.95, 0.3])
            if k == 0:
                down[f - 1:f + 2] = np.maximum(down[f - 1:f + 2], [0.3, 0.9, 0.3])
        if b in silent:
            continue
        for s in range(beats * 4):
            at = t + s * beat_ / 4
            if wild:
                if rng.random() < 0.55:
                    put([KICK, SNARE, HAT, TOM][rng.integers(4)], at, rng.uniform(0.15, 0.7))
            elif b % 16 == 15:
                put(TOM, at, 0.35 + 0.02 * s)
            else:
                if s % 2 == 0:
                    put(HAT, at, 0.13)
                if s == 0 or s == 10:
                    put(KICK, at, 0.7)
                elif s % 4 == 0 and (s // 4) % 2 or (beats == 3 and s == 8):
                    put(SNARE, at, 0.45)
    drums = np.stack([x, 0.9 * x], 1)
    if voice:                                                  # syllables of any length, each with another tone
        t = np.arange(n) / SR
        long = rng.integers(SR // 8, SR // 2, n // (SR // 8) + 1)
        tone = np.repeat(rng.uniform(180, 420, len(long)), long)[:n]
        turn = 2 * np.pi * np.cumsum(tone) / SR
        sung = sum(np.sin(q * turn + rng.uniform(0, 6)) / q ** 0.7 for q in range(1, 14)) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * t))
        sung = sung + 0.5 * rng.normal(size=n)
        x = x + (voice * sung).astype("f4")
    return np.stack([x, 0.9 * x], 1), drums, beat, down


def run(x, beat, down, loud=None, **more):
    """steps 4 to 8 of the workflow, as if the two networks had just finished"""
    s = workflow.Song(name="Made up", **more)
    s.stem, s.beat, s.down, s.long = x, beat, down, len(x) / SR
    s.loud = loud or 1.5 * float(np.sqrt((x ** 2).mean()))
    s.make()
    return s


def error(clip, true):
    """what is left when the true drums are taken away, in dB below the drums. The two may start a part of a sample apart"""
    A, B = np.fft.rfft(clip.mean(1)), np.fft.rfft(true.mean(1))
    turn = -2j * np.pi * np.arange(len(A)) / len(clip)
    left = []
    for s in np.arange(-1, 1.01, 0.05):
        C = A * np.exp(turn * s)
        k = (C * np.conj(B)).real.sum() / (np.abs(B) ** 2).sum()
        left.append((np.abs(C / k - B) ** 2).sum() / (np.abs(B) ** 2).sum())
    return 10 * np.log10(min(left))


# --------------------------------------------------------------
# Loops: the drums stay, the voice fades
# --------------------------------------------------------------
def test_the_voice_fades_and_the_drums_stay():
    x, drums, beat, down = make(bpm=126, voice=0.03)           # a sixteenth is a whole number of samples: every bar is exactly the same
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    assert (again.count >= 3).mean() > 0.9
    assert abs(again.bar / (240 / 126) - 1) < 1e-5
    c = pads.choose(g["bars"], g["d"], g["bpm"], g["pulses"], count=again.count)
    k, w = cut.Cutter(x, g["bars"], g["d"], g["bpm"], g["pulses"], again), c["picked"][0]
    whole = (0, len(g["bars"]))
    clean, facts = k.piece(w["at"], w["n"], True, whole)
    k.again = None
    single, before = k.piece(w["at"], w["n"], True, whole)
    k.x = drums
    true, _ = k.piece(w["at"], w["n"], True, whole)
    assert facts["takes"] >= 8 and before["takes"] == 1
    assert len(clean) == len(single)
    assert error(clean, true) < error(single, true) - 8        # at least 8 dB less voice
    assert abs(np.abs(clean).max() / np.abs(true).max() - 1) < 0.15                # the hits are as hard as before


def test_a_person_is_no_loop():
    x, _, beat, down = make(human=0.004)
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    assert again.count.max(initial=0) == 0
    assert all(p["takes"] == 1 for p in run(x, beat, down).result["pads"])


def test_a_hit_that_somebody_plays_on_top_is_kept():
    """a loop from the kick to the hi-hats, and a person who plays a tambourine to it: the tambourine must not fade"""
    x, _, beat, down = make()
    rng = np.random.default_rng(3)
    bar, size = 240 / 120.5, 5000
    ring = rng.normal(size=size) * np.exp(-np.arange(size) / 900)
    f = np.fft.rfft(ring)
    f[:int(6500 / SR * size)] = 0                              # only above 6500 Hz
    ring = 0.5 * np.fft.irfft(f, size)
    for b in range(47):
        for s in (2, 6, 10, 14):
            a = int((1.137 + b * bar + s * bar / 16 + 0.006 * rng.normal()) * SR)
            x[a:a + size] += np.stack([ring, ring], 1).astype("f4") * rng.uniform(0.7, 1.3)
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    k = cut.Cutter(x, g["bars"], g["d"], g["bpm"], g["pulses"], again)
    high = lambda y: float(np.sqrt((grid.bandpass(y.mean(1), 7000, 12000, SR) ** 2).mean()))
    at = next(i for i in range(4, 40) if again.count[i:i + 2].min() >= 3)
    kept, _ = k.piece(at, 2, True, (0, len(g["bars"])))
    k.again = None
    single, _ = k.piece(at, 2, True, (0, len(g["bars"])))
    assert high(kept) > 0.8 * high(single)


def claps(seed=7, size=4000):
    """a clap has no deep tone, so the bass drum below it stays the same as everywhere"""
    noise = np.fft.rfft(np.random.default_rng(seed).normal(size=size) * np.exp(-np.arange(size) / 700))
    f = np.fft.rfftfreq(size, 1 / SR)
    return np.fft.irfft(noise * ((f > 800) & (f < 7000)), size)


def test_a_filler_on_top_of_the_loop_is_not_lost():
    """the loop goes on, and once somebody claps to it. All other bars have only the loop, so the mean of them would be the bar without its filler"""
    x, _, beat, down = make()
    bar, at, clap = 240 / 120.5, 20, 0.5 * claps()
    for s in (3, 6, 9, 11, 13, 15):
        a = int((1.137 + at * bar + s * bar / 16) * SR)
        x[a:a + len(clap)] += np.stack([clap, clap], 1).astype("f4")
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    k = cut.Cutter(x, g["bars"], g["d"], g["bpm"], g["pulses"], again)
    i = int(np.argmin([abs(b["a"] - 1.137 - at * bar) for b in g["bars"]]))
    filler, facts = k.piece(i, 1, False, (0, len(g["bars"])))
    plain, others = k.piece(i - 2, 1, False, (0, len(g["bars"])))
    assert others["takes"] > 3 and facts["takes"] == 1         # the loop comes from all its repeats, the filler from the recording
    k.again = None
    assert np.array_equal(filler, k.piece(i, 1, False, (0, len(g["bars"])))[0])


def test_a_drummer_who_plays_along_with_a_loop_is_not_averaged():
    """the hi-hats come from a machine, the drums from a person: no two bars are the same, and the mean of them would be soft and dull"""
    x, _, beat, down = make()
    rng, bar = np.random.default_rng(11), 240 / 120.5
    for b in range(47):
        for s, sound in ((0, KICK), (4, SNARE), (8, KICK), (11, TOM), (12, SNARE)):
            a = int((1.137 + b * bar + s * bar / 16 + 0.006 * rng.normal()) * SR)
            x[a:a + len(sound)] += np.stack([sound, sound], 1).astype("f4") * rng.uniform(0.4, 0.9)
    g = grid.read(beat, down, x)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    assert (again.count > 0).mean() < 0.1
    assert all(p["takes"] == 1 for p in run(x, beat, down).result["pads"])


def test_the_bar_line_is_moved_where_the_loop_says_so():
    """in the middle of the song beat 1 was put two beats too late: the same loop shows where it belongs"""
    x, _, beat, down = make()
    g = grid.read(beat, down, x)
    half = 2 * 60 / 120.5
    wrong = range(18, 28)
    for i in wrong:
        b = g["bars"][i]
        b.update(a=b["a"] + half, b=b["b"] + half, beats=b["beats"] + half)
    again = repeats.Repeats(x, g["bars"], 60 / g["exact"] * g["pulses"])
    assert again.moved == len(wrong)
    where = np.array([(b["a"] - 1.137) / (4 * 60 / 120.5) for b in g["bars"]])
    assert np.abs(where - np.round(where)).max() < 0.02


# --------------------------------------------------------------
# Every song with drums gets its pads
# --------------------------------------------------------------
def test_drums_that_change_all_the_time_still_make_pads():
    x, _, beat, down = make(wild=True)
    r = run(x, beat, down).result
    assert r["rough"] is True
    assert any(p["kind"] == "beat" for p in r["pads"])
    assert len(r["columns"]) == 3 and all(r["columns"])


def test_an_even_song_is_not_called_rough(song):
    r = run(*song).result
    assert r["rough"] is False and "only" not in r
    assert abs(r["bpm"] - 120.5) < 0.02


@pytest.mark.parametrize("bpm", [70, 92, 140])
def test_twenty_seconds_are_enough(bpm):
    x, _, beat, down = make(bpm=bpm, bars=40)
    a = int(4.3 * SR)
    i = int(4.3 * FPS)
    r = run(x[a:a + 21 * SR], beat[i:i + 21 * FPS], down[i:i + 21 * FPS]).result
    assert any(p["kind"] == "beat" for p in r["pads"])
    assert min(abs(r["bpm"] / bpm - q) for q in (1, 2, 0.5)) < 0.01


def heard(*parts):
    """the beats that the network would hear: (speed, seconds), one part after the other. Speed 0 = somebody speaks"""
    beat, at = np.zeros(int(sum(seconds for _, seconds in parts) * FPS)), 0
    for bpm, seconds in parts:
        if bpm:
            beat[np.round(np.arange(at, at + seconds - 0.1, 60 / bpm) * FPS).astype(int)] = 0.95
        at += seconds
    return beat


def test_the_longest_song_of_several_comes_first():
    longest, *others = grid.songs_in(heard((70, 200), (150, 300), (87, 220), (84, 120)))
    assert np.abs(np.array(longest) - (200, 500)).max() < 12
    assert np.abs(np.array(others) - [(0, 200), (500, 720), (720, 840)]).max() < 12


@pytest.mark.parametrize("parts", [
    [(120, 300)],
    [(70, 150), (140, 150), (70, 150)],                        # the beats are counted twice as fast for a while
    [(94, 150), (141, 100), (94, 150)],                        # and in threes
    [(90, 150), (0, 80), (90, 150)],                           # somebody speaks between two songs with one speed
    [(120, 40), (90, 45)],                                     # too short to say
    [(72 + k / 8, 10) for k in range(33)],                     # a band that slowly gets faster
], ids=["one song", "twice as fast", "in threes", "talk", "short", "drift"])
def test_one_song_stays_one_song(parts):
    beat = heard(*parts)
    assert grid.songs_in(beat) == [(0.0, len(beat) / FPS)]


def test_songs_with_different_speeds_in_one_part():
    """a pack has one speed. The pads are as good as if only the longest song had been chosen, and the page can say where the other one is"""
    songs = [make(bpm=150, bars=62), make(bpm=87, bars=52)]
    steps = [len(x) // 882 for x, *_ in songs]
    x = np.concatenate([s[0][:n * 882] for s, n in zip(songs, steps)])
    beat, down = (np.concatenate([s[k][:n] for s, n in zip(songs, steps)]) for k in (2, 3))
    r, border = run(x, beat, down, start=100.0).result, 100 + steps[0] / FPS
    assert r["bpm"] == 87 and r["steady"] > 0.95 and not r["rough"]
    assert abs(r["only"][0] - border) < 12 and r["only"][1] == round(r["end"])
    assert r["others"] == [[100, r["only"][0]]]
    assert all(r["only"][0] <= p["from"] <= r["only"][1] for p in r["pads"])
    assert sorted(p["bars"] for p in r["pads"]) == sorted(p["bars"] for p in run(*songs[1][:1], *songs[1][2:]).result["pads"])


def test_a_pause_in_the_middle():
    x, _, beat, down = make(bars=30, silent=range(9, 21))
    r = run(x, beat, down).result
    assert any(p["kind"] == "beat" for p in r["pads"])
    assert all(p["level"] > -25 for p in r["pads"])            # no pad is cut from the pause


def test_silence_at_the_end_does_not_become_a_pad():
    x, _, beat, down = make(tail=14)
    more = np.round(np.arange(1.137 + 49 * 240 / 120.5, len(x) / SR - 1, 60 / 120.5) * FPS).astype(int)
    beat[more] = 0.9                                           # the band goes on without drums, so the network still hears beats
    down[more[::4]] = 0.9
    r = run(x, beat, down).result
    assert all(p["level"] > -25 for p in r["pads"])


@pytest.mark.parametrize("bpm", [118, 127, 133, 152])
def test_three_beats_in_a_bar(bpm):
    """the app counts four beats to a bar. The tempo in the file is then no round number, and the pads must still fit it exactly"""
    x, _, beat, down = make(bpm=bpm, beats=3, bars=60)
    r = run(x, beat, down).result
    assert r["pulses"] in (3, 6)
    assert abs(r["bpm"] - round(bpm * 4 / r["pulses"], 2)) < 0.011
    assert any(p["kind"] == "beat" for p in r["pads"])


@pytest.mark.parametrize("beats, bpm", [(7, 188), (7, 141), (5, 150)])
def test_seven_or_five_beats_in_a_bar(beats, bpm):
    """many songs from India count in 7. Cut in fours, no two bars were alike: the first real song like this got one beat and fourteen fillers"""
    x, _, beat, down = make(bpm=bpm, beats=beats, bars=48)
    r = run(x, beat, down).result
    bar = 60 / bpm * beats
    assert r["pulses"] == beats and not r["rough"]
    assert abs(r["bpm"] - bpm * 4 / beats) < 0.006
    assert any(p["kind"] == "beat" for p in r["pads"])
    for p in r["pads"]:
        off = (p["from"] - 1.137) / bar
        assert abs(off - round(off)) * bar < 0.03                                  # every pad starts on beat 1
        assert abs(p["seconds"] - p["bars"] * bar) < 0.01


def test_no_drums_is_said_clearly():
    x, _, beat, down = make(voice=0.001, silent=range(48))
    with pytest.raises(fetch.Refused, match="no drums"):
        run(x, beat, down, loud=0.5)


def test_a_few_hits_are_no_beat():
    x, _, beat, down = make(silent=[b for b in range(48) if b not in (20, 21)])
    with pytest.raises(fetch.Refused, match="hardly any drums"):
        run(x, beat, down, loud=0.3)


def test_drums_without_any_beat_in_the_network():
    x, _, beat, down = make()
    with pytest.raises(fetch.Refused, match="No beat was found"):
        run(x, beat * 0, down * 0)


# --------------------------------------------------------------
# Is it the right tempo?
# --------------------------------------------------------------
def test_another_bar_length_is_tried_when_beat_1_is_not_heard(monkeypatch):
    x, _, beat, down = make(bpm=98, bars=40)
    right = grid.analyse(beat, down, x)
    wrong = grid.analyse(beat, down, x, pulses=3)
    assert grid.heard(right) > 0.8 > 0.5 > grid.heard(wrong)
    monkeypatch.setattr(grid, "bar_pulses", lambda *_: 3)      # as if the first guess had been wrong
    g = grid.read(beat, down, x)
    assert g["pulses"] == 4 and grid.heard(g) > 0.8
    later = grid.read(beat, down, x, move=1)                   # "One beat later" moves what the listener got, not the first guess
    assert later["pulses"] == 4
    assert abs((later["bars"][5]["a"] - g["bars"][5]["a"]) - 60 / 98) < 0.02


def test_a_soft_recording_is_made_louder_first(monkeypatch):
    """a phone at the back of the hall. The beat network misses beats when the sound is too soft"""
    import beat_this.inference
    import separate
    x, drums, beat, down = make(bars=32)
    heard = []

    class Ear:
        def __init__(self, **_):
            pass

        def __call__(self, sound, rate):
            heard.append(float(np.sqrt((sound ** 2).mean())))
            return tuple(np.log((v + 1e-6) / (1 - v + 1e-6)) for v in (beat, down))

    monkeypatch.setattr(beat_this.inference, "Audio2Frames", Ear)
    monkeypatch.setattr(separate, "only", lambda what, sound, **_: sound)
    song = workflow.Song(0, None, "Soft")
    song.x = drums * 0.01
    song.listen()
    assert 0.1 < heard[0] < 0.2, "the network gets a normal level"
    assert song.result["pads"] and song.result["bpm"] == 120.5
