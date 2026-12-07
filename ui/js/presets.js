// Ready-made emblems. Each one is ordinary shapes, so every part can be changed afterwards.
import { make, clone, newId } from './model.js';
const G1 = '#36f06c', G2 = '#0b6b2e', DK = '#0b1610', PALE = '#e8f6ec', LIME = '#b5f51d';
const off = { glow: { on: false, color: G1, size: 40, power: 60 }, shadow: { on: false, color: '#000000', dist: 16, ang: 45, blur: 10 }, parts: { on: false, kind: 'embers', color: '#8dffa9', count: 40, size: 8, speed: 50, spread: 120 } };
const glow = (color = G1, size = 45, power = 55) => ({ glow: { on: true, color, size, power } });
const bits = (kind, color = '#8dffa9', count = 36, size = 8, spread = 130) => ({ parts: { on: true, kind, color, count, size, speed: 40, spread } });
const edge = (color, w) => ({ stroke: { on: true, color, w, dash: 0, cap: 'round' } });
function m(k, x, y, w, h, color, p = {}, more = {}) {
  const fill = color === null ? { t: 'none', a: G1, b: G2 } : Array.isArray(color) ? { t: 'linear', a: color[0], b: color[1] } : { t: 'solid', a: color, b: G2 };
  return make(k, { x, y, w, h, p, ...clone(off), stroke: { on: false, color: PALE, w: 10, dash: 0, cap: 'round' }, fill: { ang: 90, pat: 'stripes', size: 40, ...fill }, ...more });
}
const text = (t, x, y, size, color, p = {}, more = {}) => ({ ...m('text', x, y, 100, 100, color, {}, more), p: { text: t, font: 'cinzel', space: 6, bend: 0, ...p }, sx: size, sy: size });

export const PRESETS = [
  { name: 'Sword Guard', f: () => [m('shield', 500, 500, 620, 740, [G2, DK], { top: 20, point: 80 }, edge(G1, 22)), m('wing', 665, 480, 240, 230, G1, { feathers: 5, spread: 60 }), m('wing', 335, 480, 240, 230, G1, { feathers: 5, spread: 60 }, { mx: true }), m('sword', 500, 500, 190, 600, PALE, { blade: 55, guard: 60 }, glow(G1, 30, 35))] },
  { name: 'Moon Cult', f: () => [m('circle', 500, 500, 780, 780, G1, { hole: 93 }), m('moon', 500, 510, 560, 560, [PALE, G1], { phase: 24, wrap: 62 }, { r: 90, ...glow(G1, 50, 45) }), m('eye', 500, 470, 290, 170, LIME, { open: 80 }), m('star', 500, 222, 90, 90, PALE, { points: 4, depth: 72 }), m('star', 340, 300, 46, 46, PALE, { points: 4, depth: 72 }), m('star', 660, 300, 46, 46, PALE, { points: 4, depth: 72 })] },
  { name: 'Skull Clan', f: () => [m('sword', 500, 500, 200, 860, G1, { blade: 45 }, { r: 45 }), m('sword', 500, 500, 200, 860, G1, { blade: 45 }, { r: 315 }), m('skull', 500, 480, 420, 470, PALE, { angry: 70 }, { ...edge(DK, 26) })] },
  { name: 'Gear Guild', f: () => [m('gear', 500, 500, 800, 800, [G1, G2], { teeth: 12, hole: 72, depth: 16 }), m('circle', 500, 500, 440, 440, DK, {}, edge(G1, 10)), m('bolt', 500, 500, 230, 350, LIME, {}, glow(LIME, 40, 50))] },
  { name: 'Royal House', f: () => [m('laurel', 500, 560, 800, 800, G1, { leaves: 9, open: 96 }), m('shield', 500, 580, 350, 420, [G2, DK], { point: 80 }, edge(PALE, 14)), m('cross', 500, 560, 170, 210, G1, { flare: 60, thick: 24 }), m('crown', 500, 230, 310, 220, LIME, {}, glow(LIME, 30, 30))] },
  { name: 'Vortex Order', f: () => [m('vortex', 500, 500, 840, 840, [G1, G2], { blades: 7, twist: 170, thick: 62, core: 30 }, glow(G1, 60, 45)), m('circle', 500, 500, 250, 250, DK, {}, edge(G1, 12)), m('eye', 500, 500, 190, 120, LIME, { open: 85 })] },
  { name: 'Flame Legion', f: () => [m('diamond', 500, 500, 800, 860, DK, {}, edge(G1, 24)), m('flame', 500, 500, 340, 430, [LIME, G2], {}, { ...glow(G1, 60, 55), ...bits('embers') })] },
  { name: 'Wolf Pack', f: () => [m('polygon', 500, 500, 760, 840, DK, { round: 8 }, edge(G1, 24)), m('paw', 500, 510, 470, 490, G1, { claws: 80 }), m('claws', 500, 500, 330, 560, DK, { count: 3, lean: 24, thick: 40 })] },
  { name: 'Horned Eye', f: () => [m('horns', 500, 340, 760, 420, [PALE, G2], { curve: 125, thick: 70, gap: 45 }), m('eye', 500, 600, 660, 360, G1, { open: 85, slit: 80 }, { ...glow(G1, 55, 60), ...bits('toxic', G1, 22, 13, 170) })] },
  { name: 'Mountain Keep', f: () => [m('circle', 500, 500, 820, 820, DK, {}, edge(G1, 22)), m('sun', 500, 380, 380, 380, LIME, { rays: 16, len: 30 }), m('mountain', 500, 610, 660, 340, G1, { peaks: 5 }), m('tower', 500, 560, 170, 270, PALE, {}, edge(DK, 14))] },
  { name: 'Round Badge', f: () => [m('circle', 500, 500, 860, 860, DK, {}, edge(G1, 20)), m('circle', 500, 500, 530, 530, null, {}, edge(G1, 10)), text('FACTION NAME', 500, 265, .98, PALE, { bend: 150, space: 10 }), text('MOTTO HERE', 500, 790, .72, G1, { bend: -100, space: 8 }), m('star', 500, 500, 360, 345, G1, { points: 5 }, glow(G1, 30, 35))] },
  { name: 'Name Banner', f: () => [m('banner', 500, 500, 920, 330, [G1, G2], { bend: 0, drop: 30 }, { shadow: { on: true, color: '#000000', dist: 14, ang: 90, blur: 14 } }), text('YOUR NAME', 500, 455, 1.05, DK)] },
];
export function build(f) { const g = newId(); return f().map(o => ({ ...o, g, gr: 0 })); }
