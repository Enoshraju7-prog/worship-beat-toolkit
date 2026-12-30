# Your private page: your own Mac makes the songs

The first page of the website is for everybody. This guide is about a second page, **`/us`**. It is only for you and a few people you trust,
for example your family or your team. There you can paste a **YouTube link** or choose a **file**, nobody has a limit, and **your own Mac does the work**.

- [How it works](#how-it-works)
- [Which page for which song?](#which-page-for-which-song)
- [Set it up, once](#set-it-up-once)
- [Every day](#every-day)
- [Why the Mac asks, and nobody calls it](#why-the-mac-asks-and-nobody-calls-it)
- [Is that safe?](#is-that-safe)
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

![Three phone screens of the private page. One: a YouTube link with the start and the end of the song. Two: the list with one song being made, one waiting and one ready. Three: the finished pads](images/private-page.jpg)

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

4. **Start the helper:** double-click **`Helper.command`**. A window opens and says *The helper is ready*. Keep it open.

5. **On your phone,** open `https://your-site.vercel.app/us` and sign in with Google. Tip: in Safari, *Share* → *Add to Home Screen* gives you a button for it.

## Every day

1. Paste a **YouTube link**, or press **File** and choose one.
2. Write where the song **starts** and **ends**, give it a name, and choose **Beats** or **Without voice**.
3. Press the blue button. The song appears in the list below, and you see what the Mac is doing.
4. When it is ready, press **Open**. You can play the pads there, send them to Remixlive, or correct the beat as on the first page.

**Good to know**

- **More songs from the same video?** The link stays in the box, and the next start is already there: the end of the song before. Write only the new end.
- **You can close the page.** The Mac goes on without it. The song is in the list when you come back, for 14 days.
- **Send as many as you like.** The Mac makes them one after the other. Up to 20 songs can wait.
- **Everybody on the page sees the same list.** You can open the songs of the others, and they can open yours.
- **The Mac is asleep?** The page says so, and your songs wait. They start by themselves when the Mac is open again.
- **The helper keeps the Mac awake** while the charger is plugged in and the lid is open. The screen may go dark.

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
- **The key** in `.helper` only opens the list of songs. Did you lose it, or sell the Mac? Set `HELPER_KEY_NUMBER` to `2`, in Vercel and in `frontend/.env.local`, and publish again. The old key is useless then, and step 3 makes a new one.
- **A file** waits in the private store of the website only until your Mac has it. On the Mac it stays for 14 days in `.helper/songs`, so nobody has to send it again for a correction.
- **Somebody should not use the page any more?** Take the code out of `FRIEND_ACCOUNTS` and publish again. It works at once, also on phones that are signed in.

**The rules of YouTube stay the same.** A link works here because your own computer gets the video, as with `Launch.command`. YouTube allows that [only with permission](https://www.youtube.com/t/terms).
Use it for your own videos, and for recordings that you have permission to use.

## What it costs

**Nothing extra.** The work is done on your Mac, so these songs do not use the free server time of the website.

The website itself is asked very often, though: about 90,000 times a month by the helper alone. That is why the list lies in a [fast memory](https://vercel.com/docs/runtime-cache) that is made for this, and not
only in the private store, which [allows 10,000 small actions a month](https://vercel.com/docs/vercel-blob/usage-and-pricing). If the fast memory does not work for a while, the helper asks less and less often, up to once in ten minutes, and the songs still arrive.

All files that wait for the Mac may be 320 MB together. That is enough for the 20 songs that can wait, if they are MP3s of five minutes.

## When it does not work

| What you see | What to do |
| --- | --- |
| *The Mac is asleep* | Open the Mac. Is the window of the helper still there? If not, double-click `Helper.command` |
| *The helper is not running yet* | Double-click `Helper.command` on the Mac |
| *This page is private, and this account is not on its list* | You are signed in with another Google account, or its code is missing in `FRIEND_ACCOUNTS`. After a change, publish again |
| *The Mac does not have this file any more* | The song is older than 14 days, or it was made on another Mac. Send the file again |
| The song waits, but the Mac is awake | It is making another song first. The list shows which one |
| It stays at *Getting the song from YouTube* | The internet at home is slow. The Mac gets only your part of the video, and it goes on by itself |
| YouTube refuses the link | [Troubleshooting](08-troubleshooting.md#youtube-links) |
| *The helper needs its key first*, in the window on the Mac | Step 3 above |
| *The website does not accept the key* | The key is old. Make a new one with step 3, then start the helper again |

**In a hurry, and the Mac is off?** The first page makes a song from a file without it.
