// The document: objects, selection, undo, and everything that changes a drawing.
import * as G from './geom.js';
import { SHAPES, defaults, textShape, loadFont, fontReady } from './shapes.js';
import { warp, warped } from './warp.js';
const { rad, deg, ap, inv, mul, trs, xf, scale, dist, clamp, lerp, normDeg } = G;

export const S = {
  doc: null, sel: [], tool: 'select', view: { x: 0, y: 0, z: 1 }, paintTab: 'fill',
  brush: {
    fill: { t: 'solid', a: '#3dff6e', b: '#0a7a34', ang: 90, pat: 'stripes', size: 40 },
    stroke: { on: false, color: '#eafff0', w: 10, dash: 0, cap: 'round' },
    glow: { on: true, color: '#3dff6e', size: 40, power: 60 },
    shadow: { on: true, color: '#000000', dist: 16, ang: 45, blur: 10 },
    parts: { on: true, kind: 'embers', color: '#d2ffdd', count: 45, size: 14, speed: 50, spread: 120, color2: '#36f06c', stab: 70, form: 'natural', from: 'edge', dir: 0, back: false },
  },
  line: { w: 16, nodes: 2, curvy: 0, closed: false, erase: false, style: 'straight', stick: true },
  eraser: { w: 30, style: 'free', tip: 'round' },
  pull: { kind: 'spike', width: 60, copies: 1, mirror: false },
  cut: { from: 'page', shape: 'star', size: 160, piece: false, keep: false },
  connect: { same: false, turn: true, size: false, mold: true, fuse: false, gap: 0 },
  shape: 'shield', magnet: true, pullSel: -1, nodeSel: null, grid: null, // grid: only on screen, never saved (see stage.js)
};
export const hook = { before: () => { }, all: o => o, solo: () => () => { }, clusters: null }; // filled in by mirror.js
const subs = {};
export const on = (e, f) => (subs[e] ||= []).push(f);
export const emit = (e, d) => (subs[e] || []).forEach(f => f(d));
export const toast = (m, kind) => emit('toast', { m, kind });

// ---------- objects ----------
let next = 1;
export const newId = () => 'o' + (next++).toString(36) + Math.random().toString(36).slice(2, 5);
export const clone = o => structuredClone(o);
export const byId = id => S.doc.objs.find(o => o.id === id);
export const selected = () => S.doc.objs.filter(o => S.sel.includes(o.id));
export const OFF = { fill: { t: 'none', a: '#3dff6e', b: '#0a7a34', ang: 90, pat: 'stripes', size: 40 } };
export function make(k, o = {}) {
  const b = S.brush;
  return {
    id: newId(), k, x: 0, y: 0, r: 0, w: 200, h: 200, p: { ...defaults(k), ...o.p }, op: 100,
    fill: clone(b.fill), stroke: clone(b.stroke), glow: { ...b.glow, on: false }, shadow: { ...b.shadow, on: false }, parts: { ...b.parts, on: false },
    ...o, ...(o.p ? { p: { ...defaults(k), ...o.p } } : {}),
  };
}
export const nameOf = o => o.name || (o.k === 'text' ? (o.p.text || 'Text').split('\n')[0].slice(0, 22) : o.k === 'line' ? 'Line' : o.k === 'path' ? 'Free shape' : o.fill.t === 'img' ? 'Picture' : SHAPES[o.k].name);
export const kindOf = o => o.k === 'path' ? o.was || 'path' : o.k === 'polygon' ? ({ 3: 'triangle', 4: 'square' }[o.p.sides] || 'polygon' + o.p.sides) : o.k; // what "Same shape" compares
export const mat = o => o.z ? mul(trs(o.x, o.y, o.r), [o.z[0], 0, 0, o.z[1], 0, 0]) : trs(o.x, o.y, o.r); // z: grown or shrunk by an animation (see animate.js), never part of a drawing

let GEO = new WeakMap();
export const touch = o => { GEO.delete(o); };
export function geo(o) {
  let g = GEO.get(o); if (g) return g;
  let cs; const keep = () => cs.length && cs.every(c => c.n.every(n => isFinite(n[0] + n[1])));
  if (o.k === 'path') cs = o.cs;
  else if (o.k === 'line') cs = [G.smooth(o.pts, o.closed, o.curvy / 100 * 1.25)];
  else if (o.k === 'text') {
    if (!fontReady(o.p.font)) loadFont(o.p.font).then(() => { touch(o); emit('draw'); emit('geo'); });
    const t = textShape(o.p) || [G.poly([[-50 * (o.p.text || '').length / 2, -35], [50 * (o.p.text || '').length / 2, -35], [50 * (o.p.text || '').length / 2, 35], [-50 * (o.p.text || '').length / 2, 35]])];
    cs = scale(t, o.sx || 1, o.sy || 1);
  } else { try { cs = SHAPES[o.k].f(Math.max(1, o.w), Math.max(1, o.h), o.p); } catch { cs = []; } if (!keep()) cs = [G.poly([[-o.w / 2, -o.h / 2], [o.w / 2, -o.h / 2], [o.w / 2, o.h / 2], [-o.w / 2, o.h / 2]])]; } // a shape that cannot be worked out becomes a plain box, never a crash
  if (o.k !== 'line' && warped(o.warp)) { try { const w = warp(cs, o.warp); if (w.length && w.every(c => c.n.every(n => isFinite(n[0] + n[1] + n[2] + n[3] + n[4] + n[5])))) cs = w; } catch (e) { console.error(e); } } // the crazy sliders
  if (o.k !== 'line' && (o.mx || o.my || o.vx)) cs = scale(cs, (o.mx ? -1 : 1) * (o.vx || 1), (o.my ? -1 : 1) * (o.vy || 1)); // vx, vy: stretched after the crazy sliders, or a twisted shape would grow in the wrong direction
  const base = cs; if (o.pulls?.length) cs = applyPulls(cs, o.pulls);
  return setGeo(o, cs, base);
}
export function setGeo(o, cs, base = cs) { const g = outlineOf(o, cs, base); GEO.set(o, g); return g; }
function outlineOf(o, cs, base = cs) {
  let polys = null, bp = null, sol = null;
  return { cs, base, path: G.path2d(cs), b: G.bounds(cs), v: Math.random(), get polys() { return polys ||= G.flatten(cs); }, get basePolys() { return bp ||= base === cs ? this.polys : G.flatten(base); }, get solid() { return sol ||= solidOf(o, cs); } };
}
export const share = (q, o) => { GEO.set(q, seen(o)); return q; }; // a restyled copy that reuses the worked-out outline

