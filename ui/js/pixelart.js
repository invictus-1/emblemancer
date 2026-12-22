// Pixelmancer, the picture itself: shapes and lines turned into hard pixels, filling, saving and the GIF writer. No buttons here.
// A sprite is a list of objects, the lowest one first. Nothing in a list is ever changed in place: a change makes a new object and a new list,
// so undo and the steps of an animation can share everything that stayed the same.
//   pixels: { id, k: 'pix', name, x, y, w, h, d }      d = one 32-bit color per pixel, 0 = empty
//   shapes: { id, k: 'path', name, cs, fill, line, lw } cs = contours like in geom.js. A line is one open contour and only has a line color
import { seg, segCount, at, straight, flatten, bounds, dist, ellipse, poly } from './geom.js';
const { floor, ceil, round, min, max, abs } = Math;

// ---------- colors ----------
export const code = hex => { const v = parseInt(hex.slice(1), 16); return (0xff000000 | (v & 255) << 16 | v & 0xff00 | v >> 16) >>> 0; };
export const hexOf = c => '#' + ((c & 255) << 16 | c & 0xff00 | c >> 16 & 255).toString(16).padStart(6, '0');

// ---------- brushes ----------
const brushes = new Map();
export function brush(n, round = true) { // the pixels around the middle one that a pencil of this size covers
  const key = n + (round ? 'r' : 's'); if (brushes.has(key)) return brushes.get(key); const out = [], o = floor((n - 1) / 2), c = (n - 1) / 2, r = n / 2 + (n < 6 ? -.1 : 0);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!round || n < 3 || (x - c) ** 2 + (y - c) ** 2 <= r * r) out.push([x - o, y - o]);
  brushes.set(key, out); return out;
}
export function steps(x0, y0, x1, y1, f) { // every pixel on the way from one to the other
  const dx = abs(x1 - x0), dy = -abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (; ;) { f(x0, y0); if (x0 === x1 && y0 === y1) return; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } }
}
const smoothAt = n => { const ax = n[0] - n[2], ay = n[1] - n[3], bx = n[4] - n[0], by = n[5] - n[1], a = Math.hypot(ax, ay), b = Math.hypot(bx, by); return a > .01 && b > .01 && (ax * bx + ay * by) / (a * b) > .96; };
export function trace(c) { // the pixels of a line, one thick, without doubled corners in the curves
  const out = [], put = (x, y, keep) => { const l = out[out.length - 1]; if (l && l[0] === x && l[1] === y) { l[2] ||= keep; return; } out.push([x, y, keep]); };
  for (let i = 0, n = segCount(c); i < n; i++) {
    const s = seg(c, i), k = !smoothAt(c.n[i]); let px = floor(s[0]), py = floor(s[1]); put(px, py, k); if (straight(s)) { steps(px, py, floor(s[6]), floor(s[7]), (x, y) => put(x, y, true)); continue; }
    const m = ceil((dist([s[0], s[1]], [s[2], s[3]]) + dist([s[2], s[3]], [s[4], s[5]]) + dist([s[4], s[5]], [s[6], s[7]])) * 2) + 2; for (let j = 1; j <= m; j++) { const p = at(s, j / m), x = floor(p[0]), y = floor(p[1]); if (x !== px || y !== py) steps(px, py, x, y, (a, b) => put(a, b, false)); px = x; py = y; }
  }
  if (out.length) out[out.length - 1][2] = true; const l = [];
  for (let i = 0; i < out.length; i++) { const a = l[l.length - 1], b = out[i], d = out[i + 1]; if (a && d && !b[2] && abs(a[0] - d[0]) === 1 && abs(a[1] - d[1]) === 1 && (a[0] === b[0] || a[1] === b[1]) && (d[0] === b[0] || d[1] === b[1])) continue; l.push(b); }
  return l;
}

