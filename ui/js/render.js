// Drawing objects to a canvas, and to SVG. Glows are cached as small pictures so they cost almost nothing to redraw.
// This file also runs inside worker.js, on another processor core.
import { S, geo, mat, isLine, emit, worldBox, seen, crew, tucked, wide, within } from './model.js';
import * as G from './geom.js';
import { emitParts, drawParts, dropSprites, STILL, KINDS } from './parts.js';
import { TYPES } from './types.js';
const { rad, lerp, TAU, clamp } = G, { min } = Math;

// ---------- patterns: one tile, 10 units wide. Used by both the canvas and SVG export ----------
const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const hole = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0Z`; // the other way round, so it cuts a hole in a circ
const spark = (x, y, r, n = 5, d = .42) => Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * (i / n - .5), l = i % 2 ? r * d : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * l).toFixed(2)} ${(y + Math.sin(a) * l).toFixed(2)}`; }).join('') + 'Z';
// q: the separate pieces, for more than two colors: [path, how the color number changes per tile sideways, and per tile down, first color number]. cell: the size of one tile, when it is not w × h.
// full: the pieces cover everything, so all colors take turns. Otherwise the second color is the background, and the others take turns on top of it.
// Patterns without d are drawn from their pieces with two colors as well.
export const PATTERNS = {
  stripes: { name: 'Stripes', w: 10, h: 10, d: 'M0 0H5V10H0Z', full: true, cell: [5, 10], q: [['M0 0H5V10H0Z', 1, 0, 0]] },
  checks: { name: 'Checks', w: 10, h: 10, d: 'M0 0H5V5H0ZM5 5H10V10H5Z', full: true, cell: [5, 5], q: [['M0 0H5V5H0Z', 1, 1, 0]] },
  dots: { name: 'Dots', w: 10, h: 10, d: circ(2.5, 2.5, 1.7) + circ(7.5, 7.5, 1.7), q: [[circ(2.5, 2.5, 1.7), 1, 1, 0], [circ(7.5, 7.5, 1.7), 1, 1, 1]] },
  zigzag: { name: 'Zigzag', w: 10, h: 10, d: 'M0 5L5 0L10 5V10L5 5L0 10Z', full: true, cell: [10, 5], q: [['M0 5L5 0L10 5V10L5 5L0 10Z', 0, 1, 0]] },
  scales: { name: 'Scales', w: 10, h: 10, d: 'M0 0A5 5 0 0 0 10 0H8.6A3.6 3.6 0 0 1 1.4 0ZM-5 5A5 5 0 0 0 5 5H3.6A3.6 3.6 0 0 1 -3.6 5ZM5 5A5 5 0 0 0 15 5H13.6A3.6 3.6 0 0 1 6.4 5Z', q: [['M0 0A5 5 0 0 0 10 0H8.6A3.6 3.6 0 0 1 1.4 0Z', 0, 2, 0], ['M5 5A5 5 0 0 0 15 5H13.6A3.6 3.6 0 0 1 6.4 5Z', 0, 2, 1]] },
  hex: { name: 'Hexagons', w: 10, h: 17.32, d: 'M5 .7L9.4 3.2V8.35L5 10.9L.6 8.35V3.2ZM0 9.36L4.4 11.9V17.02L0 19.56L-4.4 17.02V11.9ZM10 9.36L14.4 11.9V17.02L10 19.56L5.6 17.02V11.9ZM0 -7.96L4.4 -5.42V-.3L0 2.24L-4.4 -.3V-5.42ZM10 -7.96L14.4 -5.42V-.3L10 2.24L5.6 -.3V-5.42Z', q: [['M5 .7L9.4 3.2V8.35L5 10.9L.6 8.35V3.2Z', 1, -3, 0], ['M10 9.36L14.4 11.9V17.02L10 19.56L5.6 17.02V11.9Z', 1, -3, -1]] },
  bricks: { name: 'Bricks', w: 10, h: 10, d: 'M.4 .4H9.6V4.6H.4ZM-4.6 5.4H4.6V9.6H-4.6ZM5.4 5.4H14.6V9.6H5.4Z', q: [['M.4 .4H9.6V4.6H.4Z', 1, 1, 0], ['M5.4 5.4H14.6V9.6H5.4Z', 1, 1, 1]] },
  grid: { name: 'Grid', w: 10, h: 10, d: 'M0 0H10V1.5H0ZM0 1.5H1.5V10H0Z', q: [['M0 0H10V1.5H0Z', 0, 1, 0], ['M0 1.5H1.5V10H0Z', 1, 0, 0]] },
  weave: { name: 'Basket', w: 10, h: 10, q: [['M.2 .35H4.8V1.55H.2ZM.2 1.9H4.8V3.1H.2ZM.2 3.45H4.8V4.65H.2Z', 1, 1, 0], ['M5.35 .2H6.55V4.8H5.35ZM6.9 .2H8.1V4.8H6.9ZM8.45 .2H9.65V4.8H8.45Z', 1, 1, 1], ['M.35 5.2H1.55V9.8H.35ZM1.9 5.2H3.1V9.8H1.9ZM3.45 5.2H4.65V9.8H3.45Z', 1, 1, 1], ['M5.2 5.35H9.8V6.55H5.2ZM5.2 6.9H9.8V8.1H5.2ZM5.2 8.45H9.8V9.65H5.2Z', 1, 1, 2]] },
  harlequin: { name: 'Harlequin', w: 6, h: 10, full: true, q: [['M3 0L6 5L3 10L0 5Z', 0, 2, 0], ['M6 5L9 10L6 15L3 10Z', 0, 2, 1]] },
  triangles: { name: 'Triangles', w: 10, h: 8.66, full: true, q: [['M0 8.66L5 0L10 8.66Z', 2, 2, 0], ['M5 0H15L10 8.66Z', 2, 2, 1]] },
  herring: { name: 'Fishbone', w: 10, h: 4, q: [['M.2 .3L4.8 4.9V8.1L.2 3.5Z', 0, 1, 0], ['M5.2 6.9L9.800 2.3V5.5L5.2 10.1Z', 0, 1, 1]] },
  waves: { name: 'Waves', w: 10, h: 5, full: true, q: [['M0 2.5C2 0 3 0 5 2.5S8 5 10 2.5V7.5C8 10 7 10 5 7.5S2 5 0 7.5Z', 0, 1, 0]] },
  cubes: { name: 'Cubes', w: 10, h: 17.32, full: true, even: true, q: [['M5 0L10 2.887L5 5.774L0 2.887Z', 3, 0, 0], ['M0 2.887L5 5.774V11.547L0 8.66Z', 3, 0, 1], ['M10 2.887V8.66L5 11.547V5.774Z', 3, 0, 2], ['M10 8.66L15 11.547L10 14.434L5 11.547Z', 3, 0, 3], ['M5 11.547L10 14.434V20.207L5 17.32Z', 3, 0, 4], ['M15 11.547V17.32L10 20.207V14.434Z', 3, 0, 5]] }, // even: with two colors, every tile looks the same
  hound: { name: 'Houndstooth', w: 10, h: 10, q: [['M0 0H7.5L5 2.5V5H7.5L10 2.5V5L7.5 7.5V5H5L2.5 7.5V5H0ZM0 5H2.5L0 7.500ZM5 5V7.5L2.5 10H0Z', 1, 1, 0]] },
  mail: { name: 'Chain mail', w: 10, h: 10, q: [[circ(5, 5, 4.4) + hole(5, 5, 3.1), 1, 1, 0], [circ(10, 10, 4.4) + hole(10, 10, 3.1), 1, 1, 1]] },
  stars: { name: 'Stars', w: 10, h: 10, q: [[spark(5, 5, 3.4), 1, 1, 0], [spark(10, 10, 1.7), 1, 1, 1]] },
  plus: { name: 'Crosses', w: 10, h: 10, q: [['M1.800 .5H3.2V1.800H4.5V3.2H3.2V4.5H1.800V3.2H.5V1.800H1.800Z', 1, 1, 0], ['M6.800 5.5H8.2V6.800H9.5V8.2H8.2V9.5H6.800V8.2H5.5V6.800H6.800Z', 1, 1, 1]] },
};
export const colorsOf = f => [f.a, f.b, ...(f.more || [])]; // two colors, or up to eight
// Every piece of one repeating block of a pattern, with its place and color.
function pieces(p, f) {
  const all = colorsOf(f), use = p.full ? all : all.filter((_, i) => i !== 1), n = use.length, [w, h] = p.cell || [p.w, p.h], X = p.q.some(q => q[1] % n) ? n : 1, Y = p.q.some(q => q[2] % n) ? n : 1, l = [];
  for (let j = -1; j <= Y; j++) for (let i = -1; i <= X; i++) for (const [d, a, b, k] of p.q) l.push({ d, x: i * w, y: j * h, c: use[(((p.even && n === 2 ? k % 3 : k + a * i + b * j) % n) + n) % n] }); return { W: w * X, H: h * Y, l };
}
const plain = (f, p) => p.d && !f.more?.length; // two colors in one of the first patterns: exactly the same drawing as ever
const tiles = new Map(); let tileRoom = 0;
export function tile(f) { // { c: the picture of one block, x and y: how many dots one unit is }
  const p = PATTERNS[f.pat] || PATTERNS.stripes, old = plain(f, p), n = 2 + (f.more?.length || 0), size = old ? 24 : clamp(Math.ceil(f.size / 25) * 4, 8, n > 4 ? 16 : 24), key = f.pat + colorsOf(f) + size; let t = tiles.get(key); if (t) return t;
  let c, x; if (old) { c = new OffscreenCanvas(p.w * size, Math.round(p.h * size)); x = c.getContext('2d'); x.fillStyle = f.b; x.fillRect(0, 0, c.width, c.height); x.scale(size, c.height / p.h); x.fillStyle = f.a; x.fill(new Path2D(p.d)); t = { c, x: size, y: size }; }
  else {
    const { W, H, l } = pieces(p, f); c = new OffscreenCanvas(Math.round(W * size), Math.round(H * size)); x = c.getContext('2d'); t = { c, x: c.width / W, y: c.height / H }; x.fillStyle = f.b; x.fillRect(0, 0, c.width, c.height); const P = {};
    for (const q of l) { x.setTransform(t.x, 0, 0, t.y, q.x * t.x, q.y * t.y); x.fillStyle = q.c; const d = P[q.d] ||= new Path2D(q.d); x.fill(d); if (p.full) { x.strokeStyle = q.c; x.lineWidth = .1; x.stroke(d); } }
  }
  tileRoom += c.width * c.height; if (tiles.size > 60 || tileRoom > 2e7) { tiles.clear(); tileRoom = c.width * c.height; } tiles.set(key, t); return t;
}
const stops = (g, f) => { const l = colorsOf(f); l.forEach((c, i) => g.addColorStop(i / (l.length - 1), c)); return g; };
const pics = new Map();
function load(id) {
  let i = pics.get(id); const src = S.doc.imgs?.[id]; if (i || !src) return i;
  i = { img: null }; i.done = fetch(src).then(r => r.blob()).then(createImageBitmap).then(b => { i.img = b; emit('draw'); }).catch(() => { }); pics.set(id, i); return i;
}
export const picture = id => load(id)?.img || null, pictureLoaded = id => load(id)?.done;

