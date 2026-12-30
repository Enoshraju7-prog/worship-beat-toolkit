"use client";
// What happens to a song, as one picture: all instruments are one thick wave, then they come apart, then only what you want is left.
import { useEffect, useRef, useState } from "react";
import { luck } from "@/lib/figures.ts";
import type { Want } from "@/lib/talk.ts";
import { WANTS } from "./tabs.tsx";

const WHO = ["Voice", "Keys", "Bass", "Drums"], PLACES = [0, 0.5, 1], STAGES = ["Your song", "Taken apart"];
const SAY: Record<Want, string[]> = {
  pads: ["In a recording, the voice, the keys, the bass and the drums are one sound.", "First they are taken apart.", "Then only the drums stay. They become pads that loop in time."],
  track: ["In a recording, the voice, the keys, the bass and the drums are one sound.", "First they are taken apart.", "Then only the voice goes. The music comes together again, and you sing."],
};
/** how loud an instrument is in this column of the picture, in dots */
const loud = (s: number, i: number) =>
  s === 0 ? Math.max(0, Math.sin(i / 6.1) + 0.35) * (1.6 + 1.5 * luck(i, 1)) : s === 1 ? 1.5 + Math.sin(i / 9) + luck(i, 2) : s === 2 ? (i % 8 < 6 ? 1.6 + (i % 8 < 2 ? 0.8 : 0) : 0.4) : [4.6, 2.6, 1.2, 0.8, 1.4, 0.7, 2.6, 1.3, 5.2, 3.2, 1.5, 0.8, 1.5, 0.8, 1.2, 0.7][i % 16];
type Speck = { s: number; i: number; row: number; mix: number; without: number; pad: number; px: number; py: number };

/** every dot of the picture with its three places: in the mix, in its own line, and at the end */
function specks(columns: number): Speck[] {
  const all: Speck[] = [];
  for (let i = 0; i < columns; i++) {
    const here: Speck[] = [];
    for (let s = 0; s < 4; s++) { const n = Math.max(1, Math.round(loud(s, i))); for (let l = 0; l < n; l++) here.push({ s, i, row: l - (n - 1) / 2, mix: 0, without: 0, pad: Math.min(8, Math.floor((i / columns) * 9)), px: 0, py: 0 }); }
    const order = [...here].sort((a, b) => luck(a.s * 7 + a.row, i) - luck(b.s * 7 + b.row, i));
    order.forEach((d, n) => (d.mix = n - (order.length - 1) / 2));
    const rest = order.filter((d) => d.s); rest.forEach((d, n) => (d.without = n - (rest.length - 1) / 2));
    all.push(...here);
  }
  // the line of the drums is cut into nine pieces, and every piece lies in its pad as it was
  const wide = columns / 9;
  for (const d of all) if (d.s === 3) (d.px = ((d.i - d.pad * wide + 0.5) / wide - 0.5) * 0.78), (d.py = d.row * 0.115);
  return all;
}

