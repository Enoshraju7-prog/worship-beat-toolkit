# The rented servers

Taking drums or a voice out of a song is heavy work. A website cannot do it, and an old phone would need very long. So every song gets
**its own computer, rented for a few minutes**. This page explains it from the beginning.

- [What a server is](#what-a-server-is)
- [Who does what](#who-does-what)
- [The life of one server](#the-life-of-one-server)
- [Prepared once, started in seconds](#prepared-once-started-in-seconds)
- [What it costs](#what-it-costs)
- [Why not a server by the month](#why-not-a-server-by-the-month)
- [When something goes wrong](#when-something-goes-wrong)
- [What happens to your song](#what-happens-to-your-song)
- [Change something](#change-something)

---

## What a server is

A server is a computer without a screen. It stands in a data centre, waits for questions from the internet, and answers them.

You can buy one, or rent one. We rent, from [Vercel](https://vercel.com/docs/sandbox), the same company that keeps our website online. Vercel calls these
computers *sandboxes*: each one is closed off from all the others, and at the end it is thrown away with everything on it.

> **Like a taxi.** You do not buy a car for one trip. The taxi comes when you call it, drives only you, and you pay for the way. Then it is gone.

One of our servers has **4 processors and 8 GB of memory**, about as much as a normal laptop. It has no graphics card, because those are expensive and we can do without.

---

## Who does what

Four places work together. The heavy part is only in the third.

| Place | What it does | How long it runs |
| --- | --- | --- |
| **Your phone or computer** | shows the page, plays the pads, **changes the key** | as long as you like |
| **The website** (small functions at Vercel) | sign-in, counts the songs, orders a server | less than a second to a few seconds for each question |
| **The rented server** | the drums, the pads, **the music without the voice** | 12 minutes at the latest |
| **The store** (Vercel Blob) | the counter, and a copy of the finished files | the copy: 1 to 2 days |

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420, "rankSpacing": 34}}}%%
flowchart LR
  P["<b>Your phone</b><br/>choose, listen, change the key"] -- "1 · may I make a song?" --> W["<b>The website</b><br/>sign-in, counter"]
  W -- "2 · start" --> S["<b>The rented server</b><br/>only for this song"]
  P -- "3 · the song, straight to the server" --> S
  S -- "4 · pads and MP3" --> P
  S -- "a copy" --> B["<b>The store</b><br/>1 to 2 days"]
```

Your song never goes through the website. The page sends it straight to the server of your song.

---

## The life of one server

1. **You press the button.** The website looks: are you signed in, is a song left, is there room?
2. **The server starts** from a saved image. The website copies our program, the folder [`backend/app`](../backend/app), onto it and starts it. All of that takes about 5 seconds.
3. **Your song arrives** in 6 pieces at the same time. That is faster than one after the other, because the way is long.
4. **It works:** drums, beat, pads, voice, MP3, depending on what you chose. The page asks about once a second how far it is.
5. **It puts a copy** of the finished files into the store, in case your phone is asleep.
6. **You get the files.** Now your song is counted, not earlier.
7. **It waits a little** for corrections of the beat. Then it is switched off and deleted, **12 minutes after its start at the latest**.

How long each step takes: [a song of five minutes](10-music-without-the-voice.md#how-long-it-takes).

**How many at the same time?** Up to five songs. Each has its own server, so nobody makes the song of another person slower. Number six reads: *Try again in two minutes.*

---

## Prepared once, started in seconds

An empty computer would first have to install Python, a dozen packages and three listening programs. That takes minutes. So we did it **once** and took a photo of the whole
disk. Such a photo is called a *snapshot*. Every new server starts from it.

| In the photo | For |
| --- | --- |
| Python 3.13 and the packages from [`requirements.txt`](../backend/requirements.txt) | everything |
| the drum model of Demucs, 84 MB | taking the drums out |
| the voice model of Demucs, 84 MB | taking the voice out |
| the model of Beat This!, 81 MB | hearing beats and bar lines |

Our own program is **not** in the photo. It is copied fresh for every song. So when we correct something, the next song already uses it.

**Why is it in the USA?** There we can rent computers with ARM processors, the same family as in phones and new Macs. For this work they need about 30 % less
computing time than the ones we could rent in Mumbai. The longer way to India is why the song travels in 6 pieces.

---

## What it costs

We do not pay for the hours on the clock, but for **computing time**: how long the processors really work. Four processors that work for one minute are four minutes.

Measured on the real server with a song of five minutes:

| You choose | Computing time | Vercel Free: songs in a month | Vercel Pro: songs in a month |
| --- | --- | --- | --- |
| Drum pads | 4.3 minutes | about 60 | about 350 |
| Music without the voice | about 4 minutes | about 60 | about 350 |
| Both | 8.2 minutes | about 30 | about 180 |

- **Free:** Vercel gives [5 hours of computing time](https://vercel.com/docs/sandbox/pricing) each month. The website stops a little earlier by itself, after 270 minutes, and says when there is room again. No bill comes.
- **Pro:** $20 a month, and [$20 of usage are included](https://vercel.com/docs/plans/pro-plan). One song costs at most about 5 cents of it. The numbers in the table count with a limit of 1,500 minutes, so the usage stays below the $20.
- **Longer songs** need more: 12 minutes with both are about 20 minutes of computing time.
- **Changing the key costs nothing.** Your own phone does it.

---

## Why not a server by the month

You can also rent a computer for a whole month, for example at DigitalOcean. For this project that would be the wrong choice today:

| | A server for each song (ours) | One server by the month |
| --- | --- | --- |
| Nobody makes a song | costs nothing | costs the same |
| Five people at once, before the Sunday service | five servers, all fast | they wait in a line, or all get slower |
| Updates and safety of the computer | Vercel does it | you do it yourself, every month |
| Your song afterwards | is gone together with the computer | has to be deleted by our program |
| Good for | a few songs a day | many songs, all day long |

If one day songs are made around the clock, it is worth counting again. The program itself would run there too: it is normal Python.

---

## When something goes wrong

| What happens | What we do |
| --- | --- |
| Your phone falls asleep | The server goes on without it. The page finds the result later. |
| The server is already gone | The page takes the copy from the store. |
| The song did not arrive | The page asks which pieces are missing and sends only those. |
| The page was closed while sending | The server waits for 20 seconds. Then it may be stopped, so it does not block your next song. |
| The music worked, the pads did not | You get the music, and a sentence that says why there are no pads. |
| Nothing worked | The song is not counted. |

All cases: [when the phone falls asleep](06-the-website.md#when-the-phone-falls-asleep).

---

## What happens to your song

- It lies **only** on the server that works for you, and is deleted from the disk as soon as it was read. The server itself is gone after 12 minutes at the latest.
- The **finished files** stay in a private store for one to two days, so a phone that slept can still get them. Then they are deleted automatically.
- Every server has **two keys**, long secret words. One answers *how far are you?*, the other opens the files. The page gets the second one only after your song was counted.
- **On your own computer** there is no rented server at all. The same program runs there, and nothing leaves it.

---

## Change something

| You want | Do this |
| --- | --- |
| More songs in a month, on Vercel Pro | set `MONTH_MINUTES=1500` in Vercel and deploy again |
| More or fewer songs at the same time | set `AT_ONCE` |
| Another program on the servers | change `backend/app` and deploy. No new photo is needed |
| Another package or model | change `backend/requirements.txt` or `separate.py`, then take a new photo: `cd frontend && npm run server-image` |
| Servers in Mumbai | `npm run server-image -- bom1`. They need about 30 % more computing time |

The code: [`machine.cloud.ts`](../frontend/lib/machine.cloud.ts) orders, asks and stops the servers. [`main.py`](../backend/app/main.py) is the small program that answers on them.
[`limits.ts`](../frontend/lib/limits.ts) knows how many songs are allowed. All settings: [the website](06-the-website.md#all-settings).