// ---------- fused, but separate: shapes with the same `fs`. Each one stays what it is; the ones below give way to the ones on top ----------
let scope = null; export const within = (list, f) => { const was = scope; scope = list; try { return f(); } finally { scope = was; } }; // for drawing shapes that are not on the page
export const crew = o => o.fs ? (scope || S.doc.objs).filter(q => q.fs === o.fs && !q.hide) : []; // everything it is fused with, itself included, from bottom to top
const TRIM = new WeakMap(), OVER = new WeakMap();
export function seen(o) { // the part of a shape that can be seen. For anything that is not fused this way, that is simply all of it
  if (!o.fs || o.fcs || isLine(o)) return geo(o); const l = crew(o), at = l.indexOf(o), up = at < 0 ? [] : l.slice(at + 1); if (!up.length) return geo(o);
  const own = geo(o), I = inv(mat(o)), T = up.map(q => mul(I, mat(q))), key = own.v + '|' + up.map((q, i) => geo(q).v + ',' + T[i].map(n => Math.round(n * 500))), was = TRIM.get(o); if (was?.key === key) { OVER.set(was.g, up); return was.g; }
  const top = up.map((q, i) => xf(geo(q).solid, T[i])).reduce((a, b) => G.union(a, b)), cs = G.bool(own.solid, top, 'cut'), g = cs ? outlineOf(o, cs) : own; TRIM.set(o, { key, g }); if (g !== own) OVER.set(g, up); return g;
}
const covers = q => q.op === 100 && !isLine(q) && !['none', 'img'].includes(q.fill.t);
export const tucked = o => { const up = OVER.get(seen(o)); return !!up && up.every(covers); }; // color may run on underneath the shapes on top, so no thin line shows between them
export const wide = s => s.on ? s.w + (s.more ? 2 * s.more.reduce((n, q) => n + q.w, 0) : 0) : 0; // how thick all outlines are together
export const raw = o => o.k === 'path' && !o.pulls?.length && !warped(o.warp) && !o.mx && !o.my && !o.vx; // its dots are exactly what is drawn, so they can be moved one by one
export const isLine = o => (o.k === 'line' && !o.closed) || (o.fill.t === 'none' && o.stroke.on) || (o.k === 'path' && !o.cs.some(c => c.c));
const solidOf = (o, cs) => isLine(o) ? G.outline(cs, Math.max(.5, o.stroke.w), o.stroke.cap === 'flat' ? 'butt' : 'round', 'round') : cs.filter(c => c.c);
function turned(o, d) { // the box around an object turned by d, remembered until its shape or angle changes
  const g = geo(o); if (Math.abs(d) < .001) return g.b; if (g.td !== d) { g.td = d; g.tb = G.bounds(xf(g.cs, trs(0, 0, d))); } return g.tb;
}
export const worldBox = o => { const b = turned(o, o.r); return { x0: b.x0 + o.x, y0: b.y0 + o.y, x1: b.x1 + o.x, y1: b.y1 + o.y }; };

// ---------- pull-outs: spikes, bumps and horns grown from an edge ----------
export const PULLS = { spike: 'Spike', thorn: 'Thorn', horn: 'Horn', round: 'Round bump', block: 'Block', bulb: 'Bulb' };
function pullPiece(polys, b, tip, width, kind) {
  const n = G.nearest(polys, b); if (!n.P) return null;
  const B = [n.x, n.y], len = dist(B, tip); if (len < .5) return null;
  const w = Math.min(width, G.polyLen(n.P) * .45), A = G.walk(n.P, n.i, n.u, -w / 2), C = G.walk(n.P, n.i, n.u, w / 2);
  const ux = (tip[0] - B[0]) / len, uy = (tip[1] - B[1]) / len, side = (A[0] - B[0]) * -uy + (A[1] - B[1]) * ux > 0 ? 1 : -1;
  const px = -uy * side, py = ux * side; // points from the middle towards A
  const root = [B[0] - ux * w * .35, B[1] - uy * w * .35], at = (along, off) => [B[0] + ux * along + px * off, B[1] + uy * along + py * off], h = w / 2;
  const inA = t => [lerp(A[0], tip[0], t), lerp(A[1], tip[1], t)], N = G.node; let nodes;
  const cv = (from, c1, c2, to) => { from[4] = c1[0]; from[5] = c1[1]; return [to[0], to[1], c2[0], c2[1], to[0], to[1]]; };
  const a = N(...A), r = N(...root);
  if (kind === 'thorn') { const t = cv(a, at(len * .12, h * .35), at(len * .55, h * .12), tip), c = cv(t, at(len * .55, -h * .12), at(len * .12, -h * .35), C); nodes = [a, t, c, r]; }
  else if (kind === 'horn') { const t = cv(a, at(len * .45, h * 1.35), at(len * .85, h * 1.1), tip), c = cv(t, at(len * .75, h * .35), at(len * .35, -h * .55), C); nodes = [a, t, c, r]; }
  else if (kind === 'round') { const q = Math.min(h, len), e = len - q, L = N(...at(e, h)), k = .5523 * h, m = cv(L, at(e + q * .5523, h), at(len, k), tip), R = cv(m, at(len, -k), at(e + q * .5523, -h), at(e, -h)); nodes = [a, L, m, R, N(...C), r]; }
  else if (kind === 'block') nodes = [a, N(...at(len, h)), N(...at(len, -h)), N(...C), r];
  else if (kind === 'bulb') { // a thin neck with a ball at the end
    const R = h, z = h * .34, e = Math.max(R, len - R), neck = G.poly([A, at(Math.min(w * .25, e * .4), z), at(e, z), at(e, -z), at(Math.min(w * .25, e * .4), -z), C, root]), c = at(e, 0);
    return [neck, G.ellipse(c[0], c[1], R)];
  } else nodes = [a, N(...inA(1)), N(...C), r];
  return [{ c: true, n: nodes }];
}
export function pullCopies(cs, polys, u) { // every place this pull-out appears (round and round, mirrored)
  const b = G.bounds(cs), c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], R = Math.hypot(b.x1 - b.x0, b.y1 - b.y0), out = [], d = [u.t[0] - u.b[0], u.t[1] - u.b[1]];
  for (let i = 0; i < (u.n || 1); i++) {
    if (!i) { out.push([u.b, u.t]); continue; }
    const a = rad(360 * i / u.n), cc = Math.cos(a), ss = Math.sin(a), ro = v => [v[0] * cc - v[1] * ss, v[0] * ss + v[1] * cc];
    const q = ro([u.b[0] - c[0], u.b[1] - c[1]]), l = Math.hypot(...q) || 1, hit = G.nearest(polys, !u.on && rayOut(polys, c, [q[0] / l, q[1] / l], R) || [c[0] + q[0], c[1] + q[1]]), e = ro(d);
    out.push([[hit.x, hit.y], [hit.x + e[0], hit.y + e[1]]]);
  }
  for (const m of u.m === 3 ? [1, 2] : u.m ? [+u.m] : []) for (const [p, t] of out.slice()) { // both sides. mr: how far the shape was turned when the mirror was used
    const r = trs(0, 0, u.mr || 0), i = trs(0, 0, -(u.mr || 0)), f = v => { const q = ap(r, [v[0] - c[0], v[1] - c[1]]), w = ap(i, m > 3 ? ap(G.flipMat(m), q) : m === 2 ? [q[0], -q[1]] : [-q[0], q[1]]); return [w[0] + c[0], w[1] + c[1]]; }; if (!out.some(o => dist(o[0], f(p)) < 1)) out.push([f(p), f(t)]);
  }
  return out;
}
function rayOut(polys, c, d, R) { // furthest outline hit from the middle
  let best = null, bt = -1; const e = [c[0] + d[0] * R, c[1] + d[1] * R];
  for (const P of polys) for (let i = 0; i + 1 < P.pts.length; i++) { const t = cross(c, e, P.pts[i], P.pts[i + 1]); if (t > bt) { bt = t; best = [lerp(c[0], e[0], t), lerp(c[1], e[1], t)]; } }
  return best;
}
export function cross(a, b, c, d) { // where a→b meets c→d, as 0..1 along a→b (or -1)
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-12) return -1;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}
function applyPulls(cs, pulls) { // u.on: the name (k) of the pull-out that this one grows from. Without it, it grows from the shape itself
  let out = cs; const base = G.flatten(cs);
  for (const u of pulls) {
    const polys = u.on ? G.flatten(out) : base, into = G.inside(polys, [lerp(u.b[0], u.t[0], .5), lerp(u.b[1], u.t[1], .5)]); // dragged inwards = carve a notch
    const all = pullCopies(cs, polys, u).flatMap(([b, t]) => pullPiece(polys, b, t, u.w, u.kind) || []); if (all.length) out = G.bool(out, G.heap(all), into ? 'cut' : 'union', true) || out;
  }
  return out;
}
export const before = (o, i) => { const base = geo(o).base, cs = o.pulls[i]?.on ? applyPulls(base, o.pulls.slice(0, i)) : base; return { cs, polys: G.flatten(cs) }; }; // the outline that pull-out number i grows from
export function pullAt(o, p, near = 1) { // which pull-out is at this place of the shape, or -1
  let best = -1, bd = near; (o.pulls || []).forEach((u, i) => { const { polys } = before(o, i), P = G.flatten(pullCopies(geo(o).base, polys, u).flatMap(([b, t]) => pullPiece(polys, b, t, u.w, u.kind) || [])); if (!P.length) return; const d = G.inside(P, p) ? Math.min(bd - 1e-6, near * .5) : G.nearest(P, p).d; if (d < bd) { bd = d; best = i; } }); return best;
}
function carry(o, l, i, u) { // pull-out number i changes into u, and everything that grows on it comes along
  const was = l[i]; l = l.map((v, j) => j === i ? u : v); if (!was.k || !l.some(v => v.on === was.k)) return l;
  const cs = geo(o).base, polys = was.on ? G.flatten(applyPulls(cs, l.slice(0, i))) : geo(o).basePolys, A = pullCopies(cs, polys, was), B = pullCopies(cs, polys, u), ax = ([b, t]) => { const L = Math.max(dist(b, t), .01); return { b, L, x: (t[0] - b[0]) / L, y: (t[1] - b[1]) / L }; };
  for (let j = 0; j < l.length; j++) { const c = l[j]; if (c.on !== was.k) continue;
    let n = 0, bd = Infinity; A.forEach(([b, t], q) => { const d = G.nearest(G.flatten([G.poly([b, t], false)]), c.b).d; if (d < bd) { bd = d; n = q; } }); // it may grow on any copy
    const a = ax(A[n]), z = ax(B[n] || B[0]), X = c.b[0] - a.b[0], Y = c.b[1] - a.b[1], s = (X * a.x + Y * a.y) / a.L * z.L, v = (Y * a.x - X * a.y) / Math.max(was.w, .01) * u.w, cc = a.x * z.x + a.y * z.y, ss = a.x * z.y - a.y * z.x, d = [c.t[0] - c.b[0], c.t[1] - c.b[1]];
    const b = [z.b[0] + z.x * s - z.y * v, z.b[1] + z.y * s + z.x * v]; l = carry(o, l, j, { ...c, b, t: [b[0] + d[0] * cc - d[1] * ss, b[1] + d[0] * ss + d[1] * cc] }); }
  return l;
}
export function setPull(o, i, u) { o.pulls = carry(o, o.pulls, i, u); touch(o); }
function outward(polys, p) { // which way is straight out of the shape at this place of its edge
  const n = G.nearest(polys, p), k = Math.max(.05, Math.min(2, G.polyLen(n.P) * .02)), u = G.walk(n.P, n.i, n.u, -k), v = G.walk(n.P, n.i, n.u, k), a = Math.atan2(u[0] - v[0], v[1] - u[1]); return G.inside(polys, [n.x + Math.cos(a) * k, n.y + Math.sin(a) * k]) ? a + Math.PI : a;
}
export function dropPull(o, i) { // whatever grew on it moves back to the edge it came from, and still sticks out as before
  const gone = o.pulls[i], cs = geo(o).base; let l = o.pulls; if (gone.k) for (let j = i + 1; j < l.length; j++) { const c = l[j]; if (c.on !== gone.k) continue;
    const root = gone.on ? G.flatten(applyPulls(cs, l.slice(0, i))) : geo(o).basePolys, n = G.nearest(root, c.b), b = [n.x, n.y], a = outward(root, b) - outward(before(o, j).polys, c.b), x = c.t[0] - c.b[0], y = c.t[1] - c.b[1], q = { ...c, b, t: [b[0] + x * Math.cos(a) - y * Math.sin(a), b[1] + x * Math.sin(a) + y * Math.cos(a)] }; if (gone.on) q.on = gone.on; else delete q.on; l = carry(o, l, j, q); }
  o.pulls = l.filter((_, j) => j !== i); touch(o);
}

