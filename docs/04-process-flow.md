# Process flow: making a pack step by step

This is how a person or an AI assistant makes a pack, from a link to pads you can play. It comes from five packs with nine Christmas songs, and from
the mistakes in the packs before them. The exact rules are in the skill
[`worship-beat-field-notes`](../skills/worship-beat-field-notes/README.md).

**The website goes the same way alone.** [How it works](03-how-it-works.md) shows its version. Which one do you need?

| | The website or your own computer | Step by step, with an assistant |
| --- | --- | --- |
| Work for you | press one button | give the times, listen, say what is wrong |
| Time | a minute or two | often an hour or more |
| Several songs without a break | one pack per song | one pack with one column per song |
| Music made of loops | puts up to 17 repeats of a bar on top of each other, so the voice washes out | the same with all repeats, and every loop (kick, shaker …) on its own |
| One pad is wrong | speed and beat 1 for the whole pack | that one pad |
| Music without the voice | an MP3 in two to four minutes, every key on your phone | slower, but the drum hits stay untouched in another key |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 460, "rankSpacing": 30}}}%%
flowchart TD
    A[Link + start and end time] --> B[1 · Get only that part of the audio]
    B --> C[2 · Separate the drums from the voice and keys]
    C --> D[3 · Find the exact tempo]
    D --> E[4 · Find beat 1 in every section]
    E --> F{5 · Live drummer<br/>or played-back loops?}
    F -- loops --> G[6a · Put all repeats on top of each other<br/>drums stay, voice washes out]
    F -- live --> H[6b · Cut the best clean bars]
    G --> I[7 · Beats on their own pads,<br/>fillers on their own pads]
    H --> I
    I --> J[8 · Lay the pads out in song order]
    J --> K[9 · Check, then pack the .rmxl]
    K --> L[10 · A person listens and tries it in Remixlive]
    L -- something sounds wrong --> E
```

## The ten steps

| Step | What happens | Why it matters |
| --- | --- | --- |
| 1. Get the part | Take only the asked minutes, plus a few seconds on both sides. | The song's last hit is often a second after the time you were given. |
| 2. Separate the drums | A separation model (Demucs) splits the drums from the rest. | It is never perfect. Some voice and keyboard always stays in. |
| 3. Exact tempo | Measure it, then compare with half and double. | A tool may say 146 when the song is 73. Loops and click tracks sit on a round number. |
| 4. Beat 1 | Look at kick and snare beat by beat. Check with the singing and with where the band comes back in. | If beat 1 is wrong, every pad starts wrong, even when the rest is right. |
| 5. Live or loops? | Does a bar come back **exactly**, to a tenth of a millisecond? | This decides everything after it. |
| 6a. Loops | Write down which loop plays when. Then add up all its repeats. | 40 repeats have the same drums but 40 different bits of singing. The singing washes out. |
| 6b. Live | Pick the bars that repeat best and cut them out exactly. | A drummer never plays the same bar twice, so adding up would smear it. |
| 7. Beats and fillers | A beat loops. A filler plays once. Never both on one pad. | You decide on stage when the filler comes. |
| 8. Layout | Each column follows the song from top to bottom. | Pads in one column replace each other. Two columns play together, so stop the old one first. |
| 9. Check and pack | Every pad has the exact length and silent edges, and all share one volume. Play the pads along the recording and compare. | It proves the hits are in the right place. |
| 10. Listen | Only a person can say if it sounds good. | No tool here can listen or open Remixlive. |

## What each song taught us

| Song | Tempo | Drums | What we found |
| --- | --- | --- | --- |
| **Christmas medley** (Yesu Puttadanta, Ala Neredallo, Sri Yesundu Janminche, Kreesthu Puttenu, Nuvvu Poye Darilo) | 149 | loops | All five songs use the same **three beats and two fillers**. So: one pack, one column per song. A quiet second loop of 14 bars was hiding on top of the 8-bar drums. |
| **Dhootha Paata Paadudi** | 90 | loops | The pattern is 2 bars long, so every pad is 2 or 4 bars. One kick looked like beat 1 but came before it; the singing showed the real one. One column per charanam. |
| **Bangaram Adugaledu** | 137 | no loops found | Beat 1 moves in the second half. Each half got its own grid. |
| **Bethlehemulo Sandadi** | 150 | loops | The hi-hat and clap come just before the kick, so the pads start a little early to keep them. The song slips by half a bar in the middle. |
| **Nazarethu Vaada** | 138 | loops | Four loops are switched on and off: kick, percussion, hi-hats, shaker. There are no drum rolls. The fillers are a pickup, a stop, a kick drop and the ending. |

## The mistakes, so nobody repeats them

| What went wrong | What to do instead |
| --- | --- |
| One flow spread over several columns: the pads played over each other. | One flow stays in one column. |
| A filler hidden inside a beat pad. | Beats and fillers always on separate pads. |
| A chorus starting in the middle of a loop. | No section change inside a pad. |
| Pads of different lengths from different places: every switch felt like a jump. | Same pattern length, same cutting point, neighbours from the same part of the song. |
| Every pad fine alone, but the pack started on the wrong beat. | Check beat 1 in **every** section, not once per song. |
| Loops cut like a live drummer: a haze of voice on every pad. | Ask step 5 first. |
| "Same kick, so it must be a loop." | Compare the bright hits, and count exact repeats. |
| Saying "perfect" after the checks passed. | Say what was checked, and that nobody has listened yet. |

## Commands

For a song that is made of loops:

```bash
PY=~/.cache/worship-beat/venv/bin/python
SK=skills/worship-beat-field-notes/scripts

$PY -m demucs -n htdemucs_ft --shifts 1 --overlap 0.5 --two-stems drums -o sep song.wav
$PY -I $SK/wb.py    grid   drums.wav grid.json          # tempo and beat 1
$PY -I $SK/loops.py repeat drums.wav --bpm 138          # loops or live?
$PY -I $SK/loops.py solve  drums.wav song.json layers/ --leftover
$PY -I $SK/loops.py pads   song.json layers/ pads/
$PY -I $SK/loops.py proof  song.json layers/ pads/
$PY -I $SK/wb.py    check  pads/
$PY -I $SK/wb.py    pack   "My Song 138" pads/ out/ layout.json demos.json "source" --bpm 138
```

How to write `song.json`: [played-loops.md](../skills/worship-beat-field-notes/references/played-loops.md).
For a live drummer: [the skill's README](../skills/worship-beat-field-notes/README.md).

## The same song without the voice

A singer sometimes needs the whole song and not only its drums. There are two ways:

- **The website** makes an MP3 without the voice, and your phone moves it to your key: [music without the voice](10-music-without-the-voice.md).
- **The skill [`remove-voice-track`](../skills/remove-voice-track/SKILL.md)** does it on your computer with more care: it names the key, and in another key it leaves the drum hits as they are.

What we learned on the way:

| Finding | Why it matters |
| --- | --- |
| **Take the voice away from the song,** instead of adding up the other instruments. | Everything that is not voice stays as it was. |
| **Listening more carefully does not help.** Up to three times the work, 0.3 decibels better. | The website listens once, and a song is ready sooner. |
| **Do not move the notes directly.** The bass was up to a quarter of a half step out of tune. | Stretch the song first, then play it faster. That is exact. |
| **The pieces of the stretcher must be long enough** for the lowest string of a bass: 140 milliseconds. | With 120 the lowest string was up to 0.7 of a half step wrong. |
| **A tabla is tuned.** Its ringing has to move with the music. | Leave the drums where they are and the tabla rings beside the chords. |

Use only recordings you have the right to use. This repository holds no audio and no lyrics.
