# Troubleshooting by what you hear or see

Start with the symptom. Keep the original job and make a new export after corrections.

```mermaid
flowchart TD
    A["Something sounds wrong"] --> B{"Where does it first happen?"}
    B -- "Already in the isolated stem" --> C["Separation issue<br/>Check bleed or try another source take"]
    B -- "Only when a pad repeats" --> D["Cut/grid issue<br/>Check first hit, period and cycle length"]
    B -- "Only when changing pads" --> E["Transition issue<br/>Check matching source neighbors and quantization"]
    B -- "Only after sampler import" --> F["Playback/settings issue<br/>Check BPM, modes, overlap and asset references"]
```

## Installation or startup

**`command not found: worship-beats`**: activate `.venv` or run `.venv/bin/worship-beats`. Do not install into an unrelated system Python to repair a PATH issue.

**`No module named ...`**: run `bash scripts/setup_mac.sh` from the repository. `doctor` reports optional modules independently. Separation needs Demucs/Torch; the browser app needs Streamlit. Python 3.14 is outside this release's supported range.

**Intel Mac: a part cannot be installed or does not start (Torch, llvmlite, pyarrow, NumPy)**: use `bash scripts/setup_mac.sh`. It takes the newest versions that still run on Intel Macs, from `requirements/macos-intel-py311.txt`. They need Python 3.11 and macOS 12 or newer. The list for Apple chips and Python 3.13 do not work there.

**Intel Mac: Homebrew works for a very long time or stops with an error**: you do not need it. Homebrew has no ready-made programs for Intel Macs any more and builds them on your Mac. The setup script gets a ready-made Python and FFmpeg and keeps them inside the toolkit folder. If you ran an older version of the setup script on an Intel Mac, rename the hidden folder `.venv` first (`mv .venv old-venv`).

**Double-click launcher closes**: open Terminal in the repository and run `bash Launch.command` so the error stays visible. Run the setup script first.

**Nothing opens at the first start**: Terminal is waiting. Streamlit, the program behind the page, asks for an e-mail address once. Leave it empty and press Return.

**Port already in use**: an earlier app may still be running. Stop its Terminal with Control-C or launch manually with a different localhost port:

```bash
.venv/bin/python -m streamlit run src/worship_beats/app.py \
  --server.address=127.0.0.1 --server.port=8502
```

## Download or separation

**`HTTP Error 403`, or `YouTube refused to give the sound of this video`**: YouTube offers several copies of the sound and sometimes refuses one. The toolkit then takes the next copy, good sound quality first. Only when all are refused do you see this message.

1. Wait a little and prepare the song again. The same job folder is fine.
2. Update the toolkit: `git pull --ff-only`, then `bash scripts/setup_mac.sh`. After that `.venv/bin/worship-beats doctor` says `"youtube_ready": true`.
3. YouTube changes often. Get the newest downloader: `.venv/bin/python -m pip install -U 'yt-dlp[default,deno]'`.

**YouTube unavailable / sign-in restriction / other HTTP error**: the message names the reason, and a missing part if there is one. If the video asks for a sign-in, supply your own accessible local media. Updating yt-dlp may fix an extractor change; do so in the environment and recheck the job. This tool does not collect browser cookies or bypass access restrictions.

**Model checksum failed**: the checkpoint is rejected before loading. Remove only the damaged model cache entry named in the error and download it again. Do not disable checksum verification.

**Processing seems stuck**: neural separation on CPU can take longer than playback. Look at Terminal's segment progress and CPU activity. A new process starts inference again if the previous inference did not finish; only completed verified stages are reused.

**Vocals, keyboard, guitar or room sound remain in drums**: separation is an estimate. Compare other repeated takes and choose a cleaner one. More shift averaging may help but is not a guarantee. Strong filtering can remove cymbals and body along with the bleed. A different source recording may be the better solution.

**Source is silent / too short**: confirm the excerpt times and play the retained master. The rhythm analyzer needs at least eight seconds of active material and at least six usable cycles. A free-time instrumental intro may need a later steady excerpt.

## Loop timing

**It starts with an unwanted gap**: inspect the first intended attack, source start and pre-attack. The grid may be late, or the chosen source bar may begin with a real rest. Move the whole window while preserving its cycle length.

**It clicks at the repeat**: listen to the repeated demo. Confirm the opening attack is not being chopped. Edge fades reduce discontinuities; they cannot fix a cut in the middle of a sustained unrelated sound. Try another matching take.

**It drifts gradually**: check source cycle period and competing BPM interpretations. Compare opening, middle and later local grids. Do not independently snap both ends to different hits. Fit a correct period and process the related route together.

**It suddenly goes off after one point**: inspect for a tempo change or edit. Use section-specific timing and separate routes across discontinuities. A single global grid is insufficient for some live recordings.

**The BPM seems half/double or 2:3-related**: count the same phrase using each interpretation. Choose the pulse/grouping whose whole motifs and phrase boundaries make sense. Quantization is expressed in pulses, not automatically notation bars. Then prepare the song again in a new job folder with the right **Starting BPM** (`--bpm`). Changing **Project BPM** in the editor does not repair a wrong reading: it makes the drums play faster or slower.

**`Non-contiguous declared route`**: declared adjacent pads must meet in the original audio and share the same source period. Either correct both cuts or remove a route that was never meant to claim source adjacency. A listening sequence can still demonstrate a non-adjacent arrangement without declaring it source-contiguous.

**`Separated fill is not the prefix`**: make the short fill start at the same source location as its combined fill/return, use the same period, and keep its length within the longer cut.

## Remixlive

**Two drums play at once**: full drum pads replace each other. Check Multiple Mode, stop the outgoing column, and keep matched routes in the same vertical column when possible. Different columns can overlap.

**Fill stops and there is silence**: a One Shot does not automatically recall the main. Queue the following main during the final cycle. Alternatively, use an intentionally combined repeating phrase that already contains main/fill/return.

**The WAV sounds correct but the imported pad is wrong**: check project BPM, beat metadata, pitch/time-stretch settings, quantization, Loop/One Shot and Repeat. Compare one pad with the listening demo before changing all cuts.

**Sharing/export fails**: validate the native archive and confirm every referenced asset exists, including `samples/Song_8x6.song`. Import the newly built project, then export and re-import it in the actual app. Complete ZIP references do not by themselves prove a successful app round trip.

**A demo exceeds 20 seconds**: demos are intentionally not sampler pads. Import only the numbered WAV files, each of which must remain under the limit.

## Approval and saved jobs

**Changes are gone after opening another song**: press **Save edits** before you open another song. The app keeps only what is saved in `project.json`, so that nothing from one song ends up in another.

**Export asks for approval again**: an edit changed the selection fingerprint. Audition the updated repeated loops and transitions, then approve with a note. `--draft` remains available for auditioning.

**`Layout must contain every selected pad` / `Invalid routes reference` / `Invalid demo sequence` after deleting a pad**: the number of the deleted pad is still used somewhere. Take it out of the placement table, the routes, the pairs and the demo sequences, then save again.

**Job already exists**: review its `project.json` or choose a new job name. The toolkit preserves decisions and exports instead of overwriting them.

**Asset missing after moving folders**: move the complete job, including source and stems. Relative paths must stay inside the job. An export snapshot alone is not the original editing project.

For a useful bug report, include command, OS/architecture, Python version, `doctor` output, traceback and a sanitized project description. Exclude songs, private links, cookies, model weights and personal filesystem paths unless you intend to share them.
