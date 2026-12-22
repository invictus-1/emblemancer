// Pixelmancer, the editor: what is open, undo, the page with its tools, and the panels around it. pixeltime.js has the Animation tab.
import { h, icon, toggle, slider, closePop, openMid } from './panels.js';
import { toast } from './model.js';
import { set, keepSettings, sound, THEMES } from './settings.js';
import * as G from './geom.js';
import * as A from './pixelart.js';
import { code, hexOf, raster, open, SHAPES, brush, boxOf, frameOf } from './pixelart.js';
const { floor, ceil, round, min, max, abs, hypot } = Math, clamp = G.clamp;

// ---------- what is open and how it is shown ----------
export const P = { doc: null, tab: 'draw', anim: null, at: 0, tool: 'pencil', sel: [], node: null, color: '#36f06c', line: '#0b1610', slot: 'color', fill: true, rim: false, lw: 1, size: 1, round: true, shape: 'rect', mirror: 0, grid: true, solo: false, all: false, onion: true, view: { x: 0, y: 0, z: 10 }, live: null, play: null };
export const hook = { changed() { }, time() { }, tab() { }, stop() { }, home() { }, logo() { }, export() { }, import() { }, settings() { }, step() { }, toggle() { } }; // filled in by pixelmancer.js and pixeltime.js
export const newId = () => 'p' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);
export const anim = () => P.doc?.anims.find(a => a.id === P.anim) || null;
export const objs = () => { const a = P.tab === 'anim' && anim(); return a ? a.nodes[P.at].objs : P.doc.objs; };
export function setObjs(l) { const a = P.tab === 'anim' && anim(); if (a) setAnim({ ...a, nodes: a.nodes.map((n, i) => i === P.at ? { ...n, objs: l } : n) }); else P.doc.objs = l; }
export const setAnim = a => { P.doc.anims = P.doc.anims.map(q => q.id === a.id ? a : q); };
export const picked = () => objs().filter(o => P.sel.includes(o.id)), free = o => !o.lock && !o.hide;
const swap = (l, a, b) => l.map(o => o === a ? b : o), nameFor = k => { const l = objs(), base = k === 'pix' ? 'Pixels' : k; let n = 1; while (l.some(o => o.name === (n > 1 ? `${base} ${n}` : base))) n++; return n > 1 ? `${base} ${n}` : base; };

// ---------- undo ----------
let now = null, past = [], future = [];
const state = () => ({ w: P.doc.w, h: P.doc.h, objs: P.doc.objs, anims: P.doc.anims, sel: P.sel, tab: P.tab, anim: P.anim, at: P.at });
export function reset() { past = []; future = []; now = state(); }
export function commit() { P.live = null; past.push(now); const most = clamp(floor(8e7 / (P.doc.w * P.doc.h * 4)), 25, 150); if (past.length > most) past.shift(); future = []; now = state(); hook.changed(); refresh(); }
function apply(s, at) { // at: the place where that change was made
  Object.assign(P.doc, { w: s.w, h: s.h, objs: s.objs, anims: s.anims }); P.live = null; P.node = null; const a = s.anims.find(q => q.id === at.anim) || s.anims.find(q => q.id === s.anim); P.tab = at.tab; P.anim = a?.id ?? s.anims[0]?.id ?? null; P.at = clamp(at.at, 0, (anim()?.nodes.length || 1) - 1); const l = objs(); P.sel = s.sel.filter(id => l.some(o => o.id === id)); hook.changed(); refresh();
}
export const undo = () => { if (busy() || !past.length) return; hook.stop(); future.push(now); const was = now; now = past.pop(); apply(now, was); sound('tick'); };
export const redo = () => { if (busy() || !future.length) return; hook.stop(); past.push(now); now = future.pop(); apply(now, now); sound('tick'); };

// ---------- tiny helpers for the page ----------
const ICON = {
  pencil: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4', bucket: 'M4 12l8-8 7 7-7 7a2 2 0 0 1-3 0zM12 4L9 1M20.500 16c1 1.500 1.500 2.300 1.500 3a1.500 1.500 0 0 1-3 0c0-.7.5-1.500 1.500-3', grid: 'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16',
  go: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', prev: 'M17 5l-9 7 9 7zM6 5v14', next: 'M7 5l9 7-9 7zM18 5v14', back: 'M12 5l-9 7 9 7zM21 5l-9 7 9 7z', fast: 'M3 5l9 7-9 7zM12 5l9 7-9 7z', onion: 'M4 8h11v12H4zM9 8V4h11v12h-5', turn: 'M19 12a7 7 0 1 1-2.500-5.400M17 2v5h-5', join: 'M4 4h10v10H4zM10 10h10v10H10zM10 10h4v4h-4z', time: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l4 2', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6', all: 'M3 7h5v10H3zM10 7h5v10h-5zM17 7h4v10h-4z', corner: 'M4 19L12 5l8 14', curve: 'M4 19C6 5 18 5 20 19',
};
const pic = n => { if (!ICON[n]) return icon(n); const d = document.createElement('span'); d.style.display = 'contents'; d.innerHTML = `<svg class="i" data-i="${n}" viewBox="0 0 24 24"><path d="${ICON[n]}"/></svg>`; return d; };
export const bt = (label, ic, f, cls = '', title) => h('button', { class: cls, onclick: f, title: title || null, 'aria-label': label || title }, ic && pic(ic), label && h('span', { class: 'lb2' }, label));
export const seg = (l, cur, f) => h('div', { class: 'seg' }, Object.entries(l).map(([k, n]) => h('button', { class: k === cur ? 'on' : '', 'aria-pressed': String(k === cur), onclick: () => { sound('tick'); f(k); } }, n)));
const css = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
export function mini(d, size, cls = '') { const c = h('canvas', { class: 'crisp ' + cls }), { w, h: t } = d, k = max(1, floor(size / max(w, t))), W = max(w, t) > size ? w : w * k, H = max(w, t) > size ? t : t * k; c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(d.c, 0, 0, W, H); const z = size / max(w, t); c.style.cssText = `width:${w * z}px;height:${t * z}px`; return c; }

// ---------- the frame around the page ----------
export let el = {}; let ax, ux, watch;
const TOOLS = [['select', 'Select', 'V', 'select'], ['pencil', 'Pencil', 'P', 'pencil'], ['nodes', 'Nodes', 'N', 'nodes'], ['line', 'Line', 'L', 'line'], ['shape', 'Shapes', 'S', 'shape'], ['eraser', 'Eraser', 'E', 'eraser'], ['bucket', 'Bucket', 'B', 'bucket']];
const HINT = {
  select: 'Click something to pick it, then drag it. Drag the arrows to change its size. Hold Shift to pick more than one.', pencil: 'Drag to draw. Hold Shift and click to draw a straight line from the last pixel. Hold Alt and click to pick a color from the art.', nodes: 'Drag a dot to bend a line or a shape. Click on the edge to add a dot. Drag the round handle to turn the curve.',
  line: 'Drag to draw a line. Then drag its dots, or press + to add more dots. Hold Ctrl to keep the steps even.', shape: 'Drag to draw the shape, or click to place it. Hold Ctrl for equal sides. Hold Shift to start from the middle.', eraser: 'Drag over pixels to erase them.', bucket: 'Click to fill an area with the color.',
};
export function build() {
  const e = el = { top: h('header', { class: 'px-top' }), opts: h('div', { class: 'px-opts' }), rail: h('nav', { class: 'px-rail', 'aria-label': 'Tools' }), art: h('canvas'), ui: h('canvas', { class: 'px-ui' }), time: h('section', { class: 'px-time', hidden: true }), props: h('section', { class: 'px-props' }), layers: h('section', { class: 'px-layers' }), hint: h('span', { class: 'px-hint' }), read: h('span', { class: 'px-read' }) };
  e.stage = h('main', { class: 'px-stage' }, e.art, e.ui); e.app = h('div', { class: 'px-app', hidden: true }, e.top, e.opts, e.rail, e.stage, e.time, h('aside', { class: 'px-side' }, e.props, e.layers), h('footer', { class: 'px-foot' }, e.hint, e.read)); ax = e.art.getContext('2d'); ux = e.ui.getContext('2d');
  const u = e.ui; u.addEventListener('pointerdown', down); u.addEventListener('pointermove', move); u.addEventListener('pointerup', up); u.addEventListener('pointercancel', cancel); u.addEventListener('lostpointercapture', () => { if (drag) cancel(); }); u.addEventListener('pointerleave', () => { mouse = null; need('over'); }); u.addEventListener('contextmenu', q => q.preventDefault()); u.addEventListener('wheel', wheel, { passive: false });
  watch = new ResizeObserver(() => { if (e.app.hidden) return; const was = size(); fitCanvas(); if (!P.doc) return; if (!moved) fit(); else { P.view.x += (size()[0] - was[0]) / 2; P.view.y += (size()[1] - was[1]) / 2; } paint(); over(); }); watch.observe(e.stage); return e.app;
}
let W0 = 0, H0 = 0; const size = () => [W0, H0], ratio = () => devicePixelRatio || 1;
function fitCanvas() { W0 = el.stage.clientWidth; H0 = el.stage.clientHeight; for (const c of [el.art, el.ui]) { const w = max(1, round(W0 * ratio())), t = max(1, round(H0 * ratio())); if (c.width !== w || c.height !== t) { c.width = w; c.height = t; c.style.width = W0 + 'px'; c.style.height = H0 + 'px'; } } }
let moved = false;
export function fit() { if (!P.doc) return; if (!W0) fitCanvas(); const z = min((W0 - 40) / P.doc.w, (H0 - 40) / P.doc.h), r = ratio(); P.view.z = max(.25, z * r >= 1 ? floor(z * r) / r : z); P.view.x = round((W0 - P.doc.w * P.view.z) / 2); P.view.y = round((H0 - P.doc.h * P.view.z) / 2); moved = false; need('pic', 'over'); zoomText(); }
export function zoom(k, at = [W0 / 2, H0 / 2]) { const v = P.view, r = ratio(); let z = clamp(v.z * k, .25, 80); if (z * r > 2) { z = round(z * r) / r; if (z === v.z) z += (k > 1 ? 1 : -1) / r; } const p = [(at[0] - v.x) / v.z, (at[1] - v.y) / v.z]; v.z = z; v.x = round(at[0] - p[0] * z); v.y = round(at[1] - p[1] * z); moved = true; need('pic', 'over'); zoomText(); }
const wheel = e => { e.preventDefault(); const b = el.ui.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.25 : 1 / 1.25, [e.clientX - b.left, e.clientY - b.top]); };
const zoomText = () => { const z = el.top.querySelector('.px-zoom'); if (z) z.textContent = '×' + (P.view.z < 10 ? round(P.view.z * 10) / 10 : round(P.view.z)); };

