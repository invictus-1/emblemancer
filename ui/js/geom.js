// Geometry core. A shape is a list of contours: {c: closed?, n: [[x,y, inX,inY, outX,outY], ...]}
// Handles are absolute coordinates, so every affine transform treats points and handles the same.
let PK = null;
export async function initGeom() {
  const bin = await (await fetch('vendor/pathkit.wasm')).arrayBuffer();
  PK = await window.PathKitInit({ wasmBinary: bin });
}
export const TAU = Math.PI * 2;
export const rad = d => d * Math.PI / 180;
export const deg = r => r * 180 / Math.PI;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const normDeg = d => ((Math.round(d * 10) / 10) % 360 + 360) % 360;
export const node = (x, y) => [x, y, x, y, x, y];

// ---------- matrices [a,b,c,d,e,f] ----------
export const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
export const ap = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
export const trs = (x, y, r, s = 1) => { const c = Math.cos(rad(r)) * s, n = Math.sin(rad(r)) * s; return [c, n, -n, c, x, y]; };
export const xf = (cs, m) => cs.map(c => ({ c: c.c, n: c.n.map(n => [
  m[0] * n[0] + m[2] * n[1] + m[4], m[1] * n[0] + m[3] * n[1] + m[5],
  m[0] * n[2] + m[2] * n[3] + m[4], m[1] * n[2] + m[3] * n[3] + m[5],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]) }));
// Flips: 1 = left/right, 2 = up/down, 3 = both, 4 = diagonal ⤡ (top left ↔ bottom right), 8 = diagonal ⤢ (top right ↔ bottom left). c is a point on the mirror line.
export const flipMat = (b, c = [0, 0]) => b === 4 ? [0, -1, -1, 0, c[0] + c[1], c[0] + c[1]] : b === 8 ? [0, 1, 1, 0, c[0] - c[1], c[1] - c[0]] : [b & 1 ? -1 : 1, 0, 0, b & 2 ? -1 : 1, b & 1 ? 2 * c[0] : 0, b & 2 ? 2 * c[1] : 0];
export const flipTurn = (r, b) => b === 3 ? r : b === 4 ? 90 - r : b === 8 ? -90 - r : -r; // the angle of something after that flip
export const scale = (cs, sx, sy = sx) => xf(cs, [sx, 0, 0, sy, 0, 0]);
export const move = (cs, x, y) => xf(cs, [1, 0, 0, 1, x, y]);
export const spin = (cs, d) => xf(cs, trs(0, 0, d));

// ---------- segments ----------
export const segCount = c => c.c ? c.n.length : c.n.length - 1;
export const seg = (c, i) => { const a = c.n[i], b = c.n[(i + 1) % c.n.length]; return [a[0], a[1], a[4], a[5], b[2], b[3], b[0], b[1]]; };
export function straight(s) {
  const dx = s[6] - s[0], dy = s[7] - s[1], L = Math.hypot(dx, dy) || 1e-9;
  const d1 = Math.abs((s[2] - s[0]) * dy - (s[3] - s[1]) * dx) / L, d2 = Math.abs((s[4] - s[0]) * dy - (s[5] - s[1]) * dx) / L;
  return d1 + d2 < L * 0.004;
}
export function at(s, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * s[0] + b * s[2] + c * s[4] + d * s[6], a * s[1] + b * s[3] + c * s[5] + d * s[7]];
}
// Insert a node on segment i without changing how the shape looks.
export function splitNode(c, i, t) {
  const a = c.n[i], b = c.n[(i + 1) % c.n.length], s = seg(c, i);
  if (straight(s)) {
    a[4] = a[0]; a[5] = a[1]; b[2] = b[0]; b[3] = b[1];
    c.n.splice(i + 1, 0, node(lerp(s[0], s[6], t), lerp(s[1], s[7], t)));
    return i + 1;
  }
  const L = (x1, y1, x2, y2) => [lerp(x1, x2, t), lerp(y1, y2, t)];
  const p1 = L(s[0], s[1], s[2], s[3]), p2 = L(s[2], s[3], s[4], s[5]), p3 = L(s[4], s[5], s[6], s[7]);
  const q1 = L(...p1, ...p2), q2 = L(...p2, ...p3), m = L(...q1, ...q2);
  a[4] = p1[0]; a[5] = p1[1]; b[2] = p3[0]; b[3] = p3[1];
  c.n.splice(i + 1, 0, [m[0], m[1], q1[0], q1[1], q2[0], q2[1]]);
  return i + 1;
}

