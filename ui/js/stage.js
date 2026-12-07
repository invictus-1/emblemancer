// The drawing area: view, mouse, every tool, and the handles drawn on top.
import * as M from './model.js';
import { S, geo, mat, on, emit, toast, selected, byId, frame, touch, commit } from './model.js';
import * as G from './geom.js';
import { SHAPES } from './shapes.js';
import { drawObj, STILL } from './render.js';
import { set, sound } from './settings.js';
const { ap, inv, trs, xf, dist, clamp, rad, deg, normDeg } = G;

let art, ui, ax, ux, W = 0, H = 0, D = 1, dirty = true, uiDirty = true, live = null, cache = null, C = {}, drag = null, hover = null, guides = [], space = false, bursts = [], t0 = performance.now();
export const redraw = () => { dirty = uiDirty = true; wake(); };
const redrawUI = () => { uiDirty = true; wake(); };
let awake = false; const wake = () => { if (!awake) { awake = true; requestAnimationFrame(tick); } };

// ---------- view ----------
export const toWorld = e => { const b = ui.getBoundingClientRect(); return [(e.clientX - b.left - S.view.x) / S.view.z, (e.clientY - b.top - S.view.y) / S.view.z]; };
const scr = p => [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y];
const px = n => n / S.view.z;
export function fitPage() { const p = 40, z = Math.min((W - p * 2) / S.doc.w, (H - p * 2) / S.doc.h); S.view = { z, x: (W - S.doc.w * z) / 2, y: (H - S.doc.h * z) / 2 }; emit('zoom'); redraw(); }
export function zoomBy(f, cx = W / 2, cy = H / 2) { const z = clamp(S.view.z * f, .03, 60), k = z / S.view.z; S.view = { z, x: cx - (cx - S.view.x) * k, y: cy - (cy - S.view.y) * k }; emit('zoom'); redraw(); }
export function zoomTo(z) { zoomBy(z / S.view.z); }
export const viewCentre = () => [(W / 2 - S.view.x) / S.view.z, (H / 2 - S.view.y) / S.view.z];
export function readTheme() { const s = getComputedStyle(document.documentElement), v = n => s.getPropertyValue(n).trim(); C = { acc: v('--acc'), accInk: v('--acc-ink'), bg: v('--stage'), ink: v('--ink'), dim: v('--dim'), panel: v('--panel'), bad: v('--bad'), c1: v('--check1'), c2: v('--check2'), line: v('--line') }; checker = null; cursors.clear(); cache = null; redraw(); }

// ---------- drawing ----------
let checker = null;
function checks(ctx) { if (!checker) { const c = new OffscreenCanvas(20, 20), x = c.getContext('2d'); x.fillStyle = C.c1; x.fillRect(0, 0, 20, 20); x.fillStyle = C.c2; x.fillRect(0, 0, 10, 10); x.fillRect(10, 10, 10, 10); checker = c; } return ctx.createPattern(checker, 'repeat'); }
const moving = () => set.motion && S.doc.objs.some(o => o.parts.on && !o.hide);
const V = ctx => ctx.setTransform(S.view.z * D, 0, 0, S.view.z * D, S.view.x * D, S.view.y * D);
function page(ctx) { ctx.setTransform(D, 0, 0, D, 0, 0); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); const [x, y] = scr([0, 0]); ctx.fillStyle = S.doc.bg || checks(ctx); ctx.fillRect(x, y, S.doc.w * S.view.z, S.doc.h * S.view.z); }
function veil(ctx) { // fade anything outside the page
  const [x, y] = scr([0, 0]), w = S.doc.w * S.view.z, h = S.doc.h * S.view.z; ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalAlpha = .72; ctx.fillStyle = C.bg; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(x, y, w, h); ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(x - .5, y - .5, w + 1, h + 1);
}
function drawArt(now) {
  const z = S.view.z * D, t = set.motion ? (now - t0) / 1000 + STILL : STILL, objs = S.doc.objs;
  if (live && !moving()) { // while dragging, everything that is not moving becomes two ready-made pictures
    const ix = objs.map((o, i) => live.has(o.id) ? i : -1).filter(i => i >= 0), lo = ix[0], hi = ix[ix.length - 1], key = `${S.view.x},${S.view.y},${S.view.z},${W},${H},${lo},${hi},${S.doc.bg}`;
    if (lo !== undefined) {
      if (cache?.key !== key) {
        const mk = f => { const c = new OffscreenCanvas(art.width, art.height), x = c.getContext('2d'); f(x); return c; };
        cache = { key, lo: mk(x => { page(x); V(x); for (let i = 0; i < lo; i++) drawObj(x, objs[i], z, t); }), hi: mk(x => { V(x); for (let i = hi + 1; i < objs.length; i++) drawObj(x, objs[i], z, t); veil(x); }) };
      }
      ax.setTransform(1, 0, 0, 1, 0, 0); ax.drawImage(cache.lo, 0, 0); V(ax); for (let i = lo; i <= hi; i++) drawObj(ax, objs[i], z, t); ax.setTransform(1, 0, 0, 1, 0, 0); ax.drawImage(cache.hi, 0, 0); return;
    }
  }
  page(ax); V(ax); for (const o of objs) drawObj(ax, o, z, t); veil(ax);
}
function tick(now) {
  awake = false; if (!S.doc || !W) return; const anim = moving() && !document.hidden && !document.body.classList.contains('home');
  if (dirty || anim) { drawArt(now); dirty = false; }
  if (uiDirty || bursts.length) { drawUI(now); uiDirty = false; }
  if (anim || bursts.length) wake();
}
const goLive = objs => { live = new Set(objs.map(o => o.id)); cache = null; }, endLive = () => { live = null; cache = null; };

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
function trace(o, color, w = 2) { ux.save(); ux.translate(S.view.x, S.view.y); ux.scale(S.view.z, S.view.z); ux.transform(...mat(o)); ux.strokeStyle = color; ux.lineWidth = w / S.view.z; ux.stroke(geo(o).path); ux.restore(); }
function arrowKnob(h) { dot(h.p, 11, C.panel, C.acc); ux.save(); ux.translate(...h.p); ux.rotate(rad(h.a)); ux.fillStyle = C.acc; ux.fill(knob); ux.restore(); }
const knob = new Path2D('M-8 0L-3 -4.500V-1.300H3V-4.500L8 0L3 4.500V1.300H-3V4.500Z'), turnIcon = new Path2D('M-5 2.500A5.500 5.500 0 1 1 1.500 5.300M-5 2.500L-8 -1M-5 2.500L-1.200 .5');
const degText = d => `${Math.round(normDeg(d) * 10) / 10}°`;

