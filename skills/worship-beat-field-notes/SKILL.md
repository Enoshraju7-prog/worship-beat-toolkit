---
name: worship-beat-field-notes
description: "The full process flow for turning a worship recording (one song or a medley, from a link and a time range) into a live-ready Remixlive drum pack: separate the drums, find the exact tempo and beat 1, tell a live drummer from played-back loops, then cut single takes or rebuild the loops from all their repeats, keep beats and fillers on separate pads, check, and pack a real .rmxl. Read this BEFORE analysing any song: it lists the ways tempo, meter, bar line, loop choice and checking have gone wrong on real songs, the test that catches each one, and the two bundled scripts that run those tests. Use with extract-worship-beat-loops whenever someone asks for the beat, loops, fills or an .rmxl from a song."
---

# Worship beat field notes

These are findings from real packs that were played in church, written for the next
model that picks this work up. Each rule exists because the obvious approach failed
on an actual song. **Measure, then cut. Never cut on a number you have not tested.**

The companion skill `extract-worship-beat-loops` says *what* a good pack is. This one
says *how to not get it wrong*, and ships the two scripts that do the measuring and checking.

## The flow, start to finish

| # | Step | How | Go on when |
| --- | --- | --- | --- |
| 1 | Get the part that was asked for | audio only, a few seconds extra on both sides, 44.1 kHz stereo WAV | the length fits, and the song's first and last hit are inside |
| 2 | Separate the drums | `demucs ... --two-stems drums`; the voice too if step 5 says loops | the drum track covers the whole part |
| 3 | Exact tempo | `wb.py grid`, then `loops.py repeat` for the last digits | a round number plus a tiny clock error (rules 1, 2, 4) |
| 4 | Beat 1, **per section** | kick and snare beat by beat, re-entries after a stop, where the sung line falls | two of them agree (rules 3, 3b, 3c, 12) |
| 5 | **Loop or live drummer?** | `loops.py repeat` | the verdict is printed (rule 13) |
| 6a | Loops: rebuild | song map -> `solve` -> `pads` -> `proof`, see [references/played-loops.md](references/played-loops.md) | "the map is complete", "every pad sits on the recording" |
| 6b | Live: cut the best takes | `wb.py map` -> `cut` (rules 5-9, 11) | each loop recurs, joins are 0-1 samples |
| 7 | Fillers, each on its own pad | what the recording really has: roll, stop, kick drop, pickup, ending (rule 14) | every filler ends on the next beat 1 |
| 8 | Layout | song order down the columns, 3 columns or one per song (rules 9, 17) | every pad can be reached without leaving its column |
| 9 | Check and pack | `wb.py check`, `wb.py pack`, and the companion skill's `validate_loop_pack.py` if it is installed | no issues, the file inside the `.rmxl` is the file that was checked |
| 10 | Hand over | song line -> pad order, in plain words | what was **not** verified is said: nobody listened, the app was not opened |

Step 5 is the one that was missing for a long time. Skip it and a loop song gets cut like a
live one: it works, but every pad carries a haze of voice and keys.

## The pipeline for a live drummer

```bash
PY=~/.cache/worship-beat/venv/bin/python        # see "Environment" below
WB=skills/worship-beat-field-notes/scripts/wb.py

$PY -I $WB grid  drums.wav grid.json                 # tempo, drift, meter, bar line
$PY -I $WB map   drums.wav grid.json map.json        # sections, fills, best windows
$PY -I $WB cut   drums.wav grid.json spec.json pads/ # exact-bar pads, one shared gain
$PY -I $WB check pads/                               # format + per-bar + head audit
$PY -I $WB pack  "Song 73" pads/ ~/Downloads/Song_73bpm_pack layout.json demos.json URL --bpm 73
```

