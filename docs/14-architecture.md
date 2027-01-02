# The architecture, and how to explain it

This page shows the whole system from above: which parts there are, why they are there, and what makes the beats good. It is written for somebody who
wants to understand it quickly, or who has to explain it, for example in an interview.

- [In half a minute](#in-half-a-minute)
- [The big picture](#the-big-picture)
- [The engine: nine steps](#the-engine-nine-steps)
- [The heart: laying repeats on top of each other](#the-heart-laying-repeats-on-top-of-each-other)
- [How it decides, when it is not sure](#how-it-decides-when-it-is-not-sure)
- [Why it is built like this](#why-it-is-built-like-this)
- [How we know that it works](#how-we-know-that-it-works)
- [What it cannot do](#what-it-cannot-do)
- [Explain it with a pen](#explain-it-with-a-pen)
- [Questions that people ask](#questions-that-people-ask)
- [Where to start reading the code](#where-to-start-reading-the-code)

---

## In half a minute

> You give it a song. It gives you the **real drums of that song** as pads: beats that loop, and fillers that play once. You play them live on your phone.
>
> Two ready-made AI models do the hearing: one finds the beats, one takes out the drums. **Everything after that is our own code:** it finds the exact speed and beat 1,
> compares all bars with each other, lays the bars that repeat on top of each other so that the voice fades, chooses beats and fillers, cuts them to the exact length and writes a file for the app Remixlive.

## The big picture

There is **one engine** and **three doors** to it.

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 260, "rankSpacing": 40}}}%%
flowchart TD
  A["<b>Door 1: the website</b><br/>everybody, with a file"] --> W["<b>Website</b><br/>who are you? is a song left?"]
  B["<b>Door 2: the private page</b><br/>you and your family,<br/>with a file or a link"] --> W
  C["<b>Door 3: your own computer</b><br/>with a file or a link"] --> E2
  W -- "starts one server<br/>for this song" --> E1["<b>The engine</b><br/>on a rented server"]
  W -- "the Mac at home asks:<br/>is there a song for me?" --> E2["<b>The same engine</b><br/>on your Mac"]
  E1 --> R["<b>.rmxl</b> for Remixlive<br/>or <b>.mp3</b> without the voice"]
  E2 --> R
```

Doors 1 and 2 also show the finished song with the same parts of the page. So an improvement goes to both of them: [what is the same, and what is not](13-your-private-page.md#what-is-the-same-on-both-pages).

| Part | Its job | Written in | Where it runs |
| --- | --- | --- | --- |
| **The page** ([`frontend/components`](../frontend/components)) | choose, wait, play the pads, change the key | TypeScript, React | your phone or computer |
| **The website functions** ([`frontend/app/api`](../frontend/app/api)) | sign-in, counting, starting a server | TypeScript, Next.js | Vercel |
| **The engine** ([`backend/app`](../backend/app)) | everything about sound | Python, about 3,000 lines | a [rented server](11-the-servers.md), or your Mac |
| **The store** | the counter, a copy of the finished file for one or two days | — | Vercel Blob |

**The engine knows nothing about the website.** A song goes in, a file comes out. That is why the same code works behind all three doors, and why it can be tested alone.

## The engine: nine steps

```mermaid
%%{init: {"flowchart": {"wrappingWidth": 420, "rankSpacing": 22}}}%%
flowchart TD
  S(["your song"]) --> F["<b>1</b> · get the part you chose"]
  F --> H["<b>2</b> · hear the beat"]:::ai --> D["<b>3</b> · take out the drums"]:::ai --> G["<b>4</b> · exact speed and beat 1"]
  G --> R["<b>5</b> · find the bars that repeat"] --> P["<b>6</b> · choose beats and fillers"] --> C["<b>7</b> · cut, and lay the repeats together"] --> K["<b>8</b> · write the file and check it"] --> X([".rmxl"])
  F --> V["<b>9</b> · take out the voice"]:::ai --> M([".mp3"])
  classDef ai fill:#e4dbff,stroke:#6b4fd8,color:#141414
```

Violet steps use a ready-made AI model. All others are normal code with fixed rules.

| Step | File | What it does | In one picture |
| --- | --- | --- | --- |
| 1 | [`fetch.py`](../backend/app/fetch.py) | reads only the part you chose | cutting a page out of a book |
| 2 | *Beat This!* | says 50 times a second: is this a beat? is this beat 1? | somebody who claps along |
| 3 | [`separate.py`](../backend/app/separate.py), *Demucs* | separates the drums from everything else | hearing one person in a crowd |
| 4 | [`grid.py`](../backend/app/grid.py) | the exact speed, beat 1, places where the song jumps | laying a ruler on the song |
| 5 | [`repeats.py`](../backend/app/repeats.py) | which bars are **exactly** the same recording? | finding copies of a stamp |
| 6 | [`pads.py`](../backend/app/pads.py) | chooses beats, fillers and the ending, in three columns | choosing the best photos |
| 7 | [`cut.py`](../backend/app/cut.py) | cuts to the exact length and lays the copies together | scissors with a ruler |
| 8 | [`pack.py`](../backend/app/pack.py) | writes the file, opens it again and checks it | packing, and looking into the box once more |
| 9 | [`track.py`](../backend/app/track.py) | song minus voice, as an MP3 | subtraction |

All steps in detail: [how it works](03-how-it-works.md).

## The heart: laying repeats on top of each other

This is the idea that makes the pads clean.

**The problem.** Drums that were taken out of a finished recording always have a little voice and keyboard in them.

**The gift.** In many worship songs the drums come from a loop: a sampler, a keyboard, a backing track. So the same bar comes back again and again, **exactly the same**. Only the
voice above it is different every time.

```text
bar  9   drums + "line one"
bar 13   drums + "line two"          lay them on top of each other:
bar 17   drums + "line three"   →    the drums are in all of them, so they stay
bar 21   drums + "line four"         every line is in only one of them, so it fades
```

**The difficulty.** The bars must lie on each other to **less than one of the 44,100 values of a second**. A little beside, and the bright hits (hi-hat, clap) become dull. And a real drummer
never plays the same bar twice: two of his bars on top of each other sound like two drummers. So the engine has to be sure first.

| Question | How the engine answers it |
| --- | --- |
| Is it the same recording? | It lays bars on each other at every possible place and measures how alike they are. |
| Is it a machine? | The distances between the repeats must share one clock, to a seventh of a thousandth of a second. |
| Do these two bars have the same instruments? | Kick, body, snare and hi-hat are compared one by one. |
| Is anything lost? | The result is taken away from the single bar. If a drum pattern is left over, a person plays along, and that part comes from the single bar. And every strong hit is compared before and after: if one is missing, the whole pad comes from the recording. |

**How much does it help?** We took three clean drum loops, laid the singing of another song over them and sent that through the whole engine. So we know what the drums *should* sound like:

| Likeness with the true drums | one single cut | all repeats together |
| --- | --- | --- |
| the best place in the sound | 99.8 % | 99.9 % |
| the worst place in the sound, where voices are loud | 75 % | 92 % |

The same idea was used by hand for the best packs of this project. Now the engine does it alone.

## How it decides, when it is not sure

A program that always answers must notice when it may be wrong.

| Doubt | What it does |
| --- | --- |
| **Is it one song, or several?** | It compares the minute before every place with the minute after it. Is there one speed that explains the beats of both? If not, another song begins there. A pack has one speed, so the longest song gives the pads, and the page says where the others are. |
| **How many beats has a bar?** | It lays the drums on top of themselves, moved by 1 beat, 2 beats, up to 14. Where they fit best, the bar is over: 4, 3, 6, 7 or 5. |
| **Is it 70 or 140? Is the bar right?** | It looks how clearly the network heard a bar line at every beat 1. If the count is right, that is close to 100 %. If not, about 25 %. Below 60 % it tries the other ways and takes the clearest. |
| **Where is beat 1?** | The bars vote. A change of beat 1 in the middle of the song costs points. And if a loop repeats exactly, it can have only one beat 1. |
| **Nothing repeats evenly?** | It asks for less, step by step, and takes the most even bars there are. The page then says: *The drums change a lot in this song.* |
| **No drums at all?** | It says so. It makes no pads out of nothing. |
| **It is still wrong?** | You tap *Half*, *Double* or *One beat later*, or you [report the song](12-when-a-beat-is-wrong.md). |

## Why it is built like this

| Decision | The other way | Why we did it |
| --- | --- | --- |
| **Ready-made models for hearing** | train our own | They were trained with a very large number of songs. We could not do it better, and our work is what comes after them. |
| **Fixed rules after the models** | let another AI choose the pads | The same song always gives the same pads, and every mistake can be explained and repaired. |
| **A server for each song** | one server for the month | Nobody makes songs around the clock. A song never waits for another one, and it is deleted together with its server. |
| **The song goes straight to its server** | through the website | Quicker, and the website never has your song. |
| **The phone takes the sound out of a video** | send the whole video | 698 MB became 20 MB. |
| **The Mac at home asks the website** | the website calls the Mac | No door to the home is open. The Mac asks every 10 seconds. |
| **The better voice model only at home** | use it everywhere | It needs three times the computing time. On the Mac that costs nothing, on the rented servers it would use up the free hours. |
| **Another key is made on the phone** | on the server | The music is already there, and it costs nothing. |
| **One file, `.rmxl`** | twelve sound files | Open it and play. No pad has to be put in its place by hand. |

## How we know that it works

| Test | Result |
| --- | --- |
| **49 real recordings**, complete | 48 give pads. The last one is a talk without any drums. It gets a clear sentence |
| **300 random parts** of them, from 20 seconds on | 288 give pads. In the other 12 there are no drums, or hardly any, and the page says so |
| **Loops that run on evenly** | in all 65 loops of twelve songs, the beat at the join is as even as inside the loop |
| **Songs whose drums we know** | the right speed and the right bar in all three, and the likeness in the table above |
| **A song that counts in 7** | first refused, then one beat and fourteen fillers. Since the engine knows bars of 7: seven beats of 9 seconds and nine fillers. No other song changed |
| **Four songs in one recording of 30 minutes** | it finds the places where a new song begins, to within 6 seconds, and makes the same 16 pads as from that song alone |
| **Claps in a live recording** | three of seven beats had them. Since the engine measures how quiet it gets between the hits, it takes the same beat from a clean place: none has them now |
| **Automatic tests** | 108 for the engine, 230 for the website. One of them plays a song made of numbers, whose speed, beat 1 and fillers are known exactly |
| **A live band without a click** | one beat that stumbled. Since every beat has a speed of its own: five beats that run on evenly |
| **Compared with packs made by hand** | the pads are now made in the same way as the best two of them |

More: [testing](07-testing.md).

## What it cannot do

- **It cannot listen.** All numbers above can be good and a pad can still feel wrong. A person has to play it once.
- **A live drummer gets single bars.** They cannot be laid on top of each other, so a little more of the voice stays.
- **It does not learn by itself.** A person hears a report, finds the reason and changes a rule. [Why](12-when-a-beat-is-wrong.md#why-it-does-not-learn-by-itself).

## Explain it with a pen

Draw this, one box after the other, and say one sentence for each:

```text
   phone  →  website  →  one server for this song  →  file  →  Remixlive
                              │
                              └─ hear the beat → take out the drums → speed and beat 1
                                 → find repeats → choose → cut → check
```

1. *"The phone sends the sound of the song. The website only checks who you are."*
2. *"Every song gets its own computer for a few minutes."*
3. *"Two AI models hear the beat and take out the drums."*
4. *"Then our own code finds the exact speed and the bars that repeat."*
5. *"Repeats are laid on top of each other. The drums stay, the voice fades."*
6. *"It chooses beats and fillers, cuts them exactly and checks its own file."*

If you have only one minute, spend it on **number 5**. Nobody expects it, and everybody understands it with the picture of the street: take twenty photos, lay them on top of each other, and the people who walked by disappear.

## Questions that people ask

**"So the AI does it all?"**
No. The models say *"here is probably a beat"* and *"this is probably the drums"*. A pad needs an exact length, the right beat 1, no filler inside and a clean join. That is our own code.

**"Did you write all this code yourself?"**
No, and it is good to say so at once. Most of it was written by Claude, an AI. The idea, the songs, the rules for a good pack and the last word came from Enosh RD. What counts in the talk is that you can explain how it works, and why it was built like this.

**"What was the hardest part?"**
Beat 1, and knowing when two bars are really the same. If beat 1 is wrong, every number looks fine and every pad starts at the wrong place. And if two bars only look the same, laying them together makes the drums dull.

**"How do you test something that you have to hear?"**
With songs whose answer is known. We make a song out of numbers, or we put a clean drum loop under the singing of another song. Then the result can be compared with the truth. The last word still has a person.

**"What happens when it is wrong?"**
Three things: buttons for the most frequent mistakes, a report button, and every report becomes a test song. Five reports are repaired together, a very urgent one at once. After a change, one command runs the engine over all of them again.

**"What happens to the old pads when the engine gets better?"**
They stay. On the private page a song that is made again becomes version 2, and a dropdown brings version 1 back. Better for most songs can be worse for one of them, and only a listener can say so.

**"Would it work for a thousand users?"**
The songs do not get in each other's way, because each has its own server. The limits are money and the number of servers at the same time (five today). Both are settings. The first thing to change would be the plan at the hosting company.

**"What would you do next?"**
Let more musicians judge the pads, and write the same beats for Ableton Live.

## Where to start reading the code

1. [`backend/app/workflow.py`](../backend/app/workflow.py): the nine steps in order, one page.
2. [`backend/app/repeats.py`](../backend/app/repeats.py): the heart.
3. [`backend/app/pads.py`](../backend/app/pads.py): how it chooses.
4. [`backend/tests/test_repeats.py`](../backend/tests/test_repeats.py): what must never break.
5. [`frontend/lib/talk.ts`](../frontend/lib/talk.ts): how the page talks to the server of a song, also when the phone falls asleep.
