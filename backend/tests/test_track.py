"""The music without the voice. The made-up song again, now with a singer whose voice we know exactly. No model is needed."""
import io
import zipfile

import av
import numpy as np
import pytest

import fetch
import separate
import track
import workflow
from conftest import SR


@pytest.fixture(scope="module")
def singer(song):
    t = np.arange(len(song[0])) / SR
    tone = 0.2 * np.sin(2 * np.pi * 330 * t + 3 * np.sin(2 * np.pi * 5.5 * t)) * (np.sin(2 * np.pi * t / 9) > 0)
    return np.stack([tone, 0.8 * tone], 1).astype("f4")


def heard(data):
    with av.open(io.BytesIO(data)) as f:
        facts = f.metadata.get("title"), f.streams.audio[0].codec_context.name, round(f.streams.audio[0].bit_rate / 1000)
    return fetch.decode(io.BytesIO(data)), facts


def test_only_the_voice_goes_out(song, singer):
    music = song[0]
    y = track.without(singer, music + singer)
    inside = slice(SR, -SR)
    gain = float((y[inside] * music[inside]).sum() / (music[inside] ** 2).sum())
    assert np.abs(y[inside] - gain * music[inside]).max() < 1e-5            # all the music, and nothing but the music
    assert np.abs(y).max() <= track.PEAK + 1e-6 and gain <= track.LOUDER
    assert np.abs(y[0]).max() == 0 and np.abs(y[-1]).max() == 0             # soft edges, no click


def test_a_quiet_song_is_not_blown_up(song, singer):
    y = track.without(0.01 * singer, 0.01 * (song[0] + singer))
    assert np.abs(y).max() < 0.03


def test_the_mp3_is_the_same_music(song):
    y = 0.8 * song[0][:30 * SR]
    sound, facts = heard(track.mp3(y, "కన్న తల్లి - no voice"))
    assert facts == ("కన్న తల్లి - no voice", "mp3float", 320)
    assert abs(len(sound) - len(y)) < 0.06 * SR
    a, b = y[5 * SR:15 * SR, 0], sound[5 * SR - 3000:15 * SR + 3000, 0]
    late = int(np.argmax([np.dot(a[::7], b[k:k + len(a)][::7]) for k in range(6000)]))
    assert np.corrcoef(a, b[late:late + len(a)])[0, 1] > 0.98               # not 1: an MP3 has nothing above 20 kHz, and nobody hears that
    assert abs(late - 3000) < 0.03 * SR and np.abs(sound).max() < 1


def test_names():
    assert track.plain_name("కన్న తల్లి / live?") == "కన్న తల్లి live"
    assert track.plain_name("../..") == track.plain_name(None) == "Worship song"


# --------------------------------------------------------------
# What was ordered, and what comes
# --------------------------------------------------------------
@pytest.fixture
def order(song, singer, monkeypatch):
    """the separating and the listening program are pretend: they know the answer"""
    pytest.importorskip("beat_this")
    curves = [np.log(np.clip(p, 1e-6, 1 - 1e-6) / (1 - np.clip(p, 1e-6, 1 - 1e-6))) for p in song[1:]]
    monkeypatch.setattr("beat_this.inference.Audio2Frames", lambda **_: lambda *_: curves)

    def make(want, drums=1.0, voice=1.0):
        parts, asked = {"drums": drums * song[0], "vocals": voice * singer}, []
        monkeypatch.setattr(separate, "only", lambda part, *_, **__: asked.append(part) or parts[part].astype("f4"))
        s = workflow.Song(name="Test / song", want=want)
        s.x = (song[0] + voice * singer).astype("f4")
        s.listen()
        return s, asked
    return make


def test_pads_only(order):
    s, asked = order("pads")
    assert asked == ["drums"] and s.result["track"] is None and s.result["sorry"] is None
    assert len(s.files) == s.result["size"] and zipfile.ZipFile(io.BytesIO(s.files)).testzip() is None


def test_track_only(order, song):
    s, asked = order("track")
    assert asked == ["vocals"] and "bpm" not in s.result and s.result["size"] == 0 and s.result["name"] == "Test song"
    assert s.result["track"] == {"name": "Test song - no voice", "size": len(s.files), "seconds": round(len(song[0]) / SR, 1)}
    assert abs(len(heard(s.files)[0]) - len(song[0])) < 0.06 * SR


def test_both_and_a_correction(order):
    s, asked = order("both")
    size = s.result["size"]
    pads, sound = s.files[:size], s.files[size:]
    assert asked == ["drums", "vocals"] and s.version == 1
    assert zipfile.ZipFile(io.BytesIO(pads)).testzip() is None and len(sound) == s.result["track"]["size"]
    s.fix(1, 1)
    assert s.version == 2 and s.result["move"] == 1
    assert s.files[s.result["size"]:] == sound                              # the track has nothing to do with the beat
    assert asked == ["drums", "vocals"]                                     # and nothing was separated again


def test_what_works_is_given_and_the_other_thing_is_explained(order):
    s, _ = order("both", drums=0)
    assert "no drums" in s.result["sorry"] and s.result["track"] and "pads" not in s.result
    s, _ = order("both", voice=0)
    assert "Nobody sings" in s.result["sorry"] and s.result["pads"] and s.result["track"] is None
    with pytest.raises(fetch.Refused, match="Nobody sings"):
        order("track", voice=0)
    with pytest.raises(fetch.Refused, match="no drums.*Nobody sings"):
        order("both", drums=0, voice=0)