// ---------- one object as pixels ----------
const drawn = new WeakMap(), FAR = 700;
export const open = o => o.k === 'path' && !o.cs[0].c;
export function raster(o) { // { x, y, w, h, d }
  if (o.k === 'pix') return o; let r = drawn.get(o); if (r) return r;
  const b = bounds(o.cs), pad = open(o) ? o.lw + 1 : 1, x0 = max(-FAR, floor(b.x0) - pad), y0 = max(-FAR, floor(b.y0) - pad), w = max(1, min(FAR * 2, ceil(b.x1) + pad) - x0), h = max(1, min(FAR * 2, ceil(b.y1) + pad) - y0), d = new Uint32Array(w * h);
  const dot = (x, y, c) => { x -= x0; y -= y0; if (x >= 0 && y >= 0 && x < w && y < h) d[y * w + x] = c; };
  if (open(o)) { const c = code(o.line || o.fill || '#ffffff'), B = brush(o.lw || 1); for (const q of o.cs) for (const [x, y] of trace(q)) for (const [i, j] of B) dot(x + i, y + j, c); }
  else {
    const m = new Uint8Array(w * h), P = flatten(o.cs, 24); let any = false;
    for (let y = 0; y < h; y++) {
      const Y = y + y0 + .5, X = []; for (const { pts } of P) for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if ((a[1] > Y) !== (b[1] > Y)) X.push(a[0] + (b[0] - a[0]) * (Y - a[1]) / (b[1] - a[1])); }
      X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) { const a = max(0, ceil(X[i] - x0 - .5 - 1e-6)), b = min(w - 1, floor(X[i + 1] - x0 - .5 + 1e-6)); for (let x = a; x <= b; x++) { m[y * w + x] = 1; any = true; } }
    }
    if (!any) for (const q of o.cs) for (const [x, y] of trace(q)) { const i = x - x0, j = y - y0; if (i >= 0 && j >= 0 && i < w && j < h) m[j * w + i] = 1; } // too thin to have an inside
    const F = o.fill ? code(o.fill) : 0, L = o.line && o.lw ? code(o.line) : 0; for (let i = 0; i < d.length; i++) if (m[i]) d[i] = F;
    if (L) for (let k = 0; k < o.lw; k++) { const rim = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (m[i] && (!x || !y || x === w - 1 || y === h - 1 || !m[i - 1] || !m[i + 1] || !m[i - w] || !m[i + w])) rim.push(i); } if (!rim.length) break; for (const i of rim) { d[i] = L; m[i] = 0; } }
  }
  drawn.set(o, r = { x: x0, y: y0, w, h, d }); return r;
}
export function trim(o) { // cut off the empty part around some pixels. null = nothing left
  const { w, h, d } = o; let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return null; if (!x0 && !y0 && x1 === w - 1 && y1 === h - 1) return o; const W = x1 - x0 + 1, H = y1 - y0 + 1, q = new Uint32Array(W * H); for (let y = 0; y < H; y++) q.set(d.subarray((y + y0) * w + x0, (y + y0) * w + x1 + 1), y * W); return { ...o, x: o.x + x0, y: o.y + y0, w: W, h: H, d: q };
}
export function room(o, w, h) { // a fresh copy that covers at least the whole canvas, to draw on
  const x = min(0, o.x), y = min(0, o.y), W = max(w, o.x + o.w) - x, H = max(h, o.y + o.h) - y, d = new Uint32Array(W * H); for (let j = 0; j < o.h; j++) d.set(o.d.subarray(j * o.w, (j + 1) * o.w), (j + o.y - y) * W + o.x - x); return { ...o, x, y, w: W, h: H, d };
}
export const toPix = o => { if (o.k === 'pix') return o; const { x, y, w, h, d } = raster(o); return trim({ id: o.id, k: 'pix', name: o.name, ...(o.hide && { hide: o.hide }), ...(o.lock && { lock: o.lock }), x, y, w, h, d }); };