`grid` and `map` print evidence and a suggestion. **You decide**, then override with
`--bpm`, `--bpb`, `--div`, or by editing `phase` in `grid.json` (leave a `phase_note`
saying what evidence you used). `spec.json` is `{"1": [start_bar, n_bars, "Loop"|"One Shot", "BEAT"|"FILL", "label"], ...}`;
`start_bar` may be fractional, and an optional 6th field fixes the cut offset in ms.
`layout.json` is `{"0": [pad numbers down column 1], "1": [...], "2": [...]}`.

## What goes wrong, in the order you meet it

### 1. The detected tempo is a multiple or a fraction of the real one
A detector reports the strongest pulse, which is often the eighth-note or the half-note.
Every pad then comes out half or double length.

- **Test:** autocorrelate the *kick band* (35–110 Hz flux) at 1, 2, 4, 8, 16 pulses.
  The lag where the kick first repeats strongly is the bar.
- Seen: pulse 146, kick r = 0.03 at 2 pulses, 0.18 at 4, 0.34 at 8 → the song is **73 BPM**.
- Seen: 66.5 reported, real tempo 133 (the user heard it immediately: "4/4 fast").
- A wrong factor of two also shows up as time-stretch corrections that collapse to
  ~0.003% once you fix it.

### 2. The meter is compound, not straight
A 12/8 song cut on a straight-sixteenth grid lands wrong on every subdivision.

- **Test:** autocorrelation at pulse/2 versus pulse/3. `grid` prints this.
- Seen: split-in-3 = +0.38, split-in-2 = −0.11 → 12/8. The onset histogram confirmed it:
  150–266 hits on triplet positions, 12–32 on the straight "and" positions.
- Use 12 slots per bar for pattern vectors in compound time (`--div 3`), 16 in simple.
- A sampler does not care: set project BPM to the dotted-quarter pulse, 4 beats per bar.

### 3. The bar line is in the wrong place
`grid` scores each candidate phase by how sharply section changes land on it (the
right bar line gives clean loud/quiet steps; a rotated one smears them).

- A margin **under ~8%** over the runner-up is not a result. Confirm another way.
- **Fallback:** fold the kick onto 16 slots per bar over a steady section. The
  downbeat slot carries the strongest kick. Seen: 2.9 / 1.9 / 2.5 in three sections at
  the true downbeat versus 0.8 / 0.7 / 0.7 half a bar later, when sharpness gave 1.1%.
- Run the test on the **drum stem**. On the full mix the same song gave a 6.5% margin;
  on the stem, 112%.
- After fixing the phase, downbeat-attack strength (`db` in `map`) should jump to ~2+.
  If it sits below 1, the bar line is still wrong.
- **Third check, and the most direct one:** compute mean downbeat-attack strength over
  all loud bars for each of the candidate phases. Seen on a 12/8 live song where the
  kick fold was flat: 1.57 at one phase vs 1.11-1.19 at the other three, while
  section sharpness had picked a phase half a bar off (7.5% margin).

### 3b. The beat phase itself is wrong
Least-squares fitting the onsets gives the right *period* but can lock its *phase*
onto an off-beat cluster on a busy eighth-note groove. Seen: 0.28 s off when the pulse
was read at half tempo (70.5 instead of 141); every bar-line candidate was then wrong
too, and all of them showed downbeat strength around 0.8.

- `grid` now re-derives the beat phase by scanning onset strength at the fitted period
  and prints the difference. Anything over ~30 ms means the fit drifted.
- `grid` prints three bar-line tests side by side - section sharpness, kick on beat 1,
  downbeat strength - and only picks one when two agree. With no majority, fold kick and
  snare onto the bar by hand. A busy groove whose snare/hat hits every beat gives each
  test a different answer; the kick on beat 1 is the most musical tie-breaker.

### 3c. Two grooves, two different beat 1s (medleys)
One tempo does not mean one bar line. In a medley stretch at a steady 69/138 BPM, the
soft groove had its kick on grid position 0 and the main groove one 138-beat later.
On a single grid every main-groove pad would have started a beat early, and the
whole-song downbeat strength (1.26) only looked "a bit low".

