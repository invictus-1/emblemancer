// The Animation tab: the player, the time line with its nodes, the switches, and moving, turning and sizing shapes on the page. The drawing itself never changes here.
import * as M from './model.js';
import { S, on, emit, toast, selected, byId } from './model.js';
import * as G from './geom.js';
import * as Mir from './mirror.js';
import { WARPS, goWild } from './warp.js';
import { STILL } from './render.js';
import { KINDS, EASE, PLAY, at, sorted, reel, player, inherit, retime, pose, paint, when, total } from './animate.js';
import { h, btn, icon, slider, seg, toggle, counter, openMid } from './panels.js';
import { setFilm, playFilm, stopFilm, filmFrame, redraw, redrawUI, setTool, hitObj, busy, fitPage, resizeStage } from './stage.js';
import { set, sound } from './settings.js';
const { ap, inv, trs, dist, clamp, rad, deg, normDeg } = G, { abs, min, max, round } = Math;

const A = { on: false, id: null, t: 0, kind: 'move', nodes: [], play: null, zoom: 1, path: true, made: null }; // nodes: the picked ones. made: an animation that was started by itself and is still empty
const $ = s => document.querySelector(s), el = {}, SAME = .02, LONGEST = 120;
export const isOpen = () => A.on;
export const current = () => S.doc?.anims?.find(a => a.id === (A.on ? A.id : S.doc.film)) || S.doc?.anims?.[0] || null;
const cur = () => S.doc.anims.find(a => a.id === A.id), track = id => cur()?.tracks[id] || [], sec = t => (round(t * 100) / 100).toFixed(2);
const every = () => Object.entries(cur().tracks).filter(([id]) => byId(id)).flatMap(([id, l]) => l.map(n => ({ id, n }))), picked = () => { const s = new Set(A.nodes); return every().filter(q => s.has(q.n.i)); };

// ---------- the player ----------
let P = null, text = [];
function build() { // the moving copies of every shape. The ones that did not change are kept, with their glow
  const was = P, old = new Map((was?.items || []).map((i, k) => [i.o.id, { i, t: text[k] }])); P = player(reel(S.doc, cur(), { refs: true })); text = P.items.map(i => M.packObj(i.o)); const all = text.length === was?.items.length && text.every((t, k) => old.get(P.items[k].o.id)?.t === t);
  P.items.forEach((i, k) => { const w = old.get(i.o.id); if (w && w.i.o === i.o && w.t === text[k] && (!i.o.fs || all)) inherit(i, w.i); });
}
const item = id => P.items.find(i => i.o.id === id), body = o => { const i = item(o.id); return i?.c ? i.q || o : i?.apart && i.q || o; }, state = id => { const i = item(id); return i?.c ? at(i.c, A.t) : null; };
let timer = 0, beat = 0;
const film = {
  paint: (ctx, z) => paint(ctx, P, A.t, z, STILL + (A.play ? A.play.from + (performance.now() - A.play.began) / 1000 * A.play.speed : A.t)),
  again: () => { clearTimeout(timer); if (A.play) timer = setTimeout(() => { if (A.play && !document.hidden) playFilm({ r: A.play.r ||= reel(S.doc, cur(), { ready: true, refs: true }), from: A.play.from, dir: A.play.dir, speed: A.play.speed, began: performance.timeOrigin + A.play.began }); }, 150); }, // once nothing has changed for a moment, the helper takes over
  ui: k => { if (!A.play) overlay(k); }, down, hover,
};
export function start(dir = 1, speed = 1) {
  if (busy()) return; if (!every().length) return toast('Add a node first. Click a shape, move the time line, then drag the shape.'); const a = cur(); cancelAnimationFrame(beat); if (P.play === 'once' && dir > 0 && A.t >= a.len - .005) A.t = 0;
  A.play = { dir, speed, from: A.t, began: performance.now(), r: A.play?.r }; document.body.classList.add('rolling'); redraw(); film.again(); bar(); beat = requestAnimationFrame(tick);
}
function tick(now) {
  const p = A.play; if (!p) return; const s = p.from + max(0, now - p.began) / 1000 * p.speed * p.dir; A.t = when(P, s); if (P.play === 'once' && (p.dir > 0 ? s >= P.len : s <= 0)) return stop(); filmFrame(now); head(); beat = requestAnimationFrame(tick);
}
export function stop() { if (!A.play) return; A.play = null; clearTimeout(timer); cancelAnimationFrame(beat); stopFilm(); document.body.classList.remove('rolling'); A.t = round(A.t * 100) / 100; here(); redraw(); render(); }
const roll = () => { if (A.play) stop(); else start(); sound('tick'); }, quick = d => { const p = A.play; sound('tick'); start(d, p?.dir === d && p.speed === 2 ? 4 : 2); };
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

// ---------- time ----------
function go(t, keep) { if (A.play) stop(); A.t = clamp(round(t * 100) / 100, 0, cur().len); if (!keep) here(); head(); redraw(); }
function here() { const k = sorted(S.sel.flatMap(track)).filter(n => abs(n.t - A.t) < SAME), l = k.filter(n => n.k === A.kind); const now = (l.length ? l : k.filter(n => n.k === k[0].k)).map(n => n.i); if (now.join() === A.nodes.join()) return; A.nodes = now; if (now.length) A.kind = l.length ? A.kind : k[0].k; render(); } // the nodes at this moment are the ones the switches work on
const jump = d => { stop(); const l = [...new Set((S.sel.length ? S.sel.flatMap(track) : every().map(q => q.n)).map(n => n.t))].sort((a, b) => a - b), t = d > 0 ? l.find(t => t > A.t + SAME) ?? cur().len : l.filter(t => t < A.t - SAME).pop() ?? 0; go(t); sound('tick'); };

