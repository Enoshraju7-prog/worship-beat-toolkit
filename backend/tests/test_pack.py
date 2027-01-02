"""The .rmxl file and the small web server around one song."""
import http.client
import io
import json
import os
import socket
import subprocess
import sys
import time
import wave
import zipfile
from concurrent.futures import ThreadPoolExecutor

import pack
import pytest

APP = os.path.join(os.path.dirname(__file__), "..", "app")


@pytest.fixture(scope="module")
def rmxl(pads_of_song):
    _, made, places, _, k = pads_of_song
    name = pack.plain_name("Test song / తెలుగు", k.tempo)
    return name, pack.build(name, k.tempo, made, places), made, places, k


def test_the_file_is_a_real_project(rmxl):
    name, data, made, places, k = rmxl
    assert pack.check(data, k.tempo, made, places) == []
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert z.testzip() is None
        names = z.namelist()
        project = json.loads(z.read(next(n for n in names if n.endswith(".json") and "/" not in n and n != "8x6.json")))
        table = json.loads(z.read("8x6.json"))
        for p in made:
            with wave.open(io.BytesIO(z.read(f"samples/{p['number']:02d}.wav"))) as w:
                assert (w.getframerate(), w.getnchannels(), w.getsampwidth(), w.getnframes()) == (44100, 2, 2, len(p["clip"]))
    assert project["bpm"] == k.tempo and project["quantize"] == 4
    kind = {p["number"]: p["kind"] for p in made}
    loops = next(g for g in table["grids"] if g["grid_type"] == 0)["pads"]
    there = {(s["col"], s["line"]): s for s in loops if s["sampleName"]}
    assert len(there) == sum(len(c) for c in places)
    for col, rows in enumerate(places):
        for line, n in enumerate(rows):
            s = there[(col, line)]
            assert s["sampleName"] == f"{n:02d}.wav"
            assert s["playMode"] == (0 if kind[n] == "beat" else 1)         # beats loop, everything else plays once
            assert s["quantize"] == -1                                      # no numbers on the pads in the app


def test_a_wrong_file_is_noticed(rmxl):
    _, data, made, places, k = rmxl
    assert pack.check(data, k.tempo + 1, made, places)
    assert pack.check(data, k.tempo, made, [c[::-1] for c in places])


def test_names_that_every_phone_can_read():
    assert pack.plain_name("Sri Yesundu: Janminche!", 149) == "Sri Yesundu Janminche 149"
    assert pack.plain_name("తెలుగు", 90) == "Worship Beat 90"
    assert pack.plain_name("../../etc", 73.5) == "etc 73.5"


@pytest.fixture(scope="module")
def server():
    with socket.socket() as s:                                              # a free one, so that several test runs do not meet
        s.bind(("127.0.0.1", 0))
        port = str(s.getsockname()[1])
    env = {**os.environ, "HOST": "127.0.0.1", "LIVES": "600", "JOB": '{"start":0,"end":60}', "JOB_TOKEN": "page", "PACK_TOKEN": "pack"}
    p = subprocess.Popen([sys.executable, "main.py", port], cwd=APP, env=env)
    for _ in range(600):                                                    # an old Intel Mac needs its time to start
        try:
            if ask(port, "GET", "/up")[0] == 200:
                break
        except OSError:
            assert p.poll() is None, "the server ended by itself"
            time.sleep(0.1)
    yield port
    p.kill()
    p.wait()


def ask(port, how, path, key=None, body=None, part=None):
    c = http.client.HTTPConnection("127.0.0.1", int(port), timeout=10)
    c.request(how, path, body, {**({"Authorization": f"Bearer {key}"} if key else {}), **({"X-Part": part} if part else {})})
    r = c.getresponse()
    return r.status, r.read()


def test_only_the_right_key_opens_the_door(server):
    assert ask(server, "GET", "/status")[0] == 401
    assert ask(server, "GET", "/status", "wrong")[0] == 401
    assert ask(server, "GET", "/status", "page")[0] == 200
    assert ask(server, "GET", "/pack", "page")[0] == 401                    # the song has not been counted yet
    assert ask(server, "GET", "/pack", "pack")[0] == 404                    # right key, but no song yet
    assert ask(server, "POST", "/audio", "wrong", b"x")[0] == 401