import { materialPaint, materialSVG } from './materials.js';
function paint(ctx, f, b) {
  if (f.t === 'material') return materialPaint(ctx, f, b); // canvas fill style for a box
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = b.x1 - b.x0, h = b.y1 - b.y0;
  if (f.t === 'linear') { const a = rad(f.ang), l = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2, g = ctx.createLinearGradient(cx - Math.cos(a) * l, cy - Math.sin(a) * l, cx + Math.cos(a) * l, cy + Math.sin(a) * l); return stops(g, f); }
  if (f.t === 'radial') return stops(ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2 || 1), f);
  if (f.t === 'pattern') { const t = tile(f), p = ctx.createPattern(t.c, 'repeat'), k = f.size / 10; p.setTransform(t.x === t.y ? new DOMMatrix().rotate(f.ang - 90).scale(k / t.x) : new DOMMatrix().rotate(f.ang - 90).scale(k / t.x, k / t.y)); return p; }
  return f.a;
}

// ---------- glow & shadow sprites ----------
const FX = new WeakMap(); let shelf = [], room = 24e6; // at most 24 million pixels of glow, oldest thrown out first
export function forget() { tiles.clear(); dropSprites(); shelf.forEach(q => { delete q.m[q.kind]; }); shelf = []; } // after the graphics card restarts
function sprite(o, kind, zoom, max) {
  const g = seen(o), e = o[kind], blur = kind === 'glow' ? e.size : e.blur, line = o.stroke.on ? wide(o.stroke) / 2 : isLine(o) ? o.stroke.w / 2 : 0, pad = blur * 1.6 + line + 2;
  const w = g.b.x1 - g.b.x0 + pad * 2, h = g.b.y1 - g.b.y0 + pad * 2; let k = Math.pow(2, Math.ceil(Math.log2(zoom) * 2) / 2); k = Math.min(k, max / w, max / h, blur > 4 ? 32 / blur * Math.max(1, max / 700) : 99); k = Math.max(k, .02);
  const key = `${g.v}|${e.color}|${blur}|${e.power || 0}|${line}|${o.fill.t === 'none'}`, m = FX.get(o) || {}, old = m[kind]; if (old?.key === key && old.k > k * .72 && old.k < k * 3.2) { old.t = performance.now(); return old; }
  const c = new OffscreenCanvas(Math.max(1, Math.ceil(w * k)), Math.max(1, Math.ceil(h * k))), x = c.getContext('2d'), off = c.width + 50;
  x.shadowColor = e.color; x.shadowBlur = blur * k; x.shadowOffsetX = off; x.setTransform(k, 0, 0, k, (pad - g.b.x0) * k - off, (pad - g.b.y0) * k); x.lineJoin = 'round'; x.lineCap = o.stroke.cap === 'flat' ? 'butt' : 'round'; x.lineWidth = line * 2;
  const pow = kind === 'glow' ? e.power / 100 * 3 : 1;
  for (let i = 0; i < pow; i++) { x.globalAlpha = Math.min(1, pow - i); if (o.fill.t !== 'none' && !(o.k === 'line' && !o.closed)) x.fill(g.path, 'evenodd'); if (line) x.stroke(g.path); }
  shelf = shelf.filter(q => q.m[q.kind] === q.s && q.s !== old); let sum = shelf.reduce((n, q) => n + q.s.px, 0) + c.width * c.height; if (sum > room && max <= 1400) { shelf.sort((a, b) => a.s.t - b.s.t); while (sum > room && shelf.length) { const q = shelf.shift(); sum -= q.s.px; delete q.m[q.kind]; } }
  m[kind] = { key, k, c, px: c.width * c.height, t: performance.now(), x: g.b.x0 - pad, y: g.b.y0 - pad, w: c.width / k, h: c.height / k }; shelf.push({ m, kind, s: m[kind] }); FX.set(o, m); return m[kind];
}