function drawUI(now) {
  ux.setTransform(D, 0, 0, D, 0, 0); ux.clearRect(0, 0, W, H); ux.lineJoin = 'round'; ux.setLineDash([]);
  const s = selected();
  for (const g of guides) { ux.strokeStyle = C.acc; ux.lineWidth = 1; const a = scr(g[0]), b = scr(g[1]); line([a, b]); ux.setLineDash([5, 4]); ux.stroke(); ux.setLineDash([]); }
  if (drag?.draw) drag.draw();
  if (S.tool === 'select' && s.length) {
    const f = frame(s), h = handles(f); ux.strokeStyle = C.acc; ux.lineWidth = 1.5; line(h.box, true); ux.stroke(); if (s.length > 1) s.forEach(o => trace(o, C.acc, 1));
    if (!s.every(o => o.lock)) { if (!drag || drag.knobs) { line([h.stem, h.rot]); ux.strokeStyle = C.acc; ux.stroke(); h.list.forEach(arrowKnob); dot(h.rot, 12, C.acc); ux.strokeStyle = C.accInk; ux.lineWidth = 2; ux.save(); ux.translate(...h.rot); ux.stroke(turnIcon); ux.restore(); } badge(h.below, degText(f.r)); }
  } else if (S.tool === 'nodes' || S.tool === 'line') { if (s.length === 1 && (S.tool === 'nodes' || s[0].k === 'line') && !drag?.fresh) drawNodes(s[0]); }
  else if (S.tool === 'pull') drawPulls(s[0]);
  else s.forEach(o => trace(o, C.acc));
  if (!drag && hover) {
    if (hover.o && !S.sel.includes(hover.o.id) && S.tool !== 'shape') trace(hover.o, C.acc, 1.5);
    if (hover.edge) drawEdge(hover.edge); if (hover.ring) { dot(scr(hover.ring), hover.r, null, '#000', 3); dot(scr(hover.ring), hover.r, null, hover.color || '#fff', 1.5); }
  }
  for (const b of bursts) { const a = (now - b.t) / 520; if (a > 1) continue; for (const q of b.q) { const r = q.v * (1 - (1 - a) ** 3); ux.globalAlpha = 1 - a; dot([b.x + Math.cos(q.a) * r, b.y + Math.sin(q.a) * r], q.s * (1 - a), q.c); } } ux.globalAlpha = 1; bursts = bursts.filter(b => now - b.t < 520);
}
export function burst(o) { if (!set.motion || !o) return; const c = scr(frame([o]).c); bursts.push({ x: c[0], y: c[1], t: performance.now(), q: Array.from({ length: 26 }, (_, i) => ({ a: i / 26 * G.TAU + Math.random() * .2, v: 60 + Math.random() * 110, s: 3 + Math.random() * 5, c: i % 3 ? C.acc : C.ink })) }); redrawUI(); }
function drawEdge(e) { if (e.seg) { line(e.seg.map(scr)); ux.strokeStyle = C.acc; ux.lineWidth = 6; ux.lineCap = 'round'; ux.stroke(); } dot(scr(e.p), 7, C.acc, C.accInk); }

