// A video is big because of its pictures, and the engine only needs the sound of the chosen part. So the device takes that out of the
// file and sends only this: about 20 MB instead of 900. Nothing is encoded again, so it sounds exactly the same.
import {
  ALL_FORMATS, AdtsOutputFormat, BlobSource, EncodedAudioPacketSource, EncodedPacketSink, Input, MkvOutputFormat,
  Mp3OutputFormat, OggOutputFormat, Output, StreamTarget, WavOutputFormat,
} from "mediabunny";
import { Told, nap } from "./talk.ts";

/** skip = where the piece begins in the whole file, in seconds. A little below 0 when the file begins with silence for the decoder */
export type Piece = { file: Blob; skip: number };

const BEFORE = 2, AFTER = 1; // some seconds around the part: the first moments after a cut are not clean

/** all of these can be written from front to back. A phone can play the first four. A FLAC file cannot begin in the middle, so it goes into the last one */
const formats = () => [
  new AdtsOutputFormat(), new Mp3OutputFormat({ xingHeader: false }), new OggOutputFormat(), new WavOutputFormat({ appendOnly: true }),
  new MkvOutputFormat({ appendOnly: true }),
];

/** null = nothing to gain, or this device cannot read the file. Then the whole file is sent */
export async function onlySound(file: Blob, start: number, end: number, share: (v: number) => void, signal: AbortSignal): Promise<Piece | null> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const tracks = await input.getAudioTracks(), main = await input.getPrimaryAudioTrack();
    if (!main) throw new Told("There is no sound in this file.");
    // newer iPhones write a second track for their own headphones. Only Apple can read that one
    for (const track of [main, ...tracks]) {
      const codec = await track.getCodec(), decoderConfig = codec && (await track.getDecoderConfig()), format = formats().find((f) => codec && f.getSupportedAudioCodecs().includes(codec));
      if (!codec || !decoderConfig || !format) continue;

      const sink = new EncodedPacketSink(track), first = (await sink.getKeyPacket(Math.max(0, start - BEFORE))) ?? (await sink.getFirstKeyPacket());
      if (!first) return null;
      const parts: Blob[] = [], skip = first.timestamp, last = end + AFTER;
      let size = 0, fresh = performance.now();
      const target = new StreamTarget(new WritableStream({
        write({ data, position }) {
          if (position !== size) throw new Error("the parts did not come in order");
          parts.push(new Blob([data])), (size += data.length); // the browser may keep these outside of the memory
        },
      }), { chunked: true, chunkSize: 1 << 20 });
      const output = new Output({ format, target }), source = new EncodedAudioPacketSource(codec);
      output.addAudioTrack(source);
      await output.start();
      for (let p: typeof first | null = first; p && p.timestamp < last; p = await sink.getNextPacket(p)) {
        if (signal.aborted) throw new Told("");
        await source.add(p.clone({ timestamp: p.timestamp - skip }), { decoderConfig });
        if (size > 0.8 * file.size) return null;
        if (performance.now() - fresh < 50) continue;
        share((p.timestamp - skip) / (last - skip));
        await nap(0); // the page stays quick
        fresh = performance.now();
      }
      await output.finalize();
      return size && size < 0.8 * file.size ? { file: new Blob(parts, { type: format.mimeType }), skip } : null;
    }
    return null;
  } catch (e) {
    if (e instanceof Told) throw e;
    console.warn("only the sound:", e);
    return null;
  } finally {
    input.dispose();
  }
}
