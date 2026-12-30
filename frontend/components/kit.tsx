"use client";
// A drum kit in a quiet church room: morning in the light look, evening in the dark one (the colours are in globals.css).
// Tap a drum and it sounds. Whenever a pad hits a drum (the event "drum"), the same drum moves here: the kit plays along.
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { strike } from "@/lib/drums.ts";

const RAD = Math.PI / 180, r1 = (v: number) => Math.round(v * 10) / 10;

/** the upper edge of a drum: an ellipse */
type Round = { x: number; y: number; rx: number; ry: number };
const at = (o: Round, deg: number) => [r1(o.x + o.rx * Math.sin(deg * RAD)), r1(o.y + o.ry * Math.cos(deg * RAD))];
/** a piece of the wall of a drum: from angle a to b (0 = the front, 90 = the right side), from `up` to `down` below the edge */
function wall(o: Round, a: number, b: number, up: number, down: number) {
  const [x0, y0] = at(o, a), [x1, y1] = at(o, b), arc = `A${o.rx} ${o.ry} 0 0`;
  return `M${x0} ${r1(y0 + up)}${arc} 0 ${x1} ${r1(y1 + up)}V${r1(y1 + down)}${arc} 1 ${x0} ${r1(y0 + down)}Z`;
}
const Tube = ({ d, w = 4.5 }: { d: string; w?: number }) => <><path d={d} className="k-line" strokeWidth={w + 3.4} /><path d={d} className="k-steel-line" strokeWidth={w} /></>;
/** what you see for a moment when a drum is hit */
const Ring = ({ o }: { o: Round }) => <ellipse className="ring" cx={o.x} cy={o.y} rx={o.rx} ry={o.ry} style={{ transformOrigin: `${o.x}px ${o.y}px` }} />;

function Tub({ o, h, wood = "k-wood", lugs = [-54, -18, 18, 54] }: { o: Round; h: number; wood?: string; lugs?: number[] }) {
  const big = { ...o, rx: o.rx + 3, ry: o.ry + 2 }, top = { ...o, y: o.y - 2 };
  return (
    <>
      <path d={wall(o, -90, 90, 0, h)} fill={`url(#${wood})`} className="k-edge" />
      {lugs.map((a) => {
        const [x, y] = at(o, a), k = Math.cos(a * RAD);
        return <g key={a}><path d={`M${x} ${r1(y + 6)}V${r1(y + h - 5)}`} className="k-steel-line" strokeWidth={r1(1 + 0.9 * k)} /><rect x={r1(x - 3.2 * k)} y={r1(y + h / 2 - 8)} width={r1(6.4 * k)} height="16" rx={r1(3 * k)} className="k-steel" /></g>;
      })}
      <path d={wall(big, -90, 90, h - 6, h + 2)} className="k-steel k-edge" />
      <path d={wall(big, -90, 90, -2, 6)} className="k-steel k-edge" />
      <ellipse cx={o.x} cy={top.y} rx={big.rx} ry={big.ry} className="k-steel k-edge" />
      <ellipse cx={o.x} cy={top.y} rx={o.rx - 3} ry={o.ry - 2} fill="url(#k-head)" />
      <Ring o={{ ...top, rx: o.rx - 4, ry: o.ry - 2.5 }} />
    </>
  );
}

const Cymbal = ({ o }: { o: Round }) => (
  <>
    <ellipse cx={o.x} cy={o.y + 3} rx={o.rx} ry={o.ry} className="k-brass-under" />
    <ellipse cx={o.x} cy={o.y} rx={o.rx} ry={o.ry} fill="url(#k-brass)" className="k-edge" />
    {[0.8, 0.58, 0.38].map((k) => <ellipse key={k} cx={o.x} cy={o.y} rx={r1(o.rx * k)} ry={r1(o.ry * k)} className="k-groove" />)}
    <ellipse cx={o.x} cy={o.y - 2} rx={r1(o.rx * 0.16)} ry={r1(o.ry * 0.36)} fill="url(#k-brass)" className="k-edge" />
    <path d={`M${o.x} ${o.y - 5}v-9`} className="k-line" strokeWidth="3.4" />
    <Ring o={o} />
  </>
);