// ---------- all of them together ----------
export function compose(objs, w, h, out = new Uint32Array(w * h), box, top) { // box: only this part. top: also remember which object is on top at every pixel
  const [X0, Y0, X1, Y1] = box || [0, 0, w, h]; for (let y = Y0; y < Y1; y++) { out.fill(0, y * w + X0, y * w + X1); top?.fill(-1, y * w + X0, y * w + X1); }
  objs.forEach((o, n) => { if (o.hide) return; const r = raster(o), a = max(X0, r.x), b = min(X1, r.x + r.w), c = max(Y0, r.y), e = min(Y1, r.y + r.h); for (let y = c; y < e; y++) for (let x = a, i = (y - r.y) * r.w + a - r.x, j = y * w + a; x < b; x++, i++, j++) if (r.d[i]) { out[j] = r.d[i]; if (top) top[j] = n; } });
  return out;
}
export function toCanvas(d, w, h, c = document.createElement('canvas')) { c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer, d.byteOffset, d.byteLength), w, h), 0, 0); return c; }
const shots = new WeakMap(); // the finished picture of a list of objects
export function shot(objs, w, h) { let q = shots.get(objs); if (!q || q.w !== w || q.h !== h) { const d = compose(objs, w, h); shots.set(objs, q = { w, h, d, c: toCanvas(d, w, h) }); } return q; }
export function region(d, w, h, x, y, everywhere) { // the pixels with the same color, connected to this one or everywhere
  const c = d[y * w + x], out = []; if (everywhere) { for (let i = 0; i < d.length; i++) if (d[i] === c) out.push(i); return out; } const seen = new Uint8Array(w * h); out.push(y * w + x); seen[out[0]] = 1;
  for (let k = 0; k < out.length; k++) { const i = out[k], X = i % w; for (const j of [X ? i - 1 : -1, X < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < d.length && !seen[j] && d[j] === c) { seen[j] = 1; out.push(j); } } return out;
}

// ---------- moving, stretching, turning ----------
export const mapped = (o, f) => ({ ...o, cs: o.cs.map(c => ({ c: c.c, n: c.n.map(n => [...f(n[0], n[1]), ...f(n[2], n[3]), ...f(n[4], n[5])]) })) });
export function boxOf(o) { if (o.k === 'pix') return { x: o.x, y: o.y, w: o.w, h: o.h }; const b = bounds(o.cs), e = open(o) ? .5 : 0, x = b.x0 - e, y = b.y0 - e; return { x, y, w: b.x1 + e - x, h: b.y1 + e - y }; }
export function frameOf(list) { if (!list.length) return null; let x = Infinity, y = Infinity, X = -Infinity, Y = -Infinity; for (const o of list) { const b = boxOf(o); x = min(x, b.x); y = min(y, b.y); X = max(X, b.x + b.w); Y = max(Y, b.y + b.h); } return { x, y, w: X - x, h: Y - y }; }
export const shift = (o, x, y) => !x && !y ? o : o.k === 'pix' ? { ...o, x: o.x + x, y: o.y + y } : mapped(o, (a, b) => [a + x, b + y]);
export function fitTo(o, A, B) { // what was in box A goes to box B
  const kx = B.w / (A.w || 1), ky = B.h / (A.h || 1), b = boxOf(o);
  if (o.k !== 'pix') { const e = open(o) ? .5 : 0, X = B.x + (b.x - A.x) * kx, Y = B.y + (b.y - A.y) * ky, fx = b.w - 2 * e > .01 ? (b.w * kx - 2 * e) / (b.w - 2 * e) : 1, fy = b.h - 2 * e > .01 ? (b.h * ky - 2 * e) / (b.h - 2 * e) : 1; return mapped(o, (x, y) => [X + e + (x - b.x - e) * max(0, fx), Y + e + (y - b.y - e) * max(0, fy)]); }
  const x = round(B.x + (o.x - A.x) * kx), y = round(B.y + (o.y - A.y) * ky), w = max(1, round(B.x + (o.x + o.w - A.x) * kx) - x), h = max(1, round(B.y + (o.y + o.h - A.y) * ky) - y); if (w === o.w && h === o.h) return { ...o, x, y };
  const d = new Uint32Array(w * h); for (let j = 0; j < h; j++) { const J = floor((j + .5) * o.h / h) * o.w; for (let i = 0; i < w; i++) d[j * w + i] = o.d[J + floor((i + .5) * o.w / w)]; } return { ...o, x, y, w, h, d };
}
export function flip(o, A, down) { // mirrored inside box A
  if (o.k !== 'pix') return mapped(o, (x, y) => down ? [x, 2 * A.y + A.h - y] : [2 * A.x + A.w - x, y]); const { w, h } = o, d = new Uint32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = o.d[down ? (h - 1 - j) * w + i : j * w + w - 1 - i]; return { ...o, d, ...(down ? { y: 2 * A.y + A.h - o.y - h } : { x: 2 * A.x + A.w - o.x - w }) };
}
export function turn(o, A) { // a quarter to the right inside box A
  const X = floor(A.x + (A.w - A.h) / 2), Y = floor(A.y + (A.h - A.w) / 2), f = (x, y) => [X + A.h - (y - A.y), Y + x - A.x]; if (o.k !== 'pix') return mapped(o, f);
  const { w, h } = o, d = new Uint32Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[i * h + h - 1 - j] = o.d[j * w + i]; return { ...o, d, w: h, h: w, x: X + A.h - (o.y - A.y) - h, y: Y + o.x - A.x };
}

// ---------- the basic shapes, made to fill a box ----------
const P = l => (x, y, w, h) => [poly(l.map(([a, b]) => [x + a * w, y + b * h]))];
export const SHAPES = {
  rect: ['Rectangle', P([[0, 0], [1, 0], [1, 1], [0, 1]])], ellipse: ['Circle', (x, y, w, h) => [ellipse(x + w / 2, y + h / 2, w / 2, h / 2)]], tri: ['Triangle', P([[.5, 0], [1, 1], [0, 1]])], diamond: ['Diamond', P([[.5, 0], [1, .5], [.5, 1], [0, .5]])],
  star: ['Star', P(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .4 : 1; return [(Math.cos(a) * r / .951 + 1) / 2, (Math.sin(a) * r + 1) / 1.809]; }))],
  heart: ['Heart', (x, y, w, h) => [{ c: true, n: [[.5, .22, .42, 0, .58, 0], [1, .3, 1, .02, 1, .58], [.5, 1, .62, .86, .38, .86], [0, .3, 0, .58, 0, .02]].map(n => n.map((v, i) => i % 2 ? y + v * h : x + v * w)) }]],
  hexagon: ['Hexagon', P([[.25, 0], [.75, 0], [1, .5], [.75, 1], [.25, 1], [0, .5]])], arrow: ['Arrow', P([[0, .3], [.5, .3], [.5, 0], [1, .5], [.5, 1], [.5, .7], [0, .7]])],
};

