// Particles. Everything is a pure function of time, so nothing is simulated or stored, and a worker can draw it on another processor core.
// A "spec" (made in render.js) holds the settings plus where particles start: spots = [x, y, normal x, normal y, contour].
const TAU = Math.PI * 2, { sin, cos, floor, round, min, max, sqrt, atan2, hypot, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = (i, j) => { let h = Math.imul(i + 1, 374761393) + Math.imul(j + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const KINDS = {
  embers: 'Embers', sparks: 'Sparks', flames: 'Flames', smoke: 'Smoke', lightning: 'Lightning', pulse: 'Pulse', wind: 'Wind', glitch: 'Glitch', occult: 'Occult', void: 'Black hole', tentacles: 'Tentacles', eyes: 'Eyes', ghosts: 'Ghosts', code: 'Code rain',
  toxic: 'Toxic drips', fireflies: 'Fireflies', stars: 'Twinkle stars', bubbles: 'Bubbles', snow: 'Snow',
};
export const FORMS = { natural: 'Normal', stream: 'Streams', vortex: 'Vortex', orbit: 'Orbit', burst: 'Burst out', suck: 'Suck in', fountain: 'Fountain', swarm: 'Swarm' };
export const FROM = { edge: 'Whole edge', corners: 'Corners', inside: 'Inside', centre: 'Center', top: 'Top', bottom: 'Bottom', left: 'Left side', right: 'Right side', custom: 'My spots' };

// ---------- signs for Occult and Code rain, drawn on a grid from -5 to 5 ----------
const ngon = (n, k, r = 5, a0 = -PI / 2) => { let d = ''; for (let i = 0; i < n; i++) { const a = a0 + i * k * TAU / n; d += (i ? 'L' : 'M') + (cos(a) * r).toFixed(2) + ' ' + (sin(a) * r).toFixed(2); } return d + 'Z'; };
const circ = (r, x = 0, y = 0) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const RUNES = [ngon(5, 2), ngon(3, 1) + 'M-3 1H3', ngon(3, 1, 5, PI / 2) + 'M-3 -1H3', circ(3, 0, -1) + 'M0 2V5M-2 3.8H2', circ(4.5) + circ(1.2), 'M-3 -5V5M-3 -5L3 -1.5L-3 1.5', 'M-3 5V-5L3 5V-5', 'M0 -5V5M-3.5 -2L0 -5L3.5 -2', 'M-3 -5L3 0L-3 5M3 -5L-3 0L3 5', 'M3 -4.5A5 5 0 1 0 3 4.5A4 4 0 1 1 3 -4.5', 'M0 -5V5M-4 -1.5L4 1.5M-4 1.5L4 -1.5', 'M-5 0Q0 -5 5 0Q0 5 -5 0Z' + circ(1.4), 'M-4 -4V0A4 4 0 0 0 4 0V-4M0 -5V5'];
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
export function emitParts(s, q, t) {
  const sp = q.spots, N = sp.length; if (!N) return;
  const { kind, color: c, color2: c2, spread: D, size: Z, v, ch } = q, nat = q.form === 'natural', calm = min(1, ch / .3), o = { x: 0, y: 0, ang: 0 }, [cx, cy] = q.c;
  const spot = r => sp[floor(r * N) % N], flick = i => ch > .45 && hash(floor(t * 16), i) < (ch - .45) * .8 ? .25 : 1;
  const each = (n, f) => { for (let k = 0; k < n; k++) { const u = t * v / lerp(1.6, 4, hash(k, 1)) + hash(k, 2), cy = floor(u), R = j => hash(k + cy * 977, j); f(k, u - cy, R, spot(R(3))); } };
  if (BIG[kind]) return BIG[kind]({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, calm, o, cx, cy, spot, flick, each });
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
      case 'snow': if (nat) { x += sin(a * 5 + R(5) * TAU) * D * .15 * calm + (R(6) - .5) * D * .6; y += a * D - D * .25; } break;
    }
    if (nat && ch > .3) { o.x = x; o.y = y; shake(q, o, t, i); x = o.x; y = o.y; } al = clamp(al * flick(i), 0, 1); if (z < .05 || al < .01) return;
    if (kind === 'fireflies' || kind === 'smoke') s.soft(x, y, z, al, col);
    else if (kind === 'sparks') s.line([x, y, x - cos(ang) * z * 2.5, y - sin(ang) * z * 2.5], z * .45, al, col);
    else if (kind === 'stars') { const p = []; for (let k = 0; k < 8; k++) { const r = k % 2 ? z * .22 : z, b = k * PI / 4; p.push(x + cos(b) * r, y + sin(b) * r); } s.fill(p, al, col); }
    else if (kind === 'toxic') { const p = [x, y - z * 1.7]; for (let k = 0; k < 7; k++) { const b = k * PI / 6; p.push(x + cos(b) * z * .55, y + sin(b) * z * .55); } s.fill(p, al, col); }
    else if (kind === 'bubbles') s.ring(x, y, z * .5, max(.6, z * .14), al, col); else s.dot(x, y, z * .5, al, col);
  });
}

