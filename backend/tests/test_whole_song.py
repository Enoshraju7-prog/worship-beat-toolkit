"""The whole way, from a sound file to the finished file, with all three listening programs. They are 240 MB, so this runs only on request:
WHOLE_SONG=1 python -m pytest -q tests/test_whole_song.py"""
import io
import os
import wave
import zipfile

import numpy as np
import pytest

from conftest import BPM, SR


@pytest.mark.skipif(not os.environ.get("WHOLE_SONG"), reason="needs the listening programs, set WHOLE_SONG=1")
def test_a_sound_file_goes_the_whole_way(song, tmp_path):
    from fetch import Refused
    from workflow import Song

    def file():
        path = str(tmp_path / "song.wav")
        with wave.open(path, "wb") as f:
            f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
            f.writeframes((np.clip(song[0], -1, 1) * 32767).astype("<i2").tobytes())
        return path

    s = Song(name="Made up", want="pads")
    s.from_file(file())
    assert abs(s.result["bpm"] - BPM) < 0.1
    assert len(s.result["columns"]) == 3
    kinds = {p["kind"] for p in s.result["pads"]}
    assert {"beat", "fill"} <= kinds
    names = zipfile.ZipFile(io.BytesIO(s.file)).namelist()
    assert sum(n.endswith(".wav") for n in names) == len(s.result["pads"])
    with pytest.raises(Refused, match="Nobody sings"):                      # true: the made-up song has no singer
        Song(name="Made up", want="track").from_file(file())
