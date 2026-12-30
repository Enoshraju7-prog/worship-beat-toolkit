"use client";
// The dotted paper comes alive: dots near the mouse join up, and every kick and snare sends a wave of lines over the page.
import { useEffect, useRef } from "react";
import type { Heard } from "./kit.tsx";
import { ACROSS, DOWN, figure, luck, type FigureName } from "@/lib/figures.ts";

const GAP = 22, REACH = 78, AIR = 9; // the dots of the paper are 22 apart, see globals.css. AIR = the free room around every word
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Paper() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current!, g = c.getContext("2d")!, warm = new Map<string, number>();
    let frame = 0, before = 0, mouse: { x: number; y: number } | null = null, waves: { x: number; y: number; at: number; loud: number }[] = [];
    const size = () => { const d = Math.min(devicePixelRatio, 2); c.width = innerWidth * d; c.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); };
    // the dots under words and drawings stay as they are, so everything can be read
    let taken = new Set<string>(), looked = -1e4;
    const words = (now: number) => {
      if (now - looked < 350) return;
      looked = now, (taken = new Set());
      const cover = (r: DOMRect) => {
        if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
        for (let i = Math.ceil((r.left + scrollX - AIR - 11) / GAP); i * GAP + 11 <= r.right + scrollX + AIR; i++) for (let j = Math.ceil((r.top + scrollY - AIR - 11) / GAP); j * GAP + 11 <= r.bottom + scrollY + AIR; j++) taken.add(`${i},${j}`);
      };
      document.querySelectorAll(".grid, .story canvas, .dot-figure, input, .round, .chips button").forEach((e) => cover(e.getBoundingClientRect()));
      const all = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), line = document.createRange();
      for (let n = all.nextNode(); n; n = all.nextNode()) {
        const box = n.nodeValue!.trim() ? n.parentElement?.getBoundingClientRect() : null;
        if (!box || box.bottom < 0 || box.top > innerHeight || n.parentElement!.closest(".card, script, style")) continue; // a card lies on the paper anyway
        line.selectNodeContents(n);
        for (const r of line.getClientRects()) cover(r);
      }
    };
    /** warm up the dots around a point of the page. how: distance -> 0 to 1 */
    const heat = (x: number, y: number, far: number, how: (d: number) => number) => {
      for (let i = Math.floor((x - far) / GAP); i <= (x + far) / GAP; i++) for (let j = Math.floor((y - far) / GAP); j <= (y + far) / GAP; j++) {
        if (taken.has(`${i},${j}`)) continue;
        const h = how(Math.hypot(i * GAP + 11 - x, j * GAP + 11 - y));
        if (h > (warm.get(`${i},${j}`) ?? 0)) warm.set(`${i},${j}`, h);
      }
    };
    const draw = (now: number) => {
      const passed = Math.min(50, now - before);
      before = now;
      words(now);
      for (const [k, v] of warm) v < 0.03 || taken.has(k) ? warm.delete(k) : warm.set(k, v * Math.exp(-passed / 260));
      if (mouse) heat(mouse.x + scrollX, mouse.y + scrollY, REACH, (d) => Math.max(0, 1 - d / REACH) * 0.9);
      waves = waves.filter((w) => now - w.at < 900);
      for (const w of waves) { const t = (now - w.at) / 900, r = 60 + 460 * t; heat(w.x, w.y, r + 24, (d) => Math.max(0, 1 - Math.abs(d - r) / 24) * w.loud * (1 - t) * 0.85); }
      g.clearRect(0, 0, innerWidth, innerHeight);
      const css = getComputedStyle(document.documentElement);
      g.strokeStyle = css.getPropertyValue("--join"); g.fillStyle = css.getPropertyValue("--join-dot"); g.lineWidth = 1.3;
      for (const [k, h] of warm) {
        const [i, j] = k.split(",").map(Number), x = i * GAP + 11 - scrollX, y = j * GAP + 11 - scrollY;
        for (const [n, [a, b]] of [[1, 0], [0, 1], [1, 1], [-1, 1]].entries()) {
          const other = warm.get(`${i + a},${j + b}`);
          if (!other || luck(i * 4 + n, j) > (n < 2 ? 0.44 : 0.24)) continue;
          g.globalAlpha = Math.min(h, other);
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * GAP, y + b * GAP); g.stroke();
        }
        g.globalAlpha = h;
        g.beginPath(); g.arc(x, y, 1.3 + 1.3 * h, 0, 7); g.fill();
      }
      frame = warm.size || waves.length ? requestAnimationFrame(draw) : 0;
    };
    const wake = () => { if (!frame && !still()) (before = performance.now()), (frame = requestAnimationFrame(draw)); };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") (mouse = { x: e.clientX, y: e.clientY }), wake(); };
    const leave = () => { mouse = null; };
    const drum = (e: Event) => {
      const { letters, from } = (e as CustomEvent<Heard>).detail, loud = { k: 0.95, s: 0.6 }[[..."ks"].find((d) => letters.includes(d)) ?? ""], kit = (from ?? document.querySelector(".kit"))?.getBoundingClientRect();
      if (!still()) for (const [d, pads] of [["k", ".m-beat"], ["s", ".m-fill"], ["h", ".m-end"]]) if (letters.includes(d)) document.querySelectorAll(`.brand ${pads}`).forEach((p) => p.animate([{ transform: "none" }, { transform: d === "h" ? "scale(.8)" : "scale(1.28)", offset: 0.25 }, { transform: "none" }], 240));
      if (loud && kit && kit.bottom > -200 && kit.top < innerHeight + 200) waves.push({ x: kit.x + kit.width / 2 + scrollX, y: kit.y + kit.height * 0.68 + scrollY, at: performance.now(), loud }), wake();
    };
    size();
    window.addEventListener("resize", size); window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("drum", drum); document.documentElement.addEventListener("pointerleave", leave);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", size); window.removeEventListener("pointermove", move); window.removeEventListener("drum", drum); document.documentElement.removeEventListener("pointerleave", leave); };
  }, []);
  return <canvas ref={canvas} className="paper-dots" aria-hidden="true" />;
}

