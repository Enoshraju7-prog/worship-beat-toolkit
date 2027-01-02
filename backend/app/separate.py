"""One part of a recording: only the drums, or only the voice. With the official models of Demucs (htdemucs_ft, MIT licence).

If the better voice model is there (voice.py), it finds the voice. And it takes the voice out before the drums are looked for: the drum model
then hears less that is not a drum, and the drums come out cleaner. Measured with songs whose drums we know: 14.1 instead of 12.4 dB.
"""
import hashlib
import os

import numpy as np

import voice

HOST = "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/"
PIECE = 343980                   # 7.8 seconds, the length these models were trained on
MODELS = {                       # every part has its own specialist
    "drums": ("f7e0c4bc-ba3fe64a.th", "ba3fe64ae8ef66ac9a4857222ce48efbdc5eb3ad375cb79dd13debee5aaa4066"),
    "vocals": ("04573f0d-f3cf25b2.th", "f3cf25b222c4eed7cd49dd8b2c9597d50c18bd154090f7b919cfa5f93cf22c49"),
}
_ready = {}


# --------------------------------------------------------------
# The models: 84 MB each, downloaded once and checked
# --------------------------------------------------------------
def model(part, device="cpu"):
    if part not in _ready:
        import torch
        from demucs.states import load_model
        name, sha = MODELS[part]
        path = os.path.join(os.environ.get("PART_MODELS") or os.path.expanduser("~/.cache/torch/hub/checkpoints"), name)
        if not os.path.exists(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
            torch.hub.download_url_to_file(HOST + name, path, hash_prefix=sha)
        with open(path, "rb") as f:
            if hashlib.sha256(f.read()).hexdigest() != sha:
                raise RuntimeError(f"the model for the {part} is damaged")
        _ready[part] = load_model(torch.load(path, map_location="cpu", weights_only=False)).eval().to(device)
    return _ready[part]


# --------------------------------------------------------------
# The two things a song is needed for
# --------------------------------------------------------------
def drums(x, say=lambda share: None, device="cpu"):
    if not voice.file():
        return only("drums", x, overlap=0.25, say=say, device=device)
    sung = voice.only(x, lambda v: say(0.7 * v), device)
    return only("drums", x - sung, overlap=0.25, say=lambda v: say(0.7 + 0.3 * v), device=device)


def vocals(x, say=lambda share: None, device="cpu"):
    return voice.only(x, say, device) if voice.file() else only("vocals", x, say=say, device=device)


# --------------------------------------------------------------
# Take one part out, piece by piece
# --------------------------------------------------------------
def only(part, x, overlap=0.1, say=lambda share: None, device="cpu"):
    """The graphics chip is much faster, but it can be busy or refuse. Then the processor does the same work"""
    try:
        return take(part, x, overlap, say, device)
    except RuntimeError as e:
        if device == "cpu":
            raise
        print(f"The graphics chip stopped ({e}). The processor goes on.", flush=True)
        _ready.pop(part, None)
        return take(part, x, overlap, say, "cpu")


def take(part, x, overlap, say, device):
    """x: float stereo at 44.1 kHz, returns only this part of it, at the same level.
    Overlap 0.25 instead of 0.1 makes the drums 0.4 dB cleaner and needs a fifth more time. Twice or four times as long gives hardly more, also for the voice"""
    import torch
    net = model(part, device)
    k = net.sources.index(part)
    mono = x.mean(1)
    mean, std = float(mono.mean()), float(mono.std()) or 1.0
    v = torch.from_numpy(((x - mean) / std).T.copy()).float()
    n, hop = v.shape[1], int(PIECE * (1 - overlap))
    fade = PIECE - hop
    ramp = np.sin(np.linspace(0, np.pi / 2, fade + 2)[1:-1]) ** 2
    starts = list(range(0, max(n - fade, 1), hop))
    out, weight = np.zeros((2, n), "f4"), np.zeros(n, "f4")
    with torch.inference_mode():
        for i, a in enumerate(starts):
            part = v[:, a:a + PIECE]
            m = part.shape[1]
            left = (PIECE - m) // 2                       # a short last piece sits in the middle of silence
            p = torch.nn.functional.pad(part, (left, PIECE - m - left))
            y = net(p[None].to(device))[0, k].float().cpu().numpy()[:, left:left + m]
            w = np.ones(m, "f4")
            if i:
                w[:fade] = ramp[:m]
            if i < len(starts) - 1:
                w[-fade:] = ramp[::-1]
            out[:, a:a + m] += y * w
            weight[a:a + m] += w
            say((i + 1) / len(starts))
    return (out / np.maximum(weight, 1e-6)).T * std + mean