const KICK = { x: 380, y: 352, rx: 112, ry: 112 }, TOM1 = { x: 456, y: 158, rx: 62, ry: 17 }, TOM2 = { x: 304, y: 162, rx: 69, ry: 19 }, FLOOR = { x: 178, y: 316, rx: 80, ry: 22 }, SNARE = { x: 574, y: 320, rx: 70, ry: 19 };
const CRASH = { x: 584, y: 122, rx: 92, ry: 15 }, RIDE = { x: 170, y: 146, rx: 104, ry: 17 }, HAT = { x: 664, y: 254, rx: 56, ry: 9 };

const Bass = () => (
  <>
    <circle cx={KICK.x} cy={KICK.y - 9} r="117" fill="url(#k-wood)" className="k-edge" />
    <circle cx={KICK.x} cy={KICK.y} r="120" fill="url(#k-wood)" className="k-edge" /><circle cx={KICK.x} cy={KICK.y} r="113" className="k-inlay" />
    <circle cx={KICK.x} cy={KICK.y} r="106" fill="url(#k-front)" className="k-edge" />
    {[23, 67, 113, 157, 203, 247, 293, 337].map((a) => <rect key={a} x="-4" y="-124" width="8" height="19" rx="3" transform={`translate(${KICK.x} ${KICK.y}) rotate(${a})`} className="k-steel k-edge" />)}
    <Ring o={{ ...KICK, rx: 104, ry: 104 }} />
  </>
);

/** the parts that sound: the letter of the drum in lib/drums.ts, its name, how it moves and around which point, its drawing, and how crooked it hangs */
const PARTS: [who: string, name: string, move: "drum" | "kick" | "cymbal" | "hat", middle: { x: number; y: number }, art: ReactNode, turn?: string][] = [
  ["2", "Middle tom", "drum", TOM2, <Tub o={TOM2} h={74} />, "rotate(-5 304 190)"],
  ["1", "High tom", "drum", TOM1, <Tub o={TOM1} h={64} />, "rotate(5 456 185)"],
  ["k", "Kick drum", "kick", KICK, <Bass />],
  ["3", "Floor tom", "drum", FLOOR, <Tub o={FLOOR} h={112} lugs={[-60, -30, 0, 30, 60]} />],
  ["s", "Snare drum", "drum", SNARE, <Tub o={SNARE} h={38} wood="k-shell" lugs={[-60, -30, 0, 30, 60]} />],
  ["r", "Ride cymbal", "cymbal", RIDE, <Cymbal o={RIDE} />, "rotate(-9 170 146)"],
  ["c", "Crash cymbal", "cymbal", CRASH, <Cymbal o={CRASH} />, "rotate(10 584 122)"],
  ["h", "Hi-hat", "hat", HAT, <Cymbal o={HAT} />],
];

const MOVES: Record<string, [Keyframe[], number]> = {
  drum: [[{ transform: "none" }, { transform: "translateY(4px)", offset: 0.2 }, { transform: "none" }], 230],
  kick: [[{ transform: "none" }, { transform: "scale(1.022)", offset: 0.2 }, { transform: "none" }], 260],
  cymbal: [[{ transform: "none" }, { transform: "rotate(5deg)", offset: 0.1 }, { transform: "rotate(-3.6deg)", offset: 0.32 }, { transform: "rotate(2deg)", offset: 0.56 }, { transform: "rotate(-.9deg)", offset: 0.8 }, { transform: "none" }], 1200],
  hat: [[{ transform: "none" }, { transform: "translateY(4px)", offset: 0.25 }, { transform: "none" }], 170],
  ring: [[{ opacity: 0.95, transform: "scale(.55)" }, { opacity: 0, transform: "none" }], 480],
};