// ---------- finding things ----------
const pen = new OffscreenCanvas(1, 1).getContext('2d');
export function hitObj(o, p) {
  if (o.hide || o.lock) return false; const g = geo(o), q = ap(inv(mat(o)), p), m = (o.stroke.on ? o.stroke.w / 2 : 0) + px(8); if (q[0] < g.b.x0 - m || q[0] > g.b.x1 + m || q[1] < g.b.y0 - m || q[1] > g.b.y1 + m) return false;
  if (!(o.k === 'line' && !o.closed) && o.fill.t !== 'none' && pen.isPointInPath(g.path, q[0], q[1], 'evenodd')) return true;
  pen.lineWidth = Math.max(o.stroke.on ? o.stroke.w : 0, px(10)); return pen.isPointInStroke(g.path, q[0], q[1]);
}
const hit = p => { for (let i = S.doc.objs.length - 1; i >= 0; i--) if (hitObj(S.doc.objs[i], p)) return S.doc.objs[i]; return null; };
function hitNear(p, d = 18) { // an object under the mouse, or one whose edge is close
  const h = hit(p); if (h) return h; let best = null, bd = px(d);
  for (const o of S.doc.objs) { if (o.hide || o.lock) continue; const n = G.nearest(geo(o).polys, ap(inv(mat(o)), p)); if (n.d < bd) { bd = n.d; best = o; } } return best;
}
function edgeOf(o, p) { // closest place on an object's edge, in page coordinates, with the direction that points outwards
  const cs = xf(geo(o).cs, mat(o)), polys = G.flatten(cs), n = G.nearest(polys, p); if (!n.P) return null;
  const sg = G.seg(cs[n.ci], n.si), st = G.straight(sg); let nx = n.ty, ny = -n.tx; const e = .4 + px(.5);
  if (n.P.c ? G.inside(polys, [n.x + nx * e, n.y + ny * e]) : (p[0] - n.x) * nx + (p[1] - n.y) * ny < 0) { nx = -nx; ny = -ny; }
  const a = [sg[0], sg[1]], b = [sg[6], sg[7]]; return { o, d: n.d, p: [n.x, n.y], n: [nx, ny], tan: [n.tx, n.ty], polys, straight: st, seg: st ? [a, b] : null, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len: dist(a, b) };
}
function stick(p, not) { // pull a line end onto the nearest edge or corner
  if (!S.line.stick) return null; let best = null, bd = px(12);
  for (const o of S.doc.objs) { if (o.hide || o.id === not) continue; const b = M.worldBox(o); if (p[0] < b.x0 - bd || p[0] > b.x1 + bd || p[1] < b.y0 - bd || p[1] > b.y1 + bd) continue; const cs = xf(geo(o).cs, mat(o)); for (const c of cs) for (const n of c.n) { const d = dist(n, p) * .7; if (d < bd) { bd = d; best = [n[0], n[1]]; } } if (bd > px(5) || !best) { const n = G.nearest(G.flatten(cs), p); if (n.d < bd) { bd = n.d; best = [n.x, n.y]; } } } return best;
}
function magnet(f, t) { // line up with other objects and the page
  guides = []; if (!S.magnet) return t; const R = rad(f.r), w = Math.abs(f.w * Math.cos(R)) + Math.abs(f.h * Math.sin(R)), h = Math.abs(f.w * Math.sin(R)) + Math.abs(f.h * Math.cos(R)), c = [f.c[0] + t[0], f.c[1] + t[1]];
  const near = [[], []]; const add = (b, k) => { near[0].push([b.x0, b], [(b.x0 + b.x1) / 2, b, k], [b.x1, b]); near[1].push([b.y0, b], [(b.y0 + b.y1) / 2, b, k], [b.y1, b]); }; add({ x0: 0, y0: 0, x1: S.doc.w, y1: S.doc.h }, 1); for (const b of drag.boxes) add(b);
  const out = [...t]; [w, h].forEach((sz, i) => { let bd = px(7), best = null; for (const [v, b, k] of near[i]) for (const e of [0, -sz / 2, sz / 2]) { const d = Math.abs(c[i] + e - v) - (k && !e ? px(2) : 0); if (d < bd) { bd = d; best = [v - e - c[i], v, b]; } } if (best) { out[i] += best[0]; const b = best[2], oc = c[1 - i], lo = Math.min(i ? b.x0 : b.y0, oc - (i ? w : h) / 2), hi = Math.max(i ? b.x1 : b.y1, oc + (i ? w : h) / 2); guides.push(i ? [[lo, best[1]], [hi, best[1]]] : [[best[1], lo], [best[1], hi]]); } });
  return out;
}

