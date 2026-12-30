"use client";
// The drawn drum kit, seen from the front, the way the church sees it. Tap a drum and it sounds. Whenever a drum is hit
// somewhere on the page (the event "drum"), the same drum moves here: so the kit plays along with the pads.
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { strike } from "@/lib/drums.ts";

const INK = "#141414", CREAM = "#fffdf7", SAND = "#e4dcc8", BLUE = "#2f4fd8", DEEP = "#1f36a3", SKY = "#8ea2ff", GOLD = "#ffc333", BRASS = "#dd930f", SUN = "#fde9ab", PURPLE = "#6b4fd6", CORAL = "#ff7350", STEEL = "#dcd6c8";
const RAD = Math.PI / 180, r1 = (v: number) => Math.round(v * 10) / 10;

/** the upper edge of a drum: an ellipse */
type Round = { x: number; y: number; rx: number; ry: number };
const at = (o: Round, deg: number) => [r1(o.x + o.rx * Math.sin(deg * RAD)), r1(o.y + o.ry * Math.cos(deg * RAD))];
/** a piece of the wall of a drum: from angle a to b (0 = the front, 90 = the right side), from `up` to `down` below the edge */
function wall(o: Round, a: number, b: number, up: number, down: number) {
  const [x0, y0] = at(o, a), [x1, y1] = at(o, b), arc = `A${o.rx} ${o.ry} 0 0`;
  return `M${x0} ${r1(y0 + up)}${arc} 0 ${x1} ${r1(y1 + up)}V${r1(y1 + down)}${arc} 1 ${x0} ${r1(y0 + down)}Z`;
}
const Tube = ({ d, w = 7 }: { d: string; w?: number }) => <><path d={d} stroke={INK} strokeWidth={w + 5.6} /><path d={d} stroke={STEEL} strokeWidth={w} /></>;
const Foot = ({ x, y }: { x: number; y: number }) => <rect x={x - 9} y={y - 5} width="18" height="10" rx="4" fill={INK} />;

function Tub({ o, h, wood = [BLUE, DEEP, SKY], lugs = [-57, -20, 20, 57] }: { o: Round; h: number; wood?: string[]; lugs?: number[] }) {
  const big = { ...o, rx: o.rx + 4, ry: o.ry + 3 }, long = h > 60 ? 26 : 19;
  return (
    <>
      <path d={wall(o, -90, 90, 0, h)} fill={wood[0]} />
      <path d={wall(o, 34, 90, 0, h)} fill={wood[1]} />
      <path d={wall(o, 12, 34, 0, h)} fill="url(#kit-dots)" />
      <path d={wall(o, -70, -57, 0, h) + wall(o, -50, -46, 0, h)} fill={wood[2]} />
      <path d={wall(o, -90, 90, 0, h)} stroke={INK} />
      {lugs.map((a) => {
        const [x, y] = at(o, a), k = Math.max(0.55, Math.cos(a * RAD));
        return (
          <g key={a}>
            <path d={`M${x} ${r1(y + 4)}V${r1(y + h - 3)}`} stroke={INK} strokeWidth={r1(4.6 * k + 1)} /><path d={`M${x} ${r1(y + 4)}V${r1(y + h - 3)}`} stroke={CREAM} strokeWidth={r1(1.8 * k)} />
            <rect x={r1(x - 5.5 * k)} y={r1(y + h / 2 - long / 2)} width={r1(11 * k)} height={long} rx={r1(4 * k)} fill={STEEL} stroke={INK} strokeWidth="2.4" />
          </g>
        );
      })}
      <path d={wall({ ...o, rx: o.rx + 3, ry: o.ry + 2 }, -90, 90, h - 9, h + 3)} fill={STEEL} stroke={INK} />
      <path d={wall(big, -90, 90, -3, 9)} fill={STEEL} stroke={INK} /><path d={wall(big, -76, -40, 0.5, 4)} fill={CREAM} />
      <ellipse cx={o.x} cy={o.y - 3} rx={big.rx} ry={big.ry} fill={STEEL} stroke={INK} />
      <ellipse cx={o.x} cy={o.y - 3} rx={o.rx - 4} ry={o.ry - 2.5} fill={CREAM} stroke={INK} strokeWidth="2.4" />
      <ellipse cx={o.x} cy={o.y - 3} rx={r1(o.rx * 0.8)} ry={r1(o.ry * 0.74)} stroke={SAND} strokeWidth="2" />
    </>
  );
}

