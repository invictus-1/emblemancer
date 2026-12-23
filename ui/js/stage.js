// The drawing area: view, mouse, every tool, and the handles drawn on top.
import * as M from './model.js';
import { S, geo, mat, on, emit, toast, selected, byId, frame, touch, commit } from './model.js';
import * as G from './geom.js';
import { SHAPES } from './shapes.js';
import { log } from './log.js';
import { drawObj, STILL, spec, ink, reach, forget } from './render.js';
import { drawParts, hush, special } from './parts.js';
import { ALL } from './bestiary.js';
import * as Mir from './mirror.js';
import { lattice, nearestCell, cells } from './grid.js';
import { set, sound, discover } from './settings.js';
const { ap, inv, trs, xf, dist, clamp, rad, deg, normDeg } = G;

let art, ui, ax, ux, W = 0, H = 0, D = 1, dirty = true, uiDirty = true, live = null, plan = null, C = {}, drag = null, hot = null, lastMove = null, hover = null, guides = [], space = false, bursts = [], t0 = performance.now();
export const redraw = () => { dirty = uiDirty = true; wake(); };
export const redrawUI = () => { uiDirty = true; wake(); };
// While the Animation tab is open, film.js decides what is drawn and what the mouse does.
let film = null; export const setFilm = f => { film = f; drag = hover = hot = null; guides = []; stopFx(); redraw(); };
let awake = false; const wake = () => { if (!awake) { awake = true; requestAnimationFrame(tick); } };

// ---------- view ----------
export const toWorld = e => { const b = ui.getBoundingClientRect(); return [(e.clientX - b.left - S.view.x) / S.view.z, (e.clientY - b.top - S.view.y) / S.view.z]; };
const scr = p => [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y];
const px = n => n / S.view.z;
export function fitPage() { const p = 40, z = Math.min((W - p * 2) / S.doc.w, (H - p * 2) / S.doc.h); S.view = { z, x: (W - S.doc.w * z) / 2, y: (H - S.doc.h * z) / 2 }; emit('zoom'); redraw(); }
export function zoomBy(f, cx = W / 2, cy = H / 2) { gesture(); const z = clamp(S.view.z * f, .03, 60), k = z / S.view.z; S.view = { z, x: cx - (cx - S.view.x) * k, y: cy - (cy - S.view.y) * k }; emit('zoom'); redraw(); }
export function zoomTo(z) { zoomBy(z / S.view.z); }
export const viewCentre = () => [(W / 2 - S.view.x) / S.view.z, (H / 2 - S.view.y) / S.view.z];
export function readTheme() { const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim(); C = { acc: v('--acc'), accInk: v('--acc-ink'), bg: v('--stage'), ink: v('--ink'), dim: v('--dim'), panel: v('--panel'), bad: v('--bad'), c1: v('--check1'), c2: v('--check2'), line: v('--line') }; checker = null; cursors.clear(); plan = null; redraw(); }

// ---------- drawing ----------
let checker = null;
function checks(ctx) { if (!checker) { const c = new OffscreenCanvas(20, 20), x = c.getContext('2d'); x.fillStyle = C.c1; x.fillRect(0, 0, 20, 20); x.fillStyle = C.c2; x.fillRect(0, 0, 10, 10); x.fillRect(10, 10, 10, 10); checker = c; } return ctx.createPattern(checker, 'repeat'); }
const moving = () => set.motion && S.doc.objs.some(o => o.parts.on && !o.hide);
const V = ctx => ctx.setTransform(S.view.z * D, 0, 0, S.view.z * D, S.view.x * D, S.view.y * D);
function page(ctx) { ctx.setTransform(D, 0, 0, D, 0, 0); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); const [x, y] = scr([0, 0]); ctx.fillStyle = S.doc.bg || checks(ctx); ctx.fillRect(x, y, S.doc.w * S.view.z, S.doc.h * S.view.z); }
function veil(ctx) { // fade anything outside the page
  const [x, y] = scr([0, 0]), w = S.doc.w * S.view.z, h = S.doc.h * S.view.z; ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalAlpha = .72; ctx.fillStyle = C.bg; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(x, y, w, h); ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(x - .5, y - .5, w + 1, h + 1);
}
const luck = Math.floor(Math.random() * 1e6); let quiet = 0; export const calm = () => { quiet = (performance.now() - t0) / 1000 + STILL + 5; hush(quiet, luck); }; // call when an art is opened: no surprises for five seconds
const clock = now => set.motion ? (now - t0) / 1000 + STILL : STILL;
const safe = (x, o, z, t, max, parts) => { try { drawObj(x, o, z, t, max, parts); } catch (e) { console.error(e); } }; // one bad shape can never stop the rest from drawing
const meet = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
// Split the page into layers: still pictures, moving particles, and whatever is being dragged. Only the last two cost anything per frame.
function layersFor(t, held) {
  const z = S.view.z * D, out = [{ objs: [], page: true }], seen = { x0: -S.view.x / S.view.z, y0: -S.view.y / S.view.z, x1: (W - S.view.x) / S.view.z, y1: (H - S.view.y) / S.view.z };
  for (const o of S.doc.objs) {
    if (o.hide) continue; if (held?.has(o)) { out.push({ o }); continue; }
    const b = ink(o), fly = o.parts.on && set.motion ? { spec: spec(o), op: o.op / 100, box: reach(o) } : null; if (!meet(b, seen) && !(fly && meet(fly.box, seen))) continue; if (fly && o.parts.back) out.push(fly);
    let i = out.length - 1; while (out[i].spec && !meet(out[i].box, b)) i--; if (!out[i].objs) { out.push({ objs: [] }); i = out.length - 1; } out[i].objs.push(o); if (fly && !o.parts.back) out.push(fly);
  }
  for (const l of out) if (l.objs) {
    let x0 = 0, y0 = 0, x1 = art.width, y1 = art.height;
    if (!l.page) { const b = l.objs.map(ink), f = (k, v) => Math[k](...b.map(v)); x0 = clamp(Math.floor(f('min', q => q.x0) * z + S.view.x * D) - 1, 0, x1 - 1); y0 = clamp(Math.floor(f('min', q => q.y0) * z + S.view.y * D) - 1, 0, y1 - 1); x1 = clamp(Math.ceil(f('max', q => q.x1) * z + S.view.x * D) + 1, x0 + 1, x1); y1 = clamp(Math.ceil(f('max', q => q.y1) * z + S.view.y * D) + 1, y0 + 1, y1); }
    const c = new OffscreenCanvas(x1 - x0, y1 - y0), x = c.getContext('2d'); if (l.page) page(x); x.setTransform(z, 0, 0, z, S.view.x * D - x0, S.view.y * D - y0); for (const o of l.objs) safe(x, o, z, t, 1400, !set.motion); Object.assign(l, { c, x: x0, y: y0, objs: null });
  }
  return out;
}
// Slow PC: while zooming or sliding the page, move a picture of it and sharpen it when the mouse rests.
let snap = null, slow = 0, rest = 0, lastArt = 0;
function gesture() { rest = performance.now() + 140; if (slow > 3 && !snap && !live && art.width) { const c = new OffscreenCanvas(art.width, art.height); c.getContext('2d').drawImage(art, 0, 0); snap = { c, v: { ...S.view } }; } }
function drawArt(now) {
  const z = S.view.z * D, t = clock(now), objs = S.doc.objs;
  if (snap && now < rest) { const k = S.view.z / snap.v.z; page(ax); ax.setTransform(k, 0, 0, k, (S.view.x - snap.v.x * k) * D, (S.view.y - snap.v.y * k) * D); ax.drawImage(snap.c, 0, 0); veil(ax); setTimeout(redraw, 150); return; } snap = null;
  if (live) {
    const tw = new Set(objs.filter(o => live.has(o.id) && o.tw).map(o => o.tw)), held = new Set(objs.filter(o => live.has(o.id) || tw.has(o.tw))), fs = new Set([...held].map(o => o.fs).filter(Boolean)); if (fs.size) objs.forEach(o => { if (fs.has(o.fs)) held.add(o); }); const key = `${S.view.x},${S.view.y},${S.view.z},${W},${H},${S.doc.bg},${objs.length},${[...held].map(o => objs.indexOf(o))}`;
    if (plan?.key !== key) plan = { key, l: layersFor(t, held) };
    for (const l of plan.l) if (l.c) { ax.setTransform(1, 0, 0, 1, 0, 0); ax.drawImage(l.c, l.x, l.y); } else { V(ax); if (l.o) safe(ax, l.o, z, t, 500, true); else drawParts(ax, l.spec, t, l.op); }
    return veil(ax);
  }
  page(ax); V(ax); if (film) film.paint(ax, z); else for (const o of objs) safe(ax, o, z, t); veil(ax);
}

// ---------- particles on another processor core, so the app itself stays free ----------
let fx = null, fxOn = false, fxWait = 0, fxId = 0, changed = 0;
function startFx() {
  fxId++; fxWait = 1; const l = layersFor(clock(performance.now()), null); if (l.filter(q => q.c).length > 12) return; // too many layers to be worth it
  const [x, y] = scr([0, 0]), bmps = [], items = l.map(q => { if (!q.c) return { spec: q.spec, op: q.op }; const bmp = q.c.transferToImageBitmap(); bmps.push(bmp); return { bmp, x: q.x, y: q.y }; });
  fx.w.postMessage({ play: { id: fxId, items, D, view: S.view, w: art.width, h: art.height, quiet, luck, t0: performance.timeOrigin + t0 - STILL * 1000, min: set.fast ? 2 : 1, veil: { W, H, x, y, w: S.doc.w * S.view.z, h: S.doc.h * S.view.z, bg: C.bg, line: C.line } } }, bmps);
}
export function playFilm(q) { // the helper plays the whole animation by itself. q: { r, from, dir, speed, began }
  if (!fx) return false; fxId++; fxWait = 1; const c = new OffscreenCanvas(art.width, art.height); page(c.getContext('2d')); const bg = c.transferToImageBitmap(), [x, y] = scr([0, 0]);
  fx.w.postMessage({ film: { ...q, id: fxId, bg, D, view: S.view, w: art.width, h: art.height, min: set.fast ? 2 : 1, veil: { W, H, x, y, w: S.doc.w * S.view.z, h: S.doc.h * S.view.z, bg: C.bg, line: C.line } } }, [bg]); return true;
}
export const stopFilm = () => stopFx(), filmFrame = now => { if (!fxOn && film) drawArt(now); }; // until the helper has its first picture, the page draws it
function stopFx() { if (!fx || (!fxOn && !fxWait)) return; fx.w.postMessage({ stop: 1 }); fx.c.style.zIndex = 0; fxOn = false; fxWait = 0; fxId++; }
function initFx() {
  try {
    const c = document.getElementById('fx'), w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = e => { log('ERROR particle helper stopped:', e.message || 'could not start'); stopFx(); fx = null; redraw(); };
    w.onmessage = ({ data: m }) => { if (m.ready) { fx = { w, c }; wake(); } else if (m.lost) { stopFx(); redraw(); } else if (m.shown === fxId && fxWait && !dirty) { fxOn = true; c.style.zIndex = 2; } };
    const o = c.transferControlToOffscreen(); w.postMessage({ canvas: o }, [o]);
  } catch { fx = null; } // then the page itself draws them
}
function tick(now) {
  awake = false; if (!S.doc || !W) return; if (film) { if (dirty) { stopFx(); drawArt(now); lastArt = now; film.again(); } dirty = false; if (uiDirty) { uiDirty = false; drawUI(now); } return; } const anim = moving() && !document.hidden && !document.body.classList.contains('home');
  if (dirty) changed = now; if (dirty || !anim) stopFx();
  if (dirty || (anim && !fxOn && (!set.fast || now - lastArt > 30))) { const a = performance.now(); drawArt(now); const b = performance.now() - a, d = now - lastArt; slow = clamp(slow + (b > 12 || (d > 34 && d < 400) ? 1 : -1), 0, 12); lastArt = now; dirty = false; }
  if (anim && fx && !fxWait && !live && !drag && now - changed > 260) startFx();
  const warm = hot && now - hot.t < 140; if (uiDirty || bursts.length || warm) { uiDirty = false; drawUI(now); }
  if ((anim && !fxOn) || bursts.length || warm) wake();
}
const goLive = objs => { live = new Set(objs.map(o => o.id)); plan = null; }, endLive = () => { live = null; plan = null; };

