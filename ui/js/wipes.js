// The short change-over every theme plays when he picks it. a goes 0..1 while the old theme gets covered and 1..2 while the new one appears. At 1 the whole screen must be covered.
import { hash, ngon, circ, F, fig, bat, eye, SIGN, FLAKES, COGS } from './rare.js';
import { bolt } from './worlds.js';
const H = 600, TAU = Math.PI * 2, { sin, cos, floor, round, min, max, abs, hypot, PI, ceil } = Math, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = k => k * k * (3 - 2 * k);
const edges = a => [ease(clamp(a)), ease(clamp(a - 1))], RAY = COGS[2].split('Z')[0] + 'Z';

function sweep(s, W, a, cols, prof, m, down) { // a wall that rises (or pours down) over the screen and leaves on the other side
  const [k, o] = edges(a), Y = v => down ? H - v : v;
  cols.forEach((c, i) => { const top = lerp(H + m, -m, k) + i * m * .42, bot = lerp(H + m * 2.2, -m, o) - i * m * .42, p = [], n = 60; if (bot < top) return; for (let j = 0; j <= n; j++) p.push(j / n * (W + 20) - 10, Y(top + prof(j / n * W, i))); for (let j = n; j >= 0; j--) p.push(j / n * (W + 20) - 10, Y(o ? bot + prof(j / n * W, i) : H + m * 2.2)); s.fill(p, 1, c); });
}
function hole(x, W, a, c, shape, r0) { // grows out of the middle, then opens up the same way. shape(radius) adds to the path
  const [k, o] = edges(a), R = hypot(W, H) * r0; x.globalAlpha = 1; x.fillStyle = c; x.beginPath(); if (a < 1) shape(R * k); else { x.rect(-10, -10, W + 20, H + 20); if (o) shape(R * o); } x.fill('evenodd'); return a < 1 ? R * k : R * o;
}
const disc = (x, W) => r => { x.moveTo(W / 2 + r, 300); x.arc(W / 2, 300, max(0, r), 0, TAU); };
const doors = a => ease(clamp((a < 1 ? a : 2 - a) * 1.15));

