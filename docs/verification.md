# Verification: what each check establishes

This release records file correctness, musical review and device behavior separately. No single green test establishes all three.

## Software acceptance

The automated suite covers canonical sample lengths, finite PCM, edges/peaks, decoding, manifest hashes, native asset references, three-column placement, corrupt stems, invalid selections, review invalidation, interrupted decode retry, pickup phase, multiple pulse groupings, tempo changes, phase edits and source-adjacent retiming. Generated fixtures are used for reproducible software checks, not as substitutes for song extraction.

The local app tests open the actual Streamlit script, build an audition pack through its draft-export control, save, approve and preview with a shift, and switch between two songs. The download tests use a pretend video on a local server that refuses copies of the sound on request; they never contact YouTube. The command-line fixture walkthrough exercises preparation from an explicitly declared already-separated source. A separate short real-audio inference check tests the checkpoint/runtime loader; it does not establish musical quality for an entire recording.

## Local release results — 25 October 2026

Environment: macOS Apple Silicon, CPython 3.13.9, FFmpeg available on PATH. Exact Python dependency versions are in `requirements/macos-arm64-py313.txt`.

| Check | Result |
| --- | --- |
| Isolated normal package installation, with app and separation extras | Passed; `pip check` reports no broken requirements |
| Automated suite including the actual Streamlit app | **33 passed** |
| Installed CLI `doctor` | Core ready; optional app and separation modules found |
| Generated project → draft export | Passed |
| Generated stem → prepare/analyze/propose → draft export | Passed using `--already-drums`; no claim of neural extraction for a generated fixture |
| Real eight-second audio → verified drum-specialist checkpoint → CPU separation | Passed; resulting stem retained only in the local test workspace |
| Wheel and source distribution build | Passed |
| Local Markdown links and skill frontmatter | Passed |

The eight-second model check uses actual supplied audio, not generated pulses, and verifies runtime compatibility. It is a short integration check, not full-song listening approval. Model weights were reused only after their full checksum was verified.

The setup script installs the package normally rather than in editable mode. During testing, this Mac's Python skipped the editable installation's hidden `.pth` file; normal wheel installation avoids that dependency on startup path-file handling.

## Loop tool (`loops.py`) — 25 December 2026

| Check | Result |
| --- | --- |
| Automated suite with the new loop tests | **34 passed**; the Streamlit app test was skipped here because Streamlit was not installed, CI runs it |
| Made-up song: two loops, one section started 1 ms late, noise on top | Loops recovered (0.99 and 0.94 alike), the late section found to 0.5 samples, a pad starting on the wrong bar is caught |
| `repeat` on eight real drum tracks | Five played-back loops, three without; see the table in [played-loops](../skills/worship-beat-field-notes/references/played-loops.md) |
| `solve`, `pads`, `proof` on two real recordings | Every pad sits on the recording |
| A loop left out of the map on purpose | Medley: right length named (14 bars). Nazarethu Vaada: flagged, but with the wrong length (1 bar, really 4) |
| `wb.py check` and `pack` on those pads | No issues; archive intact, embedded WAVs identical, project quantize read back from the file |
| Someone listened to the rebuilt pads, or opened them in Remixlive | **Not done** by these checks |

## Following the README as a newcomer — 26 December 2026

A fresh copy from GitHub on a Mac with an M4 chip, Python 3.13.9.

| Check | Result |
| --- | --- |
| The install lines of `scripts/setup_mac.sh` | Passed in under seven minutes, 1.3 GB. Python 3.13 and FFmpeg were already there, so the Homebrew part was not run |
| First start with an empty home folder | Works after pressing Return at the e-mail question; then the browser opens by itself |
| Test project: export, validate, open in the app | Passed |
| Buttons in the app: previews, approval, final export | Passed. After a change the final export is refused until the pack is approved again; old packs stay |
| 75 seconds of a real song from a file: prepare, draft pack, validate | Passed, prepared in 60 seconds. It proposed 69 BPM for a song at 138; the right value was third in the list of candidates |
| A YouTube link with the plain installation | **Failed**, HTTP 403. Repaired, see the next section |
| The same link after adding `yt-dlp[default]`, with Deno present | Passed |
| Way B: environment and both skills through links; `loops.py repeat`, Demucs and `wb.py check` started from there | Passed |
| Shift box in the app | **Fault found**: the value was added again at every save. Repaired, see the next section |
| Opening a pack in Remixlive, listening | **Not done** by these checks |

## Two faults repaired — 26 December 2026

**YouTube links.** The 403 comes and goes: about 90 minutes later the old installation worked again, five times out of five with the same link. Two things made it weak. Without `yt-dlp-ejs` and Deno it got the sound from one source only, and it gave up at the first refusal. Now both parts are installed with the toolkit, and a refused copy of the sound is replaced by the next one.

**Shift box.** The number stayed in the box after saving, so the next save added it again. Now the box is empty after every save.