// ---------- handles ----------
const cursors = new Map();
function arrowCursor(a) { const k = Math.round(((a % 180) + 180) % 180 / 5) * 5; if (!cursors.has(k)) cursors.set(k, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><g transform="rotate(${k} 16 16)"><path d="M3 16l7-7v4.500h12v-4.500l7 7-7 7v-4.500H10v4.500z" fill="#fff" stroke="#000" stroke-width="1.500"/></g></svg>`)}") 16 16, move`); return cursors.get(k); }
const HS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
function handles(f) { // screen positions, all turned with the object
  const R = trs(0, 0, f.r), c = scr(f.c), pad = 12, hw = f.w * S.view.z / 2 + pad, hh = f.h * S.view.z / 2 + pad, at = (x, y) => { const v = ap(R, [x, y]); return [c[0] + v[0], c[1] + v[1]]; }, out = [];
  for (const [x, y] of HS) { if ((!x || !y) && (!f.sides || (x ? hh : hw) < 30)) continue; out.push({ x, y, p: at(x * hw, y * hh), a: f.r + (x && y ? deg(Math.atan2(y * Math.max(f.h, 1), x * Math.max(f.w, 1))) : x ? 0 : 90) }); }
  return { list: out, rot: at(0, -hh - 34), stem: at(0, -hh), box: [at(-hw, -hh), at(hw, -hh), at(hw, hh), at(-hw, hh)], c, below: at(0, -hh - 62) };
}
const line = (p, close) => { ux.beginPath(); p.forEach((q, i) => i ? ux.lineTo(q[0], q[1]) : ux.moveTo(q[0], q[1])); if (close) ux.closePath(); };
const dot = (p, r, fill, stroke, w = 2) => { ux.beginPath(); ux.arc(p[0], p[1], r, 0, G.TAU); if (fill) { ux.fillStyle = fill; ux.fill(); } if (stroke) { ux.strokeStyle = stroke; ux.lineWidth = w; ux.stroke(); } };
function badge(p, text, color = C.acc, ink = C.accInk) { ux.font = '600 14px Lexend, sans-serif'; const w = ux.measureText(text).width + 18, x = clamp(p[0] - w / 2, 4, W - w - 4), y = clamp(p[1] - 13, 4, H - 30); ux.fillStyle = color; ux.beginPath(); ux.roundRect(x, y, w, 26, 7); ux.fill(); ux.fillStyle = ink; ux.textAlign = 'left'; ux.textBaseline = 'middle'; ux.fillText(text, x + 9, y + 14); }
function trace(o, color, w = 2, all = false) { ux.save(); ux.translate(S.view.x, S.view.y); ux.scale(S.view.z, S.view.z); ux.transform(...mat(o)); ux.strokeStyle = color; ux.lineWidth = w / S.view.z; ux.stroke((all ? geo(o) : M.seen(o)).path); ux.restore(); }
const heat = p => hot && Math.abs(hot.p[0] - p[0]) + Math.abs(hot.p[1] - p[1]) < 1.5 ? (set.motion ? clamp((performance.now() - hot.t) / 110, 0, 1) : 1) : 0; // 0..1 while the mouse is on this dot
function knobDot(p, r, fill, stroke) { const k = heat(p); if (k) { for (const [e, a] of [[2.3, .13], [1.9, .18], [1.5, .25]]) { ux.globalAlpha = a * k; dot(p, r * (1 + (e - 1) * k) + 4 * k, e > 2 ? C.ink : C.acc); } ux.globalAlpha = 1; } dot(p, r * (1 + .4 * k), fill, k > .3 ? C.ink : stroke, k > .3 ? 2.5 : 2); } // grows and glows under the mouse
function arrowKnob(h) { knobDot(h.p, 11, C.panel, C.acc); ux.save(); ux.translate(...h.p); ux.rotate(rad(h.a)); ux.fillStyle = C.acc; ux.fill(knob); ux.restore(); }
const knob = new Path2D('M-8 0L-3 -4.500V-1.300H3V-4.500L8 0L3 4.500V1.300H-3V4.500Z'), turnIcon = new Path2D('M-5 2.500A5.500 5.500 0 1 1 1.500 5.300M-5 2.500L-8 -1M-5 2.500L-1.200 .5');
const degText = d => `${Math.round(normDeg(d) * 10) / 10}°`;

function drawUI(now) {
  ux.setTransform(D, 0, 0, D, 0, 0); ux.clearRect(0, 0, W, H); ux.lineJoin = 'round'; ux.setLineDash([]);
  if (film) { film.ui({ ux, scr, line, dot, knobDot, badge, handles, arrowKnob, turnIcon, C, W, H, guides }); if (drag?.draw) drag.draw(); return; } const s = selected(); drawGrid();
  for (const g of guides) { ux.strokeStyle = C.acc; ux.lineWidth = 1; const a = scr(g[0]), b = scr(g[1]); line([a, b]); ux.setLineDash([5, 4]); ux.stroke(); ux.setLineDash([]); }
  if (Mir.mode()) { // the mirror line, and the twins of what is selected
    const c = scr(Mir.middle()); ux.globalAlpha = .55; ux.strokeStyle = C.acc; ux.lineWidth = 1.5; ux.setLineDash([10, 7]); if (Mir.mode() & 1) { line([[c[0], 0], [c[0], H]]); ux.stroke(); } if (Mir.mode() & 2) { line([[0, c[1]], [W, c[1]]]); ux.stroke(); } if (Mir.mode() > 3) { const k = Mir.mode() === 4 ? -1 : 1, L = W + H; line([[c[0] - L, c[1] - L * k], [c[0] + L, c[1] + L * k]]); ux.stroke(); } ux.setLineDash([]); for (const o of s) for (const t of Mir.twins(o)) if (!S.sel.includes(t.id)) trace(t, C.acc, 1.5); ux.globalAlpha = 1;
  }
  if (drag?.draw) drag.draw(); if (drag?.pin) { const p = scr(drag.pin); dot(p, 11, null, C.ink, 2); dot(p, 5, C.acc, C.accInk); } if (drag?.fit) trace(drag.fit, C.ink, 2); if (drag?.tip && s.length) { const h = handles(frame(s)); badge([h.c[0], Math.max(...h.box.map(p => p[1])) + 34], drag.tip, C.ink, C.bg); }
  for (const [a, b] of drag?.rules || []) { const p = scr(a), q = scr(b); line([p, q]); ux.strokeStyle = C.ink; ux.lineWidth = 1.5; ux.setLineDash([4, 4]); ux.stroke(); ux.setLineDash([]); badge([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 22], `${degText(deg(Math.atan2(a[1] - b[1], b[0] - a[0])))}  ·  ${Math.round(dist(a, b))}`, C.panel, C.ink); }
  if (S.tool === 'select' && s.length) {
    const f = frame(s), h = handles(f); ux.strokeStyle = C.acc; ux.lineWidth = 1.5; line(h.box, true); ux.stroke(); if (s.length > 1) s.forEach(o => trace(o, C.acc, 1));
    if (!s.every(o => o.lock)) { if (!drag || drag.knobs) { line([h.stem, h.rot]); ux.strokeStyle = C.acc; ux.stroke(); h.list.forEach(arrowKnob); knobDot(h.rot, 12, C.acc); ux.strokeStyle = C.accInk; ux.lineWidth = 2; ux.save(); ux.translate(...h.rot); ux.stroke(turnIcon); ux.restore(); } badge(h.below, degText(f.r)); }
  } else if (S.tool === 'nodes' || S.tool === 'line') { if (s.length === 1 && (S.tool === 'nodes' || s[0].k === 'line') && !drag?.fresh) drawNodes(s[0]); }
  else if (S.tool === 'pull') drawPulls(s[0]);
  else if (S.tool === 'spawn') drawSpawns(s[0]);
  else s.forEach(o => trace(o, drag?.red ? C.bad : C.acc));
  if (!drag && hover) {
    if (hover.o && S.tool === 'cut') ghost(() => trace(hover.o, C.bad, 2.5)); else if (hover.o && !S.sel.includes(hover.o.id) && S.tool !== 'shape') trace(hover.o, C.acc, 1.5);
    if (hover.edge) drawEdge(hover.edge); if (hover.ring) { dot(scr(hover.ring), hover.r, null, '#000', 3); dot(scr(hover.ring), hover.r, null, hover.color || '#fff', 1.5); }
  }
  for (const b of bursts) { const a = (now - b.t) / 520; if (a > 1) continue; for (const q of b.q) { const r = q.v * (1 - (1 - a) ** 3); ux.globalAlpha = 1 - a; dot([b.x + Math.cos(q.a) * r, b.y + Math.sin(q.a) * r], q.s * (1 - a), q.c); } } ux.globalAlpha = 1; bursts = bursts.filter(b => now - b.t < 520);
}
export const burst = o => { if (o) pop(...scr(frame([o]).c)); };
export function middle() { const s = selected().filter(o => !o.hide), c = scr(s.length ? frame(s).c : [S.doc.w / 2, S.doc.h / 2]), b = ui.getBoundingClientRect(); return [b.left + clamp(c[0], 60, Math.max(60, W - 60)), b.top + clamp(c[1], 60, Math.max(60, H - 60))]; } // where a summoned one appears
function pop(x, y) { if (!set.motion) return; bursts.push({ x, y, t: performance.now(), q: Array.from({ length: 26 }, (_, i) => ({ a: i / 26 * G.TAU + Math.random() * .2, v: 60 + Math.random() * 110, s: 3 + Math.random() * 5, c: i % 3 ? C.acc : C.ink })) }); redrawUI(); }
const ghost = f => { f(); for (const b of Mir.flips()) { ux.save(); ux.transform(...G.flipMat(b, scr(Mir.middle()))); f(); ux.restore(); } }; // also draws the mirrored side
function drawEdge(e) { if (e.seg) { line(e.seg.map(scr)); ux.strokeStyle = C.acc; ux.lineWidth = 6; ux.lineCap = 'round'; ux.stroke(); } dot(scr(e.p), 7, C.acc, C.accInk); }

// ---------- the grid: copies of the selected shape, side by side. Only on screen, and gone as soon as the shape is not selected any more ----------
const who = s => s.map(o => o.id).sort().join(), spotOf = s => s.length === 1 ? [s[0].x, s[0].y] : frame(s).c, turnOf = s => s.length === 1 ? s[0].r : frame(s).r;
export function toggleGrid() { const s = selected(); S.grid = S.grid || !s.length ? null : { ids: who(s) }; emit('ui'); redrawUI(); }
function cage() { // S.grid, worked out again when the shape has changed. Moving the shape does not move the grid
  const g = S.grid, s = selected(); if (!g || !s.length) return null; const one = s.length === 1, a = spotOf(s), r = turnOf(s), key = s.map(o => geo(o).v + (one ? '' : `,${Math.round((o.x - a[0]) * 4)},${Math.round((o.y - a[1]) * 4)}`)).join() + '|' + Math.round((G.normDeg(r) % 180) * 10) % 1800;
  if (g.key !== key) {
    const I = trs(0, 0, -r), ps = s.map(o => one ? null : G.mul(I, G.mul([1, 0, 0, 1, -a[0], -a[1]], mat(o)))), lists = s.flatMap((o, i) => geo(o).polys.filter(P => P.pts.length > 1).map(P => P.pts.map(p => ps[i] ? ap(ps[i], p) : [p[0], p[1]])));
    const L = lists.length ? lattice(lists) : null; if (!L || !isFinite(L.size) || L.size < 1) return null; if (!one) L.turned = null; const shape = new Path2D(); s.forEach((o, i) => shape.addPath(geo(o).path, new DOMMatrix(ps[i] || [1, 0, 0, 1, 0, 0])));
    Object.assign(g, { key, L, org: a, r, shape, dots: lists.reduce((n, l) => n + l.length, 0), box: null });
  } return g;
}
function drawGrid() {
  const g = cage(); if (!g) return; const B = trs(g.org[0], g.org[1], g.r), box = `${S.doc.w},${S.doc.h}`;
  if (g.box !== box) { // one drawing for the whole page, made again only when something changed
    g.box = box; const I = inv(B), c = [[0, 0], [S.doc.w, 0], [S.doc.w, S.doc.h], [0, S.doc.h]].map(p => ap(I, p)), m = Math.sqrt(g.L.size) * 2, x = c.map(p => p[0]), y = c.map(p => p[1]); g.path = new Path2D();
    for (const q of cells(g.L, { x0: Math.min(...x) - m, y0: Math.min(...y) - m, x1: Math.max(...x) + m, y1: Math.max(...y) + m }, clamp(Math.floor(60000 / g.dots), 40, 900))) g.path.addPath(g.shape, new DOMMatrix(q.turned ? [-1, 0, 0, -1, ...q.p] : [1, 0, 0, 1, ...q.p]));
  }
  const a = scr([0, 0]); ux.save(); ux.beginPath(); ux.rect(a[0], a[1], S.doc.w * S.view.z, S.doc.h * S.view.z); ux.clip(); ux.translate(S.view.x, S.view.y); ux.scale(S.view.z, S.view.z); ux.transform(...B); ux.globalAlpha = .5; ux.strokeStyle = C.acc; ux.lineWidth = 1.2 / S.view.z; ux.stroke(g.path); ux.restore();
}
const onGrid = (g, p) => { const c = nearestCell(g.L, ap(trs(0, 0, -g.r), [p[0] - g.org[0], p[1] - g.org[1]])), q = ap(trs(0, 0, g.r), c.p); return { p: [q[0] + g.org[0], q[1] + g.org[1]], r: g.r + (c.turned ? 180 : 0) }; };
M.hook.next = () => { // Copy: the closest place on the grid where nothing of this kind stands yet
  const g = cage(), s = selected(); if (!g) return null; const a = spotOf(s), I = trs(0, 0, -g.r), at = ap(I, [a[0] - g.org[0], a[1] - g.org[1]]), m = Math.sqrt(g.L.size), R = m * 14, taken = S.doc.objs.map(o => [o.x, o.y]), b = s.map(M.worldBox), far = [Math.min(...b.map(q => q.x0)) - a[0], Math.min(...b.map(q => q.y0)) - a[1], Math.max(...b.map(q => q.x1)) - a[0], Math.max(...b.map(q => q.y1)) - a[1]], e = m * .02; let best = null, bd = Infinity;
  for (const c of cells(g.L, { x0: at[0] - R, y0: at[1] - R, x1: at[0] + R, y1: at[1] + R }, 900)) { const q = ap(trs(0, 0, g.r), c.p), p = [q[0] + g.org[0], q[1] + g.org[1]]; if (p[0] < 0 || p[1] < 0 || p[0] > S.doc.w || p[1] > S.doc.h || dist(p, a) < m * .1 || taken.some(t => dist(t, p) < m * .1)) continue; const d = dist(p, a) - (p[0] > a[0] + m * .1 ? m * .02 : 0) - (p[1] > a[1] - m * .1 ? m * .01 : 0) + (p[0] + far[0] < -e || p[1] + far[1] < -e || p[0] + far[2] > S.doc.w + e || p[1] + far[3] > S.doc.h + e ? m * 50 : 0); if (d < bd) { bd = d; best = { p, r: g.r + (c.turned ? 180 : 0) }; } }
  if (!best) return null; g.follow = true; return { pivot: a, d: normDeg(best.r - turnOf(s)), t: [best.p[0] - a[0], best.p[1] - a[1]] };
};
on('sel', () => { const g = S.grid; if (!g) return; const k = who(selected()); if (g.follow && k) { g.follow = false; g.ids = k; } if (k !== g.ids) { S.grid = null; emit('ui'); } });

