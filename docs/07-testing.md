# Testing

What was tested, how to repeat it, and what no test here can tell you.

## Run the tests

Install once with the test tools:

```bash
DEV=1 bash scripts/setup.sh
```

| Tests | Command | What they check |
| --- | --- | --- |
| Beat engine and voice, 30 tests | `cd backend && .venv/bin/python -m pytest -q` | From the drums to the finished file, with a made-up song whose speed and beat 1 are known. Song minus voice, the MP3, and what the visitor reads when there are no drums or nobody sings. A piece that the phone has cut out of a file gives exactly the same sound as the whole file. One test goes the whole way from a sound file, with the real listening programs. It runs only with `WHOLE_SONG=1` in front |
| Website, 109 tests | `cd frontend && npm run check && npm test` | Every rule about the free song, sign-in, codes, invoices and the plan, the pads on the page, and typed times and links. Another key: right notes, right length, drum hits in place. A pretend phone falls asleep, loses its connection and throws the page away at every step of a song. Slow lines get few parts at a time, quick lines up to six. Taking the sound out of a video: the right second, the same sound. Reports: who may send one, who may read it, and that they never fill the store |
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

Twelve recordings with live bands and with played-back loops. The engine made all twelve packs **on its own**, without corrections.

| Song | Length | BPM | Pads | Loops that run on evenly |
| --- | --- | --- | --- | --- |
| Aaradhana Yesu Neeke | 6:59 | 70 | 13 | 5 of 5 |
| Bangaram Adugaledu | 15:24 | 137 | 16 | 6 of 7 |
| Bethlehemulo Sandadi | 8:49 | 150 | 14 | 5 of 5 |
| Christmas medley, five songs | 15:13 | 149 | 15 | 4 of 4 |
| Dhootha Paata Paadudi | 4:20 | 90 | 14 | 5 of 5 |
| Kanna Thalli | 10:05 | 98 | 14 | 4 of 4 |
| Naa Thodu Neeve Deva | 7:00 | 70 | 12 | 3 of 3 |
| Naa Yesayya, first recording | 8:11 | 73 | 15 | 5 of 5 |
| Naa Yesayya, second recording | 5:13 | 72 | 15 | 7 of 7 |
| Nazarethu Vaada | 5:45 | 138 | 15 | 7 of 7 |
| Song from a September service | 7:30 | 99 | 15 | 5 of 5 |
| Sree Yesundu Janminche | 9:20 | 141 | 15 | 6 of 6 |
| **Together** | | | **173** | **62 of 63** |

- **All twelve files** passed the check at the end: opened again, every pad in its place, exact length, nothing damaged, no pad over 20 seconds. All have three columns.
- **Loops that run on evenly:** each beat pad was put together four times in a row, and the beat-finding network listened to it. The beat has to go on at the same distance over every join. Four times it
  changed between counting every beat and every second beat, which is even too. In the one bad case, the drummer plays unevenly by 20 thousandths of a second.
- **3/4 and 6/8:** none of the twelve songs is in three. Five drum recordings in 3/4 and 6/8 were tried as well: the three in 3/4 gave the right speed and bar, and the two in 6/8 gave bars that fit whole 6/8 bars.

## The voice and the key

| Test | Result |
| --- | --- |
| Five pieces of music without a singer, a recorded voice on top, and out again | the rest of the voice is 30 decibels softer on average (24 to 41) |
| The same, listening much more carefully | 0.3 decibels better, up to three times the work |
| A made-up song and four real pieces, one to five half steps up and down | single notes at most 0.02 of a half step off, drum hits within 2 thousandths of a second |
| Pads and music of a five-minute song on the real server | about 2 minutes 40 of work, 8.2 minutes of computing time |
| Pads and music of a song of 12 minutes, with 4 processors of a Mac | 4 minutes 36, and 2.4 GB of memory. A server has 8 |
| Another key in the browser engine of Safari | 2 minutes of music: 3.5 seconds. 12 minutes: 15 seconds and up to 0.9 GB of memory. 15 minutes: 20 seconds |

All numbers with explanations: [music without the voice](10-music-without-the-voice.md#what-we-measured).

The songs are not in this repository.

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
| A file with a very long name, on five widths of phones from 320 to 430 points | the page keeps its width. Before 28 December 2026 it became too wide |
| Reporting a song, reading and deleting the report as the owner, with the real store | works, also a day later and for a song that gave no pads |

## What is not tested

- **How it sounds.** No program here can listen. A pack that passes every check can still sound wrong. Play every pad yourself.
- **The import into Remixlive.** The files have the structure of a project that Remixlive exported, but no test opens the app.
- **A real payment.** Selling is switched off until the owner opens the shop.
- **The whole way through Google's own window** in an automatic test. The tests use a stand-in for Google.
- **A real iPhone,** when it falls asleep and when it changes the key of a long song. The tests above use the browser engine of Safari on a Mac. A real phone has less memory.
- **Remixlive for Android, and Linux as your own computer** with YouTube links.