// ---------- select tool ----------
function selectDown(p, e) {
  const m = [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y], s = selected();
  if (s.length && !s.every(o => o.lock)) {
    const f = frame(s), h = handles(f); if (dist(m, h.rot) < 17) return rotateDrag(p, s, f);
    let best = null, bd = 16; for (const k of h.list) { const d = dist(m, k.p); if (d < bd) { bd = d; best = k; } } if (best) return resizeDrag(p, s, f, best);
  }
  const top = hit(p), on = s.find(o => hitObj(o, p)), inFrame = !top && s.length && (() => { const f = frame(s), q = ap(trs(0, 0, -f.r), [p[0] - f.c[0], p[1] - f.c[1]]); return Math.abs(q[0]) < f.w / 2 && Math.abs(q[1]) < f.h / 2; })();
  if (e.shiftKey && top) { M.select([top.id], true); return null; }
  if (!on && top) { M.select([top.id]); sound('pick'); }
  if (on || top || (inFrame && !s.every(o => o.lock))) return moveDrag(p, on ? top : null, inFrame);
  return boxDrag(p, e);
}
function moveDrag(p, click, inFrame) {
  const s = selected(), snap = M.snapshot(s), f = frame(s), ids = new Set(S.sel); let go = false;
  return { boxes: S.doc.objs.filter(o => !ids.has(o.id) && !o.hide).map(M.worldBox),
    move(q, e) { let t = [q[0] - p[0], q[1] - p[1]]; if (!go && Math.hypot(...t) < px(3)) return; if (!go) { go = true; goLive(s); } if (e.shiftKey) t = Math.abs(t[0]) > Math.abs(t[1]) ? [t[0], 0] : [0, t[1]]; M.transform(snap, { t: magnet(f, t) }); dirty = true; emit('num'); },
    up() { if (go) commit(); else if (click && !S.sel.every(i => i === click.id)) M.select([click.id]); else if (inFrame) M.select([]); } };
}
function rotateDrag(p, s, f) {
  const snap = M.snapshot(s), a0 = Math.atan2(p[1] - f.c[1], p[0] - f.c[0]); goLive(s);
  return { knobs: true, cursor: 'grabbing', move(q, e) { let d = Math.round(f.r + deg(Math.atan2(q[1] - f.c[1], q[0] - f.c[0]) - a0)); const st = e.shiftKey ? 15 : 45, n = Math.round(d / st) * st; if (e.shiftKey || (S.magnet && Math.abs(d - n) <= 2)) d = n; M.transform(snap, { pivot: f.c, d: d - f.r }); dirty = true; emit('num'); }, up: commit };
}
function resizeDrag(p, s, f, h) {
  const snap = M.snapshot(s), I = trs(0, 0, -f.r), R = trs(0, 0, f.r), off = ap(R, [-h.x * f.w / 2, -h.y * f.h / 2]), an = [f.c[0] + off[0], f.c[1] + off[1]], l0 = ap(I, [p[0] - an[0], p[1] - an[1]]); goLive(s);
  const w = Math.max(f.w, .01), hh = Math.max(f.h, .01), pad = [l0[0] - h.x * f.w, l0[1] - h.y * f.h]; // keep the grab point under the mouse
  return { knobs: true, cursor: arrowCursor(h.a), move(q, e) {
    const l = ap(I, [q[0] - an[0], q[1] - an[1]]), x = (l[0] - pad[0]) * h.x, y = (l[1] - pad[1]) * h.y; let sx = 1, sy = 1; const lo = 4;
    if (h.x && h.y) { if (e.shiftKey && f.sides) { sx = Math.max(lo, x) / w; sy = Math.max(lo, y) / hh; } else sx = sy = Math.max(lo / Math.max(w, hh), (x * f.w + y * f.h) / (f.w * f.w + f.h * f.h || 1)); }
    else if (h.x) sx = Math.max(lo, x) / w; else sy = Math.max(lo, y) / hh;
    M.resize(snap, f, h.x, h.y, sx, sy, set.scaleLines); dirty = true; emit('num');
  }, up: commit };
}
function boxDrag(p, e) {
  let q = p; const keep = e.shiftKey ? [...S.sel] : [];
  return { move(n) { q = n; }, draw() { const a = scr(p), b = scr(q); ux.strokeStyle = C.acc; ux.lineWidth = 1.5; ux.setLineDash([6, 4]); ux.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ux.setLineDash([]); },
    up() { const x0 = Math.min(p[0], q[0]), x1 = Math.max(p[0], q[0]), y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]); const ids = dist(p, q) < px(4) ? [] : S.doc.objs.filter(o => { if (o.hide || o.lock) return false; const b = M.worldBox(o); return b.x0 < x1 && b.x1 > x0 && b.y0 < y1 && b.y1 > y0; }).map(o => o.id); M.select([...new Set([...keep, ...ids])]); } };
}

// ---------- shapes & text ----------
function shapeDown(p) {
  const d = SHAPES[S.shape], ar = d.ar || 1; let o = null;
  const mk = (x, y, w, h) => { if (!o) { o = M.make(S.shape); M.add([o]); goLive([o]); } Object.assign(o, { x, y, w: Math.max(4, w), h: Math.max(4, h) }); touch(o); dirty = true; };
  return { move(q, e) { const dx = q[0] - p[0], dy = q[1] - p[1]; if (!o && Math.hypot(dx, dy) < px(5)) return; let w = Math.abs(dx), h = Math.abs(dy); if (!e.shiftKey) { const k = Math.max(w / ar, h); w = k * ar; h = k; } mk(p[0] + Math.sign(dx || 1) * w / 2, p[1] + Math.sign(dy || 1) * h / 2, w, h); emit('num'); },
    up() { if (!o) { const z = Math.min(S.doc.w, S.doc.h) * .35; mk(p[0], p[1], ar > 1 ? z * Math.min(ar, 1.8) : z * ar, ar > 1 ? z * Math.min(ar, 1.8) / ar : z); } sound('place'); setTool('select'); commit(); } };
}
function textDown(p) { return { move() { }, up() { const k = Math.min(S.doc.w, S.doc.h) / 700, o = M.make('text', { x: p[0], y: p[1], p: { text: 'TEXT', font: set.font || 'cinzel', space: 4, bend: 0 }, sx: k, sy: k }); M.add([o]); sound('place'); setTool('select'); commit(); emit('editText'); } }; }

