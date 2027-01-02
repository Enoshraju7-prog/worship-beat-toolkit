"""The helper: this computer makes the songs of your private page (the page /us of the website).

The page only writes the orders down. This program asks the website every few seconds whether there is one. Then it gets the song,
from YouTube or as a file that waits in the private store of the website, starts the beat engine (main.py) for it, tells the page
how far it is, and puts the finished file into the store. No rented server is needed. And YouTube does not give songs to rented
servers, but it does to a computer at home.

It only ever asks: nobody can reach this computer from outside. And it can do one thing only, whatever the website says:
make the beat, or the music without the voice, from one part of one YouTube video or of one file.

    Helper.command      double-click it once. A Mac then starts the helper by itself at every login (scripts/helper.sh)
"""
import fcntl
import hashlib
import json
import os
import platform
import re
import secrets
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get("HELPER_HOME") or HERE.parents[1] / ".helper")           # key.json: the website and the key (npm run helper-key)
ALONE = bool(os.environ.get("HELPER_ALONE"))                                        # macOS started it, there is no window
SONGS = HOME / "songs"                                                              # the files that were sent to this computer
DAYS = 60                                                                           # so long they stay here: for a correction, and for a reported song (frontend/lib/report.ts)
BIGGEST = 170 << 20
LONGEST = 30 * 60                                                                   # seconds: as long as the engine can take (workflow.py)
APPLE = platform.system() == "Darwin" and platform.machine() == "arm64"


def state_of_the_engine(want):
    """A short word for the programs that decide how a song sounds. After a repair it is another word. Then the website keeps the file from
    before, and the new one is version 2. Programs that only bring the song or talk do not count, and a better beat is no other track"""
    beats, other = ("grid.py", "repeats.py", "pads.py", "cut.py", "pack.py"), ("helper.py", "main.py", "fetch.py")
    parts = [p for p in sorted(HERE.glob("*.py")) if p.name not in other + (beats if want == "track" else ("track.py",))]
    return hashlib.sha256(b"".join(p.read_bytes() for p in parts)).hexdigest()[:10]


TOOL = {want: state_of_the_engine(want) for want in ("pads", "track")}


class Sorry(Exception):
    """it did not work, in words for the page"""


class Unwanted(Exception):
    """the song was deleted on the page"""


def say(text):
    print(time.strftime("%H:%M"), text, flush=True)


# --------------------------------------------------------------
# Talking to the website
# --------------------------------------------------------------
class Website:
    def __init__(self, site, key):
        self.site, self.key = site, key
        self.near = urlsplit(site).hostname in ("127.0.0.1", "localhost")           # a test on this computer

    def tell(self, **message):
        """one message, one answer. None = no answer right now"""
        q = urllib.request.Request(self.site + "/api/helper", json.dumps(message).encode(), {
            "Authorization": f"Bearer {self.key}", "Content-Type": "application/json", "User-Agent": "worship-beats-helper"})
        try:
            with urllib.request.urlopen(q, timeout=40) as r:
                answer = json.load(r)
                return answer if isinstance(answer, dict) else None
        except urllib.error.HTTPError as e:
            if e.code == 401:
                raise SystemExit("The website does not accept the key of this helper. Make a new one: npm run helper-key (in the folder frontend).") from e
        except (OSError, ValueError):
            pass
        return None

    def is_store(self, link):
        at = urlsplit(link)
        if not self.near and (at.scheme != "https" or not re.search(r"(^|\.)(vercel\.com|vercel-storage\.com)$", at.hostname or "")):
            raise ValueError("this is not the store")

    def load(self, link, path, moved):
        """fetch a file from the store. False = the line broke"""
        self.is_store(link)
        half = path.with_suffix(".half")
        try:
            with urllib.request.urlopen(link, timeout=60) as r, half.open("wb") as f:
                size, at, said = int(r.headers.get("Content-Length") or 0), 0, time.time()
                while at < BIGGEST and (block := r.read(1 << 16)):
                    at += f.write(block)
                    if size and time.time() - said > 3:
                        moved(at / size)
                        said = time.time()
            if at and at == (size or at):
                half.replace(path)
                return True
            say("The file did not arrive completely. Trying again.")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise Sorry("The Mac does not have this file any more. Please send it again.") from e
            say(f"The store does not answer ({e}). Trying again.")
        except OSError as e:
            say(f"The file did not get through ({e}). Trying again.")
        return False

    def store(self, link, data, moved=lambda share: None):
        """put the finished file into the store. The link can only do that"""
        self.is_store(link)
        q = urllib.request.Request(link, Counted(data, moved), {"Content-Type": "application/octet-stream", "Content-Length": str(len(data))}, method="PUT")
        try:
            urllib.request.urlopen(q, timeout=120).close()
            return True
        except OSError as e:
            say(f"The file did not get through ({e}). Trying again.")
            return False