// ---------- output ----------
const flat = (a, b) => a[4] === a[0] && a[5] === a[1] && b[2] === b[0] && b[3] === b[1];
export function path2d(cs) {
  const p = new Path2D();
  for (const c of cs) {
    if (!c.n.length) continue;
    p.moveTo(c.n[0][0], c.n[0][1]);
    for (let i = 0, k = segCount(c); i < k; i++) {
      const a = c.n[i], b = c.n[(i + 1) % c.n.length];
      if (flat(a, b)) p.lineTo(b[0], b[1]); else p.bezierCurveTo(a[4], a[5], b[2], b[3], b[0], b[1]);
    }
    if (c.c) p.closePath();
  }
  return p;
}
export function svgPath(cs, f = 2) {
  const N = v => +v.toFixed(f); let s = '';
  for (const c of cs) {
    if (!c.n.length) continue;
    s += `M${N(c.n[0][0])} ${N(c.n[0][1])}`;
    for (let i = 0, k = segCount(c); i < k; i++) {
      const a = c.n[i], b = c.n[(i + 1) % c.n.length];
      if (flat(a, b)) s += `L${N(b[0])} ${N(b[1])}`;
      else s += `C${N(a[4])} ${N(a[5])} ${N(b[2])} ${N(b[3])} ${N(b[0])} ${N(b[1])}`;
    }
    if (c.c) s += 'Z';
  }
  return s;
}

// ---------- measuring ----------
export function bounds(cs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  for (const c of cs) {
    for (const n of c.n) add(n[0], n[1]);
    for (let i = 0, k = segCount(c); i < k; i++) {
      const s = seg(c, i);
      for (let ax = 0; ax < 2; ax++) {
        const p0 = s[ax], p1 = s[2 + ax], p2 = s[4 + ax], p3 = s[6 + ax], lo = Math.min(p0, p3), hi = Math.max(p0, p3);
        if (p1 >= lo && p1 <= hi && p2 >= lo && p2 <= hi) continue;
        const a = -p0 + 3 * p1 - 3 * p2 + p3, b = 2 * (p0 - 2 * p1 + p2), d = p1 - p0; let ts = [];
        if (Math.abs(a) < 1e-9) ts = [-d / b];
        else { const q = b * b - 4 * a * d; if (q >= 0) { const r = Math.sqrt(q); ts = [(-b + r) / (2 * a), (-b - r) / (2 * a)]; } }
        for (const t of ts) if (t > 0 && t < 1) add(...at(s, t));
      }
    }
  }
  return x0 === Infinity ? { x0: 0, y0: 0, x1: 0, y1: 0 } : { x0, y0, x1, y1 };
}
// Polylines that remember which segment (index, t) each point came from.
export function flatten(cs, step = 14) {
  return cs.map((c, ci) => {
    const pts = [];
    for (let i = 0, k = segCount(c); i < k; i++) {
      const s = seg(c, i);
      if (straight(s)) { pts.push([s[0], s[1], i, 0]); continue; }
      for (let j = 0; j < step; j++) { const q = at(s, j / step); pts.push([q[0], q[1], i, j / step]); }
    }
    if (c.n.length) { const e = c.c ? c.n[0] : c.n[c.n.length - 1]; pts.push([e[0], e[1], Math.max(0, segCount(c) - 1), 1]); }
    return { c: c.c, ci, pts };
  });
}
export function nearest(polys, p) {
  let best = { d: Infinity };
  for (const P of polys) for (let i = 0; i + 1 < P.pts.length; i++) {
    const a = P.pts[i], b = P.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (L2 < 1e-12) continue;
    const u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, 0, 1);
    const x = a[0] + dx * u, y = a[1] + dy * u, d = Math.hypot(p[0] - x, p[1] - y);
    if (d < best.d) {
      const L = Math.sqrt(L2), tb = b[2] === a[2] && b[3] > a[3] ? b[3] : 1;
      best = { d, x, y, tx: dx / L, ty: dy / L, ci: P.ci, si: a[2], t: lerp(a[3], tb, u), P, i, u };
    }
  }
  return best;
}
// Walk along a polyline by a signed length.
export function walk(P, i, u, by) {
  const n = P.pts.length - 1;
  let x = lerp(P.pts[i][0], P.pts[i + 1][0], u), y = lerp(P.pts[i][1], P.pts[i + 1][1], u), left = Math.abs(by), guard = n * 2;
  while (guard-- > 0) {
    const t = by > 0 ? P.pts[i + 1] : P.pts[i], d = Math.hypot(t[0] - x, t[1] - y);
    if (d >= left) return d < 1e-9 ? [x, y] : [lerp(x, t[0], left / d), lerp(y, t[1], left / d)];
    left -= d; x = t[0]; y = t[1];
    i += by > 0 ? 1 : -1;
    if (i < 0 || i >= n) { if (!P.c) return [x, y]; i = (i + n) % n; }
  }
  return [x, y];
}
export const polyLen = P => { let l = 0; for (let i = 0; i + 1 < P.pts.length; i++) l += dist(P.pts[i], P.pts[i + 1]); return l; };
export function inside(polys, p) { // even-odd
  let r = false;
  for (const P of polys) if (P.c) for (let i = 0; i + 1 < P.pts.length; i++) {
    const a = P.pts[i], b = P.pts[i + 1];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) r = !r;
  }
  return r;
}

