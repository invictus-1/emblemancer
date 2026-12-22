// Works out how copies of one outline fit next to each other: squares in rows, hexagons like honeycomb, triangles up and down.
// Outlines that cannot fill a page leave gaps. Everything here is measured from the middle of the shape.
const N = 160;

function profile(lists) { // for every thin column: where the outline starts and ends
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const l of lists) for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 || 1, top = new Float64Array(N).fill(Infinity), bot = new Float64Array(N).fill(-Infinity);
  for (const l of lists) for (let i = 0; i + 1 < l.length; i++) {
    let [a, b] = [l[i], l[i + 1]]; if (a[0] > b[0]) [a, b] = [b, a];
    const from = Math.max(0, Math.ceil((a[0] - x0) / w * N - .5)), to = Math.min(N - 1, Math.floor((b[0] - x0) / w * N - .5));
    for (let k = from; k <= to; k++) { const x = x0 + (k + .5) / N * w, u = b[0] - a[0] > 1e-9 ? (x - a[0]) / (b[0] - a[0]) : 0, y = a[1] + (b[1] - a[1]) * u; if (y < top[k]) top[k] = y; if (y > bot[k]) bot[k] = y; }
  }
  return { x0, x1, y0, y1, w, h: y1 - y0 || 1, top, bot };
}
const flipXY = lists => lists.map(l => l.map(p => [p[1], p[0]]));
const thick = p => { let m = 0; for (let k = 0; k < N; k++) m = Math.max(m, p.bot[k] - p.top[k]); return m > p.h * .985 ? p.h : m; };

function below(p, dx) { // how far down a copy has to go, when it also moves dx sideways, before it no longer overlaps
  if (Math.abs(dx) >= p.w - 1e-6) return -Infinity; const s = dx / p.w * N, whole = Math.abs(s - Math.round(s)) < 1e-6; let m = -Infinity;
  for (let k = 0; k < N; k++) {
    const u = k - s; if (u < 0 || u > N - 1) continue; const i = whole ? Math.round(u) : Math.floor(u), f = whole ? 0 : u - i, t = f ? p.top[i] * (1 - f) + p.top[i + 1] * f : p.top[i], d = p.bot[k] - t; if (isFinite(d) && d > m) m = d;
  } return m;
}
function rows(lists) { // the tightest rows, but plain ones win when it hardly matters
  const p = profile(lists), ax = thick(profile(flipXY(lists))), reach = Math.ceil(p.w / ax) + 1;
  const drop = dx => { let d = p.h * .02; for (let m = 1; m <= 4; m++) for (let j = -reach * m; j <= reach * m; j++) d = Math.max(d, below(p, m * dx + j * ax) / m); return Math.abs(d - p.h) < p.h * .015 ? p.h : d; };
  let dx = 0, dy = drop(0); const half = drop(ax / 2); if (half < dy * .97) { dx = ax / 2; dy = half; }
  let bx = 0, by = Infinity; for (let i = 1; i < 32; i++) { const d = drop(ax * i / 32); if (d < by) { by = d; bx = ax * i / 32; } }
  for (let s = ax / 64; s > ax / 5000; s /= 2) for (const x of [bx - s, bx + s]) { const d = drop(x); if (d < by) { by = d; bx = x; } }
  if (by < dy * .95) { dx = bx; dy = by; } return { a: [ax, 0], b: [dx, dy], size: ax * dy };
}
function best(lists) {
  const p = rows(lists), q = rows(flipXY(lists)); return q.size < p.size * .97 ? { a: [q.b[1], q.b[0]], b: [0, q.a[0]], size: q.size } : p;
}
const area = lists => lists.reduce((s, l) => { let a = 0; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length]; a += p[0] * q[1] - q[0] * p[1]; } return s + Math.abs(a / 2); }, 0);

// lists: outlines as lists of points. Gives two steps, a and b. turned: where an upside-down copy fits in between, if that fills the page.
export function lattice(lists) {
  const one = best(lists), full = area(lists); if (full / one.size > .95 || lists.length > 1) return { ...one, turned: null };
  const back = lists.map(l => l.map(p => [-p[0], -p[1]])), a = profile(flipXY(lists)), b = profile(flipXY(back)); let px = 0; for (let k = 0; k < N; k++) if (isFinite(a.bot[k]) && isFinite(b.top[k])) px = Math.max(px, a.bot[k] - b.top[k]);
  const two = best([...lists, ...back.map(l => l.map(p => [p[0] + px, p[1]]))]); return 2 * full / two.size > .97 ? { ...two, turned: [px, 0] } : { ...one, turned: null };
}
// The cell closest to a place. Both are measured from the first cell.
export function nearestCell(L, p) {
  const d = L.a[0] * L.b[1] - L.a[1] * L.b[0]; let out = null, bd = Infinity;
  for (const o of L.turned ? [null, L.turned] : [null]) {
    const x = p[0] - (o ? o[0] : 0), y = p[1] - (o ? o[1] : 0), i = Math.round((x * L.b[1] - y * L.b[0]) / d), j = Math.round((y * L.a[0] - x * L.a[1]) / d);
    for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) { const q = [u * L.a[0] + v * L.b[0] + (o ? o[0] : 0), u * L.a[1] + v * L.b[1] + (o ? o[1] : 0)], e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < bd - 1e-9) { bd = e; out = { p: q, turned: !!o }; } }
  } return out;
}
// Every cell whose middle lies within a box, the closest ones first and never more than most.
export function cells(L, box, most) {
  const d = L.a[0] * L.b[1] - L.a[1] * L.b[0], I = (x, y) => (x * L.b[1] - y * L.b[0]) / d, J = (x, y) => (y * L.a[0] - x * L.a[1]) / d, C = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]], out = [];
  const i = C.map(c => I(...c)), j = C.map(c => J(...c)), lim = Math.ceil(Math.sqrt(most) * 1.5), r = (l, k) => [Math.max(-lim, Math.floor(Math.min(...l)) - k), Math.min(lim, Math.ceil(Math.max(...l)) + k)], [i0, i1] = r(i, 1), [j0, j1] = r(j, 1);
  for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) for (const o of L.turned ? [null, L.turned] : [null]) { const x = u * L.a[0] + v * L.b[0] + (o ? o[0] : 0), y = u * L.a[1] + v * L.b[1] + (o ? o[1] : 0); if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) out.push({ p: [x, y], turned: !!o }); }
  return out.length > most ? out.sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p)).slice(0, most) : out;
}
