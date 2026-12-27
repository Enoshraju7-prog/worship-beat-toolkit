#!/usr/bin/env python3
"""Make a sing-along track: the whole song without the voice, in its own key and moved up or down.

  track.py key   song.m4a                                   which key is it in?
  track.py make  song.m4a "Song Name" out/ --steps 0 1      original key and one half step up
  track.py check out/ work/                                 levels, timing, leftover voice

Needs: ffmpeg, demucs, numpy, scipy, soundfile, librosa. Changing the key needs a Mac with
Apple's command line tools (shift.swift uses the pitch shifter that is built into macOS).
Why each step is there: ../SKILL.md
"""
import argparse
import glob
import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
NOTES = "C C# D D# E F F# G G# A A# B".split()


def read(path):
    x, rate = sf.read(path, dtype="float32", always_2d=True)
    if rate != SR:
        raise SystemExit(f"{path}: expected {SR} Hz, got {rate}")
    return x


def write(path, x):
    sf.write(path, x, SR, subtype="FLOAT")


def db(x):
    return 10 * np.log10(np.mean(np.square(x, dtype="f8")) + 1e-12)


def run(*cmd):
    subprocess.run(list(cmd), check=True, stdin=subprocess.DEVNULL)


def separate(src, stem, out, model="htdemucs_ft", shifts=1):
    """one stem of `src`; a finished stem is used again"""
    done = os.path.join(out, model, os.path.splitext(os.path.basename(src))[0], stem + ".wav")
    if not os.path.exists(done):
        run(sys.executable, "-m", "demucs", "-n", model, "--shifts", str(shifts), "--overlap", "0.5",
            "--float32", "--two-stems", stem, "-o", out, *device(), src)
    x = read(done)
    if np.abs(x).max() > 0.985:
        raise SystemExit(f"{done}: demucs turned this stem down to stop clipping, so it no longer fits the song. "
                         "Start from a quieter copy.")
    return x


def device():
    import torch
    return ["-d", "mps"] if torch.backends.mps.is_available() else []


def shift(src, dst, steps):
    tool = os.path.join(os.path.dirname(dst), "shift")
    if not os.path.exists(tool):
        run("swiftc", "-O", "-suppress-warnings", os.path.join(HERE, "shift.swift"), "-o", tool)
    run(tool, src, dst, str(100 * steps))
    return read(dst)


def ringing_part(d):
    """the held tones in a drum track (300-3200 Hz): the ring of a tuned tabla, and any keyboard that leaked in"""
    from scipy.ndimage import median_filter
    from scipy.signal import istft, stft
    n, hop = 4096, 512
    f, _, z = stft(d.T, SR, nperseg=n, noverlap=n - hop)
    a, b = np.where((f > 280) & (f < 3200))[0][[0, -1]]
    m = np.abs(z[:, a - 20:b + 21]).mean(0)
    held, struck = median_filter(m, (1, 19)), median_filter(m, (23, 1))
    mask = (held ** 2 / (held ** 2 + struck ** 2 + 1e-12))[20:-20]
    edge = np.clip((f[a:b + 1] - 280) / 60, 0, 1) * np.clip((3200 - f[a:b + 1]) / 400, 0, 1)
    w = np.zeros_like(z)
    w[:, a:b + 1] = z[:, a:b + 1] * (mask * edge[:, None])
    r = istft(w, SR, nperseg=n, noverlap=n - hop)[1].T[:len(d)].astype("f4")
    return np.pad(r, ((0, len(d) - len(r)), (0, 0)))


def tuned_notes(d):
    """tones that stand out of the drums all the time (a chord comes and goes, a tuned drum does not)"""
    from scipy.ndimage import median_filter
    from scipy.signal import resample_poly
    y, n = resample_poly(d.mean(1), 1, 4), 8192
    parts = np.array_split(y, 4)
    power = [np.mean([np.abs(np.fft.rfft(p[i:i + n] * np.hanning(n))) ** 2 for i in range(0, len(p) - n, 4096)], 0) for p in parts if len(p) > 4 * n]
    if not power:
        return []
    f = np.fft.rfftfreq(n, 4 / SR)
    lift = np.median([p / median_filter(p, 61) for p in power], 0)
    top = [i for i in range(2, len(f) - 2) if 300 < f[i] < 2600 and lift[i] == lift[i - 2:i + 3].max() and lift[i] > 3]
    names = []
    for i in sorted(top, key=lambda i: -lift[i])[:5]:
        k = 12 * np.log2(f[i] / 440) + 69
        names.append(f"{NOTES[round(k) % 12]}{round(k) // 12 - 1} ({f[i]:.0f} Hz)")
    return names


def cmd_key(a):
    import librosa
    y, _ = librosa.load(a.song, sr=22050, mono=True)
    c = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y, margin=3), sr=22050).mean(1)
    major = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
    minor = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
    fit = sorted(((np.corrcoef(np.roll(p, k), c)[0, 1], f"{NOTES[k]} {n}") for k in range(12)
                  for p, n in ((major, "major"), (minor, "minor"))), reverse=True)
    print("best guesses:", ", ".join(f"{k} ({v:.2f})" for v, k in fit[:3]))
    if fit[0][0] - fit[1][0] < 0.08:
        print("too close to call: run this again on the finished track without the voice, and look at the chords")


