// Every shape is a small function: sliders in, contours out, centred on 0,0 inside a w × h box.
// To add a shape, add one entry to SHAPES. Its sliders and menu picture appear by themselves.
import { TAU, rad, clamp, lerp, dist, node, poly, roundPoly, arcNodes, ellipse, smooth, fit, fitPts, scale, xf, move, spin, union, cut, overlap, tidy, bounds, bool, heap } from './geom.js';

const PI = Math.PI, up = -PI / 2;
const polar = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
const s = (label, min, max, def, unit = '', step = 1) => ({ label, min, max, def, unit, step });
const pct = (label, def, min = 0, max = 100) => s(label, min, max, def, '%');
const rnd = (w, h, v) => Math.min(w, h) / 2 * v / 100;
const joinAll = (r, l, most = 16) => l.length > most ? bool(r, heap(l.flat()), 'union', true) || l.reduce((a, b) => union(a, b), r) : l.reduce((a, b) => union(a, b), r); // a lot of pieces go in with one step, so big numbers stay quick
const closed = n => ({ c: true, n });
const mirror = cs => scale(cs, -1, 1);
const put = (c, x, y, d) => xf([c], [Math.cos(rad(d)), Math.sin(rad(d)), -Math.sin(rad(d)), Math.cos(rad(d)), x, y])[0];
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// Points with a third value of 1 are smooth, the rest are corners.
function blob(pts) {
  const all = smooth(pts, true, 1).n;
  return closed(pts.map((p, i) => p[2] ? all[i] : node(p[0], p[1])));
}
// Path builder: [x,y] is a straight edge to that point, [x1,y1,x2,y2,x,y] is a curve.
function curve(...a) {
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
function ribbon(pts, half) {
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
const bar = (a, b, t) => { const l = dist(a, b), nx = -(b[1] - a[1]) / l * t / 2, ny = (b[0] - a[0]) / l * t / 2; return poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]); };
const leafAt = (len, wid) => curve([0, 0], [wid, -len * .3, wid * .7, -len * .75, 0, -len], [-wid * .7, -len * .75, -wid, -len * .3, 0, 0]);

