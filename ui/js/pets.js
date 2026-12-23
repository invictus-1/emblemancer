// The living Gallery: the moving scene behind it, the theme change-over, and a pet for every theme.
import { reelView } from './reelview.js';
import { hash, circ, F, fig, bat, spider, SIGN } from './rare.js';
import { sinkOn } from './parts.js';
import { TOYS } from './toys.js';
import { set, sound, keepSettings, THEMES } from './settings.js';
import { discover, kv } from './settings.js';
import { secrets, populate, dress, tint, routes } from './friends.js';
import { toast } from './model.js';
import { log } from './log.js';
const TAU = Math.PI * 2, { sin, cos, floor, min, max, abs, hypot, PI, atan2, random } = Math, lerp = (a, b, t) => a + (b - a) * t, any = l => l[floor(random() * l.length)], INK = '#000000', WHITE = '#ffffff', GOLD = '#ffd21f';
const home = document.getElementById('home'), isHome = () => document.body.classList.contains('home');

// ---------- scene and change-over, drawn by worldworker.js ----------
let w = null, job = null, id = 0, fails = 0, used = false, beat = null;
// Every 20 seconds: does the scene still move? If not, the diary says so and the helper starts again.
function heard(b) {
  const stuck = beat?.n === b.n && beat.on && b.live; beat = { n: b.n, on: b.live, asked: 0 }; if (!stuck) { fails = 0; return; }
  const mine = w; let run = true; setTimeout(() => { run = false; }, 1000); // a locked or sleeping screen stops everything, and that is fine. So first see if the rest of the app still moves
  requestAnimationFrame(() => requestAnimationFrame(() => { if (run && w === mine) { log('ERROR the scene stood still, starting it again'); restart(); } }));
}
const restart = () => { w?.terminate(); w = null; beat = null; if (++fails < 6) { startWorker(); world(); } };
setInterval(() => { if (!w || document.hidden || !isHome() || !set.world || !set.motion) { beat = null; return; } if (beat?.asked > 1) { log('ERROR the scene helper does not answer, starting it again'); return restart(); } if (beat) beat.asked++; else beat = { n: -1, on: false, asked: 1 }; w.postMessage({ beat: 1 }); }, 20000);
function startWorker() { // if it ever stops, it starts again on two new canvases. After five times the Gallery stays plain
  try {
    const [a, b] = ['world', 'wipe'].map(n => { const o = document.getElementById(n); if (!used) return o; const c = o.cloneNode(); c.hidden = o.hidden; o.replaceWith(c); return c; }), k = new Worker(new URL('./worldworker.js', import.meta.url), { type: 'module' }); k.onerror = e => { log('ERROR scene helper stopped:', e.message || 'could not start', `${(e.filename || '').split('/').pop()}:${e.lineno || ''}`); k.terminate(); beat = null; w = null; document.body.classList.remove('alive'); swap(); b.hidden = true; if (++fails < 6) setTimeout(() => { startWorker(); world(); }, 300 * fails); };
    k.onmessage = ({ data: m }) => { if (m.shown) document.body.classList.toggle('alive', !!set.world); else if (job && m.covered === job.id) { swap(); requestAnimationFrame(() => requestAnimationFrame(() => w?.postMessage({ ready: m.covered }))); } else if (m.done === id) b.hidden = true; if (m.oops) log('ERROR scene:', m.oops); if (m.beat) heard(m.beat); };
    const c = a.transferControlToOffscreen(), d = b.transferControlToOffscreen(); used = true; k.postMessage({ world: c, wipe: d }, [c, d]); w = k;
  } catch (e) { log('ERROR no scene helper:', e.message); w = null; } // then the Gallery stays plain
}
export function initWorld() {
  startWorker();
  document.getElementById('landmark').onclick = explore;
  new MutationObserver(wake).observe(document.getElementById('stars'), { attributes: true, attributeFilter: ['hidden'] });
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(world, 200); }); document.addEventListener('visibilitychange', wake);
  home.addEventListener('click', e => { if (set.world && set.motion && !e.target.closest('button, .card, input, a')) { const b = home.getBoundingClientRect(), [,x,y] = secrets[set.theme];
    if (document.body.classList.contains('play') && (hypot(e.clientX-x*b.width,e.clientY-y*b.height/600)<b.height*.16 ||
      (set.theme==='ember' && hypot(e.clientX-.35*b.width,e.clientY-.85*b.height)<b.height*.12) ||
      (set.theme==='storm' && abs(e.clientY-.61*b.height)<b.height*.05))) return explore();
    w?.postMessage({ poke: [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }); sound('tick'); } });
}
let bannerTask = 0, live = null; // live: the screen that plays an emblem with its movements
async function banner(on) {
  const tag = ++bannerTask, k = set.theme, el = document.getElementById('banner');
  if (!on || !set.banners[k]) { el.hidden = true; live?.stop(); return; }
  let film = null; try { film = JSON.parse(await kv.get('settings/reel'+k)); } catch { /* an older one, only a picture */ }
  if (tag !== bannerTask) return;
  if (film?.items && live !== false) return alive(el, k, film, tag);
  live && live.stop(); el.hidden = true; el.firstChild.hidden = false; if (el.children[1]) el.children[1].hidden = true;
  try {
    const url = JSON.parse(await kv.get('settings/banner'+k));
    if (tag !== bannerTask || !url?.startsWith('data:image/png')) return;
    el.firstChild.src = url;
    el.className = k; el.style.aspectRatio = ''; el.hidden = false;
  } catch { toast('Could not load the scene emblem.'); }
}
function alive(el, k, r, tag) {
  const place = set.places[k] || 'small', full = place === 'full', z = min(1.5, devicePixelRatio || 1) * (set.fast ? .6 : full ? .8 : 1); let c = el.children[1]; if (!c) { c = document.createElement('canvas'); el.append(c); let dead = false; const v = reelView(c, { gone: () => { dead = true; live = false; banner(true); } }); if (dead) return; live = v; }
  el.firstChild.hidden = true; c.hidden = false; el.className = `film ${place} ${k}`; el.style.aspectRatio = full ? '' : `${r.w} / ${r.h}`; el.hidden = false; live.play({ r, w: el.clientWidth * z, h: el.clientHeight * z, cover: full, back: full ? r.bg : null, slow: true, still: !set.motion });
}
export function explore() {
  const key = set.theme, [,x,y,name] = secrets[key];
  discover('secret/'+key); discover('pet/'+key+'/3');
  if (key==='storm') { set.route = ((set.route||0)+1)%routes.length; keepSettings(); }
  if (set.world && set.motion) {
    w?.postMessage({action:key, route:set.route, poke:[x,y/600]});
    if (!set.pin && (!set.playPetsOnly || document.body.classList.contains('play'))) {
      adopt(false,key+'/3');
      if (pets[0]) { pets[0].X = x*innerWidth; pets[0].Y = y*innerHeight/600 + home.scrollTop; pets[0].size=0; }
      wake();
    }
  }
  sound(key==='blood'?'save':'fuse');
  toast((key==='storm'?'Next stop is '+routes[set.route]+'. ':'')+name+' is in Collection!');
}
export function world() { // call when the Gallery opens or closes, and after a settings change
  const on = isHome() && set.world;
  banner(on);
  document.getElementById('landmark').textContent = secrets[set.theme][0];
  if (!on) { document.body.classList.remove('alive', 'play'); w?.postMessage({ hide: 1 }); clear(); return; }
  const h = min(innerHeight, set.fast ? 480 : 800), t = THEMES[set.theme]; w?.postMessage({ show: { theme: set.theme, route:set.route, C: { ink: t[5], acc: t[7] }, w: Math.round(h * innerWidth / innerHeight), h: Math.round(h), live: set.motion, fast: set.fast } }); if (theme !== set.theme || !pets.length || !set.motion || (set.playPetsOnly && !document.body.classList.contains('play'))) adopt();
  else for (const p of pets) {
    const D = set.fast ? 1 : min(1.5, devicePixelRatio);
    if (p.D !== D) { p.D = D; p.x.canvas.width = p.x.canvas.height = R * 2 * D; }
  }
  wake();
}
function swap() { const f = job?.f; job = null; f?.(); }
export function changeTheme(k, f) { // f puts the new theme in place, hidden behind the curtain
  swap(); if (!w || !set.motion || !set.transitions) return f(); const b = document.getElementById('wipe'), h = min(innerHeight, set.fast ? 360 : 600); job = { id: ++id, f }; b.hidden = false; w.postMessage({ change: { id, theme: k, w: Math.round(h * innerWidth / innerHeight), h: Math.round(h) } }); const n = id; setTimeout(() => { if (job?.id === n) { log('theme change took too long, so its animation was cut short'); swap(); } }, 1800); setTimeout(() => { if (id === n) b.hidden = true; }, 4500);
}