// ---------- finding things ----------
const pen = new OffscreenCanvas(1, 1).getContext('2d');
export function hitObj(o, p) {
  if (o.hide || o.lock) return false; const g = M.seen(o), q = ap(inv(mat(o)), p), m = M.wide(o.stroke) / 2 + px(8); if (q[0] < g.b.x0 - m || q[0] > g.b.x1 + m || q[1] < g.b.y0 - m || q[1] > g.b.y1 + m) return false;
  if (!(o.k === 'line' && !o.closed) && o.fill.t !== 'none' && pen.isPointInPath(g.path, q[0], q[1], 'evenodd')) return true;
  pen.lineWidth = Math.max(M.wide(o.stroke), px(10)); return pen.isPointInStroke(g.path, q[0], q[1]);
}
const hit = p => { for (let i = S.doc.objs.length - 1; i >= 0; i--) if (hitObj(S.doc.objs[i], p)) return S.doc.objs[i]; return null; };
function hitNear(p, d = 18) { // an object under the mouse, or one whose edge is close
  const h = hit(p); if (h) return h; let best = null, bd = px(d);
  for (const o of S.doc.objs) { if (o.hide || o.lock) continue; const n = G.nearest(geo(o).polys, ap(inv(mat(o)), p)); if (n.d < bd) { bd = n.d; best = o; } } return best;
}
const openLine = o => (o.k === 'line' && !o.closed) || (o.k === 'path' && o.cs.length === 1 && !o.cs[0].c);
function edgeOf(o, p, ends) { // closest place on an object's edge, in page coordinates, with the direction that points outwards. ends: how close counts as the end of a line
  const g = geo(o), m = mat(o), q = ap(inv(m), p), turn = trs(0, 0, o.r);
  if (ends && openLine(o)) { const P = g.polys[0].pts, L = P.length - 1, a = dist(P[0], q) <= dist(P[L], q), e = a ? P[0] : P[L], f = a ? P[1] : P[L - 1], d = dist(e, q), l = dist(e, f) || 1, n = ap(turn, [(e[0] - f[0]) / l, (e[1] - f[1]) / l]); if (d < ends) return { o, d, end: a ? 1 : 2, p: ap(m, e), n, tan: [-n[1], n[0]], straight: false, seg: null, polys: [] }; }
  const n = G.nearest(g.polys, q); if (!n.P) return null;
  const sg = G.seg(g.cs[n.ci], n.si), st = G.straight(sg); let nx = n.ty, ny = -n.tx; const e = .4 + px(.5);
  if (n.P.c ? G.inside(g.polys, [n.x + nx * e, n.y + ny * e]) : (q[0] - n.x) * nx + (q[1] - n.y) * ny < 0) { nx = -nx; ny = -ny; }
  const a = ap(m, [sg[0], sg[1]]), b = ap(m, [sg[6], sg[7]]); return { o, d: n.d, p: ap(m, [n.x, n.y]), n: ap(turn, [nx, ny]), tan: ap(turn, [n.tx, n.ty]), in: n.P.c && G.inside(g.polys, q), closed: n.P.c, get polys() { return G.flatten(xf(g.cs, m)); }, straight: st, seg: st ? [a, b] : null, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len: dist(a, b) };
}
const own = o => new Set(M.hook.all([o]).map(q => q.id)), stick = (p, not) => S.line.stick ? cling(p, not) : S.magnet ? corner(p, not) : null; // own: never hold on to your own mirror half
function midline(p, o) { if (!o.tw) return null; const c = o.tc || Mir.middle(), m = Mir.mode(), q = [...p]; let hit = null; for (const i of [0, 1]) if (m & (i + 1) && Math.abs(p[i] - c[i]) < px(6)) { q[i] = c[i]; hit = q; } if (m > 3) { const l = Mir.toLine(p, m, c); if (dist(l, p) < px(6)) hit = l; } return hit; } // both halves meet exactly on the mirror line
function cling(p, not) { // pull a line end onto the nearest edge or corner
  let best = null, bd = px(12);
  for (const o of S.doc.objs) { if (o.hide || not?.has(o.id)) continue; const b = M.worldBox(o); if (p[0] < b.x0 - bd || p[0] > b.x1 + bd || p[1] < b.y0 - bd || p[1] > b.y1 + bd) continue; const m = mat(o), q = ap(inv(m), p); for (const c of geo(o).cs) for (const n of c.n) { const d = dist(n, q) * .7; if (d < bd) { bd = d; best = ap(m, n); } } if (bd > px(5) || !best) { const n = G.nearest(geo(o).polys, q); if (n.d < bd) { bd = n.d; best = ap(m, [n.x, n.y]); } } } return best;
}
// ---------- corners: the dots, tips and line ends that the magnet can hold on to. Spikes made with Pull count too ----------
const TIPS = new WeakMap(); // worked out once for every version of an outline
function tips(o, most = 240) { // sharp corners and line ends first, then the other dots
  const g = geo(o); let l = TIPS.get(g); if (!l) { const sharp = [], soft = []; for (const c of g.cs) c.n.forEach((n, i) => ((!c.c && (!i || i === c.n.length - 1)) || !M.isSmooth(n) ? sharp : soft).push([n[0], n[1]])); for (const u of o.pulls || []) sharp.unshift(u.t); TIPS.set(g, l = sharp.concat(soft)); } return l.length > most ? l.slice(0, most) : l;
}
const tipsAt = (o, most) => { const m = mat(o); return tips(o, most).map(p => ap(m, p)); };
function corner(p, not, range = 10) { // the closest corner of any other shape to this place
  let best = null, bd = px(range); for (const o of S.doc.objs) { if (o.hide || not?.has(o.id)) continue; const b = M.worldBox(o); if (p[0] < b.x0 - bd || p[0] > b.x1 + bd || p[1] < b.y0 - bd || p[1] > b.y1 + bd) continue; for (const q of tipsAt(o, 2000)) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } } } return best;
}
function cornersFor(s, ids) { // ready-made lists for a whole drag: the corners that move, and the ones that stand still, sorted from left to right
  const still = S.doc.objs.filter(o => !ids.has(o.id) && !o.hide && !o.ref), own = s.flatMap(o => tipsAt(o, Math.ceil(240 / s.length)).map(p => [p[0], p[1], o])), all = []; for (const o of still) for (const p of tipsAt(o)) { all.push([p[0], p[1], o]); if (all.length > 20000) break; }
  return { own, all: all.sort((a, b) => a[0] - b[0]), still, from: new Map(s.map(o => [o, [o.x, o.y]])) };
}
function grip(K, t, range) { // corner on corner
  let best = null, bd = px(range); const A = K.all; if (!A.length) return null;
  for (const p of K.own) { const x = p[0] + t[0], y = p[1] + t[1]; let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m][0] < x - bd) lo = m + 1; else hi = m; } for (; lo < A.length && A[lo][0] <= x + bd; lo++) { const q = A[lo], d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = { t: [q[0] - p[0], q[1] - p[1]], at: [q[0], q[1]] }; } } } return best;
}
function touchAt(K, t, range) { // a corner against an edge: a spike that touches a side, or a side that touches a spike
  let best = null, bd = px(range); const b = [Infinity, Infinity, -Infinity, -Infinity], own = K.own.length > 60 ? K.own.slice(0, 60) : K.own; for (const p of K.own) { b[0] = Math.min(b[0], p[0] + t[0]); b[1] = Math.min(b[1], p[1] + t[1]); b[2] = Math.max(b[2], p[0] + t[0]); b[3] = Math.max(b[3], p[1] + t[1]); }
  const hold = (o, shift, pts, k) => { const m = mat(o), I = inv(m), polys = geo(o).polys; for (const p of pts) { const n = G.nearest(polys, ap(I, [p[0] + shift[0], p[1] + shift[1]])); if (n.d < bd) { bd = n.d; const e = ap(m, [n.x, n.y]), v = [e[0] - p[0] - shift[0], e[1] - p[1] - shift[1]]; best = { t: [t[0] + v[0] * k, t[1] + v[1] * k], at: k > 0 ? e : p }; } } };
  let left = 8; for (const o of K.still) { const q = M.worldBox(o); if (q.x1 < b[0] - bd || q.x0 > b[2] + bd || q.y1 < b[1] - bd || q.y0 > b[3] + bd) continue; if (!left--) break; hold(o, t, own, 1); const his = tipsAt(o, 60); for (const a of new Set(own.map(p => p[2]))) hold(a, [a.x - K.from.get(a)[0] - t[0], a.y - K.from.get(a)[1] - t[1]], his, -1); } return best;
}
function magnet(f, t, range = 7) { // first corner on corner, then whichever is closer: lined up with other objects and the page, or a corner on an edge
  guides = []; drag.pin = null; drag.tip = ''; if (!S.magnet) return t; const K = drag.corners;
  const g = K && grip(K, t, range + 3); if (g) { drag.pin = g.at; drag.tip = 'Corner to corner'; return g.t; }
  const l = lineUp(f, t, range), r = K && touchAt(K, t, range - 1); if (r && !(guides.length && ([0, 1].some(i => Math.abs(r.t[1 - i] - t[1 - i]) < .01 && Math.abs(r.t[i] - l[i]) < .01) || dist(l, t) < dist(r.t, t)))) { guides = []; drag.pin = r.at; drag.tip = 'Touching'; return r.t; } return l;
}
function lineUp(f, t, range) {
  const R = rad(f.r), w = Math.abs(f.w * Math.cos(R)) + Math.abs(f.h * Math.sin(R)), h = Math.abs(f.w * Math.sin(R)) + Math.abs(f.h * Math.cos(R)), c = [f.c[0] + t[0], f.c[1] + t[1]];
  const near = [[], []]; const add = (b, k) => { near[0].push([b.x0, b], [(b.x0 + b.x1) / 2, b, k], [b.x1, b]); near[1].push([b.y0, b], [(b.y0 + b.y1) / 2, b, k], [b.y1, b]); }; add({ x0: 0, y0: 0, x1: S.doc.w, y1: S.doc.h }, 1); for (const b of drag.boxes) add(b);
  const out = [...t], flat = [null, null]; [w, h].forEach((sz, i) => { let bd = px(range), best = null; for (const [v, b, k] of near[i]) for (const e of [0, -sz / 2, sz / 2]) { const d = Math.abs(c[i] + e - v) - (k && !e ? px(2) : 0); if (d < bd) { bd = d; best = [v - e - c[i], v, b]; } } if (best) { flat[i] = Math.abs(best[0]); out[i] += best[0]; const b = best[2], oc = c[1 - i], lo = Math.min(i ? b.x0 : b.y0, oc - (i ? w : h) / 2), hi = Math.max(i ? b.x1 : b.y1, oc + (i ? w : h) / 2); const l = i ? [[lo, best[1]], [hi, best[1]]] : [[best[1], lo], [best[1], hi]]; l.axis = i; guides.push(l); } });
  [w, h].forEach((sz, i) => { // even gaps: the same space as between two neighbours, or right between them
    const lo = i ? 'y0' : 'x0', hi = i ? 'y1' : 'x1', l2 = i ? 'x0' : 'y0', h2 = i ? 'x1' : 'y1', o = c[1 - i] + out[1 - i] - t[1 - i], z = (i ? w : h) / 2, row = drag.boxes.filter(b => b[l2] < o + z && b[h2] > o - z).sort((a, b) => a[lo] - b[lo]); let bd = Math.min(px(range), flat[i] ?? Infinity), best = null; // only when it is closer than lining up
    for (let k = 0; k + 1 < row.length && k < 40; k++) { const A = row[k], B = row[k + 1], gap = B[lo] - A[hi]; if (gap < 1) continue; for (const [v, g1, g2] of [[B[hi] + gap + sz / 2, [A[hi], B[lo]], [B[hi], B[hi] + gap]], [A[lo] - gap - sz / 2, [A[lo] - gap, A[lo]], [A[hi], B[lo]]], ...(gap >= sz ? [[(A[hi] + B[lo]) / 2, [A[hi], (A[hi] + B[lo] - sz) / 2], [(A[hi] + B[lo] + sz) / 2, B[lo]]]] : [])]) { const d = Math.abs(c[i] - v); if (d < bd) { bd = d; best = [v - c[i], g1, g2]; } } }
    if (best) { guides = guides.filter(l => l.axis !== i); out[i] = t[i] + best[0]; drag.tip = 'Even gaps'; for (const [a, b] of best.slice(1)) if (b - a > .5) guides.push(i ? [[o, a], [o, b]] : [[a, o], [b, o]]); }
  });
  return out;
}
// While changing a size: the moving side jumps onto what it would touch, lines up with other shapes and the page, or becomes as wide or high as another shape.
// Everything is worked out in the turned selection's own directions, so it also works on tilted shapes.
function fitPlaces(f, ids) {
  const I = trs(0, 0, -f.r), at = q => ap(I, [q[0] - f.c[0], q[1] - f.c[1]]), page = [[0, 0], [S.doc.w, 0], [S.doc.w, S.doc.h], [0, S.doc.h]].map(at), out = [];
  const box = l => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of l) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } return b; };
  if (M.near90(f.r)) out.push({ b: box(page), polys: [], page: true });
  for (const o of S.doc.objs) { if (ids.has(o.id) || o.hide || o.ref) continue; const m = mat(o), polys = geo(o).polys.map(P => { const l = P.pts.map(p => at(ap(m, p))); return P.c && l.length ? [...l, l[0]] : l; }), q = frame([o]); out.push({ o, polys, b: box(polys.flat()), w: q.w, h: q.h, tips: tipsAt(o, 24).map(at), same: M.near90(o.r - f.r), side: Math.round((o.r - f.r) / 90) % 2 !== 0 }); } return out;
}
function fitTo(places, i, dir, v, half, mid, size, range) { // i: 0 = sideways, 1 = up and down. v: where the moving side is now, seen along dir. mid: how far along that side the handle sits
  let bd = range, best = null; const j = 1 - i, T = (u, text, o, bias = 0) => { const d = Math.abs(u * dir - v) + bias; if (u * dir > 2 - half.grow && d < bd) { bd = d; best = { v: u * dir, text, o }; } };
  for (const p of places) {
    if (p.page) { T(p.b[i], 'Page edge'); T(p.b[i + 2], 'Page edge'); T((p.b[i] + p.b[i + 2]) / 2, 'Page middle'); continue; } if (p.b[i] * dir > v + range * 9 && p.b[i + 2] * dir > v + range * 9 && !p.same) continue;
    let lo = Infinity, hi = -Infinity; for (const P of p.polys) for (let k = 0; k + 1 < P.length; k++) { const a = P[k], b = P[k + 1]; for (const L of [-half.side, half.side, mid]) if ((a[j] - L) * (b[j] - L) < 0) { const u = a[i] + (b[i] - a[i]) * (L - a[j]) / (b[j] - a[j]); if (L === mid) T(u, 'Touching', p.o, -range * .2); else { lo = Math.min(lo, u); hi = Math.max(hi, u); } } if (Math.abs(a[j]) < half.side) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } }
    if (lo < Infinity) { T(lo, 'Touching', p.o, -range * .1); T(hi, 'Touching', p.o, -range * .1); } T(p.b[i], 'Lined up', p.o); T(p.b[i + 2], 'Lined up', p.o); T((p.b[i] + p.b[i + 2]) / 2, 'Lined up', p.o, range * .3); for (const c of p.tips) T(c[i], 'Lined up with a corner', p.o, range * .35);
    if (p.same) { const z = (p.side ? !i : i) ? p.h : p.w, u = size(z); if (u != null) T(u * dir, i ? 'Same height' : 'Same width', p.o, range * .15); }
  }
  return best;
}

