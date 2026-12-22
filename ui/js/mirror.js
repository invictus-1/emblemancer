// Live mirror. Things on the mirror line are one object; things beside it get twins that copy every change.
// A flip is a bit mask: 1 = left/right, 2 = up/down, 3 = both. 4 and 8 are the two diagonals, always on their own. Twins share `tw`; `tf` is each one's own flip; `tc` is the middle they mirror around.
import { S, hook, on, emit, geo, setGeo, mat, touch, clone, newId, noTwin, flipObj, worldBox, byId, packObj, record } from './model.js';
import * as G from './geom.js';
const { ap, inv, dist } = G;

export const MODES = { 0: 'Off', 1: 'Left and right', 2: 'Up and down', 3: 'All four sides', 4: 'Diagonal ⤡', 8: 'Diagonal ⤢' };
const slanted = b => b === 4 || b === 8;
export const mode = () => S.doc?.sym || 0;
export const flips = (m = mode()) => m === 3 ? [1, 2, 3] : m ? [m] : [];
export const middle = () => [S.doc.w / 2, S.doc.h / 2];
export const flipPt = (p, b, c = middle()) => ap(G.flipMat(b, c), p);
export const flipCs = (cs, b, c = middle()) => G.xf(cs, G.flipMat(b, c));
export const toLine = (p, b, c = middle()) => { const q = flipPt(p, b, c); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; }; // the closest place on the mirror line
export const withFlips = cs => flips().reduce((all, b) => G.union(all, flipCs(cs, b)), cs);
export const twins = o => o.tw ? S.doc.objs.filter(q => q.tw === o.tw && q !== o) : [];
const spot = o => o.k === 'text' ? [o.x, o.y] : mid(o); // the box around tilted words is not the same on both sides, their own middle is
const mid = o => { const b = worldBox(o); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; };

// Is a, flipped by b around c, the same as q?
function matches(a, q, b, c, loose = .75) {
  const turnOk = () => { const d = G.normDeg(G.flipTurn(a.r, b) - q.r); return d < .2 || d > 359.8; };
  if (a.k !== q.k || a.lock !== q.lock) return false; if (a.k === 'text' && a !== q) return a.p.text === q.p.text && a.p.font === q.p.font && dist(flipPt([a.x, a.y], b, c), [q.x, q.y]) <= loose && Math.abs((a.sx || 1) / (q.sx || 1) - 1) < .01 && Math.abs((a.sy || 1) / (q.sy || 1) - 1) < .01 && turnOk(); const A = worldBox(a), B = worldBox(q), m = flipPt(mid(a), b, c); if (dist(m, mid(q)) > loose) return false;
  let w = A.x1 - A.x0, t = A.y1 - A.y0; const big = Math.max(w, t, 1), e = Math.max(.6, big * .004); if (slanted(b)) [w, t] = [t, w]; if (Math.abs(w - B.x1 + B.x0) > e * 2 || Math.abs(t - B.y1 + B.y0) > e * 2) return false;
  if (a.k === 'text') return a.p.text === q.p.text && turnOk();
  const polys = geo(a).polys, pts = polys.flatMap(P => P.pts), M = mat(a), I = inv(mat(q)), to = geo(q).polys, step = Math.max(1, pts.length / 48), off = mid(q);
  for (let i = 0; i < pts.length; i += step) { const w = flipPt(ap(M, pts[Math.floor(i)]), b, c); w[0] += off[0] - m[0]; w[1] += off[1] - m[1]; if (G.nearest(to, ap(I, w)).d > e) return false; }
  return true;
}
export const isSym = (o, b, c) => matches(o, o, b, c); // looks the same when flipped, so it needs no twin
export const centred = o => mode() && !o.tw && flips().every(b => isSym(o, b));

