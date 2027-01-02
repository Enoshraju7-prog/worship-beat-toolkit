"""The helper on your own computer. The website and the beat engine are pretend here, so no song and no internet is needed."""
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import helper
import pytest
from workflow import LONGEST

ORDER = {"id": "beats-0123456789abcdef01", "video": "abcdefghijk", "start": 60, "end": 260, "name": "Song", "want": "pads", "speed": 1, "move": 0}
FILE = {k: v for k, v in ORDER.items() if k != "video"} | {"file": True, "skip": 57.9}


@pytest.fixture
def web():
    """a website that writes down what it hears"""
    class Site(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            message = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            assert self.headers["Authorization"] == "Bearer the-key"
            heard.append(message)
            unwanted = "step" in message and len([m for m in heard if "step" in m]) > site.patience
            answer = {"go": False} if unwanted else {"go": True, **({"link": f"{site.site}/store"} if message.get("link") else {})}
            self.reply(json.dumps(answer).encode())

        def do_GET(self):
            site.fetched += 1
            if site.sound is None:
                return self.send_error(404)
            self.reply(site.sound)

        def do_PUT(self):
            site.files.append(self.rfile.read(int(self.headers["Content-Length"])))
            self.reply(b"")

        def reply(self, body):
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    server, heard = HTTPServer(("127.0.0.1", 0), Site), []
    threading.Thread(target=server.serve_forever, daemon=True).start()
    site = helper.Website(f"http://127.0.0.1:{server.server_port}", "the-key")
    site.heard, site.files, site.patience, site.sound, site.fetched = heard, [], 99, b"the song", 0
    yield site
    server.shutdown()


@pytest.fixture
def engines(monkeypatch):
    """a pretend engine: it goes through `plan`, one state after the other"""
    made = []

    class Engine:
        plan = [None, {"step": "fetch"}, {"step": "drums", "share": 0.5}, "done"]
        fixable = True

        def __init__(self, order):
            self.id, self.key, self.pack, self.finished, self.steps, self.speed, self.move, self.fixed, self.stopped = order["id"], "k", "p", False, list(self.plan), 1, 0, 0, False
            self.given = None if "video" in order else b""
            self.program = self
            made.append(self)

        def poll(self):
            return 0 if self.stopped else None

        def give(self, sound):
            self.given = sound.read_bytes()

        def status(self):
            if self.given == b"":
                return {"state": "waiting", "step": ""}
            now = self.steps.pop(0) if len(self.steps) > 1 else self.steps[0]
            if now == "done":
                return {"state": "done", "step": "pads", "version": 1, "result": {"name": "Song 90", "bpm": 90, "end": 251.4, "speed": self.speed, "move": self.move}}
            return now and {"state": "working", "share": 0, **now}

        def fix(self, order):
            self.fixed += 1
            self.speed, self.move = order["speed"], order["move"]
            self.steps = [{"step": "pads"}, "done" if self.fixable else {"state": "failed", "error": "No steady beat."}]

        def ask(self, path, key=None):
            assert (path, key) == ("/pack", "p")
            return b"the file"

        def stop(self):
            self.stopped = True

    monkeypatch.setattr(helper, "Engine", Engine)
    monkeypatch.setattr(helper.time, "sleep", lambda s: None)
    return made


@pytest.fixture(autouse=True)
def quiet(monkeypatch, tmp_path):
    monkeypatch.setattr(helper, "say", lambda text: None)
    monkeypatch.setattr(helper, "SONGS", tmp_path / "songs")


def test_only_real_orders_are_accepted():
    assert helper.good(ORDER) and helper.good({**ORDER, "want": "track", "speed": 0.5, "move": -5, "name": None})
    wrong = [{"id": "../../etc"}, {"video": "abc"}, {"video": "abcdefghij; rm"}, {"video": "https://evil"}, {"start": -1}, {"end": 61}, {"end": ORDER["start"] + LONGEST + 2}, {"end": float("nan")},
             {"start": "60"}, {"start": True}, {"want": "all"}, {"speed": 3}, {"move": 9}, {"move": 0.5}]
    assert [w for w in wrong if helper.good({**ORDER, **w})] == []
    assert helper.LONGEST == LONGEST and helper.good({**ORDER, "end": ORDER["start"] + LONGEST})                    # half an hour, as long as the engine can take
    assert not helper.good(None) and not helper.good([]) and not helper.good({})
    assert helper.good(FILE) and helper.good({**FILE, "skip": -0.02})
    assert [w for w in ({"file": "/etc/passwd"}, {"file": False}, {"skip": None}, {"skip": -5}, {"video": ""}) if helper.good({**FILE, **w})] == []


def test_a_song_goes_to_the_store_and_the_page_hears_how_far_it_is(web, engines):
    engine = helper.make(ORDER, web)
    line, file = web.files[0].split(b"\n", 1)
    assert json.loads(line)["result"]["name"] == "Song 90" and file == b"the file"
    assert [m["step"] for m in web.heard if "step" in m] == ["start", "fetch", "drums", "file"]
    assert web.heard[-1] == {"id": ORDER["id"], "name": "Song 90", "bpm": 90, "end": 251.4, "tool": helper.TOOL["pads"]}
    assert web.heard[-2] == {"id": ORDER["id"], "link": "put", "tool": helper.TOOL["pads"]}    # the website decides with it where the file goes
    assert engine is engines[0] and engine.finished and not engine.stopped


def test_a_repaired_engine_has_another_word(monkeypatch, tmp_path):
    """so the website knows that a song that is made again is version 2"""
    for program in ("helper.py", "main.py", "fetch.py", "separate.py", "pads.py", "track.py"):
        (tmp_path / program).write_text(program)
    monkeypatch.setattr(helper, "HERE", tmp_path)
    words = lambda: (helper.state_of_the_engine("pads"), helper.state_of_the_engine("track"))
    pads, track = words()
    assert len(pads) == 10 and pads != track
    for program, other in {"helper.py": (False, False), "fetch.py": (False, False), "pads.py": (True, False), "track.py": (False, True), "separate.py": (True, True)}.items():
        (tmp_path / program).write_text("repaired")
        now = words()
        assert (now[0] != pads, now[1] != track) == other, program
        pads, track = now


def test_a_correction_uses_the_engine_that_is_still_there(web, engines):
    engine = helper.make(ORDER, web)
    assert helper.make({**ORDER, "speed": 2, "move": 1}, web, engine) is engine
    assert len(engines) == 1 and engine.fixed == 1 and len(web.files) == 2


def test_a_correction_much_later_makes_the_song_again(web, engines):
    engine = helper.make({**ORDER, "speed": 2}, web)
    assert engine.fixed == 1 and len(web.files) == 1                    # only the corrected file is sent
    assert json.loads(web.files[0].split(b"\n", 1)[0])["result"]["speed"] == 2


def test_another_song_ends_the_engine_before(web, engines):
    first = helper.make(ORDER, web)
    helper.make({**ORDER, "id": "beats-ffffffffffffffffff"}, web, first)
    assert first.stopped and len(engines) == 2


def test_a_file_comes_out_of_the_store_and_is_forgotten_there(web, engines):
    engine = helper.make(FILE, web)
    assert engine.given == b"the song" and len(web.files) == 1
    said = [next(iter(m.keys() - {"id"} & {"step", "link", "have", "name"}), None) and {k: v for k, v in m.items() if k in ("step", "link", "have", "name")} for m in web.heard]
    assert said == [{"step": "fetch"}, {"link": "get"}, {"have": True}, {"step": "start"}, {"step": "fetch"}, {"step": "drums"}, {"step": "file"}, {"link": "put"}, {"name": "Song 90"}]


def test_a_file_that_is_here_already_is_not_fetched_again(web, engines):
    first = helper.make(FILE, web)
    helper.make({**ORDER, "id": "beats-ffffffffffffffffff"}, web, first)     # another song in between
    web.sound = None
    assert helper.make({**FILE, "speed": 2}, web).fixed == 1 and web.fetched == 1


def test_a_file_that_is_gone_is_explained(web, engines):
    web.sound = None
    assert helper.make(FILE, web) is None
    assert "send it again" in web.heard[-1]["error"] and engines == []


def test_a_file_that_stops_half_way_is_fetched_again(web, monkeypatch, tmp_path):
    real, turns = helper.urllib.request.urlopen, []

    class Half:
        """a line that breaks after a few bytes"""
        headers = {"Content-Length": "8"}
        read = lambda self, n, parts=[b"the ", b""]: parts.pop(0)
        __enter__ = lambda self: self
        __exit__ = lambda *_: None

    monkeypatch.setattr(helper.urllib.request, "urlopen", lambda *a, **k: Half() if isinstance(a[0], str) and not turns.append(1) and len(turns) == 1 else real(*a, **k))
    monkeypatch.setattr(helper.time, "sleep", lambda s: None)
    helper.SONGS.mkdir()
    assert not web.load(f"{web.site}/store", tmp_path / "song", lambda share: None) and not (tmp_path / "song").exists()
    assert web.load(f"{web.site}/store", tmp_path / "song", lambda share: None) and (tmp_path / "song").read_bytes() == b"the song"


def test_old_files_do_not_stay_for_ever():
    helper.SONGS.mkdir()
    for name, days in (("old", helper.DAYS + 1), ("new", helper.DAYS - 1)):
        (helper.SONGS / name).write_bytes(b"x")
        helper.os.utime(helper.SONGS / name, (0, helper.time.time() - days * 86400))
    helper.tidy()
    assert [p.name for p in helper.SONGS.iterdir()] == ["new"]


def test_the_page_hears_why_it_did_not_work(web, engines, monkeypatch):
    monkeypatch.setattr(helper.Engine, "plan", [{"step": "fetch"}, {"state": "failed", "error": "This video is private."}])
    assert helper.make(ORDER, web) is None
    assert web.heard[-1] == {"id": ORDER["id"], "error": "This video is private."} and engines[0].stopped and not web.files


def test_a_failed_correction_keeps_the_engine_for_the_next_try(web, engines, monkeypatch):
    engine = helper.make(ORDER, web)
    monkeypatch.setattr(helper.Engine, "fixable", False)
    assert helper.make({**ORDER, "speed": 2}, web, engine) is engine and web.heard[-1]["error"] == "No steady beat."
    monkeypatch.setattr(helper.Engine, "fixable", True)
    assert helper.make({**ORDER, "move": 1}, web, engine) is engine and web.heard[-1]["name"] == "Song 90"


def test_a_deleted_song_is_not_made_to_the_end(web, engines):
    web.patience = 1
    assert helper.make(ORDER, web) is None
    assert engines[0].stopped and not web.files


def test_an_accident_does_not_stop_the_helper(web, engines, monkeypatch):
    monkeypatch.setattr(helper.Engine, "status", lambda self: 1 / 0)
    assert helper.make(ORDER, web) is None and "went wrong" in web.heard[-1]["error"]


def test_the_file_goes_only_to_the_store():
    far = helper.Website("https://site.test", "the-key")
    for link in ("https://evil.test/x", "http://blob.vercel-storage.com/x", "https://vercel-storage.com.evil.test/x", "file:///etc/passwd"):
        with pytest.raises(ValueError):
            far.store(link, b"")
        with pytest.raises(ValueError):
            far.load(link, helper.SONGS / "x", None)


def test_a_slow_upload_says_how_far_it_is(web, monkeypatch):
    clock = iter(range(0, 10**6, 2))
    monkeypatch.setattr(helper.time, "time", lambda: next(clock))
    shares, data = [], bytes(range(256)) * 4000
    assert web.store(f"{web.site}/store", data, shares.append)
    assert web.files == [data] and len(shares) > 5 and shares == sorted(shares) and shares[-1] <= 1


def test_a_busy_line_is_tried_again_soon(monkeypatch, tmp_path):
    """the page would think that the Mac is asleep"""
    answers, waits = iter([{"wait": 30}, None, None, None, None, None, {"wait": 30}]), []
    (tmp_path / "key.json").write_text(json.dumps({"site": "https://a-site.test", "key": "the-key"}))
    monkeypatch.setattr(helper, "HOME", tmp_path)
    monkeypatch.setattr(helper, "awake", lambda how: None)
    monkeypatch.setattr(helper.Website, "tell", lambda self, **message: next(answers))
    monkeypatch.setattr(helper.time, "sleep", waits.append)
    with pytest.raises(StopIteration):                                      # the pretend website has nothing more to say
        helper.main()
    assert waits == [30, 5, 10, 20, 40, 60, 30]


def test_no_answer_is_not_an_accident():
    assert helper.Website("http://127.0.0.1:9", "the-key").tell() is None


def test_the_diary_does_not_grow_for_ever(monkeypatch, tmp_path):
    monkeypatch.setattr(helper, "HOME", tmp_path)
    monkeypatch.setattr(helper, "ALONE", True)
    log = tmp_path / "log.txt"
    for size, stays in ((1000, 1000), ((1 << 20) + 1, 0)):
        log.write_bytes(b"x" * size)
        helper.tidy()
        assert log.stat().st_size == stays


def test_the_processor_goes_on_when_the_graphics_chip_stops(monkeypatch):
    import separate
    used = []

    def take(part, x, overlap, say, device):
        used.append(device)
        if device == "mps":
            raise RuntimeError("out of memory")
        return x

    monkeypatch.setattr(separate, "take", take)
    assert separate.only("drums", "the song", device="mps") == "the song" and used == ["mps", "cpu"]
    monkeypatch.setattr(separate, "take", lambda *a: 1 / 0)
    with pytest.raises(ZeroDivisionError):
        separate.only("drums", "the song")