// ---------- pictures from outside ----------
export function shrink(img, W, H, { fit = 'whole', exact = false, colors = 0 } = {}) { // turns a picture into at most W x H pixels
  const iw = img.width, ih = img.height, k = fit === 'fill' ? max(W / iw, H / ih) : min(W / iw, H / ih), s = iw <= W && ih <= H && fit !== 'fill' ? 1 : k, w = max(1, min(W, round(iw * s))), h = max(1, min(H, round(ih * s))), sw = min(iw, w / s), sh = min(ih, h / s), sx = (iw - sw) / 2, sy = (ih - sh) / 2;
  const c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); let src = img, X = sx, Y = sy, SW = sw, SH = sh;
  if (!exact) while (SW > w * 2 && SH > h * 2) { const q = new OffscreenCanvas(ceil(SW / 2), ceil(SH / 2)), x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, X, Y, SW, SH, 0, 0, q.width, q.height); src = q; X = Y = 0; SW = q.width; SH = q.height; } // halving keeps the average color
  g.imageSmoothingEnabled = !exact; g.imageSmoothingQuality = 'high'; g.drawImage(src, X, Y, SW, SH, 0, 0, w, h); const d = new Uint32Array(g.getImageData(0, 0, w, h).data.buffer.slice(0));
  for (let i = 0; i < d.length; i++) d[i] = (d[i] >>> 24) < 128 ? 0 : (d[i] | 0xff000000) >>> 0; if (colors) reduce(d, colors); return { x: floor((W - w) / 2), y: floor((H - h) / 2), w, h, d };
}
export function reduce(d, n) { // at most n colors: the boxes with the widest spread are split first
  const count = new Map(); for (const c of d) if (c) count.set(c, (count.get(c) || 0) + 1); if (count.size <= n) return d; const V = (c, a) => c >> a * 8 & 255;
  const box = l => { let best = 0, ax = 0, N = 0; for (const [, m] of l) N += m; for (let a = 0; a < 3; a++) { let lo = 255, hi = 0; for (const [c] of l) { const v = V(c, a); if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > best) { best = hi - lo; ax = a; } } return { l, ax, N, s: best * Math.sqrt(N) }; }; const all = [box([...count])];
  while (all.length < n) { let i = 0; all.forEach((b, j) => { if (b.s > all[i].s) i = j; }); const b = all[i]; if (!b.s) break; b.l.sort((p, q) => V(p[0], b.ax) - V(q[0], b.ax)); let t = 0, k = 0; while (k < b.l.length - 1 && t + b.l[k][1] / 2 < b.N / 2) t += b.l[k++][1]; k = max(1, k); all.splice(i, 1, box(b.l.slice(0, k)), box(b.l.slice(k))); }
  const to = new Map(); for (const { l, N } of all) { const v = [0, 0, 0]; for (const [c, m] of l) for (let a = 0; a < 3; a++) v[a] += V(c, a) * m; const c = (0xff000000 | round(v[2] / N) << 16 | round(v[1] / N) << 8 | round(v[0] / N)) >>> 0; for (const [q] of l) to.set(q, c); } for (let i = 0; i < d.length; i++) if (d[i]) d[i] = to.get(d[i]); return d;
}

