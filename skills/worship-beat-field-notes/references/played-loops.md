# Songs whose drums are played-back loops

Many worship bands have no live drummer. A sampler, a keyboard or a laptop plays audio
loops. Then the same recording comes back again and again, exactly on the clock.

That is good news. Every repeat has the **same drums** and a **different voice and
keyboard** on top. Put all repeats on top of each other and the drums stay while the rest
washes out. One single cut can never be that clean.

The tool is [`../scripts/loops.py`](../scripts/loops.py). It needs a drum track
(`demucs --two-stems drums`) and the tempo.

```bash
PY=~/.cache/worship-beat/venv/bin/python
LP=skills/worship-beat-field-notes/scripts/loops.py

$PY -I $LP repeat drums.wav --bpm 138                                      # loop or live drummer?
$PY -I $LP solve  drums.wav song.json layers/ --mix voice_free.wav --leftover
$PY -I $LP pads   song.json layers/ pads/
$PY -I $LP proof  song.json layers/ pads/
```

Then `wb.py check pads/` and `wb.py pack ...` as always.

## 1. Loop or live drummer?

`repeat` prints this (Nazarethu Vaada):

```
exact tempo 138.0057 BPM | 197 bars, 165 with drums
exact repeats of a bar within 32 bars: 40 (middle half of the bars: 31 to 50); bars with none: 0 %
share of bars that come back exactly, k bars later (the first high k is the loop length):
   k    1   2   3   4   5   6   7   8   9  10  11  12
   %   93  83  83  91  81  75  75  84  74  67  68  76
PLAYED-BACK LOOPS: rebuild each beat from all its repeats (solve)
```

It compares the bright hits (1.5-6 kHz) and only counts a repeat that lands within 0.1 ms.
No drummer can do that. Measured on eight songs:

| Song | Exact tempo | Exact repeats per bar | Verdict |
| --- | --- | --- | --- |
| Nazarethu Vaada | 138.0057 | 40 | loops |
| Bethlehemulo Sandadi | 150.0035 | 30 | loops |
| Sree Yesundu Janminche | 140.9992 | 30 | loops |
| Dhootha Paata Paadudi | 90.0038 | 8 | loops |
| Christmas medley, 5 songs | 149.0062 | 4 | loops |
| Naa Yesayya V1 | 73.0017 | 2 | only some sections are copies |
| Naa Yesayya V2 | 72.0018 | 1 | no loops |
| Bangaram Adugaledu | 137.0024 | 0 | no loops |

- **3 or more** exact repeats: rebuild the loops. **0 to 2**: cut the best single takes with `wb.py`.
- **Do not judge by the kick alone** (60-400 Hz). An earlier version of these notes did, with
  a limit of 0.85. A tight live kick on a click reached 0.69, and a real loop song only 0.79.
- **Loop length** = the first high `k`. Dhootha reads `0 82 0 74 0 57`: a 2-bar loop. The
  medley reads 53 at 8 and almost nothing before it: an 8-bar loop. Nazarethu is high
  everywhere (a 1-bar kick) with a small bump at every 4th number: 4-bar loops on top.
- **Exact tempo.** The computer that played the loops and the one that streamed them have
  slightly different clocks, so every song of one stream is off by the same tiny amount.
  138.0057, 149.0062 and 90.0038 came from one service: all are 41-42 millionths above a
  round number. The exact number goes into the map as `exact_bpm`, the round one on the pads.

## 2. Write the song map

A sampler song is a few loops that are switched on and off. The map says which loop plays
in which bars. Bar 0 is any beat 1; everything counts from there.

```json
{
  "bpm": 138,
  "exact_bpm": 138.0057,
  "beats": 4,
  "start": 28.5071,
  "zero": 10515,
  "loops": {"kick": 1, "perc": 4, "hats": 4, "shaker": 4},
  "sections": [
    {"name": "opening", "bars": [2, 6],   "plays": {"kick": 1, "perc": 1}},
    {"name": "verse",   "bars": [14, 25], "plays": {"kick": 1}},
    {"name": "hats",    "bars": [26, 37], "plays": {"kick": 1, "hats": 1}},
    {"name": "full",    "bars": [38, 46], "plays": {"kick": 1, "perc": 1, "hats": 1}},
    {"name": "drop",    "bars": [116, 117], "plays": {"shaker": 1}},
    {"name": "last",    "bars": [152, 163], "plays": {"kick": 1, "hats": 1}}
  ],
  "pads": {
    "2":  {"section": "opening", "bars": 4, "label": "OPENING BEAT"},
    "5":  {"section": "full",    "bars": 4, "label": "FULL BEAT"},
    "9":  {"section": "drop",    "bars": 2, "mode": "One Shot", "role": "FILL", "label": "KICK DROP"},
    "10": {"section": "last",    "raw": [163, 164], "mode": "One Shot", "role": "FILL", "label": "SONG ENDING"}
  }
}
```