// ---------- select tool ----------
// Ctrl = neat: straight directions, even steps, same proportions. Shift or Space = both sides at once. Alt = stretch freely.
const ctrl = e => e.ctrlKey || e.metaKey, step = (v, n) => Math.round(v / n) * n, TEN = 10;
const angled = (a, q, d = 15, n = TEN) => { const t = rad(step(deg(Math.atan2(q[1] - a[1], q[0] - a[0])), d)), l = n ? Math.max(n, step(dist(a, q), n)) : dist(a, q); return [a[0] + Math.cos(t) * l, a[1] + Math.sin(t) * l]; };
const knobAt = (m, f) => { const h = handles(f); if (dist(m, h.rot) < 17) return { turn: true, p: h.rot }; let best = null, bd = 16; for (const k of h.list) { const d = dist(m, k.p); if (d < bd) { bd = d; best = k; } } return best; };
const solo = s => Mir.mode() && s.length === 1 && !!(s[0].tw || Mir.centred(s[0])); // with the mirror on, this shape may split in two or join back
function selectDown(p, e) {
  const m = [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y], s = selected();
  if (s.length && !s.every(o => o.lock)) {
    const f = frame(s), k = knobAt(m, f); if (k?.turn) return rotateDrag(p, s, f); if (k) return resizeDrag(p, s, f, k);
  }
  const top = hit(p), on = s.find(o => hitObj(o, p)), inFrame = !top && s.length && (() => { const f = frame(s), q = ap(trs(0, 0, -f.r), [p[0] - f.c[0], p[1] - f.c[1]]); return Math.abs(q[0]) < f.w / 2 && Math.abs(q[1]) < f.h / 2; })();
  if (e.shiftKey && top) { M.select([top.id], true); return null; }
  if (!on && top) { M.select([top.id]); sound('pick'); }
  if (on || top || (inFrame && !s.every(o => o.lock))) return moveDrag(p, on ? top : null, inFrame);
  return boxDrag(p, e);
}
function moveDrag(p, click, inFrame) {
  const s = selected(), snap = M.snapshot(s), f = frame(s), ids = new Set(M.hook.all(s).map(o => o.id)); let go = false;
  let K = null; const g = cage(), a0 = spotOf(s), r0 = turnOf(s); return { settle: solo(s), boxes: S.doc.objs.filter(o => !ids.has(o.id) && !o.hide).map(M.worldBox), get corners() { return K ||= cornersFor(s, ids); },
    move(q, e) { let t = [q[0] - p[0], q[1] - p[1]]; if (!go && Math.hypot(...t) < px(3)) return; if (!go) { go = true; if (S.magnet) this.corners; goLive(s); } if (e.shiftKey) t = Math.abs(t[0]) > Math.abs(t[1]) ? [t[0], 0] : [0, t[1]];
      if (g && S.magnet) { const c = onGrid(g, [a0[0] + t[0], a0[1] + t[1]]); guides = []; this.rules = this.pin = null; this.tip = 'On the grid'; M.transform(snap, { pivot: a0, d: normDeg(c.r - r0), t: [c.p[0] - a0[0], c.p[1] - a0[1]] }); dirty = true; emit('num'); return; }
      if (ctrl(e)) { // straight or diagonal only, in steps of 10, with a stronger magnet
        const a = Math.abs(step(deg(Math.atan2(t[1], t[0])), 45)), i = a % 180 === 0 ? 0 : a === 90 ? 1 : -1; if (i < 0) { const n = step(Math.max(Math.abs(t[0]), Math.abs(t[1])), TEN); t = [Math.sign(t[0]) * n, Math.sign(t[1]) * n]; guides = []; } else { const l = [0, 0]; l[i] = t[i]; const m = magnet(f, l, 18)[i]; guides = guides.filter(g => g[0][i] === g[1][i]); t = [0, 0]; t[i] = m !== l[i] ? m : step(l[i], TEN); }
      } else t = magnet(f, t); if (ctrl(e)) { this.tip = ''; this.pin = null; } this.rules = ctrl(e) && (t[0] || t[1]) ? [[f.c, [f.c[0] + t[0], f.c[1] + t[1]]]] : null;
      M.transform(snap, { t }); dirty = true; emit('num'); },
    up() { if (go) commit(); else if (click && !S.sel.every(i => i === click.id)) M.select([click.id]); else if (inFrame) M.select([]); } };
}
function rotateDrag(p, s, f) {
  const snap = M.snapshot(s), a0 = Math.atan2(p[1] - f.c[1], p[0] - f.c[0]); goLive(s);
  return { knobs: true, cursor: 'grabbing', settle: solo(s), move(q, e) { let d = Math.round(f.r + deg(Math.atan2(q[1] - f.c[1], q[0] - f.c[0]) - a0)); const neat = e.shiftKey || ctrl(e), st = neat ? 15 : 45, n = Math.round(d / st) * st; if (neat || (S.magnet && Math.abs(d - n) <= 2)) d = n; M.transform(snap, { pivot: f.c, d: d - f.r }); dirty = true; emit('num'); }, up: commit };
}
function resizeDrag(p, s, f, h) {
  const snap = M.snapshot(s), I = trs(0, 0, -f.r), at = q => ap(I, [q[0] - f.c[0], q[1] - f.c[1]]), l0 = at(p), w = Math.max(f.w, .01), hh = Math.max(f.h, .01), off = [l0[0] - h.x * f.w / 2, l0[1] - h.y * f.h / 2], places = fitPlaces(f, new Set(M.hook.all(s).map(o => o.id))); // keep the grab point under the mouse
  const cen = s.length === 1 && Mir.centred(s[0]), dia = cen && Mir.mode() > 3, odd = !M.near90(f.r) || dia, square = dia && M.near90(f.r), side = Math.round(f.r / 90) % 2, mx = cen && (odd || Mir.mode() & (side ? 2 : 1)), my = cen && (odd || Mir.mode() & (side ? 1 : 2)); goLive(s); // on the mirror line both sides always grow together
  return { knobs: true, cursor: arrowCursor(h.a), settle: solo(s), move(q, e) {
    const l = at(q), both = space || e.shiftKey, bx = both || mx, by = both || my; let X = (l[0] - off[0]) * h.x, Y = (l[1] - off[1]) * h.y; const free = h.x && h.y && e.altKey && !ctrl(e) && f.sides, hit = [null, null]; this.tip = ''; this.fit = null; guides = [];
    const pull = (i, v) => { const d = i ? h.y : h.x, z = (i ? f.h : f.w) / 2, b = i ? by : bx, lat = (i ? f.w : f.h) / 2; return fitTo(places, i, d, v, { side: lat * .98, grow: b ? 0 : z }, (i ? h.x : h.y) * lat, w => b ? w / 2 : w - z, px(8)); };
    if (S.magnet && (!(h.x && h.y) || free)) { if (h.x && (hit[0] = pull(0, X))) X = hit[0].v; if (h.y && (hit[1] = pull(1, Y))) Y = hit[1].v; }
    const x = bx ? X * 2 : X + f.w / 2, y = by ? Y * 2 : Y + f.h / 2, lo = 4; let sx = 1, sy = 1;
    if (h.x && h.y) { if (free) { sx = Math.max(lo, x) / w; sy = Math.max(lo, y) / hh; } else sx = sy = Math.max(lo / Math.max(w, hh), (x * f.w + y * f.h) / (f.w * f.w + f.h * f.h || 1));
      if (S.magnet && !free) { let bd = px(8), k = 0; for (const i of [0, 1]) { const z = (i ? f.h : f.w) / 2, b = i ? by : bx, z2 = z * 2; if (z2 < 1) continue; const n = pull(i, b ? sx * z : sx * z2 - z); if (!n) continue; const d = Math.abs(n.v - (b ? sx * z : sx * z2 - z)), u = b ? n.v / z : (n.v + z) / z2; if (d < bd && u > 0) { bd = d; k = u; hit[0] = hit[1] = null; hit[i] = n; } } if (k) sx = sy = k; } }
    else { if (h.x) sx = Math.max(lo, x) / w; else sy = Math.max(lo, y) / hh; if (ctrl(e) || square) sx = sy = h.x ? sx : sy; }
    M.resize(snap, f, bx ? 0 : h.x, by ? 0 : h.y, sx, sy, set.scaleLines); dirty = true; emit('num');
    hit.forEach((n, i) => { if (!n) return; const d = i ? h.y : h.x, B = trs(f.c[0], f.c[1], f.r), L = Math.max(f.w, f.h) * .75 + px(40), P = u => ap(B, i ? [u, n.v * d] : [n.v * d, u]); guides.push([P(-L), P(L)]); this.fit = n.o; this.tip = n.text; });
  }, up: commit };
}
function boxDrag(p, e) {
  let q = p; const keep = e.shiftKey ? [...S.sel] : [];
  return { move(n) { q = n; }, draw() { const a = scr(p), b = scr(q); ux.strokeStyle = C.acc; ux.lineWidth = 1.5; ux.setLineDash([6, 4]); ux.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ux.setLineDash([]); },
    up() { const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); const ids = dist(p, q) < px(4) ? [] : S.doc.objs.filter(o => { if (o.hide || o.lock) return false; const b = M.worldBox(o); return b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0; }).map(o => o.id); M.select([...new Set([...keep, ...ids])]); } };
}

