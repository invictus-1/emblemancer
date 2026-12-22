// Pixelmancer, the Animation tab: the list of animations, the player, and the nodes. A node is one picture of the animation with a length of its own.
import { h, toggle } from './panels.js';
import { toast } from './model.js';
import { sound } from './settings.js';
import * as A from './pixelart.js';
import { P, hook, el, bt, anim, setAnim, objs, commit, refresh, need, newId, busy } from './pixeledit.js';
const { min, max, round } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, MOST = 200;

// ---------- the player ----------
let timer = 0;
const wait = () => { const a = anim(), n = a.nodes[P.at]; return max(15, n.len * 1000 / a.fps / P.play.speed); };
function run() { clearTimeout(timer); let due = performance.now() + wait(); const go = () => { const a = anim(); if (!P.play || !a) return; const n = a.nodes.length; P.at = (P.at + P.play.dir + n) % n; need('pic'); here(); due = max(due + wait(), performance.now() + 4); timer = setTimeout(go, due - performance.now()); }; timer = setTimeout(go, wait()); }
export function start(dir, speed) { const a = anim(); if (!a) return; if (a.nodes.length < 2) return toast('Add a node first. One picture cannot move.'); if (busy()) return; const was = P.play; P.play = { dir, speed }; if (!was) refresh(); else player(); run(); }
export const stop = () => { if (!P.play) return; clearTimeout(timer); P.play = null; const l = objs(); P.sel = P.sel.filter(id => l.some(o => o.id === id)); refresh(); };
const fast = d => { const p = P.play; sound('tick'); start(d, p?.dir === d && p.speed >= 2 ? p.speed === 2 ? 4 : 2 : 2); };
const step = d => { stop(); const a = anim(); if (P.tab !== 'anim' || !a) return; at((P.at + d + a.nodes.length) % a.nodes.length); };
function at(i, id) { stop(); P.at = i; P.node = null; const l = objs(); P.sel = id ? l.some(o => o.id === id) ? [id] : [] : P.sel.filter(q => l.some(o => o.id === q)); refresh(); }
hook.stop = stop; hook.step = step; hook.toggle = () => { if (P.play) stop(); else start(1, 1); sound('tick'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

// ---------- nodes ----------
const edit = (f, i) => { stop(); const a = anim(), l = a.nodes.slice(); if (f(l) === false) return; setAnim({ ...a, nodes: l }); P.at = clamp(i ?? P.at, 0, l.length - 1); const o = objs(); P.sel = P.sel.filter(id => o.some(q => q.id === id)); P.node = null; commit(); };
const room = l => l.length < MOST || (toast(`${MOST} nodes is the most.`), false);
const add = empty => edit(l => { if (!room(l)) return false; l.splice(P.at + 1, 0, { id: newId(), len: l[P.at].len, objs: empty ? [] : l[P.at].objs }); sound('place'); }, P.at + 1);
const toEnd = () => { const n = anim().nodes.length; edit(l => { if (!room(l)) return false; l.push({ ...l[P.at], id: newId() }); sound('place'); }, n); };
const shove = d => { const j = P.at + d; edit(l => { if (j < 0 || j >= l.length) return false; [l[P.at], l[j]] = [l[j], l[P.at]]; sound('tick'); }, j); };
const drop = () => edit(l => { if (l.length < 2) return toast('An animation needs at least one node.'), false; l.splice(P.at, 1); sound('erase'); }, max(0, P.at - (P.at === anim().nodes.length - 1 ? 1 : 0)));
const len = d => edit(l => { const v = clamp(l[P.at].len + d, 1, 99); if (v === l[P.at].len) return false; l[P.at] = { ...l[P.at], len: v }; sound('tick'); });

// ---------- animations ----------
const freshName = () => { let n = P.doc.anims.length + 1; while (P.doc.anims.some(a => a.name === 'Animation ' + n)) n++; return 'Animation ' + n; };
const open = id => { stop(); if (P.anim === id) return; P.anim = id; P.at = 0; P.node = null; const l = objs(); P.sel = P.sel.filter(q => l.some(o => o.id === q)); sound('tick'); refresh(); };
export function make() { if (busy()) return; stop(); const a = { id: newId(), name: freshName(), fps: 8, nodes: [{ id: newId(), len: 1, objs: P.doc.objs }] }; P.doc.anims = [...P.doc.anims, a]; P.tab = 'anim'; P.anim = a.id; P.at = 0; P.node = null; sound('place'); commit(); }
hook.list = () => {
  const row = a => {
    const on = a.id === P.anim, nm = h('span', { title: 'Double-click to rename' }, a.name), r = h('div', { class: 'lay px-anim' + (on ? ' on' : ''), role: 'button', tabindex: '0', onkeydown: e => { if (e.key === 'Enter' && e.target === r) open(a.id); }, onclick: e => { if (!e.target.closest('button,input')) open(a.id); } }, thumb(a.nodes[0].objs), nm, h('small', { class: 'quiet' }, String(a.nodes.length)),
      bt('', 'copy', () => { stop(); const c = { ...a, id: newId(), name: a.name + ' copy' }, l = P.doc.anims.slice(); l.splice(l.indexOf(a) + 1, 0, c); P.doc.anims = l; P.anim = c.id; P.at = 0; sound('place'); commit(); }, '', 'Copy this animation'),
      bt('', 'trash', () => { stop(); const i = P.doc.anims.indexOf(a), l = P.doc.anims.filter(q => q !== a); P.doc.anims = l; if (on) { P.anim = l[min(i, l.length - 1)]?.id ?? null; P.at = 0; P.node = null; } sound('erase'); commit(); toast('Deleted. Undo brings it back.'); }, 'bad', 'Delete this animation'));
    nm.addEventListener('dblclick', () => { const i = h('input', { 'aria-label': 'Name of this animation' }); i.value = a.name; let done = false; const end = ok => { if (done) return; done = true; const v = i.value.trim(); if (ok && v && v !== a.name) { setAnim({ ...P.doc.anims.find(q => q.id === a.id), name: v }); commit(); } else refresh(); }; i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); nm.replaceWith(i); i.focus(); i.select(); }); return r;
  };
  return [bt('New Animation', 'plus', make, 'main', 'It starts as a copy of your first drawing'), P.doc.anims.length ? h('div', { class: 'px-anims' }, P.doc.anims.map(row)) : h('p', { class: 'quiet' }, 'Your animations will be listed here.')];
};
const thumbs = new WeakMap(); // small pictures for the list and the nodes. One picture can be in several places, so each place gets its own copy
function thumb(l, z = 32) { const { w, h: t } = P.doc, q = A.shot(l, w, t), k = max(1, Math.ceil(max(w, t) / 96)), n = max(w, t) / k; let s = thumbs.get(q); if (!s) { s = document.createElement('canvas'); s.width = s.height = Math.ceil(n); const g = s.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(q.c, round((n - w / k) / 2), round((n - t / k) / 2), w / k, t / k); thumbs.set(q, s); } const c = h('canvas', { class: 'crisp' }); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); c.style.cssText = `width:${z}px;height:${z}px`; return c; }

