# The website

How https://worship-beats.vercel.app works behind the page, which rules it has, and how to run your own copy.

- [What happens to one song](#what-happens-to-one-song)
- [Big videos](#big-videos)
- [When the phone falls asleep](#when-the-phone-falls-asleep)
- [One free song](#one-free-song)
- [You are the owner](#you-are-the-owner)
- [Friends and family without a limit](#friends-and-family-without-a-limit)
- [A private page: your own Mac makes the songs](13-your-private-page.md)
- [Selling songs](#selling-songs)
- [What it costs to run](#what-it-costs-to-run)
- [Why there are no YouTube links](#why-there-are-no-youtube-links)
- [When a beat is wrong](12-when-a-beat-is-wrong.md)
- [What is remembered](#what-is-remembered)
- [All settings](#all-settings)
- [Put your own copy online](#put-your-own-copy-online)
- [Go back to an older version](#go-back-to-an-older-version)
- [The parts of the page that move](#the-parts-of-the-page-that-move)

---

## What happens to one song

```mermaid
sequenceDiagram
  participant P as The page
  participant V as Vercel function
  participant S as Server for this one song
  participant B as Private store
  P->>V: who am I? Sign in with Google
  P->>P: a big file? Take out only the sound of the chosen part
  P->>V: I have a song of 4 minutes and want the pads
  V->>V: Signed in? A free song left? Is there room?
  V->>S: start (from a saved image, with backend/app)
  V-->>P: address of the server + a key
  P->>S: the song, in up to 6 pieces at the same time
  S->>S: the steps for what was ordered
  S->>B: a copy of the finished file
  P->>S: how far are you?
  S-->>P: finished
  P->>V: my song is finished
  V->>S: is that true?
  V->>V: count one song
  V-->>P: the key to the file
  P->>S: give me the .rmxl or the MP3
  Note over P: the pads open at once,<br/>and each one plays as soon as its sound is here
  P->>P: another key? The page does it alone
  Note over S: deleted after 25 minutes at the latest
  Note over B: the copy is deleted after 1 to 2 days
```

- **First sign in, then choose a song.** Before that the page has no box for a file, and the website starts no server.
- **Every song has its own server**, a [Vercel Sandbox](https://vercel.com/docs/sandbox) with four processors. Songs cannot get in each other's way, and the recording is gone together with the server. All about them: [the rented servers](11-the-servers.md).
- **The song never goes through the website itself.** The page talks to the server of the song directly.
- **There are two keys:** one to ask how far it is, one for the file. The page gets the second one only after the song was counted.
- **The pads open before the file is complete.** The server's answer *finished* already says which pads there are, so the page shows them at once. Each pad lights up when its own sound has arrived. Only *Send*, *Download* and a correction wait for the whole file. The music without the voice opens when all of it is here.
- **Pads and music are two orders.** Each tab makes one thing and counts its own songs.
- **Corrections** (speed, beat 1) run on the same server, as long as it lives. They are not counted.
- **Another key** for the music is made by the page itself. It needs no server and is not counted: [how the key changes](10-music-without-the-voice.md#how-the-key-changes).

## Big videos

A video of a church service is big because of its **pictures**. The engine never looks at them. So the page does not send the video at all:

```mermaid
flowchart LR
  V["Your video<br/>698 MB, 15 minutes"] --> D["<b>Your own phone</b><br/>takes out the sound<br/>of the chosen part"]
  D --> S["20 MB of sound<br/>travel to the server"]
  D -.-> X["The pictures<br/>stay on your phone"]
```

- **It takes one or two seconds.** Nothing is encoded again. The sound is copied out of the file as it is, so it does not lose any quality.
- **It reads only the places it needs.** In our test with a video of 698 MB it never used more than 180 MB of memory.
- **Files below 6 MB** are sent as they are. There is nothing to win.
- **MP4, MOV, MP3, M4A, WAV, Ogg, WebM, MKV and FLAC** work like this. If the page cannot read a file, for example Apple Lossless, it sends the whole file as before.
- **The limits:** a file of 900 MB and a part of 15 minutes. A longer part would need a server for longer, and more of the [computing time](#what-it-costs-to-run) that everybody shares. Where your own Mac does the work, on [the private page](13-your-private-page.md) and [your own computer](01-quick-start.md#b-your-own-mac), it is 30 minutes.

The code: [`only-sound.ts`](../frontend/lib/only-sound.ts), with the open-source program [Mediabunny](https://github.com/Vanilagy/mediabunny). The browser loads it only when a big file is sent.

## When the phone falls asleep

A phone stops a page as soon as you open another app, and cuts its connections. Sometimes it even throws the page away. So the page follows one rule:
**a broken connection never ends a song. Only a clear answer does.**

| What happens | What the page does |
| --- | --- |
| The answer to *I have a song* gets lost | It asks again with the same random word, and gets the same server instead of a second one. |
| The phone sleeps while the song is sent | The server says which pieces it has. Only the missing ones are sent again. |
| The phone sleeps while the pads are made | The server goes on without the page. |
| The line breaks while the finished pads are coming | The pads stay on the page, and those that are here can be played. Afterwards only the missing part comes. |
| The server is already deleted | The page takes the copy of the pads from the private store. |
| The server was deleted before it had the song | The page starts a new one by itself, up to two times. |
| The page was closed or thrown away | It remembers the song on this device for a day. Opened again, it goes on. |
| The phone changes from Wi-Fi to mobile data | The free song belongs to the connection where the song was started. |

A server without a page would block the visitor's next song. So it has to make room when its page has been silent for 20 seconds and it is not working on a song.

All of this is in one place, [`frontend/lib/talk.ts`](../frontend/lib/talk.ts), and [`frontend/tests/phone.test.ts`](../frontend/tests/phone.test.ts) plays every case through.

## One free song

| Rule | Why |
| --- | --- |
| **Sign in with Google first.** Then you can choose a song. | A private window or another phone does not give a second free song. |
| Every Google account has **two free songs**: one with beats, and one without the voice. | Every song costs computing time. |
| A song counts **when it is finished**. Failed songs, corrections and new keys are free. | Nobody loses the free song because of an error. |
| At most 10 free songs a day from one internet connection. | Many new accounts at one place do not help. |
| 6 tries a day (40 with a code or the plan), one song at a time. | Nobody can block the site for the others. |

The rules are checked on the server, not only on the page. Somebody who changes the page in the browser still gets no server without a sign-in.

**What the website learns from Google:** only that the sign-in is real, and a number for the account. From this number it makes a code that cannot be turned back. It does not keep your name or e-mail address.

**Your own copy of the website** needs this once:

1. Create a client ID of the type *Web application* in the Google Cloud console, as in
   [Google's guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). As *Authorized JavaScript origin* enter the address of your site.
2. Set it in Vercel as `GOOGLE_CLIENT_ID` and deploy again. The page then shows the Google button on its own.

**When a blocker takes the pop-ups away:** some ad and pop-up blockers remove the browser's command for new windows from every `*.vercel.app` page. Google's button then
crashes without a word. The page notices this and lets Chrome ask in its own window instead ([`signin.ts`](../frontend/lib/signin.ts)). If nothing comes back after 12 seconds, it says what to do.

Without `GOOGLE_CLIENT_ID` nobody can sign in. Then the free song belongs to the internet connection. That is weaker: people who share one connection share the free song,
and somebody who changes from Wi-Fi to mobile data gets a second one.

## You are the owner

On your own website there is no limit for you. The page then says **No limit for you**, and shows two pages that nobody else can open: [your shop](#songs-by-upi) and
[the reports](12-when-a-beat-is-wrong.md#for-the-owner-listen-to-the-reports). There are two ways to be known as the owner:

| Way | How | Best for |
| --- | --- | --- |
| **Your Google account** | `cd frontend && npm run -s account-code` asks for your address and prints a code. Put it into `OWNER_ACCOUNTS` in Vercel and deploy again. Then sign in on the page as everybody does | every phone and computer you use |
| **A private link** | `npm run owner-link` writes it to a file. Open it once on each device | a website without Google sign-in |

- **Your address is not saved.** The code is made from the address and your `APP_SECRET`, and cannot be turned back.
- Several owners? Put a comma between the codes.
- **Never share the private link.** Whoever has it is the owner too.
- Vercel's own limit still counts for you: [the computing time of the month](#what-it-costs-to-run). Songs from [your private page](13-your-private-page.md) do not use any of it.

## Friends and family without a limit

Make a code for their Google account in the same way, and put it into `FRIEND_ACCOUNTS` instead. Then deploy again.

| | You, the owner | A friend | Everybody else |
| --- | --- | --- | --- |
| Songs | no limit | no limit | two free songs: one with beats, one without the voice |
| [The private page](13-your-private-page.md) with YouTube links | yes | yes | no |
| Your shop and the reports | yes | no | no |

**A friend made a song before, but you do not know with which account?** The website cannot tell you: it keeps no addresses, only codes. Let your friend sign in and look at the line below the button.
It says *No limit for you* when the account is the right one.

## Selling songs

One song with beats and one without the voice are free. If you want to sell more, there are two ways, and both are switched off at the start:

| | Songs by UPI | A monthly plan |
| --- | --- | --- |
| The customer | pays once, for example ₹799 for 8 songs with beats and 4 without the voice | is charged every month |
| The money | goes straight to your UPI ID | goes through Razorpay, which keeps a fee |
| Your work | you check each payment and send a code | none |
| You need | a UPI ID and a WhatsApp number or an e-mail address | a Razorpay account and Google sign-in |

If both are switched on, the page offers the songs by UPI.

### Songs by UPI

You do everything on the page **Your shop**, best on your phone. Sign in as [the owner](#you-are-the-owner), then tap *Your shop* at the top.

![Three phone screens: the customer pays 799 rupees with a QR code, you make the code, the customer gets an invoice](images/shop.jpg)

**Set it up, once**

1. Fill in the settings: price, songs with beats, songs without the voice, days, your UPI ID, the name on the invoice, and how customers reach you.
2. Tick *I am not registered for GST* only if that is true. The invoice then says that no GST is charged.
3. Tick *Sell songs on the website* and save. From then on, visitors can buy. Before that they see the price with the words *Coming soon*.

**A new price?** Two PDFs on the website name it too. The introduction takes it from `START` in [shop.ts](../frontend/lib/shop.ts), and in the small guide it stands on the last page of
[guide.html](first-song/guide.html). Change both, run `bash docs/introduction/make.sh` and `bash docs/first-song/make.sh`, and put the website online again.

**For every sale**

```mermaid
sequenceDiagram
  participant C as Customer
  participant Y as You
  participant S as Your shop
  C->>Y: pays by UPI
  C->>Y: name and reference number, on WhatsApp
  Y->>Y: is the money in my UPI app?
  Y->>S: name, amount and reference number
  S-->>Y: a code and an invoice
  Y->>C: sends both on WhatsApp
  C->>C: opens the link, the songs are ready
```

> **Always look into your own UPI app before you make a code.** A screenshot of a payment can be faked. The website cannot see your bank account.

**Good to know**

- **The code** works on all devices of the customer, and the songs are shared between them. It ends on the last day that the invoice names.
- **The invoice** has the next number (`WB-0001`, `WB-0002`, …), your details, the customer, the date, the amount and the reference number. The customer opens it with a link and can save it as a PDF.
- **One payment gives one code.** The same reference number is refused the second time.
- **Cancel a sale** and its code stops working, and the invoice says so. You send the money back yourself, in your UPI app.
- **New price or more songs?** Change the settings. Codes and invoices that you already sent stay as they are. If somebody still paid the old price, type the amount that arrived, and the invoice shows it.
- **UPI apps differ.** Some do not accept a payment that a website has filled in. The page therefore also shows a QR code and the UPI ID itself.

### A monthly plan

The code for a monthly plan with [Razorpay Subscriptions](https://razorpay.com/docs/payments/subscriptions/) is ready and tested against a stand-in, not
against the real Razorpay. It stays closed until all of these are set: `GOOGLE_CLIENT_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_PLAN_ID` and `PLAN_SONGS`.

- The **price** comes from Razorpay, so the page can never show another one.
- **Who has paid** is asked from Razorpay each time, never from the page.
- The plan belongs to the **Google account** and works on every device.
- After **cancelling**, the paid month still counts.
- On the public site only **live keys** open the plan. Test keys do nothing there.

### Before you take money

- [ ] **Vercel Pro.** Vercel's free plan is for [personal or non-commercial use](https://vercel.com/legal/terms). Switch to Pro first, then raise `MONTH_MINUTES`.
- [ ] **Permission for the songs.** Customers need the right to use the recordings they choose. Say so, as this site does under *Questions*.
- [ ] **Tax.** The invoice is a simple one, without GST. Are you registered for GST, or not sure? Ask an accountant first.
- [ ] **A real test.** Buy from yourself once, with another phone, and cancel that sale again.
- [ ] Only for the monthly plan: a Razorpay account needs [identity documents](https://razorpay.com/docs/payments/business-types-kyc-documents/), and a site with contact address, terms and refund rules.
      [Its terms](https://razorpay.com/terms/) forbid unauthorized copies of music.

## What it costs to run

Vercel's free plan includes [5 hours of computing time](https://vercel.com/docs/sandbox/pricing) for such servers each month. A song of five minutes needs about 5 minutes of it for the pads,
and about 4 for the music without the voice. So there is room for **about 50 songs a month**. When the time is used up, Vercel refuses new servers. It does not send a bill.

The site stops a little earlier by itself (`MONTH_MINUTES`) and says when there is room again. When people pay, free songs may use only 60 % of the time.

**Long parts cost more.** A part of 15 minutes needs about as much as three songs of five minutes.

**The private store has limits too.** On the free plan it allows [2,000 bigger and 10,000 small actions a month](https://vercel.com/docs/vercel-blob/usage-and-pricing). One song needs a handful of them, so the
computing time ends first. But a store that is over its limit is closed for 30 days. That is why [the reports](12-when-a-beat-is-wrong.md#why-the-reports-get-only-a-small-room) get only a small room in it.

On Vercel Pro there are [no free hours](https://vercel.com/docs/sandbox/pricing), but the price of the plan includes [$20 of usage each month](https://vercel.com/docs/plans/pro-plan). A song costs about 5 cents of it at most.
With `MONTH_MINUTES=1500` there is room for about 290 songs, and the usage stays below those $20.

Where these numbers come from, and why not a server by the month: [the rented servers](11-the-servers.md#what-it-costs).

## Why there are no YouTube links

Two reasons, and paying changes neither of them:

1. **YouTube's rules.** Its [terms](https://www.youtube.com/t/terms) do not allow downloading or reproducing videos without permission from YouTube and the owner. A service that does it for everyone breaks them, and
   the music has its own rights too.
2. **YouTube blocks it.** It refuses requests from Vercel's servers. This project does not try to get around that.

On [your own computer](01-quick-start.md#b-your-own-mac) a link works, for your own videos and for recordings you have permission to use. If you run your own copy of the website, there is also
[a private page](13-your-private-page.md) where a link from your phone goes to your own Mac.

## What is remembered

| What | Where | How long |
| --- | --- | --- |
| The song | on the server of this one song | 25 minutes at the latest |
| Only if you report it: the part of the song, the beat it gave and your words | a private store in Vercel Blob. The owner may keep a copy on their own computer | deleted from the store after 60 days |
| The finished files: pads and MP3 | on the same server, and a copy in a private store in Vercel Blob | the copy is deleted by itself after one to two days |
| A code for the visitor, the times of the songs, the number of the plan | a private file in Vercel Blob | until you delete it |
| Only for buyers: name, reference number, amount and date, for the invoice | a private file in Vercel Blob | until you delete it |
| Sign-in, free song and bought codes | cookies on the visitor's device | 400 days |
| Only from [the private page](13-your-private-page.md): the list of songs and the finished files | the private store in Vercel Blob, and a copy of the list in the fast memory of Vercel | 14 days, or until you delete the song |
| Only from the private page: a file that was sent | the private store, until the Mac has it. Then on the Mac | 14 days on the Mac |
| Only from the private page: the songs that this device has fetched, and the last list | in the browser of that device | as long as the song is in the list, or until you sign out |
| The last pads and the last MP3, with the sound that was sent for them | in the visitor's browser | until the next song |
| The music in another key | only on the visitor's device | until the page is closed |

There are two codes for a visitor: one from the Google account, one from the internet address. Both are made with a secret and cannot be turned back. No name, no e-mail address and no
internet address is stored, except the name that a buyer gives for the invoice.

## All settings

Set them in Vercel under *Settings → Environment Variables*, or in `frontend/.env.local` for tests. An example: [`frontend/.env.example`](../frontend/.env.example).

| Name | Needed? | What it does |
| --- | --- | --- |
| `APP_SECRET` | yes | At least 32 random characters. All keys and codes are made with it. If you change it, everybody starts from zero, your private link ends, and links to old invoices stop working. |
| `BLOB_READ_WRITE_TOKEN` | yes | Opens the private store that counts the songs and keeps finished files for one to two days. Vercel sets it when you connect the store. |
| `GOOGLE_CLIENT_ID` | recommended | Switches on sign-in with Google. From then on, visitors sign in before they choose a song. |
| `OWNER_ACCOUNTS` | no | The codes of your own Google accounts, from `npm run account-code`. No limit, and they open the shop and the reports. |
| `FRIEND_ACCOUNTS` | no | The codes of friends and family. No limit, and they can use [the private page](13-your-private-page.md). |
| `HELPER_KEY_NUMBER` | no, 1 | Another number makes the key of [the helper](13-your-private-page.md#is-that-safe) useless, for example when it was lost. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID` | no | Switch on the plan, together with `PLAN_SONGS` and sign-in. |
| `PLAN_SONGS`, `PLAN_TRACKS` | no | How many songs with beats, and how many without the voice, the plan has in a month. |
| `MONTH_MINUTES` | no, 270 | Computing time in minutes that all songs together may use in 30 days. A song of five minutes: 4 for the pads, 8 with the music. |
| `NOTES_IN` | only for tests | Keeps everything in a folder of the store, for example `test/`, away from the real customers. |
| `AT_ONCE` | no, 5 | How many songs can be made at the same time. |
| `BEATS_AT=home` | never on Vercel | Runs the engine on your own computer. `npm run home` sets it. |

## Put your own copy online

You need a Vercel account and [part B of the quick start](01-quick-start.md#b-your-own-mac). Run everything in the folder `worship-beat-toolkit`.

1. **Create the project.** In its settings on Vercel, set *Root Directory* to `frontend` and *Node.js Version* to 26.x.

   ```bash
   npx vercel link
   ```

2. **Create the private store** that counts the songs and keeps finished files, and connect it to the project:

   ```bash
   npx vercel blob create-store my-worship-beats --access private
   ```

3. **Make the secret,** and keep a copy in `frontend/.env.local`, where the scripts look for it:

   ```bash
   npx vercel env pull frontend/.env.local
   echo "APP_SECRET=$(openssl rand -hex 32)" >> frontend/.env.local
   grep '^APP_SECRET=' frontend/.env.local | tail -1 | cut -d= -f2 | tr -d '\n' | npx vercel env add APP_SECRET production
   ```

4. **Prepare the server image.** This saves a server with all Python packages and the three listening programs in your own Vercel account. It takes
   one or two minutes. Do it again only when `backend/requirements.txt` or a model changes.

   ```bash
   cd frontend && npm run server-image && cd ..
   ```

5. **Publish it:**

   ```bash
   npx vercel deploy --prod
   ```

6. **Make yourself the owner,** with [your Google account](#you-are-the-owner) or with a private link. The link is written to `my-private-link.txt`, which git ignores:

   ```bash
   cd frontend && npm run owner-link -- https://your-site.vercel.app
   ```

The beat engine is sent to the server with every song. So a change in `backend/app` needs only step 5.

## Go back to an older version

Nothing that was online is ever lost. Every change is its own step in git, and two good days have a name of their own:

| Name | What was online then |
| --- | --- |
| `online-2026-12-29` | all of Tuesday, 29 December 2026. The private page did not exist yet |
| `online-2026-12-30` | the evening of Wednesday, 30 December 2026, with the private page |

**Only the beats were better before?** Then take back only the six files that make them, on a branch of its own. The page itself stays new:

```bash
git switch -c engine-of-30-december
```

```bash
git checkout online-2026-12-30 -- backend/app/{grid,repeats,pads,cut,separate,workflow}.py
```

Publish it with step 5 above, and double-click `Helper.command`, so that the Mac uses it too. We tried this on 2 January 2027: the packs, the helper and everything around them still work.
Nineteen [tests](07-testing.md) fail then, and each of them is about something that was repaired since: live drummers, soft pads, lost fillers, claps.

**The whole website as it was:** the command `git switch --detach online-2026-12-30`, and then step 5. `git switch main` and step 5 bring today's version back. We have not tried this way.

> For one single song you need none of this. On the private page [the dropdown with the versions](13-your-private-page.md#another-name-and-older-versions) brings the older pads back.

## The parts of the page that move

They show what the tool does, so that nobody has to read much. All of them are drawn by the page itself: there are no pictures or sounds to download, and no song is used.

| What you see | How it works | File in `frontend/` |
|---|---|---|
| The drum kit in the church room. It plays along with the pads, two sticks hit the drums, and you can tap every drum | every hit on the page is called out as the event `drum`; `drum-soon` comes 0.14 seconds earlier, so the sticks are there in time | `components/kit.tsx`, `lib/drums.ts` |
| The dots of the paper join up near the mouse and in waves around a kick or snare | the dots under words are left out, so everything can be read | `components/dots.tsx` |
| The question mark that turns into a picture for every question | all pictures lie on the same net of dots | `lib/figures.ts`, `components/dots.tsx` |
| What happens to your song. It goes round until you touch the slider or press pause | the same dots in three places: in the mix, in their own line, at the end. Then everything runs back like a tape, so no dot ever jumps | `components/story.tsx`, `lib/story.ts` |
| Draw your own beat | eight steps, four drums. *Send this beat* puts the beat into the link (`#beat=…`), *Save as WAV* makes one bar that loops | `components/beat.tsx`, `lib/groove.ts` |
| The page moves with your own song | the page listens to the pads that are playing and finds the kick and the snare | `useEar` in `components/pack.tsx` |

No drawing shows a cross, also not in the bars of the windows. That is a decision of the owner, so please keep it that way.

On a computer the keys Q W E, A S D and Z X C play the nine demo pads. Who has asked their device for less motion sees everything without the movement.
