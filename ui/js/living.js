// "Make a GIF or video": pick what moves, see it first, save it.
import { S, toast } from './model.js';
import { openMid, h, btn, seg, toggle, counter } from './panels.js';
import { saveFile, showFolder, NATIVE, sound, set, keepSettings } from './settings.js';
import { reel, total } from './animate.js';
import { reelView } from './reelview.js';

const MORE = { float: 'Float', breathe: 'Breathe', parts: 'Only the particles' };
export function living(title, first) {
  const doc = S.doc, anims = (doc.anims || []).filter(a => Object.values(a.tracks).some(l => l.length)), o = { kind: 'gif', gif: 384, video: 1080, clear: false, times: 1, ...set.movie, what: anims.some(a => a.id === first) ? first : anims[0]?.id || 'float' }; let job = null, view = null, name = '';
  const mine = () => anims.find(a => a.id === o.what), film = () => reel(doc, mine() || null, { ready: true }), style = () => mine() || o.what === 'parts' ? '' : o.what, screen = () => { const k = devicePixelRatio || 1, l = [Math.max(window.screen.width, 640) * k, Math.max(window.screen.height, 360) * k], z = Math.min(1, 3840 / Math.max(...l)); return l.map(v => Math.round(v * z / 2) * 2); };
  const size = () => { if (o.kind === 'video' && o.video === 'desk') return screen(); const m = o.kind === 'gif' ? o.gif : o.video, k = (o.kind === 'video' && m === 1080 ? Math.max(1080 / Math.min(doc.w, doc.h), 0) : m / Math.max(doc.w, doc.h)), z = Math.min(k, 1920 / Math.max(doc.w, doc.h)); return [doc.w, doc.h].map(v => Math.max(16, Math.round(v * z / 2) * 2)); };
  const pic = h('div', { class: 'pic' }), ctl = h('div', { class: 'ctl' }), status = h('p', { role: 'status', class: 'quiet' }), progress = h('progress', { max: 1, value: 0, hidden: true });
  const show = () => { const s = Math.min(1.5, devicePixelRatio || 1), z = 420 * s / Math.max(doc.w, doc.h), w = doc.w * z, t = doc.h * z; view?.end(); const c = h('canvas', { style: `width:${w / s}px;height:${t / s}px` }); pic.replaceChildren(c); view = reelView(c); view.play({ r: film(), w, h: t, back: o.kind === 'gif' && o.clear ? null : doc.bg || '#0b0f0c', slow: set.fast, style: style() }); };
  const keep = () => { set.movie = { kind: o.kind, gif: o.gif, video: o.video, clear: o.clear, times: o.times }; keepSettings(); };
  const stop = () => { job?.terminate(); job = null; progress.hidden = true; ctl.querySelectorAll('button,select').forEach(b => { b.disabled = false; }); }, say = (...l) => status.replaceChildren(...l);
  function start() {
    if (job) return; const r = film(), [w, ht] = size(), stamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-'), long = total(r), fps = o.kind === 'gif' ? Math.min(20, 400 / long) : 30; job = new Worker(new URL('./movie.js', import.meta.url), { type: 'module' }); progress.hidden = false; progress.value = 0; say('Drawing every picture…'); ctl.querySelectorAll('button,select').forEach(b => { b.disabled = true; }); const me = job;
    const fail = e => { if (job !== me) return; stop(); say('That did not work. ' + (e.message || 'Try it as a GIF.')); }; job.onerror = fail;
    job.onmessage = async ({ data: m }) => {
      if (job !== me) return; if (m.error) return fail(new Error(m.error)); if (!m.blob) { progress.value = (m.i + 1) / m.frames; if (m.i + 1 === m.frames) say('Packing the file…'); return; }
      try { name = `${title}${mine() && anims.length > 1 ? ' ' + mine().name.replace(/[<>:"/\\|?*\x00-\x1f.]/g, '') : ''} ${stamp}.${m.type}`; const where = await saveFile(name, m.blob); if (job !== me) return; stop(); say(`Saved ${name} in ${where}. ${m.blob.size > 1e6 ? (m.blob.size / 1e6).toFixed(1) + ' MB' : Math.ceil(m.blob.size / 1e3) + ' KB'}`, ...(NATIVE ? [' ', btn('Open the folder', 'open', () => showFolder(name))] : [])); sound('save'); } catch (e) { fail(e); }
    };
    job.postMessage({ r, style: style(), kind: o.kind, w, h: ht, fps, delay: Math.max(5, Math.ceil(100 / fps)), times: o.times, clear: o.kind === 'gif' && o.clear });
  }
  function draw() {
    const pick = (k, v, n) => h('button', { class: o[k] === v ? 'on' : '', onclick: () => { o[k] = v; keep(); draw(); show(); } }, n), what = h('select', { 'aria-label': 'What moves' }, anims.map(a => h('option', { value: a.id }, a.name)), Object.entries(MORE).map(([k, n]) => h('option', { value: k }, n))); what.value = o.what; what.addEventListener('change', () => { o.what = what.value; draw(); show(); }); const [w, t] = size(), gif = o.kind === 'gif';
    ctl.replaceChildren(...[h('label', { class: 'between' }, 'What moves', what), !anims.length && h('p', { class: 'quiet' }, 'Make your own movements in the Animation tab. They will be in this list.'), h('h3', { style: 'margin:0' }, 'Kind of file'), h('div', { class: 'grid g2' }, pick('kind', 'gif', 'GIF'), pick('kind', 'video', 'Video')), h('p', { class: 'quiet' }, gif ? 'Works everywhere and always loops.' : 'Sharp and smooth, with all colors.'),
      h('h3', { style: 'margin:0' }, 'Size'), h('div', { class: 'grid g3' }, gif ? [pick('gif', 256, 'Small'), pick('gif', 384, 'Normal'), pick('gif', 640, 'Big')] : [pick('video', 720, 'Normal'), pick('video', 1080, 'Full HD'), pick('video', 'desk', 'Desktop')]), h('span', { class: 'quiet' }, `${w} × ${t}` + (gif || o.video !== 'desk' ? '' : ', as big as your screen. Windows needs a wallpaper app, like Lively Wallpaper, to show a video as the desktop background.')),
      gif ? toggle('See-through background', o.clear, v => { o.clear = v; keep(); draw(); show(); }) : counter('Times it plays', () => o.times, k => { o.times = Math.max(1, Math.min(20, o.times + k)); keep(); }), h('button', { class: 'main', style: 'min-height:48px', onclick: start }, gif ? 'Save GIF' : 'Save video'), progress, status].filter(Boolean));
  }
  openMid([h('h2', 0, 'Make a GIF or video'), h('div', { class: 'exp film-exp' }, pic, ctl)], () => { stop(); view?.end(); view = null; }); draw(); show();
}