// ---------- line & eraser ----------
const strokes = e => { const l = e.getCoalescedEvents?.(); return l?.length ? l : [e]; };
function lineDown(p, e) {
  const s = selected()[0]; if (s && S.sel.length === 1 && s.k === 'line') { const n = nodeDown(p, e, true); if (n) return n; }
  const a = stick(p) || p, L = S.line; let b = a, pts = [a], ang = 0; const free = L.style === 'free';
  return { fresh: true, move(q, ev) { if (free) { for (const c of strokes(ev)) pts.push(toWorld(c)); return; } b = stick(q) || q; if (ev.shiftKey) { const r = dist(a, q), t = Math.round(deg(Math.atan2(q[1] - a[1], q[0] - a[0])) / 15) * 15; b = [a[0] + Math.cos(rad(t)) * r, a[1] + Math.sin(rad(t)) * r]; } ang = deg(Math.atan2(a[1] - b[1], b[0] - a[0])); },
    draw() { const P = (free ? pts : [a, b]).map(scr); ux.lineCap = 'round'; ux.strokeStyle = S.brush.fill.t === 'none' ? C.acc : S.brush.fill.a; ux.lineWidth = Math.max(1, L.w * S.view.z); line(P); ux.stroke(); if (!free) badge([P[1][0], P[1][1] - 34], `${degText(ang)}  ·  ${Math.round(dist(a, b))} long`); },
    up() {
      const P = free ? G.thin(pts, px(2.5)) : [a, b]; if (P.length < 2 || (P.length < 3 && dist(P[0], P[P.length - 1]) < px(5))) { const o = hit(p); M.select(o ? [o.id] : []); return; }
      const closed = L.closed && (free || L.nodes > 2), o = M.make('line', { pts: P, curvy: free ? 80 : L.curvy, closed, stroke: { ...S.brush.stroke, on: true, w: L.w, color: S.brush.fill.t === 'none' ? S.brush.stroke.color : S.brush.fill.a } });
      if (!closed) o.fill.t = 'none'; M.recentre(o); if (!free) M.setNodes(o, L.nodes); M.add([o]); commit(); sound('place');
    } };
}
function eraserDown(p) {
  const E = S.eraser, free = E.style === 'free', pts = [p]; let b = p;
  return { move(q, ev) { if (free) for (const c of strokes(ev)) pts.push(toWorld(c)); b = q; if (ev.shiftKey && !free) { const r = dist(p, q), t = Math.round(deg(Math.atan2(q[1] - p[1], q[0] - p[0])) / 15) * 15; b = [p[0] + Math.cos(rad(t)) * r, p[1] + Math.sin(rad(t)) * r]; } },
    draw() { ux.lineCap = E.tip === 'round' ? 'round' : 'butt'; ux.globalAlpha = .75; ux.strokeStyle = S.doc.bg || C.c1; ux.lineWidth = E.w * S.view.z; line((free ? pts : [p, b]).map(scr)); ux.stroke(); ux.globalAlpha = 1; dot(scr(b), E.w * S.view.z / 2, null, C.bad); },
    up() {
      const P = free ? G.thin(pts, Math.max(px(1.5), E.w * .04)) : [p, b], tip = E.tip === 'round';
      const cs = P.length < 2 || dist(P[0], P[P.length - 1]) + P.length * .01 < .05 ? (tip ? [G.ellipse(p[0], p[1], E.w / 2)] : [G.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(v => [p[0] + v[0] * E.w / 2, p[1] + v[1] * E.w / 2]))]) : G.outline([G.smooth(P, false, free ? 1 : 0)], E.w, tip ? 'round' : 'butt', 'round');
      const s = selected().filter(o => !o.lock), n = M.erase(cs, s.length ? s : S.doc.objs.filter(o => !o.lock && !o.hide)); if (n) { commit(); emit('sel'); sound('erase'); } else if (s.length) toast('Only the selected shape can be erased right now. Click "Erase everything" to erase other shapes too.');
    } };
}

// ---------- nodes ----------
const nodeList = o => o.k === 'line' ? o.pts.map((p, i) => ({ ci: 0, i, p })) : geo(o).cs.flatMap((c, ci) => c.n.map((n, i) => ({ ci, i, p: n })));
function drawNodes(o) {
  trace(o, C.acc, 1.5); const m = mat(o), at = p => scr(ap(m, p)), sel = S.nodeSel; const many = M.nodeCount(o) > 160;
  if (sel && o.k === 'path') { const n = o.cs[sel[0]]?.n[sel[1]]; if (n) for (const k of [2, 4]) if (Math.hypot(n[k] - n[0], n[k + 1] - n[1]) > .01) { const a = at(n), b = at([n[k], n[k + 1]]); ux.strokeStyle = C.ink; ux.lineWidth = 1.5; line([a, b]); ux.stroke(); dot(b, 6, C.ink, C.panel); } }
  for (const n of nodeList(o)) { const on = sel && sel[0] === n.ci && sel[1] === n.i; dot(at(n.p), on ? 9 : many ? 3.5 : 6.5, on ? C.acc : C.panel, on ? C.ink : C.acc); }
  if (o.k === 'line' && o.pts.length === 2 && !drag) { const a = at(o.pts[0]), b = at(o.pts[1]), g = ap(m, o.pts[0]), h = ap(m, o.pts[1]); badge([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 34], degText(deg(Math.atan2(g[1] - h[1], h[0] - g[0])))); }
}
function nodeDown(p, e, only) {
  let o = selected()[0]; if (S.sel.length !== 1) o = null;
  if (o && !o.lock) {
    const m = mat(o), I = inv(m), q = ap(I, p), sel = S.nodeSel;
    if (sel && o.k === 'path') { const n = o.cs[sel[0]]?.n[sel[1]]; if (n) for (const k of [4, 2]) if (Math.hypot(n[k] - n[0], n[k + 1] - n[1]) > .01 && Math.hypot(n[k] - q[0], n[k + 1] - q[1]) < px(10)) return handleDrag(o, n, k, I); }
    let best = null, bd = px(12); for (const n of nodeList(o)) { const d = dist(n.p, q); if (d < bd) { bd = d; best = n; } }
    if (best) return nodeDrag(o, best.ci, best.i, p);
    const n = G.nearest(geo(o).polys, q); if (n.d < px(8)) { // click on the edge itself: new node
      if (o.k === 'line') { o.pts.splice(n.si + 1, 0, [n.x, n.y]); touch(o); sound('pick'); return nodeDrag(o, 0, n.si + 1, p, true); }
      const ci = n.ci, si = n.si, t = n.t; if (o.k !== 'path' || o.pulls?.length) freeShape(o); const i = G.splitNode(o.cs[ci], si, t); touch(o); sound('pick'); return nodeDrag(o, ci, i, p, true);
    }
  }
  if (only) return null; const h = hit(p); M.select(h ? [h.id] : []); if (h && S.sel.length > 1) { S.sel = [h.id]; emit('sel'); } return null;
}
function freeShape(o) { const was = M.nameOf(o); M.toPath(o); toast(`${was} is now a free shape. Press Undo if you want its sliders back.`); emit('sel'); }
function nodeDrag(o, ci, i, p, made) {
  S.nodeSel = [ci, i]; emit('ui'); let go = false, a = null;
  return { move(q) {
    if (!go && dist(p, q) < px(3)) return; if (!go) { go = true; if (o.k !== 'line' && (o.k !== 'path' || o.pulls?.length)) freeShape(o); S.nodeSel = [ci, i]; goLive([o]); }
    if (o.k === 'line' && !o.closed && (i === 0 || i === o.pts.length - 1)) q = stick(q, o.id) || q;
    const l = ap(inv(mat(o)), q); if (o.k === 'line') o.pts[i] = l; else { const n = o.cs[ci].n[i]; a ||= [l[0] - n[0], l[1] - n[1]]; const dx = l[0] - n[0], dy = l[1] - n[1]; for (let k = 0; k < 6; k += 2) { n[k] += dx; n[k + 1] += dy; } } touch(o); dirty = true; emit('num');
  }, up() { if (go || made) { M.recentre(o); commit(); emit('ui'); } } };
}
function handleDrag(o, n, k, I) { const sm = M.isSmooth(n); goLive([o]); return { move(q, e) { const l = ap(I, q); n[k] = l[0]; n[k + 1] = l[1]; if (sm && !e.altKey) { const j = 6 - k, L = Math.hypot(n[j] - n[0], n[j + 1] - n[1]), d = Math.hypot(l[0] - n[0], l[1] - n[1]) || 1; n[j] = n[0] - (l[0] - n[0]) / d * L; n[j + 1] = n[1] - (l[1] - n[1]) / d * L; } touch(o); dirty = true; }, up() { M.recentre(o); commit(); } }; }