// ---------- shapes & text ----------
function shapeDown(p) {
  const d = SHAPES[S.shape], ar = d.ar || 1, at = p; let o = null; p = (S.magnet && corner(p)) || p; // at: where the mouse really went down
  const mk = (x, y, w, h) => { if (!o) { o = M.make(S.shape); M.add([o]); goLive([o]); } Object.assign(o, { x, y, w: Math.max(4, w), h: Math.max(4, h) }); touch(o); dirty = true; };
  return { settle: true, move(q, e) { const dx = q[0] - p[0], dy = q[1] - p[1]; if (!o && dist(q, at) < px(5)) return; let w = Math.abs(dx), h = Math.abs(dy); if (!e.altKey || ctrl(e)) { const k = Math.max(w / ar, h); w = k * ar; h = k; } if (space || e.shiftKey) { mk(p[0], p[1], w * 2, h * 2); emit('num'); return; } mk(p[0] + Math.sign(dx || 1) * w / 2, p[1] + Math.sign(dy || 1) * h / 2, w, h); emit('num'); },
    up() { if (!o) { const z = Math.min(S.doc.w, S.doc.h) * .35; mk(at[0], at[1], ar > 1 ? z * Math.min(ar, 1.8) : z * ar, ar > 1 ? z * Math.min(ar, 1.8) / ar : z); } emit('born', [o]); sound('place'); setTool('select'); commit(); } };
}
function textDown(p) { return { move() { }, up() { const k = Math.min(S.doc.w, S.doc.h) / 700, o = M.make('text', { x: p[0], y: p[1], p: { text: 'TEXT', font: set.font || 'cinzel', space: 4, bend: 0 }, sx: k, sy: k }); M.add([o]); emit('born', [o]); sound('place'); setTool('select'); commit(); emit('editText'); } }; }

// ---------- line & eraser ----------
const strokes = e => { const l = e.getCoalescedEvents?.(); return l?.length ? l : [e]; };
function lineDown(p, e) {
  const s = selected()[0]; if (s && S.sel.length === 1 && s.k === 'line') { const n = nodeDown(p, e, true); if (n) return n; }
  const a = stick(p) || p, L = S.line; let b = a, pts = [a], ang = 0; const free = L.style === 'free';
  return { fresh: true, move(q, ev) { if (free) { for (const c of strokes(ev)) pts.push(toWorld(c)); return; } b = ctrl(ev) ? angled(a, q) : ev.shiftKey ? angled(a, q, 15, 0) : stick(q) || q; ang = deg(Math.atan2(a[1] - b[1], b[0] - a[0])); },
    draw() { const P = (free ? pts : [a, b]).map(scr); ux.lineCap = 'round'; ux.strokeStyle = S.brush.fill.t === 'none' ? C.acc : S.brush.fill.a; ux.lineWidth = Math.max(1, L.w * S.view.z); ghost(() => { line(P); ux.stroke(); }); if (!free) badge([P[1][0], P[1][1] - 34], `${degText(ang)}  ·  ${Math.round(dist(a, b))} long`); },
    up() {
      const P = free ? G.thin(pts, px(2.5)) : [a, b]; if (P.length < 2 || (P.length < 3 && dist(P[0], P[P.length - 1]) < px(5))) { const o = hit(p); M.select(o ? [o.id] : []); return; }
      const closed = L.closed && (free || L.nodes > 2), o = M.make('line', { pts: P, curvy: free ? 80 : L.curvy, closed, stroke: { ...S.brush.stroke, on: true, w: L.w, color: S.brush.fill.t === 'none' ? S.brush.stroke.color : S.brush.fill.a } });
      if (!closed) o.fill.t = 'none'; M.recentre(o); if (!free) M.setNodes(o, L.nodes); M.add([o]); emit('born', [o]); commit(); sound('place');
    } };
}
function eraserDown(p) {
  const E = S.eraser, free = E.style === 'free', pts = [p]; let b = p;
  return { move(q, ev) { if (free) for (const c of strokes(ev)) pts.push(toWorld(c)); b = !free && ctrl(ev) ? angled(p, q) : !free && ev.shiftKey ? angled(p, q, 15, 0) : q; },
    draw() { ux.lineCap = E.tip === 'round' ? 'round' : 'butt'; ux.globalAlpha = .75; ux.strokeStyle = S.doc.bg || C.c1; ux.lineWidth = E.w * S.view.z; ghost(() => { line((free ? pts : [p, b]).map(scr)); ux.stroke(); }); ux.globalAlpha = 1; dot(scr(b), E.w * S.view.z / 2, null, C.bad); },
    up() {
      const P = free ? G.thin(pts, Math.max(px(1.5), E.w * .04)) : [p, b], tip = E.tip === 'round';
      const cs = P.length < 2 || dist(P[0], P[P.length - 1]) + P.length * .01 < .05 ? (tip ? [G.ellipse(p[0], p[1], E.w / 2)] : [G.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(v => [p[0] + v[0] * E.w / 2, p[1] + v[1] * E.w / 2]))]) : G.outline([G.smooth(P, false, free ? 1 : 0)], E.w, tip ? 'round' : 'butt', 'round');
      const s = selected().filter(o => !o.lock), n = M.erase(Mir.withFlips(cs), s.length ? s : S.doc.objs.filter(o => !o.lock && !o.hide)); if (n) { commit(); emit('sel'); sound('erase'); } else if (s.length) toast('Only the selected shape can be erased right now. Click "Erase everything" to erase other shapes too.');
    } };
}

// ---------- cut: a shape cuts whatever lies below it ----------
// Ctrl: neat places. In steps of 10, in line with the last cut, with even steps from cut to cut, or right in the middle of a shape.
let cuts = []; function neatCut(p) {
  const q = [step(p[0], TEN), step(p[1], TEN)], [a, b] = cuts, o = hit(p), lines = [[S.doc.w / 2, S.doc.h / 2]]; if (o) lines.push(frame([o]).c); if (a) lines.push(a); if (a && b) lines.push([2 * a[0] - b[0], 2 * a[1] - b[1]], [2 * b[0] - a[0], 2 * b[1] - a[1]]);
  for (const i of [0, 1]) { let bd = px(14); for (const l of lines) { const d = Math.abs(l[i] - p[i]); if (d < bd) { bd = d; q[i] = l[i]; } } } guides = a && dist(a, q) > 1 ? [[a, q]] : []; return q;
}
const cutSize = (v, neat) => neat ? Math.max(TEN, step(v, TEN)) : v;
let stamp = null; const stampAt = (p, neat) => { const K = { ...S.cut, size: cutSize(S.cut.size, neat) }, d = SHAPES[K.shape], a = d.ar || 1; if (stamp?.k !== K.shape) stamp = M.make(K.shape); const w = K.size * Math.sqrt(a), h = K.size / Math.sqrt(a); if (stamp.w !== w || stamp.h !== h) { stamp.w = w; stamp.h = h; touch(stamp); } stamp.x = p[0]; stamp.y = p[1]; return stamp; };
function cutDown(p, ev) {
  const K = S.cut, after = (s, miss) => { if (!M.cutWith(s, K)) { miss(); commit(); toast('Nothing lies below this shape, so nothing was cut.'); } else if (K.piece) setTool('select'); };
  if (K.from === 'page') { const o = hit(p); if (!o) { M.select([]); return null; } if (!S.sel.includes(o.id)) M.select([o.id]); const d = moveDrag(p); d.up = () => after(selected(), () => { }); d.red = true; return d; } // click: cut right there. Drag: cut where it is dropped
  let o = null; const ar = SHAPES[K.shape].ar || 1, mk = (x, y, w, h) => { if (!o) { o = M.make(K.shape); o.fill = { ...M.OFF.fill, t: 'solid', a: C.bad }; o.op = 60; o.stroke.on = false; M.add([o]); goLive([o]); } Object.assign(o, { x, y, w: Math.max(4, w), h: Math.max(4, h) }); touch(o); dirty = true; };
  const at = p; let neat = ctrl(ev || {});
  return { settle: true, move(q, e) { neat = ctrl(e); p = neat ? neatCut(at) : at; if (!neat) guides = []; const dx = q[0] - p[0], dy = q[1] - p[1]; if (!o && dist(q, at) < px(5)) return; let w = Math.abs(dx), h = Math.abs(dy), n = 1; if (!e.altKey || neat) { const k = Math.max(w / ar, h); w = k * ar; h = k; } if (space || e.shiftKey) n = 2; if (neat) { const k = cutSize(h * n, true) / (h * n || 1); w *= k; h *= k; } if (n === 2) mk(p[0], p[1], w * 2, h * 2); else mk(p[0] + Math.sign(dx || 1) * w / 2, p[1] + Math.sign(dy || 1) * h / 2, w, h); if (neat) this.tip = `${Math.round(o.w)} × ${Math.round(o.h)}`; else this.tip = ''; emit('num'); },
    up() { if (o) K.size = Math.round(Math.sqrt(o.w * o.h)); else { const s = stampAt(neat ? neatCut(at) : at, neat); mk(s.x, s.y, s.w, s.h); } cuts = [[o.x, o.y], ...cuts].slice(0, 2); guides = []; emit('born', [o]); after([o], () => { const l = M.hook.all([o]); S.doc.objs = S.doc.objs.filter(q => !l.includes(q)); S.sel = []; emit('sel'); }); emit('ui'); } };
}

