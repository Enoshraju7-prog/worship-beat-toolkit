"use client";
// Every song has a picture of its own, cut out of coloured glass. lib/sign-art.ts has the drawings, lib/signs.ts says who gets which.
import { memo, useState } from "react";
import { luck } from "@/lib/figures.ts";
import { ART } from "@/lib/sign-art.ts";
import type { Want } from "@/lib/talk.ts";
import type { Now } from "@/lib/us.ts";

/** the glass: a net of triangles in four shades, from light to dark. The corners do not lie in straight rows, so it looks cut by hand */
const SHADES = (() => {
  const STEP = 19, corner = (i: number, j: number) => [-14 + (i + (j % 2) / 2) * STEP + (luck(i, j) - 0.5) * 8, -14 + j * STEP * 0.9 + (luck(j, i) - 0.5) * 8].map((v) => v.toFixed(1)).join(" "), shades = ["", "", "", ""];
  for (let j = 0; j < 8; j++) for (let i = 0; i < 7; i++) {
    const [a, b, c, d] = [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)];
    for (const [n, t] of (j % 2 ? [[a, b, d], [a, c, d]] : [[a, b, c], [b, c, d]]).entries()) shades[Math.floor(luck(i * 2 + n, j + 9) * 4)] += `M${t.join("L")}z`;
  }
  return shades;
})();

/** the two sheets of glass, once on every page that shows pictures */
export const Glass = () => (
  <svg className="glass" width="0" height="0" aria-hidden="true">
    {["a", "b"].map((k) => <pattern key={k} id={`glass-${k}`} patternUnits="userSpaceOnUse" width="100" height="100"><rect width="100" height="100" className={k} />{SHADES.map((d, i) => <path key={i} d={d} />)}</pattern>)}
  </svg>
);

const Picture = ({ name, off }: { name?: string; off?: boolean }) => (
  <svg viewBox="-5 -5 110 110" className={off ? "grey" : undefined}>
    {(ART as Record<string, string>)[name ?? ""]?.split("|").map((piece, i) => {
      const [, kind, line, d] = /^ ?([abld])([\d.]*) ?(.+?) ?$/.exec(piece)!, thick = +line, glass = `url(#glass-${kind})`;
      if (kind === "d") return <path key={i} className="dark" d={d} />;
      if (kind === "l") return <path key={i} className="lead" strokeWidth={thick || 3.6} d={d} />;
      return <g key={i}><path className="lead" strokeWidth={thick + 7} d={d} /><path d={d} {...(thick ? { fill: "none", stroke: glass, strokeWidth: thick } : { fill: glass })} /></g>;
    })}
  </svg>
);

/** The picture of one song. done = how much of the song is made, from 0 to 1: it fills with colour from the bottom to the top */
export const Sign = memo(function Sign({ name, done = 1 }: { name?: string; done?: number }) {
  const [first] = useState(done), grows = done < 1 || first < 1;
  return (
    <span className={`sign${done === 1 && first < 1 ? " fresh" : ""}`} aria-hidden="true">
      {done < 1 && <Picture name={name} off />}
      <span className="lit" style={grows ? { clipPath: `inset(${Math.round(100 - done * 100)}% 0 0)` } : undefined}><Picture name={name} /></span>
    </span>
  );
});

/** where every step of the work begins, more or less, as a part of the whole */
const WAY: Record<Want, [step: string, from: number][]> = {
  pads: [["fetch", 0.04], ["listen", 0.22], ["drums", 0.26], ["beat", 0.8], ["pads", 0.86], ["file", 0.94], ["", 1]],
  track: [["fetch", 0.04], ["voice", 0.24], ["track", 0.86], ["file", 0.94], ["", 1]],
};
/** how much of the whole work is done. The Mac only says how far it is with one step */
export function done(want: Want, now?: Now | null) {
  const way = WAY[want], i = way.findIndex(([s]) => s && s === now?.step);
  return i < 0 ? 0.02 : way[i][1] + (way[i + 1][1] - way[i][1]) * Math.min(1, now!.share) * 0.99;
}