// ---------- transforms. Size always changes along the object's OWN sides, so nothing ever skews ----------
export function scaleObj(o, sx, sy, styles, keepWarp = false) {
  const m = Math.sqrt(sx * sy);
  // Fitting a freshly randomized warp must scale its result. Resizing its
  // source instead can change the outlines that shatter and glitch split.
  if (o.k !== 'line' && warped(o.warp) && (keepWarp || Math.abs(sx - sy) > 1e-9 * m)) { if (o.fill.t === 'img' && !o.fill.box) o.fill = { ...o.fill, box: [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2] }; o.vx = (o.vx || 1) * sx; o.vy = (o.vy || 1) * sy; }
  else if (o.k === 'path') o.cs = scale(o.cs, sx, sy);
  else if (o.k === 'line') o.pts = o.pts.map(p => [p[0] * sx, p[1] * sy]);
  else if (o.k === 'text') { o.sx = (o.sx || 1) * sx; o.sy = (o.sy || 1) * sy; }
  else { o.w *= sx; o.h *= sy; }
  if (o.pulls) o.pulls = o.pulls.map(u => ({ ...u, b: [u.b[0] * sx, u.b[1] * sy], t: [u.t[0] * sx, u.t[1] * sy], w: u.w * m }));
  moveSpawns(o, p => [p[0] * sx, p[1] * sy]); tie(o, [sx, 0, 0, sy, 0, 0]);
  if (o.fill.box) o.fill = { ...o.fill, box: [o.fill.box[0] * sx, o.fill.box[1] * sy, o.fill.box[2] * sx, o.fill.box[3] * sy] };
  if (styles) {
    o.stroke = thicker(o.stroke, m); o.glow = { ...o.glow, size: o.glow.size * m };
    o.shadow = { ...o.shadow, dist: o.shadow.dist * m, blur: o.shadow.blur * m }; o.parts = { ...o.parts, size: o.parts.size * m, spread: o.parts.spread * m, ...(o.parts.more ? { more: o.parts.more.map(p => ({ ...p, size: p.size * m, spread: p.spread * m })) } : {}) };
    if (o.fill.t === 'pattern') o.fill = { ...o.fill, size: o.fill.size * m };
  }
  touch(o);
}
const thicker = (s, m) => ({ ...s, w: s.w * m, ...(s.more ? { more: s.more.map(q => ({ ...q, w: q.w * m })) } : {}) });
const moveSpawns = (o, f) => { if (o.parts.at?.length) o.parts = { ...o.parts, at: o.parts.at.map(f) }; }; // particle spawners stay glued to the shape
const tie = (o, m) => { if (o.fz) o.fz = { ...o.fz, m: mul(m, o.fz.m) }; }; // a fused shape remembers where its first shapes belong
export const near90 = d => { const q = ((d % 90) + 90) % 90; return q < .05 || q > 89.95; };
// Several loose shapes at different angles have no angle of their own, so the angle they were turned to together is remembered here. Undo finds the old one again.
const TILT = new Map(), tiltKey = objs => objs.map(o => o.id + ':' + Math.round(normDeg(o.r) * 20)).sort().join(), loose = objs => objs.length > 1 && !(objs[0].g && objs.every(o => o.g === objs[0].g)) && objs.some(o => Math.abs(normDeg(o.r) - normDeg(objs[0].r)) >= .05);
export function frame(objs = selected()) { // the selection box, turned the same way as the objects
  if (!objs.length) return null;
  const one = objs.length === 1, a = objs[0];
  const r = one ? a.r : a.g && objs.every(o => o.g === a.g) ? (a.gr || 0) : objs.every(o => Math.abs(normDeg(o.r) - normDeg(a.r)) < .05) ? a.r : TILT.get(tiltKey(objs)) || 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const M = trs(0, 0, -r);
  for (const o of objs) {
    const b = turned(o, one ? 0 : o.r - r), c = ap(M, [o.x, o.y]);
    x0 = Math.min(x0, b.x0 + c[0]); y0 = Math.min(y0, b.y0 + c[1]); x1 = Math.max(x1, b.x1 + c[0]); y1 = Math.max(y1, b.y1 + c[1]);
  }
  return { r, w: x1 - x0, h: y1 - y0, c: ap(trs(0, 0, r), [(x0 + x1) / 2, (y0 + y1) / 2]), sides: one || objs.every(o => near90(o.r - r)), one };
}
const KEEP = ['x', 'y', 'r', 'gr', 'w', 'h', 'sx', 'sy', 'vx', 'vy', 'cs', 'pts', 'pulls', 'fill', 'stroke', 'glow', 'shadow', 'parts', 'fz'];
export const snapshot = objs => { const l = objs.map(o => { const s = { o }; for (const k of KEEP) s[k] = o[k]; return s; }); if (loose(objs)) l.tilt = TILT.get(tiltKey(objs)) || 0; return l; };
const restore = s => { for (const k of KEEP) if (s[k] === undefined) delete s.o[k]; else s.o[k] = s[k]; };
// Move / turn / scale a snapshot around a point.
export function transform(snap, { pivot = [0, 0], s = 1, d = 0, t = [0, 0], styles = true, keepWarp = false }) {
  const M = trs(0, 0, d, s);
  for (const q of snap) {
    if (s !== 1) { restore(q); scaleObj(q.o, s, s, styles, keepWarp); } else if (q.o.w !== q.w || q.o.sx !== q.sx || q.o.vx !== q.vx || q.o.vy !== q.vy || q.o.cs !== q.cs || q.o.pts !== q.pts) { restore(q); touch(q.o); }
    const v = ap(M, [q.x - pivot[0], q.y - pivot[1]]);
    q.o.x = v[0] + pivot[0] + t[0]; q.o.y = v[1] + pivot[1] + t[1]; q.o.r = d ? normDeg(q.r + d) : q.r; if (q.o.g) q.o.gr = normDeg((q.gr || 0) + d);
  }
  if (d && snap.tilt != null) { if (TILT.size > 4000) TILT.clear(); TILT.set(tiltKey(snap.map(q => q.o)), normDeg(snap.tilt + d)); }
}
// Resize from a handle. hx,hy ∈ {-1,0,1}; the opposite side stays perfectly still.
export function resize(snap, f, hx, hy, sx, sy, styles) {
  const R = trs(0, 0, f.r), I = trs(0, 0, -f.r), anchor = ap(mul([1, 0, 0, 1, f.c[0], f.c[1]], R), [-hx * f.w / 2, -hy * f.h / 2]);
  for (const q of snap) {
    restore(q); const o = q.o, side = Math.round(((q.r - f.r) % 180 + 180) % 180 / 90) % 2 === 1, u = Math.abs(sx - sy) < 1e-9;
    scaleObj(o, side && !u ? sy : sx, side && !u ? sx : sy, styles && u);
    const v = ap(I, [q.x - anchor[0], q.y - anchor[1]]), w = ap(R, [v[0] * sx, v[1] * sy]); o.x = anchor[0] + w[0]; o.y = anchor[1] + w[1];
  }
  const n = frame(snap.map(q => q.o)); if (!n) return; // rounding or pull-outs can shift the box slightly: pin it back
  const a2 = ap(mul([1, 0, 0, 1, n.c[0], n.c[1]], R), [-hx * n.w / 2, -hy * n.h / 2]);
  for (const q of snap) { q.o.x += anchor[0] - a2[0]; q.o.y += anchor[1] - a2[1]; }
}
export function keepCentre(o, f) { // run a change without the object's middle jumping
  const a = frame([o]).c; f(); touch(o); const b = frame([o]).c; o.x += a[0] - b[0]; o.y += a[1] - b[1];
}
export function recentre(o) {
  touch(o); const b = geo(o).b, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; if (Math.abs(cx) + Math.abs(cy) < 1e-6) return;
  const w = ap(mat(o), [cx, cy]);
  if (o.k === 'path') o.cs = G.move(o.cs, -cx, -cy); else if (o.k === 'line') o.pts = o.pts.map(p => [p[0] - cx, p[1] - cy]); else return;
  if (o.pulls) o.pulls = o.pulls.map(u => ({ ...u, b: [u.b[0] - cx, u.b[1] - cy], t: [u.t[0] - cx, u.t[1] - cy] }));
  moveSpawns(o, p => [p[0] - cx, p[1] - cy]); tie(o, [1, 0, 0, 1, -cx, -cy]);
  if (o.fill.box) o.fill = { ...o.fill, box: [o.fill.box[0] - cx, o.fill.box[1] - cy, o.fill.box[2] - cx, o.fill.box[3] - cy] };
  o.x = w[0]; o.y = w[1]; touch(o);
}
export function toPath(o, cs = geo(o).cs) { // becomes a free shape
  if (o.fill.t === 'img' && !o.fill.box) o.fill = { ...o.fill, box: [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2] };
  if (!o.name && o.k !== 'path') o.name = nameOf(o); if (o.k !== 'path') o.was = kindOf(o);
  o.cs = clone(cs); o.k = 'path'; for (const k of ['pts', 'pulls', 'warp', 'mx', 'my', 'sx', 'sy', 'vx', 'vy', 'closed', 'curvy']) delete o[k]; o.p = {}; recentre(o); return o;
}
export function lineToShape(o) { // a stroke becomes a solid, painted in the line's color
  if (!isLine(o)) return o;
  const cs = geo(o).solid; toPath(o, cs); o.fill = { ...o.fill, t: 'solid', a: o.stroke.color }; o.stroke = o.stroke.more?.length ? { ...o.stroke, w: 0, dash: 0 } : { ...o.stroke, on: false }; return o; // extra outlines stay around it
}