// ---------- paint ----------
export function applyPaint(o, tab = S.paintTab) { const b = M.clone(S.brush[tab]); if (tab === 'fill') { if (o.k === 'line' && !o.closed) { o.stroke = { ...o.stroke, color: b.a }; } else o.fill = b.t === 'img' ? o.fill : b; } else o[tab] = { ...b, on: true }; if (tab === 'stroke' || tab === 'fill') touch(o); }
function paintDown(p) {
  const done = new Set(), go = q => { const o = hit(q); if (!o || done.has(o.id)) return; done.add(o.id); applyPaint(o); S.sel = [o.id]; emit('sel'); dirty = true; sound('paint'); }; go(p); if (!done.size) { M.select([]); return null; }
  return { move: go, up: commit };
}

// ---------- connect: grab an edge, drop it on another edge ----------
function connectDown(p) {
  const o = hitNear(p); if (!o) { M.select([]); return null; } M.select([o.id]); const s = selected(), ids = new Set(S.sel), A = edgeOf(o, p), a0 = A.straight ? A.mid : A.p, snap = M.snapshot(s), K = S.connect, sw = q => q.stroke.on ? q.stroke.w / 2 : 0; let B = null, go = false, last = null; goLive(s);
  return { move(q) {
    if (!go && dist(p, q) < px(4)) return; go = true; B = null; let bd = px(45);
    for (const t of S.doc.objs) { if (ids.has(t.id) || t.hide) continue; const b = M.worldBox(t); if (q[0] < b.x0 - bd || q[0] > b.x1 + bd || q[1] < b.y0 - bd || q[1] > b.y1 + bd) continue; const e = edgeOf(t, q); if (e && (e.d < bd || G.inside(e.polys, q))) { B = e; bd = Math.min(bd, e.d); } }
    if (!B) { M.transform(snap, { t: [q[0] - p[0], q[1] - p[1]] }); dirty = true; emit('num'); return; }
    const d = K.turn ? deg(Math.atan2(-B.n[1], -B.n[0]) - Math.atan2(A.n[1], A.n[0])) : 0, both = A.straight && B.straight, k = K.size && both ? clamp(B.len / A.len, .05, 20) : 1; let at = B.p;
    if (both) { if (K.size) at = B.mid; else { const u = (B.p[0] - B.mid[0]) * B.tan[0] + (B.p[1] - B.mid[1]) * B.tan[1], e = (B.len - A.len) / 2; let v = u, vd = px(14); for (const c of [0, e, -e]) if (Math.abs(u - c) < vd) { vd = Math.abs(u - c); v = c; } at = [B.mid[0] + B.tan[0] * v, B.mid[1] + B.tan[1] * v]; } }
    else if (!B.straight) for (const c of xf(geo(B.o).cs, mat(B.o))) for (const n of c.n) if (dist(n, at) < px(10)) at = [n[0], n[1]];
    const gap = K.gap + sw(B.o) + sw(o) * k, to = [at[0] + B.n[0] * gap, at[1] + B.n[1] * gap]; M.transform(snap, { pivot: a0, d, s: k, t: [to[0] - a0[0], to[1] - a0[1]] }); last = { to, k }; dirty = true; emit('num');
  }, draw() { if (B) drawEdge({ p: B.p, seg: B.seg }); if (go) badge([scr(frame(s).c)[0], scr(frame(s).c)[1]], degText(frame(s).r)); },
    up() {
      if (!go) return; if (!B) { commit(); return; }
      if (K.mold && A.straight && !B.straight && K.turn && K.gap === 0 && s.length === 1 && B.polys[0].c) { // push in until the whole edge touches, then trim to the curve
        const L = A.len * last.k, off = sw(B.o); let deep = 0; for (let i = 0; i <= 20; i++) { const u = (i / 20 - .5) * L * .98, a = [last.to[0] + B.tan[0] * u, last.to[1] + B.tan[1] * u], b = [a[0] - B.n[0] * L * 1.5, a[1] - B.n[1] * L * 1.5]; let m = 2; for (const P of B.polys) for (let j = 0; j + 1 < P.pts.length; j++) { const t = M.cross(a, b, P.pts[j], P.pts[j + 1]); if (t >= 0 && t < m) m = t; } if (m < 2) deep = Math.max(deep, m * L * 1.5 - off); }
        if (deep > .05) { o.x -= B.n[0] * deep; o.y -= B.n[1] * deep; let k = geo(B.o).solid; if (B.o.stroke.on && !M.isLine(B.o)) k = G.union(k, G.outline(geo(B.o).cs, B.o.stroke.w)); M.erase(xf(k, mat(B.o)), [o]); }
      }
      if (K.fuse) { if (!byId(o.id)) return commit(); M.fuse('union', [B.o, ...s.filter(q => byId(q.id))]); } else { commit(); sound('snap'); } emit('sel');
    } };
}

