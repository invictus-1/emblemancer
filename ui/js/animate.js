// The animation engine: where every shape is, how it is turned, how big it is and what is switched on, at any moment. No buttons here, so workers can use it too.
// A node: { i: id, t: seconds, k: 'move' | 'turn' | 'size', e: how it gets there, ...its values, ...its switches }
//   move: x, y = how far from its place in the drawing.   turn: a = degrees, px, py = the rotator, seen from the shape's place, up = keeps upright.   size: x, y = times as wide and high, px, py = the middle it grows around
//   switches: parts 0/1, show 0/1, li = Initial Light, lf = Final Light (its strength, 0 to 3), lo = light off, warp = { slider: value }, fit = crazy, but never bigger than the shape was
import * as M from './model.js';
import * as G from './geom.js';
import { WARPS, warped } from './warp.js';
import { drawObj, bake, STILL } from './render.js';
const { rad, clamp, lerp, normDeg } = G, { min, max, abs, cos, sin, round, floor, PI } = Math;

export const KINDS = { move: 'Move', turn: 'Rotator', size: 'Size' };
export const EASE = { smooth: 'Smooth', steady: 'Steady', in: 'Speeds up', out: 'Slows down', spring: 'Spring', bounce: 'Bounce', jump: 'Jump' };
export const PLAY = { loop: 'Loop', smooth: 'Smooth loop', bounce: 'Back and forth', once: 'Once' };
const hop = u => { const n = 7.5625, d = 2.75; return u < 1 / d ? n * u * u : u < 2 / d ? n * (u -= 1.5 / d) * u + .75 : u < 2.5 / d ? n * (u -= 2.25 / d) * u + .9375 : n * (u -= 2.625 / d) * u + .984375; };
const CURVE = { steady: u => u, in: u => u * u * u, out: u => 1 - (1 - u) ** 3, spring: u => 1 - (1 - u) ** 3 * cos(u * PI * 5), bounce: hop, jump: u => u < 1 ? 0 : 1 };

// ---------- one line of values over time ----------
// K = [{ t, v: [numbers], e }]. Smooth nodes flow into each other: it only slows down where it turns around.
function line(nodes, get, base, len, smooth) {
  if (!nodes.length) return null; const K = nodes.map(n => ({ t: n.t, v: get(n), e: n.e || 'smooth', n })); if (K[0].t > 0) K.unshift({ t: 0, v: base, e: 'smooth' });
  const end = K[K.length - 1]; if (smooth && end.t < len - .001) K.push({ t: len, v: K[0].v, e: 'smooth', back: true });
  const N = K.length, round = smooth && N > 2 && K[N - 1].back, D = base.length, zero = base.map(() => 0);
  K.forEach((k, i) => {
    const edge = !i || i === N - 1; if (edge && !round) { k.m = zero; return; } const a = i ? K[i - 1] : K[N - 2], b = i < N - 1 ? K[i + 1] : K[1], h1 = i ? k.t - a.t : K[N - 1].t - a.t, h2 = i < N - 1 ? b.t - k.t : b.t - K[0].t;
    if (h1 < .001 || h2 < .001 || (i ? k : K[N - 1]).e !== 'smooth' || b.e !== 'smooth') { k.m = zero; return; }
    k.m = Array.from({ length: D }, (_, d) => { const p = (k.v[d] - a.v[d]) / h1, q = (b.v[d] - k.v[d]) / h2; if (p * q <= 0) return 0; const m = (b.v[d] - a.v[d]) / (h1 + h2); return Math.sign(m) * min(abs(m), 3 * abs(p), 3 * abs(q)); });
  });
  return K;
}
const spot = (K, t) => { let i = 1; while (i < K.length - 1 && K[i].t <= t) i++; return i; }; // the node it is on its way to
function value(K, t) {
  if (t <= K[0].t || K.length < 2) return K[0].v; const z = K[K.length - 1]; if (t >= z.t) return z.v; const i = spot(K, t), a = K[i - 1], b = K[i], h = b.t - a.t; if (h < .0001) return b.v; const u = (t - a.t) / h;
  if (b.e !== 'smooth') { const w = (CURVE[b.e] || CURVE.steady)(u); return a.v.map((v, d) => v + (b.v[d] - v) * w); }
  const u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 3 * u2 - 2 * u3, h4 = u3 - u2; return a.v.map((v, d) => v * h1 + a.m[d] * h * h2 + b.v[d] * h3 + b.m[d] * h * h4);
}

