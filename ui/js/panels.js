// Everything around the canvas: tool rail, options bar, side panel, layers, pop-ups.
import * as M from './model.js';
import { S, on, emit, selected, frame, touch, commit, geo, toast } from './model.js';
import * as G from './geom.js';
import { SHAPES, FONTS, family } from './shapes.js';
import { PATTERNS, drawObj, STILL, picture, tile as patternTile, colorsOf } from './render.js';
import { KINDS, GROUPS, MOST, FORMS, FROM } from './parts.js';
import { comboFor, COMBOS } from './rare.js';
import { TYPES } from './types.js';
import * as Mir from './mirror.js';
import { set, sound, quietFor, rewind, loadSong, NOTES, keepSettings, THEMES, unlocked, discover, applyTheme, kv, NATIVE } from './settings.js';
import { setTool, fitPage, zoomBy, zoomTo, readTheme, busy, viewCentre, resizeStage, toggleGrid } from './stage.js';
import { PRESETS, CRESTS, build } from './presets.js';
import { animate, burst } from './flair.js';
import { changeTheme, world } from './pets.js';
import { readLog, showLog, log } from './log.js';
import { TUNES, ownSong, setOwn, readMidi } from './tunes.js';
import { WARPS, warped, goWild } from './warp.js';

// ---------- tiny DOM helper ----------
export function h(tag, at, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(at || {})) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') e.style.cssText = v; else if (k in e && typeof v !== 'string') e[k] = v; else if (v != null && v !== false) e.setAttribute(k, v); }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c); return e;
}
const $ = s => document.querySelector(s);
const ICON = {
  select: 'M5 3l14 9-6.500 1.200L9.500 20z', nodes: 'M6 18C6 9 18 15 18 6M3.500 15.500h5v5h-5zM15.500 3.500h5v5h-5z', shape: 'M3.500 11.500h9v9h-9zM15.500 3l5 8h-10z', line: 'M5 19L19 5M3 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0', cut: 'M20 4L8.500 15.500M20 20L8.500 8.500M3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0', import: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15 9a1 1 0 1 0 2 0a1 1 0 1 0-2 0', eraser: 'M8 20L3 15 14 4l6 6-10 10zM9 9l6 6M7 20h14', text: 'M5 7V4h14v3M12 4v16M9 20h6', paint: 'M4 14l8-8 7 7-6 6a2 2 0 0 1-3 0zM12 6L9 3M20.500 16.500c1 1.500 1.500 2.300 1.500 3a1.500 1.500 0 0 1-3 0c0-.7.5-1.500 1.500-3', cage: 'M12 3l4 2.300v4.600l-4 2.300-4-2.300V5.300zM8 12.200l4 2.300v4.600l-4 2.300-4-2.300v-4.600zM16 12.200l4 2.300v4.600l-4 2.300-4-2.300v-4.600z', connect: 'M3 6h7v12H3zM21 6h-7v12h7zM10 12h4', pull: 'M3 20h6l3-15 3 15h6M12 2v0', stuff: 'M12 3l8 3c0 7-2 12-8 15C6 18 4 13 4 6zM12 8l1.200 2.600 2.800.3-2 2 .5 2.800-2.500-1.400-2.500 1.400.5-2.800-2-2 2.800-.3z',
  undo: 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 8h-2', redo: 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0 0 8h2', home: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0', export: 'M12 15V3M7 8l5-5 5 5M4 15v5h16v-5', magnet: 'M5 4v8a7 7 0 0 0 14 0V4h-4v8a3 3 0 0 1-6 0V4zM5 8h4M15 8h4', minus: 'M5 12h14', plus: 'M5 12h14M12 5v14', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v0M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  film: 'M3 5h18v14H3zM7 5v14M17 5v14M3 9.700h4M3 14.300h4M17 9.700h4M17 14.300h4', go: 'M7 4l13 8-13 8z', halt: 'M8 5v14M16 5v14', before: 'M17 5l-9 7 9 7zM6 5v14', after: 'M7 5l9 7-9 7zM18 5v14', quick: 'M4 6l8 6-8 6zM13 6l8 6-8 6z', start: 'M20 6l-8 6 8 6zM11 6l-8 6 8 6z', nmove: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', nturn: 'M20 12a8 8 0 1 1-2.400-5.700M18 2v4.500h-4.500M12 10.500a1.500 1.500 0 1 0 0 3a1.500 1.500 0 1 0 0-3', nsize: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', flip: 'M12 3v18M9 7L3 17h6zM15 7l6 10h-6z', flipv: 'M3 12h18M7 9L17 3v6zM7 15l10 6v-6z', mirror: 'M12 3v18M4 8h5v8H4zM15 8h5v8h-5z', centre: 'M12 3v5M12 16v5M3 12h5M16 12h5M10 10h4v4h-4z', group: 'M4 4h10v10H4zM10 10h10v10H10z', ring: 'M12 3a2 2 0 1 0 0 4a2 2 0 1 0 0-4M18 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4M6 14a2 2 0 1 0 0 4a2 2 0 1 0 0-4', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6', noeye: 'M3 3l18 18M5 8c-2 2-3 4-3 4s4 7 10 7c2 0 3-.5 4.500-1M10 5c6-.8 12 7 12 7l-2.500 3', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3', unlock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 7.500-2', apart: 'M4 4h7v7H4zM15 15h6v6h-6zM15 4l5 5M4 20l5-5', open: 'M3 6h6l2 2h10v11H3z', pick: 'M4 20l1-4L15 6l3 3L8 19zM14 4l6 6', x: 'M6 6l12 12M18 6L6 18', play: 'M4 10c0-3 2-4 3-2M9 7c0-4 3-4 3 0M14 7c0-4 3-4 3 0M19 10c0-3 2-3 2 0M12.500 11c4 0 7 4 6 7.500c-1 3-4 1-6 1s-5 2-6-1C5.500 15 8.500 11 12.500 11', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 14h8v6H8z',
};
// Icons come apart into their separate strokes, so each one can play its own little animations (flair.js).
export const icon = n => { const d = document.createElement('span'); d.style.display = 'contents'; d.innerHTML = `<svg class="i" data-i="${n}" viewBox="0 0 24 24">${ICON[n].match(/M[^M]*/g).map(p => `<path d="${p}"/>`).join('')}</svg>`; return d; };
const play = (b, k) => animate(b?.querySelector('svg.i'), k);
export const btn = (label, ic, f, cls = '', title) => h('button', { class: cls, onclick: f, title: title || null, 'aria-label': label || title || ic }, ic && icon(ic), label);
const changed = o => { (Array.isArray(o) ? o : [o]).forEach(touch); emit('live'); emit('draw'); emit('num'); };

