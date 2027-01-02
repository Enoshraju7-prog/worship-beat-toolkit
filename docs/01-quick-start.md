# Quick start

Three ways lead to the same kind of pack. Start with the website. Move to your own computer when you want YouTube links or many songs.

- [A. The website](#a-the-website)
- [B. Your own Mac](#b-your-own-mac)
- [C. An AI assistant](#c-an-ai-assistant)

---

## A. The website

Open **https://worship-beats.vercel.app**. A phone works too.

| Step | What to do | Good to know |
| --- | --- | --- |
| Sign in | Press **Sign in with Google** and choose your account. | Only then you can choose a song. The website keeps no name and no e-mail address. |
| 1. Choose the song | Pick an audio or video file: MP3, M4A, WAV, MP4, MOV and so on, up to 900 MB. | The better the recording, the cleaner the drums. From a big video only the sound is sent, about 20 MB for 15 minutes. |
| 2. Choose the part | Type the start and the end, or press **Set to …** while the song plays. Only the numbers are needed: `2940` becomes `29:40`, and `15545` becomes `1:55:45`. | 20 seconds to 15 minutes. Take the whole song: then there are more bars to choose from. An empty end means: until the song is over. |
| 3. Choose a tab | **Beats** for the drum pads, **Without voice** for the music to sing with. | You want both? Make one first, then press **Take the voice out too**. Your song is still chosen. |
| 4. Give it a name | It becomes the name of the project in Remixlive and of the MP3. | The speed is added on its own: `My Song 90`. Another name later? Press the pencil next to it. The new name goes into the file too. |
| 5. Make it | Press the button and stay on the page until it says that your song is sent. Then you can use other apps. It is ready in about two minutes. | Page closed? Open it again on the same device within a day. It goes on where it was. |
| 6. Listen | Tap the pads. **Hear the song order** plays them as in the song. | The pads open at once. A pale one lights up when its sound has arrived. A beat repeats until you tap the next pad. |
| 7. Correct it | Open **Does the beat feel wrong?** and choose half speed, double speed, or beat 1 earlier or later. | A correction takes about half a minute and costs no extra song. |
| 8. Save the pads | **Download .rmxl**, or **Send to Remixlive** on an iPhone or iPad. | Next: [play it live](02-play-it-live.md). |
| 9. Save the music | Find your key with **Transpose − +**, then **Download .mp3** or **Send the MP3**. | Save as many keys as you like. More: [music without the voice](10-music-without-the-voice.md). |
| Still wrong? | Open **Report it** below the pads or the music, choose what is wrong and send it. | Only then the maker of the site gets your song. More: [when a beat is wrong](12-when-a-beat-is-wrong.md). |

![Three phone screens. One: sign in with Google first. Two: the tabs Beats and Without voice, with the chosen song below them. Three: the finished music with the Transpose buttons at minus two half steps](images/voice-and-key.jpg)

Every Google account gets two songs free: one with beats, and one without the voice. How that is counted: [the website](06-the-website.md#one-free-song).

**You only have a YouTube link?** The website cannot take it. YouTube's rules do not let other websites download its videos or take the sound
out of them, and YouTube blocks the servers. You can:

- use the **original file**, if you or your church recorded it
- download it in **YouTube Studio**, if the video is on your own channel: *Content* → the video → *Options* → *Download*
- use [your own computer](#b-your-own-mac), for videos you have permission to use
- run your own copy of the website, with [a private page](13-your-private-page.md) that sends the link from your phone to your Mac

---

## B. Your own Mac

It works on a Mac with macOS 14 or newer, best with an Apple chip (M1 or newer). An Intel Mac needs much more time for each song. Which one do you have? Apple menu, **About This Mac**: it says **Chip** (Apple) or **Processor** (Intel).

### Install and start it

1. Open **Terminal**: press Command + Space, type `Terminal`, press Return.
2. Paste these lines and press Return:

   ```bash
   git clone https://github.com/Enoshraju7-prog/worship-beat-toolkit.git
   cd worship-beat-toolkit
   bash Launch.command
   ```

3. If a window offers the **command line developer tools**, agree, wait until they are installed, and paste the lines again.
4. Wait about ten minutes. The first start downloads what it needs: about 700 MB, which take 2 GB on the disk. Then the page opens in your browser.

Everything stays in this one folder: a hidden folder `.tools`, `backend/.venv` and `frontend/node_modules`. Only the three listening programs
go to the usual place for such files, `~/.cache/torch` (about 240 MB). You do not need Homebrew.

**After that** a double-click on `Launch.command` is enough. Keep its Terminal window open while you work. To stop, press Control + C in it.

> If you downloaded the ZIP file instead of using `git clone`, macOS may refuse the double-click. Open Terminal, type `bash ` with a
> space at the end, drag `Launch.command` into the window and press Return.

### Use it

It is the same page as the website, with two choices for the song:

- **YouTube link:** paste the link. Then type the start and the end, or leave the end empty: then it goes on until the song is over. One part can have up to 30 minutes, but [one song at a time](13-your-private-page.md#long-recordings) gives the best pads. Only this part is read, so a three-hour service is no problem.
- **File:** as on the website.

You do not sign in here, nothing is counted, and your song stays on this computer. The pads of a song of four minutes take about 20 seconds on a new Mac,
pads and music about twice as long.

Use links only for your own videos and for recordings you have permission to use. YouTube's rules do not allow downloads without permission.
If YouTube refuses a link, the page says so. The tool does not try to get around that.

### Update or remove it

```bash
cd worship-beat-toolkit
git pull
bash Launch.command
```

It notices what is new and installs it. To remove it, delete the folder `worship-beat-toolkit`. The three listening programs in
`~/.cache/torch` can go too, if nothing else uses them.

### Linux

The same lines work on Linux with a 64-bit Intel, AMD or ARM processor, if `git` and `curl` are there. The YouTube part has not been tried there.

---

## C. An AI assistant

For jobs that need more than one button: several songs without a break, a change in one pad, a filler that you remember from a certain line.
You need **Claude Code** or **Codex** with your own account. The sound is worked on your computer. The assistant reads the numbers that the
scripts print.

### Set it up once

Do [part B](#b-your-own-mac) first. Then run this inside the folder `worship-beat-toolkit`:

```bash
export PATH="$PWD/.tools:$PATH"
uv venv --python 3.13 ~/.cache/worship-beat/venv
uv pip install --python ~/.cache/worship-beat/venv/bin/python demucs librosa soundfile soxr 'yt-dlp[default,deno]'
mkdir -p ~/.claude/skills && ln -s "$PWD"/skills/* ~/.claude/skills/
```

For Codex, use `~/.codex/skills` in the last line. These are links to the folder, so do not move it. When you update the folder, the skills are
updated too. On an Intel Mac some packages need older
versions: ask the assistant to install them for you.

### Ask for a beat

Give the link or the file, the times, and the parts of the song in the right order. Exact times help the most.

> Get the beat of this song for Remixlive: `https://www.youtube.com/watch?v=VIDEO_ID`, from 1:55:45 to 1:59:05.
> It has an opening, three verses and an ending.

You get a folder with the pack, listening files, and a table that says what to tap. This one is from a real pack, *Dhootha Paata Paadudi*.
**Bold** pads are beats and keep looping, the others play once:

| Part of the song | Tap |
| --- | --- |
| Start | 01 → **02** |
| Charanam 1 | **03**, at the end of a line 04 → **05** |
| Interlude | **06** |
| Charanam 2 | **07** → **08** |
| Interlude | 09 → **10** |
| Charanam 3 | **11** → 12 → **13** → **14** |
| Ending | 15 |

When something sounds wrong, say the **pad number** and **what you hear**: "In pad 09 the chorus starts in the middle of the loop."

What the assistant does, step by step: [process flow](04-process-flow.md).
