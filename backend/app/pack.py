"""Write a real Remixlive project (.rmxl): a ZIP with the project, the pad grid and one WAV file per pad."""
import io
import json
import os
import re
import unicodedata
import uuid
import wave
import zipfile

import numpy as np

SR = 44100
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "rmxl")


# --------------------------------------------------------------
# Names and sound files
# --------------------------------------------------------------
def plain_name(text, bpm):
    """letters the app and every file system can read"""
    t = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    t = re.sub(r"[^A-Za-z0-9 _-]+", " ", t)
    t = re.sub(r"\s+", " ", t).strip(" -_")[:40].rstrip(" -_")
    return f"{t or 'Worship Beat'} {bpm:g}"


def wav(clip):
    pcm = np.clip(np.round(clip * 32767), -32768, 32767).astype("<i2")
    box = io.BytesIO()
    with wave.open(box, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return box.getvalue()


# --------------------------------------------------------------
# Step 1: Build the Remixlive project
# --------------------------------------------------------------
def build(name, tempo, pads, grid, quantize=4):
    """returns the bytes of the .rmxl file"""
    files = {f"{p['number']:02d}": wav(p["clip"]) for p in pads}
    table = json.load(open(os.path.join(HERE, "8x6.json")))
    for g in table["grids"]:
        for s in g["pads"]:
            s.update(sampleName="", beatsOverrided=-1, meta="", playMode=(3 if g["grid_type"] == 1 else 0), quantize=-1, mixerChannel=s["col"],
                     gain=1, pan=0.5, pitch=0, reverse=0, biFilter=0, waveFadeInMs=0, waveFadeOutMs=0, bpmOverrided=-1, chokeGroup=-1,
                     linkGroup=-1, cutStart=0, cutEnd=1, repeat=0)
    slot = {(s["col"], s["line"]): s for s in next(g for g in table["grids"] if g["grid_type"] == 0)["pads"]}
    by = {p["number"]: p for p in pads}
    for col, rows in enumerate(grid):
        for line, n in enumerate(rows):
            p = by[n]
            slot[(col, line)].update(sampleName=f"{n:02d}.wav", beatsOverrided=float(p["beats"]), playMode=0 if p["kind"] == "beat" else 1,
                                     meta=json.dumps({"voices": 0, "grooveAmount": 0}))
    project = json.load(open(os.path.join(HERE, "project.json")))
    project.update(name=name, bpm=tempo, quantize=quantize, drumQuantize=0,
                   productId=f"com.mixvibes.user.iPhone.{name.replace(' ', '%20')}.{str(uuid.uuid4()).upper()}")
    box = io.BytesIO()
    with zipfile.ZipFile(box, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.writestr("8x6.json", json.dumps(table, indent=1))
        z.writestr(f"{name}.json", json.dumps(project, indent=1))
        for p in pads:
            key = f"{p['number']:02d}"
            z.writestr(f"samples/{key}.wav", files[key])
            z.writestr(f"samples/{key}.json", json.dumps(dict(attack=0, start=0, releas=0, mediaTypeId=1, type="loop", instrumentId=1, beats=int(p["beats"]),
                                                              key="", decay=0.5, bpm=float(tempo), sustain=1, duration=len(p["clip"]) / SR, end=1, user=1,
                                                              displayName=key, name=f"{key}.wav"), indent=1))
        z.write(os.path.join(HERE, "Song_8x6.song"), "samples/Song_8x6.song")
    return box.getvalue()


# --------------------------------------------------------------
# Step 2: Open the finished file again and check it
# --------------------------------------------------------------
def check(data, tempo, pads, grid):
    """open the finished file again and compare it with what was meant. Returns a list of problems"""
    bad = []
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if z.testzip() is not None:
            bad.append("damaged file")
        table = json.loads(z.read("8x6.json"))
        project = json.loads(z.read(next(n for n in z.namelist() if n.endswith(".json") and "/" not in n and n != "8x6.json")))
        if project["sessions"] != ["8x6.json"] or project["bpm"] != tempo:
            bad.append("wrong project settings")
        placed = {(s["col"], s["line"]): s for s in next(g for g in table["grids"] if g["grid_type"] == 0)["pads"] if s["sampleName"]}
        want = {(c, r): n for c, rows in enumerate(grid) for r, n in enumerate(rows)}
        if {k: int(s["sampleName"][:2]) for k, s in placed.items()} != want:
            bad.append("pads in the wrong places")
        for p in pads:
            with wave.open(io.BytesIO(z.read(f"samples/{p['number']:02d}.wav"))) as w:
                if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (SR, 2, 2):
                    bad.append(f"pad {p['number']}: wrong sound format")
                exact = p["beats"] * 60 / tempo * SR
                if abs(w.getnframes() - exact) > p["bars"]:
                    bad.append(f"pad {p['number']}: wrong length")
            if p["seconds"] > 20:
                bad.append(f"pad {p['number']}: too long")
            if not np.isfinite(p["clip"]).all() or np.abs(p["clip"]).max() > 0.95 or np.sqrt((p["clip"] ** 2).mean()) < 1e-4:
                bad.append(f"pad {p['number']}: bad sound")
    return bad
