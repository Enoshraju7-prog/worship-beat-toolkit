# What this project uses, and who made it

The [MIT license](LICENSE) covers the code and the guides in this repository. The programs, models and fonts below are **not** in the repository. They are downloaded
when you install it, and each one keeps its own license.

**Music has its own rights too.** Making pads from a recording does not give you permission to share the recording, the drums or the pack. This repository
contains no songs, no separated drums, no sample packs, no models, no lyrics and no keys. The songs in the tests are made up by a program.

## What does MIT mean?

It is a short permission text that was first used at the Massachusetts Institute of Technology, a university in the USA. In easy words:

| You may | You must | You cannot |
| --- | --- | --- |
| use it, change it, share it and sell it, free of charge, also inside an app that costs money | leave the name of the author and the text of the license with it | complain when it does not work. Nobody promises anything |

- **Why does code need a permission?** Because it belongs to the person who wrote it, like a song. Without a license you may read it, but not build it into your own work.
- **Does it have to be MIT?** No. It has to be a license that fits what you want to do. Apache-2.0 and BSD allow nearly the same. *Non-commercial* does not allow any business, so nothing of that kind is in here.
- **A model needs it twice:** for the code, and for the numbers that it has learned. All models in the next table have both.

This is general information, not legal advice. The full text is in [LICENSE](LICENSE).

## The listening programs

| Model | What it does | License | Where it comes from |
| --- | --- | --- | --- |
| [Beat This!](https://github.com/CPJKU/beat_this), `final0` | hears beats and bar lines | MIT | the server of its authors at Johannes Kepler University Linz |
| [Demucs](https://github.com/adefossez/demucs), drum model of `htdemucs_ft` | takes the drums out | MIT | `dl.fbaipublicfiles.com/demucs/hybrid_transformer/f7e0c4bc-ba3fe64a.th` |
| Demucs, voice model of `htdemucs_ft` | takes the voice out | MIT | `dl.fbaipublicfiles.com/demucs/hybrid_transformer/04573f0d-f3cf25b2.th` |
| [Mel-Band RoFormer](https://github.com/KimberleyJensen/Mel-Band-Roformer-Vocal-Model) by Kimberley Jensen | takes the voice out, better. Only if you put the file there yourself | MIT | [`MelBandRoformer.ckpt`](https://huggingface.co/KimberleyJSN/melbandroformer) |

The two Demucs models are checked before they are opened. Their SHA-256 numbers have to be `ba3fe64ae8ef66ac9a4857222ce48efbdc5eb3ad375cb79dd13debee5aaa4066` (drums) and
`f3cf25b222c4eed7cd49dd8b2c9597d50c18bd154090f7b919cfa5f93cf22c49` (voice). The scripts in `skills/` use the
`htdemucs_ft` models through Demucs itself.

The third voice file is checked too: `87201f4d31afb5bc79993230fc49446918425574db48c01c405e44f365c7559e`. The network for it is written down in [`voice.py`](backend/app/voice.py). It follows the paper
[*Mel-Band RoFormer for Music Source Separation*](https://arxiv.org/abs/2310.01809) and its open version by [Phil Wang](https://github.com/lucidrains/BS-RoFormer) (MIT).

## The beat engine

| Part | What it does | License |
| --- | --- | --- |
| [PyTorch](https://github.com/pytorch/pytorch), [torchaudio](https://github.com/pytorch/audio) | run the models | BSD-style and others, see the package |
| [NumPy](https://numpy.org/), [SciPy](https://scipy.org/) | calculate with sound | BSD |
| [PyAV](https://github.com/PyAV-Org/PyAV) | opens audio and video files. It brings [FFmpeg](https://ffmpeg.org/legal.html), which has its own licenses (LGPL and GPL) | BSD |
| [python-soxr](https://github.com/dofuuz/python-soxr) | changes the sample rate | LGPL-2.1 or later |
| [yt-dlp](https://github.com/yt-dlp/yt-dlp), [yt-dlp-ejs](https://github.com/yt-dlp/ejs), [Deno](https://github.com/denoland/deno) | read a YouTube link on your own computer | Unlicense, MIT, ISC |
| [Requests](https://github.com/psf/requests) | gets files from the internet | Apache-2.0 |

## The page

| Part | What it does | License |
| --- | --- | --- |
| [Next.js](https://github.com/vercel/next.js), [React](https://github.com/facebook/react) | the page | MIT |
| [@vercel/sandbox](https://github.com/vercel/sandbox), [@vercel/blob](https://github.com/vercel/storage) | servers for the songs, store for the counter | Apache-2.0 |
| [jose](https://github.com/panva/jose) | checks the Google sign-in | MIT |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | takes the sound out of a video, on your own device | MPL-2.0 |
| [fflate](https://github.com/101arrowz/fflate) | opens the pack in the browser | MIT |
| [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) | makes the music longer or shorter for another key | MIT |
| [wasm-media-encoders](https://github.com/arseneyr/wasm-media-encoders) | writes the MP3 in another key. Inside is [LAME](https://lame.sourceforge.io/), unchanged | MIT, LAME: LGPL |
| [mpg123-decoder](https://github.com/eshaz/wasm-audio-decoders) | only for the tests: reads the MP3 again. Inside is [mpg123](https://www.mpg123.de/) | MIT, mpg123: LGPL |
| [uqr](https://github.com/unjs/uqr) | draws the QR code for a payment | MIT |
| Space Grotesk, Inter, JetBrains Mono, Manrope, Geist Mono | the fonts, from [Google Fonts](https://fonts.google.com/) | SIL Open Font License |

## Installing and the skills

| Part | What it does | License |
| --- | --- | --- |
| [uv](https://github.com/astral-sh/uv) | installs Python and its packages | MIT or Apache-2.0 |
| [Python](https://docs.python.org/3/license.html), ready-made by [python-build-standalone](https://github.com/astral-sh/python-build-standalone) | runs the beat engine | PSF License; the parts inside have their own |
| [Node.js](https://github.com/nodejs/node) | runs the page | MIT; the parts inside have their own |
| [librosa](https://github.com/librosa/librosa), [SoundFile](https://github.com/bastibe/python-soundfile) | used by the scripts in `skills/` | ISC, BSD |

The exact versions are in [`backend/requirements.txt`](backend/requirements.txt) and [`frontend/package-lock.json`](frontend/package-lock.json).

## Names

Remixlive is a product and trademark of Mixvibes, Ableton Live of Ableton, YouTube of Google. This is an independent project and not connected to any of them. The
`.rmxl` files are written after the structure of an empty project that Remixlive 8.7.0 exported. No sounds or templates of Mixvibes are included.
