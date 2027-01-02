# Worship Beats: turn a song into live drum pads

> Choose a song and the part you want. You get **one file for the Remixlive app** with the real drums of that recording:
> **beats** that keep looping while you sing, and **fillers** that play once at the end of a line.
> The drums come from the song itself. They are not a computer-made beat at the same speed.
>
> **Or take the voice out:** you get the music of the whole song as an MP3, in the key that fits your voice, and sing over it.

**Website:** https://worship-beats.vercel.app (sign in with Google, then choose an audio or video file)  
**YouTube link instead of a file?** That works [on your own computer](#b-on-your-own-computer-youtube-links-work-here), and from your phone with [a private page](docs/13-your-private-page.md)  
**All guides:** [quick start](docs/01-quick-start.md) · [play it live](docs/02-play-it-live.md) · [music without the voice](docs/10-music-without-the-voice.md) · [how it works](docs/03-how-it-works.md) · [the architecture](docs/14-architecture.md) · [more](#8-guides)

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
| Real recordings tried | 49, live bands and played-back loops. **All 48 with drums gave pads.** The last one is a talk without drums, and the page says so |
| Random parts of these recordings, from 20 seconds on | 300. In 288 there were pads, and in the other 12 there are no drums, or hardly any |
| Loops that run on evenly from the end into the start | **65 of 65** in twelve songs, each one played four times to the beat-finding program |
| How clean the drums are, when they come from a loop | **92 to 100 %** like the true drums, because all repeats are laid on top of each other. One single cut: 75 to 100 % (three tests with a known answer) |
| Music without the voice | what is left of the voice is **30 decibels** softer on average, about 3 % (five tests with a known answer) |
| Music in another key | every note at most 0.02 of a half step off, the same length, the drum hits stay in place |
| Time for a song of 4 minutes 20 | pads: about 2 minutes on the website, longer with slow internet; 18 seconds on a Mac with an M4 chip. Pads and music: about twice as long |
| What the website costs to run | $0 for about 50 songs of five minutes a month (Vercel's free plan). Pads and music count as two, a part of 15 minutes as three |
| A finished song on a slow phone line, 1.2 MB a second | the pads are on the page after half a second, and the first one plays after 1.6 seconds. The whole file needs 10.6 seconds |
| The longest part: 15 minutes of a 698 MB video | pads after 5 minutes on the website. The phone sent only the sound, 20 MB |
| The longest part where your own Mac does the work: 30 minutes | pads after about 2 minutes on a Mac with an M4 chip. Several songs with different speeds in it? The longest one gives the pads, and the page shows where the others begin |
| Automatic tests | 100 for the beat engine, the voice and the helper, more than 200 for the website, 3 for the assistant's scripts |
| **Not tested** | How it sounds, the import into Remixlive, and a real iPhone. No program here can listen or open the app: that part is yours |

<p align="center">
  <img src="docs/images/finished-pads.jpg" width="100%" alt="The website after a song is finished: a picture and the name of the song, three columns of numbered pads, blue for beats and yellow for fillers, a table that says which pad to play when, and the button Download .rmxl.">
</p>
<p align="center"><em>A finished song on the website. You can play the pads there before you save the file.</em></p>

---

## 1. How to use it

There are three ways. **New here? Take way A.** The [small guide (PDF, 8 pages)](https://worship-beats.vercel.app/guide.pdf) shows one song from start to finish. You can send it to your team.

**No drummer in your church?** [Drums on Sunday, without a drummer (PDF, 8 pages)](https://worship-beats.vercel.app/introduction.pdf) explains the idea with an example: what a small church needs, what it costs, and one week of practice until the first Sunday.

| Way | What you give it | Best for |
| --- | --- | --- |
| **[A. The website](#a-on-the-website-nothing-to-install)** | a file | trying it out, one song, also from a phone |
| **[B. Your own computer](#b-on-your-own-computer-youtube-links-work-here)** | a YouTube link or a file | many songs, long services, songs that must not leave your computer |
| **[C. An AI assistant](#c-with-an-ai-assistant)** | a link and what you want, in your own words | several songs without a break, special wishes, corrections by ear |

### A. On the website: nothing to install

1. Open **https://worship-beats.vercel.app** on a computer or a phone, and **sign in with Google**. After that you can choose a song.
2. **Choose a tab:** **Beats** makes the drum pads. **Without voice** makes the music to sing with.
3. **Choose the song:** an audio or video file, up to 900 MB. From a big video your phone sends only the sound, about 20 MB, so mobile data is enough.
4. **Choose the part:** type the start and the end, or press **Set to …** while it plays. Only the numbers are needed: `2940` becomes `29:40`. The whole song works best, up to 15 minutes.
   An empty end means: until the song is over.
5. Press the blue button. Stay on the page until your song is sent. After that you can use other apps. A song of five minutes is ready in about two minutes.
6. **The pads:** tap them and listen. If the count feels wrong, open **Does the beat feel wrong?** and correct it there. Then press **Download .rmxl**,
   or **Send to Remixlive** on an iPhone or iPad.
7. **The music:** listen, find your key with **Transpose − +**, and press **Download .mp3**.
8. **Something is still wrong?** Press **Report it** below the pads or the music. The maker of the site can then hear what went wrong. [What happens with a report](#when-it-gets-a-song-wrong)

**Another name?** Press the pencil next to the name of the finished song. The new name goes into the file too.

You want both from the same song? When the first is ready, press **Take the voice out too** or **Make the beats too**. Your song is still chosen.

Every Google account gets two songs free: one with beats, and one without the voice.

![Three phone screens. One: sign in with Google first. Two: the tabs Beats and Without voice, with the chosen song below them. Three: the finished music with the Transpose buttons at minus two half steps](docs/images/voice-and-key.jpg)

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

The first start installs everything. That takes about ten minutes (700 MB to download, 2 GB on the disk), and then the page opens in your browser.
After that, a double-click on **Launch.command** is enough.

It is the same page as the website, with three differences: you can paste a **YouTube link**, there is no sign-in and nothing is counted, and
your songs stay on your computer. Use it for your own videos and for recordings you have permission to use.

Every step with explanations: [quick start](docs/01-quick-start.md).

**From your phone, too.** If you run your own copy of the website, it has a private page for you and the people you name. You paste a link or choose a file on the phone,
your Mac at home makes the song, and you open the pads on the phone. No rented server is used, so there is no limit.

```mermaid
flowchart LR
  P["Your phone<br/>a link or a file"] --> W["The private page<br/>keeps the order"]
  M["Your Mac at home<br/>makes the song"] -- "asks: is there<br/>a song for me?" --> W
  W -- "the finished pads" --> P
```

Your Mac only asks, so nobody can reach it from the internet. How to set it up: [your private page](docs/13-your-private-page.md).

### C. With an AI assistant

The folder [`skills/`](skills) holds instructions for **Claude Code** and **Codex**. They contain every mistake that was made on real songs,
and the test that finds it. The assistant reads them first and then does the whole job.

| Skill | What it does |
| --- | --- |
| [`worship-beat-field-notes`](skills/worship-beat-field-notes/SKILL.md) | The whole way from a link to a pack, with two scripts: `wb.py` for a live drummer and `loops.py` for played-back loops |
| [`extract-worship-beat-loops`](skills/extract-worship-beat-loops/SKILL.md) | What makes a pack good: the opening, the fillers, the layout |
| [`remove-voice-track`](skills/remove-voice-track/SKILL.md) | The whole song without the voice, to sing along, also in another key. Slower than the website, and it leaves the drum hits as they are |

You can ask like this:

> Get the beat of this song for Remixlive: `https://www.youtube.com/watch?v=VIDEO_ID`, from 1:55:45 to 1:59:05.
> It has an opening, three verses and an ending.

> These are five songs without a break. Song 1 is from 2:33:42 to 2:35:50, song 2 is from … Most of them use the same beat. Make one pack.

> In pad 09 the chorus starts in the middle of the loop. Fix that pad and leave the others as they are.

How to set it up: [quick start, part C](docs/01-quick-start.md#c-an-ai-assistant).

---

## 2. What you get

### The drum pads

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

### The music without the voice

One **MP3** of the part you chose, in the best quality an MP3 can have. The singer is out, the band stays.

<p align="center">
  <img src="docs/images/voice-out.svg" width="860" alt="The whole song, minus only the voice, gives the music without the voice. On your phone the music then moves up or down.">
</p>

- **Your key:** tap **−** or **+** under *Transpose*, up to six half steps each way. Your phone makes the new version in seconds, and the speed stays the same.
- **Backing singers go out too,** and a little of the voice can stay in. Listen to it once before the service.
- **The drums are in it already.** So play the MP3 **or** the pads, not both at the same time.

All about it, with the reasons and the numbers: [music without the voice](docs/10-music-without-the-voice.md).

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
  F -- "drum pads" --> L["<b>2 · Beat This!</b> hears where the beats and the bar lines are"]
  L --> S["<b>3 · separate.py</b> takes the drums out, with Demucs"]
  S --> G["<b>4 · grid.py</b> finds the exact speed, beat 1 and jumps in the song"]
  G --> Q["<b>5 · repeats.py</b> finds the bars that come back exactly"]
  Q --> P["<b>6 · pads.py</b> picks beats that repeat well, real fillers and the ending,<br/>and puts them into three columns"]
  P --> C["<b>7 · cut.py</b> cuts them to the exact length, and lays all repeats of a bar<br/>on top of each other: the drums stay, the voice fades"]
  C --> K["<b>8 · pack.py</b> writes the .rmxl file, opens it again and checks it"]
  K --> Y["You listen on the page"]
  Y -- "the count feels wrong" --> G
  Y -- "good" --> R["Remixlive on your phone"]
  F -- "music without the voice" --> V["<b>9 · track.py</b> song minus voice, as an MP3.<br/>Demucs finds the voice"]
  V --> T["<b>transpose.ts</b> moves it to your key, on your own phone"]
  T --> M["Sing over it"]
```

Three of the steps use small neural networks that were trained to hear: **Beat This!** finds beats, one model of **Demucs** takes the drums out and another
one the voice. On your own Mac you can add [a better one for the voice](docs/10-music-without-the-voice.md#two-models-for-the-voice).
Everything else is normal code with fixed rules, so the same song on the same computer always gives the same pads. There is no chat AI in it and no paid service.

**Why the drums are clean.** In many songs the drums come from a loop, so the same bar comes back exactly, each time with another line of the song above it. The engine finds these bars and
lays them on top of each other. It is like twenty photos of the same street: the street stays, and the people who walked by disappear. A live drummer never plays the same bar twice. Then the
engine takes the best single bar instead.

**Where it runs.** On the website, every song gets its own rented server. It is started for this one song and deleted after 25 minutes at the
latest. A copy of the finished files waits a little longer, one to two days, so a phone that was in another app still gets them.
Another key is made on your own phone or computer. If you install the program at home, everything runs there. Both use the same code in [`backend/app`](backend/app).

More: [the architecture, and how to explain it](docs/14-architecture.md) · [how it works](docs/03-how-it-works.md) · [the rented servers](docs/11-the-servers.md) · [the website behind the scenes](docs/06-the-website.md).

### When it gets a song wrong

No program hears every song right. So every visitor can report a song, and each report becomes a test for the engine.

```mermaid
flowchart LR
  V["A visitor presses<br/><b>Report it</b>"] --> L["You hear the song<br/>and its beat<br/>on <b>/reports</b>"]
  L --> R["You change<br/>a rule in<br/><b>backend/app</b>"]
  R --> T["<b>try_reports.py</b><br/>tries all reported<br/>songs again"]
  T -- "one got worse" --> R
  T -- "all fine" --> P["Publish"]
```

**The engine does not learn by itself.** A person listens, finds the reason and changes a rule. Then the script tries all reported songs again. So you see at once
whether the change helps this song, and whether it spoils another one. On [the private page](docs/13-your-private-page.md#another-name-and-older-versions) the repaired song then becomes version 2, and version 1 stays.
All about it: [when a beat is wrong](docs/12-when-a-beat-is-wrong.md).

## 5. What it can and cannot do

**It works well with** songs that have steady drums: a live drummer, a drum computer or loops, straight (4/4), in three (3/4), swinging (6/8, 12/8) or in seven (7/8), as in many Indian songs.

**Know this first**

- **The drums are never perfectly clean.** They are taken out of a finished recording, so a little voice or keyboard stays in. It is least when the drums come from a loop, and more with a live drummer.
- **Choose the whole song.** The more often a beat comes back, the cleaner it gets.
- **The voice never goes out completely** either, and backing singers go out together with the lead singer.
- **A new key sounds best in small steps:** one to three half steps up or down. From four on you hear it.
- **It can count wrong.** Half or double speed, or a beat 1 that is one beat off, happens. The page has buttons for that, and a new version takes half a minute. If that does not help, [report the song](#when-it-gets-a-song-wrong).
- **It cannot hear if a beat is beautiful.** It finds the parts that repeat best. You know which one the church remembers.
- **No drums, no pads.** For a prayer with soft cymbals it says so. The music without the voice works there too. If the drums play but change all the time, you still get pads, and the page asks you to listen to them first.
- **One song at a time.** For songs that run into each other without a break, make them one by one, or take [way C](#c-with-an-ai-assistant).
- **Only Remixlive for now.** Ableton Live comes [next](#next-version-ableton-live).

## 6. Project structure

```text
worship-beat-toolkit/
├── Launch.command          double-click: Worship Beats on your own computer
├── Helper.command          double-click it once: from then on your Mac makes the songs of your private page
├── backend/                the beat engine, in Python
│   ├── app/
│   │   ├── main.py         small web server: one song comes in, one file goes out
│   │   ├── workflow.py     the nine steps in order: start reading here
│   │   ├── fetch.py        1 · get the chosen part of the song
│   │   ├── separate.py     3 and 9 · only the drums, or only the voice
│   │   ├── grid.py         4 · speed, beat 1, jumps
│   │   ├── repeats.py      5 · the bars that come back exactly, laid on top of each other
│   │   ├── pads.py         6 · choose beats and fillers, three columns
│   │   ├── cut.py          7 · exact cuts, one volume
│   │   ├── pack.py         8 · write and check the .rmxl file
│   │   ├── voice.py        3 and 9 · a better model for the voice, if you have a strong computer and its file
│   │   ├── track.py        9 · song minus voice, as an MP3
│   │   ├── helper.py       your Mac asks the private page for songs and makes them
│   │   └── rmxl/           an empty Remixlive project that pack.py fills
│   ├── try_reports.py      today's engine on the songs that visitors reported
│   ├── tests/
│   └── requirements.txt
├── frontend/               the page, in Next.js
│   ├── app/                the page, the private page, the shop, the reports, the invoices, and app/api: eleven server routes
│   ├── components/         the parts of the page: song, pads, music, report, plan, questions
│   ├── lib/                the logic: who may make a song, servers, payment, the sound of a video, another key
│   ├── scripts/            the server image, codes for accounts, the owner's link, the helper's key, and bringing the reports home
│   └── tests/
├── skills/                 instructions and scripts for Claude Code and Codex
├── docs/                   the guides, numbered in reading order
├── .github/workflows/      what GitHub does by itself: the tests, and the installation on Linux and on an Intel Mac
├── docs/introduction/      the introduction for small churches. make.sh prints it as a PDF: dark for the screen, light for paper
├── docs/first-song/        the small guide for new users. make.sh prints it as a PDF
├── scripts/setup.sh        installs everything into this folder
├── scripts/helper.sh       lets a Mac start the helper by itself, or switches it off
└── tests/                  tests for the scripts in skills/
```

## 7. For developers

```bash
bash scripts/setup.sh                                    # once; DEV=1 in front of it also installs the test tools

cd backend  && .venv/bin/python -m pytest -q             # the beat engine, with made-up songs
cd frontend && npm run check && npm test                 # types, and every rule about free songs, sign-in and payment
cd frontend && npm run home                              # the page on http://127.0.0.1:3210
```

### How a change gets online

```mermaid
flowchart LR
  A[A change<br/>on its own branch] --> B[Pull request<br/>on GitHub]
  B --> C[GitHub runs<br/>all tests]
  C --> D{Did the<br/>installation change?}
  D -- yes --> E[Install everything<br/>on Linux and on<br/>an Intel Mac]
  D -- no --> F[Into the<br/>main version]
  E --> F
  F --> G[Publish<br/>on Vercel]
  G --> H[Make one real song<br/>on the website]
```

### Why is there an Intel Mac in the tests?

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

### Where to read more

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
| [06 · The website](docs/06-the-website.md) | you run your own copy: servers, limits, sign-in, selling songs, invoices, settings, going back to an older version |
| [07 · Testing](docs/07-testing.md) | you change the code, or want to know how far to trust it |
| [08 · Troubleshooting](docs/08-troubleshooting.md) | something sounds wrong or does not start |
| [09 · Changing the key](docs/09-changing-the-key.md) | you want to sing the song higher or lower, and know what a key is |
| [10 · Music without the voice](docs/10-music-without-the-voice.md) | you want to sing over the music: how it works, why it is made this way, how good it is |
| [11 · The rented servers](docs/11-the-servers.md) | you want to know where your song is worked on, how long it takes and what it costs |
| [12 · When a beat is wrong](docs/12-when-a-beat-is-wrong.md) | a song came out wrong: what you can do, and how a report makes the engine better |
| [13 · Your private page](docs/13-your-private-page.md) | you run your own copy, and want YouTube links and no limit for you and your family or team |
| [14 · The architecture](docs/14-architecture.md) | you want the whole system on one page, or have to explain it to somebody |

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
| **Key** | The home note of a song. A song in E ends on E. |
| **Half step** | The smallest distance between two keys of a piano. |
| **Transpose** | Move all notes of a song by the same number of half steps. |
| **Server** | A computer on the internet that works for you. Ours is rented for one song. |
| **Helper** | The small program on your Mac that makes the songs of [your private page](docs/13-your-private-page.md). |
| **Pallavi, charanam** | The chorus and the verses of a Telugu song. |
| **Terminal** | The Mac app where you type commands. |
| **Skill** | Instructions that an AI assistant reads before it starts a task. |

## 10. Questions

**Is it free?**
The code is free and open. On your own computer you can make as many songs as you like. On the website every Google account gets two songs free: one with beats, and one without the voice, because every
song costs computing time there. If you run your own copy of the website, you can [sell more songs](docs/06-the-website.md#selling-songs): the
customer pays you by UPI and gets a code and an invoice.

**Why do I have to sign in?**
So that the free songs are shared fairly: two for every Google account, one with beats and one without the voice. The website keeps no name and no e-mail address, only a code that cannot be turned back.
On your own computer there is no sign-in.

**Where does my song go?**
On the website: to [a server that works only for you](docs/11-the-servers.md) and is deleted after 25 minutes at the latest, with your song on it. The finished
files are deleted after two days at the latest. Only if you report a song, the maker of the site gets it, and it is deleted from the site after 60 days. On your own computer: nowhere.

**My video is very big. Does it work?**
Yes, up to 900 MB. The pictures make a video big, and nobody needs them here. Your phone or computer takes out only the sound of the part you chose and sends that:
about 20 MB for 15 minutes. [How that works](docs/06-the-website.md#big-videos).

**The beat is wrong. What can I do?**
First open **Does the beat feel wrong?** and try half or double speed, or another beat 1. Still wrong? Press **Report it**. Nothing is sent before you press that button.

**One pad is too soft. Can I make it louder?**
Yes, in Remixlive. Open the pad there and turn up **GAIN**. It changes only this pad.

**A newer version is worse for me. Can I go back?**
Yes. On the private page every song keeps its last three versions. For the whole website, [here is how](docs/06-the-website.md#go-back-to-an-older-version).

**Can I change the key of the drum pads?**
You do not need to. Drums have no key, so the pads fit every key of the song. Only the music has to move.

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

Worship Beats is an independent project. It is not connected to Remixlive, Mixvibes, Ableton, YouTube or Anthropic.

## About

Worship Beats turns the drums of a song into pads, and takes the voice out of its music, so worship teams can play and sing live.

Created by **Enosh RD**, who had the idea, chose the songs, tried the pads and decided what was good enough.
Most of the code and the guides were written by **Claude**, an AI from Anthropic.
