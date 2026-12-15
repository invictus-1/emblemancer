// Draws the living Gallery scenes (worlds.js) and the theme change-overs (wipes.js) on another processor core.
import { WORLDS, POKE, poke } from './worlds.js';
import { dragon } from './scenery.js';
import { routes } from './friends.js';
import { WIPES } from './wipes.js';
import { sinkOn } from './parts.js';
let drawn = 0, cv, x, wc, wx, show = null, still = null, w = null, pokes = [], wipe = null, loop = false, gap = 2, slow = 0, smooth = 0, last = 0; const now = () => performance.now() / 1000 + 60;

function build() { const k = cv.height / 600, W = cv.width / k, [base, live] = WORLDS[show.theme](W); still = new OffscreenCanvas(cv.width, cv.height); const g = still.getContext('2d', { alpha: false }); g.scale(k, k); sinkOn(g, s => base(s, g)); w = { live, k, W }; }
const oops = e => postMessage({ oops: e.message }); // one bad picture is skipped, the rest goes on
let actionAt = -100;
function landmark(s,t) {
  const u = (t-actionAt)/3, W = w.W;
  if (show.theme==='storm' && show.route != null) {
    x.save(); x.globalAlpha=1; x.fillStyle='#10152a';
    x.fillRect(W*.82-70,291,140,27);
    x.fillStyle='#ffdd71'; x.font='bold 14px sans-serif'; x.textAlign='center';
    x.fillText(routes[show.route],W*.82,309); x.restore();
  }
  if (u<0 || u>1) return;
  if (show.theme==='ember') {
    const X=W*.56;
    for(const d of [-1,1]) s.shape('M0 -22Q-29 1 -12 16L0 19L-5 7L0 0L-4 -7Z',X+d*u*84,167+u*u*180,1,d*u*3,1-u,'#ffcb78',0,-d,1);
    dragon(s,X+u*u*W*.57,164-90*Math.sin(u*Math.PI),.2+u,t*7);
  } else if (show.theme==='blood') {
    const X=W*.22, Y=255, a=Math.sin(u*24)*(1-u);
    s.shape('M-22 14Q-13 6 -14 -4Q0 -31 14 -4Q13 6 22 14ZM-5 16A5 5 0 0 0 5 16Z',X,Y,1,a,1-u*u,'#ffc965',0,1,1);
    for(let i=0;i<3;i++) s.ring(X,Y,25+((u*3+i/3)%1)*77,1.5,1-u,'#ffdf94');
  }
}
function scene() { const t = show.live ? now() : 60; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.drawImage(still, 0, 0); x.scale(w.k, w.k); sinkOn(x, s => { w.live(s, x, t, show.route); pokes = pokes.filter(p => poke(s, p, t, show.C)); landmark(s,t); }); }
function change() {
  const t = performance.now(), k = wc.height / 600, was = wipe.a; wipe.a += Math.min(.14, (t - wipe.t) / 460); wipe.t = t;
  if (was <= 1 && wipe.a >= 1 && !wipe.ok) { wipe.a = 1; if (!wipe.said) { wipe.said = t; postMessage({ covered: wipe.id }); } else if (t - wipe.said > 1200) wipe.ok = true; } // wait behind the curtain until the new theme is ready
  wx.setTransform(1, 0, 0, 1, 0, 0); wx.clearRect(0, 0, wc.width, wc.height); if (wipe.a >= 2) { postMessage({ done: wipe.id }); wipe = null; return; } wx.scale(k, k); sinkOn(wx, s => WIPES[wipe.theme](s, wx, wc.width / k, wipe.a, t / 1000 % 1000));
}
function tick(t) {
  if (!wipe && !show?.live) { loop = false; return; } requestAnimationFrame(tick); if (wipe) { try { change(); } catch (e) { oops(e); const i = wipe?.id; wc.width += 0; wipe = null; postMessage({ covered: i }); postMessage({ done: i }); } last = 0; return; } if (t - last < gap * 16.6 - 5) return; // the scene waits while the curtain moves. 30 frames a second at most
  const a = performance.now(); drawn++; try { scene(); } catch (e) { oops(e); pokes = []; } const d = performance.now() - a, late = last && t - last < 500 && t - last > gap * 17 * 1.6; last = t; if (d > 11 || late) {
    smooth = 0;
    if (++slow > 10 && gap < 6) { gap++; slow = 0; }
  } else {
    slow = Math.max(0, slow - .2);
    if (++smooth >= 120 && gap > (show.fast ? 4 : 2)) { gap--; smooth = 0; }
  }
}
const run = () => { if (!loop) { loop = true; last = 0; requestAnimationFrame(tick); } };
onmessage = ({ data: m }) => {
  if (m.world) { cv = m.world; x = cv.getContext('2d', { alpha: false }); wc = m.wipe; wx = wc.getContext('2d'); cv.addEventListener('contextrestored', () => { if (show) { build(); scene(); } }); }
  else if (m.show) { show = m.show; actionAt=-100; gap = show.fast ? 4 : 2; slow = smooth = last = 0; if (cv.width !== show.w || cv.height !== show.h) { cv.width = show.w; cv.height = show.h; } pokes = []; build(); scene(); postMessage({ shown: 1 }); if (show.live) run(); }
  else if (m.hide) { show = still = w = null; pokes = []; }
  else if (m.poke) { if (m.action && m.action===show?.theme) { actionAt=now(); show.route=m.route; } if (!show?.live || pokes.length > 4) return; const l = POKE[show.theme]; pokes.push({ x: m.poke[0] * w.W, y: m.poke[1] * 600, t0: now(), kind: l[Math.floor(Math.random() * l.length)], n: Math.floor(Math.random() * 90) }); }
  else if (m.change) { wipe = { ...m.change, a: 0, t: performance.now() }; wc.width = m.change.w; wc.height = m.change.h; run(); }
  else if (m.beat) postMessage({ beat: { n: drawn, live: !!show?.live } });
  else if (m.ready && wipe?.id === m.ready) wipe.ok = true;
};
