// Crazy sliders: they bend, melt, spike or break ANY outline, whatever it was before. All of them can be on at the same time.
// To add one: give it an entry in WARPS and use w.<name> in warp(). min/max is the normal part of its slider, lo/hi is how far the wild ends go.
import { TAU, clamp, lerp, rad, bounds, segCount, seg, at, straight, scale, move, spin, xf, poly, flatten, inside, nearest, smooth, bool, heap, islands, trs } from './geom.js';

const W = (group, label, min, max, lo, hi, unit = '%') => ({ group, label, min, max, lo, hi, unit, step: 1, def: 0 });
export const WARPS = {
  twist: W('Bend it', 'Twist', -180, 180, -1440, 1440, '°'), bend: W('Bend it', 'Bend', -180, 180, -720, 720, '°'), puff: W('Bend it', 'Puff up or pinch', -100, 100, -300, 300), taper: W('Bend it', 'Squeeze the top', -100, 100, -400, 400),
  lean: W('Bend it', 'Lean over', -100, 100, -500, 500), wave: W('Bend it', 'Wave', -50, 50, -300, 300), melt: W('Bend it', 'Melt', -100, 100, -500, 500), waist: W('Bend it', 'Squeeze the middle', -100, 100, -400, 400), ripple: W('Bend it', 'Water ripples', -100, 100, -500, 500),
  spikes: W('Crazy edges', 'Spikes', -50, 50, -300, 300), wobble: W('Crazy edges', 'Wobbly edge', 0, 50, 0, 300), rough: W('Crazy edges', 'Torn edge', 0, 50, 0, 300), soft: W('Crazy edges', 'Soft corners', 0, 100, 0, 400), many: { ...W('Crazy edges', 'How many', 3, 60, 1, 200, ''), def: 24 },
  shatter: W('Break it', 'Shatter', 0, 100, 0, 500), glitch: W('Break it', 'Glitch', -50, 50, -300, 300), rings: W('Break it', 'Rings inside', 0, 6, 0, 24, ''), copies: W('Break it', 'Spinning copies', 0, 8, 0, 36, ''), slices: W('Break it', 'Slices', 0, 12, 0, 40, ''), blocks: W('Break it', 'Big pixels', 0, 100, 0, 300),
};
export const warped = w => !!w && Object.keys(w).some(k => k !== 'many' && w[k]);
const hash = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ---------- cutting curves into short pieces, so they can follow a bend ----------
function part(s, a, b) { // the piece of a curve between two moments
  // three different moments in one go ("blossoming"): the corner points of the smaller curve
  const bl = (u, v, w) => [0, 1].map(k => { const p = [s[k], s[2 + k], s[4 + k], s[6 + k]], q = [lerp(p[0], p[1], u), lerp(p[1], p[2], u), lerp(p[2], p[3], u)], r = [lerp(q[0], q[1], v), lerp(q[1], q[2], v)]; return lerp(r[0], r[1], w); });
  return [...bl(a, a, a), ...bl(a, a, b), ...bl(a, b, b), ...bl(b, b, b)];
}
const even = s => straight(s) ? [s[0], s[1], lerp(s[0], s[6], 1 / 3), lerp(s[1], s[7], 1 / 3), lerp(s[0], s[6], 2 / 3), lerp(s[1], s[7], 2 / 3), s[6], s[7]] : s;
const long = s => { let l = 0, p = [s[0], s[1]]; for (let i = 1; i < 7; i++) { const q = at(s, i / 6); l += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return l; };
function chain(segs, c) { // curves laid end to end become a contour again
  const n = segs.map((s, i) => { const l = segs[i - 1] || (c ? segs[segs.length - 1] : null); return [s[0], s[1], l ? l[4] : s[0], l ? l[5] : s[1], s[2], s[3]]; });
  if (!c) { const l = segs[segs.length - 1]; n.push([l[6], l[7], l[4], l[5], l[6], l[7]]); } return { c, n };
}
function dice(cs, size, most) {
  let L = 0; const all = cs.map(c => Array.from({ length: segCount(c) }, (_, i) => { const s = even(seg(c, i)), l = long(s); L += l; return [s, l]; })); size = Math.max(size, L / most);
  return cs.map((c, i) => chain(all[i].filter(q => q[1] > 1e-6).flatMap(([s, l]) => { const k = Math.ceil(l / size); return k < 2 ? [s] : Array.from({ length: k }, (_, j) => part(s, j / k, (j + 1) / k)); }), c.c)).filter(c => c.n.length > 1);
}
const bendBy = (cs, f) => cs.map(c => ({ c: c.c, n: c.n.map(n => { // the point itself, and which way its curve leaves it
  const p = f(n[0], n[1]), e = .02, h = i => { const dx = n[i] - n[0], dy = n[i + 1] - n[1]; if (!dx && !dy) return p; const q = f(n[0] + dx * e, n[1] + dy * e); return [p[0] + (q[0] - p[0]) / e, p[1] + (q[1] - p[1]) / e]; }; return [...p, ...h(2), ...h(4)]; }) }));

// ---------- things that happen along the edge ----------
function edges(cs, w, R) {
  const polys = flatten(cs), cut = cs.map(c => { let L = 0; const l = Array.from({ length: segCount(c) }, (_, i) => even(seg(c, i))).filter(s => long(s) > 1e-6).map(s => { const t = [0]; let p = [s[0], s[1]]; for (let i = 1; i <= 12; i++) { const q = at(s, i / 12); t.push(t[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); p = q; } const r = { s, t, a: L, l: t[12] }; L += r.l; return r; }); return { l, L }; }), big = Math.max(...cut.map(q => q.L)) || 1;
  const n = clamp(w.many ?? 24, 1, w.shatter || w.glitch ? 60 : 200), K = R / 200, S = (w.spikes || 0) * K, B = (w.wobble || 0) * K * .5, T = (w.rough || 0) * K;
  return cs.map((c, ci) => {
    const { l, L } = cut[ci]; if (!l.length) return c; const m = Math.max(L < big * .08 ? 1 : 2, Math.round(n * L / big)), P = L / m, st = P / (B ? 4 : 2), N = m * 2;
    const d = v => { const u = v / P, k = Math.floor(u * 2 + 1e-9), f = u * 2 - k; return S * (1 - Math.abs(((u % 1) + 1) % 1 * 2 - 1)) + B * Math.sin(u * TAU) + T * lerp(hash((k % N + N) % N + ci * 31) - .5, hash(((k + 1) % N + N) % N + ci * 31) - .5, f) * 2; };
    const segs = []; for (const q of l) { const ts = [0]; for (let k = Math.ceil((q.a + L * 1e-5) / st); k * st < q.a + q.l - L * 1e-5; k++) { const v = k * st - q.a; let i = 1; while (i < 12 && q.t[i] < v) i++; ts.push((i - 1 + (v - q.t[i - 1]) / (q.t[i] - q.t[i - 1] || 1)) / 12); } ts.push(1); for (let i = 0; i + 1 < ts.length; i++) { const s = ts.length > 2 ? part(q.s, ts[i], ts[i + 1]) : q.s, a = i ? k0(q, ts[i]) : q.a, b = i + 2 < ts.length ? k0(q, ts[i + 1]) : q.a + q.l; segs.push({ s, a, b }); } }
    const dir = (x, y, z, v) => { const X = z - x, Y = v - y, k = Math.hypot(X, Y); return k > 1e-9 ? [-Y / k, X / k] : null; }; let sg = 1;
    for (const q of segs) { const s = q.s; q.n0 = dir(s[0], s[1], s[2], s[3]) || dir(s[0], s[1], s[6], s[7]) || [0, 0]; q.n1 = dir(s[4], s[5], s[6], s[7]) || q.n0; }
    const t = segs[0], o = at(t.s, .5), e = Math.max(R * .002, .05); if (c.c) sg = inside(polys, [o[0] + (t.n0[0] + t.n1[0]) / 2 * e, o[1] + (t.n0[1] + t.n1[1]) / 2 * e]) ? -1 : 1;
    const M = segs.length, node = (a, b) => { if (!a || !b) return a || b; const x = a[0] + b[0], y = a[1] + b[1], k = (x * x + y * y) / 2 || 1; return k < .5 ? b : [x / k, y / k]; }, out = segs.map((q, i) => {
      const p = segs[i - 1] || (c.c ? segs[M - 1] : null), z = segs[i + 1] || (c.c ? segs[0] : null), n0 = node(p?.n1, q.n0), n1 = node(q.n1, z?.n0), D = q.b - q.a, h = D * .02, d0 = d(q.a), d1 = d(q.b - 1e-9 * L), s = q.s, f0 = d0 + (d(q.a + h) - d0) / .06, f1 = d1 - (d1 - d(q.b - h)) / .06; const mix = u => [lerp(q.n0[0], q.n1[0], u), lerp(q.n0[1], q.n1[1], u)], a = mix(1 / 3), b = mix(2 / 3);
      return [s[0] + n0[0] * d0 * sg, s[1] + n0[1] * d0 * sg, s[2] + a[0] * f0 * sg, s[3] + a[1] * f0 * sg, s[4] + b[0] * f1 * sg, s[5] + b[1] * f1 * sg, s[6] + n1[0] * d1 * sg, s[7] + n1[1] * d1 * sg];
    });
    return chain(out, c.c);
  });
}
const k0 = (q, t) => { const i = Math.min(11, Math.floor(t * 12)); return q.a + lerp(q.t[i], q.t[i + 1], t * 12 - i); };
function soften(cs, v) { // every point becomes the middle of its neighborhood
  return flatten(cs, 10).map((P, ci) => {
    if (!P.c || P.pts.length < 4) return cs[ci]; const pts = P.pts; let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); if (!L) return cs[ci];
    const N = 220; let a = [], j = 1; for (let i = 0; i < N; i++) { const s = L * i / N; while (j < acc.length - 1 && acc[j] < s) j++; const u = (s - acc[j - 1]) / (acc[j] - acc[j - 1] || 1); a.push([lerp(pts[j - 1][0], pts[j][0], u), lerp(pts[j - 1][1], pts[j][1], u)]); }
    const r = clamp(Math.round(v / 100 * 12), 1, N / 2 - 1); for (let k = 0; k < 2; k++) { let x = 0, y = 0; for (let i = -r; i <= r; i++) { const q = a[(i + N) % N]; x += q[0]; y += q[1]; } a = a.map((_, i) => { const o = [x / (2 * r + 1), y / (2 * r + 1)], p = a[(i - r + N) % N], q = a[(i + r + 1) % N]; x += q[0] - p[0]; y += q[1] - p[1]; return o; }); }
    const step = r > 5 ? 4 : 2; return smooth(a.filter((_, i) => i % step === 0), true, 1);
  });
}

// ---------- breaking it ----------
function shatter(cs, v, R) {
  const c = [R * .12, -R * .08], far = R * 4, bars = [], n = 9, w = R * .008, A = i => TAU * (i + hash(i + 3) * .7) / n, bar = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * w, y = (b[0] - a[0]) / l * w; return poly([[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]); }, web = [.3, .75].map((q, k) => Array.from({ length: n }, (_, i) => { const r = R * q * (.75 + hash(i * 7 + k) * .5), a = A(i); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; }));
  for (let i = 0; i < n; i++) { const a = A(i), j = (i + 1) % n; bars.push(bar(web[0][i], web[1][i]), bar(web[1][i], [c[0] + Math.cos(a) * far, c[1] + Math.sin(a) * far]), bar(web[0][i], web[0][j]), bar(web[1][i], web[1][j])); if (i % 3 === 0) bars.push(bar(c, web[0][i])); }
  const left = bool(cs, heap(bars), 'cut', true); if (!left) return cs; const k = v / 100;
  return islands(left).flatMap((p, i) => { const b = bounds(p), m = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], d = [m[0] - c[0], m[1] - c[1]]; return xf(p, trsAbout(m, (hash(i + 9) - .5) * 70 * k, d[0] * k * .6 + (hash(i) - .5) * R * .12 * k, d[1] * k * .6 + (hash(i + 5) - .5) * R * .12 * k)); });
}
const trsAbout = (m, d, x, y) => { const t = trs(0, 0, d), c = t[0], s = t[1]; return [c, s, -s, c, m[0] - c * m[0] + s * m[1] + x, m[1] - s * m[0] - c * m[1] + y]; };
function glitch(cs, v, R) {
  const b = bounds(cs), H = b.y1 - b.y0 || 1, cuts = [b.y0 - 1]; let y = b.y0; for (let i = 0; y < b.y1 && i < 40; i++) { y += H * (.04 + hash(i * 3 + 1) * .12); cuts.push(Math.min(y, b.y1 + 1)); } const sets = [[], [], []]; for (let i = 0; i + 1 < cuts.length; i++) sets[i % 3].push(poly([[b.x0 - R, cuts[i]], [b.x1 + R, cuts[i]], [b.x1 + R, cuts[i + 1]], [b.x0 - R, cuts[i + 1]]]));
  return sets.flatMap((l, i) => l.length ? move(bool(cs, heap(l), 'overlap', true) || [], [1, -.7, .25][i] * v / 100 * R, 0) : []);
}

