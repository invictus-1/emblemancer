// Pixelmancer: the way in and out, its Gallery, saving, importing and exporting. Loaded the first time he clicks the logo.
// (Not called pixel.js: ad blockers refuse a file with that name.)
// Its art is kept with the other art (doc/ and meta/), marked with px: 1, so both Galleries know which ones are theirs.
import { h, toggle, openMid, closePop, settingsPop } from './panels.js';
import { toast } from './model.js';
import { set, kv, sound, saveFile, showFolder, NATIVE, THEMES, keepSettings } from './settings.js';
import { log } from './log.js';
import { F, hash } from './rare.js';
import './extra.js'; // more figures
import * as A from './pixelart.js';
import * as E from './pixeledit.js';
import { P, hook, bt, el } from './pixeledit.js';
import * as T from './pixeltime.js';
const { min, max, round, floor } = Math, $ = s => document.querySelector(s), pause = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['Emblemancer', 'Pixelmancer'], BIG = 512;

// ---------- everything turns into bigger and bigger pixels, and back ----------
const LENS = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute"><filter id="pixels" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" primitiveUnits="userSpaceOnUse"><feFlood x="0" y="0" width="1" height="1" flood-color="#000" result="f"/><feComposite in="f" in2="f" x="0" y="0" width="4" height="4" result="c"/><feTile in="c" result="t"/><feComposite in="SourceGraphic" in2="t" operator="in" result="p"/><feMorphology in="p" operator="dilate" radius="2"/></filter></svg>`;
let lens = null; const STEPS = [4, 8, 14, 22, 34, 52];
async function flip(e, from, to) { for (let i = 0; i < to.length; i++) if (from[i] !== to[i] || i === to.length - 1) { e.textContent = to.slice(0, i + 1) + from.slice(i + 1); await pause(55); } } // the title, letter by letter. He can already click
async function change(swap, to) { // swap: puts the other app in place while nothing can be recognized
  const title = () => [...document.querySelectorAll('#home h1, .px-home h1')].find(e => e.offsetParent), from = NAMES[+!NAMES.indexOf(to)]; if (!set.motion || !set.transitions) { swap(); document.title = to; return; }
  if (!lens) { const d = h('div', { 'aria-hidden': 'true' }); d.innerHTML = LENS; document.body.append(d); lens = d.querySelector('filter'); } const root = document.documentElement, [flood, tile, , , grow] = lens.children, frame = () => new Promise(r => { const k = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(k); r(); }); });
  const size = n => { const m = floor(n / 2); flood.setAttribute('x', m); flood.setAttribute('y', m); tile.setAttribute('width', n); tile.setAttribute('height', n); grow.setAttribute('radius', m); root.style.filter = 'url(#pixels)'; }, run = async (l, each) => { const t0 = performance.now(), ms = set.fast ? 40 : 62; let was = -1; for (; ;) { const i = floor((performance.now() - t0) / ms); if (i >= l.length) break; if (i !== was) { size(l[was = i]); each?.(i / (l.length - 1)); } await frame(); } }; // a slow computer skips steps instead of taking longer
  document.body.inert = true; try {
    sound('fuse'); await run(STEPS); size(STEPS[STEPS.length - 1]); swap(); const e = title(); if (e) e.textContent = from; await frame(); await run([...STEPS].reverse()); if (e) flip(e, from, to);
  } catch (e) { log('ERROR in the pixel change', e); if (document.title !== to && on() !== (to === NAMES[1])) swap(); } finally { root.style.filter = ''; document.body.inert = false; document.title = to; }
}
let root = null, home = null, back = null, turning = false;
export const on = () => document.body.classList.contains('pixel');
export const editing = () => on() && !!P.doc;
export async function enter(leave, comeBack) { // leave: hides Emblemancer. comeBack: shows it again
  if (turning) return; turning = true; back = comeBack; try { if (!root) { home = h('div', { class: 'px-home' }); root = h('div', { id: 'pix', hidden: true }, home, E.build()); document.body.insertBefore(root, $('#pop')); } P.doc = null; await gallery(); await document.fonts.load('29px f-press-start-2p').catch(() => { }); await change(() => { leave(); closePop(); root.hidden = false; document.body.classList.add('pixel'); $('link[rel=icon]').href = 'pixelmancer.svg'; }, NAMES[1]); log('in Pixelmancer'); root.querySelector('.logo')?.focus({ focusVisible: false }); } finally { turning = false; }
}
async function exit() {
  if (turning || E.busy()) return; turning = true; try { T.stop(); if (P.doc && !await saveAll()) return toast('Your art is not saved yet, so it stays open. Try again in a moment.'); await change(() => { closePop(); P.doc = null; el.app.hidden = true; root.hidden = true; document.body.classList.remove('pixel'); $('link[rel=icon]').href = 'icon.svg'; back(); }, NAMES[0]); log('back in Emblemancer'); $('#home .logo')?.focus({ focusVisible: false }); } finally { turning = false; }
}
const logo = () => h('button', { class: 'logo', 'aria-label': NAMES[1], onclick: exit }, h('img', { src: 'pixelmancer.svg', alt: '' }));

// ---------- saving ----------
let timer = 0, saving = Promise.resolve(), unsaved = false, failed = false; const label = t => { const s = el.top?.querySelector('.px-saved'); if (s) s.textContent = t; };
hook.changed = () => { unsaved = true; label('Saving…'); clearTimeout(timer); timer = setTimeout(save, 500); };
export function save() {
  clearTimeout(timer); if (!unsaved || !P.doc) return saving; const d = P.doc; d.t = Date.now(); unsaved = false; let body, card; try { body = A.write(d); card = cardOf(d); } catch (e) { unsaved = true; log('ERROR saving pixels', e); toast('Saving did not work: ' + e.message); return saving; }
  saving = saving.then(async () => { await kv.put('doc/' + d.id, body); await kv.put('meta/' + d.id, JSON.stringify(card)); failed = false; if (!unsaved && P.doc === d) label('Saved'); }).catch(e => { unsaved = true; label('Not saved'); if (!failed) toast('Saving did not work, so it will keep trying: ' + e.message); failed = true; clearTimeout(timer); timer = setTimeout(save, 2000); }); return saving;
}
const cardOf = d => ({ id: d.id, px: 1, name: d.name, t: d.t, w: d.w, h: d.h, n: d.anims.length, pic: A.shot(d.objs.length || !d.anims.length ? d.objs : d.anims[0].nodes[0].objs, d.w, d.h).c.toDataURL() });
export async function saveAll() { if (!on() || !P.doc) return true; if (/INPUT/.test(document.activeElement?.tagName)) document.activeElement.blur(); for (let i = 0; i < 4 && (unsaved || !i); i++) { if (i) await pause(250); await save(); } return !unsaved; }
hook.save = async () => { if (await saveAll()) toast('Saved. (It also saves by itself.)'); };

// ---------- opening and closing ----------
const fresh = (w, t, name, objs = [], anims = []) => ({ id: 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), px: 1, name, w, h: t, objs, anims, t: Date.now() });
function show(d) { closePop(); T.stop(); Object.assign(P, { doc: d, tab: 'draw', anim: d.anims[0]?.id ?? null, at: 0, sel: [], node: null, live: null, tool: 'pencil' }); E.forgetPicture(); E.reset(); home.hidden = true; el.app.hidden = false; E.topBar(logo()); unsaved = false; E.refresh(); E.fit(); E.flush(); }
const create = (w, t, name, objs, anims) => { const l = objs?.[0]; show(fresh(w, t, name, objs, anims)); if (l) P.sel = [l.id]; hook.changed(); sound('place'); };
async function open(id) { try { const t = await kv.get('doc/' + id); if (!t) return toast('That art could not be found.'); show(A.read(t)); label('Saved'); sound('pick'); } catch (e) { log('ERROR opening pixels', e); toast('That art could not be opened: ' + e.message); } }
hook.home = async () => { if (E.busy()) return; T.stop(); if (!await saveAll()) return toast('Your art is not saved yet, so it stays open. Try again in a moment.'); P.doc = null; closePop(); el.app.hidden = true; home.hidden = false; E.forgetPicture(); await gallery(); };
hook.settings = settingsPop;

// ---------- the Gallery ----------
let bin = false;
const when = t => { const d = new Date(t), n = new Date(), days = round((new Date(n).setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5), c = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return days === 0 ? `Today, ${c}` : days === 1 ? `Yesterday, ${c}` : d.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }); };
async function gallery() {
  const all = (await kv.list('meta').catch(e => { toast('The gallery could not be read: ' + e.message); return []; })).filter(m => m.px).sort((a, b) => b.t - a.t), list = all.filter(m => !!m.gone === bin), gone = all.filter(m => m.gone).length; if (!gone && bin) { bin = false; return gallery(); }
  const put = m => kv.put('meta/' + m.id, JSON.stringify(m)).then(gallery), nice = (l, f, cls = '') => h('button', { class: cls, onclick: f }, l);
  const card = m => h('div', { class: 'card', tabindex: '0', role: 'button', 'aria-label': 'Open ' + m.name, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget && !bin) open(m.id); }, onclick: e => { if (!e.target.closest('button') && !bin) open(m.id); } }, h('img', { src: m.pic, alt: '' }), h('div', { class: 't' }, m.name), h('div', { class: 'd' }, `${m.w} × ${m.h}${m.n ? `, ${m.n} animation${m.n > 1 ? 's' : ''}` : ''}`), h('div', { class: 'd' }, when(m.t)), h('div', { class: 'b' }, bin
    ? [nice('Put back', () => { delete m.gone; put(m); }), nice('Delete forever', e => { const b = e.currentTarget; if (b.dataset.sure) kv.del('doc/' + m.id).then(() => kv.del('meta/' + m.id)).then(gallery); else { b.dataset.sure = 1; b.textContent = 'Really delete?'; } }, 'bad')]
    : [nice('Export', async () => { await open(m.id); if (P.doc) exportPop(); }), nice('Copy', async () => { const d = JSON.parse(await kv.get('doc/' + m.id)); d.id = fresh(1, 1).id; d.name = m.name + ' copy'; d.t = Date.now(); await kv.put('doc/' + d.id, JSON.stringify(d)); put({ ...m, id: d.id, name: d.name, t: d.t }); }), nice('Delete', () => { m.gone = Date.now(); put(m); toast('Moved to Deleted art. You can put it back.'); }, 'bad')]));
  const nb = (n, w, cls) => h('button', { class: cls, onclick: () => create(w, w, 'New sprite') }, n, h('small', 0, `${w} × ${w}`)), was = home.scrollTop;
  home.replaceChildren(sky(), h('div', { class: 'hh' }, logo(), h('h1', 0, NAMES[1]), bt('Settings and themes', 'gear', settingsPop)),
    ...(bin ? [] : [h('h2', { style: 'margin-top:0' }, 'Make something new'), h('div', { class: 'new' }, nb('Small', 16, 'main'), nb('Normal', 32, 'main'), nb('Big', 64, 'main'), nb('Huge', 128, 'main'), h('button', { onclick: ownSize }, 'Own size', h('small', 0, 'up to 512')), h('button', { onclick: () => pickFile() }, 'Open a picture', h('small', 0, 'PNG, JPG or GIF'))), h('div', { class: 'new less' }, [8, 24, 48, 96, 256].map(n => h('button', { onclick: () => create(n, n, 'New sprite') }, `${n} × ${n}`)))]),
    h('div', { class: 'bar' }, h('h2', 0, bin ? 'Deleted art' : 'Your art'), (gone || bin) && bt(bin ? 'Back to your art' : `Deleted art (${gone})`, bin ? 'home' : 'trash', () => { bin = !bin; gallery(); })), list.length ? h('div', { class: 'cards' }, list.map(card)) : h('p', { class: 'quiet' }, 'Nothing here yet. Pick a size to start, or pick a sprite below.'),
    ...(bin ? [] : [h('h2', 0, 'Start from a sprite'), h('div', { class: 'tiles lg' }, STARTERS.map(([k, n]) => { const o = starter(k, n); return h('button', { onclick: () => create(32, 32, n, [o], [bounce(o)]) }, A.toCanvas(A.compose([o], 32, 32), 32, 32, h('canvas', { class: 'crisp' })), n); }))])); home.scrollTop = was;
}
function ownSize() {
  const i = (l, v) => { const q = h('input', { type: 'number', min: '1', max: String(BIG), 'aria-label': l }); q.value = v; return q; }, a = i('Width', 40), b = i('Height', 40), v = q => min(BIG, max(1, round(+q.value) || 32));
  openMid([h('h2', 0, 'Own size'), h('p', { class: 'quiet' }, 'At most 512 × 512 pixels.'), h('div', { class: 'px-size' }, h('label', { class: 'between' }, 'Width', h('span', { class: 'num' }, a)), h('label', { class: 'between' }, 'Height', h('span', { class: 'num' }, b)), h('button', { class: 'main', onclick: () => create(v(a), v(b), 'New sprite') }, 'Start'))]); a.focus(); a.select();
}
function sky() { // hills and stars behind the Gallery, drawn once in a few big pixels
  const w = 200, t = 112, c = h('canvas', { class: 'px-sky crisp', 'aria-hidden': 'true' }), g = c.getContext('2d'), q = THEMES[set.theme] || THEMES.venom; c.width = w; c.height = t; const box = (x, y, a, b, k) => { g.fillStyle = k; g.fillRect(x, y, a, b); };
  for (let i = 0; i < 90; i++) { const x = floor(hash(i, 1) * w), y = floor(hash(i, 2) ** 1.4 * t * .8); g.globalAlpha = .25 + hash(i, 3) * .6; box(x, y, 1, 1, i % 5 ? q[5] : q[7]); if (i % 17 === 0) { box(x - 1, y, 3, 1, q[7]); box(x, y - 1, 1, 3, q[7]); } } g.globalAlpha = 1;
  for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) if (x * x + y * y < 128) { g.globalAlpha = (x + 4) ** 2 + (y + 3) ** 2 < 85 ? .75 : .4; box(168 + x, 24 + y, 1, 1, q[7]); } g.globalAlpha = 1;
  [[.62, 11, .030, q[3]], [.76, 9, .045, q[4]], [.88, 6, .07, q[1]]].forEach(([base, high, f, k], n) => { for (let x = 0; x < w; x++) { const y = floor(t * base + Math.sin(x * f + n * 2) * high + Math.sin(x * f * 2.7 + n) * high * .4); box(x, y, 1, t - y, k); if (n < 2 && (x + n) % 3) box(x, y, 1, 1, q[7]); } }); return c;
}
// Little figures of Emblemancer, as pixels
const STARTERS = [['duck', 'Duck'], ['ghost', 'Ghost'], ['skull', 'Skull'], ['robot', 'Robot'], ['demon', 'Demon'], ['snowman', 'Snowman'], ['fish', 'Fish'], ['cow', 'Cow'], ['rocket', 'Rocket'], ['cactus', 'Cactus'], ['toast', 'Toast'], ['trex', 'Dinosaur']].filter(([k]) => F[k]), TINT = { duck: ['#ffd21f', '#e0a800'], ghost: ['#e8f6ec', '#9ab3a2'], skull: ['#efe9d8', '#b8ae98'], fish: ['#ff7a2f', '#ffc21a'], trex: ['#3fc060', '#1f7a3a'], robot: ['#36f06c', '#46524b'] };
function starter(k, name) {
  const c = new OffscreenCanvas(32, 32), g = c.getContext('2d', { willReadFrequently: true }), d = new Uint32Array(1024), z = k === 'duck' ? 2.45 : 2.55, q = THEMES[set.theme] || THEMES.venom, tint = TINT[k] || [q[7], q[4]];
  for (const [path, col, w] of F[k]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 32, 32); g.setTransform(z, 0, 0, z, 16, 16); const v = col === 0 ? tint[0] : col === 1 ? tint[1] : col, p = new Path2D(path); g.fillStyle = g.strokeStyle = v; if (w) { g.lineWidth = max(w, 1.15 / z); g.stroke(p); } else g.fill(p, 'evenodd'); const a = g.getImageData(0, 0, 32, 32).data, n = A.code(v); for (let i = 0; i < 1024; i++) if (a[i * 4 + 3] > 118) d[i] = n; }
  const o = d.slice(), rim = A.code('#14181f'); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = y * 32 + x; if (!d[i] && ((x && d[i - 1]) || (x < 31 && d[i + 1]) || (y && d[i - 32]) || (y < 31 && d[i + 32]))) o[i] = rim; } return A.trim({ id: E.newId(), k: 'pix', name, x: 0, y: 0, w: 32, h: 32, d: o });
}
const bounce = o => ({ id: E.newId(), name: 'Bounce', fps: 8, nodes: [0, -1, -2, -1].map((y, i) => ({ id: E.newId(), len: i ? 1 : 2, objs: [A.shift(o, 0, y)] })) });

// ---------- pictures from outside ----------
function pickFile() { if (E.busy()) return; T.stop(); const i = h('input', { type: 'file', accept: '.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg' }); i.addEventListener('change', () => i.files[0] && take(i.files[0])); i.click(); }
hook.import = pickFile;
async function read(f) { if (!/svg/.test(f.type)) return createImageBitmap(f); const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); const c = document.createElement('canvas'), k = 1024 / max(i.width || 1, i.height || 1); c.width = max(1, round(i.width * k)); c.height = max(1, round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(u); } }
export async function take(f) {
  let img; try { if (!/^image\//.test(f.type)) throw 0; img = await read(f); } catch { return toast('That file could not be opened. Try PNG, JPG or GIF.'); } const name = f.name?.replace(/\.[^.]+$/, '').slice(0, 40) || 'Picture', isNew = !P.doc;
  if (!isNew && P.tab === 'anim' && !E.anim()) return toast('Press New Animation first.'); if (isNew && max(img.width, img.height) <= 128) { const q = A.shrink(img, img.width, img.height, { exact: true }); show(fresh(img.width, img.height, name)); E.addPix(q, name); return; } importPop(img, name, isNew);
}
function importPop(img, name, isNew) {
  const o = { fit: 'whole', exact: false, colors: 32, side: 64 }, area = h('div', { class: 'ctl' }), pic = h('div', { class: 'pic' }); let q;
  const draw = () => {
    const k = o.side / max(img.width, img.height), W = isNew ? max(1, round(img.width * k)) : P.doc.w, H = isNew ? max(1, round(img.height * k)) : P.doc.h; q = A.shrink(img, W, H, o); const c = A.toCanvas(A.compose([{ k: 'pix', ...q }], W, H), W, H, h('canvas', { class: 'crisp' })), z = 400 / max(W, H); c.style.cssText = `width:${W * z}px;height:${H * z}px`; pic.replaceChildren(c); const pick = (key, v, n) => h('button', { class: o[key] === v ? 'on' : '', onclick: () => { o[key] = v; sound('tick'); draw(); } }, n);
    area.replaceChildren(...(isNew ? [h('h3', { style: 'margin:0' }, 'Size'), h('div', { class: 'grid g4' }, [16, 32, 64, 128, 256].map(n => pick('side', n, String(n))))] : [h('h3', { style: 'margin:0' }, 'Size'), h('div', { class: 'grid g2' }, pick('fit', 'whole', 'Whole picture'), pick('fit', 'fill', 'Fill the canvas'))]), h('h3', { style: 'margin:0' }, 'Colors'), h('div', { class: 'grid g4' }, pick('colors', 4, '4'), pick('colors', 8, '8'), pick('colors', 16, '16'), pick('colors', 32, '32'), pick('colors', 64, '64'), pick('colors', 0, 'All')), h('h3', { style: 'margin:0' }, 'Pixels'), h('div', { class: 'grid g2' }, pick('exact', false, 'Soft'), pick('exact', true, 'Sharp')), h('p', { class: 'quiet' }, 'Soft is best for photos. Sharp is best for pixel art.'),
      h('button', { class: 'main', style: 'min-height:48px', onclick: () => { closePop(); if (isNew) show(fresh(W, H, name)); E.addPix(q, name); } }, isNew ? 'Open' : 'Put it in'));
  }; openMid([h('h2', 0, 'Turn a picture into pixels'), h('div', { class: 'exp px-exp' }, pic, area)]); draw();
}
export const paste = e => { if (!P.doc || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || !$('#pop').hidden || E.busy()) return; T.stop(); const f = [...e.clipboardData.files][0]; if (f && /^image/.test(f.type)) take(f); else E.act.paste(); };

// ---------- export ----------
const clean = n => n.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Sprite';
hook.export = () => { if (!E.busy()) exportPop(); };
function exportPop() {
  T.stop(); const d = P.doc, was = set.pixexp || {}, inAnim = P.tab === 'anim' && E.anim(), o = { kind: 'png', k: 8, clear: true, bg: '#ffffff', cols: 8, rows: 'one', ...was, anim: P.anim }, pic = h('div', { class: 'pic' }), ctl = h('div', { class: 'ctl' }); if (inAnim && o.kind === 'png' && !was.kind) o.kind = 'gif'; if (!d.anims.length) o.kind = 'png'; let done = '', working = false, timer = 0;
  const which = () => d.anims.find(a => a.id === o.anim) || d.anims[0], shots = a => a.nodes.map(n => A.shot(n.objs, d.w, d.h).c), sheetRows = () => (o.rows === 'all' ? d.anims : [which()]).map(shots), limit = k => { const W = d.w * k, H = d.h * k; if (o.kind === 'gif') return max(W, H) <= 1024 || k === 1; if (o.kind === 'png') return max(W, H) <= 8192; const l = sheetRows(); return max(...l.map(r => min(r.length, o.cols))) * W <= 8192 && l.reduce((n, r) => n + Math.ceil(r.length / o.cols), 0) * H <= 8192; };
  const flat = k => { const c = document.createElement('canvas'); c.width = d.w * k; c.height = d.h * k; const g = c.getContext('2d'); if (!o.clear) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, c.height); } g.imageSmoothingEnabled = false; g.drawImage(A.shot(E.objs(), d.w, d.h).c, 0, 0, c.width, c.height); return c; }, blobOf = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('the picture is too big')), 'image/png'));
  const make = async () => o.kind === 'png' ? { blob: await blobOf(flat(o.k)) } : o.kind === 'gif' ? A.pixelGif(d.w, d.h, T.frames(which()), o.k, o.clear ? null : o.bg, n => { const b = ctl.querySelector('.px-go'); if (b) b.textContent = `Making it… ${n} of ${which().nodes.length}`; }) : { blob: await blobOf(A.sheet(sheetRows(), d.w, d.h, o.cols, o.k, o.clear ? null : o.bg)) };
  const file = () => clean(d.name + (o.kind === 'png' ? '' : o.kind === 'gif' ? ' ' + which().name : o.rows === 'all' ? ' sheet' : ` ${which().name} sheet`)) + (o.kind === 'gif' ? '.gif' : '.png');
  const preview = () => { clearTimeout(timer); if (o.kind === 'gif') { const a = which(), l = shots(a), c = h('canvas', { class: 'crisp' }), g = c.getContext('2d'); c.width = d.w; c.height = d.h; let i = 0; const go = () => { if (!c.isConnected && i) return; g.clearRect(0, 0, d.w, d.h); if (!o.clear) { g.fillStyle = o.bg; g.fillRect(0, 0, d.w, d.h); } g.drawImage(l[i % l.length], 0, 0); const n = a.nodes[i++ % l.length]; if (l.length > 1) timer = setTimeout(go, max(20, n.len * 1000 / a.fps)); }; pic.replaceChildren(c); go(); fitPic(c); } else { const c = o.kind === 'png' ? flat(1) : A.sheet(sheetRows(), d.w, d.h, o.cols, 1, o.clear ? null : o.bg); pic.replaceChildren(c); fitPic(c); } }, fitPic = c => { const z = min(400 / c.width, 400 / c.height), k = z >= 1 ? floor(z) : z; c.style.cssText = `width:${c.width * k}px;height:${c.height * k}px`; };
  const draw = (again = true) => {
    const L = [1, 2, 4, 8, 16, 32, 64].filter(limit); if (!L.length) L.push(1); if (!L.includes(o.k)) o.k = L[L.length - 1]; if (again) preview(); const pick = (k, v, n) => h('button', { class: o[k] === v ? 'on' : '', 'aria-pressed': String(o[k] === v), onclick: () => { o[k] = v; done = ''; sound('tick'); draw(); } }, n), l = o.kind === 'sheet' ? sheetRows() : null, W = l ? max(...l.map(r => min(r.length, o.cols))) : 1, H = l ? l.reduce((n, r) => n + Math.ceil(r.length / o.cols), 0) : 1, head = t => h('h3', { style: 'margin:0' }, t);
    const choose = d.anims.length > 1 && o.kind !== 'png' && !(o.kind === 'sheet' && o.rows === 'all') && h('div', { class: 'grid g2' }, d.anims.map(a => pick('anim', a.id, a.name))); if (choose && !d.anims.some(a => a.id === o.anim)) o.anim = d.anims[0].id;
    const col = h('input', { type: 'color', 'aria-label': 'Background color' }); col.value = o.bg; col.addEventListener('input', () => { o.bg = col.value; done = ''; preview(); });
    ctl.replaceChildren(...[head('Kind of file'), h('div', { class: 'grid g3' }, pick('kind', 'png', 'PNG'), d.anims.length > 0 && pick('kind', 'gif', 'GIF'), d.anims.length > 0 && pick('kind', 'sheet', 'Sprite sheet')), h('p', { class: 'quiet' }, { png: d.anims.length ? 'One picture: the one that is open now.' : 'One picture. For a GIF or a sprite sheet, make an animation first.', gif: 'The animation, playing over and over.', sheet: 'Every picture of the animation in one file, for games.' }[o.kind]),
      o.kind === 'sheet' && d.anims.length > 1 && h('div', { class: 'grid g2' }, pick('rows', 'one', 'One animation'), pick('rows', 'all', 'All of them')), choose, o.kind === 'sheet' && h('div', { class: 'between' }, 'Pictures in a row', h('div', { class: 'count' }, h('button', { 'aria-label': 'Fewer', onclick: () => { o.cols = max(1, min(o.cols, max(...sheetRows().map(r => r.length))) - 1); done = ''; draw(); } }, '−'), h('output', 0, String(W)), h('button', { 'aria-label': 'More', onclick: () => { o.cols = min(64, W + 1); done = ''; draw(); } }, '+'))),
      head('Size'), h('div', { class: 'grid g4' }, L.map(k => pick('k', k, k + '×'))), h('p', { class: 'quiet' }, `The file is ${d.w * o.k * W} × ${d.h * o.k * H} pixels.`), toggle('See-through background', o.clear, v => { o.clear = v; done = ''; draw(); }), !o.clear && h('div', { class: 'col' }, col, h('span', { class: 'quiet' }, 'Background color')),
      h('button', { class: 'main px-go', style: 'min-height:48px', disabled: working, onclick: go }, `Export ${{ png: 'PNG', gif: 'GIF', sheet: 'sprite sheet' }[o.kind]}`), o.kind === 'png' && bt('Copy picture', 'copy', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(flat(o.k)) })]); done = 'Copied. You can paste it into another app.'; sound('save'); } catch { done = 'Copying did not work. Use Export instead.'; } draw(false); }), done && h('p', 0, done), done[0] === 'S' && NATIVE && bt('Open the folder', 'open', () => showFolder(file()))].filter(Boolean));
  };
  const go = async () => { if (working) return; working = true; const { anim, ...keep } = o; set.pixexp = keep; keepSettings(); ctl.querySelectorAll('button').forEach(b => { b.disabled = true; }); try { const name = file(), r = await make(), where = await saveFile(name, r.blob); done = `Saved as ${name} in ${where}.${r.fewer ? ' A GIF can only have 255 colors in a picture, so some colors changed a little.' : ''}`; sound('save'); } catch (e) { log('ERROR exporting pixels', e); done = 'Export did not work: ' + e.message; } working = false; draw(false); };
  openMid([h('h2', 0, 'Export'), h('p', { class: 'quiet' }, 'The pixels stay sharp at every size.'), h('div', { class: 'exp px-exp' }, pic, ctl)], () => clearTimeout(timer)); draw();
}

// ---------- what main.js passes on ----------
export const key = e => { if (P.doc) return E.key(e); if (e.key === 'Escape' && !$('#pop').hidden) closePop(); };
addEventListener('keyup', E.keyUp);
document.addEventListener('theme', () => { if (!on()) return; if (P.doc) E.freshLook(); else gallery(); });
export const doing = () => P.doc ? `in Pixelmancer, tool ${P.tool}, ${P.doc.w}x${P.doc.h}, ${P.doc.objs.length} objects, ${P.doc.anims.length} animations` : 'in the Gallery of Pixelmancer';