- When downbeat strength is high in some sections (~2) and low in others (~1.2), test
  every shift of beat 1 **per section**, and then per bar (kick at shift 0 vs shift 1,
  smoothed over 5 bars) to find contiguous runs.
- Cut each pad on its own groove's grid: `spec.json` start bars may be fractional
  (`137.125` = one eighth of the bar later). Cut each fill on the grid of the groove it
  leads into, so it lands on that groove's beat 1.
- The nearest onset can be a hi-hat ~25 ms ahead of the kick, so snapping leaves the
  pad's first hit 25-32 ms in. Give that pad a fixed offset as a 6th spec field
  (`[137.125, 2, "Loop", "BEAT", "label", 9.4]`, milliseconds) and re-check.

### 4. The tempo moves
`grid` fits the grid locally in 60 s windows and prints the spread.

- Under ~0.15% → fixed grid, cut straight, **no time-stretch at all**.
- Above that (a live band with no click) → fit a local grid around each pad and
  resample that span onto the canonical bar length. Say so in the manifest.
- Studio and click-tracked live recordings land on round numbers (113.000, 126.004,
  73.002). A round number plus a spread under 0.1% means you can trust the grid.

### 5. Cutting introduces a fake time-stretch
Snapping each end of a cut to its own nearest onset makes the span disagree with the
bar length (seen: 0.2–1.2% "corrections" on a song whose grid was exact). The onsets
it grabs are pickup notes, not downbeats.

- Take **one** offset per pad — the median nearest-onset offset around the *start*
  bar — and apply it to both ends. Span stays exactly N bars. `cut` does this.
- Use onset *peaks* (`backtrack=False`). Backtracked onsets sit ~30 ms early.
- Offsets vary by section (−30 to +14 ms within one song), so the offset must be
  local to the pad, never global.

### 6. Loops are chosen by the wrong score
Picking the most "uniform" window penalises a real two- or four-bar pattern for doing
what it is supposed to do.

- Score a window by **recurrence**: similarity of the whole block to the same-length
  block one window before, after, and two after. `map` prints this as `rep`.
- `rep` under ~0.6 means the drummer is improvising there. Do not ship a loop from it;
  tell the user which part of the song has no pad and why.
- Test one-bar versus two-bar: if bar→bar+2 is more similar than bar→bar+1, the pattern
  is two bars and every loop must be 2 or 4 bars, starting on the **strong** bar.
  The strong/weak phase can flip mid-song, so check it locally, not with one global parity.
- `map`'s fill detector compares each bar to its neighbours. The first loud bars after
  silence get flagged as fills when they are actually the opening groove. Read the
  per-bar table before trusting the label.

### 7. A pad opens with a gap
A beat pad whose first hit is late feels like it starts in the middle. Users notice at once.

- `check` reports, per pad, when the first hit reaches 50% of the clip peak and the
  first-30 ms energy relative to the clip average. Beat pads must be under ~45 ms and
  above ~0.30.
- Seen: a pad started on the weak bar of a two-bar pattern and was silent for 1.3 s.
- If the music genuinely rests on beat 1 (an intro figure that enters on the "and"),
  move the pad to where the figure first hits the downbeat and say so in the guide.
- **A pass is not the end.** `check` flags body spread above 120% as a possible fill
  inside a loop, but a pad at 79% or 119% still has one bar clearly busier than the
  rest. When a multi-bar pad sits high, cut four or five alternative start bars from
  the same section into a scratch folder and `check` them side by side. Seen: 79% → 18%
  and 119% → 69% just by moving the window. In a fill-heavy verse a clean four-bar
  stretch may not exist; ship the best one, make the two-bar pad the recommended loop,
  and say so.

### 8. Your own measurement is lying to you
Three metrics in this project were wrong, and each one nearly caused a rebuild.

- **Per-bar numbers from one shared onset envelope.** librosa ramps the envelope at
  clip edges, so bar 0 reads as an outlier. Compute per-bar values from independent
  audio slices. (Produced false "fill inside the loop" alarms twice.)