// ---------- drawing at most once per frame ----------
const due = new Set(); let queued = 0;
export function need(...k) { k.forEach(q => due.add(q)); if (!queued) queued = requestAnimationFrame(flush); }
export function flush() { cancelAnimationFrame(queued); queued = 0; if (!P.doc || el.app.hidden) return due.clear(); const d = new Set(due); due.clear(); if (d.has('all')) { mark(); opts(); props(); layers(); hist(); hook.time(); } else { if (d.has('opts')) { mark(); opts(); } if (d.has('props')) props(); if (d.has('layers')) layers(); } if (d.has('all') || d.has('pic')) paint(); if (d.has('all') || d.has('pic') || d.has('over')) over(); }
export const refresh = () => need('all');

let scr = null; // the finished sprite in real pixels, kept between frames
function sprite() {
  const { w, h: t } = P.doc, l = P.live || objs(); if (!scr || scr.w !== w || scr.h !== t) { const d = new Uint32Array(w * t), c = document.createElement('canvas'); c.width = w; c.height = t; scr = { w, h: t, d, c, g: c.getContext('2d'), img: new ImageData(new Uint8ClampedArray(d.buffer), w, t), l: null }; }
  if (scr.l !== l) { A.compose(l, w, t, scr.d); scr.g.putImageData(scr.img, 0, 0); scr.l = l; } return scr;
}
function patch(l, b) { // only a small part changed
  const s = scr, x0 = clamp(b[0], 0, s.w), y0 = clamp(b[1], 0, s.h), x1 = clamp(b[2], 0, s.w), y1 = clamp(b[3], 0, s.h); s.l = l; if (x1 <= x0 || y1 <= y0) return; A.compose(l, s.w, s.h, s.d, [x0, y0, x1, y1]); s.g.putImageData(s.img, 0, 0, x0, y0, x1 - x0, y1 - y0);
}
let check = null, checkOf = '';
function paint() {
  const { x, y, z } = P.view, { w, h: t } = P.doc, r = ratio(), W = w * z, H = t * z, s = P.play ? A.shot(anim().nodes[P.at].objs, w, t) : sprite(), key = css('check1') + css('check2'); if (checkOf !== key) { checkOf = key; const c = new OffscreenCanvas(16, 16), g = c.getContext('2d'); g.fillStyle = css('check1'); g.fillRect(0, 0, 16, 16); g.fillStyle = css('check2'); g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8); check = ax.createPattern(c, 'repeat'); }
  ax.setTransform(r, 0, 0, r, 0, 0); ax.clearRect(0, 0, W0, H0); ax.save(); ax.translate(x, y); ax.fillStyle = check; ax.fillRect(0, 0, W, H); ax.imageSmoothingEnabled = z < 1;
  if (P.tab === 'anim' && P.onion && !P.play) { const a = anim(); if (a && a.nodes.length > 1) { const n = a.nodes[P.at - 1], m = a.nodes[P.at + 1]; ax.globalAlpha = .28; if (n) ax.drawImage(A.shot(n.objs, w, t).c, 0, 0, W, H); ax.globalAlpha = .13; if (m) ax.drawImage(A.shot(m.objs, w, t).c, 0, 0, W, H); ax.globalAlpha = 1; } }
  ax.drawImage(s.c, 0, 0, W, H);
  if (P.grid && z >= 5 && !P.play) { const u = 1 / r, l = (step, al) => { ax.globalAlpha = al; ax.beginPath(); for (let i = step; i < w; i += step) ax.rect(i * z, 0, u, H); for (let i = step; i < t; i += step) ax.rect(0, i * z, W, u); ax.fill(); }; ax.fillStyle = css('ink'); l(1, .13); if (w > 8 || t > 8) l(8, .2); ax.globalAlpha = 1; }
  ax.strokeStyle = css('line'); ax.lineWidth = 1; ax.strokeRect(-.5, -.5, W + 1, H + 1); ax.restore();
}