// ---------- particles: turn an object's settings into a plain "spec" that parts.js (and the worker) can draw ----------
const rnd = (i, j) => { const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return x - Math.floor(x); };
function edgeSpots(g) { // evenly spaced points along the outline, each with the direction that points away from the shape
  if (g.spots) return g.spots; const out = [], L = g.polys.map(G.polyLen), T = L.reduce((a, b) => a + b, 0) || 1, size = Math.max(g.b.x1 - g.b.x0, g.b.y1 - g.b.y0, 1);
  g.polys.forEach((P, pi) => {
    const n = Math.round(160 * L[pi] / T), at = i => G.walk(P, 0, 0, L[pi] * (P.c ? (i + n) % n : clamp(i, 0, n)) / n + .001), run = []; if (P.pts.length < 2) return; for (let i = 0; i < n; i++) { const p = at(i), a = at(i - 1), b = at(i + 1), l = G.dist(a, b) || 1; run.push([p[0], p[1], (b[1] - a[1]) / l, (a[0] - b[0]) / l, pi]); }
    let vote = 0; for (let i = 0; i < 5 && run.length; i++) { const p = run[Math.floor((i + .5) * run.length / 5)], e = size * .004; vote += P.c && G.inside(g.polys, [p[0] + p[2] * e, p[1] + p[3] * e]) ? 1 : -1; } if (vote > 0) run.forEach(p => { p[2] = -p[2]; p[3] = -p[3]; }); else if (!P.c) run.forEach((p, i) => { if (i % 2) { p[2] = -p[2]; p[3] = -p[3]; } });
    out.push(...run);
  });
  if (!out.length) out.push([0, 0, 0, -1, 0]); return g.spots = out;
}
const seeds = {}, seed = id => seeds[id] ??= [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7) >>> 8;
export const mixed = p => p.mix && p.more?.length ? p.more : []; // the extra kinds, when mixing is on
export function spec(o) { const p = o.parts, q = specOf(o, p), more = mixed(p); q.seed = seed(o.tw || o.id); q.rare = p.rare; if (more.length) q.more = more.map(m => specOf(o, { ...m, at: p.at, back: p.back })); return q; }
function specOf(o, p) {
  const g = seen(o), M = mat(o), R = G.trs(0, 0, o.r), b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }, mid = [(g.b.x0 + g.b.x1) / 2, (g.b.y0 + g.b.y1) / 2], ray = (x, y) => { const l = Math.hypot(x - mid[0], y - mid[1]) || 1; return [x, y, (x - mid[0]) / l, (y - mid[1]) / l, 0]; };
  const f = o.tw && o.tf ? o.tf : 0, F = f ? G.flipMat(f, o.tc) : null, F0 = f && G.flipMat(f); // a mirrored twin shows its particles mirrored too
  const to = l => l.map(s => { let q = G.ap(M, s), n = G.ap(R, [s[2], s[3]]); if (f) { q = G.ap(F, q); n = G.ap(F0, n); } return [q[0], q[1], n[0], n[1], s[4]]; }); let from = p.from || 'edge', spots;
  if (from === 'custom') { if (p.at?.length) spots = to(p.at.map(q => ray(q[0], q[1]))); else from = 'edge'; }
  if (from === 'centre') spots = to([[mid[0], mid[1], 0, -1, 0]]);
  else if (from === 'corners') { const all = [], sharp = []; for (const c of g.cs) c.n.forEach((n, i) => { const s = ray(n[0], n[1]), a = c.n[(i + c.n.length - 1) % c.n.length], z = c.n[(i + 1) % c.n.length], u = G.dist(n, [n[2], n[3]]) > .01 ? [n[2], n[3]] : G.dist(a, [a[4], a[5]]) > .01 ? [a[4], a[5]] : a, w = G.dist(n, [n[4], n[5]]) > .01 ? [n[4], n[5]] : G.dist(z, [z[2], z[3]]) > .01 ? [z[2], z[3]] : z; all.push(s); const t = Math.atan2(n[1] - u[1], n[0] - u[0]) - Math.atan2(w[1] - n[1], w[0] - n[0]); if (Math.cos(t) < .9) sharp.push(s); }); spots = to(sharp.length ? sharp : all); }
  else if (from === 'inside') { if (!g.deep) { g.deep = []; for (let i = 0; i < 900 && g.deep.length < 110; i++) { const x = lerp(g.b.x0, g.b.x1, rnd(i, 1)), y = lerp(g.b.y0, g.b.y1, rnd(i, 2)); if (G.inside(g.polys, [x, y])) g.deep.push(ray(x, y)); } } spots = g.deep.length ? to(g.deep) : null; }
  const edge = to(edgeSpots(g)); for (const s of edge) { b.x0 = Math.min(b.x0, s[0]); b.y0 = Math.min(b.y0, s[1]); b.x1 = Math.max(b.x1, s[0]); b.y1 = Math.max(b.y1, s[1]); }
  const w = b.x1 - b.x0, h = b.y1 - b.y0; if (!spots) { const k = { top: s => s[1] < b.y0 + h * .3, bottom: s => s[1] > b.y1 - h * .3, left: s => s[0] < b.x0 + w * .3, right: s => s[0] > b.x1 - w * .3 }[from]; spots = k ? edge.filter(k) : edge; if (!spots.length) spots = edge; }
  return { flip: F, kind: KINDS[p.kind] ? p.kind : 'embers', type: TYPES[p.kind]?.[p.type - 1] ? p.type : 1, back: !!p.back, form: p.form || 'natural', from, color: p.color, color2: p.color2 || p.color, count: p.count, size: p.size, spread: p.spread, v: p.speed / 50, dir: rad(p.dir || 0), ch: 1 - (p.stab ?? 70) / 100, spots, shut: g.polys.some(P => P.c), c: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], R: Math.hypot(w, h) * .4 };
}