const SEEN = new WeakMap(); // twin → which version of the geometry it was copied from
function copyTo(a, t, full) {
  const b = a.tf ^ t.tf, c = a.tc, v = geo(a).v;
  if (!full && SEEN.get(t) === v) { const p = flipPt([a.x, a.y], b, c); t.x = p[0]; t.y = p[1]; t.r = b === 3 ? a.r : G.normDeg(G.flipTurn(a.r, b)); return; }
  const keep = { id: t.id, tw: t.tw, tf: t.tf, tc: a.tc }, g = !a.g ? null : t.g || a.g + '_' + b, q = clone(a), text = a.k === 'text'; for (const k in t) delete t[k]; Object.assign(t, q, keep); delete t.g;
  if (text) { const p = flipPt([a.x, a.y], b, c); t.x = p[0]; t.y = p[1]; if (b !== 3) t.r = G.normDeg(G.flipTurn(a.r, b)); if (b & 2) t.p = { ...t.p, bend: -(t.p.bend || 0) }; touch(t); } // words stay readable
  else { if (slanted(b)) flipObj(t, c, b); if (b & 1) flipObj(t, c, false); if (b & 2) flipObj(t, c, true); const sx = b & 1 || slanted(b) ? -1 : 1, sy = b & 2 ? -1 : 1; if (t.k !== 'line' && t.k !== 'path') setGeo(t, G.scale(geo(a).cs, sx, sy), G.scale(geo(a).base, sx, sy)); }
  if (g) { t.g = g; t.gr = g === a.g || b === 3 ? a.gr || 0 : G.normDeg(G.flipTurn(a.gr || 0, b)); } else delete t.gr;
  SEEN.set(t, v);
}
// Give an object exactly the twins it needs right now (none while it sits on the mirror line).
export function settle(o) {
  const c = o.tc || middle(), have = twins(o), tf = o.tf || 0, used = [0], need = [];
  for (const b of flips()) if (used.every(a => !isSym(o, a ^ b, c))) { used.push(b); need.push(b); }
  if (!need.length) { if (have.length) S.doc.objs = S.doc.objs.filter(q => !have.includes(q)); noTwin(o); return; }
  if (!o.tw) Object.assign(o, { tw: newId(), tf: 0, tc: c });
  const extra = have.filter(q => !need.includes(q.tf ^ tf)); if (extra.length) { S.doc.objs = S.doc.objs.filter(q => !extra.includes(q)); const k = newId(); for (const q of [o, ...twins(o)]) q.tw = k; } // a new link id, so this is not mistaken for someone deleting a twin
  for (const b of need) if (!have.some(q => (q.tf ^ tf) === b)) { const t = { id: newId(), tw: o.tw, tf: (o.tf || 0) ^ b, tc: o.tc }; S.doc.objs.splice(S.doc.objs.indexOf(o) + 1, 0, t); copyTo(o, t, true); }
}
export function link(objs = S.doc.objs) { // pair up things that already mirror each other, like the two wings of an emblem
  const c = middle(), free = objs.filter(o => !o.tw && !o.hide), done = new Set(); if (!mode()) return;
  for (const o of free) { if (done.has(o)) continue; for (const b of flips()) { const t = free.find(q => q !== o && !done.has(q) && q.k === o.k && matches(o, q, b, c, 1)); if (!t || isSym(o, b, c)) continue; if (!o.tw) Object.assign(o, { tw: newId(), tf: 0, tc: c }); Object.assign(t, { tw: o.tw, tf: b, tc: c }); done.add(t); } done.add(o); }
}
export function setMode(m) { if (m === mode()) return; S.doc.sym = m; S.doc.objs.forEach(noTwin); link(); record(); emit('mirror'); }

function born(objs) { // brand new things
  if (!mode()) return; link();
  for (const o of objs) if (!o.tw && byId(o.id)) { const m = mid(o), c = middle(); for (const i of [0, 1]) if (mode() & (i + 1) && Math.abs(m[i] - c[i]) < Math.min(S.doc.w, S.doc.h) * .012) o[i ? 'y' : 'x'] += c[i] - m[i]; if (slanted(mode())) { const q = toLine(m, mode()); if (dist(m, q) < Math.min(S.doc.w, S.doc.h) * .012) { o.x += q[0] - m[0]; o.y += q[1] - m[1]; } } settle(o); }
  emit('sel');
}
export function live(single) { // called after every little mouse movement
  if (!mode()) return; const s = S.doc.objs.filter(o => S.sel.includes(o.id)); if (single && s.length === 1) settle(s[0]);
  const pairs = {}; s.forEach(o => { if (o.tw) pairs[o.tw] = (pairs[o.tw] || 0) + 1; }); for (const o of s) if (pairs[o.tw] === 1) for (const t of twins(o)) copyTo(o, t);
}
hook.before = was => {
  if (!mode() || !was) return; const sets = {}, old = new Set(was.o), gone = {};
  for (const t of was.o) { const m = t.match(/"tw":"(\w+)"/), i = m && t.match(/"id":"(\w+)"/); if (i && !byId(i[1])) gone[m[1]] = 1; }
  for (const o of S.doc.objs) if (o.tw) (sets[o.tw] ||= []).push(o);
  for (const [k, l] of Object.entries(sets)) {
    if (gone[k]) { S.doc.objs = S.doc.objs.filter(o => o.tw !== k); S.sel = S.sel.filter(byId); continue; } // one half deleted: the other goes too
    if (l.length < 2) { l.forEach(noTwin); continue; } const ch = l.filter(o => !old.has(packObj(o))); if (!ch.length) continue;
    const pick = ch.filter(o => S.sel.includes(o.id)); if (pick.length === 1 || ch.length === 1) { const a = pick[0] || ch[0]; l.forEach(t => { if (t !== a) copyTo(a, t, true); }); continue; }
    const a = l[0], c = [...a.tc]; for (const t of l) { const b = a.tf ^ t.tf, p = spot(a), q = spot(t); if (b & 1) c[0] = (p[0] + q[0]) / 2; if (b & 2) c[1] = (p[1] + q[1]) / 2; if (slanted(b)) { const k = b === 4 ? 1 : -1, d = ((p[0] + q[0]) / 2 - c[0] + ((p[1] + q[1]) / 2 - c[1]) * k) / 2; c[0] += d; c[1] += d * k; } } // both halves changed together: move their mirror line along
    if (l.every(t => t === a || matches(a, t, a.tf ^ t.tf, c))) l.forEach(t => { t.tc = [...c]; }); else l.forEach(noTwin);
  }
};
hook.solo = s => mode() && s.length === 1 && (s[0].tw || centred(s[0])) ? () => settle(s[0]) : () => { }; // ask before a change, call the answer after it
hook.all = objs => mode() ? [...new Set(objs.flatMap(o => [o, ...twins(o)]))] : objs;
hook.clusters = objs => { // when something on the line is fused, both halves of the other shapes join in
  if (!mode() || objs.every(o => o.tw) || !objs.some(o => o.tw)) return null; const done = new Set(), out = [];
  for (const o of objs) { if (done.has(o)) continue; const c = hook.all([o]); c.forEach(q => done.add(q)); out.push(c); } return out;
};
on('born', born); on('linked', () => link()); on('live', () => live());
