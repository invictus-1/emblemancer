// Runs on other processor cores. One copy animates particles while nothing is being dragged; another makes exports and gallery pictures.
import { S } from './model.js';
import { drawPage, pictureLoaded, forget } from './render.js';
import { drawParts, hush } from './parts.js';

let cv = null, x = null, job = null, last = 0, gap = 1, slow = 0, quick = 0;
function frame(now) {
  if (!job) return; requestAnimationFrame(frame); if (now - last < gap * 16.6 - 5) return; const d = now - last; last = now;
  const { D, view: v, veil: e } = job, t = (performance.timeOrigin + performance.now() - job.t0) / 1000;
  for (const i of job.items) if (i.bmp) { x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(i.bmp, i.x, i.y); } else { x.setTransform(v.z * D, 0, 0, v.z * D, v.x * D, v.y * D); drawParts(x, i.spec, t, i.op); }
  x.setTransform(D, 0, 0, D, 0, 0); x.globalAlpha = .72; x.fillStyle = e.bg; x.beginPath(); x.rect(0, 0, e.W, e.H); x.rect(e.x, e.y, e.w, e.h); x.fill('evenodd'); x.globalAlpha = 1; x.strokeStyle = e.line; x.lineWidth = 1; x.strokeRect(e.x - .5, e.y - .5, e.w + 1, e.h + 1);
  if (++job.n === 3) postMessage({ shown: job.id });
  if (d < 400) { if (d > gap * 16.6 * 1.5) { quick = 0; if (++slow > 12 && gap < 3) { gap++; slow = 0; } } else if (++quick > 400 && gap > job.min) { gap--; quick = slow = 0; } } // a slow PC gets fewer frames instead of a stuck computer
}
const drop = () => { job?.items.forEach(i => i.bmp?.close()); job = null; };
onmessage = async ({ data: m }) => {
  if (m.canvas) { cv = m.canvas; x = cv.getContext('2d', { alpha: false }); cv.addEventListener('contextrestored', () => { forget(); drop(); postMessage({ lost: 1 }); }); postMessage({ ready: 1 }); }
  else if (m.stop) drop();
  else if (m.play) { drop(); hush(m.play.quiet, m.play.luck); job = { ...m.play, n: 0 }; gap = Math.max(gap, job.min); if (cv.width !== job.w || cv.height !== job.h) { cv.width = job.w; cv.height = job.h; } last = 0; requestAnimationFrame(frame); }
  else if (m.draw) {
    const q = m.draw; try {
      S.doc = q.doc; await Promise.all(q.doc.objs.map(o => o.fill.img && pictureLoaded(o.fill.img))); S.doc = q.doc; // another job may have come in while waiting
      const c = new OffscreenCanvas(q.w, q.h), g = c.getContext('2d'); if (q.back) { g.fillStyle = q.back; g.fillRect(0, 0, q.w, q.h); } g.scale(q.k, q.k); g.translate(-q.x, -q.y); drawPage(g, q.k, q.t, { bg: false, max: q.max });
      postMessage({ id: q.id, blob: await c.convertToBlob({ type: q.type, quality: q.quality }) }); c.width = 1;
    } catch (e) { postMessage({ id: q.id, err: e.message || 'the picture is too big' }); }
  }
};