// ---------- pets ----------
// draw(s, p): around 0, 0 and about 60 wide, with its feet at y = 28. p = { t, go: moving, k: 1 or -1 (which way it looks), g: 0..1 while it is happy, a: direction, fell }
const feet = (s, t, go, xs, y, c) => xs.forEach((x, i) => s.line([x, y, x + (go ? sin(t * 14 + i * PI) * 4 : 0), 27], 4, 1, c));
const dots = (s, x, y, r, c = INK) => s.dot(x, y, r, 1, c);
function snake(s, p, c, c2, hood) {
  const n = 22, L = 118, P = []; for (let i = 0; i <= n; i++) { const u = i / n, w = p.go ? sin(u * 8 - p.t * 7) * 11 * min(1, u * 3) : sin(u * 8) * 14 * u, b = p.go ? p.a : PI + .25; const d = u * L; P.push([-cos(b) * d - sin(b) * w + cos(b) * 40, -sin(b) * d + cos(b) * w + sin(b) * 40]); }
  if (!p.go) for (let i = 0; i <= n; i++) { const u = i / n, b = u * 10; P[i] = i < 6 && !p.fell ? [sin(p.t * 1.5 + u * 3) * 4 * (1 - u * 3), lerp(-30, 14, i / 5)] : p.fell ? [lerp(-56, 56, u), 22 + sin(u * 12) * 4] : [cos(b) * 30 * (.5 + u * .5), 20 + sin(b) * 7]; }
  for (let i = n; i > 0; i--) { const r = lerp(8.5, 2, (i / n) ** 2); s.line([...P[i], ...P[i - 1]], r * 2, 1, i % 4 < 2 ? c : c2); } const [X, Y] = P[0], b = p.go ? p.a : p.fell ? PI : -PI / 2, f = floor(p.t * 2.5) % 3 === 0, u = [cos(b), sin(b)], A = (l, m) => [X + u[0] * l - u[1] * m, Y + u[1] * l + u[0] * m];
  if (hood && !p.fell) { s.fill([...A(6, -9), ...A(-6, -19), ...A(-20, -14), ...A(-30, -5), ...A(-30, 5), ...A(-20, 14), ...A(-6, 19), ...A(6, 9)], 1, c); for (const m of [-8, 8]) s.dot(...A(-12, m), 3.4, 1, c2); } s.fill([...A(17, 0), ...A(11, -8), ...A(-3, -9), ...A(-9, 0), ...A(-3, 9), ...A(11, 8)], 1, c);
  if (f) { s.line([...A(17, 0), ...A(26, 0), ...A(31, -4)], 1.8, 1, '#ff4559'); s.line([...A(26, 0), ...A(31, 4)], 1.8, 1, '#ff4559'); } for (const m of [-5, 5]) { const E = A(5, m); if (p.fell) { s.line([E[0] - 3, E[1] - 3, E[0] + 3, E[1] + 3], 1.6, 1, INK); s.line([E[0] + 3, E[1] - 3, E[0] - 3, E[1] + 3], 1.6, 1, INK); } else { s.dot(...E, 3, 1, GOLD); s.dot(...E, 1.4, 1, INK); } }
  if (p.fell) for (let i = 0; i < 4; i++) { const b = p.t * 4 + i * PI / 2; s.shape(SIGN.star5, X + cos(b) * 22, Y - 20 + sin(b) * 6, 1.1, p.t, 1, GOLD, 0, 1, 1); }
}
const PETS = {
  venom: [['King cobra', 'snake', (s, p) => snake(s, p, '#1fae4d', '#b5f51d', true)], ['Viper', 'snake', (s, p) => snake(s, p, '#7a9a1f', '#12381c', false)]],
  slime: [['Slime', 'hop', (s, p) => { const q = p.go ? 1.15 : 1 + .09 * sin(p.t * 4) - (p.g ? .35 * sin(p.g * 22) * (1 - p.g) : 0), P = []; for (let i = 0; i <= 24; i++) { const b = PI + i / 24 * PI; P.push(cos(b) * 27 / q, 27 + sin(b) * 42 * q * (1 + .05 * sin(b * 5 + p.t * 5))); } s.fill(P, .92, '#b5f51d'); s.fill(P.map((v, i) => i % 2 ? 27 + (v - 27) * .6 : v * .62), .45, '#e9ffa0'); for (const d of [-9, 9]) { s.dot(d / q, 9 - q * 4, 6, 1, WHITE); dots(s, d / q + p.k * 2, 9 - q * 4, 3); } s.line([-5, 17, 0, p.g ? 22 : 19, 5, 17], 2.4, 1, '#3a5200'); }]],
  terminal: [['Cyber bat', 'fly', (s, p) => { const y = p.go ? 0 : 12; s.soft(0, y, 34, .4, '#00ff41'); bat(s, 0, y, 6.4, 0, 1, '#12a83a', '#00ff41', p.go ? p.t * 15 : p.g ? p.t * 9 : 1.9 + .2 * sin(p.t * 2)); for (const d of [-2.3, 2.3]) s.dot(d, y - 6.5, 2, 1, '#eaffef'); if (!p.go) for (const d of [-4, 4]) s.line([d, y + 13, d, 28], 2, 1, '#00ff41'); }]],
  forest: [['Little ghost', 'fly', (s, p) => { const y = sin(p.t * 2.4) * 4, boo = p.g ? 1 + .6 * sin(min(1, p.g * 2) * PI) : 1; s.soft(0, y, 46, .35, '#6df2b0'); fig(s, F.ghost, 0, y, 5 * boo, sin(p.t * 2) * .12, .93, '#eafff5', '#6df2b0', p.k); for (const d of [-13, 13]) s.dot(d * .8, y + 1, 3, .5, '#ff9ab8'); }]],
  necro: [['Skully', 'hop', (s, p) => { const j = p.g ? abs(sin(p.g * 30)) * 8 : p.go ? 4 : 0; s.soft(0, 4, 44, .35, '#5dff7f'); s.rect(-12, 14 + j, 24, 11, 1, '#d8cfe8'); for (const d of [-7, 0, 7]) s.line([d, 14 + j, d, 20 + j], 1.8, 1, '#2a1547'); fig(s, F.skull, 0, 2, 5.4, p.go ? p.k * .25 : sin(p.t * 1.4) * .08, 1, '#efe8fb', '#5dff7f'); for (const d of [-9.5, 9.5]) s.soft(d, -1, 9, 1, '#5dff7f'); }]],
  ember: [['Fire dragon', 'fly', (s, p) => {
    const k = p.k, f = p.go ? sin(p.t * 9) : .55 + .12 * sin(p.t * 2), c = '#e0431a', d = '#ffb03a', tail = []; for (let i = 0; i < 8; i++) tail.push(-k * (14 + i * 4.6), 12 - sin(i * .5 + (p.go ? 1 : .4)) * 8 + sin(p.t * 4 + i * .5) * 2 * (i / 4)); s.line(tail.slice(0, 8), 11, 1, c); s.line(tail.slice(6), 6, 1, c); const e = tail.slice(-2); s.shape('M0 -5L4 4H-4Z', e[0] - k * 3, e[1], 1.7, -k * PI / 2, 1, d, 0, 1, 1);
    const wing = (o, col) => s.fill([k * (2 + o), 4, -k * (8 - o), 6 - f * 36, -k * (24 - o), 2 - f * 30, -k * (17 - o), 2 - f * 14, -k * (25 - o), 6 - f * 12, -k * (12 - o), 10], 1, col); wing(7, '#8a2410'); s.shape(circ(5), 0, 11, 3, 0, 1, c, 0, 1, .82); s.shape(circ(5), k * 4, 14, 1.9, 0, 1, d, 0, 1, .8); s.line([k * 9, 8, k * 16, -8], 10, 1, c); s.shape(circ(5), k * 20, -13, 2.1, 0, 1, c, 0, 1.15, .95); s.line([k * 24, -11, k * 32, -10], 9, 1, c); for (const q of [13, 18]) s.line([k * q, -20, k * (q - 6), -30], 3.4, 1, d); s.dot(k * 21, -15, 3.2, 1, WHITE); dots(s, k * 22, -15, 1.7); s.dot(k * 34, -13, 1.2, 1, INK); wing(0, '#ff7a2f');
    for (const q of [-7, 7]) s.line([q, 20, q, 27], 5, 1, c); if (p.g) for (let i = 0; i < 12; i++) { const u = (p.g * 4 + i / 12) % 1; s.soft(k * (38 + u * 42), -8 + sin(i * 7) * u * 12, 5 + u * 11, (1 - u) * (1 - p.g), i % 3 ? '#ff7a1f' : '#ffe98a'); }
  }]],
  blood: [['Blood spider', 'hang', (s, p) => { spider(s, 0, 2, 4.8, PI + sin(p.t * 1.3) * .12, 1, '#b01830', '#ff8a92', p.go || p.g ? p.t * 1.6 : p.t * .15); if (p.g) for (let i = 0; i < 8; i++) { const b = i * PI / 4; s.line([0, 2, cos(b) * 60 * p.g, 2 + sin(b) * 60 * p.g], 1.4, 1 - p.g, WHITE); } }]],
  ocean: [['Octopus', 'fly', (s, p) => { if (p.g) for (let i = 0; i < 9; i++) s.soft(sin(i * 5) * 50 * p.g, 20 + cos(i * 3) * 26 * p.g, 22, (1 - p.g) * .9, '#0a1a30'); for (let i = 0; i < 6; i++) { const q = [(i - 2.5) * 7, 6]; for (let j = 1; j < 6; j++) q.push((i - 2.5) * (7 + j * 1.3) + sin(p.t * (p.go ? 7 : 2.4) + j * .9 + i) * j * 1.5, 6 + j * 4.4); s.line(q, 6, 1, i % 2 ? '#ff7a9a' : '#e85a80'); } s.shape(circ(5), 0, -8, 4.3, 0, 1, '#ff7a9a', 0, 1, 1.02 + .04 * sin(p.t * 3)); for (const d of [-8, 8]) { s.dot(d, -5, 5.6, 1, WHITE); dots(s, d + p.k * 1.5, -5, 2.8); s.dot(d * 1.7, 3, 2.6, .6, '#ffc0d0'); } s.line([-3, 4, 0, 6, 3, 4], 1.8, 1, '#7a1f3a'); }]],
  meadow: [['Bunny', 'hop', (s, p) => { const k = p.k, e = p.go ? -.5 : .08 * sin(p.t * 3) + (p.g ? .5 * sin(p.g * 20) : 0); s.dot(-k * 18, 18, 6, 1, WHITE); s.shape(circ(5), -k * 3, 14, 3.1, 0, 1, '#c99f78', 0, 1.15, .9); for (const d of [0, 6]) s.shape(circ(5), k * (8 + d) - k * sin(-e) * 12, -22, 1, k * (e - .1 + d * .03), 1, d ? '#c99f78' : '#a87f5a', 0, 1, 2.9); s.dot(k * 12, -3, 11, 1, '#c99f78'); dots(s, k * 16, -5, 2.2); s.dot(k * 22, -1, 2, 1, '#ff7aa0'); s.dot(k * 13, 2, 2.6, .5, '#ffa0b8'); for (const d of [-12, 8]) s.line([k * d, 25, k * (d + 8), 25], 6, 1, '#b58a63'); }]],
  storm: [['Thunderbird', 'fly', (s, p) => { const k = p.k, f = p.go ? sin(p.t * 8) : .5, c = '#4a6ad0', d = '#ffe14a'; s.soft(0, 4, 48, .3, d); s.fill([-k * 12, 10, -k * 36, 6, -k * 30, 13, -k * 38, 18, -k * 12, 18], 1, d); for (const [o, q] of [[6, '#2c449a'], [0, c]]) s.fill([k * (8 - o), 6, -k * (4 + o), 2 - f * 36, -k * (18 + o), -2 - f * 34, -k * (15 + o), 2 - f * 22, -k * (23 + o), 4 - f * 20, -k * (12 + o), 14], 1, q); s.shape(circ(5), 0, 11, 2.9, 0, 1, c, 0, 1.2, .85); s.dot(k * 16, -3, 9.5, 1, c); s.fill([k * 11, -11, k * 4, -24, k * 14, -15, k * 13, -27, k * 20, -11], 1, d); s.fill([k * 24, -7, k * 36, -1, k * 24, 2], 1, '#ff9a1f'); s.dot(k * 18, -5, 3, 1, WHITE); dots(s, k * 19, -5, 1.6); for (const q of [-4, 5]) s.line([q, 22, q, 28], 2.6, 1, '#ff9a1f'); if (p.g) for (let i = 0; i < 4; i++) { const b = i * PI / 2 + .8, r = 34 + 24 * p.g; s.shape(SIGN.bolt, cos(b) * r, sin(b) * r, 2.6, b - PI / 2, 1 - p.g, d, 0, 1, 1); } }]],
  clock: [['Wind-up robot', 'hop', (s, p) => { const a = p.g ? p.g * 26 : p.t * 1.5; s.line([-p.k * 20, 4, -p.k * 29, 4], 4, 1, '#8a5f24'); s.shape(circ(2, 0, -2.6) + circ(2, 0, 2.6), -p.k * 32, 4, 2.2, 0, 1, '#ffd08a', 1, .5, cos(a) || .1); feet(s, p.t, p.go, [-10, 10], 18, '#8a5f24'); fig(s, F.robot, 0, p.g ? -abs(sin(p.g * 20)) * 5 : 0, 5, p.go ? p.k * .12 : 0, 1, floor(p.t * .7) % 5 ? '#6df2ff' : '#2a6a78', '#d69a4a'); }]],
  ice: [['Penguin', 'hop', (s, p) => { const a = p.g ? sin(p.g * 16) * .35 : p.go ? p.k * .5 : sin(p.t * 2) * .06, f = p.go || p.g ? sin(p.t * 22) * .6 + 1 : .25; for (const d of [-7, 7]) s.shape(circ(5), d, 26, 1.3, 0, 1, '#ff9a1f', 0, 1.2, .45); for (const d of [-1, 1]) s.shape(circ(5), d * 18, 6, 1, -d * f, 1, '#16263a', 0, 1.1, 2.9); s.shape(circ(5), 0, 5, 4.2, a, 1, '#1d324c', 0, .92, 1.15); s.shape(circ(5), 0, 9, 3, a, 1, WHITE, 0, .95, 1.2); s.dot(0, -14, 13, 1, '#1d324c'); for (const d of [-5, 5]) { s.dot(d, -12, 5, 1, WHITE); dots(s, d + p.k, -13, 2.2); } s.fill([-4, -9, 4, -9, p.k * 2, -3], 1, '#ff9a1f'); s.line([-13, -2, 0, 1, 13, -2], 5, 1, '#35d4ff'); s.line([8, 0, 11, 12], 5, 1, '#35d4ff'); }]],
  arcade: [['Invader', 'hop', (s, p) => { const B = ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000'], o = p.g ? sin(PI * p.g) * 34 : 0, up = floor(p.t * (p.go ? 8 : 2)) % 2; B.forEach((l, j) => [...l].forEach((c, i) => { if (c !== '1') return; const b = hash(i, j) * TAU; s.rect((i - 5.5) * 5 + cos(b) * o, (j - 3) * 5 + sin(b) * o + (j > 5 && up ? -3 : 0), 5.2, 5.2, 1, o > 3 ? ['#ff4fd8', '#6df2ff', '#ffe14a', '#b5f51d'][(i + j) % 4] : '#ff4fd8'); })); }]],
  space: [['Alien', 'fly', (s, p) => { const a = p.go ? p.k * .16 : sin(p.t * 1.6) * .06, y = sin(p.t * 2) * 3 - 4; if (p.g || !p.go) { const q = p.g ? 1 : .35; s.fill([-9, y + 8, 9, y + 8, 24, 66, -24, 66], q * .35, '#b5f51d'); if (p.g) fig(s, F.duck, 0, lerp(56, y + 14, p.g), 2.6 * (1 - p.g * .6), p.g * 9, 1, GOLD, '#e0a800'); } s.shape('M-5 1C-5 -7 5 -7 5 1Z', 0, y, 3.2, a, .5, '#8ae0ff', 0, 1, 1); s.shape(circ(5), 0, y - 8, 1.7, a, 1, '#7dff8a', 0, 1, 1.15); for (const d of [-3.4, 3.4]) s.shape(circ(5), d, y - 9, .55, d * .1, 1, INK, 0, 1, 1.6); s.shape(circ(5), 0, y + 4, 6, a, 1, '#a78bff', 0, 1, .3); s.shape(circ(5), 0, y + 1, 4.6, a, 1, '#d8ccff', 0, 1, .2); for (let i = -2; i < 3; i++) s.dot(i * 11, y + 6 + i * 11 * a, 2.6, 1, (i + floor(p.t * 3)) % 3 ? '#5a3cc0' : GOLD); }]],
  tomb: [['Temple cat', 'hop', (s, p) => { const k = p.k, c = '#6a5c94', g = '#ffc83a', q = []; for (let i = 0; i < 9; i++) q.push(-k * (12 + i * 2.6), 24 - i * 4 + sin(p.t * 2.6 + i * .6) * i * .8); s.line(q, 6, 1, c); s.shape('M-3.200 5C-4 0 -2 -4 0 -4C2 -4 3.600 0 3.400 5Z', 0, 8, 4.1, p.go ? k * .5 : 0, 1, c, 0, 1, 1); s.dot(k * 4, -15, 11.5, 1, c); for (const d of [-7, 7]) { s.fill([k * 4 + d - 5, -20, k * 4 + d * 1.35, -36, k * 4 + d + 5, -21], 1, c); s.dot(k * 4 + d * 1.2, -24, 1.8, 1, g); if (p.g) s.line([k * 4 + d * .65 - 3, -15, k * 4 + d * .65, -18, k * 4 + d * .65 + 3, -15], 2, 1, '#35e0b0'); else { s.shape(circ(5), k * 4 + d * .65, -16, .75, 0, 1, '#35e0b0', 0, 1, sin(p.t * .9) > .97 ? .1 : 1); dots(s, k * 4 + d * .65, -16, 1.3); } } s.line([k * 2 - 8, -5, k * 2, -2, k * 2 + 8, -5], 4.4, 1, g); s.dot(k * 2, 1, 3, 1, '#35e0b0'); for (const d of [-6, 5]) s.shape(circ(5), d + k * 4, 26, 1, 0, 1, c, 0, 1.2, .6); }]],
};
for (const k in TOYS) PETS[k].push(...TOYS[k]); // three for every theme
populate(PETS);
export const petList = PETS;
export function pickPet(id) {
  set.pin = id; keepSettings();
  if (id) discover('pet/'+id);
  clear(); world();
  if (id && !(set.world && set.motion)) toast('Saved. Your friend will visit when scenes and movement are on.');
}
const R = 110, HIT = 35; let pets = [], theme = '', at = -1, loop = 0, lastT = 0;
const clear = () => { pets.forEach(p => p.el.remove()); pets = []; theme = ''; };
function adopt(next, chosen = set.pin) { // only one is there at a time. After a while it leaves and the next one comes
  const n = set.book['secret/'+set.theme] ? 4 : 3;
  const [key,index] = chosen ? chosen.split('/') : [set.theme,next && theme===set.theme ? (at+1)%n : floor(random()*n)];
  at = +index;
  clear();
  if (!set.motion || (set.playPetsOnly && !document.body.classList.contains('play'))) return;
  theme = set.theme;
  const id = key+'/'+at, outfit = set.outfits[id] || {};
  const [species,way,draw,does,hat] = PETS[key][at], name = outfit.name || species;
  discover('pet/'+id);
  document.getElementById('nextpet').textContent = set.pin ? 'Resume rotation' : 'Call the next one';
  const D = set.fast ? 1 : min(1.5, devicePixelRatio), c = document.createElement('canvas'), el = document.createElement('button'); c.width = c.height = R * 2 * D; el.className = 'pet'; el.tabIndex = document.body.classList.contains('play') ? 0 : -1; el.title = `${name}. Click to ${does || (way === 'snake' ? 'surprise it' : 'pet it')}!`; el.setAttribute('aria-label', el.title); el.append(c); home.append(el);
  c.style.filter = tint(outfit);
  if (outfit.name) { const label = document.createElement('span'); label.textContent = name; el.append(label); }
  const p = { key, outfit, name, way, draw, hat, first: at === 0, el, x: c.getContext('2d'), D, X: random() < .5 ? -60 : innerWidth + 60, Y: 120 + random() * 200 + home.scrollTop, k: 1, a: 0, t: random() * 50, wait: 0, glad: 0, hearts: [], go: null, fell: 0, life: 45 + random() * 25, size: way === 'sit' ? 0 : 1, bye: false }; if (way === 'sit') [p.X, p.Y] = spot(p); el.addEventListener('click', e => { e.stopPropagation(); if (!p.bye) love(p); }); pets = [p];
}
export function nextPet() { if (set.pin) return pickPet(''); if (pets[0]) pets[0].bye = true; wake(); }
function love(p) {
  const n = (set.pets ||= {})[theme] = (set.pets[theme] || 0) + 1, big = n % 10 === 0; keepSettings(); sound(big ? 'fuse' : 'pet'); p.glad = 1; p.life = max(p.life, 12); if (p.way !== 'sit' || big) for (let i = 0; i < (big ? 9 : 1); i++) p.hearts.push({ a: -i * .07, x: i ? (random() - .5) * 90 : 0, s: .8 + random() * .5 }); if (p.hearts.length > 30) p.hearts.splice(0, 9);
  if (p.way === 'snake') { if (!p.fell) { p.go = null; p.fell = 1; p.vy = -260; } } else if (p.go?.n < 1) p.wait = 1.5; tally(); if (n === 10) document.dispatchEvent(new Event('crown'));
}
const tally = () => { const e = document.getElementById('tally'), n = set.pets?.[set.theme] || 0; if (e) e.textContent = `Played ${n} time${n === 1 ? '' : 's'}${n < 10 ? '. Something happens at 10!' : ''}`; };
// somewhere to sit: on top of a button or a card, or on the ground while playing
function spot(p) {
  const W = home.clientWidth, H = home.clientHeight, y0 = home.scrollTop, play = document.body.classList.contains('play'); if (p.way === 'snake') return [lerp(80, W - 80, random()), y0 + lerp(90, H - 60, random())]; if (p.way === 'walk') return [lerp(60, W - 60, random()), y0 + H - 34]; if (p.way === 'hang') return [lerp(60, W - 60, random()), y0 + lerp(90, H * .75, random())];
  const l = play ? [] : [...home.querySelectorAll('#shelf button, .card')].map(e => e.getBoundingClientRect()).filter(b => b.width && b.top > 62 && b.top < H - 10 && b.left >= 0 && b.right <= W); if (!l.length) return [lerp(60, W - 60, random()), y0 + (p.way === 'fly' && random() < .6 ? lerp(120, H - 160, random()) : H - 34)]; const b = any(l); return [lerp(b.left + 26, max(b.left + 27, b.right - 26), random()), b.top + y0 - 27];
}
function step(p, dt) {
  p.t += dt; p.glad = max(0, p.glad - dt / (p.way === 'sit' || p.way === 'walk' ? 2.6 : 1.8)); if (p.bye) { p.size -= dt * 3; if (p.size <= 0) adopt(true); return; } p.size = min(1, p.size + dt * 2.5); if (!set.pin && (p.life -= dt) < 0 && !p.go && !p.fell && !p.glad && !p.hearts.length) { p.bye = true; return; } if (p.way === 'walk') p.Y = home.scrollTop + home.clientHeight - 34;
  if (p.fell) { // snakes drop to the bottom, see stars, then slither on
    const floorY = home.scrollTop + home.clientHeight - 30; if (p.fell === 1) { p.vy += 1500 * dt; p.Y += p.vy * dt; if (p.Y >= floorY) { p.Y = floorY; if (p.vy > 320) p.vy *= -.35; else { p.fell = 2; p.wait = 2.6; } } } else if ((p.wait -= dt) < 0) { p.fell = 0; p.wait = 0; } return;
  }
  if (p.go) {
    const g = p.go, e = g.n = min(1, g.n + dt / g.s), u = p.way === 'snake' ? e : e * e * (3 - 2 * e), x = lerp(g.x0, g.x1, u), y = lerp(g.y0, g.y1, u) - (p.way === 'fly' ? sin(PI * u) * g.up + sin(p.t * 3) * 7 * sin(PI * u) : 0), hops = g.hops; if (p.way === 'walk') p.X = lerp(g.x0, g.x1, e); else if (p.way === 'hop') { const h = (e * hops) % 1; p.X = lerp(g.x0, g.x1, e); p.Y = lerp(g.y0, g.y1, e) - sin(PI * h) * g.up; } else { if (p.way === 'snake') p.a = atan2(g.y1 - g.y0, g.x1 - g.x0); p.X = x; p.Y = y; } if (e === 1) { p.go = null; if (p.way !== 'walk') p.Y = g.y1; p.wait = p.way === 'snake' ? 1 + random() * 3 : 3 + random() * 5; } return;
  }
  if (p.glad > .1 || (p.wait -= dt) > 0) return; const [x1, y1] = spot(p); if (p.way === 'sit') { p.wait = 1e9; if (p.Y < home.scrollTop - 60 || p.Y > home.scrollTop + home.clientHeight || p.moved) { p.X = x1; p.Y = y1; p.size = 0; p.moved = false; } return; } const d = hypot(x1 - p.X, y1 - p.Y); if (d < 30) return; if (p.way !== 'hang' || abs(x1 - p.X) > 1) p.k = x1 > p.X ? 1 : -1; const hops = max(1, Math.round(d / 190)); p.go = { x0: p.X, y0: p.Y, x1, y1, n: 0, up: p.way === 'hop' ? 46 + random() * 30 : min(130, d * .25), hops, s: p.way === 'hop' ? hops * .52 : max(.8, d / { fly: 300, snake: 150, hang: 170, walk: 85 }[p.way]) };
}
function paint(p) {
  const g = p.x, al = 1; g.setTransform(p.D, 0, 0, p.D, 0, 0); g.clearRect(0, 0, R * 2, R * 2); g.translate(R, R); if (p.size < 1) { const z = max(.01, p.size * (1.35 - .35 * p.size)); g.translate(0, 28); g.scale(z, z); g.translate(0, -28); } sinkOn(g, s => {
    if (p.way === 'hang') { s.line([0, -R, 0, -8], 1.4, .8, '#e8c8cc'); } p.draw(s, { t: p.t, go: !!p.go || p.fell === 1, k: p.k, a: p.fell === 1 ? PI / 2 : p.a, g: p.glad ? 1 - p.glad : 0, fell: p.fell === 2 }); dress(s,p.outfit,p.hat,p.k);
    if (!p.outfit.hat && (set.pets?.[theme] || 0) >= 10) if (p.hat) { if (!p.glad) fig(s, F.crown, p.hat[0] * p.k, p.hat[1], 1.9, 0, 1, GOLD, GOLD); } else if (p.first || p.way === 'snake') { const hx = { ember: 18, storm: 14, meadow: 12, tomb: 4 }[p.key] * p.k || 0, hy = { slime: -22, terminal: -14, forest: -30, necro: -30, ember: -36, blood: -24, ocean: -35, meadow: -46, storm: -30, clock: -32, ice: -33, arcade: -24, space: -34, tomb: -38 }[p.key]; if (p.way !== 'snake') fig(s, F.crown, hx, hy, 2.2, 0, 1, GOLD, GOLD); else if (!p.go && !p.fell) fig(s, F.crown, 0, -53, 2, 0, 1, GOLD, GOLD); }
    p.hearts = p.hearts.filter(h => h.a < 1); for (const h of p.hearts) if (h.a > 0) s.shape(SIGN.heart, h.x + sin(h.a * 9) * 6, -30 - h.a * 66, 2.4 * h.s * min(1, h.a * 6), sin(h.a * 8) * .2, min(1, (1 - h.a) * 3), heartC(), 0, 1, 1);
  }, al); p.el.style.transform = `translate(${p.X - HIT}px, ${p.Y - HIT}px)`;
}
const heartC = () => set.theme === 'meadow' ? '#ff4f8a' : THEMES[set.theme][7];
const hunting = () => !document.getElementById('stars').hidden;
function tick(now) {
  loop = 0; if (!pets.length || !isHome() || document.hidden || !set.motion || hunting()) return; loop = requestAnimationFrame(tick); const busy = pets.some(p => p.go || p.fell || p.glad || p.hearts.length || p.size < 1 || p.bye), gap = (busy ? 15 : 60) * (set.fast ? 2 : 1); if (now - lastT < gap) return; const dt = min(.1, (now - lastT) / 1000); lastT = now; // sitting still costs almost nothing
  const H = home.clientHeight, y = home.scrollTop; for (const p of pets) { for (const h of p.hearts) h.a += dt / 1.5; if (!p.go && !p.fell && (p.Y < y - 60 || p.Y > y + H + 60)) p.wait = 0; step(p, dt); paint(p); }
}
function wake() { if (!loop && !document.hidden) { lastT = performance.now(); loop = requestAnimationFrame(tick); } }
export function play(on) { if (on === document.body.classList.contains('play')) return; document.body.classList.toggle('play', on); home.scrollTop = 0; if (set.playPetsOnly) adopt(); tally(); for (const p of pets) p.el.tabIndex = on ? 0 : -1; for (const p of pets) if (!p.fell) { p.go = null; p.wait = random() * .8; p.moved = true; } wake(); }
export const petsNow = () => pets; // for dev/test.js
