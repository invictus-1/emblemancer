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
// Theme prizes are real shapes. The same recipes make the previews and the editable art.
const glint = (x, y, size, color = '#fffbe4') => m('star', x, y, size, size * 1.35, color, { points: 4, depth: 70 });
const pair = f => [-1, 1].map(d => f(d));
const ring = (size, color, hole = 95) => m('circle', 500, 500, size, size, color, { hole });
const wings = (kind, y, color) => pair(d => m(kind, 500 + d * 257, y, 350, 338, color, {}, { mx: d < 0 }));
const gold = ['#fff2ab', '#d08124'], frost = ['#f6ffff', '#56cafa'], night = '#0e1126';
export const CRESTS = {
  steam: { name: 'Boiler Rose', f: () => [
    m('gear',500,500,780,780,['#feb268','#732e42'],{},edge('#ffd799',12)),
    m('circle',500,500,575,575,['#552138','#190f2a'],{},edge('#ff9d74',18)),
    m('flower',500,500,460,460,['#ffdaa1','#f15d8d'],{},glow('#fa4379',31)),
    m('drop',500,481,190,265,['#fffffb','#75fff0'],{},edge('#3d1644',15))
  ] },
  tesla: { name: 'Sky Dynamo', f: () => [
    m('shield',500,500,680,800,['#3542b1','#070c27'],{},edge('#87fffc',20)),
    m('sun',500,483,520,520,['#62ffea','#4365f8'],{},glow('#5275ff',37)),
    m('circle',500,483,360,360,'#111549',{},edge('#69fff2',12)),
    m('bolt',500,484,280,526,['#fffad2','#49fff8'],{},glow('#41ffee',30))
  ] },
  venom: { name: 'Viper King', f: () => [
    m('shield', 500, 504, 655, 795, ['#104428', '#04170c'], { top: 45, horn: 32 }, edge(G1, 20)),
    m('horns', 500, 368, 764, 402, [LIME, G2], { thick: 58 }),
    m('eye', 500, 481, 506, 230, [PALE, G1], { slit: 97, tilt: 24 }, glow(G1, 26, 36)),
    m('drop', 500, 711, 90, 144, [LIME, G1]), glint(500, 234, 82, LIME)
  ] },
  slime: { name: 'Bubble Brew', f: () => [
    m('drop', 500, 492, 620, 795, ['#edff73', '#70c513'], { sharp: 42 }, edge('#415e1c', 18)),
    ...pair(d => m('circle', 500 + d * 108, 550, 65, 104, '#163510')),
    m('moon', 500, 660, 128, 141, '#163510', { phase: 22 }, { r: 90 }),
    ...pair(d => ringBubble(500 + d * 312, d < 0 ? 307 : 218, d < 0 ? 102 : 146)),
    glint(410, 368, 76), glint(831, 392, 56, LIME)
  ] },
  terminal: { name: 'Circuit Owl', f: () => [
    m('polygon', 500, 502, 680, 800, '#021611', { sides: 6 }, edge('#00ed83', 20)),
    ...wings('wingMetal', 420, ['#73ffce', '#0aab63']),
    ...pair(d => m('eye', 500 + d * 122, 478, 211, 132, '#31ff63', { slit: 0 }, { r: -d * 16, ...edge('#021611', 10) })),
    m('diamond', 500, 603, 100, 145, '#b2ffcc'), ...pair(d => glint(500 + d * 38, 244, 40, '#31ff63'))
  ] },
  forest: { name: 'Moon Stag', f: () => [
    ring(812, ['#5be5b7', '#145741'], 95), m('circle', 500, 329, 282, 282, ['#feffdf', '#77dfbc'], {}, glow('#6df2b0', 54, 38)),
    m('hornsAntler', 500, 421, 837, 476, ['#c2ffce', '#2eaf82'], {}, edge('#052c27', 14)),
    m('leaf', 500, 663, 223, 344, ['#6df2b0', '#277857'], { bend: 0 }), ...pair(d => glint(500 + d * 176, 651, 68))
  ] },
  necro: { name: 'Soul Keeper', f: () => [
    m('sun', 500, 500, 866, 866, ['#bc81ff', '#5d2b9b'], { rays: 18, len: 32, gap: 0 }),
    m('circle', 500, 500, 578, 578, '#1b0d34', {}, edge('#d5baf7', 12)),
    m('skullJaw', 500, 543, 362, 410, ['#f2eeff', '#bb86f4']),
    m('crownDark', 500, 267, 418, 216, ['#d2ff97', '#27de71'], {}, edge('#261341', 15)),
    ...pair(d => glint(500 + d * 231, 492, 57, '#5dff7f'))
  ] },
  ember: { name: 'Drake Heart', f: () => [
    ...wings('wingBat', 398, ['#ff9430', '#922113']),
    m('diamond', 500, 508, 530, 815, ['#5b1714', '#1d0a10'], {}, edge('#ff9631', 16)),
    m('flame', 500, 497, 313, 433, ['#fff2a1', '#ff4c14'], {}, glow('#ff6c17', 44, 55)), glint(500, 787, 55)
  ] },
  blood: { name: 'Eclipse Court', f: () => [
    m('circle', 500, 500, 698, 698, ['#f83451', '#62092d'], {}, glow('#ff3751', 60, 38)),
    m('circle', 500, 434, 558, 549, '#200a20'),
    m('laurelThorn', 500, 530, 872, 814, ['#ffb1a4', '#b31d46']),
    m('crownDark', 500, 405, 362, 254, ['#fff0da', '#ff4559']), m('gemDrop', 500, 648, 133, 193, '#ff9c9d')
  ] },
  ocean: { name: 'Pearl Tide', f: () => [
    ring(822, ['#c3fff5', '#167ade']), m('vortex', 500, 500, 727, 727, ['#60ffd5', '#117ac9'], { blades: 3, twist: 187, thick: 76 }),
    m('circle', 500, 500, 262, 262, ['#fffce5', '#96c9ff'], {}, { ...edge('#062444', 16), ...glow('#49ece4', 55, 48) }),
    glint(463, 451, 68), ...pair(d => glint(500 + d * 350, 500, 74))
  ] },
  storm: { name: 'Sky Breaker', f: () => [
    ring(680, ['#fff3a8', '#bc6820'], 93), ...wings('wing', 445, frost),
    m('bolt', 500, 506, 356, 839, ['#fffac4', '#ffb008'], {}, edge('#191534', 23)),
    ...pair(d => glint(500 + d * 216, 657, 67, '#ffe14a'))
  ] },
  clock: { name: 'Midnight Bell', f: () => [
    m('gear', 500, 500, 869, 869, gold, { teeth: 16, depth: 16, hole: 70 }),
    m('circle', 500, 500, 557, 557, ['#344453', '#141127'], {}, edge('#ffcf79', 14)),
    ...[0, 90, 180, 270].map(a => m('diamond', 500 + 224 * Math.sin(a * Math.PI / 180), 500 - 224 * Math.cos(a * Math.PI / 180), 28, 62, '#ffd78e', {}, { r: a })),
    m('diamond', 447, 458, 44, 164, gold, {}, { r: -51 }), m('diamond', 568, 432, 34, 221, gold, {}, { r: 45 }),
    m('circle', 500, 500, 61, 61, '#4ae6da', {}, edge('#fff6c6', 10))
  ] },
  ice: { name: 'Glacier Star', f: () => [
    m('polygon', 500, 500, 721, 828, ['#1d6289', '#121b48'], {}, edge('#78e6ff', 14)),
    m('snow', 500, 500, 864, 864, frost, { arms: 6, thick: 6, twigs: 3 }),
    m('circle', 500, 500, 306, 306, '#113263', {}, edge('#d0fdff', 14)),
    m('gemRound', 500, 500, 237, 237, ['#eeffff', '#50c6ff'])
  ] },
  arcade: { name: 'Extra Life', f: () => [
    m('square', 500, 500, 594, 594, ['#390f64', '#100732'], { round: 14 }, { r: 45, ...edge('#53f7fc', 23) }),
    m('gemHeart', 500, 508, 478, 416, ['#ffcaf1', '#ff21a6'], {}, glow('#ff41d4', 33, 52)),
    ...pair(d => glint(500 + d * 341, 500, 82, '#ffe14a')), glint(500, 216, 66, '#fff284')
  ] },
  space: { name: 'Nova Drift', f: () => [
    ring(756, ['#eddcff', '#5d4fb1']), m('circle', 500, 500, 533, 533, ['#ffc0e5', '#6640cb']),
    m('circle', 500, 500, 922, 216, frost, { hole: 89 }, { r: -24 }),
    m('circle', 500, 500, 257, 257, night, {}, { ...edge('#f1caff', 12), ...glow('#ab74fd') }),
    glint(500, 500, 144), glint(314, 219, 85), glint(724, 753, 60)
  ] },
  tomb: { name: 'Sun Oracle', f: () => [
    m('triangle', 500, 485, 821, 702, ['#544530', '#141425'], {}, edge('#efbc50', 18)),
    m('sun', 500, 394, 432, 432, gold, { rays: 20, len: 28 }),
    ...wings('wing', 538, ['#fbd27b', '#b1762d']),
    m('eye', 500, 527, 436, 230, '#4affe0', { slit: 0 }, edge('#1e1b27', 18)),
    m('diamond', 500, 735, 94, 130, '#52f7bd')
  ] },
  meadow: { name: 'Wild Honey', f: () => [
    m('flower', 500, 496, 815, 815, ['#fff1ab', '#ff8e62'], { petals: 10, width: 104 }),
    m('flower', 500, 496, 626, 626, ['#fff9ea', '#ff83ae'], { petals: 10 }, { r: 18 }),
    m('circle', 500, 496, 289, 289, '#23574b', {}, edge('#ffcb53', 20)),
    m('heart', 500, 510, 171, 157, gold), ...pair(d => glint(500 + d * 355, 225, 80, '#79fdb7'))
  ] }
};
function ringBubble(x, y, size) {
  return m('circle', x, y, size, size, ['#edff92', '#81be1c'], { hole: 78 });
}
export function build(f) { const g = newId(); return f().map(o => ({ ...o, g, gr: 0 })); }