// ---------- building blocks ----------
export const poly = (pts, c = true) => ({ c, n: pts.map(p => node(p[0], p[1])) });
export function roundPoly(pts, r, c = true) { // r: one radius, or one per corner
  const R = i => Array.isArray(r) ? r[i] : r, n = [], N = pts.length;
  pts.forEach((p, i) => {
    if (!(Math.abs(R(i)) > 1e-6) || (!c && (i === 0 || i === N - 1))) return n.push(node(p[0], p[1]));
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], la = dist(a, p) || 1e-9, lb = dist(b, p) || 1e-9;
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    if (R(i) < 0) { // below zero: a bite out of the corner
      const k = ua[0] * ub[0] + ua[1] * ub[1], th = Math.acos(clamp(k, -1, 1)), sn = Math.sin(th); if (th > 3.1 || sn < .02) return n.push(node(p[0], p[1]));
      const d = Math.min(-R(i), la / 2, lb / 2), h = 4 / 3 * Math.tan(th / 4) * d, ta = [(ub[0] - ua[0] * k) / sn, (ub[1] - ua[1] * k) / sn], tb = [(ua[0] - ub[0] * k) / sn, (ua[1] - ub[1] * k) / sn], A = [p[0] + ua[0] * d, p[1] + ua[1] * d], B = [p[0] + ub[0] * d, p[1] + ub[1] * d];
      return n.push([A[0], A[1], A[0], A[1], A[0] + ta[0] * h, A[1] + ta[1] * h], [B[0], B[1], B[0] + tb[0] * h, B[1] + tb[1] * h, B[0], B[1]]);
    }
    const half = Math.acos(clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1)) / 2;
    if (half > 1.56) return n.push(node(p[0], p[1]));
    const d = Math.min(R(i) / Math.tan(half), la / 2, lb / 2), rr = d * Math.tan(half), h = 4 / 3 * Math.tan((Math.PI - 2 * half) / 4) * rr;
    const A = [p[0] + ua[0] * d, p[1] + ua[1] * d], B = [p[0] + ub[0] * d, p[1] + ub[1] * d];
    n.push([A[0], A[1], A[0], A[1], A[0] - ua[0] * h, A[1] - ua[1] * h], [B[0], B[1], B[0] - ub[0] * h, B[1] - ub[1] * h, B[0], B[1]]);
  });
  return { c, n };
}
export function arcNodes(cx, cy, rx, ry, a0, a1) { // radians; an open run of nodes
  const k = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-6)), st = (a1 - a0) / k, h = 4 / 3 * Math.tan(st / 4), out = [];
  for (let i = 0; i <= k; i++) {
    const a = a0 + st * i, c = Math.cos(a), s = Math.sin(a), x = cx + rx * c, y = cy + ry * s, dx = -rx * s * h, dy = ry * c * h;
    out.push([x, y, i ? x - dx : x, i ? y - dy : y, i < k ? x + dx : x, i < k ? y + dy : y]);
  }
  return out;
}
export function ellipse(cx = 0, cy = 0, rx = 1, ry = rx) {
  const n = arcNodes(cx, cy, rx, ry, -Math.PI / 2, 1.5 * Math.PI), l = n.pop(); n[0][2] = l[2]; n[0][3] = l[3];
  return { c: true, n };
}
export function smooth(pts, c, k = 1) { // a soft curve through points; k = 0 straight, 1 curvy
  const N = pts.length;
  return { c, n: pts.map((p, i) => {
    if (N < 3 || k <= 0) return node(p[0], p[1]);
    const a = c ? pts[(i + N - 1) % N] : pts[i - 1], b = c ? pts[(i + 1) % N] : pts[i + 1];
    if (!a || !b) return node(p[0], p[1]);
    const la = dist(a, p), lb = dist(b, p), L = dist(a, b) || 1e-9, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, f = k * 0.38;
    return [p[0], p[1], p[0] - ux * la * f, p[1] - uy * la * f, p[0] + ux * lb * f, p[1] + uy * lb * f];
  }) };
}
export function fit(cs, w, h) {
  const b = bounds(cs), sx = w / (b.x1 - b.x0 || 1), sy = h / (b.y1 - b.y0 || 1);
  return xf(cs, [sx, 0, 0, sy, -(b.x0 + b.x1) / 2 * sx, -(b.y0 + b.y1) / 2 * sy]);
}
export function fitPts(pts, w, h) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return pts.map(p => [((p[0] - x0) / (x1 - x0 || 1) - .5) * w, ((p[1] - y0) / (y1 - y0 || 1) - .5) * h]);
}