function slices(cs, k, R) { // slanted cuts right through
  const b = bounds(cs), t = R * .05 * Math.min(1, 10 / k), a = [Math.cos(-.35), Math.sin(-.35)], n = [-a[1], a[0]], c = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(p => p[0] * n[0] + p[1] * n[1]), lo = Math.min(...c), hi = Math.max(...c), L = (b.x1 - b.x0 + b.y1 - b.y0) * 2, M = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2], m = M[0] * a[0] + M[1] * a[1];
  return bool(cs, heap(Array.from({ length: k }, (_, i) => { const d = lerp(lo, hi, (i + 1) / (k + 1)), at = (u, v) => [a[0] * (m + u * L) + n[0] * (d + v * t / 2), a[1] * (m + u * L) + n[1] * (d + v * t / 2)]; return poly([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]); })), 'cut', true) || cs;
}
function blocks(cs, v, R) { // every square whose middle lies inside is filled. Then the edge is walked once around
  const b = bounds(cs), w = b.x1 - b.x0 || 1, h = b.y1 - b.y0 || 1, z0 = Math.max(R * lerp(.04, .4, Math.min(v, 300) / 100), w / 70, h / 70), X = Math.max(1, Math.round(w / z0)), Y = Math.max(1, Math.round(h / z0)), z = w / X, zy = h / Y, x0 = b.x0, y0 = b.y0, on = new Uint8Array((X + 2) * (Y + 2)), P = flatten(cs, 8), W = X + 2, G = X + 1;
  for (let j = 0; j < Y; j++) { const y = y0 + (j + .5) * zy, xs = []; for (const q of P) if (q.c) for (let i = 0; i + 1 < q.pts.length; i++) { const p = q.pts[i], r = q.pts[i + 1]; if (p[1] > y !== r[1] > y) xs.push(p[0] + (y - p[1]) / (r[1] - p[1]) * (r[0] - p[0])); } xs.sort((p, r) => p - r); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / z - .5)); i < X && x0 + (i + .5) * z < xs[k + 1]; i++) on[(j + 1) * W + i + 1] = 1; }
  const E = new Map(), add = (a, c) => { const l = E.get(a); l ? l.push(c) : E.set(a, [c]); }; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = (j + 1) * W + i + 1; if (!on[q]) continue; const a = j * G + i; if (!on[q - W]) add(a, a + 1); if (!on[q + 1]) add(a + 1, a + 1 + G); if (!on[q + W]) add(a + 1 + G, a + G); if (!on[q - 1]) add(a + G, a); }
  const out = []; for (const s of E.keys()) while (E.get(s)?.length) { const l = []; let a = s, d = 0; do { const o = E.get(a), k = o.length > 1 && d ? Math.max(0, o.findIndex(c => c - a === (d === 1 ? G : d === G ? -1 : d === -1 ? -G : 1))) : 0, c = o.splice(k, 1)[0]; if (c - a !== d) l.push([x0 + a % G * z, y0 + Math.floor(a / G) * zy]); d = c - a; a = c; } while (a !== s && E.get(a)?.length); if (l.length > 3) out.push(poly(l)); }
  return out.length ? out : cs;
}

