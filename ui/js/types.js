// Type 2 of every particle kind. Type 1 lives in parts.js. Same rule: everything is a pure function of time.
import { hash, circ, ngon, star, twist, eye, spider, fig, F, SIGN } from './rare.js';
const TAU = Math.PI * 2, { sin, cos, floor, round, min, max, sqrt, atan2, hypot, abs, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, INK = '#000000', WHITE = '#ffffff', HOT = '#ff9a1f', GOLD = '#ffd21f';

export const TYPES = {
  embers: ['Embers', 'Fire spirits'], sparks: ['Sparks', 'Fireworks'], flames: ['Flames', 'Dragon fire'], smoke: ['Smoke', 'Smoke rings'], boom: ['Explosions', 'Mushroom clouds'], wind: ['Gusts', 'Tornadoes'], snow: ['Snowflakes', 'Creeping frost'], stars: ['Twinkle', 'Constellations'], fireflies: ['Fireflies', 'Lanterns'],
  lightning: ['Big bolts', 'Small sparks'], magic: ['Magic dust', 'Butterflies'], pulse: ['Ripples', 'Heartbeat'], occult: ['Summoning', 'Candle ritual'], void: ['Black hole', 'White hole'], rift: ['Cracks', 'Portals'], crystals: ['Crystal spikes', 'Floating gems'], glitch: ['Glitch blocks', 'Broken signal'], code: ['Code rain', 'Circuits'],
  tentacles: ['Tentacles', 'Thorny vines'], eyes: ['Eyes', 'Night stalkers'], maws: ['Maws', 'Biting plants'], ghosts: ['Ghosts', 'Screaming souls'], skulls: ['Skulls', 'Skeleton hands'], bats: ['Bats', 'Ravens'], spiders: ['Spiders', 'Webs'], chains: ['Chains', 'Spiked flails'], toxic: ['Drips', 'Poison gas'],
  gears: ['Gears', 'Crazy clocks'], bubbles: ['Bubbles', 'Jellyfish'], ducks: ['Ducks', 'Angry geese'],
};

// Constellations: stars on a grid from -5 to 5, then which ones are joined
export const CONS = [
  [[-5, -2.6, -3, -3, -1.6, -1.9, .2, -1.1, .6, 1.2, 3.8, 1.8, 4.6, -1], [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 3]], // the Big Dipper
  [[-5, -1.6, -4.2, -3, -3, -2.6, -3.2, -1.2, -1.8, -.4, -.6, 1.2, 1, .4, 2, 1.8, 3.4, 2.6, 5, 1.6], [0, 1, 1, 2, 2, 3, 3, 0, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9]], // Hydra
  [[-2.4, -4.6, 1.4, -4.2, -2.2, -2, 1.4, -1.6, -4.4, -1.4, 3.8, -1.2, -2.2, 1.2, 1, 1.4, -3.4, 4.4, -1.2, 4.2, .2, 4.4, 2.6, 4.2], [0, 2, 1, 3, 2, 3, 2, 4, 3, 5, 2, 6, 3, 7, 6, 8, 6, 9, 7, 10, 7, 11]], // Gemini
  [[-2.4, -4, 2.2, -3.6, -.9, .2, 0, 0, .9, -.3, -2, 4.4, 2.4, 4, 0, -5], [0, 2, 1, 4, 2, 3, 3, 4, 2, 5, 4, 6, 0, 7, 7, 1]], // Orion
  [[-4.6, -1.6, -2.4, 1.6, 0, -1, 2.2, 2, 4.6, -1.6], [0, 1, 1, 2, 2, 3, 3, 4]], // Cassiopeia
  [[0, -5, 0, -1.8, 0, 4.6, -4.4, -.2, -2, -1.4, 2.2, -1.2, 4.8, .8], [0, 1, 1, 2, 3, 4, 4, 1, 1, 5, 5, 6]], // the Swan
  [[4.4, -4.4, 4.8, -2.6, 4.2, -.8, 2.2, -2.2, .8, -.6, -.2, 1.4, -.6, 3.4, -2, 4.6, -3.8, 4, -4.6, 2.2, -3.6, 1.4], [0, 1, 1, 2, 1, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10]], // the Scorpion
  [[-4.8, .6, -4, -2, -2.6, -3.4, -1.4, -2.4, -1.8, -.8, -2.6, 1.6, 2.6, -.6, 4.8, 1.8, 2.8, 2], [2, 3, 3, 4, 4, 5, 1, 2, 4, 6, 6, 7, 7, 8, 8, 5, 8, 6, 0, 1]], // the Lion
];
export function constellation(s, C, x, y, z, g, show, al, c, c2, t, seed = 0) { // show: how many of its lines are there, 0..1
  const [P, J] = C, cs = cos(g), sn = sin(g), at = i => [x + (P[i * 2] * cs - P[i * 2 + 1] * sn) * z, y + (P[i * 2] * sn + P[i * 2 + 1] * cs) * z], m = J.length / 2 * show;
  for (let i = 0; i < m; i++) { const A = at(J[i * 2]), B = at(J[i * 2 + 1]), k = min(1, m - i), l = [...A, lerp(A[0], B[0], k), lerp(A[1], B[1], k)]; s.line(l, z * .42, al * .22, c2); s.line(l, z * .13, al * .85, c2); }
  for (let i = 0; i < P.length / 2; i++) { const A = at(i), w = .75 + .25 * sin(t * 5 + i * 2 + seed), big = hash(i, 8) < .4 ? 1.35 : 1; s.soft(...A, z * 1.5 * big, al * .55 * w, c2); s.shape(SIGN.star4, ...A, z * .2 * big * w, 0, al, c, 0, 1, 1); }
}

const FLAME = SIGN.flame, WING = 'M0 0C1 -3.600 4.600 -5 5 -2.800C5.200 -1 3 .2 1 .3C3.200 .6 3.800 2.600 2.600 3.800C1.400 4.600 .4 2.400 0 .6Z', BONE = 'M-3 -.6C-3.400 -2 -5 -1.800 -4.800 -.5C-5.400 0 -5.400 .3 -4.800 .6C-5 1.900 -3.400 2 -3 .6H3C3.400 2 5 1.900 4.800 .6C5.400 .3 5.400 0 4.800 -.5C5 -1.800 3.400 -2 3 -.6Z', JAW = 'M-4.500 .3C-4 -4.200 2.500 -5 5 .3Z', TEETH = 'M-3 0L-2.400 2L-1.600 0L-.8 2.200L0 0L.8 2.200L1.600 0L2.400 2L3.200 0L4 1.600L4.700 0Z', BELL = 'M-4.500 1.500C-5 -5.500 5 -5.500 4.500 1.500C3.700 .7 3 .7 2.200 1.500C1.400 .7 .8 .7 0 1.500C-.8 .7 -1.400 .7 -2.200 1.500C-3 .7 -3.700 .7 -4.500 1.500Z', SPIKE = star(10, 5, 3.3), GEMS = [ngon(6, 1, 5) + 'M0 -5V5M-4.300 -2.500L4.300 2.500M4.300 -2.500L-4.300 2.500', 'M0 -5L3 0L0 5L-3 0ZM-3 0H3M0 -5V5', 'M-2 -5H2L4 -3V3L2 5H-2L-4 3V-3ZM-2 -2.600H2V2.600H-2ZM-4 -3L-2 -2.600M4 -3L2 -2.600M-4 3L-2 2.600M4 3L2 2.600'], GEMB = [ngon(6, 1, 5), 'M0 -5L3 0L0 5L-3 0Z', 'M-2 -5H2L4 -3V3L2 5H-2L-4 3V-3Z'];
F.goose = [['M-5 .6C-3.600 -.4 -1 -1 1 -.4C1.700 -1.400 1.500 -3 1.700 -4C2 -5.400 4 -5.400 4.100 -3.900C4.100 -3 3.200 -2.800 3.100 -1.900C3 .6 3 3.200 -.4 3.400C-3 3.500 -4 2.200 -5 .6Z', 0], ['M3.900 -4.600L6 -3.700L3.900 -3.200Z', HOT], [circ(.3, 2.9, -4.1), INK], ['M2.200 -5L3.400 -4.600', INK, .35], ['M-1 3.400V5H0M.6 3.200V5H1.600', HOT, .4]];
F.goosewing = [['M1.500 .2C0 -1 -2.600 -3.600 -5 -3.600C-4.600 -2.600 -4.400 -2 -3.600 -1.400C-4 -1.200 -3.600 -.2 -2.600 .2C-1.600 1.400 .6 1.600 1.500 .2Z', 1]];

const taper = (P, w) => { const l = [], r = [], n = P.length - 1; P.forEach(([x, y, g], k) => { const h = w * (1 - k / n) ** .7 * .5; l.push(x - sin(g) * h, y + cos(g) * h); r.unshift(x + sin(g) * h, y - cos(g) * h); }); return [...l, ...r]; };
const runs = (sp, N, f) => { for (let st = 0, j = 1; j <= N; j++) if (j === N || sp[j][4] !== sp[st][4]) { if (j - st > 2) f(st, j); st = j; } }; // every contour on its own

// A huge glowing crack of lightning, with smaller cracks growing out of it
export function crack(s, x, y, b, L, w, al, c, c2, seed, t, ch, curl = 0, depth = 0) {
  const K = depth ? 6 : 12, P = [], live = floor(t * 20); let g = b, kids = 0;
  for (let k = 0; k <= K; k++) { const j = w * .22 * (.4 + ch) * (k ? 1 : 0); P.push([x + (hash(live + k, seed) - .5) * j, y + (hash(live + k, seed + 4) - .5) * j, g]); g = b + curl * k / K + (hash(k, seed) - .5) * 2.1; const l = L / K * lerp(.6, 1.5, hash(k, seed + 9)); x += cos(g) * l; y += sin(g) * l; if (depth < 2 && k > 0 && k < K - 1 && kids < 4 && hash(k, seed + 2) < (depth ? .3 : .42)) { kids++; crack(s, x, y, b + (hash(k, seed + 3) < .5 ? -1 : 1) * lerp(.5, 1.1, hash(k, seed + 5)), L * (1 - k / K) * lerp(.45, .8, hash(k, seed + 6)), w * (1 - k / K * .6) * .55, al * .9, c, c2, seed + k * 37 + 11, t, ch, curl, depth + 1); } }
  const flat = P.flatMap(p => [p[0], p[1]]); if (!depth) { for (const j of [1, 3, 5, 7, 9, 11]) s.soft(P[j][0], P[j][1], w * 1.5 + L * .1, al * .3, c2); } if (depth < 2) s.line(flat, w * .95, al * .12, c2); s.fill(taper(P, w * .62), al * .9, c2); s.fill(taper(P, w * .32), al, c);
}

// ---------- the drawings. go(P, a, R, i, f): f says where it is when the movement is Normal. base(P): which way things grow out of the border ----------
export const TWO = {
  embers({ s, t, c, c2, D, Z, ch, o, each, flick, go }) { // little living flames
    each('4', (i, a, R, P) => {
      go(P, a, R, i, () => { o.x = P[0] + sin(a * 6 + R(5) * TAU) * D * .22 + (R(6) - .5) * D * .4; o.y = P[1] - a * D * lerp(.4, 1, R(7)); o.ang = -PI / 2 + cos(a * 6 + R(5) * TAU) * .5; });
      const z = Z * lerp(.08, .17, R(4)) * min(1, a * 6, (1 - a) * 5), f = flick(i), g = o.ang, X = cos(g), Y = sin(g); if (z < .02) return; for (let j = 3; j > 0; j--) s.soft(o.x - X * z * j * 4 + sin(t * 9 + i - j) * z * 1.5, o.y - Y * z * j * 4, z * (6 - j), .4 * f, j % 2 ? c2 : c); s.soft(o.x, o.y, z * 10, .4 * f, c2);
      s.shape(FLAME, o.x, o.y, z, g + PI / 2, f, c2, 0, 1 + .12 * sin(t * 13 + i), 1 + .15 * sin(t * 11 + i)); s.shape(FLAME, o.x - X * z * 1.2, o.y - Y * z * 1.2, z * .62, g + PI / 2, f, c, 0, 1, 1); const bl = hash(floor(t * 3), i) < .1; for (const d of [-1, 1]) s.dot(o.x - X * z * 1.3 - Y * d * z * 1.1, o.y - Y * z * 1.3 + X * d * z * 1.1, z * (bl ? .2 : .62), 1, INK); s.dot(o.x - X * z * 3, o.y - Y * z * 3, z * (.4 + .3 * abs(sin(t * 5 + i))), 1, INK);
    });
  },
  sparks({ s, t, c, c2, D, Z, o, each, go }) { // rockets that go up and burst
    each('5', (i, a, R, P) => {
      go(P, a * .5 + .3, R, i, () => { const r = D * lerp(.35, .95, R(6)); o.x = P[0] + P[2] * r + (R(5) - .5) * D * .3; o.y = P[1] + P[3] * r - D * .08; });
      const { x, y } = o; if (a < .28) { const k = 1 - (1 - a / .28) ** 2, X = lerp(P[0], x, k), Y = lerp(P[1], y, k); s.line([lerp(P[0], x, max(0, k - .25)), lerp(P[1], y, max(0, k - .25)), X, Y], Z * .12, .8, c2); s.soft(X, Y, Z * .5, 1, c); return; }
      const k = (a - .28) / .72, e = 1 - (1 - k) ** 3, r = (D * .2 + Z) * lerp(.7, 1.2, R(4)), way = floor(R(8) * 4), n = way === 1 ? 20 : 15, al = (1 - k) ** .8; if (k < .3) s.soft(x, y, r * 1.2, (1 - k / .3) * .7, c);
      for (let j = 0; j < n; j++) { const b = j / n * TAU + R(9), q = way === 1 ? [16 * sin(b) ** 3 / 17, -(13 * cos(b) - 5 * cos(2 * b) - 2 * cos(3 * b) - cos(4 * b)) / 17] : [cos(b) * lerp(way === 2 ? .5 : .85, 1, j % 2), sin(b) * lerp(way === 2 ? .5 : .85, 1, j % 2)], X = x + q[0] * r * e, Y = y + q[1] * r * e + k * k * r * .45, col = j % 2 ? c : c2; s.line([x + q[0] * r * e * .72, y + q[1] * r * e * .72 + k * k * r * .25, X, Y], Z * .09 * (1 - k * .5), al * .8, col); if (way === 3 && k > .4) { for (let m = 0; m < 3; m++) s.dot(X + (hash(m, j) - .5) * r * .5 * k, Y + (hash(m, j + 9) - .5) * r * .5 * k, Z * .05, al * (hash(floor(t * 16) + m, j) < .5 ? 1 : .2), WHITE); } else s.dot(X, Y, Z * .1, al, col); }
    });
  },
  flames({ s, q, t, sp, N, c, c2, D, Z, v, ch, base, flick }) { // roaring jets
    for (let i = 0, n = clamp(round(q.count / 16), 1, 12); i < n; i++) {
      const P = sp[floor((i + .3 + hash(i, 3) * .4) * N / n) % N], B = base(P, i), on = clamp(sin(t * v * 1.1 + i * 2.4) * 1.6 + .9, .12, 1), L = D * lerp(.75, 1.15, hash(i, 5)) * on; s.soft(B.x, B.y, Z * 2 * on, .6, c2);
      for (let j = 0; j < 17; j++) { const e = (j / 17 + (t * v * 1.5 + hash(i, 6)) % (1 / 17)) % 1, id = floor((t * v * 1.5 + hash(i, 6)) * 17) - j, g = B.b + B.curl * e + sin(e * 5 - t * 7 + i) * e * (.14 + ch * .5), X = B.x + cos(g) * e * L + (hash(id, i) - .5) * e * D * .16, Y = B.y + sin(g) * e * L + (hash(id, i + 5) - .5) * e * D * .16 - e * e * D * .06, z = Z * (.3 + e * 1.15) * (.5 + on * .5) * lerp(.7, 1.2, hash(id, i + 7)), al = min(1, (1 - e) * 1.5) * flick(i) * (.5 + on * .5); s.soft(X, Y, z * 1.6, al * .3, e > .75 ? '#4a4f4c' : c2); s.shape(FLAME, X, Y, z * .2, g + PI / 2 + (hash(id, i + 8) - .5), al * .8, e < .5 ? c : c2, 0, .9, 1.25); if (e < .62) s.shape(FLAME, X, Y, z * .11, g + PI / 2, al, e < .3 ? WHITE : c, 0, .9, 1.2); }
    }
  },
  smoke({ s, t, c, c2, D, Z, o, each, go, flick }) { // puffed-out rings that widen as they float away
    each('7', (i, a, R, P) => {
      go(P, a, R, i, () => { o.ang = atan2(P[3], P[2]) + (R(5) - .5) * .5; o.x = P[0] + cos(o.ang) * a * D; o.y = P[1] + sin(o.ang) * a * D - a * a * D * .25; });
      const r = (Z * .8 + D * .05) * lerp(.5, 2.1, a) * lerp(.7, 1.2, R(4)), al = min(1, a * 6, (1 - a) * 1.6) * flick(i), cs = cos(o.ang), sn = sin(o.ang), n = 16; for (let j = 0; j < n; j++) { const b = j / n * TAU + t * .6, u = cos(b) * r * .4, w = sin(b) * r * (1 + .08 * sin(b * 4 + t * 2 + i)); s.soft(o.x + cs * u - sn * w, o.y + sn * u + cs * w, r * .46, al * .62, j % 3 ? c : c2); }
    });
  },
  boom({ s, t, c, c2, D, Z, o, each, go }) { // tiny doomsday
    each('7', (i, a, R, P) => {
      go(P, a * .4, R, i, () => { const r = D * .3 * R(6); o.x = P[0] + P[2] * r; o.y = P[1] + P[3] * r + D * .12; }); const { x, y } = o, r = (D * .17 + Z * .9) * lerp(.65, 1.15, R(4)), k = 1 - (1 - a) ** 2.6, al = min(1, (1 - a) * 2.4), Y = y - r * 1.9 * k, w = r * (.35 + .75 * k), roll = a * 3;
      if (a < .2) s.soft(x, y, r * 2.4 * (1 - a * 2), 1 - a * 5, c); s.soft(x, Y, w * 2, al * .45, c2); s.shape(circ(5), x, y, r * .42 * k, 0, al * (1 - a), c, .35, 1, .24); s.fill([x - r * .34, y, x - r * .16, y - r * .6 * k, x - r * .2, Y, x + r * .2, Y, x + r * .16, y - r * .6 * k, x + r * .34, y], al, c2); s.line([x, y, x, Y], r * .12, al * .8, c);
      for (let j = 0; j < 5; j++) s.dot(x + (j - 2) * r * .24, y - abs(sin(j * 2)) * r * .05, r * .2 * k, al * .9, c2); for (let j = 0; j < 10; j++) { const b = j / 10 * TAU + roll * .2, X = cos(b) * w * .72, H = sin(b) * w * .34; s.dot(x + X, Y + H, w * lerp(.3, .42, hash(j, i)), al, j % 2 ? c2 : H > 0 ? HOT : c2); } s.dot(x, Y - w * .12, w * .55, al, c2); for (let j = 0; j < 6; j++) { const b = PI + (j + .5) / 6 * PI; s.dot(x + cos(b) * w * .62, Y - w * .12 + sin(b) * w * .32, w * .16 * (1 + .2 * sin(roll * 4 + j)), al * .85, c); } s.shape(circ(5), x, Y + w * .25, w * .19, 0, al * .8, c, .5, 1, .2);
    });
  },
  wind({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, base, go, flick }) { // twisters that wander along the border
    for (let i = 0, n = clamp(round(q.count / 12), 1, 12); i < n; i++) {
      const u = (i + .5) * N / n + sin(t * v * .35 + i * 2) * N * .05, P = sp[((floor(u) % N) + N) % N], B = base(P, i); let X = B.x, Y = B.y, g = B.b; if (!nat) { go(P, (t * v * .12 + hash(i, 2)) % 1, j => hash(i, j), i); X = o.x; Y = o.y; g = -PI / 2; }
      const H = D * lerp(.55, 1, hash(i, 5)), cs = cos(g), sn = sin(g), f = flick(i); for (let j = 0; j < 10; j++) { const e = j / 9, w = Z * .25 + (D * .05 + Z * .75) * e * e * 1.5 + Z * .3 * e, sw = sin(t * v * 2.6 - e * 3.4 + i) * D * (.05 + ch * .14) * e, p = []; for (let m = 0; m <= 12; m++) { const b = m / 12 * TAU * .84 + t * v * 8 + j * .9, l = e * H + sin(b) * w * .26, k = sw + cos(b) * w; p.push(X + cs * l - sn * k, Y + sn * l + cs * k); } s.line(p, Z * lerp(.1, .2, e), .85 * f, j % 3 ? c : c2); }
      for (let j = 0; j < 6; j++) { const e = (hash(j, i) + t * v * .3) % 1, b = t * v * 7 + j * 2, k = cos(b) * (Z * .5 + D * .16 * e), l = e * H; j % 3 ? s.dot(X + cs * l - sn * k, Y + sn * l + cs * k, Z * .09, 1, c2) : s.shape(SIGN.leaf, X + cs * l - sn * k, Y + sn * l + cs * k, Z * .06, b, 1, c2, 0, 1, 1); }
    }
  },
  snow({ s, t, c, c2, D, Z, ch, o, each, nat, base, go, flick }) { // ice ferns growing over everything
    each('4', (i, a, R, P) => {
      const B = base(P, i); let x = B.x, y = B.y, g = B.b + (R(5) - .5) * .8; if (!nat) { go(P, a * .6, R, i); x = o.x; y = o.y; g = o.ang + R(5) * 2; } const grow = min(1, a * 2.6) ** .7, al = min(1, (1 - a) * 4) * flick(i), L = D * lerp(.22, .62, R(4)), K = 6, w = Z * .11, crook = (R(7) - .5) * (.1 + ch * .5), main = [x, y];
      for (let k = 1; k <= K; k++) { const e = k / K; if (e > grow + .05) break; g += crook; x += cos(g) * L / K; y += sin(g) * L / K; main.push(x, y); const l = L * .42 * (1 - e * .85) * clamp((grow - e) * 4 + .25, 0, 1); if (l < .5) continue; for (const d of [-1, 1]) { const b = g + d * 1.05, X = x + cos(b) * l, Y = y + sin(b) * l, p = [x + cos(b) * l * .55, y + sin(b) * l * .55]; s.line([x, y, X, Y], w * .75, al, k % 2 ? c2 : c); for (const m of [-1, 1]) s.line([...p, p[0] + cos(b + m * .95) * l * .3, p[1] + sin(b + m * .95) * l * .3], w * .5, al * .9, c); } }
      if (main.length > 3) { s.line(main, w * 2.6, al * .2, c2); s.line(main, w, al, c); s.soft(x, y, Z * .5, al * .5, c); } const k = (t * .7 + R(9)) % 1; if (k < .16) s.shape(SIGN.star4, x, y, Z * .09 * sin(PI * k / .16), 0, 1, WHITE, 0, 1, 1);
    });
  },
  stars({ s, q, t, sp, N, c, c2, D, Z, v, nat, o, each, go, flick }) { // real star signs that draw themselves
    each('2', (i, a, R, P) => { go(P, a, R, i + 40, () => { const b = R(5) * TAU, r = D * .75 * sqrt(R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r; }); s.dot(o.x, o.y, Z * .07 * (1 + R(4)), sin(PI * a) * flick(i) * .9, R(8) < .5 ? c : c2); });
    for (let i = 0, n = clamp(round(q.count / 10), 1, 9); i < n; i++) { const u = t * v * .13 + hash(i, 2), k = floor(u), a = u - k, R = j => hash(i * 31 + k * 77, j), P = sp[floor((i + .15 + R(3) * .7) * N / n) % N], z = (D * .05 + Z * .14) * lerp(.75, 1.15, R(4)); go(P, a, R, i, () => { o.x = P[0] + P[2] * (D * .5 + z * 2); o.y = P[1] + P[3] * (D * .5 + z * 2); }); constellation(s, CONS[floor(R(5) * CONS.length)], o.x, o.y, z, (R(6) - .5) * .9 + (nat ? a * .12 : 0), clamp(a * 3 - .25, 0, 1), min(1, a * 8, (1 - a) * 6), c, c2, t, i); }
  },
  fireflies({ s, t, c, c2, D, Z, o, each, go, flick }) { // paper lanterns
    each('4', (i, a, R, P) => {
      go(P, a, R, i, () => { o.x = P[0] + sin(a * 4 + R(5) * TAU) * D * .14 + (R(6) - .5) * D * .5; o.y = P[1] - a * D * lerp(.5, 1.1, R(7)); }); const z = Z * lerp(.07, .15, R(4)) * 1.1, al = min(1, a * 6, (1 - a) * 4), g = sin(t * 1.6 + i) * .16, w = .75 + .25 * sin(t * 7 + i * 3) * sin(t * 3 + i); s.soft(o.x, o.y, z * 15, al * .42 * w, c2);
      s.shape('M-3 -4.500C-1 -5 1 -5 3 -4.500C4.500 -2 4 2 2.600 4.200H-2.600C-4 2 -4.500 -2 -3 -4.500Z', o.x, o.y, z, g, al * .95, c2, 0, 1, 1); s.soft(o.x - sin(g) * z * 2, o.y + cos(g) * z * 2, z * 4.4, al * w * flick(i), c); s.shape('M-2.600 4.200H2.600M-1.400 -4.700C-2.200 -2 -1.900 1.800 -1.200 4.200M1.400 -4.700C2.200 -2 1.900 1.800 1.200 4.200', o.x, o.y, z, g, al * .6, c, .35, 1, 1); if (R(8) < .25) s.shape(SIGN.heart, o.x, o.y - z, z * .28, g, al * .8, INK, 0, 1, 1);
    });
  },
  lightning({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, spot, go, flick }) { // the small electric sparks, crawling over the border and jumping off it
    const K = 8, rate = lerp(1.6, 15, ch) * (.4 + v * .6); for (let i = 0, n = max(2, round(q.count / 3)); i < n; i++) {
      const u = t * rate * lerp(.7, 1.2, hash(i, 1)) + hash(i, 2) * 7, k = floor(u), f = u - k, R = j => hash(i + k * 613, j); if (R(9) < .25) continue; const A = spot(R(3)), al = (1 - f * f) * flick(i), w = Z * lerp(.6, 1.1, R(4)); let x = A[0], y = A[1], g = atan2(A[3], A[2]) + (R(5) - .5) * 1.4; if (!nat) { go(A, (t * v * .2 + hash(i, 6)) % 1, j => hash(i, j), i); x = o.x; y = o.y; g = o.ang + (R(5) - .5); }
      if (nat && q.from === 'edge' && R(7) < .4) { const at = floor(R(3) * N), m = 3 + floor(R(8) * 6), p = []; for (let j = at; j < min(N, at + m) && sp[j][4] === sp[at][4]; j++) { const d = (hash(j + k * 5, i) * 1.4 - .2) * D * .07 * (1 + ch); p.push(sp[j][0] + sp[j][2] * d, sp[j][1] + sp[j][3] * d); } if (p.length > 5) { s.line(p, w * .55, al * .2, c2); s.line(p, w * .22, al * .9, c2); s.line(p, w * .09, al, c); continue; } } // crawls along the edge
      const L = D * lerp(.1, .42, R(6)), p = [x, y], fork = 2 + floor(R(10) * 4); for (let j = 1; j <= K; j++) { const h = g + (hash(j + k * 31, i + 50) - .5) * 2.2; x += cos(h) * L / K * 1.3; y += sin(h) * L / K * 1.3; p.push(x, y); if (j === fork) { const b = g + (R(11) < .5 ? -1 : 1) * .9, l = L * .16; s.line([x, y, x + cos(b) * l, y + sin(b) * l, x + cos(b - .6) * l * 2, y + sin(b - .6) * l * 2], w * .13, al * .8, c2); } } s.line(p, w * .5, al * .2, c2); s.line(p, w * .2, al * .9, c2); s.line(p, w * .09, al, c); s.soft(A[0] + (p[0] - A[0]), p[1], w * .6, al * .7, c); s.dot(x, y, w * .09, al, c);
    }
  },
  magic({ s, t, c, c2, D, Z, ch, o, each, go, flick }) { // glowing butterflies
    each('3', (i, a, R, P) => {
      go(P, a, R, i, () => { const b = R(5) * TAU, w = a * 7 + R(6) * 9; o.x = P[0] + cos(b) * D * .5 * a + sin(w) * D * .16; o.y = P[1] + sin(b) * D * .4 * a + cos(w * 1.4) * D * .12 - a * D * .25; o.ang = cos(w) > 0 ? -.9 : -2.2; }); const z = Z * lerp(.07, .17, R(4)), al = min(1, a * 6, (1 - a) * 5) * flick(i), g = o.ang + PI / 2, fl = .18 + .82 * abs(sin(t * lerp(6, 11, R(7)) + i)), col = R(8) < .5 ? c : c2, co = R(8) < .5 ? c2 : c; s.soft(o.x, o.y, z * 9, al * .4, c2);
      for (const d of [-1, 1]) { s.shape(WING, o.x, o.y, z, g, al * .95, col, 0, d * fl, 1); s.shape(WING, o.x, o.y, z * .55, g, al, co, 0, d * fl, 1); } s.shape('M0 -2.600C.6 -1 .6 2 0 3.400C-.6 2 -.6 -1 0 -2.600ZM0 -2.600L-1 -4.600M0 -2.600L1 -4.600', o.x, o.y, z, g, al, WHITE, .35, 1, 1); for (let j = 0; j < 4; j++) { const k = (t * .9 + hash(j, i)) % 1; s.dot(o.x + (hash(j, i + 4) - .5) * z * 8, o.y + k * z * 14, z * .4 * (1 - k), al * (1 - k), j % 2 ? c : c2); }
    });
  },
  pulse({ s, q, t, sp, N, c, c2, D, Z, v, ch, flick }) { // thump-thump
    const T = t * v * .95, k0 = floor(T), f0 = T - k0, th = max(0, 1 - f0 * 7) + .7 * max(0, 1 - abs(f0 - .24) * 9), n = clamp(round(q.count / 25), 1, 4); s.soft(q.c[0], q.c[1], q.R * 1.5 + D * .4 * th, .12 + th * .22, c2);
    const ring = (e, w, al, col, spike) => { if (q.from === 'edge') runs(sp, N, (st, j) => { const p = [], m = j - st; for (let k = st; k < j; k++) { const u = (((k - st) / m - T * .55) % 1 + 1) % 1, w = u * 40, W = [0, .12, 0, -.16, .62, -.3, 0, .16, 0], h = spike && w < 8 ? lerp(W[floor(w)], W[floor(w) + 1], w % 1) * D : 0, z = e + h + (ch > .4 ? (hash(k, floor(t * 12)) - .5) * D * (ch - .4) * .2 : 0); p.push(sp[k][0] + sp[k][2] * z, sp[k][1] + sp[k][3] * z); } s.line(p, w, al, col, q.shut); }); else for (let j = 0, m = min(N, 8); j < m; j++) { const P = sp[floor(j * N / m)]; s.shape(SIGN.heart, P[0], P[1], max(.1, (e + Z) * .2), 0, al, col, w / max(.2, (e + Z) * .2), 1, 1); } };
    for (let b = 0; b <= n; b++) for (const d of [0, .24]) { const a = (T - (k0 - b) - d) / (n * .55 + .6); if (a <= 0 || a >= 1) continue; const e = 1 - (1 - a) ** 1.6; ring(q.form === 'suck' ? D * (1 - e) : D * e, Z * (d ? .28 : .55) * (1 - a * .8), (1 - a) ** 1.3 * flick(b), d ? c : c2); } ring(Z * .3 + D * .035 * th, Z * .3, .25, c2, true); ring(Z * .3 + D * .035 * th, Z * (.1 + .07 * th), 1, c, true);
    for (let i = 0, m = round(q.count / 6); i < m; i++) { const u = t * v * .4 + hash(i, 2), k = floor(u), a = u - k, P = sp[floor(hash(i + k * 91, 3) * N)]; s.shape(SIGN.heart, P[0] + P[2] * a * D * .8 + sin(a * 8 + i) * D * .04, P[1] + P[3] * a * D * .8 - a * D * .15, Z * lerp(.03, .07, hash(i, 4)) * (1 + th * .4), sin(a * 5 + i) * .4, sin(PI * a), i % 2 ? c : c2, 0, 1, 1); }
  },
  occult({ s, q, t, c, c2, D, Z, v, ch, nat, o, cx, cy, sp, N, go }) { // candles that float in a circle, joined by a star
    const n = clamp(round(q.count / 9), 3, 13), r = q.R + D * .42, w = t * v * .12, pos = []; for (let i = 0; i < n; i++) { if (nat) { const b = i / n * TAU - PI / 2 + w; o.x = cx + cos(b) * r; o.y = cy + sin(b) * r + sin(t * 1.4 + i * 2) * D * .03; } else go(sp[floor(hash(i, 3) * N)], (t * v * .12 + hash(i, 2)) % 1, j => hash(i, j), i); pos.push([o.x, o.y]); }
    if (nat) { const k = max(2, floor(n / 2 - .1)); s.ring(cx, cy, r, Z * .1, .6, c2); s.ring(cx, cy, r * 1.09, Z * .05, .5, c); for (let i = 0; i < n; i++) s.line([...pos[i], ...pos[(i + k) % n]], Z * .07, .4 + .25 * sin(t * 2 + i), c2); }
    pos.forEach(([x, y], i) => { const out = hash(floor(t * .35 + hash(i, 5)), i) < .08 + ch * .4, h = Z * lerp(.9, 1.5, hash(i, 6)), b = Z * .24, f = sin(t * 12 + i * 3) * .13 * (1 + ch * 2); s.rect(x - b, y, b * 2, h, 1, c); s.rect(x + b * .3, y, b * .7, h, .5, c2); s.shape(circ(5), x, y, b * .21, 0, 1, WHITE, 0, 1, .35); for (const d of [-.7, .5]) s.line([x + d * b, y, x + d * b, y + h * lerp(.25, .6, hash(i, d * 9 + 8 | 0))], b * .45, 1, c); s.line([x, y, x, y - b * .9], b * .2, 1, INK);
      if (out) for (let j = 0; j < 4; j++) { const k = (t * .5 + j / 4) % 1; s.soft(x + sin(k * 7 + i) * b, y - b - k * h * 1.4, b * (.6 + k), (1 - k) * .5, '#8a908c'); } else { s.soft(x, y - b * 2.2, Z * 1.6, .55 + f, c2); s.shape(FLAME, x + f * b, y - b * 2.5, b * .46, f, 1, HOT, 0, .75, 1.15 + f); s.shape(FLAME, x + f * b, y - b * 2, b * .25, f, 1, WHITE, 0, .75, 1.1); } });
  },
  void({ s, q, t, c, c2, D, Z, v, ch, o, cx, cy, each, go, flick }) { // the opposite of a black hole: it spits everything out
    const r0 = q.R + D, p0 = 1 + .06 * sin(t * 7) + ch * .12 * sin(t * 23); s.soft(cx, cy, (q.R * .9 + D * .2) * p0, .55, c2); s.soft(cx, cy, (q.R * .5 + D * .1) * p0, .9, WHITE);
    for (let i = 0; i < 7; i++) { const b = -t * v * 1.1 + i * TAU / 7, p = []; for (let k = 0; k <= 14; k++) { const e = k / 14, g = b - e * 1.9, z = q.R * .2 + (r0 - q.R * .2) * e * (.8 + .12 * sin(t * 2 + i)); p.push(cx + cos(g) * z, cy + sin(g) * z); } s.line(p.slice(0, 18), Z * .34, .3 * flick(i), c); s.line(p.slice(14), Z * .13, .4 * flick(i), c2); }
    for (let i = 0; i < 3; i++) { const a = (t * v * .4 + i / 3) % 1; s.ring(cx, cy, q.R * .2 + r0 * .9 * a, Z * .3 * (1 - a), (1 - a) * .7, i % 2 ? c : c2); }
    each('1', (i, a, R, P) => { go(P, a, R, i, () => { const b = R(5) * TAU - a * 1.6, r = q.R * .15 + r0 * a ** .75 * lerp(.75, 1, R(6)); o.x = cx + cos(b) * r; o.y = cy + sin(b) * r; o.ang = b - .5; }); const z = Z * lerp(.35, .85, R(4)) * (.35 + a * .8), al = min(1, a * 8) * (1 - a ** 3) * flick(i), st = 1 + (1 - a) ** 2 * 2.4, k = R(8), col = R(10) < .3 ? WHITE : R(10) < .65 ? c : c2; if (k < .4) { const l = z * st * 1.6; s.line([o.x, o.y, o.x - cos(o.ang) * l, o.y - sin(o.ang) * l], z * .3, al, col); } else s.shape(k < .6 ? SIGN.star4 : k < .75 ? SIGN.gem : k < .88 ? circ(4.5) : SIGN.star5, o.x, o.y, z * .2, o.ang, al, col, 0, st, 1 / sqrt(st)); });
  },
  rift({ s, t, c, c2, D, Z, v, ch, o, each, go, flick }) { // doors to somewhere else
    each('9', (i, a, R, P) => {
      go(P, a, R, i, () => { const r = D * lerp(.3, .75, R(6)); o.x = P[0] + P[2] * r; o.y = P[1] + P[3] * r; }); const { x, y } = o, op = min(1, a * 6, (1 - a) * 6), r = (D * .1 + Z * 1.1) * lerp(.7, 1.15, R(4)) * op, f = flick(i); if (r < .5) return; const O = (k, g, n) => { const p = []; for (let j = 0; j < n; j++) { const b = j / n * TAU, w = 1 + .04 * sin(b * 5 + t * 6 + g) * (1 + ch * 3); p.push(x + cos(b) * r * .68 * k * w, y + sin(b) * r * k * w); } return p; };
      s.soft(x, y, r * 1.8, .5 * f, c2); s.fill(O(1, 0, 26), 1, '#07000e'); for (let j = 0; j < 5; j++) { const p = []; for (let m = 0; m <= 10; m++) { const e = m / 10, b = j * TAU / 5 + t * v * 2.6 + e * 2.6; p.push(x + cos(b) * r * .62 * (1 - e), y + sin(b) * r * .92 * (1 - e)); } s.line(p, r * .06, .6 * f, j % 2 ? c : c2); }
      const k = R(8), pop = sin(PI * clamp((a - .25) * 2, 0, 1)); if (pop > .02) { if (k < .35) eye(s, x + sin(t * 2 + i) * r * .08, y, r * .5, pop, 1, c, c2, sin(t * 1.7 + i)); else if (k < .68) for (const d of [-.5, .1, .6]) twist(s, x + d * r * .3, y + r * .2, r * 1.5 * pop, r * .3, d * 1.3 - PI / 2, t * 5 + d * 4, 1, c2); else if (k < .8) fig(s, F.duck, x, y + r * (.5 - pop * .4), r * .1, sin(t * 5) * .2, 1, GOLD, HOT); else fig(s, k < .9 ? F.skull : F.demon, x, y, r * .11 * pop, sin(t * 3) * .15, 1, c, c2); }
      s.line(O(1, 0, 26), r * .3, .35 * f, c2, true); s.line(O(1, 0, 26), r * .1, f, c, true); s.line(O(1.16, 3, 20), r * .05, .7 * f, c2, true); for (let j = 0; j < 6; j++) { const e = (t * v * .8 + hash(j, i)) % 1, b = hash(j, i + 3) * TAU + e * 2; s.dot(x + cos(b) * r * .7 * (1 + e * .8), y + sin(b) * r * (1 + e * .8), r * .05 * (1 - e), 1, j % 2 ? c : c2); }
    });
  },
  crystals({ s, t, c, c2, D, Z, v, o, each, go, flick }) { // cut gems, turning and gleaming
    each('3', (i, a, R, P) => {
      go(P, a, R, i, () => { const b = atan2(P[3], P[2]) + (R(5) - .5), r = D * lerp(.2, .95, R(6)) * (.6 + .4 * min(1, a * 3)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r + sin(t * 1.5 + i) * D * .05; }); const z = Z * lerp(.08, .2, R(4)) * min(1, a * 5, (1 - a) * 5), k = floor(R(8) * 3), sp = cos(t * v * lerp(.8, 2, R(7)) + i), sx = .35 + .65 * abs(sp), g = sin(t + i) * .25; if (z < .02) return; const f = flick(i), col = R(10) < .5 ? c : c2, co = col === c ? c2 : c;
      s.soft(o.x, o.y, z * 10, .35 * f, c2); s.shape(GEMB[k], o.x, o.y, z, g, f, co, 0, sx, 1); s.shape(GEMB[k], o.x - z * .5 * sx, o.y - z * .6, z * .62, g, f * .95, col, 0, sx, 1); s.shape(GEMS[k], o.x, o.y, z, g, .75, WHITE, .28, sx, 1); if (abs(sp) > .93) s.shape(SIGN.star4, o.x + z * 2, o.y - z * 2.4, z * .8 * (abs(sp) - .93) * 14, t, 1, WHITE, 0, 1, 1);
    });
  },
  glitch({ s, q, t, sp, N, c, c2, D, Z, v, ch, o, each, go }) { // the whole outline tears apart like a bad TV signal
    const T = floor(t * lerp(3, 16, ch) * (.4 + v * .6)), band = max(4, Z * 1.6), mad = hash(T, 1) < .25 + ch * .5 ? 1 : .25; let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity; for (const p of sp) { y0 = min(y0, p[1]); y1 = max(y1, p[1]); x0 = min(x0, p[0]); x1 = max(x1, p[0]); }
    if (q.from === 'edge') [[c2, -1], ['#ff2f6d', 1], [c, 0]].forEach(([col, d], m) => runs(sp, N, (st, j) => { const p = []; for (let k = st; k < j; k++) { const b = floor((sp[k][1] + T * 3) / band), tear = hash(b, T + 5) < .3 * mad + .08 ? (hash(b, T + m) - .5) * D * (.35 + ch * 1.1) * mad : 0, X = sp[k][0] + d * D * .05 * (.5 + mad) + tear; if (p.length) p.push(X, p[p.length - 1]); p.push(X, sp[k][1]); } s.line(p, Z * (m === 2 ? .16 : .2), m === 2 ? .95 : .75, col, q.shut); }));
    for (let i = 0; i < 5; i++) { const y = lerp(y0 - D * .4, y1 + D * .4, (t * v * .17 + i / 5) % 1); s.rect(x0 - D * .6, y, x1 - x0 + D * 1.2, max(.6, Z * (i % 2 ? .06 : .3)), i % 2 ? .4 : .16, i % 2 ? c : c2); } each('1', (i, a, R, P) => { if (hash(T, i) < .45) return; go(P, a, R, i, () => { o.x = P[0] + (hash(T, i + 3) - .5) * D * 1.2; o.y = P[1] + (hash(T, i + 6) - .5) * D * .8; }); const g = max(1.5, Z * .16); for (let j = 0; j < 3; j++) s.rect(o.x + (hash(j, i + T) * 6 | 0) * g, o.y + j * g, g * (1 + (hash(j, T + i) * 4 | 0)), g, .9, hash(j + T, i) < .4 ? c : hash(j + T, i) < .8 ? c2 : WHITE); });
  },
  code({ s, t, c, c2, D, Z, v, o, each, nat, base, go, flick }) { // circuit lines that grow out and carry sparks
    each('2', (i, a, R, P) => {
      const B = base(P, i); let x = B.x, y = B.y, g = round(B.b / (PI / 4)) * PI / 4; if (!nat) { go(P, a * .5, R, i); x = o.x; y = o.y; g = round(o.ang / (PI / 4)) * PI / 4; } const p = [x, y], n = 3 + floor(R(5) * 3), L = D * lerp(.45, 1.05, R(4)), grow = min(1, a * 2.6), al = min(1, (1 - a) * 4) * flick(i), w = Z * .1; let left = L * grow; for (let k = 0; k < n && left > 0; k++) { const l = min(left, L / n * lerp(.7, 1.3, hash(k, i))); left -= l; x += cos(g) * l; y += sin(g) * l; p.push(x, y); g += (k % 2 ? -1 : 1) * (R(6) < .5 ? -1 : 1) * PI / 4; }
      s.line(p, w * 2.6, al * .2, c2); s.line(p, w, al * .9, c2); s.dot(p[0], p[1], w * 1.2, al, c); if (grow === 1) { if (R(7) < .3) { const z = Z * .26; s.rect(x - z, y - z, z * 2, z * 2, al, c2); s.rect(x - z * .6, y - z * .6, z * 1.2, z * 1.2, al, INK); for (let j = -1; j < 2; j++) { s.rect(x + j * z * .6 - w * .3, y - z * 1.5, w * .6, z * .5, al, c); s.rect(x + j * z * .6 - w * .3, y + z, w * .6, z * .5, al, c); } } else s.ring(x, y, w * 2, w * .8, al, c); } else s.soft(x, y, w * 4, al * .8, c);
      const u = (t * v * .9 + R(8)) % 1 * (p.length / 2 - 1), j = floor(u) * 2; if (j + 3 < p.length) { const X = lerp(p[j], p[j + 2], u % 1), Y = lerp(p[j + 1], p[j + 3], u % 1); s.soft(X, Y, w * 3.6, al * .8, c); s.dot(X, Y, w * .9, al, WHITE); }
    });
  },
  tentacles({ s, q, t, sp, N, c, c2, D, Z, v, ch, base }) { // thorns, leaves and roses
    const K = 15; for (let i = 0, n = clamp(round(q.count / 6), 1, 34); i < n; i++) {
      const P = sp[floor((i + hash(i, 3) * .6) * N / n) % N], B = base(P, i), L = D * lerp(.5, 1.1, hash(i, 5)), side = hash(i, 6) < .5 ? -1 : 1, w = Z * lerp(.16, .26, hash(i, 7)), pts = []; let x = B.x, y = B.y, g = B.b; for (let k = 0; k <= K; k++) { const a = k / K; g = B.b + B.curl * a + side * (a * a * 2.6 - a * .7) + sin(t * v * 1.1 + i * 2 - a * 3) * a * (.12 + ch * 1.4); if (k) { x += cos(g) * L / K; y += sin(g) * L / K; } pts.push([x, y, g]); }
      pts.forEach(([X, Y, G], k) => { if (k < 2 || k > K - 1) return; const d = k % 2 ? 1 : -1, e = w * (1.4 - k / K); s.fill([X + cos(G) * e * .7, Y + sin(G) * e * .7, X - cos(G) * e * .7, Y - sin(G) * e * .7, X + cos(G + d * 1.3) * e * 2.3, Y + sin(G + d * 1.3) * e * 2.3], 1, c); if (k % 4 === i % 4) { const b = G - d * (.9 + .15 * sin(t * 2 + k + i)), z = Z * .11; s.shape(SIGN.leaf, X + cos(b) * z * 5, Y + sin(b) * z * 5, z, b, 1, k % 8 < 4 ? c : c2, 0, 1, 1); } }); s.fill(taper(pts, w * 2), 1, c2);
      if (hash(i, 8) < .45) { const z = Z * .34 * (.85 + .15 * sin(t * v + i)), r = '#ff2f4f'; for (let j = 0; j < 5; j++) { const b = j * TAU / 5 + i; s.dot(x + cos(b) * z * .62, y + sin(b) * z * .62, z * .6, 1, j % 2 ? r : '#c4142f'); } s.dot(x, y, z * .6, 1, r); s.shape('M0 0A1 1 0 0 1 2 0A2 2 0 0 1 -2 0A3 3 0 0 1 4 0', x, y, z * .16, i, 1, '#7a0c1e', .9, 1, 1); }
    }
  },
  eyes({ s, t, c, c2, D, Z, ch, o, each, go, flick }) { // something is watching from the dark
    each('4', (i, a, R, P) => {
      go(P, a, R, i, () => { const b = R(5) * TAU, r = D * .7 * sqrt(R(6)); o.x = P[0] + cos(b) * r + P[2] * D * .15; o.y = P[1] + sin(b) * r + P[3] * D * .15; }); const z = Z * lerp(.3, .75, R(4)), op = min(1, a * 8, (1 - a) * 8, abs(((a * 2.7 + R(7)) % 1) - .5) * 16), way = floor(R(8) * 3), look = (hash(floor(t * lerp(.7, 5, ch)), i) - .5) * z * .5, f = flick(i), tilt = (R(9) - .5) * .3; if (op < .04) return;
      s.soft(o.x, o.y, z * 4, .4 * op * f, c2); for (const d of way === 2 ? [-1.5, 0, 1.5] : [-1, 1]) { const X = o.x + cos(tilt) * d * z * 1.25, Y = o.y + sin(tilt) * d * z * 1.25 - (way === 2 && !d ? z * .9 : 0), g = tilt + (d > 0 ? -1 : d < 0 ? 1 : 0) * .38, p = []; for (let j = 0; j < 14; j++) { const b = j / 14 * TAU, h = sin(b) < 0 && way !== 1 ? .28 : .62, u = cos(b) * z, w = sin(b) * z * h * op; p.push(X + cos(g) * u - sin(g) * w, Y + sin(g) * u + cos(g) * w); } s.soft(X, Y, z * 1.7, .6 * f, c2); s.fill(p, f, way === 1 ? c2 : c); if (way === 1) s.dot(X + look, Y, z * .2, 1, c); else s.shape(SIGN.leaf, X + look, Y + z * .08, z * .085, PI / 2, 1, INK, 0, op, .75); }
    });
  },
  maws({ s, q, t, sp, N, c, c2, D, Z, v, ch, base, flick }) { // hungry plants on long stems
    for (let i = 0, n = clamp(round(q.count / 8), 1, 18); i < n; i++) {
      const P = sp[floor((i + .2 + hash(i, 3) * .5) * N / n) % N], B = base(P, i), T = t * v * lerp(.5, 1.5, ch) * lerp(.8, 1.2, hash(i, 1)) + hash(i, 2) * 5, f = T % 1, lunge = f < .55 ? 0 : f < .68 ? (f - .55) / .13 : 1 - (f - .68) / .32, open = f < .6 ? .25 + .5 * min(1, f * 2.2) : f < .7 ? max(0, .75 - (f - .6) * 12) : .05 + .2 * abs(sin(t * 16)), L = D * lerp(.4, .75, hash(i, 5)) * (1 + lunge * .35), K = 10, pts = []; let x = B.x, y = B.y, g = B.b; for (let k = 0; k <= K; k++) { const a = k / K; g = B.b + B.curl * a + sin(a * 5 + t * v * 1.5 + i * 2) * .75 * (1 - lunge * .7) * (a + .2); if (k) { x += cos(g) * L / K; y += sin(g) * L / K; } pts.push([x, y, g]); } const z = Z * lerp(.15, .25, hash(i, 4)), G = g, al = flick(i);
      s.line(pts.flatMap(p => [p[0], p[1]]), z * 1.5, 1, c2); for (const k of [3, 6]) { const m = k === 3 ? 1 : -1; s.shape(SIGN.leaf, pts[k][0] + cos(pts[k][2] + m) * z * 2.6, pts[k][1] + sin(pts[k][2] + m) * z * 2.6, z * .6, pts[k][2] + m, 1, c2, 0, 1, 1); } const X = x + cos(G) * z * 3.6, Y = y + sin(G) * z * 3.6; s.shape(circ(3.4), X, Y, z, G, al, '#3a0410', 0, 1, .35 + open * .7); if (open > .4) twist(s, x + cos(G) * z * 2, y + sin(G) * z * 2, z * 8, z * 1.6, G, t * 9 + i, al, '#ff4f7d'); for (const d of [1, -1]) { s.shape(TEETH, X, Y, z, G - d * open, al, c, 0, 1, d); s.shape(JAW, X, Y, z, G - d * open, al, c2, 0, 1, d); s.shape(circ(.7, -1, -2) + circ(.5, 1.4, -1.8) + circ(.4, -2.8, -1), X, Y, z, G - d * open, al * .8, c, 0, 1, d); }
    }
  },
  ghosts({ s, q, t, c, c2, D, Z, v, ch, nat, o, cx, cy, each, go, flick }) { // they race around and scream
    each('4', (i, a, R, P) => {
      const dir = R(7) < .5 ? -1 : 1, b0 = R(5) * TAU, r0 = q.R * .9 + D * lerp(.1, .85, R(6)), at = e => { const b = b0 + dir * e * 2.6, r = r0 + sin(e * 11 + i) * D * .09 * (1 + ch * 2); return [cx + cos(b) * r, cy + sin(b) * r, b + dir * PI / 2]; }; const K = 10, pts = [], z = Z * lerp(.45, .9, R(4)), al = min(1, a * 6, (1 - a) * 5) * .85 * flick(i);
      if (nat) for (let k = 0; k <= K; k++) pts.push(at(a - k * .019)); else { go(P, a, R, i); for (let k = 0; k <= K; k++) pts.push([o.x - cos(o.ang) * k * z * .6 + sin(t * 7 - k * .8 + i) * k * z * .05, o.y - sin(o.ang) * k * z * .6 + cos(t * 7 - k * .8) * k * z * .05, o.ang]); }
      const [x, y, g] = pts[0], A = (u, w) => [x + cos(g) * u * z - sin(g) * w * z, y + sin(g) * u * z + cos(g) * w * z], m = .5 + .5 * abs(sin(t * 8 + i)); s.soft(x, y, z * 2.6, al * .4, c2); s.fill(taper(pts, z * 1.7), al * .5, c2); s.fill(taper(pts, z * 1.25), al, c); s.dot(x, y, z * .85, al, c); for (const d of [-.34, .34]) s.dot(...A(.28, d), z * .19, al, INK); s.shape(circ(5), ...A(-.32, 0), z * .062, g, al, INK, 0, m + .3, .8);
    });
  },
  skulls({ s, q, t, sp, N, c, c2, D, Z, v, ch, o, base, each, go, flick }) { // hands clawing their way out, with loose bones
    for (let i = 0, n = clamp(round(q.count / 6), 1, 22); i < n; i++) {
      const u = t * v * .22 + hash(i, 2), k0 = floor(u), a = u - k0, R = j => hash(i * 13 + k0 * 71, j), P = sp[floor((i + R(3) * .8) * N / n) % N], B = base(P, i), up = min(1, a * 4, (1 - a) * 4), z = Z * lerp(.5, .8, R(4)), L = (D * lerp(.2, .5, R(5)) + z) * up, g = B.b + sin(t * v * 2 + i) * (.12 + ch * .5), grab = .5 + .5 * sin(t * v * 3.2 + i * 2), x = B.x + cos(g) * L, y = B.y + sin(g) * L, nx = -sin(g), ny = cos(g); if (up < .05) continue; s.soft(B.x, B.y, z * 1.8, up * .5, c2);
      for (const d of [-.16, .16]) s.line([B.x - cos(g) * z * .5 + nx * d * z, B.y - sin(g) * z * .5 + ny * d * z, x + nx * d * z * .8, y + ny * d * z * .8], z * .17, 1, d < 0 ? c : c2); s.dot(x, y, z * .2, 1, c); for (let j = 0; j < 5; j++) { const th = j === 4, b = g + (th ? 1.15 : (j - 1.5) * .3), l = z * (th ? .42 : .62 - abs(j - 1.4) * .04), bend = (th ? -1.4 : j < 2 ? .5 : -.5) * grab, X = x + cos(b) * l, Y = y + sin(b) * l, X2 = X + cos(b + bend) * l * .7, Y2 = Y + sin(b + bend) * l * .7, b3 = b + bend * 2, X3 = X2 + cos(b3) * l * .55, Y3 = Y2 + sin(b3) * l * .55; s.line([x, y, X, Y, X2, Y2, X3, Y3], z * .13, flick(i), c); s.dot(X, Y, z * .11, 1, c2); s.dot(X2, Y2, z * .09, 1, c2); }
    }
    each('5', (i, a, R, P) => { go(P, a, R, i + 30, () => { const k = (R(5) - .5) * D; o.x = P[0] + k * a + P[2] * D * .2; o.y = P[1] + P[3] * D * .2 + D * lerp(1.6, 2.6, R(6)) * (a * a - a * .8); }); s.shape(BONE, o.x, o.y, Z * lerp(.05, .1, R(4)), a * 9 * (R(7) < .5 ? 1 : -1) + i, min(1, a * 7, (1 - a) * 5) * flick(i), R(8) < .7 ? c : c2, 0, 1, 1); });
  },
  bats({ s, t, c, c2, D, Z, v, ch, o, each, go, flick }) { // ravens, and the feathers they lose
    each('3', (i, a, R, P) => {
      const feather = R(9) < .25; go(P, a, R, i, () => { if (feather) { o.x = P[0] + (R(5) - .5) * D + sin(a * 9) * D * .12; o.y = P[1] - D * .3 + a * D; o.ang = sin(a * 9) * .8; return; } const b = R(5) * TAU, w = b + (R(6) - .5) * 4 * a, r = D * a * lerp(.7, 1.1, R(7)); o.x = P[0] + cos(w) * r; o.y = P[1] + sin(w) * r * .8 - a * D * .2; o.ang = w; }); const z = Z * lerp(.1, .22, R(4)), al = min(1, a * 7, (1 - a) * 5) * flick(i);
      if (feather) { s.shape(SIGN.leaf, o.x, o.y, z * .45, o.ang, al, c2, 0, 1, .7); s.line([o.x - cos(o.ang) * z * 2.6, o.y - sin(o.ang) * z * 2.6, o.x + cos(o.ang) * z * 2, o.y + sin(o.ang) * z * 2], z * .15, al, c); return; } const g = o.ang + PI / 2 + sin(t * 3 + i) * .15 * (1 + ch), f = sin(t * lerp(8, 13, R(8)) * (.5 + v * .5) + i), [wx, ww] = [.62 + .38 * f, 1]; s.soft(o.x, o.y, z * 8, al * .25, c2); fig(s, F.birdwings, o.x, o.y, z * 1.45, g, al, c2, c2, wx, ww); fig(s, F.birdwings, o.x, o.y, z * .95, g, al, c, c, wx, ww); fig(s, F.bird, o.x, o.y, z * .95, g, al, c, c2); s.dot(o.x + sin(g) * z * 2.7, o.y - cos(g) * z * 2.7, z * .3, al, '#ff2f3f');
    });
  },
  spiders({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, base, go, flick }) { // webs, each with its owner
    for (let i = 0, n = clamp(round(q.count / 9), 1, 12); i < n; i++) {
      const u = t * v * .07 + hash(i, 2), k0 = floor(u), a = u - k0, R = j => hash(i * 17 + k0 * 53, j), P = sp[floor((i + R(3) * .7) * N / n) % N], B = base(P, i); let x = B.x, y = B.y, g = B.b; if (!nat) { go(P, a, j => R(j), i); x = o.x; y = o.y; } const L = (D * .4 + Z * 1.4) * lerp(.7, 1.15, R(4)), m = 8, grow = min(1, a * 4), al = min(1, (1 - a) * 8) * flick(i), full = nat ? 2.5 : TAU * .875, at = (j, r) => { const b = g - full / 2 + full * j / (m - 1), w = r * L * lerp(.72, 1.1, hash(j, i + k0)) * (1 + sin(t * v * 2 + j + i) * (.012 + ch * .05)); return [x + cos(b) * w, y + sin(b) * w]; }, w = max(.5, Z * .05);
      for (let j = 0; j < m; j++) s.line([x, y, ...at(j, grow)], w, al * .9, c); for (let r = 1; r <= 5; r++) { const e = r / 5.4; if (e > grow) break; const p = [...at(0, e)]; for (let j = 1; j < m; j++) { const A = at(j - 1, e), C = at(j, e), M = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]; p.push(lerp(M[0], x, .13), lerp(M[1], y, .13), ...C); } s.line(p, w * .8, al * .8, r % 2 ? c2 : c); } for (let j = 0; j < 6; j++) { const d = at(1 + j, lerp(.3, .9, hash(j, i + 8)) * grow); s.soft(...d, Z * .14, al * (.5 + .5 * sin(t * 3 + j * 2)), WHITE); } const e = .45 + .4 * sin(t * v * .5 + i), j = 1 + (sin(t * v * .33 + i * 2) + 1) / 2 * (m - 3), S = at(j, e * grow); spider(s, ...S, Z * .09, atan2(S[1] - y, S[0] - x) + PI / 2, al, c, c2, t * v * .6);
    }
  },
  chains({ s, q, t, sp, N, c, c2, D, Z, v, ch, base, flick }) { // heavy spiked balls swinging wildly
    for (let i = 0, n = clamp(round(q.count / 10), 1, 16); i < n; i++) {
      const P = sp[floor((i + .4) * N / n) % N], B = base(P, i), z = Z * lerp(.14, .22, hash(i, 5)), L = D * lerp(.5, .85, hash(i, 4)), m = clamp(round(L / (z * 2.6)), 3, 12), sw = t * v * lerp(1.4, 2.2, hash(i, 6)) + i * 2, A = .55 + ch * 1.6, pts = []; let x = B.x, y = B.y; for (let k = 0; k <= m; k++) { const e = k / m, g = B.b + B.curl * e + sin(sw - e * .9) * A * (.55 + e * .45); pts.push([x, y, g]); x += cos(g) * L / m; y += sin(g) * L / m; } pts.forEach(([X, Y, g], k) => s.shape('M-4 -2H4A2 2 0 0 1 4 2H-4A2 2 0 0 1 -4 -2Z', X, Y, L / m * .115, g, flick(i), k % 2 ? c2 : c, 1.5, 1, k % 2 ? .35 : 1));
      const b = sin(sw - .9), r = cos(sw - .9) * 4; for (let j = 1; j < 4; j++) { const g = B.b + sin(sw - .9 - j * .13) * A; s.dot(B.x + cos(g) * L * .97, B.y + sin(g) * L * .97, z * 3, .13 * (1 - b * b), c2); } s.shape(SPIKE, x, y, z * 1.05, r, 1, c, 0, 1, 1); s.dot(x, y, z * 3.3, 1, c2); s.dot(x - z, y - z, z * .8, .8, c); for (let j = 0; j < 5; j++) { const g = r + j * TAU / 5; s.dot(x + cos(g) * z * 2, y + sin(g) * z * 2, z * .4, 1, INK); }
    }
  },
  toxic({ s, t, c, c2, D, Z, ch, o, each, go, flick }) { // a rolling cloud. Sometimes it has a face
    each('2', (i, a, R, P) => {
      go(P, a, R, i, () => { const b = atan2(P[3], P[2]) + (R(5) - .5) * 1.2 + sin(a * 4 + i) * .4, r = a * D * lerp(.4, .95, R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r + sin(t + i) * D * .03; }); const z = Z * lerp(1.4, 3, R(4)) * (.5 + a), al = sin(PI * a) ** .7 * flick(i), face = R(8) < .12; for (let j = 0; j < 3; j++) s.soft(o.x + cos(j * 2.1 + t * .8 + i) * z * .4, o.y + sin(j * 2.1 + t * .8 + i) * z * .35, z * .85, al * .36, j % 2 ? c : c2);
      if (face) { const w = z * .075; fig(s, F.skull, o.x, o.y, w, sin(t + i) * .2, al * .75, c, c2); } else if (R(8) > .6) { const k = (a * 3 + R(9)) % 1, r = Z * .3 * k; k < .85 ? s.ring(o.x + (R(10) - .5) * z, o.y - k * z * .4, r, max(.5, Z * .06), al, c) : [0, 1, 2, 3, 4].forEach(j => s.dot(o.x + (R(10) - .5) * z + cos(j * 1.26) * r * 1.4, o.y - k * z * .4 + sin(j * 1.26) * r * 1.4, Z * .05, al, c)); }
    });
  },
  gears({ s, t, c, c2, D, Z, v, ch, o, each, go, flick }) { // clocks that have lost their minds. Some melt
    each('4', (i, a, R, P) => {
      go(P, a, R, i, () => { const b = atan2(P[3], P[2]) + (R(5) - .5), r = D * lerp(.15, .9, R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r + sin(t * 1.3 + i) * D * .05; }); const r = Z * lerp(.45, 1, R(4)) * min(1, a * 7, (1 - a) * 7), melt = R(8) < .3, back = R(7) < .4 ? -1 : 1, T = t * v * back, f = flick(i), g = sin(t * 2 + i) * (.12 + ch * .4), x = o.x, y = o.y; if (r < .4) return; s.soft(x, y, r * 2, .3 * f, c2);
      const A = (b, k) => { const X = cos(b) * r * k, Y = sin(b) * r * k, U = cos(g) * X - sin(g) * Y, V = sin(g) * X + cos(g) * Y; return [x + U, y + V + (melt && V > 0 ? V * (.9 + .5 * sin(U / r * 4 + 1)) : 0)]; }, O = k => { const p = []; for (let j = 0; j < 24; j++) p.push(...A(j / 24 * TAU, k)); return p; }; if (!melt) { s.dot(...A(-PI / 2 - .6, 1.15), r * .24, f, c2); s.dot(...A(-PI / 2 + .6, 1.15), r * .24, f, c2); } s.fill(O(1), f, c2); s.fill(O(.82), f, '#0b100d'); for (let j = 0; j < 12; j++) s.line([...A(j * PI / 6, j % 3 ? .7 : .58), ...A(j * PI / 6, .77)], r * .07, f, c);
      s.line([x, y, ...A(T * 5 + i, .6)], r * .08, f, c); s.line([x, y, ...A(T * .8 + i, .42)], r * .13, f, c); s.line([x, y, ...A(floor(T * 8) * PI / 30 * 4, .68)], r * .04, f, '#ff4559'); s.dot(x, y, r * .1, f, c);
    });
  },
  bubbles({ s, t, c, c2, D, Z, v, ch, o, each, go, flick }) { // jellyfish
    each('4', (i, a, R, P) => {
      const B = t * v * 3 + i * 2, beat = sin(B); go(P, a, R, i, () => { o.x = P[0] + sin(a * 5 + R(5) * TAU) * D * .16 + (R(6) - .5) * D * .4; o.y = P[1] - a * D * lerp(.5, 1.1, R(7)) - beat * Z * .1; o.ang = -PI / 2 + cos(a * 5 + R(5) * TAU) * .35; }); const z = Z * lerp(.09, .2, R(4)), g = o.ang + PI / 2, al = min(1, a * 6, (1 - a) * 5) * flick(i), cs = cos(g), sn = sin(g), A = (u, w) => [o.x + (cs * u - sn * w) * z, o.y + (sn * u + cs * w) * z]; s.soft(o.x, o.y, z * 10, al * .4, c2);
      for (let j = 0; j < 6; j++) { const p = []; for (let k = 0; k < 8; k++) p.push(...A((j - 2.5) * 1.4 * (1 - beat * .12) + sin(B - k * .7 + j) * k * (.14 + ch * .3), 1 + k * (1.1 + (j % 2) * .35))); s.line(p, z * (j % 2 ? .3 : .6), al * .7, j % 2 ? c : c2); } s.shape(BELL, o.x, o.y, z, g, al * .75, c2, 0, 1 - beat * .13, 1 + beat * .13); s.shape(BELL, ...A(0, -.9), z * .62, g, al * .7, c, 0, 1 - beat * .13, 1); for (const d of [-1.4, 0, 1.4]) s.dot(...A(d, -1.4 - (d ? 0 : .7)), z * .4, al, WHITE);
    });
  },
  ducks({ s, t, c, c2, D, Z, ch, o, each, go, flick }) { // run
    each('4', (i, a, R, P) => {
      const k = R(5) < .5 ? -1 : 1; go(P, a, R, i, () => { const u = a < .3 ? a * .25 : .075 + (a - .3) * 1.32; o.x = P[0] + P[2] * D * .15 + k * (u - .2) * D * lerp(.9, 1.5, R(6)); o.y = P[1] + P[3] * D * lerp(.1, .6, R(8)) - abs(sin(a * 26)) * Z * .22; }); const z = Z * lerp(.11, .22, R(4)), al = min(1, a * 8, (1 - a) * 6) * flick(i), g = k * (a < .3 ? -.15 : .16) + sin(t * 14 + i) * (.04 + ch * .25), col = R(10) < .6 ? WHITE : c, fl = sin(t * 17 + i); fig(s, F.goose, o.x, o.y, z, g, al, col, c2, k); fig(s, F.goosewing, o.x - k * z * .4, o.y, z * .9, g - k * fl * .5, al, col, c2, k, .4 + .8 * abs(fl));
      if ((t * 1.7 + R(7)) % 1 < .35) for (let j = 0; j < 3; j++) { const b = -.25 + (j - 1) * .45, X = o.x + k * z * 6.8, Y = o.y - z * 3.8; s.line([X + k * cos(b) * z, Y + sin(b) * z, X + k * cos(b) * z * 3, Y + sin(b) * z * 3], z * .5, al, '#ff4559'); }
    });
  },
};