export const SHAPES = {
  square: { name: 'Square', cat: 'Basic shapes', p: { round: pct('Round corners', 0), slant: pct('Slant', 0, -80, 80) },
    f(w, h, p) {
      const k = p.slant / 200 * w, a = Math.abs(k), W = w / 2, H = h / 2;
      return [roundPoly([[-W + a + k, -H], [W - a + k, -H], [W - a - k, H], [-W + a - k, H]], rnd(w, h, p.round))];
    } },
  circle: { name: 'Circle', cat: 'Basic shapes', p: { slice: pct('How much circle', 100, 5), hole: pct('Hole', 0, 0, 95) },
    f(w, h, p) {
      const q = p.hole / 100, X = w / 2, Y = h / 2;
      if (p.slice >= 100) return q ? [ellipse(0, 0, X, Y), ellipse(0, 0, X * q, Y * q)] : [ellipse(0, 0, X, Y)];
      const a = PI * p.slice / 100, o = arcNodes(0, 0, X, Y, up - a, up + a);
      return [closed(o.concat(q ? arcNodes(0, 0, X * q, Y * q, up + a, up - a) : [node(0, 0)]))];
    } },
  triangle: { name: 'Triangle', cat: 'Basic shapes', p: { round: pct('Round corners', 0), lean: pct('Lean', 0, -100, 100) },
    f: (w, h, p) => [roundPoly([[w / 2 * p.lean / 100, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], rnd(w, h, p.round * .6))] },
  polygon: { name: 'Polygon', cat: 'Basic shapes', p: { sides: s('Sides', 3, 16, 6), round: pct('Round corners', 0) },
    f: (w, h, p) => [roundPoly(fitPts(range(p.sides, i => polar(up + TAU * i / p.sides, 1)), w, h), rnd(w, h, p.round))] },
  diamond: { name: 'Diamond', cat: 'Basic shapes', p: { round: pct('Round corners', 0), mid: pct('Widest point', 0, -80, 80), pinch: pct('Pinch', 0, 0, 90) },
    f(w, h, p) {
      const W = w / 2, H = h / 2, y = H * p.mid / 100, k = p.pinch / 100;
      if (!k) return [roundPoly([[0, -H], [W, y], [0, H], [-W, y]], rnd(w, h, p.round * .6))];
      const q = (x1, y1, x2, y2) => { const mx = lerp((x1 + x2) / 2, 0, k), my = lerp((y1 + y2) / 2, y, k); return [lerp(x1, mx, .7), lerp(y1, my, .7), lerp(x2, mx, .7), lerp(y2, my, .7), x2, y2]; };
      return [curve([0, -H], q(0, -H, W, y), q(W, y, 0, H), q(0, H, -W, y), q(-W, y, 0, -H))];
    } },
  star: { name: 'Star', cat: 'Basic shapes', p: { points: s('Points', 3, 32, 5), depth: pct('Point depth', 55, 5, 95), round: pct('Round corners', 0), twist: pct('Twist', 0, -90, 90) },
    f(w, h, p) {
      const st = PI / p.points;
      return [roundPoly(fitPts(range(p.points * 2, i => polar(up + st * i + (i % 2 ? st * p.twist / 100 : 0), i % 2 ? 1 - p.depth / 100 : 1)), w, h), rnd(w, h, p.round * .3))];
    } },
  heart: { name: 'Heart', cat: 'Basic shapes', p: { dip: pct('Top dip', 45), plump: pct('Plumpness', 50) },
    f(w, h, p) {
      const d = -1 + p.dip / 100 * .9, k = p.plump / 100, m = lerp(d, -1, .6), x = .2 + k * .4, y = .05 + k * .2;
      return fit([curve([0, d], [.05, m, .22, -1, .5, -1], [.8, -1, 1, -.75, 1, -.4], [1, y, x, .6, 0, 1], [-x, .6, -1, y, -1, -.4], [-1, -.75, -.8, -1, -.5, -1], [-.22, -1, -.05, m, 0, d])], w, h);
    } },
  arrow: { name: 'Arrow', cat: 'Basic shapes', ar: 1.5, p: { head: pct('Head length', 45, 10), shaft: pct('Shaft thickness', 40, 5), barb: pct('Barbs', 0, -40, 60), notch: pct('Tail notch', 0, 0, 60), round: pct('Round corners', 0) },
    f(w, h, p) {
      const x = w / 2 - w * p.head / 100, t = h / 2 * p.shaft / 100, b = Math.min(w * p.barb / 100 * .3, x + w / 2);
      const q = [[-w / 2, -t], [x, -t], [x - b, -h / 2], [w / 2, 0], [x - b, h / 2], [x, t], [-w / 2, t]];
      if (p.notch) q.push([-w / 2 + w * p.notch / 200, 0]);
      return [roundPoly(q, rnd(w, h, p.round * .4))];
    } },
  cross: { name: 'Cross', cat: 'Basic shapes', p: { thick: pct('Thickness', 30, 5, 90), bar: pct('Bar height', 0, -80, 80), flare: pct('Flared ends', 0), round: pct('Round corners', 0) },
    f(w, h, p) {
      const W = w / 2, H = h / 2, t = Math.min(W, H) * p.thick / 100, y = clamp(H * p.bar / 100, -H + t, H - t);
      const e = Math.min(W * Math.max(1, p.flare / 100), t * (1 + p.flare / 100 * 1.6)), v = p.flare > 100 ? e : Math.min(e, H - y, H + y);
      return [roundPoly([[-t, y - t], [-e, -H], [e, -H], [t, y - t], [W, y - v], [W, y + v], [t, y + t], [e, H], [-e, H], [-t, y + t], [-W, y + v], [-W, y - v]], rnd(w, h, p.round * .35))];
    } },
  drop: { name: 'Drop', cat: 'Basic shapes', ar: .72, p: { sharp: pct('Sharpness', 60), lean: pct('Lean', 0, -100, 100) },
    f(w, h, p) {
      const k = p.sharp / 100, l = p.lean / 100 * .8, a = lerp(-1.4, -.7, k), b = lerp(-.6, -.1, k * .6);
      return fit([curve([l, -1.4], [l * .6, a, 1, b, 1, .4], [1, .952, .552, 1.4, 0, 1.4], [-.552, 1.4, -1, .952, -1, .4], [-1, b, l * .6, a, l, -1.4])], w, h);
    } },
  chevron: { name: 'Chevrons', cat: 'Basic shapes', p: { count: s('How many', 1, 8, 2), thick: pct('Thickness', 60, 10, 95), point: pct('Point', 45, 0, 90) },
    f(w, h, p) {
      const pt = h * p.point / 100 * .7, st = (h - pt) / (p.count - 1 + p.thick / 100), t = st * p.thick / 100;
      return range(p.count, i => { const y = -h / 2 + pt + i * st; return poly([[0, y - pt], [w / 2, y], [w / 2, y + t], [0, y - pt + t], [-w / 2, y + t], [-w / 2, y]]); });
    } },
  cloud: { name: 'Cloud', cat: 'Basic shapes', ar: 1.5, p: { bumps: s('Bumps', 5, 14, 8), puff: pct('Puffiness', 60, 20) },
    f(w, h, p) {
      let r = [ellipse(0, 0, 1, .8)];
      for (let i = 0; i < p.bumps; i++) { const a = TAU * i / p.bumps + .2; r = union(r, [ellipse(Math.cos(a) * .95, Math.sin(a) * .7, (.24 + .08 * ((i * 7) % 3)) * (.6 + p.puff / 100))]); }
      return fit(r, w, h);
    } },

  shield: { name: 'Shield', cat: 'Emblem shapes', ar: .85, p: { top: pct('Top curve', 0, -100, 100), point: pct('Bottom point', 70), waist: pct('Waist', 0, -60, 60), horn: pct('Corner spikes', 0) },
    f(w, h, p) {
      const t = p.top / 100 * .35, k = p.point / 100, v = p.waist / 100 * .5, z = p.horn / 100 * .35, y = -.85;
      const ax = lerp(.9, .94, k), ay = lerp(.5, .2, k), bx = lerp(.8, .78, k), by = lerp(.9, .62, k), cx = lerp(.55, .3, k), cy = lerp(1, .84, k);
      return fit([curve([-1, y - z], [-.6, y + z * .6, -.35, y - t, 0, y - t], [.35, y - t, .6, y + z * .6, 1, y - z], [1 - v, -.4, 1 - v, -.1, ax, ay], [bx, by, cx, cy, 0, 1], [-cx, cy, -bx, by, -ax, ay], [-1 + v, -.1, -1 + v, -.4, -1, y - z])], w, h);
    } },
  moon: { name: 'Moon', cat: 'Emblem shapes', p: { phase: pct('Moon phase', 30, 4), wrap: pct('Horns wrap around', 40, 0, 85) },
    f(w, h, p) {
      if (p.phase >= 99) return [ellipse(0, 0, w / 2, h / 2)];
      const a = PI / 2 + p.wrap / 100 * PI / 2, m = Math.cos(PI * p.phase / 100), ex = Math.cos(a), ey = Math.sin(a), o = arcNodes(0, 0, 1, 1, -a, a); let q = [];
      if (Math.abs(m - ex) > .01) { // inner edge: the circle through both horn tips and the middle point
        const cx = (m * m - ex * ex - ey * ey) / (2 * (m - ex)), r = Math.abs(m - cx), b = Math.atan2(ey, ex - cx);
        q = m > cx ? arcNodes(cx, 0, r, r, b, -b) : arcNodes(cx, 0, r, r, b, TAU - b);
        const A = o[o.length - 1], B = q[q.length - 1]; A[4] = q[0][4]; A[5] = q[0][5]; o[0][2] = B[2]; o[0][3] = B[3]; q = q.slice(1, -1);
      }
      return scale([closed(o.concat(q))], w / 2, h / 2);
    } },
  vortex: { name: 'Vortex', cat: 'Emblem shapes', p: { blades: s('Blades', 2, 16, 5), twist: s('Twist', -360, 360, 140, '°'), thick: pct('Blade thickness', 55, 10), core: pct('Middle size', 18, 0, 60), hole: pct('Hole', 0, 0, 50) },
    f(w, h, p) {
      const n = p.blades, tw = rad(p.twist), wd = TAU / n * p.thick / 100, g = Math.sign(p.twist) || 1, N = Math.max(7, Math.ceil(Math.abs(p.twist) / 40)), A = [], B = [];
      for (let i = 0; i <= N; i++) {
        const q = lerp(.04, 1, i / N), a = tw * q, sm = i > 0 && i < N ? 1 : 0;
        A.push([...polar(a, q), sm]); if (i < N) B.unshift([...polar(a - g * wd * (1 - Math.pow(q, 2.2)), q), sm]);
      }
      const blade = [blob(A.concat(B))]; let r = p.core ? [ellipse(0, 0, p.core / 100)] : [];
      r = joinAll(r, range(n, i => spin(blade, 360 * i / n)));
      return scale(p.hole ? cut(r, [ellipse(0, 0, p.hole / 100)]) : r, w / 2, h / 2);
    } },
  spiral: { name: 'Spiral', cat: 'Emblem shapes', p: { turns: s('Turns', 1, 8, 3, '', .25), thick: pct('Thickness', 50, 5, 95), taper: pct('Thin in the middle', 60) },
    f(w, h, p) {
      const N = Math.ceil(p.turns * 10), t = p.thick / 200 / (p.turns + .5);
      return scale([ribbon(range(N + 1, i => polar(TAU * p.turns * i / N, lerp(.02, 1 - t, i / N))), q => t * lerp(1 - p.taper / 100, 1, q))], w / 2, h / 2);
    } },
  gear: { name: 'Gear', cat: 'Emblem shapes', p: { teeth: s('Teeth', 4, 32, 10), depth: pct('Tooth length', 20, 5, 50), width: pct('Tooth width', 50, 15, 80), taper: pct('Pointy teeth', 25), hole: pct('Hole', 35, 0, 85) },
    f(w, h, p) {
      const st = TAU / p.teeth, r = 1 - p.depth / 100, a = st * p.width / 200, b = a * (1 - p.taper / 100), N = [];
      for (let i = 0; i < p.teeth; i++) { const c = up + st * i; N.push(node(...polar(c - b, 1))); if (b > .001) N.push(node(...polar(c + b, 1))); N.push(...arcNodes(0, 0, r, r, c + a, c + st - a)); }
      const o = [closed(N)]; if (p.hole) o.push(ellipse(0, 0, r * p.hole / 100));
      return scale(o, w / 2, h / 2);
    } },
  sun: { name: 'Sun', cat: 'Emblem shapes', p: { rays: s('Rays', 3, 40, 12), len: pct('Ray length', 40, 5, 80), width: pct('Ray width', 70, 10), gap: pct('Gap', 8, 0, 40), curl: pct('Curl', 0, -100, 100), hole: pct('Hole', 0, 0, 95) },
    f(w, h, p) {
      const n = p.rays, r0 = 1 - p.len / 100, st = TAU / n, a = st * p.width / 200, rd = Math.max(.02, r0 * (1 - p.gap / 70)), c = p.curl / 100 * st * 1.2, m = lerp(r0, 1, .4), e = lerp(r0, 1, .75);
      const ray = curve(polar(-a, r0), [...polar(-a * .6, m), ...polar(c * .6 - a * .25, e), ...polar(c, 1)], [...polar(c * .6 + a * .25, e), ...polar(a * .6, m), ...polar(a, r0)]);
      const R = range(n, i => spin([ray], -90 + 360 * i / n)[0]);
      let o = p.gap ? [ellipse(0, 0, rd), ...R] : union([ellipse(0, 0, r0 * 1.02)], R);
      if (p.hole) o = cut(o, [ellipse(0, 0, rd * p.hole / 100)]);
      return scale(o, w / 2, h / 2);
    } },
  eye: { name: 'Eye', cat: 'Emblem shapes', ar: 1.7, p: { open: pct('How open', 75, 10), iris: pct('Iris size', 90, 20, 130), pupil: pct('Pupil size', 75, 0, 95), slit: pct('Slit (cat eye)', 70), tilt: pct('Corner tilt', 0, -60, 60) },
    f(w, h, p) {
      const o = p.open / 100, t = p.tilt / 100 * .5, R = h / 2 * o * p.iris / 100 * .95, q = R * p.pupil / 100;
      const lid = scale([curve([-1, t], [-.5, -o, .5, -o, 1, -t], [.5, o, -.5, o, -1, t])], w / 2, h / 2 * 1.33), r = cut(lid, [ellipse(0, 0, R)]);
      return q ? r.concat(overlap([ellipse(0, 0, q * lerp(1, .22, p.slit / 100), q)], lid)) : r;
    } },
  skull: { name: 'Skull', cat: 'Emblem shapes', ar: .9, p: { eyes: pct('Eye size', 85, 30, 130), angry: pct('Angry eyes', 40), jaw: pct('Jaw width', 62, 40), long: pct('Jaw length', 55, 20), teeth: s('Teeth', 0, 8, 4) },
    f(w, h, p) {
      const j = p.jaw / 100, L = .55 + p.long / 100 * .6, e = p.eyes / 100, n = p.angry / 100;
      let r = union([curve([0, -1.05], [.62, -1.05, 1, -.65, 1, -.12], [1, .2, .9, .34, .72, .46], [.3, .62, -.3, .62, -.72, .46], [-.9, .34, -1, .2, -1, -.12], [-1, -.65, -.62, -1.05, 0, -1.05])], [roundPoly([[-j, .3], [j, .3], [j * .86, L], [-j * .86, L]], [0, 0, .12, .12])]);
      const E = xf([curve([.14, -.02 + n * .1], [.2, -.3 + n * .12, .48, -.4 - n * .16, .64, -.28 - n * .14], [.82, -.12, .74, .22, .5, .26], [.28, .3, .1, .2, .14, -.02 + n * .1])], [e, 0, 0, e, .45 - .45 * e, -.02 + .02 * e]);
      r = cut(cut(r, E), mirror(E)); r = cut(r, [poly([[0, .18], [.11, .42], [0, .37], [-.11, .42]])]);
      for (let i = 1; i < p.teeth; i++) { const x = lerp(-j * .8, j * .8, i / p.teeth); r = cut(r, [roundPoly([[x - .028, L - .34], [x + .028, L - .34], [x + .028, L + .1], [x - .028, L + .1]], [.028, .028, 0, 0])]); }
      return fit(r, w, h);
    } },
  wing: { name: 'Wing', cat: 'Emblem shapes', ar: 1.2, p: { feathers: s('Feathers', 2, 12, 6), spread: s('Spread', 20, 140, 75, '°'), width: pct('Feather width', 80, 30, 130), sharp: pct('Sharp tips', 50) },
    f(w, h, p) {
      const n = p.feathers, wd = p.width / 100 * .3, b = lerp(.5, .02, p.sharp / 100); let r = [ellipse(.12, .25, .3, .42)];
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1), l = lerp(2, .75, Math.pow(t, .8));
        const f = curve([0, -wd * .7], [l * .4, -wd * 1.3, l * .8, -wd * .9, l, -b * wd], [l * 1.02, 0, l * .98, b * wd * .6, l * .96, b * wd], [l * .7, wd * .9, l * .3, wd, 0, wd * .7], [-wd * .5, wd * .3, -wd * .5, -wd * .3, 0, -wd * .7]);
        r = union(r, [put(f, lerp(0, .25, t), t * .55, -52 + p.spread * t)]);
      }
      return fit(r, w, h);
    } },
  horns: { name: 'Horns', cat: 'Emblem shapes', ar: 1.8, p: { curve: s('Curl', 10, 250, 110, '°'), thick: pct('Thickness', 55, 10), gap: pct('Space between', 35) },
    f(w, h, p) {
      const N = Math.max(9, Math.ceil(Math.abs(p.curve) / 25)), st = 1.6 / N, pts = [], t = p.thick / 100 * .34; let x = .15 + p.gap / 100 * .6, y = 0, a = rad(12);
      for (let i = 0; i <= N; i++) { pts.push([x, y]); x += Math.cos(a) * st; y += Math.sin(a) * st; a -= rad(p.curve) / N; }
      const H = [ribbon(pts, q => t * Math.pow(1 - q, .75))]; return fit(H.concat(mirror(H)), w, h);
    } },
  crown: { name: 'Crown', cat: 'Emblem shapes', ar: 1.35, p: { spikes: s('Spikes', 2, 11, 5), depth: pct('Spike length', 55, 10, 90), flare: pct('Flare', 15, -40, 60), balls: pct('Jewel size', 45), band: pct('Band gap', 8, 0, 30) },
    f(w, h, p) {
      const n = p.spikes, f = 1 - p.flare / 200, d = 1.4 * p.depth / 100, by = 1.08, g = p.band / 100, X = i => lerp(-1, 1, i / (n - 1)), q = [[f, by], [-f, by]];
      for (let i = 0; i < n; i++) { q.push([X(i), Math.abs(X(i)) * .18]); if (i < n - 1) q.push([X(i) + 1 / (n - 1), Math.min(d + .1, by - .1)]); }
      const band = [poly([[-f, by + g], [f, by + g], [f, 1.4 + g], [-f, 1.4 + g]])]; let r = g ? [poly(q), ...band] : union([poly(q)], band);
      if (p.balls) r = joinAll(r, range(n, i => [ellipse(X(i), Math.abs(X(i)) * .18, p.balls / 100 * .2)]), 11);
      return fit(r, w, h);
    } },
  flame: { name: 'Flame', cat: 'Emblem shapes', ar: .8, p: { sway: pct('Sway', 30, -100, 100), tongues: pct('Side flames', 60), core: pct('Inner flame', 45, 0, 90) },
    f(w, h, p) {
      const k = p.sway / 100 * .4, t = p.tongues / 100, c = p.core / 100;
      const o = [curve([k, -1.3], [k * .4 + .1, -.75, .5, -.6, .48, -.22], [.56, -.36, .62, -.5 * t - .2, .6, -.3 - .5 * t], [.95, -.1, 1, .25, .86, .56], [.68, .95, .35, 1.1, 0, 1.1], [-.4, 1.1, -.76, .92, -.88, .5], [-.98, .1, -.8, -.12, -.72, -.2 - .45 * t], [-.66, -.2, -.6, -.06, -.46, 0], [-.5, -.5, k - .3, -.7, k, -1.3])];
      if (c) o.push(...xf([curve([k * .5, -.8], [.1, -.3, .6, 0, .6, .5], [.6, .85, .3, 1.1, 0, 1.1], [-.3, 1.1, -.6, .85, -.6, .5], [-.6, .05, -.2, -.2, k * .5, -.8])], [c, 0, 0, c, 0, .92 - 1.1 * c]));
      return fit(o, w, h);
    } },
  sword: { name: 'Sword', cat: 'Emblem shapes', ar: .36, p: { blade: pct('Blade width', 40, 10), guard: pct('Guard width', 70, 20), curve: pct('Guard curve', 30, -100, 100), grip: pct('Grip length', 22, 10, 45), groove: pct('Groove', 18, 0, 60) },
    f(w, h, p) {
      const b = .28 * p.blade / 100 + .03, g = p.guard / 100 * .7, L = 4 * p.grip / 100, y = 3.65 - L, c = p.curve / 100 * .4, v = b * p.groove / 100;
      let r = union([poly([[0, 0], [b, b * 2.6], [b, y + .05], [-b, y + .05], [-b, b * 2.6]])],
        [curve([-g, y - c], [-g * .4, y + .02, g * .4, y + .02, g, y - c], [g + .05, y - c + .05, g + .05, y - c + .15, g, y - c + .2], [g * .4, y + .26, -g * .4, y + .26, -g, y - c + .2], [-g - .05, y - c + .15, -g - .05, y - c + .05, -g, y - c])],
        [poly([[-.08, y + .1], [.08, y + .1], [.1, y + L], [-.1, y + L]])], [ellipse(0, y + L + .08, .17)]);
      if (v) r = cut(r, [roundPoly([[-v, b * 3.4], [v, b * 3.4], [v, y - .25], [-v, y - .25]], v)]);
      return fit(r, w, h);
    } },
  axe: { name: 'Axe', cat: 'Emblem shapes', ar: .75, p: { double: s('Blades', 1, 2, 2), size: pct('Blade size', 70, 30), hook: pct('Blade curve', 50), spike: pct('Top spike', 40) },
    f(w, h, p) {
      const z = p.size / 100, x = .75 * z + .1, k = x + .1 + p.hook / 100 * .45;
      const H = [curve([0, -.2], [.3, -.2, .55, -.4 * z, x, -.75 * z], [k, -.35 * z, k, .35 * z, x, .75 * z], [.55, .4 * z, .3, .2, 0, .2])];
      let r = union([roundPoly([[-.08, -.6], [.08, -.6], [.08, 2], [-.08, 2]], .06)], H);
      if (p.double > 1) r = union(r, mirror(H)); if (p.spike) r = union(r, [poly([[-.1, -.5], [0, -.6 - p.spike / 100 * .8], [.1, -.5]])]);
      return fit(r, w, h);
    } },
  banner: { name: 'Banner', cat: 'Emblem shapes', ar: 2.8, p: { bend: pct('Bend', 35, -100, 100), tail: pct('Tail length', 24, 10, 45), notch: pct('Tail notch', 60), drop: pct('Tail drop', 35, 0, 70) },
    f(w, h, p) {
      const b = p.bend / 100 * .5, T = .4 * p.tail / 45 + .12, X = 1 - T, H = .26, g = .035, N = 8, y = x => -b * (1 - x * x), top = [], bot = [], T2 = [], B2 = [];
      for (let i = 0; i <= N; i++) { const x = lerp(-X, X, i / N), e = i === 0 ? -g : i === N ? g : 0, sm = e ? 0 : 1; top.push([x, y(x) - H, sm]); bot.unshift([x, y(x) + H, sm]); T2.push([x + e, y(x) - H - g, sm]); B2.unshift([x + e, y(x) + H + g, sm]); }
      const d = y(X) + p.drop / 100 * .6, k = d + b * .5 * T, tail = [poly([[X - .1, d - H], [1.1, k - H], [1.1 - p.notch / 100 * T * .7, k], [1.1, k + H], [X - .1, d + H]])];
      const t = cut(tail, [blob(T2.concat(B2))]); return fit([blob(top.concat(bot)), ...t, ...mirror(t)], w, h);
    } },
  laurel: { name: 'Laurel', cat: 'Emblem shapes', p: { leaves: s('Leaves', 3, 16, 8), size: pct('Leaf size', 90, 30, 160), open: s('Top opening', 10, 180, 60, '°'), angle: s('Leaf angle', 5, 80, 35, '°') },
    f(w, h, p) {
      const n = p.leaves, R = .78, a0 = 94, a1 = -90 + p.open / 2, L = [], leaf = (a, turn, k) => { const l = (2.6 / n + .08) * k * p.size / 100; L.push(put(leafAt(l, l * .3), ...polar(rad(a), R), a + turn)); };
      for (let i = 0; i < n; i++) { const a = lerp(a0 - 8, a1, (i + .4) / n), k = lerp(1, .75, i / n); leaf(a, -p.angle, k); leaf(a, p.angle, k); }
      leaf(a1, 0, .7);
      const stem = closed(arcNodes(0, 0, R + .015, R + .015, rad(a1), rad(a0)).concat(arcNodes(0, 0, R - .015, R - .015, rad(a0), rad(a1)))); let r = [stem];
      r = joinAll(r, L.map(l => [l]), 33);
      return scale(union(r, mirror(r)), w / 2, h / 2);
    } },
  claws: { name: 'Claw marks', cat: 'Emblem shapes', ar: .95, p: { count: s('How many', 1, 7, 3), curve: pct('Curve', 35, -100, 100), thick: pct('Thickness', 45, 10), lean: s('Lean', -60, 60, 20, '°') },
    f(w, h, p) {
      return fit(spin(range(p.count, i => {
        const t = p.count > 1 ? i / (p.count - 1) - .5 : 0, L = 1 - Math.abs(t) * .5, x = t * p.count * .42;
        return ribbon(range(7, j => { const q = j / 3 - 1; return [x + p.curve / 200 * (1 - q * q), q * L]; }), q => .2 * p.thick / 100 * Math.sin(PI * Math.pow(q, .7)));
      }), p.lean), w, h);
    } },
  snow: { name: 'Snowflake', cat: 'Emblem shapes', p: { arms: s('Arms', 3, 12, 6), thick: pct('Thickness', 8, 2, 20), twigs: s('Twigs', 0, 5, 2), len: pct('Twig length', 55, 10) },
    f(w, h, p) {
      const t = p.thick / 100; let a = [poly([[-t / 2, 0], [-t / 2, -1 + t / 2], [0, -1], [t / 2, -1 + t / 2], [t / 2, 0]])];
      for (let i = 0; i < p.twigs; i++) { const y = -lerp(.35, .82, p.twigs > 1 ? i / (p.twigs - 1) : .5), l = p.len / 100 * .42 * (1 - i / p.twigs * .45); a = union(a, [bar([0, y], [l * .8, y - l * .6], t)], [bar([0, y], [-l * .8, y - l * .6], t)]); }
      let r = a; r = joinAll(r, range(p.arms - 1, i => spin(a, 360 * (i + 1) / p.arms)), 12);
      return scale(r, w / 2, h / 2);
    } },
  flower: { name: 'Flower', cat: 'Emblem shapes', p: { petals: s('Petals', 3, 20, 6), width: pct('Petal width', 90, 20, 150), sharp: pct('Pointed petals', 0), hole: pct('Middle hole', 18, 0, 60) },
    f(w, h, p) {
      const b = Math.min(.5, PI / p.petals * .62) * p.width / 100, k = lerp(.55, .05, p.sharp / 100) * b;
      const pt = [curve([0, 0], [b * .7, -.3, b * 1.3, -.6, b * .9, -.8], [b * .75, -.95, k, -1, 0, -1], [-k, -1, -b * .75, -.95, -b * .9, -.8], [-b * 1.3, -.6, -b * .7, -.3, 0, 0])]; let r = [ellipse(0, 0, .2)];
      for (let i = 0; i < p.petals; i++) r = union(r, spin(pt, 360 * i / p.petals));
      return scale(p.hole ? cut(r, [ellipse(0, 0, p.hole / 100 * .6)]) : r, w / 2, h / 2);
    } },
  leaf: { name: 'Leaf', cat: 'Emblem shapes', ar: .7, p: { bend: pct('Bend', 25, -100, 100), vein: pct('Vein', 40) },
    f(w, h, p) {
      const k = p.bend / 100 * .5; let r = [curve([0, 1], [.75 + k, .5, .7 + k, -.4, 0, -1], [-.7 + k, -.4, -.75 + k, .5, 0, 1])];
      if (p.vein) r = cut(r, [ribbon(range(6, i => { const t = i / 5 * .82; return [k * 3 * t * (1 - t), 1.06 - 2.06 * t]; }), q => p.vein / 1000 * (1 - q * .9))]);
      return fit(r, w, h);
    } },
  bolt: { name: 'Lightning', cat: 'Emblem shapes', ar: .65, p: { zig: pct('Zigzag', 50, 10), thick: pct('Thickness', 55, 20), bends: s('Bends', 1, 4, 1) },
    f(w, h, p) {
      const n = p.bends, z = .1 + p.zig / 100 * .35, T = p.thick / 100 * .4, e = .12 / n, k = j => T * (1 - j / (n + 1) * .6), y = j => lerp(-1, 1, j / (n + 1)), L = [[z - T, -1]], R = [[z + T, -1]];
      for (let j = 1; j <= n; j++) { L.push([-z - k(j), y(j) + e], [z - k(j), y(j) + e]); R.push([-z + k(j), y(j) - e], [z + k(j), y(j) - e]); }
      return fit([poly([...L, [-z, 1], ...R.reverse()])], w, h);
    } },
  gem: { name: 'Gem', cat: 'Emblem shapes', ar: 1.15, p: { top: pct('Top width', 60, 20, 95), height: pct('Top height', 30, 10, 60), gap: pct('Line thickness', 40) },
    f(w, h, p) {
      const t = p.top / 100, y = -1 + p.height / 50, g = p.gap / 1000, m = .45 * t; let r = [poly([[-t, -1], [t, -1], [1, y], [0, 1], [-1, y]])];
      if (g) { r = cut(r, [bar([-1.1, y], [1.1, y], g)]); for (const k of [-1, 1]) for (const q of [[0, 1.02], [0, -1.02], [k * t, -1.02]]) r = cut(r, [bar([k * m, y], q, g)]); }
      return fit(r, w, h);
    } },
  tower: { name: 'Tower', cat: 'Emblem shapes', ar: .7, p: { teeth: s('Battlements', 2, 7, 3), flare: pct('Top flare', 25, 0, 60), door: pct('Door', 55) },
    f(w, h, p) {
      const n = p.teeth * 2 - 1, st = 2 / n, k = 1 - p.flare / 100, q = [], d = p.door / 200 * k + .05; for (let i = 0; i < n; i++) { const x = -1 + st * i, y = i % 2 ? -1.1 : -1.5; q.push([x, y], [x + st, y]); }
      let r = [poly([...q, [1, -.75], [k, -.45], [k, 1.2], [Math.min(1, k + .15), 1.5], [-Math.min(1, k + .15), 1.5], [-k, 1.2], [-k, -.45], [-1, -.75]])];
      if (p.door) r = cut(r, [closed([...arcNodes(0, 1.5 - d * 1.5, d, d, PI, TAU), node(d, 1.7), node(-d, 1.7)])]);
      return fit(r, w, h);
    } },
  mountain: { name: 'Mountains', cat: 'Emblem shapes', ar: 1.5, p: { peaks: s('Peaks', 1, 7, 3), rough: pct('Height mix', 60), snow: pct('Snow line', 35, 0, 70) },
    f(w, h, p) {
      const n = p.peaks, W = 1.5 / Math.sqrt(n) + .3, k = p.snow / 100, sn = []; let r = [];
      for (let i = 0; i < n; i++) {
        const x = n > 1 ? lerp(-1, 1, i / (n - 1)) : 0, H = 1.6 * (1 - (Math.abs(x) * .55 + ((i * 5) % 3) * .06) * p.rough / 100), a = W * k, y = -H * (1 - k), zz = [[-1.3, 0], [-.45, .16], [-.1, -.02], [.35, .18], [1.3, 0]].map(v => [x + v[0] * a, y + v[1]]);
        r = union(r, [poly([[x, -H], [x + W, 0], [x - W, 0]])]); if (k) sn.push(poly([...zz, ...zz.map(v => [v[0], v[1] - .07]).reverse()]));
      }
      for (const q of sn) r = cut(r, [q]);
      return fit(r, w, h);
    } },
  paw: { name: 'Paw', cat: 'Emblem shapes', p: { toes: s('Toes', 3, 6, 4), size: pct('Toe size', 85, 40, 130), claws: pct('Claws', 50) },
    f(w, h, p) {
      const z = p.size / 100 / p.toes, r = [curve([0, -.12], [.35, -.12, .5, .22, .68, .42], [.88, .68, .62, .98, .34, .9], [.12, .84, -.12, .84, -.34, .9], [-.62, .98, -.88, .68, -.68, .42], [-.5, .22, -.35, -.12, 0, -.12])];
      for (let i = 0; i < p.toes; i++) {
        const a = lerp(-152, -28, p.toes > 1 ? i / (p.toes - 1) : .5), [x, y] = polar(rad(a), .9), [cx, cy] = polar(rad(a), z * 1.25);
        r.push(put(ellipse(0, 0, z * .75, z * 1.1), x, y + .35, a + 90)); if (p.claws) r.push(put(poly([[-z * .35, 0], [0, -p.claws / 200], [z * .35, 0]]), x + cx, y + .35 + cy, a + 90));
      }
      return fit(r, w, h);
    } },
};
// How far the wild ends of each slider go, beyond the normal part above.
const WILD = {
  square: { round: [-100, 100], slant: [-400, 400] }, circle: { slice: [1, 100], hole: [0, 250] }, triangle: { round: [-100, 100], lean: [-600, 600] }, polygon: { sides: [3, 60], round: [-100, 100] }, diamond: { round: [-100, 100], mid: [-400, 400], pinch: [0, 300] },
  star: { points: [2, 100], depth: [-200, 300], round: [-300, 300], twist: [-1500, 1500] }, heart: { dip: [-200, 300], plump: [-200, 400] }, arrow: { head: [1, 250], shaft: [1, 400], barb: [-300, 300], notch: [-300, 300], round: [-250, 250] }, cross: { thick: [1, 200], bar: [-100, 100], flare: [-200, 400], round: [-250, 250] },
  drop: { sharp: [-200, 400], lean: [-500, 500] }, chevron: { count: [1, 40], thick: [2, 300], point: [-300, 300] }, cloud: { bumps: [3, 30], puff: [0, 400] }, shield: { top: [-500, 500], point: [-300, 400], waist: [-400, 400], horn: [-300, 600] }, moon: { phase: [1, 100], wrap: [-90, 98] },
  vortex: { blades: [1, 30], twist: [-1800, 1800], thick: [2, 400], core: [0, 250], hole: [0, 90] }, spiral: { turns: [.25, 20], thick: [1, 300], taper: [-300, 300] }, gear: { teeth: [2, 90], depth: [-100, 180], width: [2, 300], taper: [-300, 300], hole: [0, 300] }, sun: { rays: [1, 120], len: [-100, 300], width: [1, 500], gap: [0, 300], curl: [-1200, 1200], hole: [0, 170] },
  eye: { open: [2, 400], iris: [5, 400], pupil: [0, 200], slit: [-300, 120], tilt: [-400, 400] }, skull: { eyes: [5, 200], angry: [-300, 400], jaw: [10, 250], long: [-30, 400], teeth: [0, 24] }, wing: { feathers: [1, 30], spread: [-180, 360], width: [5, 400], sharp: [-200, 200] }, horns: { curve: [-720, 900], thick: [2, 400], gap: [-100, 500] },
  crown: { spikes: [2, 40], depth: [-100, 300], flare: [-300, 300], balls: [0, 400], band: [0, 150] }, flame: { sway: [-500, 500], tongues: [-300, 500], core: [0, 200] }, sword: { blade: [2, 500], guard: [5, 400], curve: [-500, 500], grip: [3, 85], groove: [0, 100] }, axe: { size: [5, 300], hook: [-300, 500], spike: [0, 600] },
  banner: { bend: [-500, 500], tail: [2, 150], notch: [-200, 300], drop: [-200, 400] }, laurel: { leaves: [1, 30], size: [5, 500], open: [0, 350], angle: [-180, 180] }, claws: { count: [1, 24], curve: [-500, 500], thick: [2, 400], lean: [-180, 180] }, snow: { arms: [2, 30], thick: [.5, 60], twigs: [0, 12], len: [-300, 400] },
  flower: { petals: [2, 40], width: [5, 500], sharp: [-200, 300], hole: [0, 160] }, leaf: { bend: [-500, 500], vein: [0, 400] }, bolt: { zig: [-200, 400], thick: [3, 400], bends: [1, 16] }, gem: { top: [-100, 300], height: [-50, 150], gap: [0, 250] }, tower: { teeth: [1, 16], flare: [-200, 98], door: [0, 190] },
  mountain: { peaks: [1, 24], rough: [-200, 250], snow: [0, 100] }, paw: { toes: [1, 14], size: [5, 400], claws: [-200, 600] },
};
for (const [k, l] of Object.entries(WILD)) for (const [n, [lo, hi]] of Object.entries(l)) Object.assign(SHAPES[k].p[n], { lo, hi });
export const defaults = k => Object.fromEntries(Object.entries(SHAPES[k]?.p || {}).map(([n, d]) => [n, d.def]));

