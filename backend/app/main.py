"""A small web server around one song. It answers only to the page that started it.

    GET  /up       is the server there?
    POST /audio    the song file (not needed when the order has a link)
    GET  /status   how far is it, and the result
    GET  /pack     the finished .rmxl file (needs the second key)
    POST /fix      other speed, or beat 1 somewhere else

Files travel in several parts at the same time, because one connection across the world is slow.
A part that gets lost is simply sent again.     X-Part: from-to/size

The page may fall asleep or lose its connection at any moment. The work goes on without it, and the finished pads are also
copied into the store of the website. So they can still be fetched when this server is gone.
"""
import hmac
import json
import os
import re
import sys
import tempfile
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import quote

import workflow

# --------------------------------------------------------------
# The order comes from the website (frontend/lib/machine.*.ts)
# --------------------------------------------------------------
TOKEN = os.environ["JOB_TOKEN"]
PACK = os.environ["PACK_TOKEN"]                         # handed out by the web app once the song has been counted
ORDER = json.loads(os.environ["JOB"])
KEEP = os.environ.get("KEEP")                           # a link that can write exactly one file into the store. Not at home
BIGGEST = 300 * 1024 * 1024


def keep(song):
    """the copy: one line about the song, then the file. A correction that failed does not replace a good one"""
    for wait in (1, 4, 10, 0):
        if not KEEP or (song.state != "done" and song.version):
            return
        line = json.dumps({**song.status(), "trace": song.trace}).encode() + b"\n"
        copy = urllib.request.Request(KEEP, line + (song.file[1] if song.file else b""), {"Content-Type": "application/octet-stream"}, method="PUT")
        try:
            return urllib.request.urlopen(copy, timeout=60).close()
        except OSError as e:
            print("keep:", e, file=sys.stderr, flush=True)
            time.sleep(wait)


SONG = workflow.Song(ORDER.get("start", 0), ORDER.get("end"), ORDER.get("name", ""), ORDER.get("link"), after=keep)


class Upload:
    """the song file, put together from its parts in any order"""
    def __init__(self):
        self.lock, self.path, self.have = threading.Lock(), None, {}

    def write(self, at, blocks):
        with self.lock:
            if self.path is None:
                fd, self.path = tempfile.mkstemp()
                os.close(fd)
        with open(self.path, "r+b") as f:
            f.seek(at)
            for b in blocks:
                f.write(b)

    def complete(self, at, length, size):
        """true once: when the last missing part has arrived"""
        with self.lock:
            before = sum(self.have.values())
            self.have[at] = length
            return before < size <= sum(self.have.values())


UPLOAD = Upload()


class Page(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    heard = time.time()                                 # the last sign of life from the page

    def log_message(self, *_):
        pass

    def answer(self, code, body=b"", kind="application/json", extra=()):
        if isinstance(body, dict):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Part")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Max-Age", "3600")
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def hear(self):
        """a browser always says where it comes from. The website asks too, but that is no sign of life from the page"""
        if self.headers.get("Origin"):
            Page.heard = time.time()

    def allowed(self, token=TOKEN):
        given = (self.headers.get("Authorization") or "").removeprefix("Bearer ")
        if hmac.compare_digest(given.encode(), token.encode()):
            self.hear()
            return True
        self.answer(401, {"error": "not allowed"})
        return False

    def part(self, size):
        """which bytes: X-Part: from-to/size. Without it, all of them"""
        given = self.headers.get("X-Part")
        if not given:
            return 0, size, size
        m = re.fullmatch(r"(\d{1,10})-(\d{1,10})(?:/(\d{1,10}))?", given)
        a, b, total = (int(m[1]), int(m[2]), int(m[3] or size)) if m else (0, 0, 0)
        return (a, b, total) if a < b <= total else None

    def do_OPTIONS(self):
        self.answer(204)

    def do_GET(self):
        if self.path == "/up":
            return self.answer(200, {"up": True})
        if not self.allowed(PACK if self.path == "/pack" else TOKEN):
            return
        if self.path == "/status":
            quiet = round(time.time() - Page.heard, 1)
            return self.answer(200, {**SONG.status(), "quiet": quiet, **({"have": dict(UPLOAD.have)} if SONG.state == "waiting" else {})})
        if self.path == "/pack" and SONG.file:
            name, data = SONG.file
            part = self.part(len(data))
            if part is None:
                return self.answer(416, {"error": "There is no such part."})
            return self.answer(200, data[part[0]:part[1]], "application/octet-stream", [("Content-Disposition", f"attachment; filename*=UTF-8''{quote(name)}.rmxl")])
        self.answer(404, {"error": "not found"})

    def do_POST(self):
        size = int(self.headers.get("Content-Length") or 0)
        if not self.allowed():
            self.close_connection = True
            return
        if self.path == "/audio":
            a, b, total = self.part(size) or (0, 0, 0)
            again = UPLOAD.have.get(a) == size                  # it was here already, only our answer got lost
            if total > BIGGEST or size <= 0 or b - a != size or (SONG.state != "waiting" and not again):
                self.close_connection = True
                return self.answer(413 if total > BIGGEST else 409, {"error": "This file is too big. The limit is 300 MB." if total > BIGGEST else "Please start again."})
            left = size

            def blocks():
                nonlocal left
                while left > 0:
                    data = self.rfile.read(min(left, 1 << 16))
                    if not data:
                        return
                    self.hear()
                    left -= len(data)
                    yield data

            if again:
                for _ in blocks():
                    pass
            else:
                UPLOAD.write(a, blocks())
            if left:
                self.close_connection = True
                return self.answer(400, {"error": "The upload stopped half-way. Please try again."})
            if UPLOAD.complete(a, size, total):
                SONG.go(SONG.from_file, UPLOAD.path)
            return self.answer(200, {"have": sum(UPLOAD.have.values())})
        if self.path == "/fix" and size < 1000:
            want = json.loads(self.rfile.read(size) or b"{}")
            speed, move = float(want.get("speed", 1)), int(want.get("move", 0))
            if speed not in (0.5, 1, 2) or not -6 < move < 6 or not hasattr(SONG, "stem"):
                return self.answer(400, {"error": "That is not possible."})
            SONG.go(SONG.fix, speed, move)
            return self.answer(200, SONG.status())
        self.answer(404, {"error": "not found"})


if __name__ == "__main__":
    if os.environ.get("LIVES"):                         # at home nobody deletes this program, so it ends by itself
        end = threading.Timer(float(os.environ["LIVES"]), os._exit, [0])
        end.daemon = True
        end.start()
    if ORDER.get("link"):
        SONG.go(SONG.from_link)
    web = ThreadingHTTPServer((os.environ.get("HOST", "0.0.0.0"), int(sys.argv[1]) if len(sys.argv) > 1 else 8080), Page)
    web.daemon_threads = True
    web.serve_forever()