// ---------- selection & undo ----------
export function select(ids, add) {
  let s = add ? [...S.sel] : [];
  for (const id of ids) { const o = byId(id); if (!o) continue; const m = o.g ? S.doc.objs.filter(q => q.g === o.g).map(q => q.id) : [id]; if (add && s.includes(id)) s = s.filter(i => !m.includes(i)); else s.push(...m); }
  S.sel = [...new Set(s)]; S.nodeSel = null; S.pullSel = -1; emit('sel'); emit('ui');
}
// Undo steps share the text of every object that did not change, so they stay small and quick.
let hist = [], pos = -1;
const OLD = new WeakMap(), oldText = l => { let t = OLD.get(l); if (!t) OLD.set(l, t = JSON.stringify(l)); return t; }; // the first shapes of a fused one never change, so their text is made only once
export const packObj = o => { if (o.fz) { const { fz, ...q } = o; return `${text(q, o).slice(0, -1)},"fz":{"m":${JSON.stringify(fz.m)},"o":${oldText(fz.o)}}}`; } return text(o, o); };
const text = (q, o) => { if (o.k !== 'path') return JSON.stringify(q); const g = geo(o); g.js ||= JSON.stringify(o.cs); const { cs, ...r } = q; return `{"cs":${g.js},${JSON.stringify(r).slice(1)}`; };
export const imgsIn = objs => { const s = new Set(); const go = l => l.forEach(o => { if (o.fill?.img) s.add(o.fill.img); if (o.fz) go(o.fz.o); }); go(objs); return s; }; // every picture these shapes need
const pack = old => { const was = new Set(old?.o); let size = 0; const o = S.doc.objs.map(q => { const t = packObj(q); if (!was.has(t)) size += t.length; return t; }); return { o, w: S.doc.w, h: S.doc.h, bg: S.doc.bg, sym: S.doc.sym || 0, an: S.doc.anims?.length ? JSON.stringify(S.doc.anims) : '', size }; };
const same = (a, b) => a.w === b.w && a.h === b.h && a.bg === b.bg && a.sym === b.sym && a.an === b.an && a.o.length === b.o.length && a.o.every((t, i) => t === b.o[i]);
export const packed = () => `[${S.doc.objs.map(packObj).join(',')}]`;
export function resetHistory() { hist = [pack()]; pos = 0; emit('hist'); }
const sane = o => { const b = geo(o).b; return isFinite(o.x + o.y + o.r + o.w + o.h + (o.sx || 1) + (o.sy || 1) + b.x0 + b.x1 + b.y0 + b.y1); };
let held = 0; export function hold(v) { if (v) { held ||= 1; return; } const d = held === 2; held = 0; if (d) commit(); } // while + or − is held down, all its steps become one undo step
export function commit() { if (held) { held = 2; return true; } hook.before(hist[pos]); return record(); }
export function record() {
  if (!S.doc.objs.every(sane)) { go(0); toast('That did not work, so nothing was changed.'); return false; }
  const p = pack(hist[pos]); if (same(p, hist[pos])) return false;
  hist.length = pos + 1; hist.push(p); let t = hist.reduce((n, h) => n + h.size, 0); while (hist.length > 200 || (t > 6e7 && hist.length > 20)) t -= hist.shift().size; pos = hist.length - 1;
  emit('hist'); emit('changed'); emit('draw'); return true;
}
export const canUndo = () => pos > 0, canRedo = () => pos < hist.length - 1;
function go(d) { hold(false); // objects that are the same on both sides are kept as they are, so only real changes are redrawn
  if (!hist[pos + d]) return; pos += d; const q = hist[pos], sym = S.doc.sym || 0, an = S.doc.anims?.length ? JSON.stringify(S.doc.anims) : '', now = new Map(S.doc.objs.map(o => [packObj(o), o]));
  Object.assign(S.doc, { objs: q.o.map(t => now.get(t) || JSON.parse(t)), w: q.w, h: q.h, bg: q.bg, sym: q.sym }); if (q.an !== an) S.doc.anims = q.an ? JSON.parse(q.an) : []; S.sel = S.sel.filter(byId); S.nodeSel = null; S.pullSel = -1;
  if (q.sym !== sym) emit('mirror'); emit('sel'); emit('hist'); emit('changed'); emit('draw');
}
export const giveUp = () => go(0); // back to the last good moment
export const undo = () => go(-1), redo = () => go(1);

