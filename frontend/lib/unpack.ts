// Opens the finished .rmxl in the browser, so the page plays exactly the sounds that are in the file.
import { unzipSync } from "fflate";

export function unpack(file: Uint8Array) {
  const parts = unzipSync(file, { filter: (f) => f.name.endsWith(".wav") }), sounds = new Map<number, AudioBuffer>();
  for (const [name, bytes] of Object.entries(parts)) sounds.set(parseInt(name.split("/").pop()!, 10), wav(bytes));
  return sounds;
}

function wav(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  let at = 12, channels = 2, rate = 44100;
  while (at + 8 <= b.length) {
    const size = v.getUint32(at + 4, true);
    if (tag(at) === "fmt ") (channels = v.getUint16(at + 10, true)), (rate = v.getUint32(at + 12, true));
    if (tag(at) === "data") {
      const frames = Math.floor(size / 2 / channels), sound = new AudioBuffer({ numberOfChannels: channels, length: frames, sampleRate: rate });
      for (let c = 0; c < channels; c++) {
        const to = sound.getChannelData(c);
        for (let i = 0, p = at + 8 + c * 2; i < frames; i++, p += channels * 2) to[i] = v.getInt16(p, true) / 32768;
      }
      return sound;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error("no sound in the file");
}