def cmd_make(a):
    work = a.work or os.path.join(a.out, "_work")
    os.makedirs(work, exist_ok=True)
    os.makedirs(a.out, exist_ok=True)
    half = os.path.join(work, "half.wav")
    if not os.path.exists(half):
        run("ffmpeg", "-v", "error", "-y", "-i", a.song, "-ar", str(SR), "-ac", "2", "-af", "volume=0.5", "-c:a", "pcm_f32le", half)
    song = read(half)
    voice = separate(half, "vocals", os.path.join(work, "sep"), shifts=2)
    n = min(len(song), len(voice))
    music = song[:n] - voice[:n]
    mpath = os.path.join(work, "music.wav")
    if not os.path.exists(mpath):
        write(mpath, music)
    print(f"voice {db(voice):.1f} dB, music {db(music):.1f} dB")

    mixes = {0: music}
    if any(a.steps):
        drums = separate(mpath, "drums", os.path.join(work, "sepd"))[:n]
        ring = ringing_part(drums)
        write(os.path.join(work, "drums.wav"), drums)
        write(os.path.join(work, "moving.wav"), music - drums + ring)
        print("notes that ring in the drums all the time:", ", ".join(tuned_notes(drums)) or "none")
        for s in sorted(set(a.steps) - {0}):
            moved = shift(os.path.join(work, "moving.wav"), os.path.join(work, f"moving_{s:+d}.wav"), s)
            mixes[s] = moved[:n] + (drums - ring)
    loudest = max(float(np.abs(mixes[s]).max()) for s in a.steps)
    gain, rng = 0.92 / loudest, np.random.default_rng(1)
    made = {}
    for s in a.steps:
        y = mixes[s] * gain
        y = y + (rng.random(y.shape) - rng.random(y.shape)).astype("f4") / 32768
        name = f"{a.name} - {'ORIGINAL KEY' if s == 0 else f'KEY {s:+d}'}"
        wav = os.path.join(a.out, name + ".wav")
        sf.write(wav, y, SR, subtype="PCM_16")
        run("ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "320k", wav[:-4] + ".mp3")
        made[s] = name
        print(f"{name}: {len(y) / SR:.1f} s, {db(y):.1f} dB")
    with open(os.path.join(work, "made.json"), "w") as f:
        json.dump(made, f, indent=1)


def cmd_check(a):
    from scipy.signal import butter, resample_poly, sosfiltfilt
    bad = []
    with open(os.path.join(a.work, "made.json")) as f:
        made = json.load(f)
    x = {s: read(os.path.join(a.out, n + ".mp3")) for s, n in made.items()}
    for s, y in x.items():
        clipped = int((np.abs(y) >= 1).sum())
        print(f"{made[s]}: {len(y) / SR:.1f} s, {db(y):.1f} dB, peak {np.abs(y).max():.2f}, clipped samples {clipped}")
        if clipped:
            bad.append("clipping")
    if "0" in x:
        kick = butter(4, (40, 100), "bp", fs=SR, output="sos")
        for s in set(x) - {"0"}:
            late = []
            for t in np.linspace(0.1, 0.85, 8) * len(x["0"]) / SR:
                p, q = (resample_poly(np.abs(sosfiltfilt(kick, y[int(t * SR):int((t + 10) * SR)].mean(1))), 1, 20) for y in (x["0"], x[s]))
                c = np.correlate(q - q.mean(), p - p.mean(), "same")
                late.append((c.argmax() - len(p) // 2) / (SR / 20) * 1000)
            print(f"{made[s]}: drums against the original key, ms: {np.round(late, 1).tolist()}")
            if np.abs(late).max() > 3:
                bad.append("timing")
    voice = read(glob.glob(os.path.join(a.work, "sep", "*", "half", "vocals.wav"))[0])
    left = separate(os.path.join(a.work, "music.wav"), "vocals", os.path.join(a.work, "again"), model="htdemucs", shifts=0)
    n, w = min(len(voice), len(left)), 5 * SR
    print(f"voice still found in the track: {db(left[:n]) - db(voice[:n]):.0f} dB against the voice that was taken out")
    spots = sorted(((db(left[i:i + w]), i // SR) for i in range(0, n - w + 1, w)), reverse=True)[:5]
    print("loudest there, listen to these:", ", ".join(f"{t // 60}:{t % 60:02d} ({v:.0f} dB)" for v, t in spots))
    print("PROBLEMS: " + ", ".join(sorted(set(bad))) if bad else "no problems found. Now listen to it.")


p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sub = p.add_subparsers(required=True)
q = sub.add_parser("key"); q.add_argument("song"); q.set_defaults(go=cmd_key)
q = sub.add_parser("make"); q.add_argument("song"); q.add_argument("name"); q.add_argument("out")
q.add_argument("--steps", type=int, nargs="+", default=[0], help="half steps: 0 = original key, 1 = one up, -2 = two down")
q.add_argument("--work", help="folder for the working files (default: out/_work)"); q.set_defaults(go=cmd_make)
q = sub.add_parser("check"); q.add_argument("out"); q.add_argument("work"); q.set_defaults(go=cmd_check)
if __name__ == "__main__":
    a = p.parse_args()
    a.go(a)
