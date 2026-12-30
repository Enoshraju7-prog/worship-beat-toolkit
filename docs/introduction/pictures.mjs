// Draws the pictures of the introduction as SVG, in the dark or in the light look. The drum kit (kit.svg) is the one from the website.
/** the colours of the two looks, the same as on the website. line = around things, "none" in the dark look */
const LOOKS = {
  light: {
    text: "#141414", muted: "#5d5649", rule: "#d8cfbb", line: "#141414", shadow: "#141414", full: { beat: "#2f4fd8", fill: "#ffb81f", end: "#6b4fd6", bass: "#0a5842" }, soft: { beat: "#dfe5ff", fill: "#fbe6a2", end: "#e3dafc" },
    tick: ["#c8efe0", "#0a5842"], phone: ["#141414", "none", "#fffdf7"], string: "#141414", glow: 0, wire: "#141414", box: "#2f4fd8", cone: "#fffdf7", dark: "#141414", stand: "#141414", plan: "#fff", mark: "#ffb81f",
  },
  dark: {
    text: "#fcfcfc", muted: "#a3a19d", rule: "#3a3630", line: "none", shadow: "none", full: { beat: "#b9c4ff", fill: "#f5c451", end: "#c9bcff", bass: "#7be0a8" }, soft: { beat: "#20253d", fill: "#2e2613", end: "#292142" },
    tick: ["#2e2613", "#f5c451"], phone: ["#0b0a09", "#8b826f", "#1b1a18"], string: "#a07d38", glow: 0.2, wire: "#cdbf9f", box: "#3d4c93", cone: "#f3ead7", dark: "#12100d", stand: "#a39c8e", plan: "#f0d698", mark: "#f5c451",
  },
};
let C = LOOKS.dark;
const r1 = (v) => Math.round(v * 10) / 10;
/** a number between 0 and 1 that is always the same for the same place, as on the website */
const luck = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** the two signs that Remixlive draws on a pad: a ring for a loop, a line for a sound that plays once */
const sign = {
  ring: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" role="img" aria-label="Ring"><circle cx="12" cy="12" r="9.6" stroke-dasharray="5.7 1.84"/></svg>',
  line: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" role="img" aria-label="Line"><path d="M3 12H21M3 8.500V15.500M21 8.500V15.500"/></svg>',
};

/** all pictures of the page in one look */
export function pictures(look, kit) {
  C = LOOKS[look];
  const tick = `<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="1" y="1" width="20" height="20" rx="${C.line === "none" ? 7 : 5}" fill="${C.tick[0]}" stroke="${C.line}" stroke-width="2"/><path d="M6 11.5l3.4 3.4L16 8" fill="none" stroke="${C.tick[1]}" stroke-width="2.6"/></svg>`;
  return { COVER: cover(kit, 648), SONG: song(), CABLE: cable(), PLAN: plan(kit), TICK: tick, RING: sign.ring, LINE: sign.line };
}

/** the inside of the kit: its colours (defs), the church room, and the drums */
function parts(kit) {
  const defs = kit.match(/<defs>.*?<\/defs>/s)[0], rest = kit.slice(kit.indexOf("</defs>") + 7, kit.lastIndexOf("</svg>")), cut = rest.indexOf('<g class="near">');
  return { defs, room: rest.slice(0, cut), drums: rest.slice(cut) };
}

/** a phone with 18 pads. on = pads that are playing, as "column-row" */
function phone(x, y, w, h, on = [], line = 2.4) {
  const m = w * 0.06, sx = x + m, sy = y + m, sw = w - 2 * m, sh = h - 2 * m, gap = w * 0.045, pad = w * 0.055, top = h * 0.085, foot = h * 0.05;
  const pw = (sw - 2 * pad - 2 * gap) / 3, ph = (sh - top - foot - 5 * gap) / 6, rows = ["beat", "fill", "beat", "fill", "beat", "fill"];
  let s = `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(w * 0.17)}" fill="${C.phone[0]}" stroke="${C.phone[1]}" stroke-width="${r1(line * 0.8)}"/><rect x="${r1(sx)}" y="${r1(sy)}" width="${r1(sw)}" height="${r1(sh)}" rx="${r1(w * 0.12)}" fill="${C.phone[2]}"/><rect x="${r1(x + w * 0.36)}" y="${r1(sy + h * 0.02)}" width="${r1(w * 0.28)}" height="${r1(h * 0.028)}" rx="${r1(h * 0.014)}" fill="${C.phone[0]}"/>`;
  for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) {
    const kind = c === 2 && r === 5 ? "end" : rows[r], lit = on.includes(`${c}-${r}`);
    s += `<rect x="${r1(sx + pad + c * (pw + gap))}" y="${r1(sy + top + r * (ph + gap))}" width="${r1(pw)}" height="${r1(ph)}" rx="${r1(w * 0.045)}" fill="${(lit ? C.full : C.soft)[kind]}" stroke="${C.line}" stroke-width="${line * 0.66}"/>`;
  }
  return s;
}

