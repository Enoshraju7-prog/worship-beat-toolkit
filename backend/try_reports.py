"""Today's engine on the songs that visitors reported.

    cd frontend && npm run reports                       bring the new ones to this computer
    cd ../backend && .venv/bin/python try_reports.py     try them all, or give the names of some folders

For every song you see what the visitor said, what the website made, and what the engine makes now. The new file lies next to the old one
in reports/, so you can listen to both. The engine does not learn by itself: you change a rule in app/, run this again, and see
whether the reported songs get better and the others stay as they were."""
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "app"))
REPORTS = HERE.parent / "reports"


def moved(old, new):
    """By how many beats did beat 1 move? Compared where a pad of both lies closest together, because a live drummer drifts"""
    a, b = min(((p["from"], q["from"]) for p in old["pads"] for q in new["pads"]), key=lambda t: abs(t[0] - t[1]))
    beat = new["bar"] / new["pulses"]
    return round((b - a) / beat) % new["pulses"]


def compare(old, new):
    """in plain words: what is different now?"""
    if not old:
        return "it works now"
    said = []
    if abs(new["bpm"] / old["bpm"] - 1) > 0.02:
        said.append(f"{old['bpm']} BPM -> {new['bpm']} BPM")
    if new["pulses"] != old["pulses"]:
        said.append(f"{old['pulses']} -> {new['pulses']} beats in a bar")
    if not said and moved(old, new):
        said.append(f"beat 1 is {moved(old, new)} beats later")
    return ", ".join(said) or "same speed and same beat 1"


def corrected(r):
    """what the visitor changed by hand on the page. It tells us what is right"""
    said = []
    if r and r.get("speed", 1) != 1:
        said.append("doubled the speed" if r["speed"] == 2 else "halved the speed")
    if r and r.get("move"):
        said.append(f"moved beat 1 by {r['move']}")
    return " and ".join(said)


def main(names):
    folders = [f for f in sorted(REPORTS.glob("*/")) if (f / "report.json").exists() and (not names or f.name in names)]
    if not folders:
        sys.exit("No reports here. First run: cd frontend && npm run reports")
    from fetch import Refused
    from workflow import Song
    for f in folders:
        r = json.loads((f / "report.json").read_text())
        old, order, song = r.get("result"), r["order"], next(f.glob("song.*"), None)
        print(f"\n{f.name}  {order['name'] or 'A song'}  ({'without voice' if r['want'] == 'track' else 'beats'})")
        print(f"  visitor:  {', '.join(r['wrong']) or '-'}{'. ' + r['words'] if r['words'] else ''}{'. The visitor ' + corrected(old) if corrected(old) else ''}")
        print(f"  website:  {r.get('said') or (str(old.get('bpm', '')) + ' BPM' if r['want'] == 'pads' and old else 'music without the voice')}")
        if not song and not order.get("video"):
            print("  now:      the song itself did not arrive")
            continue
        s = Song(order["start"], order["end"] or None, order["name"], want=r["want"], skip=order.get("skip") or 0,
                 link=None if song else "https://www.youtube.com/watch?v=" + order["video"])
        with tempfile.TemporaryDirectory() as t:
            try:
                s.from_link() if not song else s.from_file(shutil.copy(song, os.path.join(t, song.name)))       # a copy, because the engine deletes the file it reads
            except Refused as e:
                print(f"  now:      {e}")
                continue
        (f / ("now.mp3" if r["want"] == "track" else "now.rmxl")).write_bytes(s.file)
        print(f"  now:      {s.result['bpm']} BPM, {len(s.result['pads'])} pads: {compare(old, s.result)}" if r["want"] == "pads" else "  now:      made again, listen to now.mp3 and website.mp3")


if __name__ == "__main__":
    main(sys.argv[1:])
