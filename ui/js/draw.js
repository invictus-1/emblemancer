// Small helpers for drawing shapes: curves, ribbons, cracks, and joining a lot of pieces.
import { rad, lerp, dist, node, poly, smooth, scale, xf, outline, union, bool, heap } from './geom.js';

export const PI = Math.PI, up = -PI / 2;
export const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
export const s = (label, min, max, def, unit = '', step = 1, lo, hi) => ({ label, min, max, def, unit, step, ...(lo != null ? { lo, hi } : {}) }); // lo and hi: how far the wild ends go
export const pct = (label, def, min = 0, max = 100) => s(label, min, max, def, '%');
export const rnd = (w, h, v) => Math.min(w, h) / 2 * v / 100;
export const joinAll = (r, l, most = 16) => l.length > most ? bool(r, heap(l.flat()), 'union', true) || l.reduce((a, b) => union(a, b), r) : l.reduce((a, b) => union(a, b), r); // a lot of pieces go in with one step, so big numbers stay quick
export const closed = n => ({ c: true, n });
export const mirror = cs => scale(cs, -1, 1);
export const put = (c, x, y, d) => xf([c], [Math.cos(rad(d)), Math.sin(rad(d)), -Math.sin(rad(d)), Math.cos(rad(d)), x, y])[0];
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// Points with a third value of 1 are smooth, the rest are corners.
export function blob(pts) {
  const all = smooth(pts, true, 1).n;
  return closed(pts.map((p, i) => p[2] ? all[i] : node(p[0], p[1])));
}
// Path builder: [x,y] is a straight edge to that point, [x1,y1,x2,y2,x,y] is a curve.
export function curve(...a) {
  const n = [];
  for (const k of a) {
    if (k.length === 2) { n.push(node(k[0], k[1])); continue; }
    const l = n[n.length - 1]; l[4] = k[0]; l[5] = k[1];
    n.push([k[4], k[5], k[2], k[3], k[4], k[5]]);
  }
  const f = n[0], l = n[n.length - 1];
  if (n.length > 2 && dist(f, l) < 1e-6) { f[2] = l[2]; f[3] = l[3]; n.pop(); }
  return closed(n);
}
// A ribbon around a centre line. half(t) gives half its thickness along the way.
export function ribbon(pts, half) {
  const L = [], R = [], N = pts.length;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], l = dist(a, b) || 1, w = half(i / (N - 1));
    const nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w, sm = i > 0 && i < N - 1 ? 1 : 0;
    L.push([p[0] + nx, p[1] + ny, sm]); R.unshift([p[0] - nx, p[1] - ny, sm]);
  });
  const out = [];
  for (const p of L.concat(R)) if (!out.length || dist(out[out.length - 1], p) > 1e-4) out.push(p);
  if (dist(out[0], out[out.length - 1]) < 1e-4) out.pop();
  return blob(out);
}
export const bar = (a, b, t) => { const l = dist(a, b), nx = -(b[1] - a[1]) / l * t / 2, ny = (b[0] - a[0]) / l * t / 2; return poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]); };
export const leafAt = (len, wid) => curve([0, 0], [wid, -len * .3, wid * .7, -len * .75, 0, -len], [-wid * .7, -len * .75, -wid, -len * .3, 0, 0]);
// A line with sharp bends that can get thinner. half(t) gives half its thickness along the way.
export function jagged(pts, half) {
  const L = [], R = [], N = pts.length;
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)], l = dist(a, b) || 1, w = half(i / (N - 1)), nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w; L.push([p[0] + nx, p[1] + ny]); if (w > 1e-4) R.unshift([p[0] - nx, p[1] - ny]); });
  return poly(L.concat(R));
}
export const some = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; // looks random, but is always the same
export function crack(a, b, n, wild, w0, w1, seed) { // a zigzag from a to b
  const l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
  return jagged(range(n + 1, i => { const q = i / n, o = i && i < n ? (i % 2 ? 1 : -1) * wild * (.4 + some(seed + i)) : 0; return [lerp(a[0], b[0], q) + nx * o, lerp(a[1], b[1], q) + ny * o]; }), q => lerp(w0, w1, q));
}
export const line = (pts, w, o = {}) => scale(outline(scale([o.soft ? smooth(pts, !!o.loop, 1) : poly(pts, !!o.loop)], 300), Math.max(.3, w * 300), o.cap || 'butt', o.join || 'miter'), 1 / 300); // drawn big: the solver is not exact with tiny numbers
export const cutAll = (r, l) => l.length ? bool(r, heap(l.flat()), 'cut', true) || r : r; // pieces without holes, all in one go
export const addAll = (r, l) => !r.length && l.length > 1 ? addAll(l[0], l.slice(1)) : l.length ? bool(r, heap(l.flat()), 'union', true) || r.concat(l.flat()) : r;