class Counted:
    """a file that says every few seconds how much of it is on its way. On weak Wi-Fi this is the longest step"""
    def __init__(self, data, moved):
        self.data, self.moved, self.at, self.said = data, moved, 0, time.time()

    def read(self, n=-1):
        part = self.data[self.at:self.at + n] if n >= 0 else self.data[self.at:]
        self.at += len(part)
        if time.time() - self.said > 3:
            self.moved(self.at / len(self.data))
            self.said = time.time()
        return part


def good(o):
    """The website checks every order, and we check it again. So even somebody who gets into the website cannot do more here"""
    def number(v):
        return isinstance(v, (int, float)) and not isinstance(v, bool)
    return bool(
        isinstance(o, dict) and re.fullmatch(r"beats-[0-9a-f]{18}", str(o.get("id")))
        and (re.fullmatch(r"[A-Za-z0-9_-]{11}", str(o["video"])) if "video" in o else o.get("file") is True and number(o.get("skip")) and -1 < o["skip"] < 86400)
        and number(o.get("start")) and number(o.get("end")) and 0 <= o["start"] < o["end"] <= 86400 and 20 <= o["end"] - o["start"] <= LONGEST + 1
        and o.get("want") in ("pads", "track") and number(o.get("speed")) and o["speed"] in (0.5, 1, 2) and number(o.get("move")) and o["move"] in range(-5, 6))


# --------------------------------------------------------------
# The beat engine for one song: the same program as on the rented servers
# --------------------------------------------------------------
class Engine:
    direct = urllib.request.build_opener(urllib.request.ProxyHandler({}))           # it is on this computer, so never ask a proxy

    def __init__(self, order):
        self.id, self.key, self.pack, self.finished = order["id"], secrets.token_hex(16), secrets.token_hex(16), False
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        where = {"link": "https://www.youtube.com/watch?v=" + order["video"]} if "video" in order else {"skip": order["skip"]}
        job = {**where, "start": order["start"], "end": order["end"], "want": order["want"], "name": str(order.get("name") or "")[:60]}
        self.program = subprocess.Popen([sys.executable, "main.py", str(self.port)], cwd=HERE, env={
            "DRUM_DEVICE": "mps" if APPLE else "cpu", **os.environ, "HOST": "127.0.0.1", "LIVES": "3600", "KEEP": "",
            "JOB": json.dumps(job), "JOB_TOKEN": self.key, "PACK_TOKEN": self.pack})

    def ask(self, path, body=None, key=None):
        q = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", body, {"Authorization": f"Bearer {key or self.key}"})
        with self.direct.open(q, timeout=60) as r:
            return r.read()

    def status(self):
        """None = it is still starting"""
        if self.program.poll() is not None:
            raise RuntimeError("the engine has stopped")
        try:
            return json.loads(self.ask("/status"))
        except OSError:
            return None

    def give(self, sound):
        """an order without a link waits for its file"""
        self.ask("/audio", sound.read_bytes())

    def fix(self, order):
        self.ask("/fix", json.dumps({"speed": order["speed"], "move": order["move"]}).encode())

    def stop(self):
        self.program.kill()
        self.program.wait()


def awake(how, pid=os.getpid()):
    """a Mac does not fall asleep in the middle of a song. It ends together with this program at the latest"""
    return subprocess.Popen(["caffeinate", how, "-w", str(pid)]) if platform.system() == "Darwin" else None


# --------------------------------------------------------------
# One song from the order to the store
# --------------------------------------------------------------
def make(order, web, old=None, pause=2.0):
    """gives the engine back when it is worth keeping: then a correction of this song takes a few seconds"""
    corrected = bool(old and old.id == order["id"] and old.finished and order["want"] == "pads" and old.program.poll() is None)
    if old and not corrected:
        old.stop()
    engine, sound, began, wait = old if corrected else None, None, time.time(), pause

    def far(step, share=0.0, title=""):
        """tell the page how far it is. True = the website wants to be asked less often"""
        answer = web.tell(id=order["id"], step=step, share=share, title=title) or {}
        if answer.get("go") is False:
            raise Unwanted
        return bool(answer.get("cold"))

    try:
        if corrected:
            engine.fix(order)
        else:
            sound = None if "video" in order else bring(order, web, far)
            engine = Engine(order)
        while True:
            s = engine.status() or {"state": "working", "step": "start"}
            if s["state"] == "failed":
                raise Sorry(s["error"])
            if s["state"] == "waiting":
                engine.give(sound)
                continue
            if s["state"] == "done":
                r = s["result"]
                if order["want"] == "track" or corrected or (r["speed"], r["move"]) == (order["speed"], order["move"]):
                    deliver(engine, web, s, far, TOOL[order["want"]])
                    engine.finished = True
                    say(f"Ready after {time.time() - began:.0f} seconds: {r['name']}")
                    return engine
                corrected = True
                engine.fix(order)
            wait = min(wait * 2, 60) if far(s.get("step", ""), s.get("share", 0), s.get("title", "")) else pause
            time.sleep(wait)
    except Unwanted:
        say("Nobody wants this song any more.")
    except Sorry as e:
        say(f"It did not work: {e}")
        tell_until_heard(web, id=order["id"], error=str(e))
        if engine and engine.finished:
            return engine
    except Exception as e:                                                          # one bad song must not stop the helper
        say(f"Something went wrong: {e!r}")
        tell_until_heard(web, id=order["id"], error="Something went wrong on the Mac. Please try again.")
    if engine:
        engine.stop()
    return None


