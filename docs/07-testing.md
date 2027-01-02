# Testing

What was tested, how to repeat it, and what no test here can tell you.

## Run the tests

Install once with the test tools:

```bash
DEV=1 bash scripts/setup.sh
```

| Tests | Command | What they check |
| --- | --- | --- |
| Beat engine, voice and helper, 107 tests | `cd backend && .venv/bin/python -m pytest -q` | From the drums to the finished file, with a made-up song whose speed and beat 1 are known. Song minus voice, the MP3, and what the visitor reads when there are no drums or nobody sings. A piece that the phone has cut out of a file gives exactly the same sound as the whole file. Loops that come back exactly, with a voice on top: the voice has to fade and every hit has to stay. A filler that is played only once on top of such a loop must not fade. People who clap along: the same beat has to come from a place without them. A live drummer who gets faster and slower: every hit has to land on the clock, with its own pitch. A drummer who is never exact, drums that change in every bar, three beats in a bar, a long pause, silence at the end, a very soft recording: all of them have to give pads. One test goes the whole way from a sound file, with the real listening programs. It runs only with `WHOLE_SONG=1` in front |
| Website, 230 tests | `cd frontend && npm run check && npm test` | Every rule about the free song, sign-in, codes, invoices and the plan, the pads on the page, and typed times and links. Another name for a song: in the list, in the file name and inside the file. The versions of a song: which one is the song, and that none gets lost when the Mac fails. Another key: right notes, right length, drum hits in place. A pretend phone falls asleep, loses its connection and throws the page away at every step of a song. A finished song comes over a line that breaks, and goes on where it stopped. Slow lines get few parts at a time, quick lines up to six. Taking the sound out of a video: the right second, the same sound. Reports: who may send one, who may read it, and that they never fill the store |
| Skill scripts, 3 tests | `python -m pytest -q tests` in the [environment of the skills](01-quick-start.md#c-an-ai-assistant), with `pytest` added | Loops or live drummer, rebuilding the loops, finding a hidden loop |

They need no song, no key and no internet. GitHub runs them for every change. When something about the installation changes, it also installs everything on an Intel Mac and
makes a pack there.
Google and Razorpay are replaced by stand-ins that answer in the same form. No test sends money.

## Why an Intel Mac?

Every Mac has one of two kinds of chip inside. Older Macs have a chip from **Intel**, newer ones have **Apple's own** chip (M1, M2, M3, M4 …).
A program that was made for one kind may not start on the other, just as a diesel car does not run on petrol.

| | Mac with an Intel chip | Mac with an Apple chip |
| --- | --- | --- |
| Which Macs | the older ones | [the newer ones, since late 2020](https://support.apple.com/en-us/116943) |
| How to see it: Apple menu, *About This Mac* | it says **Processor**: Intel | it says **Chip**: Apple |
| This program on it | works, but slowly, and it needs older packages | works and is quick |

Anybody can download this project and run it on their own Mac, and some of these Macs are Intel ones. We have none to try it on. So GitHub lends us one for a few
minutes, [free for public projects](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). It installs everything like a new user, runs the tests and makes a pack.

That was worth it: this check showed that the installation stopped with an error on Intel Macs. Now it works.

**You need no Intel Mac, and you don't have to do anything.** The website does not depend on it either, because rented servers do the work there.

**What it does:** [`install.yml`](../.github/workflows/install.yml) runs only when the installation changes: the setup script, the list of packages or the file itself. The last run took 11 minutes, the same tests on Linux 2.

## Real songs

**All of them, and at random places.** 49 recordings: live bands, drum computers and played-back loops, from 3 to 15 minutes. Each one was tried complete, and then with parts of it at random times, as a
visitor would type them.

| Tried | Pads | No pads |
| --- | --- | --- |
| 49 complete recordings | 48 | 1: a talk without any drums |
| 300 random parts, from 20 seconds on | 288, and for 3 of them the page says that the drums change a lot | 12: no drums there, or hardly any |

Before 30 December 2026 the engine was too strict. It refused songs whose drums change a lot, and it had an error with songs that have three beats in a bar.

**And then came a song that counts in 7.** It was not among the 49. The engine knew only bars of 3, 4 and 6 beats, so in this song no two bars were alike.

| The same song | Answer |
| --- | --- |
| at first | *The drums change all the time here*, no pads |
| with softer rules | 1 beat of 2.5 seconds, 14 fillers, 1 ending. Not usable |
| counted in 7 | **7 beats of 9 seconds, 9 fillers, 1 ending.** Beat 1 lies at the same place of the pattern in every part of the song, and all loops run on evenly |

In all other songs and parts, neither 7 nor 5 ever fits better than 3, 4 or 6. So nothing changed there.

**Twelve of them in detail.** The engine made all twelve packs **on its own**, without corrections.

| Song | Length | BPM | Pads | Made from several repeats | Loops that run on evenly |
| --- | --- | --- | --- | --- | --- |
| Aaradhana Yesu Neeke | 6:59 | 70 | 14 | 4 | 6 of 6 |
| Bangaram Adugaledu | 15:24 | 137 | 17 | 7 | 7 of 7 |
| Bethlehemulo Sandadi | 8:49 | 150 | 14 | 11 | 5 of 5 |
| Christmas medley, five songs | 15:13 | 149 | 15 | 13 | 4 of 4 |
| Dhootha Paata Paadudi | 4:20 | 90 | 14 | 11 | 6 of 6 |
| Kanna Thalli | 10:05 | 98 | 14 | 8 | 4 of 4 |
| Naa Thodu Neeve Deva | 7:00 | 70 | 12 | 6 | 3 of 3 |
| Naa Yesayya, first recording | 8:11 | 73 | 15 | 2 | 5 of 5 |
| Naa Yesayya, second recording | 5:13 | 72 | 15 | 0 | 7 of 7 |
| Nazarethu Vaada | 5:45 | 138 | 15 | 13 | 7 of 7 |
| Song from a September service | 7:30 | 99 | 15 | 14 | 4 of 4 |
| Sree Yesundu Janminche | 9:20 | 141 | 16 | 15 | 7 of 7 |
| **Together** | | | **176** | **104** | **65 of 65** |

- **All twelve files** passed the check at the end: opened again, every pad in its place, exact length, nothing damaged, no pad over 20 seconds. All have three columns.
- **Made from several repeats:** these bars come back exactly, so the pad is made from 2 to 17 of them. The second recording of Naa Yesayya has a live drummer, so there are none.
- **Loops that run on evenly:** each beat pad was put together four times in a row, and the beat-finding network listened to it. A loop counts as even when the beat at the join is as even as inside the pad, where nothing was joined.
  In 7 of the 65 loops the network is unsure by more than 20 thousandths of a second somewhere. There it is about as unsure inside the pad as at the join.

## Is it really cleaner?

In a normal song nobody knows how the drums sound alone. So we built three songs whose drums we **do** know: a clean drum loop, and on top of it the singing and the band of another song. They went through the whole engine, with both
networks. Then we compared the finished pads with the true drums, in six groups from deep to bright:

| Test song | One single cut | All repeats together |
| --- | --- | --- |
| 1 | 85 to 99.6 % | 92 to 99.9 % |
| 2 | 75 to 98.8 % | 94 to 99.4 % |
| 3 | 90 to 99.8 % | 98 to 99.9 % |

- 100 % means: exactly the same as the true drums. Speed and bar were right in all three.
- **No hit gets lost.** In these three songs the hits are at most 0.8 decibels softer than in the single cut, mostly less than 0.3. That is hard to hear. In real songs it is mostly less than 1, and never more than 3:
  [then the pad is not built from repeats](#five-more-songs-old-engine-against-new).
- **The repeats lie on each other** to less than a third of one value (a second has 44,100 of them).

## Five more songs, old engine against new

On 1 January 2027 a listener reported a song: the loop of the first beat stumbled, there was only one beat, and some pads were soft and dull. We repaired that, and then tried the new engine on four more recordings.

| Song | Before | Now |
| --- | --- | --- |
| A live band without a click, about 95 BPM (the reported song) | 1 beat and 4 fillers, the loop stumbles | **5 beats and 10 fillers, every loop runs on evenly** |
| A live recording with played-back loops, 157 BPM | 7 beats and 10 fillers, but the beat jumps on the way from pad 01 to pad 03 | 7 beats and 9 fillers, all begin with the same bar. 3 decibels louder |
| A studio song, 100 BPM | 5 beats, 8 fillers, 1 ending | 6 beats, 8 fillers, 1 ending |
| A live recording, 73 BPM | 7 beats, 9 fillers, 1 ending | 7 beats, 8 fillers, 1 ending |
| Another live recording, 71 BPM | 7 beats and 10 fillers | the same pads, and the full beats are 1 to 3 decibels louder |

In all five, the beat at the join of a loop is at most 17 thousandths of a second early or late. Inside the pads, where nothing was joined, it is about the same.

**The studio song showed a mistake that nobody had seen.** A filler was played on top of a loop, only once in the song. The program had found three more bars with the same loop, and in the mean of all four the filler was nearly gone:
13 decibels too soft. Now every strong hit is compared before and after:

| Bars that come back exactly | Built from all repeats | Straight from the recording, because a hit would be lost |
| --- | --- | --- |
| live recording with loops: 99 bars tried | 95 | 4 |
| studio song: 55 bars | 36 | 19 |

In the bars that are built, a strong hit is usually 0.4 to 0.9 decibels softer than in the recording, and 2.9 at most. A whole bar loses 0.1.

## Claps and a hissing cymbal

On 2 January 2027 a listener reported two more live recordings. In the first one the people clap along for 43 seconds, and three of the seven beats came from there.
In the other one a cymbal hissed on and on in one beat.

**How can a program hear claps?** It does not know what a clap is. It measures how quiet it gets **between** the hits of a bar. A drum hit is over quickly. People who clap, a cymbal that rings and a rest of the voice fill the holes.

| Song | Before | Now |
| --- | --- | --- |
| A live recording with people clapping, 122 BPM | 7 beats and 9 fillers. Three beats with claps, and the first filler was the band getting going | 6 beats and 8 fillers, none of them from the part with the claps |
| Another live recording, 71 BPM | 7 beats and 10 fillers, one beat with the hissing cymbal | 7 beats and 10 fillers. This beat comes from a clean place |

| In the song with the claps | Before | Now |
| --- | --- | --- |
| Between the hits it gets quieter by | 9 to 10 decibels in the three reported beats | 13 to 21 decibels. One filler still has 10 |
| The softer beats, as loud as an ear hears them on a phone | 7 to 9 decibels below the loudest beat | 4 to 6 below it |
| The same on big speakers | 3 to 8 below it | 2 to 5 below it |

- **Every loop runs on evenly:** at the join the beat is at most 11 thousandths of a second early or late. In one beat the drummer plays a single big hit and then rests for more than a bar. There the program has nothing to measure.
- **Six other songs** were made again with the new rules. Their pads are the same, or from a cleaner place.
- **Was it better before?** We also gave the song to the engine of 30 December 2026. It gives 5 beats and 10 fillers, with the same wrong first filler and also with claps.
- Nobody has listened to these new pads yet when this was written.

## The voice and the key

| Test | Result |
| --- | --- |
| Five pieces of music without a singer, a recorded voice on top, and out again | the rest of the voice is 30 decibels softer on average (24 to 41) |
| The same, listening much more carefully | 0.3 decibels better, up to three times the work |
| [The better voice model](10-music-without-the-voice.md#two-models-for-the-voice) for strong computers, a band and a voice that we mixed ourselves | the mistakes lie 17.0 instead of 12.5 decibels below the music, and 14.9 instead of 11.8 with the echo of a hall |
| A made-up song and four real pieces, one to five half steps up and down | single notes at most 0.02 of a half step off, drum hits within 2 thousandths of a second |
| Pads and music of a five-minute song on the real server, December 2026 | about 2 minutes 40 of work, 8.2 minutes of computing time |
| Only the pads of a five-minute song on the real server | 5.2 minutes of computing time with the engine of January 2027, 4.3 before |
| Pads and music of a song of 12 minutes, with 4 processors of a Mac | 4 minutes 36, and 2.4 GB of memory. A server has 8 |
| Another key in the browser engine of Safari | 2 minutes of music: 3.5 seconds. 12 minutes: 15 seconds and up to 0.9 GB of memory. 15 minutes: 20 seconds |

All numbers with explanations: [music without the voice](10-music-without-the-voice.md#what-we-measured).

The songs are not in this repository.

## Long recordings

Where your own Mac does the work, a part can have [30 minutes](13-your-private-page.md#long-recordings). Measured on a Mac with an M4 chip:

| Test | Result |
| --- | --- |
| One recording, repeated until it had 30 minutes | pads after 2 minutes, at most 2.1 GB of memory |
| Four different songs one after the other, 30 minutes | pads after 2 minutes 15, at most 2.4 GB. At first the speeds were mixed up: 70.9 BPM, and only a fifth of the beats on an even grid. Now the engine looks for the borders first: 87 BPM, every beat on the grid, and the same 16 pads as from this song alone |
| The borders between these four songs | found, at most 6 seconds beside the true place |
| Does it see a second song where there is none? 44 other recordings, up to 15 minutes | in 42 it finds one song. In the other two the band plays faster at the end, for a minute (115 to 120 beats a minute, and 70 to 120), and it says so |
| 30 minutes of music without the voice | 2 minutes, at most 2.5 GB. The MP3 has 36 MB |

## The sound of the pads

An iPhone can cut the connection between a page and the loudspeaker when another app plays something. We broke this connection on purpose, in Chrome and in the browser engine of Safari on a Mac:

| Test | Result |
| --- | --- |
| Cut off, or the page believes that it plays and nothing moves, or it plays and nobody hears it | the next tap builds the sound anew and plays after 0.05 to 0.25 seconds |
| Cut off while a pad is playing | the page says that it gets no sound, and one more tap plays |
| A pad is tapped before its sound has arrived, on a slow line | it blinks, says *coming*, and plays by itself as soon as it is here |

## Opening a finished song

A real pack of 12.5 MB, on a line that was made slow on purpose: 1.2 MB a second. The first page, in the size of a phone, in Chrome on a Mac. The numbers of *Now* were the same on the real website, with a pretend song server:

| Test | Before | Now |
| --- | --- | --- |
| The pads are on the page | after 11.1 seconds | after 0.5 seconds |
| The first pad plays | after 11.4 seconds | after 1.6 seconds, while the rest is still coming |
| The line is cut at 39 % | after a longer break the file comes from the front again, and until then there is only the waiting list | the page says that there is no connection, the pads that are here play on, and afterwards only the missing part comes |
| The page is loaded again in the middle | the waiting list again, until the whole file is here | the pads are there again 0.1 seconds after the page itself |

## Big videos

| Test | Result |
| --- | --- |
| A video of 698 MB and 15 minutes, on the real website, in the browser engine of Safari | pads 5 minutes after pressing the button: 3 seconds for taking the sound out, 29 for sending 20 MB, 3 minutes 20 for separating the drums, 27 for getting the file back. Then a report about it: sent, heard on the page of the owner, deleted |
| Three minutes out of the middle of the same video, both tabs | pads after 68 seconds, music after 59. 4 MB were sent. The music lies on the video to within 3 hundredths of a second |
| Taking the sound out of 698 MB on a Mac | 0.4 seconds, at most 180 MB of memory |
| 13 kinds of files: MP4, MOV, MP3, M4A, WAV, FLAC, Ogg, WebM, MKV and others, at two places each | 12 have the same length and the same sound as with the engine's own reader. The 13th, Apple Lossless, cannot be read by the page, so the whole file is sent |

## What was tried by hand

| What | Result |
| --- | --- |
| A song of 4:20 on the real website, from the file to the download, also with the page closed and opened again | works |
| A visitor without a sign-in | sees the button for Google and no box for a file |
| A second free song, in the same browser and in a private window | refused |
| A correction (beat 1 one beat later) on the website | about 25 seconds |
| A new installation in an empty home folder on a Mac with an Apple chip, start with `Launch.command` | works, about ten minutes |
| A YouTube link in the version for your own computer (3:20 out of a stream of three hours) | works, the link is read in 14 seconds |
| [The private page](13-your-private-page.md) on the real website, in the browser engine of Safari, with the helper on a Mac | works: a YouTube link and a file, one minute of each, ordered one after the other. Both were ready after a minute and a half, with slow internet, and opened on the page |
| The same song made twice on the same Mac | exactly the same pads, bit for bit. Another kind of computer can choose a few other bars |
| A song of 4:20 from a file | 18 seconds on a Mac with an M4 chip. On the website about 70 seconds of work, plus sending the song and saving the file: about 2 minutes together, longer with slow internet |
| The page in the light and the dark look, and in the size of a phone | works |
| Times typed without colons, with real key presses | `2940` becomes `29:40`, and the order that leaves the page has the right seconds |
| Another name for a finished song, on both pages | the new name is in the list, in the name of the file and inside the `.rmxl`. The old one is nowhere any more. In the MP3 every value of the music stays the same |
| A repaired engine, with a pretend Mac | version 2 arrives by itself. Switching between 1 and 2 takes less than a twentieth of a second. When the Mac fails, version 1 stays, and the page says why |
| A file with a very long name, on five widths of phones from 320 to 430 points | the page keeps its width. Before 28 December 2026 it became too wide |
| Reporting a song, reading and deleting the report as the owner, with the real store | works, also a day later and for a song that gave no pads |

## What is not tested

- **How it sounds.** No program here can listen. A pack that passes every check can still sound wrong. Play every pad yourself.
- **The import into Remixlive.** The files have the structure of a project that Remixlive exported, but no test opens the app.
- **A real payment.** Selling is switched off until the owner opens the shop.
- **The whole way through Google's own window** in an automatic test. The tests use a stand-in for Google.
- **A real iPhone,** when it falls asleep, when another app takes the loudspeaker, and when it changes the key of a long song. The tests above use the browser engine of Safari on a Mac. A real phone has less memory.
- **Remixlive for Android, and Linux as your own computer** with YouTube links.