// ---------- controls ----------
const fmt = v => Math.round(v * 100) / 100;
export function slider(label, v, d, f, done = commit) { // d: {min,max,step,unit}. lo/hi: wild ends, beyond the normal part
  const st = d.step || 1, lo = Math.min(d.lo ?? d.min, d.min), hi = Math.max(d.hi ?? d.max, d.max), wild = lo < d.min || hi > d.max, A = lo < d.min ? .22 : 0, B = hi > d.max ? .78 : 1;
  const part = x => !wild ? (x - lo) / (hi - lo) : x < d.min ? (x - lo) / (d.min - lo) * A : x > d.max ? B + (x - d.max) / (hi - d.max) * (1 - B) : A + (x - d.min) / (d.max - d.min) * (B - A), pc = x => `--f:${G.clamp(part(x) * 100, 0, 100)}%;--a:${A * 100}%;--b:${B * 100}%`; // the normal part keeps most of the slider, so small changes stay easy
  const from = u => { if (!wild) return u; u /= 1000; const x = u < A ? G.lerp(lo, d.min, u / A) : u > B ? G.lerp(d.max, hi, (u - B) / (1 - B)) : G.lerp(d.min, d.max, (u - A) / (B - A)); return +(Math.round(x / st) * st).toFixed(4); }, to = x => wild ? part(x) * 1000 : x;
  const r = h('input', { type: 'range', min: wild ? '0' : String(d.min), max: wild ? '1000' : String(d.max), step: wild ? '1' : String(st), style: pc(v), class: wild ? 'wild' : '', title: wild ? 'The colored ends go past the normal limits' : '', 'aria-label': label }), n = h('input', { type: 'number', step: String(st), 'aria-label': label + ' number' }); r.value = to(v); n.value = fmt(v);
  const go = x => { r.style.cssText = pc(x); f(x); };
  r.addEventListener('input', () => { const x = from(+r.value); n.value = fmt(x); go(x); }); r.addEventListener('change', () => done()); n.addEventListener('change', () => { const x = G.clamp(+n.value || 0, lo, d.hard || hi); n.value = fmt(x); r.value = to(x); go(x); done(); });
  return h('label', { class: 'sl' }, h('span', 0, label), h('span', { class: 'num' }, n, d.unit || ''), r);
}
export const counter = (label, get, f, cls = 'between') => { const o = h('output', 0, get()); const b = k => { let t = 0, ran = false; const go = () => { f(k); o.textContent = get(); }, stop = () => { clearTimeout(t); M.hold(false); }, again = () => { if (!o.isConnected) return stop(); ran = true; M.hold(true); go(); t = setTimeout(again, 70); }; return h('button', { onpointerdown: e => { if (e.button) return; ran = false; stop(); t = setTimeout(again, 400); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, onclick: () => { stop(); if (ran) { ran = false; return; } go(); sound('tick'); }, 'aria-label': `${label} ${k > 0 ? 'more' : 'fewer'}` }, k > 0 ? '+' : '−'); }; return h('div', { class: cls }, h('span', 0, label), h('div', { class: 'count' }, b(-1), o, b(1))); };
export const seg = (opts, cur, f) => { const b = Object.entries(opts).map(([k, n]) => h('button', { class: k === String(cur) ? 'on' : '', onclick: e => { b.forEach(q => q.classList.remove('on')); e.currentTarget.classList.add('on'); f(k); } }, n)); return h('div', { class: 'seg' }, b); };
export const toggle = (label, v, f) => h('button', { class: 'tog' + (v ? ' yes' : ''), 'aria-pressed': String(!!v), onclick: e => { v = !v; e.currentTarget.classList.toggle('yes', v); e.currentTarget.setAttribute('aria-pressed', v); sound('tick'); f(v); } }, label, h('i'));
const SW = ['#36f06c', '#b5f51d', '#00b84a', '#0b6b2e', '#063d1b', '#0b1610', '#000000', '#ffffff', '#6df2b0', '#13c4a3', '#35d4ff', '#2766ff', '#7a3cff', '#c23bff', '#ff4fa3', '#e8f6ec', '#ff4559', '#a80f24', '#ff7a2f', '#ffc21a', '#ffe98a', '#8a5a33', '#9aa6a0', '#46524b'];
function colors(cur, f, done = commit) {
  const pick = c => { f(c); box.value = c; hex.value = c; mark(c); }, c = h('input', { type: 'color', title: 'Any color' }), box = c, hex = h('input', { type: 'text', maxlength: '7', style: 'width:92px', 'aria-label': 'Color code', class: 'hex' }); c.value = cur; hex.value = cur;
  const keep = v => { if (!SW.includes(v)) { set.colors = [v, ...set.colors.filter(q => q !== v)].slice(0, 8); keepSettings(); } done(); };
  c.addEventListener('input', () => { f(c.value); hex.value = c.value; mark(c.value); }); c.addEventListener('change', () => keep(c.value)); hex.addEventListener('change', () => { let v = hex.value.trim(); if (v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(q => q + q).join(''); if (/^#[0-9a-f]{6}$/i.test(v)) { pick(v.toLowerCase()); keep(v.toLowerCase()); } else hex.value = c.value; });
  const all = [...SW, ...set.colors].map(q => h('button', { style: `background:${q}`, 'data-c': q, title: q, 'aria-label': 'Color ' + q, onclick: () => { pick(q); done(); sound('tick'); } })), mark = v => all.forEach(b => b.classList.toggle('sel', b.dataset.c === v)); mark(cur);
  return h('div', { class: 'grid' }, h('div', { class: 'sw' }, all), h('div', { class: 'col' }, c, h('span', { class: 'num' }, hex), h('span', { class: 'quiet' }, 'Any color')));
}

// ---------- top bar & rail ----------
const TOOLS = [['select', 'Select', 'V'], ['nodes', 'Nodes', 'N'], ['shape', 'Shapes', 'S'], ['line', 'Line', 'L'], ['eraser', 'Eraser', 'E'], ['cut', 'Cut', 'X'], ['text', 'Text', 'T'], ['connect', 'Connect', 'C'], ['pull', 'Pull', 'U'], ['spawn', 'Particle spots']];
const HINT = {
  select: 'Click a shape to pick it. Drag the arrows to change its size. Drag the round handle to turn it. Hold Shift to grow both sides.', nodes: 'Drag a dot to bend the shape. Click on the edge to add a dot. Click a dot, then drag its round handle to turn the curve.', shape: 'Click on the page to place the shape, or drag to choose its size.',
  line: 'Drag to draw a line. Then drag its dots, or press + to add more dots. Hold Ctrl to keep it straight and even.', eraser: 'Drag over a shape to erase that part of it.', cut: 'Click a shape. It cuts everything below it. Or drag it first: it cuts where you drop it.', text: 'Click on the page to add text.',
  connect: 'Grab the edge of a shape. Drag it to the edge of another shape. It will fit itself on.', pull: 'Drag outwards from an edge to grow a spike, also from another spike. Click a spike to change it. Drag inwards to cut a notch.', spawn: 'Click to add a spot where particles come out. Drag a spot to move it. Click a spot to remove it.',
};
const RAIL = {};
function rail() {
  $('#rail').replaceChildren(...TOOLS.filter(t => t[2]).map(([k, n, key]) => RAIL[k] = h('button', { title: `${n} (${key})`, onclick: e => { if (busy()) return; if (k === 'shape') { shapePop(e.currentTarget, s => { S.shape = s; setTool('shape'); }); play(RAIL[k], k); } else { closePop(); if (S.tool === k) play(RAIL[k], k); setTool(k); } sound('tick'); } }, icon(k), n)), h('hr'), h('button', { title: 'Ready-made emblems and your saved pieces', onclick: e => { play(e.currentTarget, 'stuff'); stuffPop(e.currentTarget); } }, icon('stuff'), 'Emblems'), h('button', { title: 'Put a picture in your art (I)', onclick: e => { play(e.currentTarget, 'import'); closePop(); emit('import'); } }, icon('import'), 'Import')); railOn = S.tool; mark();
}
let railOn = ''; const mark = () => { for (const k in RAIL) RAIL[k].classList.toggle('on', S.tool === k); if (railOn !== S.tool) { railOn = S.tool; play(RAIL[S.tool], S.tool); } };
let undoB, redoB;
export function topBar(acts) {
  const name = h('input', { value: S.doc.name, 'aria-label': 'Name of this art', spellcheck: 'false' }); name.value = S.doc.name; name.addEventListener('change', () => { S.doc.name = name.value.trim() || 'Untitled'; name.value = S.doc.name; emit('changed'); });
  $('#top').replaceChildren(btn('Gallery', 'home', acts.home), name, h('span', { id: 'saved' }, 'Saved'), undoB = btn('Undo', 'undo', M.undo, '', 'Undo (Ctrl+Z)'), redoB = btn('Redo', 'redo', M.redo, '', 'Redo (Ctrl+Y)'), h('span', { class: 'gap' }),
    mirB = h('button', { title: 'Everything you do also happens on the other side (M)', onclick: e => mirrorPop(e.currentTarget) }, icon('mirror'), h('span', { class: 'lb' }, 'Mirror')),
    h('button', { class: S.magnet ? 'on' : '', title: 'Shapes line up, keep even gaps and fit together while you move them or change their size', onclick: e => { S.magnet = !S.magnet; e.currentTarget.classList.toggle('on', S.magnet); sound('tick'); } }, icon('magnet'), h('span', { class: 'lb' }, 'Magnet')),
    btn('', 'minus', () => zoomBy(1 / 1.25), '', 'Zoom out'), h('button', { id: 'zoomv', title: 'Back to real size', onclick: () => zoomTo(1) }), btn('', 'plus', () => zoomBy(1.25), '', 'Zoom in'), btn('Fit', 'fit', fitPage, '', 'Show the whole page (0)'), btn('', 'help', helpPop, '', 'Help'), btn('', 'gear', settingsPop, '', 'Settings and themes'), btn('Export', 'export', acts.export, 'main', 'Make a JPG, PNG or SVG (Ctrl+E)'));
  hist(); zoomText(); mirrorMark();
}
let mirB = null; const mirrorMark = () => { mirB?.classList.toggle('on', !!Mir.mode()); if (mirB) mirB.lastChild.textContent = { 0: 'Mirror', 1: 'Mirror ↔', 2: 'Mirror ↕', 3: 'Mirror ✥', 4: 'Mirror ⤡', 8: 'Mirror ⤢' }[Mir.mode()]; };
export const nextMirror = () => { const l = Object.keys(Mir.MODES); Mir.setMode(+l[(l.indexOf(String(Mir.mode())) + 1) % l.length]); toast('Mirror: ' + Mir.MODES[Mir.mode()]); sound('tick'); };
function mirrorPop(el) { openAt(el, [h('h3', 0, 'Mirror'), h('p', { class: 'quiet', style: 'margin-bottom:10px' }, 'Everything you do also happens on the other side of the line.'), h('div', { class: 'grid g2' }, Object.entries(Mir.MODES).map(([k, n]) => { const l = +k & 1 ? 'M17 3V31' : +k === 4 ? 'M4 30L30 4' : +k === 8 ? 'M4 4L30 30' : '', m = +k & 2 ? 'M3 17H31' : '', d = +k === 4 ? 'M13 13H5L13 5ZM21 21V29L29 21Z' : +k === 8 ? 'M21 13H29L21 5ZM13 21V29L5 21Z' : [[0, 0], [1, 0], [0, 1], [1, 1]].filter(([x, y]) => (!x || +k & 1) && (!y || +k & 2)).map(([x, y]) => `M${x ? 21 : 13} ${y ? 21 : 13}H${x ? 29 : 5}L${x ? 21 : 13} ${y ? 29 : 5}Z`).join(''); const b = h('button', { class: 'stack' + (Mir.mode() === +k ? ' on' : ''), style: 'height:86px', onclick: () => { Mir.setMode(+k); closePop(); sound('snap'); } }); b.innerHTML = `<svg viewBox="0 0 34 34" width="40" height="40"><path d="${d}" fill="currentColor"/><path d="${l}${m}" stroke="currentColor" stroke-dasharray="3 2.5"/></svg><span>${n}</span>`; return b; }))], 300); }
const hist = () => { if (undoB) { undoB.disabled = !M.canUndo(); redoB.disabled = !M.canRedo(); } }, zoomText = () => { const z = $('#zoomv'); if (z) z.textContent = Math.round(S.view.z * 100) + '%'; };

// ---------- options bar (always the same place, just above the page) ----------
function opts() {
  const s = selected(), one = s.length === 1 ? s[0] : null, T = S.tool, L = S.line, E = S.eraser, out = [h('b', 0, TOOLS.find(t => t[0] === T)[1])], no = () => { };
  if (T === 'shape') { const pick = k => { S.shape = k; opts(); }; out.push(h('button', { onclick: e => shapePop(e.currentTarget, pick) }, pic(S.shape, 22), SHAPES[S.shape].name, ' ▾'), versionRow(S.shape, pick, 24)); }
  if (T === 'line') {
    const ln = one?.k === 'line' ? one : null;
    out.push(seg({ straight: 'Line', free: 'By hand' }, L.style, v => { L.style = v; }), counter('Dots', () => ln ? ln.pts.length : L.nodes, k => { const n = G.clamp((ln ? ln.pts.length : L.nodes) + k, 2, 60); L.nodes = n; if (ln) { M.setNodes(ln, n); changed(ln); commit(); } }, 'f row'),
      slider('Thickness', ln ? ln.stroke.w : L.w, { min: 1, max: 150, hard: 2000 }, v => { L.w = v; if (ln) { ln.stroke.w = v; changed(ln); } }), toggle('Stick to edges', L.stick, v => { L.stick = v; }));
    if (ln) out.push(btn('Erase with this line', 'eraser', () => M.eraseWithLine(ln)));
  }
  if (T === 'eraser') { out.push(seg({ free: 'By hand', straight: 'Straight line' }, E.style, v => { E.style = v; }), slider('Size', E.w, { min: 1, max: 200, hard: 2000 }, v => { E.w = v; }, no), seg({ round: 'Round', flat: 'Flat' }, E.tip, v => { E.tip = v; })); out.push(s.length ? h('span', 0, 'Erasing only the selected shape') : h('span', { class: 'quiet' }, 'Erasing everything it touches')); if (s.length) out.push(btn('Erase everything', null, () => M.select([]))); }
  if (T === 'cut') { const K = S.cut, page = K.from === 'page'; out.push(seg({ page: 'Shape on the page', new: 'Cookie cutter' }, K.from, v => { K.from = v; ui(); })); if (!page) out.push(h('button', { onclick: e => shapePop(e.currentTarget, k => { K.shape = k; opts(); }) }, pic(K.shape, 22), SHAPES[K.shape].name, ' ▾'), slider('Size', K.size, { min: 4, max: 600, hard: 4000 }, v => { K.size = v; }, no)); out.push(toggle('Keep the cut-out piece', K.piece, v => { K.piece = v; })); if (page) out.push(toggle('Keep the cutter', K.keep, v => { K.keep = v; }), s.length && btn('Cut with the selected shape', 'cut', () => { if (!M.cutWith(s, K)) toast('Nothing lies below this shape, so nothing was cut.'); else if (K.piece) setTool('select'); })); }
  if (T === 'cut' && S.cut.from !== 'page') out.push(h('span', { class: 'quiet' }, 'Hold Ctrl for neat, even cuts'));
  if (T === 'connect') { const K = S.connect; out.push(toggle('Same shape only', K.same, v => { K.same = v; }), toggle('Turn to fit', K.turn, v => { K.turn = v; }), toggle('Same size edges', K.size, v => { K.size = v; }), toggle('Mold to curves', K.mold, v => { K.mold = v; }), toggle('Fuse together', K.fuse, v => { K.fuse = v; }), slider('Gap', K.gap, { min: -50, max: 50 }, v => { K.gap = v; }, no)); }
  if (T === 'pull') {
    const i = S.pullSel, u = one?.pulls?.[i], K = S.pull, up = p => { Object.assign(K, p); if (!one?.pulls?.[i]) return; M.setPull(one, i, { ...one.pulls[i], ...('kind' in p ? { kind: p.kind } : {}), ...('width' in p ? { w: p.width } : {}), ...('copies' in p ? { n: p.copies } : {}), ...('mirror' in p ? { m: p.mirror } : {}) }); changed(one); };
    out.push(seg(M.PULLS, u ? u.kind : K.kind, k => { up({ kind: k }); commit(); }), slider('Width', u ? u.w : K.width, { min: 2, max: 400, hard: 4000 }, v => up({ width: v })), counter('Copies around', () => (one?.pulls?.[i] || { n: K.copies }).n || 1, k => { up({ copies: G.clamp(((one?.pulls?.[i] || { n: K.copies }).n || 1) + k, 1, 40) }); commit(); }, 'f row'), toggle('Both sides', u ? u.m : K.mirror, v => { up({ mirror: v ? Mir.mode() || 1 : 0 }); commit(); }));
    if (u) out.push(btn('Remove', 'trash', () => { M.dropPull(one, i); S.pullSel = -1; changed(one); commit(); ui(); })); else if (one?.pulls?.length) out.push(h('span', { class: 'quiet' }, 'Click a pull-out to change it'));
  }
  if (T === 'nodes') { const was = one?.k, n = S.nodeSel, p = one && n && M.raw(one) ? one.cs[n[0]]?.n[n[1]] : null; if (one) out.push(counter('Dots', () => M.nodeCount(one), k => { if (k > 0) M.addNode(one); else M.dropNode(one); S.nodeSel = null; changed(one); commit(); if (one.k !== was) props(); }, 'f row')); else out.push(h('span', { class: 'quiet' }, 'Click a shape first')); if (p) out.push(seg({ corner: 'Sharp corner', smooth: 'Smooth curve' }, M.isSmooth(p) ? 'smooth' : 'corner', v => { M.setCorner(one, n[0], n[1], v === 'corner'); changed(one); commit(); })); if (one && n && one.k !== 'text') out.push(btn('Remove dot', 'trash', dropSelNode)); }
  if (T === 'spawn') { const n = one?.parts.at?.length || 0; out.push(h('span', { class: 'quiet' }, one ? n ? `${n} spot${n > 1 ? 's' : ''}` : 'Click on the page to add the first spot' : 'Click a shape first')); if (n) out.push(btn('Remove all', 'trash', () => { one.parts = { ...one.parts, at: [] }; emit('draw'); commit(); ui(); })); out.push(btn('Done', null, () => setTool('select'), 'main')); }

  if (T === 'select') { if (s.length) out.push(...acts(s)); else out.push(h('span', { class: 'quiet' }, 'Nothing is selected')); }
  $('#opts').replaceChildren(...out.filter(Boolean));
}
export function dropSelNode() { const o = selected()[0], n = S.nodeSel; if (!o || !n) return false; const was = o.k; if (o.k === 'line') { if (o.pts.length <= 2) return true; o.pts.splice(n[1], 1); } else { if (!M.raw(o)) M.toPath(o); const c = o.cs[n[0]]; if (c.n.length <= (c.c ? 3 : 2)) { if (o.cs.length < 2) return true; o.cs.splice(n[0], 1); } else c.n.splice(n[1], 1); } S.nodeSel = null; M.recentre(o); commit(); ui(); if (o.k !== was) props(); return true; }
let pot = null; const PAINT = ['fill', 'stroke', 'glow', 'shadow', 'parts']; // copied paint
const paintRow = s => h('div', { class: 'grid g2' }, s.length === 1 && s[0].fill.t !== 'img' && btn('Copy paint', 'pick', () => { pot = Object.fromEntries(PAINT.map(k => [k, M.clone(s[0][k])])); delete pot.parts.at; toast('Paint copied. Select other shapes and press Paste paint.'); props(); }, '', 'Copies the color, outline, glow, shadow and particles'), pot && btn('Paste paint', 'paint', () => { for (const o of s) { for (const k of PAINT) { if (k === 'fill' && o.fill.t === 'img') continue; if (k === 'fill' && o.k === 'line' && !o.closed) continue; const at = o.parts.at, w = o.stroke.w; o[k] = M.clone(pot[k]); if (k === 'parts' && at) o.parts.at = at; if (k === 'stroke' && o.k === 'line' && !o.closed) o.stroke = { ...o.stroke, on: true, w, color: pot.stroke.on ? pot.stroke.color : pot.fill.a }; } touch(o); } emit('live'); emit('draw'); commit(); props(); sound('paint'); }));
// Four pictures: sideways, upside down, and the two diagonals.
const WAYS = [[false, '↔', 'M17 3V31', 'M14 9V25H4Z', 'M20 9V25H30Z'], [true, '↕', 'M3 17H31', 'M9 14H25V4Z', 'M9 20H25V30Z'], [4, '⤡', 'M4 30L30 4', 'M6 23V6H23Z', 'M28 11V28H11Z'], [8, '⤢', 'M4 4L30 30', 'M11 6H28V23Z', 'M6 11V28H23Z']];
const ways = (el, title, names, f) => openAt(el, [h('h3', 0, title), h('div', { class: 'grid g2' }, WAYS.map(([k, sign, l, a, b], i) => { const e = h('button', { class: 'stack', style: 'height:88px', onclick: () => { closePop(); f(k); sound('snap'); } }); e.innerHTML = `<svg viewBox="0 0 34 34" width="40" height="40"><path d="${a}" fill="currentColor" opacity=".45"/><path d="${b}" fill="currentColor"/><path d="${l}" stroke="currentColor" stroke-dasharray="3 2.5"/></svg><span>${names[i]} ${sign}</span>`; return e; }))], 270);
const acts = s => [btn('Copy', 'copy', M.duplicate, '', 'Make another one (Ctrl+D)'), btn('Delete', 'trash', () => M.remove(), 'bad', 'Delete'), btn('Flip', 'flip', e => ways(e.currentTarget, 'Flip', ['Sideways', 'Over', 'Diagonal', 'Diagonal'], k => M.flip(k)), '', 'Flip sideways, over, or diagonally'), btn('Mirror copy', 'mirror', e => ways(e.currentTarget, 'Put a flipped copy on the other side', ['Left or right', 'Top or bottom', 'Diagonal', 'Diagonal'], k => M.mirrorCopy(k)), '', 'Put a flipped copy on the other side of the page'), btn('Grid', 'cage', toggleGrid, S.grid ? 'on' : '', 'Shows a grid made of this shape. With Magnet on, the shape jumps from place to place, and Copy fills the next place.'), btn('Center', 'centre', M.centreOnPage, '', 'Move to the middle of the page'), s.length > 1 && (s[0].g && s.every(o => o.g === s[0].g) ? btn('Ungroup', 'group', M.ungroup) : btn('Group', 'group', M.group, '', 'Keep these together (Ctrl+G)'))].filter(Boolean);

// ---------- side panel ----------
S.tab = 'shape';
function props() {
  const s = selected(), one = s.length === 1 ? s[0] : null, P = $('#props'), keep = P.scrollTop;
  if (!s.length) { P.replaceChildren(...pagePanel()); return; }
  const tabs = seg({ shape: s.length > 1 ? 'Fuse' : 'Shape', paint: 'Paint', size: 'Size & turn' }, S.tab, v => { S.tab = v; props(); P.scrollTop = 0; });
  const set = s[0].fs && s.every(o => o.fs === s[0].fs) ? S.doc.objs.filter(o => o.fs === s[0].fs) : [];
  const body = S.tab === 'paint' ? paintPanel(s) : S.tab === 'size' ? sizePanel(s) : one ? shapePanel(one) : fusePanel(s);
  P.replaceChildren(...[set.length > 1 && partRow(set, s), tabs, studioButton(), ...body.flat(9)].filter(Boolean)); P.scrollTop = keep;
}
function partRow(set, s) { // the parts of a fused, but separate shape
  const one = s.length === 1 && s[0], go = l => () => { S.sel = l.map(o => o.id); S.nodeSel = null; S.pullSel = -1; emit('sel'); };
  return h('div', { class: 'parts' }, h('span', { class: 'quiet' }, 'Fused, but separate. Pick a part to change only that part:'), h('div', { class: 'versions' }, h('button', { class: one ? '' : 'on', onclick: go(set) }, 'All'), set.slice().reverse().slice(0, 40).map(o => h('button', { class: one === o ? 'on' : '', title: M.nameOf(o), 'aria-label': 'Part: ' + M.nameOf(o), onclick: go([o]) }, thumb([o], 34)))));
}
const studioButton = () => h('div', { class: 'grid g2' }, btn('Studio', 'stuff', () => emit('studio'), '', 'Theme magic, materials, evolution and the chaos lab'), btn('Animation', 'film', () => emit('film'), '', 'Make your shapes move, turn, grow, glow and go crazy'));
function pagePanel() {
  const d = S.doc, n = (l, k) => { const i = h('input', { type: 'number', min: '16', max: '8000', 'aria-label': 'Page ' + l }); i.value = d[k]; i.addEventListener('change', () => { const v = G.clamp(Math.round(+i.value) || d[k], 16, 8000), o = d[k]; d[k] = v; d.objs.forEach(q => { q[k === 'w' ? 'x' : 'y'] += (v - o) / 2; if (q.tc) q.tc = k === 'w' ? [q.tc[0] + (v - o) / 2, q.tc[1]] : [q.tc[0], q.tc[1] + (v - o) / 2]; }); i.value = v; commit(); fitPage(); }); return h('label', { class: 'between' }, l, h('span', { class: 'num' }, i)); };
  return [studioButton(), h('h3', 0, 'Page'), toggle('See-through page', !d.bg, v => { d.bg = v ? null : '#0b0f0c'; commit(); props(); }), d.bg && h('span', { class: 'quiet' }, 'Page color'), d.bg && colors(d.bg, c => { d.bg = c; emit('draw'); }), h('div', { class: 'sep' }), h('h3', 0, 'Page size'), n('Width', 'w'), n('Height', 'h')].filter(Boolean);
}
function shapePanel(o) {
  const out = [], live = f => v => { M.keepCentre(o, () => f(v)); changed(o); };
  if (o.k === 'text') {
    const t = h('textarea', { id: 'txt', spellcheck: 'false', 'aria-label': 'Text' }); t.value = o.p.text; t.addEventListener('input', () => { o.p = { ...o.p, text: t.value }; changed(o); layersSoon(); }); t.addEventListener('change', commit);
    const fs = Object.entries(FONTS).map(([k, n]) => h('button', { class: o.p.font === k ? 'on' : '', title: n, style: `font-family:f-${k}`, onclick: e => { fs.forEach(b => b.classList.remove('on')); e.currentTarget.classList.add('on'); set.font = k; keepSettings(); live(() => { o.p = { ...o.p, font: k }; })(); commit(); sound('tick'); } }, h('span', 0, n.replace(/ \(.*/, ''))));
    return [t, ...crazy(o), slider('Bend', o.p.bend, { min: -340, max: 340, unit: '°' }, live(v => { o.p = { ...o.p, bend: Math.abs(v) < 4 ? 0 : v }; })), slider('Letter space', o.p.space, { min: -20, max: 100 }, live(v => { o.p = { ...o.p, space: v }; })), h('h3', 0, 'Font'), h('div', { class: 'fonts' }, fs)];
  }
  if (o.k === 'line') out.push(h('h3', 0, 'Line'), counter('Dots', () => o.pts.length, k => { M.setNodes(o, G.clamp(o.pts.length + k, 2, 60)); changed(o); commit(); }), slider('Thickness', o.stroke.w, { min: 1, max: 150, hard: 2000 }, v => { o.stroke = { ...o.stroke, on: true, w: v }; changed(o); }), slider('Curvy', o.curvy, { min: 0, max: 100, unit: '%' }, v => { S.line.curvy = o.curvy = v; changed(o); }), o.pts.length > 2 && toggle('Close the shape', o.closed, v => { o.closed = v; if (v) { o.fill = M.clone(S.brush.fill); if (o.fill.t === 'none') o.fill.t = 'solid'; } else o.fill = { ...o.fill, t: 'none' }; changed(o); commit(); props(); }), seg({ round: 'Round ends', flat: 'Flat ends' }, o.stroke.cap, v => { o.stroke = { ...o.stroke, cap: v }; changed(o); commit(); }), h('div', { class: 'sep' }), btn('Move the dots', 'nodes', () => setTool('nodes')), btn('Erase with this line', 'eraser', () => M.eraseWithLine(o), '', 'Cuts the line out of every shape it touches'), btn('Turn into a solid shape', 'shape', () => { M.lineToShape(o); commit(); emit('sel'); }));
  else if (o.k === 'path') out.push(h('h3', 0, M.nameOf(o)), counter('Dots', () => M.nodeCount(o), k => { if (k > 0) M.addNode(o); else M.dropNode(o); changed(o); commit(); }), btn('Move the dots', 'nodes', () => setTool('nodes')), G.islands(geo(o).solid).length > 1 && btn('Split into pieces', 'apart', M.breakApart));
  else {
    const d = SHAPES[o.k]; if (o.fill.t === 'img') out.push(h('h3', 0, 'Picture'), btn('Change how it looks', 'import', () => emit('import', o)), toggle('Only to look at (not exported)', o.ref, v => { o.ref = v; commit(); emit('sel'); })); else { const be = k => { if (k === o.k) return; become(o, k); commit(); emit('sel'); sound('place'); }; out.push(h('button', { onclick: e => shapePop(e.currentTarget, be, true) }, pic(o.k, 26), d.name, ' ▾'), versionRow(o.k, be, 44)); }
    for (const [k, q] of Object.entries(d.p)) { const f = v => { o.p = { ...o.p, [k]: v }; changed(o); }; out.push(q.max - q.min <= 40 && !q.unit && q.step === 1 ? counter(q.label, () => o.p[k], n => { f(G.clamp(o.p[k] + n, q.lo ?? q.min, q.hi ?? q.max)); commit(); }) : slider(q.label, o.p[k], q, f)); }
    out.push(btn('Put sliders back to normal', 'undo', () => { o.p = Object.fromEntries(Object.entries(d.p).map(([n, q]) => [n, q.def])); changed(o); commit(); props(); }, 'plain'));
  }
  if (o.fz) out.push(btn('Undo the fuse', 'apart', () => M.unfuse(), '', 'Turns it back into the shapes it was made from (B)'));
  if (o.k !== 'line') out.push(...crazy(o));
  return out;
}
const flat = o => { if (!o.vx) return; const t = o.k === 'text'; if (o.k === 'path') o.cs = G.scale(o.cs, o.vx, o.vy); else { o[t ? 'sx' : 'w'] = (o[t ? 'sx' : 'w'] || 1) * o.vx; o[t ? 'sy' : 'h'] = (o[t ? 'sy' : 'h'] || 1) * o.vy; } delete o.vx; delete o.vy; }; // the stretch goes back into its width and height
function become(o, k) { // turn it into another shape; sliders that both have keep their value between versions of the same thing
  flat(o); const b = SHAPES[k], was = SHAPES[o.k] || { p: {} }, a = b.ar || 1, z = Math.sqrt(o.w * o.h), kin = (was.of || o.k) === (b.of || k);
  M.keepCentre(o, () => { o.p = Object.fromEntries(Object.entries(b.p).map(([n, q]) => [n, kin && was.p[n]?.label === q.label && o.p[n] !== was.p[n].def ? G.clamp(o.p[n], q.lo ?? q.min, q.hi ?? q.max) : q.def])); o.k = k; o.w = z * Math.sqrt(a); o.h = z / Math.sqrt(a); delete o.name; if (o.pulls) delete o.pulls; });
}
function versionRow(k, f, size) { const l = family(k); return l.length > 1 && h('div', { class: 'versions', role: 'group', 'aria-label': 'Versions' }, l.map(n => h('button', { class: n === k ? 'on' : '', 'aria-pressed': String(n === k), title: SHAPES[n].name, 'aria-label': SHAPES[n].name, onclick: () => f(n) }, tile(n, size)))); }
function crazy(o) { // sliders that work on every shape, and all at the same time
  const set1 = (k, v) => { o.warp = { ...o.warp, [k]: v }; if (!v && k !== 'many') delete o.warp[k]; if (!Object.keys(o.warp).length) delete o.warp; changed(o); }, all = w => { const a = frame([o]); if (w) o.warp = w; else { delete o.warp; flat(o); } touch(o); const b = frame([o]); M.transform(M.snapshot([o]), { pivot: b.c, s: Math.max(a.w, a.h, 1) / Math.max(b.w, b.h, 1), t: [a.c[0] - b.c[0], a.c[1] - b.c[1]], styles: false, keepWarp: !!w }); changed(o); // same place, same size, however crazy it gets
     commit(); props(); };
  const out = [h('div', { class: 'sep' }), h('h3', 0, 'Crazy sliders'), btn('Go insane!', null, e => { const w = goWild(); burst(e.currentTarget, ['stars', 'lightning', 'magic'], '#ffffff', S.brush.fill.a, 1.2); all(w); sound('fuse'); }, 'main', 'A random mix. Press it again and again!'), o.warp && btn('Calm down again', 'undo', () => all(null), 'plain')]; let g = '';
  for (const [k, d] of Object.entries(WARPS)) { if (d.group !== g) out.push(h('span', { class: 'quiet' }, g = d.group)); out.push(slider(d.label, o.warp?.[k] ?? d.def, d, v => set1(k, v))); } return out;
}
const FUSE = [['separate', 'Fuse separate', 'Looks like one shape, but every part keeps its own sliders, colors and particles', '<path d="M3 3h18v18H3z" fill="currentColor" opacity=".45"/><path d="M13.500 13.500h18.500v16.500H13.500z" fill="currentColor"/><path d="M12 21.500V12H21.500" fill="none" stroke="var(--panel)" stroke-width="2.500"/>'], ['union', 'Fuse', 'Become one shape', '<path d="M3 3h18v9h11v18H12V21H3z" fill="currentColor"/>'], ['cut', 'Cut out', 'Top shape cuts a hole', '<path d="M3 3h18v9h-9v9H3z" fill="currentColor"/><path d="M12 12h20v18H12z" fill="none" stroke="currentColor" stroke-dasharray="3 3"/>'], ['overlap', 'Keep overlap', 'Only the shared part', '<path d="M12 12h9v9h-9z" fill="currentColor"/><path d="M3 3h18v18H3zM12 12h20v18H12z" fill="none" stroke="currentColor" stroke-dasharray="3 3"/>'], ['punch', 'Remove overlap', 'All but the shared part', '<path fill-rule="evenodd" d="M3 3h18v18H3zM12 12h20v18H12z" fill="currentColor"/>']];
const APART = [['Cut apart', 'Cuts every shape where it overlaps another one, so each part can be moved on its own (A)', '<path d="M3 3h16v7H10v9H3z" fill="currentColor"/><path d="M13 13h6v6h-6z" fill="currentColor"/><path d="M22 13h10v17H15v-8h7z" fill="currentColor"/>', () => M.cutApart()], ['Undo a fuse', 'Turns fused shapes back into the shapes they were made from (B)', '<path d="M2 2h14v14H2zM19 17h14v14H19z" fill="currentColor"/><path d="M21 5h7v7M14 28H7v-7" fill="none" stroke="currentColor" stroke-width="2.500"/>', () => M.unfuse()]];
function fusePanel(s) {
  const tile = ([n, t, d, f]) => { const b = h('button', { class: 'stack', title: t, style: 'height:92px', onclick: f }); b.innerHTML = `<svg viewBox="0 0 35 33" width="40" height="38" style="color:var(--acc)">${d}</svg><span>${n}</span>`; return b; };
  return [h('h3', 0, 'Together'), h('div', { class: 'grid g2' }, FUSE.map(([k, n, t, d]) => { const b = h('button', { class: 'stack', title: t, style: 'height:92px', onclick: () => k === 'separate' ? M.fuseSeparate() : M.fuse(k) }); b.innerHTML = `<svg viewBox="0 0 35 33" width="40" height="38" style="color:var(--acc)">${d}</svg><span>${n}</span>`; return b; })), h('h3', 0, 'Separate'), h('div', { class: 'grid g2' }, APART.map(tile)), h('span', { class: 'quiet' }, `${s.length} shapes selected. Keys: F = fuse, A = cut apart, B = undo a fuse.`)];
}
const MORE = ['#35d4ff', '#7a3cff', '#ff4fa3', '#ffc21a', '#ffffff', '#ff7a2f', '#ff4559', '#b5f51d'], another = l => MORE.find(c => !l.includes(c)) || '#ffffff'; // the next color when one is added
const chips = (list, at, name, f) => h('div', { class: 'chips', role: 'group', 'aria-label': name }, list.map((c, i) => h('button', { class: i === at ? 'on' : '', style: `background:${c}`, 'aria-pressed': String(i === at), title: `${name} ${i + 1}`, 'aria-label': `${name} ${i + 1}`, onclick: () => f(i) }, String(i + 1))));
function paintPanel(s) {
  const t = S.paintTab, B = S.brush, o = s[0], line = o && s.every(q => q.k === 'line' && !q.closed), out = [seg({ fill: 'Color', stroke: 'Outline', glow: 'Glow', shadow: 'Shadow', parts: 'Particles' }, t, v => { S.paintTab = v; props(); })]; out[0].style.fontSize = '.86em'; out[0].querySelectorAll('button').forEach(b => { b.style.padding = '0 2px'; });
  const cur = o ? (t === 'fill' && line ? { ...B.fill, t: 'solid', a: o.stroke.color } : o[t]) : B[t];
  const up = p => { B[t] = { ...(t === 'fill' && o?.fill.t === 'img' ? B.fill : cur), ...p }; Object.assign(cur, p); for (const q of s) { if (t === 'fill' && q.k === 'line' && !q.closed) { if (p.a) q.stroke = { ...q.stroke, color: p.a }; } else q[t] = { ...q[t], ...p }; if (t !== 'parts') touch(q); } delete B.parts.at; emit('live'); emit('draw'); layersSoon(); }, done = () => { commit(); };
  const now = p => { up(p); done(); props(); }, sl = (l, k, d) => slider(l, cur[k], d, v => up({ [k]: v }), done);
  const row = (list, key, name, set, add, drop) => { // a counter, a row of colors to choose from, and the palette for the chosen one
    const at = Math.min(S[key] || 0, list.length - 1), c = chips(list, at, name, i => { S[key] = i; props(); });
    out.push(counter(`${name}s`, () => list.length, k => { if (k > 0 ? list.length >= 8 : list.length <= (key === 'colAt' ? 2 : 1)) return; S[key] = k > 0 ? list.length : Math.max(0, Math.min(at, list.length - 2)); now(k > 0 ? add(another(list)) : drop()); }), c); return { at, pal: () => colors(list[at], v => { up(set(at, v)); c.children[at].style.background = v; }, done) };
  }, list = l => l.length ? l : undefined; // nothing extra: nothing is saved either
  if (t === 'fill') {
    if (!line) out.push(h('div', { class: 'grid g3' }, Object.entries({ solid: 'Solid', linear: 'Blend', radial: 'Round blend', pattern: 'Pattern', none: 'No color' }).map(([k, n]) => h('button', { class: cur.t === k ? 'on' : '', style: 'padding:0 2px;font-size:.93em', onclick: () => now({ t: k }) }, n))));
    if (cur.t === 'pattern') out.push(h('div', { class: 'grid g4' }, Object.entries(PATTERNS).map(([k, p]) => h('button', { class: 'stack' + (cur.pat === k ? ' on' : ''), style: 'padding:6px 0;font-size:.86em', onclick: () => now({ pat: k }) }, patPic(k, cur), p.name))), sl('Pattern size', 'size', { min: 6, max: 200, hard: 2000 }));
    if (['linear', 'radial', 'pattern'].includes(cur.t)) out.push(row(colorsOf(cur), 'colAt', 'Color', (i, c) => i > 1 ? { more: cur.more.map((q, j) => j === i - 2 ? c : q) } : i ? { b: c } : { a: c }, c => ({ more: [...(cur.more || []), c] }), () => ({ more: list(cur.more.slice(0, -1)) })).pal());
    else if (cur.t === 'material') out.push(colors(cur.a, c => up({ a: c }), done)); else if (cur.t !== 'none' && cur.t !== 'img') out.push(colors(cur.a, c => up({ a: c }), done)); if (['linear', 'pattern'].includes(cur.t)) out.push(sl('Direction', 'ang', { min: 0, max: 360, unit: '°' }));
    if (o) out.push(slider('See-through', 100 - o.op, { min: 0, max: 100, unit: '%' }, v => { s.forEach(q => { q.op = 100 - v; }); emit('draw'); }, done));
    out.push(paintRow(s)); return out;
  }
  if (o) out.push(toggle({ stroke: 'Outline', glow: 'Glow', shadow: 'Shadow', parts: 'Particles' }[t], cur.on, v => now({ on: v }))); if (o && !cur.on) return out;
  if (t === 'stroke') {
    const ex = cur.more || [], r = row([cur.color, ...ex.map(q => q.color)], 'outAt', 'Outline', (i, c) => i ? { more: cur.more.map((q, j) => j === i - 1 ? { ...q, color: c } : q) } : { color: c }, c => ({ more: [...ex, { color: c, w: Math.max(2, Math.round(ex.length ? ex[ex.length - 1].w : cur.w)) }] }), () => ({ more: list(ex.slice(0, -1)) })), i = r.at;
    if (ex.length) out.push(h('span', { class: 'quiet' }, 'Number 1 is closest to the shape. Click a number to change that outline.'));
    out.push(slider('Thickness', i ? ex[i - 1].w : cur.w, { min: 1, max: 100, hard: 2000 }, v => up(i ? { more: cur.more.map((q, j) => j === i - 1 ? { ...q, w: v } : q) } : { w: v }), done)); if (!i) out.push(sl('Dashes', 'dash', { min: 0, max: 100, unit: '%' })); out.push(r.pal(), paintRow(s)); return out;
  }
  if (t === 'glow') out.push(sl('Glow size', 'size', { min: 2, max: 200, hard: 1000 }), sl('Strength', 'power', { min: 5, max: 100, unit: '%' }));
  if (t === 'shadow') out.push(sl('Distance', 'dist', { min: 0, max: 120, hard: 1000 }), sl('Softness', 'blur', { min: 0, max: 100, hard: 1000 }), sl('Direction', 'ang', { min: 0, max: 360, unit: '°' }));
  if (t === 'parts') { // cur is the first kind. With mixing on, cur.more holds the others, each with its own settings
    const more = () => cur.mix && cur.more || [], li = Math.min(S.mixAt || 0, more().length), L = li ? more()[li - 1] : cur, to = p => li ? { more: cur.more.map((m, i) => i === li - 1 ? { ...m, ...p } : m) } : p, one = p => up(to(p)), set1 = p => now(to(p)), sk = (l, k, d, v = L[k]) => slider(l, v, d, x => one({ [k]: x }), done), all = () => [cur.kind, ...more().map(m => m.kind)], typed = () => [cur, ...more()].map(m => m.kind + ':' + (m.type || 1));
    const grid = (o, k, f, c = 'g3') => h('div', { class: 'grid ' + c }, Object.entries(o).map(([v, n]) => h('button', { class: (L[k] || Object.keys(o)[0]) === v ? 'on' : '', style: 'padding:0 4px', onclick: () => f(v) }, n)));
    const found = was => { const c = comboFor(all()).filter(q => !was.includes(q)); if (c.length) { c.forEach(q => discover('mix/' + q.name)); toast(`Secret combo found: ${c.map(q => q.name).join(', ')}! Wait for it…`); sound('fuse'); } };
    const puff = (el, k = typed(), big) => burst(el, k, cur.color, cur.color2 || cur.color, big), pick = v => {
      if (!cur.mix) return now({ kind: v, ...START[v] }); const l = more(), was = comboFor(all()), at = all().indexOf(v); S.mixAt = 0;
      if (at >= 0) { if (!l.length) return toast('One kind has to stay. Pick another one first.'); return now(at ? { more: l.filter((_, i) => i !== at - 1) } : { ...l[0], more: l.slice(1) }); }
      if (l.length + 1 >= MOST) return toast(`${MOST} kinds is the most. Click a green one to take it out.`); const { back, ...st } = START[v]; S.mixAt = l.length + 1; now({ more: [...l, { kind: v, color: cur.color, color2: cur.color2 || cur.color, speed: cur.speed, spread: cur.spread, form: 'natural', from: 'edge', dir: 0, ...st }] }); found(was);
    };
    out.push(toggle('Mix kinds together', cur.mix, v => { S.mixAt = 0; now({ mix: v }); }), cur.mix && h('span', { class: 'quiet' }, `Click up to ${MOST} kinds. Some pairs have a secret!`));
    for (const [n, l] of Object.entries(GROUPS)) out.push(h('h3', 0, n), h('div', { class: 'grid g3' }, Object.entries(l).map(([k, m]) => h('button', { class: all().includes(k) ? 'on' : '', style: 'padding:0 2px;font-size:.93em', onclick: e => { puff(e.currentTarget, [k]); pick(k); } }, m))));
    [cur, ...more()].forEach((m, i) => out.push(h('span', { class: 'ty' }, more().length ? KINDS[m.kind] + ': type' : 'Type'), h('div', { class: 'grid g2' }, TYPES[m.kind].map((name, k) => k + 1).map(n => h('button', { class: 'type' + ((TYPES[m.kind][m.type - 1] ? m.type : 1) === n ? ' on' : ''), onclick: e => { puff(e.currentTarget, [m.kind + ':' + n]); now(i ? { more: cur.more.map((q, j) => j === i - 1 ? { ...q, type: n } : q) } : { type: n }); } }, h('small', 0, 'Type ' + n), TYPES[m.kind][n - 1])))));
    out.push(btn('Go insane!', null, e => { const el = e.currentTarget, was = cur.mix ? comboFor(all()) : []; S.mixAt = 0; const m = madness(cur.mix); burst(el, [m, ...(m.more || [])].map(q => q.kind + ':' + q.type), m.color, m.color2, 1.5); now(m); sound('fuse'); if (cur.mix) found(was); }, 'main', 'Mixes everything at random. Press it as often as you like.'));
    const cb = comboFor(all()); if (cb.length) out.push(h('b', { style: 'color:var(--acc)' }, 'Secret combo: ' + cb.map(q => q.name).join(', ')));
    out.push(h('span', 0, 'Rare particles'), seg({ off: 'Off', some: 'Rare', lots: 'More often' }, cur.rare || 'some', v => now({ rare: v })), h('span', { class: 'quiet' }, 'When a rare one appears, click it to catch it.'), btn('Bestiary', 'stuff', () => emit('bestiary'), '', 'See the rare particles you caught, and summon them'), toggle('Behind the shape', cur.back, v => now({ back: v })));
    if (more().length) out.push(h('h3', 0, 'Change the settings of'), h('div', { class: 'grid g2' }, all().map((k, i) => h('button', { class: i === li ? 'on' : '', onclick: () => { S.mixAt = i; props(); } }, KINDS[k]))));
    out.push(h('div', { class: 'sep' }), sk('How many', 'count', { min: 1, max: 200 }), sk('Size', 'size', { min: 1, max: 60, hard: 400 }), sk('Distance', 'spread', { min: 10, max: 500, hard: 3000 }), sk('Speed', 'speed', { min: 5, max: 150 }), sk('Stability', 'stab', { min: 0, max: 100, unit: '%' }, L.stab ?? 70),
      h('h3', 0, 'How they move'), grid(FORMS, 'form', v => set1({ form: v }), 'g2')); if (L.kind === 'wind' || L.form === 'stream') out.push(sk('Direction', 'dir', { min: 0, max: 360, unit: '°' }, L.dir || 0));
    out.push(h('h3', 0, 'Where they come from'), grid(FROM, 'from', v => { if (v === 'custom' && s.length !== 1) return toast('Select one shape first. Then you can place spots on it.'); set1({ from: v }); if (v === 'custom') setTool('spawn'); }), h('h3', 0, 'Color'), colors(L.color, c => one({ color: c }), done), h('h3', 0, 'Second color'), colors(L.color2 || L.color, c => one({ color2: c }), done)); return out;
  }
  out.push(colors(cur.color, c => up({ color: c }), done)); return out;
}
// Good starting values for each kind
export const START = Object.fromEntries(Object.keys(KINDS).map(k => [k, { type: 1, size: 14, count: 45, stab: 70, back: false }])); for (const [k, count, size, stab = 70] of [['lightning', 60, 16, 45], ['pulse', 60, 12, 90], ['tentacles', 80, 26], ['eyes', 50, 24], ['ghosts', 40, 26], ['occult', 60, 20], ['flames', 110, 18], ['code', 60, 22], ['glitch', 70, 14, 40], ['void', 130, 16], ['wind', 60, 16], ['smoke', 60, 14], ['snow', 60, 20], ['gears', 60, 24, 80], ['boom', 45, 18], ['rift', 45, 18], ['maws', 50, 26], ['magic', 90, 20], ['skulls', 45, 30], ['bats', 50, 30], ['spiders', 50, 24], ['chains', 70, 26], ['crystals', 60, 24], ['ducks', 40, 30], ['money', 60, 24], ['magnet', 60, 18], ['clouds', 45, 26], ['celestial', 60, 28, 90], ['holiday', 50, 26], ['songs', 50, 22, 85], ['leaf', 60, 24], ['blood', 55, 24], ['meteor', 45, 26], ['shards', 60, 24], ['dig', 60, 26], ['pumpkin', 45, 26], ['wild', 50, 26, 80], ['bees', 50, 28], ['masks', 45, 26]]) Object.assign(START[k], { count, size, stab }); START.tentacles.back = START.dig.back = START.crystals.back = START.chains.back = true; // these grow out from behind the border
const any = l => l[Math.floor(Math.random() * l.length)], madness = mix => { if (mix) { const a = wild(), l = [], pair = Math.random() < .6 ? any(COMBOS).k : null; if (pair) Object.assign(a, { kind: pair[0], ...START[pair[0]], type: a.type }); for (let i = 0, m = 1 + Math.floor(Math.random() * 2.4); i < m; i++) { const { back, ...q } = wild(); if (!i && pair) Object.assign(q, { kind: pair[1], size: START[pair[1]].size }); if (q.kind !== a.kind && !l.some(p => p.kind === q.kind)) l.push({ ...q, count: Math.round(q.count * .7) }); } return { ...a, more: l }; } return wild(); }, wild = () => { const n = (a, b) => Math.round(G.lerp(a, b, Math.random())), k = any(Object.keys(KINDS)), hot = ['#36f06c', '#b5f51d', '#00ff41', '#6df2b0', '#35d4ff', '#7a3cff', '#c23bff', '#ff4fa3', '#ff4559', '#ff7a2f', '#ffc21a', '#ffffff']; return { kind: k, ...START[k], type: n(1, TYPES[k].length), count: n(40, 160), size: Math.round(START[k].size * (.7 + Math.random())), spread: n(70, 280), speed: n(25, 120), stab: n(0, 80), form: any(Object.keys(FORMS)), from: any(Object.keys(FROM).filter(f => f !== 'custom')), dir: n(0, 360), back: Math.random() < .25, color: any(hot), color2: any(hot) }; };
let nums = null, ringN = 6;
function sizePanel(s) {
  const turn = d => { const f = frame(s); M.transform(M.snapshot(s), { pivot: f.c, d }); emit('draw'); emit('num'); }, dial = h('div', { class: 'dial', role: 'slider', 'aria-label': 'Angle', tabindex: '0' }), out = h('output');
  const aim = e => { const b = dial.getBoundingClientRect(), a = Math.round(G.deg(Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2)) + 90); turn(a - frame(s).r); };
  let done = null; dial.addEventListener('pointerdown', e => { done = M.hook.solo(s); dial.setPointerCapture(e.pointerId); aim(e); dial.onpointermove = aim; }); dial.addEventListener('pointerup', () => { dial.onpointermove = null; done?.(); done = null; commit(); }); dial.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 15, ArrowDown: -15 }[e.key]; if (k) { M.shift(() => turn(k)); e.preventDefault(); e.stopPropagation(); } });
  const inp = (label, get, put) => { const i = h('input', { type: 'number', 'aria-label': label }); i.addEventListener('change', () => { if (i.value !== '' && isFinite(+i.value)) M.shift(() => put(+i.value)); numbers(); }); return { el: h('label', { class: 'between' }, label, h('span', { class: 'num' }, i)), i, get }; };
  const re = (hx, hy) => v => { const f = frame(s), k = Math.max(1, v) / Math.max(.01, hx ? f.w : f.h), same = !f.sides; const sn = M.snapshot(s); M.resize(sn, f, 0, 0, hx || same ? k : 1, hy || same ? k : 1, false); emit('draw'); }, mv = i => v => { const f = frame(s), t = [0, 0]; t[i] = v - f.c[i]; M.transform(M.snapshot(s), { t }); emit('draw'); };
  const A = inp('Angle', f => f.r, v => turn(v - frame(s).r)), F = [A, inp('Width', f => f.w, re(1, 0)), inp('Height', f => f.h, re(0, 1)), inp('Left to right', f => f.c[0], mv(0)), inp('Top to bottom', f => f.c[1], mv(1))];
  nums = { F, dial, out, s }; numbers(); const rn = counter('Copies in a ring', () => ringN, k => { ringN = G.clamp(ringN + k, 2, 60); });
  return [h('div', { class: 'angle' }, dial, out), h('div', { class: 'grid g3' }, [-45, -15, -1, 45, 15, 1].map(d => h('button', { onclick: () => { M.shift(() => turn(d)); sound('tick'); } }, (d > 0 ? '+' : '−') + Math.abs(d) + '°'))), btn('Back to 0°', 'undo', () => M.shift(() => turn(-frame(s).r))), h('div', { class: 'sep' }), F.map(f => f.el), h('div', { class: 'sep' }), rn, btn('Make the ring', 'ring', () => M.ringCopies(ringN), '', 'Copies go around the middle of the page')];
}
function numbers() {
  const s = selected(), f = frame(s), r = $('#read'); r.textContent = f ? `Angle ${Math.round(G.normDeg(f.r) * 10) / 10}°   ·   ${Math.round(f.w)} × ${Math.round(f.h)}` : '';
  if (!f || !nums || !nums.dial.isConnected && nums.s[0] !== s[0]) return; for (const q of nums.F) if (document.activeElement !== q.i) q.i.value = Math.round(q.get(f) * 10) / 10; nums.dial.style.setProperty('--a', f.r); nums.out.textContent = Math.round(G.normDeg(f.r) * 10) / 10 + '°';
}

// ---------- layers ----------
let dragId = null; const layersSoon = () => soon(3)();
export function thumb(objs, size, pad = 3, effects = false) {
  const c = document.createElement('canvas'), k = Math.min(2, devicePixelRatio || 1) * size; c.width = c.height = k; c.style.width = c.style.height = size + 'px'; const x = c.getContext('2d', { willReadFrequently: true }), b = objs.reduce((a, o) => { const q = M.worldBox(o), m = M.wide(o.stroke) / 2; return [Math.min(a[0], q.x0 - m), Math.min(a[1], q.y0 - m), Math.max(a[2], q.x1 + m), Math.max(a[3], q.y1 + m)]; }, [1e9, 1e9, -1e9, -1e9]), z = (k - pad * 2) / Math.max(b[2] - b[0], b[3] - b[1], 1);
  x.translate(k / 2, k / 2); x.scale(z, z); x.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2); const free = !objs.every(o => S.doc?.objs.includes(o)), all = f => free ? M.within(objs, f) : f(); all(() => { for (const o of objs) drawObj(x, effects || objs.length > 1 ? o : M.share({ ...o, hide: false, glow: { on: false }, shadow: { on: false }, parts: { on: false } }, o), z, STILL, 300); }); return c;
}
// Each row is kept and reused. Only rows whose shape, paint or name changed are made again, and their pictures a few at a time.
const ROWS = new Map(); let todo = [], painting = 0, head = null, list = null;
const look = o => `${M.seen(o).v}|${o.r}|${o.op}|${JSON.stringify(o.fill)}${o.fill.img && picture(o.fill.img) ? 1 : ''}|${o.stroke.on ? JSON.stringify(o.stroke) : ''}`;
const picsSoon = () => { if (!painting) painting = requestAnimationFrame(() => { painting = 0; const end = performance.now() + 6; while (todo.length && performance.now() < end) { const r = todo.shift(); if (ROWS.get(r.o.id) !== r || !M.byId(r.o.id)) continue; const c = thumb([r.o], 32); r.pic.replaceWith(c); r.pic = c; } if (todo.length) picsSoon(); }); };
function layers() {
  const L = $('#layers'), s = new Set(S.sel), none = !S.sel.length;
  if (!list) { head = h('div', { class: 'lhead' }, h('h3', 0, 'Layers'), h('button', { onclick: () => M.order('up'), title: 'Move up one layer' }, icon('up'), 'Up'), h('button', { onclick: () => M.order('down'), title: 'Move down one layer' }, icon('down'), 'Down')); list = h('div', { class: 'llist' }); L.replaceChildren(head, list); }
  head.querySelectorAll('button').forEach(b => { b.disabled = none; }); const els = S.doc.objs.slice().reverse().map(o => layerRow(o, s.has(o.id))); for (const k of ROWS.keys()) if (ROWS.size > S.doc.objs.length && !M.byId(k)) ROWS.delete(k);
  if (!els.length) els.push(h('p', { class: 'quiet', style: 'padding:6px' }, 'Your shapes will be listed here.')); if (els.length !== list.children.length || els.some((e, i) => e !== list.children[i])) { const at = list.scrollTop; list.replaceChildren(...els); list.scrollTop = at; }
  const key = [...s].join(), a = key !== shown && list.querySelector('.on'); if (a && (a.offsetTop - list.offsetTop < list.scrollTop || a.offsetTop - list.offsetTop > list.scrollTop + list.clientHeight - 40)) a.scrollIntoView({ block: 'nearest' }); shown = key;
}
let shown = '';
function layerRow(o, on) {
  const key = `${M.nameOf(o)}|${!!o.g}|${!!o.lock}|${!!o.hide}`, l = look(o); let r = ROWS.get(o.id);
  if (!r || r.o !== o || r.key !== key) {
    const nm = h('span', { title: 'Double-click to rename' }, M.nameOf(o)), pic = r?.look === l ? r.pic : h('canvas', { width: 1, height: 1 });
    const el = h('div', { class: 'lay' + (o.g ? ' grp' : ''), draggable: true, onclick: e => { if (e.target.closest('button,input')) return; if (e.ctrlKey || e.shiftKey) M.select([o.id], true); else M.select([o.id]); }, ondragstart: () => { dragId = o.id; }, ondragover: e => { e.preventDefault(); el.classList.add('over'); }, ondragleave: () => el.classList.remove('over'), ondrop: e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); const a = S.doc.objs, q = M.byId(dragId); if (!q || q === o) return; a.splice(a.indexOf(q), 1); a.splice(a.indexOf(o) + 1, 0, q); commit(); } }, pic, nm,
      h('button', { class: o.lock ? 'off' : '', title: o.lock ? 'Unlock' : 'Lock', 'aria-label': 'Lock', onclick: () => { o.lock = !o.lock; commit(); emit('sel'); } }, icon(o.lock ? 'lock' : 'unlock')), h('button', { class: o.hide ? 'off' : '', title: o.hide ? 'Show' : 'Hide', 'aria-label': 'Hide', onclick: () => { o.hide = !o.hide; commit(); emit('sel'); } }, icon(o.hide ? 'noeye' : 'eye')));
    nm.addEventListener('dblclick', () => { const i = h('input', {}); i.value = M.nameOf(o); let done = false; const end = ok => { if (done) return; done = true; if (ok && i.value.trim()) { o.name = i.value.trim(); commit(); } ROWS.delete(o.id); layers(); }; i.addEventListener('blur', () => end(true)); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); el.draggable = false; nm.replaceWith(i); i.focus(); i.select(); });
    r = { o, key, el, pic, look: r?.look === l ? l : '' }; ROWS.set(o.id, r);
  }
  if (r.look !== l) { r.look = l; if (!todo.includes(r)) todo.push(r); picsSoon(); } r.el.classList.toggle('on', on); return r.el;
}

