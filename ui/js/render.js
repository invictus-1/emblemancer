// Drawing objects to a canvas, and to SVG. Glows are cached as small pictures so they cost almost nothing to redraw.
import { S, geo, mat, isLine, emit } from './model.js';
import * as G from './geom.js';
const { rad, lerp, TAU, clamp } = G;

// ---------- patterns: one tile, 10 units wide. Used by both the canvas and SVG export ----------
const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const PATTERNS = {
  stripes: { name: 'Stripes', w: 10, h: 10, d: 'M0 0H5V10H0Z' },
  checks: { name: 'Checks', w: 10, h: 10, d: 'M0 0H5V5H0ZM5 5H10V10H5Z' },
  dots: { name: 'Dots', w: 10, h: 10, d: circ(2.5, 2.5, 1.7) + circ(7.5, 7.5, 1.7) },
  zigzag: { name: 'Zigzag', w: 10, h: 10, d: 'M0 5L5 0L10 5V10L5 5L0 10Z' },
  scales: { name: 'Scales', w: 10, h: 10, d: 'M0 0A5 5 0 0 0 10 0H8.6A3.6 3.6 0 0 1 1.4 0ZM-5 5A5 5 0 0 0 5 5H3.6A3.6 3.6 0 0 1 -3.6 5ZM5 5A5 5 0 0 0 15 5H13.6A3.6 3.6 0 0 1 6.4 5Z' },
  hex: { name: 'Hexagons', w: 10, h: 17.32, d: 'M5 .7L9.4 3.2V8.35L5 10.9L.6 8.35V3.2ZM0 9.36L4.4 11.9V17.02L0 19.56L-4.4 17.02V11.9ZM10 9.36L14.4 11.9V17.02L10 19.56L5.6 17.02V11.9ZM0 -7.96L4.4 -5.42V-.3L0 2.24L-4.4 -.3V-5.42ZM10 -7.96L14.4 -5.42V-.3L10 2.24L5.6 -.3V-5.42Z' },
  bricks: { name: 'Bricks', w: 10, h: 10, d: 'M.4 .4H9.6V4.6H.4ZM-4.6 5.4H4.6V9.6H-4.6ZM5.4 5.4H14.6V9.6H5.4Z' },
  grid: { name: 'Grid', w: 10, h: 10, d: 'M0 0H10V1.5H0ZM0 1.5H1.5V10H0Z' },
};
const tiles = new Map();
function tile(f) {
  const key = f.pat + f.a + f.b; let c = tiles.get(key); if (c) return c;
  const p = PATTERNS[f.pat], k = 24; c = new OffscreenCanvas(p.w * k, Math.round(p.h * k)); const x = c.getContext('2d');
  x.fillStyle = f.b; x.fillRect(0, 0, c.width, c.height); x.scale(k, c.height / p.h); x.fillStyle = f.a; x.fill(new Path2D(p.d));
  if (tiles.size > 60) tiles.clear(); tiles.set(key, c); return c;
}
const pics = new Map();
export function picture(id) {
  let i = pics.get(id); if (i) return i.ready ? i.img : null; const src = S.doc.imgs?.[id]; if (!src) return null;
  i = { img: new Image(), ready: false }; i.img.onload = () => { i.ready = true; emit('draw'); }; i.img.src = src; pics.set(id, i); return null;
}
export const pictureLoaded = id => new Promise(r => { picture(id); const i = pics.get(id); if (!i || i.ready) return r(); i.img.addEventListener('load', () => r()); i.img.addEventListener('error', () => r()); });

function paint(ctx, f, b) { // canvas fill style for a box
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = b.x1 - b.x0, h = b.y1 - b.y0;
  if (f.t === 'linear') { const a = rad(f.ang), l = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2, g = ctx.createLinearGradient(cx - Math.cos(a) * l, cy - Math.sin(a) * l, cx + Math.cos(a) * l, cy + Math.sin(a) * l); g.addColorStop(0, f.a); g.addColorStop(1, f.b); return g; }
  if (f.t === 'radial') { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) / 2 || 1); g.addColorStop(0, f.a); g.addColorStop(1, f.b); return g; }
  if (f.t === 'pattern') { const p = ctx.createPattern(tile(f), 'repeat'), k = f.size / 240; p.setTransform(new DOMMatrix().rotate(f.ang - 90).scale(k)); return p; }
  return f.a;
}

