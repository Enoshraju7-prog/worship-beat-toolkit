"""One song from start to finish.

    1. fetch.py     get the chosen part of the song
    2. Beat This!   listen for beats and bar lines in the full recording
    3. separate.py  take the drums out. With voice.py, a better model for a strong computer, the voice goes out first
    4. grid.py      exact tempo and beat 1
    5. repeats.py   which bars are the very same recording again?
    6. pads.py      choose the beats and the fillers
    7. cut.py       cut them with the exact length, and lay the repeats on top of each other
    8. pack.py      write the .rmxl file and check it
    9. track.py     the music without the voice, as an MP3

One song makes one thing: the pads (steps 1 to 8), or the track (steps 1 and 9). The page has a tab for each of them.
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
import repeats
import separate
import track

SR = 44100
LONGEST = 30 * 60                # on your own computer. On the website visitors can choose at most 15 minutes (frontend/lib/time.ts)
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
    def __init__(self, start=0.0, end=None, name="", link=None, want="pads", skip=0.0, after=None):
        self.start, self.end, self.name, self.link = float(start), float(end) if end is not None else None, name, link
        self.want = want                                 # "pads" or "track"
        self.skip = float(skip)                          # the page sent only a piece of the song. It begins at this second
        self.after = after                               # called with this song whenever a piece of work is over
        self.title, self.step, self.share, self.state = "", "", 0.0, "waiting"
        self.error, self.trace, self.result, self.version = None, None, None, 0
        self.file = b""                                  # what was made: an .rmxl or an .mp3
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
        end = self.end - self.skip if self.end and self.end > self.start else None
        try:
            self.x = fetch.decode(path, self.start - self.skip, end, LONGEST)
        except fetch.Refused:
            raise
        except Exception as e:
            raise fetch.Refused("This file could not be read. Use an MP3, M4A, WAV or a video file.") from e
        finally:
            os.unlink(path)
        self.x = self.x[:LONGEST * SR]
        self.listen()

    # --------------------------------------------------------------
    # What was ordered?
    # --------------------------------------------------------------
    def listen(self):
        if len(self.x) < SHORTEST * SR:
            raise fetch.Refused("This part is too short. Choose at least 20 seconds, better a whole song.")
        self.loud, self.long = float(np.sqrt((self.x ** 2).mean())), len(self.x) / SR
        if self.loud < 1e-4:
            raise fetch.Refused("This part is silent.")
        import torch
        torch.set_num_threads(int(os.environ.get("CORES", os.cpu_count() or 4)))
        self.music() if self.want == "track" else self.beats()
        del self.x

    def finish(self, file, **facts):
        """the file, and what the page wants to know about it"""
        self.file = file
        self.result = plain(dict(facts, start=self.start, end=self.start + self.long, size=len(file)))
        self.version += 1

    # --------------------------------------------------------------
    # Steps 2 and 3: Listen for the beat, then take the drums out
    # --------------------------------------------------------------
    def beats(self):
        from beat_this.inference import Audio2Frames
        self.say("listen")
        if self.loud < 0.1:                                    # a soft recording, for example a phone at the back of the hall: the network would miss half of the beats
            self.x, self.loud = self.x * (0.15 / self.loud), 0.15
        b, d = Audio2Frames(checkpoint_path=os.environ.get("BEAT_MODEL", "final0"), device="cpu", float16=False)(self.x.mean(1), SR)
        self.beat, self.down = grid.sigmoid(np.asarray(b)), grid.sigmoid(np.asarray(d))
        self.say("drums")
        self.stem = separate.drums(self.x, lambda v: self.say("drums", v), self.device).astype("f4")
        self.make()

    # --------------------------------------------------------------
    # Steps 4 to 8: Tempo and beat 1, choose, cut, pack
    # --------------------------------------------------------------
    def make(self):
        self.say("beat")
        songs = grid.songs_in(self.beat)                           # a pack has one speed. With several songs in this part, the longest one gives the pads
        i, j = (round(t * grid.FPS) for t in songs[0])
        stem, beat, down, start = self.stem[i * 882:j * 882], self.beat[i:j], self.down[i:j], self.start + i / grid.FPS      # 882 samples are one step of the two curves
        seconds = stem[:len(stem) // SR * SR].reshape(-1, SR * 2)
        playing = int((np.sqrt((seconds ** 2).mean(1)) > 0.02 * self.loud).sum())      # what is softer is only a trace of other instruments
        if playing < 7:
            raise fetch.Refused(f"There are {'hardly any' if playing else 'no'} drums in this part of the song. Choose a part where they play.")
        g = grid.read(beat, down, stem, self.speed, self.move, 0.01 * self.loud)
        if g is None:
            raise fetch.Refused("No beat was found in this part. Choose a part where the drums play.")
        self.say("pads", 0.3)
        again = repeats.Repeats(stem, g["bars"], 60 / g["exact"] * g["pulses"])
        c = pads.choose(g["bars"], g["d"], g["bpm"], g["pulses"], count=again.count)
        columns = pads.layout(c, pads.ending(c, g["bars"], g["d"]))
        made, places, order, k = cut.cut(stem, g, c, columns, start, again)
        name = pack.plain_name(self.name or self.title, k.tempo)
        self.say("pads", 0.7)
        data = pack.build(name, k.tempo, made, places)
        bad = pack.check(data, k.tempo, made, places)
        if bad:
            raise RuntimeError("; ".join(bad))
        only, *others = [[round(self.start + t) for t in s] for s in songs]
        show = ("number", "kind", "bars", "beats", "seconds", "from", "level", "word", "rest", "takes")
        self.finish(data, name=name, bpm=k.tempo, pulses=g["pulses"], pulse_bpm=g["bpm"], bar=round(k.bar / SR, 3), columns=places, order=order,
                    pads=[{q: p[q] for q in show} for p in made], steady=round(g["steady"], 2), pull=max(abs(p["pull"]) for p in made),
                    speed=self.speed, move=self.move, rough=c["rough"] > 0, **(dict(only=only, others=others) if others else {}))

    # --------------------------------------------------------------
    # The listener corrects the speed or beat 1: only steps 4 to 8 run again
    # --------------------------------------------------------------
    def fix(self, speed, move):
        self.speed, self.move = speed, move
        self.make()

    # --------------------------------------------------------------
    # Step 9: The recording minus the voice
    # --------------------------------------------------------------
    def music(self):
        self.say("voice")
        voice = separate.vocals(self.x, lambda v: self.say("voice", v), self.device)
        y = track.without(voice, self.x)
        if y is None:
            raise fetch.Refused("Nobody sings in this part of the song, so there is no voice to take out.")
        self.say("track")
        name = f"{track.plain_name(self.name or self.title)} - no voice"
        self.finish(track.mp3(y, name, lambda v: self.say("track", v)), name=name)