def tell_until_heard(web, **message):
    """the internet may be gone for a while, for example when the Mac was asleep"""
    for wait in (1, 3, 10, 30, 60, 120, 300):
        answer = web.tell(**message)
        if answer is not None:
            return answer
        time.sleep(wait)
    return None


def link_for(what, order_id, web, **more):
    """a link into the store that can do one thing with one file"""
    answer = tell_until_heard(web, id=order_id, link=what, **more)
    if answer is None:
        raise RuntimeError("the website does not answer")
    if not answer.get("link"):
        raise Unwanted
    return answer["link"]


def bring(order, web, far):
    """a file waits in the store until it is here. Here it stays for 60 days, so nobody has to send it again for a correction"""
    here = SONGS / order["id"]
    if here.exists():
        return here
    SONGS.mkdir(parents=True, exist_ok=True)
    for wait in (2, 5, 20, 60, 180):
        far("fetch")
        if web.load(link_for("get", order["id"], web), here, lambda share: far("fetch", share)):
            tell_until_heard(web, id=order["id"], have=True)
            return here
        time.sleep(wait)
    raise RuntimeError("the file could not be fetched")


def deliver(engine, web, status, far, tool):
    """one line about the song, then the file: the same form that the rented servers leave in the store"""
    data, title, result = json.dumps(status).encode() + b"\n" + engine.ask("/pack", key=engine.pack), status.get("title", ""), status["result"]
    far("file", 0, title)
    say(f"Sending {len(data) / 1e6:.1f} MB.")
    for wait in (2, 5, 20, 60, 180):
        if web.store(link_for("put", engine.id, web, tool=tool), data, lambda share: far("file", share, title)):
            if tell_until_heard(web, id=engine.id, name=result["name"], tool=tool, **{k: result[k] for k in ("bpm", "end") if k in result}) is None:
                raise RuntimeError("the website does not answer")
            return
        time.sleep(wait)
    raise RuntimeError("the file could not be sent")


def tidy():
    """files that were sent long ago are not needed any more, and the diary does not grow for ever"""
    log = HOME / "log.txt"
    if ALONE and log.exists() and log.stat().st_size > 1 << 20:
        os.truncate(log, 0)
    for old in SONGS.glob("*"):
        if time.time() - old.stat().st_mtime > DAYS * 86400:
            old.unlink()


# --------------------------------------------------------------
# All day long: is there a song to make?
# --------------------------------------------------------------
def main():
    try:
        paper = json.loads((HOME / "key.json").read_text())
        web = Website(paper["site"], paper["key"])
        lock = (HOME / "key.json").open()
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except (FileNotFoundError, KeyError, ValueError):
        raise SystemExit("The helper needs its key first. In the folder frontend:  npm run helper-key https://your-site.vercel.app") from None
    except BlockingIOError:
        raise SystemExit("The helper is running already. You can close this window.") from None
    awake("-s")                                                                     # with the charger plugged in, this Mac stays awake
    say(f"The helper is ready. It makes the songs from {web.site}/us on this computer.")
    if not ALONE:
        print("      Keep this window open. With the charger plugged in, the Mac stays awake. To stop: Control + C.", flush=True)
    tidy()
    engine, wait, silent = None, 10, False
    while True:
        answer = web.tell()
        if answer is None:                                                          # no internet, or the website is busy
            if not silent:
                say("The website does not answer. The helper keeps trying.")
            silent, wait = True, min(wait * 2, 60) if silent else 5                 # often the line is only busy, so the next try comes soon
        else:
            if silent:
                say("The website answers again.")
            silent, order = False, answer.get("song")
            if order and good(order):
                say(f"A new song: {order.get('name') or 'without a name'}, {order['end'] - order['start']:.0f} seconds of music, {'from YouTube' if 'video' in order else 'from a file'}.")
                tidy()
                busy = awake("-i")
                engine = make(order, web, engine)
                if busy:
                    busy.terminate()
                continue
            if order:
                tell_until_heard(web, id=order.get("id"), error="The Mac did not accept this order.")
                continue
            # cold = the website had to ask its store. Its free plan allows that only a few hundred times a day
            wait = min(wait * 2, 600) if answer.get("cold") else max(5, min(float(answer.get("wait") or 10), 600))
        time.sleep(wait)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nThe helper has stopped. New songs wait until you start it again.")
