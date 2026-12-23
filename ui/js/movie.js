// Makes GIFs and videos on another processor core, so exporting never touches the open artwork. q: { r: everything that moves (animate.js), style, kind, w, h, fps, times, clear }
import { S } from './model.js';
import { pictureLoaded, STILL } from './render.js';
import { hush } from './parts.js';
import { player, paint, sway, when, total } from './animate.js';
import { gif } from './gif.js';
import { recorder } from './mp4.js';

const SOFT = .5; // the particles of the last half second flow into the first ones, so the end cannot be seen
onmessage = async ({ data: q }) => {
  try {
    const { r, w, h, kind, style } = q; hush(1e9); S.doc = { w: r.w, h: r.h, bg: r.bg, imgs: r.imgs || {}, objs: r.items.map(i => i.o) }; await Promise.all(S.doc.objs.map(o => o.fill.img && pictureLoaded(o.fill.img)));
    const video = kind !== 'gif', p = player(r), long = total(r), fps = video ? q.fps : 100 / q.delay, one = Math.max(1, Math.round(long * fps)), mid = r.play === 'once' ? 0 : r.items.some(i => i.o.parts.on || i.n?.some(n => n.parts)) ? Math.min(SOFT, long / 3) : 0, still = r.play === 'once' ? Math.round(fps * .6) : 0, frames = one + still, times = video ? q.times || 1 : 1;
    const a = new OffscreenCanvas(w, h), g = a.getContext('2d', { willReadFrequently: !video }), b = mid ? new OffscreenCanvas(w, h) : null, g2 = b?.getContext('2d'), k = Math.min(w / r.w, h / r.h); let file = null;
    const draw = (g, t, pt) => {
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (q.clear) g.clearRect(0, 0, w, h); else { g.fillStyle = r.bg || '#0b0f0c'; g.fillRect(0, 0, w, h); }
      g.translate(w / 2, h / 2); g.scale(k, k); g.translate(-r.w / 2, -r.h / 2); if (style) sway(g, style, r.w, r.h, pt / long); paint(g, p, t, k, STILL + pt, Math.max(w, h) > 1100 ? 1400 : 900);
    };
    if (video) { file = await recorder(w, h, fps, q.only); if (!file) throw new Error('This computer cannot make videos. Try a GIF.'); } else file = gif(w, h, q.clear);
    for (let n = 0; n < frames * times; n++) {
      const i = n % frames, s = Math.min(i / fps, long), t = when(r, Math.min(s, r.play === 'once' ? long : long - 1e-6)); draw(g, t, s); if (mid && s > long - mid) { draw(g2, t, s - long); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = (s - long + mid) / mid; g.drawImage(b, 0, 0); g.globalAlpha = 1; }
      if (video) await file.add(a, n); else file.frame(g.getImageData(0, 0, w, h).data, q.delay); postMessage({ i: n, frames: frames * times });
    }
    postMessage({ blob: await file.finish(), type: video ? file.type : 'gif' });
  } catch (e) { postMessage({ error: e.message || 'it did not work' }); }
};
