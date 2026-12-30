/** a sound as a WAV file: 16 bit, 44.1 kHz, the same on both sides, as Remixlive likes it */
export function wav(d: Float32Array) {
  const n = d.length, v = new DataView(new ArrayBuffer(44 + n * 4)), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"), v.setUint32(4, 36 + n * 4, true), text(8, "WAVEfmt "), v.setUint32(16, 16, true), v.setUint16(20, 1, true), v.setUint16(22, 2, true), v.setUint32(24, 44100, true), v.setUint32(28, 176400, true), v.setUint16(32, 4, true), v.setUint16(34, 16, true), text(36, "data"), v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (const side of [0, 2]) v.setInt16(44 + i * 4 + side, Math.round(Math.max(-1, Math.min(1, d[i])) * 32767), true);
  return new Uint8Array(v.buffer);
}
