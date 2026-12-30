# When a beat is wrong

No program hears every song right. This page tells you what you can do, what happens when you report a song, and how a report makes the engine better.

- [First try the buttons](#first-try-the-buttons)
- [Report it](#report-it)
- [What is sent, and who can hear it](#what-is-sent-and-who-can-hear-it)
- [For the owner: listen to the reports](#for-the-owner-listen-to-the-reports)
- [From a report to a better engine](#from-a-report-to-a-better-engine)
- [Why it does not learn by itself](#why-it-does-not-learn-by-itself)
- [Why the reports get only a small room](#why-the-reports-get-only-a-small-room)

---

## First try the buttons

Most mistakes are one of two kinds, and the page can repair both in about half a minute. Open **Does the beat feel wrong?** below the pads:

| It feels like this | Press |
| --- | --- |
| Too slow, you want to clap twice as often | **Double** |
| Too fast, you want to clap half as often | **Half** |
| The pads start one beat too early or too late | **One beat later** or **One beat earlier** |

A correction is not counted as a song.

## Report it

Is it still wrong? Press **Still wrong? Report it**. Choose what is wrong, write a few words if you like, and press **Send the report**.

| You can choose for the pads | And for the music without the voice |
| --- | --- |
| Too fast or too slow | The voice is still in it |
| It starts in the wrong place | Music is missing |
| Beats and fillers are mixed up | It sounds bad |
| A loop stumbles | |
| Other instruments are in it | |

- **A place helps a lot,** for example: *the filler at 2:10 comes too early*.
- **No beat was made at all?** The message has its own button: **Should this song work? Report it**.
- **Later is fine too.** The last song with beats and the last one without the voice stay on your device, so you can still report it tomorrow.
- **On your own computer** there is no such button. The engine is yours there.

## What is sent, and who can hear it

```mermaid
sequenceDiagram
  participant P as Your phone
  participant V as The website
  participant B as Private store
  P->>P: you press "Send the report"
  P->>V: what is wrong, your words, which song
  V->>V: is this really your song? Is there room?
  V->>B: your words, and the finished beat
  V-->>P: a link that can do only one thing: store one sound
  P->>B: the part of the song you chose
  Note over B: deleted after 60 days
```

- **Nothing is sent before you press the button.**
- We get the part of the song you chose, the beat that came out, your words, and the corrections you tried. **Not** your name and not your e-mail address.
- **Only the owner of the website** can open it. It is never published.
- After **60 days** the website deletes it by itself. The owner may keep a copy longer on their own computer, to test new versions with it.

## For the owner: listen to the reports

Open the website where you are [the owner](06-the-website.md#you-are-the-owner), then **Your shop** → **Reports from visitors**, or the address `/reports`.

For every report you see the name, the day, what is wrong and the visitor's words. Tap it, and you can play **the song** and **the beat it gave**, one after the other.
For some songs the player can only guess the length, because a bare AAC file does not say it. Then a place in the song can be some seconds off.
You can save both files and delete the report.

> The corrections that a visitor tried are shown as well, for example *speed doubled*. That is often the answer already.

## From a report to a better engine

Every report becomes a **test song**. You need the project on your own computer, and `BLOB_READ_WRITE_TOKEN` in `frontend/.env.local`:
[put your own copy online](06-the-website.md#put-your-own-copy-online).

**1. Bring the reports home.** New ones get a folder each in `reports/`. Git ignores this folder, because the songs belong to other people.

```bash
cd frontend && npm run reports
```

| In the folder of a report | What it is |
| --- | --- |
| `song.aac` (or `.mp3`, `.m4a` …) | the part of the song |
| `website.rmxl` or `website.mp3` | what the website made of it |
| `report.json` | what is wrong, the visitor's words, start and end, the speed and all pads |

**2. Let today's engine try them all:**

```bash
cd ../backend && .venv/bin/python try_reports.py
```

It says for each song what the visitor heard, what the website gave, and what the engine gives now. This is a made-up example:

```text
2026-12-30-d90ba0  My Song  (beats)
  visitor:  Too fast or too slow. You clap only half as often.
  website:  148 BPM
  now:      74 BPM, 9 pads: 148 BPM -> 74 BPM
```

The new file, `now.rmxl`, lies next to the old one. Listen to both.

**3. Find the reason and change a rule.** Which file it is depends on the mistake:

| Visitors say | Look here |
| --- | --- |
| Too fast or too slow, wrong place | [`grid.py`](../backend/app/grid.py): speed and beat 1 |
| Beats and fillers are mixed up | [`pads.py`](../backend/app/pads.py): what is a beat, what is a filler |
| A loop stumbles | [`pads.py`](../backend/app/pads.py) chooses the bars, [`cut.py`](../backend/app/cut.py) cuts them |
| Other instruments are in the beats | [`repeats.py`](../backend/app/repeats.py): did it find the repeats? Then [`separate.py`](../backend/app/separate.py) |
| The voice is still in the music | [`track.py`](../backend/app/track.py) and [`separate.py`](../backend/app/separate.py) |
| Nothing was made | [`workflow.py`](../backend/app/workflow.py): the sentences and when they appear |

**4. Run the script again.** The reported song should be right now, and **the other songs should say** *same speed and same beat 1*. Then run [the tests](07-testing.md) and publish.

## Why it does not learn by itself

The three listening programs in the engine were trained by researchers with a very large number of songs. A few reports are far too little to train them again, and a wrong
report would even make them worse. So we use the reports in another way:

- **as test songs:** each one is a question with a known answer
- **for the rules around the programs:** half or double speed, beat 1, what counts as a filler. These rules are normal code, and one good example can show what is missing.

It is slower than learning by itself, but every change can be checked and explained.

If one day there are **many hundred** reports with clear corrections, they could be used to train the beat finder further. That would need the permission of the people who own the songs.

## Why the reports get only a small room

The private store also **counts the songs** of all visitors. On Vercel's free plan it has [monthly limits](https://vercel.com/docs/vercel-blob/usage-and-pricing), and when one of them is
used up, the whole store is closed for 30 days. Then nobody could make a song any more. Therefore:

| Limit | What happens then |
| --- | --- |
| One report for each song | A second one replaces the first. |
| A sound of at most 60 MB | A bigger one is not sent, only the beat and the words. |
| 400 MB for all reports together | New reports keep only the words. |
| 150 reports | The page asks the visitor to try again next week. |
| 60 days | The store deletes the report by itself. |

The code: [`report.ts`](../frontend/lib/report.ts) is the part on the page, [`reports.ts`](../frontend/lib/reports.ts) the part on the server, and
[`report.test.ts`](../frontend/tests/report.test.ts) checks that nobody else can read a report.