- **Over-subtracting a vocal estimate to remove more voice.** Residue got *worse*
  above 1.2× because what remains is a phase-inverted voice. Subtract exactly once.
- **"Vocal bleed" by spectral similarity in 300–3000 Hz.** The two worst-scoring pads
  came from bars with no singing at all — snare and toms live in that band too.

**The habit that caught all three:** before acting on a new metric, find a case where
you already know the answer and check the metric agrees. If the "worst" item is one
that cannot possibly have the problem, the metric is wrong, not the audio.

### 9. Picking good windows is not a pack - build routes
The biggest quality failure so far: mains and fills chosen from wherever they scored
best. Each loops fine on its own, but switching between them sounds like a different
room, and the song's set pieces (stop-time phrases, light breakdowns, the ending) are
missing because they never "score" as loops. The user's verdict: "not good level".

Follow `extract-worship-beat-loops` and its `remixlive-tested-transitions.md`:
- Find the song's sections from lyrics (YouTube auto-captions `te-orig` give usable
  timestamps; use them for timing only) plus drum level, then print a **beat-level**
  table (kick / snare / crash / level per beat) around each transition and read it.
- One column = one passage, in song order: the main from the 2 bars **immediately
  before** the fill, the fill, the fill + return, the main **immediately after** -
  all from adjacent bars. Give every pad in a route the **same cut offset** so the joins
  are exact (check them: 0-1 sample).
- Include the set pieces as One Shots: stop-time phrases, drop-ins, the final ending
  (look past the user's time window if the song's stop is a second later).
- Pad length = n x one rounded bar. Run `validate_loop_pack.py` from the skill; it
  rejects n-bar lengths rounded as a whole.
- **Bar line from transitions, not crashes.** Band re-entries after breaks and the
  final stop mark beat 1. On a 141 BPM medley, crash onsets pointed one beat early and
  a kick fold half a bar late; the re-entries agreed with downbeat strength, which then
  read 2.03 instead of 0.97.

### 10. A long time range may be a worship flow, not a song
"16:30 to 32:45" turned out to be ~15 choruses with prayer between them at one tempo.
A pack of two abstract "grooves" was useless for leading it.
- Read the captions first to list the choruses and where each starts.
- Score every chorus's best 2-bar window on its own beat 1, then group choruses whose
  windows are >= 0.93 similar - each group is one groove; name pads after the chorus.
- Transition pads: 2 bars = the fill + the first bar of the next chorus, ending on the
  next chorus's beat 1 (search bar lines on the destination grid for the most deviant
  preceding bar). Put each one in the column of the groove being left, so it replaces
  that groove, and the user taps the new groove during its second bar.
- Choose the BPM the music feels like (138, not 69) and make 2-bar patterns 2-bar pads.

### 11. Transitions sound awkward between pads in a column