/** a cymbal: its light and its rings lie on the same ellipse */
function Cymbal({ o, nut = true }: { o: Round; nut?: boolean }) {
  const ray = (a: number, b: number) => { const p = at(o, a), q = at(o, b); return `M${o.x} ${o.y}L${p[0]} ${p[1]}A${o.rx} ${o.ry} 0 0 ${a < b ? 0 : 1} ${q[0]} ${q[1]}Z`; }, b = o.rx * 0.2;
  return (
    <>
      <ellipse cx={o.x} cy={o.y + 5} rx={o.rx} ry={o.ry} fill={BRASS} stroke={INK} />
      <ellipse cx={o.x} cy={o.y} rx={o.rx} ry={o.ry} fill={GOLD} />
      <path d={ray(-74, -52) + ray(-46, -40) + ray(106, 128) + ray(134, 140)} fill={CREAM} opacity=".62" /><path d={ray(10, 48)} fill={BRASS} opacity=".32" />
      {[0.86, 0.72, 0.58, 0.44].map((k) => <ellipse key={k} cx={o.x} cy={o.y} rx={r1(o.rx * k)} ry={r1(o.ry * k)} stroke={BRASS} strokeWidth="1.5" />)}
      <ellipse cx={o.x} cy={o.y} rx={o.rx} ry={o.ry} stroke={INK} />
      <path d={`M${r1(o.x - b)} ${o.y - 1}C${r1(o.x - b * 0.8)} ${r1(o.y - b * 0.95)} ${r1(o.x + b * 0.8)} ${r1(o.y - b * 0.95)} ${r1(o.x + b)} ${o.y - 1}C${r1(o.x + b * 0.6)} ${o.y + 4} ${r1(o.x - b * 0.6)} ${o.y + 4} ${r1(o.x - b)} ${o.y - 1}Z`} fill={GOLD} stroke={INK} strokeWidth="2.6" />
      {nut && <><rect x={o.x - 6.5} y={r1(o.y - b * 0.7 - 10)} width="13" height="10" rx="3" fill={CORAL} stroke={INK} strokeWidth="2.6" /><path d={`M${o.x} ${r1(o.y - b * 0.7 - 11)}v-8M${o.x - 8} ${r1(o.y - b * 0.7 - 17)}h16`} stroke={INK} strokeWidth="5" /></>}
    </>
  );
}

const STICK = "M5-5.5H122C142-5.3 158-3.6 168-2.5V2.5C158 3.6 142 5.3 122 5.5H5A5.5 5.5 0 0 1 5-5.5Z";
const Stick = ({ to, tape }: { to: string; tape: string }) => (
  <g transform={to}>
    <path d={STICK} fill="#ebc083" /><path d="M0 1.6H122C142 1.6 158 1 168 .8V2.5C158 3.6 142 5.3 122 5.5H5Z" fill="#c98f45" opacity=".6" />
    <rect x="12" y="-5.5" width="44" height="11" fill={tape} /><path d="M12-5.5v11M56-5.5v11" stroke={INK} strokeWidth="2.2" />
    <path d={STICK} stroke={INK} strokeWidth="2.8" /><path d="M167-2.7C171-7.4 182-7 184 0C182 7 171 7.4 167 2.7Z" fill="#ebc083" stroke={INK} strokeWidth="2.8" />
  </g>
);

/** little lines that flash above a drum when it is hit, and the word you hear */
const Spark = ({ x, y, word }: { x: number; y: number; word: string }) => (
  <g className="spark" aria-hidden="true">
    <path d={[-64, -34, 0, 34, 64].map((a) => { const s = Math.sin(a * RAD), c = Math.cos(a * RAD); return `M${r1(x + 13 * s)} ${r1(y - 13 * c)}L${r1(x + 29 * s)} ${r1(y - 29 * c)}`; }).join("")} stroke={INK} strokeWidth="4.4" />
    <text x={x} y={y - 38} textAnchor="middle">{word}</text>
  </g>
);

const KICK = { x: 380, y: 348 }, TOM1 = { x: 464, y: 112, rx: 68, ry: 20 }, TOM2 = { x: 298, y: 118, rx: 76, ry: 22 }, FLOOR = { x: 156, y: 298, rx: 90, ry: 26 }, SNARE = { x: 592, y: 304, rx: 78, ry: 23 };
const CRASH = { x: 604, y: 78, rx: 100, ry: 22 }, RIDE = { x: 146, y: 108, rx: 114, ry: 25 }, HAT = { x: 694, y: 226, rx: 62, ry: 14 };
const circle = (deg: number, r: number) => `${r1(KICK.x + r * Math.sin(deg * RAD))} ${r1(KICK.y - r * Math.cos(deg * RAD))}`;

