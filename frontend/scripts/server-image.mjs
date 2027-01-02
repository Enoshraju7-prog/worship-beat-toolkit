// Prepares the machine that makes the songs: Python packages and the three models, saved as a snapshot.
// Run it again only when backend/requirements.txt or a model changes:  npm run server-image
// The ARM machines in iad1 (USA) need about 30 % less computing time than the Intel ones in all other places, for example
// bom1 (Mumbai):  npm run server-image -- bom1
import { Sandbox } from '@vercel/sandbox';
import fs from 'node:fs';

const region = process.argv[2] ?? 'iad1', file = process.argv[3] ?? 'lib/server-image.json';
const t0 = Date.now();
const T = () => `${((Date.now() - t0) / 1000).toFixed(0)}s`;
const box = await Sandbox.create({ region, ...(region === 'iad1' && { architecture: 'arm64' }), resources: { vcpus: 4 }, timeout: 15 * 60 * 1000, persistent: false, tags: { app: 'worship-beats', use: 'prepare' } });
const run = async (what, cmd) => {
  const r = await box.runCommand('bash', ['-c', `set -o pipefail; ${cmd}`]);
  const out = ((await r.stdout()) + (await r.stderr())).trim();
  console.log(`[${T()}] ${what}: ${r.exitCode === 0 ? 'ok' : `FAILED ${r.exitCode}`} ${out.split('\n').slice(-4).join(' | ').slice(0, 600)}`);
  if (r.exitCode !== 0) throw new Error(what);
};
try {
  await run('folder', 'sudo mkdir -p /beats && sudo chown $(id -u):$(id -g) /beats && mkdir -p /beats/models && uname -m && nproc');
  await box.writeFiles([{ path: '/beats/packages.txt', content: fs.readFileSync('../backend/requirements.txt') }, ...['separate.py', 'voice.py'].map((f) => ({ path: `/beats/${f}`, content: fs.readFileSync(`../backend/app/${f}`) }))]);
  await run('python', 'cd /beats && uv venv -q --python 3.13 v && v/bin/python --version');
  await run('torch', 'cd /beats && uv pip install -q --python v/bin/python torch==2.16.0 torchaudio==2.11.1 --index-url https://download.pytorch.org/whl/cpu');
  await run('packages', 'cd /beats && uv pip install -q --python v/bin/python -r packages.txt && uv cache clean -q; du -sh v | cut -f1');
  await run('drum and voice model', `cd /beats && PART_MODELS=/beats/models v/bin/python -c "import separate; print([type(separate.model(p)).__name__ for p in separate.MODELS])" && rm separate.py voice.py`);
  await run('beat model', `cd /beats && TORCH_HOME=/beats/models v/bin/python -c "
from beat_this.inference import Audio2Frames
import numpy as np
f = Audio2Frames(checkpoint_path='final0', device='cpu', float16=False)
b, d = f(np.random.default_rng(0).normal(size=44100 * 20).astype('f4'), 44100)
print('listens', b.shape)" && find /beats/models -type f | xargs ls -la | awk '{print $5, $9}'`);
  await run('compile', 'cd /beats && v/bin/python -m compileall -q -j 4 v/lib 2>/dev/null | tail -1; v/bin/python -c "import scipy.signal, scipy.ndimage, av, requests, yt_dlp, demucs.states, demucs.htdemucs, beat_this.inference; print(1)" && PATH=/beats/v/bin:$PATH deno --version | head -1');
  const s = await box.snapshot({ expiration: 0 });
  console.log(`[${T()}] snapshot ${s.snapshotId}`);
  fs.writeFileSync(file, JSON.stringify({ id: s.snapshotId, region, made: new Date().toISOString() }, null, 1) + '\n');
} catch (e) {
  console.error(String(e).slice(0, 500));
  await box.stop().catch(() => {});
  process.exitCode = 1;
}
