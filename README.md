# Worship Beats: turn a song into live drum pads

> Choose a song and the part you want. You get **one file for the Remixlive app** with the real drums of that recording:
> **beats** that keep looping while you sing, and **fillers** that play once at the end of a line.
> The drums come from the song itself. They are not a computer-made beat at the same speed.

**Website:** https://worship-beats.vercel.app (with an audio or video file of the song)  
**YouTube link instead of a file?** That works [on your own computer](#b-on-your-own-computer-youtube-links-work-here)  
**All guides:** [quick start](docs/01-quick-start.md) · [play it live](docs/02-play-it-live.md) · [how it works](docs/03-how-it-works.md) · [more](#8-guides)

[![Tests](https://github.com/Enoshraju7-prog/worship-beat-toolkit/actions/workflows/tests.yml/badge.svg)](https://github.com/Enoshraju7-prog/worship-beat-toolkit/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## Next version: Ableton Live

<p align="center">
  <img src="docs/images/next-ableton.svg" width="100%" alt="Coming in the next version: your beats, ready in Ableton Live. From Remixlive on your phone to Ableton Live on the stage. The same beats and fillers will come as an Ableton set, ready for worship nights and big live meetings.">
</p>

> [!IMPORTANT]
> **The next version goes from Remixlive to Ableton Live:** beats that are ready to play for worship on stage and in live meetings.
> It is not finished yet. Today the tool makes files for Remixlive.

## Results

| What | Result |
| --- | --- |
| Real songs tried | 12, from 70 to 150 BPM: live bands and played-back loops |
| Packs that passed every file check | **12 of 12**, each with three columns |
| Loops that run on evenly from the end into the start | **62 of 63**, each one played four times to the beat-finding program |
| Time for a song of 4 minutes 20 | about 2 minutes on the website, longer with slow internet; 18 seconds on a Mac with an M4 chip |
| What the website costs to run | $0 for about 70 songs of five minutes a month (Vercel's free plan) |
| Automatic tests | 16 for the beat engine, 31 for the website, 3 for the assistant's scripts |
| **Not tested** | How it sounds, and the import into Remixlive. No program here can listen or open the app: that part is yours |

<p align="center">
  <img src="docs/images/finished-pads.jpg" width="100%" alt="The website after a song is finished: three columns of numbered pads, blue for beats and yellow for fillers, a table that says which pad to play when, and the button Download .rmxl.">
</p>
<p align="center"><em>A finished song on the website. You can play the pads there before you save the file.</em></p>

---

## 1. How to use it

There are three ways. **New here? Take way A.**

| Way | What you give it | Best for |
| --- | --- | --- |
| **[A. The website](#a-on-the-website-nothing-to-install)** | a file | trying it out, one song, also from a phone |
| **[B. Your own computer](#b-on-your-own-computer-youtube-links-work-here)** | a YouTube link or a file | many songs, long services, songs that must not leave your computer |
| **[C. An AI assistant](#c-with-an-ai-assistant)** | a link and what you want, in your own words | several songs without a break, special wishes, corrections by ear |

### A. On the website: nothing to install

1. Open **https://worship-beats.vercel.app** on a computer or a phone.
2. **Choose the song:** an audio or video file, up to 300 MB.
3. **Choose the part:** type the start and the end, or press **Set to …** while it plays. The whole song works best, up to 12 minutes.
4. Press **Make the pads**. Stay on the page until your song is sent. After that you can use other apps: the pads are ready in about two minutes.
5. **Tap the pads and listen.** If the count feels wrong, open **Does the beat feel wrong?** and correct it there.
6. Press **Download .rmxl**, or **Send to Remixlive** on an iPhone or iPad.

One song is free for every visitor.

**Why is there no box for a YouTube link?** [YouTube's rules](https://www.youtube.com/t/terms) do not let other websites
download its videos, and YouTube blocks the servers. Paying would not change that. If the video is on **your own channel**, you can
[download it in YouTube Studio](https://support.google.com/youtube/answer/56100) and use that file.

### B. On your own computer: YouTube links work here

For a Mac with macOS 14 or newer. Open **Terminal** (Command + Space, type `Terminal`, press Return) and paste:

```bash
git clone https://github.com/Enoshraju7-prog/worship-beat-toolkit.git
cd worship-beat-toolkit
bash Launch.command
```

The first start installs everything. That takes about ten minutes (600 MB to download, 2 GB on the disk), and then the page opens in your browser.
After that, a double-click on **Launch.command** is enough.

It is the same page as the website, with three differences: you can paste a **YouTube link**, nothing is counted, and your songs stay on
your computer. Use it for your own videos and for recordings you have permission to use.

Every step with explanations: [quick start](docs/01-quick-start.md).

### C. With an AI assistant

The folder [`skills/`](skills) holds instructions for **Claude Code** and **Codex**. They contain every mistake that was made on real songs,
and the test that finds it. The assistant reads them first and then does the whole job.

| Skill | What it does |
| --- | --- |
| [`worship-beat-field-notes`](skills/worship-beat-field-notes/SKILL.md) | The whole way from a link to a pack, with two scripts: `wb.py` for a live drummer and `loops.py` for played-back loops |
| [`extract-worship-beat-loops`](skills/extract-worship-beat-loops/SKILL.md) | What makes a pack good: the opening, the fillers, the layout |
| [`remove-voice-track`](skills/remove-voice-track/SKILL.md) | The whole song without the voice, to sing along, also in another key |

You can ask like this:

> Get the beat of this song for Remixlive: `https://www.youtube.com/watch?v=VIDEO_ID`, from 1:55:45 to 1:59:05.
> It has an opening, three verses and an ending.

> These are five songs without a break. Song 1 is from 2:33:42 to 2:35:50, song 2 is from … Most of them use the same beat. Make one pack.

> In pad 09 the chorus starts in the middle of the loop. Fix that pad and leave the others as they are.

How to set it up: [quick start, part C](docs/01-quick-start.md#c-an-ai-assistant).

---

## 2. What you get

One file that ends in **`.rmxl`**. Remixlive opens it as a finished project, with every pad in its place and the speed already set.

| On the pads | What it is | How it plays |
| --- | --- | --- |
| **Beat** (blue on our page) | one, two or four bars of the drums | loops until you tap another pad in its column |
| **Filler** (yellow) | the drum change at the end of a line | once |
| **Ending** (violet) | the last hits of the song, if the song has a clear ending | once, then silence |

- There are always **three columns**. They follow the song, and the most important beats come back in every column, so they are always close.
- **Beats and fillers never share a pad.** You decide when the filler comes.
- Every pad starts on **beat 1** and has the exact length of its bars, so it can repeat without a gap.
- In Remixlive the pads show only their numbers. The table **Which pad when** on our page tells you what to play at which place in the song.

<p align="center">
  <img src="docs/images/pads.svg" width="760" alt="An example pack with three columns of six pads. Blue pads are beats that loop, yellow pads are fillers that play once, the violet pad is the ending. The verse and chorus beats come back in other columns.">
</p>

## 3. Put it on your phone and play

1. Send the `.rmxl` file to your iPhone or iPad, for example with AirDrop. On the phone itself, press **Send to Remixlive**.
2. Open the file and choose **Remixlive** in the share menu.
3. Leave the settings as they are.
4. Play every beat twice in a row and every change once, on the phone that you use in the service.

**The five rules on stage**

1. **One beat at a time.** Two full beats together sound like two drummers.
2. **Same column: the new pad replaces the old one. Other column: both play.** Stop the old one before you change the column.
3. **A filler does not bring the beat back.** Tap the next beat while the filler is still playing.
4. **Tap a little early.** Remixlive waits for the next bar, so the change lands in time.
5. **Fillers belong at the end of a part**, not after every line.

An example, song part by song part: [play it live](docs/02-play-it-live.md).

---

## 4. The whole workflow

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 560, "rankSpacing": 26}}}%%
flowchart TD
  A["Your song: a file, or a link on your own computer"] --> F["<b>1 · fetch.py</b> reads only the part you chose"]
  F --> L["<b>2 · Beat This!</b> hears where the beats and the bar lines are"]
  L --> S["<b>3 · separate.py</b> takes the drums out, with Demucs"]
  S --> G["<b>4 · grid.py</b> finds the exact speed, beat 1 and jumps in the song"]
  G --> P["<b>5 · pads.py</b> picks beats that repeat well, real fillers and the ending,<br/>and puts them into three columns"]
  P --> C["<b>6 · cut.py</b> cuts them to the exact length"]
  C --> K["<b>7 · pack.py</b> writes the .rmxl file, opens it again and checks it"]
  K --> Y["You listen on the page"]
  Y -- "the count feels wrong" --> G
  Y -- "good" --> R["Remixlive on your phone"]
```

Two of the steps use small neural networks that were trained to hear: **Beat This!** finds beats, **Demucs** takes the drums out. Everything
else is normal Python with fixed rules, so the same song on the same computer always gives the same pads. There is no chat AI in it and no paid service.

**Where it runs.** On the website, every song gets its own server, which is started for this one song and deleted after 12 minutes at the
latest. A copy of the finished pads waits a little longer, one to two days, so a phone that was in another app still gets them.
On your own computer, the same program runs there. Both use the same code in [`backend/app`](backend/app).

More: [how it works](docs/03-how-it-works.md) · [the website behind the scenes](docs/06-the-website.md).

## 5. What it can and cannot do

**It works well with** songs that have steady drums: a live drummer, a drum computer or loops, straight (4/4), in three (3/4) or swinging (6/8, 12/8).

**Know this first**

- **The drums are never perfectly clean.** They are taken out of a finished recording, so a little voice or keyboard stays in.
- **It can count wrong.** Half or double speed, or a beat 1 that is one beat off, happens. The page has buttons for that, and a new version takes half a minute.
- **It cannot hear if a beat is beautiful.** It finds the parts that repeat best. You know which one the church remembers.
- **No steady drums, no pads.** For a prayer with soft cymbals it says so and makes nothing.
- **One song at a time.** For songs that run into each other without a break, make them one by one, or take [way C](#c-with-an-ai-assistant).
- **Only Remixlive for now.** Ableton Live comes [next](#next-version-ableton-live).

## 6. Project structure

```text
worship-beat-toolkit/
├── Launch.command          double-click: Worship Beats on your own computer
├── backend/                the beat engine, in Python
│   ├── app/
│   │   ├── main.py         small web server: one song comes in, one file goes out
│   │   ├── workflow.py     the seven steps in order: start reading here
│   │   ├── fetch.py        1 · get the chosen part of the song
│   │   ├── separate.py     3 · take the drums out
│   │   ├── grid.py         4 · speed, beat 1, jumps
│   │   ├── pads.py         5 · choose beats and fillers, three columns
│   │   ├── cut.py          6 · exact cuts, one volume
│   │   ├── pack.py         7 · write and check the .rmxl file
│   │   └── rmxl/           an empty Remixlive project that pack.py fills
│   ├── tests/
│   └── requirements.txt
├── frontend/               the page, in Next.js
│   ├── app/                the page, the shop, the invoices, and app/api: seven server routes
│   ├── components/         the parts of the page: song, pads, plan, questions
│   ├── lib/                the logic: who may make a song, servers, payment, sound
│   ├── scripts/            prepares the server image for the website
│   └── tests/
├── skills/                 instructions and scripts for Claude Code and Codex
├── docs/                   the guides, numbered in reading order
├── scripts/setup.sh        installs everything into this folder
└── tests/                  tests for the scripts in skills/
```

## 7. For developers

```bash
bash scripts/setup.sh                                    # once; DEV=1 in front of it also installs the test tools

cd backend  && .venv/bin/python -m pytest -q             # the beat engine, with made-up songs
cd frontend && npm run check && npm test                 # types, and every rule about free songs, sign-in and payment
cd frontend && npm run home                              # the page on http://127.0.0.1:3210
```

No test needs a song, a key or the internet. To put your own copy online, read [the website](docs/06-the-website.md#put-your-own-copy-online).
What is tested and what is not: [testing](docs/07-testing.md).

## 8. Guides

| Guide | Read it when |
| --- | --- |
| [01 · Quick start](docs/01-quick-start.md) | you want every step explained, for all three ways |
| [02 · Play it live](docs/02-play-it-live.md) | the pack is on your phone and Sunday is coming |
| [03 · How it works](docs/03-how-it-works.md) | you want to know how a program finds beat 1 |
| [04 · Process flow](docs/04-process-flow.md) | you make a pack by hand or with an AI assistant; also what each real song taught us |
| [05 · Musical rules](docs/05-musical-rules.md) | you want to judge if a pack is good |
| [06 · The website](docs/06-the-website.md) | you run your own copy: servers, limits, sign-in, selling songs, invoices, settings |
| [07 · Testing](docs/07-testing.md) | you change the code, or want to know how far to trust it |
| [08 · Troubleshooting](docs/08-troubleshooting.md) | something sounds wrong or does not start |
| [09 · Changing the key](docs/09-changing-the-key.md) | you want to sing the song higher or lower |

## 9. Words you will see

| Word | What it means here |
| --- | --- |
| **Beat** | A piece of drums that repeats until you change it. |
| **Filler** | A short drum change at the end of a sung line. It plays once. |
| **Pad** | A button on the screen. It plays one sound. |
| **Pack** | All the pads of one song in one file. |
| **`.rmxl`** | The file type of a Remixlive project. |
| **BPM** | The speed: beats per minute. |
| **Bar** | A small group of beats, often four: 1, 2, 3, 4. |
| **Beat 1** | The first beat of a bar, the one that feels like the start. |
| **Loop / One Shot** | The two ways a pad can play in Remixlive: again and again, or once. |
| **Pallavi, charanam** | The chorus and the verses of a Telugu song. |
| **Terminal** | The Mac app where you type commands. |
| **Skill** | Instructions that an AI assistant reads before it starts a task. |

## 10. Questions

**Is it free?**
The code is free and open. On your own computer you can make as many songs as you like. On the website one song is free, because every song
costs computing time there. If you run your own copy of the website, you can [sell more songs](docs/06-the-website.md#selling-songs): the
customer pays you by UPI and gets a code and an invoice.

**Where does my song go?**
On the website: to a server that works only for you and is deleted after 12 minutes at the latest, with your song on it. The finished
pads are deleted after two days at the latest. On your own computer: nowhere.

**Do I need to pay for Remixlive?**
Remixlive is free to download and sells upgrades. Opening your own projects may be part of an upgrade, so check that in the app.

**Does it work on Android or Windows?**
The website runs in any new browser. Nobody has tried the packs in Remixlive for Android yet. The program for your own computer is made for
Macs. It also has versions for Linux, but the YouTube part has not been tried there, and it does not run on Windows.

**Where is the older version, with the job folders and the table of pads?**
It is kept under the tag [`v1.0-mac-app`](https://github.com/Enoshraju7-prog/worship-beat-toolkit/tree/v1.0-mac-app).

**May I use any song?**
Use only recordings that you have permission to use. This tool does not give you any rights to a song.

## Rights

The code and the guides are under the [MIT license](LICENSE). The programs and models it uses have their own licenses: see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). This repository contains no songs, no separated drums, no packs and no lyrics.

Worship Beats is an independent project. It is not connected to Remixlive, Mixvibes, Ableton or YouTube.

## About

Worship Beats turns the drums of a song into pads, so worship teams can play them live.

Created by **Enosh RD**.