/** the cover: the kit in the church, nobody sits at it, and a phone plays it. Lines of dots go from the pads to the drums */
function cover(kit, high) {
  const { defs, drums } = parts(kit), end = 8 + high, grow = (end - 407) / 113;
  // the room is as on the website, only its floor goes down to the end of the page
  const beam = (a, b, da, db) => `<path d="M${a} 407H${b}L${r1(b + db * grow)} ${end}H${r1(a + da * grow)}Z" fill="url(#r-beam)"/>`;
  const room = parts(kit).room.replace(/<rect y="404"[^>]*><\/rect>/, `<rect y="404" width="760" height="${end - 404}" fill="url(#r-floor)"/>`).replace(/<path d="M(292|76|572) 407[^>]*><\/path>/g, "")
    .replace(/(<ellipse cx="380" cy="470" rx="338")/, `${beam(292, 468, -21.1, 21.1)}${beam(76, 188, -43.2, -16.3)}${beam(572, 684, 16.3, 43.2)}$1`);
  const w = 112, h = 208, x = 380 - w / 2, y = end - h - 14;
  /** a line of dots from the phone to a drum, a little crooked, like the dots that join up on the website */
  const string = (from, to, bend, colour, n, seed) => {
    const mid = [(from[0] + to[0]) / 2 + bend[0], (from[1] + to[1]) / 2 + bend[1]], p = [];
    for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? 7 : 0; p.push([0, 1].map((k) => r1((1 - t) ** 2 * from[k] + 2 * t * (1 - t) * mid[k] + t * t * to[k] + (luck(i, seed + k) - 0.5) * j))); }
    return `<path d="M${p.map((q) => q.join(" ")).join("L")}" stroke="${C.string}" stroke-width="2.2"/>${p.map(([a, b], i) => { const r = i === n ? 7.5 : 4.2 + 1.8 * luck(i, seed); return `${C.glow ? `<circle cx="${a}" cy="${b}" r="${r1(r * 2.3)}" fill="${colour}" opacity="${C.glow}"/>` : ""}<circle cx="${a}" cy="${b}" r="${r1(r)}" fill="${colour}" stroke="${C.line}" stroke-width="2"/>`; }).join("")}`;
  };
  const ring = (cx, cy, rx, ry, c) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" stroke="${c}" stroke-width="4.5"/>`;
  return `<svg class="kit" viewBox="0 8 760 ${high}" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="A blue drum kit in a quiet church. Nobody sits at it. In front of it stands a phone with coloured pads, and lines of dots go from the pads to the drums.">${defs}${room}
<ellipse cx="380" cy="${end - 12}" rx="96" ry="9" class="r-shade"/>${drums}
${ring(178, 314, 62, 14.5, C.full.fill)}${ring(574, 318, 53, 12.5, C.full.fill)}${ring(380, 352, 97, 97, C.full.fill)}
${string([x + 4, y + 44], [186, 318], [-42, 62], C.full.fill, 9, 3)}${string([x + w - 4, y + 64], [566, 322], [46, 66], C.full.fill, 10, 8)}
${phone(x, y, w, h, ["0-0", "1-0", "2-1"])}</svg>`;
}