// ---------- changing nodes ----------
function twins(ids) { // with the mirror on, the other half does the same, mirrored
  const a = cur(); for (const id of ids) { const o = byId(id); if (o?.tw) for (const t of Mir.twins(o)) if (!ids.includes(t.id)) { const l = M.flipMoves(M.clone(track(id)), (o.tf || 0) ^ (t.tf || 0)).map(n => ({ ...n, i: n.i.split('/')[0] + '/' + t.id })); if (l.length) a.tracks[t.id] = l; else delete a.tracks[t.id]; } }
}
const whole = ids => [...new Set(ids.flatMap(id => { const o = byId(id); return o ? [id, ...Mir.twins(o).map(t => t.id)] : []; }))];
function live(ids = S.sel) { twins(ids); let loose = false; for (const id of whole(ids)) { const i = item(id); if (i) { if (i.o.fs && !i.apart) loose = true; retime(P, i, track(id)); } else loose = true; } if (loose) build(); redraw(); places(); } // while the mouse still moves
function done(ids = S.sel) { const a = cur(); twins(ids); for (const id in a.tracks) { if (a.tracks[id].length) a.tracks[id] = sorted(a.tracks[id]); else delete a.tracks[id]; } A.made = null; S.doc.film = A.id; build(); M.commit(); redraw(); render(); }
const change = (f, live1) => { stop(); const l = picked(), ids = [...new Set(l.map(q => q.id))]; l.forEach(q => f(q.n)); if (live1) live(ids); else done(ids); };
const centreOf = l => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of l.flatMap(corners)) { x0 = min(x0, p[0]); y0 = min(y0, p[1]); x1 = max(x1, p[0]); y1 = max(y1, p[1]); } return [(x0 + x1) / 2, (y0 + y1) / 2]; };
const corners = q => { const b = M.seen(q).b, m = M.mat(q); return [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(p => ap(m, p)); };
function ensure(o, k, mid) { // the node of this kind at this moment. A new one keeps the shape exactly where it is now
  const l = cur().tracks[o.id] ||= [], old = l.find(n => n.k === k && abs(n.t - A.t) < SAME); if (old) return old; const s = state(o.id), same = sorted(l.filter(n => n.k === k)), near = same.find(n => n.t > A.t) || same[same.length - 1], n = { i: M.newId(), t: A.t, k }, off = mid ? [mid[0] - o.x - (s?.move[0] || 0), mid[1] - o.y - (s?.move[1] || 0)] : [0, 0], r = round1;
  if (k === 'move') { n.x = r(s?.move[0] || 0); n.y = r(s?.move[1] || 0); } else if (k === 'turn') { n.a = r(s?.a || 0); n.px = r(near ? near.px : off[0]); n.py = r(near ? near.py : off[1]); if (near?.up) n.up = 1; } else { n.x = s?.size[0] ?? 1; n.y = s?.size[1] ?? 1; n.px = r(near ? near.px || 0 : off[0]); n.py = r(near ? near.py || 0 : off[1]); }
  if (near?.e && near.e !== 'jump') n.e = near.e; l.push(n); return n;
}
const round1 = v => round(v * 100) / 100, able = () => selected().filter(o => !o.lock && item(o.id)), shared = l => l.length > 1 ? centreOf(l.map(body)) : null;
function ensureAll(k) { const l = able(), mid = shared(l), n = l.map(o => ensure(o, k, mid)); A.nodes = n.map(q => q.i); return n; }
function newNode() {
  stop(); const l = able(); if (!l.length) return toast(S.sel.length ? 'This shape is locked. Unlock it in Layers first.' : 'Click a shape first. Then press New Node.');
  if (l.every(o => track(o.id).some(n => n.k === A.kind && abs(n.t - A.t) < SAME))) return toast(`There already is a ${KINDS[A.kind]} Node at ${sec(A.t)} seconds. Move the time line first.`); ensureAll(A.kind); sound('place'); done();
}
function drop() { const l = picked(); if (!l.length) return toast('Click a node first.'); stop(); const s = new Set(A.nodes), ids = [...new Set(l.map(q => q.id))]; for (const id of ids) cur().tracks[id] = track(id).filter(n => !s.has(n.i)); A.nodes = []; sound('erase'); done(ids); }
let clip = null; // copied nodes
const copy = () => { const l = picked(); if (!l.length) return toast('Click a node first.'); const t = min(...l.map(q => q.n.t)); clip = l.map(q => ({ id: q.id, n: { ...M.clone(q.n), t: q.n.t - t } })); toast('Nodes copied. Move the time line, then press Paste.'); render(); };
function paste() {
  if (!clip) return; stop(); const from = [...new Set(clip.map(q => q.id))], to = from.length === 1 && able().length ? able().map(o => o.id) : from.filter(byId), made = [], a = cur(); if (!to.length) return toast('Click a shape first.');
  for (const id of to) for (const q of clip) { if (from.length > 1 && q.id !== id) continue; const n = { ...M.clone(q.n), i: M.newId(), t: round1(q.n.t + A.t) }; if (n.t > a.len) continue; a.tracks[id] = [...(a.tracks[id] || []).filter(o => o.k !== n.k || abs(o.t - n.t) >= SAME), n]; made.push(n.i); }
  if (!made.length) return toast('There is no room after this moment. Make the animation longer first.'); A.nodes = made; sound('place'); done(to);
}

// ---------- on the page ----------
const hit = p => { for (let i = P.items.length - 1; i >= 0; i--) { const q = P.items[i], b = body(q.o); if (!q.o.lock && !b.hide && hitObj(b, p)) return q.o; } return null; };
function frame(l) { // the box around the picked shapes, where they are now
  const q = l.map(body); if (!q.length) return null; if (q.length > 1) { const P = q.flatMap(corners), x = P.map(p => p[0]), y = P.map(p => p[1]), a = [min(...x), min(...y)], b = [max(...x), max(...y)]; return { c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w: b[0] - a[0], h: b[1] - a[1], r: 0, sides: false }; }
  const o = q[0], b = M.seen(o).b, z = o.z || [1, 1]; return { c: ap(M.mat(o), [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]), w: (b.x1 - b.x0) * abs(z[0]), h: (b.y1 - b.y0) * abs(z[1]), r: o.r, sides: true };
}
const near = (a, b, d) => dist(a, b) * S.view.z < d;
function pivot(l) { // where the rotator is now, on the page
  const o = l[0], s = state(o.id); if (track(o.id).some(n => n.k === 'turn')) return [o.x + s.move[0] + s.piv.px, o.y + s.move[1] + s.piv.py]; return shared(l) || [o.x + (s?.move[0] || 0), o.y + (s?.move[1] || 0)];
}
let grip = null; // the handles, as they were last drawn
function route(o) { const i = item(o.id); if (!i?.c || !(i.c.move || i.c.turn)) return []; const N = min(240, round(P.len * 30)), l = []; for (let k = 0; k <= N; k++) { const s = at(i.c, P.len * k / N); l.push([o.x + s.x, o.y + s.y]); } return l; }
const spotOf = o => { const s = state(o.id); return [o.x + (s?.x || 0), o.y + (s?.y || 0)]; };
const stops = o => { const i = item(o.id); return i?.c ? track(o.id).filter(n => n.k === 'move').map(n => { const s = at(i.c, n.t); return { n, p: [o.x + s.x, o.y + s.y] }; }) : []; };
const COLOR = { move: '--n-move', turn: '--n-turn', size: '--n-size' }, tint = k => getComputedStyle(document.body).getPropertyValue(COLOR[k]).trim() || '#36f06c';
const gem = (ux, k, p, r, fill, edge) => { ux.beginPath(); if (k === 'turn') ux.arc(p[0], p[1], r, 0, G.TAU); else if (k === 'size') ux.rect(p[0] - r * .85, p[1] - r * .85, r * 1.7, r * 1.7); else { const q = r * 1.25; ux.moveTo(p[0], p[1] - q); ux.lineTo(p[0] + q, p[1]); ux.lineTo(p[0], p[1] + q); ux.lineTo(p[0] - q, p[1]); ux.closePath(); } ux.fillStyle = fill; ux.fill(); ux.strokeStyle = edge; ux.lineWidth = 2; ux.stroke(); };
let note = null; // the little label while dragging
function overlay({ ux, scr, line, dot, knobDot, badge, handles, arrowKnob, turnIcon, C, guides }) {
  const l = able(), mine = tint(A.kind); grip = null; const trace = (q, color, w, dash) => { const m = M.mat(q), k = Math.sqrt(abs(m[0] * m[3] - m[1] * m[2])) || 1; ux.save(); ux.translate(S.view.x, S.view.y); ux.scale(S.view.z, S.view.z); ux.transform(...m); ux.strokeStyle = color; ux.lineWidth = w / S.view.z / k; if (dash) ux.setLineDash([6 / S.view.z / k, 5 / S.view.z / k]); ux.stroke(M.seen(q).path); ux.restore(); };
  for (const [a, b] of guides) { ux.strokeStyle = C.acc; ux.lineWidth = 1; line([scr(a), scr(b)]); ux.stroke(); } if (!l.length) return;
  if (A.path) for (const o of l.slice(0, 12)) { const r = route(o); if (r.length && r.some(p => dist(p, r[0]) > 1)) { ux.globalAlpha = .75; line(r.map(scr)); ux.strokeStyle = mine; ux.lineWidth = 2; ux.setLineDash([2, 6]); ux.lineCap = 'round'; ux.stroke(); ux.setLineDash([]); ux.globalAlpha = 1; ux.globalAlpha = .4; trace(o, C.dim, 1.5, true); ux.globalAlpha = 1; for (const s of stops(o)) { const on = A.nodes.includes(s.n.i), p = scr(s.p); gem(ux, 'move', p, on ? 7 : 5, tint('move'), on ? C.ink : C.accInk); } } }
  const f = frame(l); l.forEach(o => trace(body(o), mine, l.length > 1 ? 1 : 1.5)); const g = grip = handles(f); ux.strokeStyle = mine; ux.lineWidth = 1.5; line(g.box, true); ux.stroke();
  if (A.kind === 'size') g.list.forEach(arrowKnob);
  if (A.kind === 'turn') {
    const v = scr(pivot(l)), c = scr(f.c); if (dist(v, c) > 6) { ux.globalAlpha = .6; line([v, c]); ux.setLineDash([4, 4]); ux.stroke(); ux.beginPath(); ux.arc(v[0], v[1], dist(v, c), 0, G.TAU); ux.globalAlpha = .25; ux.stroke(); ux.setLineDash([]); ux.globalAlpha = 1; }
    line([g.stem, g.rot]); ux.strokeStyle = mine; ux.stroke(); knobDot(g.rot, 12, mine, C.accInk); ux.strokeStyle = '#04130a'; ux.lineWidth = 2; ux.save(); ux.translate(...g.rot); ux.stroke(turnIcon); ux.restore();
    knobDot(v, 9, C.panel, mine); dot(v, 3, mine); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { line([[v[0] + x * 9, v[1] + y * 9], [v[0] + x * 16, v[1] + y * 16]]); ux.strokeStyle = mine; ux.lineWidth = 2.5; ux.stroke(); }
  }
  if (note) badge([g.c[0], max(...g.box.map(p => p[1])) + 34], note, C.ink, C.bg);
}
const ctrl = e => e.ctrlKey || e.metaKey, step = (v, n) => round(v / n) * n;
function drag(p, begin, move, cursor) { let started = false; return { cursor, move(q, e) { if (!started) { if (near(p, q, 3)) return; started = true; begin(); } move(q, e); live(); }, up() { note = null; if (started) { sound('snap'); done(); } } }; }
function down(p, e) {
  if (A.play) stop(); pose(P, A.t); const l = able(), m = [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y], d = (q, r) => q && Math.hypot(q[0] - m[0], q[1] - m[1]) < r;
  if (l.length && grip) {
    if (A.kind === 'turn') { const v = pivot(l); if (near(v, p, 17)) return moveRotator(p, l); if (d(grip.rot, 17)) return turn(p, l); }
    if (A.kind === 'size') { let k = null, b = 16; for (const q of grip.list) { const r = Math.hypot(q.p[0] - m[0], q.p[1] - m[1]); if (r < b) { b = r; k = q; } } if (k) return resize(p, l, k); }
    if (A.kind === 'move' && A.path) for (const o of l) for (const s of stops(o)) if (near(s.p, p, 11) && abs(s.n.t - A.t) >= SAME && !near(s.p, spotOf(o), 14)) { go(s.n.t); sound('pick'); return shove(p, able()); }
  }
  const o = hit(p); if (!o) { if (!e.shiftKey) { M.select([]); } return null; }
  if (e.shiftKey) { M.select([o.id], true); return null; } if (!S.sel.includes(o.id)) { M.select([o.id]); sound('pick'); } const q = able(); if (!q.length) return null;
  return A.kind === 'move' ? shove(p, q) : A.kind === 'turn' ? turn(p, q) : resize(p, q, null);
}
function shove(p, l) { // a Move Node
  let n = [], from = [], c0 = null, lines = [[], []]; return drag(p, () => { c0 = frame(l).c; n = ensureAll('move'); from = n.map(q => [q.x, q.y]); const o = l[0], s = state(o.id), home = [c0[0] - from[0][0], c0[1] - from[0][1]]; lines = [0, 1].map(i => [i ? S.doc.h / 2 : S.doc.w / 2, home[i], ...track(o.id).filter(q => q.k === 'move' && q !== n[0]).map(q => home[i] + (i ? q.y : q.x))]); }, (q, e) => {
    const t = [q[0] - p[0], q[1] - p[1]]; if (ctrl(e)) { const a = step(deg(Math.atan2(t[1], t[0])), 45), k = step(Math.hypot(...t) * Math.cos(rad(deg(Math.atan2(t[1], t[0])) - a)), 10); t[0] = Math.cos(rad(a)) * k; t[1] = Math.sin(rad(a)) * k; }
    else if (S.magnet) for (const i of [0, 1]) { let b = 7 / S.view.z, to = null; for (const v of lines[i]) if (abs(c0[i] + t[i] - v) < b) { b = abs(c0[i] + t[i] - v); to = v - c0[i]; } if (to != null) t[i] = to; }
    n.forEach((k, i) => { k.x = round1(from[i][0] + t[0]); k.y = round1(from[i][1] + t[1]); }); note = `${round(n[0].x)}, ${round(n[0].y)}`;
  }, 'move');
}
const turnText = a => `${round(a)}°` + (abs(a) >= 360 ? `  ·  ${round1(a / 360)} turns` : '');
function turn(p, l) { // a Rotator Node: the shape goes around the rotator. It can go around more than once
  let n = [], from = [], v = null, last = 0, sum = 0; return drag(p, () => { n = ensureAll('turn'); from = n.map(q => q.a); live(); v = pivot(l); last = deg(Math.atan2(p[1] - v[1], p[0] - v[0])); }, (q, e) => {
    const a = deg(Math.atan2(q[1] - v[1], q[0] - v[0])); let d = normDeg(a - last); if (d > 180) d -= 360; sum += d; last = a; let to = from[0] + sum; const k = step(to, 45); if (ctrl(e)) to = step(to, 15); else if (S.magnet && abs(to - k) < 2.5) to = k; else to = round(to); n.forEach((t, i) => { t.a = round1(from[i] + to - from[0]); }); note = turnText(n[0].a);
  }, 'grabbing');
}
function moveRotator(p, l) { // Ctrl: only on corners and middles
  let n = [], from = [], v = null, spots = []; return drag(p, () => { v = pivot(l); n = ensureAll('turn'); from = n.map(q => [q.px, q.py]); spots = [[S.doc.w / 2, S.doc.h / 2], frame(l).c]; for (const i of P.items.slice(0, 80)) { const b = body(i.o); if (b.hide) continue; const m = M.mat(b); spots.push(centreOf([b])); for (const c of M.seen(b).cs) if (c.n.length < 60) for (const q of c.n) spots.push(ap(m, q)); } }, (q, e) => {
    let to = [v[0] + q[0] - p[0], v[1] + q[1] - p[1]]; if (ctrl(e) || S.magnet) { let b = ctrl(e) ? Infinity : 9 / S.view.z, s = null; for (const k of spots) { const d = dist(k, to); if (d < b) { b = d; s = k; } } if (s) to = s; } n.forEach((k, i) => { k.px = round1(from[i][0] + to[0] - v[0]); k.py = round1(from[i][1] + to[1] - v[1]); }); note = 'Rotator';
  }, 'move');
}
function resize(p, l, k) { // a Size Node. k: the arrow, or nothing when the shape itself is dragged
  let n = [], from = [], f = null, l0 = null; const loc = q => { const v = ap(trs(0, 0, -f.r), [q[0] - f.c[0], q[1] - f.c[1]]); return v; };
  return drag(p, () => { f = frame(l); l0 = loc(p); n = ensureAll('size'); from = n.map(q => [q.x, q.y]); }, (q, e) => {
    const v = loc(q); let sx = 1, sy = 1; const far = (a, b) => abs(b) < 4 / S.view.z ? 1 : a / b; if (!k) { const d = max(20 / S.view.z, Math.hypot(...l0)); sx = sy = max(.02, 1 + (Math.hypot(...v) - Math.hypot(...l0)) / d); } else if (k.x && k.y && !e.altKey) sx = sy = max(.02, (v[0] * l0[0] + v[1] * l0[1]) / (l0[0] ** 2 + l0[1] ** 2 || 1)); else { if (k.x) sx = max(.02, far(v[0], l0[0])); if (k.y) sy = max(.02, far(v[1], l0[1])); }
    const fit = v => { v = ctrl(e) ? max(.1, step(v, .1)) : S.magnet && abs(v - 1) < .03 ? 1 : v; return round(v * 1000) / 1000; }; n.forEach((t, i) => { t.x = fit(from[i][0] * sx); t.y = sx === sy && from[i][0] === from[i][1] ? t.x : fit(from[i][1] * sy); }); note = pct(n[0]);
  }, k ? null : 'nwse-resize');
}
const pct = n => n.x === n.y ? `${round(n.x * 100)}%` : `${round(n.x * 100)}% × ${round(n.y * 100)}%`;
function hover(p) {
  if (A.play) return null; const l = able(), m = [p[0] * S.view.z + S.view.x, p[1] * S.view.z + S.view.y], d = q => Math.hypot(q[0] - m[0], q[1] - m[1]); if (l.length && grip) { if (A.kind === 'turn') { const v = pivot(l); if (near(v, p, 17)) return { cursor: 'move', spot: v }; if (d(grip.rot) < 17) return { cursor: 'grab', spot: [(grip.rot[0] - S.view.x) / S.view.z, (grip.rot[1] - S.view.y) / S.view.z] }; } if (A.kind === 'size') for (const q of grip.list) if (d(q.p) < 16) return { cursor: 'nwse-resize', spot: [(q.p[0] - S.view.x) / S.view.z, (q.p[1] - S.view.y) / S.view.z] }; }
  return hit(p) ? { cursor: A.kind === 'turn' ? 'grab' : 'move' } : null;
}

// ---------- the time line ----------
const fill = (e, l) => { l.forEach((k, i) => { const c = e.childNodes[i]; if (c === k) return; if (c && !l.includes(c)) c.replaceWith(k); else e.insertBefore(k, c || null); }); while (e.childNodes.length > l.length) e.lastChild.remove(); }; // only touches what is different
let corner = null, scale = { key: '' };
const EDGE = 16, u = t => `calc(${EDGE}px + (100% - ${EDGE * 2}px) * ${t / cur().len})`;
let marks = new Map(), kept = new Map(), crazy = null; // marks: node id → its button. kept: rows of the time line that did not change. crazy: the same for the sliders
const says = n => [`${KINDS[n.k]} Node at ${sec(n.t)} seconds`, n.parts != null && `particles ${n.parts ? 'on' : 'off'}`, n.show != null && (n.show ? 'show' : 'hide'), n.li && 'Initial Light', n.lf != null && `Final Light ${round(n.lf * 100)}%`, n.lo && 'light off', n.warp && 'crazy sliders'].filter(Boolean).join(', ');
const busyNode = n => n.parts != null || n.show != null || n.li || n.lf != null || n.lo || n.warp;
const gemBtn = (n, id) => { const b = h('button', { class: `an-node ${n.k}${A.nodes.includes(n.i) ? ' on' : ''}${busyNode(n) ? ' more' : ''}`, 'data-n': n.i, 'data-id': id, title: says(n), 'aria-label': says(n), style: `left:${u(n.t)}` }, h('i')); marks.set(n.i, b); return b; };
function strip() {
  const a = cur(), s = new Set(S.sel), few = S.sel.length <= 4, rows = [...S.doc.objs].reverse().filter(o => s.has(o.id) || a.tracks[o.id]?.length).slice(0, 150); marks = new Map(); const names = [], lanes = [], old = kept, on = new Set(A.nodes); kept = new Map();
  for (const o of rows) {
    const open = few && s.has(o.id), l = track(o.id), key = `${JSON.stringify(l)}|${open && A.kind}|${s.has(o.id)}|${a.len}|${a.play}|${M.nameOf(o)}|${l.map(n => +on.has(n.i))}`, was = old.get(o.id); if (was?.key === key) { kept.set(o.id, was); names.push(...was.names); lanes.push(...was.lanes); was.marks.forEach(([i, b]) => { b.style.left = u(track(o.id).find(n => n.i === i).t); marks.set(i, b); }); continue; }
    const from = [names.length, lanes.length], keep = () => kept.set(o.id, { key, names: names.slice(from[0]), lanes: lanes.slice(from[1]), marks: l.map(n => [n.i, marks.get(n.i)]) }), c = item(o.id)?.c, extra = c ? [...(c.light?.out || []).filter(q => q.z > q.t).map(q => h('u', { class: 'an-light', style: `left:${u(q.t)};right:calc(100% - ${u(q.z)});--a:${min(1, q.a) * 100}%;--b:${min(1, q.b) * 100}%`, title: 'The light changes here' })), ...gaps(c.show, a.len).map(([x, z]) => h('u', { class: 'an-gone', style: `left:${u(x)};right:calc(100% - ${u(z)})`, title: 'Hidden here' }))] : [];
    if (!open) { names.push(h('div', { class: 'an-name' + (s.has(o.id) ? ' on' : ''), 'data-id': o.id, title: M.nameOf(o) }, h('span', 0, M.nameOf(o)))); lanes.push(h('div', { class: 'an-lane', 'data-id': o.id }, extra, sorted(l).map(n => gemBtn(n, o.id)))); keep(); continue; }
    Object.keys(KINDS).forEach((k, i) => { names.push(h('div', { class: 'an-name on' + (i ? ' sub' : ' top') + (A.kind === k ? ' kind' : ''), 'data-id': o.id, 'data-k': k, title: M.nameOf(o) }, h('span', 0, i ? '' : M.nameOf(o)), h('em', { class: k }, KINDS[k]))); lanes.push(h('div', { class: 'an-lane open' + (i ? '' : ' top'), 'data-id': o.id, 'data-k': k }, i ? [] : extra, sorted(l.filter(n => n.k === k)).map(n => gemBtn(n, o.id)))); }); keep();
  }
  if (!rows.length) { names.push(h('div', { class: 'an-name' })); lanes.push(h('p', { class: 'quiet an-empty' }, 'Click a shape on the page. Then click a time here and drag the shape: that makes a node.')); }
  corner ||= h('div', { class: 'an-corner' }, h('b', 0, 'Shapes'), btn('', 'minus', () => zoom(1 / 1.5), '', 'Show more time'), btn('', 'plus', () => zoom(1.5), '', 'Show less time')); const wide = el.wide.clientWidth, sk = `${a.len}|${A.zoom}|${wide}`; if (scale.key !== sk) scale = { key: sk, e: ruler(a.len, wide) }; fill(el.names, [corner, ...names]); el.area.style.width = A.zoom > 1 ? A.zoom * 100 + '%' : ''; fill(el.area, [scale.e, ...lanes, el.head]); head();
}
const gaps = (l, len) => { if (!l) return []; const out = []; let from = l[0].on ? 0 : null; for (const q of l) { if (q.on && from != null) { if (q.t > from) out.push([from, q.t]); from = null; } else if (!q.on && from == null) from = q.t; } if (from != null && from < len) out.push([from, len]); return out; };
function ruler(len, wide) { const w = max(300, wide * A.zoom), st = [.05, .1, .25, .5, 1, 2, 5, 10, 20, 30].find(s => s / len * w > 52) || 60, out = []; for (let t = 0; t <= len + .001; t += st) out.push(h('span', { style: `left:${u(t)}` }, `${round1(t)}`)); return h('div', { class: 'an-ruler', title: 'Click or drag to go to a moment' }, out); }
const zoom = k => { const f = el.wide.scrollLeft / max(1, el.area.clientWidth); A.zoom = clamp(A.zoom * k, 1, 40); strip(); el.wide.scrollLeft = f * el.area.clientWidth; };
function head() { if (!el.head) return; el.head.style.left = u(A.t); if (el.clock) el.clock.textContent = sec(A.t); }
function places() { for (const { n } of every()) { const b = marks.get(n.i); if (b) b.style.left = u(n.t); } if (every().some(q => !marks.has(q.n.i))) strip(); }
const timeAt = e => { const b = el.area.getBoundingClientRect(); return clamp((e.clientX - b.left - EDGE) / (b.width - EDGE * 2), 0, 1) * cur().len; };
function stripDown(e) {
  if (e.button || e.target.closest('.an-corner')) return; document.activeElement?.blur?.(); const name = e.target.closest('.an-name'); if (name) { if (!name.dataset.id) return; if (name.dataset.k) A.kind = name.dataset.k; if (e.ctrlKey || e.shiftKey) M.select([name.dataset.id], true); else if (S.sel.join() !== name.dataset.id) M.select([name.dataset.id]); render(); return; }
  if (!e.target.closest('.an-area')) return; e.preventDefault(); if (A.play) stop(); const node = e.target.closest('.an-node'), lane = e.target.closest('.an-lane'), x0 = e.clientX, y0 = e.clientY; let moved = false; const track1 = (move, up) => { const m = v => { if (!moved && Math.hypot(v.clientX - x0, v.clientY - y0) < 3) return; moved = true; move(v); }, z = v => { removeEventListener('pointermove', m); removeEventListener('pointerup', z); removeEventListener('pointercancel', z); up(v); }; addEventListener('pointermove', m); addEventListener('pointerup', z); addEventListener('pointercancel', z); };
  if (node) return grab(e, node, track1);
  if (!lane) { go(timeAt(e)); return track1(v => go(timeAt(v), true), () => { here(); }); }
  const box = h('div', { class: 'an-box' }), b0 = el.area.getBoundingClientRect(); track1(v => { const b = el.area.getBoundingClientRect(), x = [x0 - b0.left, v.clientX - b.left].sort((a, c) => a - c), y = [y0 - b0.top, v.clientY - b.top].sort((a, c) => a - c); box.style.cssText = `left:${x[0]}px;width:${x[1] - x[0]}px;top:${y[0]}px;height:${y[1] - y[0]}px`; if (!box.isConnected) el.area.append(box); }, () => {
    if (!moved) { if (lane.dataset.id && !S.sel.includes(lane.dataset.id)) M.select([lane.dataset.id]); if (lane.dataset.k) A.kind = lane.dataset.k; go(timeAt(e)); render(); return; }
    const r = box.getBoundingClientRect(), got = [...marks].filter(([, b]) => { const q = b.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2; return x > r.left && x < r.right && y > r.top && y < r.bottom; }).map(([i]) => i); box.remove(); A.nodes = got; render();
  });
}
function grab(e, node, track1) { // moving nodes in time: closer together is faster, further apart is slower
  const i = node.dataset.n, id = node.dataset.id, n = track(id).find(q => q.i === i); if (!n) return; const add = e.shiftKey || ctrl(e); let l = A.nodes.includes(i) ? A.nodes : add ? [...A.nodes, i] : [i];
  A.kind = n.k; A.nodes = l; if (!S.sel.includes(id)) { S.sel = add ? [...S.sel, id] : [id]; emit('sel'); } sound('pick'); if (!add) go(n.t, true); render();
  const all = picked(), from = all.map(q => q.n.t), ids = [...new Set(all.map(q => q.id))], b = el.area.getBoundingClientRect(), k = cur().len / (b.width - EDGE * 2), others = [...new Set(every().filter(q => !A.nodes.includes(q.n.i)).map(q => q.n.t))], lo = -min(...from), hi = cur().len - max(...from);
  track1(v => { let d = (v.clientX - e.clientX) * k, t = n.t; const t0 = from[all.findIndex(q => q.n === n)]; t = t0 + d; const st = ctrl(v) ? .25 : v.altKey ? .01 : .05, s = !v.altKey && !ctrl(v) && S.magnet && others.find(o => abs(o - t) < 6 * k); t = s != null && s !== false ? s : step(t, st); d = clamp(t - t0, lo, hi); all.forEach((q, j) => { q.n.t = round1(from[j] + d); q.n === n && (A.t = q.n.t); }); head(); live(ids); node.title = says(n); }, () => {
    if (!moved1()) { if (add) return; A.nodes = [i]; return render(); } for (const { id } of all) { const own = track(id); cur().tracks[id] = own.filter(q => A.nodes.includes(q.i) || !own.some(o => o !== q && A.nodes.includes(o.i) && o.k === q.k && abs(o.t - q.t) < .005)); } sound('snap'); done(ids); // dropped right on another one of its kind: it takes that place
  }); const moved1 = () => all.some((q, j) => q.n.t !== from[j]);
}

// ---------- the player bar and the switches ----------
function bar() {
  const a = cur(), p = A.play, long = h('input', { type: 'number', min: '0.1', max: String(LONGEST), step: '0.5', 'aria-label': 'Length in seconds' }); long.value = round1(a.len); const setLen = v => { stop(); const last = max(.1, ...every().map(q => q.n.t)), t = clamp(round1(v) || a.len, last, LONGEST); if (v < last - .001) toast('A node is standing there. Move or delete it first.'); if (t !== a.len) { a.len = t; A.t = min(A.t, t); done([]); } else bar(); }; long.addEventListener('change', () => setLen(+long.value));
  el.clock = h('output', { class: 'an-clock' }, sec(A.t)); el.bar.replaceChildren(btn('', 'start', () => { go(0); sound('tick'); }, '', 'To the beginning (Home)'), btn('', 'before', () => jump(-1), '', 'To the node before (,)'), btn(p ? 'Stop' : 'Play', p ? 'halt' : 'go', roll, 'main an-play', 'Play or stop (Space)'), btn('', 'after', () => jump(1), '', 'To the next node (.)'), btn('', 'quick', () => quick(1), p && p.speed > 1 ? 'on' : '', 'Play fast. Press it again to go even faster'),
    h('span', { class: 'an-time' }, el.clock, h('span', { class: 'quiet' }, ` of ${sec(a.len)} seconds`)), h('label', { class: 'f' }, 'Length', btn('', 'minus', () => setLen(a.len - .5), 'an-mini', 'Half a second shorter'), h('span', { class: 'num' }, long, 's'), btn('', 'plus', () => setLen(a.len + .5), 'an-mini', 'Half a second longer')), h('div', { class: 'an-tog' }, toggle('Show path', A.path, v => { A.path = v; redrawUI(); })));
}
const common = (l, k) => l.every(q => q.n[k] === l[0].n[k]) ? l[0].n[k] : undefined;
function tools() {
  const l = picked(), none = !l.length, has = k => l.length && l.every(q => q.n[k] != null && q.n[k] !== false && q.n[k] !== 0), pick = (name, key, yes, no, tip) => { const v = none ? null : common(l, key), s = seg({ same: '—', yes, no }, v == null ? 'same' : v ? 'yes' : 'no', x => { sound('tick'); change(n => { if (x === 'same') delete n[key]; else n[key] = x === 'yes' ? 1 : 0; }); }); s.inert = none; return h('div', { class: 'an-switch' + (none ? ' off' : ''), title: tip }, h('span', 0, name), s); };
  const flag = (name, key, value, tip) => { const b = btn(name, null, () => { const yes = !has(key); sound('tick'); change(n => { if (yes) n[key] = value; else delete n[key]; if (yes && key === 'lo') { delete n.li; delete n.lf; } else if (yes) delete n.lo; }); }, has(key) ? 'on' : '', tip); b.disabled = none; return b; };
  const fin = !none && l.every(q => q.n.lf != null), final = h('button', { class: fin ? 'on' : '', disabled: none, title: 'The light is at its full strength here. Put Initial Light and Final Light on the same node to switch it on at once', onclick: () => { sound('tick'); change(n => { if (fin) delete n.lf; else { n.lf = 1; delete n.lo; } }); } }, 'Final Light');
  el.tools.replaceChildren(...[btn(`New ${KINDS[A.kind]} Node`, 'plus', newNode, 'main an-new', 'A new node for the picked shape at this moment (N)'),
    pick('Particles', 'parts', 'On', 'Off', 'Switches the particles on or off from this node on. — changes nothing'), pick('Shape', 'show', 'Show', 'Hide', 'Shows or hides the shape from this node on. — changes nothing'),
    h('div', { class: 'an-switch' + (none ? ' off' : '') }, h('span', 0, 'Light'), flag('Initial Light', 'li', 1, 'The light starts to glow here and grows until the Final Light'), final, flag('Off', 'lo', 1, 'The light goes out here')),
    h('button', { disabled: none, title: 'Random crazy sliders for this node. All of them are in the panel on the right', onclick: insane }, 'Go insane!'), btn('Copy', 'copy', copy, '', 'Copy the picked nodes (Ctrl+C)'), clip && btn('Paste', 'import', paste, '', 'Put the copied nodes here (Ctrl+V)'), btn('Delete node', 'trash', drop, 'bad', 'Delete the picked nodes (Delete)')].filter(Boolean));
}
const insane = () => { const l = picked(); if (!l.length) return; if (l.every(q => byId(q.id)?.k === 'line')) return toast('Lines have no crazy sliders.'); sound('fuse'); change(n => { n.warp = goWild(); n.fit = 1; }); };

// ---------- the side panel ----------
const freshName = () => { let n = S.doc.anims.length + 1; while (S.doc.anims.some(a => a.name === 'Animation ' + n)) n++; return 'Animation ' + n; };
const fresh = () => ({ id: M.newId(), name: freshName(), len: 3, play: 'loop', tracks: {} });
function open(id) { stop(); if (A.id === id) return; A.id = S.doc.film = id; A.t = 0; A.nodes = []; build(); emit('changed'); sound('tick'); redraw(); render(); }
function make() { stop(); const a = fresh(); S.doc.anims.push(a); A.id = S.doc.film = a.id; A.t = 0; A.nodes = []; A.made = null; sound('place'); build(); M.commit(); redraw(); render(); }
function list() {
  const row = a => {
    const mine = a.id === A.id, nm = h('span', { title: 'Double-click to rename' }, a.name), r = h('div', { class: 'lay px-anim' + (mine ? ' on' : ''), role: 'button', tabindex: '0', onkeydown: e => { if (e.key === 'Enter' && e.target === r) open(a.id); }, onclick: e => { if (!e.target.closest('button,input')) open(a.id); } }, icon('film'), nm, h('small', { class: 'quiet' }, `${round1(a.len)} s`),
      btn('', 'copy', () => { stop(); const c = M.clone(a); c.id = M.newId(); c.name = a.name + ' copy'; for (const l of Object.values(c.tracks)) for (const n of l) n.i = M.newId(); S.doc.anims.splice(S.doc.anims.indexOf(a) + 1, 0, c); A.id = c.id; A.nodes = []; sound('place'); done([]); }, '', 'Copy this animation'),
      btn('', 'trash', () => { stop(); const i = S.doc.anims.indexOf(a); S.doc.anims.splice(i, 1); if (!S.doc.anims.length) S.doc.anims.push(fresh()); if (mine) { A.id = S.doc.anims[min(i, S.doc.anims.length - 1)].id; A.t = 0; A.nodes = []; } sound('erase'); done([]); toast('Deleted. Undo brings it back.'); }, 'bad', 'Delete this animation'));
    nm.addEventListener('dblclick', () => { const i = h('input', { 'aria-label': 'Name of this animation' }); i.value = a.name; let over = false; const end = ok => { if (over) return; over = true; const v = i.value.trim(); if (ok && v && v !== a.name) { a.name = v; done([]); } else render(); }; i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); nm.replaceWith(i); i.focus(); i.select(); }); return r;
  };
  const a = cur(); return [h('h3', 0, 'Animations'), btn('New Animation', 'plus', make, 'main'), h('div', { class: 'px-anims' }, S.doc.anims.map(row)), h('div', { class: 'grid g2' }, Object.entries(PLAY).map(([k, n]) => h('button', { class: a.play === k ? 'on' : '', title: { loop: 'Starts again at the end', smooth: 'Goes back to the first moment by itself, so you never see where it starts again', bounce: 'Plays forwards, then backwards', once: 'Plays one time and stops' }[k], onclick: () => { stop(); a.play = k; sound('tick'); done([]); } }, n))), btn('Make a GIF or video', 'export', () => { stop(); emit('movie'); }, '', 'Save this animation as a file')];
}
function side() {
  const l = picked(), n = l[0]?.n, same = l.filter(q => q.n.k === n?.k), top = el.side.scrollTop, out = [h('div', { class: 'grid g2' }, btn('Studio', 'stuff', () => { stop(); emit('studio'); }), btn('Drawing', 'select', close, 'main', 'Back to the drawing (Escape)')), ...list()];
  if (n) {
    const ids = () => [...new Set(picked().map(q => q.id))]; const live1 = f => v => { stop(); same.forEach(q => f(q.n, v)); live([...new Set(l.map(q => q.id))]); }, end = () => done([...new Set(l.map(q => q.id))]), sl = (label, v, d, f) => slider(label, v, d, live1(f), end), W = S.doc.w, H = S.doc.h;
    out.push(h('div', { class: 'sep' }), h('h3', 0, same.length > 1 ? `${same.length} ${KINDS[n.k]} Nodes` : `${KINDS[n.k]} Node at ${sec(n.t)} seconds`));
    if (n.k === 'move') out.push(sl('Sideways', n.x, { min: -W, max: W, lo: -W * 5, hi: W * 5 }, (q, v) => { q.x = v; }), sl('Up and down', n.y, { min: -H, max: H, lo: -H * 5, hi: H * 5 }, (q, v) => { q.y = v; }));
    if (n.k === 'turn') out.push(sl('Angle', n.a, { min: -360, max: 360, lo: -7200, hi: 7200, unit: '°' }, (q, v) => { q.a = v; }), h('div', { class: 'grid g2' }, btn('One turn less', 'undo', () => change(q => { if (q.k === 'turn') q.a -= 360; })), btn('One turn more', 'redo', () => change(q => { if (q.k === 'turn') q.a += 360; }))), toggle('Keep the shape upright', n.up, v => change(q => { if (q.k === 'turn') { if (v) q.up = 1; else delete q.up; } })), btn('Rotator to the middle of the shape', 'centre', () => change(q => { if (q.k === 'turn') q.px = q.py = 0; })));
    if (n.k === 'size') out.push(sl('Both', round(n.x * 100), { min: 1, max: 300, lo: -500, hi: 2000, unit: '%' }, (q, v) => { const k = q.y / (q.x || 1); q.x = v / 100; q.y = q.x * k; }), sl('Width', round(n.x * 100), { min: 1, max: 300, lo: -500, hi: 2000, unit: '%' }, (q, v) => { q.x = v / 100; }), sl('Height', round(n.y * 100), { min: 1, max: 300, lo: -500, hi: 2000, unit: '%' }, (q, v) => { q.y = v / 100; }));
    out.push(h('span', { class: 'quiet' }, 'How it gets to this node'), h('div', { class: 'grid g2 an-ease' }, Object.entries(EASE).map(([k, t]) => h('button', { class: (n.e || 'smooth') === k ? 'on' : '', onclick: () => { sound('tick'); change(q => { if (k === 'smooth') delete q.e; else q.e = k; }); } }, t))));
    const go1 = (f, v) => { stop(); picked().forEach(q => f(q.n, v)); live(ids()); }, over = () => done(ids());
    if (n.lf != null) out.push(h('div', { class: 'sep' }), slider('Final Light strength', round(n.lf * 100), { min: 0, max: 100, lo: 0, hi: 300, unit: '%' }, v => go1((q, v) => { if (q.lf != null) q.lf = v / 100; }, v), over), h('span', { class: 'quiet' }, 'Its color and size are in Paint, under Glow.'));
    if (l.some(q => byId(q.id)?.k !== 'line')) {
      const w = n.warp || {}, some = Object.keys(w).length, key = `${A.nodes}|${JSON.stringify([w, n.fit, byId(l[0].id)?.warp])}`, all = out.length; if (crazy?.key === key) out.push(...crazy.l); else { out.push(h('div', { class: 'sep' }), h('h3', 0, 'Crazy sliders on this node'), h('div', { class: 'grid g2' }, btn('Go insane!', null, insane, 'main'), h('button', { disabled: !some, onclick: () => change(q => { delete q.warp; delete q.fit; }) }, 'Take them off')), some ? toggle('Never bigger than the shape', n.fit, v => change(q => { if (v) q.fit = 1; else delete q.fit; })) : ''); const base = byId(l[0].id)?.warp || {}; let g = '';
      for (const [k, d] of Object.entries(WARPS)) { if (d.group !== g) out.push(h('span', { class: 'quiet' }, g = d.group)); const s = slider(d.label, w[k] ?? base[k] ?? d.def, d, v => { go1((q, v) => { q.warp = { ...q.warp, [k]: v }; }, v); s.classList.add('set'); }, over); if (w[k] != null) s.classList.add('set'); out.push(s); } crazy = { key, l: out.slice(all) }; }
    }
  } else out.push(h('div', { class: 'sep' }), h('p', { class: 'quiet' }, every().length ? 'Click a node to change it.' : 'How to start: click a shape, click a time at the bottom, then drag the shape. That makes a node. Press Play to see it move.'));
  fill(el.side, out.filter(Boolean)); if (el.side.scrollTop !== top) el.side.scrollTop = top;
}
const RAIL = [['move', 'nmove', 'Move', 'Move Nodes: the shape goes to another place (M)'], ['turn', 'nturn', 'Rotator', 'Rotator Nodes: the shape turns around the rotator, and the rotator can be moved (R)'], ['size', 'nsize', 'Size', 'Size Nodes: the shape grows, shrinks or stretches (S)']];
const HINT = { move: 'Drag a shape: it will be there at this moment. Hold Ctrl for straight steps. Drag a diamond on its path to change that node.', turn: 'Drag the round handle to turn the shape. Drag the rotator, the cross, to choose what it turns around. Hold Ctrl for rigid steps.', size: 'Drag an arrow to change the size at this moment. Hold Ctrl for steps of 10%. Hold Alt at a corner to stretch it.' };
function rail() { el.rail.replaceChildren(...RAIL.map(([k, ic, n, t]) => h('button', { class: `${k}${A.kind === k ? ' on' : ''}`, title: t, onclick: () => pickKind(k) }, icon(ic), n)), h('hr'), h('button', { title: 'Back to the drawing', onclick: close }, icon('select'), 'Drawing')); $('#hint').textContent = HINT[A.kind]; }
function pickKind(k) { stop(); A.kind = k; A.nodes = S.sel.flatMap(track).filter(n => n.k === k && abs(n.t - A.t) < SAME).map(n => n.i); sound('tick'); redrawUI(); render(); }
let due = 0; const render = () => { if (!due) due = requestAnimationFrame(flush); }; function flush() { cancelAnimationFrame(due); due = 0; if (!A.on || !cur()) return; const live = new Set(every().map(q => q.n.i)); A.nodes = A.nodes.filter(i => live.has(i)); rail(); bar(); tools(); strip(); side(); }

