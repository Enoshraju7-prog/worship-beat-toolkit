"""Get only the asked-for part of a song, as 44.1 kHz stereo.

A plain download: no cookies, no accounts, no proxies. If YouTube refuses, we say so and stop.
"""
import importlib
import re
import subprocess
import sys
import time
from urllib.parse import urlsplit

import av
import numpy as np
import requests

SR = 44100
UNKNOWN = "YouTube did not give us this video. Try again in a minute, or use an audio file instead."


class Refused(Exception):
    """the message is shown to the visitor"""


# --------------------------------------------------------------
# Step 1: Look up the video (only used when the tool runs on your own computer)
# --------------------------------------------------------------
def video_id(link):
    m = re.search(r"(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|live/|shorts/|embed/|v/))([\w-]{11})(?![\w-])", link or "")
    if not m:
        raise Refused("That does not look like a YouTube link.")
    return m.group(1)


def look_up(link):
    import yt_dlp
    opts = dict(quiet=True, no_warnings=True, noplaylist=True, skip_download=True, cachedir=False,
                format="bestaudio[protocol^=http][protocol!*=m3u8]/bestaudio/best", socket_timeout=20, retries=3)
    try:
        with yt_dlp.YoutubeDL(opts) as y:
            info = y.extract_info("https://www.youtube.com/watch?v=" + video_id(link), download=False)
    except yt_dlp.utils.DownloadError as e:
        raise Refused(explain(str(e))) from e
    if info.get("is_live"):
        raise Refused("This stream is still live. Try again when it has ended.")
    if info.get("live_status") in ("is_upcoming", "post_live"):
        raise Refused("YouTube is still preparing this video. Try again later.")
    return info


def explain(text):
    t = text.lower()
    if "not a bot" in t or "sign in to confirm" in t and "age" not in t:
        return "YouTube is refusing downloads from our server right now. Try again later, or use an audio file instead."
    if "age" in t and "sign in" in t:
        return "This video is age-restricted, so it cannot be fetched."
    if "private" in t:
        return "This video is private."
    if "members" in t:
        return "This video is for channel members only."
    if "unavailable" in t or "removed" in t or "terminated" in t:
        return "This video is not available."
    if "country" in t or "region" in t:
        return "This video is blocked in the country where our server is. Use an audio file instead."
    return UNKNOWN


# --------------------------------------------------------------
# Step 2: Read only the part that is needed
# --------------------------------------------------------------
class Pieces:
    """a file on YouTube's servers, read in small pieces. One long request is slowed down to playing speed"""

    def __init__(self, url, headers, size):
        if not (urlsplit(url).hostname or "").endswith(".googlevideo.com"):
            raise Refused(UNKNOWN)
        self.url, self.size, self.at, self.block, self.data, self.begin = url, size, 0, 1 << 19, b"", 0
        self.web = requests.Session()
        self.web.headers.update({k: v for k, v in headers.items() if k.lower() != "accept-encoding"})
        self.got = 0

    def seekable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, to, whence=0):
        self.at = to + (self.at if whence == 1 else self.size if whence == 2 else 0)
        return self.at

    def read(self, n=-1):
        n = self.size - self.at if n < 0 else min(n, self.size - self.at)
        if n <= 0:
            return b""
        i = self.at - self.begin
        if not 0 <= i < len(self.data):
            follows = self.at == self.begin + len(self.data)
            self.block = min(self.block * 2, 1 << 22) if follows else 1 << 19
            self.data, self.begin, i = self.load(self.at, min(self.at + self.block, self.size)), self.at, 0
        out = self.data[i:i + n]
        self.at += len(out)
        return out

    def load(self, a, b):
        for turn in range(5):
            try:
                r = self.web.get(self.url, headers={"Range": f"bytes={a}-{b - 1}"}, timeout=(10, 25))
                if r.status_code in (200, 206) and len(r.content) == b - a:
                    self.got += b - a
                    return r.content
                if r.status_code in (403, 410):
                    raise PermissionError(r.status_code)
            except requests.RequestException:
                pass
            time.sleep(0.5 + turn)
        raise ConnectionError("no answer")


# --------------------------------------------------------------
# Any song file: decode the chosen part
# --------------------------------------------------------------
def decode(source, start=0.0, end=None, longest=None, say=lambda share: None):
    """decode start..end (seconds) of a file to float stereo"""
    out, have = [], 0
    with av.open(source) as box:
        if not box.streams.audio:
            raise Refused("There is no sound in this file.")
        s = box.streams.audio[0]
        s.thread_type = "AUTO"
        if start > 5:
            box.seek(int((start - 3) / s.time_base), stream=s, backward=True, any_frame=False)
        rs = av.AudioResampler(format="fltp", layout="stereo", rate=SR)
        first = None
        for f in box.decode(s):
            if f.pts is None:
                continue
            t = float(f.pts * s.time_base)
            if t + f.samples / f.sample_rate < start - 0.5:
                continue
            if end is not None and t > end + 0.5:
                break
            if first is None:
                first = t
            f.pts = None
            for r in rs.resample(f):
                a = r.to_ndarray()
                out.append(a)
                have += a.shape[1]
            if end is not None and len(out) % 200 == 0:
                say(min(have / SR / max(end - start, 1), 1))
            if longest and have > (longest + 2) * SR:
                break
        for r in rs.resample(None):
            out.append(r.to_ndarray())
    if first is None:
        raise Refused("That part is past the end of the song.")
    x = np.concatenate(out, 1).T.astype("f4")
    a = int(round((start - first) * SR))
    x = x[a:] if a >= 0 else np.vstack([np.zeros((-a, 2), "f4"), x])
    return x[:int(round((end - start) * SR))] if end is not None else x


# --------------------------------------------------------------
# A link and two times go in, the sound comes out
# --------------------------------------------------------------
def renew():
    """YouTube changes often. If its helper no longer understands it, get the newest version once"""
    try:
        done = subprocess.run(["uv", "pip", "install", "-q", "--python", sys.executable, "-U", "yt-dlp[default,deno]"], capture_output=True, timeout=60)
    except (OSError, subprocess.SubprocessError):
        return False
    for m in [m for m in sys.modules if m.split(".")[0] in ("yt_dlp", "yt_dlp_ejs")]:
        del sys.modules[m]
    importlib.invalidate_caches()
    return done.returncode == 0


def fetch(link, start, end, say=lambda title: None, share=lambda share: None):
    video_id(link)
    try:
        info = look_up(link)
    except Refused as e:
        if str(e) != UNKNOWN or not renew():
            raise
        info = look_up(link)
    length = info.get("duration") or 0
    if length and start >= length - 5:
        raise Refused("The start time is past the end of the video.")
    if length:
        end = min(end, length)
    wait = (info.get("available_at") or 0) - time.time()        # YouTube asks us to wait a few seconds
    if 0 < wait < 60:
        time.sleep(wait + 0.5)
    say(info.get("title") or "")
    last = None
    for turn in range(3):
        try:
            size = info.get("filesize") or int(requests.head(info["url"], timeout=20).headers["Content-Length"])
            return decode(Pieces(info["url"], info.get("http_headers") or {}, size), start, end, say=share), info
        except Refused:
            raise
        except Exception as e:                                   # a dropped connection: ask for a new address and try again
            last = e
            time.sleep(2 + 3 * turn)
            info = look_up(link)
    raise Refused("YouTube stopped the download. Try again in a minute, or use an audio file instead.") from last