// ---------- nodes ----------
const nodeList = o => o.k === 'line' ? o.pts.map((p, i) => ({ ci: 0, i, p })) : geo(o).cs.flatMap((c, ci) => c.n.map((n, i) => ({ ci, i, p: n })));
const REACH = 46; // the round handle that turns the curve of a dot: this far away from it, on the outside
function turner(o) { // where that handle is now, in the shape's own directions, and which way the edge runs at the dot
  const s = S.nodeSel; if (!s || o.k === 'line' || o.lock || o.k === 'text') return null; const c = geo(o).cs[s[0]], n = c?.n[s[1]]; if (!n) return null; const N = c.n.length, i = s[1];
  if (Mir.mode() && Mir.centred(o) && partners(o, s[0], i).some(q => q.self && q.b !== 3)) return null; // on the mirror line it has to stay straight
  const p = !c.c && !i ? null : c.n[(i + N - 1) % N], q = !c.c && i === N - 1 ? null : c.n[(i + 1) % N], far = (x, y) => Math.hypot(x - n[0], y - n[1]) > .01, u = far(n[2], n[3]) ? [n[2], n[3]] : null, v = far(n[4], n[5]) ? [n[4], n[5]] : null;
  const A = u || (v ? [2 * n[0] - v[0], 2 * n[1] - v[1]] : p || n), B = v || (u ? [2 * n[0] - u[0], 2 * n[1] - u[1]] : q || n), a = Math.atan2(B[1] - A[1], B[0] - A[0]); return { n, a, curved: !!(u || v), p: [n[0] + Math.sin(a) * px(REACH), n[1] - Math.cos(a) * px(REACH)] };
}
function turnDrag(o, p, cen) { // turns both curve handles of the chosen dot around it. A sharp corner becomes a curve first
  const [ci, i] = S.nodeSel, start = ap(inv(mat(o)), p); let go = false, was = null, a0 = 0, list = [];
  return { cursor: 'grabbing', move(q, e) {
    if (!go) { if (dist(p, q) < px(3)) return; const t = turner(o); go = true; if (!M.raw(o)) { freeShape(o); } S.nodeSel = [ci, i]; const n = o.cs[ci].n[i]; if (!t.curved) M.setCorner(o, ci, i, false); touch(o); was = { n: [...n], a: turner(o).a }; const s = M.raw(o) && ap(inv(mat(o)), p); a0 = Math.atan2(s[1] - n[1], s[0] - n[0]); if (cen) list = partners(o, ci, i); goLive([o]); }
    const n = o.cs[ci].n[i], l = ap(inv(mat(o)), q); let d = Math.atan2(l[1] - n[1], l[0] - n[0]) - a0; const all = deg(was.a + d) + o.r; if (ctrl(e)) d = rad(step(all, 15) - o.r) - was.a; const c = Math.cos(d), s = Math.sin(d);
    for (const k of [2, 4]) { const x = was.n[k] - n[0], y = was.n[k + 1] - n[1]; n[k] = n[0] + x * c - y * s; n[k + 1] = n[1] + x * s + y * c; }
    this.deg = normDeg(deg(d)); pairUp(o, ci, i, list); touch(o); dirty = true; hot = { p: scr(ap(mat(o), turner(o).p)), t: 0 };
  }, draw() { if (go && this.deg != null) { const t = turner(o); if (t) { const b = scr(ap(mat(o), t.p)); badge([b[0], b[1] - 34], degText(this.deg > 180 ? this.deg - 360 : this.deg)); } } }, up() { if (go) { M.recentre(o); commit(); emit('ui'); } } };
}
function drawNodes(o) {
  trace(o, C.acc, 1.5, true); const T = (!drag || drag.cursor === 'grabbing') && turner(o); if (T) { const a = scr(ap(mat(o), T.n)), b = scr(ap(mat(o), T.p)); line([a, b]); ux.strokeStyle = C.acc; ux.lineWidth = 1.5; ux.setLineDash([3, 3]); ux.stroke(); ux.setLineDash([]); knobDot(b, 11, C.acc); ux.save(); ux.translate(...b); ux.scale(.9, .9); ux.strokeStyle = C.accInk; ux.lineWidth = 2; ux.stroke(turnIcon); ux.restore(); } const m = mat(o), at = p => scr(ap(m, p)), sel = S.nodeSel; const many = M.nodeCount(o) > 160;
  if (sel && M.raw(o)) { const n = o.cs[sel[0]]?.n[sel[1]]; if (n) for (const k of [2, 4]) if (Math.hypot(n[k] - n[0], n[k + 1] - n[1]) > .01) { const a = at(n), b = at([n[k], n[k + 1]]); ux.strokeStyle = C.ink; ux.lineWidth = 1.5; line([a, b]); ux.stroke(); knobDot(b, 6, C.ink, C.panel); } }
  for (const n of nodeList(o)) { const on = sel && sel[0] === n.ci && sel[1] === n.i; const q = at(n.p); knobDot(q, on ? 9 : many && !heat(q) ? 3.5 : 6.5, on ? C.acc : C.panel, on ? C.ink : C.acc); }
  if (o.k === 'line' && o.pts.length === 2 && !drag) { const a = at(o.pts[0]), b = at(o.pts[1]), g = ap(m, o.pts[0]), h = ap(m, o.pts[1]); badge([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 34], degText(deg(Math.atan2(g[1] - h[1], h[0] - g[0])))); }
}
// With the mirror on, dots of a shape on the mirror line move in pairs.
const nodeAt = (o, ci, i) => o.k === 'line' ? o.pts[i] : o.cs[ci].n[i];
function partners(o, ci, i) { const m = mat(o), w = ap(m, nodeAt(o, ci, i)), out = []; for (const b of Mir.flips()) { const q = ap(inv(m), Mir.flipPt(w, b)); let best = null, bd = 1; for (const n of nodeList(o)) { const d = dist(n.p, q); if (d < bd) { bd = d; best = { b, ci: n.ci, i: n.i, self: n.ci === ci && n.i === i }; } } if (best) out.push(best); } return out; }
function pairUp(o, ci, i, list) { // copy one dot, and its handles, to the other side
  const m = mat(o), I = inv(m), n = nodeAt(o, ci, i), f = (x, y, b) => ap(I, Mir.flipPt(ap(m, [x, y]), b)); for (const q of list) { if (q.self) continue; const a = f(n[0], n[1], q.b); if (o.k === 'line') { o.pts[q.i] = a; continue; } const u = f(n[2], n[3], q.b), v = f(n[4], n[5], q.b); o.cs[q.ci].n[q.i] = q.b === 3 ? [...a, ...u, ...v] : [...a, ...v, ...u]; }
}
function dotAt(o, q) { // the dot or curve handle under the mouse
  const T = turner(o); if (T && dist(T.p, q) < px(14)) return { turn: true, p: T.p };
  const sel = S.nodeSel; if (sel && M.raw(o)) { const n = o.cs[sel[0]]?.n[sel[1]]; if (n) for (const k of [4, 2]) if (Math.hypot(n[k] - n[0], n[k + 1] - n[1]) > .01 && Math.hypot(n[k] - q[0], n[k + 1] - q[1]) < px(10)) return { h: k, ci: sel[0], i: sel[1], p: [n[k], n[k + 1]] }; }
  let best = null, bd = px(12); for (const n of nodeList(o)) { const d = dist(n.p, q); if (d < bd) { bd = d; best = n; } } return best;
}
function nodeDown(p, e, only) {
  let o = selected()[0]; if (S.sel.length !== 1) o = null;
  if (o && !o.lock) {
    const q = ap(inv(mat(o)), p), k = dotAt(o, q), cen = Mir.centred(o); if (k?.turn) return turnDrag(o, p, cen); if (k?.h) return handleDrag(o, k, cen); if (k) return nodeDrag(o, k.ci, k.i, p, false, cen);
    const n = G.nearest(geo(o).polys, q); if (n.d < px(8)) { // click on the edge itself: new node
      const { si, t } = n, w = ap(mat(o), [n.x, n.y]); let ci = 0, i = si + 1; if (o.k === 'line') o.pts.splice(i, 0, [n.x, n.y]); else { if (!M.raw(o)) freeShape(o); ci = n.ci; i = G.splitNode(o.cs[ci], si, t); } touch(o); sound('pick');
      if (cen) for (const b of Mir.flips()) { const v = ap(inv(mat(o)), Mir.flipPt(w, b)); if (nodeList(o).some(d => dist(d.p, v) < 1)) continue; const z = G.nearest(geo(o).polys, v); if (z.d > 2) continue; if (o.k === 'line') o.pts.splice(z.si + 1, 0, [z.x, z.y]); else G.splitNode(o.cs[z.ci], z.si, z.t); if (z.ci === ci && z.si + 1 <= i) i++; touch(o); }
      return nodeDrag(o, ci, i, p, true, cen);
    }
  }
  if (only) return null; const h = hit(p); M.select(h ? [h.id] : []); if (h && S.sel.length > 1) { S.sel = [h.id]; emit('sel'); } return null;
}
function freeShape(o) { const was = M.nameOf(o); M.toPath(o); toast(`${was} is now a free shape. Press Undo if you want its sliders back.`); emit('sel'); }
function beside(o, ci, i) { const l = o.k === 'line' ? o.pts : o.cs[ci].n, N = l.length, shut = o.k === 'line' ? o.closed : o.cs[ci].c, m = mat(o), out = []; for (const j of [i - 1, i + 1]) if (shut || (j >= 0 && j < N)) out.push(ap(m, l[(j + N) % N])); return N === 2 ? out.slice(0, 1) : out; }
function neatDot(q, nb) { // the closest place where both neighboring lines have tidy 15° angles
  if (nb.length < 2) return angled(nb[0], q); const [a, b] = nb; let best = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bd = dist(best, q);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { if (i === j) continue; const u = rad(i * 15), v = rad(j * 15), k = Math.cos(u) * Math.sin(v) - Math.sin(u) * Math.cos(v), t = ((b[0] - a[0]) * Math.sin(v) - (b[1] - a[1]) * Math.cos(v)) / k, c = [a[0] + Math.cos(u) * t, a[1] + Math.sin(u) * t], d = dist(c, q); if (d < bd && dist(c, a) > 1 && dist(c, b) > 1) { bd = d; best = c; } }
  return best;
}
function nodeDrag(o, ci, i, p, made, cen) {
  S.nodeSel = [ci, i]; emit('ui'); let go = false, list = [];
  return { move(q, e) {
    if (!go && dist(p, q) < px(3)) return; if (!go) { go = true; if (o.k !== 'line' && !M.raw(o)) freeShape(o); S.nodeSel = [ci, i]; if (cen) list = partners(o, ci, i); goLive([o]); }
    this.rules = this.pin = null; guides = []; if (ctrl(e)) { const nb = beside(o, ci, i); q = neatDot(q, nb); this.rules = nb.map(a => [a, q]); } else { const end = o.k === 'line' && !o.closed && (i === 0 || i === o.pts.length - 1), not = own(o), c = (end ? stick(q, not) : S.magnet && corner(q, not)) || (S.magnet && midline(q, o)); if (c) q = this.pin = c; else if (S.magnet) { q = [...q]; for (const a of beside(o, ci, i)) for (const k of [0, 1]) if (Math.abs(a[k] - q[k]) < px(5)) { q[k] = a[k]; guides.push([a, q]); } } }
    for (const s of list) if (s.self) { const c = Mir.middle(); q = s.b > 3 ? Mir.toLine(q, s.b) : [s.b & 1 ? c[0] : q[0], s.b & 2 ? c[1] : q[1]]; }
    const l = ap(inv(mat(o)), q); if (o.k === 'line') o.pts[i] = l; else { const n = o.cs[ci].n[i], dx = l[0] - n[0], dy = l[1] - n[1]; for (let k = 0; k < 6; k += 2) { n[k] += dx; n[k + 1] += dy; } } pairUp(o, ci, i, list); touch(o); dirty = true; hot = { p: scr(q), t: 0 }; emit('num');
  }, up() { if (go || made) { M.recentre(o); commit(); emit('ui'); } } };
}
function handleDrag(o, { ci, i, h: k }, cen) {
  const I = inv(mat(o)), sm = M.isSmooth(o.cs[ci].n[i]), list = cen ? partners(o, ci, i) : [], self = list.find(s => s.self && s.b !== 3), j = 6 - k; goLive([o]);
  return { move(q, e) {
    const n = o.cs[ci].n[i]; if (ctrl(e)) q = angled(ap(mat(o), n), q, 15, 0); const l = ap(I, q); n[k] = l[0]; n[k + 1] = l[1];
    if (self) { const f = ap(I, Mir.flipPt(q, self.b)); n[j] = f[0]; n[j + 1] = f[1]; } else if (sm && !e.altKey) { const L = Math.hypot(n[j] - n[0], n[j + 1] - n[1]), d = Math.hypot(l[0] - n[0], l[1] - n[1]) || 1; n[j] = n[0] - (l[0] - n[0]) / d * L; n[j + 1] = n[1] - (l[1] - n[1]) / d * L; }
    pairUp(o, ci, i, list); touch(o); dirty = true; hot = { p: scr(q), t: 0 };
  }, up() { M.recentre(o); commit(); } };
}

// ---------- paint ----------
export function applyPaint(o, tab = S.paintTab) { const b = M.clone(S.brush[tab]); if (tab === 'fill') { if (o.k === 'line' && !o.closed) { o.stroke = { ...o.stroke, color: b.a }; } else o.fill = b.t === 'img' ? o.fill : b; } else o[tab] = { ...b, on: true, ...(tab === 'parts' && o.parts.at ? { at: o.parts.at } : {}) }; if (tab === 'stroke' || tab === 'fill') touch(o); }

