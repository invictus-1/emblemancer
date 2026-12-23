// Runs on other processor cores. One copy animates particles while nothing is being dragged; another makes exports and gallery pictures.
import { S } from './model.js';
import { drawPage, pictureLoaded, forget, STILL } from './render.js';
import { drawParts, hush } from './parts.js';
import { player, paint, sway, when, total } from './animate.js';

let cv = null, x = null, job = null, last = 0, gap = 1, slow = 0, quick = 0;
let turning = false; const run = () => { if (!turning) { turning = true; requestAnimationFrame(frame); } }; // never two of these at once
function frame(now) {
  if (!job) { turning = false; return; } requestAnimationFrame(frame); if (now - last < gap * 16.6 - 5) return; const d = now - last; last = now;
  if (job.film) { reelFrame(); return pace(d); } const { D, view: v, veil: e } = job, t = (performance.timeOrigin + performance.now() - job.t0) / 1000;
  for (const i of job.items) if (i.bmp) { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(i.bmp, i.x, i.y); } else { x.setTransform(v.z * D, 0, 0, v.z * D, v.x * D, v.y * D); drawParts(x, i.spec, t, i.op); }
  edge(D, e); if (++job.n === 3) postMessage({ shown: job.id }); pace(d);
}
function edge(D, e) { // fade anything outside the page
  x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = .72; x.fillStyle = e.bg; x.beginPath(); x.rect(0, 0, e.W, e.H); x.rect(e.x, e.y, e.w, e.h); x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = e.line; x.lineWidth = 1; x.strokeRect(e.x - .5, e.y - .5, e.w + 1, e.h + 1);
}
function pace(d) {
  if (d < 400) { if (d > gap * 16.6 * 1.5) { quick = 0; if (++slow > 12 && gap < 3) { gap++; slow = 0; } } else if (++quick > 400 && gap > job.min) { gap--; quick = slow = 0; } } // a slow PC gets fewer frames instead of a stuck computer
}
// A whole animation, with everything that moves in it. bg: the page behind it, or nothing for the scene in the Gallery
function reelFrame() {
  const { D, view: v, p, bg } = job, s = (performance.timeOrigin + performance.now() - job.began) / 1000 * job.speed, t = when(p, job.from + s * job.dir); x.setTransform(1, 0, 0, 1, 0, 0);
  if (bg) x.drawImage(bg, 0, 0); else x.clearRect(0, 0, cv.width, cv.height); x.setTransform(v.z * D, 0, 0, v.z * D, v.x * D, v.y * D); if (job.style && !job.still) sway(x, job.style, p.w, p.h, s / total(p)); paint(x, p, job.still ? 0 : t, v.z * D, job.still ? STILL : STILL + job.from + s); if (job.veil) edge(D, job.veil); if (++job.n === 2) postMessage({ shown: job.id });
}
async function playReel(m) {
  drop(); hush(1e9); const mine = { ...m, film: true, items: [], n: 0 }; S.doc = { w: m.r.w, h: m.r.h, bg: m.r.bg, imgs: m.r.imgs || {}, objs: m.r.items.map(i => i.o) }; mine.p = player(m.r); job = mine; await Promise.all(S.doc.objs.map(o => o.fill.img && pictureLoaded(o.fill.img))); if (job !== mine) return;
  gap = Math.max(1, m.min || 1); if (cv.width !== m.w || cv.height !== m.h) { cv.width = m.w; cv.height = m.h; } last = 0; if (m.still) { reelFrame(); job = null; } else run();
}
const drop = () => { job?.items.forEach(i => i.bmp?.close()); job?.bg?.close?.(); job = null; };
onmessage = async ({ data: m }) => {
  if (m.canvas) { cv = m.canvas; x = cv.getContext('2d', { alpha: !!m.clear }); cv.addEventListener('contextrestored', () => { forget(); drop(); postMessage({ lost: 1 }); }); postMessage({ ready: 1 }); }
  else if (m.stop) drop();
  else if (m.film) playReel(m.film);
  else if (m.play) { drop(); hush(m.play.quiet, m.play.luck); job = { ...m.play, n: 0 }; gap = Math.max(gap, job.min); if (cv.width !== job.w || cv.height !== job.h) { cv.width = job.w; cv.height = job.h; } last = 0; run(); }
  else if (m.draw) {
    const q = m.draw; try {
      S.doc = q.doc; await Promise.all(q.doc.objs.map(o => o.fill.img && pictureLoaded(o.fill.img))); S.doc = q.doc; // another job may have come in while waiting
      const c = new OffscreenCanvas(q.w, q.h), g = c.getContext('2d'); if (q.back) { g.fillStyle = q.back; g.fillRect(0, 0, q.w, q.h); } g.scale(q.k, q.k); g.translate(-q.x, -q.y); drawPage(g, q.k, q.t, { bg: false, max: q.max });
      postMessage({ id: q.id, blob: await c.convertToBlob({ type: q.type, quality: q.quality }) }); c.width = 1;
    } catch (e) { postMessage({ id: q.id, err: e.message || 'the picture is too big' }); }
  }
};