// ---------- everything that is drawn over the page ----------
let mouse = null, drag = null, keysDown = {};
const sc = (x, y) => [P.view.x + x * P.view.z, P.view.y + y * P.view.z];
const oneShape = () => { const l = picked(); return l.length === 1 && l[0].k === 'path' && free(l[0]) ? (P.live ? P.live.find(o => o.id === l[0].id) : l[0]) || l[0] : null; };
const KNOB = [[0, 0], [.5, 0], [1, 0], [1, .5], [1, 1], [.5, 1], [0, 1], [0, .5]];
const liveSel = () => (P.live || objs()).filter(o => P.sel.includes(o.id)), scrFrame = f => { const a = sc(f.x, f.y), b = sc(f.x + f.w, f.y + f.h); return [a[0] - 7, a[1] - 7, b[0] - a[0] + 14, b[1] - a[1] + 14]; };
function dotAt(p, r, fill, line, sq) { ux.beginPath(); if (sq) ux.rect(p[0] - r, p[1] - r, r * 2, r * 2); else ux.arc(p[0], p[1], r, 0, 7); ux.fillStyle = fill; ux.fill(); ux.strokeStyle = line; ux.lineWidth = 2; ux.stroke(); }
function over() {
  const r = ratio(), acc = css('acc'), ink = css('ink'), panel = css('panel'), { w, h: t } = P.doc; ux.setTransform(r, 0, 0, r, 0, 0); ux.clearRect(0, 0, W0, H0); if (P.play) return;
  if (P.mirror) { ux.strokeStyle = acc; ux.globalAlpha = .7; ux.setLineDash([6, 5]); ux.lineWidth = 1.5; ux.beginPath(); if (P.mirror & 1) { ux.moveTo(...sc(w / 2, 0)); ux.lineTo(...sc(w / 2, t)); } if (P.mirror & 2) { ux.moveTo(...sc(0, t / 2)); ux.lineTo(...sc(w, t / 2)); } ux.stroke(); ux.setLineDash([]); ux.globalAlpha = 1; }
  if (P.tool === 'select') {
    const l = liveSel(), f = frameOf(l); if (f) { const b = scrFrame(f); ux.strokeStyle = acc; ux.lineWidth = 1.5; if (l.length > 1) for (const o of l) { const q = scrFrame(boxOf(o)); ux.globalAlpha = .5; ux.strokeRect(q[0] + 5, q[1] + 5, q[2] - 10, q[3] - 10); } ux.globalAlpha = 1; ux.strokeRect(...b); if (!drag && l.every(free)) for (const [i, j] of KNOB) dotAt([b[0] + b[2] * i, b[1] + b[3] * j], 5.5, panel, acc, true); }
    if (drag?.box) { const a = sc(...drag.box[0]), b = sc(...drag.box[1]); ux.fillStyle = acc; ux.globalAlpha = .12; ux.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ux.globalAlpha = 1; ux.strokeStyle = acc; ux.lineWidth = 1; ux.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  }
  const o = (P.tool === 'nodes' || P.tool === 'line') && oneShape(); if (o && (P.tool === 'nodes' || open(o))) {
    ux.beginPath(); for (const c of o.cs) { const m = G.segCount(c); for (let i = 0; i < m; i++) { const q = G.seg(c, i); if (!i) ux.moveTo(...sc(q[0], q[1])); ux.bezierCurveTo(...sc(q[2], q[3]), ...sc(q[4], q[5]), ...sc(q[6], q[7])); } } ux.strokeStyle = panel; ux.lineWidth = 4; ux.stroke(); ux.strokeStyle = acc; ux.lineWidth = 1.5; ux.stroke();
    const n = P.node && o.cs[P.node[0]]?.n[P.node[1]]; if (n && P.tool === 'nodes') { const a = sc(n[0], n[1]); for (const k of [2, 4]) if (hypot(n[k] - n[0], n[k + 1] - n[1]) > .01) { const b = sc(n[k], n[k + 1]); ux.strokeStyle = ink; ux.lineWidth = 1.5; ux.beginPath(); ux.moveTo(...a); ux.lineTo(...b); ux.stroke(); dotAt(b, 5, ink, panel); } if (!drag || drag.turning) { const k = knob(o, n, drag?.turning); ux.strokeStyle = acc; ux.setLineDash([3, 3]); ux.beginPath(); ux.moveTo(...a); ux.lineTo(...k); ux.stroke(); ux.setLineDash([]); dotAt(k, 10, acc, panel); ux.strokeStyle = css('acc-ink'); ux.lineWidth = 2; ux.beginPath(); ux.arc(k[0], k[1], 4.5, -2.4, 2.6); ux.stroke(); } }
    o.cs.forEach((c, ci) => { c.n.forEach((n, i) => { const on = P.node && P.node[0] === ci && P.node[1] === i; dotAt(sc(n[0], n[1]), on ? 7 : 6, on ? acc : panel, on ? ink : acc, P.tool === 'nodes'); }); if (P.tool === 'line' && !drag) for (const [, p] of plus(c)) { dotAt(p, 8, panel, acc); ux.beginPath(); ux.moveTo(p[0] - 4, p[1]); ux.lineTo(p[0] + 4, p[1]); ux.moveTo(p[0], p[1] - 4); ux.lineTo(p[0], p[1] + 4); ux.stroke(); } });
  }
  if (mouse && !drag?.pan && /pencil|eraser|line|bucket/.test(P.tool) && !(P.tool === 'line' && nodeHit(mouse))) { // the pixels that would change
    const [mx, my] = [floor(mouse[0]), floor(mouse[1])], z = P.view.z, B = P.tool === 'bucket' ? [[0, 0]] : brush(P.tool === 'line' ? P.lw : P.size, P.tool === 'line' || P.round), S = new Set(B.map(b => b.join())); ux.beginPath(); for (const [i, j] of B) { const [a, b] = sc(mx + i, my + j); if (!S.has(`${i},${j - 1}`)) { ux.moveTo(a, b); ux.lineTo(a + z, b); } if (!S.has(`${i},${j + 1}`)) { ux.moveTo(a, b + z); ux.lineTo(a + z, b + z); } if (!S.has(`${i - 1},${j}`)) { ux.moveTo(a, b); ux.lineTo(a, b + z); } if (!S.has(`${i + 1},${j}`)) { ux.moveTo(a + z, b); ux.lineTo(a + z, b + z); } } ux.strokeStyle = panel; ux.lineWidth = 3; ux.stroke(); ux.strokeStyle = P.tool === 'eraser' ? ink : P.color; ux.lineWidth = 1.5; ux.stroke();
  }
}

// ---------- the mouse ----------
export const busy = () => !!drag && !drag.pan;
const here = e => { const b = el.ui.getBoundingClientRect(); return [(e.clientX - b.left - P.view.x) / P.view.z, (e.clientY - b.top - P.view.y) / P.view.z]; }, onPage = (x, y) => x >= 0 && y >= 0 && x < P.doc.w && y < P.doc.h;
const sym = (x, y, f) => { const { w, h: t } = P.doc; f(x, y); if (P.mirror & 1) f(w - 1 - x, y); if (P.mirror & 2) f(x, t - 1 - y); if (P.mirror === 3) f(w - 1 - x, t - 1 - y); };
function down(e) {
  if (drag) return; e.preventDefault(); document.activeElement?.blur?.(); closePop(); try { el.ui.setPointerCapture(e.pointerId); } catch { /* made-up clicks in the checks */ } const p = here(e);
  if (e.button || keysDown[' ']) { const x = P.view.x - e.clientX, y = P.view.y - e.clientY; el.ui.style.cursor = 'grabbing'; drag = { pan: true, move: q => { P.view.x = x + q.clientX; P.view.y = y + q.clientY; moved = true; need('pic', 'over'); } }; return; }
  hook.stop(); if (e.altKey) return pickColor(p); if (P.tab === 'anim' && !anim()) return toast('Press New Animation first.'); P.at = min(P.at, (anim()?.nodes.length || 1) - 1); (TOOL[P.tool] || TOOL.select)(p, e); need('pic', 'over');
}
function move(e) {
  const p = here(e); mouse = p; if (drag?.move) { const l = drag.pan ? [e] : e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) drag.move(drag.pan ? q : here(q), q); } else cursor(p, e); el.read.textContent = onPage(floor(p[0]), floor(p[1])) ? `${floor(p[0])}, ${floor(p[1])}` : ''; need('over');
}
function up(e) { const d = drag; if (!d) return; drag = null; if (d.pan) cursor(here(e), e); else d.up?.(here(e), e); need('pic', 'over', 'props'); }
export function cancel() { const d = drag; if (!d) return; drag = null; if (!d.pan) { P.live = null; if (scr) scr.l = null; refresh(); } }
const cursor = (p, e) => { let c = 'crosshair'; if (e?.altKey) c = 'copy'; else if (P.tool === 'select') { const k = knobHit(p); c = k ? k.c : hit(p) || inFrame(p) ? 'move' : 'default'; } else if (P.tool === 'nodes' || P.tool === 'line') { const n = nodeHit(p); c = n ? n.edge ? 'copy' : 'grab' : P.tool === 'line' ? 'crosshair' : hit(p) ? 'pointer' : 'default'; } if (el.ui.style.cursor !== c) el.ui.style.cursor = c; };
function pickColor(p) { const x = floor(p[0]), y = floor(p[1]); if (!onPage(x, y)) return; const c = sprite().d[y * P.doc.w + x]; if (!c) return toast('There is no color here.'); P[P.slot] = hexOf(c); sound('pick'); need('props', 'opts'); }
export const hit = p => { const x = floor(p[0]), y = floor(p[1]), l = objs(); for (const near of [0, 1]) for (let i = l.length - 1; i >= 0; i--) { const o = l[i]; if (!free(o)) continue; const r = raster(o); for (let j = -near; j <= near; j++) for (let k = -near; k <= near; k++) { const a = x + k - r.x, b = y + j - r.y; if (a >= 0 && b >= 0 && a < r.w && b < r.h && r.d[b * r.w + a]) return o; } } return null; };
const inFrame = p => { const f = frameOf(picked().filter(free)); return f && p[0] >= f.x && p[1] >= f.y && p[0] <= f.x + f.w && p[1] <= f.y + f.h; };
const knobHit = p => { const l = picked(); if (!l.length || !l.every(free)) return null; const b = scrFrame(frameOf(l)), q = sc(...p); for (const [i, j] of KNOB) if (hypot(b[0] + b[2] * i - q[0], b[1] + b[3] * j - q[1]) < 11) return { i, j, c: i === .5 ? 'ns-resize' : j === .5 ? 'ew-resize' : (i === j) ? 'nwse-resize' : 'nesw-resize' }; return null; };