export const WIPES = {
  steam(s,x,W,a) { sweep(s,W,a,['#ffdd9d','#eb8382','#421d3c'],v => 19*cos(v*.04)+10*sin(v*.09),48); },
  tesla(s,x,W,a) { sweep(s,W,a,['#ffffff','#52ffdf','#141654'],v => 36*abs(v/55%2-1),48,true); },
  venom(s, x, W, a) { // jaws snap shut
    const k = ease(a < 1 ? a : 2 - a), e = lerp(-170, 306, k), n = round(W / 70);
    for (const d of [0, 1]) { const Y = v => d ? H - v : v; if (e > 0) s.rect(-5, d ? Y(e) : -5, W + 10, e + 5, 1, '#063d1b'); s.line([-20, Y(e - 14), W + 20, Y(e - 14)], 26, 1, '#0b6b2e'); for (let i = 0; i <= n; i++) { const X = (i + d * .5) * W / n, big = [.3, .7].some(u => abs(i + d * .5 - round(n * u)) < .3), l = big ? 150 : 56; s.fill([X - W / n * .44, Y(e - 4), X + W / n * .44, Y(e - 4), X + 3, Y(e + l)], 1, '#f1ffe8'); if (big) s.dot(X + 3, Y(e + l + 8 + (a * 70) % 30), 7, 1, '#36f06c'); } }
  },
  slime: (s, x, W, a) => sweep(s, W, a, ['#b5f51d', '#6f9a15', '#3a520c'], (X, i) => -(abs(sin(X * .021 + i * 1.7)) ** 3) * 95 - sin(X * .05 + i) * 12, 130, true),
  terminal(s, x, W, a, t) { // binary rain
    const n = round(W / 21), w = W / n, N = 29; x.font = '600 20px Consolas, monospace'; x.textAlign = 'center';
    for (let i = 0; i < n; i++) { const d = hash(i, 1) * .45, k = clamp((a - d) / .55) * (N + 1), o = clamp((a - 1 - d) / .55) * (N + 10), X = i * w, top = o * 21 - 12; if (k <= 0 || o > N + 2) continue; s.rect(X - .5, top, w + 1, max(0, (a < 1 ? k * 21 : 640) - top), 1, '#000b04'); for (let j = 0; j < 14; j++) { const r = floor(a < 1 ? k - j : o + j * 1.6); if (r < 0 || r > N) continue; x.globalAlpha = 1 - j / 15; x.fillStyle = j ? '#00ff41' : '#e0ffe8'; x.fillText(hash(r * 7 + floor(t * 14), i) > .5 ? '1' : '0', X + w / 2, r * 21 + 4); } }
  },
  forest(s, x, W, a, t) { // fog and ghosts drift across
    const [k, o] = edges(a), r = lerp(-140, W + 140, k), l = lerp(-140, W + 160, o), c = '#5f9a80'; if (r > l) { s.rect(l, -5, r - l, H + 10, 1, c); for (let i = 0; i < 9; i++) { const y = i * 75, b = 70 + 20 * sin(i * 2 + t * 3); s.dot(r, y, b, 1, c); if (o) s.dot(l, y + 30, b, 1, c); } }
    const X = lerp(-300, W + 300, a / 2); for (let i = 0; i < 7; i++) fig(s, F.ghost, X + (hash(i, 1) - .5) * W * .5, 70 + i * 76 + sin(t * 5 + i) * 18, 9 + hash(i, 2) * 8, sin(t * 4 + i) * .2, 1, i % 2 ? '#ffffff' : '#2f8f66', '#0c2c1e'); for (let i = 0; i < 24; i++) s.shape(SIGN.leaf, X + (hash(i, 3) - .5) * W * .6, hash(i, 4) * H + sin(t * 5 + i) * 30, 4, t * 4 + i, 1, i % 3 ? '#1f8a5a' : '#0f5a3a', 0, 1, 1);
  },
  necro(s, x, W, a, t) { // a summoning circle
    const C = W / 2, r = hole(x, W, a, '#1d0f33', disc(x, W), .52), m = min(1, a * 4, (2 - a) * 4), al = a < 1 ? 1 : max(0, 1 - r / 400); s.ring(C, 300, r, 10, 1, '#5dff7f'); for (const [d, w] of [[circ(5), .12], [circ(4.4), .08]]) s.shape(d, C, 300, 52 * m, 0, al, '#5dff7f', w, 1, 1); s.shape(ngon(7, 3, 4.4), C, 300, 52 * m, t * 2, al, '#5dff7f', .13, 1, 1); s.shape(ngon(3, 1, 2.2), C, 300, 52 * m, -t * 3, al, '#5dff7f', .12, 1, 1);
    if (a < 1.25) { const q = 1 - clamp((a - 1) * 4); s.soft(C, 300, 260 * m, .6 * q, '#5dff7f'); fig(s, F.skull, C, 300, 20 * m, 0, q, '#ffffff', '#5dff7f'); }
  },
  ember(s, x, W, a, t) { // a wall of fire
    sweep(s, W, a, ['#ffc83a', '#ff7a1f', '#c2300f', '#5a1208'], (X, i) => -abs(sin(X * .016 + i * 2 + t * 5) * sin(X * .043 - t * 8 + i)) * 120, 150); for (let i = 0; i < 40; i++) { const k = (a * .8 + hash(i, 1)) % 1; s.dot(hash(i, 2) * W + sin(t * 6 + i) * 14, H * (1.1 - k * 1.2), 3 + hash(i, 3) * 5, min(1, a * 4, (2 - a) * 4), i % 2 ? '#ffe98a' : '#ff7a1f'); }
  },
  blood(s, x, W, a, t) { // the moon swallows everything, then a cloud of bats tears it open
    const C = W / 2, r = hole(x, W, a, '#c2263a', disc(x, W), .52); if (a < 1) { s.ring(C, 300, r, 12, 1, '#ff8a92'); for (const [u, v, z] of [[-.3, -.3, .16], [.35, .1, .12], [-.1, .4, .1], [.2, -.4, .08]]) s.dot(C + u * r, 300 + v * r, z * r, .3, '#7a0f20'); }
    for (let i = 0; i < 46; i++) { const b = i * 2.4, q = a < 1 ? hypot(W, H) * .55 * (1 - ease(a)) * lerp(.2, 1.1, hash(i, 1)) + 20 : r + hash(i, 1) * 90; bat(s, C + cos(b) * q, 300 + sin(b) * q, 6 + hash(i, 2) * 9, 0, 1, '#1c0408', '#1c0408', t * 16 + i); }
  },
  ocean(s, x, W, a, t) { // a huge wave
    sweep(s, W, a, ['#b8e8f8', '#35c4f0', '#0f7aa8', '#0a4a70'], (X, i) => sin(X * .013 + t * 4 + i) * 26 + sin(X * .03 - t * 5) * 10, 90); const [k, o] = edges(a), y0 = lerp(H + 90, -90, k) + 70, y1 = lerp(H + 200, -90, o) - 60; for (let i = 0; i < 34; i++) { const Y = hash(i, 1) * H; if (Y > y0 && Y < y1) { if (i % 4) s.ring(hash(i, 2) * W, Y - a * 30, 6 + hash(i, 3) * 16, 3, .9, '#d8f6ff'); else fig(s, F.fish, hash(i, 2) * W + a * 160, Y, 6, 0, 1, '#ffc04a', '#ffffff'); } }
  },
  meadow(s, x, W, a) { // a giant flower blooms
    const C = W / 2, g = a * 1.4, petal = r => { for (let i = 0; i <= 90; i++) { const b = i / 90 * TAU, q = r * (.72 + .28 * abs(cos(b * 4))), X = C + cos(b + g) * q, Y = 300 + sin(b + g) * q; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.closePath(); }; hole(x, W, a, '#ff8ab4', petal, .74); if (a < 1) { const k = ease(a) * hypot(W, H); x.fillStyle = '#ffffff'; x.beginPath(); petal(k * .4); x.fill(); s.dot(C, 300, k * .12, 1, '#ffd23f'); }
    for (let i = 0; i < 30; i++) { const q = a * lerp(.4, 1.3, hash(i, 1)); s.shape(SIGN.leaf, C + cos(i * 2.4) * q * W * .4, 300 + sin(i * 2.4) * q * 330, 4, i + a * 4, min(1, a * 4, (2 - a) * 3), i % 2 ? '#5cb062' : '#ffffff', 0, 1, 1); }
  },
  storm(s, x, W, a, t) { // clouds roll shut, one strike, clouds roll away. A glow, not a flash
    const e = lerp(-130, 330, ease(a < 1 ? a : 2 - a)); for (const d of [0, 1]) { const Y = v => d ? H - v : v; if (e > 0) s.rect(-5, d ? Y(e) : -5, W + 10, e + 5, 1, '#1c2740'); for (let i = 0; i < 13; i++) { const X = (i + d * .5) * W / 12 + sin(t * 2 + i) * 8; s.dot(X, Y(e), 58 + 22 * sin(i * 2.3), 1, '#1c2740'); s.dot(X + 20, Y(e - 74), 46, .5, '#33415a'); } }
    const b = 1 - abs(a - 1) * 2; if (b > 0) { s.soft(W / 2, 300, 420, b * .4, '#ffe14a'); bolt(s, W * .46, -10, W * .54, 610, 11, b, '#ffffff', '#ffe14a'); bolt(s, W * .5, 250, W * .85, 520, 17, b * .8, '#ffffff', '#ffe14a'); bolt(s, W * .5, 300, W * .15, 560, 23, b * .8, '#ffffff', '#ffe14a'); }
  },
  clock(s, x, W, a) { // brass doors with a lock made of cogs
    const C = W / 2, k = doors(a), w = k * (C + 4); for (const d of [0, 1]) { const X = v => d ? W - v : v; s.rect(d ? W - w : 0, -5, w, H + 10, 1, '#6b4a1e'); for (let i = 0; i < 9; i++) s.shape(COGS[i % 3], X(w - 90 - (i % 3) * C * .3), 70 + floor(i / 3) * 230 + (i % 2) * 40, 13 + i % 4 * 4, (d ? -1 : 1) * a * 5, 1, i % 2 ? '#b57f35' : '#8a5f24', 0, 1, 1); if (w > 1) s.rect(d ? W - w : w - 14, -5, 14, H + 10, 1, '#d69a4a'); for (let i = 0; i < 10; i++) s.dot(X(w - 28), 30 + i * 60, 5, 1, '#f4d08a'); }
    const m = clamp((k - .8) * 5); if (m) { s.shape(RAY, C, 300, 30 * m, a * 6, 1, '#e8a33d', 0, 1, 1); s.shape(COGS[1], C, 300, 19 * m, -a * 8, 1, '#5a3d18', 0, 1, 1); }
  },
  ice(s, x, W, a) { // frost grows in from the edges, then shatters
    const R = 34, n = ceil(W / (R * 1.5)) + 1, m = ceil(H / (R * 1.732)) + 1; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const X = i * R * 1.5, Y = j * R * 1.732 + (i % 2 ? R * .866 : 0), far = min(1, hypot((X - W / 2) / W * 2, (Y - 300) / 300) / 1.3), h = hash(i * 31 + j, 2), k = clamp((a - (1 - far) * .6 - h * .15) / .25), o = clamp((a - 1 - far * .4 - h * .25) / .35), y = Y + o * o * 320; if (k <= 0 || o >= 1) continue;
      s.shape(SIGN.hex, X, y, R * .208 * k * (1 - o * .6), PI / 6 + o * 12 * (h - .5) + (1 - k), 1, ['#5fa8c4', '#4a8fae', '#7cc0d8', '#549cba'][floor(h * 4)], 0, 1, 1); if (h > .7 && k === 1) s.shape(FLAKES[floor(h * 30) % 3], X, y, R * .14, 0, 1 - o, '#d8f4ff', .5, 1, 1);
    }
  },
  arcade(s, x, W, a) { // pixels
    const n = round(W / 37), w = W / n; for (let i = 0; i < n; i++) for (let j = 0; j < 17; j++) { const d = (a < 1 ? a : 2 - a) - hash(i * 37 + j, 5) * .75; if (d > 0) s.rect(i * w - .5, j * 36 - .5, w + 1, 37, 1, d < .09 ? '#ffffff' : d < .22 ? ['#ff4fd8', '#6df2ff', '#ffe14a', '#b5f51d'][(i * 7 + j * 3) % 4] : (i + j) % 2 ? '#1c0a33' : '#250f45'); }
  },
  space(s, x, W, a) { // everything spirals into a black hole
    const C = W / 2, r = hole(x, W, a, '#000005', disc(x, W), .52); s.ring(C, 300, r, 7, 1, '#fff0d8'); s.ring(C, 300, r + 13, 14, .5, '#ff9a5a'); s.ring(C, 300, r + 36, 28, .25, '#a78bff'); for (let i = 0; i < 90; i++) { const u = (hash(i, 1) + a * .9) % 1, q = r + 20 + (1 - u) * 380, b = i * 2.4 + u * 5; s.line([C + cos(b) * q, 300 + sin(b) * q, C + cos(b - .13) * (q + 12), 300 + sin(b - .13) * (q + 12)], 3, u * min(1, (2 - a) * 4), i % 3 ? '#ffd8a8' : '#c8b4ff'); }
  },
  tomb(s, x, W, a, t) { // the stone doors of a tomb
    const C = W / 2, k = doors(a), w = k * (C + 4), G = ['M-5 0Q0 -4 5 0Q0 4 -5 0ZM0 2V5', 'M0 0V5M-2.500 2H2.500' + circ(2, 0, -2), 'M-4 4L0 -4L4 4Z', 'M-4 0Q-2 -3 0 0T4 0', SIGN.moon, 'M-3 -4V4M0 -4V4M3 -4V4', circ(3) + circ(1), 'M-4 3H4M-3 3V-1L0 -4L3 -1V3'];
    for (const d of [0, 1]) { s.rect(d ? W - w : 0, -5, w, H + 10, 1, '#8a6a30'); for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) { const X = w - C + (i + .5) * C / 6, q = d ? W - X : X; s.line([q - C / 12, r * 120, q + C / 12, r * 120], 4, 1, '#5a4218'); s.shape(G[(i * 3 + r * 5 + d) % 8], q, r * 120 + 60, 7, 0, 1, (i + r + floor(t * 5)) % 3 ? '#4a3512' : '#35e0b0', .9, 1, 1); } if (w > 1) s.rect(d ? W - w : w - 12, -5, 12, H + 10, 1, '#d8b45a'); }
    for (let i = 0; i < 30; i++) { const u = (a * 1.6 + hash(i, 1)) % 1; s.dot(C + (hash(i, 2) - .5) * 160, u * H, 2 + hash(i, 3) * 3, k > .85 ? 1 - u : 0, '#f4dc9a'); } const m = clamp((k - .9) * 10); if (m) { s.soft(C, 300, 190 * m, .8, '#35e0b0'); eye(s, C, 300, 80 * m, .8, 1, '#eafff8', '#12a07a', 0, 0, false); }
  },
};
