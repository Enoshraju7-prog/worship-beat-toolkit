"""loops.py on made-up drums: two loops of different length, switched on and off, under noise that never repeats."""
import json
import os
import subprocess
import sys

import numpy as np
import pytest
import soundfile as sf

SCRIPT = os.path.join(os.path.dirname(__file__), "..", "skills", "worship-beat-field-notes", "scripts", "loops.py")
SR = 44100
BPM = 150                       # one bar = 70560 samples exactly
BAR = 70560
START = 0.25                    # seconds before bar 0


def hit(rng, size, tone, length):
    t = np.arange(size) / SR
    return (np.sin(2 * np.pi * tone * t) + 0.7 * rng.normal(size=size)) * np.exp(-t / length)


def loop(rng, bars, steps, tone, length, gain):
    """hits on some of the 16 steps of every bar, never on the very last samples; every bar is a little different"""
    out = np.zeros((bars * BAR, 2))
    for b in range(bars):
        for s in steps:
            a = b * BAR + s * BAR // 16 + 400
            z = hit(rng, 3000, tone * rng.uniform(0.9, 1.1), length)
            out[a:a + 3000] += gain * rng.uniform(0.7, 1.0) * z[:, None] * [1.0, 0.8]
    return out


@pytest.fixture(scope="module")
def song(tmp_path_factory):
    folder = tmp_path_factory.mktemp("loops")
    rng = np.random.default_rng(7)
    kick, perc = loop(rng, 1, (0, 4, 8, 12), 70, 0.03, 0.5), loop(rng, 2, (2, 5, 7, 10, 13), 1800, 0.01, 0.25)
    sections = [("kick", 0, 7, 1.0, True, False), ("both", 8, 23, 0.8, True, True), ("perc", 24, 29, 0.8, False, True), ("late", 30, 39, 0.8, True, True)]
    x = np.zeros((int(START * SR) + 41 * BAR, 2))
    for name, first, last, level, with_kick, with_perc in sections:
        for b in range(first, last + 1):
            a = int(START * SR) + b * BAR + (44 if name == "late" else 0)       # this section was started 1 ms late
            z = level * (with_kick * kick + with_perc * perc[((b - first) % 2) * BAR:((b - first) % 2 + 1) * BAR])
            x[a:a + BAR] += z
    x += 0.02 * rng.normal(size=x.shape)
    sf.write(folder / "drums.wav", x, SR, subtype="FLOAT")
    plays = {"kick": {"kick": 1}, "both": {"kick": 1, "perc": 1}, "perc": {"perc": 1}, "late": {"kick": 1, "perc": 1}}
    with open(folder / "song.json", "w") as f:
        json.dump({"bpm": BPM, "beats": 4, "start": START, "loops": {"kick": 1, "perc": 2},
                   "sections": [{"name": n, "bars": [a, z], "plays": plays[n]} for n, a, z, *_ in sections],
                   "pads": {"1": {"section": "both", "bars": 2, "label": "full"},
                            "2": {"section": "perc", "bars": 2, "mode": "One Shot", "role": "FILL", "label": "no kick"},
                            "3": {"section": "late", "raw": [38, 39], "mode": "One Shot", "role": "FILL", "label": "ending"}}}, f)
    return folder, kick, perc


def run(*args):
    r = subprocess.run([sys.executable, SCRIPT, *map(str, args)], check=False, capture_output=True, text=True, timeout=300)
    assert r.returncode == 0, r.stderr
    return r.stdout


def like(a, b):
    a, b = a.ravel(), b.ravel()
    return float(a @ b / np.sqrt((a @ a) * (b @ b)))


def test_repeat_knows_loops_from_a_drummer(song, tmp_path):
    folder, _, _ = song
    assert "PLAYED-BACK LOOPS" in run("repeat", folder / "drums.wav", "--bpm", BPM)
    rng = np.random.default_rng(3)      # the same beat by hand: every hit is new and up to 8 ms off
    x = np.zeros((41 * BAR, 2))
    for b in range(40):
        for s, tone, length, gain in ((0, 70, 0.03, 0.5), (4, 70, 0.03, 0.5), (8, 70, 0.03, 0.5), (12, 70, 0.03, 0.5), (2, 1800, 0.01, 0.25), (7, 1800, 0.01, 0.25)):
            a = b * BAR + s * BAR // 16 + 400 + int(rng.uniform(-350, 350))
            x[a:a + 3000] += gain * hit(rng, 3000, tone, length)[:, None]
    sf.write(tmp_path / "hand.wav", x, SR, subtype="FLOAT")
    assert "LIVE DRUMMER" in run("repeat", tmp_path / "hand.wav", "--bpm", BPM)


def test_solve_pads_proof(song, tmp_path):
    folder, kick, perc = song
    layers, pads = tmp_path / "layers", tmp_path / "pads"
    run("solve", folder / "drums.wav", folder / "song.json", layers)
    assert like(sf.read(layers / "loop_kick.wav")[0], kick) > 0.99
    assert like(sf.read(layers / "loop_perc.wav")[0], perc) > 0.93
    shift = np.load(layers / "layers.npz")["shift"]
    assert np.allclose(shift[-10:] - shift[:30].mean(), 44, atol=0.5)       # the late section is found ...
    assert np.ptp(shift[:30]) < 0.5                                         # ... and nothing else is moved
    run("pads", folder / "song.json", layers, pads)
    meta = json.loads((pads / "meta.json").read_text())["pads"]
    for m in meta.values():
        x, rate = sf.read(pads / m["file"])
        assert rate == SR and len(x) == 2 * BAR == m["frames"]
        assert np.abs(x[[0, -1]]).max() == 0 and np.abs(x).max() < 0.9
    out = run("proof", folder / "song.json", layers, pads)
    assert "every pad sits on the recording" in out
    # a pad that starts on the wrong bar of its cycle must be caught
    x, _ = sf.read(pads / "02.wav")
    sf.write(pads / "02.wav", np.roll(x, BAR, axis=0), SR, subtype="PCM_16")
    assert "LOOK AGAIN" in run("proof", folder / "song.json", layers, pads)


def test_leftover_shows_a_missing_loop(song, tmp_path):
    folder, _, _ = song
    d = json.loads((folder / "song.json").read_text())
    del d["loops"]["perc"]
    d["sections"] = [dict(s, plays={"kick": 1}) for s in d["sections"] if s["name"] != "perc"]
    (tmp_path / "short.json").write_text(json.dumps(d))
    out = run("solve", folder / "drums.wav", tmp_path / "short.json", tmp_path / "layers", "--leftover")
    assert "A LOOP OF 2 BARS IS MISSING" in out
    out = run("solve", folder / "drums.wav", folder / "song.json", tmp_path / "all", "--leftover")
    assert "the map is complete" in out