// ---------- pencil and eraser ----------
let last = null;
const layerFor = () => { const s = picked().filter(o => o.k === 'pix' && free(o)), l = objs(), t = l[l.length - 1]; return s[s.length - 1] || (t?.k === 'pix' && free(t) ? t : null); }; // the picked pixels, or the top ones
function stroke(p, e) {
  const erase = P.tool === 'eraser', { w, h: t } = P.doc, B = brush(P.size, P.round), c = code(P.color), ids = new Set(P.sel); let list = objs().slice(), L = null, base = null, any = false; const own = new Map(), way = [], seen = new Map();
  if (erase && P.solo && !picked().some(free)) return toast('Pick something first, or turn off Only what is picked.');
  if (!erase) { const o = layerFor(); L = A.room(o || { id: newId(), k: 'pix', name: nameFor('pix'), x: 0, y: 0, w: 0, h: 0, d: new Uint32Array(0) }, w, t); base = L.d.slice(); list = o ? swap(list, o, L) : [...list, L]; }
  P.live = list; let box = null; const touch = (x, y) => { if (!box) box = [x, y, x + 1, y + 1]; else { box[0] = min(box[0], x); box[1] = min(box[1], y); box[2] = max(box[2], x + 1); box[3] = max(box[3], y + 1); } };
  const put = (x, y) => { if (!onPage(x, y)) return; touch(x, y); if (!erase) { L.d[(y - L.y) * L.w + x - L.x] = c; any = true; return; } for (let i = 0; i < list.length; i++) { const o = list[i]; if (!free(o) || (P.solo && !ids.has(o.id))) continue; const r = raster(o), a = x - r.x, b = y - r.y; if (a < 0 || b < 0 || a >= r.w || b >= r.h || !r.d[b * r.w + a]) continue; let q = own.get(o.id); if (!q) { const f = o.k === 'pix' ? o : A.toPix(o); q = { ...f, d: f.d.slice() }; own.set(o.id, q); list[i] = q; } q.d[(y - q.y) * q.w + x - q.x] = 0; any = true; } };
  const stamp = (x, y) => { for (const [i, j] of B) sym(x + i, y + j, put); }, count = (x, y, n) => { const k = y * 4096 + x; seen.set(k, (seen.get(k) || 0) + n); return seen.get(k); };
  let cut = null; const go = (x, y) => { // one pixel further. A thin pencil line gets no doubled corners, but the corner of a box stays
    const l = way[way.length - 1]; if (l && l[0] === x && l[1] === y) return; const m = way[way.length - 2]; if (!erase && P.size === 1 && m && abs(m[0] - x) === 1 && abs(m[1] - y) === 1 && !count(l[0], l[1], -1)) { const f = way[way.length - 3]; cut = f && f[0] + l[0] === 2 * m[0] && f[1] + l[1] === 2 * m[1] ? l : null; sym(l[0], l[1], (a, b) => { if (onPage(a, b)) { const i = (b - L.y) * L.w + a - L.x; L.d[i] = base[i]; touch(a, b); } }); way.pop(); } else if (cut) { if (cut[0] + x === 2 * l[0] && cut[1] + y === 2 * l[1]) { count(...cut, 1); stamp(...cut); } cut = null; } way.push([x, y]); count(x, y, 1); stamp(x, y);
  };
  const show = () => { if (box) { patch(list, box); box = null; } need('pic'); };
  const to = q => { const x = floor(q[0]), y = floor(q[1]), l = way[way.length - 1]; if (l) A.steps(l[0], l[1], x, y, go); else go(x, y); };
  sprite(); if (e.shiftKey && last) A.steps(last[0], last[1], floor(p[0]), floor(p[1]), go); else to(p); show(); sound(erase ? 'erase' : 'pick');
  drag = { move: q => { to(q); show(); }, up: () => { last = way[way.length - 1]; P.live = null; if (!any) { scr.l = null; return refresh(); } const out = erase ? list.map(o => own.has(o.id) ? A.trim(o) : o) : list.map(o => o === L ? A.trim(o) : o); setObjs(out.filter(Boolean)); if (!erase) P.sel = [L.id]; P.sel = P.sel.filter(id => objs().some(o => o.id === id)); commit(); } };
}

// ---------- lines, shapes and their dots ----------
const twins = o => { const { w, h: t } = P.doc, A0 = { x: 0, y: 0, w, h: t }, m = q => ({ ...q, id: newId() }), out = [o]; if (P.mirror & 1) out.push(m(A.flip(o, A0))); if (P.mirror & 2) for (const q of [...out]) out.push(m(A.flip(q, A0, true))); return out; };
const evenLine = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], x = abs(dx), y = abs(dy), s = [[1, 0], [2, 1], [1, 1], [1, 2], [0, 1]].map(d => { const k = round((x * d[0] + y * d[1]) / (d[0] ** 2 + d[1] ** 2)); return [d[0] * k, d[1] * k]; }).sort((p, q) => hypot(p[0] - x, p[1] - y) - hypot(q[0] - x, q[1] - y))[0]; return [a[0] + s[0] * Math.sign(dx || 1), a[1] + s[1] * Math.sign(dy || 1)]; };
function drawLine(p, e) {
  const n = nodeHit(p); if (n) return nodeDrag(p, n); const a = [floor(p[0]) + .5, floor(p[1]) + .5], from = objs(), id = newId(), name = nameFor('Line'); P.sel = []; P.node = null; let made = null;
  drag = { move: (q, ev) => { let b = [floor(q[0]) + .5, floor(q[1]) + .5]; if (ev.ctrlKey) b = evenLine(a, b); if (b[0] === a[0] && b[1] === a[1] && !made) return; made = twins({ id, k: 'path', name, cs: [G.poly([a, b], false)], fill: null, line: P.color, lw: P.lw }); P.live = [...from, ...made]; need('pic'); }, up: () => { if (!made) { P.live = null; return refresh(); } setObjs(P.live); P.sel = [id]; sound('place'); commit(); } };
}
function drawShape(p) {
  const from = objs(), id = newId(), name = nameFor(SHAPES[P.shape][0]), a = [floor(p[0]), floor(p[1])]; let made = null; P.sel = []; P.node = null;
  const make = (x, y, w, t) => { made = twins({ id, k: 'path', name, cs: SHAPES[P.shape][1](x, y, w, t), fill: P.fill || !P.rim ? P.color : null, line: P.rim ? P.line : null, lw: P.lw }); P.live = [...from, ...made]; need('pic'); };
  drag = { move: (q, ev) => { let bx = floor(q[0]), by = floor(q[1]); if (!made && bx === a[0] && by === a[1]) return; if (ev.ctrlKey) { const m = max(abs(bx - a[0]), abs(by - a[1])); bx = a[0] + m * (bx < a[0] ? -1 : 1); by = a[1] + m * (by < a[1] ? -1 : 1); } let x = min(a[0], bx), y = min(a[1], by), X = max(a[0], bx) + 1, Y = max(a[1], by) + 1; if (ev.shiftKey) { const dx = abs(bx - a[0]), dy = abs(by - a[1]); x = a[0] - dx; X = a[0] + dx + 1; y = a[1] - dy; Y = a[1] + dy + 1; } make(x, y, X - x, Y - y); el.read.textContent = `${X - x} × ${Y - y}`; },
    up: () => { if (!made) { const m = max(3, round(min(P.doc.w, P.doc.h) / 3)); make(a[0] - floor(m / 2), a[1] - floor(m / 2), m, m); } setObjs(P.live); P.sel = [id]; sound('place'); commit(); } };
}
const plus = c => { const out = []; for (let i = 0; i < G.segCount(c); i++) { const s = G.seg(c, i), a = sc(s[0], s[1]), b = sc(s[6], s[7]); if (hypot(a[0] - b[0], a[1] - b[1]) > 52) out.push([i, sc(...G.at(s, .5))]); } return out; };
const tangent = (c, i) => { const n = c.n[i], N = c.n.length, a = hypot(n[4] - n[2], n[5] - n[3]) > .02 ? [n[4] - n[2], n[5] - n[3]] : (() => { const p = c.n[i ? i - 1 : c.c ? N - 1 : 0], q = c.n[i < N - 1 ? i + 1 : c.c ? 0 : N - 1]; return [q[0] - p[0], q[1] - p[1]]; })(); return Math.atan2(a[1], a[0]); };
const knob = (o, n, at) => { const a = at ?? tangent(o.cs[P.node[0]], P.node[1]) - Math.PI / 2, s = sc(n[0], n[1]); return [s[0] + Math.cos(a) * 38, s[1] + Math.sin(a) * 38]; };
function nodeHit(p) { // the dot, handle, + or edge under the mouse
  const o = oneShape(), q = sc(...p); if (!o || (P.tool === 'line' && !open(o))) return null; const near = (a, r) => hypot(a[0] - q[0], a[1] - q[1]) < r;
  if (P.tool === 'nodes' && P.node) { const n = o.cs[P.node[0]]?.n[P.node[1]]; if (n) { if (near(knob(o, n), 13)) return { o, turn: true, ci: P.node[0], i: P.node[1] }; for (const k of [4, 2]) if (hypot(n[k] - n[0], n[k + 1] - n[1]) > .01 && near(sc(n[k], n[k + 1]), 9)) return { o, handle: k, ci: P.node[0], i: P.node[1] }; } }
  let best = null, bd = 12; o.cs.forEach((c, ci) => c.n.forEach((n, i) => { const s = sc(n[0], n[1]), d = hypot(s[0] - q[0], s[1] - q[1]); if (d < bd) { bd = d; best = { o, ci, i }; } })); if (best) return best;
  if (P.tool === 'line') { for (const [ci, c] of o.cs.entries()) for (const [i, a] of plus(c)) if (near(a, 11)) return { o, edge: true, ci, si: i, t: .5 }; return null; }
  const e = G.nearest(G.flatten(o.cs, 24), p); return e.d * P.view.z < 9 ? { o, edge: true, ci: e.ci, si: e.si, t: e.t } : null;
}
const editCs = (o, ci, f) => ({ ...o, cs: o.cs.map((c, k) => k === ci ? { c: c.c, n: f(c.n.map(n => [...n]), c) } : c) }), snap = (o, v) => open(o) ? floor(v) + .5 : round(v);
function nodeDrag(p, n) {
  const from = objs(); let o = n.o, i = n.i, added = false; if (n.edge) { const c = { c: o.cs[n.ci].c, n: o.cs[n.ci].n.map(q => [...q]) }; i = G.splitNode(c, n.si, n.t); o = { ...o, cs: o.cs.map((q, k) => k === n.ci ? c : q) }; added = true; }
  P.node = [n.ci, i]; const orig = o, src = from.find(q => q.id === o.id), ci = n.ci, start = o.cs[ci].n[i]; let go = added; const show = q => { o = q; P.live = swap(from, src, o); need('pic'); }; if (added) show(o);
  drag = { move: q => {
    if (!go && G.dist(p, q) * P.view.z < 4) return; go = true;
    if (n.turn) { const s = o.cs[ci].n[i], a = Math.atan2(q[1] - start[1], q[0] - start[0]); drag.turning = a; show(turned(orig, ci, i, a + Math.PI / 2)); return void s; }
    if (n.handle) { const k = n.handle, m = 6 - k, soft = abs(G.dist([start[k], start[k + 1]], start)) > .01 && G.dist([start[m], start[m + 1]], start) > .01, len = G.dist([start[m], start[m + 1]], start); show(editCs(orig, ci, l => { const v = l[i]; v[k] = q[0]; v[k + 1] = q[1]; if (soft) { const d = G.dist(q, start) || 1; v[m] = start[0] - (q[0] - start[0]) / d * len; v[m + 1] = start[1] - (q[1] - start[1]) / d * len; } return l; })); return; }
    const x = snap(orig, q[0]), y = snap(orig, q[1]); show(editCs(orig, ci, l => { const v = l[i], dx = x - v[0], dy = y - v[1]; for (let k = 0; k < 6; k += 2) { v[k] += dx; v[k + 1] += dy; } return l; }));
  }, up: () => { if (!go) { P.live = null; return refresh(); } setObjs(swap(from, src, o)); commit(); } };
}
function turned(o, ci, i, a) { // point the curve of a dot in this direction. A sharp corner becomes a curve first
  const q = tangent(o.cs[ci], i), n0 = o.cs[ci].n[i], has = G.dist([n0[2], n0[3]], n0) > .01 || G.dist([n0[4], n0[5]], n0) > .01, b = has ? o : curved(o, ci, i), d = a - q; return editCs(b, ci, l => { const v = l[i], C = Math.cos(d), S = Math.sin(d); for (const k of [2, 4]) { const x = v[k] - v[0], y = v[k + 1] - v[1]; v[k] = v[0] + x * C - y * S; v[k + 1] = v[1] + x * S + y * C; } return l; });
}
function curved(o, ci, i) { const c = o.cs[ci], a = tangent(c, i), N = c.n.length, n = c.n[i], p = c.n[i ? i - 1 : c.c ? N - 1 : -1], q = c.n[i < N - 1 ? i + 1 : c.c ? 0 : -1]; return editCs(o, ci, l => { const v = l[i]; if (p) { const d = G.dist(p, n) * .38; v[2] = n[0] - Math.cos(a) * d; v[3] = n[1] - Math.sin(a) * d; } if (q) { const d = G.dist(q, n) * .38; v[4] = n[0] + Math.cos(a) * d; v[5] = n[1] + Math.sin(a) * d; } return l; }); }
export function dotKind(curve) { const o = oneShape(); if (!o || !P.node) return; const [ci, i] = P.node; setObjs(swap(objs(), o, curve ? curved(o, ci, i) : editCs(o, ci, l => { const v = l[i]; v[2] = v[4] = v[0]; v[3] = v[5] = v[1]; return l; }))); commit(); }
export function dropDot() { const o = oneShape(); if (!o || !P.node) return false; const [ci, i] = P.node, c = o.cs[ci]; if (!c) return false; if (c.n.length <= (c.c ? 3 : 2)) { toast(c.c ? 'A shape needs at least 3 dots.' : 'A line needs at least 2 dots.'); return true; } P.node = null; setObjs(swap(objs(), o, editCs(o, ci, l => { l.splice(i, 1); return l; }))); commit(); return true; }