/** every small triangle of the net: three neighbours. Every second row is moved by half a step, so they all look alike */
const FACETS = Array.from({ length: (ACROSS - 1) * (DOWN - 1) }, (_, k) => { const i = k % (ACROSS - 1), j = Math.floor(k / (ACROSS - 1)), a = j * ACROSS + i, b = a + ACROSS; return j % 2 ? [[a, a + 1, b + 1], [a, b, b + 1]] : [[a, a + 1, b], [a + 1, b, b + 1]]; }).flat();

const known = new Map<FigureName, ReturnType<typeof figure>>();
/** the same picture is worked out only once, however often it is on the page */
const picture = (name: FigureName) => known.get(name) ?? known.set(name, figure(name)).get(name)!;

/** One picture made of a net. It grows when it comes into view, breathes a little, and turns into another picture when the name changes. rest = it stands still, for long lists */
export function DotFigure({ name, rest = false }: { name: FigureName; rest?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), want = useRef(name), turned = useRef(0);
  useEffect(() => { want.current = name; turned.current = performance.now(); }, [name]);

  useEffect(() => {
    const c = canvas.current!, g = c.getContext("2d")!, calm = rest || still(), here = picture("ask").map((n) => ({ x: n.x, y: n.y, light: 0 }));
    let frame = 0, before = 0, goal = picture(want.current), shown = want.current, last = "";
    const draw = (t: number) => {
      const passed = Math.min(50, t - before), css = getComputedStyle(c), d = Math.min(devicePixelRatio, 2), k = c.clientWidth / 116;
      before = t;
      if (shown !== want.current) (goal = picture(want.current)), (shown = want.current);
      if (c.width !== Math.round(c.clientWidth * d)) (c.width = Math.round(c.clientWidth * d)), (c.height = Math.round(c.clientHeight * d));
      let moving = false;
      here.forEach((n, i) => {
        const to = goal[i], wait = (to.y * 2.6 + to.x) * (to.on ? 1.5 : 0.5) + (to.on ? 120 : 0), aim = to.on && t - turned.current > wait ? 1 : to.on ? n.light : t - turned.current > wait ? 0 : n.light, pull = calm ? 1 : 1 - Math.exp(-passed / (aim ? 150 : 90));
        n.light += (aim - n.light) * pull; if (n.light < 0.02) (n.x = to.x), (n.y = to.y); else (n.x += (to.x - n.x) * pull), (n.y += (to.y - n.y) * pull);
        if (Math.abs((to.on ? 1 : 0) - n.light) > 0.01) moving = true;
      });
      const at = here.map((n, i) => (calm ? [n.x, n.y] : [n.x + 0.42 * Math.sin(t / 1100 + i * 1.7), n.y + 0.42 * Math.cos(t / 1300 + i * 2.3)]));
      g.setTransform(d * k, 0, 0, d * k, d * k * 8, d * k * 6);
      g.clearRect(-20, -20, 200, 200);
      const [main, side, line] = ["--net", "--net-2", "--net-line"].map((v) => css.getPropertyValue(v));
      g.strokeStyle = line; g.lineWidth = 0.42; g.lineJoin = "round";
      FACETS.forEach((f, i) => {
        const h = Math.min(...f.map((n) => here[n].light)), chance = luck(i, 3);
        if (h < 0.05) return;
        g.beginPath(); f.forEach((n, q) => (q ? g.lineTo(at[n][0], at[n][1]) : g.moveTo(at[n][0], at[n][1]))); g.closePath();
        g.globalAlpha = h * (0.16 + 0.68 * luck(i, 9) + (calm ? 0 : 0.09 * Math.sin(t / 900 + i))); g.fillStyle = chance > 0.86 ? side : main; g.fill();
        g.globalAlpha = h * 0.85; g.stroke();
      });
      here.forEach((n, i) => { if (n.light < 0.05) return; g.globalAlpha = n.light; g.fillStyle = luck(i, 5) > 0.7 ? side : line; g.beginPath(); g.arc(at[i][0], at[i][1], 0.62 + 0.5 * luck(i, 7), 0, 7); g.fill(); });
      const look = css.getPropertyValue("--net") + shown;
      frame = !calm || moving || look !== last ? requestAnimationFrame(draw) : (setTimeout(() => (frame ||= requestAnimationFrame(draw)), 400), 0);
      last = look;
    };
    let first = true;
    const see = new IntersectionObserver(([e]) => { // it rests while nobody sees it
      cancelAnimationFrame(frame); frame = 0;
      if (!e.isIntersecting) return;
      if (first) (first = false), (turned.current = performance.now());
      before = performance.now(); frame = requestAnimationFrame(draw);
    }, { threshold: 0.25 });
    see.observe(c);
    return () => { see.disconnect(); cancelAnimationFrame(frame); };
  }, [rest]);

  return <canvas ref={canvas} className="dot-figure" data-name={name} aria-hidden="true" />;
}
