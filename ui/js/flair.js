// Small shows for the buttons: every icon has three animations, and particle buttons burst into their own particles. The button itself has always already done its work.
import { hash } from './rare.js';
import { drawParts, sinkOn, tiny, surprise } from './parts.js';
import { set } from './settings.js';
import { LASTS } from './bestiary.js';

// ---------- icon animations ----------
// A motion is a list of transforms, spread evenly over its time. Some also fade (o) or draw the line (draw).
const MOVE = {
  spin: ['rotate(-360deg)', 'none'], back: ['rotate(360deg)', 'none'], press: ['none', 'scale(.68)', 'scale(1.14)', 'none'], pop: ['scale(0)', 'scale(1.35)', 'none'], wobble: ['none', 'rotate(-16deg) scale(1.1)', 'rotate(12deg)', 'rotate(-5deg)', 'none'], flip: ['rotateY(-360deg)', 'none'], roll: ['rotateX(-360deg)', 'none'],
  fall: { t: ['translateY(-22px)', 'translateY(0) scale(1.12, .8)', 'none'], o: [0, 1, 1] }, left: { t: ['translateX(-18px)', 'translateX(2px)', 'none'], o: [0, 1, 1] }, right: { t: ['translateX(18px)', 'translateX(-2px)', 'none'], o: [0, 1, 1] }, rise: { t: ['translateY(22px)', 'translateY(-3px)', 'none'], o: [0, 1, 1] }, draw: { draw: 60 },
  rub: ['none', 'translate(-4px, 2px) rotate(-8deg)', 'translate(4px, -1px) rotate(6deg)', 'translate(-3px, 1px) rotate(-5deg)', 'none'], wide: ['scaleX(0)', 'none'], tall: ['scaleY(0)', 'scaleY(1.2)', 'none'], pour: ['none', 'rotate(28deg)', 'rotate(22deg)', 'none'], drip: { t: ['translateY(-6px) scale(0)', 'translateY(4px)', 'translateY(12px) scale(1.5, .4)', 'none'], o: [1, 1, 0, 1] }, stretch: ['none', 'scale(.82, 1.35)', 'scale(1.15, .8)', 'scale(.96, 1.06)', 'none'],
  snipA: ['none', 'rotate(-17deg)', 'rotate(9deg)', 'rotate(-17deg)', 'none'], snipB: ['none', 'rotate(17deg)', 'rotate(-9deg)', 'rotate(17deg)', 'none'], up: ['none', 'translateY(-7px)', 'none'], down: ['none', 'translateY(7px)', 'none'], nudgeL: ['none', 'translateX(-7px)', 'none'], nudgeR: ['none', 'translateX(7px)', 'none'], lid: ['none', 'translate(3px, -5px) rotate(22deg)', 'translate(3px, -5px) rotate(16deg)', 'none'], blink: ['none', 'scaleY(.05)', 'none', 'scaleY(.05)', 'none'],
  // the silly ones
  melt: { t: ['none', 'translateY(5px) scale(1.25, .55) skewX(8deg)', 'translateY(10px) scale(1.7, .12)', 'translateY(10px) scale(1.7, .12)', 'scale(.8, 1.25)', 'none'] }, run: ['none', 'translateX(-5px) skewX(10deg)', 'translateX(64px) skewX(-24deg)', { transform: 'translateX(-64px) skewX(-24deg)', easing: 'ease-out' }, 'translateX(4px) skewX(8deg)', 'none'], boing: ['none', 'scale(1.3, .6)', 'translateY(-17px) rotate(180deg) scale(.9, 1.15)', 'translateY(0) rotate(360deg) scale(1.3, .65)', 'rotate(360deg)'],
  jelly: ['none', 'scale(1.35, .7)', 'scale(.72, 1.3)', 'scale(1.18, .86)', 'scale(.94, 1.06)', 'none'], giant: ['none', 'scale(.6)', 'scale(2.3) rotate(-10deg)', 'scale(2.3) rotate(10deg)', 'none'], ghost: { t: ['none', 'translate(3px, -9px)', 'translate(-3px, -20px) scale(1.2)', 'translateY(14px) scale(.4)', 'none'], o: [1, .7, 0, 0, 1] }, dizzy: ['none', 'rotate(200deg) scale(.8)', 'rotate(540deg) scale(1.15)', 'rotate(700deg)', 'rotate(735deg)', 'rotate(712deg)', 'rotate(720deg)'], twister: ['none', 'rotateY(540deg) translateY(-8px) scale(.75, 1.2)', 'rotateY(1080deg)'],
  faint: ['none', 'rotate(-10deg)', 'translateY(6px) rotate(94deg)', 'translateY(6px) rotate(88deg)', 'translateY(6px) rotate(90deg)', 'none'], shiver: ['none', ...Array.from({ length: 9 }, (_, i) => `translateX(${i % 2 ? 2.5 : -2.5}px) scale(.95)`), 'none'], peek: ['none', 'translateY(44px)', 'translateY(44px)', 'translateY(12px) rotate(-14deg)', 'translateY(12px) rotate(14deg)', 'none'], rocket: { t: ['none', 'translateY(4px) scale(1.1, .85)', 'translateY(-52px) scale(.8, 1.3)', 'translateY(52px) scale(.8, 1.3)', 'translateY(-4px)', 'none'], o: [1, 1, 0, 0, 1, 1] }, swing: ['none', 'translateY(3px) rotate(38deg)', 'translateY(3px) rotate(-30deg)', 'translateY(2px) rotate(18deg)', 'rotate(-8deg)', 'none'],
};
// Three for every button. Each one: [which stroke ('' = all of it, '*' = every stroke flies off and comes back), motion, time, wait]
const ACT = {
  select: [[['', 'spin', 380]], [['', 'rocket', 620]], [['', 'dizzy', 800]]], nodes: [[[0, 'draw', 420], [1, 'pop', 300], [2, 'pop', 300, 120]], [['', 'swing', 620]], [['*', 0, 620]]], shape: [[[0, 'fall', 320], [1, 'fall', 340, 110]], [[0, 'boing', 620], [1, 'boing', 620, 120]], [[0, 'nudgeR', 420], [1, 'spin', 520]]],
  line: [[[0, 'draw', 360], [1, 'pop', 220], [2, 'pop', 260, 200]], [['', 'twister', 700]], [[1, 'jelly', 500], [2, 'jelly', 500, 100], [0, 'shiver', 520]]], eraser: [[['', 'rub', 440], [2, 'wide', 440]], [['', 'run', 700]], [['', 'faint', 900]]], cut: [[[0, 'snipA', 440], [1, 'snipB', 440], [2, 'press', 440], [3, 'press', 440]], [['', 'run', 760], [0, 'snipA', 380], [1, 'snipB', 380]], [['*', 0, 620]]],
  text: [[[0, 'fall', 240], [1, 'tall', 300, 100], [2, 'wide', 220, 240]], [['', 'giant', 620]], [['', 'melt', 900]]], paint: [[['', 'pour', 520], [2, 'drip', 520]], [['', 'melt', 900]], [['', 'boing', 660], [2, 'drip', 660]]], connect: [[[0, 'left', 320], [1, 'right', 320], [2, 'pop', 240, 260]], [[0, 'nudgeL', 260], [1, 'nudgeR', 260], ['', 'jelly', 460, 240]], [[0, 'flip', 560], [1, 'roll', 560], [2, 'shiver', 560]]],
  pull: [[['', 'stretch', 440]], [[0, 'tall', 420], [1, 'rocket', 520]], [['', 'jelly', 620]]], stuff: [[['', 'flip', 520], [1, 'spin', 620]], [[1, 'giant', 620], [0, 'press', 420]], [['', 'swing', 700]]], import: [[['', 'fall', 360], [1, 'draw', 520], [2, 'pop', 320, 200]], [[2, 'rocket', 640], [1, 'up', 420]], [['', 'peek', 900]]],
  undo: [[['', 'spin', 420]], [['', 'nudgeL', 300]], [['', 'run', 640]]], redo: [[['', 'back', 420]], [['', 'nudgeR', 300]], [['', 'run', 640]]], home: [[['*', 0, 560]], [0, 1, 2, 3].map(i => [i, 'pop', 300, i * 70]), [['', 'dizzy', 800]]], gear: [[[2, 'nudgeL', 420], [3, 'nudgeR', 420]], [['', 'spin', 520]], [['', 'shiver', 520]]], export: [[[0, 'rocket', 560], [1, 'rocket', 560]], [['', 'boing', 620]], [[2, 'down', 320], [0, 'up', 320], [1, 'up', 320]]], magnet: [[['', 'shiver', 420]], [['', 'swing', 640]], [['', 'giant', 620]]],
  minus: [[['', 'press', 300]], [['', 'spin', 360]], [['', 'ghost', 640]]], plus: [[['', 'spin', 360]], [['', 'giant', 520]], [['*', 0, 520]]], fit: [[['*', 0, 460]], [['', 'press', 320]], [['', 'twister', 640]]], help: [[['', 'wobble', 420]], [[1, 'up', 400], [0, 'jelly', 500]], [['', 'faint', 900]]], mirror: [[[1, 'nudgeL', 360], [2, 'nudgeR', 360]], [[1, 'flip', 520], [2, 'flip', 520]], [['', 'twister', 700]]],
  copy: [[[1, 'nudgeL', 340]], [['', 'boing', 600]], [[0, 'left', 360], [1, 'right', 360]]], trash: [[[0, 'lid', 560], [1, 'lid', 560]], [['', 'shiver', 480]], [[0, 'rocket', 620], [1, 'rocket', 620], [2, 'jelly', 620]]], flip: [[['', 'flip', 480]], [[1, 'nudgeL', 360], [2, 'nudgeR', 360]], [['', 'dizzy', 760]]], flipv: [[['', 'roll', 480]], [[1, 'up', 360], [2, 'down', 360]], [['', 'dizzy', 760]]], eye: [[['', 'blink', 480]], [[1, 'giant', 560]], [[1, 'nudgeL', 420]]], lock: [[[1, 'down', 320]], [['', 'shiver', 420]], [['', 'boing', 600]]],
}, ANY = [[['', 'press', 300]], [['', 'jelly', 520]], [['', 'boing', 620]], [['', 'swing', 640]], [['', 'giant', 560]], [['', 'twister', 640]], [['', 'ghost', 700]], [['', 'peek', 800]], [['', 'rocket', 620]]], lastOne = {};
const running = new WeakMap();
export const acts = ACT; // for dev/test.js
export function animate(svg, name) {
  if (!svg || !set.motion) return; let seed = 0; for (const c of name) seed += c.charCodeAt(0); const l = ACT[name] || [0, 1, 2].map(i => ANY[(seed + i * 2) % ANY.length]), i = name in lastOne ? (lastOne[name] + 1 + Math.floor(Math.random() * 2)) % 3 : Math.floor(Math.random() * 3); lastOne[name] = i; // never the same one twice in a row
  running.get(svg)?.forEach(a => a.cancel()); const on = [], parts = [...svg.children], go = (el, k, duration, delay) => { if (el) on.push(el.animate(k, { duration, delay, easing: 'ease-in-out', fill: 'backwards' })); }; running.set(svg, on);
  for (const [p, m, ms, wait = 0] of l[i]) {
    if (p === '*') { parts.forEach((e, j) => { const b = j * Math.PI * 2 / parts.length + .7; go(e, { transform: ['none', 'scale(.8)', `translate(${Math.cos(b) * 13}px, ${Math.sin(b) * 13}px) rotate(${j % 2 ? 200 : -200}deg)`, `translate(${Math.cos(b) * 11}px, ${Math.sin(b) * 11}px) rotate(${j % 2 ? 240 : -240}deg)`, 'none'] }, ms, 0); }); continue; }
    const el = p === '' ? svg : parts[p], v = MOVE[m]; if (v.draw) { go(el, { strokeDasharray: [v.draw, v.draw], strokeDashoffset: [v.draw, 0] }, ms, wait); continue; } go(el, (v.t || v).map((t, j) => ({ ...(typeof t === 'string' ? { transform: t } : t), ...(v.o && { opacity: v.o[j] }) })), ms, wait);
  }
}
// Buttons outside the tool bar. Many panels rebuild themselves after a click, so the new copy of the button is the one that moves.
addEventListener('click', e => {
  const b = e.target.closest?.('button'), s = b?.querySelector('svg.i'); if (!s || !set.motion || b.closest('#rail')) return; const n = s.dataset.i, l = b.getAttribute('aria-label');
  requestAnimationFrame(() => requestAnimationFrame(() => animate(s.isConnected ? s : [...document.querySelectorAll(`svg.i[data-i="${n}"]`)].find(q => q.closest('button')?.getAttribute('aria-label') === l && q.checkVisibility()), n)));
});