// ---------- select, bucket ----------
function selectDown(p, e) {
  const k = knobHit(p); if (k) return resize(p, k); const o = hit(p); if (e.shiftKey || e.ctrlKey) { if (o) { P.sel = P.sel.includes(o.id) ? P.sel.filter(i => i !== o.id) : [...P.sel, o.id]; sound('pick'); return refresh(); } }
  else if (o && !P.sel.includes(o.id)) { P.sel = [o.id]; P.node = null; sound('pick'); refresh(); } else if (!o && !inFrame(p)) { P.sel = []; refresh(); }
  const l = picked().filter(free); if (!l.length || (!o && !inFrame(p))) { const a = p; drag = { box: [a, a], move: q => { drag.box = [a, q]; }, up: q => { const x = min(a[0], q[0]), y = min(a[1], q[1]), X = max(a[0], q[0]), Y = max(a[1], q[1]); if ((X - x) * P.view.z > 4 || (Y - y) * P.view.z > 4) P.sel = [...new Set([...(e.shiftKey ? P.sel : []), ...objs().filter(o => { const b = boxOf(o); return free(o) && b.x < X && b.y < Y && b.x + b.w > x && b.y + b.h > y; }).map(o => o.id)])]; refresh(); } }; return; }
  const from = objs(), S = new Set(l); let dx = 0, dy = 0; drag = { move: (q, ev) => { let x = round(q[0] - p[0]), y = round(q[1] - p[1]); if (ev.ctrlKey) { if (abs(x) > abs(y)) y = 0; else x = 0; } if (x === dx && y === dy) return; dx = x; dy = y; P.live = from.map(o => S.has(o) ? A.shift(o, dx, dy) : o); need('pic'); }, up: () => { if (!dx && !dy) { P.live = null; return refresh(); } setObjs(P.live); commit(); } };
}
function resize(p, k) {
  const l = picked(), S = new Set(l), from = objs(), F = frameOf(l); let B = F; drag = { move: (q, ev) => {
    let x0 = F.x, y0 = F.y, x1 = F.x + F.w, y1 = F.y + F.h; const dx = round(q[0] - p[0]), dy = round(q[1] - p[1]); if (k.i === 0) x0 = min(x0 + dx, x1 - 1); if (k.i === 1) x1 = max(x1 + dx, x0 + 1); if (k.j === 0) y0 = min(y0 + dy, y1 - 1); if (k.j === 1) y1 = max(y1 + dy, y0 + 1);
    if (ev.ctrlKey) { const s = k.i === .5 ? (y1 - y0) / F.h : k.j === .5 ? (x1 - x0) / F.w : max((x1 - x0) / F.w, (y1 - y0) / F.h), w = max(1, round(F.w * s)), t = max(1, round(F.h * s)); if (k.i === 0) x0 = x1 - w; else x1 = x0 + w; if (k.j === 0) y0 = y1 - t; else y1 = y0 + t; }
    if (ev.shiftKey) { if (k.i === 0) x1 = F.x + F.w - (x0 - F.x); if (k.i === 1) x0 = F.x - (x1 - F.x - F.w); if (k.j === 0) y1 = F.y + F.h - (y0 - F.y); if (k.j === 1) y0 = F.y - (y1 - F.y - F.h); if (x1 <= x0) x1 = x0 + 1; if (y1 <= y0) y1 = y0 + 1; }
    B = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; el.read.textContent = `${round(B.w)} × ${round(B.h)}`; P.live = from.map(o => S.has(o) ? A.fitTo(o, F, B) : o); need('pic');
  }, up: () => { if (B === F) { P.live = null; return refresh(); } setObjs(P.live); commit(); } };
}
function pour(p) {
  const x0 = floor(p[0]), y0 = floor(p[1]); if (!onPage(x0, y0)) return; const { w, h: t } = P.doc, c = code(P.color); let did = false; const spots = []; sym(x0, y0, (x, y) => spots.push([x, y]));
  for (const [x, y] of spots) {
    const l = objs(), top = new Int32Array(w * t).fill(-1), d = A.compose(l, w, t, undefined, undefined, top), was = d[y * w + x]; if (was === c) continue; const R = A.region(d, w, t, x, y, P.all), on = new Set(R.map(i => top[i])), hi = max(...on), o = l[hi];
    if (o?.lock) { toast('That one is locked.'); return; }
    if (on.size === 1 && o?.k === 'path') { const q = { ...o }; if (o.line && code(o.line) === was && (open(o) || !o.fill || code(o.fill) !== was)) q.line = P.color; else { q.fill = P.color; if (o.line && code(o.line) === was) q.line = P.color; } setObjs(swap(l, o, q)); did = true; continue; } // a shape stays a shape
    let L = o?.k === 'pix' ? o : o ? null : layerFor() || l.find(q => q.k === 'pix' && free(q)); const q = A.room(L || { id: newId(), k: 'pix', name: nameFor('pix'), x: 0, y: 0, w: 0, h: 0, d: new Uint32Array(0) }, w, t); for (const i of R) q.d[(floor(i / w) - q.y) * q.w + i % w - q.x] = c; const f = A.trim(q);
    if (L) setObjs(swap(l, L, f)); else { const n = l.slice(); n.splice(hi + 1, 0, f); setObjs(n); } P.sel = [f.id]; did = true;
  }
  if (did) { sound('paint'); commit(); }
}
const TOOL = { select: selectDown, pencil: stroke, eraser: stroke, line: drawLine, shape: drawShape, bucket: pour, nodes: (p, e) => { const n = nodeHit(p); if (n) return nodeDrag(p, n); const o = hit(p); P.node = null; P.sel = o ? [o.id] : []; if (o?.k === 'pix') toast('Pixels have no dots. Pick a line or a shape.'); if (o) sound('pick'); refresh(); } };
export function setTool(k) { if (busy()) return; P.tool = k; if (k !== 'nodes') P.node = null; el.ui.style.cursor = k === 'select' || k === 'nodes' ? 'default' : 'crosshair'; need('opts', 'props', 'over'); }