// ---------- in and out ----------
function shell() {
  if (el.time) return; el.rail = h('nav', { id: 'filmrail', 'aria-label': 'Kinds of nodes' }); el.side = h('section', { id: 'filmside' }); el.bar = h('div', { class: 'an-bar' }); el.tools = h('div', { class: 'an-bar an-tools' }); el.names = h('div', { class: 'an-names' }); el.area = h('div', { class: 'an-area' }); el.wide = h('div', { class: 'an-wide' }, el.area); el.strip = h('div', { class: 'an-strip' }, el.names, el.wide); el.head = h('div', { class: 'an-head' }); el.time = h('section', { id: 'filmtime', 'aria-label': 'Time line' }, el.bar, el.tools, el.strip);
  $('#app').append(el.rail, el.time); $('#props').after(el.side); el.strip.addEventListener('pointerdown', stripDown); el.strip.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.3 : 1 / 1.3); }, { passive: false });
  el.area.addEventListener('dblclick', e => { const lane = e.target.closest('.an-lane[data-id]'); if (!lane || e.target.closest('.an-node')) return; if (!S.sel.includes(lane.dataset.id)) M.select([lane.dataset.id]); if (lane.dataset.k) A.kind = lane.dataset.k; go(timeAt(e)); newNode(); });
}
export function enter() {
  if (A.on || busy()) return; shell(); setTool('select'); S.doc.anims ||= []; if (!S.doc.anims.length) { const a = fresh(); S.doc.anims.push(a); A.made = a.id; } else A.made = null; A.id = S.doc.anims.some(a => a.id === S.doc.film) ? S.doc.film : S.doc.anims[0].id; A.t = 0; A.nodes = []; A.zoom = 1; A.on = true; P = null; S.grid = null; twins(Object.keys(cur().tracks).filter(id => byId(id)?.tw && !Mir.twins(byId(id)).some(t => track(t.id).length)));
  document.body.classList.add('film'); build(); setFilm({ ...film, playing: () => !!A.play }); here(); flush(); resizeStage(); fitPage(); sound('snap');
}
export function close() { if (!A.on) return; stop(); A.on = false; cancelAnimationFrame(due); due = 0; if (A.made && !Object.values(S.doc.anims[0]?.tracks || {}).some(l => l.length) && S.doc.anims.length === 1) S.doc.anims = []; A.made = null; P = null; text = []; document.body.classList.remove('film'); setFilm(null); emit('tool'); emit('sel'); resizeStage(); fitPage(); }
on('sel', () => { if (!A.on) return; if (A.play) stop(); here(); redrawUI(); render(); });
on('draw', () => { if (!A.on) return; if (!S.doc.anims?.length) { S.doc.anims = [fresh()]; A.made = S.doc.anims[0].id; } if (!cur()) { A.id = S.doc.anims[0].id; A.nodes = []; } A.t = min(A.t, cur().len); if (A.play) A.play.r = null; build(); render(); });
on('tool', () => { if (A.on) $('#hint').textContent = HINT[A.kind]; }); on('zoom', () => { if (A.on && A.play) film.again(); });
export function key(e) { // gives true when the key is used here
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey; if (c) { const f = { c: copy, v: paste, d: () => { copy(); paste(); }, a: () => { A.nodes = (S.sel.length ? S.sel.flatMap(track) : every().map(q => q.n)).map(n => n.i); render(); }, x: () => { copy(); drop(); } }[k]; if (f) { e.preventDefault(); f(); return true; } return !/^[zyse]$/.test(k); }
  if (k === ' ') { e.preventDefault(); if (!e.repeat) roll(); return true; } if (k === 'escape') { if (A.play) stop(); else if (A.nodes.length) { A.nodes = []; render(); } else if (S.sel.length) M.select([]); else close(); return true; }
  const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (a) { e.preventDefault(); if (A.play || !able().length) go(A.t + a[0] * (e.shiftKey ? .25 : .05)); else { const s = e.shiftKey ? 10 : 1; ensureAll('move').forEach(n => { n.x += a[0] * s; n.y += a[1] * s; }); A.kind = 'move'; done(); } return true; }
  const f = { delete: drop, backspace: drop, m: () => pickKind('move'), r: () => pickKind('turn'), s: () => pickKind('size'), n: newNode, ',': () => jump(-1), '.': () => jump(1), home: () => go(0), end: () => go(cur().len) }[k]; if (f) { e.preventDefault(); f(); return true; } return k !== '0';
}
export const doing = () => `Animation tab, ${KINDS[A.kind]}, ${every().length} nodes, at ${sec(A.t)}${A.play ? ', playing' : ''}`;
export const _ = { A, build: () => P, go, pickKind, change, ensureAll, done, flush }; // for dev/test.js