export function Story() {
  const canvas = useRef<HTMLCanvasElement>(null), aim = useRef(0), own = useRef(false), [want, setWant] = useState<Want>("pads"), wanted = useRef<Want>("pads"), [place, setPlace] = useState(0);
  wanted.current = want;
  const go = (p: number, mine = true) => { aim.current = p; setPlace(p); if (mine) own.current = true; };

  useEffect(() => {
    const c = canvas.current!, g = c.getContext("2d")!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, before = 0, at = 0, voice = 0, dots: Speck[] = [], columns = 0, begun = 0;
    const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const draw = (t: number) => {
      frame = requestAnimationFrame(draw);
      const passed = Math.min(50, t - before), W = c.clientWidth, H = c.clientHeight, d = Math.min(devicePixelRatio, 2), css = getComputedStyle(c), n = W < 600 ? 34 : 72;
      before = t;
      if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) (c.width = Math.round(W * d)), (c.height = Math.round(H * d));
      if (n !== columns) (columns = n), (dots = specks(n));
      if (!own.current && !calm) { begun ||= t; const s = (t - begun) / 1000, p = s < 1.6 ? 0 : s < 4.4 ? 0.5 : 1; if (p !== aim.current) (aim.current = p), setPlace(p); if (s > 7) own.current = true; } // it shows itself once
      at += (aim.current - at) * (calm ? 1 : 1 - Math.exp(-passed / 260)); voice += ((wanted.current === "track" ? 1 : 0) - voice) * (calm ? 1 : 1 - Math.exp(-passed / 200));
      const apart = smooth(0.08, 0.45, at), end = smooth(0.55, 0.97, at), col = [css.getPropertyValue("--fill-on"), css.getPropertyValue("--end-on"), css.getPropertyValue("--good-t"), css.getPropertyValue("--beat-on")];
      const side = W < 600 ? 0 : 84, wide = W - side * apart - 10, step = wide / n, gap = Math.min(H / 15, 12), lane = (s: number) => H * (0.15 + 0.235 * s), size = Math.min(H * 0.29, W * 0.26), room = size * 1.12, left = W / 2 - room, top = H / 2 - room;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      const pads = end * (1 - voice), kinds = [3, 3, 3, 0, 0, 0, 3, 3, 1];
      for (let p = 0; pads > 0.02 && p < 9; p++) { // the pads of the page: beats, fillers, one ending
        const px = left + (p % 3) * room, py = top + Math.floor(p / 3) * room;
        g.globalAlpha = pads; g.beginPath(); g.roundRect(px - size / 2, py - size / 2, size, size, 12); g.fillStyle = css.getPropertyValue(["--fill", "--end", "", "--beat"][kinds[p]]); g.fill();
        if (css.getPropertyValue("--line") !== "transparent") (g.strokeStyle = css.getPropertyValue("--ink")), (g.lineWidth = 2.2), g.stroke();
      }
      const head = ((t / 34) % (n + 14)) - 7;
      for (const o of dots) {
        const x0 = side * apart + 5 + (o.i + 0.5) * step, mid = H / 2 + o.mix * gap, own_ = lane(o.s) + o.row * gap * 0.82, y1 = mid + (own_ - mid) * apart, drum = o.s === 3;
        let x = x0, y = y1, a = 1, c2 = col[o.s];
        if (drum && pads > 0) { const late = smooth(0, 1, Math.min(1, Math.max(0, pads * 1.5 - (o.i / n) * 0.5))); x += (left + (o.pad % 3) * room + o.px * size - x) * late; y += (top + Math.floor(o.pad / 3) * room + o.py * size - y) * late; if (late > 0.6) c2 = col[kinds[o.pad]]; }
        if (!drum) a *= 1 - pads;
        if (voice > 0 && end > 0) { const v = end * voice; if (o.s === 0) (y -= v * H * 0.35), (a *= 1 - v); else y += (H / 2 + o.without * gap - y) * v; }
        if (a < 0.02) continue;
        const beatNow = calm ? 0 : Math.exp(-((o.i - head) ** 2) / 5) * (1 - pads);
        g.globalAlpha = a * (0.82 + 0.18 * luck(o.i, o.row)); g.fillStyle = c2; g.beginPath(); g.arc(x, y - beatNow * Math.sign(y - (apart > 0.5 ? lane(o.s) : H / 2)) * -3, Math.min(step, gap) * (0.34 + 0.13 * beatNow) * (drum ? 1 - 0.12 * pads : 1), 0, 7); g.fill();
      }
      const names = smooth(0.6, 1, apart) * (1 - end);
      if (names > 0.02) { g.fillStyle = css.getPropertyValue("--ink"); g.font = `600 ${W < 600 ? 12 : 14}px ${css.fontFamily}`; g.textBaseline = "middle"; WHO.forEach((w, s) => { g.globalAlpha = names; g.fillText(w, 0, W < 600 ? lane(s) - H * 0.105 : lane(s)); }); }
    };
    const see = new IntersectionObserver(([e]) => { cancelAnimationFrame(frame); if (e.isIntersecting) (before = performance.now()), (frame = requestAnimationFrame(draw)); }, { threshold: 0.35 });
    see.observe(c);
    return () => { see.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  const stage = PLACES.reduce((best, p, i) => (Math.abs(p - place) < Math.abs(PLACES[best] - place) ? i : best), 0);
  return (
    <section className="block story" aria-labelledby="story-title">
      <div className="row"><h2 id="story-title">What happens to your song</h2>
        <div className="seg" role="group" aria-label="What do you want?">{(Object.keys(WANTS) as Want[]).map((w) => <button key={w} aria-pressed={want === w} onClick={() => (setWant(w), go(1))}>{WANTS[w].title}</button>)}</div></div>
      <canvas ref={canvas} role="img" aria-label={SAY[want].join(" ")} />
      <p className="said" aria-live="polite">{SAY[want][stage]}</p>
      <div className="pull">
        <input type="range" min={0} max={1} step={0.01} value={place} onChange={(e) => go(Number(e.target.value))} aria-label="From your song to the result" aria-valuetext={[...STAGES, WANTS[want].title][stage]} />
        <div>{[...STAGES, want === "pads" ? "Your pads" : "Your music"].map((s, i) => <button key={i} className={stage === i ? "now" : ""} onClick={() => go(PLACES[i])}>{s}</button>)}</div>
      </div>
    </section>
  );
}