// ---------- pull: grow a spike, horn or bump out of an edge ----------
function pullPts(o, u) { const m = mat(o), L = dist(u.b, u.t) || 1, nx = -(u.t[1] - u.b[1]) / L, ny = (u.t[0] - u.b[0]) / L; return { b: ap(m, u.b), t: ap(m, u.t), w1: ap(m, [u.b[0] + nx * u.w / 2, u.b[1] + ny * u.w / 2]), w2: ap(m, [u.b[0] - nx * u.w / 2, u.b[1] - ny * u.w / 2]) }; }
function drawPulls(o) {
  if (!o) return; trace(o, C.acc, 1.5);
  (o.pulls || []).forEach((u, i) => { const q = pullPts(o, u), on = i === S.pullSel, b = scr(q.b), t = scr(q.t); ux.lineWidth = on ? 3 : 1.5; ux.strokeStyle = on ? C.ink : C.acc; line([b, t]); ux.stroke(); if (on) { line([scr(q.w1), scr(q.w2)]); ux.stroke(); dot(scr(q.w1), 6, C.ink, C.panel); dot(scr(q.w2), 6, C.ink, C.panel); } dot(b, 5, C.panel, C.acc); dot(t, on ? 10 : 7, C.acc, on ? C.ink : C.accInk); if (on) badge([t[0], t[1] - 30], `${Math.round(dist(u.b, u.t))} long`); });
}
function pullDown(p) {
  let o = selected()[0]; if (S.sel.length > 1) o = null;
  if (o?.pulls) { const near = (q, d = 13) => dist(q, p) < px(d); for (let i = o.pulls.length - 1; i >= 0; i--) { const q = pullPts(o, o.pulls[i]); if (near(q.t)) return pullDrag(o, i, 't'); if (i === S.pullSel && (near(q.w1) || near(q.w2))) return pullDrag(o, i, 'w'); if (near(q.b, 9)) return pullDrag(o, i, 'b'); } }
  const h = (o && !o.lock && G.nearest(geo(o).polys, ap(inv(mat(o)), p)).d < px(18) && o) || hitNear(p); if (!h) { M.select([]); return null; }
  if (S.sel.length !== 1 || S.sel[0] !== h.id) { S.sel = [h.id]; S.pullSel = -1; emit('sel'); } o = h;
  return pullDrag(o, -1, 't', p);
}
function pullDrag(o, i, what, p) {
  S.pullSel = i; emit('ui'); let go = i >= 0; if (go) goLive([o]); const K = S.pull;
  return { move(q) {
    if (!go) { // first real movement: plant the new pull-out
      if (dist(p, q) < px(6)) return; go = true; if (M.isLine(o)) M.lineToShape(o); let l = ap(inv(mat(o)), p), n = G.nearest(geo(o).polys, l); if (o.pulls?.length && G.nearest(geo(o).basePolys, [n.x, n.y]).d > 1) { M.toPath(o); n = G.nearest(geo(o).polys, ap(inv(mat(o)), p)); }
      o.pulls = [...(o.pulls || []), { b: [n.x, n.y], t: [n.x, n.y], w: K.width, kind: K.kind, n: K.copies, m: K.mirror }]; S.pullSel = i = o.pulls.length - 1; goLive([o]); emit('sel'); S.pullSel = i; emit('ui');
    }
    const l = ap(inv(mat(o)), q), u = { ...o.pulls[i] };
    if (what === 't') u.t = l; else if (what === 'w') { const L = dist(u.b, u.t) || 1; u.w = K.width = Math.max(2, Math.round(2 * Math.abs((l[0] - u.b[0]) * -(u.t[1] - u.b[1]) + (l[1] - u.b[1]) * (u.t[0] - u.b[0])) / L)); emit('ui'); } else { const n = G.nearest(geo(o).basePolys, l), d = [u.t[0] - u.b[0], u.t[1] - u.b[1]]; u.b = [n.x, n.y]; u.t = [n.x + d[0], n.y + d[1]]; }
    o.pulls = o.pulls.map((v, j) => j === i ? u : v); touch(o); dirty = true; emit('num');
  }, up() { if (!go) return; if (what === 't' && dist(o.pulls[i].b, o.pulls[i].t) < px(5)) { o.pulls = o.pulls.filter((_, j) => j !== i); S.pullSel = -1; touch(o); } commit(); emit('ui'); sound('snap'); } };
}