Same Mac, Python 3.13.9. Homebrew's own Deno was hidden from all these runs.

| Check | Result |
| --- | --- |
| Automated suite | **52 passed**. Four new app tests and seven new download tests fail on the old code, as they should |
| New installation with the pinned versions | Passed, 1.4 GB. `doctor` reports `youtube_ready` |
| Update of an older installation with the lines of the setup script | Passed. `doctor` then reports `youtube_ready` |
| 40 seconds of a YouTube link: prepare, draft pack, validate | Passed, prepared in 43 seconds |
| The same link, the best source refused on purpose | Old settings: HTTP 403. New settings: the next source, also about 130 kbps |
| A long live stream, first bytes only, with and without a refusal | Passed |
| Shift box in a real browser: save, save again, double click, preview, approve, approve again | Every shift was added once. The preview saved nothing. The approval stayed valid |
| App and download tests with Streamlit 1.50, the version for Intel Macs | 18 passed, on an Apple chip |
| Opening a pack in Remixlive, listening, the Homebrew part of the setup script | **Not done** by these checks |

## The right pack for every song, and Intel Macs — 26 December 2026

**Wrong pack.** When a second song was opened in the same page, the app still offered the pack of the first song. The tick "I listened" stayed on, and speed, pads and placement that were not saved went along to the second song. Now every song has its own fields, pack, tick and note. Changes that were not saved are dropped when another song is opened.

**Intel Macs.** Two things were wrong. Homebrew no longer has ready-made programs for Intel Macs, so it built Python there itself, and then the setup stopped with an error. And the old list named only eleven versions, so other parts could come in versions that do not run on Intel Macs. Now the setup script gets a ready-made Python and FFmpeg without Homebrew, and the list names every part.

| Check | Result |
| --- | --- |
| Automated suite | **58 passed** with the Apple chip versions (Python 3.13, Streamlit 1.66) and with the Intel versions (Python 3.11, Streamlit 1.50). Four of the new app tests fail on the old app, as they should |
| App in a real browser, both versions: a song with a pack, a tick and unsaved changes, then another song | Every song showed only its own pack. The tick and the approve button were off, and the unsaved changes did not come along |
| Apple chip version also: from that song to one from an upload, then to one from a file path, then back to the first song | Passed. The upload box was empty again, so the next song could not get the old file |
| Old setup script on two Intel Macs at GitHub, macOS 15 and 26 | **Failed** after about 30 minutes |
| New setup script on such Macs, without FFmpeg and Deno before | Passed in about two minutes, and in 9 and 13 seconds when it ran again. `doctor` reports `core_ready` and `youtube_ready` |
| All tests of that moment (52), a test pack, and a real separation of 36 seconds on the same Intel Macs | Passed. Preparing took two and a half and three and a half minutes |
| Setup script and all tests on a Mac with an Apple chip at GitHub. Homebrew was there, Python 3.13 and FFmpeg were not | Passed in under three minutes |
| Intel programs on a Mac with an Apple chip (Rosetta), Homebrew hidden: setup script, the app in a browser with an upload and a real separation, a YouTube link of 19 seconds | Passed |
| The app in a browser on a real Intel Mac, opening a pack in Remixlive, listening | **Not done** by these checks |

Rosetta runs Intel programs on an Apple chip. That shows that the right programs are there and fit together, but it is not an Intel Mac.

## What remains a listening/device decision

| Claim | Status / evidence required |
| --- | --- |
| Correct pallavi/charanam labels for a new song | Human must check against that performance |
| Clean separation and appropriate fills | Human must hear the actual stem and repeated/transition demos |
| Every possible compound rhythm or improvised performance is resolved | Not claimed; automatic proposals are conservative |
| Desktop Remixlive import, playback, export and re-import | Pending for this toolkit release |
| iPhone/iPad import, playback and sharing | Pending; test the actual device |
| Work on an Intel Mac at home, with the app in its browser | Pending; the setup script, the tests and a separation ran on Intel Macs at GitHub |
| Perfect isolation or studio-quality reconstruction | Not claimed |

## Reproduce the offline checks

```bash
python -m pip install '.[app,dev]'
pytest -q
python -m build
python scripts/make_demo_project.py --out jobs/software-demo
worship-beats export jobs/software-demo/project.json --draft
worship-beats prepare jobs/software-demo/stems/drums.wav \
  --already-drums --job jobs/software-analysis --bpm 120 --pulses 4
worship-beats export jobs/software-analysis/project.json --draft
```

Lightweight GitHub Actions tests run core checks on Python 3.11 and 3.13, plus a Python 3.13 app job, without downloading neural models or songs. When the setup script or the version lists change, an Intel Mac at GitHub runs the setup script, all tests and a demo export. Installation itself needs network access; the tests use local generated fixtures.

Keep `validation.json` with each pack. Its technical `passed` field is separate from `human_listening_approved`, `actual_app_round_trip_verified` and `mobile_verified`. A draft export never claims listening approval.