// ---------- pictures for menus ----------
function pic(k, size) { const c = document.createElement('canvas'), z = size * 2; c.width = c.height = z; c.style.cssText = `width:${size}px;height:${size}px`; const x = c.getContext('2d'), a = SHAPES[k].ar || 1, w = a > 1 ? 88 : 88 * a, t = a > 1 ? 88 / a : 88, p = Object.fromEntries(Object.entries(SHAPES[k].p).map(([n, q]) => [n, q.def])); x.scale(z / 100, z / 100); x.translate(50, 50); x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--acc'); x.fill(G.path2d(SHAPES[k].f(w, t, p)), 'evenodd'); return c; }
function patPic(k, f) { const c = document.createElement('canvas'); c.width = c.height = 64; c.style.cssText = 'width:34px;height:34px;border-radius:5px'; const x = c.getContext('2d'), t = patternTile({ ...f, pat: k, size: 60 }), z = f.more?.length > 2 ? 2 : 3, p = x.createPattern(t.c, 'repeat'); p.setTransform(new DOMMatrix().scale(z / t.x, z / t.y)); x.fillStyle = p; x.fillRect(0, 0, 64, 64); return c; }

// ---------- pop-ups ----------
const pop = $('#pop'); let opener = null, onClose = null;
export function closePop() { if (pop.hidden) return; pop.hidden = true; pop.className = ''; pop.style.cssText = ''; opener = null; const f = onClose; onClose = null; f?.(); }
function openAt(el, kids, w, left) { if (opener === el && !pop.hidden) return closePop(); closePop(); opener = el; const b = el.getBoundingClientRect(); pop.replaceChildren(...kids); pop.hidden = false; pop.style.width = w + 'px'; const ph = Math.min(pop.offsetHeight, innerHeight - 100), below = el.closest('#opts,#top'); pop.style.left = G.clamp(left ? b.left - w - 10 : below ? b.left : b.right + 10, 8, innerWidth - w - 8) + 'px'; pop.style.top = G.clamp(below ? b.bottom + 6 : b.top - 20, 60, innerHeight - ph - 12) + 'px'; }
export function openMid(kids, close) { closePop(); pop.className = 'mid'; pop.replaceChildren(h('button', { class: 'x', onclick: closePop, 'aria-label': 'Close' }, icon('x'), 'Close'), ...kids); pop.hidden = false; onClose = close; }
// Pictures of the shapes are drawn once, a few at a time, while the app has nothing else to do. One that is not ready yet appears a moment later.
const tiles = {}; let tilesTheme = '', waiting = [], drawing = false;
const fresh = () => { if (tilesTheme !== set.theme) { tilesTheme = set.theme; for (const n in tiles) delete tiles[n]; } };
function drawTiles() { const t = performance.now(); while (waiting.length && performance.now() - t < 7) { const [k, n] = waiting.shift(); n.getContext('2d').drawImage(tiles[k] ||= pic(k, 52), 0, 0); } if (waiting.length) requestAnimationFrame(drawTiles); else drawing = false; }
const tile = (k, size) => { fresh(); const n = document.createElement('canvas'); n.width = n.height = 104; if (size) n.style.cssText = `width:${size}px;height:${size}px`; if (tiles[k]) n.getContext('2d').drawImage(tiles[k], 0, 0); else { waiting.push([k, n]); if (!drawing) { drawing = true; requestAnimationFrame(drawTiles); } } return n; };
export function warmTiles() { const idle = window.requestIdleCallback || (f => setTimeout(() => f({ timeRemaining: () => 6 }), 60)); idle(d => { fresh(); for (const k in SHAPES) { if (tiles[k]) continue; if (d.timeRemaining() < 3) break; tiles[k] = pic(k, 52); } if (Object.keys(SHAPES).some(k => !tiles[k])) warmTiles(); }); }
function shapePop(el, f, left, pin = false) { // basic shapes one by one, emblem shapes with all their versions next to each other
  const go = k => e => {
    if (!pin) { closePop(); return f(k); }
    const n = set.favorites.indexOf(k);
    if (n < 0) set.favorites.push(k); else set.favorites.splice(n, 1);
    keepSettings();
    e.currentTarget.classList.toggle('on', n < 0);
    e.currentTarget.setAttribute('aria-pressed', String(n < 0));
  };
  const attrs = k => {
    const yes = pin && set.favorites.includes(k);
    return {onclick:go(k),class:yes?'on':'','aria-pressed':pin?String(yes):null};
  };
  const basic = [], fams = []; for (const [k, d] of Object.entries(SHAPES)) { if (d.of) continue; const l = family(k); if (l.length < 2) basic.push(h('button', attrs(k), tile(k), d.name)); else fams.push(h('div', { class: 'fam', style: `grid-column:span ${l.length}` }, h('span', 0, d.name), h('div', 0, l.map(n => h('button', { title: SHAPES[n].name, 'aria-label': SHAPES[n].name, ...attrs(n) }, tile(n)))))); }
  const favorites = set.favorites.filter(k => SHAPES[k]);
  const head = [btn(pin ? 'Done pinning' : 'Pin shapes', 'stuff', () => { closePop(); shapePop(el, f, left, !pin); }, pin ? 'main' : '')];
  if (pin) head.push(h('p', { class:'quiet' }, 'Choose favorites. Click again to unpin. Press Done pinning to use them.'));
  else if (favorites.length) head.push(h('h3', 0, 'Favorites'), h('div', {class:'tiles pins'}, favorites.map(k => h('button', {onclick:go(k)}, tile(k), SHAPES[k].name))));
  openAt(el, [...head, h('h3', 0, 'Basic shapes'), h('div', { class: 'tiles' }, basic), h('h3', 0, 'Emblem shapes, each with its other versions'), h('div', { class: 'fams' }, fams)], Math.min(790, innerWidth - (left ? 330 : 120)), left);
}
function place(objs) { // put a ready-made thing in the middle of what he is looking at
  const f = frame(objs), k = Math.min(S.doc.w, S.doc.h) / 1000, big = Math.max(f.w, f.h) * k > Math.min(S.doc.w, S.doc.h) * .95 ? .9 : 1, c = S.doc.objs.length ? viewCentre() : [S.doc.w / 2, S.doc.h / 2]; M.transform(M.snapshot(objs), { pivot: f.c, s: k * big, t: [c[0] - f.c[0], c[1] - f.c[1]] }); M.add(objs); emit('born', objs); setTool('select'); commit(); sound('place');
}
async function stuffPop(el) {
  const mine = await kv.list('stamp').catch(() => []); mine.sort((a, b) => b.t - a.t);
  const my = mine.map(q => { const r = h('button', { onclick: () => { closePop(); Object.assign(S.doc.imgs, q.imgs); place(M.copies(q.objs)); } }, thumb(q.objs, 108, 6), q.name), x = h('button', { class: 'plain bad', style: 'min-height:26px;flex-direction:row', onclick: async () => { await kv.put('old/' + q.id, JSON.stringify(q)); await kv.del('stamp/' + q.id); closePop(); stuffPop(el); } }, 'Remove'); return h('div', { class: 'grid' }, r, x); });
  openAt(el, [h('h3', 0, 'My pieces'), h('button', { class: 'main', disabled: !S.sel.length, onclick: async () => { const o = M.clone(selected()), id = 's' + Date.now().toString(36), k = 1000 / Math.min(S.doc.w, S.doc.h), imgs = {}; M.imgsIn(o).forEach(q => { imgs[q] = S.doc.imgs[q]; }); M.transform(M.snapshot(o), { s: k }); await kv.put('stamp/' + id, JSON.stringify({ id, t: Date.now(), name: M.nameOf(o[0]), objs: o, imgs })); sound('save'); closePop(); stuffPop(el); toast('Saved. You can use this piece in any project.'); } }, icon('save'), S.sel.length ? 'Save the selected shapes here' : 'Select shapes first to save them here'), h('div', { class: 'tiles lg', style: 'margin-top:10px' }, my), h('h3', 0, 'Ready-made emblems'), presetTiles(f => { closePop(); place(build(f)); })], Math.min(600, innerWidth - 420));
}
// Cache the rendering, never the DOM node. Reusing a canvas moved it out of
// the Gallery when the editor's Emblems menu opened.
const shots = new Map();
function preview(p, size, pad) {
  const key = [p.name, size, Math.min(2, devicePixelRatio)].join('/');
  if (!shots.has(key)) {
    const objs = p.f();
    for (const o of objs) o.parts.on = false;
    shots.set(key, thumb(objs, size, pad));
  }
  const source = shots.get(key), copy = source.cloneNode();
  copy.getContext('2d').drawImage(source, 0, 0);
  copy.setAttribute('aria-hidden', 'true');
  return copy;
}
export const crestPic = (theme, size) => preview(CRESTS[theme], size, Math.max(2, size * .06));
export function crestBook(f) {
  const tiles = Object.entries(CRESTS).filter(unlocked).map(([key, p]) => {
    const t = THEMES[key], found = set.stars?.[key];
    return h('button', { style: `--tint:${t[7]}`, onclick: () => { discover('crest/'+key); closePop(); f(p.f, p.name); } },
      crestPic(key, 104), h('strong', 0, p.name), h('small', 0, t[0]), found && h('span', { title: 'Stars found in Play', 'aria-label': 'Stars found in Play' }, '★'));
  });
  openMid([h('h2', 0, 'Theme crests'), h('p', { class: 'quiet' }, 'Choose a crest to edit. You can change every shape.'),
    h('div', { class: 'crests' }, tiles)]);
}
export const presetTiles = f => h('div', { class: 'tiles lg' },
  PRESETS.map(p => h('button', { onclick: () => f(p.f, p.name) }, preview(p, 108, 6), p.name)),
  h('button', { class: 'crest-book', onclick: () => crestBook(f) }, crestPic(set.theme, 108), 'Theme crests'));

export function settingsPop() {
  const re = () => { applyTheme(); readTheme(); keepSettings(); document.dispatchEvent(new Event('theme')); if (S.doc) refresh(); };
  const tb = Object.entries(THEMES).filter(unlocked).map(([k, t]) => h('button', { style: `background:${t[2]};color:${t[5]};border-color:${set.theme === k ? t[7] : t[4]}`, 'aria-pressed': String(set.theme === k), onclick: () => { sound('place'); if (set.theme !== k && !set.motion) toast('Movement is switched off, so the theme changed without its animation.'); if (set.theme !== k) changeTheme(k, () => { const open = !pop.hidden && pop.querySelector('.themes'), y = pop.scrollTop; set.theme = k; re(); if (open) { settingsPop(); pop.scrollTop = y; } }); } }, crestPic(k, 34), t[0] + (set.theme === k ? ' ✓' : '')));
  const move = v => {
    if (v) set.beforeCalm = null;
    set.motion = v; re(); settingsPop();
  };
  openMid([h('h2', 0, 'Settings'), ...(set.motion ? [] : [h('div', { class: 'between notice' }, h('span', 0, 'Movement is switched off. Scenes, pets, particles and theme changes stand still.'), btn('Turn movement on', 'play', () => move(true), 'main'))]), h('h3', 0, 'Theme'), h('div', { class: 'themes' }, tb), h('div', { class: 'grid g2', style: 'margin-top:18px;gap:6px 30px;align-items:center' }, toggle('Movement: scenes, pets, particles, theme changes', set.motion, move), toggle('Living Gallery: scenes and pets', set.world, v => { set.world = v; re(); }), toggle('Bigger words and buttons', set.big, v => { set.big = v; re(); }), toggle('Fast mode (for slow PCs)', set.fast, v => { set.fast = v; keepSettings(); resizeStage(); world(); }), toggle('Outlines grow with the shape', set.scaleLines, v => { set.scaleLines = v; keepSettings(); }), toggle('Calm mode: no movement, no sound', !set.motion && !set.sound, v => {
      if (v) { set.beforeCalm = { motion: set.motion, sound: set.sound }; set.sound = false; move(false); }
      else { const previous = set.beforeCalm; set.beforeCalm = null; set.sound = previous?.sound ?? true; move(previous?.motion ?? true); }
    }), toggle('Animate theme changes', set.transitions, v => { set.transitions = v; keepSettings(); }), toggle('Show pets only in Play', !!set.playPetsOnly, v => { set.playPetsOnly = v; keepSettings(); world(); })), h('h3', { style: 'margin-top:18px' }, 'Sound'), soundBox(), updateBox(), logBox()]);
}
function soundBox() { // instrument, tune, and a song of his own
  const box = h('div', { class: 'grid', style: 'gap:10px' }), hear = () => { rewind(); sound('place', set.tune === 'free' ? 1 : 8); };
  const pickSong = () => { const i = h('input', { type: 'file', accept: '.mid,.midi,.kar' }); i.addEventListener('change', async () => { const f = i.files[0]; if (!f) return; try { const s = { name: f.name.replace(/\.[^.]+$/, '').slice(0, 40), parts: readMidi(await f.arrayBuffer()), part: 0 }; setOwn(s); await kv.put('settings/song', JSON.stringify(s)); set.tune = 'mine'; keepSettings(); draw(); hear(); toast('Your song is ready. Click anything to play it.'); } catch (e) { toast(e.message); } }); i.click(); };
  const draw = () => {
    const s = ownSong(), pick = (list, key, f) => h('div', { class: 'grid g3' }, Object.entries(list).map(([k, n]) => h('button', { class: set[key] === k ? 'on' : '', 'aria-pressed': String(set[key] === k), onclick: () => f(k) }, n)));
    box.replaceChildren(h('div', { class: 'grid g2', style: 'gap:6px 30px;align-items:center' }, toggle('Sounds', set.sound, v => { set.beforeCalm = null; set.sound = v; keepSettings(); sound('place'); if (!set.motion) { const y = pop.scrollTop; settingsPop(); pop.scrollTop = y; } }), slider('Sound volume', set.vol, { min: 0, max: 100, unit: '%' }, v => { set.vol = v; keepSettings(); }, () => sound('place'))),
      h('span', { class: 'quiet' }, 'Instrument'), pick(NOTES, 'notes', k => { set.notes = k; keepSettings(); draw(); hear(); }),
      h('span', { class: 'quiet' }, 'Tune. Every click on a button plays the next bit of it.'), pick(TUNES, 'tune', async k => { if (k === 'mine') { if (!ownSong()) await loadSong(); if (!ownSong()) return pickSong(); } set.tune = k; keepSettings(); draw(); hear(); }),
      ...(set.tune === 'mine' && s ? [h('div', { class: 'row' }, h('span', { style: 'flex:2' }, s.name), btn('Pick another song', 'open', pickSong), s.parts.length > 1 && btn(`Try another part (${s.part % s.parts.length + 1} of ${s.parts.length})`, null, () => { s.part = (s.part + 1) % s.parts.length; kv.put('settings/song', JSON.stringify(s)); draw(); hear(); }))] : [h('span', { class: 'quiet' }, 'My song plays any song you have as a MIDI file (.mid). The file stays on this PC.')]));
  }; draw(); return box;
}
function logBox() { // the diary (log.js)
  return h('div', { class: 'row', style: 'margin-top:12px' }, h('span', { class: 'quiet', style: 'flex:2' }, 'Something wrong? Copy the log and send it. It has no art or names in it.'), btn('Copy the log', 'copy', async e => { const b = e.currentTarget, t = (await readLog()).slice(-60000); try { await navigator.clipboard.writeText(t); toast('Copied. Now paste it in a message.'); } catch { const a = h('textarea', { style: 'position:fixed;opacity:0' }); a.value = t; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); toast(ok ? 'Copied. Now paste it in a message.' : 'Copying did not work. Use Show the file instead.'); } b.blur(); }), NATIVE && btn('Show the file', 'open', async () => { await readLog(); showLog(); }));
}
function updateBox() { // looks for a newer version on GitHub, only when the button is pressed
  if (!NATIVE) return '';
  const call = async (p, o) => { const r = await fetch('/api/' + p, o), t = await r.text(); if (!r.ok) throw new Error(t); return t; }, post = { method: 'POST' };
  const note = h('span'), b = btn('Check for updates', 'down', press); let ready = false;
  call('version').then(v => { note.textContent ||= `You have version ${v}.`; });
  async function press() {
    b.disabled = true; note.textContent = ready ? 'Getting the update. The app will restart by itself.' : 'Looking…';
    try {
      if (ready) { await call('install', post); await window.saveNow(); await call('restart', post); return; }
      const u = JSON.parse(await call('check')); ready = u.newer; note.textContent = ready ? `Version ${u.latest} is ready.` : `You have the newest version (${u.current}).`;
      if (ready) { b.lastChild.textContent = 'Update now'; b.classList.add('main'); }
    } catch (e) { note.textContent = e.message; }
    b.disabled = false;
  }
  return h('div', { class: 'row', style: 'margin-top:18px;gap:14px' }, b, h('div', { style: 'flex:2' }, note));
}
export function helpPop() {
  const K = [['V', 'Select'], ['Ctrl Z', 'Undo'], ['N', 'Nodes'], ['Ctrl Y', 'Redo'], ['S', 'Shapes'], ['Ctrl C', 'Copy'], ['L', 'Line'], ['Ctrl V', 'Paste'], ['E', 'Eraser'], ['Ctrl D', 'Make another one'], ['X', 'Cut'], ['I', 'Import a picture'], ['T', 'Text'], ['Ctrl A', 'Select everything'], ['P', 'Open the Paint tab'], ['Ctrl G', 'Group'], ['C', 'Connect'], ['Ctrl E', 'Export'], ['M', 'Mirror'], ['Space', 'Both sides at once'], ['U', 'Pull'], ['0', 'Show the whole page'], ['F', 'Fuse the selected shapes'], ['A', 'Cut them apart'], ['B', 'Undo a fuse'], ['Delete', 'Delete'], ['Arrows', 'Move a tiny bit']];
  openMid([h('h2', 0, 'Help'), h('h3', 0, 'Mouse'), h('p', 0, 'Roll the wheel to zoom. Hold the right button and drag to move the page around.'), h('p', 0, 'Hold Shift while clicking to select more than one shape. Hold Alt while pulling a corner to stretch it freely.'), h('p', 0, 'Hold Ctrl while you drag to keep things neat: straight lines, even steps, tidy angles, same proportions. It works with Select, Line, Nodes, Cut, Pull and Connect.'), h('p', 0, 'Animation: click a shape, click a time at the bottom, then drag the shape. That makes a node. Press Space to play. Nodes closer together make it faster.'), h('p', 0, 'Grid shows copies of the selected shape side by side. With Magnet on, the shape jumps from place to place, and Copy fills the next free place.'), h('p', 0, 'Hold Shift (or Space) while changing a size, and both sides grow together. It also works together with Ctrl.'), h('h3', 0, 'Rare particles'), h('p', 0, 'Now and then a rare particle appears: small ones are 1 in 500, the special one of each kind is 1 in 1,000, and the big ones are 1 in 6,000. Click one with the Select tool to catch it. It goes into the Bestiary, and from there you can summon it whenever you like.'), h('h3', 0, 'Keyboard'), h('div', { class: 'keys' }, K.flatMap(([a, b]) => [h('kbd', 0, a), h('span', 0, b)])), h('p', { style: 'margin-top:16px' }, 'Your art saves by itself. You can always press Undo.')]);
}