// ---------- the rotator: every stretch turns around its own node's rotator, on top of what came before ----------
const orbit = (s, n, d) => { const c = cos(rad(d)), z = sin(rad(d)), x = s.x - n.px, y = s.y - n.py; return { a: s.a + d, own: s.own + (n.up ? 0 : d), x: n.px + x * c - y * z, y: n.py + x * z + y * c }; };
function turns(nodes, len, smooth) {
  const K = line(nodes, n => [n.a], [0], len, smooth); if (!K) return null; let s = { a: 0, own: 0, x: 0, y: 0 };
  const last = nodes[nodes.length - 1], end = K[K.length - 1]; K.forEach((k, i) => { k.p = k.n ? { px: k.n.px || 0, py: k.n.py || 0, up: k.n.up } : { px: last.px || 0, py: last.py || 0, up: last.up }; if (!i && !k.n) { k.s = s; return; } if (k.back) k.v = [K[0].v[0] + 360 * round((K[i - 1].v[0] - K[0].v[0]) / 360)]; k.s = s = orbit(s, k.p, k.v[0] - s.a); });
  if (end.back) { const o = K[0].s; let d = normDeg(o.own - end.s.own); if (d > 180) d -= 360; end.fix = { own: d, x: o.x - end.s.x, y: o.y - end.s.y }; } // whatever is left after several rotators is taken along on the way back
  return K;
}
function turnAt(K, t) { if (t <= K[0].t || K.length < 2) return K[0].s; const z = K[K.length - 1]; if (t >= z.t && !z.back) return z.s; const i = spot(K, t), b = K[i], s = orbit(K[i - 1].s, b.p, value(K, min(t, z.t))[0] - K[i - 1].s.a); if (b.fix) { const u = clamp((t - K[i - 1].t) / max(.001, b.t - K[i - 1].t), 0, 1), w = u * u * (3 - 2 * u); s.own += b.fix.own * w; s.x += b.fix.x * w; s.y += b.fix.y * w; } return s; }

// ---------- switches ----------
// Before the first switch it is the other way around: "Show" after one second means it is hidden until then.
function flips(nodes, key) { const l = nodes.filter(n => n[key] != null).map(n => ({ t: n.t, on: !!n[key] })); return l.length ? l : null; }
const isOn = (l, t) => { let on = !l[0].on; for (const q of l) if (q.t <= t + 1e-6) on = q.on; return on; };
const FADE = .25;
function fadeAt(l, t) { let on = !l[0].on, at = -9; for (const q of l) if (q.t <= t + 1e-6) { if (q.on !== on) at = q.t; on = q.on; } if (at <= 0) return +on; const k = clamp((t - at) / FADE, 0, 1); return on ? k : 1 - k; } // particles come and go softly
function lights(nodes) { // [{ t, from, to }]: after each switch the light goes from one strength to the next
  const l = nodes.filter(n => n.li || n.lf != null || n.lo); if (!l.length) return null; const out = []; let v = !l[0].li && l[0].lf == null ? 1 : 0, start = v, wait = null; // wait: an Initial Light that still needs its Final Light
  for (const n of l) { if (wait) { out.push({ t: wait.t, z: n.t, a: v, b: n.lo ? 1 : n.lf ?? 1 }); v = n.lo ? 0 : n.lf ?? 1; wait = null; out.push({ t: n.t, z: n.t, a: v, b: v }); if (n.li && n.lf == null && !n.lo) wait = n; continue; } if (n.lo) v = 0; else if (n.lf != null) v = n.lf; else { wait = n; continue; } out.push({ t: n.t, z: n.t, a: v, b: v }); }
  if (wait) out.push({ t: wait.t, z: wait.t, a: v || 1, b: v || 1 }); return { start, out };
}
function lightAt(L, t) { let v = L.start; for (const q of L.out) if (q.t <= t + 1e-6) { const u = q.z > q.t ? clamp((t - q.t) / (q.z - q.t), 0, 1) : 1; v = q.a + (q.b - q.a) * u * u * (3 - 2 * u); } return v; }

