# The website

How https://worship-beats.vercel.app works behind the page, which rules it has, and how to run your own copy.

- [What happens to one song](#what-happens-to-one-song)
- [One free song](#one-free-song)
- [The plan](#the-plan)
- [What it costs to run](#what-it-costs-to-run)
- [Why there are no YouTube links](#why-there-are-no-youtube-links)
- [What is remembered](#what-is-remembered)
- [All settings](#all-settings)
- [Put your own copy online](#put-your-own-copy-online)

---

## What happens to one song

```mermaid
sequenceDiagram
  participant P as The page
  participant V as Vercel function
  participant S as Server for this one song
  P->>V: I have a song of 4 minutes
  V->>V: Is there a free song left? Is there room?
  V->>S: start (from a saved image, with backend/app)
  V-->>P: address of the server + a key
  P->>S: the song, in 6 pieces at the same time
  S->>S: the seven steps
  P->>S: how far are you?
  S-->>P: finished
  P->>V: my song is finished
  V->>S: is that true?
  V->>V: count one song
  V-->>P: the key to the file
  P->>S: the finished pads
  Note over S: deleted after 12 minutes at the latest
```

- **Every song has its own server**, a [Vercel Sandbox](https://vercel.com/docs/sandbox) with four processors. Songs cannot get in each other's way, and nothing of a song is left when the server is gone.
- **The song never goes through the website itself.** The page talks to the server of the song directly.
- **There are two keys:** one to ask how far it is, one for the file. The page gets the second one only after the song was counted.
- **Corrections** (speed, beat 1) run on the same server, as long as it lives. They are not counted.

## One free song

| Rule | Why |
| --- | --- |
| Every visitor has **one free song**. | Every song costs computing time. |
| A song counts **when it is finished**. Failed songs and corrections are free. | Nobody loses the free song because of an error. |
| **Without sign-in,** the free song belongs to the internet connection, and a cookie remembers it too. | A private window or another browser does not give a second one. |
| **With Google sign-in,** the free song belongs to the Google account. | It also holds when somebody changes the network. |
| With sign-in, at most 5 free songs a day from one internet connection. | Many new accounts at one place do not help. |
| 6 tries a day (40 with the plan), one song at a time. | Nobody can block the site for the others. |

What it cannot do: without sign-in, people who share one connection share the free song, and somebody who changes from Wi-Fi to mobile data gets a second one.
**Switch on Google sign-in** to close that gap:

1. Create a client ID of the type *Web application* in the Google Cloud console, as in
   [Google's guide](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). As *Authorized JavaScript origin* enter the address of your site.
2. Set it in Vercel as `GOOGLE_CLIENT_ID` and deploy again. The page then shows the Google button on its own.

**You are the owner?** `npm run owner-link` writes a private link. Open it once on each of your devices, and there is no limit for you there.

## The plan

The code for a monthly plan with [Razorpay Subscriptions](https://razorpay.com/docs/payments/subscriptions/) is ready and tested against a stand-in, not
against the real Razorpay. It stays closed until all of these are set: `GOOGLE_CLIENT_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_PLAN_ID` and `PLAN_SONGS`.

- The **price** comes from Razorpay, so the page can never show another one.
- **Who has paid** is asked from Razorpay each time, never from the page.
- The plan belongs to the **Google account** and works on every device.
- After **cancelling**, the paid month still counts.
- On the public site only **live keys** open the plan. Test keys do nothing there.

**Before you take money**

- [ ] Vercel's free plan is for [personal or non-commercial use](https://vercel.com/legal/terms). A paid service needs Vercel Pro.
- [ ] A Razorpay account needs [identity documents](https://razorpay.com/docs/payments/business-types-kyc-documents/), and a site with contact address, terms and refund rules.
- [ ] [Razorpay's terms](https://razorpay.com/terms/) forbid unauthorized copies of music. Customers need the right to use the songs they choose.
- [ ] Try one payment and one cancellation yourself, with test keys on your own computer first.

## What it costs to run

Vercel's free plan includes [5 hours of computing time](https://vercel.com/docs/sandbox/pricing) for such servers each month. A song of five minutes needs about four minutes of it,
so there is room for **about 70 songs a month**. When the time is used up, Vercel refuses new servers. It does not send a bill.

The site stops a little earlier by itself (`MONTH_MINUTES`) and says when there is room again. When people pay, free songs may use only 60 % of the time.

## Why there are no YouTube links

Two reasons, and paying changes neither of them:

1. **YouTube's rules.** Its [terms](https://www.youtube.com/t/terms) do not allow downloading or reproducing videos without permission from YouTube and the owner. A service that does it for everyone breaks them, and
   the music has its own rights too.
2. **YouTube blocks it.** It refuses requests from Vercel's servers. This project does not try to get around that.

On [your own computer](01-quick-start.md#b-your-own-mac) a link works, for your own videos and for recordings you have permission to use.

## What is remembered

| What | Where | How long |
| --- | --- | --- |
| The song and the pads | on the server of this one song | 12 minutes at the latest |
| A code for the visitor, the times of the songs, the number of the plan | a private file in Vercel Blob | until you delete it |
| Sign-in and free song | two cookies on the visitor's device | 400 days |
| The last pads | in the visitor's browser | until the next song |

The code is made from the Google account or the internet address with a secret, and cannot be turned back. No name, no e-mail address and no
internet address is stored.

## All settings

Set them in Vercel under *Settings → Environment Variables*, or in `frontend/.env.local` for tests. An example: [`frontend/.env.example`](../frontend/.env.example).

| Name | Needed? | What it does |
| --- | --- | --- |
| `APP_SECRET` | yes | At least 32 random characters. All keys and codes are made with it. If you change it, everybody starts from zero. |
| `BLOB_READ_WRITE_TOKEN` | yes | Opens the private store that counts the songs. Vercel sets it when you connect the store. |
| `GOOGLE_CLIENT_ID` | no | Switches on sign-in with Google. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_ID` | no | Switch on the plan, together with `PLAN_SONGS` and sign-in. |
| `PLAN_SONGS` | no | How many songs the plan has in a month. |
| `MONTH_MINUTES` | no, 270 | Computing time in minutes that all songs together may use in 30 days. |
| `AT_ONCE` | no, 5 | How many songs can be made at the same time. |
| `BEATS_AT=home` | never on Vercel | Runs the engine on your own computer. `npm run home` sets it. |

## Put your own copy online

You need a Vercel account and [part B of the quick start](01-quick-start.md#b-your-own-mac). Run everything in the folder `worship-beat-toolkit`.

1. **Create the project.** In its settings on Vercel, set *Root Directory* to `frontend` and *Node.js Version* to 26.x.

   ```bash
   npx vercel link
   ```

2. **Create the private store** that counts the songs, and connect it to the project:

   ```bash
   npx vercel blob create-store my-worship-beats --access private
   ```

3. **Make the secret,** and keep a copy in `frontend/.env.local`, where the scripts look for it:

   ```bash
   npx vercel env pull frontend/.env.local
   echo "APP_SECRET=$(openssl rand -hex 32)" >> frontend/.env.local
   grep '^APP_SECRET=' frontend/.env.local | tail -1 | cut -d= -f2 | tr -d '\n' | npx vercel env add APP_SECRET production
   ```

4. **Prepare the server image.** This saves a server with all Python packages and both listening programs in your own Vercel account. It takes about
   a minute. Do it again only when `backend/requirements.txt` changes.

   ```bash
   cd frontend && npm run server-image && cd ..
   ```

5. **Publish it:**

   ```bash
   npx vercel deploy --prod
   ```

6. **Make your owner link** with the address of your site. It is written to `my-private-link.txt`, which git ignores:

   ```bash
   cd frontend && npm run owner-link -- https://your-site.vercel.app
   ```

The beat engine is sent to the server with every song. So a change in `backend/app` needs only step 5.