// ---------- connect: grab an edge, drop it on another edge ----------
function connectDown(p) {
  const o = hitNear(p); if (!o) { M.select([]); return null; } M.select([o.id]); const s = selected(), ids = new Set(M.hook.all(s).map(q => q.id)), A = edgeOf(o, p, 1e9), kind = M.kindOf(o), a0 = A.straight ? A.mid : A.p, snap = M.snapshot(s), K = S.connect, sw = q => M.wide(q.stroke) / 2; let B = null, go = false, last = null; goLive(s);
  return { settle: solo(s), move(q, ev) {
    if (!go && dist(p, q) < px(4)) return; go = true; const was = B; B = null; let bd = px(45);
    for (const t of S.doc.objs) { if (ids.has(t.id) || (o.tw && t.tw === o.tw) || t.hide || (K.same && M.kindOf(t) !== kind)) continue; const b = M.worldBox(t); if (q[0] < b.x0 - bd || q[0] > b.x1 + bd || q[1] < b.y0 - bd || q[1] > b.y1 + bd) continue; const e = edgeOf(t, q, px(34)); if (!e) continue; const d = e.d * (was?.o === t ? .55 : 1) - (e.end && A.end ? px(8) : 0); if (d < bd || (e.in && !B)) { B = e; bd = Math.min(bd, d); } } // the shape it already holds on to wins ties, so it does not jump about
    if (B?.seg && was?.seg && B.o === was.o && dist(B.mid, was.mid) > .01) { const n = G.nearest(G.flatten([G.poly(was.seg, false)]), q); if (n.d - B.d < px(5)) B = Object.assign(Object.create(was, { p: { writable: true }, d: { writable: true } }), { p: [n.x, n.y], d: n.d }); } // same for the two edges at a corner
    if (!B) { M.transform(snap, { t: [q[0] - p[0], q[1] - p[1]] }); dirty = true; emit('num'); return; }
    const d = K.turn ? deg(Math.atan2(-B.n[1], -B.n[0]) - Math.atan2(A.n[1], A.n[0])) : 0, both = A.straight && B.straight, k = K.size && both ? clamp(B.len / A.len, .05, 20) : 1; let at = B.p;
    if (both) { if (K.size) at = B.mid; else { const u = (B.p[0] - B.mid[0]) * B.tan[0] + (B.p[1] - B.mid[1]) * B.tan[1], e = (B.len - A.len) / 2; let v = u, vd = px(14); if (ctrl(ev)) vd = Infinity; for (const c of [0, e, -e]) if (Math.abs(u - c) < vd) { vd = Math.abs(u - c); v = c; } at = [B.mid[0] + B.tan[0] * v, B.mid[1] + B.tan[1] * v]; } }
    else if (!B.straight && !B.end) for (const c of xf(geo(B.o).cs, mat(B.o))) for (const n of c.n) if (dist(n, at) < px(10)) at = [n[0], n[1]];
    const gap = K.gap + (B.end || A.end ? 0 : sw(B.o) + sw(o) * k), to = [at[0] + B.n[0] * gap, at[1] + B.n[1] * gap]; M.transform(snap, { pivot: a0, d, s: k, t: [to[0] - a0[0], to[1] - a0[1]] }); last = { to, k }; dirty = true; emit('num');
  }, draw() { if (B) drawEdge({ p: B.p, seg: B.seg }); if (go) badge([scr(frame(s).c)[0], scr(frame(s).c)[1]], degText(frame(s).r)); },
    up() {
      if (!go) return; if (!B) { commit(); return; }
      if (K.mold && A.straight && !B.straight && !B.end && K.turn && K.gap === 0 && s.length === 1 && B.closed) { // push in until the whole edge touches, then trim to the curve
        const L = A.len * last.k, off = sw(B.o); let deep = 0; const BP = B.polys; for (let i = 0; i <= 20; i++) { const u = (i / 20 - .5) * L * .98, a = [last.to[0] + B.tan[0] * u, last.to[1] + B.tan[1] * u], b = [a[0] - B.n[0] * L * 1.5, a[1] - B.n[1] * L * 1.5]; let m = 2; for (const P of BP) for (let j = 0; j + 1 < P.pts.length; j++) { const t = M.cross(a, b, P.pts[j], P.pts[j + 1]); if (t >= 0 && t < m) m = t; } if (m < 2) deep = Math.max(deep, m * L * 1.5 - off); }
        if (deep > .05) { o.x -= B.n[0] * deep; o.y -= B.n[1] * deep; let k = geo(B.o).solid; if (B.o.stroke.on && !M.isLine(B.o)) k = G.union(k, G.outline(geo(B.o).cs, M.wide(B.o.stroke))); M.erase(xf(k, mat(B.o)), [o]); }
      }
      if (K.fuse && A.end && B.end && o.k === 'line' && B.o.k === 'line' && s.length === 1) { // two lines become one line
        const t = B.o, x = o.pts.map(q => ap(mat(o), q)), y = t.pts.map(q => ap(mat(t), q)); if (A.end === 2) x.reverse(); if (B.end === 1) y.reverse();
        t.pts = [...y, ...x.slice(1)].map(q => ap(inv(mat(t)), q)); const gone = [o]; if (!o.tw || !t.tw) {
          const end = y[y.length - 1]; let more = null; for (const q of Mir.twins(o)) { const b = o.tf ^ q.tf, f = v => Mir.flipPt(v, b, o.tc); if (!more && dist(f(end), y[0]) < 1) { more = x.slice(1).map(f).reverse(); gone.push(q); } else M.noTwin(q); } // the mirrored line joins the other end
          if (more) t.pts = [...more.map(q => ap(inv(mat(t)), q)), ...t.pts]; M.noTwin(t); gone.forEach(M.noTwin);
        } S.doc.objs = S.doc.objs.filter(q => !gone.includes(q)); M.recentre(t); S.sel = [t.id]; commit(); sound('fuse'); emit('sel'); return;
      }
      if (K.fuse) { if (!byId(o.id)) return commit(); emit('live'); M.fuse('union', [B.o, ...s.filter(q => byId(q.id))]); } else { commit(); sound('snap'); } emit('sel');
    } };
}

// ---------- pull: grow a spike, horn or bump out of an edge ----------
function pullPts(o, u) { const m = mat(o), L = dist(u.b, u.t) || 1, nx = -(u.t[1] - u.b[1]) / L, ny = (u.t[0] - u.b[0]) / L; return { b: ap(m, u.b), t: ap(m, u.t), w1: ap(m, [u.b[0] + nx * u.w / 2, u.b[1] + ny * u.w / 2]), w2: ap(m, [u.b[0] - nx * u.w / 2, u.b[1] - ny * u.w / 2]) }; }
function drawPulls(o) {
  if (!o) return; trace(o, C.acc, 1.5, true);
  (o.pulls || []).forEach((u, i) => { const q = pullPts(o, u), on = i === S.pullSel, b = scr(q.b), t = scr(q.t); ux.lineWidth = on ? 3 : 1.5; ux.strokeStyle = on ? C.ink : C.acc; line([b, t]); ux.stroke(); if (on) { line([scr(q.w1), scr(q.w2)]); ux.stroke(); knobDot(scr(q.w1), 6, C.ink, C.panel); knobDot(scr(q.w2), 6, C.ink, C.panel); } knobDot(b, 5, C.panel, C.acc); knobDot(t, on ? 10 : 7, C.acc, on ? C.ink : C.accInk); if (on) badge([t[0], t[1] - 30], `${Math.round(dist(u.b, u.t))} long`); });
}
function pullDown(p) {
  let o = selected()[0]; if (S.sel.length > 1) o = null;
  if (o?.pulls) { const near = (q, d = 13) => dist(q, p) < px(d); for (let i = o.pulls.length - 1; i >= 0; i--) { const q = pullPts(o, o.pulls[i]); if (near(q.t)) return pullDrag(o, i, 't'); if (i === S.pullSel && (near(q.w1) || near(q.w2))) return pullDrag(o, i, 'w'); if (near(q.b, 9)) return pullDrag(o, i, 'b'); } }
  const h = (o && !o.lock && G.nearest(geo(o).polys, ap(inv(mat(o)), p)).d < px(18) && o) || hitNear(p); if (!h) { M.select([]); return null; }
  if (S.sel.length !== 1 || S.sel[0] !== h.id) { S.sel = [h.id]; S.pullSel = -1; emit('sel'); } o = h;
  return pullDrag(o, -1, 't', p);
}
const bases = cs => cs.flatMap(c => Array.from({ length: G.segCount(c) }, (_, i) => { const s = G.seg(c, i); return [[s[0], s[1]], G.at(s, .25), G.at(s, .5), G.at(s, .75)]; }).flat()); // Ctrl: corners, middles and quarters of each edge
const neatBase = (cs, q) => bases(cs).reduce((a, b) => dist(b, q) < dist(a, q) ? b : a);
function away(polys, b) { const n = G.nearest(polys, b), k = Math.min(2, G.polyLen(n.P) * .02), u = G.walk(n.P, n.i, n.u, -k), v = G.walk(n.P, n.i, n.u, k); return deg(Math.atan2(u[0] - v[0], v[1] - u[1])); } // straight out from the edge, or down the middle of a corner
function pullDrag(o, i, what, p) {
  const cen = i < 0 && Mir.centred(o); S.pullSel = i; emit('ui'); let go = i >= 0, root = null; if (go) { goLive([o]); root = M.before(o, i); } const K = S.pull; // root: the outline it grows from. That can be an earlier pull-out
  return { move(q, e) {
    if (!go) { // first real movement: plant the new pull-out
      if (dist(p, q) < px(6)) return; go = true; if (M.isLine(o)) M.lineToShape(o); const n = G.nearest(geo(o).polys, ap(inv(mat(o)), p)), at = [n.x, n.y]; let from = null; if (o.pulls?.length && G.nearest(geo(o).basePolys, at).d > 1) { const j = M.pullAt(o, at, 1e9); if (j >= 0) { from = o.pulls[j].k || M.newId(); o.pulls = o.pulls.map((v, x) => x === j ? { ...v, k: from } : v); } }
      root = from ? { cs: geo(o).cs, polys: geo(o).polys } : { cs: geo(o).base, polys: geo(o).basePolys }; const b = ctrl(e) ? neatBase(root.cs, at) : at; o.pulls = [...(o.pulls || []), { ...(from ? { on: from } : {}), b, t: b, w: ctrl(e) ? Math.max(TEN, step(K.width, TEN)) : K.width, kind: K.kind, n: K.copies, m: cen ? Mir.mode() : K.mirror, ...(cen && o.r ? { mr: o.r } : {}) }]; S.pullSel = i = o.pulls.length - 1; goLive([o]); emit('sel'); S.pullSel = i; emit('ui');
    }
    const l0 = !ctrl(e) && what === 't' && S.magnet && (cling(q, own(o)) || midline(q, o)), l = ap(inv(mat(o)), l0 || q), u = { ...o.pulls[i] }; this.pin = l0 || null;
    if (what === 't') { u.t = l; if (ctrl(e)) { const a0 = away(root.polys, u.b), L = step(dist(u.b, l), TEN), a = rad(a0 + step(deg(Math.atan2(l[1] - u.b[1], l[0] - u.b[0])) - a0, 15)); u.t = [u.b[0] + Math.cos(a) * L, u.b[1] + Math.sin(a) * L]; } } else if (what === 'w') { const L = dist(u.b, u.t) || 1; u.w = K.width = Math.max(ctrl(e) ? TEN : 2, step(2 * Math.abs((l[0] - u.b[0]) * -(u.t[1] - u.b[1]) + (l[1] - u.b[1]) * (u.t[0] - u.b[0])) / L, ctrl(e) ? TEN : 1)); emit('ui'); } else { const n = G.nearest(root.polys, l), d = [u.t[0] - u.b[0], u.t[1] - u.b[1]], b = ctrl(e) ? neatBase(root.cs, l) : [n.x, n.y]; u.b = b; u.t = [b[0] + d[0], b[1] + d[1]]; }
    M.setPull(o, i, u); dirty = true; emit('num');
  }, up() { if (!go) { const j = M.pullAt(o, ap(inv(mat(o)), p), px(10)); if (j >= 0) { S.pullSel = j; emit('ui'); sound('pick'); } return; } if (what === 't' && dist(o.pulls[i].b, o.pulls[i].t) < px(5)) { M.dropPull(o, i); S.pullSel = -1; } commit(); emit('ui'); sound('snap'); } };
}

