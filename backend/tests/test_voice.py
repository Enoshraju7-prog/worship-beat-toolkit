"""The better voice model. Its file is too big for a test, so a small network with random numbers and a made-up one stand in for it."""
import numpy as np

import separate
import voice


def song(seconds):
    return np.random.default_rng(2).normal(0, 0.1, (int(seconds * voice.SR), 2)).astype("f4")


def test_without_the_setting_everything_stays_as_it_was(monkeypatch):
    monkeypatch.delenv("VOICE_MODEL", raising=False)
    used = []
    monkeypatch.setattr(separate, "only", lambda part, x, *a, **k: used.append((part, x)) or x)
    separate.drums("the song")
    separate.vocals("the song")
    assert voice.file() is None and used == [("drums", "the song"), ("vocals", "the song")]


def test_the_voice_goes_out_before_the_drums_are_looked_for(monkeypatch, tmp_path):
    there = tmp_path / "model"
    there.touch()
    monkeypatch.setenv("VOICE_MODEL", str(there))
    monkeypatch.setattr(voice, "only", lambda x, say=None, device="cpu": say(1.0) or 0.25 * x)
    monkeypatch.setattr(separate, "take", lambda part, x, overlap, say, device: say(1.0) or (part, x))
    shares, x = [], song(1)
    part, rest = separate.drums(x, shares.append)
    assert part == "drums" and np.allclose(rest, 0.75 * x) and shares == [0.7, 1.0]


def test_the_pieces_fit_together():
    """a network that gives back what it gets: then the song must come out as it went in, also where two pieces meet"""
    for seconds in (1, 8, 21.3):
        x, seen = song(seconds), []
        assert np.allclose(voice.take(lambda v: v, x, seen.append), x, atol=1e-5)
        assert seen == sorted(seen) and seen[-1] == 1


def test_the_network_reads_and_writes_sound():
    import torch
    torch.manual_seed(0)
    net = voice.network(dim=16, depth=1, heads=2, head=8).eval()
    with torch.inference_mode():
        y = net(torch.from_numpy(song(0.5).T.copy())[None])
    assert y.shape == (1, 2, voice.SR // 2) and torch.isfinite(y).all()


def test_every_tone_has_a_band():
    w = voice.bands()
    assert w.shape == (60, 1025) and w.any(0).all() and w.any(1).all()