// ---------- one object ----------
export function drawObj(ctx, o, zoom, t, max = 1400, parts = true) {
  if (o.hide) return; const g = seen(o), open = o.k === 'line' && !o.closed, M = mat(o), puff = o.puff ?? 1, bits = parts && o.parts.on && puff && g.cs.length ? spec(o) : null; // puff, lit and z come from an animation
  ctx.save(); ctx.globalAlpha = o.op / 100; if (bits && o.parts.back) drawParts(ctx, bits, t, o.op / 100 * puff);
  const light = (o, kind) => {
    const lit = kind === 'glow' ? o.lit ?? 1 : 1; if (!o[kind].on || !lit || !seen(o).cs.length) return; const s = sprite(o, kind, zoom * (o.zm || 1), o.low ? Math.min(o.low, max) : max); ctx.save();
    if (kind === 'shadow') ctx.translate(Math.cos(rad(o.shadow.ang)) * o.shadow.dist, Math.sin(rad(o.shadow.ang)) * o.shadow.dist);
    ctx.transform(...mat(o)); for (let i = 0; i < lit; i++) { ctx.globalAlpha = o.op / 100 * Math.min(1, lit - i); ctx.drawImage(s.c, s.x, s.y, s.w, s.h); } ctx.restore();
  }, all = crew(o), lit = all.length > 1 && all.includes(o) ? all[0] === o ? all : [] : [o]; // fused, but separate: the lowest one draws everyone's glow and shadow first, so none of it falls on a neighbor
  for (const kind of ['shadow', 'glow']) for (const q of lit) light(q, kind); if (!g.cs.length) return ctx.restore();
  ctx.save(); ctx.transform(...M);
  if (o.stroke.on && o.stroke.more?.length) { ctx.lineJoin = 'round'; ctx.lineCap = o.stroke.cap === 'flat' ? 'butt' : 'round'; let w = wide(o.stroke); for (const q of [...o.stroke.more].reverse()) { ctx.strokeStyle = q.color; ctx.lineWidth = w; ctx.stroke(g.path); w -= q.w * 2; } } // extra outlines, the outermost one first
  if (o.fill.t === 'img') {
    const im = picture(o.fill.img), b = o.fill.box || [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2];
    if (im) { ctx.save(); ctx.clip(g.path, 'evenodd'); ctx.translate((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); ctx.scale(o.fill.fx ? -1 : 1, o.fill.fy ? -1 : 1); ctx.drawImage(im, -(b[2] - b[0]) / 2, -(b[3] - b[1]) / 2, b[2] - b[0], b[3] - b[1]); ctx.restore(); }
  } else if (o.fill.t !== 'none' && !open) { ctx.fillStyle = paint(ctx, o.fill, o.box || geo(o).b); ctx.fill(o.fcs ? g.under ||= G.path2d(o.fcs) : tucked(o) ? geo(o).path : g.path, 'evenodd'); }
  if (o.stroke.on && o.stroke.w > 0) {
    ctx.strokeStyle = o.stroke.color; ctx.lineWidth = o.stroke.w; ctx.lineJoin = 'round'; ctx.lineCap = o.stroke.cap === 'flat' ? 'butt' : 'round';
    if (o.stroke.dash) ctx.setLineDash([o.stroke.w * o.stroke.dash / 25 + .01, o.stroke.w * (1 + o.stroke.dash / 40)]); ctx.stroke(g.path);
  }
  ctx.restore(); if (bits && !o.parts.back) drawParts(ctx, bits, t, o.op / 100 * puff); ctx.restore();
}
export { STILL };
export function drawPage(ctx, zoom, t, { bg = true, objs = S.doc.objs, max = 1400 } = {}) {
  if (bg && S.doc.bg) { ctx.fillStyle = S.doc.bg; ctx.fillRect(0, 0, S.doc.w, S.doc.h); }
  within(objs, () => { for (const o of objs) { try { drawObj(ctx, o, zoom, t, max); } catch (e) { console.error(e); } } });
}

// ---------- SVG ----------
const N = v => +(+v).toFixed(2), ramp = f => { const l = colorsOf(f); return l.map((c, i) => `<stop${i ? ` offset="${N(i / (l.length - 1))}"` : ''} stop-color="${c}"/>`).join(''); };
export function toSVG({ bg, box }) {
  let defs = '', body = '', id = 0; const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const grads = {}, bits = o => { // the same drawing commands as on screen, written down as SVG
    let out = ''; const q = spec(o), P = p => { let d = ''; for (let k = 0; k < p.length; k += 2) d += `${k ? 'L' : 'M'}${N(p[k])} ${N(p[k + 1])}`; return d; }, A = a => a < .995 ? ` opacity="${N(a)}"` : '', ln = (c, w) => `fill="none" stroke="${c}" stroke-width="${N(w)}" stroke-linecap="round" stroke-linejoin="round"`;
    emitParts({
      soft(x, y, r, al, c) { if (!grads[c]) { grads[c] = 'p' + c.slice(1); defs += `<radialGradient id="p${c.slice(1)}"><stop stop-color="${c}"/><stop offset=".25" stop-color="${c}" stop-opacity=".8"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; } out += `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="url(#${grads[c]})"${A(al)}/>`; },
      dot(x, y, r, al, c) { out += `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" fill="${c}"${A(al)}/>`; }, ring(x, y, r, w, al, c) { out += `<circle cx="${N(x)}" cy="${N(y)}" r="${N(r)}" ${ln(c, w)}${A(al)}/>`; },
      line(p, w, al, c, shut) { if (al > .01) out += `<path d="${P(p)}${shut ? 'Z' : ''}" ${ln(c, w)}${A(al)}/>`; }, fill(p, al, c) { out += `<path d="${P(p)}Z" fill="${c}"${A(al)}/>`; }, rect(x, y, w, h, al, c) { out += `<path d="M${N(x)} ${N(y)}h${N(w)}v${N(h)}h${N(-w)}Z" fill="${c}"${A(al)}/>`; },
      shape(d, x, y, z, ang, al, c, w, sx, sy) { if (al > .01 && z > 0) out += `<path transform="translate(${N(x)} ${N(y)}) rotate(${N(G.deg(ang))}) scale(${(z * sx).toFixed(3)} ${(z * sy).toFixed(3)})" d="${d}" ${w ? ln(c, w) : `fill="${c}" fill-rule="evenodd"`}${A(min(1, al))}/>`; },
      glyph(d, x, y, z, ang, w, al, c) { out += `<path transform="translate(${N(x)} ${N(y)}) rotate(${N(G.deg(ang))}) scale(${(+z).toFixed(3)})" d="${d}" ${ln(c, w / z)}${A(al)}/>`; },
    }, q, STILL); return q.flip ? `<g transform="matrix(${q.flip})">${out}</g>` : out;
  };
  const place = o => `transform="translate(${N(o.x)} ${N(o.y)}) rotate(${N(o.r)})"`, lights = (o, i, fill, pic) => { // shadow and glow
    const s = o.stroke, w = wide(s), d = G.svgPath(seen(o).cs), tr = place(o); let out = '';
    const ghost = c => `<path ${tr} d="${d}" fill-rule="evenodd" fill="${fill === 'none' && !pic ? 'none' : c}"${s.on && w ? ` stroke="${c}" stroke-width="${N(w)}" stroke-linejoin="round" stroke-linecap="${s.cap === 'flat' ? 'butt' : 'round'}"` : ''}/>`;
    const blur = (n, v) => { const B = G.bounds(G.xf(seen(o).cs, mat(o))), m = v * 2 + Math.max(s.w, w) + 4; defs += `<filter id="${n}" filterUnits="userSpaceOnUse" x="${N(B.x0 - m)}" y="${N(B.y0 - m)}" width="${N(B.x1 - B.x0 + m * 2)}" height="${N(B.y1 - B.y0 + m * 2)}"><feGaussianBlur stdDeviation="${N(v / 2)}"/></filter>`; };
    if (o.shadow.on) { blur('s' + i, o.shadow.blur); out += `<g transform="translate(${N(Math.cos(rad(o.shadow.ang)) * o.shadow.dist)} ${N(Math.sin(rad(o.shadow.ang)) * o.shadow.dist)})"><g filter="url(#s${i})">${ghost(o.shadow.color)}</g></g>`; }
    if (o.glow.on) { blur('g' + i, o.glow.size); const pw = o.glow.power / 100 * 3; for (let k = 0; k < pw; k++) out += `<g filter="url(#g${i})" opacity="${N(Math.min(1, pw - k))}">${ghost(o.glow.color)}</g>`; } return out;
  };
  for (const o of S.doc.objs) {
    if (o.hide || o.ref) continue; const g = geo(o), look = seen(o), d = G.svgPath(look.cs), all = crew(o).filter(q => !q.ref), lit = all.length > 1 ? all[0] === o ? all : [] : [o]; if (!look.cs.length && !lit.length) continue; const tr = `transform="translate(${N(o.x)} ${N(o.y)}) rotate(${N(o.r)})"`, b = g.b, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = b.x1 - b.x0, h = b.y1 - b.y0, f = o.fill, i = ++id; let fill = f.a, pic = '';
    if (f.t === 'none' || (o.k === 'line' && !o.closed)) fill = 'none';
    else if (f.t === 'linear') { const a = rad(f.ang), l = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2; defs += `<linearGradient id="f${i}" gradientUnits="userSpaceOnUse" x1="${N(cx - Math.cos(a) * l)}" y1="${N(cy - Math.sin(a) * l)}" x2="${N(cx + Math.cos(a) * l)}" y2="${N(cy + Math.sin(a) * l)}">${ramp(f)}</linearGradient>`; fill = `url(#f${i})`; }
    else if (f.t === 'radial') { defs += `<radialGradient id="f${i}" gradientUnits="userSpaceOnUse" cx="${N(cx)}" cy="${N(cy)}" r="${N(Math.max(w, h) / 2)}">${ramp(f)}</radialGradient>`; fill = `url(#f${i})`; }
    else if (f.t === 'material') { defs += materialSVG(f, i); fill = 'url(#f' + i + ')'; }
    else if (f.t === 'pattern' && !plain(f, PATTERNS[f.pat])) { const p = PATTERNS[f.pat], q = pieces(p, f); defs += `<pattern id="f${i}" patternUnits="userSpaceOnUse" width="${N(q.W)}" height="${N(q.H)}" patternTransform="rotate(${f.ang - 90}) scale(${N(f.size / 10)})"><rect width="${N(q.W)}" height="${N(q.H)}" fill="${f.b}"/>${q.l.map(e => `<path transform="translate(${N(e.x)} ${N(e.y)})" d="${e.d}" fill="${e.c}"${p.full ? ` stroke="${e.c}" stroke-width=".1"` : ''}/>`).join('')}</pattern>`; fill = `url(#f${i})`; }
    else if (f.t === 'pattern') { const p = PATTERNS[f.pat]; defs += `<pattern id="f${i}" patternUnits="userSpaceOnUse" width="${p.w}" height="${p.h}" patternTransform="rotate(${f.ang - 90}) scale(${N(f.size / 10)})"><rect width="${p.w}" height="${p.h}" fill="${f.b}"/><path d="${p.d}" fill="${f.a}"/></pattern>`; fill = `url(#f${i})`; }
    else if (f.t === 'img') { const q = f.box || [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2]; defs += `<clipPath id="c${i}"><path d="${d}" clip-rule="evenodd"/></clipPath>`; pic = `<g clip-path="url(#c${i})"><image href="${S.doc.imgs[f.img]}" x="${N(-(q[2] - q[0]) / 2)}" y="${N(-(q[3] - q[1]) / 2)}" width="${N(q[2] - q[0])}" height="${N(q[3] - q[1])}" preserveAspectRatio="none" transform="translate(${N((q[0] + q[2]) / 2)} ${N((q[1] + q[3]) / 2)}) scale(${f.fx ? -1 : 1} ${f.fy ? -1 : 1})"/></g>`; fill = 'none'; }
    const s = o.stroke, st = s.on && s.w > 0 ? ` stroke="${s.color}" stroke-width="${N(s.w)}" stroke-linejoin="round" stroke-linecap="${s.cap === 'flat' ? 'butt' : 'round'}"${s.dash ? ` stroke-dasharray="${N(s.w * s.dash / 25 + .01)} ${N(s.w * (1 + s.dash / 40))}"` : ''}` : '';
    for (const q of lit) if (q !== o) body += `<g${q.op < 100 ? ` opacity="${q.op / 100}"` : ''}>${lights(q, `${i}_${q.id}`, q.fill.t === 'none' || (q.k === 'line' && !q.closed) ? 'none' : q.fill.a, false)}</g>`;
    body += `<g id="${esc(o.id)}"${o.op < 100 ? ` opacity="${o.op / 100}"` : ''}>`;
    if (o.parts.on && o.parts.back) body += bits(o);
    if (lit.includes(o)) body += lights(o, i, fill, pic);
    if (s.on && s.more?.length) { let v = wide(s); for (const q of [...s.more].reverse()) { body += `<path ${tr} d="${d}" fill="none" stroke="${q.color}" stroke-width="${N(v)}" stroke-linejoin="round" stroke-linecap="${s.cap === 'flat' ? 'butt' : 'round'}"/>`; v -= q.w * 2; } }
    body += pic ? `<g ${tr}>${pic}</g>` : ''; if (look !== g && tucked(o)) { body += `<path ${tr} d="${G.svgPath(g.cs)}" fill="${fill}" fill-rule="evenodd"/>`; fill = 'none'; } body += `<path ${tr} d="${d}" fill="${fill}" fill-rule="evenodd"${st}/>`;
    if (o.parts.on && !o.parts.back) body += bits(o);
    body += '</g>';
  }
  const q = box; return `<svg xmlns="http://www.w3.org/2000/svg" width="${N(q.w)}" height="${N(q.h)}" viewBox="${N(q.x)} ${N(q.y)} ${N(q.w)} ${N(q.h)}"><defs>${defs}</defs>${bg && S.doc.bg ? `<rect x="${N(q.x)}" y="${N(q.y)}" width="${N(q.w)}" height="${N(q.h)}" fill="${S.doc.bg}"/>` : ''}${body}</svg>`;
}
// The area one object covers, including glow. The second one is how far its particles can fly.
export function ink(o) { const l = crew(o); if (l.length < 2 || !l.includes(o)) return inkOf(o); const b = l.map(inkOf), f = (k, v) => Math[k](...b.map(q => q[v])); return { x0: f('min', 'x0'), y0: f('min', 'y0'), x1: f('max', 'x1'), y1: f('max', 'y1') }; }
function inkOf(o) { const b = worldBox(o), m = wide(o.stroke) / 2 + 2 + Math.max(o.glow.on ? o.glow.size * 1.7 : 0, o.shadow.on ? o.shadow.dist + o.shadow.blur * 1.7 : 0); return { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m }; }
export function reach(o) { const b = worldBox(o), w = b.x1 - b.x0, h = b.y1 - b.y0, m = Math.max(...[o.parts, ...mixed(o.parts)].map(p => (['orbit', 'vortex'].includes(p.form) || ['occult', 'void', 'magic', 'ghosts'].includes(p.kind) ? Math.max(0, Math.hypot(w, h) * .45 - Math.min(w, h) / 2) : 0) + p.spread * 1.35 + p.size * 4)); return { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m }; }
export function inkBox() { // everything, including glow
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of S.doc.objs) { if (o.hide || o.ref) continue; const b = G.bounds(G.xf(geo(o).cs, mat(o))), m = wide(o.stroke) / 2 + Math.max(o.glow.on ? o.glow.size * 1.2 : 0, o.shadow.on ? o.shadow.dist + o.shadow.blur : 0, o.parts.on ? b.x0 - reach(o).x0 - o.parts.size * 3 : 0); x0 = Math.min(x0, b.x0 - m); y0 = Math.min(y0, b.y0 - m); x1 = Math.max(x1, b.x1 + m); y1 = Math.max(y1, b.y1 + m); }
  return x0 === Infinity ? { x: 0, y: 0, w: S.doc.w, h: S.doc.h } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// A copy of an object with its final outline worked out, so a worker can draw it without fonts or the shape solver.
export const bake = o => { const { pts, pulls, warp, mx, my, vx, vy, fz, ...r } = o, open = o.k === 'line' && !o.closed; return { ...r, k: 'path', p: {}, cs: seen(o).cs, ...(o.fs ? { fcs: tucked(o) ? geo(o).cs : seen(o).cs, box: geo(o).b } : {}), fill: open ? { ...o.fill, t: 'none' } : o.fill.t === 'img' && !o.fill.box ? { ...o.fill, box: [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2] } : o.fill }; };
