"""Only the drums of a recording, with the official drum model of Demucs (htdemucs_ft, MIT licence)."""
import hashlib
import os

import numpy as np

URL = "https://dl.fbaipublicfiles.com/demucs/hybrid_transformer/f7e0c4bc-ba3fe64a.th"
PIECE = 343980                   # 7.8 seconds, the length this model was trained on
SHA = "ba3fe64ae8ef66ac9a4857222ce48efbdc5eb3ad375cb79dd13debee5aaa4066"
_model = None


# --------------------------------------------------------------
# The model: 84 MB, downloaded once and checked
# --------------------------------------------------------------
def model(device="cpu"):
    global _model
    if _model is None:
        import torch
        from demucs.states import load_model
        path = os.environ.get("DRUM_MODEL") or os.path.expanduser("~/.cache/torch/hub/checkpoints/f7e0c4bc-ba3fe64a.th")
        if not os.path.exists(path):
            os.makedirs(os.path.dirname(path), exist_ok=True)
            torch.hub.download_url_to_file(URL, path, hash_prefix=SHA)
        with open(path, "rb") as f:
            if hashlib.sha256(f.read()).hexdigest() != SHA:
                raise RuntimeError("the drum model file is damaged")
        _model = load_model(torch.load(path, map_location="cpu", weights_only=False)).eval().to(device)
    return _model


# --------------------------------------------------------------
# Take the drums out, piece by piece
# --------------------------------------------------------------
def drums(x, overlap=0.1, say=lambda share: None, device="cpu"):
    """x: float stereo at 44.1 kHz, returns the drums at the same level"""
    import torch
    net = model(device)
    k = net.sources.index("drums")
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
