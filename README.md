# Worship Beat Toolkit

**Take the real drums out of a worship song and play them live from your phone.**

[![Tests](https://github.com/Enoshraju7-prog/worship-beat-toolkit/actions/workflows/tests.yml/badge.svg)](https://github.com/Enoshraju7-prog/worship-beat-toolkit/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Python 3.11 to 3.13](https://img.shields.io/badge/python-3.11%20to%203.13-blue.svg)](pyproject.toml)

Give it a song: a YouTube link or a file from your computer. You get back a **pack** of numbered drum pads:

- **beats** that keep looping while you sing
- **fillers** that play once, at the end of a line
- **one file** that opens them all in the [Remixlive](https://www.mixvibes.com/remixlive) app, already in their places

The drums come from that recording. They are not a computer-made beat at the same speed.

<p align="center">
  <img src="docs/images/pads.svg" width="760" alt="An example pack with three columns of pads. Orange pads are beats that keep looping, blue pads are fillers that play once, and outlined pads are copies of a beat from another column.">
</p>
<p align="center"><em>An example pack. On the phone you see only the numbers. The guide in the pack says what each one is.</em></p>

**Good to know first**

- **It is free.** The app needs no account, no subscription and no paid AI.
- **Your songs stay on your computer.** Nothing is uploaded, and usage statistics are switched off.
- **The program suggests, you decide.** It cannot hear if a beat sounds good. Listen before you use a pack in a service.
- **It is never perfectly clean.** Drums taken out of a finished recording keep a little voice or keyboard.

## Find your way

- **Start here:** [How it works](#how-it-works) · [Words you will see](#words-you-will-see) · [What you need](#what-you-need) · [Choose your way](#choose-your-way)
- **Make a pack:** [A. Use the app](#a-use-the-app) · [B. Ask an AI assistant](#b-ask-an-ai-assistant) · [C. Type commands](#c-type-commands)
- **Use it in church:** [What is in a pack](#what-is-in-a-pack) · [Put it on your phone](#put-it-on-your-phone) · [Play it live](#play-it-live)
- **Go deeper:** [What makes a good pack](#what-makes-a-good-pack) · [How the beat is found](#how-the-beat-is-found) · [When something is wrong](#when-something-is-wrong) · [Questions](#questions)
- **About the project:** [What is tested](#what-is-tested-and-what-is-not) · [Files and guides](#files-and-guides) · [Update or remove it](#update-or-remove-it) · [For developers](#for-developers) · [Rights](#rights)

---

## How it works

<p align="center">
  <img src="docs/images/flow.svg" width="760" alt="Your song. 1: take out the drums. 2: find the speed and beat 1. 3: cut beats and fillers. 4: you listen and correct, and go back to 3 if it is not right yet. 5: make the pack for Remixlive.">
</p>

1. **Take out the drums.** A separation program (Demucs) makes a new file with mostly drums in it. Your original is kept.
2. **Find the speed and beat 1.** The speed decides how long a loop is. Beat 1 decides where it starts. If one of them is wrong, every pad is wrong.
3. **Cut beats and fillers.** Every piece is an exact number of bars long, so it can repeat without a gap.
4. **You listen and correct.** You get listening files. Then you move, rename or delete pads until they feel right.
5. **Make the pack.** You get numbered sound files, a guide, and one file for Remixlive.

## Words you will see

| Word | What it means here |
| --- | --- |
| **Beat** | A piece of drums that repeats until you stop it. The app calls it a *main*. |
| **Filler** | A short drum change, often at the end of a sung line. It plays once. The app calls it a *fill*. |
| **Return** | The first bar after a filler, often with a crash cymbal. |
| **Pad** | A button on the screen. It plays one sound. |
| **Pack** | All the pads of one song, with a guide. |
| **Stem** | One part taken out of a recording, for example only the drums. |
| **BPM** | The speed: beats per minute. |
| **Bar** | A small group of beats, often four: 1, 2, 3, 4. The app calls it a *cycle* and calls its beats *pulses*. |
| **Beat 1** | The first beat of a bar, the one that feels like the start. |
| **Loop / One Shot** | The two ways a pad can play in Remixlive: again and again, or once. |
| **Quantize** | Remixlive waits for the next bar before it changes pads, so every change lands in time. |
| **Pallavi, charanam** | The chorus and the verses of a Telugu song. |
| **Terminal** | The Mac app where you type commands. |
| **Skill** | Instructions that an AI assistant reads before it starts a task. |

## What you need

| You need | Details |
| --- | --- |
| **A computer** | Best is a Mac with an Apple chip (M1 or newer). An Intel Mac with macOS 12 or newer can do it too, but it is much slower. On Linux you install it [by hand](#other-computers); the automatic tests run there, but without the separation step. Windows has not been tried. |
| **Free space** | About 2 GB for the programs. Each song then takes about 50 MB per minute, plus a copy of your original file. |
| **Internet** | To install, for the first separation (it downloads a model of about 84 MB) and for YouTube links. After that, files from your computer work offline. |
| **Remixlive** | On an iPhone or iPad. It is free to download and sells upgrades. Loading your own sounds is one of its advanced features, so check in the app whether you need an upgrade. There is an Android version too, but nobody has tried these packs there. |
| **A song** | A recording that you are allowed to use. |

## Choose your way

There are three ways to make a pack. All of them run on your own computer.

| Way | What you do | Best for |
| --- | --- | --- |
| **[A. The app](#a-use-the-app)** | Click, listen, correct a table. You need nothing else. | One song with a steady beat |
| **[B. An AI assistant](#b-ask-an-ai-assistant)** | Send a link and the times in a chat. You need Claude Code or Codex, with your own account. | A song inside a long service, several songs in a row, drums that are loops |
| **[C. Commands](#c-type-commands)** | Type commands in Terminal. You need a little practice. | Doing the same job many times |

**New here? Take way A.** Ways B and C use the same installation, so nothing is lost if you change later.

---

## A. Use the app

### 1. Install it once

> **Never used Terminal?** Paste one block at a time and wait until it is finished. Text such as `/path/to/song.m4a` stands for your own file. You can drag a file from Finder into Terminal and its path appears.

1. Open **Terminal**: press Command + Space, type `Terminal`, press Return.
2. See which chip your Mac has: click the Apple menu at the top left, then **About This Mac**.
   - **Apple M1, M2 or another M number:** first install [Homebrew](https://brew.sh/). It installs programs from Terminal. Copy the one line on its page into Terminal. At the end it shows a few more lines under *Next steps*: run those too.
   - **Intel:** you do not need Homebrew. Go on with step 3.
3. Copy these lines, paste them into Terminal, press Return:

```bash
git clone https://github.com/Enoshraju7-prog/worship-beat-toolkit.git
cd worship-beat-toolkit
bash scripts/setup_mac.sh
```

This takes several minutes. It is done when you see `Ready.` If a window offers to install the **command line developer tools**, agree, wait until they are installed, and paste the lines again.

On a Mac with an Apple chip, Homebrew installs Python and FFmpeg. Everything else goes into the new `worship-beat-toolkit` folder, also the parts that YouTube links need. On an Intel Mac, Python and FFmpeg go into that folder too. Keep the folder in one place.

### 2. Open it

Double-click **Launch.command** in the folder, or type:

```bash
.venv/bin/worship-beats app
```

**The first time, Terminal asks for an e-mail address. You do not have to give one: press Return.** Nothing else happens until you do. The text that follows talks about usage statistics; this app switches them off.

Then a page opens in your browser. Its address, `http://127.0.0.1:8501`, is your own computer and not a website. Keep Terminal open while you work. To stop, press Control + C in Terminal.

### 3. Look around with a test song (optional)

This makes a small project from computer-made clicks, so you can try every button before you use a real song:

```bash
.venv/bin/python scripts/make_demo_project.py --out jobs/software-demo
.venv/bin/worship-beats review jobs/software-demo/project.json
```

It only tests the program. It is not a beat for church.

### 4. Give it your song

Open **Prepare a new song** and fill in:

| Field | What to put in |
| --- | --- |
| **YouTube link or local media path** | The link, or where the file is on your computer. The upload box below it takes files up to 200 MB. From a long video, the whole sound is downloaded first and then cut. |
| **New/resumable job folder** | A new name for every song, for example `jobs/my-song`. |
| **Start** and **End** | Only the part you want, for example `17:25` and `30:32`. Leave End empty to go to the end. |
| **Starting BPM** | Leave `0` and the program suggests a speed. Fill it in if you know it. |
| **Sampler pulses per cycle** | The beats in one bar. Leave `4`. Try `3` or `6` if the song sways like a waltz. |
| **Output audio** | `drums` |
| **Separation quality/time** | `1 shift — standard` |

<p align="center">
  <img src="docs/images/app-prepare.png" width="520" alt="The form Prepare a new song, filled in with a YouTube link, a job folder, and the start and end time.">
</p>

Press **Prepare draft** and wait. On a Mac with an M4 chip, 75 seconds of a song took one minute. Older computers need longer: two Intel Macs needed about five minutes for one minute of sound. Terminal shows how far it is.

You get a first version with up to seven pads:

| Pad | What it should be |
| --- | --- |
| 01 | The opening of the song |
| 02 | The main beat |
| 03 | The main beat, longer, with its natural small changes |
| 04 | The beat just before a filler |
| 05 | The filler alone |
| 06 | The same filler with the bar after it |
| 07 | The beat that follows |

These are guesses. If the program finds no clear filler, you get only the first three.

### 5. Listen and correct

This step makes the difference between a pack that works and one that does not.

1. Play the original and the separated drums. Is a lot of voice or keyboard left?
2. Clap along and compare with **Project BPM**. The suggestion can be half or double: in one test it was 69 for a song at 138.
3. Press **Build listening previews / draft pack**.
4. Play the listening files, then play single pads on repeat.
5. Correct the table of pads, press **Save edits**, build the previews again, listen again.

<p align="center">
  <img src="docs/images/app-pads.png" width="820" alt="The table of pads with the columns number, label, section, role, mode, source_start, source_cycle_seconds and cycles, and below it the placement table with three columns.">
</p>
<p align="center"><em>The table of pads and the placement table, here with the test song from step 3.</em></p>

| Listen for this | If it is wrong |
| --- | --- |
| Does the pad start on beat 1? | Change `source_start`, the second where the cut begins. If all pads are off by the same amount, use **Shift all existing pad starts by seconds**. It moves them once, when you save or approve, and goes back to `0`. |
| Does the end run into the start without a jump? | Check the speed first, then `source_cycle_seconds`, the length of one bar in the recording. |
| Is the filler really a filler? | Move it to the right bar, or delete it. |
| Is there too much voice in it? | Move the pad to a place where nobody sings. |
| Do beat, filler and next beat flow? | Take all three from neighbouring bars of the song. |

The other columns of the table: `label` and `section` are names for you. `mode` is `Loop` for beats and `One Shot` for fillers. `cycles` is the number of bars, whole numbers only. The placement table says which pad sits where, and `0` is an empty place.

> **Two traps**
>
> - **Wrong speed?** Do not repair it with **Project BPM**. That field makes the drums play faster or slower. Prepare the song again in a new job folder and fill in the right **Starting BPM**.
> - **Deleted a pad?** Also take its number out of the placement table and out of the lists below it (routes, pairs, demos). Until then the app says `Layout must contain every selected pad` or `Invalid … reference`.

### 6. Finish the pack

1. Tick the box that says you listened, and write a short note.
2. Press **Approve selection and export final pack**.
3. Download the `.rmxl` file with the button, or find everything in `jobs/my-song/exports/`.

If you change something later, the app asks you to listen and approve again. Old packs are never overwritten.

**Several songs?** Every song has its own pads, pack and approval. Press **Save edits** before you open another song, because changes that are not saved are lost. To open an earlier song again, put the path of its `project.json` into the box on the left.

Next: [put it on your phone](#put-it-on-your-phone).

### Other computers

The setup script is for Macs. On another computer you need Python 3.11, 3.12 or 3.13, FFmpeg and libsndfile. Then:

```bash
git clone https://github.com/Enoshraju7-prog/worship-beat-toolkit.git
cd worship-beat-toolkit
python3.13 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install '.[app,separation,dev]'
.venv/bin/worship-beats doctor
```

`doctor` tells you what is missing. To get exactly the versions that were tested on an Apple chip Mac, add `-c requirements/macos-arm64-py313.txt` to the long install line. For an Intel Mac it is `-c requirements/macos-intel-py311.txt` with Python 3.11. There you need the list, because newer versions of some parts do not run on Intel Macs. Do not mix the two.

---

## B. Ask an AI assistant

This repository also holds three **skills** for Claude Code and Codex: two for beats, and one that [takes the voice out of a song](skills/remove-voice-track/SKILL.md). They contain every mistake that was made on real songs, and the test that finds it. The assistant reads them first and then does the whole job: from the link to the pack.

The audio is processed on your computer. The assistant only reads the numbers that the scripts print.

### 1. Set it up once

First [install the toolkit](#1-install-it-once). Then run this inside the `worship-beat-toolkit` folder:

```bash
mkdir -p ~/.cache/worship-beat
ln -s "$PWD/.venv" ~/.cache/worship-beat/venv
```

Then the lines for your assistant. For **Claude Code**:

```bash
mkdir -p ~/.claude/skills
ln -s "$PWD"/skills/* ~/.claude/skills/
```

For **Codex**:

```bash
mkdir -p ~/.codex/skills
ln -s "$PWD"/skills/* ~/.codex/skills/
```

These are links to the folder, so do not move it. When you update the toolkit, the skills are updated too.

### 2. Ask for a beat

Copy one of these and change it.

**One song**

> Get the beat of this song for Remixlive: `https://www.youtube.com/watch?v=VIDEO_ID`, from 1:55:45 to 1:59:05. It has an opening, three verses and an ending.

**Several songs in a row**

> These are five songs without a break, from 2:33:42 to 2:47:55. Song 1 is from 2:33:42 to 2:35:50, song 2 is from … Most of them use the same beat. Make one pack.

**A correction**

> In pad 09 the chorus starts in the middle of the loop. Fix that pad and leave the others as they are.

Exact times help the most. After that: the names of the songs, and their parts in the right order. When something sounds wrong, say the **pad number** and **what you hear**.

### 3. What you get

A folder with the pack, and a table that tells you what to tap. This one is from a real pack, *Dhootha Paata Paadudi*. **Bold** pads are beats and keep looping, the others play once:

| Part of the song | Tap |
| --- | --- |
| Start | 01 → **02** |
| Charanam 1 | **03**, at the end of a line 04 → **05** |
| Interlude | **06** |
| Charanam 2 | **07** → **08** |
| Interlude | 09 → **10** |
| Charanam 3 | **11** → 12 → **13** → **14** |
| Ending | 15 |

The assistant cannot listen either. Play the listening files yourself before you trust a pack.

---

## C. Type commands

The app and the `worship-beats` command use the same engine. Run this once in every new Terminal window, inside the folder:

```bash
source .venv/bin/activate
```

From song to pack:

```bash
worship-beats prepare '/path/to/song.m4a' --job jobs/my-song     # first version
worship-beats review jobs/my-song/project.json                   # listen and correct in the app
worship-beats export jobs/my-song/project.json --draft           # a pack to try out
worship-beats review jobs/my-song/project.json --approve --note 'I listened to every loop.'
worship-beats export jobs/my-song/project.json                   # the final pack
```

A YouTube link works in the place of the file. Put it in quotes too.

| You want | Add this to `prepare` |
| --- | --- |
| Only a part of a long recording | `--start 17:25 --end 30:32` (both count from the start of the recording) |
| To give the speed yourself | `--bpm 97` |
| A song that counts in 6 | `--pulses 6` |
| The music without the voice | `--mode instrumental` |
| To use a drums-only file you already have | `--already-drums` |
| A slower separation that is sometimes cleaner | `--shifts 2` |

| Other commands | What they do |
| --- | --- |
| `worship-beats app` | Opens the app |
| `worship-beats doctor` | Checks the installation |
| `worship-beats validate FOLDER` | Checks a finished pack again |

Every command and option: [docs/commands.md](docs/commands.md).

### Two extra scripts

These came out of real packs. The AI assistant uses them, and you can too.

| Script | What it is for | Steps |
| --- | --- | --- |
| [`wb.py`](skills/worship-beat-field-notes/scripts/wb.py) | A live drummer. Its last two steps check and pack any set of pads. | `grid` → `map` → `cut` → `check` → `pack` |
| [`loops.py`](skills/worship-beat-field-notes/scripts/loops.py) | Drums that are played-back loops. It puts all repeats of a beat on top of each other, so the voice washes out. | `repeat` → `solve` → `pads` → `proof` |

To find out which one a song needs, give `loops.py` the separated drums and the speed:

```bash
python skills/worship-beat-field-notes/scripts/loops.py repeat jobs/my-song/stems/drums.wav --bpm 138
```

How to go on: [guide for a live drummer](skills/worship-beat-field-notes/README.md) · [guide for loops](skills/worship-beat-field-notes/references/played-loops.md).

---

## What is in a pack

- `WORSHIP_BEATS.rmxl`: **open this one in Remixlive.** All pads are already in their places. In way B it has the name of the song.
- `START_HERE.txt`: the guide. What every pad is, where it sits, and what to play after what.
- `LISTEN_FIRST_DO_NOT_IMPORT/`: listening files. A beat repeated, a beat with its filler. For your ears, not for the phone.
- `01.wav`, `02.wav`, …: the pads as normal sound files, for another app or if the `.rmxl` does not open. In way B they are in `REMIXLIVE_PADS/`.
- A `.zip` file: the same sound files in one piece, easy to send.
- `manifest.json`: exact lengths, speed, and the place in the recording each pad comes from.
- `validation.json` and `project_export.json`, way A only: the result of the file checks, and a copy of your settings.
- `_SOURCE_KEEP/`, way B only: the full drum track, so one pad can be cut again later. Not for the phone.

## Put it on your phone

1. Send the `.rmxl` file to your iPhone or iPad, for example with AirDrop or iCloud Drive.
2. Open the file with Remixlive.
3. Check that the pads are in their places and that the speed (BPM) is the one in the guide.
4. Leave the other settings as they are. For normal playing, **Multiple Mode** and **Repeat** are off.
5. Play every beat twice in a row and every change once. Do this on the phone that you use in the service.

**If the file does not open:** unpack the `.zip` file and load `01.wav`, `02.wav`, … into Remixlive yourself. Set the BPM from the guide, beats to **Loop** and fillers to **One Shot**. Leave out the folder `LISTEN_FIRST_DO_NOT_IMPORT`.

## Play it live

**The rules**

1. **One beat at a time.** Two full beats together sound like two drummers.
2. **Same column: the new pad replaces the old one. Other column: both play.** Before you go to another column, stop the old one.
3. **A filler does not bring the beat back.** Tap the next beat while the filler is still playing.
4. **Tap a little early.** Remixlive waits for the next bar and changes in time.
5. **Fillers belong at the end of a part**, not after every line.

**An example**, with the pack from the [picture at the top](#worship-beat-toolkit):

| In the song | Tap | What you hear |
| --- | --- | --- |
| Intro | 01 | The soft beat starts and keeps looping. |
| End of the intro | 02, then 03 while 02 plays | The filler plays once. The verse beat takes over. |
| Verse | nothing | 03 keeps looping, as long as you sing. |
| Last line of the verse | 04, then 05 in the same column | The filler leads into the chorus beat. |
| Next verse | 03 | Back to the verse beat, without leaving the column. |
| Last part | stop column 1, then 09 | The light beat of the last part. |
| Building up | 10, then 11 | Filler, then the big beat. |
| The end | 12 | The ending plays once and stops. |

---

## What makes a good pack

These rules come from packs that did not work at first.

- **Beats and fillers are on separate pads.** You decide on stage when the filler comes.
- **Every pad starts on beat 1** and is an exact number of bars long.
- **No change of part inside a loop.** A chorus must not start in the middle of a verse beat.
- **Beat, filler and next beat come from the same place in the song.** The same speed alone is not enough: the drums can sound different two minutes later.
- **One volume for the whole pack.** A soft verse stays softer than the chorus.
- **Columns follow the song from top to bottom,** and the next beat you need is in the same column.
- **Pads are named only by number,** because Remixlive shows the file name on the pad.
- **Every pad is shorter than 20 seconds.**
- **No invented drums.** If the recording has no drum roll, the pack has none.

More about this: [docs/extraction-rules.md](docs/extraction-rules.md).

## How the beat is found

| Step | What happens |
| --- | --- |
| 1. Get the part | Take only the minutes you asked for. |
| 2. Separate | Split the drums from voice and instruments. |
| 3. Speed | Measure the exact speed and compare it with half and double. |
| 4. Beat 1 | Look at kick and snare beat by beat, in every part of the song. |
| 5. Live or loops? | Does a bar come back *exactly*, or only nearly? |
| 6. Beats | Loops: put all repeats on top of each other. Live: cut the best bars. |
| 7. Fillers | Find what the recording really has: a roll, a stop, a pickup, an ending. |
| 8. Layout | Put the pads in the order of the song. |
| 9. Check and pack | Test every length, start and edge. Then make the `.rmxl` file. |
| 10. Listen | Only a person can say if it sounds good. |

Way B does all ten steps. The app does the same without step 5, and it leaves more of steps 4, 7 and 8 to you.

**Why step 5 matters.** Many worship bands play their drums from a laptop or a sampler. Then the same recording comes back dozens of times, each time with other singing on top. Put all repeats on top of each other and the drums stay, while the voice washes out. Of eight recordings that were tested, five were made this way.

**What goes wrong, and how it is found**

| What goes wrong | The test | A real case |
| --- | --- | --- |
| The speed is read as double or half | Where does the kick pattern come back? | The program said 146, the song was 73 |
| The song sways in threes but is cut in twos | Try both ways to divide a beat | Threes won clearly: +0.38 against −0.11 |
| Beat 1 is in the wrong place | Where do the parts change, and where is the kick strongest? | The first test was nearly a tie. The kick decided. |
| Cutting stretches the sound a little | Move start and end together, never one alone | Moving them separately made a false stretch of 1.2 % |
| A loop from bars where the drummer improvises | Does the whole block come back later? | It did not, so no pad was made there |
| A pad starts with a gap | How long until the first hit? | One pad was silent for 1.3 seconds |
| Loops are cut like a live drummer | How often does a bar come back exactly? | Loops: 4 to 40 times. No loops: 0 to 2. |

The whole story in plain words, with what each song taught: **[docs/process-flow.md](docs/process-flow.md)**. All rules with their numbers: [the field notes](skills/worship-beat-field-notes/SKILL.md).

## When something is wrong

| What you hear or see | Why, and what to do |
| --- | --- |
| Two drummers at once | Two columns are playing. Stop the old column. Keep a beat and its filler in one column. |
| Silence after a filler | Fillers play once. Tap the next beat while the filler is playing. |
| A pad starts in the middle of a bar | Beat 1 is wrong. Move the start of the pad, or shift all pads. |
| A stumble at every repeat | The loop is a little too long or too short. Check the speed, then the length of one bar. |
| Everything feels twice as fast or slow | The speed is double or half. Prepare the song again in a new job folder, with the right **Starting BPM**. |
| Voice or keyboard in a beat | No separation is perfect. Take bars where nobody sings. If the drums are loops, use `loops.py`. |
| A pad sounds different in Remixlive | A setting was changed. Compare it with the listening file. Check BPM, Loop and One Shot, pitch. |
| `HTTP Error 403`, or YouTube refuses the sound | YouTube sometimes refuses for a while. Prepare the song again later, the same job folder is fine. Still there? [Update the toolkit](#update-or-remove-it). Last step, the newest downloader: `.venv/bin/python -m pip install -U 'yt-dlp[default,deno]'` |
| Another YouTube error | Some videos ask for a sign-in. Use a file that you are allowed to use. The app does not take cookies from your browser. |
| The app does not open the first time | Terminal waits for an e-mail address. Press Return. You do not have to give one. |
| `Project already exists` | This job folder is taken. Open its `project.json`, or choose a new name. |
| `command not found: worship-beats` | Terminal does not know the folder. Run `source .venv/bin/activate` inside the toolkit folder. |
| Launch.command closes at once | There is an error you cannot see. Run `bash Launch.command` in Terminal and read the message. |

Many more: [docs/troubleshooting.md](docs/troubleshooting.md).

## Questions

**Does it work with every song?**<br>
It needs drums that you can hear and a steady speed: at least eight seconds, and at least six bars. A free intro without a beat cannot be looped.

**How long does it take?**<br>
On a Mac with an M4 chip, 75 seconds of a song took one minute. Two Intel Macs needed about five minutes for one minute of sound. Plan more time than that for listening and correcting.

**Can it make drums for a song that has none?**<br>
No. It only takes out what is there.

**Does it know where the verse and the chorus are?**<br>
The app does not. You give the parts their names. An AI assistant uses the times and names that you send, and the subtitles of the video if there are any.

**Why do I still hear a little voice?**<br>
Separation is an estimate. Try another place in the song. If the drums are loops, `loops.py` can wash out most of it.

**Can I keep the music and take out only the voice?**<br>
Yes, with `--mode instrumental`, or `instrumental` under **Output audio**. All instruments stay together, so you cannot take out only the keyboard. Such pads have chords in them: two pads with the same speed do not always fit together.<br>
Do you want the **whole song** without the voice, to sing along, maybe in another key? That is [Take the voice out of a song](skills/remove-voice-track/SKILL.md).

**Can I play the beat faster or slower than the recording?**<br>
Yes. Change **Project BPM** before you export, for example from 90 to 92. The drums keep their pitch.

**Can I change the key of a song?**<br>
Not with this tool. [docs/transposition.md](docs/transposition.md) explains how it works and how to do it with FFmpeg.

**Can I use another app than Remixlive?**<br>
Yes. The numbered files are normal WAV files (44.1 kHz, 16 bit, stereo) and work in any sampler. The `.rmxl` file is only for Remixlive.

**Can I change a pack next week?**<br>
Yes. Keep the job folder (way A) or `_SOURCE_KEEP` (way B). Then nothing has to be separated again.

**May I share my packs?**<br>
Only if you may share the recording they come from. The code is free, the songs belong to their owners.

**Is this made by Mixvibes, the makers of Remixlive?**<br>
No. It is an independent project.

---

## What is tested, and what is not

| What | Status |
| --- | --- |
| The program, on every change | Automatic tests on Linux with Python 3.11 and 3.13, with computer-made drums. See the badge at the top. When the setup changes, an Intel Mac at GitHub installs it and runs the tests too. |
| Mac with an Apple chip | This page was followed in a fresh copy on 26 December 2026: installation, a real song from a file, a YouTube link, approval, the pack and the file checks. Homebrew, Python and FFmpeg were already on that Mac. |
| Mac with an Intel chip | On 26 December 2026 two Intel Macs at GitHub (macOS 15 and 26) ran the setup script, all tests, a test pack and a real separation. The app in the browser and a YouTube link were tried with the same Intel programs, but on a Mac with an Apple chip. Nobody has worked with it on an Intel Mac at home yet. |
| Windows | Not tried. |
| Packs with real songs | Way B made five packs with nine Christmas songs. |
| Does a pack sound good? | No program can test this. Listen to it. |
| Does it work in your Remixlive? | The file is checked inside and out, but Remixlive is never opened by the tests. The format was learned from an empty project saved by Remixlive 8.7.0. Try every pack on your own phone. |

Dates, versions and results: [docs/verification.md](docs/verification.md).

## Files and guides

```text
worship-beat-toolkit/
├── Launch.command      double-click to open the app
├── scripts/            the Mac setup, and a test project without a song
├── src/worship_beats/  the program behind the app and the commands
├── skills/             what an AI assistant reads and uses
│   ├── extract-worship-beat-loops/   what a good pack is
│   ├── worship-beat-field-notes/     how not to get it wrong, with wb.py and loops.py
│   └── remove-voice-track/           the whole song without the voice, to sing along, with track.py
├── docs/               longer guides
├── examples/           what a project file looks like
├── requirements/       the exact versions that were tested
├── tests/              automatic tests
└── jobs/               your songs, made on your computer and never sent to GitHub
```

Every song has its own folder in `jobs/`:

```text
jobs/my-song/
├── source/         your original, and the part you chose
├── stems/          the separated drums
├── project.json    your pads, places and names
├── analysis.json   what was measured
├── cache/          working files
└── exports/        your packs, one folder for each export
```

Move or copy the **whole** job folder, because the files belong together.

| Guide | Read it when |
| --- | --- |
| [Process flow](docs/process-flow.md) | you want the whole story from link to pads, in plain words |
| [Picture-by-picture architecture](docs/architecture.md) | you want to see how a song moves through the program |
| [Take the voice out of a song](skills/remove-voice-track/SKILL.md) | you want to sing along with the whole song, also in another key |
| [Musical rules](docs/extraction-rules.md) | you want to know what makes a cut feel right |
| [All commands](docs/commands.md) | you need an option |
| [Troubleshooting](docs/troubleshooting.md) | something sounds or looks wrong |
| [What was tested](docs/verification.md) | you want proof |
| [Changing the key](docs/transposition.md) | you want to move a song up or down |
| [Field notes](skills/worship-beat-field-notes/README.md) | you use `wb.py`, or teach an AI assistant |
| [Played-back loops](skills/worship-beat-field-notes/references/played-loops.md) | the drums of your song are loops |
| [Example project](examples/README.md) | you want to try the software without a song |

## Update or remove it

**Update**

```bash
cd worship-beat-toolkit
git pull --ff-only
bash scripts/setup_mac.sh
```

**Remove**

1. Move the songs you want to keep out of `jobs/`.
2. Delete the `worship-beat-toolkit` folder.
3. Delete the separation model in `~/.cache/worship-beats`.
4. If you set up way B, delete the links in `~/.claude/skills`, `~/.codex/skills` and `~/.cache/worship-beat`.

## For developers

The app and the command line share one engine. There is no hidden online service behind it.

| File in `src/worship_beats/` | Its job |
| --- | --- |
| `cli.py`, `app.py` | The two front ends |
| `pipeline.py` | Runs the preparation from start to end |
| `audio.py` | Download, keep the original, decode |
| `youtube.py` | What a YouTube link needs, and why a download failed |
| `separation.py` | Demucs with one fixed model, checked before it is loaded |
| `analysis.py` | Speed, beat 1, repeating parts, first suggestions |
| `project.py` | The project file, its rules, your approval |
| `render.py` | Exact cuts, one volume, short fades, the guide |
| `remixlive.py` | The `.rmxl` file |
| `validate.py` | Checks on a finished pack |

Run the tests:

```bash
source .venv/bin/activate
python -m pip install '.[app,separation,dev]'
pytest -q
python -m build
```

The program is installed as a copy. Run the `pip` line again after you change the code. How the parts fit together, and every field of a project file: [docs/architecture.md](docs/architecture.md).

**Found a mistake, or have an idea?** Open an [issue](https://github.com/Enoshraju7-prog/worship-beat-toolkit/issues). Send your system, the output of `worship-beats doctor` and the error text. Leave out songs, private links and folder names from your computer.

**Never add** songs, separated drums, packs, lyrics, models or cookies to this repository.

## Rights

The code and the guides are free to use under the [MIT licence](LICENSE). Demucs, FFmpeg and the other programs have their own licences, listed in the [third-party notices](THIRD_PARTY_NOTICES.md).

Songs, performances and lyrics belong to their owners. A drum track or a pack made from a song does not become free because this tool made it. Use recordings that you have permission to use.

Remixlive is a product and trademark of Mixvibes. This project is not connected with them.
