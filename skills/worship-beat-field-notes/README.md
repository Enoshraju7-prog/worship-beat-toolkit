# Worship beat field notes

A skill for AI coding agents (Claude Code, Codex) and a small command-line pipeline
for people. It answers one question: **how do you turn a worship recording into drum
pads you can trust in a live service, without getting the tempo, the meter or the
bar line wrong?**

Everything in [`SKILL.md`](SKILL.md) was learned the hard way, on real songs, with a
worship leader listening and saying "that's wrong". Each rule names the failure, the
test that catches it, and the numbers seen when it happened.

## What is in here

| File | What it is |
| --- | --- |
| [`SKILL.md`](SKILL.md) | The flow from link to pack in ten steps, then everything that went wrong on real songs with the test that catches it, the confirmed pack rules, the `.rmxl` format, and worked examples. |
| [`scripts/wb.py`](scripts/wb.py) | For a live drummer, five steps: `grid` → `map` → `cut` → `check` → `pack`. The last two work for every pack. |
| [`scripts/loops.py`](scripts/loops.py) | For played-back loops, four steps: `repeat` → `solve` → `pads` → `proof`. |
| [`references/played-loops.md`](references/played-loops.md) | How to use `loops.py`, with a full example. |
| `scripts/rmxl_template/` | An empty Remixlive 8×6 project that `pack` fills in. No audio. |

## First question: live drummer or loops?

Many worship bands play their drums from a sampler or a laptop. Then the same recording comes back
dozens of times, and all the repeats together give a much cleaner beat than any single cut.

```mermaid
flowchart LR
    A[drums.wav] --> B{loops.py repeat<br/>does a bar come back exactly?}
    B -- "3 times or more" --> C[loops.py<br/>solve · pads · proof]
    B -- "0 to 2 times" --> D[wb.py<br/>grid · map · cut]
    C --> E[wb.py check · pack]
    D --> E
```

The simple version of the whole flow is in [`docs/04-process-flow.md`](../../docs/04-process-flow.md).

## Live drummer: five steps

```mermaid
flowchart LR
    A[drums.wav] --> B[grid<br/>tempo · drift · meter · bar line]
    B --> C[map<br/>sections · fills · best windows]
    C --> D[cut<br/>exact bars · no stretch]
    D --> E[check<br/>format · head audit]
    E --> F[pack<br/>.rmxl + demos + zip]
```

`grid` and `map` print evidence and a suggestion; a person or agent makes the call.
`cut`, `check` and `pack` are mechanical.

```bash
# one-time setup (keep it out of temp folders - it will be wiped)
mkdir -p ~/.cache/worship-beat && cd ~/.cache/worship-beat
uv venv --python 3.13 venv
VIRTUAL_ENV=$PWD/venv uv pip install demucs librosa soundfile soxr

PY=~/.cache/worship-beat/venv/bin/python
WB=skills/worship-beat-field-notes/scripts/wb.py

# 1. separate the drums from a recording you are allowed to use
$PY -m demucs -n htdemucs_ft --shifts 1 --overlap 0.5 --two-stems drums -o sep song.wav

# 2. measure
$PY -I $WB grid sep/htdemucs_ft/song/drums.wav grid.json
$PY -I $WB map  sep/htdemucs_ft/song/drums.wav grid.json map.json

# 3. write spec.json from what map printed, then cut, check, pack
$PY -I $WB cut   sep/htdemucs_ft/song/drums.wav grid.json spec.json pads/
$PY -I $WB check pads/
$PY -I $WB pack  "My Song 73" pads/ ~/Downloads/My_Song_73bpm_pack layout.json demos.json "source url" --bpm 73
```

`spec.json` — one line per pad: start bar, number of bars, play mode, role, label.

```json
{"1": [91, 2, "Loop", "BEAT", "Main groove 2 bars"],
 "12": [27, 1, "One Shot", "FILL", "Big fill"]}
```

`layout.json` — pad numbers down each of the three columns. `demos.json` — named
sequences of pad numbers to render as listening files.

```json
{"0": [1, 2, 3, 8, 15, 16], "1": [4, 5, 10, 11, 14, 1], "2": [6, 7, 9, 12, 13, 1]}
```

## Reading the `grid` output

| Line | What to look for |
| --- | --- |
| `PULSE` | The strongest pulse. It may be the eighth-note or the half-note — check the kick lag before believing it. |
| `drift check` / `spread` | Under 0.15% means a fixed grid and no time-stretching. |
| `lags in pulses` | The lag where repetition peaks is the bar. |
| `split in 2` vs `split in 3` | Straight time or compound (12/8). |
| `bar phase` / `margin` | Where bar 1 falls. A margin under 8% is not an answer — confirm with the kick. |

## Using it as an agent skill

Copy or link the folder into the agent's skills directory:

```bash
ln -s "$PWD/skills/worship-beat-field-notes" ~/.claude/skills/worship-beat-field-notes
ln -s "$PWD/skills/worship-beat-field-notes" ~/.codex/skills/worship-beat-field-notes
```

## What this does not do

- It does not listen. Every pack still needs a human to play the demo files before a service.
- It does not open Remixlive. `pack` verifies the file's structure, not the app's behaviour.
- It ships no audio and no lyrics. Use recordings you have the right to use.
