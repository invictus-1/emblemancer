// A small screen that plays a whole animation on another processor core. Used by the Gallery scene and by the preview of a GIF or video.
import { log } from './log.js';
export function reelView(canvas, { seen, gone } = {}) {
  let w = null, now = null, id = 0; try { const o = canvas.transferControlToOffscreen(); w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = e => { log('ERROR animation screen stopped:', e.message || 'could not start'); w?.terminate(); w = null; gone?.(); }; w.onmessage = ({ data: m }) => { if (m.shown === id) seen?.(); else if (m.lost && now) play(now); }; w.postMessage({ canvas: o, clear: true }, [o]); } catch (e) { log('ERROR no animation screen:', e.message); gone?.(); }
  function play(q) { // q: { r, w, h, back, slow, still }
    now = q; if (!w) return; const { r } = q, W = Math.max(1, Math.round(q.w)), H = Math.max(1, Math.round(q.h)), z = Math[q.cover ? 'max' : 'min'](W / r.w, H / r.h); let bg = null; if (q.back) { const c = new OffscreenCanvas(W, H), g = c.getContext('2d'); g.fillStyle = q.back; g.fillRect(0, 0, W, H); bg = c.transferToImageBitmap(); }
    w.postMessage({ film: { id: ++id, r, bg, D: 1, view: { z, x: (W - r.w * z) / 2, y: (H - r.h * z) / 2 }, w: W, h: H, from: 0, dir: 1, speed: 1, began: performance.timeOrigin + performance.now(), min: q.slow ? 2 : 1, still: q.still, style: q.style } }, bg ? [bg] : []);
  }
  return { play, stop() { now = null; w?.postMessage({ stop: 1 }); }, end() { now = null; w?.terminate(); w = null; } };
}
