"""Tempo, beat 1, loops and fillers, measured on a song whose right answers are known."""
import cut
import grid
import numpy as np
from conftest import BEAT, BPM, FIRST, SR


def test_the_tempo_is_exact(pads_of_song):
    g, *_ = pads_of_song
    assert abs(g["bpm"] - BPM) < 0.02
    assert g["pulses"] == 4


def test_every_bar_starts_on_beat_1(pads_of_song):
    g, *_ = pads_of_song
    where = np.array([(b["a"] - FIRST) / (4 * BEAT) for b in g["bars"]])
    off = np.abs(where - np.round(where)) * 4 * BEAT
    assert len(where) >= 50
    assert np.median(off) < 0.006 and off.max() < 0.03


def test_beats_and_fillers_are_separate_pads(pads_of_song):
    _, made, places, _, _ = pads_of_song
    kinds = {p["kind"] for p in made}
    assert {"beat", "fill"} <= kinds
    fillers = {15, 31, 47}
    for p in made:
        first = round((p["from"] - FIRST) / (4 * BEAT))
        inside = set(range(first, first + p["bars"]))
        if p["kind"] == "beat":
            assert not inside & fillers, f"pad {p['number']} is a loop with a filler inside"
        elif p["kind"] == "fill":
            assert inside & fillers, f"pad {p['number']} is called a filler but is not one"


def test_both_beats_of_the_song_get_a_pad(pads_of_song):
    _, made, *_ = pads_of_song
    halves = {round((p["from"] - FIRST) / (4 * BEAT)) >= 32 for p in made if p["kind"] == "beat"}
    assert halves == {True, False}


def test_three_columns_in_the_order_of_the_song(pads_of_song):
    _, made, places, *_ = pads_of_song
    numbers = [p["number"] for p in made]
    assert numbers == list(range(1, len(made) + 1))
    assert len(places) == 3 and all(1 <= len(c) <= 6 for c in places)
    assert {n for c in places for n in c} == set(numbers)
    kind = {p["number"]: p["kind"] for p in made}
    assert all(any(kind[n] == "beat" for n in c) for c in places)


def test_a_loop_has_whole_bars_and_no_click(pads_of_song):
    _, made, _, _, k = pads_of_song
    for p in made:
        assert len(p["clip"]) == p["bars"] * k.bar
        assert np.abs(p["clip"]).max() <= 1
        assert np.abs(p["clip"][0]).max() < 0.01 and np.abs(p["clip"][-1]).max() < 0.02
        assert p["seconds"] <= 20


def test_every_pad_opens_with_its_first_hit(pads_of_song):
    _, made, *_ = pads_of_song
    for p in made:
        late, _ = cut.first_hit(p["clip"])[:2]
        assert late < 45, f"pad {p['number']} starts with a gap of {late} ms"


def test_a_looped_pad_stays_on_the_beat(pads_of_song):
    """ten repeats of a loop: the first hit of every repeat must come exactly one loop later"""
    _, made, _, _, k = pads_of_song
    clip = next(p["clip"] for p in made if p["kind"] == "beat")
    ten = np.tile(clip, (10, 1)).mean(1)
    size = len(clip)
    starts = [int(np.argmax(np.abs(ten[i * size:i * size + int(0.05 * SR)]))) for i in range(10)]
    assert max(starts) == min(starts)


def test_the_listener_can_correct_speed_and_beat_1(song, pads_of_song):
    drums, beat, down = song
    right = pads_of_song[0]
    half = grid.analyse(beat, down, drums, speed=0.5)
    assert abs(half["bpm"] - BPM / 2) < 0.02
    moved = grid.analyse(beat, down, drums, move=1)
    step = (moved["bars"][3]["a"] - right["bars"][3]["a"]) % (4 * BEAT)
    assert abs(step - BEAT) < 0.02