// ---------- wiring ----------
function ui() { if (!S.doc) return; opts(); if (document.body.classList.contains('film')) return; $('#hint').textContent = S.tool === 'cut' && S.cut.from !== 'page' ? 'Click to cut this shape out of everything it touches, or drag to choose its size.' : HINT[S.tool]; }
// Panels are redrawn at most once per frame, however many changes happen in between.
const due = new Set(); let queued = 0; const ORDER = [() => mark(), ui, props, layers, numbers], soon = (...k) => () => { k.forEach(i => due.add(i)); if (!queued) queued = requestAnimationFrame(flush); };
function flush() { cancelAnimationFrame(queued); queued = 0; if (!S.doc) return due.clear(); const l = [...due].sort(); due.clear(); l.forEach(i => ORDER[i]()); }
export function refresh() { due.clear(); rail(); mirrorMark(); ui(); props(); layers(); numbers(); }
let tt; export function showToast({ m }) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1800 + m.length * 45); }
export function initPanels() {
  on('sel', soon(1, 2, 3, 4)); on('ui', soon(1)); on('tool', soon(0, 1, 2)); on('num', soon(4)); on('hist', hist); on('changed', soon(3, 4)); on('zoom', zoomText); on('toast', showToast); on('geo', soon(3, 4)); on('mirror', () => { mirrorMark(); soon(1, 2, 3)(); });
  addEventListener('click', e => { const b = e.target.closest?.('button'); if (b && quietFor() > 60) sound('tick'); if (e.detail) b?.blur(); }); // so Space never presses the last button again
  on('editText', () => { S.tab = 'shape'; flush(); props(); const t = $('#txt'); if (t) { t.focus(); t.select(); } });
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !(opener && opener.contains(e.target))) { closePop(); } }, true);
}
