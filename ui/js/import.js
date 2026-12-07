// Bringing a picture into the art: as it is, to look at, turned into shapes, or completely unhinged.
import * as M from './model.js';
import { S, emit, toast, commit } from './model.js';
import * as G from './geom.js';
import { hash } from './rare.js';
import { h, btn, openMid, closePop } from './panels.js';
import { sound } from './settings.js';
import { viewCentre, setTool } from './stage.js';
const { clamp, lerp } = G, { sin, cos, floor, min, max, hypot, PI } = Math;

const canvas = (w, t) => { const c = document.createElement('canvas'); c.width = max(1, Math.round(w)); c.height = max(1, Math.round(t)); return c; };
const pen = c => c.getContext('2d', { willReadFrequently: true });
const fit = (src, size) => { const k = min(1, size / max(src.width, src.height)), c = canvas(src.width * k, src.height * k), x = pen(c); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c; };
const asURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
const toBlob = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
async function pack(c) { // the smallest good way to keep a picture, so saving stays quick
  const d = pen(c).getImageData(0, 0, c.width, c.height).data; let clear = false; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { clear = true; break; }
  let b = await toBlob(c, clear ? 'image/png' : 'image/jpeg', .92); if (clear && b.size > 15e5) b = await toBlob(c, 'image/webp', .9); return asURL(b);
}
export async function readPicture(blob, size = 2048) { // huge photos are made smaller first
  const b = await createImageBitmap(blob), w = b.width, t = b.height; if (max(w, t) <= size && blob.size < 15e5) { const url = await asURL(blob); b.close(); return { url, w, h: t }; }
  const c = fit(b, size); b.close(); return { url: await pack(c), w, h: t };
}
export function pictureShape(url, w, t, c, name) { const id = 'i' + Date.now().toString(36) + floor(Math.random() * 1e4).toString(36); S.doc.imgs[id] = url; const o = M.make('square', { x: c[0], y: c[1], w, h: t, fill: { ...M.OFF.fill, t: 'img', img: id }, ...(name ? { name } : {}) }); o.stroke.on = false; return o; }

