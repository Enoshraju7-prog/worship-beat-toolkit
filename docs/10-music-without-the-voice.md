# Music without the voice, in your key

Upload a song and get it back **without the singer**. The band stays: keyboard, guitar, bass, drums. Then move the music some steps up or
down until it fits your voice, and sing over it.

- [Use it](#use-it)
- [How the voice goes out](#how-the-voice-goes-out)
- [How the key changes](#how-the-key-changes)
- [Why it is made this way](#why-it-is-made-this-way)
- [What you will hear](#what-you-will-hear)
- [How long it takes](#how-long-it-takes)
- [What we measured](#what-we-measured)
- [Where the code is](#where-the-code-is)

---

## Use it

![Three phone screens. One: sign in with Google first. Two: choose drum pads, music without the voice, or both. Three: the finished song with the Transpose buttons at plus two half steps](images/voice-and-key.jpg)

1. Open **https://worship-beats.vercel.app** and **sign in with Google**. After that you can choose your song.
2. Under **What do you want?** take one of three:

   | Choice | You get | Good for |
   | --- | --- | --- |
   | **Drum pads** | a `.rmxl` file for Remixlive | a band that needs the drums |
   | **Music without the voice** | an MP3 of the whole part | singing alone, practising, a church without a band |
   | **Both** | the pads and the MP3 | all of it, but it takes about twice as long |

   Both together count as **one** song.
3. Press the button and wait. You can use other apps meanwhile.
4. **Listen to it once.** Then find your key under **Transpose**: **−** makes it lower, **+** makes it higher, one half step for each tap, up to six each way.
5. Press **Download .mp3**, or **Send the MP3** on a phone. The new key stands in the name: `My Song - no voice +2.mp3`.

You can save as many keys as you like. The page makes each one on your phone or computer, so nothing is uploaded again and no song is counted.
It also works later with your last song, as long as it is still on the page.

**In the service:** the MP3 has the drums in it already. So play the MP3 **or** the pads, not both at the same time. Two full beats sound like two drummers.
The speed does not change with the key, so pads and MP3 of one song always fit the same count.

---

## How the voice goes out

<p align="center">
  <img src="images/voice-out.svg" width="860" alt="The whole song, minus only the voice, gives the music without the voice. On your phone the music then moves up or down.">
</p>

1. **A listening program finds the voice.** It is a small neural network called Demucs. It was trained with hundreds of songs where the voice
   was also there alone, so it knows what a voice sounds like. It hears the song in pieces of 7.8 seconds and gives back **only the voice**.
2. **We take this voice away from the song.** Sound is a long row of numbers, 44,100 for every second. For each number we calculate: *song minus voice*. What is left is the music.
3. **We make it a little louder** if there is room, but never more than twice as loud, and never so loud that it breaks.
4. **We save it as an MP3** in the best quality an MP3 can have (320 kbit/s).

An example with four numbers:

| | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| The song | 0.50 | 0.30 | −0.20 | 0.10 |
| Only the voice | 0.20 | 0.30 | −0.10 | 0.00 |
| **Song minus voice** | **0.30** | **0.00** | **−0.10** | **0.10** |

In the last column nobody sings, and the music stays exactly as it was. That is the idea behind it: **we only touch what the singer did.**

---

## How the key changes

Play a recording faster and it gets higher **and** shorter. We want only *higher*. So we do two things that cancel each other out:

| Step | What happens | Length | Notes |
| --- | --- | --- | --- |
| Before | the music in its original key | 3:00 | E |
| 1. Stretch | make it longer without touching the notes | 3:22 | E |
| 2. Play faster | write it as an MP3 that is played faster by the same amount | **3:00** | **F♯** |

The length is the old one, and every note is two half steps higher. For a lower key it goes the other way: first shorter, then slower.

The number behind it: one half step is always the factor **1.0595**. Two half steps are 1.0595 × 1.0595 = 1.1225, and 3:00 × 1.1225 = 3:22.

What a key is, and which one fits you: [changing the key](09-changing-the-key.md).

---

## Why it is made this way

| Question | Decision | Reason |
| --- | --- | --- |
| Collect all instruments, or take the voice away? | Take the voice away. | When a program collects drums, bass and the rest one by one, each of them loses something. *Song minus voice* leaves everything else as it was. |
| Listen once, or several times? | Once, with a small overlap between the pieces. | We measured it: listening much more carefully needs up to three times as long and removes only 0.3 decibels more. Nobody hears that. |
| MP3 or WAV? | MP3 with 320 kbit/s. | A WAV of five minutes has 53 MB, the MP3 has 12 MB. On mobile data that is a big difference. |
| Where is the key changed? | On your own phone or computer. | It takes seconds, it costs no server time, you do not download the song again for every key, and it still works when the server of your song is gone. |
| Move the notes directly, or stretch and play faster? | Stretch and play faster. | Moving them directly left the deep bass up to a quarter of a half step out of tune. This way it is exact. |
| What if only one of two works? | You get that one, and a sentence about the other. | A prayer without drums has no pads, but you may still want its music. |
| Correct the beat of the pads: is the MP3 made again? | No. | The voice has nothing to do with beat 1, so the page keeps the MP3 it has. |
| Why sign in before choosing a song? | So everybody knows the rule before they start. | One free song belongs to one Google account. It would be unfair to say so after a long upload. |

---

## What you will hear

- **Backing singers go out too.** The program cannot know who the lead singer is. A choir is also a voice.
- **A little voice can stay in,** mostly long echoes and very quiet lines. When somebody sings over it, it is hard to notice.
- **Some sounds are close to a voice:** a flute, a violin, a talking crowd. A part of them can go out together with the voice.
- **Small steps sound best.** One to three half steps up or down are good. From four on you hear that something was done, first at the drums.
- **Everything moves together,** also the drums. That is right for a tabla, which is tuned to the song. A drum kit sounds a little brighter or darker.

> **Listen to it once before the service, on the speakers of the church.** No program here can judge how it sounds.

| Message | Meaning |
| --- | --- |
| *Nobody sings in this part of the song, so there is no voice to take out.* | The program found almost no voice. Choose a part with singing. |
| *No steady drum beat was found in this part.* and the MP3 below it | You asked for both and one of them did not work out. The other file is there. |

---

## How long it takes

A song of five minutes on the website, measured with *Both*:

| Step | Time |
| --- | --- |
| Start the server | 5 seconds |
| Send the song and listen for the beat | 15 seconds |
| Take the drums out | 65 seconds |
| Find the beat, cut the pads | 7 seconds |
| Take the voice out | 63 seconds |
| Write the MP3 | 6 seconds |
| **Work together** | **about 2 minutes 40** |
| Fetch the files, 24 MB | 85 seconds on a slow connection, a few seconds on a fast one |

- **Only the pads, or only the music:** about half of the work.
- **The longest part, 12 minutes, with both:** about 6 minutes of work. The server lives for 12.
- **Another key:** 3 to 4 seconds for two minutes of music on a new Mac, 15 seconds for twelve minutes. An older phone needs longer.

What that costs: [the rented servers](11-the-servers.md#what-it-costs).

---

## What we measured

A program cannot say if something is beautiful. But it can compare numbers.

**The voice.** We took five pieces of music where nobody sings, put a recorded voice on top (a person who speaks), and took it out again. So we
knew the right answer and could compare.

| | Result |
| --- | --- |
| How much of the voice is left? | on average 30 decibels softer than before, about 3 % of it. The best piece had 41, the worst 24 |
| What happens to the music? | the mistakes are 17 decibels softer than the music. So a small part of it goes out together with the voice |
| The same with slow, careful listening | 0.3 decibels better |
| A real song of five minutes on the real server | voice in the song −17 dB, voice in the MP3 −70 dB. Here the listening program judged its own work |

**The key.** Four real pieces of music and one made by a program, each moved by one to five half steps.

| | Result |
| --- | --- |
| Are the notes right? | yes. Single notes are at most 0.02 of a half step off, also the lowest string of a bass |
| Do the drum hits stay in place? | yes, within 2 thousandths of a second |
| Do the drum hits stay sharp? | one or two half steps: at most 1 decibel softer. Five half steps: up to 3.5 |
| Is the length the same? | yes, within 0.01 seconds for two minutes |
| Compared with [Rubber Band](https://breakfastquay.com/rubberband/), a well-known program for this | about equal, and our hits stay closer to their place |

**Not tested:** how it sounds to a person, and how fast it is on an old phone.

---

## Where the code is

```text
backend/app/separate.py          only("vocals", …) finds the voice, only("drums", …) the drums
backend/app/track.py             song minus voice, loudness, MP3
backend/app/workflow.py          music(): step 8, after or instead of the pads
frontend/components/want.tsx     the three choices
frontend/components/track.tsx    the player, Transpose, and the download
frontend/lib/key.ts              reads the MP3 and gives it to the worker, piece by piece
frontend/lib/key.worker.ts       its own thread, so the page stays quick
frontend/lib/transpose.ts        stretch, play faster, write the MP3
backend/tests/test_track.py      tests for the voice
frontend/tests/transpose.test.ts tests for the key
```

This is the heart of the first part, from [`track.py`](../backend/app/track.py):

```python
y = x - voice
y *= min(PEAK / max(float(np.abs(y).max()), 1e-9), LOUDER)
```

And of the second, from [`transpose.ts`](../frontend/lib/transpose.ts):

```ts
const played = Math.round(rate * 2 ** (steps / 12)), longer = played / rate;
lame.configure({ sampleRate: played, outputSampleRate: 44100, channels: 2, bitrate: 320 });
```

`played` tells the MP3 writer how many of our numbers belong to one second. More numbers in a second means: faster and higher.

The stretching is done by [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch), the MP3 by [LAME](https://lame.sourceforge.io/). Both run inside the browser.

**Do you want more than this?** The skill [`remove-voice-track`](../skills/remove-voice-track/SKILL.md) works on your own computer with an AI assistant. It can move
the music and leave the drum hits as they are, and it tells you the key.

Use only recordings that you have permission to use.