// ---------- summoned from the Bestiary ----------
const called = [];
export function summon(e, [X, Y], c, c2) { // the rare particle appears right there, in front of everything, and leaves again. Clicks go through it
  if (called.length > 5) called.shift().end(); const r = e.size === 'small' ? 46 : 105, m = r * (e.size === 'small' ? 1.6 : 3), D = set.fast ? 1 : Math.min(1.5, devicePixelRatio), cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = cv.height = m * 2 * D; cv.className = 'burst called'; cv.style.cssText = `left:${X - m}px;top:${Y - m}px;width:${m * 2}px;height:${m * 2}px`; document.body.append(cv);
  const n = Math.floor(Math.random() * 97), t0 = performance.now(), ms = LASTS[e.size] * 1000 + 500, spots = [[m, m, 0, -1, 0]], q = tiny('embers', c, c2, spots, {}), T = 5 + Math.random() * 40; let last = 0;
  const show = { end() { const i = called.indexOf(show); if (i >= 0) called.splice(i, 1); cv.remove(); } }; called.push(show);
  const paint = a => { x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, m * 2, m * 2); sinkOn(x, s => e.f({ s, q, t: T + a * ms / 1000, x: m, y: m, r, a, e: Math.min(1, a * 9, (1 - a) * 9), c, c2, n })); };
  if (!set.motion) { paint(.5); setTimeout(show.end, 3000); return; } // no movement: it stands still for three seconds
  const frame = now => { if (!called.includes(show)) return; const a = (performance.now() - t0) / ms; if (a >= 1) return show.end(); requestAnimationFrame(frame); if (now - last < (set.fast ? 30 : 13)) return; last = now; paint(a); }; requestAnimationFrame(frame);
}