| Field | Meaning |
| --- | --- |
| `start` | second in `drums.wav` where bar 0 begins |
| `zero` | second of the video where `drums.wav` begins (only for the time labels) |
| `loops` | name and length in bars |
| `bars` | first and last bar of the section, both included |
| `plays` | which bar of the loop sounds in the section's first bar (1 = its first bar). A list gives one number per bar, for a loop that is held: `[1, 1, 1, 1]` |
| same `name` twice | the same kind of section: they share one loudness |
| `pads` | the beat **as heard in that section**: the same loops at the same loudness |
| `raw` | bars that are heard only once (the song's ending): a plain cut on the same clock |

How to find it, from easy to hard:

1. `wb.py map` or a level table per bar shows where something enters or stops.
2. Start with one loop of the length `repeat` gave and run `solve --leftover`.
3. It takes away everything in the map and looks at what still repeats. If a loop is missing
   it says so. Tested by leaving a loop out on purpose: on the medley it answered
   `A LOOP OF 14 BARS IS MISSING`, the bright percussion that was hard to find by hand.
4. Add that loop and run it again, until it prints `the map is complete`.

The length it names can be too short. Without the 4-bar hi-hats, Nazarethu gave "1 bar",
because the hi-hats had leaked into the 1-bar kick. The map was still flagged as wrong:
try 2 and 4 times the number.

## 3. Read what `solve` prints

- **How late each section was started.** Normally `+0.00 ms`. A stream can jump: in the
  medley three stretches sat exactly 1.54 ms early. They are moved back before averaging.
- **Times each loop bar is heard.** Under 6 the voice does not cancel well. Say so, or leave
  that bar out.
- **Share of the drum track the loops explain.** For Nazarethu about 90 % in the kick band, but
  only 40-70 % between 320 and 6000 Hz. The rest is voice, keys and separation noise. That is the
  haze you would hear in a single cut.
- **Tone** (only with `--mix`). Separation takes some body away. The same average over the
  voice-free mix shows how much: +1.6 to +3.6 dB between 130 and 6000 Hz here. `pads` gives it
  back. Voice-free mix = the original minus the separated vocal.

`layers/loop_<name>.wav` holds each loop on its own: play them to someone before you build pads.

## 4. Pads

- A pad is a multiple of the shortest full pattern: 4 bars for 4-bar loops.
- Every pad is cut at one common spot, the quietest one just before beat 1. So any pad can
  follow any other without a gap or a double hit.
- All pads share one gain. The verse stays softer than the chorus.
- Fillers are what the recording has. In a loop song that is often **not** a drum roll but a
  loop switched off for a bar: a pickup, a stop, a kick drop, the ending. Do not invent rolls.

## 5. Proof

`proof` plays every pad along the recording and prints how alike they are, low (40-400 Hz) and
bright (0.9-6 kHz). In brackets is the same pad moved by one step: it must be far lower.

```
  05.wav  low 0.97 (+0.03)   bright 0.77 (-0.00)   over 37 bars   FULL BEAT
every pad sits on the recording
```

Bright is always lower than low, because the recording has the voice and the pad has not.
`fits better from its bar 2` means the number in `plays` is wrong.

This proves that the hits are the right hits in the right place. It does not prove that it
sounds good. Only ears can do that.

## Limits

- Tested on two real recordings and on made-up drums (`tests/test_loops.py`). Compared with the
  packs that were built step by step first, the Nazarethu beats are 0.93-1.00 alike up to 6 kHz,
  the medley beats 0.99 in the lows and 0.8-0.95 above.
- A part that slips by half a bar needs its own `song.json` with its own `start`.
- If every loop always plays together, `solve` cannot tell them apart. It does not have to:
  treat them as one loop.