/** What happens to a song: one thick wave, then four lines, then the line of the drums is cut into pads */
function song(wide = 491) {
  const N = 72, left = 88, step = (wide - left) / N, gap = 5.3, dot = 2.25, who = ["Voice", "Keys", "Bass", "Drums"], colour = [C.full.fill, C.full.end, C.full.bass, C.full.beat];
  const loud = (s, i) => s === 0 ? Math.max(0, Math.sin(i / 6.1) + 0.35) * (1.6 + 1.5 * luck(i, 1)) : s === 1 ? 1.5 + Math.sin(i / 9) + luck(i, 2) : s === 2 ? (i % 8 < 6 ? 1.6 + (i % 8 < 2 ? 0.8 : 0) : 0.4) : [4.6, 2.6, 1.2, 0.8, 1.4, 0.7, 2.6, 1.3, 5.2, 3.2, 1.5, 0.8, 1.5, 0.8, 1.2, 0.7][i % 16];
  const mixY = 40, lane = [104, 130, 154, 181], padY = 238, padH = 46, kinds = ["beat", "fill", "beat", "fill", "beat", "fill", "beat", "fill", "end"], pitch = (wide - left) / 9;
  const c = (x, y, f) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${dot}" fill="${f}"/>`;
  let mix = "", apart = "", pads = "";
  for (let p = 0; p < 9; p++) pads += `<rect x="${r1(left + p * pitch + 2)}" y="${padY - padH / 2}" width="${r1(pitch - 7)}" height="${padH}" rx="8" fill="${C.shadow}" transform="translate(3 3)"/><rect x="${r1(left + p * pitch + 2)}" y="${padY - padH / 2}" width="${r1(pitch - 7)}" height="${padH}" rx="8" fill="${C.soft[kinds[p]]}" stroke="${C.line}" stroke-width="2"/>`;
  for (let i = 0; i < N; i++) {
    const x = left + (i + 0.5) * step, here = [];
    for (let s = 0; s < 4; s++) { const n = Math.max(1, Math.round(loud(s, i))); for (let l = 0; l < n; l++) here.push({ s, row: l - (n - 1) / 2 }); }
    [...here].sort((a, b) => luck(a.s * 7 + a.row, i) - luck(b.s * 7 + b.row, i)).forEach((d, n) => (mix += c(x, mixY + (n - (here.length - 1) / 2) * gap, colour[d.s])));
    here.forEach((d) => (apart += c(x, lane[d.s] + d.row * gap * 0.92, colour[d.s])));
    const p = Math.floor(i / 8), px = left + p * pitch + 2 + (pitch - 7) / 2 + ((i % 8) - 3.5) * 3.75;
    here.filter((d) => d.s === 3).forEach((d) => (pads += `<circle cx="${r1(px)}" cy="${r1(padY + d.row * 4.9)}" r="1.85" fill="${C.full[kinds[p]]}"/>`));
  }
  const say = (t, y, size = 13, weight = 600, f = C.text) => `<text x="0" y="${y}" font-size="${size}" font-weight="${weight}" fill="${f}" dominant-baseline="middle">${t}</text>`;
  const down = (y) => `<path d="M34 ${y}v15m-5.500 -5.500 5.500 5.500 5.500-5.500" stroke="${C.text}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="song" viewBox="0 0 ${wide} 266" role="img" aria-label="Top: a song as one thick wave of dots. Middle: the same dots in four lines, voice, keys, bass and drums. Bottom: the line of the drums, cut into nine pads.">${say("Your song", mixY, 14, 700)}${down(62)}${who.map((w, s) => say(w, lane[s], 13, s === 3 ? 700 : 500, s === 3 ? C.full.beat : C.muted)).join("")}${down(200)}${say("Your pads", padY, 14, 700)}${mix}${apart}${pads}</svg>`;
}

