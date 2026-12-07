// Start-up, gallery, saving, exporting, importing, keyboard.
import * as M from './model.js';
import { S, on, emit, toast, commit } from './model.js';
import * as G from './geom.js';
import { loadFont, FONTS } from './shapes.js';
import { drawPage, toSVG, inkBox, STILL, pictureLoaded } from './render.js';
import { kv, set, loadSettings, applyTheme, saveFile, showFolder, sound, NATIVE, keepSettings } from './settings.js';
import { initStage, fitSoon, readTheme, setTool, fitPage, toWorld, viewCentre, busy, redraw } from './stage.js';
import { h, btn, icon, initPanels, topBar, refresh, openMid, closePop, presetTiles, settingsPop, toggle, dropSelNode } from './panels.js';
import { build } from './presets.js';

const $ = s => document.querySelector(s), home = $('#home');

// ---------- saving ----------
let timer = 0, saving = Promise.resolve(), unsaved = false;
const label = t => { const s = $('#saved'); if (s) s.textContent = t; };
on('changed', () => { unsaved = true; label('Saving…'); clearTimeout(timer); timer = setTimeout(save, 500); });
function pagePic(size) {
  const k = size / Math.max(S.doc.w, S.doc.h), c = document.createElement('canvas'); c.width = Math.max(1, S.doc.w * k); c.height = Math.max(1, S.doc.h * k); const x = c.getContext('2d'); x.scale(k, k); drawPage(x, k, STILL, { max: 400 }); return c.toDataURL('image/webp', .85);
}
export function save() {
  clearTimeout(timer); if (!unsaved || !S.doc) return saving; unsaved = false; const d = S.doc; d.t = Date.now();
  const used = new Set(d.objs.map(o => o.fill.img).filter(Boolean)), body = JSON.stringify({ ...d, imgs: Object.fromEntries(Object.entries(d.imgs).filter(([k]) => used.has(k))) }), meta = JSON.stringify({ id: d.id, name: d.name, t: d.t, w: d.w, h: d.h, pic: pagePic(360) });
  saving = saving.then(async () => { await kv.put('doc/' + d.id, body); await kv.put('meta/' + d.id, meta); if (!unsaved && S.doc === d) label('Saved'); if (d.live && S.doc === d) await writeExport(d.live).catch(() => { }); }).catch(e => { unsaved = true; label('Not saved'); toast('Saving did not work: ' + e.message); });
  return saving;
}
window.saveNow = async () => { await save(); await saving; };
window.flushAndQuit = async () => { try { await save(); await saving; } finally { fetch('/api/quit', { method: 'POST' }); } };
addEventListener('pagehide', () => save()); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ---------- documents ----------
const fresh = (w, ht, name) => ({ id: 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, w, h: ht, bg: '#0b0f0c', objs: [], imgs: {}, t: Date.now() });
function show(d) { closePop(); S.doc = d; S.doc.imgs ||= {}; S.sel = []; S.tool = 'select'; S.nodeSel = null; document.body.classList.remove('home'); M.resetHistory(); topBar({ home: goHome, export: exportPop }); refresh(); fitSoon(); redraw(); }
function create(w, ht, name, f) { const d = fresh(w, ht, name); show(d); if (f) { const o = build(f); S.doc.objs.push(...o); commit(); refresh(); fitPage(); } else emit('changed'); sound('place'); }
async function open(id) { const t = await kv.get('doc/' + id); if (!t) return toast('That art could not be found.'); show(JSON.parse(t)); label('Saved'); }
async function goHome() { if (busy()) return; await save(); document.body.classList.add('home'); closePop(); gallery(); }

