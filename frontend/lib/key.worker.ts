// The key changer works in its own thread, so the page stays quick
import { transpose, type Sound } from "./transpose.ts";

const page = self as unknown as { postMessage(what: unknown, move?: Transferable[]): void; onmessage: ((e: MessageEvent) => void) | null };

page.onmessage = ({ data: { rate, steps, title } }) => {
  const next = () => new Promise<Sound | null>((come) => ((page.onmessage = (e) => come(e.data)), page.postMessage("next")));
  transpose(next, rate, steps, title).then((mp3) => page.postMessage(mp3, [mp3.buffer]), (e) => page.postMessage({ trouble: String(e) }));
};