// ---------- things to do with what is picked ----------
let clip = null;
export const act = {
  copy() { const l = picked(); if (!l.length) return; clip = l; toast('Copied'); },
  paste() { if (!clip) return; const l = objs(), same = clip.some(o => l.some(q => q.id === o.id)), n = clip.map(o => ({ ...A.shift(o, same ? 1 : 0, same ? 1 : 0), ...(same || l.some(q => q.id === o.id) ? { id: newId() } : {}) })); setObjs([...l, ...n]); P.sel = n.map(o => o.id); clip = same ? n : clip; sound('place'); commit(); },
  twice() { const s = picked(); if (!s.length) return; const l = objs(), n = s.map(o => ({ ...A.shift(o, 1, 1), id: newId(), name: nameFor(o.k === 'pix' ? 'pix' : o.name.replace(/ \d+$/, '')) })); setObjs([...l, ...n]); P.sel = n.map(o => o.id); sound('place'); commit(); },
  remove() { const s = new Set(picked().filter(o => !o.lock)); if (!s.size) return; setObjs(objs().filter(o => !s.has(o))); P.sel = []; P.node = null; sound('erase'); commit(); },
  change(f) { const s = new Set(picked().filter(o => !o.lock)); if (!s.size) return; setObjs(objs().map(o => s.has(o) ? f(o) : o)); commit(); },
  flip(down) { const A0 = frameOf(picked()); act.change(o => A.flip(o, A0, down)); }, turn() { const A0 = frameOf(picked()); act.change(o => A.turn(o, A0)); }, nudge(x, y) { act.change(o => A.shift(o, x, y)); },
  pixels() { act.change(o => A.toPix(o) || o); P.node = null; },
  order(by) { const l = objs().slice(), ids = new Set(P.sel), idx = l.map((o, i) => ids.has(o.id) ? i : -1).filter(i => i >= 0); if (by > 0) idx.reverse(); let go = false; for (const i of idx) { const j = i + by; if (j < 0 || j >= l.length || ids.has(l[j].id)) continue; [l[i], l[j]] = [l[j], l[i]]; go = true; } if (go) { setObjs(l); commit(); } },
  join() { const l = objs(); let s = picked(); if (s.length === 1) { const i = l.indexOf(s[0]); if (!i) return toast('There is nothing below it.'); s = [l[i - 1], s[0]]; } if (s.length < 2) return; if (s.some(o => !free(o))) return toast('One of them is hidden or locked.'); const R = s.map(raster), x = min(...R.map(r => r.x)), y = min(...R.map(r => r.y)), w = max(...R.map(r => r.x + r.w)) - x, t = max(...R.map(r => r.y + r.h)) - y, d = new Uint32Array(w * t); for (const r of R) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const c = r.d[j * r.w + i]; if (c) d[(j + r.y - y) * w + i + r.x - x] = c; } const top = s[s.length - 1], q = A.trim({ id: s[0].id, k: 'pix', name: s[0].k === 'pix' ? s[0].name : nameFor('pix'), x, y, w, h: t, d }); setObjs(l.map(o => o === top ? q : o).filter(o => o && !s.includes(o))); P.sel = q ? [q.id] : []; P.node = null; sound('fuse'); commit(); },
  everywhere() { const a = anim(), s = picked(); if (!a || !s.length) return; const from = objs(); setAnim({ ...a, nodes: a.nodes.map(n => { let l = n.objs; for (const o of s) { const i = l.findIndex(q => q.id === o.id); if (i >= 0) l = l.map(q => q.id === o.id ? o : q); else { l = l.slice(); l.splice(min(from.indexOf(o), l.length), 0, o); } } return { ...n, objs: l }; }) }); toast(`It is the same in all ${a.nodes.length} nodes now.`); sound('fuse'); commit(); },
  all() { P.sel = objs().filter(free).map(o => o.id); refresh(); },
};
export function addPix(q, name) { const o = A.trim({ id: newId(), k: 'pix', name, ...q }); if (!o) return toast('That picture is empty.'); setObjs([...objs(), o]); P.sel = [o.id]; P.tool = 'select'; sound('place'); commit(); }
function sizePop() {
  const d = P.doc, inp = (l, v) => { const i = h('input', { type: 'number', min: '1', max: '512', 'aria-label': l }); i.value = v; return i; }, a = inp('Width', d.w), b = inp('Height', d.h), ok = () => { const w = clamp(round(+a.value) || d.w, 1, 512), t = clamp(round(+b.value) || d.h, 1, 512); closePop(); if (w === d.w && t === d.h) return; const dx = floor((w - d.w) / 2), dy = floor((t - d.h) / 2), same = new Map(), f = l => { let q = same.get(l); if (!q) same.set(l, q = l.map(o => { let m = same.get(o); if (!m) same.set(o, m = A.shift(o, dx, dy)); return m; })); return q; }; d.objs = f(d.objs); d.anims = d.anims.map(n => ({ ...n, nodes: n.nodes.map(m => ({ ...m, objs: f(m.objs) })) })); d.w = w; d.h = t; commit(); fit(); };
  openMid([h('h2', 0, 'Canvas size'), h('p', { class: 'quiet' }, 'Your art stays in the middle and keeps its size. At most 512 × 512.'), h('div', { class: 'px-size' }, h('label', { class: 'between' }, 'Width', h('span', { class: 'num' }, a)), h('label', { class: 'between' }, 'Height', h('span', { class: 'num' }, b)), h('button', { class: 'main', onclick: ok }, 'Change size'))]); a.focus(); a.select();
}

