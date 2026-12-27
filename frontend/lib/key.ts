/** so many half steps up or down. With 6 each way every key can be reached */
export const FAR = 6;
export const inWords = (steps: number) => (steps ? `${steps > 0 ? "+" : "−"}${Math.abs(steps)} half step${Math.abs(steps) > 1 ? "s" : ""}` : "Original key");

const PIECE = 441_000; // ten seconds

/** the same music in another key, as a new MP3. It is made on this device. say = how much of it is done, from 0 to 1 */
export async function inKey(file: File, steps: number, say: (share: number) => void, signal: AbortSignal) {
  const title = `${file.name.replace(/\.mp3$/, "")} ${steps > 0 ? "+" : "-"}${Math.abs(steps)}`;
  const sound = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(await file.arrayBuffer());
  signal.throwIfAborted();
  const worker = new Worker(new URL("./key.worker.ts", import.meta.url), { type: "module" });
  try {
    const mp3 = await new Promise<Uint8Array>((done, fail) => {
      let at = 0;
      signal.addEventListener("abort", () => fail(signal.reason));
      worker.onerror = (e) => fail(new Error(e.message || "The key changer did not start"));
      worker.onmessage = ({ data }) => {
        if (data !== "next") return data.trouble ? fail(new Error(data.trouble)) : done(data);
        say(at / sound.length);
        if (at >= sound.length) return worker.postMessage(null);
        const piece = [0, sound.numberOfChannels - 1].map((c) => { const a = new Float32Array(Math.min(PIECE, sound.length - at)); sound.copyFromChannel(a, c, at); return a; });
        at += piece[0].length;
        worker.postMessage(piece, piece.map((a) => a.buffer));
      };
      worker.postMessage({ rate: sound.sampleRate, steps, title });
    });
    return new File([mp3 as BlobPart], `${title}.mp3`, { type: "audio/mpeg" });
  } finally {
    worker.terminate();
  }
}