// ---------- one shape ----------
export const sorted = l => [...l].sort((a, b) => a.t - b.t);
export function compile(nodes, o, len, play) {
  const l = sorted(nodes), S = play === 'smooth', of = k => l.filter(n => n.k === k), c = { move: line(of('move'), n => [n.x || 0, n.y || 0], [0, 0], len, S), turn: turns(of('turn'), len, S), show: flips(l, 'show'), parts: flips(l, 'parts'), light: lights(l), fit: l.some(n => n.fit) };
  const z = of('size'), f = z[0]; c.size = line(z, n => [n.x ?? 1, n.y ?? 1, n.px || 0, n.py || 0], [1, 1, f?.px || 0, f?.py || 0], len, S); c.big = max(1, ...z.flatMap(n => [abs(n.x ?? 1), abs(n.y ?? 1)]));
  for (const k of new Set(l.flatMap(n => Object.keys(n.warp || {})))) if (WARPS[k]) { // a slider starts to move at the node before, whatever kind that is, and then stays as it is
    const list = []; let v = o.warp?.[k] ?? WARPS[k].def; const base = v; l.forEach((n, i) => { if (n.warp?.[k] == null) return; const p = l.slice(0, i).reverse().find(q => q.t < n.t - .01); if (p && p.warp?.[k] == null) list.push({ t: p.t, v }); v = n.warp[k]; if (list.length && list[list.length - 1].t > n.t - .001) list.pop(); list.push({ t: n.t, v, e: n.e }); }); (c.warp ||= {})[k] = line(list, n => [n.v], [base], len, S);
  }
  return c;
}
const NONE = [0, 0], ONE = [1, 1, 0, 0], REST = { a: 0, own: 0, x: 0, y: 0 };
export function at(c, t) { // everything about one shape at one moment
  const m = c.move ? value(c.move, t) : NONE, s = c.turn ? turnAt(c.turn, t) : REST, z = c.size ? value(c.size, t) : ONE, p = c.turn ? c.turn[spot(c.turn, t)]?.p || c.turn[0].p : { px: 0, py: 0 }, gx = z[2] * (1 - z[0]), gy = z[3] * (1 - z[1]), C = cos(rad(s.a)), D = sin(rad(s.a));
  let w = null; if (c.warp) { const q = round(t * 30) / 30; w = {}; for (const k in c.warp) { const v = value(c.warp[k], q)[0]; w[k] = WARPS[k].unit ? round(v * 10) / 10 : round(v); } } // 30 different outlines for every second are enough, and they are kept for the next round
  return { x: m[0] + s.x + gx * C - gy * D, y: m[1] + s.y + gx * D + gy * C, r: s.own, z: [z[0], z[1]], move: m, a: s.a, piv: p, size: z, show: c.show ? isOn(c.show, t) : null, parts: c.parts ? fadeAt(c.parts, t) : null, light: c.light ? lightAt(c.light, t) : null, warp: w };
}

// ---------- all shapes ----------
// Everything an animation needs, small enough to send to a worker or to save. ready: with worked-out outlines, for a place without fonts
export const track = (anim, id) => { const l = anim?.tracks[id]; return l?.length ? l : null; };
export function reel(doc, anim, { ready = false, refs = false } = {}) {
  const crews = {}; for (const o of doc.objs) if (o.fs) (crews[o.fs] ||= []).push(JSON.stringify((track(anim, o.id) || []).map(({ i, ...n }) => n)));
  const items = doc.objs.filter(o => (refs || !o.ref) && (!o.hide || track(anim, o.id)?.some(n => n.show != null))).map(o => {
    const l = track(anim, o.id), n = l && o.k === 'line' ? l.map(({ warp, ...r }) => r) : l, apart = !!o.fs && crews[o.fs].some(t => t !== crews[o.fs][0]), loose = apart ? { ...o, fs: undefined } : o; if (loose.fs === undefined) delete loose.fs; // parts of a fused shape that move on their own are whole shapes again
    if (!ready) return { o, n, apart }; if (!n?.some(q => q.warp)) return { o: bake(loose), n, apart };
    const { warp, mx, my, vx, vy, pulls, fs, ...raw } = o, b = bake(raw); return { o: { ...b, warp, mx, my, vx, vy, pulls }, n, apart }; // its sliders move, so it keeps the outline from before them
  });
  return { w: doc.w, h: doc.h, bg: doc.bg, len: anim?.len || 3, play: anim?.play || 'loop', items, ...(ready ? { imgs: pics(doc, items) } : {}) };
}
const pics = (doc, items) => { const l = {}; for (const { o } of items) if (o.fill.img) l[o.fill.img] = doc.imgs[o.fill.img]; return l; };
export const moves = r => r.items.some(i => i.n);
export const total = r => r.play === 'bounce' ? r.len * 2 : r.len; // one full round
export const when = (r, s) => { const L = r.len; if (r.play === 'once') return clamp(s, 0, L); const n = total(r); s = ((s % n) + n) % n; return s > L ? 2 * L - s : s; };

