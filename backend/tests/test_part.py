"""The chosen part: from the whole file, or from a piece that the phone has cut out of it."""
import wave

import numpy as np
from conftest import SR
from workflow import LONGEST, Song


def save(path, x):
    with wave.open(str(path), "wb") as f:
        f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
        f.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    return str(path)


def heard(monkeypatch, path, **order):
    monkeypatch.setattr(Song, "listen", lambda self: None)                  # only the cutting, not the listening
    s = Song(**order)
    s.from_file(path)
    return s.x


def test_a_piece_is_the_same_sound_as_the_whole_file(song, tmp_path, monkeypatch):
    x = song[0]
    whole = heard(monkeypatch, save(tmp_path / "whole.wav", x), start=20, end=50)
    piece = heard(monkeypatch, save(tmp_path / "piece.wav", x[int(17.5 * SR):52 * SR]), start=20, end=50, skip=17.5)
    assert len(whole) == len(piece) == 30 * SR
    assert np.abs(whole - piece).max() < 1e-6


def test_a_piece_that_begins_before_the_song(song, tmp_path, monkeypatch):
    """a video often begins with a few moments of silence that players leave out"""
    x = song[0]
    early = np.vstack([np.zeros((2205, 2), "f4"), x[:12 * SR]])
    piece = heard(monkeypatch, save(tmp_path / "piece.wav", early), start=0, end=10, skip=-0.05)
    assert np.abs(piece - np.round(np.clip(x[:10 * SR], -1, 1) * 32767) / 32768).max() < 1e-3


def test_fifteen_minutes_at_most(tmp_path, monkeypatch):
    long = np.zeros((SR * 16 * 60, 2), "f4")
    assert LONGEST == 15 * 60 and len(heard(monkeypatch, save(tmp_path / "long.wav", long), start=0)) == LONGEST * SR