Symptom: each pad loops fine, but going 1 -> 2 -> 3 sounds jumpy ("07 is good but the
transition from 1 to 2 is awkward"). Cause: pads cut from different places in the song,
each with its own cut offset, so a switch lands mid-phrase or a few ms off.

What fixed the joins (Christmas medley 16:30-32:45, V3). The joins were exact, but the user still
rejected that pack: beat 1 was wrong (rule 12). Exact joins do not save a wrong beat 1.
- **A column is one continuous stretch** of the recording, cut into back-to-back 2-bar
  pads. Tapping down the column plays the record in order: soft -> fill -> return -> main.
- **One shared offset per column** (not per pad), so every join is 0-1 samples.
- **Every pad, fills included, is the motif length** (2 bars here), so one quantize fits all.
- **Project quantize = motif length in beats** (`wb.py pack --quantize 8` for a 2-bar
  motif in 4/4). A switch then waits for the end of the pattern. Per-pad quantize stays
  Global, so no numbers appear on the pads. Tell the user they can set it back to 4.

### 12. "Pad 1 starts off-beat" - a pickup or a weak beat was taken as beat 1

Christmas medley V2/V3: the soft groove's "re-entry after a stop" was a **pickup** one
beat before the downbeat, and the build section's loudest hit was on beat 3. Pads cut
there sounded like they started mid-bar.
- Print the groove beat by beat (kick / snare / cymbal per beat) before choosing beat 1.
- A hit right after a short stop can be a pickup; check that the pattern after it is a
  clean cycle (here 3-3-2: hits on 1, 4, cymbal on 7) starting on the NEXT beat.
- Start every pad on the beat the listener hears as 1 (the strongest kick+snare/crash
  at the head of the pattern). If a section's accent is on 3, start that pad on the accent.
- A fill pad only needs to END on the next groove's beat 1; its start may be anywhere.

### 13. The drums may be a played-back loop, not a live drummer

In a 5-song Christmas medley every beat was an audio loop fired from a sampler. One single cut
carried so much voice and keyboard that it was about as loud as the drums above 400 Hz. That haze
is the "clumsy" sound users complain about. Of eight recordings tested, five were loops.

- **Test it before cutting anything:** `loops.py repeat drums.wav --bpm N`. It counts how often a
  bar comes back *exactly* (bright hits, within 0.1 ms). Loops: 4 to 40 times per bar. No loops,
  or only a few copied sections: 0 to 2.
- **Do not use the kick band for this.** An older version of this rule said "0.85 alike at
  60-400 Hz proves it, a live drummer never does that". Both halves were wrong: a tight live kick
  on a click reached 0.69, and the medley itself only 0.79.
- **Then average, do not cut.** Line up every repeat to a fraction of a sample and solve for the
  loop: the drums stay, voice and keys cancel (+10 to +27 dB). Six repeats are enough; three stay
  hazy, so leave that part out and say so.
- **Highs come out weak?** A second loop of another length sits on top (there 8 bars of drums +
  14 bars of bright percussion). `solve --leftover` finds its length.
- **Fillers:** the old beat's last stroke rings about 20 ms over the filler's first hit. Averaging
  removes it, and the filler can start dull. Compare the first hit with the median real take.
- **Final proof:** play the pads along the recording (`proof`). Start each pad at the right bar of
  its own cycle, or the check reports a false failure.

The whole method with a real example: [references/played-loops.md](references/played-loops.md).

### 14. One loop song = a few loops switched on and off

Nazarethu Vaada has four loops: a 1-bar kick, and percussion, hi-hats and shaker of 4 bars each.
The verse starts with the kick alone; the full part is kick + percussion + hi-hats. There is not one
drum roll in it.

- Write down **which loops play in which bars** first. The pads are then the combinations you hear,
  each at the loudness it has in that section. Do not invent a combination nobody played.
- **Fillers are what the recording has.** Here: a 2-bar pickup, a 1-bar stop, a 2-bar kick drop and
  the ending. If there is no roll, say so. A made-up roll sounds like another song.
- A loop can be held on one bar for a while. That is one more section in the map, not a mistake.

### 15. The recording itself can jump

- **Tiny jumps.** In the medley three stretches sat 1.54 ms early and all the rest exactly on
  the clock. You will not hear it, but averaging across it smears every hi-hat. `solve` prints and
  corrects it.
- **Big jumps.** Bethlehemulo Sandadi slips by half a bar at 12:52. After any stop, test beat 1
  again; do not trust one grid for the whole song.
- **The clock error is the same for a whole stream** (three recordings from one service: all 41-42
  millionths fast). If one song of the stream does not fit, check its tempo again.
- A stream that is still live has no normal audio file. List its formats, take the audio-only one
  and fetch just the pieces you need (5 seconds each, counted from the start of the stream).

### 16. The first sound of a bar is not always the kick

- Bethlehemulo has a hi-hat and clap 25-33 ms **before** the kick. Cut at the kick and the pad
  starts without them. Cut before the first of them (there 36 ms early).
- Then look at the pad's **end**: the same early sound of the next bar may already be inside. Fade
  it out on that pad.
- Voice or keys ringing in the last beat of a pad? Clean the highs only, so the last kick keeps its
  body.

### 17. Several songs, a few beats

- Five songs in a medley shared three beats and two fillers. Five packs would have been the same
  pads five times. One pack, one column per song, each in the order that song uses them.
- Give the **order played in the recording** per song (`03 -> 02 -> 03 -> 04 -> 05`): that is what
  someone on stage needs, more than pad names.
- Beat 1 can change inside one song. In Bangaram Adugaledu the second half starts its bar on
  another beat: two grids, and every pad cut on the grid of its own half.
- Beat 1 unclear from the drums? Use the singing: in Dhootha Paata Paadudi one kick turned out to be
  a pickup, and the rhythm of the sung line showed the real beat 1.
- 2-bar pattern (Dhootha)? Every beat 2 or 4 bars long, project quantize 8.

### 18. A programmed kick under a real hand drum

In Nannu Viduvaledayya `loops.py repeat` says PLAYED-BACK LOOPS, with 52 exact repeats per bar. Only the kick
repeats. The tabla on top is played by a person and never comes back the same, except where verse 2
is a copy of verse 1. Averaging would have kept the kick and washed out the tabla.

- **Test:** take the average of the section away and compare what is left, 1 to 8 bars later. Nothing alike
  (here 0.0 to 0.2)? Then it is played. Cut the best real takes with `wb.py`.
- The exact kick still helps: it shows in every bar which beat is playing, and one cut offset fits all pads.
- A low tone between the kicks can be the bass guitar or the big drum of the tabla. Compare it with the
  separated bass: here it was the same note in only 5 % of the bars, so it was the drum.
- A tabla is tuned (here to G). Say so in the guide: in another key its ring can sound a little off.

## Pack rules this user has confirmed

- **Beats and fills are separate pads.** Beats are Loop, fills are One Shot. Never a
  fill baked into a beat loop, never a beat bar baked into a fill.
- **3 columns × 6 rows.** Same column replaces, different columns layer. Put pad 01
  in every column so the main beat is always one tap away without stacking.
- **Leave every Remixlive setting at default.** Project quantize 4 (8 for 2-bar continuous columns, see 11), every pad on
  Global (−1). Per-pad quantize prints numbers on the pad faces; he asked for them gone.
  Remixlive counts quantize in **beats**, not bars.
- WAV files are named only `01.wav`, `02.wav`… — Remixlive prints the filename on the pad.
- **One shared gain for the whole pack.** Loud sections stay louder than soft ones.
  Tell the user the level difference in dB; offer a level-matched version if asked.
- Keep every pad under 20 s. Deliver a real `.rmxl`, not just WAVs.
- Keep the full drum stem (FLAC) and `grid.json` in the pack's `_SOURCE_KEEP/` so a pad
  can be re-cut without separating again.
- When a second version of a song is requested, **measure it from scratch**. Two
  recordings of one song here were 113 BPM with a one-bar pattern and 126 BPM with a
  two-bar pattern.
- State plainly what was not verified. Nothing here can listen or open Remixlive.

## The `.rmxl` format

A ZIP with these at its root (not inside a folder):

```
<PackName>.json      project: name, bpm, quantize, productId
8x6.json             three grids; grid_type 0 is the loop grid, 48 pads by col/line
samples/NN.wav       PCM-16 stereo 44.1 kHz
samples/NN.json      beats, bpm, duration, displayName
samples/Song_8x6.song
```

`playMode` 0 = Loop, 1 = One Shot, 3 = inactive. `beatsOverrided` is the pad length in
beats. Write a fractional BPM as a float — `round(66.5)` silently became 66 once.
`pack` builds from the template in `scripts/rmxl_template/` and re-opens the result to
verify placements, CRC and that embedded WAVs are byte-identical.

## Separation and vocals

- Drums: `demucs -n htdemucs_ft --shifts 1 --overlap 0.5 --two-stems drums`.
- Do not pass `--segment`. htdemucs's maximum is 7.8 s, which is also its default, and
  the CLI only accepts integers.
- The song without the voice, to sing along: see [`remove-voice-track`](../remove-voice-track/SKILL.md).
  An older note here said that Demucs' own `no_vocals` loses 2.3 dB of real music. Most likely Demucs had
  only turned the file down to stop clipping. Check that every separated file peaks below 0.985.
- Chords: detect the key first, but **do not restrict the chord vocabulary to that
  key** — borrowed chords become impossible to find. Settle major/minor by comparing
  the two thirds directly over long sustained windows.

## Environment

```bash
mkdir -p ~/.cache/worship-beat && cd ~/.cache/worship-beat
uv venv --python 3.13 venv
VIRTUAL_ENV=$PWD/venv uv pip install demucs librosa soundfile soxr
```

- Keep the environment and scripts **outside** any temp or scratch directory. A scratch
  venv was wiped three times and rebuilt each time.
- `yt-dlp`: try with no cookies first. Add `--cookies-from-browser <browser>` only if
  YouTube answers with a bot check or HTTP 429.
- Run long separations in the background and never wrap a download in a short timeout.

## Worked examples

| Song / version | Result | What nearly went wrong |
| --- | --- | --- |
| Priyathama Bandhama, Revive | 113.000 BPM, 4/4, one-bar pattern | independent end-snapping faked a 1.2% stretch |
| Priyathama Bandhama, studio | 126.004 BPM, 4/4, two-bar pattern | pads started on the weak bar; no drums for the first 1:59; 2:33–4:28 improvised (rep 0.44–0.58) |
| Sannidhi Sannidhiye | 91.25 BPM, **12/8** | straight-sixteenth grid would have landed wrong |
| Mahima Mahima Na Yesuke | 133 BPM, 4/4 | first read was 66.5 (half tempo); project BPM rounded to 66 |
| Naa Yesayya, Faith Media live | 73.002 BPM, 4/4 | detector said 146; bar line ambiguous by half a bar until the kick fold |
| Sree Yesundu Janminche (medley 0-9 min) | 141.000 BPM, 4/4 | V1 half a bar off and built from best-scoring windows; V2 rebuilt as routes from transitions, with the stop-time phrase, light groove, end fillers and ending |
| Christmas medley 16:30-32:45 | 69 BPM (138 feel), 4/4 | least-squares phase 422 ms off; two grooves with beat 1 one 138-beat apart; hi-hat-before-kick snapping |
| Alla Neredallo, Christmas Eve | 137.004 BPM, **12/8**, live | sharpness picked a half-bar-off phase; downbeat strength settled it |
| Naa Yesayya, Repent Conference | 72.003 BPM, 4/4 | detector said 144; two 4-bar pads passed `check` but sat at 79% and 119% body spread |
| Christmas medley, 5 songs | 149.000 BPM, triplet feel, **played loops** | three beats and two fillers shared by all five songs; a hidden 14-bar layer over the 8-bar drums; averaging dulled the fillers' first hit |
| Dhootha Paata Paadudi | 90 BPM, 2-bar pattern, played loops | a pickup kick looked like beat 1; the sung line settled it. Cut as single takes before rule 13 existed |
| Bangaram Adugaledu | 137 BPM, no loops | beat 1 sits on another beat in the second half: two grids |
| Bethlehemulo Sandadi | 150 BPM, played loops | hi-hat and clap ahead of the kick; half a bar of slip in the middle; one pad had caught the next hit at its end |
| Nazarethu Vaada | 138 BPM, **played loops** | four loops switched on and off, no drum rolls: the fillers are a pickup, a stop, a kick drop and the ending |
| Nannu Viduvaledayya | 87.000 BPM, 4/4, programmed kick + **played tabla** | the loop test said loops, but only the kick was one; 8 beats and 8 fillers cut as real takes |
