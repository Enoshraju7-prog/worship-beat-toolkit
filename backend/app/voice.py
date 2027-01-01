"""A second, better voice model: Mel-Band RoFormer, trained by Kimberley Jensen (MIT licence). It needs a strong computer.

It is used only when VOICE_MODEL names its file. Without it everything runs as before, with the voice model of Demucs (separate.py).
The network is written down here with plain PyTorch, so no other package is needed. It follows the paper arXiv:2310.01809 and its open version by
Phil Wang (MIT licence). The file holds only numbers and is read as such.

    the song -> short moments x 60 bands of pitch -> 6 rounds: "what happens over time?", then "what sounds together?" -> how much of each tone is voice
"""
import hashlib
import os

import numpy as np

SHA = "87201f4d31afb5bc79993230fc49446918425574db48c01c405e44f365c7559e"
SR, WINDOW, HOP = 44100, 2048, 441
PIECE = 8 * SR                   # the length it was trained on
OVERLAP = 1.1                    # twice as much work with 2.0, and not better: 17.0 dB both times
_ready = {}


def file():
    """None = use the other model"""
    path = os.path.expanduser(os.environ.get("VOICE_MODEL", ""))
    return path if path and os.path.exists(path) else None


# --------------------------------------------------------------
# The network
# --------------------------------------------------------------
def bands(n=60):
    """which of the 1025 tones belong to which band. Low bands are narrow and high bands are wide, as we hear (the mel scale)"""
    tones, step, knee, bend = np.linspace(0, SR / 2, WINDOW // 2 + 1), 200 / 3, 1000.0, np.log(6.4) / 27
    top = knee / step + np.log(SR / 2 / knee) / bend
    m = np.linspace(0, top, n + 2)
    edge = np.where(m < knee / step, m * step, knee * np.exp(bend * (m - knee / step)))
    far, wide = edge[:, None] - tones[None], np.diff(edge)
    w = np.maximum(0, np.minimum(-far[:-2] / wide[:-1, None], far[2:] / wide[1:, None])).astype("f4") > 0
    w[0, 0] = w[-1, -1] = True
    return w


def network(dim=384, depth=6, heads=8, head=64):
    import torch
    from torch import nn
    from torch.nn import functional as F

    class Norm(nn.Module):
        def __init__(self, size):
            super().__init__()
            self.gamma, self.scale = nn.Parameter(torch.ones(size)), size ** 0.5

        def forward(self, x):                                  # in full precision, or the sum of the squares gets too big
            return (F.normalize(x.float(), dim=-1) * self.scale * self.gamma.float()).to(x.dtype)

    class Turn(nn.Module):
        """tells the network where a value sits: in time or in pitch"""
        def __init__(self):
            super().__init__()
            self.freqs = nn.Parameter(1 / 10000 ** (torch.arange(0, head, 2).float() / head))

        def forward(self, x):
            a = torch.arange(x.shape[-2], device=x.device, dtype=self.freqs.dtype)[:, None] * self.freqs
            c, s = a.cos().to(x.dtype), a.sin().to(x.dtype)
            u, v = x[..., ::2], x[..., 1::2]
            return torch.stack((u * c - v * s, v * c + u * s), -1).flatten(-2)

    class Attention(nn.Module):
        def __init__(self):
            super().__init__()
            self.rotary_embed, self.norm = Turn(), Norm(dim)
            self.to_qkv = nn.Linear(dim, heads * head * 3, bias=False)
            self.to_gates = nn.Linear(dim, heads)
            self.to_out = nn.Sequential(nn.Linear(heads * head, dim, bias=False))

        def forward(self, x):
            x = self.norm(x)
            b, n, _ = x.shape
            q, k, v = self.to_qkv(x).view(b, n, 3, heads, -1).permute(2, 0, 3, 1, 4)
            y = F.scaled_dot_product_attention(self.rotary_embed(q), self.rotary_embed(k), v)
            y = y * self.to_gates(x).transpose(1, 2)[..., None].sigmoid()
            return self.to_out(y.transpose(1, 2).reshape(b, n, -1))

    class Think(nn.Module):
        def __init__(self):
            super().__init__()
            self.net = nn.Sequential(Norm(dim), nn.Linear(dim, dim * 4), nn.GELU(), nn.Identity(), nn.Linear(dim * 4, dim))

        def forward(self, x):
            return self.net(x)

    class Round(nn.Module):
        def __init__(self):
            super().__init__()
            self.layers, self.norm = nn.ModuleList([nn.ModuleList([Attention(), Think()])]), Norm(dim)

        def forward(self, x):
            for look, think in self.layers:
                x = x + look(x)
                x = x + think(x)
            return self.norm(x)

    class Net(nn.Module):
        def __init__(self):
            super().__init__()
            w = bands()
            tones = np.concatenate([np.flatnonzero(r) for r in w])
            self.sizes = [int(v) * 4 for v in w.sum(1)]        # two sides (left and right) x two numbers for every tone
            self.register_buffer("at", torch.from_numpy((tones[:, None] * 2 + np.arange(2)).ravel()), persistent=False)
            self.register_buffer("often", torch.from_numpy(np.repeat(w.sum(0), 2)).float()[:, None], persistent=False)
            self.layers = nn.ModuleList([nn.ModuleList([Round(), Round()]) for _ in range(depth)])
            self.band_split = nn.Module()
            self.band_split.to_features = nn.ModuleList([nn.Sequential(Norm(s), nn.Linear(s, dim)) for s in self.sizes])
            self.mask_estimators = nn.ModuleList([nn.Module()])
            self.mask_estimators[0].to_freqs = nn.ModuleList([nn.Sequential(nn.Sequential(
                nn.Linear(dim, dim * 4), nn.Tanh(), nn.Linear(dim * 4, dim * 4), nn.Tanh(), nn.Linear(dim * 4, s * 2)), nn.GLU(-1)) for s in self.sizes])

        def forward(self, x):
            """x: pieces x 2 sides x samples. Returns only the voice"""
            b, c, n = x.shape
            win = torch.hann_window(WINDOW, device=x.device)
            S = torch.stft(x.reshape(-1, n), WINDOW, HOP, WINDOW, win, return_complex=True)
            S = S.view(b, c, *S.shape[1:]).transpose(1, 2).reshape(b, -1, S.shape[-1])
            y = torch.view_as_real(S[:, self.at]).permute(0, 2, 1, 3).flatten(2).to(self.band_split.to_features[0][1].weight.dtype)
            y = torch.stack([f(v) for f, v in zip(self.band_split.to_features, y.split(self.sizes, -1))], 2)
            for time, pitch in self.layers:
                t, k, d = y.shape[1:]
                y = time(y.transpose(1, 2).reshape(-1, t, d)).view(b, k, t, d).transpose(1, 2)
                y = pitch(y.reshape(-1, k, d)).view(b, t, k, d)
            m = torch.cat([f(v) for f, v in zip(self.mask_estimators[0].to_freqs, y.unbind(2))], -1)
            m = m.view(b, y.shape[1], -1, 2).transpose(1, 2)
            share = torch.zeros(b, S.shape[1], S.shape[2], 2, device=x.device).index_add_(1, self.at, m.float()) / self.often[..., None]
            out = torch.view_as_complex(share.contiguous()) * S
            out = out.view(b, -1, c, S.shape[-1]).transpose(1, 2).reshape(b * c, -1, S.shape[-1])
            return torch.istft(out, WINDOW, HOP, WINDOW, win, length=n).view(b, c, n)

    return Net()


def model(device):
    if device not in _ready:
        import torch
        path = file()
        with open(path, "rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != SHA:
                raise RuntimeError("the file of the voice model is damaged")
        net = network()
        net.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
        net = net.eval().to(device)
        if device != "cpu":                                    # half precision: a third less time on a graphics chip, and no difference in the sound
            for m in net.modules():
                if isinstance(m, torch.nn.Linear) or hasattr(m, "gamma"):
                    m.to(torch.float16)
        _ready[device] = net
    return _ready[device]


# --------------------------------------------------------------
# The voice of a song, piece by piece
# --------------------------------------------------------------
def only(x, say=lambda share: None, device="cpu"):
    """x: float stereo at 44.1 kHz. If the graphics chip stops, the processor does the same work"""
    try:
        return take(model(device), x, say, device)
    except RuntimeError as e:
        if device == "cpu" or "damaged" in str(e):
            raise
        print(f"The graphics chip stopped ({e}). The processor goes on.", flush=True)
        _ready.pop(device, None)
        return take(model("cpu"), x, say, "cpu")


def take(net, x, say=lambda share: None, device="cpu"):
    import torch
    n, hop = len(x), int(PIECE / OVERLAP)
    edge, fade = PIECE - hop, PIECE // 10
    v = torch.nn.functional.pad(torch.from_numpy(np.ascontiguousarray(x.T)).float(), (edge, edge), mode="reflect" if n > edge + 1 else "constant")
    total = v.shape[1]
    out, weight, ramp = np.zeros((2, total), "f4"), np.zeros(total, "f4"), np.ones(PIECE, "f4")
    ramp[:fade], ramp[-fade:] = np.linspace(0, 1, fade), np.linspace(1, 0, fade)
    starts = [a for a in range(0, total, hop) if a == 0 or a + edge < total]
    with torch.inference_mode():
        for i, a in enumerate(starts):
            part = v[:, a:a + PIECE]
            m = part.shape[1]
            y = net(torch.nn.functional.pad(part, (0, PIECE - m))[None].to(device))[0, :, :m].float().cpu().numpy()
            out[:, a:a + m] += y * ramp[:m]
            weight[a:a + m] += ramp[:m]
            say((i + 1) / len(starts))
    return (out / np.maximum(weight, 1e-6)).T[edge:edge + n]