const Bass = () => (
  <>
    <circle cx={KICK.x} cy={KICK.y - 13} r="126" fill={DEEP} stroke={INK} />
    <circle cx={KICK.x} cy={KICK.y} r="130" fill={BLUE} stroke={INK} /><circle cx={KICK.x} cy={KICK.y} r="123" stroke={GOLD} strokeWidth="3.4" />
    <circle cx={KICK.x} cy={KICK.y} r="114" fill={CREAM} />
    <path d={Array.from({ length: 12 }, (_, i) => `M${KICK.x} ${KICK.y - 10}L${circle(i * 30 + 7, 113)}A113 113 0 0 1 ${circle(i * 30 + 23, 113)}Z`).join("")} fill={SUN} />
    <circle cx={KICK.x} cy={KICK.y} r="114" stroke={INK} />
    <path d="M369 268h22v34h36v22h-36v76h-22v-76h-36v-22h36Z" fill={CORAL} stroke={INK} strokeWidth="3.4" /><path d="M374 274v122" stroke={CREAM} strokeWidth="3" opacity=".7" />
    <path id="kit-arc" d={`M${circle(262, 101)}A101 101 0 0 0 ${circle(98, 101)}`} /><text className="brand-arc" textAnchor="middle"><textPath href="#kit-arc" startOffset="50%">WORSHIP BEATS</textPath></text>
    <circle cx="456" cy="362" r="16" fill={INK} /><circle cx="456" cy="362" r="12.5" stroke={STEEL} strokeWidth="2.4" />
    {[22, 68, 112, 158, 202, 248, 292, 338].map((a) => <rect key={a} x="-7" y="-13" width="14" height="24" rx="4" transform={`translate(${circle(a, 122)}) rotate(${a})`} fill={STEEL} stroke={INK} strokeWidth="2.6" />)}
  </>
);

/** the parts that sound: the letter of the drum in lib/drums.ts, its name, how it moves and around which point, its drawing, and how crooked it hangs */
const PARTS: [who: string, name: string, move: "drum" | "kick" | "cymbal" | "hat", middle: { x: number; y: number }, art: ReactNode, turn?: string][] = [
  ["2", "Middle tom", "drum", TOM2, <><Tub o={TOM2} h={84} /><Spark x={298} y={92} word="dum" /></>, "rotate(-6 298 160)"],
  ["1", "High tom", "drum", TOM1, <><Tub o={TOM1} h={72} /><Spark x={464} y={88} word="dum" /></>, "rotate(6 464 150)"],
  ["k", "Kick drum", "kick", KICK, <><Bass /><Spark x={380} y={262} word="BOOM" /></>],
  ["3", "Floor tom", "drum", FLOOR, <><Tub o={FLOOR} h={128} lugs={[-62, -31, 0, 31, 62]} /><Spark x={156} y={268} word="doom" /></>],
  ["s", "Snare drum", "drum", SNARE, <><Tub o={SNARE} h={46} wood={[PURPLE, "#4b32ad", "#c3b2ff"]} lugs={[-62, -31, 0, 31, 62]} /><Spark x={592} y={277} word="KA" /></>],
  ["r", "Ride cymbal", "cymbal", RIDE, <><Cymbal o={RIDE} /><Spark x={146} y={78} word="ting" /></>, "rotate(-8 146 108)"],
  ["c", "Crash cymbal", "cymbal", CRASH, <><Cymbal o={CRASH} /><Spark x={604} y={50} word="CRASH" /></>, "rotate(9 604 78)"],
  ["h", "Hi-hat", "hat", HAT, <><Cymbal o={HAT} /><Spark x={694} y={196} word="tss" /></>],
];