// ---------- glow & shadow sprites ----------
const FX = new WeakMap();
function sprite(o, kind, zoom, max) {
  const g = geo(o), e = o[kind], blur = kind === 'glow' ? e.size : e.blur, line = o.stroke.on || isLine(o) ? o.stroke.w / 2 : 0, pad = blur * 1.6 + line + 2;
  const w = g.b.x1 - g.b.x0 + pad * 2, h = g.b.y1 - g.b.y0 + pad * 2; let k = Math.pow(2, Math.ceil(Math.log2(zoom) * 2) / 2); k = Math.min(k, max / w, max / h, blur > 4 ? 60 / blur * Math.max(1, max / 1400) : 99); k = Math.max(k, .02);
  const key = `${g.v}|${k.toFixed(3)}|${e.color}|${blur}|${e.power || 0}|${line}|${o.fill.t === 'none'}`, m = FX.get(o) || {}; if (m[kind]?.key === key) return m[kind];
  const c = new OffscreenCanvas(Math.max(1, Math.ceil(w * k)), Math.max(1, Math.ceil(h * k))), x = c.getContext('2d'), off = c.width + 50;
  x.shadowColor = e.color; x.shadowBlur = blur * k; x.shadowOffsetX = off; x.setTransform(k, 0, 0, k, (pad - g.b.x0) * k - off, (pad - g.b.y0) * k); x.lineJoin = 'round'; x.lineCap = o.stroke.cap === 'flat' ? 'butt' : 'round'; x.lineWidth = line * 2;
  const pow = kind === 'glow' ? e.power / 100 * 3 : 1;
  for (let i = 0; i < pow; i++) { x.globalAlpha = Math.min(1, pow - i); if (o.fill.t !== 'none' && !(o.k === 'line' && !o.closed)) x.fill(g.path, 'evenodd'); if (line) x.stroke(g.path); }
  m[kind] = { key, c, x: g.b.x0 - pad, y: g.b.y0 - pad, w: c.width / k, h: c.height / k }; FX.set(o, m); return m[kind];
}

