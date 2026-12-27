# Testing

What was tested, how to repeat it, and what no test here can tell you.

## Run the tests

Install once with the test tools:

```bash
DEV=1 bash scripts/setup.sh
```

| Tests | Command | What they check |
| --- | --- | --- |
| Beat engine, 18 tests | `cd backend && .venv/bin/python -m pytest -q` | From the drums to the finished file, with a made-up song whose speed and beat 1 are known. One test goes the whole way from a sound file, with both listening programs. It runs only with `WHOLE_SONG=1` in front |
| Website, 61 tests | `cd frontend && npm run check && npm test` | Every rule about the free song, sign-in, codes, invoices and the plan, the pads on the page, and typed times and links. A pretend phone falls asleep, loses its connection and throws the page away at every step of a song |
| Skill scripts, 3 tests | `python -m pytest -q tests` in the [environment of the skills](01-quick-start.md#c-an-ai-assistant), with `pytest` added | Loops or live drummer, rebuilding the loops, finding a hidden loop |

They need no song, no key and no internet. GitHub runs them for every change. When something about the installation changes, it also installs everything on an Intel Mac and
makes a pack there.
Google and Razorpay are replaced by stand-ins that answer in the same form. No test sends money.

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

The songs are not in this repository.

## What was tried by hand

| What | Result |
| --- | --- |
| A song of 4:20 on the real website, from the file to the download, also with the page closed and opened again | works |
| A second free song, in the same browser and in a private window | refused |
| A correction (beat 1 one beat later) on the website | about 25 seconds |
| A new installation in an empty home folder on a Mac with an Apple chip, start with `Launch.command` | works, about ten minutes |
| A YouTube link in the version for your own computer (3:20 out of a stream of three hours) | works, the link is read in 14 seconds |
| The same song made twice on the same Mac | exactly the same pads, bit for bit. Another kind of computer can choose a few other bars |
| A song of 4:20 from a file | 18 seconds on a Mac with an M4 chip. On the website about 70 seconds of work, plus sending the song and saving the file: about 2 minutes together, longer with slow internet |
| The page in the light and the dark look, and in the size of a phone | works |

## What is not tested

- **How it sounds.** No program here can listen. A pack that passes every check can still sound wrong. Play every pad yourself.
- **The import into Remixlive.** The files have the structure of a project that Remixlive exported, but no test opens the app.
- **The real Google sign-in and a real payment.** Both are switched off until the keys are there.
- **A real iPhone that falls asleep.** The test above uses the browser engine of Safari on a Mac, and freezes it. A real phone may do more.
- **Remixlive for Android, and Linux as your own computer** with YouTube links.