const MOVES: Record<string, [Keyframe[], number]> = {
  drum: [[{ transform: "none" }, { transform: "translateY(5px) scale(1.025, .96)", offset: 0.2 }, { transform: "translateY(-2px)", offset: 0.6 }, { transform: "none" }], 220],
  kick: [[{ transform: "none" }, { transform: "scale(1.045)", offset: 0.22 }, { transform: "none" }], 240],
  cymbal: [[{ transform: "none" }, { transform: "rotate(7deg)", offset: 0.1 }, { transform: "rotate(-5deg)", offset: 0.3 }, { transform: "rotate(3deg)", offset: 0.52 }, { transform: "rotate(-1.4deg)", offset: 0.76 }, { transform: "none" }], 1000],
  hat: [[{ transform: "none" }, { transform: "translateY(5px)", offset: 0.25 }, { transform: "none" }], 170],
  spark: [[{ opacity: 1, transform: "scale(.72)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.45 }, { opacity: 0, transform: "scale(1.16)" }], 420],
};

/** tell the page that drums were hit, one letter for each */
export const call = (letters: string, tapped = false) => letters && window.dispatchEvent(new CustomEvent("drum", { detail: { letters, tapped } }));

export function Kit() {
  const box = useRef<HTMLDivElement>(null), mouse = useRef(false);

  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const heard = (e: Event) => {
      const { letters, tapped } = (e as CustomEvent<{ letters: string; tapped: boolean }>).detail;
      for (const who of letters) {
        const part = box.current?.querySelector<SVGGElement>(`[data-drum="${who}"]`), spark = part?.querySelector(".spark");
        if (!part || !spark) continue;
        spark.classList.toggle("quiet", !tapped);
        if (calm.matches) { spark.animate([{ opacity: 1 }, { opacity: 0 }], 420); continue; }
        spark.animate(...MOVES.spark);
        part.animate(...MOVES[part.dataset.move!]);
      }
      // every sticker on the page nods with the kick and the snare
      if (!calm.matches && /[ks]/.test(letters)) document.querySelectorAll(".sticker").forEach((s, i) => s.animate([{ transform: "none" }, { transform: `rotate(${i % 2 ? 2 : -2}deg) scale(1.045)`, offset: 0.25 }, { transform: "none" }], 230));
    };
    window.addEventListener("drum", heard);
    return () => window.removeEventListener("drum", heard);
  }, []);

  const hit = (target: EventTarget) => {
    const who = (target as Element).closest<SVGGElement>("[data-drum]")?.dataset.drum;
    if (who) strike(who), call(who, true);
  };
  const keys = (e: KeyboardEvent<SVGGElement>) => {
    const all = [...box.current!.querySelectorAll<SVGGElement>("[data-drum]")], i = all.indexOf(e.currentTarget), next = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (next) all[(i + next + all.length) % all.length].focus();
    else if (e.key === "Enter" || e.key === " ") hit(e.currentTarget);
    else return;
    e.preventDefault();
  };

  return (
    <div className="kit" ref={box}>
      {/* with a mouse at once; with a finger only when it was a tap, so that scrolling over the drums makes no noise */}
      <svg viewBox="4 6 760 536" fill="none" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" role="group" aria-label="A drum kit to play on"
        onPointerDown={(e) => { mouse.current = e.pointerType === "mouse"; if (mouse.current && e.button === 0) hit(e.target); }} onClick={(e) => { if (!mouse.current) hit(e.target); mouse.current = false; }}>
        <defs><pattern id="kit-dots" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="3.5" cy="3.5" r="1.55" fill={INK} opacity=".2" /></pattern></defs>
        <g aria-hidden="true">
          <path d="M92 462H668L728 526H32Z" fill={CORAL} stroke={INK} /><path d="M112 472H648L692 517H68Z" stroke={CREAM} strokeWidth="3" />
          <path d={Array.from({ length: 13 }, (_, i) => `M${116 + i * 44} 494l13-9 13 9-13 9Z`).join("")} fill={GOLD} stroke={INK} strokeWidth="2" />
          <path d={Array.from({ length: 7 }, (_, i) => `M${r1(87 - i * 8.7)} ${r1(467 + i * 9)}h-10M${r1(673 + i * 8.7)} ${r1(467 + i * 9)}h10`).join("")} stroke={INK} strokeWidth="2.6" />
          <Tube d="M94 196V478M94 204L144 116" /><Tube d="M94 440L56 492M94 440L128 484" w={6} /><Foot x={56} y={494} />
          <Tube d="M650 176V478M650 184L606 88" /><Tube d="M650 440L622 488M650 440L676 486" w={6} />
          <Tube d="M694 190V480" w={5} /><Tube d="M694 262V452" w={10} /><Tube d="M694 440L656 494M694 440L732 494" w={6} /><Foot x={656} y={496} /><Foot x={732} y={496} />
          <Tube d="M592 372V452M592 446L552 496M592 446L630 496" w={7} /><Tube d="M592 384L540 344M592 384L644 344" w={6} /><Foot x={552} y={498} /><Foot x={630} y={498} />
          <Tube d="M72 376V496M156 420V508M240 376V496" w={6} /><Foot x={72} y={498} /><Foot x={156} y={511} /><Foot x={240} y={498} />
          <Tube d="M380 226V150M380 164L330 172M380 164L432 164" w={9} />
          <Tube d="M270 410L226 490M490 410L534 490" w={8} /><Foot x={225} y={494} /><Foot x={535} y={494} />
          <ellipse cx={HAT.x} cy={HAT.y + 13} rx={HAT.rx} ry={HAT.ry} fill={BRASS} stroke={INK} />
        </g>
        {PARTS.map(([who, name, move, { x, y }, art, turn], i) => (
          <g key={who} transform={turn}><g data-drum={who} data-move={move} className="part" style={{ transformOrigin: `${x}px ${y}px` }} role="button" tabIndex={i ? -1 : 0} aria-label={name} onKeyDown={keys}>{art}</g></g>
        ))}
        <g aria-hidden="true" pointerEvents="none"><Stick to="translate(68 292) rotate(-3)" tape={CORAL} /><Stick to="translate(82 312) rotate(-9)" tape={GOLD} /></g>
      </svg>
      <p className="tap" aria-hidden="true">Tap the drums</p>
    </div>
  );
}
