# How it works

What happens between the button and the finished files, in the order of the files in [`backend/app`](../backend/app). The whole engine is
about 3,000 lines of Python. Start reading in [`workflow.py`](../backend/app/workflow.py). You want the big picture first, or you have to explain
it to somebody? Read [the architecture](14-architecture.md).

```mermaid
flowchart LR
  A[fetch.py<br/>the chosen part] --> B[Beat This!<br/>beats and bar lines]
  B --> C[separate.py<br/>drums only]
  C --> D[grid.py<br/>speed and beat 1]
  D --> R[repeats.py<br/>which bars come back exactly?]
  R --> E[pads.py<br/>beats, fillers, columns]
  E --> F[cut.py<br/>exact cuts, all repeats<br/>on top of each other]
  F --> G[pack.py<br/>.rmxl, checked]
  A --> H[track.py<br/>song minus voice, MP3]
  H --> I[transpose.ts<br/>your key, on your phone]
```

**Drum pads** take the upper way, steps 1 to 8. **Music without the voice** takes the lower one, steps 1 and 9. Every tab of the website makes one of the two.

## 1. Get the chosen part: `fetch.py`

A file is opened with PyAV and only the chosen minutes are decoded, as stereo sound with 44,100 values per second. On your own computer a
YouTube link works too: the program reads only the pieces of the video that hold your part.

## 2. Listen for the beat: Beat This!