// ---------- actions ----------
const sorted = () => selected();
export function shift(f) { const done = hook.solo(selected()); f(); done(); commit(); } // move, turn or size by a button or number; mirror twins split or join as needed
export function remove(objs = selected()) { const ids = objs.map(o => o.id); S.doc.objs = S.doc.objs.filter(o => !ids.includes(o.id)); S.sel = S.sel.filter(i => !ids.includes(i)); emit('sel'); commit(); }
export const noTwin = o => { delete o.tw; delete o.tf; delete o.tc; return o; };
// Animations: doc.anims = [{ id, name, len, play, tracks: { id of a shape: its nodes } }]. A copy of a shape moves like the first one.
export function copyMoves(from, to, change = l => l) { for (const a of S.doc.anims || []) if (a.tracks[from]?.length) a.tracks[to] = change(clone(a.tracks[from])).map(n => ({ ...n, i: newId() })); }
export function copies(objs, dx = 0, dy = 0) {
  const gm = {}; return objs.map(o => { const c = clone(o); c.id = newId(); copyMoves(o.id, c.id); noTwin(c); c.x += dx; c.y += dy; if (c.g) c.g = gm[c.g] ||= newId(); if (c.fs) { if (objs.some(q => q !== o && q.fs === o.fs)) c.fs = gm[c.fs] ||= newId(); else delete c.fs; } return c; });
}
export function add(objs, sel = true) { S.doc.objs.push(...objs); if (sel) { S.sel = objs.map(o => o.id); S.nodeSel = null; S.pullSel = -1; emit('sel'); } emit('draw'); }
export function duplicate() { if (!S.sel.length) return; const n = hook.next?.(), c = copies(sorted(), n ? 0 : 30, n ? 0 : 30); if (n) transform(snapshot(c), n); add(c); emit('born', c); commit(); } // n: with the grid on, the copy goes to the next free place
let clip = null, pasteN = 0;
export const copySel = () => { if (S.sel.length) { clip = { o: clone(sorted()), imgs: S.doc.imgs }; pasteN = 0; toast('Copied'); } };
export function paste() { if (!clip) return; pasteN++; Object.assign(S.doc.imgs, clip.imgs); const c = copies(clip.o, 30 * pasteN, 30 * pasteN); add(c); emit('born', c); commit(); }
export function group() { const o = sorted(); if (o.length < 2) return; const g = newId(); hook.all(o).forEach(q => { if (o.includes(q)) { q.g = g; q.gr = 0; } else { delete q.g; delete q.gr; } }); const top = S.doc.objs.indexOf(o[o.length - 1]); const rest = S.doc.objs.filter(q => !o.includes(q)), at = S.doc.objs.slice(0, top + 1).filter(q => !o.includes(q)).length; rest.splice(at, 0, ...o); S.doc.objs = rest; emit('sel'); commit(); }
export function ungroup() { sorted().forEach(o => { delete o.g; delete o.gr; }); emit('sel'); commit(); }
export function order(how) {
  const all = hook.all(sorted()), s = S.doc.objs.filter(o => all.includes(o)), a = S.doc.objs, rest = a.filter(o => !s.includes(o)); if (!s.length) return;
  if (how === 'front') S.doc.objs = [...rest, ...s]; else if (how === 'back') S.doc.objs = [...s, ...rest];
  else { const i = how === 'up' ? a.slice(0, a.indexOf(s[s.length - 1]) + 1).filter(o => !s.includes(o)).length + 1 : a.slice(0, a.indexOf(s[0])).length - 1; rest.splice(clamp(i, 0, rest.length), 0, ...s); S.doc.objs = rest; }
  emit('sel'); commit();
}
export function flipObj(o, c, kind) { // mirror across a line through c. kind: false = sideways, true = upside down, 4 or 8 = diagonal (a sideways flip and a quarter turn)
  const ver = kind === true, dia = kind === 4 || kind === 8 ? kind : 0, f = ver ? [1, -1] : [-1, 1];
  tie(o, [f[0], 0, 0, f[1], 0, 0]); if (o.k === 'path' && !warped(o.warp) && !o.mx && !o.my) o.cs = scale(o.cs, ...f); else if (o.k === 'line') o.pts = o.pts.map(p => [p[0] * f[0], p[1] * f[1]]); else if (ver) o.my = !o.my; else o.mx = !o.mx;
  if (o.pulls) o.pulls = o.pulls.map(u => ({ ...u, b: [u.b[0] * f[0], u.b[1] * f[1]], t: [u.t[0] * f[0], u.t[1] * f[1]], ...(u.mr ? { mr: -u.mr } : {}), ...(u.m > 3 ? { m: 12 - u.m } : {}) }));
  moveSpawns(o, p => [p[0] * f[0], p[1] * f[1]]);
  if (o.fill.t === 'img') { const k = ver ? 'fy' : 'fx', b = o.fill.box; o.fill = { ...o.fill, [k]: !o.fill[k], ...(b ? { box: ver ? [b[0], -b[3], b[2], -b[1]] : [-b[2], b[1], -b[0], b[3]] } : {}) }; }
  else if (o.fill.t === 'linear') o.fill = { ...o.fill, ang: normDeg(ver ? -o.fill.ang : 180 - o.fill.ang) };
  if (dia) [o.x, o.y] = ap(G.flipMat(dia, c), [o.x, o.y]); else if (ver) o.y = 2 * c[1] - o.y; else o.x = 2 * c[0] - o.x;
  o.r = normDeg(G.flipTurn(o.r, dia)); if (o.gr || (dia && o.g)) o.gr = normDeg(G.flipTurn(o.gr || 0, dia)); touch(o);
}
export function flipMoves(l, b) { // the same nodes, seen in a mirror
  const F = G.flipMat(b), turn = b === 3 ? 1 : -1; return l.map(n => { const q = { ...n }, v = (x, y) => { if (q[x] || q[y]) [q[x], q[y]] = ap(F, [q[x] || 0, q[y] || 0]); }; if (n.k === 'move') v('x', 'y'); else v('px', 'py'); if (n.k === 'turn') q.a = turn * n.a; return q; });
}
export function flip(ver) { const f = frame(); if (!f) return; selected().forEach(o => flipObj(o, f.c, ver)); emit('sel'); commit(); }
export function mirrorCopy(ver) { // the same thing on the other side of the page
  const dia = ver === 4 || ver === 8 ? ver : 0;
  if (!S.sel.length) return; const s = sorted().filter(o => !(o.tw && S.doc.objs.some(q => q !== o && q.tw === o.tw && (q.tf ^ o.tf) === (dia || (ver ? 2 : 1))))); if (!s.length) return toast('Mirror is on, so the other side already has one.'); const c = copies(s), f = frame(), i = ver ? 1 : 0, b = sorted().map(worldBox), edge = Math.max(...b.map(q => i ? q.y1 : q.x1)), mid = (i ? S.doc.h : S.doc.w) / 2, at = Math.abs(f.c[i] - mid) < 2 ? edge : mid; let line = [at, at];
  if (dia) { const k = dia === 4 ? 1 : -1, on = p => p[0] + p[1] * k, page = [S.doc.w / 2, S.doc.h / 2]; if (Math.abs(on(f.c) - on(page)) < 3) { const far = Math.max(...s.flatMap(o => geo(o).polys.flatMap(P => P.pts.map(p => on(ap(mat(o), p)))))), d = (far - on(page)) / 2; line = [page[0] + d, page[1] + d * k]; } else line = page; } // already in the middle: put it right next to it
  c.forEach((o, i) => { flipObj(o, line, ver); copyMoves(s[i].id, o.id, l => flipMoves(l, dia || (ver ? 2 : 1))); }); const old = [...S.sel]; add(c); S.sel = [...old, ...c.map(o => o.id)]; emit('born', c); emit('sel'); commit();
}
export function centreOnPage() { const f = frame(); if (!f) return; shift(() => selected().forEach(o => { o.x += S.doc.w / 2 - f.c[0]; o.y += S.doc.h / 2 - f.c[1]; })); emit('ui'); emit('sel'); }
export function ringCopies(n) { // n copies around the middle of the page
  const s = sorted(), f = frame(); if (!f) return; const c = [S.doc.w / 2, S.doc.h / 2], all = [...s];
  if (dist(f.c, c) < 5) return toast('Move it away from the middle of the page first. Then the copies can go around the middle.');
  for (let i = 1; i < n; i++) { const q = copies(s); transform(snapshot(q), { pivot: c, d: 360 * i / n }); all.push(...q); S.doc.objs.push(...q); }
  S.sel = all.map(o => o.id); emit('sel'); commit();
}
export function fuseSeparate(objs = sorted()) { // they look like one shape and move as one, but every part keeps its own sliders, colors and particles
  const all = S.doc.objs.filter(o => hook.all(objs).includes(o)); if (all.length < 2) return toast('Select two or more shapes first.'); const id = newId(), top = S.doc.objs.indexOf(all[all.length - 1]), rest = S.doc.objs.filter(q => !all.includes(q)); rest.splice(S.doc.objs.slice(0, top + 1).filter(q => !all.includes(q)).length, 0, ...all); S.doc.objs = rest;
  for (const o of all) Object.assign(o, { fs: id, g: id, gr: 0 }); S.sel = all.map(o => o.id); emit('sel'); commit(); emit('fused', all[0]); toast('Fused, but every part is still its own shape. Pick a part on the right, or double-click it.'); return all;
}
export function fuse(op, objs = sorted()) {
  if (objs.length < 2) return; const sets = hook.clusters?.(objs) || objs.map(o => [o]), base = sets[0][0], I = inv(mat(base)), one = c => c.map(o => xf(geo(o).solid, mul(I, mat(o)))).reduce((a, b) => G.union(a, b)); let cs = one(sets[0]);
  for (const c of sets.length > 1 ? sets.slice(1) : []) { const q = G.bool(cs, one(c), op); if (!q) return toast('Those two shapes could not be joined. Try moving one a tiny bit.'); cs = q; }
  if (!cs.length) return toast(op === 'overlap' ? 'These shapes do not overlap, so nothing would be left.' : 'Nothing would be left, so nothing was changed.');
  const olds = S.doc.objs.filter(o => sets.flat().includes(o)).map(o => noTwin(clone(o))); // kept, so a fuse can be undone even days later
  if (isLine(base)) lineToShape(base); else toPath(base);
  const back = mul(inv(mat(base)), inv(I)); base.cs = xf(cs, back); if (JSON.stringify(olds).length < 3e6) base.fz = { m: inv(mat(base)), o: olds }; else delete base.fz; base.name = op === 'union' ? 'Fused shape' : base.name; delete base.g; delete base.gr; delete base.fs; recentre(base);
  const gone = sets.flat().slice(1).map(o => o.id); if (base.tw && sets.flat().slice(1).some(o => o.tw === base.tw)) noTwin(base); S.doc.objs = S.doc.objs.filter(o => !gone.includes(o.id)); S.sel = [base.id]; emit('sel'); commit(); emit('fused', base); return base;
}
const reshape = (o, cs) => { const m = inv(mat(o)); if (isLine(o)) lineToShape(o); else toPath(o); o.cs = xf(cs, mul(inv(mat(o)), inv(m))); recentre(o); return o; };
export function erase(cutWorld, targets, pieces) { // cut a world-space shape out of objects; returns how many changed. pieces: a list that gets the cut-out parts
  let n = 0; const cb = G.bounds(cutWorld), dead = [];
  for (const o of targets) {
    const b = worldBox(o), pad = isLine(o) ? o.stroke.w : 0; if (b.x1 + pad < cb.x0 || b.x0 - pad > cb.x1 || b.y1 + pad < cb.y0 || b.y0 - pad > cb.y1) continue;
    const k = xf(cutWorld, inv(mat(o))), sol = geo(o).solid, hit = G.bool(sol, k, 'overlap'); if (!hit || !hit.length) continue;
    const left = G.bool(sol, k, 'cut'); if (!left) continue; n++; if (pieces) { const c = noTwin(clone(o)); c.id = newId(); delete c.g; delete c.gr; delete c.fz; delete c.fs; pieces.push([reshape(c, hit), o]); c.name = nameOf(o) + ' piece'; }
    if (!left.length) { dead.push(o.id); continue; }
    reshape(o, left);
  }
  if (dead.length) { S.doc.objs = S.doc.objs.filter(o => !dead.includes(o.id)); S.sel = S.sel.filter(i => !dead.includes(i)); }
  return n;
}
export function cutWith(sel, { piece, keep } = {}) { // shapes cut everything that lies below them
  const ls = hook.all(sel), top = Math.max(...ls.map(o => S.doc.objs.indexOf(o))), whole = o => o.stroke.on && !isLine(o) ? G.union(seen(o).solid, G.outline(seen(o).cs, wide(o.stroke))) : seen(o).solid, area = ls.map(o => xf(whole(o), mat(o))).reduce((a, b) => G.union(a, b)), got = piece ? [] : null;
  const n = erase(area, S.doc.objs.filter((q, i) => i < top && !ls.includes(q) && !q.lock && !q.hide), got); if (!n) return 0;
  if (!keep) S.doc.objs = S.doc.objs.filter(q => !ls.includes(q)); if (got) S.doc.objs.push(...got.map(q => q[0])); S.sel = got ? got.map(q => q[0].id) : keep ? sel.map(o => o.id) : []; if (got) emit('linked'); emit('sel'); commit(); emit('cut'); return n;
}
export function eraseWithLine(o) {
  const ls = hook.all([o]), cs = ls.map(o => xf(G.outline(geo(o).cs, o.stroke.w, o.stroke.cap === 'flat' ? 'butt' : 'round', 'round'), mat(o))).reduce((a, b) => G.union(a, b));
  const n = erase(cs, S.doc.objs.filter(q => !ls.includes(q) && !q.lock && !q.hide)); if (!n) return toast('The line is not touching anything yet. Put it over a shape first.');
  S.doc.objs = S.doc.objs.filter(q => !ls.includes(q)); S.sel = []; emit('sel'); commit(); emit('erased');
}
const MOST = 300, visible = parts => { const size = parts.map(p => Math.abs(G.area(p[0]))), big = Math.max(...size); return parts.filter((_, i) => size[i] > Math.max(.5, big * 2e-5)); }; // without the specks nobody can see
const light = o => { const { cs, fz, ...q } = o; return clone(q); }; // a copy without its outline: every piece gets its own
export function breakApart() {
  const out = [], from = hook.all(sorted()), done = []; for (const o of from) {
    let parts = G.islands(seen(o).solid); if (parts.length < 2) { out.push(o); continue; } if (parts.length > MOST) parts = visible(parts); if (parts.length > MOST) return toast(`That would make ${parts.length} pieces. The most is ${MOST}.`);
    const line = isLine(o), src = light(o), made = parts.map((cs, i) => { const c = noTwin(clone(src)); c.id = newId(); delete c.g; delete c.gr; delete c.fz; if (line) { c.fill = { ...c.fill, t: 'solid', a: c.stroke.color }; c.stroke.on = false; } c.name = `${nameOf(src)} ${i + 1}`; toPath(c, cs); return c; });
    done.push([o, made]); out.push(...made); if (out.length > MOST * 2) return toast('That would make too many pieces. Try fewer shapes at once.');
  }
  for (const [o, made] of done) S.doc.objs.splice(S.doc.objs.indexOf(o), 1, ...made);
  if (out.length === from.length) return toast('This shape is already one piece.');
  S.sel = out.map(o => o.id); emit('linked'); emit('sel'); commit(); toast(`Now ${out.length} separate pieces`);
}