// ---------- gallery ----------
let bin = false;
const when = t => { const d = new Date(t), n = new Date(), days = Math.round((new Date(n).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5), c = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return days === 0 ? `Today, ${c}` : days === 1 ? `Yesterday, ${c}` : d.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }); };
async function gallery() {
  const all = (await kv.list('meta').catch(e => { toast('The gallery could not be read: ' + e.message); return []; })).sort((a, b) => b.t - a.t), list = all.filter(m => !!m.gone === bin), gone = all.filter(m => m.gone).length; if (!gone && bin) { bin = false; return gallery(); }
  const put = m => kv.put('meta/' + m.id, JSON.stringify(m)).then(gallery);
  const card = m => h('div', { class: 'card', tabindex: '0', role: 'button', 'aria-label': 'Open ' + m.name, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget && !bin) open(m.id); }, onclick: e => { if (!e.target.closest('button') && !bin) open(m.id); } }, h('img', { src: m.pic, alt: '' }), h('div', { class: 't' }, m.name), h('div', { class: 'd' }, when(m.t)), h('div', { class: 'b' }, bin
    ? [btn('Put back', null, () => { delete m.gone; put(m); }), btn('Delete forever', null, e => { const b = e.currentTarget; if (b.dataset.sure) { kv.del('doc/' + m.id).then(() => kv.del('meta/' + m.id)).then(gallery); } else { b.dataset.sure = 1; b.textContent = 'Really delete?'; } }, 'bad')]
    : [btn('Export', null, async () => { await open(m.id); exportPop(); }), btn('Copy', null, async () => { const d = JSON.parse(await kv.get('doc/' + m.id)); d.id = fresh(1, 1, '').id; d.name = m.name + ' copy'; d.t = Date.now(); delete d.live; await kv.put('doc/' + d.id, JSON.stringify(d)); put({ ...m, id: d.id, name: d.name, t: d.t }); }), btn('Delete', null, () => { m.gone = Date.now(); put(m); toast('Moved to Deleted art. You can put it back.'); }, 'bad')]));
  const nb = (n, w, t, cls) => h('button', { class: cls || '', onclick: () => create(w, t, 'New ' + n.toLowerCase()) }, n, h('small', 0, `${w} × ${t}`));
  home.replaceChildren(h('div', { class: 'hh' }, h('img', { src: 'icon.svg', alt: '' }), h('h1', 0, 'Emblemancer'), btn('Settings and themes', 'gear', settingsPop)),
    ...(bin ? [] : [h('h2', { style: 'margin-top:0' }, 'Make something new'), h('div', { class: 'new' }, nb('Logo', 1000, 1000, 'main'), nb('Icon', 512, 512), nb('Wallpaper', 1920, 1080), nb('Thumbnail', 1280, 720), h('button', { onclick: pickFile }, 'Open a file', h('small', 0, 'SVG, PNG or JPG')))]),
    h('div', { class: 'bar' }, h('h2', 0, bin ? 'Deleted art' : 'Your art'), (gone || bin) && btn(bin ? 'Back to your art' : `Deleted art (${gone})`, bin ? 'home' : 'trash', () => { bin = !bin; gallery(); })), list.length ? h('div', { class: 'cards' }, list.map(card)) : h('p', { class: 'quiet' }, 'Nothing here yet. Press Logo to start, or pick an emblem below.'), ...(bin ? [] : [h('h2', 0, 'Start from an emblem'), presetTiles((f, n) => create(1000, 1000, n, f))]));
}
document.addEventListener('theme', () => { if (document.body.classList.contains('home')) gallery(); });

