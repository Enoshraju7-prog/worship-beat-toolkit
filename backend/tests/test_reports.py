"""The script that tries the reported songs again: does it say the right thing about old and new?"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import try_reports as t

OLD = {"bpm": 90, "bar": 2.6667, "pulses": 4, "pads": [{"from": 60.0}, {"from": 81.333}], "speed": 1.0, "move": 0}


def test_what_is_different_now():
    assert t.compare(None, OLD) == "it works now"
    assert t.compare(OLD, OLD) == "same speed and same beat 1"
    assert t.compare(OLD, {**OLD, "bpm": 45, "bar": 5.3333}) == "90 BPM -> 45 BPM"
    assert t.compare(OLD, {**OLD, "pulses": 3, "bar": 2.0}) == "4 -> 3 beats in a bar"
    later = {**OLD, "pads": [{"from": 100.0 + 2 / 3}]}                       # one beat later, and in another place of the song
    assert t.compare(OLD, later) == "beat 1 is 1 beats later"
    earlier = {**OLD, "pads": [{"from": 60.0 - 2 / 3}]}
    assert t.compare(OLD, earlier) == "beat 1 is 3 beats later"              # the same as one beat earlier


def test_what_the_visitor_changed():
    assert t.corrected(None) == "" and t.corrected(OLD) == ""
    assert t.corrected({**OLD, "speed": 2, "move": 1}) == "doubled the speed and moved beat 1 by 1"
    assert t.corrected({**OLD, "speed": 0.5}) == "halved the speed"