// ---------- particles: positions are a pure function of time, so nothing has to be simulated or stored ----------
export const PARTICLES = { embers: 'Embers', sparks: 'Sparks', toxic: 'Toxic drips', fireflies: 'Fireflies', stars: 'Twinkle stars', bubbles: 'Bubbles', smoke: 'Smoke', snow: 'Snow' };
const hash = (i, j) => { let h = Math.imul(i + 1, 374761393) + Math.imul(j + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const SPOTS = new WeakMap();
function spots(o) { // evenly spaced points along the outline
  const g = geo(o); let s = SPOTS.get(g); if (s) return s; s = []; const L = g.polys.map(G.polyLen), T = L.reduce((a, b) => a + b, 0) || 1;
  g.polys.forEach((P, pi) => { const n = Math.round(160 * L[pi] / T); for (let i = 0; i < n; i++) s.push(G.walk(P, 0, 0, L[pi] * i / n + .001)); });
  if (!s.length) s.push([0, 0]); SPOTS.set(g, s); return s;
}
export function particles(o, t) {
  const p = o.parts, sp = spots(o), M = mat(o), out = [], v = p.speed / 50, D = p.spread;
  for (let i = 0; i < p.count; i++) {
    const life = lerp(1.6, 4, hash(i, 1)), q = t * v / life + hash(i, 2), cyc = Math.floor(q), a = q - cyc, R = k => hash(i + cyc * 977, k), P = G.ap(M, sp[Math.floor(R(3) * sp.length)]);
    let [x, y] = P, s = p.size * lerp(.5, 1.2, R(4)), al = Math.sin(Math.PI * Math.min(1, a * 1.02)), k = 'dot', ang = 0;
    switch (p.kind) {
      case 'embers': x += Math.sin(a * 5 + R(5) * TAU) * D * .12 + (R(6) - .5) * D * .4 * a; y -= a * D * lerp(.5, 1.1, R(7)); s *= 1 - a * .8; break;
      case 'sparks': { const dx = P[0] - o.x, dy = P[1] - o.y, b = Math.atan2(dy, dx) + (R(5) - .5) * 1.2, r = D * (1 - (1 - a) * (1 - a)) * lerp(.5, 1.1, R(6)); x += Math.cos(b) * r; y += Math.sin(b) * r; ang = b; k = 'streak'; s *= 1 - a * .7; al = 1 - a; break; }
      case 'toxic': y += a * a * D * lerp(.6, 1.1, R(6)); k = 'drip'; s *= a < .25 ? a * 4 : 1; al = a > .85 ? (1 - a) / .15 : 1; break;
      case 'fireflies': { const b = R(5) * TAU, w = a * 4 + R(6) * 9; x += Math.cos(b) * D * .4 + Math.sin(w) * D * .3; y += Math.sin(b) * D * .4 + Math.cos(w * 1.3) * D * .3; al *= .6 + .4 * Math.sin(a * 20 + i); k = 'soft'; s *= 1.6; break; }
      case 'stars': { const b = R(5) * TAU, r = D * .5 * R(6); x += Math.cos(b) * r; y += Math.sin(b) * r; k = 'star'; s *= 1.8 * Math.sin(Math.PI * a); ang = a; break; }
      case 'bubbles': x += Math.sin(a * 7 + R(5) * TAU) * D * .08; y -= a * D * lerp(.5, 1, R(6)); k = 'ring'; s *= .6 + a * .6; break;
      case 'smoke': x += (R(5) - .5) * D * .5 * a; y -= a * D * .8; k = 'soft'; s *= 2.5 + a * 5; al *= .28; break;
      case 'snow': x += Math.sin(a * 5 + R(5) * TAU) * D * .15 + (R(6) - .5) * D * .6; y += a * D - D * .25; break;
    }
    if (s > .05 && al > .01) out.push({ x, y, s, al: clamp(al, 0, 1), k, ang });
  }
  return out;
}
const softs = new Map();
function soft(color) { let c = softs.get(color); if (c) return c; c = new OffscreenCanvas(64, 64); const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, color); g.addColorStop(.25, color + 'cc'); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); if (softs.size > 40) softs.clear(); softs.set(color, c); return c; }
const star4 = (x, y, s, a) => { let d = ''; for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .22 : s, b = a + i * Math.PI / 4; d += `${i ? 'L' : 'M'}${(x + Math.cos(b) * r).toFixed(1)} ${(y + Math.sin(b) * r).toFixed(1)}`; } return d + 'Z'; };
function drawParts(ctx, o, t) {
  const c = o.parts.color; ctx.fillStyle = ctx.strokeStyle = c; const A = ctx.globalAlpha;
  for (const p of particles(o, t)) {
    ctx.globalAlpha = A * p.al;
    if (p.k === 'soft') ctx.drawImage(soft(c), p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    else if (p.k === 'star') ctx.fill(new Path2D(star4(p.x, p.y, p.s, 0)));
    else if (p.k === 'streak') { ctx.lineWidth = p.s * .45; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.cos(p.ang) * p.s * 2.5, p.y - Math.sin(p.ang) * p.s * 2.5); ctx.stroke(); }
    else if (p.k === 'drip') { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * .55, 0, Math.PI); ctx.lineTo(p.x, p.y - p.s * 1.7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * .5, 0, TAU); if (p.k === 'ring') { ctx.lineWidth = Math.max(.6, p.s * .14); ctx.stroke(); } else ctx.fill(); }
  }
  ctx.globalAlpha = A;
}