export function warp(cs, w) {
  if (!warped(w) || !cs.length) return cs; const b = bounds(cs), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, X = Math.max((b.x1 - b.x0) / 2, .5), Y = Math.max((b.y1 - b.y0) / 2, .5), R = Math.max(X, Y), breaks = w.shatter || w.glitch || w.slices; cs = move(cs, -cx, -cy);
  if (w.soft) cs = soften(cs, w.soft);
  if (w.spikes || w.wobble || w.rough) cs = edges(cs, w, R);
  if (w.twist || w.bend || w.puff || w.taper || w.lean || w.wave || w.melt || w.waist || w.ripple) {
    const n = Math.max(2, Math.round((w.many ?? 24) / 4)), tw = rad(w.twist || 0), bn = rad(w.bend || 0), e = 2 ** (-(w.puff || 0) / 50), tp = (w.taper || 0) / 100, ln = (w.lean || 0) / 100, wv = (w.wave || 0) / 100 * R, ml = (w.melt || 0) / 100 * Y * 1.6, ws = (w.waist || 0) / 100 * .85, rp = (w.ripple || 0) / 100 * .09, rho = bn ? 2 * X / bn : 0;
    const f = (x, y) => {
      if (ml) { const u = (x / X + 1) / 2 * n, i = Math.floor(u), q = .5 - .5 * Math.cos((u - i) * TAU), s = clamp((ml > 0 ? y / Y + 1 : 1 - y / Y) / 2, 0, 1.2); y += ml * q * q * (.35 + hash(i + 2) * .65) * s * s; }
      if (ws) x *= 1 - ws * (.5 + .5 * Math.cos(clamp(y / Y, -1, 1) * Math.PI)); if (rp) { const r = Math.hypot(x, y) / R, k = r > 1e-6 ? 1 + rp * Math.sin(r * 22) / Math.max(r, .15) : 1; x *= k; y *= k; }
      if (tp) x *= 1 - tp * (1 - y / Y) / 2; if (ln) x -= y * ln; if (wv) x += wv * Math.sin(y / Y * Math.PI * 1.5);
      if (e !== 1) { const r = Math.hypot(x, y) / R, k = r > 1e-6 ? r ** (e - 1) : 0; x *= Math.min(k, 60); y *= Math.min(k, 60); }
      if (rho) { const a = x / rho, q = rho - y; x = q * Math.sin(a); y = rho - q * Math.cos(a); }
      if (tw) { const a = tw * Math.min(Math.hypot(x, y) / R, 3), c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; } return [x, y];
    };
    cs = bendBy(dice(cs, Math.min(R / (7 + Math.abs(w.twist || 0) / 45 + Math.abs(w.bend || 0) / 60), ml ? X / n / 2.5 : Infinity, rp ? R / 20 : Infinity), breaks ? 450 : 1300), f); if (rho) { const q = bounds(cs); cs = move(cs, 0, -(q.y0 + q.y1) / 2); }
  }
  const room = k => Math.max(1, Math.min(k, Math.floor((breaks ? 900 : 3000) / cs.reduce((n, c) => n + c.n.length, 1)))); // never more dots than a slow PC can draw
  if (w.rings) { const k = room(Math.round(w.rings) + 1), o = cs; cs = Array.from({ length: k }, (_, i) => scale(o, 1 - i / k)).flat(); }
  if (w.copies) { const k = room(Math.round(w.copies) + 1), o = cs, P = flatten(o), all = P.flatMap(p => p.pts), st = Math.max(1, all.length / 30); let u = 1; // copies that would land exactly on each other are left out, or a hexagon would cancel itself
    while (u < k) { const t = spin([{ c: false, n: Array.from({ length: Math.min(30, all.length) }, (_, i) => { const q = all[Math.floor(i * st)]; return [q[0], q[1], q[0], q[1], q[0], q[1]]; }) }], 360 * u / k)[0].n; if (t.every(q => nearest(P, q).d < R * .006)) break; u++; } cs = Array.from({ length: u }, (_, i) => spin(o, 360 * i / k)).flat(); }
  const dots = cs.reduce((n, c) => n + c.n.length, 0); if (breaks && dots > 150) { const st = clamp(Math.round(1100 / dots), 2, 8); cs = flatten(cs, st).map(P => poly(P.c ? P.pts.slice(0, -1) : P.pts, P.c)).filter(c => c.n.length > 2); } // very busy curves are broken as tiny straight lines: many times quicker
  if (w.blocks) cs = blocks(cs, w.blocks, R); if (w.slices) cs = slices(cs, Math.round(w.slices), R); if (w.glitch) cs = glitch(cs, w.glitch, R); if (w.shatter) cs = shatter(cs, w.shatter, R);
  return move(cs, cx, cy);
}
export function goWild() { // two to four of them, at values that look good together
  const keys = Object.keys(WARPS).filter(k => k !== 'many'), w = { many: 6 + Math.floor(Math.random() * 50) }, n = 2 + Math.floor(Math.random() * 3), cap = { rings: 5, copies: 7, shatter: 90, twist: 400, bend: 220, puff: 120, spikes: 60, wobble: 60, rough: 60, soft: 80, glitch: 50, wave: 60, melt: 180, taper: 160, lean: 120, waist: 95, ripple: 90, slices: 8, blocks: 40 };
  while (Object.keys(w).length <= n) { const k = keys[Math.floor(Math.random() * keys.length)], d = WARPS[k], v = cap[k] * (.25 + Math.random() * .75) * (d.min < 0 && Math.random() < .4 ? -1 : 1); w[k] = Math.round(v) || 1; } return w;
}