def test_a_file_in_parts_that_is_no_song_gets_a_clear_answer(server):
    """six parts at the same time, in any order; one of them is sent twice because the answer got lost"""
    song = os.urandom(600_000)
    parts = [(a, a + 100_000) for a in range(0, 600_000, 100_000)]
    send = lambda p: ask(server, "POST", "/audio", "page", song[p[0]:p[1]], f"{p[0]}-{p[1]}/600000")[0]
    assert ask(server, "POST", "/fix", "page", b'{"speed":2}')[0] == 400
    assert ask(server, "POST", "/audio", "page", b"x" * 10, "0-20/600000")[0] == 409                 # says 20 bytes, brings 10
    assert ask(server, "POST", "/audio", "page", b"x" * 10, "0-10/1000000000")[0] == 413             # bigger than 900 MB
    assert send(parts[3]) == 200
    s = json.loads(ask(server, "GET", "/status", "page")[1])
    assert s["state"] == "waiting" and s["have"] == {"300000": 100_000}                              # so a phone that slept knows what is missing
    with ThreadPoolExecutor(5) as pool:
        assert list(pool.map(send, [parts[i] for i in (5, 0, 4, 2, 1)])) == [200] * 5
    assert send(parts[1]) == 200
    for _ in range(60):
        s = json.loads(ask(server, "GET", "/status", "page")[1])
        if s["state"] != "working":
            break
        time.sleep(0.1)
    assert s["state"] == "failed" and "could not be read" in s["error"]


def test_the_finished_file_can_be_fetched_in_parts(monkeypatch):
    import threading
    from http.server import ThreadingHTTPServer
    for k, v in {"JOB": "{}", "JOB_TOKEN": "page", "PACK_TOKEN": "pack"}.items():
        monkeypatch.setenv(k, v)
    import main
    data = os.urandom(250_000)
    monkeypatch.setattr(main.SONG, "file", data)
    web = ThreadingHTTPServer(("127.0.0.1", 0), main.Page)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    port = web.server_address[1]
    assert ask(port, "GET", "/pack", "pack")[1] == data
    assert b"".join(ask(port, "GET", "/pack", "pack", part=f"{a}-{min(a + 90_000, 250_000)}")[1] for a in range(0, 250_000, 90_000)) == data
    assert ask(port, "GET", "/pack", "pack", part="200000-300000")[0] == 416
    assert ask(port, "GET", "/pack", "page", part="0-10")[0] == 401
    web.shutdown()


def test_a_copy_of_the_finished_song_goes_into_the_store(monkeypatch):
    """the page may be asleep and this server gone, so the pads must also be somewhere else"""
    import threading
    from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
    from types import SimpleNamespace
    came, answers = [], [500, 200]

    class Store(BaseHTTPRequestHandler):
        def do_PUT(self):
            came.append(self.rfile.read(int(self.headers["Content-Length"])))
            self.send_response(answers.pop(0) if answers else 200)
            self.end_headers()

        def log_message(self, *_):
            pass

    for k, v in {"JOB": "{}", "JOB_TOKEN": "page", "PACK_TOKEN": "pack"}.items():
        monkeypatch.setenv(k, v)
    import main
    web = ThreadingHTTPServer(("127.0.0.1", 0), Store)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    monkeypatch.setattr(main, "KEEP", f"http://127.0.0.1:{web.server_address[1]}/songs/one")
    monkeypatch.setattr(main.time, "sleep", lambda _: None)
    song = SimpleNamespace(state="done", version=1, trace=None, file=b"PK\n the pads", status=lambda: {"state": song.state, "result": {"name": "తెలుగు\n90"}})
    main.keep(song)
    assert len(came) == 2 and came[0] == came[1]                            # the store did not answer the first time
    line, pads = came[1].split(b"\n", 1)
    assert json.loads(line)["result"]["name"] == "తెలుగు\n90" and pads == b"PK\n the pads"
    song.state = "failed"
    main.keep(song)
    assert len(came) == 2                                                   # a correction that failed does not replace the good pads
    song.version, song.file, song.trace = 0, b"", "line 7"
    main.keep(song)
    assert json.loads(came[2]) == {"state": "failed", "result": {"name": "తెలుగు\n90"}, "trace": "line 7"}
    web.shutdown()


def test_the_page_is_heard_but_not_the_website(server):
    c = http.client.HTTPConnection("127.0.0.1", int(server), timeout=10)
    quiet = lambda: json.loads(ask(server, "GET", "/status", "page")[1])["quiet"]
    c.request("GET", "/status", headers={"Authorization": "Bearer page", "Origin": "https://site.test"})
    c.getresponse().read()
    time.sleep(1.1)
    assert quiet() >= 1
    assert quiet() >= 1                                                     # asking from the website is no sign of life
    c.request("GET", "/status", headers={"Authorization": "Bearer page", "Origin": "https://site.test"})
    c.getresponse().read()
    assert quiet() < 1