// ---------- one object ----------
export function drawObj(ctx, o, zoom, t, max = 1400) {
  if (o.hide) return; const g = geo(o), open = o.k === 'line' && !o.closed, M = mat(o);
  ctx.save(); ctx.globalAlpha = o.op / 100;
  for (const kind of ['shadow', 'glow']) {
    if (!o[kind].on) continue; const s = sprite(o, kind, zoom, max); ctx.save();
    if (kind === 'shadow') ctx.translate(Math.cos(rad(o.shadow.ang)) * o.shadow.dist, Math.sin(rad(o.shadow.ang)) * o.shadow.dist);
    ctx.transform(...M); ctx.drawImage(s.c, s.x, s.y, s.w, s.h); ctx.restore();
  }
  ctx.save(); ctx.transform(...M);
  if (o.fill.t === 'img') {
    const im = picture(o.fill.img), b = o.fill.box || [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2];
    if (im) { ctx.save(); ctx.clip(g.path, 'evenodd'); ctx.translate((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); ctx.scale(o.fill.fx ? -1 : 1, o.fill.fy ? -1 : 1); ctx.drawImage(im, -(b[2] - b[0]) / 2, -(b[3] - b[1]) / 2, b[2] - b[0], b[3] - b[1]); ctx.restore(); }
  } else if (o.fill.t !== 'none' && !open) { ctx.fillStyle = paint(ctx, o.fill, g.b); ctx.fill(g.path, 'evenodd'); }
  if (o.stroke.on && o.stroke.w > 0) {
    ctx.strokeStyle = o.stroke.color; ctx.lineWidth = o.stroke.w; ctx.lineJoin = 'round'; ctx.lineCap = o.stroke.cap === 'flat' ? 'butt' : 'round';
    if (o.stroke.dash) ctx.setLineDash([o.stroke.w * o.stroke.dash / 25 + .01, o.stroke.w * (1 + o.stroke.dash / 40)]); ctx.stroke(g.path);
  }
  ctx.restore(); if (o.parts.on) drawParts(ctx, o, t); ctx.restore();
}
export const STILL = 7.3; // the moment used for pictures and when movement is off
export function drawPage(ctx, zoom, t, { bg = true, objs = S.doc.objs, max = 1400 } = {}) {
  if (bg && S.doc.bg) { ctx.fillStyle = S.doc.bg; ctx.fillRect(0, 0, S.doc.w, S.doc.h); }
  for (const o of objs) drawObj(ctx, o, zoom, t, max);
}

// ---------- SVG ----------
const N = v => +(+v).toFixed(2);
export function toSVG({ bg, box }) {
  let defs = '', body = '', id = 0; const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  for (const o of S.doc.objs) {
    if (o.hide) continue; const g = geo(o), d = G.svgPath(g.cs), tr = `transform="translate(${N(o.x)} ${N(o.y)}) rotate(${N(o.r)})"`, b = g.b, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, w = b.x1 - b.x0, h = b.y1 - b.y0, f = o.fill, i = ++id; let fill = f.a, pic = '';
    if (f.t === 'none' || (o.k === 'line' && !o.closed)) fill = 'none';
    else if (f.t === 'linear') { const a = rad(f.ang), l = (Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a))) / 2; defs += `<linearGradient id="f${i}" gradientUnits="userSpaceOnUse" x1="${N(cx - Math.cos(a) * l)}" y1="${N(cy - Math.sin(a) * l)}" x2="${N(cx + Math.cos(a) * l)}" y2="${N(cy + Math.sin(a) * l)}"><stop stop-color="${f.a}"/><stop offset="1" stop-color="${f.b}"/></linearGradient>`; fill = `url(#f${i})`; }
    else if (f.t === 'radial') { defs += `<radialGradient id="f${i}" gradientUnits="userSpaceOnUse" cx="${N(cx)}" cy="${N(cy)}" r="${N(Math.max(w, h) / 2)}"><stop stop-color="${f.a}"/><stop offset="1" stop-color="${f.b}"/></radialGradient>`; fill = `url(#f${i})`; }
    else if (f.t === 'pattern') { const p = PATTERNS[f.pat]; defs += `<pattern id="f${i}" patternUnits="userSpaceOnUse" width="${p.w}" height="${p.h}" patternTransform="rotate(${f.ang - 90}) scale(${N(f.size / 10)})"><rect width="${p.w}" height="${p.h}" fill="${f.b}"/><path d="${p.d}" fill="${f.a}"/></pattern>`; fill = `url(#f${i})`; }
    else if (f.t === 'img') { const q = f.box || [-o.w / 2, -o.h / 2, o.w / 2, o.h / 2]; defs += `<clipPath id="c${i}"><path d="${d}" clip-rule="evenodd"/></clipPath>`; pic = `<g clip-path="url(#c${i})"><image href="${S.doc.imgs[f.img]}" x="${N(-(q[2] - q[0]) / 2)}" y="${N(-(q[3] - q[1]) / 2)}" width="${N(q[2] - q[0])}" height="${N(q[3] - q[1])}" preserveAspectRatio="none" transform="translate(${N((q[0] + q[2]) / 2)} ${N((q[1] + q[3]) / 2)}) scale(${f.fx ? -1 : 1} ${f.fy ? -1 : 1})"/></g>`; fill = 'none'; }
    const s = o.stroke, st = s.on && s.w > 0 ? ` stroke="${s.color}" stroke-width="${N(s.w)}" stroke-linejoin="round" stroke-linecap="${s.cap === 'flat' ? 'butt' : 'round'}"${s.dash ? ` stroke-dasharray="${N(s.w * s.dash / 25 + .01)} ${N(s.w * (1 + s.dash / 40))}"` : ''}` : '';
    const ghost = c => `<path ${tr} d="${d}" fill-rule="evenodd" fill="${fill === 'none' && !pic ? 'none' : c}"${s.on && s.w ? ` stroke="${c}" stroke-width="${N(s.w)}" stroke-linejoin="round" stroke-linecap="${s.cap === 'flat' ? 'butt' : 'round'}"` : ''}/>`;
    const blur = (n, v) => { const B = G.bounds(G.xf(g.cs, mat(o))), m = v * 2 + s.w + 4; defs += `<filter id="${n}" filterUnits="userSpaceOnUse" x="${N(B.x0 - m)}" y="${N(B.y0 - m)}" width="${N(B.x1 - B.x0 + m * 2)}" height="${N(B.y1 - B.y0 + m * 2)}"><feGaussianBlur stdDeviation="${N(v / 2)}"/></filter>`; };
    body += `<g id="${esc(o.id)}"${o.op < 100 ? ` opacity="${o.op / 100}"` : ''}>`;
    if (o.shadow.on) { blur('s' + i, o.shadow.blur); body += `<g transform="translate(${N(Math.cos(rad(o.shadow.ang)) * o.shadow.dist)} ${N(Math.sin(rad(o.shadow.ang)) * o.shadow.dist)})"><g filter="url(#s${i})">${ghost(o.shadow.color)}</g></g>`; }
    if (o.glow.on) { blur('g' + i, o.glow.size); const pw = o.glow.power / 100 * 3; for (let k = 0; k < pw; k++) body += `<g filter="url(#g${i})" opacity="${N(Math.min(1, pw - k))}">${ghost(o.glow.color)}</g>`; }
    body += pic ? `<g ${tr}>${pic}</g>` : ''; body += `<path ${tr} d="${d}" fill="${fill}" fill-rule="evenodd"${st}/>`;
    if (o.parts.on) {
      const c = o.parts.color; defs += `<radialGradient id="p${i}"><stop stop-color="${c}"/><stop offset=".25" stop-color="${c}" stop-opacity=".8"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
      for (const p of particles(o, STILL)) {
        const a = `opacity="${N(p.al)}"`;
        if (p.k === 'soft') body += `<circle cx="${N(p.x)}" cy="${N(p.y)}" r="${N(p.s)}" fill="url(#p${i})" ${a}/>`;
        else if (p.k === 'star') body += `<path d="${star4(p.x, p.y, p.s, 0)}" fill="${c}" ${a}/>`;
        else if (p.k === 'streak') body += `<path d="M${N(p.x)} ${N(p.y)}L${N(p.x - Math.cos(p.ang) * p.s * 2.5)} ${N(p.y - Math.sin(p.ang) * p.s * 2.5)}" stroke="${c}" stroke-width="${N(p.s * .45)}" stroke-linecap="round" ${a}/>`;
        else if (p.k === 'drip') body += `<path d="M${N(p.x + p.s * .55)} ${N(p.y)}A${N(p.s * .55)} ${N(p.s * .55)} 0 0 1 ${N(p.x - p.s * .55)} ${N(p.y)}L${N(p.x)} ${N(p.y - p.s * 1.7)}Z" fill="${c}" ${a}/>`;
        else body += `<circle cx="${N(p.x)}" cy="${N(p.y)}" r="${N(p.s * .5)}" ${p.k === 'ring' ? `fill="none" stroke="${c}" stroke-width="${N(Math.max(.6, p.s * .14))}"` : `fill="${c}"`} ${a}/>`;
      }
    }
    body += '</g>';
  }
  const q = box; return `<svg xmlns="http://www.w3.org/2000/svg" width="${N(q.w)}" height="${N(q.h)}" viewBox="${N(q.x)} ${N(q.y)} ${N(q.w)} ${N(q.h)}"><defs>${defs}</defs>${bg && S.doc.bg ? `<rect x="${N(q.x)}" y="${N(q.y)}" width="${N(q.w)}" height="${N(q.h)}" fill="${S.doc.bg}"/>` : ''}${body}</svg>`;
}
// The area actually covered by the drawing, including glow.
export function inkBox() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of S.doc.objs) { if (o.hide) continue; const b = G.bounds(G.xf(geo(o).cs, mat(o))), m = (o.stroke.on ? o.stroke.w / 2 : 0) + Math.max(o.glow.on ? o.glow.size * 1.2 : 0, o.shadow.on ? o.shadow.dist + o.shadow.blur : 0, o.parts.on ? o.parts.spread + o.parts.size : 0); x0 = Math.min(x0, b.x0 - m); y0 = Math.min(y0, b.y0 - m); x1 = Math.max(x1, b.x1 + m); y1 = Math.max(y1, b.y1 + m); }
  return x0 === Infinity ? { x: 0, y: 0, w: S.doc.w, h: S.doc.h } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