// ---------- particle spawners: click to add, drag to move, click again to remove ----------
const spawnAt = (o, p) => (o?.parts.at || []).findIndex(a => dist(ap(mat(o), a), p) < px(13));
function drawSpawns(o) { if (!o) return; trace(o, C.acc, 1.5); for (const a of o.parts.at || []) { const p = scr(ap(mat(o), a)); knobDot(p, 8, C.acc, C.ink); dot(p, 13, null, C.acc, 1.5); } }
function spawnDown(p) {
  const o = selected()[0]; if (!o) { const h = hit(p); if (h) M.select([h.id]); return null; } let i = spawnAt(o, p), go = false; const old = i >= 0;
  const put = q => { const at = [...(o.parts.at || [])]; if (i < 0) i = at.length; at[i] = ap(inv(mat(o)), q); o.parts = { ...o.parts, on: true, at, ...((o.parts.more || []).some(m => m.from === 'custom') ? {} : { from: 'custom' }) }; dirty = true; }; if (!old) { put(p); sound('pick'); }
  return { move(q) { if (!go && dist(p, q) < px(4)) return; if (!go) goLive([o]); go = true; put(q); hot = { p: scr(q), t: 0 }; }, up() { if (old && !go) { o.parts = { ...o.parts, at: o.parts.at.filter((_, j) => j !== i) }; sound('erase'); } commit(); emit('ui'); } };
}

// ---------- mouse ----------
const DOWN = { select: selectDown, nodes: nodeDown, shape: shapeDown, line: lineDown, eraser: eraserDown, cut: cutDown, text: textDown, connect: connectDown, pull: pullDown, spawn: spawnDown };
export function setTool(t) { if (drag) return; S.tool = t; S.nodeSel = null; S.pullSel = -1; hover = hot = null; cuts = []; if (t === 'nodes' && S.sel.length > 1) S.sel = []; emit('tool'); emit('sel'); cursor(); redrawUI(); }
// The new rare particle under the mouse: one that is not in the Bestiary yet.
export function rareAt(p) {
  if (!set.motion || snap) return null; const t = clock(performance.now()), near = 16 / S.view.z;
  for (let i = S.doc.objs.length - 1; i >= 0; i--) {
    const o = S.doc.objs[i]; if (!o.parts.on || o.hide || o.parts.rare === 'off') continue; const b = reach(o), m = o.parts.size * 3 + o.parts.spread; if (p[0] < b.x0 - m || p[0] > b.x1 + m || p[1] < b.y0 - m || p[1] > b.y1 + m) continue;
    const q = spec(o), k = q.flip ? inv(q.flip) : null, a = k ? ap(k, p) : p; for (const u of special(q, t).reverse()) if (u.e > .25 && !set.book['rare/' + u.id] && dist(a, [u.x, u.y]) < Math.max(near, u.r * 1.4)) return u; // the big ones move around a bit
  }
  return null;
}
function caught(p) { // a click on a rare particle puts it in the Bestiary
  const u = rareAt(p); if (!u || !discover('rare/' + u.id)) return false; const c = scr(p); pop(c[0], c[1]); emit('toast', { m: `You caught it: ${ALL[u.id].name}! It is in the Bestiary now.` }); sound('fuse'); return true;
}
let hoverKey = '', lastHover = null;
function hoverAt(p, e = {}) {
  if (film) { const r = film.hover(p, e); hover = null; const c = r?.cursor || 'default', spot = r?.spot ? scr(r.spot) : null; if (!spot) hot = null; else if (!hot || dist(hot.p, spot) > 1.5) hot = { p: spot, t: performance.now() - 200 }; if (ui.style.cursor !== c) ui.style.cursor = c; const k = `${hot?.p}`; if (k !== hoverKey) { hoverKey = k; redrawUI(); } return; }
  hover = null; lastHover = p; if (S.tool === 'cut') guides = []; let c = 'default', spot = null; const m = scr(p), o1 = S.sel.length === 1 ? selected()[0] : null;
  if (S.tool === 'select') {
    const s = selected(); if (s.length && !s.every(o => o.lock)) { const k = knobAt(m, frame(s)); if (k) { c = k.turn ? 'grab' : arrowCursor(k.a); spot = k.p; } }
    if (c === 'default') { const o = hit(p); if (o) { hover = { o }; c = 'move'; } if (moving() && rareAt(p)) c = 'pointer'; }
  } else if (S.tool === 'connect') { const o = hitNear(p), e = o && edgeOf(o, p, 1e9); if (e) { hover = { o, edge: { p: e.straight ? e.mid : e.p, seg: e.seg } }; c = 'grab'; } }
  else if (S.tool === 'pull') {
    for (const [i, u] of (o1?.pulls || []).entries()) { const q = pullPts(o1, u); for (const k of i === S.pullSel ? ['b', 'w1', 'w2', 't'] : ['b', 't']) if (dist(q[k], p) < px(k === 'b' ? 9 : 13)) spot = scr(q[k]); }
    const o = spot ? null : hitNear(p), e = o && edgeOf(o, p); if (e) hover = { o, edge: { p: e.p } }; c = spot ? 'grab' : 'crosshair';
  }
  else if (S.tool === 'cut') { const neat = ctrl(e) && S.cut.from !== 'page', o = S.cut.from === 'page' ? hit(p) : stampAt(neat ? p = neatCut(p) : p, neat); if (o) hover = { o, color: C.bad, ring: S.cut.from === 'page' ? null : p, r: 2 }; c = 'crosshair'; }

  else if (S.tool === 'eraser') { hover = { ring: p, r: Math.max(2, S.eraser.w * S.view.z / 2), color: C.bad }; c = 'crosshair'; }
  else if (S.tool === 'line') { const k = o1?.k === 'line' && dotAt(o1, ap(inv(mat(o1)), p)); c = 'crosshair'; if (k) { spot = scr(ap(mat(o1), k.p)); c = 'grab'; } else { const q = stick(p); if (q) hover = { edge: { p: q } }; } }
  else if (S.tool === 'nodes') { const k = o1 && !o1.lock && dotAt(o1, ap(inv(mat(o1)), p)); if (k) { spot = scr(ap(mat(o1), k.p)); c = 'grab'; } else { const o = hit(p); if (o) hover = { o }; } }
  else if (S.tool === 'spawn') { const i = spawnAt(o1, p); if (i >= 0) { spot = scr(ap(mat(o1), o1.parts.at[i])); c = 'grab'; } else c = 'crosshair'; }
  else c = S.tool === 'text' ? 'text' : 'crosshair';
  if (!spot) hot = null; else if (!hot || dist(hot.p, spot) > 1.5) hot = { p: spot, t: performance.now() };
  if (space) c = S.tool === 'select' && spot ? c : 'grab'; if (ui.style.cursor !== c) ui.style.cursor = c;
  const k = `${hover?.o?.id}|${hover?.edge?.p}|${hover?.ring}|${hot?.p}`; if (k !== hoverKey) { hoverKey = k; redrawUI(); } // nothing new under the mouse: nothing to draw
}
const cursor = () => { ui.style.cursor = space ? 'grab' : S.tool === 'select' ? 'default' : 'crosshair'; };
export const busy = () => !!drag;
let size = () => { }; export const resizeStage = () => size();
const guard = f => e => { try { f(e); } catch (err) { console.error(err); drag = null; guides = []; endLive(); M.giveUp(); toast('That did not work, so it was put back.'); redraw(); } }; // a mistake in a tool puts the drawing back instead of breaking the app
const nudge = guard(e => { if (!drag || !lastMove || drag.raw) return; drag.move(lastMove, { ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, clientX: lastMove.x, clientY: lastMove.y }); if (!film) Mir.live(drag.settle); redrawUI(); }); // Ctrl or Space pressed while the mouse holds still
export function initStage() {
  art = document.getElementById('art'); ui = document.getElementById('ui'); ax = art.getContext('2d', { alpha: false }); ux = ui.getContext('2d'); initFx(); const box = ui.parentElement, all = [art, ui, document.getElementById('fx')];
  for (const c of [art, ui]) c.addEventListener('contextrestored', () => { forget(); plan = snap = checker = null; redraw(); }); // the graphics card restarted: draw everything again
  size = () => {
    const w = box.clientWidth, h = box.clientHeight, first = !W, d = window.devicePixelRatio || 1; D = set.fast ? Math.min(1, d) : d; if (!w || !h) return; const c = S.doc && !first ? viewCentre() : null; W = w; H = h;
    for (const k of [art, ui]) { const a = Math.round(W * D), b = Math.round(H * D); if (k.width !== a || k.height !== b) { k.width = a; k.height = b; } } for (const k of all) { k.style.width = W + 'px'; k.style.height = H + 'px'; } plan = snap = null; if (!S.doc) return;
    if (first || needFit) { needFit = false; fitPage(); } else { S.view.x = W / 2 - c[0] * S.view.z; S.view.y = H / 2 - c[1] * S.view.z; } dirty = uiDirty = true; awake = false; tick(performance.now());
  }; new ResizeObserver(size).observe(box);
  ui.addEventListener('pointerdown', guard(e => {
    document.activeElement?.blur?.(); if (drag) return; ui.setPointerCapture(e.pointerId); const p = toWorld(e), s = selected(), grip = !film && S.tool === 'shape' || (!film && S.tool === 'select' && s.length && !s.every(o => o.lock) && knobAt(scr(p), frame(s))); lastMove = null;
    if (e.button === 1 || (space && !grip) || e.button === 2) { const v = { ...S.view }, x = e.clientX, y = e.clientY; drag = { pan: true, cursor: 'grabbing', raw(ev) { gesture(); S.view = { z: v.z, x: v.x + ev.clientX - x, y: v.y + ev.clientY - y }; dirty = true; emit('zoom'); }, up() { } }; ui.style.cursor = 'grabbing'; e.preventDefault(); return; }
    if (e.button) return; if (film) { drag = film.down(p, e) || null; if (drag?.cursor) ui.style.cursor = drag.cursor; return redrawUI(); } if (S.tool === 'select' && !grip && caught(p)) return; drag = DOWN[S.tool](p, e) || null; if (drag?.cursor) ui.style.cursor = drag.cursor; redrawUI();
  }));
  ui.addEventListener('pointermove', guard(e => { const p = toWorld(e); if (!drag) return hoverAt(p, e); if (drag.raw) drag.raw(e); else { lastMove = Object.assign(p, { x: e.clientX, y: e.clientY }); drag.move(p, e); if (!film) Mir.live(drag.settle); } redrawUI(); }));
  const end = guard(e => { if (!drag) return; const d = drag, was = live; drag = null; guides = []; endLive(); d.up(); if (was || d.pan) redraw(); else redrawUI(); if (e.type === 'pointerup') hoverAt(toWorld(e), e); });
  ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end); ui.addEventListener('pointerleave', () => { if (drag) return; hover = hot = null; hoverKey = ''; redrawUI(); }); ui.addEventListener('contextmenu', e => e.preventDefault());
  ui.addEventListener('wheel', e => { e.preventDefault(); if (drag && !drag.pan) return; const b = ui.getBoundingClientRect(); zoomBy(Math.pow(1.0016, -e.deltaY), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  ui.addEventListener('dblclick', e => { if (film || S.tool !== 'select') return; const o = hit(toWorld(e)); if (!o) return; if (o.g && S.sel.length > 1) { S.sel = [o.id]; emit('sel'); redraw(); } else if (o.k === 'text') emit('editText'); else setTool('nodes'); });
  addEventListener('keydown', e => { if (e.code === 'Space' && !film && !/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement?.tagName)) { if (!space) { space = true; if (!drag) ui.style.cursor = 'grab'; nudge(e); } e.preventDefault(); } else if (/^(Control|Shift|Alt)$/.test(e.key)) { if (e.key === 'Alt') e.preventDefault(); if (!e.repeat) { nudge(e); again(e); } } }); const again = e => { if (!drag && hover && lastHover && S.tool === 'cut') { hoverAt(lastHover, e); redrawUI(); } }; addEventListener('keyup', e => { if (e.code === 'Space') { space = false; if (!drag) cursor(); nudge(e); } else if (/^(Control|Shift|Alt)$/.test(e.key)) { if (e.key === 'Alt') e.preventDefault(); nudge(e); again(e); } }); addEventListener('blur', () => { space = false; });
  document.addEventListener('visibilitychange', redraw); on('draw', redraw); on('sel', redrawUI); on('mirror', redrawUI); on('fused', o => { burst(o); sound('fuse'); }); on('erased', () => sound('erase')); on('cut', () => sound('cut')); on('apart', l => { l.slice(0, 12).forEach(burst); sound('cut'); });
}
let needFit = false; export const fitSoon = () => { if (W && ui.parentElement.clientWidth) fitPage(); else needFit = true; };