// ---------- text ----------
export const FONTS = {
  cinzel: 'Cinzel (royal)', orbitron: 'Orbitron (sci-fi)', 'black-ops-one': 'Black Ops (army)', 'pirata-one': 'Pirata (gothic)', 'metal-mania': 'Metal Mania (metal)', medievalsharp: 'Medieval Sharp (fantasy)', 'uncial-antiqua': 'Uncial (ancient)', 'russo-one': 'Russo (heavy)',
  'bebas-neue': 'Bebas (tall)', audiowide: 'Audiowide (tech)', nosifer: 'Nosifer (blood)', creepster: 'Creepster (horror)', bangers: 'Bangers (comic)', 'permanent-marker': 'Marker (handwritten)', 'press-start-2p': 'Press Start (pixel)', nunito: 'Nunito (plain)',
};
const loaded = {}, waiting = {};
export const fontReady = k => !!loaded[k];
export const loadFont = k => waiting[k] ||= fetch(`fonts/${k}.woff`).then(r => r.arrayBuffer()).then(b => { loaded[k] = window.opentype.parse(b); });
export function textShape(p) { // natural size: letters about 100 tall
  const f = loaded[p.font]; if (!f) return null;
  const S = 100, sp = p.space || 0, k = S / f.unitsPerEm, all = [];
  String(p.text || ' ').split('\n').forEach((line, li) => {
    const gl = f.stringToGlyphs(line), run = []; let x = 0;
    gl.forEach((g, i) => { const adv = (g.advanceWidth || 0) * k; if (i) x += f.getKerningValue(gl[i - 1], g) * k; run.push([g, x, adv]); x += adv + sp; });
    const W = Math.max(1, x - sp), y = li * S * 1.15;
    for (const [g, gx, adv] of run) {
      const cs = glyph(g.getPath(0, 0, S).commands); if (!cs.length) continue;
      if (!p.bend) { all.push(...move(cs, gx - W / 2, y)); continue; }
      const R = W / rad(Math.abs(p.bend)), d = Math.sign(p.bend), a = (gx + adv / 2 - W / 2) / R * d, rr = d > 0 ? R - y : R + y;
      all.push(...xf(move(cs, -adv / 2, 0), [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), Math.sin(a) * d * rr, d * (R - Math.cos(a) * rr)]));
    }
  });
  if (!all.length) return [poly([[-20, -35], [20, -35], [20, 35], [-20, 35]])];
  const r = tidy(all, true), b = bounds(r); return move(r, -(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2);
}
function glyph(list) {
  const out = []; let c = null;
  for (const k of list) {
    const l = c && c.n[c.n.length - 1];
    if (k.type === 'M') { c = closed([node(k.x, k.y)]); out.push(c); }
    else if (k.type === 'L') c.n.push(node(k.x, k.y));
    else if (k.type === 'Q') { l[4] = l[0] + 2 / 3 * (k.x1 - l[0]); l[5] = l[1] + 2 / 3 * (k.y1 - l[1]); c.n.push([k.x, k.y, k.x + 2 / 3 * (k.x1 - k.x), k.y + 2 / 3 * (k.y1 - k.y), k.x, k.y]); }
    else if (k.type === 'C') { l[4] = k.x1; l[5] = k.y1; c.n.push([k.x, k.y, k.x2, k.y2, k.x, k.y]); }
  }
  for (const q of out) { const f = q.n[0], l = q.n[q.n.length - 1]; if (q.n.length > 2 && dist(f, l) < .001) { f[2] = l[2]; f[3] = l[3]; q.n.pop(); } }
  return out.filter(q => q.n.length > 1);
}
