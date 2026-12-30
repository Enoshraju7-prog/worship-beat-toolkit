// Plays the pads in the browser the way Remixlive does: a new pad waits for the next four beats, the same column replaces.
export type Kind = "beat" | "fill" | "end";
export type Pad = { number: number; kind: Kind; beats: number; sound: AudioBuffer };
export type Light = { on?: number; share?: number; wait?: number };
type Voice = { n: number; col: number; from: number; to: number; loop: boolean; length: number; src: AudioBufferSourceNode; out: GainNode };

// --------------------------------------------------------------
// The sound system of the page
// --------------------------------------------------------------
// When another app takes the loudspeaker of an iPhone, for example YouTube, the page does not always get it back. Then the clock of the
// sound stands still, sometimes even while it says "running", and a tapped pad would blink for ever. So we look at the clock itself, and
// the next tap gets a new sound system. Only a tap may start one.
let shared: AudioContext | null = null, born = 0, moves = true, pushed = false, away = false, none = false;
const last = { wall: 0, clock: 0 }, eyes = new Set<() => void>(), playing = new Set<Deck>();
/** a new sound system may need so long until it starts */
const YOUNG = 2000;
const quiet = () => { for (const deck of [...playing]) deck.stop(); };

/** does the clock of the sound keep up with the clock on the wall? */
function look() {
  const wall = performance.now(), gone = wall - last.wall;
  if (shared && gone >= 100) {
    moves = (shared.currentTime - last.clock) * 1000 > gone / 2;
    [last.wall, last.clock] = [wall, shared.currentTime];
  }
  if (shared && !moves && !pushed && wall - born > 400) { // some iPhones need a push
    const ctx = shared;
    pushed = true;
    void ctx.suspend().then(() => ctx.resume()).catch(() => {});
  }
  const now = !!shared && !moves && wall - born > YOUNG;
  if (now === none) return;
  none = now;
  if (none) quiet(); // what stands still never comes
  for (const eye of [...eyes]) eye();
}
/** true = the device gives this page no sound right now */
export const noSound = () => none;
/** call `eye` whenever that changes. The answer ends it */
export const onNoSound = (eye: () => void) => (eyes.add(eye), () => void eyes.delete(eye));

/** an iPhone or iPad */
export const isIphone = () => "audioSession" in navigator && navigator.maxTouchPoints > 0;

globalThis.document?.addEventListener("visibilitychange", () => {
  if (document.hidden) away = true;
  else [last.wall, last.clock, moves] = [performance.now(), shared?.currentTime ?? 0, true]; // while the page was away, nobody could look
});

/** One sound system for the whole page, at the rate of the pads, so that loops stay exact. Call it inside a tap.
    After another app was open it can be silent, and nothing tells us so. So when nothing plays, the page takes a new one */
export function speakers() {
  look();
  if (shared && performance.now() - born > YOUNG && (!moves || shared.state !== "running" || (away && ![...playing].some((deck) => deck.busy)))) {
    quiet();
    void shared.close().catch(() => {});
    shared = null;
  }
  if (!shared) {
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback"; // an iPhone in silent mode still plays
    shared = new AudioContext({ sampleRate: 44100, latencyHint: "interactive" });
    [born, moves, pushed, away] = [performance.now(), true, false, false];
    [last.wall, last.clock] = [born, shared.currentTime];
    look();
  }
  if (shared.state !== "running") void shared.resume().catch(() => {});
  return shared;
}

export class Deck {
  private voices: Voice[] = [];
  private zero = 0;
  private lined = false; // the pads were lined up by line(), nobody tapped them
  private ctx!: AudioContext;
  private sound: () => AudioContext;
  readonly pads: Map<number, Pad>;
  readonly columns: number[][];
  readonly bar: number;
  /** everything that sounds goes through here too, so the page can listen */
  ear?: AnalyserNode;
  /** sound = gives the sound system. It can be another one than at the last tap */
  constructor(sound: () => AudioContext, pads: Map<number, Pad>, columns: number[][]) {
    [this.sound, this.pads, this.columns] = [sound, pads, columns];
    this.wake();
    const p = pads.values().next().value!;
    this.bar = p.sound.length / p.sound.sampleRate / (p.beats / 4);
  }

  /** Inside every tap: is it still the same sound system? What played in an old one is over */
  private wake() {
    const ctx = this.sound();
    if (ctx === this.ctx) return;
    this.stop();
    this.ctx = ctx;
    this.ear = ctx.createAnalyser?.();
    if (this.ear) (this.ear.fftSize = 1024), (this.ear.smoothingTimeConstant = 0);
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
    playing.add(this);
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
    this.wake();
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
    this.wake();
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
    playing.delete(this);
  }

  /** what every column shows right now */
  lights(): Light[] {
    look();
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
