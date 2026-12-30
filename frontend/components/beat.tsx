"use client";
// Draw your own beat: every dot on the paper is one hit. Tap it, or pull over several. The lines are strings that swing when they are played.
import { useEffect, useRef, useState, type PointerEvent as Touch } from "react";
import { bar, strike } from "@/lib/drums.ts";
import { DRUMS, EMPTY, FAST, GROOVES, SLOW, STEPS, fromCode, put, struck, surprise, tapped, toCode, type Drum, type Groove } from "@/lib/groove.ts";
import { speakers } from "@/lib/play.ts";
import { wav } from "@/lib/wav.ts";
import { Icon } from "./icons.tsx";
import { call, soon as ready } from "./kit.tsx";

const NAMES: Record<Drum, string> = { c: "Crash", h: "Hi-hat", s: "Snare", k: "Kick" }, COUNT = "1&2&3&4&";
const x = (i: number) => 50 + 100 * i, y = (r: number) => 50 + 100 * r;

export function Beat() {
  const [beat, setBeat] = useState<Groove>(GROOVES[0].beat), [speed, setSpeed] = useState(GROOVES[0].speed), [plays, setPlays] = useState(false), [step, setStep] = useState(-1);
  const box = useRef<HTMLElement>(null), live = useRef({ beat, speed }), pull = useRef<{ d: Drum; i: number; hit: boolean; moved: boolean; mouse: boolean } | null>(null), taps = useRef<number[]>([]), plucked = useRef<Partial<Record<Drum, number>>>({});
  live.current = { beat, speed };

  // the sounds are planned a little ahead by the clock of the sound system, so the beat stays steady while the page is busy
  useEffect(() => {
    if (!plays) return;
    const ctx = speakers(), soon: { at: number; i: number }[] = [];
    let i = 0, next = ctx.currentTime + 0.08, frame = 0;
    const plan = () => { for (; next < ctx.currentTime + 0.15; next += 30 / live.current.speed, i = (i + 1) % STEPS) { for (const d of struck(live.current.beat, i)) strike(d, next, ctx); ready(struck(live.current.beat, i), (next - ctx.currentTime) * 1000); soon.push({ at: next, i }); } };
    const look = () => {
      frame = requestAnimationFrame(look);
      while (soon.length && soon[0].at <= ctx.currentTime) {
        const { i } = soon.shift()!, letters = struck(live.current.beat, i);
        setStep(i);
        for (const d of letters) plucked.current[d as Drum] = performance.now();
        call(letters, box.current?.querySelector(".strings"));
      }
    };
    const timer = setInterval(plan, 25), stop = () => setPlays(false), hidden = () => document.hidden && stop();
    plan(), look();
    window.addEventListener("quiet", stop), document.addEventListener("visibilitychange", hidden);
    return () => { clearInterval(timer), cancelAnimationFrame(frame), setStep(-1); window.removeEventListener("quiet", stop), document.removeEventListener("visibilitychange", hidden); };
  }, [plays]);

  // the strings
  useEffect(() => {
    let frame = 0;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, paths = [...box.current!.querySelectorAll<SVGPathElement>("[data-string]")];
    const draw = () => {
      let swings = false;
      for (const p of paths) {
        const d = p.dataset.string as Drum, t = performance.now() - (plucked.current[d] ?? -1e4), far = calm || t > 1400 ? 0 : 24 * Math.exp(-t / 300) * Math.cos(t / 26), r = DRUMS.indexOf(d), on = [...live.current.beat[d]].flatMap((c, i) => (c === "x" ? [i] : []));
        if (t < 1400) swings = true;
        p.setAttribute("d", on.slice(1).map((i, n) => `M${x(on[n])} ${y(r)}Q${(x(on[n]) + x(i)) / 2} ${(y(r) + far * Math.min(1, (i - on[n]) / 2)).toFixed(1)} ${x(i)} ${y(r)}`).join("") || "M0 0");
      }
      frame = swings || plays ? requestAnimationFrame(draw) : 0;
    };
    draw();
    const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
    box.current!.addEventListener("pluck", wake);
    const here = box.current!;
    return () => { cancelAnimationFrame(frame); here.removeEventListener("pluck", wake); };
  }, [beat, plays]);

  const sound = (d: Drum) => { strike(d); plucked.current[d] = performance.now(); box.current?.dispatchEvent(new Event("pluck")); call(d, box.current?.querySelector(".strings")); };
  const set = (d: Drum, i: number, hit: boolean) => { if ((live.current.beat[d][i] === "x") === hit) return; setBeat((b) => put(b, d, i, hit)); live.current.beat = put(live.current.beat, d, i, hit); if (hit && !plays) sound(d); };
  const under = (e: Touch) => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-hit]")?.dataset.hit; return c ? { d: c[0] as Drum, i: Number(c[1]) } : null; };
  const down = (e: Touch) => { const c = under(e); if (!c || e.button) return; pull.current = { ...c, hit: beat[c.d][c.i] !== "x", moved: false, mouse: e.pointerType === "mouse" }; if (pull.current.mouse) set(c.d, c.i, pull.current.hit); };
  const move = (e: Touch) => { const p = pull.current, c = p && under(e); if (!p || !c || (c.d === p.d && c.i === p.i && !p.moved)) return; if (!p.moved) (p.moved = true), set(p.d, p.i, p.hit); set(c.d, c.i, p.hit); };
  /** a finger that only tapped, or the keyboard. The mouse was faster */
  const click = (d: Drum, i: number) => { const p = pull.current; pull.current = null; if (!p || (!p.mouse && !p.moved)) set(d, i, live.current.beat[d][i] !== "x"); };
  const play = () => { if (!plays) window.dispatchEvent(new Event("quiet")); setPlays(!plays); };
  const choose = (b: Groove, s?: number) => { setBeat(b); if (s) setSpeed(s); if (!plays) play(); };
  const tap = () => { const now = performance.now(); if (now - (taps.current.at(-1) ?? 0) > 2000) taps.current = []; taps.current.push(now); const s = tapped(taps.current); if (s) setSpeed(s); };
  // somebody sent a beat: it is in the link
  useEffect(() => {
    const sent = fromCode(location.hash.replace(/^#beat=/, ""));
    if (sent) (setBeat(sent.beat), setSpeed(sent.speed), setTimeout(() => box.current?.scrollIntoView({ block: "start" }), 700)); // when the page above has found its height
  }, []);
  const [told, setTold] = useState("");
  const tell = (text: string) => (setTold(text), setTimeout(() => setTold(""), 4000));
  const sendIt = async () => {
    const url = `${location.origin}/#beat=${toCode(beat, speed)}`;
    try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "My beat", url }); else (await navigator.clipboard.writeText(url)), tell("The link is copied. Paste it into a message."); } catch (e) { if ((e as Error).name !== "AbortError") tell("The link could not be copied."); }
  };
  const saveIt = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([wav(bar(beat, speed)) as BlobPart], { type: "audio/wav" })), download: `My beat ${speed} BPM.wav` });
    a.click(), setTimeout(() => URL.revokeObjectURL(a.href), 10_000), tell("Saved: exactly one bar, made to loop.");
  };
  const chosen = GROOVES.find((g) => DRUMS.every((d) => g.beat[d] === beat[d]))?.name;

  return (
    <section className="block draw" aria-labelledby="draw-title" ref={box}>
      <div className="row">
        <div><h2 id="draw-title">Draw your own beat</h2><p className="lede">Before you go: every dot is one hit. Tap it, or pull over a few.</p></div>
        <button className={`round play big-play${plays ? " on" : ""}`} onClick={play} aria-label={plays ? "Stop" : "Play your beat"}><Icon name={plays ? "stop" : "play"} size={26} /></button>
      </div>
      <div className="grid" onPointerDown={down} onPointerMove={move} onPointerCancel={() => (pull.current = null)} onPointerLeave={(e) => e.pointerType === "mouse" && (pull.current = null)} onPointerUp={() => setTimeout(() => (pull.current = null))}>
        <svg className="strings" viewBox={`0 0 ${100 * STEPS} ${100 * DRUMS.length}`} preserveAspectRatio="none" aria-hidden="true">
          {DRUMS.map((d, r) => <path key={d} d={`M0 ${y(r)}H800`} className="string" />)}
          {Array.from({ length: STEPS }, (_, i) => { const on = DRUMS.flatMap((d, r) => (beat[d][i] === "x" ? [r] : [])); return on.length > 1 && <path key={i} d={`M${x(i)} ${y(on[0])}V${y(on[on.length - 1])}`} className="join" />; })}
          {DRUMS.map((d) => <path key={d} data-string={d} className={`string on-${d}`} />)}
        </svg>
        <i className="head" hidden={step < 0} style={{ "--i": Math.max(0, step) } as React.CSSProperties} />
        {DRUMS.map((d) => (
          <div key={d} className="line" role="group" aria-label={NAMES[d]}>
            <button className="who" onClick={() => sound(d)} aria-label={`Hear the ${NAMES[d].toLowerCase()}`}>{NAMES[d]}</button>
            {[...beat[d]].map((c, i) => <button key={i} data-hit={`${d}${i}`} className={`hit on-${d}${step === i && c === "x" ? " now" : ""}`} aria-pressed={c === "x"} aria-label={`${NAMES[d]}, count ${Math.floor(i / 2) + 1}${i % 2 ? " and" : ""}`} onClick={() => click(d, i)}><i /></button>)}
          </div>
        ))}
        <div className="line count" aria-hidden="true"><span />{[...COUNT].map((c, i) => <span key={i} className={step === i ? "now" : ""}>{c}</span>)}</div>
      </div>
      <div className="row draw-row">
        <div className="chips">
          {GROOVES.map((g) => <button key={g.name} aria-pressed={chosen === g.name} onClick={() => choose(g.beat, g.speed)}>{g.name}</button>)}
          <button onClick={() => choose(surprise())}>Surprise me</button><button className="link" onClick={() => setBeat(EMPTY)}>Clear</button>
        </div>
        <div className="speed"><label htmlFor="beat-speed">Speed <b>{speed}</b></label><input id="beat-speed" type="range" min={SLOW} max={FAST} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} /><button className="btn small" onClick={tap}>Tap along</button></div>
      </div>
      <div className="row start take-beat"><button className="btn small" onClick={() => void sendIt()}><Icon name="share" size={15} />Send this beat</button><button className="btn small" onClick={saveIt}><Icon name="down" size={15} />Save as WAV</button><span className="small" role="status">{told}</span></div>
    </section>
  );
}
