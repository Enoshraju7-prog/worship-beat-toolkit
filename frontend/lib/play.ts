// Plays the pads in the browser the way Remixlive does: a new pad waits for the next four beats, the same column replaces.
export type Kind = "beat" | "fill" | "end";
export type Pad = { number: number; kind: Kind; beats: number; sound: AudioBuffer };
export type Light = { on?: number; share?: number; wait?: number };
type Voice = { n: number; col: number; from: number; to: number; loop: boolean; length: number; src: AudioBufferSourceNode; out: GainNode };

let shared: AudioContext | null = null;
/** one sound system for the whole page, at the rate of the pads, so that loops stay exact */
export function speakers() {
  if (!shared) {
    shared = new AudioContext({ sampleRate: 44100, latencyHint: "interactive" });
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback"; // an iPhone in silent mode still plays
  }
  if (shared.state !== "running") void shared.resume();
  return shared;
}

export class Deck {
  private voices: Voice[] = [];
  private zero = 0;
  private lined = false; // the pads were lined up by line(), nobody tapped them
  private ctx: AudioContext;
  readonly pads: Map<number, Pad>;
  readonly columns: number[][];
  readonly bar: number;
  /** everything that sounds goes through here too, so the page can listen */
  readonly ear?: AnalyserNode;
  constructor(ctx: AudioContext, pads: Map<number, Pad>, columns: number[][]) {
    [this.ctx, this.pads, this.columns] = [ctx, pads, columns];
    this.ear = ctx.createAnalyser?.();
    if (this.ear) (this.ear.fftSize = 1024), (this.ear.smoothingTimeConstant = 0);
    const p = pads.values().next().value!;
    this.bar = p.sound.length / p.sound.sampleRate / (p.beats / 4);
  }

  private add(n: number, col: number, from: number, loop: boolean, to = Infinity) {
    const p = this.pads.get(n)!, src = this.ctx.createBufferSource(), out = this.ctx.createGain();
    src.buffer = p.sound;
    src.loop = loop;
    src.connect(out).connect(this.ctx.destination);
    if (this.ear) out.connect(this.ear);
    src.start(from);
    const length = p.sound.duration, v = { n, col, from, to: loop ? to : Math.min(to, from + length), loop, length, src, out };
    if (to !== Infinity) src.stop(to);
    this.voices.push(v);
    return v;
  }

  private until(v: Voice, t: number) {
    v.to = v.loop ? t : Math.min(t, v.from + v.length);
    v.src.stop(t === Infinity ? this.ctx.currentTime + 36000 : t);
  }

  private drop(v: Voice) {
    v.src.stop();
    v.out.disconnect();
    this.voices = this.voices.filter((x) => x !== v);
  }

  tap(col: number, n: number) {
    void this.ctx.resume();
    this.lined = false;
    const now = this.ctx.currentTime;
    this.voices = this.voices.filter((v) => v.to > now);
    if (!this.voices.length) {
      this.zero = now + 0.05;
      this.add(n, col, this.zero, this.pads.get(n)!.kind === "beat");
      return;
    }
    const at = this.zero + Math.ceil((now + 0.03 - this.zero) / this.bar) * this.bar;
    const on = this.voices.find((v) => v.col === col && v.from <= now), waiting = this.voices.find((v) => v.col === col && v.from > now);
    if (waiting) {
      this.drop(waiting);
      if (waiting.n === n) return void (on && this.until(on, Infinity)); // tapped again: changed my mind
    }
    if (on) this.until(on, at);
    if (on && on.n === n && on.loop) return; // the same beat again: stop it
    this.add(n, col, at, this.pads.get(n)!.kind === "beat");
  }

  /** play pads one after the other, each once */
  line(numbers: number[]) {
    this.stop();
    void this.ctx.resume();
    this.lined = true;
    let at = (this.zero = this.ctx.currentTime + 0.12), col = 0;
    for (const n of numbers) {
      if (!this.columns[col]?.includes(n)) col = Math.max(0, this.columns.findIndex((c) => c.includes(n)));
      const p = this.pads.get(n);
      if (!p) continue;
      this.add(n, col, at, false);
      at += (p.beats / 4) * this.bar;
    }
    return at - this.zero;
  }

  stop() {
    for (const v of [...this.voices]) this.drop(v);
  }

  /** what every column shows right now */
  lights(): Light[] {
    const now = this.ctx.currentTime, soon = Math.min(...this.voices.filter((v) => v.from > now).map((v) => v.from));
    return this.columns.map((_, col) => {
      const mine = this.voices.filter((v) => v.col === col && v.to > now);
      const on = mine.find((v) => v.from <= now), next = mine.filter((v) => v.from > now).sort((a, b) => a.from - b.from)[0];
      return { on: on?.n, share: on ? (((now - on.from) % on.length) / on.length) : 0, wait: this.lined && next && next.from > soon ? undefined : next?.n };
    });
  }

  get busy() {
    const now = this.ctx.currentTime;
    return this.voices.some((v) => v.to > now);
  }
}