// ---------- fuse / cut (Skia PathOps compiled to WASM) ----------
function toPK(cs, winding) {
  const cmds = [];
  for (const c of cs) {
    if (c.n.length < 2) continue;
    cmds.push([PK.MOVE_VERB, c.n[0][0], c.n[0][1]]);
    for (let i = 0, k = segCount(c); i < k; i++) {
      const s = seg(c, i);
      if (flat(c.n[i], c.n[(i + 1) % c.n.length])) cmds.push([PK.LINE_VERB, s[6], s[7]]);
      else cmds.push([PK.CUBIC_VERB, s[2], s[3], s[4], s[5], s[6], s[7]]);
    }
    if (c.c) cmds.push([PK.CLOSE_VERB]);
  }
  const p = PK.FromCmds(cmds);
  p.setFillType(winding ? PK.FillType.WINDING : PK.FillType.EVENODD);
  return p;
}
function fromPK(p) {
  const out = []; let c = null;
  for (const k of p.toCmds()) {
    const l = c && c.n[c.n.length - 1];
    switch (k[0]) {
      case 0: c = { c: false, n: [node(k[1], k[2])] }; out.push(c); break;
      case 1: c.n.push(node(k[1], k[2])); break;
      case 2: case 3:
        l[4] = l[0] + 2 / 3 * (k[1] - l[0]); l[5] = l[1] + 2 / 3 * (k[2] - l[1]);
        c.n.push([k[3], k[4], k[3] + 2 / 3 * (k[1] - k[3]), k[4] + 2 / 3 * (k[2] - k[4]), k[3], k[4]]); break;
      case 4: l[4] = k[1]; l[5] = k[2]; c.n.push([k[5], k[6], k[3], k[4], k[5], k[6]]); break;
      case 5: c.c = true; break;
    }
  }
  for (const q of out) if (q.c) { // tidy: doubled closing point, specks, points in the middle of straight runs
    const f = q.n[0], l = q.n[q.n.length - 1];
    if (q.n.length > 2 && dist(f, l) < 0.02) { f[2] = l[2] + f[0] - l[0]; f[3] = l[3] + f[1] - l[1]; q.n.pop(); }
    for (let i = q.n.length - 1; i > 0 && q.n.length > 3; i--) {
      const a = q.n[i - 1], b = q.n[i];
      if (dist(a, b) < 0.03) { a[4] = b[4] + a[0] - b[0]; a[5] = b[5] + a[1] - b[1]; q.n.splice(i, 1); }
    }
    for (let i = q.n.length - 1; i >= 0 && q.n.length > 3; i--) {
      const N = q.n.length, a = q.n[(i + N - 1) % N], m = q.n[i], b = q.n[(i + 1) % N];
      if (!flat(a, m) || !flat(m, b)) continue;
      const L = dist(a, b), off = Math.abs((m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0])) / (L || 1);
      if (off < 0.01 && dist(a, m) < L && dist(m, b) < L) q.n.splice(i, 1);
    }
  }
  return out.filter(q => q.n.length > 2 || (q.n.length === 2 && (!q.c || !straight(seg(q, 0)) || !straight(seg(q, 1)))));
}
// The solver likes numbers around 1000; scale everything there and back so tiny shapes keep detail.
function sized(list) {
  const b = bounds(list.flat()), big = Math.max(b.x1 - b.x0, b.y1 - b.y0) || 1;
  return big > 300 && big < 4000 ? 1 : 1000 / big;
}
// Outlines that cross themselves thousands of times (crazy sliders on top of each other) would keep the solver busy for minutes.
// Those are first turned into short straight lines, without specks nobody can see. The very worst are drawn once and traced. Every other outline keeps its exact curves.
const dots = cs => cs.reduce((n, c) => n + c.n.length, 0), WORST = 5000;
function crossings(cs) { // how often an outline crosses itself. Stops counting at WORST
  if (dots(cs) < 400) return 0; const l = []; for (const P of flatten(cs, 2)) for (let i = 0; i + 1 < P.pts.length; i++) { const a = P.pts[i], b = P.pts[i + 1]; l.push(a[0] < b[0] ? [a[0], a[1], b[0], b[1]] : [b[0], b[1], a[0], a[1]]); }
  l.sort((a, b) => a[0] - b[0]); const on = []; let hits = 0, work = 0;
  for (const s of l) {
    let k = 0; const dx = s[2] - s[0], dy = s[3] - s[1], lo = Math.min(s[1], s[3]), hi = Math.max(s[1], s[3]); work += on.length;
    for (const q of on) { if (q[2] <= s[0]) continue; on[k++] = q; if (Math.max(q[1], q[3]) <= lo || Math.min(q[1], q[3]) >= hi) continue; const ex = q[2] - q[0], ey = q[3] - q[1], d = dx * ey - dy * ex; if (!d) continue; const u = ((q[0] - s[0]) * ey - (q[1] - s[1]) * ex) / d, v = ((q[0] - s[0]) * dy - (q[1] - s[1]) * dx) / d; if (u > 1e-6 && u < 1 - 1e-6 && v > 1e-6 && v < 1 - 1e-6) hits++; }
    on.length = k; on.push(s); if (hits > WORST || work > 6e6) return WORST;
  } return hits;
}
function thinner(l, z, tol, most) { // l: lists of points. Leaves out what is too small to see, and a little more each round until few enough are left
  const size = p => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(s / 2); }; l = l.map(q => ({ ...q, a: q.c ? size(q.p) : Infinity }));
  for (let k = 0; k < 7; k++, tol *= 1.8) {
    l = l.filter(q => q.a > tol * tol * 8); for (const q of l) { if (!q.c) { q.p = thin(q.p, tol); continue; } const h = q.p.length >> 1; q.p = [...thin(q.p.slice(0, h + 1), tol).slice(0, -1), ...thin([...q.p.slice(h), q.p[0]], tol).slice(0, -1)]; }
    l = l.filter(q => !q.c || q.p.length > 2); if (l.reduce((n, q) => n + q.p.length, 0) <= most) break;
  } return l.map(q => poly(q.p, q.c));
}
const span = cs => { const b = bounds(cs); return Math.max(b.x1 - b.x0, b.y1 - b.y0) || 1; };
const light = (cs, most) => { const n = dots(cs), z = span(cs); return thinner(flatten(cs, n > 12000 ? 1 : n > 5000 ? 2 : 4).map(P => ({ c: P.c, p: P.c ? P.pts.slice(0, -1) : P.pts })), z, z / 4000, most); };
function retrace(cs, most = 6000, size = 1400, pen) { // pen: only the line around it, this wide. Draw it large, then walk along the edge of the ink. Always equally quick, and nothing crosses anything afterwards
  const b = bounds(cs), z = span(cs) + (pen || 0), k = size / z; if (pen) { b.x0 -= pen / 2; b.x1 += pen / 2; b.y0 -= pen / 2; b.y1 += pen / 2; } const W = Math.ceil((b.x1 - b.x0) * k) + 4, H = Math.ceil((b.y1 - b.y0) * k) + 4, c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(k, 0, 0, k, 2 - b.x0 * k, 2 - b.y0 * k); if (pen) { g.lineWidth = pen; g.lineJoin = 'round'; g.stroke(path2d(cs)); } else g.fill(path2d(cs.filter(q => q.c)), 'evenodd');
  const D = g.getImageData(0, 0, W, H).data, A = (x, y) => D[(y * W + x) * 4 + 3], next = new Int32Array(W * H * 2).fill(-1), starts = []; // every edge between two dots has a number: 2 * dot, + 1 when it goes down
  for (let y = 0; y + 1 < H; y++) for (let x = 0, l = 0; x + 1 < W; x++) {
    const i = y * W + x; if (!x) l = (A(0, y) > 127 ? 1 : 0) | (A(0, y + 1) > 127 ? 8 : 0); const r = (D[(i + 1) * 4 + 3] > 127 ? 2 : 0) | (D[(i + W + 1) * 4 + 3] > 127 ? 4 : 0), v = l | r; l = (r & 2 ? 1 : 0) | (r & 4 ? 8 : 0); if (!v || v === 15) continue;
    const T = i * 2, R = (i + 1) * 2 + 1, B = (i + W) * 2, L = i * 2 + 1, tl = v & 1, tr = v & 2, br = v & 4, bl = v & 8, go = (a, b) => { next[a] = b; starts.push(a); };
    if (v === 5) { go(L, T); go(R, B); } else if (v === 10) { go(T, R); go(B, L); } else go(!tl && tr ? T : !tr && br ? R : !br && bl ? B : L, tl && !tr ? T : tr && !br ? R : br && !bl ? B : L);
  }
  const at = e => { const i = e >> 1, x = i % W, y = (i - x) / W, d = e & 1, a = A(x, y), o = d ? A(x, y + 1) : A(x + 1, y), t = (127.5 - a) / (o - a); return [(x + (d ? 0 : t) + .5 - 2) / k + b.x0, (y + (d ? t : 0) + .5 - 2) / k + b.y0]; }, l = [];
  for (const s of starts) { if (next[s] < 0) continue; const p = []; let e = s; while (next[e] >= 0) { p.push(at(e)); const n = next[e]; next[e] = -1; e = n; } if (p.length > 3) l.push({ c: true, p }); }
  return thinner(l, z, .3 / k, most);
}
function easy(cs) { const n = crossings(cs); return n >= WORST ? retrace(cs) : n > 900 ? light(cs, 2000) : cs; }
const slim = cs => dots(cs) > 9000 ? light(cs, 6000) : cs;
export function tidy(cs, winding = true) {
  cs = easy(cs);
  const s = sized([cs]), p = toPK(s === 1 ? cs : scale(cs, s), winding); let r = null;
  try { r = p.simplify(); } catch { r = null; }
  const out = r ? fromPK(p) : null; p.delete();
  return out ? (s === 1 ? out : scale(out, 1 / s)) : cs;
}
export const area = c => { let s = 0; for (let i = 0, n = c.n.length; i < n; i++) { const q = seg(c, i), m = at(q, .5); s += q[0] * m[1] - m[0] * q[1] + m[0] * q[7] - q[6] * m[1]; } return s; };
// Many overlapping pieces, all turned the same way round, count as one solid. The solver then needs one step, not one per piece.
export const heap = list => list.map(c => area(c) < 0 ? { c: true, n: c.n.map(n => [n[0], n[1], n[4], n[5], n[2], n[3]]).reverse() } : c);
export function bool(a, b, op, piled) { // piled: b came from heap(). op: union | cut | overlap | punch. Returns null only if the solver gives up.
  if (!b.length) return op === 'overlap' ? [] : a;
  if (!a.length) return op === 'union' || op === 'punch' ? b : [];
  const A = bounds(a), B = bounds(b); if (A.x1 < B.x0 || B.x1 < A.x0 || A.y1 < B.y0 || B.y1 < A.y0) return op === 'overlap' ? [] : op === 'cut' ? a : a.concat(b); // nowhere near each other
  if (op === 'punch') { const x = bool(a, b, 'cut'), y = bool(b, a, 'cut'); return x && y ? x.concat(y) : null; } // clean separate outlines
  const a0 = a, b0 = b; a = easy(a); if (!piled) b = easy(b); const knot = a !== a0 || b !== b0, s = sized([a, b]), O = PK.PathOp, OP = { union: O.UNION, cut: O.DIFFERENCE, overlap: O.INTERSECT }[op];
  for (const j of [0, .0137, -.0311, .071]) { // a tiny nudge if the exact case confuses the solver
    const p = toPK(s === 1 ? a : scale(a, s)), q = toPK(xf(b, [s, 0, 0, s, j, j * .73]), piled); let r = null;
    try { r = p.op(q, OP); } catch { r = null; }
    const out = r ? fromPK(p) : null; p.delete(); q.delete();
    if (out) { const l = s === 1 ? out : scale(out, 1 / s); return knot ? slim(l) : l; }
  }
  return null;
}
export const union = (...l) => l.reduce((a, b) => bool(a, b, 'union') || a.concat(b));
export const cut = (a, b) => bool(a, b, 'cut') || a;
export const overlap = (a, b) => bool(a, b, 'overlap') || a;

