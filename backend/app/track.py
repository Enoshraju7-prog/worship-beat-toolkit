"""The music without the voice, as an MP3 to sing over.

We do not collect the instruments one by one. We take the recording and subtract the voice, so everything else stays exactly as it was.
"""
import io
import re

import av
import numpy as np

SR = 44100
PEAK = 0.92                      # MP3 makes the peaks a little higher, so some room stays free
LOUDER = 2.0                     # without the voice there is room to be louder, but never more than twice as loud
LONG = 15 * 60 + 1               # seconds. Longer music gets a smaller MP3
NOBODY = 0.03                    # a "voice" 30 dB softer than the song is only a trace of the instruments


# --------------------------------------------------------------
# Step 1: The recording minus the voice
# --------------------------------------------------------------
def without(voice, x):
    """None = nobody sings here"""
    level = lambda v: float(np.sqrt((v ** 2).mean()))
    if level(voice) < NOBODY * level(x):
        return None
    y = x - voice
    y *= min(PEAK / max(float(np.abs(y).max()), 1e-9), LOUDER)
    for side, seconds in ((y, 0.01), (y[::-1], 0.05)):         # soft edges: a cut in the middle of a sound would click
        n = int(seconds * SR)
        side[:n] *= np.linspace(0, 1, n, dtype="f4")[:, None]
    return y


# --------------------------------------------------------------
# Step 2: The MP3, in the best quality an MP3 can have
# --------------------------------------------------------------
def mp3(y, title, say=lambda share: None):
    """the best quality up to 15 minutes. Longer music gets half of the bits, so half an hour is no bigger than that: about 36 MB"""
    box = io.BytesIO()
    with av.open(box, "w", format="mp3") as f:
        f.metadata["title"] = title
        s = f.add_stream("libmp3lame", rate=SR, layout="stereo", bit_rate=320_000 if len(y) <= LONG * SR else 160_000)
        for a in range(0, len(y), 10 * SR):
            part = av.AudioFrame.from_ndarray(np.ascontiguousarray(y[a:a + 10 * SR].T), format="fltp", layout="stereo")
            part.sample_rate = SR
            f.mux(s.encode(part))
            say(a / len(y))
        f.mux(s.encode(None))
    return box.getvalue()


def plain_name(text):
    """letters of every language may stay. Only signs that a file name cannot have go out"""
    t = re.sub(r'[\\/:*?"<>|\x00-\x1f]+', " ", text or "")
    return re.sub(r"\s+", " ", t).strip(" .-_")[:60].strip() or "Worship song"