// ---------- the strip at the bottom ----------
let bar = null, tools = null, strip = null, names = null, cols = null, keep = new Map(), lastAnim = null, dragged = -1;
function build() {
  bar = h('div', { class: 'px-player' }); tools = h('div', { class: 'px-player' }); names = h('div', { class: 'px-names' }); cols = h('div', { class: 'px-cols' }); strip = h('div', { class: 'px-strip' }, names, cols); el.time.replaceChildren(bar, tools, strip);
  strip.addEventListener('click', e => { const c = e.target.closest('[data-n]'), r = e.target.closest('[data-id]'); if (c) { at([...cols.children].indexOf(c), r?.dataset.id); sound('pick'); } else if (r) { stop(); if (objs().some(o => o.id === r.dataset.id)) { P.sel = [r.dataset.id]; P.node = null; sound('pick'); refresh(); } else toast('It is not in this node.'); } });
  cols.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-n]'); dragged = c ? [...cols.children].indexOf(c) : -1; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); }); cols.addEventListener('dragover', e => { if (dragged < 0) return; e.preventDefault(); const c = e.target.closest('[data-n]'); for (const q of cols.children) q.classList.toggle('over', q === c); });
  cols.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); const c = e.target.closest('[data-n]'), to = c ? [...cols.children].indexOf(c) : -1, from = dragged; dragged = -1; for (const q of cols.children) q.classList.remove('over'); if (to < 0 || from < 0 || to === from) return; edit(l => { const [n] = l.splice(from, 1); l.splice(to, 0, n); sound('place'); }, to); }); cols.addEventListener('dragend', () => { dragged = -1; for (const q of cols.children) q.classList.remove('over'); });
}
function player() {
  const a = anim(), p = P.play, on = (d, s) => p && p.dir === d && (s === 1 ? p.speed === 1 : p.speed > 1), many = a.nodes.reduce((n, q) => n + q.len, 0);
  const fps = h('input', { type: 'number', min: '1', max: '50', 'aria-label': 'Pictures per second' }); fps.value = a.fps; fps.addEventListener('change', () => { stop(); setAnim({ ...anim(), fps: clamp(round(+fps.value) || 8, 1, 50) }); commit(); });
  bar.replaceChildren(bt('', 'back', () => fast(-1), on(-1, 2) ? 'on' : '', 'Fast back'), bt('', 'prev', () => { step(-1); sound('tick'); }, '', 'One node back (,)'), bt(p ? 'Stop' : 'Play', p ? 'pause' : 'go', hook.toggle, 'main px-play', 'Play or stop (Space)'), bt('', 'next', () => { step(1); sound('tick'); }, '', 'One node further (.)'), bt('', 'fast', () => fast(1), on(1, 2) ? 'on' : '', 'Fast forward'), h('b', { class: 'px-speed' }, p && p.speed > 1 ? `${p.dir < 0 ? '−' : ''}${p.speed}×` : ''),
    h('label', { class: 'f' }, 'Speed', h('span', { class: 'num' }, fps, 'per second')), h('span', { class: 'quiet px-long' }, `${(many / a.fps).toFixed(many / a.fps < 10 ? 2 : 1)} seconds`), h('div', { class: 'px-tog' }, toggle('Onion skin', P.onion, v => { P.onion = v; need('pic'); })));
}
function render() {
  const a = P.tab === 'anim' && anim(); el.time.hidden = !a; if (!a) return; if (!bar) build(); if (lastAnim !== a.id) { lastAnim = a.id; keep = new Map(); strip.scrollLeft = 0; } player(); const n = a.nodes.length, cur = a.nodes[P.at];
  const out = h('output', 0, String(cur.len)); tools.replaceChildren(bt('Add node', 'plus', () => add(), 'main', 'A new node after this one, with the same picture'), bt('Empty node', 'shape', () => add(true), '', 'A new node after this one, with nothing in it'), bt('Copy to end', 'copy', toEnd, '', 'Put a copy of this node at the end'), bt('', 'left', () => shove(-1), '', 'Move this node to the left'), bt('', 'right', () => shove(1), '', 'Move this node to the right'), h('div', { class: 'f', title: 'How long this node stays' }, 'Length', h('div', { class: 'count' }, h('button', { 'aria-label': 'Shorter', onclick: () => len(-1) }, '−'), out, h('button', { 'aria-label': 'Longer', onclick: () => len(1) }, '+'))), bt('Delete node', 'trash', drop, 'bad'));
  const rows = new Map(); for (const l of [cur.objs, ...a.nodes.map(q => q.objs)]) for (let i = l.length - 1; i >= 0; i--) if (!rows.has(l[i].id)) rows.set(l[i].id, l[i].name); const ids = [...rows.keys()].slice(0, 60), key = ids.join() + P.doc.w + ',' + P.doc.h, S = new Set(P.sel);
  names.replaceChildren(h('div', { class: 'px-corner' }, 'Objects'), ...ids.map(id => h('div', { class: 'px-row' + (S.has(id) ? ' on' : ''), 'data-id': id, title: rows.get(id) }, rows.get(id))));
  const made = a.nodes.map((q, i) => { const before = a.nodes[i - 1], was = keep.get(q.id); if (was && was.q === q && was.before === before?.objs && was.key === key) { was.c.firstChild.firstChild.textContent = i + 1; return was.c; } const old = new Map((before?.objs || []).map(o => [o.id, o])), mine = new Map(q.objs.map(o => [o.id, o])), c = h('div', { class: 'px-col', 'data-n': '1', draggable: true }, h('div', { class: 'px-head' }, h('b', 0, String(i + 1)), thumb(q.objs, 40), h('small', 0, q.len > 1 ? '×' + q.len : '')), ids.map(id => { const o = mine.get(id), w = old.get(id); return h('div', { class: 'px-cell ' + (!o ? 'none' : o === w ? 'same' : 'new'), 'data-id': id }); })); keep.set(q.id, { q, before: before?.objs, key, c }); return c; });
  if (made.length !== cols.children.length || made.some((c, i) => c !== cols.children[i])) cols.replaceChildren(...made); for (const k of keep.keys()) if (keep.size > n && !a.nodes.some(q => q.id === k)) keep.delete(k); here(true);
}
function here(look) { if (!cols) return; const c = cols.children[P.at]; for (const q of cols.querySelectorAll('.now')) if (q !== c) q.classList.remove('now'); if (!c) return; c.classList.add('now'); const l = c.offsetLeft, w = c.offsetWidth, side = names.offsetWidth; if (l - side < strip.scrollLeft) strip.scrollLeft = l - side; else if (l + w > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = l + w - strip.clientWidth; }
hook.time = render;
export const frames = a => { let t = 0, was = 0; return a.nodes.map(n => { t += n.len * 100 / a.fps; const cs = max(2, round(t) - was); was += cs; return { d: A.shot(n.objs, P.doc.w, P.doc.h).d, cs }; }); };
