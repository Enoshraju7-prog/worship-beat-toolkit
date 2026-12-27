"""One song from start to finish.

    1. fetch.py     get the chosen part of the song
    2. Beat This!   listen for beats and bar lines in the full recording
    3. separate.py  take the drums out
    4. grid.py      exact tempo and beat 1
    5. pads.py      choose the beats and the fillers
    6. cut.py       cut them with the exact length
    7. pack.py      write the .rmxl file and check it
    8. track.py     the music without the voice, as an MP3

The visitor chooses: the pads (steps 1 to 7), the track (steps 1 and 8), or both.
"""
import os
import threading
import time
import traceback

import numpy as np

import cut
import fetch
import grid
import pack
import pads
import separate
import track

SR = 44100
LONGEST = 12 * 60
SHORTEST = 20


def plain(v):
    """numbers that JSON understands"""
    if isinstance(v, dict):
        return {k: plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [plain(x) for x in v]
    if isinstance(v, np.generic):
        return v.item()
    return v


class Song:
    # --------------------------------------------------------------
    # State: the page asks for it about once a second
    # --------------------------------------------------------------
    def __init__(self, start=0.0, end=None, name="", link=None, want="pads", after=None):
        self.start, self.end, self.name, self.link = float(start), float(end) if end is not None else None, name, link
        self.want = want                                 # "pads", "track" or "both"
        self.after = after                               # called with this song whenever a piece of work is over
        self.title, self.step, self.share, self.state = "", "", 0.0, "waiting"
        self.error, self.trace, self.result, self.version = None, None, None, 0
        self.pads, self.track, self.sorry = None, None, None    # pads and track: what the page wants to know, and the file itself
        self.files = b""                                 # everything that was made: first the .rmxl, then the .mp3
        self.lock, self.began, self.times = threading.Lock(), time.time(), {}
        self.device = os.environ.get("DRUM_DEVICE", "cpu")
        self.speed, self.move = 1.0, 0

    def say(self, step, share=0.0):
        if step != self.step:
            self.times[step] = round(time.time() - self.began, 1)
        self.step, self.share = step, float(share)

    def status(self):
        return dict(state=self.state, step=self.step, share=round(self.share, 3), title=self.title, error=self.error, version=self.version,
                    result=self.result if self.state == "done" else None, seconds=round(time.time() - self.began, 1), times=self.times)

    def go(self, work, *args):
        """run in the background, so the page can keep asking how far it is"""
        with self.lock:
            if self.state == "working":
                return False
            self.state, self.error = "working", None

        def run():
            try:
                work(*args)
                self.state = "done"
            except fetch.Refused as e:
                self.error, self.state = str(e), "failed"
            except Exception:
                traceback.print_exc()
                self.trace = traceback.format_exc()[-1500:]
                self.error, self.state = "Something went wrong on our side. Please try again.", "failed"
            if self.after:
                self.after(self)

        threading.Thread(target=run, daemon=True).start()
        return True

    # --------------------------------------------------------------
    # Step 1: Get the sound, from a link or from a file
    # --------------------------------------------------------------
    def from_link(self):
        self.say("fetch")
        self.x, info = fetch.fetch(self.link, self.start, self.end, share=lambda v: self.say("fetch", v))
        self.title = info.get("title") or ""
        self.listen()

    def from_file(self, path):
        self.say("fetch")
        end = self.end if self.end and self.end > self.start else None
        try:
            self.x = fetch.decode(path, self.start, end, LONGEST)
        except fetch.Refused:
            raise
        except Exception as e:
            raise fetch.Refused("This file could not be read. Use an MP3, M4A, WAV or a video file.") from e
        finally:
            os.unlink(path)
        self.x = self.x[:LONGEST * SR]
        self.listen()

    # --------------------------------------------------------------
    # What was ordered? If only one of two things works out, the visitor gets that one, and a word about the other
    # --------------------------------------------------------------
    def listen(self):
        if len(self.x) < SHORTEST * SR:
            raise fetch.Refused("This part is too short. Choose at least 20 seconds, better a whole song.")
        self.loud, self.long = float(np.sqrt((self.x ** 2).mean())), len(self.x) / SR
        if self.loud < 1e-4:
            raise fetch.Refused("This part is silent.")
        import torch
        torch.set_num_threads(int(os.environ.get("CORES", os.cpu_count() or 4)))
        trouble = []
        for work in {"pads": [self.beats], "track": [self.music]}.get(self.want, [self.beats, self.music]):
            try:
                work()
            except fetch.Refused as e:
                trouble.append(str(e))
        del self.x
        if not self.pads and not self.track:
            raise fetch.Refused(" ".join(trouble))
        self.sorry = " ".join(trouble) or None
        self.finish()

    def finish(self):
        facts, files = self.pads or (dict(name=track.plain_name(self.name or self.title), start=self.start, end=self.start + self.long, size=0), b"")
        song, sound = self.track or (None, b"")
        self.files = files + sound
        self.result = plain({**facts, "track": song, "sorry": self.sorry})
        self.version += 1

    # --------------------------------------------------------------
    # Steps 2 and 3: Listen for the beat, then take the drums out
    # --------------------------------------------------------------
    def beats(self):
        from beat_this.inference import Audio2Frames
        self.say("listen")
        b, d = Audio2Frames(checkpoint_path=os.environ.get("BEAT_MODEL", "final0"), device="cpu", float16=False)(self.x.mean(1), SR)
        self.beat, self.down = grid.sigmoid(np.asarray(b)), grid.sigmoid(np.asarray(d))
        self.say("drums")
        self.stem = separate.only("drums", self.x, say=lambda v: self.say("drums", v), device=self.device).astype("f4")
        self.make()

    # --------------------------------------------------------------
    # Steps 4 to 7: Tempo and beat 1, choose, cut, pack
    # --------------------------------------------------------------
    def make(self):
        self.say("beat")
        if np.sqrt((self.stem ** 2).mean()) < 0.01 * self.loud:
            raise fetch.Refused("There are no drums in this part of the song.")
        g = grid.analyse(self.beat, self.down, self.stem, self.speed, self.move)
        if g is None or len(g["bars"]) < 8:
            raise fetch.Refused("No steady drum beat was found in this part. Choose a part where the drums play.")
        self.say("pads", 0.3)
        c = pads.choose(g["bars"], g["d"], g["bpm"], g["pulses"])
        if c is None:
            raise fetch.Refused("The drums change all the time here, so no part of them can loop. Choose another part.")
        columns = pads.layout(c, pads.ending(c, g["bars"], g["d"]))
        made, places, order, k = cut.cut(self.stem, g, c, columns, self.start)
        name = pack.plain_name(self.name or self.title, k.tempo)
        self.say("pads", 0.7)
        data = pack.build(name, k.tempo, made, places)
        bad = pack.check(data, k.tempo, made, places)
        if bad:
            raise RuntimeError("; ".join(bad))
        show = ("number", "kind", "bars", "beats", "seconds", "from", "level", "word", "rest")
        self.pads = (dict(name=name, bpm=k.tempo, pulses=g["pulses"], pulse_bpm=g["bpm"], bar=round(k.bar / SR, 3), columns=places, order=order,
                          pads=[{q: p[q] for q in show} for p in made], steady=round(g["steady"], 2), pull=max(abs(p["pull"]) for p in made),
                          start=self.start, end=self.start + self.long, speed=self.speed, move=self.move, size=len(data)), data)

    # --------------------------------------------------------------
    # The listener corrects the speed or beat 1: only steps 4 to 7 run again
    # --------------------------------------------------------------
    def fix(self, speed, move):
        self.speed, self.move = speed, move
        self.make()
        self.finish()

    # --------------------------------------------------------------
    # Step 8: The recording minus the voice
    # --------------------------------------------------------------
    def music(self):
        self.say("voice")
        voice = separate.only("vocals", self.x, say=lambda v: self.say("voice", v), device=self.device)
        y = track.without(voice, self.x)
        if y is None:
            raise fetch.Refused("Nobody sings in this part of the song, so there is no voice to take out.")
        self.say("track")
        name = f"{track.plain_name(self.name or self.title)} - no voice"
        sound = track.mp3(y, name, lambda v: self.say("track", v))
        self.track = dict(name=name, size=len(sound), seconds=round(self.long, 1)), sound
