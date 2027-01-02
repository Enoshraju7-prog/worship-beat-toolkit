# Troubleshooting

Start with what you hear or see.

```mermaid
flowchart TD
    A["Something is wrong"] --> B{"Where does it happen?"}
    B -- "on our page, when I play the pads" --> C["The count or the cut:<br/>It sounds wrong"]
    B -- "only in Remixlive" --> D["Settings or columns:<br/>In Remixlive"]
    B -- "no pads at all" --> E["The song or the file:<br/>No pads"]
    B -- "I tap a pad and hear nothing" --> H["The loudspeaker:<br/>No sound on the phone"]
    B -- "in the music without the voice" --> G["The voice or the key:<br/>The music"]
    B -- "the program does not start" --> F["Your own computer"]
```

## It sounds wrong

| You hear | Reason | Do this |
| --- | --- | --- |
| Every pad feels too slow or too fast | It counted half or double speed. | *Does the beat feel wrong?* → Speed: **Half** or **Double** |
| Every pad starts on the wrong beat | Beat 1 was heard at the wrong place. | *Does the beat feel wrong?* → **One beat later** or **One beat earlier** |
| Only some pads start on the wrong beat | The song changes its count in the middle. | Make the song in two parts, before and after that place. |
| Voice or keyboard in the drums | The drums are taken out of a finished recording. Some rest always stays. It is least in songs that play their drums from a loop. | Take the **whole song**: the more often a beat comes back, the cleaner it gets. Or try another recording, best one with loud drums. |
| Claps of the people, or a hissing cymbal, in a beat | In that part of the song it never gets quiet between the drum hits. Since 2 January 2027 the tool takes the same beat from a cleaner place, if the song has one. | Make the song again. Is there no cleaner place? Then use another beat pad. |
| A beat you know is missing | It repeats too little, or it is nearly the same as another one. | Make only that part of the song, for example 30 seconds around it. |
| Only one or two beats, and very many fillers | The bar was counted wrongly, so no two bars are alike. Until 30 December 2026 that happened with songs that count in 7. | Try *Half* or *Double*. If that does not help, [report the song](12-when-a-beat-is-wrong.md). |
| Remixlive shows a strange speed, for example 107.43 | The song counts in 3, 5, 6 or 7. Remixlive always counts in 4, so its number must be another one. | Nothing. The pads fit exactly. |
| A filler sounds like a normal bar | Small changes count as fillers when the song has no big ones. | Leave it out, or use a filler of another column. |
| A loop stumbles at its end | The band plays without a click. Until 2 January 2027 such songs were not followed closely enough. | Make the song again. If it still stumbles, [report it](12-when-a-beat-is-wrong.md) with the pad number. |
| The beat jumps when you change from one pad to the next | The pattern is two bars long, and the two pads began with different ones. Also repaired on 2 January 2027. | Make the song again. |
| A pad is softer or duller than in the song | A filler on top of a loop could fade, and soft beats stayed very soft. Also repaired on 2 January 2027. | Make the song again. Still too soft? In Remixlive every pad has its own **GAIN**: open the pad and turn it up. |
| The pads were better before | On the private page every song keeps its older versions. | Choose the older one in [the dropdown above the pads](13-your-private-page.md#another-name-and-older-versions). |
| It gets slowly out of time | The band changes the speed a lot. | Take a shorter part. |
| *This part has songs with different speeds* | A pack has one speed, so the pads come only from the longest song. | Make a pack for each song. The page shows where the others begin and end. |
| The start of a pad sounds cut | The hit comes earlier than the beat. | Report it with the pad number, or let [an AI assistant](01-quick-start.md#c-an-ai-assistant) cut that pad again. |

**Nothing of this helps?** Press **Report it** below the pads. The maker of the site then hears your song and the beat it gave: [when a beat is wrong](12-when-a-beat-is-wrong.md).

## No sound on the phone

You tap a pad on our page. It blinks or lights up, but you hear nothing. Try this, in this order:

1. **Tap the pad once more.** Another app may have taken the loudspeaker, for example YouTube, or a call. An iPhone often does not give it back to a page that is still open. The page notices
   that and builds its sound anew, but it may do so only when you tap.
2. **Is the pad pale, and does it say *coming*?** Then its sound is still on its way. It plays by itself as soon as it is here.
3. **Turn the volume up while a pad is playing.** Drums are deep, and the small loudspeaker of a phone plays deep sounds softly. Headphones or a speaker play them best.
4. **Is a Bluetooth speaker or headset connected?** Then the sound goes there.
5. **Load the page again.** Your songs stay in the list.

The silent switch of an iPhone should not matter: the page tells the phone that it plays music. That works since iOS 16.4. On an older iPhone, switch the silent mode off.

**What was wrong before?** Until 30 December 2026 the page kept one connection to the loudspeaker for as long as it was open. An iPhone can cut this connection when you look at YouTube in between, and it does
not always mend it ([a known problem of Safari](https://bugs.webkit.org/show_bug.cgi?id=276016)). Then every pad stayed silent until the page was loaded again. That is most likely what happened to us.
We tried the repair in Chrome and in the browser engine of Safari on a Mac, with the connection broken on purpose in three ways. A real iPhone was not at hand.

## No pads

| Message | Do this |
| --- | --- |
| *There are no drums in this part of the song*, *There are hardly any drums* | The drums play for less than seven seconds in this part, or not at all. Take the whole song, or a part where they play. |
| *No beat was found in this part* | Something sounds like drums, but nobody could clap to it. Take a part where the drums play. |
| *Choose at least 20 seconds*, *Choose at most 15 minutes* | Change the start or the end. (On the private page and on your own computer it is 30 minutes.) |
| *This file could not be read* | Save it as MP3, M4A or WAV and try again. Files with copy protection do not work. |
| *Sign in first*, *Sign in with Google to make your free song* | Press **Sign in with Google**. After that the box for your song appears. |
| You press the Google button and nothing happens | An ad or pop-up blocker stops Google’s window. Chrome then asks in its own window at the top of the page. If nothing appears there either, turn the blocker off for this page and load it again. |
| *Your free song is used* | Every Google account gets two songs free: one with beats, and one without the voice. On [your own computer](01-quick-start.md#b-your-own-mac) there is no limit. |
| *This month's songs have all been made* | The computing time of the month is used up. The message says when there is room again. |
| *Many songs are being made right now* | Wait two minutes and try again. |
| *Your song did not arrive completely* | The page was closed while it was sending. Choose the song again, and stay on the page until it says that your song is sent. |
| *This internet connection does not let you reach our song server*, *Your song cannot be sent over this internet connection* | Some Wi-Fi networks block it. Use mobile data. |
| *This took too long, so the server has stopped* | The internet was too slow for this file. Take an MP3 instead of a WAV, a shorter part, or a faster connection. |
| *There is no sound in this file* | It is a video without sound. Choose another one. |
| *This file is too big* | The limit is 900 MB. Save only the sound of the video, or cut the video first. |
| *The server for this song has stopped* | It lives 10 minutes longer than your part, so 25 minutes at most. Make the song again. The free song is used up only when you got the file. |

**The page says *The drums change a lot in this song*?** That is no error. You have your pads, but no bar comes back really evenly. Listen to each beat before you use it, or
try another part of the song.

**You do hear drums, but the page finds none?** Open **Should this song work? Report it** below the message and send the song. It was not counted.

*There is no connection at the moment* is no error. The page goes on by itself as soon as the internet is back.

## The music without the voice

| You hear or see | Reason | Do this |
| --- | --- | --- |
| *Nobody sings in this part of the song* | The program found almost no voice. | Choose a part with singing. |
| A little voice is still there | Long echoes and quiet lines are hard to find. | Sing over it: that hides most of it. Or try another recording with less echo. On your own Mac there is [a better model for the voice](10-music-without-the-voice.md#two-models-for-the-voice). |
| The choir is gone too | Backing singers are voices. | The program cannot keep them. |
| A flute or violin sounds thin | It sounds similar to a voice, so a part of it went out. | Try another recording. |
| It sounds strange in another key | Big steps change the sound. | Stay within three half steps, if your voice allows it. |
| There are no buttons for another key | The music is longer than 15 minutes. That is too much for the memory of a phone. | Choose a shorter part. |
| *This device could not change the key* | It has too little memory free, or the browser is old. | Close other tabs and try again, or do it on a computer. The original key works anyway. |
| Pads, but no music (or the other way round) | One of the two did not work out. The sentence above it says why. | The file that is there is complete. |
| Two drums at the same time | The MP3 has the drums in it. | Play the MP3 **or** the pads. |

**The Google window does not open.** Allow pop-up windows for this page, and open it in Safari or Chrome. The small browsers inside apps like WhatsApp or Instagram often block Google.

## In Remixlive

**Two drums play at the same time.** Pads in different columns play together. Stop the old one, or stay in one column. Check that *Multiple Mode* is off.

**Silence after a filler.** A filler plays once and does not bring the beat back. Tap the next beat while the filler is still playing.

**The change comes too late.** Remixlive waits for the next bar. Tap a little earlier.

**The pads have another speed.** The BPM of the project has to be the one in the name of the file, for example 90 in `My Song 90`.

**The file does not open.** Send the file itself and not its content: some programs open it as a ZIP file and rename it. The name must end in `.rmxl`. If Remixlive then
asks for an upgrade, opening your own projects is part of that upgrade.

## Your own computer

**Nothing happens after a double-click on `Launch.command`.** Open Terminal, type `bash ` with a space at the end, drag the file into the window and press Return.
Now you can read the message.

**`git: command not found`, or a window about developer tools.** Agree to install them, wait, and paste the lines again.

**The first start takes very long.** It downloads about 700 MB. If it stops, start it again. It keeps what it has.

**`Port 3210 is already in use`.** Worship Beats runs already in another Terminal window. Open http://127.0.0.1:3210, or close that window first.

**It stopped working after an update.** Install again: `bash scripts/setup.sh`. If that does not help, delete the folders `backend/.venv` and `frontend/node_modules` and
start `Launch.command` again.

**It stays at “Sending your song” for a long time.** Your internet is slow in this direction. The song travels in small parts, and it goes on by itself. Stay on the page. A test with 60 KB a second needed 50 seconds for a song of 2.9 MB.

**It is very slow.** A Mac with an Apple chip needs less than a minute for a song. An Intel Mac needs many minutes. For single songs the website is faster.

### YouTube links

**YouTube refuses the link.** The message says why. Wait a little and try again. Some videos are private, need an age check, or are not open in your country: take a file instead.
This tool does not use your browser's sign-in and does not get around such blocks.

**A link from Spotify, Apple Music, JioSaavn or Gaana** does not work, and that cannot be changed: these apps lock their songs, so no other program can read them. The page says so as soon as you paste one. Look for the same song
on YouTube and paste that link, or choose a file.

**It worked last month and does not work now.** YouTube changes often. Get the newest version of the downloader:

```bash
.tools/uv pip install --python backend/.venv/bin/python -U 'yt-dlp[default,deno]'
```

If you had `uv` before, use `uv` instead of `.tools/uv`.

## The packs of an AI assistant

The skills have their own list with every mistake so far and the test for it: [process flow](04-process-flow.md#the-mistakes-so-nobody-repeats-them).

## Tell us about a problem

Open an [issue](https://github.com/Enoshraju7-prog/worship-beat-toolkit/issues) with: website or own computer, the message, the pad number, and what you hear. Please do not attach songs or private links.
