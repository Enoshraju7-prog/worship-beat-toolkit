---
name: extract-worship-beat-loops
description: Extract actual drum grooves and matched fills from a supplied song, review the opening and repeating grid, and export numbered live sampler pads. Use for song-to-loop and Remixlive pack requests; full-mix key transposition is a separate operation.
---

# Extract worship beat loops

This skill says what a good pack is. For the commands, the order of work and the tests, use `../worship-beat-field-notes/SKILL.md` with its scripts `wb.py` and `loops.py`. Read `../../docs/05-musical-rules.md` for the musical decisions. If one song needs no special wishes, the automatic way in `../../docs/01-quick-start.md` (part B) is faster: it makes the whole pack from a link or a file. Plan for a person to listen between the first cuts and the final file.

- Preserve the actual source and complete separated stem. Inspect existing job state before downloading, installing or separating again.
- Use supplied/authorized media. Never substitute generated drums for a requested song; the made-up songs in the tests are for software tests only.
- Audit the opening motif independently. A cleaner later recurring groove can lose the opening's first attack, pickup or rotation. Include two opening repetitions in an audition.
- Test competing pulse interpretations and local timing across the performance. Keep notation meter separate from sampler cycle grouping. A BPM estimate is a proposal.
- Compare repeating whole patterns; internal A/B variation can be intentional. Do not invent a new pad for every stem-leak difference.
- Prefer source-adjacent main → fill → return → following-main cuts. A short fill and its combined fill/return should share the same processed raw prefix. Never snap the two endpoints independently.
- Apply canonical sample lengths, short edge fades and one shared gain. Review the first intended attack and several repeats. Technical file validation is separate from listening suitability.
- Default to three vertical columns with five or six horizontal rows, leaving spare cells empty. Name importable files only by two-digit number. Put roles, source times and routes in the guide/manifest.
- Keep full-groove replacement routes within a column when possible. One Shot does not automatically recall a main. Different columns can overlap; do not promise mutual exclusion without checking the app.
- Export drafts for audition; record approval only from an actual listening decision. Changing cuts, timing or layout invalidates it. Do not label automatic proposals listening-approved.
- Retain every referenced native archive asset, including the empty Song-mode file. Report import/playback/export/re-import and mobile-device status separately from ZIP validation.
- Keep song-specific BPMs, lyrics and timestamps in that job's metadata. Reusable lessons belong in the guide; they do not authorize publishing songs or changing unrelated settings.

For what is tested and what is not, read `../../docs/07-testing.md`. Treat automatic role names and section labels as provisional until checked against the actual performance.