// ---------- unhinged looks. Each one gets a canvas and a lucky number, and gives a canvas back ----------
function warp(c, f, w = c.width, t = c.height) { // f(x, y): where in the old picture this dot comes from
  const a = new Uint32Array(pen(c).getImageData(0, 0, c.width, c.height).data.buffer), o = canvas(w, t), x = pen(o), d = x.createImageData(o.width, o.height), b = new Uint32Array(d.data.buffer), W = c.width, H = c.height;
  for (let j = 0, n = 0; j < o.height; j++) for (let i = 0; i < o.width; i++, n++) { const p = f(i, j); if (!p) continue; const u = p[0] | 0, v = p[1] | 0; if (u >= 0 && v >= 0 && u < W && v < H) b[n] = a[v * W + u]; } x.putImageData(d, 0, 0); return o;
}
function dots(c, f) { const o = canvas(c.width, c.height), x = pen(o), d = pen(c).getImageData(0, 0, c.width, c.height); f(d.data, c.width, c.height); x.putImageData(d, 0, 0); return o; }
const rgb = v => { const n = parseInt(v.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, wave = (x, n) => { const i = floor(x), f = x - i, s = f * f * (3 - 2 * f); return lerp(hash(i, n), hash(i + 1, n), s); };
const WILD = {
  melt: ['Melted', (c, n) => { const t = c.height, off = Array.from({ length: c.width }, (_, x) => { const u = x / c.width; return (wave(u * 9, n) ** 2 * .5 + wave(u * 26, n + 5) * .12) * t; }); return warp(c, (x, y) => [x, y - off[x] * min(1, (y / t) ** 1.5)], c.width, t * 1.4); }],
  vortex: ['Vortex', (c, n) => { const cx = c.width / 2, cy = c.height / 2, R = min(cx, cy) * 1.05, k = n % 2 ? 5 : -5; return warp(c, (x, y) => { const dx = x - cx, dy = y - cy, r = hypot(dx, dy) / R; if (r >= 1) return [x, y]; const a = (1 - r) ** 2 * k, s = sin(a), q = cos(a); return [cx + dx * q - dy * s, cy + dx * s + dy * q]; }); }],
  kaleido: ['Kaleidoscope', (c, n) => { const m = min(c.width, c.height), R = m / 2, seg = PI / (4 + n % 4); return warp(c, (x, y) => { const dx = x - R, dy = y - R, r = hypot(dx, dy); if (r > R) return null; let a = Math.atan2(dy, dx) % (2 * seg); if (a < 0) a += 2 * seg; if (a > seg) a = 2 * seg - a; a += n; return [c.width / 2 + cos(a) * r, c.height / 2 + sin(a) * r]; }, m, m); }],
  glitch: ['Glitch', (c, n) => { const H = c.height, W = c.width, g = max(2, H / 46), row = y => { const k = floor(y / g); return hash(k, n) < .35 ? (hash(k, n + 3) - .5) * W * .3 : 0; }; return dots(warp(c, (x, y) => [((x + row(y)) % W + W) % W, y]), (d, w, t) => { const s = d.slice(), o = max(2, Math.round(w * .018)); for (let y = 0, i = 0; y < t; y++) for (let x = 0; x < w; x++, i += 4) { d[i] = s[(y * w + min(w - 1, x + o)) * 4]; d[i + 2] = s[(y * w + max(0, x - o)) * 4 + 2]; if (floor(y / g * 3) % 3 === 0) { d[i] *= .7; d[i + 1] *= .85; d[i + 2] *= .7; } } }); }],
  toxic: ['Toxic', c => { const a = rgb(getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()); return dots(c, d => { for (let i = 0; i < d.length; i += 4) { const v = clamp(((d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255 - .5) * 1.5 + .5, 0, 1); for (let k = 0; k < 3; k++) d[i + k] = v < .65 ? lerp(a[k] * .05, a[k], v / .65) : lerp(a[k], 255, (v - .65) / .35); } }); }],
  fried: ['Deep fried', (c, n) => { const cx = c.width / 2, cy = c.height / 2, R = max(cx, cy); return dots(warp(c, (x, y) => { const dx = (x - cx) / R, dy = (y - cy) / R, r = hypot(dx, dy), k = r < 1 ? .45 + .55 * r : 1; return [cx + dx * k * R, cy + dy * k * R]; }), d => { for (let i = 0; i < d.length; i += 4) { const m = (d[i] + d[i + 1] + d[i + 2]) / 3, z = (hash(i, n) - .5) * 70; [30, 4, -35].forEach((s, k) => { d[i + k] = Math.round(clamp(((m + (d[i + k] - m) * 2.8) - 128) * 2.1 + 128 + z + s, 0, 255) / 51) * 51; }); } }); }],
  pixel: ['Pixels', c => { const s = fit(c, 36), o = canvas(c.width, c.height), x = pen(o); x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, o.width, o.height); return o; }],
  wobble: ['Underwater', (c, n) => { const k = c.width / 8; return warp(c, (x, y) => [x + sin(y / k * 2 + n) * k * .4 + sin(y / k * 5) * k * .1, y + cos(x / k * 1.7 + n) * k * .35]); }],
};
const chaos = (c, n) => { const l = Object.keys(WILD).sort((a, b) => hash(a.charCodeAt(0), n + a.length) - hash(b.charCodeAt(0), n + b.length)); for (const k of l.slice(0, 2 + n % 2)) c = fit(WILD[k][1](c, n), max(c.width, c.height)); return c; };

// ---------- shattered: real separate pieces ----------
function shards(w, t, n) {
  const N = 17, s = Array.from({ length: N }, (_, i) => [hash(i, n) * w, hash(i, n + 40) * t]);
  return s.map((a, i) => { let P = [[0, 0], [w, 0], [w, t], [0, t]]; for (const b of s) { if (b === a) continue; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1], side = p => (p[0] - mx) * nx + (p[1] - my) * ny, Q = []; P.forEach((p, k) => { const q = P[(k + 1) % P.length], u = side(p), v = side(q); if (u <= 0) Q.push(p); if (u * v < 0) Q.push([lerp(p[0], q[0], u / (u - v)), lerp(p[1], q[1], u / (u - v))]); }); P = Q; if (P.length < 3) break; } return { P, at: a, dx: (a[0] - w / 2) * .3, dy: (a[1] - t / 2) * .3, r: (hash(i, n + 7) - .5) * 34 }; }).filter(q => q.P.length > 2);
}

// ---------- turning a picture into shapes ----------
function cleared(c) { // throws away a plain background. Gives the dots, and whether it found one
  const w = c.width, t = c.height, d = pen(c).getImageData(0, 0, w, t).data, off = new Uint8Array(w * t), rim = []; let gone = 0; for (let i = 0; i < w * t; i++) if (d[i * 4 + 3] < 128) { off[i] = 1; gone++; }
  for (let x = 0; x < w; x++) rim.push(x, (t - 1) * w + x); for (let y = 0; y < t; y++) rim.push(y * w, y * w + w - 1); const on = rim.filter(i => !off[i]); if (on.length < rim.length * .4) return { d, off, w, t, plain: gone > 0 };
  const med = [0, 1, 2].map(k => on.map(i => d[i * 4 + k]).sort((a, b) => a - b)[on.length >> 1]), like = i => Math.abs(d[i * 4] - med[0]) + Math.abs(d[i * 4 + 1] - med[1]) + Math.abs(d[i * 4 + 2] - med[2]) < 75; if (on.filter(like).length < on.length * .72) return { d, off, w, t, plain: false };
  const q = on.filter(like); q.forEach(i => { off[i] = 1; }); while (q.length) { const i = q.pop(), x = i % w; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j !== false && j >= 0 && j < w * t && !off[j] && like(j)) { off[j] = 1; q.push(j); } } return { d, off, w, t, plain: true };
}
function outlines(mask, w, t, least = 10) { // smooth curves around every filled area
  const W = w + 4, H = t + 4, blur = f => { const o = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; o[i] = (f[i] * 4 + (f[i - 1] + f[i + 1] + f[i - W] + f[i + W]) * 2 + f[i - W - 1] + f[i - W + 1] + f[i + W - 1] + f[i + W + 1]) / 16; } return o; }; let f = new Float32Array(W * H); for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) if (mask(y * w + x)) f[(y + 2) * W + x + 2] = 1; f = blur(f);
  const next = new Map(), at = new Map(), E = (i, down) => { const k = i * 2 + down; if (!at.has(k)) { const a = f[i], b = f[down ? i + W : i + 1], u = (a - .5) / (a - b), x = i % W, y = floor(i / W); at.set(k, [x + (down ? 0 : u) - 1.5, y + (down ? u : 0) - 1.5]); } return k; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { // marching squares; the filled side is always on the right
    const i = y * W + x, a = f[i] > .5, b = f[i + 1] > .5, c = f[i + W + 1] > .5, d = f[i + W] > .5; if (a === b && b === c && c === d) continue; const go = (p, q) => next.set(p, q), T = () => E(i, 0), R = () => E(i + 1, 1), B = () => E(i + W, 0), L = () => E(i, 1), n = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
    if (n === 8) go(L(), T()); else if (n === 4) go(T(), R()); else if (n === 2) go(R(), B()); else if (n === 1) go(B(), L()); else if (n === 12) go(L(), R()); else if (n === 6) go(T(), B()); else if (n === 3) go(R(), L()); else if (n === 9) go(B(), T()); else if (n === 7) go(T(), L()); else if (n === 11) go(R(), T()); else if (n === 13) go(B(), R()); else if (n === 14) go(L(), B()); else if (n === 10) { go(L(), T()); go(R(), B()); } else if (n === 5) { go(T(), R()); go(B(), L()); }
  }
  const out = []; while (next.size) {
    const s = next.keys().next().value, P = []; let k = s; while (next.has(k)) { P.push(at.get(k)); const m = next.get(k); next.delete(k); k = m; } let ar = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; ar += p[0] * q[1] - q[0] * p[1]; }); if (Math.abs(ar) / 2 < least || P.length < 6) continue;
    const far = P.reduce((m, p, i) => G.dist(p, P[0]) > G.dist(P[m], P[0]) ? i : m, 0), Q = [...G.thin(P.slice(0, far + 1), .5).slice(0, -1), ...G.thin([...P.slice(far), P[0]], .5).slice(0, -1)]; if (Q.length < 3) continue;
    const c = G.smooth(Q, true, 1); c.n = c.n.map((n, i) => { const a = Q[(i + Q.length - 1) % Q.length], p = Q[i], b = Q[(i + 1) % Q.length], g = Math.abs(Math.atan2((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]), (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]))); return g > .75 ? G.node(p[0], p[1]) : n; }); out.push(c); // sharp corners stay sharp
  } return out;
}
function trace(src, many) { // many: how many colors. 0 = one solid shape
  const { d, off, w, t, plain } = cleared(fit(src, many ? 260 : 360)), N = w * t, lum = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  if (!many) { let cut = 999; if (!plain) { const all = Array.from({ length: 3000 }, (_, i) => lum(floor(i * N / 3000))); let best = -1; for (let v = 20; v < 240; v += 5) { const a = all.filter(x => x < v), b = all.filter(x => x >= v), m = l => l.reduce((s, x) => s + x, 0) / (l.length || 1), z = a.length * b.length * (m(a) - m(b)) ** 2; if (z > best) { best = z; cut = v; } } } return { w, t, l: [{ color: S.brush.fill.a, cs: outlines(i => !off[i] && lum(i) < cut, w, t, 12) }] }; }
  const px = []; for (let k = 0; k < 5000; k++) { const i = floor(k * N / 5000); if (!off[i]) px.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]); } if (!px.length) return { w, t, l: [] };
  const far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, near = p => { let b = 0, m = 1e9; mid.forEach((c, k) => { const z = far(p, c); if (z < m) { m = z; b = k; } }); return b; }; let mid = [px[0]];
  while (mid.length < many) { let b = null, m = 900; for (const p of px) { const z = min(...mid.map(c => far(p, c))); if (z > m) { m = z; b = p; } } if (!b) break; mid.push(b); } for (let r = 0; r < 8; r++) { const s = mid.map(() => [0, 0, 0, 0]); for (const p of px) { const q = s[near(p)]; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; } mid = mid.map((c, k) => s[k][3] ? s[k].slice(0, 3).map(v => v / s[k][3]) : c); }
  mid.sort((a, b) => a[0] * .3 + a[1] * .59 + a[2] * .11 - b[0] * .3 - b[1] * .59 - b[2] * .11); const id = new Int8Array(N).fill(-1); for (let i = 0; i < N; i++) if (!off[i]) id[i] = near([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
  return { w, t, l: mid.map((c, k) => ({ color: '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), cs: outlines(i => id[i] >= k, w, t) })).filter(q => q.cs.length) }; // every color lies on top of the darker ones, so there are never gaps
}

// ---------- the menu ----------
const LOOKS = [['picture', 'Picture'], ['ref', 'To look at'], ['shapes', 'Turn into shapes'], ['shadow', 'One solid shape']], ODD = [['shatter', 'Shattered'], ...Object.entries(WILD).map(([k, v]) => [k, v[0]]), ['chaos', 'Total chaos']];
const TIP = { picture: 'The picture, just as it is', ref: 'See-through and locked, at the bottom. It is never exported.', shapes: 'Real shapes you can bend, paint and cut. Works best with simple pictures.', shadow: 'Only the outline, filled with your color', shatter: 'Breaks into real pieces', chaos: 'Several looks at once. Anything can happen.' };
function look(k, c, n) { // a canvas showing the result
  if (k === 'picture') return c; if (k === 'ref') { const o = canvas(c.width, c.height), x = pen(o); x.globalAlpha = .45; x.drawImage(c, 0, 0); return o; } if (k === 'chaos') return chaos(c, n); if (WILD[k]) return WILD[k][1](c, n);
  if (k === 'shatter') { const m = .18, o = canvas(c.width * (1 + m * 2), c.height * (1 + m * 2)), x = pen(o); x.translate(c.width * m, c.height * m); for (const q of shards(c.width, c.height, n)) { x.save(); x.translate(q.at[0] + q.dx, q.at[1] + q.dy); x.rotate(G.rad(q.r)); x.translate(-q.at[0], -q.at[1]); x.clip(G.path2d([G.poly(q.P)])); x.drawImage(c, 0, 0); x.restore(); } return o; }
  const r = trace(c, k === 'shapes' ? 7 : 0), o = canvas(c.width, c.height), x = pen(o); x.scale(o.width / r.w, o.height / r.t); for (const q of r.l) { x.fillStyle = q.color; x.fill(G.path2d(q.cs), 'evenodd'); } return o;
}
async function use(k, src, n, name, swap) {
  const D = S.doc, f = swap && M.frame([swap]), w0 = f ? f.w : src.width * min(1, D.w * .8 / src.width, D.h * .8 / src.height), s = w0 / src.width, w = src.width * s, t = src.height * s, at = f ? f.c : k === 'ref' ? [D.w / 2, D.h / 2] : viewCentre(), group = l => { if (l.length > 1) { const g = M.newId(); l.forEach(o => { o.g = g; o.gr = 0; }); } return l; }; let out;
  if (k === 'picture' || k === 'ref') out = [pictureShape(src.url, w, t, at, k === 'ref' ? 'To look at: ' + name : name)];
  else if (k === 'shapes' || k === 'shadow') { const r = trace(src, k === 'shapes' ? 7 : 0), z = w / r.w; if (!r.l.some(q => q.cs.length)) return toast('No shapes were found in that picture. Try another look.'); out = group(r.l.map(q => { const o = M.make('path', { cs: G.xf(q.cs, [z, 0, 0, z, -w / 2, -t / 2]), p: {}, x: at[0], y: at[1], name }); o.fill = { ...o.fill, t: 'solid', a: q.color }; o.stroke.on = false; M.recentre(o); return o; })); }
  else if (k === 'shatter') { const id = pictureShape(src.url, 1, 1, at).fill.img; out = group(shards(w, t, n).map((q, i) => { const o = M.make('path', { cs: [G.poly(q.P.map(p => [p[0] - q.at[0], p[1] - q.at[1]]))], p: {}, x: at[0] - w / 2 + q.at[0] + q.dx, y: at[1] - t / 2 + q.at[1] + q.dy, r: G.normDeg(q.r), name: `Piece ${i + 1}`, fill: { ...M.OFF.fill, t: 'img', img: id, box: [-q.at[0], -q.at[1], w - q.at[0], t - q.at[1]] } }); o.stroke.on = false; M.recentre(o); return o; })); }
  else { const c = look(k, fit(src, 1000), n), z = w / min(1000, src.width * min(1, 1000 / max(src.width, src.height))); out = [pictureShape(await pack(c), c.width * z, c.height * z, at, name)]; }
  if (S.doc !== D) return; if (swap) { S.doc.objs = S.doc.objs.filter(o => o !== swap); out.forEach(o => { o.glow = M.clone(swap.glow); o.parts = out.length > 1 ? o.parts : M.clone(swap.parts); }); }
  if (k === 'ref') { const o = out[0]; o.ref = true; o.lock = true; o.op = 45; S.doc.objs.unshift(o); S.sel = []; toast('Added at the bottom. It is locked, and it will not be in your exports.'); emit('sel'); emit('draw'); } else { M.add(out); emit('born', out); } setTool('select'); commit(); sound('place');
}
export async function choose(url, name, swap) {
  let img; try { img = await createImageBitmap(await (await fetch(url)).blob()); } catch { return toast('That picture could not be opened. It may be damaged.'); }
  const src = fit(img, 4096); img.close(); src.url = url; const small = fit(src, 150); let n = floor(Math.random() * 900), run = 0;
  const tile = ([k, label]) => { const c = canvas(1, 1), b = h('button', { title: TIP[k] || null, onclick: async () => { closePop(); try { await use(k, src, n, name, swap); } catch (e) { console.error(e); M.giveUp(); toast('That look did not work with this picture. Try another one.'); } } }, c, label); b.look = k; return b; };
  const a = LOOKS.map(tile), o = ODD.map(tile), draw = l => { const id = ++run, next = i => { if (id !== run || !l[i]) return; const b = l[i]; try { const c = look(b.look, small, n), t = canvas(108, 108), k = min(108 / c.width, 108 / c.height); pen(t).drawImage(c, 54 - c.width * k / 2, 54 - c.height * k / 2, c.width * k, c.height * k); b.querySelector('canvas').replaceWith(t); } catch (e) { console.error(e); } setTimeout(() => next(i + 1)); }; next(0); };
  openMid([h('h2', 0, swap ? 'Change this picture' : 'Import a picture'), h('p', { class: 'quiet' }, 'Pick how it should look.'), h('h3', 0, 'Normal'), h('div', { class: 'tiles lg' }, a), h('div', { class: 'bar between' }, h('h3', 0, 'Unhinged'), btn('Shuffle', 'redo', () => { n = floor(Math.random() * 900); draw(o); }, '', 'Try other random shapes')), h('div', { class: 'tiles lg' }, o)], () => { run++; }); draw([...a, ...o]);
}