// ---------- top bar, tools, options ----------
let undoB, redoB; const railB = {}, hist = () => { undoB.disabled = !past.length; redoB.disabled = !future.length; };
export function topBar(logo) {
  const name = h('input', { 'aria-label': 'Name of this art', spellcheck: 'false' }); name.value = P.doc.name; name.addEventListener('change', () => { P.doc.name = name.value.trim() || 'Untitled'; name.value = P.doc.name; hook.changed(); });
  const mir = bt('Mirror', 'mirror', () => { P.mirror = (P.mirror + 1) % 4; sound('tick'); mm(); toast('Mirror: ' + ['off', 'left and right', 'top and bottom', 'both'][P.mirror]); need('over'); }, 'px-mirror', 'Everything you draw also happens on the other side (M)'), mm = hook.mirror = () => { mir.classList.toggle('on', !!P.mirror); mir.lastChild.textContent = ['Mirror', 'Mirror ↔', 'Mirror ↕', 'Mirror ✥'][P.mirror]; };
  const grid = bt('Grid', 'grid', () => { P.grid = !P.grid; sound('tick'); gg(); need('pic'); }, '', 'Show the lines between the pixels (G)'), gg = hook.grid = () => grid.classList.toggle('on', P.grid); hook.mirrorB = mir; hook.gridB = grid;
  el.top.replaceChildren(logo, bt('Gallery', 'home', () => hook.home()), name, h('span', { class: 'px-saved' }, 'Saved'), undoB = bt('Undo', 'undo', undo, '', 'Undo (Ctrl+Z)'), redoB = bt('Redo', 'redo', redo, '', 'Redo (Ctrl+Y)'), h('span', { class: 'gap' }), mir, grid, bt('', 'minus', () => zoom(1 / 1.25), '', 'Zoom out'), h('button', { class: 'px-zoom', title: 'Show the whole canvas', onclick: fit }), bt('', 'plus', () => zoom(1.25), '', 'Zoom in'), bt('Fit', 'fit', fit, '', 'Show the whole canvas (0)'), bt('', 'help', help, '', 'Help'), bt('', 'gear', () => hook.settings(), '', 'Settings and themes'), bt('Export', 'export', () => hook.export(), 'main', 'Make a PNG, GIF or sprite sheet (Ctrl+E)')); mm(); gg(); hist(); zoomText();
  el.rail.replaceChildren(...TOOLS.map(([k, n, key, ic]) => railB[k] = h('button', { title: `${n} (${key})`, onclick: () => { closePop(); setTool(k); sound('tick'); } }, pic(ic), n)), h('hr'), h('button', { title: 'Turn a picture into pixels (I)', onclick: () => hook.import() }, pic('import'), 'Import')); mark();
}
const mark = () => { for (const k in railB) { railB[k].classList.toggle('on', P.tool === k); railB[k].setAttribute('aria-pressed', String(P.tool === k)); } el.hint.textContent = HINT[P.tool]; };
const shapeIcon = k => { const o = { id: 'i', k: 'path', cs: SHAPES[k][1](1, 1, 14, 14), fill: '#ffffff', line: null, lw: 1 }, d = A.compose([o], 16, 16), c = code(css('acc')); for (let i = 0; i < d.length; i++) if (d[i]) d[i] = c; const q = A.toCanvas(d, 16, 16, h('canvas', { class: 'crisp' })); q.style.cssText = 'width:32px;height:32px'; return q; };
function opts() {
  const k = P.tool, t = TOOLS.find(q => q[0] === k), out = [h('b', 0, t[1])], num = (l, key, m) => slider(l, P[key], { min: 1, max: m }, v => { P[key] = clamp(round(v), 1, m); need('over'); }, () => { });
  if (k === 'pencil' || k === 'eraser') { out.push(num('Size', 'size', 8), h('div', { class: 'px-dots' }, [1, 2, 3, 4].map(n => h('button', { class: P.size === n ? 'on' : '', title: `Size ${n}`, onclick: () => { P.size = n; sound('tick'); need('opts', 'over'); } }, h('i', { style: `width:${n * 4}px;height:${n * 4}px` })))), seg({ r: 'Round', s: 'Square' }, P.round ? 'r' : 's', v => { P.round = v === 'r'; need('opts', 'over'); })); if (k === 'eraser') out.push(h('div', { class: 'px-tog' }, toggle('Only what is picked', P.solo, v => { P.solo = v; }))); }
  else if (k === 'line') out.push(num('Width', 'lw', 8)); else if (k === 'bucket') out.push(h('div', { class: 'px-tog' }, toggle('Same color everywhere', P.all, v => { P.all = v; })));
  else if (k === 'shape') out.push(h('div', { class: 'px-shapes' }, Object.keys(SHAPES).map(s => h('button', { class: P.shape === s ? 'on' : '', title: SHAPES[s][0], 'aria-label': SHAPES[s][0], onclick: () => { P.shape = s; sound('tick'); need('opts'); } }, shapeIcon(s)))), seg({ f: 'Filled', o: 'Outline', b: 'Both' }, P.fill && P.rim ? 'b' : P.rim ? 'o' : 'f', v => { P.fill = v !== 'o'; P.rim = v !== 'f'; need('opts', 'props'); }), P.rim && num('Outline width', 'lw', 8));
  else if (k === 'nodes') { const o = oneShape(), on = o && P.node; out.push(...(o ? [bt('Corner', 'corner', () => dotKind(false), '', 'Make this dot a sharp corner'), bt('Curve', 'curve', () => dotKind(true), '', 'Make this dot a soft curve'), bt('Remove dot', 'trash', dropDot, '', 'Remove this dot (Delete)')].map(b => { b.disabled = !on; return b; }) : [h('span', { class: 'quiet' }, 'Click a line or a shape to see its dots.')])); }
  else { const n = picked().length; out.push(...(n ? [bt('Flip', 'flip', () => act.flip(), '', 'Flip left and right'), bt('Flip', 'flipv', () => act.flip(true), '', 'Flip top and bottom'), bt('Turn', 'turn', act.turn, '', 'Turn a quarter to the right'), bt('Copy', 'copy', act.twice, '', 'Make another one (Ctrl+D)'), bt('Delete', 'trash', act.remove, 'bad', 'Delete (Delete)')] : [h('span', { class: 'quiet' }, 'Click something in your art to pick it.')])); }
  el.opts.replaceChildren(...out.filter(Boolean));
}