[Beat This!](https://github.com/CPJKU/beat_this) is a small neural network that was trained on thousands of songs. It listens to the **full recording**,
because the singing and the chords tell where a bar starts. For every fiftieth of a second it says how likely a beat is, and how likely a bar line is.

## 3. Take the drums out: `separate.py`

[Demucs](https://github.com/adefossez/demucs), in the version that is specialised on drums, splits the song in pieces of 7.8 seconds and keeps only what sounds
like drums. At the edge of a piece it is less sure, so the pieces overlap by a quarter. A little voice or keyboard always stays in. No separation is perfect.

The same file can also keep **only the voice**, with a second model. Step 9 needs that.

**A better ear for strong computers:** [`voice.py`](../backend/app/voice.py) is another model that finds the voice much better, but needs about three times the work. If it is there, it takes the
voice out first, and the drums are looked for in the rest. [Where it is used](10-music-without-the-voice.md#two-models-for-the-voice).

## 4. Speed and beat 1: `grid.py`

This is where packs go wrong if it is done carelessly, so it takes the most code.

| Question | How the program answers it |
| --- | --- |
| **Is it one song?** | A long part can hold several songs. The program compares the minute before every place with the minute after it. If one speed explains the beats of both, it is still the same song. If not, another song begins there. A pack has only one speed, so the longest song gives the pads, and the page shows where the others are. |
| **How fast is the song?** | It looks for the slowest steady pulse that explains the beats. Then it follows this pulse through the whole song and corrects the speed until nothing drifts. |
| **Is there a click track?** | Songs made with a click have a whole number as speed. If the hits fit such a number, it is taken exactly. If not, a person plays. Then every beat has a speed of its own, up to 10 % faster or slower than the average, and the grid bends with the drummer. |
| **How many beats in a bar?** | The drum pattern tells: it comes back after four beats, after three or six, or after seven or five, as in many songs from India. |
| **Where is beat 1?** | The network votes, and bars with the same drum pattern vote for each other. So one unsure bar cannot move the whole song. |
| **Does the song jump?** | In a live recording a bar can be a beat longer. There the grid is split, and no pad is cut across the place. |
| **Where do the hits really begin?** | The drum track corrects the grid by a few thousandths of a second. |
| **Is this the right way to count the song?** | The program looks up how clearly the network heard a bar line at every beat 1. If the count is right, this is close to 100 %. If it is wrong, it is about 25 %. Below 60 % the program tries other bar lengths and other speeds, and takes the clearest one. |

The buttons under **Does the beat feel wrong?** start again here, with your correction. The slow steps 1 to 3 are not repeated.

## 5. Which bars come back exactly? `repeats.py`

Many worship songs play their drums from a **loop**: a sampler, a keyboard or a backing track. Then the very same sound comes back again and again, and every
time another line is sung on top of it. That is a gift:

```mermaid
flowchart LR
  A["bar 9: drums + voice"] --> S(("lay them exactly<br/>on top of each other"))
  B["bar 13: the same drums<br/>+ another line"] --> S
  C["bar 17: the same drums<br/>+ another line"] --> S
  D["… 16 others at most"] --> S
  S --> E["the drums stay,<br/>the voice fades"]
```

You know this from photos: take twenty pictures of a street, lay them on top of each other, and the people who walked by disappear. The street stays.

It works only if the bars lie on each other **exactly**, to less than one of the 44,100 values of a second. So the program works like this:

1. **Compare.** It takes about 24 bars of the song and looks for them in all other bars. For every pair it notes how far they are apart and how alike they are.
2. **Is there a machine behind it?** A machine repeats to less than a seventh of a thousandth of a second. A drummer never does. If the repeats do not share one clock,
   a person plays, and the program stops here: every pad is then cut from one single place.
3. **Choose the takes.** Two bars belong together only if they are alike in **all four** groups of sound: kick, body, snare, hi-hat. The kick has to be nearly the same. So a bar with a shaker is never mixed with one without.
4. **Lay them on top of each other** (this happens in step 7). Places where one take has something loud on top, for example a long note, count less there.
5. **Is every hit still there?** The program takes the result away from the single bars. If a drum pattern is left over, a person plays along with the loop, for example a tambourine.
   In this group of sound the single take is used, so the tambourine does not fade.
6. **Or did somebody play something only once?** A loop runs on, and on top of it the drummer plays one filler. No other bar has this filler, so it would fade like a voice. Therefore the program
   compares every strong hit before and after. If one of them lost more than half of its sound, the pad comes straight from the recording.

The repeats help once more: a loop has only **one** beat 1. If the same loop seems to start somewhere else in the bar in one part of the song, the grid is wrong there, and it is moved.

## 6. Choose the pads: `pads.py`

1. **A picture of every bar.** Six groups of drum sounds in 48 places. Now bars can be compared.
2. **Split the song where the beat changes.** Verse, chorus and interlude often have different beats.
3. **One or two bars?** If every second bar is the same, the pattern is two bars long, and a loop must start on the first of them. That is the one with the strong kick on beat 1. It is decided for the
   whole song at once: if one pad began with the other bar, the beat would jump on the way from pad to pad.
4. **The best loop of each part.** Bars that are close to the usual beat, and whose end is followed by what the loop starts with. A part that comes back exactly is preferred.
5. **Take the same beat where it sounds best.** A drum hit is over quickly, and then it is quiet. If people clap along, or a cymbal hisses on and on, it never gets quiet between the hits. So the program measures
   in every bar how quiet it gets there. A bar that stays loud is used only if the song has this beat nowhere else.
6. **Choose up to seven beats** that together describe most of the song. A beat that is nearly the same as another one gets no pad.
7. **Real fillers.** Bars that leave the beat for a moment and lead back to it. A crash on beat 1 alone is not a filler, a very soft bar is only a hole, and in the first four bars of a song the band may only be getting going.
   Every beat gets a filler behind it: its own, or a clear one from another place of the song that is about as loud.
8. **The ending**, if the song really ends inside your part.
9. **Three columns in the order of the song:** beat, filler, beat, filler. The main beat comes back in every column.

**What if the drums change all the time?** The program is strict first. If nothing is even enough, it asks for a little less, and at the end it takes the most even bars there are. You always
get pads as long as there are drums, and then the page says: *The drums change a lot in this song.*

## 7. Cut: `cut.py`

- Every pad has the exact length of its bars, to one sample (a 44,100th of a second). A bar of a song with 90 BPM is always 117,600 samples long.
- A pad starts 14 thousandths of a second before the beat, so the first hit is complete.
- If the bars come back exactly, the pad is made from all their repeats (step 5). If not, it is one single cut.
- The last 10 thousandths of a loop flow into its own beginning. That is why you hear no click.
- **How loud?** Every pack is about equally loud: the loudest beat is lifted to the same level (−13.5 LUFS, the measure of radio and streaming), but never by more than 3 decibels.
- **Soft pads come half of the way up.** A verse is softer than a chorus, and it should stay so. But what is 9 decibels softer in the song gets lost on a stage. In the pack it is 4 to 5 decibels softer.
- Music with a click is never stretched.
- **A live drummer** speeds up and slows down a little. A pad has to run with an exact speed, or the loop stumbles. So every hit moves as a whole to its place on the clock. It is not played faster or
  slower, so a drum keeps its pitch, and it stays as early or as late inside its beat as it was played.

## 8. Write the file: `pack.py`

A `.rmxl` file is a ZIP file with a fixed content:

```text
My Song 90.json        name, speed, and "change pads every 4 beats"
8x6.json               which pad is where, Loop or One Shot, how many beats
samples/01.wav …       the sounds: 44.1 kHz, 16 bit, stereo
samples/01.json …      length and speed of each sound
samples/Song_8x6.song  an empty file that the app expects
```

| Setting in the file | Value | Why |
| --- | --- | --- |
| `playMode` | 0 for beats, 1 for fillers | Loop or One Shot |
| `beatsOverrided` | the beats of the pad | so the app does not guess the length |
| `quantize` of a pad | -1 | the pad follows the project |
| `quantize` of the project | 4 | a change waits for the next bar |
| file names | `01.wav`, `02.wav` … | the app prints them on the pads |

There is no official description of this format. It was read from an empty project that Remixlive itself exported.

The program then opens the finished file again and compares it with the plan: every pad in its place, every sound with the exact length, nothing damaged,
nothing too loud, no pad longer than 20 seconds. Only then can you download it.

## 9. Take the voice out: `track.py`

1. `separate.py` listens once more and gives back only the voice. With the better model, `voice.py` does it.
2. **Song minus voice.** The rest is the music, exactly as it was recorded.
3. A little louder, if there is room, but never more than twice.
4. Written as an MP3 with 320 kbit/s. Music longer than 15 minutes gets 160, so the file stays below 40 MB.

If the "voice" is 30 decibels softer than the song, it is only a trace of the instruments. Then the program says that nobody sings here.

## Another key: `transpose.ts`

This part does not run on the server, but on your phone or computer. It makes the music longer without touching the notes, and then writes an MP3 that plays faster by the same
amount. The old length is back, and all notes are higher. For a lower key it goes the other way round.

An example with numbers, and why it is made this way: [music without the voice](10-music-without-the-voice.md#how-the-key-changes).

## Why there is no chat AI in it

The beat of a song is something you can measure. Fixed rules give the same result every time, cost nothing per song, and can be tested. A chat AI is useful
for the special jobs, and for that there are the [skills](04-process-flow.md).
