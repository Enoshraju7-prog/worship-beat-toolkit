---
name: remove-voice-track
description: "Make a sing-along (minus-one, karaoke) track from a worship song: take out only the voice, keep all music and beat, and give it as MP3 and WAV in the original key and, if asked, some half steps up or down. Use when someone wants to sing live over a song, asks to remove the voice or the singer, or wants a track in another key. Not for drum pads: that is extract-worship-beat-loops with worship-beat-field-notes."
---

# Take the voice out of a song

Someone wants to sing in church with the real music of a song. They need the whole song without
the singer, often also a bit higher or lower. These are the steps that worked on real songs, and
the mistakes that were made on the way.

**Is the fast way enough?** https://worship-beats.vercel.app makes the same kind of track in two to four
minutes, and changes the key on the person's own phone. Use this skill when they want more: a WAV file, the
name of the key, a second pass over the voice, or another key in which the drum hits stay untouched.
How the website does it: [`docs/10-music-without-the-voice.md`](../../docs/10-music-without-the-voice.md).

```bash
PY=~/.cache/worship-beat/venv/bin/python
TR=skills/remove-voice-track/scripts/track.py

$PY -I $TR key   song.m4a                                # which key is it in?
$PY -I $TR make  song.m4a "Song Name" out/ --steps 0 1   # original key and one half step up
$PY -I $TR check out/ out/_work                          # clipping, timing, leftover voice
```

`--steps 0` alone gives only the original key. `-2` is two half steps down. The environment is the one
from [`worship-beat-field-notes`](../worship-beat-field-notes/SKILL.md#environment). Changing the
key needs a Mac with Apple's command line tools.

## The flow

| # | Step | Why |
| --- | --- | --- |
| 1 | Get the best audio there is, 44.1 kHz stereo, and turn it down by half | Leaves headroom, see mistake 1 |
| 2 | Find the voice: Demucs `htdemucs_ft`, 2 shifts, 32-bit files | The better model and a second pass leave less voice behind |
| 3 | Track = song **minus** the voice | Everything that is not voice stays exactly as it was |
| 4 | Other key: split off the drums, move the music, leave the hits | A pitch shifter makes drum hits soft, see mistake 2 |
| 5 | Move the **ringing** part of the drums together with the music | A tabla is tuned to a note, see mistake 3 |
| 6 | One loudness for all versions, no clipping, 320 kbit/s MP3 and WAV | Two versions of one song should not jump in loudness |
| 7 | Check, then tell the person which seconds to listen to | A program cannot hear if it sounds good |

## Mistakes that were made, and the test for each

### 1. Demucs quietly turns a file down
When a separated part would go over full scale, Demucs makes that whole file quieter and says nothing.
Subtract such a voice file and a part of the singer stays in the track.

- Seen: the music file of one song came out 3.7 dB too quiet. Multiplied by 1.527 it was the same
  loudness as song minus voice, to 0.1 dB.
- **Test:** the highest peak of every separated file must be under 0.985. `track.py` starts from a
  half-loud copy and stops if a file still touches the limit.
- An older note here said that Demucs' own `no_vocals` "loses 2.3 dB of real music". That was most
  likely this same effect, not lost music.

### 2. Moving the whole song makes the drums soft
A pitch shifter smears short sounds. Moving the drum track up one half step took 3.6 dB off the sharp
start of the kick, and 1.4 dB off its low end.

- So the hits stay where they are and only the music is moved. Kick: 0.0 dB change. Sharp start: 0.5 dB.

### 3. But a tabla is tuned
Leave **all** drums where they are and a tuned hand drum keeps ringing on the old note. In a C minor song
the tabla rang on G. In the C# minor version it still did, a half step beside the chord. That file had
already been sent and had to be replaced.

- **Test:** `make` prints the notes that ring in the drums all the time. A chord comes and goes, a
  tuned drum does not. That song: `G5 (783 Hz), D6 (1165 Hz)`. Another song: none.
- **Cure:** take the held tones between 300 and 3200 Hz out of the drum track, move them with the music,
  and leave the strokes. Afterwards the G was gone and the G# was there. The script always does this, because
  it also moves the little bit of keyboard that leaks into the drums.

### 4. "Leftover voice" may be an instrument
Running the separator a second time on the finished track shows what still sounds like a voice to it.
In both songs the loudest spots were short sounds at 370-800 Hz, while the singer was mostly at 120-350 Hz
on another note: probably a flute, strings, or a backing singer.

- **Test:** compare the pitch of the leftover with the pitch of the removed voice in the same second.
- Do not subtract it a second time. That takes real music out. Name the seconds and let the person listen.

### 5. The key is easier to hear without the singer
With the singer in it, one song scored C minor 0.67, C major 0.66, G minor 0.65: no answer. The chords of the
finished track (Cm, Gm, Bb, Fm, Ab) settled it. Do not put a key in the file name before it is clear.

### 6. Moving the notes directly can leave the bass out of tune
The website first moved the notes with Signalsmith Stretch in one step. A test tone was 3 hundredths of a half step off.
That looked harmless. The deep bass was up to a quarter of a half step off, and that is easy to hear against the keyboard.

- **Cure:** two steps that cancel each other out. Make the music longer or shorter **without** touching the notes, then play it
  faster or slower by the same number (`2 ** (steps / 12)`). That moves every note by exactly the same distance.
- **Test:** single tones from 41 Hz (the lowest string of a bass) to 392 Hz, not only one tone in the middle.
- The pieces of the stretcher must be long enough for deep notes: 140 ms with a step of 35 ms. With 120 and 30 ms the 41 Hz tone was
  0.3 to 0.7 of a half step wrong.

### 7. "Better" settings may only be slower
More overlap between the pieces, or listening twice, sounds like a good idea. To find out, use music **without** a singer, put a
recorded voice on top, take it out again and compare with the music you started with. Then the right answer is known.

| Setting | Voice left | Time |
| --- | --- | --- |
| overlap 0.1, once (the website) | 30.1 dB softer | 1 |
| overlap 0.5, once | 30.4 dB softer | 1.2 |
| overlap 0.5, twice | 30.4 dB softer | 2.5 |

This script still listens twice, because here nobody waits in front of a page. Do not promise that it sounds better.

### 8. Find out if anybody sings at all
In a part without singing, the voice model still returns something: a faint trace of the instruments. If the "voice" is 30 dB or more
under the song, say that nobody sings there, and do not deliver a track that has lost a little music for nothing.

## What it measured on real songs

| Song | Key | Voice left in the track | Drums in the other key |
| --- | --- | --- | --- |
| Swachamyna Dyvika Anandam, 7:40 | F# minor | 27 dB below the original voice | not tuned |
| Nannu Viduvaledayya, 9:56 | C minor | 20 dB below, most of it not the singer | tabla tuned to G |

Around 20 dB below the singer is hard to notice when someone sings on top. It is not silence.

## What to tell the person

- Backing singers are voices too. They go out together with the lead singer.
- "+1" was taken to mean one **half** step. Say so, a musician may mean a full one.
- Say which seconds to listen to, and that nobody has listened to it yet.
- Ask them to play it once on the church speakers before the service.
- Use songs you are allowed to use. Never put songs, tracks or lyrics in this repository.
