// Particles. Everything is a pure function of time, so nothing is simulated or stored, and a worker can draw it on another processor core.
// A "spec" (made in render.js) holds the settings plus where particles start: spots = [x, y, normal x, normal y, contour].
import { hash, ngon, circ, F, fig, eye, maw, spider, SIGN, FLAKES, COGS, comboFor } from './rare.js';
import { TWO, crack } from './types.js';
import { FRESH } from './fresh.js';
import { blast, tear, realBat, CLUSTERS, popup, WHEELS, mesh } from './kinds.js';
import { ALL, BIG as HUGE, RATE, LASTS, own, little } from './bestiary.js';
const TAU = Math.PI * 2, { sin, cos, floor, round, min, max, sqrt, atan2, hypot, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const STILL = 7.3; // the moment used for pictures and when movement is off

export const GROUPS = {
  'Fire and sky': { embers: 'Embers', sparks: 'Sparks', flames: 'Flames', smoke: 'Smoke', boom: 'Explosion', wind: 'Wind', snow: 'Snow', stars: 'Twinkle stars', fireflies: 'Fireflies', clouds: 'Clouds', celestial: 'Celestial', meteor: 'Meteors' },
  Power: { lightning: 'Lightning', magic: 'Magic', pulse: 'Pulse', occult: 'Occult', void: 'Black hole', rift: 'Rift', crystals: 'Crystals', glitch: 'Glitch', code: 'Code rain', magnet: 'Magnetic', shards: 'Shards', songs: 'Songs' },
  Creepy: { tentacles: 'Tentacles', eyes: 'Eyes', maws: 'Maws', ghosts: 'Ghosts', skulls: 'Skulls', bats: 'Bats', spiders: 'Spiders', chains: 'Chains', toxic: 'Toxic drips', blood: 'Blood', pumpkin: 'Pumpkins', masks: 'Theater masks' },
  Nature: { leaf: 'Leaves', wild: 'Wilderness', bees: 'Bees' },
  Odd: { gears: 'Clockwork', bubbles: 'Bubbles', ducks: 'Rubber ducks', money: 'Money', holiday: 'Holidays', dig: 'Excavation' },
};
export const KINDS = Object.assign({}, ...Object.values(GROUPS)), MOST = 4; // how many kinds can be mixed
export const FORMS = { natural: 'Normal', stream: 'Streams', vortex: 'Vortex', orbit: 'Orbit', burst: 'Burst out', suck: 'Suck in', fountain: 'Fountain', swarm: 'Swarm' };
export const FROM = { edge: 'Whole edge', corners: 'Corners', inside: 'Inside', centre: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left side', right: 'Right side', custom: 'My spots' };

// ---------- signs for Occult and Code rain, drawn on a grid from -5 to 5 ----------
const RUNES = [ngon(5, 2), ngon(3, 1) + 'M-3 1H3', ngon(3, 1, 5, PI / 2) + 'M-3 -1H3', circ(3, 0, -1) + 'M0 2V5M-2 3.8H2', circ(4.5) + circ(1.2), 'M-3 -5V5M-3 -5L3 -1.5L-3 1.5', 'M-3 5V-5L3 5V-5', 'M0 -5V5M-3.5 -2L0 -5L3.5 -2', 'M-3 -5L3 0L-3 5M3 -5L-3 0L3 5', 'M3 -4.5A5 5 0 1 0 3 4.5A4 4 0 1 1 3 -4.5', 'M0 -5V5M-4 -1.5L4 1.5M-4 1.5L4 -1.5', 'M-5 0Q0 -5 5 0Q0 5 -5 0Z' + circ(1.4), 'M-4 -4V0A4 4 0 0 0 4 0V-4M0 -5V5',
  // alchemy: fire, water, air, earth, sulfur, mercury, salt, gold, silver, copper, iron, tin, lead, antimony, philosopher's stone
  ngon(3, 1), ngon(3, 1, 5, PI / 2), ngon(3, 1) + 'M-4.500 .3H4.500', ngon(3, 1, 5, PI / 2) + 'M-4.500 -.3H4.500', ngon(3, 1, 3, -PI / 2, 0, -2) + 'M0 -.5V5M-2 2.500H2', circ(2.2, 0, -.8) + 'M0 1.400V5M-1.800 3.200H1.800M-2.200 -5A2.200 2.200 0 0 0 2.200 -5', circ(4) + 'M-4 0H4', circ(4.2) + circ(.5), 'M-1.500 -4.500A4.700 4.700 0 1 1 -1.500 4.500A5.500 5.500 0 0 0 -1.500 -4.500Z', circ(2.6, 0, -2.2) + 'M0 .4V5M-2.200 2.700H2.200', circ(2.8, -1.4, 1.6) + 'M.6 -.4L4.600 -4.400M1.600 -4.600H4.700V-1.500', 'M-3.500 -3.500A2.600 2.600 0 1 1 -1.500 1.500H4M2.300 -4.500V5', 'M-3 -3.500H1.500M-1 -5V4M-1 -.5A2.400 2.400 0 1 1 2.500 2.500L1.500 4.500', circ(2.6, 0, 2.2) + 'M0 -.4V-5M-2.200 -2.700H2.200', circ(5) + ngon(3, 1, 4.8) + 'M-2.200 -1.600H2.200V2.400H-2.200Z' + circ(1.8, 0, .4),
  // spirit: yin and yang, spiral, triquetra, lotus, third eye, infinity, moon phases, hexagram, flower of life, tree
  circ(5) + 'M0 -5A2.500 2.500 0 0 1 0 0A2.500 2.500 0 0 0 0 5' + circ(.6, 0, -2.5) + circ(.6, 0, 2.5), 'M0 0A1 1 0 0 1 2 0A2 2 0 0 1 -2 0A3 3 0 0 1 4 0A4 4 0 0 1 -4 0A4.600 4.600 0 0 1 5 -1', 'M0 -5C4 -2 4 2 -4.300 2.800C-3 -2 1.500 -3 4.300 2.800C-4 2 -4 -2 0 -5Z', 'M0 4C-3 1 -2 -2.500 0 -5C2 -2.500 3 1 0 4C-4 4 -5 1 -5 -1.500C-2.500 -1.500 -.8 1 0 4C.8 1 2.500 -1.500 5 -1.500C5 1 4 4 0 4', 'M-5 1Q0 -4.500 5 1Q0 5 -5 1Z' + circ(1.3, 0, .8) + 'M0 -5V-3.200M-3 -4.300L-2.200 -2.700M3 -4.300L2.200 -2.700', 'M0 0C2 -3.500 5 -3 5 0C5 3 2 3.500 0 0C-2 -3.500 -5 -3 -5 0C-5 3 -2 3.500 0 0', circ(1.8) + 'M-3 -2A2.300 2.300 0 1 0 -3 2A3.600 3.600 0 0 1 -3 -2M3 -2A2.300 2.300 0 1 1 3 2A3.600 3.600 0 0 0 3 -2', ngon(3, 1) + ngon(3, 1, 5, PI / 2), circ(2.2) + [0, 1, 2, 3, 4, 5].map(i => circ(2.2, +(cos(i * PI / 3) * 2.2).toFixed(2), +(sin(i * PI / 3) * 2.2).toFixed(2))).join(''), 'M0 5V-4M0 2L-3.500 -1.500M0 2L3.500 -1.500M0 -.5L-2.500 -3M0 -.5L2.500 -3M0 5L-2 4M0 5L2 4'];
const CIRCLE = circ(5) + circ(4.3) + ngon(3, 1, 4.3) + ngon(3, 1, 4.3, PI / 2) + circ(1.5), BITS = ['M-2 -4H2V4H-2Z', 'M-1.5 -2.5L0 -4V4M-2 4H2', 'M-2 -4H2L-1 4', 'M-2 -4V4M2 -4V4M-2 0H2', 'M2 -4H-2V0H2V4H-2', 'M-2 0H2M0 -2.5V2.5'];

// ---------- formations: where a particle is at age a (0..1) ----------
function fly(q, o, P, a, R, t, i) {
  const D = q.spread, cx = q.c[0], cy = q.c[1]; let x = P[0], y = P[1], ang = 0;
  switch (q.form) {
    case 'stream': { const d = q.dir, w = (R(5) - .5) * D * .2 + sin(a * 6 + R(6) * 2) * D * .07; x += cos(d) * a * D * 1.2 - sin(d) * w; y += sin(d) * a * D * 1.2 + cos(d) * w; ang = d; break; }
    case 'vortex': { const dx = x - cx, dy = y - cy, b = atan2(dy, dx) + a * (2.6 + R(5) * 1.4), r = hypot(dx, dy) * (1 - a * .25) + a * D * (.5 + R(6) * .5); x = cx + cos(b) * r; y = cy + sin(b) * r; ang = b + PI / 2 - .25; break; }
    case 'orbit': { const r = q.R + D * (.12 + hash(i, 6) * .55), b = hash(i, 5) * TAU + t * q.v * (.5 + hash(i, 7) * .5); x = cx + cos(b) * r; y = cy + sin(b) * r; ang = b + PI / 2; break; }
    case 'burst': { const b = (hypot(x - cx, y - cy) < 1 ? R(9) * TAU : atan2(y - cy, x - cx)) + (R(5) - .5) * .7, r = D * (1 - (1 - a) * (1 - a)) * lerp(.6, 1.1, R(6)); x += cos(b) * r; y += sin(b) * r; ang = b; break; }
    case 'suck': { const b = (hypot(x - cx, y - cy) < 1 ? R(9) * TAU : atan2(y - cy, x - cx)) + (R(5) - .5) * .5, r = D * lerp(.6, 1.1, R(6)), e = a * a, w = e * .9, dx = (x + cos(b) * r - cx) * (1 - e), dy = (y + sin(b) * r - cy) * (1 - e); x = cx + dx * cos(w) - dy * sin(w); y = cy + dx * sin(w) + dy * cos(w); ang = b + PI + w; break; }
    case 'fountain': { const s = (R(5) - .5) * 1.1 * D, u = D * lerp(.7, 1.2, R(6)); x += s * a; y += u * 3.6 * (a * a - a); ang = atan2(u * (7.2 * a - 3.6), s); break; }
    case 'swarm': { const w = t * q.v * .9, k = D * .5; x += sin(w * (1 + hash(i, 5)) + hash(i, 6) * 9) * k + sin(w * 2.7 + i) * k * .4; y += cos(w * (1 + hash(i, 7)) + hash(i, 8) * 9) * k + cos(w * 2.3 + i * 2) * k * .4; ang = w * 2 + i; break; }
  }
  o.x = x; o.y = y; o.ang = ang; shake(q, o, t, i);
}
function shake(q, o, t, i) { if (q.ch <= .3) return; const j = (q.ch - .3) * (q.ch - .3) * q.spread * .75, n = floor(t * 14 + i * .37); o.x += (hash(n, i) - .5) * j; o.y += (hash(n, i + 99) - .5) * j; }

// ---------- drawing. s is a "sink": the canvas one below, or the SVG one in render.js ----------
export function emitParts(s, q, t) { one(s, q, t); if (q.more) for (const m of q.more) one(s, m, t); rares(s, q, t); }
// Nothing surprising happens in the first five seconds after opening an art. quiet = the moment from which it may. luck = another number every time the app starts, so it is never the same surprise at the same moment.
let quiet = 0, luck = 0; export const hush = (t, l = luck) => { quiet = t; luck = l; };
export const surprise = (kind, type, n = 0) => { const l = own(kind, type); return ALL[l[n % l.length]].f; };
const roll = (k, n, salt) => hash(floor(hash(k + n * 977, 700 + salt) * 1e9), 5); // one throw of the dice for every particle that appears
const life = k => lerp(1.6, 4, hash(k, 1)); // seconds a particle lives at speed 1, the same as in one() below
// The rare ones that are there right now. Every particle that appears has a chance to bring one: see RATE in bestiary.js. The drawing and the clicks that catch one both use this.
export function special(q, t) {
  const out = []; if (!q.rare || q.rare === 'off') return out; const still = t === STILL, lots = q.rare === 'lots'; if (still && !lots) return out; // pictures only show them when he asks for lots
  const all = [q, ...(q.more || [])]; let born = 0; for (const m of all) born += m.count * m.v * .39; const more = lots ? clamp(300 / born, 1, 10) : 1, pb = RATE.big * more, pk = pb + RATE.kind * more, ps = pk + RATE.small * more; // "lots" is ten times as often, but never so many that they hide the drawing
  all.forEach((m, mi) => {
    if (!m.spots.length) return; const salt = (q.seed || 0) % 9973 + mi * 131 + (still ? 0 : luck);
    for (let i = 0; i < m.count; i++) {
      const L = life(i) / m.v, u = t / L + hash(i, 2), now = floor(u);
      for (let n = now; (u - n) * L < LASTS.big; n--) {
        const dice = roll(i, n, salt); if (dice >= ps) continue; const size = dice < pb ? 'big' : dice < pk ? 'kind' : 'small', age = (u - n) * L, a = age / LASTS[size]; if (a >= 1 || (!still && t - age < quiet)) continue;
        const mine = floor(hash(i + n * 977, 31 + salt) * 1e9), R = j => hash(floor(hash(mine, j) * 1e9), j + 40), S = m.spots[floor(R(3) * m.spots.length)]; let id, x, y, r, e = min(1, a * 7, (1 - a) * 7);
        if (size === 'small') { id = little(m.kind, R(8), R(9)); r = m.size * lerp(.6, .95, R(4)); if (m.form === 'natural') { const b = atan2(S[3], S[2]) + (R(5) - .5), d = m.spread * a * lerp(.6, 1, R(6)); x = S[0] + cos(b) * d; y = S[1] + sin(b) * d - sin(PI * a) * m.spread * .2; } else { const o = { x: 0, y: 0, ang: 0 }; fly(m, o, S, a, R, t, i + 70); x = o.x; y = o.y; } }
        else { const g = size === 'big' && HUGE[floor(R(8) * HUGE.length)], l = g || own(m.kind, m.type); id = l[floor(R(9) * l.length)]; r = min(m.spread * .32 + m.size * .5, m.spread * .5 + m.size) * (g ? 1.3 : 1); x = S[0] + S[2] * m.spread * .5; y = S[1] + S[3] * m.spread * .5; }
        out.push({ id, q: m, t, x, y, r, a, e, c: m.color, c2: m.color2, n: floor(R(7) * 97) });
      }
    }
  });
  return out;
}
// Kinds that are mixed together can bring out a secret one, every few seconds.
function rares(s, q, t) {
  const l = special(q, t); for (const o of l) { o.s = s; ALL[o.id].f(o); }
  if (!q.more || !q.rare || q.rare === 'off') return; const still = t === STILL, lots = q.rare === 'lots'; if (still && !lots) return;
  const all = [q, ...q.more], combos = comboFor(all.map(m => m.kind)); if (!combos.length) return; const P = lots ? 3.6 : 5, odds = lots ? 1 : .22;
  for (let i = 0; i < (lots ? 2 : 1); i++) {
    const o0 = hash(q.seed, 3) * 9 + i * .5, u = t / P + o0, k = floor(u), a = still ? .42 : u - k, R = j => hash(q.seed + k * 131 + i * 17, j); if (R(1) > odds || R(7) < (lots ? .07 : .1) || R(2) >= .7 || (!still && (k - o0) * P < quiet)) continue;
    const combo = combos[floor(R(4) * combos.length)], m = all.find(m => m.kind === combo.k[0]), S = m.spots[floor((lots ? (R(6) * .5 + i * .5) : R(6)) * m.spots.length)], r = min(m.spread * .32 + m.size * .5, m.spread * .5 + m.size) * 1.2, d = m.spread * .5;
    combo.f({ s, q: m, t, x: S[0] + S[2] * d, y: S[1] + S[3] * d, r, a, e: min(1, a * 7, (1 - a) * 7), c: m.color, c2: m.color2, n: k % 97 });
  }
}
function one(s, q, t) {
  const sp = q.spots, N = sp.length; if (!N) return;
  const { kind, color: c, color2: c2, spread: D, size: Z, v, ch } = q, nat = q.form === 'natural', calm = min(1, ch / .3), o = { x: 0, y: 0, ang: 0 }, [cx, cy] = q.c;
  const spot = r => sp[floor(r * N) % N], flick = i => ch > .45 && hash(floor(t * 16), i) < (ch - .45) * .8 ? .25 : 1;
  const each = (n, f) => { for (let k = 0; k < n; k++) { const u = t * v / life(k) + hash(k, 2), cy = floor(u), R = j => hash(k + cy * 977, j); f(k, u - cy, R, spot(R(3))); } };
  const go = (P, a, R, i, f) => { if (nat && f) { o.ang = 0; f(); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i); };
  const base = (P, i) => { const out = hypot(P[0] - cx, P[1] - cy) < 1 ? hash(i, 77) * TAU : atan2(P[1] - cy, P[0] - cx), b = nat ? (sp.length < 2 || q.from === 'centre' ? out : atan2(P[3], P[2])) : q.form === 'stream' ? q.dir : q.form === 'fountain' ? -PI / 2 + (hash(i, 78) - .5) * .9 : q.form === 'suck' ? out + PI : out; return { b, curl: q.form === 'vortex' || q.form === 'orbit' ? 2.2 : 0, x: q.form === 'suck' ? P[0] - cos(b) * D : P[0], y: q.form === 'suck' ? P[1] - sin(b) * D : P[1] }; }; // which way things grow out of the border
  const fresh = FRESH[kind], big = fresh ? fresh[(q.type || 1) - 1] || fresh[0] : q.type === 2 ? TWO[kind] : BIG[kind]; if (big) return big({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, calm, o, cx, cy, spot, flick, go, base, each: q.type === 2 && !fresh ? (n, f) => each(max(1, round(q.count / n)), f) : each });
  each(q.count, (i, a, R, P) => {
    let x = P[0], y = P[1], z = Z * lerp(.5, 1.2, R(4)), al = sin(PI * min(1, a * 1.02)), ang = 0; const col = R(10) < .4 ? c2 : c;
    if (!nat) { fly(q, o, P, a, R, t, i); x = o.x; y = o.y; ang = o.ang; }
    switch (kind) {
      case 'embers': if (nat) { x += sin(a * 5 + R(5) * TAU) * D * .12 * calm + (R(6) - .5) * D * .4 * a; y -= a * D * lerp(.5, 1.1, R(7)); } z *= 1 - a * .8; break;
      case 'sparks': if (nat) { const b = atan2(P[1] - cy, P[0] - cx) + (R(5) - .5) * 1.2, r = D * (1 - (1 - a) * (1 - a)) * lerp(.5, 1.1, R(6)); x += cos(b) * r; y += sin(b) * r; ang = b; } z *= 1 - a * .7; al = q.form === 'orbit' ? al : 1 - a; break;
      case 'toxic': if (nat) y += a * a * D * lerp(.6, 1.1, R(6)); z *= a < .25 ? a * 4 : 1; al = a > .85 ? (1 - a) / .15 : 1; break;
      case 'fireflies': if (nat) { const b = R(5) * TAU, w = a * 4 + R(6) * 9; x += cos(b) * D * .4 + sin(w) * D * .3; y += sin(b) * D * .4 + cos(w * 1.3) * D * .3; } al *= .6 + .4 * sin(a * 20 + i); z *= 1.6; break;
      case 'stars': if (nat) { const b = R(5) * TAU, r = D * .5 * R(6); x += cos(b) * r; y += sin(b) * r; } z *= 1.8 * sin(PI * a); break;
      case 'bubbles': if (nat) { x += sin(a * 7 + R(5) * TAU) * D * .08 * calm; y -= a * D * lerp(.5, 1, R(6)); } z *= .6 + a * .6; break;
      case 'smoke': if (nat) { x += (R(5) - .5) * D * .5 * a; y -= a * D * .8; } z *= 2.5 + a * 5; al *= .28; break;
    }
    if (nat && ch > .3) { o.x = x; o.y = y; shake(q, o, t, i); x = o.x; y = o.y; } al = clamp(al * flick(i), 0, 1); if (z < .05 || al < .01) return;
    if (kind === 'fireflies' || kind === 'smoke') s.soft(x, y, z, al, col);
    else if (kind === 'sparks') s.line([x, y, x - cos(ang) * z * 2.5, y - sin(ang) * z * 2.5], z * .45, al, col);
    else if (kind === 'stars') { const n = R(8) < .6 ? 4 : R(8) < .8 ? 5 : R(8) < .93 ? 6 : 8, p = []; for (let k = 0; k < n * 2; k++) { const r = k % 2 ? z * (n === 5 ? .4 : n === 4 ? .22 : .3) : n === 8 && k % 4 ? z * .6 : z, b = k * PI / n - PI / 2; p.push(x + cos(b) * r, y + sin(b) * r); } if (R(9) < .25) s.soft(x, y, z * 1.5, al * .5, col); s.fill(p, al, col); }
    else if (kind === 'toxic') { const p = [x, y - z * 1.7]; for (let k = 0; k < 7; k++) { const b = k * PI / 6; p.push(x + cos(b) * z * .55, y + sin(b) * z * .55); } s.fill(p, al, col); }
    else if (kind === 'bubbles') s.ring(x, y, z * .5, max(.6, z * .14), al, col); else s.dot(x, y, z * .5, al, col);
  });
}

// The big ones draw whole lines and figures instead of specks.
const BALL = circ(4.5), BIG = {
  snow({ s, q, t, c, c2, D, Z, ch, nat, calm, o, each, flick }) { // hexagons and six-armed flakes, turning as they fall
    each(q.count, (i, a, R, P) => {
      if (nat) { o.x = P[0] + sin(a * 5 + R(5) * TAU) * D * .15 * calm + (R(6) - .5) * D * .6; o.y = P[1] + a * D - D * .25; shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const z = Z * lerp(.5, 1.2, R(4)) * .13, k = floor(R(8) * 5), g = (R(9) - .5) * 5 * a + R(9) * 3, al = sin(PI * min(1, a * 1.02)) * flick(i), col = R(10) < .4 ? c2 : c; if (al < .02) return;
      if (k < 2) s.shape(SIGN.hex, o.x, o.y, z * .8, g, al, col, k ? 1.1 : 0, 1, 1); else s.shape(FLAKES[k - 2], o.x, o.y, z * 1.3, g, al, col, .7, 1, 1);
    });
  },
  gears({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, flick }) { // clockwork on the border that ticks, with loose parts flying off. Unsteady = it jams and slips
    const n = clamp(round(q.count / 5), 1, 40), T = t * v * 1.4, tick = floor(T) + min(1, (T % 1) * 4), steady = ch < .3;
    for (let i = 0; i < n; i++) {
      const P = sp[floor((i + .5) * N / n) % N], z = Z * lerp(.7, 1.5, hash(i, 4)), jam = !steady && hash(floor(T * 2), i) < ch * .45; let x = P[0], y = P[1], g = (i % 2 ? -1 : 1) * (steady ? tick * .5 : T * (.6 + ch)) * Z / z + i;
      if (!nat) { fly(q, o, P, (t * v * .12 + hash(i, 2)) % 1, j => hash(i, j), t, i); x = o.x; y = o.y; } if (jam) { g += (hash(floor(t * 22), i) - .5) * .4; s.soft(x, y, z * 1.6, .5, '#ff9a1f'); }
      if (hash(i, 8) > .55) { s.shape(COGS[floor(hash(i, 6) * 3)], x, y, z * .2, g, flick(i), i % 2 ? c2 : c, 0, 1, 1); continue; }
      const n0 = [9, 12, 15][floor(hash(i, 6) * 3)], m = z * .85 / (n0 / 2 + .85), b = (nat ? atan2(P[3], P[2]) : o.ang) + (hash(i, 9) - .5) * 1.5, cog = (n, X, Y, G, col, co) => { s.shape(WHEELS[n], X, Y, m, G, flick(i), col, 0, 1, 1); s.dot(X, Y, m * .8, 1, co); }; cog(n0, x, y, g, i % 2 ? c2 : c, i % 2 ? c : c2); // two or three that turn each other
      let from = [x, y, g, n0], to = b; for (let k = 0; k < 1 + (hash(i, 10) < .5); k++) { const n1 = [9, 12, 15, 18][floor(hash(i, 11 + k) * 4)], d = (from[3] + n1) / 2 * m, X = from[0] + cos(to) * d, Y = from[1] + sin(to) * d, G = mesh(to, from[2], from[3], n1); cog(n1, X, Y, G, (i + k) % 2 ? c : c2, (i + k) % 2 ? c2 : c); from = [X, Y, G, n1]; to = b + (hash(i, 13) < .5 ? -1.1 : 1.1); }
    }
    each(max(1, round(q.count / 4)), (i, a, R, P) => { if (nat) { const b = atan2(P[3], P[2]) + (R(5) - .5), r = a * D * lerp(.5, 1, R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r + a * a * D * .4; } else fly(q, o, P, a, R, t, i + 60); const z = Z * lerp(.04, .09, R(4)); s.shape(R(8) < .35 ? 'M-5 0L-3.500 -2.500L-1.800 2.500L0 -2.500L1.800 2.500L3.500 -2.500L5 0' : COGS[0], o.x, o.y, z, a * 7 + i, min(1, (1 - a) * 3), i % 2 ? c : c2, R(8) < .35 ? 1 : 0, 1, 1); });
  },
  boom({ s, q, t, c, c2, D, Z, v, ch, nat, o, each, flick }) { // blast after blast
    each(max(1, round(q.count / 4)), (i, a0, R, P) => {
      const a = a0 * 1.25, way = floor(R(11) * 8) - 2; if (a > 1) return; if (nat) { const r = D * .55 * R(6); o.x = P[0] + P[2] * r; o.y = P[1] + P[3] * r; shake(q, o, t, i); } else fly(q, o, P, a * .6, R, t, i);
      const { x, y } = o, r = (D * .22 + Z * 1.3) * lerp(.6, 1.2, R(4)); if (way > 0) return blast(s, x, y, r, a, way, c, c2, t, i); const k = 1 - (1 - a) ** 3, f = (1 - a) ** 1.4, n = 9 + floor(R(7) * 5), p = [];
      for (let j = 0; j < 5; j++) { const b = j * TAU / 5 + R(8) * 6; s.dot(x + cos(b) * r * .75 * k, y + sin(b) * r * .75 * k - a * r * .4, r * .4 * (.4 + k) * (1 - a * .5), f * .3, '#59605c'); }
      for (let j = 0; j < n * 2; j++) { const b = j * PI / n + R(9), z = r * (j % 2 ? .5 : lerp(.85, 1.25, hash(j, i))) * k * (1 - a * a); p.push(x + cos(b) * z, y + sin(b) * z); } s.soft(x, y, r * 2 * (1 - a * .5), f * .6, c2); s.fill(p, f, c2); s.fill(p.map((m, j) => j % 2 ? y + (m - y) * .55 : x + (m - x) * .55), f, c); if (a < .25) s.dot(x, y, r * .45 * (1 - a * 4), 1, '#ffffff');
      s.ring(x, y, r * 1.5 * k, max(.4, r * .1 * (1 - a)), f, c); for (let j = 0; j < 8; j++) { const b = j * TAU / 8 + R(10) * 6 + hash(j, i) * .6, z = r * lerp(1.2, 2, hash(j, i + 3)) * k; s.line([x + cos(b) * z, y + sin(b) * z + a * a * r * .5, x + cos(b) * z * .82, y + sin(b) * z * .82 + a * a * r * .45], max(.4, r * .07), f, j % 2 ? c : c2); }
    });
  },
  rift({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) { // reality cracks, the cracks open, and then they close again
    each(max(1, round(q.count / 6)), (i, a, R, P) => {
      if (nat) { const r = D * lerp(.05, .7, R(5)); o.x = P[0] + P[2] * r; o.y = P[1] + P[3] * r; shake(q, o, t, i); } else fly(q, o, P, a * .7, R, t, i);
      tear(s, o.x, o.y, nat ? atan2(P[3], P[2]) + (R(7) - .5) * 1.6 : o.ang + (R(7) - .5), D * lerp(.55, 1.15, R(6)) + Z, Z * .6 + D * .035, a, 1, c, c2, i + floor(R(9) * 999), t, flick(i), ch);
    });
  },
  maws({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, flick }) { // hungry mouths
    each(max(1, round(q.count / 5)), (i, a, R, P) => {
      if (nat) { const r = D * .5 * R(6) ** 1.5; o.x = P[0] + P[2] * r; o.y = P[1] + P[3] * r; o.ang = atan2(P[3], P[2]) + PI / 2; shake(q, o, t, i); } else { fly(q, o, P, a, R, t, i); o.ang = sin(t + i) * .5; }
      const z = Z * lerp(.6, 1.35, R(4)) * min(1, a * 6, (1 - a) * 6), bite = t * v * lerp(2.5, 9, ch) + i * 2, sn = sin(bite); maw(s, o.x, o.y, z, o.ang + sin(bite * .5) * .12, max(.06, .5 + .6 * sn), flick(i), R(9) < .12 ? '#ffd21f' : c, c2, R(8) < .6 ? t * 5 + i : 0);
      if (sn > 0) for (let j = 0; j < 2; j++) { const e = (t * 1.3 + hash(j, i)) % 1; s.dot(o.x + (j - .5) * z, o.y + z * .4 + e * e * z * 1.6, z * .09 * (1 - e), .8, c2); }
    });
  },
  magic({ s, q, t, c, c2, D, Z, v, ch, nat, calm, o, cx, cy, each, flick }) { // ribbons of dust winding around, with stars, moons, hearts and cards
    if (nat) for (let m = 0; m < 2; m++) { const k = m ? -1 : 1, r = q.R + D * (.32 + m * .2), p = []; for (let j = 0; j <= 26; j++) { const e = j / 26, b = k * (t * v * .9 - e * 2.4) + m * 2, w = 1 + sin(b * 3 + t) * .1 * (1 + ch); p.push(cx + cos(b) * r * w, cy + sin(b) * r * w * .86); } for (let j = 0; j < 26; j += 5) s.line(p.slice(j * 2, j * 2 + 12), Z * .3 * (1 - j / 30), .55 * (1 - j / 28), m ? c2 : c); s.soft(p[0], p[1], Z * 1.5, .9, m ? c2 : c); s.shape(SIGN.star4, p[0], p[1], Z * .17, t * 2, 1, '#ffffff', 0, 1, 1); }
    each(q.count, (i, a, R, P) => {
      if (nat) { const b = R(5) * TAU + a * 1.4 * (R(7) < .5 ? -1 : 1), r = D * (.12 + a * .6) * lerp(.5, 1, R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r - a * D * .2; shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const k = R(8), z = Z * lerp(.04, .12, R(4)) * sin(PI * a), al = (.6 + .4 * sin(t * 9 + i * 3)) * flick(i), col = k < .5 ? c : c2; if (z < .02) return; if (k < .3) s.dot(o.x, o.y, z * 1.7, al, col); else { if (k > .8) s.soft(o.x, o.y, z * 12, al * .4, col); s.shape(k < .62 ? SIGN.star4 : k < .74 ? SIGN.star5 : k < .83 ? SIGN.moon : k < .89 ? SIGN.heart : k < .95 ? SIGN.gem : SIGN.spade, o.x, o.y, z * 1.3, (R(9) - .5) * 4 * a, al, col, 0, 1, 1); }
    });
  },
  skulls({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) { // chattering, with burning eyes
    each(max(1, round(q.count / 4)), (i, a, R, P) => {
      if (nat) { o.x = P[0] + sin(a * 5 + R(5) * TAU) * D * .14 + (R(6) - .5) * D * .4; o.y = P[1] - a * D * lerp(.5, 1, R(7)); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const z = Z * lerp(.1, .24, R(4)), al = sin(PI * a) * flick(i), g = sin(t * lerp(1.5, 9, ch) + i) * .25, x = o.x, y = o.y, e = R(9) < .5 ? c2 : '#ff2f3f'; s.soft(x, y, z * 8, al * .3, c2); fig(s, F.skull, x, y + Math.abs(sin(t * 9 + i)) * z * .35, z, g, al, c, c2); for (const d of [-1.8, 1.8]) s.soft(x + d * z * cos(g) + .6 * z * sin(g), y + d * z * sin(g) - .4 * z, z * 1.5, al, e);
    });
  },
  bats({ s, q, t, c, c2, D, Z, v, ch, nat, o, each, flick }) {
    each(max(1, round(q.count / 3)), (i, a, R, P) => {
      if (nat) { const k = R(5) < .5 ? -1 : 1, e = a * D * lerp(.7, 1.2, R(6)); o.x = P[0] + k * e * .8 + sin(a * 9 + i) * D * .1 * (1 + ch); o.y = P[1] - e * .55 + sin(a * 14 + i) * D * .07 * (1 + ch * 2); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const main = R(10) < .3; realBat(s, o.x, o.y, Z * lerp(.09, .24, R(4)), sin(t * 3 + i) * .25, min(1, a * 7, (1 - a) * 5) * flick(i), main ? c2 : c, main ? c : c2, t * lerp(11, 18, R(7)) * (.5 + v * .5) + i);
    });
  },
  spiders({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, flick }) { // half of them walk along the border, half hang from threads
    for (let i = 0, n = clamp(round(q.count / 5), 1, 40); i < n; i++) {
      const z = Z * lerp(.07, .16, hash(i, 4)), hang = hash(i, 5) < .45; if (!nat) { fly(q, o, sp[floor(hash(i, 3) * N)], (t * v * .13 + hash(i, 2)) % 1, j => hash(i, j), t, i); spider(s, o.x, o.y, z, o.ang + PI / 2, flick(i), c, c2, t * v); continue; }
      if (hang) { const P = sp[floor(hash(i, 3) * N)], L = D * lerp(.3, 1, hash(i, 6)) * (.55 + .45 * sin(t * v * lerp(.5, 1.1, hash(i, 7)) + i)), w = sin(t * v * 1.2 + i * 2) * (.08 + ch * .5), x = P[0] + sin(w) * L, y = P[1] + cos(w) * L; s.line([P[0], P[1], x, y], max(.4, z * .25), .7, c2); spider(s, x, y, z, PI - w, flick(i), c, c2, t * v); continue; }
      const k = hash(i, 8) < .5 ? -1 : 1, stop = sin(t * v * .7 + i * 3), u = hash(i, 3) * N + k * (t * v * 3.2 * lerp(.6, 1.4, hash(i, 9)) - cos(t * v * .7 + i * 3) * 2), f = ((u % N) + N) % N, A = sp[floor(f)], B = sp[(floor(f) + 1) % N], m = A[4] === B[4] && hypot(A[0] - B[0], A[1] - B[1]) < q.R * .3 ? f - floor(f) : 0, h = z * 1.5, x = lerp(A[0], B[0], m) + A[2] * h, y = lerp(A[1], B[1], m) + A[3] * h; spider(s, x, y, z, atan2(B[1] - A[1], B[0] - A[0]) + PI / 2 + (k < 0 ? PI : 0) + stop * .15 * (1 + ch * 3), flick(i), c, c2, t * v);
    }
  },
  chains({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, cx, cy, flick }) { // heavy chains swinging from the border
    const K = 'M-2 -1.400H2A1.400 1.400 0 0 1 2 1.400H-2A1.400 1.400 0 0 1 -2 -1.400Z';
    for (let i = 0, n = clamp(round(q.count / 6), 1, 34); i < n; i++) {
      const P = sp[floor((i + .4) * N / n) % N], z = Z * lerp(.1, .17, hash(i, 4)), L = D * lerp(.55, 1.15, hash(i, 5)), m = clamp(round(L / (z * 4.6)), 2, 16); let x = P[0], y = P[1], g = nat ? atan2(P[3], P[2]) : q.form === 'stream' ? q.dir : atan2(P[1] - cy, P[0] - cx) + (q.form === 'suck' ? PI : 0); const curl = q.form === 'vortex' || q.form === 'orbit' ? 2.4 / m : 0, down = nat || q.form === 'fountain';
      for (let k = 0; k < m; k++) { const e = k / m; if (down) g += atan2(sin(PI / 2 - g), cos(PI / 2 - g)) * .16; g += curl + sin(t * v * 2 + i * 2 - e * 3) * (.04 + ch * .22) + (ch > .6 ? (hash(floor(t * 13) + k, i) - .5) * (ch - .6) : 0); x += cos(g) * z * 2.3; y += sin(g) * z * 2.3; s.shape(K, x, y, z, g, flick(i), (k + i) % 2 ? c2 : c, .95, 1, k % 2 ? .3 : 1); x += cos(g) * z * 2.3; y += sin(g) * z * 2.3; }
      if (hash(i, 7) < .4) s.shape('M0 -5L1.600 0L4 1.500L1 3L0 5L-1 3L-4 1.500L-1.600 0Z', x, y, z * .9, g - PI / 2, 1, c, 0, 1, 1);
    }
  },
  crystals({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, flick }) { // they grow out of the border, gleam, then burst into shards
    each(max(1, round(q.count / 4)), (i, a, R, P) => {
      let g = atan2(P[3], P[2]), x = P[0], y = P[1]; if (!nat) { fly(q, o, P, a, R, t, i); x = o.x; y = o.y; g = o.ang; } const grow = min(1, a * 3) ** .6, end = max(0, (a - .82) / .18), f = flick(i);
      if (end) { for (let j = 0; j < 7; j++) { const b = g + (hash(j, i) - .5) * 2, r = D * .2 + end * D * .5 * hash(j, i + 4); s.shape('M-5 0L1 -1.600L5 0L1 1.600Z', x + cos(b) * r, y + sin(b) * r + end * end * D * .15, Z * .06, b + end * 5, 1 - end, j % 2 ? c : c2, 0, 1, 1); } return; }
      for (const [d, k, wide = 1, flat] of CLUSTERS[floor(R(11) * CLUSTERS.length)] || [[-.5 - R(5) * .3, .62], [.5 + R(6) * .3, .5 + R(7) * .2], [(R(8) - .5) * .3, 1]]) { const b = g + d * (1 + ch * .6), L = D * lerp(.35, .85, R(4)) * k * grow, w = min(L * .3, Z * .55 * k) * wide, u = [cos(b), sin(b)], A = (l, m) => [x + u[0] * l - u[1] * m, y + u[1] * l + u[0] * m]; if (flat) { s.fill([...A(0, w * .8), ...A(L * .82, w), ...A(L * .92, w * .5), ...A(L * .92, -w * .5), ...A(L * .82, -w), ...A(0, -w * .8)], .95 * f, c2); s.fill([...A(0, w * .15), ...A(L * .74, w * .2), ...A(L * .82, -w), ...A(0, -w * .8)], .9 * f, c); s.fill([...A(L * .82, w), ...A(L * .92, w * .5), ...A(L * .92, -w * .5), ...A(L * .82, -w), ...A(L * .74, w * .2)], .85 * f, '#ffffff'); continue; } s.fill([...A(0, w * .7), ...A(L * .72, w), ...A(L, 0), ...A(L * .72, -w), ...A(0, -w * .7)], .95 * f, c2); s.fill([...A(0, w * .1), ...A(L * .66, w * .15), ...A(L, 0), ...A(L * .72, -w), ...A(0, -w * .7)], .9 * f, c); s.line([...A(L * .1, w * .45), ...A(L * .62, w * .62)], max(.4, w * .13), .7, '#ffffff'); }
      const k = (t * .6 + R(9)) % 1; if (k < .2) s.shape(SIGN.star4, x + cos(g) * D * .4 * grow, y + sin(g) * D * .4 * grow, Z * .12 * sin(PI * k * 5), 0, 1, '#ffffff', 0, 1, 1);
    });
  },
  ducks({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) { // quack
    each(max(1, round(q.count / 3)), (i, a, R, P) => {
      const k = R(5) < .5 ? -1 : 1; if (nat) { const h = Math.abs(sin(a * PI * 3)) * (1 - a * .6); o.x = P[0] + k * a * D * lerp(.5, 1, R(6)); o.y = P[1] + P[3] * D * .1 - h * D * lerp(.35, .7, R(7)); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      fig(s, F.duck, o.x, o.y, Z * lerp(.1, .22, R(4)), sin(t * 6 + i) * (.15 + ch * .8), min(1, a * 8, (1 - a) * 6) * flick(i), R(10) < .25 ? c2 : c, c2, k);
    });
  },
  lightning({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, base, go }) { // massive glowing cracks. Type 2 has the small sparks
    const rate = lerp(.55, 2, ch) * (.4 + v * .6); for (let i = 0, n = clamp(round(q.count / 9), 1, 14); i < n; i++) {
      const u = t * rate * lerp(.75, 1.25, hash(i, 1)) + hash(i, 2) * 7, k = floor(u), f = u - k, R = j => hash(i * 57 + k * 613, j); if (f > .86) continue; const P = sp[floor((i + R(3)) * N / n) % N], B = base(P, i); let { x, y, b } = B; if (q.form === 'orbit' || q.form === 'swarm' || q.form === 'vortex') { go(P, .25, R, i); x = o.x; y = o.y; b = o.ang; }
      const e = f / .86, al = min(1, e * 12) * (1 - e ** 3) * lerp(.72, 1, hash(floor(t * 22), i)), L = D * lerp(.85, 1.35, R(6)) * min(1, .35 + e * 7), w = Z * lerp(.7, 1.25, R(4)) * (1 + .25 * (1 - e)); s.soft(x, y, w * 2.6, al * .7, c2); crack(s, x, y, b + (R(5) - .5) * .7, L, w, al, c, c2, floor(R(7) * 99999), t, ch, B.curl);
    }
  },
  pulse({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, flick }) { // the outline itself ripples outwards
    const n = clamp(round(q.count / 18), 1, 10), wob = max(0, ch - .12) * D * .2, noise = (k, i) => (sin(k * .55 + t * 7 + i) + (ch > .5 ? hash(k, floor(t * 12) + i) * 3 - 1.5 : 0)) * wob;
    for (let i = 0; i < n; i++) {
      const a = (t * v * .32 + i / n) % 1, al = (1 - a) ** 1.4 * min(1, a * 8) * flick(i), w = max(.4, Z * .5 * (1 - a * .75)), col = i % 2 ? c2 : c, e = q.form === 'suck' ? D * (1 - a) : D * a;
      if (q.from === 'edge' && (nat || q.form === 'burst' || q.form === 'suck')) { for (let st = 0, j = 1; j <= N; j++) if (j === N || sp[j][4] !== sp[st][4]) { const pts = []; for (let k = st; k < j; k++) { const p = sp[k], z = e + noise(k, i) * a; pts.push(p[0] + p[2] * z, p[1] + p[3] * z); } s.line(pts, w, al, col, q.shut); st = j; } }
      else for (let j = 0, m = min(N, 8); j < m; j++) { const p = sp[floor(j * N / m)], pts = []; for (let k = 0; k < 28; k++) { const b = k / 28 * TAU + (nat ? 0 : t * v), r = e * (nat ? 1 : 1 + .3 * sin(b * 3 + a * 9)) + noise(k * 3, i) * a; pts.push(p[0] + cos(b) * r, p[1] + sin(b) * r); } s.line(pts, w, al, col, true); }
    }
  },
  wind({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) { // long swooshes. Normal = gusts with a curl at the end
    each(max(1, round(q.count / 2)), (i, a, R, P) => {
      if (nat && R(11) < .2) { // a spiral rolling along
        const d = q.dir, X = P[0] + cos(d) * (a - .4) * D * 1.4 - sin(d) * (R(5) - .5) * D * .6, Y = P[1] + sin(d) * (a - .4) * D * 1.4 + cos(d) * (R(5) - .5) * D * .6, r = D * lerp(.1, .24, R(6)) * min(1, a * 3), k = R(8) < .5 ? -1 : 1, p = []; for (let j = 0; j <= 20; j++) { const g = k * (j * .62 + t * 5), z = r * j / 20; p.push(X + cos(g) * z, Y + sin(g) * z); } s.line(p, Z * lerp(.12, .26, R(4)), sin(PI * a) * .8 * flick(i), i % 3 ? c : c2); return;
      }
      if (R(11) > .9) { if (nat) { const d = q.dir, w = sin(a * 9 + i) * D * .12; o.x = P[0] + cos(d) * (a - .4) * D * 1.5 - sin(d) * w; o.y = P[1] + sin(d) * (a - .4) * D * 1.5 + cos(d) * w; } else fly(q, o, P, a, R, t, i); s.shape(SIGN.leaf, o.x, o.y, Z * .07, a * 11 + i, sin(PI * a), c2, 0, 1, sin(t * 6 + i)); return; } // a leaf blowing past
      const K = 12, pts = [], len = .34, al = sin(PI * a) * .85 * flick(i), d = q.dir, bend = (R(6) - .5) * (.3 + ch * 2.4), curl = R(7) < .4 ? (R(8) < .5 ? -1 : 1) * 5.5 : 0;
      if (nat) { let x = P[0] + cos(d) * (a - .5) * D * 1.6 - sin(d) * (R(5) - .5) * D * .7, y = P[1] + sin(d) * (a - .5) * D * 1.6 + cos(d) * (R(5) - .5) * D * .7, g = d; const st = D * .07 * lerp(.6, 1.3, R(9)); for (let k = 0; k < K; k++) { pts.push(x, y); g += bend / K + sin(k * .9 + t * 3 + i) * .12 * (.3 + ch) + (curl && k > 6 ? curl / 6 * a : 0); x += cos(g) * st; y += sin(g) * st; } }
      else for (let k = 0; k < K; k++) { const e = k / K; if (q.form === 'orbit' || q.form === 'swarm') fly(q, o, P, a, R, t + e * .7 / max(.2, q.v), i); else fly(q, o, P, a * (1 - len) + e * len, R, t, i); pts.push(o.x, o.y); }
      const w = Z * lerp(.12, .3, R(4)), col = i % 3 ? c : c2; s.line(pts, w, al * .55, col); s.line(pts.slice(8, 20), w * 1.7, al * .6, col);
    });
  },
  glitch({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, spot }) { // broken-signal blocks, plus slices of the outline jumping sideways
    const rate = lerp(2, 18, ch) * (.4 + v * .6), g = max(2, Z * .5), snap = n => round(n / g) * g, T = floor(t * rate);
    for (let i = 0; i < 7; i++) { const k = floor(t * rate * .6 + hash(i, 1)), R = j => hash(i * 71 + k, j); if (R(1) > .35 + ch * .6) continue; const a = floor(R(2) * N), m = floor(N * .04 + R(3) * N * .1), dx = (R(4) - .5) * D * (.25 + ch * .7), pts = []; for (let j = a; j < min(N, a + m) && sp[j][4] === sp[a][4]; j++) pts.push(sp[j][0] + dx, sp[j][1]); if (pts.length > 3) s.line(pts, Z * .3, .85, i % 2 ? c : c2); }
    each(max(1, round(q.count / 6)), (i, a, R, P) => { if (nat) { o.x = snap(P[0] + P[2] * D * .5 + (R(5) - .5) * D * .7); o.y = snap(P[1] + P[3] * D * .45 + (R(6) - .5) * D * .5); } else fly(q, o, P, a, R, t, i + 20); if (hash(T, i + 9) < .12 + ch * .3) o.x += (hash(T, i) - .5) * D * .25; popup(s, o.x, o.y, (Z * 1.1 + D * .08) * lerp(.65, 1.2, R(4)) * min(1, a * 14), min(1, (1 - a) * 9), c, c2, t, i + floor(R(9) * 99), a); }); // pop-ups that nobody asked for
    each(q.count, (i, a, R, P) => {
      const k = T + floor(hash(i, 2) * 50), r = j => hash(i * 37 + k, j); if (r(1) > .55) return; let x = P[0] + (r(2) - .5) * D * (.5 + ch), y = P[1] + (r(3) - .5) * D * .6; if (!nat) { fly(q, o, P, a, R, t, i); x = o.x; y = o.y; }
      const w = g * (1 + floor(r(4) ** 2 * 9)), h = r(5) < .7 ? g * .5 : g; s.rect(snap(x) - w / 2, snap(y), w, h, r(6) < .3 ? .4 : .95, r(7) < .5 ? c : c2); if (r(8) < .15) s.rect(snap(x) - w * 2, snap(y) + g * 1.5, w * 4, max(.5, g * .12), .6, c);
    });
  },
  occult({ s, q, t, c, c2, D, Z, v, ch, nat, calm, o, cx, cy, each, flick }) { // turning summoning circles with signs drifting around them
    const r = q.R + D * .3, sh = ch > .5 ? (hash(floor(t * 15), 3) - .5) * D * (ch - .5) * .3 : 0;
    s.glyph(CIRCLE, cx + sh, cy, r / 5, t * v * .18, max(.6, Z * .12), .55 * flick(1), c2); s.glyph(RUNES[0], cx - sh, cy, r * .86 / 5, -t * v * .25, max(.5, Z * .08), .4 * flick(2), c);
    each(max(1, round(q.count / 3)), (i, a, R, P) => {
      if (nat) { const b = hash(i, 5) * TAU + t * v * .22 * (hash(i, 7) < .5 ? 1 : -1), z = r * (1 + (hash(i, 6) - .35) * .3) + sin(t + i) * D * .05 * calm; o.x = cx + cos(b) * z; o.y = cy + sin(b) * z; o.ang = b + PI / 2; shake(q, o, t, i); } else { fly(q, o, P, a, R, t, i); o.ang = sin(t + i) * .4; }
      const al = sin(PI * a) * flick(i), z = Z * lerp(.1, .22, R(4)); s.soft(o.x, o.y, z * 11, al * .35, c2); s.glyph(RUNES[floor(R(8) * RUNES.length)], o.x, o.y, z, o.ang, max(.5, z * .9), al, c);
    });
  },
  void({ s, q, t, c, c2, D, Z, v, ch, nat, o, cx, cy, each, flick }) { // everything spirals into the middle
    const r0 = q.R + D; for (let i = 0; i < 5; i++) { const r = q.R * .55 + D * (.15 + i * .16), b = t * v * (1.9 - i * .25) + i * 1.9, pts = []; for (let k = 0; k <= 16; k++) { const g = b + k * .13, z = r * (1 + k * .012 + (ch > .3 ? (hash(floor(t * 14) + k, i) - .5) * (ch - .3) * .5 : 0)); pts.push(cx + cos(g) * z, cy + sin(g) * z); } s.line(pts, Z * .22, .55 * flick(i), i % 2 ? c : c2); }
    each(q.count, (i, a, R, P) => { if (nat) { const b = R(5) * TAU + a * a * 5.5, r = r0 * (1 - a) ** .7 * lerp(.75, 1, R(6)); o.x = cx + cos(b) * r; o.y = cy + sin(b) * r; o.ang = b + PI / 2 + .5; shake(q, o, t, i); } else fly(q, o, P, a, R, t, i); const z = Z * lerp(.3, .8, R(4)) * (1 - a * .6), l = z * (1.5 + a * 5), k = R(8); if (k < .55) { const st = 1 + a * a * 2.2, al = min(1, a * 5) * (1 - a ** 6) * flick(i), col = R(10) < .5 ? c : c2, w = R(11) < .35 ? 1.4 : 0; s.shape(k < .2 ? BALL : k < .32 ? SIGN.square : k < .46 ? SIGN.tri : SIGN.hex, o.x, o.y, z * .2, a > .35 ? o.ang : R(9) * 6 + t * 2, al, col, w, st, 1 / st); return; } s.line([o.x, o.y, o.x - cos(o.ang) * l, o.y - sin(o.ang) * l], z * .5, min(1, a * 5) * (1 - a ** 6) * flick(i), R(10) < .5 ? c : c2); });
  },
  tentacles({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, cx, cy }) {
    const K = 13;
    for (let i = 0, n = clamp(round(q.count / 5), 1, 40); i < n; i++) {
      const P = sp[floor((i + hash(i, 3) * .6) * N / n) % N], b0 = nat ? atan2(P[3], P[2]) + (hash(i, 4) - .5) * .5 : q.form === 'stream' ? q.dir : atan2(P[1] - cy, P[0] - cx) + (q.form === 'suck' ? PI : 0), L = D * lerp(.6, 1.15, hash(i, 5)) * (.92 + .08 * sin(t * v + i)), curl = q.form === 'vortex' || q.form === 'orbit' ? 2.2 : 0, droop = q.form === 'fountain' ? (cos(b0) >= 0 ? 2 : -2) : 0, w0 = Z * lerp(.6, 1.1, hash(i, 6)), n0 = nat || q.form === 'fountain' ? atan2(P[3], P[2]) : b0, bend = atan2(sin(b0 - n0), cos(b0 - n0)), root = q.back ? -w0 * .5 : 0, l = [], r = [], dots = []; let x = P[0] + cos(n0) * root, y = P[1] + sin(n0) * root; // they leave the border straight, then bend
      for (let k = 0; k <= K; k++) {
        const a = k / K, b = n0 + bend * min(1, a * 2) + curl * a + droop * a * a + (sin(t * v * 1.5 + i * 2.1 - a * 4) * .75 + sin(t * v * 2.3 + i - a * 7) * .35) * a * (.4 + ch * 2.6) + (ch > .6 ? (hash(floor(t * 12) + k, i) - .5) * (ch - .6) * 2 : 0), w = w0 * (1 - a) ** .8 * .5; if (k) { x += cos(b) * L / K; y += sin(b) * L / K; }
        l.push([x - sin(b) * w, y + cos(b) * w]); r.push([x + sin(b) * w, y - cos(b) * w]); if (k % 2 && w > w0 * .1) dots.push([x - sin(b) * w * .45, y + cos(b) * w * .45, w * .32]);
      }
      s.fill([...l, ...r.reverse()].flat(), 1, c2); for (const d of dots) s.dot(d[0], d[1], d[2], .9, c);
    }
  },
  eyes({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) { // they open, look around, blink and close
    each(max(1, round(q.count / 3)), (i, a, R, P) => {
      if (nat) { const b = R(5) * TAU, r = D * .6 * sqrt(R(6)); o.x = P[0] + cos(b) * r; o.y = P[1] + sin(b) * r; shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const z = Z * lerp(.6, 1.5, R(4)), blink = min(1, Math.abs(((a * 3.3 + R(7)) % 1) - .5) * 14), open = min(1, a * 7, (1 - a) * 7) * blink * .62, tilt = (R(8) - .5) * .7, k = floor(t * lerp(.6, 6, ch) + i), lx = (hash(k, i) - .5) * z * .5, ly = (hash(k, i + 5) - .5) * z * .2 * open; if (open < .03) { s.line([o.x - cos(tilt) * z, o.y - sin(tilt) * z, o.x + cos(tilt) * z, o.y + sin(tilt) * z], max(.5, z * .1), .7, c); return; }
      const lens = (w, h, x, y) => { const p = []; for (let j = 0; j < 14; j++) { const g = j / 14 * TAU, X = cos(g) * w, Y = sin(g) * h * Math.abs(sin(g)) ** .5; p.push(o.x + x + X * cos(tilt) - Y * sin(tilt), o.y + y + X * sin(tilt) + Y * cos(tilt)); } return p; }, f = flick(i);
      s.fill(lens(z, z * open, 0, 0), f, c); const r = min(z * .42, z * open * .85); s.dot(o.x + lx, o.y + ly, r, f, c2); s.fill(lens(r * .28, r * .95, lx, ly), f, '#000000');
    });
  },
  ghosts({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) {
    each(max(1, round(q.count / 3)), (i, a, R, P) => {
      if (nat) { o.x = P[0] + sin(a * 6 + R(5) * TAU) * D * .16 * (.4 + ch * 2) + (R(6) - .5) * D * .4; o.y = P[1] - a * D * lerp(.6, 1.1, R(7)); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const z = Z * lerp(.6, 1.2, R(4)), al = sin(PI * a) * .8 * flick(i), w = t * 5 + i, p = []; for (let k = 0; k <= 8; k++) { const g = PI + k * PI / 8; p.push(o.x + cos(g) * z * .7, o.y + sin(g) * z * .8); } for (let k = 0; k <= 8; k++) p.push(o.x + z * (.7 - k * .175) + sin(w - 2) * z * .12, o.y + z * (k % 2 ? .85 : 1.35) + sin(w + k) * z * .12);
      s.soft(o.x, o.y, z * 2, al * .35, c2); s.fill(p, al, c); for (const d of [-.26, .26]) s.dot(o.x + d * z, o.y - z * .12, z * .13, al, '#000000'); s.dot(o.x, o.y + z * .28, z * (.1 + .07 * sin(w)), al, '#000000');
    });
  },
  flames({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) {
    each(q.count, (i, a, R, P) => {
      if (nat) { o.x = P[0] + sin(t * 4 + i) * D * .05 * (.3 + ch * 2.4) * a; o.y = P[1] - a * D * lerp(.25, .75, R(6)); o.ang = -PI / 2 + sin(t * 5 + i * 1.7) * (.1 + ch * .6); shake(q, o, t, i); } else fly(q, o, P, a, R, t, i);
      const z = Z * lerp(.8, 1.7, R(4)) * (1 - a) ** .7 * min(1, a * 6), al = (1 - a * a) * flick(i), cs = cos(o.ang), sn = sin(o.ang), w = sin(t * 8 + i) * .25; if (z < .1) return;
      const leaf = (k, col, al) => s.fill([2.3, w, 1.2, -.42, .3, -.72, -.45, -.55, -.75, 0, -.45, .55, .3, .72, 1.2, .42].reduce((p, n, j, A) => { if (j % 2) p.push(o.x + (A[j - 1] * cs - n * sn) * z * k, o.y + (A[j - 1] * sn + n * cs) * z * k); return p; }, []), al, col); s.soft(o.x, o.y, z * 2.2, al * .3, c2); leaf(1, c2, al * .85); leaf(.5, c, al);
    });
  },
  code({ s, q, t, c, c2, D, Z, ch, nat, o, each, flick }) {
    const g = max(2, Z * .8); each(max(1, round(q.count / 2)), (i, a, R, P) => {
      for (let k = 0; k < 5; k++) { const e = a - k * .05; if (e < 0) return; if (nat) { o.x = round((P[0] + (R(5) - .5) * D * .5) / g) * g; o.y = round((P[1] + (e - .3) * D * 1.3) / g) * g; shake(q, o, t, i); } else fly(q, o, P, e, R, t - k * .09, i); s.glyph(BITS[floor(hash(floor(t * lerp(2, 14, ch)) + k, i) * BITS.length)], o.x, o.y, g * .085, 0, max(.5, g * .12), (1 - k / 5) * min(1, (1 - a) * 5) * flick(i), k ? c2 : c); }
    });
  },
};

// ---------- canvas sink ----------
const softs = new Map(), paths = new Map();
export const dropSprites = () => softs.clear(); // after the graphics card restarts
function soft(color) { let c = softs.get(color); if (c) return c; c = new OffscreenCanvas(64, 64); const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(.25, color + 'cc'); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); if (softs.size > 40) softs.clear(); softs.set(color, c); return c; }
const glyph = d => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
let A = 1, X = null, fc = '', sc = '';
const trace = (p, shut) => { X.beginPath(); X.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) X.lineTo(p[i], p[i + 1]); if (shut) X.closePath(); };
const F2 = (al, c) => { X.globalAlpha = A * al; if (fc !== c) X.fillStyle = fc = c; }, K = (al, c, w) => { X.globalAlpha = A * al; if (sc !== c) X.strokeStyle = sc = c; X.lineWidth = w; };
const SINK = {
  soft(x, y, r, al, c) { X.globalAlpha = A * al; X.drawImage(soft(c), x - r, y - r, r * 2, r * 2); },
  dot(x, y, r, al, c) { F2(al, c); X.beginPath(); X.arc(x, y, max(0, r), 0, TAU); X.fill(); },
  ring(x, y, r, w, al, c) { K(al, c, w); X.beginPath(); X.arc(x, y, max(0, r), 0, TAU); X.stroke(); },
  line(p, w, al, c, shut) { if (al <= .01) return; K(min(1, al), c, w); trace(p, shut); X.stroke(); },
  fill(p, al, c) { F2(min(1, al), c); trace(p, true); X.fill(); },
  rect(x, y, w, h, al, c) { F2(al, c); X.fillRect(x, y, w, h); },
  shape(d, x, y, z, ang, al, c, w, sx, sy) { if (al <= .01 || !(z > 0)) return; if (w) K(min(1, al), c, w); else F2(min(1, al), c); X.save(); X.translate(x, y); X.rotate(ang); X.scale(z * sx, z * sy); if (w) X.stroke(glyph(d)); else X.fill(glyph(d), 'evenodd'); X.restore(); }, // filled, or a line of width w (on the figure's own grid)
  glyph(d, x, y, z, ang, w, al, c) { K(min(1, al), c, w / z); X.save(); X.translate(x, y); X.rotate(ang); X.scale(z, z); X.stroke(glyph(d)); X.restore(); },
};
export function drawParts(ctx, q, t, alpha = 1) { X = ctx; A = alpha; ctx.save(); if (q.flip) ctx.transform(...q.flip); ctx.lineCap = ctx.lineJoin = 'round'; fc = sc = ''; try { emitParts(SINK, q, t); } finally { ctx.restore(); } }
const LOOSE = Object.fromEntries(Object.entries(SINK).map(([k, f]) => [k, (...a) => { fc = sc = ''; f(...a); }])); // scenes also use the canvas directly, so colors are always set again
export function sinkOn(ctx, f, alpha = 1) { X = ctx; A = alpha; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; try { f(LOOSE); } finally { ctx.restore(); } } // draw scenes, pets and bursts with the same brushes
// A small set of particles that does not belong to a shape: spots = [x, y, normal x, normal y, contour]
export function tiny(kind, color, color2, spots, o) { const c = [0, 1].map(i => spots.reduce((a, p) => a + p[i], 0) / spots.length); return { kind, color, color2, count: 30, size: 14, spread: 80, v: 1, ch: .3, form: 'natural', dir: 0, rare: 'off', from: 'edge', shut: false, seed: 1, spots, c, R: max(10, ...spots.map(p => hypot(p[0] - c[0], p[1] - c[1]))), ...o }; }