/** a church window with a round top, around the middle x, standing on y */
const arch = (x: number, y: number, w: number, h: number) => `M${x - w / 2} ${y}V${y - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${y - h + w / 2}V${y}Z`;
/** what divides it: a post, two small arches, and a round window above them. No bars cross each other: the drawings show no cross */
const bars = (x: number, y: number, w: number, h: number) => { const s = y - h + w / 2, a = w / 4, o = r1(w * 0.145); return `M${x} ${y}V${s}M${x - w / 2} ${s}a${a} ${a} 0 0 1 ${w / 2} 0a${a} ${a} 0 0 1 ${w / 2} 0M${r1(x - o)} ${r1(s - w / 3)}a${o} ${o} 0 1 1 ${2 * o} 0a${o} ${o} 0 1 1 ${-2 * o} 0`; };
const WINDOWS = [[380, 330, 176, 306], [132, 330, 112, 244], [628, 330, 112, 244]];
const Room = () => (
  <g aria-hidden="true">
    <rect width="760" height="520" fill="url(#r-wall)" /><rect y="404" width="760" height="116" fill="url(#r-floor)" /><path d="M0 404H760" className="r-skirt" />
    <g className="far">{WINDOWS.map(([x, y, w, h]) => <g key={x}><path d={arch(x, y + 6, w + 18, h + 15)} className="r-frame" /><path d={arch(x, y, w, h)} fill="url(#r-glass)" /><path d={bars(x, y, w, h)} className="r-bars" /></g>)}</g>
    <ellipse className="glow" cx="380" cy="230" rx="330" ry="250" fill="url(#r-glow)" />
    {WINDOWS.map(([x, , w]) => { const to = 380 + (x - 380) * 1.12; return <path key={x} d={`M${r1(x - w / 2)} 407H${r1(x + w / 2)}L${r1(to + w * 0.62)} 520H${r1(to - w * 0.62)}Z`} fill="url(#r-beam)" />; })}
    <ellipse cx="380" cy="470" rx="338" ry="34" className="r-rug" /><ellipse cx="380" cy="470" rx="316" ry="28" className="r-rug-line" />
    <ellipse cx="380" cy="474" rx="150" ry="13" className="r-shade" /><ellipse cx="178" cy="474" rx="96" ry="10" className="r-shade" /><ellipse cx="600" cy="478" rx="110" ry="10" className="r-shade" />
  </g>
);

const Fade = ({ id, stops, down }: { id: string; stops: [number, string, number?][]; down?: boolean }) => (
  <linearGradient id={id} x2={down ? 0 : 1} y2={down ? 1 : 0}>{stops.map(([o, c, a]) => <stop key={o} offset={o} style={{ stopColor: `var(--${c})`, stopOpacity: a ?? 1 }} />)}</linearGradient>
);

export type Heard = { letters: string; from?: Element | null };
/** tell the page that drums were hit, one letter for each. from = the thing on the page they come from; else it is the kit */
export const call = (letters: string, from?: Element | null) => letters && window.dispatchEvent(new CustomEvent<Heard>("drum", { detail: { letters, from } }));

/** tell the kit which drums come next, so that the sticks are there in time */
export const soon = (letters: string, ms: number) => letters && window.dispatchEvent(new CustomEvent("drum-soon", { detail: { letters, ms } }));