const twin = (o, c, apart) => { // the copy that moves; the drawing itself never does
  const q = { ...o }; if (apart) { delete q.fs; delete q.fcs; M.setGeo(q, M.geo(o).cs); } else if (o.fs && !o.fcs) { const s = M.seen(o), g = M.geo(o); Object.assign(q, { fcs: M.tucked(o) ? g.cs : s.cs, box: g.b }); M.share(q, o); } else M.share(q, o); return dress(q, o, c);
};
const dress = (q, o, c) => { if (c) { if (c.light) q.glow = { ...o.glow, on: true }; if (c.parts) q.parts = { ...o.parts, on: true }; if (c.size) q.zm = min(c.big, 8); } return q; };
export function player(r) { return { ...r, items: r.items.map(i => ({ ...i, c: i.n ? compile(i.n, i.o, r.len, r.play) : null, q: null, forms: null })) }; }
const sign = c => c && [!!c.warp, !!c.light, !!c.parts, !!c.size, c.fit].join();
export const inherit = (i, was) => { if (sign(i.c) === sign(was.c) && i.apart === was.apart) { i.q = was.q; i.forms = was.forms; } }; // keeps the glow and the outlines that were already made
export function retime(p, i, nodes) { i.n = nodes?.length ? nodes : null; const c = i.n ? compile(i.n, i.o, p.len, p.play) : null; if (sign(c) !== sign(i.c)) i.q = i.forms = null; else if (i.q && c?.size) i.q.zm = min(c.big, 8); i.c = c; } // after a change to its nodes
function formOf(i, s) { // the shape with other slider values
  const key = Object.values(s.warp).join(); i.forms ||= new Map(); let f = i.forms.get(key); if (f) return f; if (i.forms.size > 400) i.forms.clear();
  const o = i.o, q = { ...o, warp: { ...o.warp, ...s.warp } }; delete q.fs; delete q.fcs; if (!warped(q.warp)) delete q.warp; dress(q, o, i.c); q.low = 300; f = { q, k: 1, x: 0, y: 0 };
  if (i.c.fit) { const a = M.geo(o).b, b = M.geo(q).b; f.k = max(a.x1 - a.x0, a.y1 - a.y0, 1) / max(b.x1 - b.x0, b.y1 - b.y0, 1); f.x = (a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2 * f.k; f.y = (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2 * f.k; } i.forms.set(key, f); return f;
}
export function pose(p, t) { // puts every shape where it is at this moment, and gives the list to draw
  return p.items.map(i => {
    if (!i.c) return i.apart ? i.q ||= twin(i.o, null, true) : i.o; const s = i.s = at(i.c, t), o = i.o; let q, k = 1, x = 0, y = 0; if (s.warp) ({ q, k, x, y } = formOf(i, s)); else q = i.q ||= twin(o, i.c, i.apart);
    const zx = s.z[0] * k, zy = s.z[1] * k; q.r = o.r + s.r; q.x = o.x + s.x; q.y = o.y + s.y; if (x || y) { const a = rad(q.r); x *= s.z[0]; y *= s.z[1]; q.x += x * cos(a) - y * sin(a); q.y += x * sin(a) + y * cos(a); }
    q.z = abs(zx - 1) + abs(zy - 1) < 1e-6 ? undefined : [zx, zy]; q.hide = s.show === false || abs(zx) < .002 || abs(zy) < .002 || (s.show == null && !!o.hide); q.puff = s.parts ?? undefined; q.lit = s.light ?? undefined; return i.q = q;
  });
}
export function sway(ctx, style, w, h, part) { // the ready-made movements of a whole page. part: how far through one round
  const a = part * 2 * PI, float = style === 'float', z = float ? .94 : style === 'breathe' ? .94 - .06 * cos(a) : 1; ctx.translate(w / 2, h / 2 + (float ? h * .028 * sin(a) : 0)); ctx.scale(z, z); ctx.translate(-w / 2, -h / 2);
}
export function paint(ctx, p, t, zoom, pt = STILL, most = 1400) { const l = pose(p, t); M.within(l, () => { for (const o of l) try { drawObj(ctx, o, zoom, pt, most); } catch (e) { console.error(e); } }); return l; }
