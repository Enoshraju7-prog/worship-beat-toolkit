#!/usr/bin/env python3
"""Worship-beat pipeline: grid -> map -> cut -> check -> pack.

Run with the durable venv:  ~/.cache/worship-beat/venv/bin/python -I wb.py <step> ...
(rebuild it with: uv venv --python 3.13 venv && uv pip install demucs librosa soundfile soxr)

Every rule in here is explained in ../../references/workflow.md
("Loop-cutting invariants") and ../../references/pipeline-notes.md.

  grid  drums.wav grid.json [--bpm B --bpb N --div 2|3]   tempo, drift, meter, bar phase
  map   drums.wav grid.json map.json                      sections, fills, best windows
  cut   drums.wav grid.json spec.json outdir              exact-bar pads, one shared gain
  check outdir                                            format + per-bar + head audit
  pack  name outdir dest layout.json demos.json url       .rmxl + demos + zip + manifest
"""
import sys, os, json, argparse, shutil, uuid, zipfile, wave, hashlib
import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
TMPL = os.path.join(HERE, "rmxl_template")
LEAD = int(round(0.004 * SR))    # pre-attack lead
FADE = int(round(0.003 * SR))    # equal-power edge fade


# ------------------------------------------------------------------ helpers
def read(path):
    import soundfile as sf
    x, r = sf.read(path, always_2d=True, dtype="float32")
    if r != SR:
        raise SystemExit(f"{path}: expected {SR} Hz, got {r}")
    return x, x.mean(1)


def onsets(m):
    import librosa
    # backtrack=False: the peak position. backtrack=True lands ~30 ms early and
    # grabs pickup notes - do not use it for grid work.
    return librosa.onset.onset_detect(y=m, sr=SR, hop_length=128, units="time",
                                      backtrack=False, delta=0.06, wait=2)


def ac(e, fps, sec):
    """normalised autocorrelation of envelope e at a (fractional) lag in seconds"""
    n = len(e); idx = np.arange(n, dtype=float); j = idx + sec * fps; ok = j < n - 1
    a = e[:ok.sum()]; b = np.interp(j[ok], idx, e)
    return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-12))


def ls_fit(o, bpm, win=0.030):
    """least-squares beat grid through the onsets that sit within `win` of it"""
    ph = None
    for _ in range(15):
        B = 60 / bpm
        if ph is None:
            ps = np.arange(0, B, 0.001)
            ph = ps[int(np.argmax([(np.abs(o - p - np.round((o - p) / B) * B) < win).sum() for p in ps]))]
        k = np.round((o - ph) / B); r = o - ph - k * B; inl = np.abs(r) < win
        if inl.sum() < 20:
            break
        A = np.polyfit(k[inl], o[inl], 1); new = 60 / A[0]; ph = A[1] % (60 / new)
        if abs(new - bpm) < 1e-4:
            bpm = new; break
        bpm = new
    B = 60 / bpm; k = np.round((o - ph) / B); r = o - ph - k * B; inl = np.abs(r) < win
    rms = float(np.sqrt((r[inl] ** 2).mean()) * 1000) if inl.any() else 999.0
    return dict(bpm=float(bpm), phase=float(ph), inliers=int(inl.sum()), n=int(len(o)), resid_ms=rms)


def tc(t):
    return f"{int(t)//60}:{t%60:05.2f}"