// ---------- saving. Pixels become text: a list of colors, then how many times each one comes in a row ----------
const packed = new WeakMap();
const text = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
export function pack(d) {
  let t = packed.get(d); if (t) return t; const cols = new Map([[0, 0]]), out = [], num = v => { while (v > 127) { out.push(v & 127 | 128); v >>>= 7; } out.push(v); };
  for (let i = 0; i < d.length;) { const c = d[i]; let j = i + 1; while (j < d.length && d[j] === c) j++; if (!cols.has(c)) cols.set(c, cols.size); num(j - i); num(cols.get(c)); i = j; }
  t = d.length + '|' + [...cols.keys()].slice(1).map(c => hexOf(c).slice(1)).join('') + '|' + text(Uint8Array.from(out)); packed.set(d, t); return t;
}
export function unpack(t) {
  const [n, cols, body] = t.split('|'), d = new Uint32Array(+n), C = [0]; for (let i = 0; i < cols.length; i += 6) C.push(code('#' + cols.slice(i, i + 6))); const b = atob(body); let k = 0, at = 0; const num = () => { let v = 0, s = 0, q; do { q = b.charCodeAt(k++); v |= (q & 127) << s; s += 7; } while (q > 127); return v; };
  while (k < b.length) { const m = num(); d.fill(C[num()] ?? 0, at, at += m); } packed.set(d, t); return d;
}
export function write(doc) { // every set of pixels is saved once, however many steps of an animation use it
  const bits = {}, names = new Map(), f = l => l.map(o => { if (o.k !== 'pix') return o; if (!names.has(o.d)) { names.set(o.d, 'b' + names.size); bits[names.get(o.d)] = pack(o.d); } return { ...o, d: names.get(o.d) }; });
  return JSON.stringify({ ...doc, objs: f(doc.objs), anims: doc.anims.map(a => ({ ...a, nodes: a.nodes.map(n => ({ ...n, objs: f(n.objs) })) })), bits });
}
export function read(s) {
  const { bits, ...doc } = JSON.parse(s), B = {}, same = new Map(), f = l => { const out = l.map(o => { const key = JSON.stringify(o); let q = same.get(key); if (!q) same.set(key, q = o.k === 'pix' ? { ...o, d: B[o.d] ||= unpack(bits[o.d]) } : o); return q; }); return out; }; // what was shared is shared again
  return { ...doc, objs: f(doc.objs), anims: (doc.anims || []).map(a => ({ ...a, nodes: a.nodes.map(n => ({ ...n, objs: f(n.objs) })) })) };
}