// ---------- separate: the opposite of fuse ----------
function place(o, T, twin) { // twin: the mirror half, where words stay readable. Put an object through any move, turn, flip or stretch, and keep it what it is whenever that is possible
  const at = ap(T, [o.x, o.y]), q = trs(0, 0, o.r), L = [T[0], T[1], T[2], T[3], 0, 0]; let A = mul(L, q), u = Math.hypot(A[0], A[1]), v = Math.hypot(A[2], A[3]);
  if (Math.abs(A[0] * A[2] + A[1] * A[3]) > u * v * .002) { // slanted: only its outline can follow
    if (o.k === 'line') o.pts = o.pts.map(p => ap(A, p)); else { toPath(o); at.splice(0, 2, ...ap(T, [o.x, o.y])); o.cs = xf(o.cs, A); } tie(o, A); o.stroke = thicker(o.stroke, Math.sqrt(u * v)); o.r = 0; o.x = at[0]; o.y = at[1]; touch(o); return o;
  }
  o.x = o.y = o.r = 0; const back = A[0] * A[3] - A[1] * A[2] < 0, words = back && twin && o.k === 'text'; if (words) { if (L[0] < 1e-6) A = [-A[0], -A[1], A[2], A[3], 0, 0]; else o.p = { ...o.p, bend: -(o.p.bend || 0) }; } else if (back) flipObj(o, [0, 0], true); if (Math.abs(u - 1) + Math.abs(v - 1) > 1e-6) scaleObj(o, u, v, true); o.r = normDeg(deg(Math.atan2(A[1], A[0]))); o.x = at[0]; o.y = at[1]; touch(o); return o;
}
export function unfuse(objs = sorted(), tried) { // a fused shape becomes the shapes it was made from
  const sets = new Set(objs.map(o => o.fs).filter(Boolean)); if (sets.size && !(objs.length === 1 && objs[0].fz)) { const l = S.doc.objs.filter(o => sets.has(o.fs)); for (const o of l) { if (o.g?.startsWith(o.fs)) { delete o.g; delete o.gr; } delete o.fs; } S.sel = [...new Set([...S.sel, ...l.map(o => o.id)])]; emit('sel'); commit(); emit('apart', l); toast(`Back to ${l.length} loose shapes`); return l; }
  const l = hook.all(objs).filter(o => o.fz), out = [], keep = objs.filter(o => !l.includes(o)); if (!l.length) return toast(objs.some(o => /^Fused/.test(o.name || '')) ? 'This one was fused in an older version, so it does not know its first shapes. Cut apart still works.' : 'None of these shapes was fused.');
  const need = new Set(), look = q => q.forEach(o => { if (o.k === 'text' && !fontReady(o.p.font)) need.add(o.p.font); if (o.fz) look(o.fz.o); }); l.forEach(o => look(o.fz.o)); if (need.size && !tried) { Promise.allSettled([...need].map(loadFont)).then(() => { if (l.every(o => S.doc.objs.includes(o))) unfuse(objs, true); }); return; } // words need their font before they can be placed
  for (const o of l) { const T = mul(mat(o), o.fz.m), made = copies(o.fz.o).map(q => place(q, T, o.tw)); S.doc.objs.splice(S.doc.objs.indexOf(o), 1, ...made); out.push(...made); }
  S.sel = [...keep, ...out].map(o => o.id); emit('linked'); emit('sel'); commit(); emit('apart', out); toast(`Back to ${out.length} shapes`); return out;
}
export function cutApart(objs = sorted()) { // cut shapes wherever they overlap, so every part can be moved on its own
  const from = S.doc.objs.filter(o => hook.all(objs).includes(o) && !o.lock); if (from.length < 2) return toast('Select two or more shapes that overlap first.'); let all = [];
  for (const o of from) {
    let X = xf(seen(o).solid, mat(o)), hit = false; const next = [];
    for (const p of all) { const I = X.length ? G.bool(p.cs, X, 'overlap') : [], L = I?.length && G.bool(p.cs, X, 'cut'), N = L && G.bool(X, p.cs, 'cut'); if (!N) { next.push(p); continue; } hit = true; if (L.length) next.push({ o: p.o, cs: L, hit }); next.push({ o, cs: I, hit }); X = N; }
    if (X.length) next.push({ o, cs: X, hit }); all = next; if (all.length > MOST) return toast('That would make more than 300 pieces. Try fewer shapes at once.');
  }
  if (!all.some(p => p.hit)) return toast('These shapes do not overlap. Put one on top of another first.'); const out = [], done = []; let many = 0;
  for (const o of from) {
    const mine = all.filter(p => p.o === o); if (mine.length === 1 && !mine[0].hit) { out.push(o); continue; } const I = inv(mat(o)), line = isLine(o), parts = visible(mine.flatMap(p => G.islands(p.cs))), src = light(o); if ((many += parts.length) > MOST) return toast('That would make more than 300 pieces. Try fewer shapes at once.');
    const made = parts.map((cs, i) => { const c = noTwin(clone(src)); c.id = newId(); delete c.g; delete c.gr; delete c.fz; if (line) { c.fill = { ...c.fill, t: 'solid', a: c.stroke.color }; c.stroke.on = false; } c.name = `${nameOf(o)} ${i + 1}`; return toPath(c, xf(cs, I)); }); done.push([o, made]); out.push(...made);
  }
  for (const [o, made] of done) S.doc.objs.splice(S.doc.objs.indexOf(o), 1, ...made);
  for (const o of out) if (o.tw && from.some(q => q.tw === o.tw && !out.includes(q))) noTwin(o); // its other half is in pieces now, but this one stays
  S.sel = out.map(o => o.id); emit('linked'); emit('sel'); commit(); emit('cut'); toast(`Now ${out.length} separate pieces. Click one and drag it away.`); return out;
}

