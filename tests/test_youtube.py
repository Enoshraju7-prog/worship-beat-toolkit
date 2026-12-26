"""YouTube links without the network: the needed parts, refusals and the error text."""

import copy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import threading

import numpy as np
import pytest
import soundfile as sf
import yt_dlp

from worship_beats import youtube
from worship_beats.audio import ingest
from worship_beats.cli import main

LINK = "https://youtu.be/00000000000"
FORBIDDEN = "unable to download video data: HTTP Error 403: Forbidden"


def download(job):
    return ingest(LINK, job, progress=lambda _: None)


@pytest.fixture
def refused(monkeypatch, tmp_path):
    """A pretend video with a 2-second and a 3-second copy of its sound on a local server.

    The server answers "403 Forbidden" for every copy whose name is in the returned set.
    """
    names = set()
    for name, seconds in (("weak", 2), ("good", 3)):
        sf.write(tmp_path / f"{name}.wav", np.zeros((44100 * seconds, 2)), 44100)

    class Server(BaseHTTPRequestHandler):
        def do_GET(self):
            name = self.path.strip("/")
            if name in names:
                return self.send_error(403)
            data = (tmp_path / f"{name}.wav").read_bytes()
            self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Server)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    video = dict(id="0" * 11, title="Pretend video", extractor="test", extractor_key="")
    video["formats"] = [
        dict(format_id=name, abr=abr, ext="wav", acodec="pcm", vcodec="none")
        | dict(url=f"http://127.0.0.1:{server.server_port}/{name}")
        for name, abr in (("weak", 48), ("good", 130))
    ]
    monkeypatch.setattr(
        yt_dlp.YoutubeDL,
        "extract_info",
        lambda self, link, download: self.process_ie_result(
            copy.deepcopy(video), download
        ),
    )
    yield names
    server.shutdown()


def test_the_best_sound_is_taken(refused, tmp_path):
    assert download(tmp_path / "job")["duration_seconds"] == 3


def test_a_refused_copy_is_replaced_by_the_next_one(refused, tmp_path):
    refused.add("good")
    assert download(tmp_path / "job")["duration_seconds"] == 2


def test_a_refused_video_can_be_tried_again_in_the_same_folder(refused, tmp_path):
    refused.update({"good", "weak"})
    with pytest.raises(RuntimeError, match="YouTube refused to give the sound"):
        download(tmp_path / "job")
    refused.clear()
    assert download(tmp_path / "job")["duration_seconds"] == 3


@pytest.fixture
def fail(monkeypatch, tmp_path):
    """Let the download fail with a message of yt-dlp and return the toolkit's message."""

    def run(message):
        def extract_info(self, link, download):
            raise yt_dlp.utils.DownloadError(message)

        monkeypatch.setattr(yt_dlp.YoutubeDL, "extract_info", extract_info)
        with pytest.raises(RuntimeError) as error:
            download(tmp_path / "job")
        return str(error.value)

    return run


@pytest.mark.parametrize(
    "message,reason",
    [
        (f"\x1b[0;31mERROR:\x1b[0m {FORBIDDEN}\nTraceback", FORBIDDEN),
        (
            "ERROR: [youtube] 00000000000: Sign in to confirm you're not a bot. "
            "Use --cookies-from-browser or --cookies for the authentication.",
            "Sign in to confirm you're not a bot",
        ),
        (
            "ERROR: [youtube] 00000000000: Unable to extract data; please report this "
            "issue on https://github.com/yt-dlp/yt-dlp/issues",
            "Unable to extract data",
        ),
        ("", "DownloadError"),
    ],
)
def test_a_failed_download_tells_the_reason(fail, message, reason):
    assert fail(message) == (
        f"YouTube download unavailable: {reason}. Supply an authorized local "
        "audio/video file; no access-control bypass is attempted."
    )


def test_a_failed_download_names_the_missing_part(fail, monkeypatch):
    monkeypatch.setattr(youtube, "find_deno", lambda: None)
    text = fail(f"ERROR: {FORBIDDEN}")
    assert FORBIDDEN in text
    assert "Missing on this computer: Deno. Run the setup script again" in text


def test_a_plain_installation_has_every_part(monkeypatch, tmp_path):
    monkeypatch.setenv("PATH", str(tmp_path))
    assert youtube.missing_parts() == []


def test_doctor_reports_youtube_without_failing(monkeypatch, capsys):
    assert main(["doctor"]) == 0
    assert json.loads(capsys.readouterr().out)["youtube_ready"] is True
    monkeypatch.setattr(youtube, "find_deno", lambda: None)
    assert main(["doctor"]) == 0
    report = json.loads(capsys.readouterr().out)
    assert report["youtube_ready"] is False
    assert report["deno"] is None