// ---------- side panel ----------
const SW = ['#000000', '#2a2a35', '#5b5f6e', '#9aa3b2', '#d5dbe4', '#ffffff', '#ffd9b8', '#e0a070', '#a86540', '#6b3a26', '#3f2220', '#ff4559', '#a80f24', '#ff7a2f', '#ffc21a', '#ffe98a', '#b5f51d', '#36f06c', '#00a84a', '#0b6b2e', '#0d3b2a', '#13c4a3', '#8af0ff', '#35b4ff', '#2766ff', '#20308f', '#7a3cff', '#c23bff', '#ff4fa3', '#ffb0d8', '#6d2350', '#b0843c'];
const theme = () => { const t = THEMES[set.theme] || THEMES.venom; return [...new Set([t[7], t[5], t[6], t[4], t[3], t[1]].map(c => c.toLowerCase()))]; };
function used() { const d = sprite().d, m = new Map(); for (const c of d) if (c) m.set(c, (m.get(c) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 16).map(q => hexOf(q[0])); }
function paintPicked(v, done) { // shapes that are picked change along. Pixels keep their colors: the bucket is for those
  const S = new Set(picked().filter(o => o.k === 'path' && free(o))), f = o => S.has(o) ? P.slot === 'line' ? open(o) ? o : { ...o, line: v, lw: o.lw || 1 } : open(o) ? { ...o, line: v } : { ...o, fill: v } : o; if (!S.size) return done && need('props', 'opts', 'over'); if (done) { setObjs(objs().map(f)); commit(); } else { P.live = objs().map(f); need('pic'); }
}
function colors() {
  const cur = P[P.slot], put = (v, done) => { P[P.slot] = v; paintPicked(v, done); }, keep = v => { if (![...SW, ...theme()].includes(v)) { set.colors = [v, ...set.colors.filter(q => q !== v)].slice(0, 8); keepSettings(); } put(v, true); };
  const box = h('input', { type: 'color', title: 'Any color' }), hex = h('input', { type: 'text', maxlength: '7', class: 'hex', style: 'width:92px', 'aria-label': 'Color code' }); box.value = cur; hex.value = cur; box.addEventListener('input', () => { hex.value = box.value; put(box.value); }); box.addEventListener('change', () => keep(box.value)); hex.addEventListener('change', () => { let v = hex.value.trim().toLowerCase(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{3}$/.test(v)) v = '#' + [...v.slice(1)].map(q => q + q).join(''); if (/^#[0-9a-f]{6}$/.test(v)) keep(v); else hex.value = P[P.slot]; });
  const sw = l => h('div', { class: 'sw' }, l.map(q => h('button', { style: 'background:' + q, class: q === cur ? 'sel' : '', title: q, 'aria-label': 'Color ' + q, onclick: () => { sound('tick'); put(q, true); } }))), chip = (k, n) => h('button', { class: 'px-chip' + (P.slot === k ? ' on' : ''), 'aria-pressed': String(P.slot === k), onclick: () => { P.slot = k; sound('tick'); need('props'); } }, h('i', { style: 'background:' + P[k] }), n), u = used();
  return [h('div', { class: 'grid g2' }, chip('color', 'Color'), chip('line', 'Outline')), sw(SW), h('span', { class: 'quiet' }, 'Your theme'), sw(theme()), u.length > 0 && h('span', { class: 'quiet' }, 'In this art'), u.length > 0 && sw(u), set.colors.length > 0 && h('span', { class: 'quiet' }, 'Your colors'), set.colors.length > 0 && sw(set.colors), h('div', { class: 'col' }, box, h('span', { class: 'num' }, hex), h('span', { class: 'quiet' }, 'Any color'))];
}
export function props() {
  if (drag && !drag.pan) return; const at = el.props.scrollTop, s = picked(), one = s.length === 1 && s[0], out = [seg({ draw: 'Draw', anim: 'Animation' }, P.tab, v => tab(v))]; if (P.tab === 'anim') out.push(...(hook.list?.() || []));
  if (P.tab === 'draw' || anim()) {
    if (s.length) {
      out.push(h('h3', 0, one ? one.name : `${s.length} picked`)); const p = s.filter(o => o.k === 'path'), closed = p.filter(o => !open(o));
      if (closed.length) { const f = closed.every(o => o.fill), l = closed.every(o => o.line); out.push(h('div', 0, toggle('Fill', f, v => act.change(o => o.k !== 'path' || open(o) ? o : { ...o, fill: v ? o.fill || P.color : null, line: v ? o.line : o.line || P.line })), toggle('Outline', l, v => act.change(o => o.k !== 'path' || open(o) ? o : { ...o, line: v ? o.line || P.line : null, fill: v ? o.fill : o.fill || P.color })))); }
      if (p.some(o => o.line)) out.push(slider('Width', p.find(o => o.line).lw || 1, { min: 1, max: 8 }, v => { P.lw = clamp(round(v), 1, 8); const S = new Set(p); P.live = objs().map(o => S.has(o) ? { ...o, lw: P.lw } : o); need('pic'); }, () => { if (P.live) { setObjs(P.live); commit(); } }));
      out.push(h('div', { class: 'grid g2' }, p.length > 0 && bt('Turn into pixels', 'grid', act.pixels, 'px-wide', 'Then you can draw on it with the pencil'), (s.length > 1 || objs().indexOf(s[0]) > 0) && bt(s.length > 1 ? 'Join them' : 'Join with below', 'join', act.join, 'px-wide', 'Make one out of them'), P.tab === 'anim' && bt('Put in all nodes', 'all', act.everywhere, 'px-wide', 'Every node gets this one, exactly like this')));
    }
    out.push(h('h3', 0, 'Colors'), ...colors()); if (P.tab === 'draw') out.push(h('div', { class: 'between' }, h('span', 0, `Canvas ${P.doc.w} × ${P.doc.h}`), bt('Change', 'fit', sizePop)));
  }
  el.props.replaceChildren(...out.filter(Boolean)); el.props.scrollTop = at;
}
export function tab(v) { if (busy() || P.tab === v) return; hook.stop(); P.tab = v; P.node = null; if (v === 'anim' && !anim()) { P.anim = P.doc.anims[0]?.id ?? null; P.at = 0; } const l = objs(); P.sel = P.sel.filter(id => l.some(o => o.id === id)); el.props.scrollTop = 0; hook.tab(v); refresh(); }
let dragId = '';
function layers() {
  const l = objs(), S = new Set(P.sel), head = h('div', { class: 'lhead' }, h('h3', 0, 'Layers'), bt('Up', 'up', () => act.order(1), '', 'Move up one layer'), bt('Down', 'down', () => act.order(-1), '', 'Move down one layer')); head.querySelectorAll('button').forEach(b => { b.disabled = !S.size; });
  const row = o => {
    const nm = h('span', { title: 'Double-click to rename' }, o.name), put = c => { setObjs(swap(objs(), o, { ...o, ...c })); commit(); }, r = h('div', { class: 'lay' + (S.has(o.id) ? ' on' : ''), draggable: true, onclick: e => { if (e.target.closest('button,input')) return; hook.stop(); P.sel = e.ctrlKey || e.shiftKey ? S.has(o.id) ? P.sel.filter(i => i !== o.id) : [...P.sel, o.id] : [o.id]; P.node = null; sound('pick'); refresh(); }, ondragstart: () => { dragId = o.id; }, ondragover: e => { e.preventDefault(); r.classList.add('over'); }, ondragleave: () => r.classList.remove('over'), ondrop: e => { e.preventDefault(); e.stopPropagation(); const a = objs(), q = a.find(z => z.id === dragId); if (!q || q === o) return r.classList.remove('over'); const n = a.filter(z => z !== q); n.splice(n.indexOf(o) + 1, 0, q); setObjs(n); commit(); } }, face(o), nm,
      h('button', { class: o.lock ? 'off' : '', title: o.lock ? 'Unlock' : 'Lock', 'aria-label': 'Lock', onclick: () => put({ lock: !o.lock }) }, icon(o.lock ? 'lock' : 'unlock')), h('button', { class: o.hide ? 'off' : '', title: o.hide ? 'Show' : 'Hide', 'aria-label': 'Hide', onclick: () => put({ hide: !o.hide }) }, icon(o.hide ? 'noeye' : 'eye')));
    nm.addEventListener('dblclick', () => { const i = h('input', {}); i.value = o.name; let done = false; const end = ok => { if (done) return; done = true; if (ok && i.value.trim() && i.value.trim() !== o.name) rename(o.id, i.value.trim()); else need('layers'); }; i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); r.draggable = false; nm.replaceWith(i); i.focus(); i.select(); }); return r;
  };
  const old = el.layers.querySelector('.llist')?.scrollTop || 0, list = h('div', { class: 'llist' }, l.length ? l.slice().reverse().map(row) : h('p', { class: 'quiet', style: 'padding:6px' }, 'What you draw will be listed here.')); el.layers.replaceChildren(head, list); list.scrollTop = old;
}
const rename = (id, name) => { const f = l => l.some(o => o.id === id && o.name !== name) ? l.map(o => o.id === id ? { ...o, name } : o) : l; if (P.tab === 'anim' && anim()) setAnim({ ...anim(), nodes: anim().nodes.map(n => ({ ...n, objs: f(n.objs) })) }); else P.doc.objs = f(P.doc.objs); commit(); };
const faces = new WeakMap(); function face(o) { const r = raster(o); let c = faces.get(r); if (!c || c.isConnected) { const n = max(r.w, r.h), d = new Uint32Array(n * n), a = floor((n - r.w) / 2), b = floor((n - r.h) / 2); for (let j = 0; j < r.h; j++) d.set(r.d.subarray(j * r.w, (j + 1) * r.w), (j + b) * n + a); c = A.toCanvas(d, n, n, h('canvas', { class: 'crisp' })); faces.set(r, c); } return c; }
export { face };

// ---------- help and keyboard ----------
function help() {
  const K = [['V', 'Select'], ['Ctrl Z', 'Undo'], ['P', 'Pencil'], ['Ctrl Y', 'Redo'], ['N', 'Nodes'], ['Ctrl C', 'Copy'], ['L', 'Line'], ['Ctrl V', 'Paste'], ['S', 'Shapes'], ['Ctrl D', 'Make another one'], ['E', 'Eraser'], ['Ctrl A', 'Select everything'], ['B', 'Bucket'], ['Ctrl E', 'Export'], ['I', 'Import a picture'], ['Delete', 'Delete'], ['M', 'Mirror'], ['Arrows', 'Move by one pixel'], ['G', 'Grid'], ['0', 'Show the whole canvas'], ['[ ]', 'Smaller or bigger pencil'], ['Space', 'Play the animation'], ['X', 'Swap the two colors'], [', .', 'Node before or after']];
  openMid([h('h2', 0, 'Help'), h('h3', 0, 'Mouse'), h('p', 0, 'Roll the wheel to zoom. Hold the right button and drag to move the canvas around. Hold Alt and click to pick a color from your art.'), h('h3', 0, 'Animation'), h('p', 0, 'A node is one picture of the animation. Open the Animation tab, press New Animation, then add a node and change the drawing. Your first drawing never changes.'), h('h3', 0, 'Keys'), h('div', { class: 'keys' }, K.flatMap(([k, n]) => [h('kbd', 0, k), h('span', 0, n)]))]);
}
const KEYS = Object.fromEntries(TOOLS.map(t => [t[2].toLowerCase(), t[0]]));
export function key(e) { // returns true when it was used
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range', k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey, pop = document.getElementById('pop');
  if (k === 'escape') { if (drag) return cancel(); if (!pop.hidden) return closePop(); if (typing) return document.activeElement.blur(); if (P.tool !== 'select') return setTool('select'); P.sel = []; P.node = null; return refresh(); } if (typing || !pop.hidden) return;
  if (k === ' ') { e.preventDefault(); if (P.tab === 'anim') { if (!e.repeat) hook.toggle(); } else keysDown[' '] = true; return; } if (busy()) return;
  if (ctrl) { const f = { z: e.shiftKey ? redo : undo, y: redo, c: act.copy, x: () => { act.copy(); act.remove(); }, d: act.twice, a: act.all, e: () => hook.export(), s: () => hook.save?.(), g: () => { } }[k]; if (f) { e.preventDefault(); if (/[cxda]/.test(k)) hook.stop(); f(); } return; }
  if (e.altKey) return; hook.stop(k); if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (!(P.tool === 'nodes' && P.node && dropDot())) act.remove(); return; }
  const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (a) { if (P.sel.length) { e.preventDefault(); const m = e.shiftKey ? 8 : 1; act.nudge(a[0] * m, a[1] * m); } return; }
  if (k === '0') fit(); else if (k === 'm') hook.mirrorB.click(); else if (k === 'g') hook.gridB.click(); else if (k === 'i') hook.import(); else if (k === 'x') { [P.color, P.line] = [P.line, P.color]; need('props'); } else if (k === '[' || k === ']') { const w = P.tool === 'line' || P.tool === 'shape' ? 'lw' : 'size'; P[w] = clamp(P[w] + (k === ']' ? 1 : -1), 1, 8); need('opts', 'over'); } else if (k === ',' || k === '.') hook.step(k === '.' ? 1 : -1); else if (KEYS[k]) setTool(KEYS[k]);
}
export const keyUp = e => { delete keysDown[e.key]; };
export const freshLook = () => { checkOf = ''; refresh(); };
export const forgetPicture = () => { scr = null; last = null; };