// ---------- node counter (used by lines and free shapes) ----------
export const nodeCount = o => o.k === 'line' ? o.pts.length : geo(o).cs.reduce((n, c) => n + c.n.length, 0);
export function addNode(o) { // splits the longest part, so the drawing does not change until a node is moved
  if (o.k === 'line') {
    let bi = 0, bl = -1; const P = o.pts, N = P.length; for (let i = 0; i < (o.closed ? N : N - 1); i++) { const l = dist(P[i], P[(i + 1) % N]); if (l > bl + 1e-6) { bl = l; bi = i; } }
    const c = geo(o).cs[0]; P.splice(bi + 1, 0, G.at(G.seg(c, bi), .5)); touch(o); return;
  }
  if (!raw(o)) toPath(o); let b = null, bl = -1;
  for (const c of o.cs) for (let i = 0; i < G.segCount(c); i++) { const s = G.seg(c, i), m = G.at(s, .5), l = dist(s, m) + dist(m, [s[6], s[7]]); if (l > bl) { bl = l; b = [c, i]; } }
  if (b) G.splitNode(b[0], b[1], .5); touch(o);
}
export function dropNode(o) { // removes the node that matters least
  const off = (a, m, b) => { const L = dist(a, b); return L < 1e-6 ? dist(a, m) : Math.abs((m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0])) / L + L * 1e-5; };
  if (o.k !== 'line' && !raw(o)) toPath(o);
  const lists = o.k === 'line' ? [{ c: o.closed, n: o.pts }] : o.cs; let best = null, bd = Infinity;
  for (const c of lists) { const N = c.n.length; if (N <= (c.c ? 3 : 2)) continue; for (let i = c.c ? 0 : 1; i < (c.c ? N : N - 1); i++) { const d = off(c.n[(i + N - 1) % N], c.n[i], c.n[(i + 1) % N]); if (d < bd) { bd = d; best = [c, i]; } } }
  if (!best) return false; best[0].n.splice(best[1], 1); recentre(o); return true;
}
export function setNodes(o, n) { let g = 400; while (nodeCount(o) < n && g--) addNode(o); while (nodeCount(o) > n && g--) if (!dropNode(o)) break; }
export const isSmooth = n => { const a = [n[0] - n[2], n[1] - n[3]], b = [n[4] - n[0], n[5] - n[1]], la = Math.hypot(...a), lb = Math.hypot(...b); return la > .01 && lb > .01 && (a[0] * b[0] + a[1] * b[1]) / la / lb > .99; };
export function setCorner(o, ci, i, corner) {
  const c = o.cs[ci], n = c.n[i], N = c.n.length; if (corner) { n[2] = n[4] = n[0]; n[3] = n[5] = n[1]; return; }
  const a = c.n[(i + N - 1) % N], b = c.n[(i + 1) % N], L = dist(a, b) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], la = dist(a, n) / 3, lb = dist(b, n) / 3;
  n[2] = n[0] - u[0] * la; n[3] = n[1] - u[1] * la; n[4] = n[0] + u[0] * lb; n[5] = n[1] + u[1] * lb;
}
export { G, deg };