// ---------- GIF with exact colors and a see-through background ----------
export async function pixelGif(w, h, frames, k = 1, bg = null, tell) { // frames: [{ d, cs }], cs = hundredths of a second
  const W = w * k, H = h * k, B = bg ? code(bg) : 0; let out = new Uint8Array(65536), n = 0; const need = m => { if (n + m > out.length) { const q = new Uint8Array(max(out.length * 2, n + m)); q.set(out); out = q; } }, put = (...a) => { need(a.length); for (const v of a) out[n++] = v; }, two = v => put(v & 255, v >> 8 & 255);
  const all = new Map([[0, 0]]); for (const f of frames) { for (const c of f.d) { const v = c || B; if (!all.has(v)) all.set(v, all.size); } if (all.size > 256) break; } const shared = all.size <= 256;
  const table = m => { const bits = max(1, 32 - Math.clz32(m.size - 1)); for (let i = 0, l = [...m.keys()]; i < 1 << bits; i++) { const c = l[i] || 0; put(c & 255, c >> 8 & 255, c >> 16 & 255); } }, sizeOf = m => max(1, 32 - Math.clz32(m.size - 1)) - 1;
  put(...[...'GIF89a'].map(c => c.charCodeAt(0))); two(W); two(H); put(shared ? 0xf0 | sizeOf(all) : 0x70, 0, 0); if (shared) table(all); put(33, 255, 11, ...[...'NETSCAPE2.0'].map(c => c.charCodeAt(0)), 3, 1, 0, 0, 0);
  const tree = new Uint16Array(4096 * 256), row = new Uint8Array(W * H); let fewer = false;
  for (let fi = 0; fi < frames.length; fi++) {
    let { d, cs } = frames[fi], m = all; if (!shared) { d = d.slice(); m = new Map([[0, 0]]); for (const c of d) if (c && !m.has(c)) m.set(c, m.size); if (m.size > 255) { reduce(d, 254); fewer = true; m = new Map([[0, 0]]); for (const c of d) if (c && !m.has(c)) m.set(c, m.size); } if (B && !m.has(B)) m.set(B, m.size); }
    for (let y = 0; y < h; y++) { const o = y * k * W; for (let x = 0; x < w; x++) row.fill(m.get(d[y * w + x] || B), o + x * k, o + x * k + k); for (let j = 1; j < k; j++) row.copyWithin(o + j * W, o, o + W); }
    put(33, 249, 4, bg ? 4 : 9); two(cs); put(0, 0, 44, 0, 0, 0, 0); two(W); two(H); put(shared ? 0 : 0x80 | sizeOf(m)); if (!shared) table(m); // 9 = clear before the next picture, color 0 is see-through
    const bits = max(2, 32 - Math.clz32(m.size - 1)), clear = 1 << bits; let width = bits + 1, next = clear + 2, acc = 0, have = 0, block = 0, start = 0; put(bits);
    const byte = v => { if (!block) { need(256); start = n++; } out[n++] = v; if (++block === 255) { out[start] = 255; block = 0; } }, send = c => { acc |= c << have; have += width; while (have >= 8) { byte(acc & 255); acc >>>= 8; have -= 8; } };
    tree.fill(0); send(clear); let p = row[0]; for (let i = 1; i < row.length; i++) { const key = p << 8 | row[i], q = tree[key]; if (q) { p = q; continue; } send(p); if (next === 4096) { send(clear); tree.fill(0); next = clear + 2; width = bits + 1; } else { if (next === 1 << width) width++; tree[key] = next++; } p = row[i]; }
    send(p); if (next === 1 << width && width < 12) width++; send(clear + 1); if (have) byte(acc & 255); if (block) out[start] = block; put(0); if (tell) { tell(fi + 1); await new Promise(r => setTimeout(r)); }
  }
  put(59); return { blob: new Blob([out.subarray(0, n)], { type: 'image/gif' }), fewer };
}
export function sheet(rows, w, h, cols, k, bg) { // rows: lists of pictures (canvases), each animation starts on a new row
  const lines = rows.flatMap(l => { const out = []; for (let i = 0; i < l.length; i += cols) out.push(l.slice(i, i + cols)); return out; }), W = max(...lines.map(l => l.length)), c = document.createElement('canvas'); c.width = W * w * k; c.height = lines.length * h * k; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.imageSmoothingEnabled = false; lines.forEach((l, y) => l.forEach((q, x) => g.drawImage(q, x * w * k, y * h * k, w * k, h * k))); return c;
}