// The big ones draw whole lines and figures instead of specks.
const BIG = {
  lightning({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, spot, flick }) { // steady = humming energy arcs, unsteady = wild branching bolts
    const K = 11, rate = lerp(1.2, 16, ch) * (.4 + v * .6), wild = clamp(ch * 2.2, 0, 1);
    for (let i = 0, n = max(1, round(q.count / 7)); i < n; i++) {
      const u = t * rate + hash(i, 2) * 7, k = floor(u), f = u - k, R = j => hash(i + k * 613, j); if (ch > .2 && R(9) < .22) continue;
      const A = spot(R(3)), jump = sp[(floor(R(3) * N) + 1 + floor((.05 + R(7) * .14) * N)) % N], out = R(4) < .45 || N < 12 || jump[4] !== A[4] || hypot(A[0] - jump[0], A[1] - jump[1]) > D * 2 + q.R * .5, b = atan2(A[3], A[2]) + (R(5) - .5) * (.5 + ch), len = D * lerp(.35, 1.1, R(6)), B = out ? [A[0] + cos(b) * len, A[1] + sin(b) * len] : jump;
      const dx = B[0] - A[0], dy = B[1] - A[1], L = hypot(dx, dy) || 1, amp = min(L * .4, D * lerp(.07, .42, ch)), arch = out ? 0 : D * .25 * (1 + R(8)), a0 = (hash(i, 8) + t * v * .25) % .7, pts = [];
      for (let j = 0; j <= K; j++) {
        const a = j / K, rough = hash(j + k * 31, i + 50) * 2 - 1;
        if (nat) { const z = j && (j < K || out) ? lerp(sin(t * 5 * v + j * 1.1 + i) * .5, rough, wild) * amp : 0, e = sin(PI * a) * arch; pts.push(A[0] + dx * a - dy / L * z + lerp(A[2], B[2] || 0, a) * e, A[1] + dy * a + dx / L * z + lerp(A[3], B[3] || 0, a) * e); }
        else { fly(q, o, A, a0 + a * .3, R, t + (q.form === 'orbit' || q.form === 'swarm' ? a * .5 / max(.2, v) : 0), i); const z = D * lerp(.03, .3, ch); pts.push(o.x + rough * z, o.y + (hash(j + k * 37, i + 51) * 2 - 1) * z); }
      }
      const al = (ch > .2 ? 1 - f * f : sqrt(max(0, sin(PI * f)))) * flick(i); s.line(pts, Z * .9, al * .22, c2); s.line(pts, Z * .34, al * .8, c2); s.line(pts, Z * .14, al, c);
      if (ch > .25) for (let m = 0; m < 2; m++) { const j = 2 + floor(R(11 + m) * (K - 4)), br = [pts[j * 2], pts[j * 2 + 1]]; let g = atan2(dy, dx) + (R(13 + m) < .5 ? -1 : 1) * (.5 + R(15 + m) * .6); for (let z = 0; z < 4; z++) { g += (hash(z + k * 7, i + m * 9) - .5) * 2 * ch; br.push(br[z * 2] + cos(g) * L * .09, br[z * 2 + 1] + sin(g) * L * .09); } s.line(br, Z * .16, al * .7, c2); }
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
      const K = 12, pts = [], len = .34, al = sin(PI * a) * .85 * flick(i), d = q.dir, bend = (R(6) - .5) * (.3 + ch * 2.4), curl = R(7) < .4 ? (R(8) < .5 ? -1 : 1) * 5.5 : 0;
      if (nat) { let x = P[0] + cos(d) * (a - .5) * D * 1.6 - sin(d) * (R(5) - .5) * D * .7, y = P[1] + sin(d) * (a - .5) * D * 1.6 + cos(d) * (R(5) - .5) * D * .7, g = d; const st = D * .07 * lerp(.6, 1.3, R(9)); for (let k = 0; k < K; k++) { pts.push(x, y); g += bend / K + sin(k * .9 + t * 3 + i) * .12 * (.3 + ch) + (curl && k > 6 ? curl / 6 * a : 0); x += cos(g) * st; y += sin(g) * st; } }
      else for (let k = 0; k < K; k++) { const e = k / K; if (q.form === 'orbit' || q.form === 'swarm') fly(q, o, P, a, R, t + e * .7 / max(.2, q.v), i); else fly(q, o, P, a * (1 - len) + e * len, R, t, i); pts.push(o.x, o.y); }
      const w = Z * lerp(.12, .3, R(4)), col = i % 3 ? c : c2; s.line(pts, w, al * .55, col); s.line(pts.slice(8, 20), w * 1.7, al * .6, col);
    });
  },
  glitch({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, o, each, spot }) { // broken-signal blocks, plus slices of the outline jumping sideways
    const rate = lerp(2, 18, ch) * (.4 + v * .6), g = max(2, Z * .5), snap = n => round(n / g) * g, T = floor(t * rate);
    for (let i = 0; i < 7; i++) { const k = floor(t * rate * .6 + hash(i, 1)), R = j => hash(i * 71 + k, j); if (R(1) > .35 + ch * .6) continue; const a = floor(R(2) * N), m = floor(N * .04 + R(3) * N * .1), dx = (R(4) - .5) * D * (.25 + ch * .7), pts = []; for (let j = a; j < min(N, a + m) && sp[j][4] === sp[a][4]; j++) pts.push(sp[j][0] + dx, sp[j][1]); if (pts.length > 3) s.line(pts, Z * .3, .85, i % 2 ? c : c2); }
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
    each(q.count, (i, a, R, P) => { if (nat) { const b = R(5) * TAU + a * a * 5.5, r = r0 * (1 - a) ** .7 * lerp(.75, 1, R(6)); o.x = cx + cos(b) * r; o.y = cy + sin(b) * r; o.ang = b + PI / 2 + .5; shake(q, o, t, i); } else fly(q, o, P, a, R, t, i); const z = Z * lerp(.3, .8, R(4)) * (1 - a * .6), l = z * (1.5 + a * 5); s.line([o.x, o.y, o.x - cos(o.ang) * l, o.y - sin(o.ang) * l], z * .5, min(1, a * 5) * (1 - a ** 6) * flick(i), R(10) < .5 ? c : c2); });
  },
  tentacles({ s, q, t, sp, N, c, c2, D, Z, v, ch, nat, cx, cy }) {
    const K = 13;
    for (let i = 0, n = clamp(round(q.count / 5), 1, 40); i < n; i++) {
      const P = sp[floor((i + hash(i, 3) * .6) * N / n) % N], b0 = nat ? atan2(P[3], P[2]) + (hash(i, 4) - .5) * .5 : q.form === 'stream' ? q.dir : atan2(P[1] - cy, P[0] - cx) + (q.form === 'suck' ? PI : 0), L = D * lerp(.6, 1.15, hash(i, 5)) * (.92 + .08 * sin(t * v + i)), curl = q.form === 'vortex' || q.form === 'orbit' ? 2.2 : 0, droop = q.form === 'fountain' ? (cos(b0) >= 0 ? 2 : -2) : 0, w0 = Z * lerp(.6, 1.1, hash(i, 6)), l = [], r = [], dots = []; let x = P[0] - cos(b0) * w0 * .4, y = P[1] - sin(b0) * w0 * .4;
      for (let k = 0; k <= K; k++) {
        const a = k / K, b = b0 + curl * a + droop * a * a + (sin(t * v * 1.5 + i * 2.1 - a * 4) * .75 + sin(t * v * 2.3 + i - a * 7) * .35) * a * (.4 + ch * 2.6) + (ch > .6 ? (hash(floor(t * 12) + k, i) - .5) * (ch - .6) * 2 : 0), w = w0 * (1 - a) ** .8 * .5; if (k) { x += cos(b) * L / K; y += sin(b) * L / K; }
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
const F = (al, c) => { X.globalAlpha = A * al; if (fc !== c) X.fillStyle = fc = c; }, K = (al, c, w) => { X.globalAlpha = A * al; if (sc !== c) X.strokeStyle = sc = c; X.lineWidth = w; };
const SINK = {
  soft(x, y, r, al, c) { X.globalAlpha = A * al; X.drawImage(soft(c), x - r, y - r, r * 2, r * 2); },
  dot(x, y, r, al, c) { F(al, c); X.beginPath(); X.arc(x, y, max(0, r), 0, TAU); X.fill(); },
  ring(x, y, r, w, al, c) { K(al, c, w); X.beginPath(); X.arc(x, y, max(0, r), 0, TAU); X.stroke(); },
  line(p, w, al, c, shut) { if (al <= .01) return; K(min(1, al), c, w); trace(p, shut); X.stroke(); },
  fill(p, al, c) { F(min(1, al), c); trace(p, true); X.fill(); },
  rect(x, y, w, h, al, c) { F(al, c); X.fillRect(x, y, w, h); },
  glyph(d, x, y, z, ang, w, al, c) { K(min(1, al), c, w / z); X.save(); X.translate(x, y); X.rotate(ang); X.scale(z, z); X.stroke(glyph(d)); X.restore(); },
};
export function drawParts(ctx, q, t, alpha = 1) { X = ctx; A = alpha; ctx.save(); if (q.flip) ctx.transform(...q.flip); ctx.lineCap = ctx.lineJoin = 'round'; fc = sc = ''; try { emitParts(SINK, q, t); } finally { ctx.restore(); } }