/** the way of the sound: phone, small adapter, cable, speaker */
function cable() {
  const speaker = `<g transform="translate(66 22) scale(.845)"><path d="M414 128V158M414 134l-24 24M414 134l24 24" stroke="${C.stand}" stroke-width="5"/><rect x="376" y="14" width="76" height="116" rx="9" fill="${C.shadow}" transform="translate(4 4)"/><rect x="376" y="14" width="76" height="116" rx="9" fill="${C.box}" stroke="${C.line}" stroke-width="2.6"/><circle cx="414" cy="42" r="14" fill="${C.cone}" stroke="${C.dark}" stroke-width="2.6"/><circle cx="414" cy="42" r="5" fill="${C.dark}"/><circle cx="414" cy="92" r="27" fill="${C.cone}" stroke="${C.dark}" stroke-width="2.6"/><circle cx="414" cy="92" r="17" stroke="${C.dark}" stroke-width="1.6"/><circle cx="414" cy="92" r="7" fill="${C.dark}"/></g>`;
  const waves = [12, 22, 32].map((d, i) => `<path d="M${452 + d * 0.72} ${80 - d * 0.9}a${22 + d} ${22 + d} 0 0 1 0 ${d * 1.8}" stroke="${C.full.fill}" stroke-width="${4 - i * 0.6}"/>`).join("");
  const line = "M80 146C80 163 112 160 128 156M158 148C204 130 190 94 228 100S264 162 314 156S356 130 384 124";
  return `<svg class="cable" viewBox="0 18 491 149" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="A phone, a small adapter, a cable and a speaker, joined in this order"><path d="M10 157H481" stroke="${C.rule}" stroke-width="2"/><path d="${line}" stroke="${C.wire}" stroke-width="6"/><g transform="rotate(-18 143 153)"><rect x="126" y="146" width="34" height="14" rx="5" fill="${C.cone}" stroke="${C.dark}" stroke-width="2.4"/><path d="M149 146v14" stroke="${C.dark}" stroke-width="2"/></g>${phone(46, 22, 68, 126, ["0-0"], 2.2)}${speaker}${waves}</svg>`;
}

/** the last page: the kit of the cover again, as the drawing of an architect */
function plan(kit) {
  const { room, drums } = parts(kit), W = C.plan, k = 0.5, ox = 55, oy = 35, at = (x, y) => [r1(ox + x * k), r1(oy + (y - 8) * k)];
  const windows = room.match(/<g class="far">.*?<\/g><\/g>/s)[0], rug = '<ellipse cx="380" cy="470" rx="338" ry="34" class="r-rug"/>';
  const say = (x, y, lines, anchor = "start") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? 15 : 0}">${l}</tspan>`).join("")}</text>`;
  const lead = (from, to) => `<path d="M${from.join(" ")}L${to.join(" ")}" stroke="${W}" stroke-width="1.1"/><circle cx="${to[0]}" cy="${to[1]}" r="2.6" fill="${C.mark}"/>`;
  /** a measure: a line with a small stroke at both ends */
  const flat = (a, b, y) => `<path d="M${a} ${y}H${b}M${a} ${y - 6}V${y + 6}M${b} ${y - 6}V${y + 6}" stroke="${W}" stroke-width="1.2"/><path d="M${a - 3} ${y + 3}l6-6M${b - 3} ${y + 3}l6-6" stroke="${W}" stroke-width="1.6"/>`;
  const tall = (a, b, x) => `<path d="M${x} ${a}V${b}M${x - 6} ${a}H${x + 6}M${x - 6} ${b}H${x + 6}" stroke="${W}" stroke-width="1.2"/><path d="M${x - 3} ${a + 3}l6-6M${x - 3} ${b + 3}l6-6" stroke="${W}" stroke-width="1.6"/>`;
  const px = 26, py = 360, pw = 54, ph = 100, pads = [];
  for (let c = 0; c < 3; c++) for (let r = 0; r < 6; r++) pads.push(`<rect x="${px + 6 + c * 14.6}" y="${py + 14 + r * 13}" width="12.4" height="10.6" rx="2.4" stroke="${W}" stroke-width="1.1"${!c && !r ? ` fill="${C.mark}"` : ""}/>`);
  return `<svg class="drawing" viewBox="0 0 491 474" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="The drum kit of the cover as a line drawing, with measures and notes like the plan of an architect">
<g transform="translate(${ox} ${r1(oy - 8 * k)}) scale(${k})"><g class="thin">${windows}</g>${rug}${drums}</g>
${lead([245, 24], at(380, 108))}${say(245, 17, ["the drummer sits here: nobody"], "middle")}
${lead([421, 60], at(622, 124))}${say(478, 54, ["crash:", "for the", "chorus"], "end")}
${lead([40, 77], at(118, 152))}${say(12, 50, ["ride:", "ting ting"])}
${flat(76, 414, 301)}<g class="mask"><rect x="150" y="291" width="190" height="20"/></g>${say(245, 305, ["a real drum kit: 2 metres"], "middle")}
<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="9" stroke="${W}" stroke-width="1.7"/><rect x="${px + 20}" y="${py + 5}" width="14" height="3.4" rx="1.700" fill="${W}"/>${pads.join("")}
${tall(py, py + ph, 94)}${say(104, 406, ["this one:", "15 cm"])}
</svg>`;
}