type Spot = [x: number, y: number];
const SPOTS: Record<string, Spot> = { s: [SNARE.x - 8, SNARE.y - 4], h: [HAT.x - 16, HAT.y - 3], c: [CRASH.x - 34, CRASH.y - 12], r: [RIDE.x + 34, RIDE.y - 10], 1: [TOM1.x, TOM1.y - 2], 2: [TOM2.x, TOM2.y - 2], 3: [FLOOR.x + 10, FLOOR.y - 3] };
/** where the two sticks lie while nobody plays: tip and end */
const REST: [Spot, Spot][] = [[[640, 300], [522, 330]], [[648, 316], [528, 312]]];
const LONG = 122, mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two sticks without a drummer. They fly to the drum before it sounds, hit it, and lie down on the snare again when the beat is over */
function useSticks(svg: React.RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const drawn = [...svg.current!.querySelectorAll<SVGGElement>(".stick")];
    const hands = REST.map(([tip, end], i) => ({ i, tip: [...tip] as Spot, end: [...end] as Spot, from: [tip, end] as [Spot, Spot], to: null as Spot | null, start: 0, at: -1e4, used: -1e4 }));
    let frame = 0, last = 1;
    /** the end of the stick is held behind the kit, above its middle */
    const end = (t: Spot, i: number): Spot => { const x = (i ? 452 : 318) - t[0], y = 34 - t[1], l = Math.hypot(x, y) || 1; return [t[0] + (x / l) * LONG, t[1] + (y / l) * LONG]; };
    const draw = (now: number) => {
      let busy = false;
      for (const h of hands) {
        const idle = now - h.at > 1100, target: [Spot, Spot] = idle || !h.to ? REST[h.i] : [h.to, end(h.to, h.i)], t = idle ? Math.min(1, (now - h.at - 1100) / 520) : Math.min(1, Math.max(0, (now - h.start) / Math.max(1, h.at - h.start))), e = idle ? t * t * (3 - 2 * t) : 1 - (1 - t) ** 3;
        if (idle && h.to) (h.from = [h.tip, h.end]), (h.to = null);
        h.tip = [mix(h.from[0][0], target[0][0], e), mix(h.from[0][1], target[0][1], e)]; h.end = [mix(h.from[1][0], target[1][0], e), mix(h.from[1][1], target[1][1], e)];
        const since = now - h.at, lift = idle ? Math.sin(Math.PI * t) * 12 : since < 0 ? Math.sin(Math.PI * Math.min(1, t * 1.14)) * 34 * Math.min(1, (h.at - h.start) / 110) : 17 * (1 - Math.exp(-since / 90)); // up before the hit, a little up after it
        const [tx, ty] = h.tip, [ex, ey] = h.end, turn = (tx > ex ? -1 : 1) * lift, deg = (Math.atan2(ey - ty, ex - tx) * 180) / Math.PI;
        drawn[h.i].setAttribute("transform", `rotate(${turn.toFixed(2)} ${ex.toFixed(1)} ${ey.toFixed(1)}) translate(${tx.toFixed(1)} ${ty.toFixed(1)}) rotate(${deg.toFixed(2)})`);
        if (!idle || t < 1) busy = true;
      }
      frame = busy ? requestAnimationFrame(draw) : 0;
    };
    const plan = (letters: string, ms: number) => {
      const now = performance.now(), free = new Set([0, 1]);
      for (const who of [..."crh123s"].filter((d) => letters.includes(d))) { // cymbals first: they are the right hand, as with most drummers
        if (hands.some((h) => h.to === SPOTS[who] && Math.abs(h.at - now - ms) < 110)) continue; // it is on its way already
        const wish = "crh".includes(who) ? 0 : who === "s" && (letters.includes("h") || now + ms - hands[1].used > 260) ? 1 : 1 - last, i = free.has(wish) ? wish : [...free][0];
        if (i === undefined) break;
        free.delete(i);
        const h = hands[i]; last = i;
        (h.from = [h.tip, h.end]), (h.to = SPOTS[who]), (h.start = now), (h.at = now + ms), (h.used = h.at);
      }
      frame ||= requestAnimationFrame(draw);
    };
    const next = (e: Event) => { const { letters, ms } = (e as CustomEvent<{ letters: string; ms: number }>).detail; plan(letters, ms); }, now = (e: Event) => plan((e as CustomEvent<Heard>).detail.letters, 40);
    draw(performance.now());
    window.addEventListener("drum-soon", next); window.addEventListener("drum", now);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("drum-soon", next); window.removeEventListener("drum", now); };
  }, [svg]);
}

/** the room gets depth: what is far away moves a little less with the mouse than what is near */
function useDepth(svg: React.RefObject<SVGSVGElement | null>) {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const move = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(), part = (v: number) => Math.max(-1, Math.min(1, v)); if (r.bottom < 0 || r.top > innerHeight) return; svg.current!.style.setProperty("--mx", part((e.clientX - r.x - r.width / 2) / (innerWidth / 2)).toFixed(3)); svg.current!.style.setProperty("--my", part((e.clientY - r.y - r.height / 2) / (innerHeight / 2)).toFixed(3)); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [svg]);
}