// ---------- export ----------
const clean = n => n.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Art';
function render(x, size) { // x: {kind, size, clear, trim}
  const b = x.trim ? inkBox() : { x: 0, y: 0, w: S.doc.w, h: S.doc.h }, k = size / Math.max(b.w, b.h), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k)); const g = c.getContext('2d');
  if (x.kind === 'jpg' || !x.clear) { g.fillStyle = S.doc.bg || (x.kind === 'jpg' ? '#ffffff' : 'transparent'); if (S.doc.bg || x.kind === 'jpg') g.fillRect(0, 0, c.width, c.height); } g.scale(k, k); g.translate(-b.x, -b.y); drawPage(g, k, STILL, { bg: false, max: Math.max(1400, size) }); return c;
}
async function makeBlob(x) {
  await Promise.all(S.doc.objs.filter(o => o.fill.img).map(o => pictureLoaded(o.fill.img))); if (x.kind === 'svg') return new Blob([toSVG({ bg: !x.clear, box: x.trim ? inkBox() : { x: 0, y: 0, w: S.doc.w, h: S.doc.h } })], { type: 'image/svg+xml' });
  const c = render(x, x.size); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('the picture is too big')), x.kind === 'jpg' ? 'image/jpeg' : 'image/png', .95));
}
const writeExport = async x => saveFile(x.file, await makeBlob(x));
function exportPop() {
  const o = { kind: 'jpg', size: 2048, clear: false, trim: false, ...(set.exp || {}), ...(S.doc.live || {}) }, pic = h('div', { class: 'pic' }), ctl = h('div', { class: 'ctl' }), file = () => `${clean(S.doc.name)}.${o.kind}`; let keep = !!S.doc.live, done = '';
  const draw = () => {
    const c = render(o, 440 * Math.min(2, devicePixelRatio)); c.style.width = c.width / Math.min(2, devicePixelRatio) + 'px'; pic.replaceChildren(c); const pick = (k, v, n) => h('button', { class: o[k] === v ? 'on' : '', onclick: () => { o[k] = v; done = ''; draw(); } }, n);
    ctl.replaceChildren(h('h3', { style: 'margin:0' }, 'Kind of file'), h('div', { class: 'grid g3' }, pick('kind', 'jpg', 'JPG'), pick('kind', 'png', 'PNG'), pick('kind', 'svg', 'SVG')), h('p', { class: 'quiet' }, { jpg: 'A normal picture. Works everywhere.', png: 'A sharp picture. Can be see-through.', svg: 'Vector art. Never gets blurry at any size.' }[o.kind]),
      ...(o.kind === 'svg' ? [] : [h('h3', { style: 'margin:0' }, 'Size'), h('div', { class: 'grid g4' }, pick('size', 512, '512'), pick('size', 1024, '1024'), pick('size', 2048, '2048'), pick('size', 4096, '4096'))]), ...(o.kind === 'jpg' ? [] : [toggle('See-through background', o.clear, v => { o.clear = v; draw(); })]), toggle('Cut off empty space', o.trim, v => { o.trim = v; draw(); }), ...(NATIVE ? [toggle('Keep this file updated while I edit', keep, v => { keep = v; if (!v) { delete S.doc.live; emit('changed'); } })] : []),
      h('button', { class: 'main', style: 'min-height:48px', onclick: go }, icon('export'), `Export ${o.kind.toUpperCase()}`), btn('Copy picture', 'copy', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': makeBlob({ ...o, kind: 'png' }) })]); done = 'Copied. You can paste it into another app.'; sound('save'); } catch { done = 'Copying did not work. Use Export instead.'; } draw(); }), ...(done ? [h('p', 0, done)] : []), ...(done && NATIVE && done[0] === 'S' ? [btn('Open the folder', 'open', () => showFolder(file()))] : []));
  };
  const go = async () => { const x = { kind: o.kind, size: o.size, clear: o.clear, trim: o.trim, file: file() }; set.exp = { kind: o.kind, size: o.size, clear: o.clear, trim: o.trim }; keepSettings(); try { const where = await writeExport(x); done = `Saved as ${x.file} in ${where}`; sound('save'); if (keep && NATIVE) { S.doc.live = x; emit('changed'); } } catch (e) { done = 'Export did not work: ' + e.message; } draw(); };
  openMid([h('h2', 0, 'Export'), h('p', { class: 'quiet' }, 'This is exactly how it will look. You can keep editing afterwards.'), h('div', { class: 'exp' }, pic, ctl)]); draw();
}

// ---------- import ----------
function pickFile() { const i = h('input', { type: 'file', accept: '.svg,.png,.jpg,.jpeg,.webp,.gif' }); i.addEventListener('change', () => i.files[0] && importFile(i.files[0])); i.click(); }
async function importFile(f, at) {
  const svg = /svg/.test(f.type) || /\.svg$/i.test(f.name), isNew = document.body.classList.contains('home'), name = f.name.replace(/\.[^.]+$/, '');
  try {
    if (svg) { const r = readSVG(await f.text()); if (!r.objs.length) return toast('No shapes were found in that file.'); if (isNew) { show(fresh(Math.round(r.w), Math.round(r.h), name)); S.doc.bg = r.dark ? '#ffffff' : '#0b0f0c'; refresh(); } M.add(r.objs, !isNew); commit(); if (isNew) redraw(); if (r.skipped) toast(`Opened. ${r.skipped} thing${r.skipped > 1 ? 's' : ''} in the file could not be opened (text, or special effects).`); return; }
    if (!/^image\//.test(f.type)) return toast('That kind of file cannot be opened. Try SVG, PNG or JPG.');
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); }), im = new Image(); im.src = url; await im.decode(); const w = im.naturalWidth, t = im.naturalHeight;
    if (isNew) { const k = Math.min(1, 4000 / Math.max(w, t)); show(fresh(Math.round(w * k), Math.round(t * k), name)); } const id = 'i' + Date.now().toString(36), k = isNew ? S.doc.w / w : Math.min(1, S.doc.w * .8 / w, S.doc.h * .8 / t), c = at || (isNew ? [S.doc.w / 2, S.doc.h / 2] : viewCentre()); S.doc.imgs[id] = url;
    const o = M.make('square', { x: c[0], y: c[1], w: w * k, h: t * k, fill: { t: 'img', img: id, a: '#36f06c', b: '#0b6b2e', ang: 90, pat: 'stripes', size: 40 }, name }); o.stroke.on = false; M.add([o]); commit(); sound('place');
  } catch (e) { toast('That file could not be opened: ' + (e.message || 'it may be damaged')); }
}
function readSVG(text) { // Inkscape files and any other SVG
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), src = doc.querySelector('svg'); if (!src || doc.querySelector('parsererror')) throw new Error('it is not a working SVG');
  src.querySelectorAll('script,foreignObject,image').forEach(e => e.remove()); for (const e of src.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on/i.test(a.name)) e.removeAttribute(a.name);
  const box = h('div', { style: 'position:fixed;left:-99999px;top:0;width:4000px;visibility:hidden' }), svg = document.importNode(src, true), vb = svg.viewBox.baseVal, num = v => parseFloat(v) || 0; const W = vb?.width || num(svg.getAttribute('width')) || 1000, H = vb?.height || num(svg.getAttribute('height')) || 1000, k = Math.max(W, H) < 400 ? 1000 / Math.max(W, H) : 1, ox = vb?.width ? vb.x : 0, oy = vb?.width ? vb.y : 0;
  svg.removeAttribute('viewBox'); svg.setAttribute('width', W); svg.setAttribute('height', H); box.append(svg); document.body.append(box); const objs = []; let dark = 0, skipped = 0;
  const hex = c => { const m = c.match(/[\d.]+/g); return m && m.length >= 3 ? '#' + m.slice(0, 3).map(v => Math.round(+v).toString(16).padStart(2, '0')).join('') : '#000000'; };
  const paint = (v, d) => { if (!v || v === 'none') return null; const u = v.match(/url\("?#([^")]+)"?\)/); if (!u) return { t: 'solid', a: hex(v) }; let g = svg.getElementById(u[1]), st = g, n = 0; while (st && !st.querySelector('stop') && n++ < 5) st = svg.getElementById((st.getAttribute('href') || st.getAttribute('xlink:href') || '').slice(1)); const s = st ? [...st.querySelectorAll('stop')].map(q => hex(getComputedStyle(q).stopColor)) : []; return s.length ? { t: g.tagName === 'radialGradient' ? 'radial' : 'linear', a: s[0], b: s[s.length - 1], ang: d } : null; };
  const A = (e, n) => e[n].baseVal.value;
  try {
    for (const e of svg.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line,text')) {
      if (e.closest('defs,clipPath,mask,pattern,symbol,marker')) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || e.closest('[style*="display:none"],[display=none]')) continue; if (e.tagName === 'text') { skipped++; continue; } let d = '';
      switch (e.tagName) {
        case 'path': d = e.getAttribute('d'); break; case 'line': d = `M${A(e, 'x1')} ${A(e, 'y1')}L${A(e, 'x2')} ${A(e, 'y2')}`; break;
        case 'polygon': case 'polyline': d = 'M' + [...e.points].map(p => `${p.x} ${p.y}`).join('L') + (e.tagName === 'polygon' ? 'Z' : ''); break;
        case 'rect': { const x = A(e, 'x'), y = A(e, 'y'), w = A(e, 'width'), t = A(e, 'height'), rx = Math.min(w / 2, A(e, 'rx') || A(e, 'ry') || 0), ry = Math.min(t / 2, A(e, 'ry') || rx); d = rx ? `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + t - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + t}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + t - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z` : `M${x} ${y}h${w}v${t}h${-w}Z`; break; }
        default: { const x = A(e, 'cx'), y = A(e, 'cy'), rx = e.tagName === 'circle' ? A(e, 'r') : A(e, 'rx'), ry = e.tagName === 'circle' ? rx : A(e, 'ry'); d = `M${x - rx} ${y}A${rx} ${ry} 0 1 1 ${x + rx} ${y}A${rx} ${ry} 0 1 1 ${x - rx} ${y}Z`; }
      }
      const c = d && G.fromSVG(d, cs.fillRule === 'evenodd'); if (!c?.length) { skipped++; continue; } let op = 1; for (let q = e; q && q !== box; q = q.parentElement) op *= +getComputedStyle(q).opacity;
      const m = e.getCTM(), T = [m.a * k, m.b * k, m.c * k, m.d * k, (m.e - ox) * k, (m.f - oy) * k], z = Math.sqrt(Math.abs(T[0] * T[3] - T[1] * T[2])), f = paint(cs.fill, 90), s = paint(cs.stroke, 90); if (!f && !s) continue; if (f) { c.forEach(q => { q.c = true; }); const v = parseInt(f.a.slice(1), 16); if ((v >> 16) + (v >> 8 & 255) + (v & 255) < 200) dark++; }
      const o = M.make('path', { cs: G.xf(c, T), p: {}, op: Math.round(op * 100 * (f ? +cs.fillOpacity : +cs.strokeOpacity)) }); o.fill = { ...S.brush.fill, ...(f || { t: 'none' }) }; o.stroke = { on: !!s, color: s?.a || '#e8f6ec', w: s ? num(cs.strokeWidth) * z : 10, dash: 0, cap: cs.strokeLinecap === 'butt' ? 'flat' : 'round' }; const nm = e.getAttribute('inkscape:label'); if (nm) o.name = nm; M.recentre(o); objs.push(o);
    }
  } finally { box.remove(); }
  return { objs, w: W * k, h: H * k, skipped, dark: dark > objs.length / 2 };
}
let over = 0; addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { over++; document.body.classList.add('drop'); } }); addEventListener('dragleave', e => { if (e.dataTransfer?.types.includes('Files') && --over <= 0) { over = 0; document.body.classList.remove('drop'); } }); addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); over = 0; document.body.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) importFile(f, document.body.classList.contains('home') ? null : toWorld(e)); });
addEventListener('paste', e => { if (document.body.classList.contains('home') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return; const f = [...e.clipboardData.files][0]; if (f && /^image/.test(f.type)) importFile(f); else M.paste(); });

// ---------- keyboard ----------
const KEYS = { v: 'select', n: 'nodes', s: 'shape', l: 'line', e: 'eraser', t: 'text', p: 'paint', c: 'connect', u: 'pull' };
addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range', k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && /^[sopfrg+=-]$/.test(k)) e.preventDefault(); if (k === 'f5' || k === 'f3' || k === 'f7') e.preventDefault(); if (document.body.classList.contains('home')) { if (k === 'escape') closePop(); return; }
  if (k === 'escape') { if (!$('#pop').hidden) return closePop(); document.activeElement?.blur(); if (S.tool !== 'select') setTool('select'); else M.select([]); return; } if (typing || busy() || !$('#pop').hidden) return;
  if (ctrl) { const f = { z: e.shiftKey ? M.redo : M.undo, y: M.redo, c: M.copySel, x: () => { M.copySel(); M.remove(); }, d: M.duplicate, a: () => M.select(S.doc.objs.filter(o => !o.lock && !o.hide).map(o => o.id)), g: e.shiftKey ? M.ungroup : M.group, e: exportPop, s: () => { save(); toast('Saved. (It also saves by itself.)'); } }[k]; if (f) { e.preventDefault(); f(); } return; }
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); if (S.tool === 'nodes' && S.nodeSel) dropSelNode(); else if (S.tool === 'pull' && S.pullSel >= 0) { const o = M.selected()[0]; o.pulls = o.pulls.filter((_, i) => i !== S.pullSel); S.pullSel = -1; M.touch(o); commit(); emit('ui'); } else if (S.sel.length) M.remove(); return; }
  const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (a && S.sel.length) { e.preventDefault(); const m = e.shiftKey ? 10 : 1; M.selected().forEach(o => { o.x += a[0] * m; o.y += a[1] * m; }); commit(); return; }
  if (k === '0') fitPage(); else if (KEYS[k] && !e.altKey) setTool(KEYS[k]);
});

// ---------- go ----------
(async () => {
  await Promise.all([loadSettings(), G.initGeom(), loadFont('cinzel')]); applyTheme(); initPanels(); initStage(); readTheme(); await gallery(); document.body.dataset.ready = '1';
  Object.keys(FONTS).forEach((k, i) => setTimeout(() => loadFont(k), 400 + i * 60)); // the rest load quietly afterwards
  window.__t = { S, M, G }; // for dev/test.js
})();
addEventListener('error', e => toast('Something went wrong: ' + e.message)); addEventListener('unhandledrejection', e => toast('Something went wrong: ' + (e.reason?.message || e.reason)));
