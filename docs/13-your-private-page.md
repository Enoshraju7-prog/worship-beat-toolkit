# Your private page: your own Mac makes the songs

The first page of the website is for everybody. This guide is about a second page, **`/us`**. It is only for you and a few people you trust,
for example your family or your team. There you can paste a **YouTube link** or choose a **file**, nobody has a limit, and **your own Mac does the work**.

- [How it works](#how-it-works)
- [Which page for which song?](#which-page-for-which-song)
- [What is the same on both pages?](#what-is-the-same-on-both-pages)
- [Set it up, once](#set-it-up-once)
- [Every day](#every-day)
- [Long recordings](#long-recordings)
- [Another name, and older versions](#another-name-and-older-versions)
- [When a song came out wrong](#when-a-song-came-out-wrong)
- [Why a song opens at once](#why-a-song-opens-at-once)
- [Why the Mac asks, and nobody calls it](#why-the-mac-asks-and-nobody-calls-it)
- [Is that safe?](#is-that-safe)
- [Where the helper lives, and how to switch it off](#where-the-helper-lives-and-how-to-switch-it-off)
- [What it costs](#what-it-costs)
- [When it does not work](#when-it-does-not-work)

---

## How it works

Think of a **letter box**. The website is the letter box, and your Mac is at home. You put an order into the box with your phone, from anywhere.
The Mac looks into the box every few seconds, takes the order, makes the song and puts the finished file back into the box.

```mermaid
sequenceDiagram
  participant P as Your phone
  participant W as The website (letter box)
  participant M as Your Mac at home
  P->>W: this link, from 1:55:45 to 1:59:05, the beats please
  M->>W: is there a song for me?
  W-->>M: yes, this one
  M->>M: gets the song and makes the pads
  M->>W: how far I am, then the finished file
  P->>W: is it ready?
  W-->>P: yes, here are the pads
```

The small program on the Mac that does this is called **the helper**. It uses the same beat engine as the website, so the pads are made in the same way.

![Three phone screens of the private page. One: a YouTube link with the start and the end of the song. Two: the list with one song that waits, one that is being made and one that is ready, each with its own picture. Three: the finished pads](images/private-page.jpg)

## Which page for which song?

| | The first page | Your private page | `Launch.command` |
| --- | --- | --- | --- |
| Who can use it | everybody with a Google account | only the accounts that you name | whoever sits at your Mac |
| YouTube link | no | **yes** | yes |
| File, up to 900 MB | yes | **yes** | yes |
| Who does the work | a rented server | **your Mac** | your Mac |
| From your phone, from anywhere | yes | **yes** | no |
| Your Mac must be on | no | **yes**, or the song waits | yes |
| Uses the free server time of the website | yes | **no** | no |

## What is the same on both pages?

Nearly everything. Both pages are made of the same parts, so an improvement goes to both of them.

| | The first page | Your private page |
| --- | --- | --- |
| The engine: beats, fillers, songs that count in seven, several songs in one part | yes | yes |
| The pads open at once, and each one plays as soon as its sound is here | yes | yes |
| The pads play on a phone, also after another app has used the loudspeaker | yes | yes |
| Times without the colons: `2940` becomes `29:40`. An empty end means: until the song is over | yes | yes |
| Another name for a finished song, also inside the file | yes | yes |
| Half and double speed, beat 1 earlier or later, **Send to Remixlive** | yes | yes |
| Another key for the music without the voice | yes | yes |
| **Report it,** when a song came out wrong | yes | yes, and you also say [how urgent it is](#when-a-song-came-out-wrong) |

These things are different, and there is a reason for each of them:

| | The first page | Your private page | Why |
| --- | --- | --- | --- |
| A YouTube link | no | yes | YouTube blocks rented servers, and its rules do not let other websites download its videos |
| The longest part | 15 minutes | [30 minutes](#long-recordings) | on the first page all visitors share a few free hours of computing time |
| A list of songs, with **Share** and a picture for each song | no, only the last song stays on the device | yes | a visitor has one or two songs, you have many |
| [Versions](#another-name-and-older-versions) of a song, with a way back | no, every song is made new | yes | your list keeps the songs, so a repaired engine can make one of them again |
| The program that finds the voice | the quick one | [the better one](10-music-without-the-voice.md#two-models-for-the-voice), when its file is on the Mac | it needs three times the computing time. On your Mac that costs nothing |

## Set it up, once

You need [your own copy of the website](06-the-website.md#put-your-own-copy-online) with sign-in through Google, and this toolkit on your Mac ([quick start, part B](01-quick-start.md#b-your-own-mac)).

1. **Say who may use it.** This asks for the e-mail address of a Google account and prints a code for it. The address is not saved and not sent anywhere.

   ```bash
   cd frontend && npm run -s account-code
   ```

   Put your own code into the setting `OWNER_ACCOUNTS` in Vercel, and the codes of the others into `FRIEND_ACCOUNTS`, with a comma between them.

2. **Publish the website again,** so it knows the new settings:

   ```bash
   npx vercel deploy --prod
   ```

3. **Give your Mac its key.** It is written into the hidden folder `.helper`, and only you can read it.

   ```bash
   cd frontend && npm run -s helper-key https://your-site.vercel.app
   ```

4. **Start the helper, once:** double-click **`Helper.command`**. The first time it needs a few minutes. When it says *It starts by itself from now on*, close the window.
   macOS may show a note that *Worship Beats Helper* was added to the background programs. That is this one.

   From now on the Mac starts it at every login, and again if it ever stops. (On Linux there is no such start: keep the window open there.)

5. **On your phone,** open `https://your-site.vercel.app/us` and sign in with Google. Tip: in Safari, *Share* → *Add to Home Screen* gives you a button for it.

## Every day

1. Paste a **YouTube link**, or press **File** and choose one.
2. Write where the song **starts** and **ends**, give it a name, and choose **Beats** or **Without voice**. Type only the numbers of the time: `2940` becomes `29:40`, and `30422` becomes `3:04:22`.
   **You may leave the end empty.** Then the Mac takes the song until it is over. An empty start means: from the beginning. One part can have [up to 30 minutes](#long-recordings).
3. Press the blue button. The song appears in the list below, and you see what the Mac is doing.
4. When it is ready, press **Open**. It opens [at once](#why-a-song-opens-at-once). You can play the pads there, send them to Remixlive, or correct the beat as on the first page.
5. **Share** gives the finished file itself (`.rmxl` or MP3) to the share menu of your phone, for example for WhatsApp or AirDrop. Chrome does not pass on `.rmxl` files, so there the file is saved, and you attach it yourself.

**Good to know**

- **Every song has its own picture,** and no two songs in the list have the same one. So you find a song with one look, on every device. While a song waits, its picture is grey.
  It fills with colour while the Mac makes the song. A word in the name can choose the picture: *Priyathama* gets the heart, *Raja* the crown, *velugu* the candle.
- **More songs from the same video?** Write the end of the first one. Then the link stays in the box, and the next start is already there: the end of the song before. Write only the new end.
- **The list is sorted by day.** Every song says which part of the recording it is (*the whole song, 10 min 10 s*) and at what time of the day somebody added it (*Added at 9:30 pm*). You see the newest three songs and every song that is still being made. *Show all* opens the rest, up to 60 songs.
- **You can close the page.** The Mac goes on without it. The song is in the list when you come back, for 14 days.
- **Send as many as you like.** The Mac makes them one after the other. Up to 20 songs can wait.
- **Everybody on the page sees the same list.** You can open the songs of the others, and they can open yours.
- **The Mac is asleep or off?** The page says so, and when the Mac was there for the last time. You can still add songs. They wait, and start by themselves when the Mac is on again.
- **The Mac is *slow to answer*?** Then it is most likely awake, but something else uses its whole internet line, for example a big download. The page knows only when the helper said hello for the last time.
  It calls it *slow* after 3 minutes without a hello, and *asleep* after 15.
- **The helper keeps the Mac awake** while the charger is plugged in. The screen may go dark. On battery the Mac sleeps as usual, and a closed lid means asleep.
  With the charger *and* a closed lid our Mac went on working for programs like this one, but we have not tried it with a song. To be sure, leave the lid open.
- **After switching the Mac on, log in once.** Programs like this one start only then.

## Long recordings

**Up to 30 minutes in one go.** A Mac with an M4 chip needs about two minutes for that. If the recording goes on after 30 minutes, the list says where, and you add the rest with that start.

**One song at a time gives the best pads.** A pack has one speed and at most 18 pads. That is a lot for one song, and little for a whole evening.

**Several songs in one part?** Then it depends on their speed:

| The songs have | What you get |
| --- | --- |
| the same speed | one pack with the beats and fillers that say most about the whole part |
| different speeds | the pads of the **longest** song. The page says so, and shows where the others begin and end: *1:18 to 9:06, 9:06 to 17:46*. Make a pack for each of them with these times |

We tried this with four songs in one recording of 30 minutes. Before, their speeds were mixed up, and no loop was even. Now the pads are the same 16 as when we choose that one song ourselves.
The places where another song begins are right to within 6 seconds.

## Another name, and older versions

![Three phone screens. One: the start and the end of a song, typed with numbers only. Two: the field for another name, next to the picture of the song. Three: the dropdown with the versions of the song, above the pads](images/name-and-versions.jpg)

**Another name.** Press the pencil next to the name, write the new one and save it. Everybody on the page sees it. It also goes into the file, so Remixlive shows it too. The number at the end stays, because it is the speed of the song.

**Versions.** When the engine was repaired, it can make the same song better. The new pads never replace the old ones. They become version 2:

| When | What happens |
| --- | --- |
| You reported the song, and it was repaired | the Mac makes it again by itself. Until it is ready, you keep the version you have |
| You did not report it, but the engine is newer than your song | the opened song has a button: **Make version 2** |
| You only correct the speed or beat 1 | the corrected pads take the place of this version. It is a new version only if the engine is newer, too |
| The Mac cannot make it again | nothing is lost. The page says why, and your version stays |

**Was the older one better?** Choose it in the dropdown above the pads. It opens at once, and from then on **everybody** on this page gets it with *Open* and *Share*, until somebody chooses another one.

- The newest **three** versions of a song stay. All songs together may have 60 finished files. When there are more, the oldest versions go first.
- To correct or report something, choose the newest version. That is the one the Mac works on.
- Every version stays for 14 days after it was made. So an older one leaves before a newer one.

## When a song came out wrong

First try the buttons under **Does the beat feel wrong?**: half, double, one beat earlier or later. Is it still wrong? Then press **Still wrong? Report it**, below them.

1. Choose what is wrong, and write it in your own words. A place helps a lot: *pad 01 stumbles at its end*.
2. Choose **Normal** or **Very urgent**. Normal reports wait until there are five, and are repaired together. A very urgent one does not wait: [it starts by itself](12-when-a-beat-is-wrong.md#a-very-urgent-song-starts-by-itself).
3. Press **Send the report**. Nothing has to be uploaded: the Mac has the song already.

The list then says *Reported. It waits for the repair.* After the repair the Mac makes the song again by itself, and it comes back as [version 2](#another-name-and-older-versions). For a song that gave no pads at all, the same box is right below the message.

What happens with a report: [when a beat is wrong](12-when-a-beat-is-wrong.md#normal-or-very-urgent).

## Why a song opens at once

A finished song has about 13 MB. Before, the page fetched it anew every time that somebody pressed *Open* or *Share*. On a busy line that took minutes. Now the page works ahead:

1. **It does not wait for your tap.** As soon as a song is ready, it comes to your device by itself. The newest three do that, one after the other. The row says how far it is: *On its way to this device: 40%*.
2. **It opens before all of it is here.** The first line of the file says which pads there are, so you see them at once. Each pad lights up when its own sound has arrived. You may tap it before that: it blinks, and plays as soon as it is here. The first page does this too.
3. **It stays on your device.** The second time nothing is fetched. *Open* and *Share* then work even without the internet.
4. **A broken line is no problem.** The song goes on where it stopped.

| Tried with a real pack of 13 MB | *Open* | *Share* |
| --- | --- | --- |
| before, while the line of the Mac was busy with a big copy | up to 3 minutes | up to 3 minutes |
| now, first time, the song is still on its way | the pads are there in 0.1 seconds and light up one by one | as soon as all of it is here |
| now, when it is here, even without the internet | 0.15 seconds | less than 0.5 seconds |

This was tried in Chrome and in the browser engine of Safari on a Mac, not on a real iPhone.

**Mobile data:** a new song needs about 13 MB, once on each device. A phone that is told to save data in Chrome fetches only what you open.

## Why the Mac asks, and nobody calls it

A website cannot simply call a computer at home. The router in your house lets nobody in, and that is good. To change this, you would have to open a door to your Mac for
the whole internet.

So it works the other way round: **the Mac asks the website.** Every 10 seconds, or every 30 seconds when nobody has used the page for an hour. No door is opened.

**Why is the whole website not on the Mac?** Then the page would be gone whenever the Mac sleeps, and the door to the internet would have to be open. This way the page always opens,
and your songs wait in the list.

## Is that safe?

- **Nobody can reach your Mac.** It only asks. It never answers a call.
- **The helper can do one thing:** make the beat, or the music without the voice, from one part of one YouTube video or of one file. It checks every order again, even though the website has checked it already.
  So even somebody who gets into the website cannot do anything else on your Mac.
- **The key** (`key.json`) only opens the list of songs. Did you lose it, or sell the Mac? Set `HELPER_KEY_NUMBER` to `2`, in Vercel and in `frontend/.env.local`, and publish again. The old key is useless then, and steps 3 and 4 make a new one.
- **A file** waits in the private store of the website only until your Mac has it. On the Mac it stays for 60 days in the helper's folder, so nobody has to send it again for a correction, or when the song was reported.
- **Your songs lie on every device that has opened the page,** as long as they are in the list. *Sign out* takes them away from this device. Do that on a computer that is not yours.
- **Somebody should not use the page any more?** Take the code out of `FRIEND_ACCOUNTS` and publish again. It works at once, also on phones that are signed in.

**The rules of YouTube stay the same.** A link works here because your own computer gets the video, as with `Launch.command`. YouTube allows that [only with permission](https://www.youtube.com/t/terms).
Use it for your own videos, and for recordings that you have permission to use.

## Where the helper lives, and how to switch it off

It has a hidden folder of its own, `~/.worship-beats-helper`, with a copy of the program, its own Python, the key and the songs. Why not the folder of the toolkit? macOS does not let
background programs read *Downloads*, *Documents* and *Desktop*.

| You want to | Do this |
| --- | --- |
| see what it is doing | open `~/.worship-beats-helper/log.txt` |
| update it, after you have changed the toolkit | double-click `Helper.command` again. A song that is being made starts again by itself |
| give it the better voice model | [put the file into its folder `models`](10-music-without-the-voice.md#two-models-for-the-voice) and double-click `Helper.command` again |
| switch it off | double-click `Helper.command`, type `off` and press Return. Songs then wait on the page |
| remove it completely | switch it off, then delete the folder `~/.worship-beats-helper` |

## What it costs

**Nothing extra.** The work is done on your Mac, so these songs do not use the free server time of the website.

The website itself is asked very often, though: about 90,000 times a month by the helper alone. That is why the list lies in a [fast memory](https://vercel.com/docs/runtime-cache) that is made for this, and not
only in the private store, which [allows 10,000 small actions a month](https://vercel.com/docs/vercel-blob/usage-and-pricing). If the fast memory does not work for a while, the helper asks less and less often, up to once in ten minutes, and the songs still arrive.

The store holds 60 finished files at most, all versions counted. It may also send out only 10 GB a month for free. A song of 13 MB goes only once to each device, so that is enough for about 700 times.

All files that wait for the Mac may be 320 MB together. That is enough for the 20 songs that can wait, if they are MP3s of five minutes.

## When it does not work

| What you see | What to do |
| --- | --- |
| *The Mac is slow to answer* | Nothing. Your songs start as soon as it answers. To make it quicker, pause the big download on the Mac |
| *The Mac is asleep* | Switch the Mac on, log in, and check its internet. If it still says so after two minutes, double-click `Helper.command` |
| *The helper is not set up yet* | Double-click `Helper.command` on the Mac, once |
| *This page is private, and this account is not on its list* | You are signed in with another Google account, or its code is missing in `FRIEND_ACCOUNTS`. After a change, publish again |
| *The Mac does not have this file any more* | The song is older than 60 days, or it was made on another Mac. Send the file again |
| *Spotify locks its songs* | Look for the same song on YouTube, or choose a file. [Why](08-troubleshooting.md#youtube-links) |
| The song waits, but the Mac is awake | It is making another song first. The list shows which one |
| It stays at *Getting the song from YouTube* | The internet at home is slow. The Mac gets only your part of the video, and it goes on by itself |
| *On its way to this device: 20%*, and it goes up slowly | Your internet is slow, or something else uses it at the same time. Open the song anyway and tap a pad: it plays as soon as its own sound is here |
| You tap a pad and hear nothing | [No sound on the phone](08-troubleshooting.md#no-sound-on-the-phone) |
| *This part has songs with different speeds* | [Long recordings](#long-recordings): make a pack for each song |
| *The song did not arrive* | The line broke too often. Press *Try again*: it goes on where it stopped |
| *This song was just changed. Open it again.* | Somebody has corrected the beat meanwhile. Go back to the list and open it: that is the new one |
| YouTube refuses the link | [Troubleshooting](08-troubleshooting.md#youtube-links) |
| *The helper needs its key first*, in the window or in `log.txt` | Step 3 above, then step 4 |
| *The website does not accept the key* | The key is old. Make a new one with step 3, then do step 4 again |

**In a hurry, and the Mac is off?** The first page makes a song from a file without it.
