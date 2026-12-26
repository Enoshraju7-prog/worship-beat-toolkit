# Command reference

Activate the environment first with `source .venv/bin/activate`, or prefix every command with `.venv/bin/`.

| Command | What it does |
| --- | --- |
| `worship-beats doctor` | Reports runtime, FFmpeg, optional modules and whether YouTube links are ready, without downloading a model |
| `worship-beats prepare SOURCE --job FOLDER` | Retains source, separates, analyzes and saves a draft project |
| `worship-beats review PROJECT` | Opens the local editor for that project |
| `worship-beats review PROJECT --approve --note TEXT` | Records your listening approval for the exact selection |
| `worship-beats export PROJECT` | Exports an approved project to a new timestamped folder |
| `worship-beats export PROJECT --draft` | Exports an explicitly unapproved audition pack |
| `worship-beats validate PACK_FOLDER` | Checks an exported pack's audio, hashes and native archive |
| `worship-beats app` | Opens the localhost app |

Use `worship-beats --help` or `worship-beats prepare --help` for the authoritative flags.

## Preparation options

| Option | Default | Meaning |
| --- | --- | --- |
| `--job` | Required | New job folder, or matching interrupted job with no project yet |
| `--start` | `0` | Excerpt start in the original source |
| `--end` | Source end | Excerpt end in the original source |
| `--bpm` | Propose | Starting pulse interpretation; refined grid still needs review |
| `--pulses` | `4` | Sampler pulses per cycle, distinct from notation meter |
| `--mode` | `drums` | `instrumental` subtracts estimated vocals from the master |
| `--already-drums` | Off | Explicitly skip separation for an existing drum-only source |
| `--shifts` | `1` | 1–4 separation averaging passes; more takes longer |
| `--threads` | `8` | CPU threads used by separation |

`--already-drums` is for an actual existing drum stem or the declared generated software fixture. It is not a way to claim that an ordinary full mix was separated. It cannot be used with instrumental mode.

```bash
worship-beats prepare '/path/to/drums.wav' --already-drums \
  --job jobs/from-stem --bpm 120 --pulses 4
```

## Good to know

- **Times.** `--start` and `--end` count from the start of the original recording. The pad times in `project.json` count from the start of your excerpt. The times in an exported `manifest.json` count from the start of the recording again.
- **YouTube links.** The audio of the whole video is downloaded and then cut. If YouTube refuses one copy of the sound, the next one is taken, good sound quality first. No browser cookies are read. The downloader needs two extra parts for YouTube, `yt-dlp-ejs` and Deno. They are installed with the toolkit, and `worship-beats doctor` shows `"youtube_ready": true` when both are there.
- **Changing the speed.** `target_bpm` is the speed the pads are exported at. If it differs from the recording by less than 0.1 %, the audio is resampled, which moves the pitch by the same tiny amount. Above that, FFmpeg's `atempo` changes the speed and keeps the pitch. All pads from one part of the song are processed together, not one by one.
- **The separation model** is downloaded once, about 84 MB, and its checksum is tested before it is loaded. It lives in `~/.cache/worship-beats/models`. An existing copy in the Torch cache is used too. For another place:

  ```bash
  export WORSHIP_BEATS_MODEL_CACHE="$PWD/model-cache"
  ```

- **After an interruption**, run the same `prepare` line again. A finished download, cut or separation is used again; a half-finished separation starts over. Once `project.json` exists, `prepare` refuses to write over it.
- **The `.rmxl` file** has a grid of eight columns and six rows inside, because Remixlive expects it. The app fills the first three columns.

## Export options and errors

`--out FOLDER` selects a new destination. Existing destinations are rejected. `--draft` bypasses listening approval while marking the result as a draft. A draft remains unapproved even if the underlying saved project previously had an approval record.

Exit code 0 means the operation completed. Code 1 is used by `doctor` for unavailable core capabilities. Code 2 reports a caught input or processing error. Unanticipated programming errors can produce a Python traceback; preserve it when filing an issue, after removing personal paths or private source links.

There is no transposition command in this release. [The transposition guide](transposition.md) explains the separate FFmpeg operation used for key changes.