// ---------- mouse ----------
const DOWN = { select: selectDown, nodes: nodeDown, shape: shapeDown, line: lineDown, eraser: eraserDown, text: textDown, paint: paintDown, connect: connectDown, pull: pullDown };
export function setTool(t) { if (drag) return; S.tool = t; S.nodeSel = null; S.pullSel = -1; hover = null; if (t === 'nodes' && S.sel.length > 1) S.sel = []; emit('tool'); emit('sel'); cursor(); redraw(); }
function hoverAt(p) {
  hover = null; let c = 'default'; const m = scr(p);
  if (S.tool === 'select') {
    const s = selected(); if (s.length && !s.every(o => o.lock)) { const h = handles(frame(s)); if (dist(m, h.rot) < 17) c = 'grab'; else { const k = h.list.find(k => dist(m, k.p) < 16); if (k) c = arrowCursor(k.a); } }
    if (c === 'default') { const o = hit(p); if (o) { hover = { o }; c = 'move'; } }
  } else if (S.tool === 'connect') { const o = hitNear(p); if (o) { const e = edgeOf(o, p); hover = { o, edge: { p: e.straight ? e.mid : e.p, seg: e.seg } }; c = 'grab'; } }
  else if (S.tool === 'pull') { const o = hitNear(p); if (o) { const e = edgeOf(o, p); hover = { o, edge: { p: e.p } }; } c = 'crosshair'; }
  else if (S.tool === 'paint') { const o = hit(p); hover = { o, ring: p, r: 11, color: S.brush[S.paintTab].color || S.brush.fill.a }; c = 'none'; }
  else if (S.tool === 'eraser') { hover = { ring: p, r: Math.max(2, S.eraser.w * S.view.z / 2), color: C.bad }; c = 'crosshair'; }
  else if (S.tool === 'line') { const q = stick(p); if (q) hover = { edge: { p: q } }; c = 'crosshair'; }
  else if (S.tool === 'nodes') { const o = hit(p); if (o) hover = { o }; }
  else c = S.tool === 'text' ? 'text' : 'crosshair';
  ui.style.cursor = space ? 'grab' : c;
}
const cursor = () => { ui.style.cursor = space ? 'grab' : S.tool === 'select' ? 'default' : 'crosshair'; };
export const busy = () => !!drag;
export function initStage() {
  art = document.getElementById('art'); ui = document.getElementById('ui'); ax = art.getContext('2d', { alpha: false }); ux = ui.getContext('2d');
  const box = ui.parentElement; new ResizeObserver(() => { const w = box.clientWidth, h = box.clientHeight, first = !W; D = window.devicePixelRatio || 1; if (!w || !h) return; const fitted = S.doc && !first; const c = fitted ? viewCentre() : null; W = w; H = h; for (const k of [art, ui]) { k.width = Math.round(W * D); k.height = Math.round(H * D); k.style.width = W + 'px'; k.style.height = H + 'px'; } cache = null; if (!S.doc) return; if (first || needFit) { needFit = false; fitPage(); } else { S.view.x = W / 2 - c[0] * S.view.z; S.view.y = H / 2 - c[1] * S.view.z; } dirty = uiDirty = true; awake = false; tick(performance.now()); }).observe(box);
  ui.addEventListener('pointerdown', e => {
    document.activeElement?.blur?.(); if (drag) return; ui.setPointerCapture(e.pointerId); const p = toWorld(e);
    if (e.button === 1 || space || e.button === 2) { const v = { ...S.view }, x = e.clientX, y = e.clientY; drag = { pan: true, cursor: 'grabbing', raw(ev) { S.view = { z: v.z, x: v.x + ev.clientX - x, y: v.y + ev.clientY - y }; dirty = true; emit('zoom'); }, up() { } }; ui.style.cursor = 'grabbing'; e.preventDefault(); return; }
    if (e.button) return; drag = DOWN[S.tool](p, e) || null; if (drag?.cursor) ui.style.cursor = drag.cursor; redraw();
  });
  ui.addEventListener('pointermove', e => { const p = toWorld(e); if (drag) { if (drag.raw) drag.raw(e); else drag.move(p, e); } else hoverAt(p); redrawUI(); });
  const end = e => { if (!drag) return; const d = drag; drag = null; guides = []; endLive(); d.up(); redraw(); if (e.type === 'pointerup') hoverAt(toWorld(e)); };
  ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end); ui.addEventListener('pointerleave', () => { hover = null; redrawUI(); }); ui.addEventListener('contextmenu', e => e.preventDefault());
  ui.addEventListener('wheel', e => { e.preventDefault(); if (drag && !drag.pan) return; const b = ui.getBoundingClientRect(); zoomBy(Math.pow(1.0016, -e.deltaY), e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  ui.addEventListener('dblclick', e => { if (S.tool !== 'select') return; const o = hit(toWorld(e)); if (!o) return; if (o.g && S.sel.length > 1) { S.sel = [o.id]; emit('sel'); redraw(); } else if (o.k === 'text') emit('editText'); else setTool('nodes'); });
  addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|TEXTAREA|BUTTON|SELECT/.test(document.activeElement?.tagName)) { space = true; if (!drag) ui.style.cursor = 'grab'; e.preventDefault(); } }); addEventListener('keyup', e => { if (e.code === 'Space') { space = false; cursor(); } }); addEventListener('blur', () => { space = false; });
  document.addEventListener('visibilitychange', redraw); on('draw', redraw); on('sel', redraw); on('fused', o => { burst(o); sound('fuse'); }); on('erased', () => sound('erase'));
}
let needFit = false; export const fitSoon = () => { if (W && ui.parentElement.clientWidth) fitPage(); else needFit = true; };