// ---------- particle buttons ----------
const shows = new Set(); let turn = 0;
export function burst(el, kinds, c, c2, big = 1) { // a real puff of that particle kind, right at the button
  if (!set.motion || !el?.isConnected) return; const b = el.getBoundingClientRect(), m = 120 * big, w = b.width + m * 2, h = b.height + m * 2, D = set.fast ? 1 : Math.min(1.5, devicePixelRatio); if (shows.size > 2) shows.values().next().value.end();
  const cv = document.createElement('canvas'); cv.width = w * D; cv.height = h * D; cv.className = 'burst'; cv.style.cssText = `left:${b.left - m}px;top:${b.top - m}px;width:${w}px;height:${h}px`; document.body.append(cv);
  const n = 44, per = (b.width + b.height) * 2, spots = Array.from({ length: n }, (_, i) => { let u = i / n * per; const X = m, Y = m, W = b.width, H = b.height; if (u < W) return [X + u, Y, 0, -1, 0]; u -= W; if (u < H) return [X + W, Y + u, 1, 0, 0]; u -= H; if (u < W) return [X + W - u, Y + H, 0, 1, 0]; return [X, Y + H - (u - W), -1, 0, 0]; });
  const l = kinds.map((k, i) => tiny(k.split(':')[0], c, c2, spots, { count: Math.round(46 / kinds.length) + 8, size: 15, v: 1.3, shut: true, type: +k.split(':')[1] || 1, seed: ++turn + i })), x = cv.getContext('2d'), t0 = performance.now(), T = 5 + Math.random() * 40, rare = hash(turn, 5) < .05, ms = rare ? 1700 : 950; let last = 0;
  const show = { end() { shows.delete(show); cv.remove(); } }; shows.add(show);
  const frame = () => {
    if (!shows.has(show)) return; const a = (performance.now() - t0) / ms; if (a >= 1) return show.end(); requestAnimationFrame(frame); const now = performance.now(); if (now - last < (set.fast ? 30 : 13)) return; last = now; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, w, h); const al = Math.min(1, a * 9) * Math.min(1, (1 - a) * 2.2);
    for (const q of l) { q.spread = (14 + 62 * (1 - (1 - a) ** 3)) * big; drawParts(x, q, T + a * 1.4, al); } if (rare) sinkOn(x, s => surprise(l[0].kind, l[0].type, turn)({ s, q: l[0], t: T + a * 2, x: w / 2, y: h / 2, r: 40, a, e: Math.min(1, a * 7, (1 - a) * 5), c, c2, n: turn % 90 })); // now and then, a rare one
  }; requestAnimationFrame(frame);
}