export function Kit() {
  const box = useRef<SVGSVGElement>(null), mouse = useRef(false);
  useSticks(box);
  useDepth(box);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const heard = (e: Event) => {
      const { letters } = (e as CustomEvent<Heard>).detail;
      for (const who of letters) {
        const part = box.current?.querySelector<SVGGElement>(`[data-drum="${who}"]`);
        if (!part) continue;
        if (calm.matches) part.querySelector(".ring")?.animate([{ opacity: 0.8 }, { opacity: 0 }], 480);
        else part.querySelector(".ring")?.animate(...MOVES.ring), part.animate(...MOVES[part.dataset.move!]);
      }
      if (letters.includes("k") && !calm.matches) box.current?.querySelector(".glow")?.animate([{ opacity: 1 }, { opacity: "var(--glow)" }], { duration: 520, easing: "ease-out" });
    };
    window.addEventListener("drum", heard);
    return () => window.removeEventListener("drum", heard);
  }, []);

  const hit = (target: EventTarget) => {
    const who = (target as Element).closest<SVGGElement>("[data-drum]")?.dataset.drum;
    if (who) strike(who), call(who);
  };
  const keys = (e: KeyboardEvent<SVGGElement>) => {
    const all = [...box.current!.querySelectorAll<SVGGElement>("[data-drum]")], i = all.indexOf(e.currentTarget), next = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (next) all[(i + next + all.length) % all.length].focus();
    else if (e.key === "Enter" || e.key === " ") hit(e.currentTarget);
    else return;
    e.preventDefault();
  };

  return (
    // with a mouse at once; with a finger only when it was a tap, so that scrolling over the drums makes no noise
    <svg ref={box} className="kit" viewBox="0 8 760 504" fill="none" strokeLinecap="round" strokeLinejoin="round" role="group" aria-label="A drum kit to play on"
      onPointerDown={(e) => { mouse.current = e.pointerType === "mouse"; if (mouse.current && e.button === 0) hit(e.target); }} onClick={(e) => { if (!mouse.current) hit(e.target); mouse.current = false; }}>
      <defs>
        <Fade id="k-wood" stops={[[0, "k-wood-2"], [0.22, "k-wood-1"], [0.5, "k-wood-2"], [1, "k-wood-3"]]} /><Fade id="k-shell" stops={[[0, "k-steel"], [0.25, "k-head-1"], [0.6, "k-steel"], [1, "k-steel-2"]]} />
        <Fade id="k-brass" stops={[[0, "k-brass-2"], [0.3, "k-brass-1"], [0.55, "k-brass-2"], [0.78, "k-brass-1"], [1, "k-brass-2"]]} />
        <Fade id="k-head" down stops={[[0, "k-head-2"], [1, "k-head-1"]]} /><Fade id="k-front" down stops={[[0, "k-head-1"], [1, "k-head-2"]]} />
        <Fade id="r-wall" down stops={[[0, "r-wall-1"], [1, "r-wall-2"]]} /><Fade id="r-floor" down stops={[[0, "r-floor-1"], [1, "r-floor-2"]]} /><Fade id="r-glass" down stops={[[0, "r-glass-1"], [1, "r-glass-2"]]} /><Fade id="r-beam" down stops={[[0, "r-light", 0.42], [1, "r-light", 0]]} />
        <radialGradient id="r-glow"><stop style={{ stopColor: "var(--r-light)", stopOpacity: 0.55 }} /><stop offset="1" style={{ stopColor: "var(--r-light)", stopOpacity: 0 }} /></radialGradient>
      </defs>
      <Room />
      <g className="near">
      <g aria-hidden="true">
        <Tube d="M112 214V458M112 216L166 152M112 430L82 474M112 430L138 470" /><Tube d="M628 208V458M628 212L586 128M628 430L604 470M628 430L650 470" />
        <Tube d="M664 226V462" w={3.4} /><Tube d="M664 284V440" w={6} /><Tube d="M664 430L634 478M664 430L696 478" />
        <Tube d="M574 372V440M574 432L542 480M574 432L608 480M574 384L532 352M574 384L616 352" />
        <Tube d="M106 380V474M178 424V484M250 380V474" /><Tube d="M380 246V196M380 208L336 214M380 208L426 208" w={6} /><Tube d="M286 418L250 474M474 418L510 474" w={5.5} />
        <ellipse cx={HAT.x} cy={HAT.y + 9} rx={HAT.rx} ry={HAT.ry} className="k-brass-under k-edge" />
      </g>
      {PARTS.map(([who, name, move, { x, y }, art, turn], i) => (
        <g key={who} transform={turn}><g data-drum={who} data-move={move} className="part" style={{ transformOrigin: `${x}px ${y}px` }} role="button" tabIndex={i ? -1 : 0} aria-label={name} onKeyDown={keys}>{art}</g></g>
      ))}
      <g aria-hidden="true" pointerEvents="none">
        {REST.map(([[x, y], [a, b]], i) => <g key={i} className="stick" transform={`translate(${x} ${y}) rotate(${r1((Math.atan2(b - y, a - x) * 180) / Math.PI)})`}><path d={`M3 0H${LONG}`} className="k-line" strokeWidth="7.4" /><path d={`M3 0H${LONG}`} className="k-wood" strokeWidth="4.8" /><ellipse cx="2" rx="6" ry="3.9" className="k-bead" /></g>)}
      </g>
      </g>
    </svg>
  );
}