// Turn a line into a solid shape. Round caps/joins are added as real circles so node counts stay small.
export function outline(cs, w, cap = 'round', join = 'round') {
  cs = easy(cs);
  if (dots(cs) > 800 && join === 'round' && cs.every(c => c.c)) return retrace(cs, 6000, 1400, w); const list = [], all = cs.length > 8 && join === 'round' && cs.every(c => c.c); // many closed contours go through the solver together
  for (const c of all ? [cs[0]] : cs) {
    if (c.n.length < 2 && !all) continue; const dots = [];
    const p = toPK(all ? cs : [c]), CAP = PK.StrokeCap, J = PK.StrokeJoin, many = all || c.n.length > 40; // with many corners the solver makes its own round ones: much quicker
    let body = [], ok = false; try { ok = p.stroke({ width: w, cap: cap === 'square' ? CAP.SQUARE : many && cap === 'round' ? CAP.ROUND : CAP.BUTT, join: join === 'miter' ? J.MITER : many && join === 'round' ? J.ROUND : J.BEVEL, miter_limit: 8 });
      if (ok) { p.setFillType(PK.FillType.WINDING); p.simplify(); body = fromPK(p); }
    } catch { body = []; } finally { p.delete(); }
    if (!many) c.n.forEach((n, i) => {
      const end = !c.c && (i === 0 || i === c.n.length - 1);
      if (end ? cap !== 'round' : join !== 'round') return;
      if (!end) { // smooth joins need no circle
        const a = [n[0] - n[2], n[1] - n[3]], b = [n[4] - n[0], n[5] - n[1]], la = Math.hypot(...a), lb = Math.hypot(...b);
        if (la > .01 && lb > .01 && (a[0] * b[0] + a[1] * b[1]) / la / lb > .995) return;
      }
      dots.push(ellipse(n[0], n[1], w / 2));
    });
    if (dots.length) body = body.length ? bool(body, heap(dots), 'union', true) || dots.reduce((a, d) => union(a, [d]), body) : tidy(heap(dots), true);
    list.push(body);
  }
  while (list.length > 1) list.push(union(list.shift(), list.shift())); // small ones first, so long text stays quick
  return list[0] || [];
}
export function fromSVG(d, evenodd) {
  const p = PK.FromSVGString(d); if (!p) return [];
  const cs = fromPK(p); p.delete();
  return evenodd || !cs.some(c => c.c) ? cs : tidy(cs, true);
}