# --------------------------------------------------------------------- grid
def cmd_grid(a):
    import librosa
    x, m = read(a.drums)
    dur = len(m) / SR
    rm = librosa.feature.rms(y=m, frame_length=2048, hop_length=1024)[0]
    act = np.where(rm > 0.15 * np.percentile(rm, 90))[0]
    t_on, t_off = act[0] * 1024 / SR, act[-1] * 1024 / SR
    print(f"duration {tc(dur)}   drums active {tc(t_on)} - {tc(t_off)}")
    o_all = onsets(m)
    o = o_all[(o_all >= t_on) & (o_all <= t_off)]
    env = librosa.onset.onset_strength(y=m[int(t_on * SR):int(t_off * SR)], sr=SR, hop_length=256)
    fps = SR / 256; e = env - env.mean()

    if a.bpm:
        pulse = a.bpm
    else:
        c = sorted(((ac(e, fps, 60 / b), b) for b in np.arange(50, 200, 0.05)), reverse=True)
        tops = []
        for r, b in c:
            if all(abs(b - t) > 2 for _, t in tops):
                tops.append((r, b))
            if len(tops) >= 6:
                break
        print("pulse candidates (autocorr): " + "  ".join(f"{b:.2f}({r:.3f})" for r, b in tops))
        pulse = tops[0][1]
        # sharpen with circular coherence before the least-squares fit
        pulse = max(((abs(np.exp(2j * np.pi * o / (60 / b)).mean()), b)
                     for b in np.arange(pulse - 2.5, pulse + 2.5, 0.002)))[1]
    fit = ls_fit(o, pulse)
    bpm = fit["bpm"]; B = 60 / bpm
    print(f"\nPULSE {bpm:.4f} BPM  ({B:.6f} s)   inliers {fit['inliers']}/{fit['n']}   resid {fit['resid_ms']:.1f} ms")
    # The least-squares fit gets the PERIOD right but can lock its phase onto an
    # off-beat cluster (seen: 0.28 s off on a busy 8th-note groove). Take the phase
    # from a direct scan of onset strength at that period instead.
    full = librosa.onset.onset_strength(y=m, sr=SR, hop_length=128); ffps = SR / 128
    W2 = int(round(0.02 * ffps))

    def at_grid(p):
        ii = np.round(np.arange(p, dur - 1, B) * ffps).astype(int)
        ii = ii[(ii > W2) & (ii < len(full) - W2 - 1)]
        return float(np.mean([full[i - W2:i + W2 + 1].max() for i in ii]))
    scan = np.arange(0, B, 0.002)
    vals = np.array([at_grid(p) for p in scan])
    ph_scan = float(scan[int(np.argmax(vals))])
    d = ((ph_scan - fit["phase"] + B / 2) % B) - B / 2
    print(f"beat phase: least-squares {fit['phase']:.4f}   direct scan {ph_scan:.4f}  "
          f"(peak {vals.max()/vals.mean():.2f}x mean)   difference {d*1000:+.0f} ms"
          + ("   <- USING THE SCAN" if abs(d) > 0.03 else ""))
    fit["phase"] = ph_scan

    print("\ndrift check (60 s windows, local least-squares fit):")
    local = []
    for t0 in np.arange(t_on, t_off - 40, 45):
        w = o[(o >= t0) & (o < t0 + 60)]
        if len(w) < 60:
            continue
        f = ls_fit(w, bpm)
        local.append((float(t0), f["bpm"]))
        print(f"   {tc(t0)}  {f['bpm']:8.3f}  ({(f['bpm']/bpm-1)*100:+.3f}%)  resid {f['resid_ms']:.1f} ms")
    spread = (max(l[1] for l in local) / min(l[1] for l in local) - 1) * 100 if local else 0.0
    print(f"   spread {spread:.3f}%  ->  " + ("FIXED GRID OK" if spread < 0.15 else
          "TEMPO MOVES: cut each pad on a LOCAL grid and stretch to the canonical bar"))

    print("\nlags in pulses (which multiple is the bar?):")
    for k in (0.5, 1, 1.5, 2, 3, 4, 6, 8, 12, 16):
        print(f"   {k:5.1f}  r={ac(e, fps, k*B):+.4f}")
    r2, r3 = ac(e, fps, B / 2), ac(e, fps, B / 3)
    print(f"\npulse split in 2: r={r2:+.4f}    split in 3: r={r3:+.4f}    ->  "
          + ("COMPOUND (12/8-type)" if r3 > r2 + 0.08 else "SIMPLE" if r2 > r3 + 0.08 else "unclear"))

    bpb = a.bpb or 4
    BAR = bpb * B
    rms = librosa.feature.rms(y=m, frame_length=1024, hop_length=256)[0]

    def sharp(p):
        nb = int((dur - p) // BAR)
        v = np.array([rms[int((p + b * BAR) * fps):int((p + (b + 1) * BAR) * fps)].mean() for b in range(nb)])
        return float(np.sort(np.abs(np.diff(v)))[-14:].sum() / (v.mean() + 1e-12))
    # Three independent views of where bar 1 is. They have disagreed on real songs,
    # so all three are printed; the vote picks the phase at least two agree on.
    S_ = np.abs(librosa.stft(m, n_fft=2048, hop_length=256)); fr_ = librosa.fft_frequencies(sr=SR, n_fft=2048)
    kv = S_[(fr_ >= 35) & (fr_ < 110)].sum(0)
    kick = np.concatenate([[0], np.maximum(0, np.diff(np.log1p(200 * kv)))])
    Wk = int(round(0.025 * fps))
    loud = 0.25 * np.median(rms[rms > 0.1 * rms.max()])

    def kick_on_1(p):
        ii = np.round(np.arange(p, dur - 1, BAR) * fps).astype(int)
        ii = ii[(ii > Wk) & (ii < len(kick) - Wk - 1)]
        return float(np.mean([kick[i - Wk:i + Wk + 1].max() for i in ii]))

    def downbeat(p):
        d = []
        for b in range(int((dur - p) // BAR)):
            t = p + b * BAR; i0, i1, j1 = int(t * fps), int((t + B * 0.35) * fps), int((t + BAR) * fps)
            if rms[i0:j1].mean() > loud:
                d.append(rms[i0:i1].mean() / (rms[i0:j1].mean() + 1e-9))
        return float(np.mean(d)) if d else 0.0
    cands = [(fit['phase'] + i * B) % BAR for i in range(bpb)]
    rows = [(p, sharp(p), kick_on_1(p), downbeat(p)) for p in cands]
    print(f"\nbar phase, {bpb} pulses per bar - three independent tests:")
    print("   phase    sharpness   kick-on-1   downbeat-strength")
    best = [max(rows, key=lambda r: r[i])[0] for i in (1, 2, 3)]
    for p, s, k, dbs in rows:
        marks = "".join(m_ for m_, b_ in zip("SKD", best) if b_ == p)
        print(f"   {p:.4f}   {s:7.3f}     {k:7.3f}     {dbs:7.3f}     {marks}")
    votes = {p: best.count(p) for p in cands}
    chosen = max(cands, key=lambda p: (votes[p], dict((r[0], r[3]) for r in rows)[p]))
    agree = votes[chosen]
    print(f"   S/K/D = which test picks that phase.  chosen {chosen:.4f}  ({agree} of 3 tests agree)"
          + ("" if agree >= 2 else "   <- NO MAJORITY: fold kick/snare by hand before cutting"))
    g = dict(bpm=bpm, bpb=bpb, div=a.div or (3 if r3 > r2 + 0.08 else 2), beat=B, bar=BAR, phase=chosen,
             phase_votes=agree,
             drum_on=float(t_on), drum_off=float(t_off), drift_spread_pct=spread, local_bpm=local,
             resid_ms=fit["resid_ms"])
    json.dump(g, open(a.out, "w"), indent=1)
    print(f"\nwrote {a.out}:  bpm {bpm:.4f}  bar {BAR:.4f}s  phase {chosen:.4f}  div {g['div']}")


# ---------------------------------------------------------------------- map
def bar_features(m, g):
    import librosa
    H = 256; fps = SR / H
    BAR, PH = g["bar"], g["phase"]
    dur = len(m) / SR; NB = int((dur - PH) // BAR)
    slots = g["bpb"] * (4 if g["div"] == 2 else 3)
    S = np.abs(librosa.stft(m, n_fft=2048, hop_length=H)); fr = librosa.fft_frequencies(sr=SR, n_fft=2048)
    rms = librosa.feature.rms(y=m, frame_length=1024, hop_length=H)[0]

    def bE(lo, hi):
        return S[(fr >= lo) & (fr < hi)].mean(0)

    def flux(lo, hi):
        v = S[(fr >= lo) & (fr < hi)].sum(0)
        return np.concatenate([[0], np.maximum(0, np.diff(np.log1p(200 * v)))])
    kick, body, cym, mid = bE(35, 100), bE(150, 700), bE(5000, 11000), bE(700, 2500)
    FK, FS, FH = flux(35, 110), flux(170, 500), flux(6000, 12000)
    W = int(round(0.025 * fps))
    P, R, DB = [], [], []
    for b in range(NB):
        t0 = PH + b * BAR; i0, i1 = int(t0 * fps), int((t0 + BAR) * fps)
        row = []
        for q in range(slots):
            i = int(round((t0 + q * BAR / slots) * fps)); s = slice(max(0, i - W), min(len(FK), i + W + 1))
            row += [FK[s].max(), FS[s].max(), FH[s].max()]
        P.append(row)
        R.append(dict(b=b, t=float(t0), d=float(rms[i0:i1].mean()), k=float(kick[i0:i1].mean()),
                      bo=float(body[i0:i1].mean()), cy=float(cym[i0:i1].mean()), md=float(mid[i0:i1].mean())))
        j1 = int((t0 + g["beat"] * 0.35) * fps)
        DB.append(float(rms[i0:j1].mean() / (rms[i0:i1].mean() + 1e-9)))
    return np.array(P), R, np.array(DB)


def cmd_map(a):
    g = json.load(open(a.grid)); BAR, PH = g["bar"], g["phase"]
    x, m = read(a.drums)
    P, R, DB = bar_features(m, g); NB = len(R)
    Pn = P / (np.linalg.norm(P, axis=1, keepdims=True) + 1e-9)
    dr = np.array([r["d"] for r in R]); bo = np.array([r["bo"] for r in R]); md = np.array([r["md"] for r in R])

    def lm(v, w=9):
        return np.array([np.median(v[max(0, i - w):i + w + 1]) for i in range(len(v))])
    fs = bo / (lm(bo) + 1e-9) + md / (lm(md) + 1e-9)
    live = dr > 0.25 * np.median(dr[dr > 0.1 * dr.max()])
    fill = (fs > 2.9) & live

    s1 = np.mean([Pn[b] @ Pn[b + 1] for b in range(NB - 1) if live[b] and live[b + 1]])
    s2 = np.mean([Pn[b] @ Pn[b + 2] for b in range(NB - 2) if live[b] and live[b + 2]])
    print(f"bars {NB}  bar {BAR:.4f}s   sim(b,b+1)={s1:.4f}  sim(b,b+2)={s2:.4f}  ->  "
          + ("TWO-BAR pattern: loops must be 2 or 4 bars" if s2 > s1 + 0.004 else "one-bar pattern"))

    x_ = np.log(dr + 1e-7); cuts = [0]; i = 0
    while i < NB - 1:
        j = i + 6
        while j < NB:
            seg = x_[cuts[-1]:j]; cl = seg[~fill[cuts[-1]:j]]
            if abs(x_[j] - (cl.mean() if len(cl) else seg.mean())) > 0.33 and not fill[j]:
                cuts.append(j); break
            j += 1
        else:
            break
        i = j
    cuts.append(NB)
    segs = [(p, q) for p, q in zip(cuts[:-1], cuts[1:])]
    print("\nsections (by drum level):")
    for p, q in segs:
        sel = np.arange(p, q); cl = sel[~fill[sel]]
        if not len(cl):
            continue
        print(f"  {p:3d}-{q-1:3d}  {tc(R[p]['t'])}-{tc(R[q-1]['t']+BAR)} ({q-p:3d} bars)  level {dr[cl].mean():.4f}"
              f"  kick {np.mean([R[i]['k'] for i in cl]):6.2f}  cym {np.mean([R[i]['cy'] for i in cl]):.3f}  fills {int(fill[sel].sum())}")
    print("\nfill bars: " + ", ".join(f"{i}({tc(R[i]['t'])} fs={fs[i]:.1f})" for i in range(NB) if fill[i]))

    def blk(b, n):
        v = P[b:b + n].ravel(); return v / (np.linalg.norm(v) + 1e-9)

    def score(b0, n):
        s = np.arange(b0, b0 + n)
        if s[-1] >= NB or fill[s].any() or not live[s].all():
            return None
        # start on the strong bar of the pattern (local maximum of downbeat attack)
        if b0 + 1 < NB and DB[b0] <= DB[b0 + 1] and n > 1 and s2 > s1 + 0.004:
            return None
        reps = []
        for o in (n, -n, 2 * n):
            p, q = b0 + o, b0 + o + n
            if p < 0 or q > NB or fill[p:q].any():
                continue
            reps.append(float(blk(b0, n) @ blk(p, n)))
        if not reps:
            return None
        dd = dr[s]
        return dict(b0=int(b0), n=int(n), rep=float(np.mean(reps)), db=float(DB[b0]),
                    even=float(dd.std() / dd.mean()), t=float(PH + b0 * BAR), d=float(dd.mean()))
    print("\nbest windows per section (rep = does the whole block recur; <0.6 = improvised, do not loop):")
    best = {}
    for p, q in segs:
        if q - p < 4 or not live[p:q].any():
            continue
        for n in (1, 2, 4):
            out = [s for b in range(p, q - n + 1) if (s := score(b, n))]
            out.sort(key=lambda s: -s["rep"] * 3 - min(s["db"], 3) * 0.3 + s["even"])
            if out:
                best[f"{p}-{q-1}x{n}"] = out[:3]
                print(f"  sec {p:3d}-{q-1:3d} x{n}: " + "   ".join(
                    f"bar{o['b0']} {tc(o['t'])} rep={o['rep']:.3f} db={o['db']:.2f} even={o['even']:.2f}" for o in out[:3]))
    json.dump(dict(rows=R, fill=[bool(f) for f in fill], fs=[float(v) for v in fs], db=[float(v) for v in DB],
                   segs=segs, best=best, two_bar=bool(s2 > s1 + 0.004), pat=P.tolist()), open(a.out, "w"))
    print(f"\nwrote {a.out}")


# ---------------------------------------------------------------------- cut
def cmd_cut(a):
    import soundfile as sf
    g = json.load(open(a.grid)); BPM, BAR, PH, bpb = g["bpm"], g["bar"], g["phase"], g["bpb"]
    spec = json.load(open(a.spec))
    x, m = read(a.drums); x = x.astype(np.float64)
    ot = onsets(m)

    def loff(t_start):
        # ONE offset per cut, measured at the bar lines around the pad's START,
        # applied to both ends: the span stays exactly n bars, nothing is stretched.
        for pad in (1, 2, 4, 8):
            w = []
            for k in range(-pad, pad + 1):
                t = t_start + k * BAR; j = int(np.argmin(np.abs(ot - t))); d = ot[j] - t
                if abs(d) < 0.055:
                    w.append(d)
            if w:
                return float(np.median(w))
        return 0.0
    clips, meta = {}, {}
    for key in sorted(spec, key=int):
        # start bar may be fractional: a groove whose beat 1 sits later than the
        # global grid's (seen in a medley) is cut from b0 + beats/bpb, e.g. 90.125
        # starts one eighth of the bar late. Length is still exactly n bars.
        b0, n, mode, role, label = spec[key][:5]
        T = n * int(round(bpb * 60 / BPM * SR)); t_nom = PH + b0 * BAR   # one canonical rounded bar x n (the skill validator requires it)
        # optional 6th field: a fixed offset in ms instead of snapping. Use it when the
        # nearest onset is a hi-hat ahead of the kick and `check` shows a late first hit.
        o = spec[key][5] / 1000 if len(spec[key]) > 5 else loff(t_nom)
        s = max(0, int(round((t_nom + o) * SR)) - LEAD)
        seg = x[s:s + T].copy()
        if len(seg) < T:
            seg = np.vstack([seg, np.zeros((T - len(seg), seg.shape[1]))])
        f = np.sqrt(np.linspace(0, 1, FADE))[:, None]
        seg[:FADE] *= f; seg[-FADE:] *= f[::-1]
        name = f"{int(key):02d}.wav"; clips[name] = seg; t0 = PH + b0 * BAR
        meta[key] = dict(file=name, bar=b0, bars=n, beats=n * bpb, mode=mode, role=role, label=label,
                         src_start=float(t0), src_tc=tc(t0), frames=T, dur=T / SR, stretch_pct=0.0,
                         offset_ms=o * 1000)
        print(f"{name} bar{b0:8.3f} x{n}  {tc(t0)}  frames {T}  {T/SR:7.4f}s  offset {o*1000:+5.1f} ms  {role}")
    pk = max(float(np.abs(c).max()) for c in clips.values()); gain = (10 ** (-1.0 / 20)) / pk
    os.makedirs(a.outdir, exist_ok=True)
    for name, c in clips.items():
        sf.write(os.path.join(a.outdir, name), np.clip(c * gain, -1, 1).astype(np.float32), SR, subtype="PCM_16")
    json.dump(dict(bpm=BPM, bpb=bpb, bar=BAR, gain=gain, pads=meta), open(os.path.join(a.outdir, "meta.json"), "w"), indent=1)
    print(f"one shared gain {gain:.4f}  (peak {20*np.log10(pk):+.2f} -> -1.00 dBFS)")


# -------------------------------------------------------------------- check
def cmd_check(a):
    import soundfile as sf, librosa
    M = json.load(open(os.path.join(a.outdir, "meta.json"))); bad = []
    fr = librosa.fft_frequencies(sr=SR, n_fft=2048)
    print("pad role bars    dur   peak | bar-level spread  body spread | first hit  head/avg")
    for key in sorted(M["pads"], key=int):
        p = M["pads"][key]; f = os.path.join(a.outdir, p["file"])
        x, sr = sf.read(f, always_2d=True, dtype="float32"); m = x.mean(1); am = np.abs(m)
        with wave.open(f) as w:
            ok = (w.getframerate() == SR and w.getnchannels() == 2 and w.getsampwidth() == 2)
        n = p["bars"]; T = len(x)
        # per-bar numbers from INDEPENDENT audio slices. Never slice one shared
        # onset envelope into bars: librosa ramps it at the clip edges and bar 0
        # reads as an outlier (this produced false "fill inside" alarms twice).
        rms, bod = [], []
        for b in range(n):
            s = m[int(round(b * T / n)):int(round((b + 1) * T / n))]
            rms.append(float(np.sqrt((s ** 2).mean())))
            bod.append(float(np.abs(librosa.stft(s, n_fft=2048, hop_length=256))[(fr >= 150) & (fr < 700)].mean()))
        rdev = (max(rms) / min(rms) - 1) * 100 if n > 1 else 0.0
        bdev = (max(bod) / min(bod) - 1) * 100 if n > 1 else 0.0
        pk = 20 * np.log10(am.max()); hit = int(np.argmax(am >= 0.5 * am.max())) / SR * 1000
        head = float(np.sqrt((am[:int(0.03 * SR)] ** 2).mean()) / (np.sqrt((am ** 2).mean()) + 1e-12))
        flag = ""
        if not ok: flag += " FORMAT"
        if T != p["frames"]: flag += " FRAMES"
        if p["dur"] >= 20: flag += " TOO-LONG"
        if pk > -0.5: flag += " HOT"
        if p["role"] == "BEAT" and (hit > 45 or head < 0.30): flag += " DEAD-HEAD"
        if p["role"] == "BEAT" and bdev > 120: flag += " FILL-INSIDE?"
        if flag: bad.append((key, flag))
        print(f" {int(key):02d} {p['role']:4s} {n:3d} {p['dur']:7.3f} {pk:6.2f} |  {rdev:6.1f}%        {bdev:6.1f}%   | {hit:6.1f} ms   {head:5.2f}{flag}")
    print("ISSUES:", bad if bad else "none")
    return not bad


# --------------------------------------------------------------------- pack
def build_rmxl(name, bpm, placements, wav_dir, out_path, quantize=4):
    """Real Remixlive pack. A .rmxl is a ZIP with, at its root: <name>.json,
    8x6.json, samples/NN.wav, samples/NN.json, samples/Song_8x6.song.
    grid_type 0 is the loop grid; pads are addressed by zero-based col/line."""
    stage = out_path + ".stage"
    shutil.rmtree(stage, ignore_errors=True); os.makedirs(os.path.join(stage, "samples"))
    grid = json.load(open(os.path.join(TMPL, "8x6.json")))
    for gr in grid["grids"]:
        for p in gr["pads"]:
            p.update(sampleName="", beatsOverrided=-1, meta="", playMode=(3 if gr["grid_type"] == 1 else 0),
                     quantize=-1, mixerChannel=p["col"], gain=1, pan=0.5, pitch=0, reverse=0, biFilter=0,
                     waveFadeInMs=0, waveFadeOutMs=0, bpmOverrided=-1, chokeGroup=-1, linkGroup=-1,
                     cutStart=0, cutEnd=1, repeat=0)
    slot = {(p["col"], p["line"]): p for p in [g for g in grid["grids"] if g["grid_type"] == 0][0]["pads"]}
    used = {}
    for pl in placements:
        s = slot[(pl["col"], pl["line"])]
        s.update(sampleName=pl["file"], beatsOverrided=float(pl["beats"]), playMode=(0 if pl["loop"] else 1),
                 meta=json.dumps({"voices": 0, "grooveAmount": 0}), mixerChannel=pl["col"], quantize=-1)
        used[pl["file"]] = pl
    for fname, pl in used.items():
        src = os.path.join(wav_dir, fname); shutil.copy2(src, os.path.join(stage, "samples", fname))
        with wave.open(src) as w:
            dur = w.getnframes() / w.getframerate()
        stem = fname.rsplit(".", 1)[0]
        json.dump({"attack": 0, "start": 0, "releas": 0, "mediaTypeId": 1, "type": "loop", "instrumentId": 1,
                   "beats": int(pl["beats"]), "key": "", "decay": 0.5, "bpm": float(bpm), "sustain": 1,
                   "duration": dur, "end": 1, "user": 1, "displayName": stem, "name": fname},
                  open(os.path.join(stage, "samples", stem + ".json"), "w"), indent=1)
    proj = json.load(open(os.path.join(TMPL, "project.json")))
    # keep a fractional BPM as a float: round() once silently turned 66.5 into 66
    proj.update(name=name, bpm=(int(bpm) if float(bpm).is_integer() else float(bpm)), quantize=quantize,
                drumQuantize=0, productId=f"com.mixvibes.user.iPhone.{name.replace(' ', '%20')}.{str(uuid.uuid4()).upper()}")
    json.dump(grid, open(os.path.join(stage, "8x6.json"), "w"), indent=1)
    json.dump(proj, open(os.path.join(stage, name + ".json"), "w"), indent=1)
    song = os.path.join(TMPL, "samples", "Song_8x6.song")
    if os.path.exists(song):
        shutil.copy2(song, os.path.join(stage, "samples", "Song_8x6.song"))
    if os.path.exists(out_path):
        os.remove(out_path)
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(stage):
            for f in sorted(files):
                full = os.path.join(root, f); z.write(full, os.path.relpath(full, stage))
    shutil.rmtree(stage)
    return out_path


def cmd_pack(a):
    import soundfile as sf
    M = json.load(open(os.path.join(a.outdir, "meta.json"))); pads = M["pads"]
    layout = json.load(open(a.layout)); demos = json.load(open(a.demos))
    D = os.path.expanduser(a.dest); PD = os.path.join(D, "REMIXLIVE_PADS"); LD = os.path.join(D, "LISTEN_FIRST_DO_NOT_IMPORT")
    os.makedirs(PD, exist_ok=True); os.makedirs(LD, exist_ok=True)
    for p in pads.values():
        shutil.copy2(os.path.join(a.outdir, p["file"]), os.path.join(PD, p["file"]))
    place = []
    for col, rows in layout.items():
        for line, num in enumerate(rows):
            if num is None:
                continue
            p = pads[str(num)]
            place.append(dict(file=p["file"], beats=p["beats"], col=int(col), line=line, loop=p["mode"] == "Loop"))
    # project quantize in BEATS. Match it to the groove's motif: a 2-bar pattern wants 8,
    # so every switch lands at the end of a pattern instead of half-way through it.
    out = build_rmxl(a.name, M["bpm"] if not a.bpm else a.bpm, place, PD, os.path.join(D, a.name + ".rmxl"),
                     quantize=a.quantize)
    for dn, seq in demos.items():
        sf.write(os.path.join(LD, dn + ".wav"),
                 np.vstack([sf.read(os.path.join(PD, pads[str(n)]["file"]), always_2d=True, dtype="float32")[0] for n in seq]),
                 SR, subtype="PCM_16")
    zp = os.path.join(D, a.name.replace(" ", "_") + "_WAV_PADS.zip")
    with zipfile.ZipFile(zp, "w", zipfile.ZIP_DEFLATED) as z:
        for k in sorted(pads, key=int):
            z.write(os.path.join(PD, pads[k]["file"]), pads[k]["file"])

    def sha(p):
        return hashlib.sha256(open(p, "rb").read()).hexdigest()
    json.dump(dict(pack=a.name, source=a.url, bpm=M["bpm"], beats_per_bar=M["bpb"], bar_seconds=M["bar"],
                   sample_rate=SR, format="PCM_16 stereo WAV", shared_gain=M["gain"],
                   layout={f"col{c}": rows for c, rows in layout.items()},
                   remixlive_settings="all defaults: global quantize, gain 1, pan centre, no pitch/reverse/filter/fades",
                   pads={k: dict(pads[k], sha256=sha(os.path.join(PD, pads[k]["file"]))) for k in sorted(pads, key=int)}),
              open(os.path.join(D, "manifest.json"), "w"), indent=1)
    # verify what was just written
    with zipfile.ZipFile(out) as z:
        crc = z.testzip() is None
        grid = json.loads(z.read("8x6.json")); names = z.namelist(); wrote = json.loads(z.read(a.name + ".json"))
        same = all(z.read("samples/" + p["file"]) == open(os.path.join(PD, p["file"]), "rb").read() for p in pads.values())
    lg = [g for g in grid["grids"] if g["grid_type"] == 0][0]
    placed = [p for p in lg["pads"] if p["sampleName"]]
    print(f"rmxl {out}  project quantize {wrote['quantize']} beats\n  placements {len(placed)}  wavs {sum(n.endswith('.wav') for n in names)}  crc {crc}  "
          f"embedded-identical {same}  per-pad quantize {sorted({p['quantize'] for p in placed})}")
    for line in range(6):
        row = [next((f"{p['sampleName'][:2]}{'L' if p['playMode']==0 else 'O'}{int(p['beatsOverrided']):>3d}b"
                     for p in placed if p["col"] == c and p["line"] == line), "  --   ") for c in range(3)]
        print("   " + "   ".join(row))


def main():
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("grid"); s.add_argument("drums"); s.add_argument("out")
    s.add_argument("--bpm", type=float); s.add_argument("--bpb", type=int); s.add_argument("--div", type=int)
    s = sub.add_parser("map"); s.add_argument("drums"); s.add_argument("grid"); s.add_argument("out")
    s = sub.add_parser("cut"); s.add_argument("drums"); s.add_argument("grid"); s.add_argument("spec"); s.add_argument("outdir")
    s = sub.add_parser("check"); s.add_argument("outdir")
    s = sub.add_parser("pack"); s.add_argument("name"); s.add_argument("outdir"); s.add_argument("dest")
    s.add_argument("layout"); s.add_argument("demos"); s.add_argument("url"); s.add_argument("--bpm", type=float)
    s.add_argument("--quantize", type=int, default=4)
    a = ap.parse_args()
    r = dict(grid=cmd_grid, map=cmd_map, cut=cmd_cut, check=cmd_check, pack=cmd_pack)[a.cmd](a)
    if a.cmd == "check" and r is False:
        sys.exit(1)


if __name__ == "__main__":
    main()