// ---------- freehand & pieces ----------
export function thin(pts, tol) { // Ramer-Douglas-Peucker
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length), st = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
  while (st.length) {
    const [a, b] = st.pop(), A = pts[a], B = pts[b], L = dist(A, B); let m = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = L < 1e-6 ? dist(pts[i], A) : Math.abs((pts[i][0] - A[0]) * (B[1] - A[1]) - (pts[i][1] - A[1]) * (B[0] - A[0])) / L;
      if (d > m) { m = d; mi = i; }
    }
    if (m > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
export function islands(cs) { // separate pieces, each keeping its own holes
  const ps = cs.map(c => flatten([c], 8)), bs = cs.map(c => bounds([c])), fs = cs.map(c => at(seg(c, 0), .37)), within = (j, p) => { const b = bs[j]; return p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1 && inside(ps[j], p); };
  const depth = cs.map((c, i) => { let k = 0; for (let j = 0; j < cs.length; j++) if (j !== i && within(j, fs[i])) k++; return k; });
  const out = []; cs.forEach((c, i) => { if (depth[i] % 2 === 0) out.push({ i, d: depth[i], cs: [c] }); });
  cs.forEach((c, i) => { if (depth[i] % 2) out.find(o => o.d === depth[i] - 1 && within(o.i, fs[i]))?.cs.push(c); });
  return out.map(o => o.cs);
}
