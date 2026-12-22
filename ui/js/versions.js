// Other versions of the emblem shapes (of: which shape it belongs to), and a few more basic shapes.
// Each one is drawn at its natural size by g, then fitted into its box. ar is the natural width divided by the height.
import { TAU, rad, clamp, lerp, node, poly, roundPoly, arcNodes, ellipse, smooth, fit, scale, xf, move, spin, union, cut, overlap } from './geom.js';
import { PI, up, polar, s, closed, mirror, put, range, blob, curve, ribbon, bar, leafAt, jagged, some, crack, line, cutAll, addAll } from './draw.js';

export const P = (label, def, min, max, lo, hi) => s(label, min, max, def, '%', 1, lo, hi), N = (label, def, min, max, lo, hi) => s(label, min, max, def, '', 1, lo, hi), D = (label, def, min, max, lo, hi) => s(label, min, max, def, '°', 1, lo, hi);
export const deg = (d, r) => polar(rad(d), r), c01 = p => p / 100, near = v => Math.max(.001, v);
const arc = (r0, r1, a0, a1) => closed([...arcNodes(0, 0, r1, r1, a0, a1), ...arcNodes(0, 0, r0, r0, a1, a0)]); // a piece of a ring
export const ring = (r1, r0, x = 0, y = 0) => r0 > 0 ? [ellipse(x, y, r1), ellipse(x, y, r0)] : [ellipse(x, y, r1)];
export const box = (x0, y0, x1, y1, r = 0) => r ? roundPoly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r) : poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const kite = (len, wid, at = .3) => poly([[0, 0], [wid, -len * at], [0, -len], [-wid, -len * at]]);
export const behind = (r, front, gap) => { r = cut(r, front); return gap > 0 ? cut(r, line(front[0].n.map(n => [n[0], n[1]]), gap * 2, { loop: true })) : r; }; // leaves a thin gap around something in front

export const versions = SHAPES => {
  const old = (k, w, h, p) => SHAPES[k].f(w, h, { ...Object.fromEntries(Object.entries(SHAPES[k].p).map(([n, q]) => [n, q.def])), ...p });
  const facets = (out, at, mid, n, g, top) => { // a cut stone: out is its outline, at(i, r) finds a place on it, mid is the flat top
    let r = cutAll(out, range(n, i => [bar(at(i, mid), at(i - .5, 1.04), g), bar(at(i, mid), at(i + .5, 1.04), g)]).flat()); const t = top || [poly(range(n, i => at(i, mid)))];
    r = cut(r, line(t[0].n.map(q => [q[0], q[1]]), g, { loop: true })); return r;
  };
  const V = {
    // ---------- shield ----------
    shieldRound: { of: 'shield', name: 'Round shield', ar: 1, p: { boards: N('Boards', 5, 1, 12, 1, 30), rim: P('Rim', 13, 4, 35, 1, 80), boss: P('Middle knob', 26, 0, 60, 0, 130), rivets: N('Rivets', 12, 0, 30, 0, 60), gap: P('Line thickness', 40, 10, 100, 2, 300) },
      g(p) {
        const g = c01(p.gap) * .07, R = 1 - c01(p.rim), b = c01(p.boss); let r = [ellipse(0, 0, near(R - g))], k = [];
        for (let i = 1; i < p.boards; i++) { const x = lerp(-1, 1, i / p.boards); k.push([box(x * R - g / 2, -1.1, x * R + g / 2, 1.1)]); } r = cutAll(r, k); if (b) r = cut(r, [ellipse(0, 0, b + g)]).concat([ellipse(0, 0, b)], b > .12 ? [ellipse(0, 0, b * .55), ellipse(0, 0, near(b * .55 - g))] : []);
        return r.concat(cutAll(ring(1, R), range(p.rivets, i => [ellipse(...deg(360 * i / p.rivets - 90, (1 + R) / 2), (1 - R) * .24)])));
      } },
    shieldBroken: { of: 'shield', name: 'Broken shield', ar: .85, p: { damage: P('Damage', 50, 0, 100, 0, 220), cracks: N('Cracks', 3, 0, 8, 0, 24), border: P('Border', 45, 0, 100, 0, 250), point: P('Bottom point', 70, 0, 100, -300, 400) },
      g(p) {
        const o = old('shield', 1.7, 2, { point: p.point }), d = c01(p.damage), b = c01(p.border) * .22; let r = o; if (b) r = cut(r, xf(o, [1 - b, 0, 0, 1 - b * .85, 0, -b * .02])).concat(xf(o, [1 - b * 1.45, 0, 0, 1 - b * 1.25, 0, -b * .03]));
        const bite = (x, y, z, k) => [poly(range(9, i => { const a = TAU * i / 9, q = z * (i % 2 ? .62 : 1.1) * (.75 + some(k + i) * .5); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }))], k = [];
        if (d) k.push(bite(.82, -.78, .42 * d + .05, 3), bite(-.9, .02, .3 * d + .03, 21), bite(.62, .62, .24 * d, 40)); const S = [[.72, -.7, -.1, .1], [-.75, .05, -.05, .42], [.55, .5, .02, .05], [-.3, -1, -.22, -.3], [.1, 1, -.12, .5]];
        for (let i = 0; i < p.cracks; i++) { const c = S[i] || [...deg(i * 137, 1.1), ...deg(i * 137 + 40, .3)]; k.push([crack([c[0], c[1]], [c[2], c[3]], 6, .06, .045, .004, i * 9)]); }
        return k.reduce((a, q) => cut(a, q), r);
      } },
    // ---------- moon ----------
    moonCrater: { of: 'moon', name: 'Moon with craters', ar: 1, p: { phase: P('Moon phase', 100, 4, 100, 1, 100), count: N('Craters', 9, 0, 24, 0, 50), size: P('Crater size', 50, 10, 100, 2, 260), deep: P('Crater depth', 55, 10, 100, 5, 100) },
      g(p) {
        const k = []; for (let i = 0; i < p.count; i++) { const q = Math.sqrt((i + .6) / p.count) * .84, a = i * 137.5 + 20, z = (.08 + .2 * some(i * 3 + 2)) * c01(p.size) * 1.5 * (1 - q * .3), [x, y] = deg(a, q), e = 2.1 * z * c01(p.deep); k.push(p.deep >= 100 ? [ellipse(x, y, z)] : cut([ellipse(x, y, z)], [ellipse(x + e * .7, y + e * .7, z)])); }
        return cutAll(old('moon', 2, 2, { phase: p.phase }), k);
      } },
    moonFace: { of: 'moon', name: 'Moon face', ar: .88, p: { nose: P('Nose', 50, 0, 100, -100, 400), smile: P('Smile', 50, -100, 100, -300, 300), chin: P('Chin', 50, 0, 100, -100, 300), eye: P('Eye size', 60, 0, 130, 0, 250), wrap: P('Horns wrap around', 35, 0, 80, -60, 95) },
      g(p) {
        const a = rad(100 + p.wrap * .7), tx = Math.cos(a), ty = Math.sin(a), n = c01(p.nose), m = c01(p.smile) * .09, c = c01(p.chin), o = arcNodes(0, 0, 1, 1, -a, a).map(q => [q[0], q[1], 1]); o[0][2] = o[o.length - 1][2] = 0;
        let r = [blob([...o, [lerp(tx, .1, .55), .8, 1], [.02 - c * .14, .64, 1], [-.02 - c * .16, .53, 1], [.15, .43, 1], [.02, .35, 1], [.04, .29, 1], [.16, .245], [.02, .2, 1], [.02, .13, 1], [.13, .07, 1], [.02 - n * .2, .07, 1], [.02 - n * .42, 0, 1], [.06 - n * .16, -.14, 1], [.15, -.3, 1], [.08, -.42, 1], [.04, -.56, 1], [lerp(tx, .04, .5), -.8, 1]])];
        r = cut(r, [ribbon([[.1, .246], [.22, .25 - m * .3], [.33, .245 - m]], q => .024 * (1 - q * .7))]); const z = c01(p.eye) * 1.3; if (z) r = cut(r, xf([curve([0, 0], [.07, -.1, .18, -.1, .27, .0], [.18, .05, .08, .05, 0, 0])], [z, 0, 0, z, .23, -.17])).concat([ellipse(.23 + .1 * z, -.17 - .015 * z, .036 * z)]);
        return cut(r, [ribbon([[.18, -.33], [.32, -.4], [.5, -.34]], q => .026 * Math.sin(PI * (.15 + q * .8)))]);
      } },
    // ---------- vortex ----------
    vortexGalaxy: { of: 'vortex', name: 'Galaxy', ar: .92, p: { arms: N('Arms', 2, 1, 8, 1, 20), twist: D('Twist', 320, -540, 540, -1800, 1800), thick: P('Arm thickness', 55, 10, 100, 2, 250), core: P('Middle size', 22, 0, 60, 0, 150), stars: N('Stars', 16, 0, 40, 0, 120) },
      g(p) {
        const M = Math.max(10, Math.ceil(Math.abs(p.twist) / 26)), t = c01(p.thick) * .3 / Math.sqrt(p.arms / 2); let r = p.core ? [ellipse(0, 0, c01(p.core))] : [];
        r = addAll(r, range(p.arms, i => [ribbon(range(M + 1, j => { const q = j / M; return deg(360 * i / p.arms + p.twist * Math.pow(q, .8), lerp(.03, .98, q)); }), q => t * Math.pow(Math.sin(PI * clamp(q * .93 + .07, 0, 1)), .8) * lerp(.6, 1, q))]));
        return addAll(r, range(p.stars, i => { const q = .42 + .58 * some(i + 5), a = (i + .5) / p.arms * 360 / Math.max(1, p.stars / p.arms) * p.arms + p.twist * Math.pow(q, .8) + 360 / p.arms * (.42 + .2 * some(i + 50)), z = .016 + .03 * some(i * 5 + 1); return i % 4 ? [ellipse(...deg(a, q), z)] : [xf([poly(range(8, j => polar(up + j * PI / 4, j % 2 ? .3 : 1)))], [z * 2.2, 0, 0, z * 2.2, ...deg(a, q)])[0]]; }));
      } },
    vortexPortal: { of: 'vortex', name: 'Portal', ar: 1, p: { rings: N('Rings', 4, 1, 10, 1, 24), cuts: N('Pieces', 3, 1, 10, 1, 40), turn: D('Turn each ring', 40, -180, 180, -720, 720), thick: P('Thickness', 70, 10, 100, 3, 250), core: P('Middle size', 14, 0, 60, 0, 120) },
      g(p) {
        const r0 = .24, st = (1 - r0) / p.rings, r = p.core ? [ellipse(0, 0, c01(p.core))] : [], l = [];
        for (let i = 0; i < p.rings; i++) { const t = st * c01(p.thick) * .5, R = r0 + st * (i + .5), span = 360 / p.cuts * .92, M = Math.max(4, Math.ceil(span / 24)); for (let j = 0; j < p.cuts; j++) l.push([ribbon(range(M + 1, k => deg(360 * j / p.cuts + p.turn * i + span * k / M, R + st * .34 * (k / M - .5))), q => t * Math.pow(q, .7) * (q > .999 ? .35 : 1))]); }
        return addAll(r, l);
      } },
    // ---------- spiral ----------
    spiralSharp: { of: 'spiral', name: 'Sharp spiral', ar: 1, p: { sides: N('Corners', 4, 3, 10, 3, 24), turns: s('Turns', 1, 8, 3.5, '', .25, .5, 16), thick: P('Thickness', 50, 8, 92, 2, 160) },
      g(p) { const n = Math.max(2, Math.round(p.sides * p.turns)), st = 1 / p.turns * Math.cos(PI / p.sides); return line(range(n + 1, i => polar(TAU * i / p.sides + PI / p.sides + up, .04 + .96 * i / n)), st * c01(p.thick)); } },
    spiralTriple: { of: 'spiral', name: 'Triple spiral', ar: 1.04, p: { arms: N('Spirals', 3, 2, 8, 1, 16), turns: s('Turns', 1, 5, 2.25, '', .25, .25, 10), thick: P('Thickness', 50, 10, 95, 3, 200) },
      g(p) {
        const d = .5, room = Math.min(1, Math.sin(PI / Math.max(2, p.arms))) * .95, M = Math.ceil(p.turns * 11), t = d * room / (p.turns + .4) * .5 * c01(p.thick), one = ribbon(range(M + 1, i => { const q = i / M, e = clamp((q - .8) / .2, 0, 1), k = e * e * (3 - 2 * e), a = 90 - 360 * p.turns * (1 - q), R = d * lerp(room * q / .9, 1, k); return [Math.cos(rad(a)) * R, -d + Math.sin(rad(a)) * R]; }), q => t * Math.min(1, .35 + q));
        return addAll([ellipse(0, 0, t * 1.15)], range(p.arms, i => spin([one], 360 * i / p.arms)));
      } },
    // ---------- gear ----------
    gearSpokes: { of: 'gear', name: 'Gear with spokes', ar: 1, p: { teeth: N('Teeth', 12, 4, 32, 2, 90), depth: P('Tooth length', 18, 5, 50, -100, 150), spokes: N('Spokes', 5, 0, 12, 0, 40), rim: P('Rim', 22, 5, 60, 1, 100), thick: P('Spoke thickness', 45, 10, 100, 3, 300), hub: P('Middle size', 30, 0, 70, 0, 130), hole: P('Hole', 45, 0, 85, 0, 100) },
      g(p) {
        const R = 1 - c01(p.depth), q = Math.max(0, R * (1 - c01(p.rim))), t = c01(p.thick) * .2, b = c01(p.hub) * R; let r = old('gear', 2, 2, { teeth: p.teeth, depth: p.depth, hole: 0 }); if (q) r = cut(r, [ellipse(0, 0, q)]);
        r = addAll(r, range(p.spokes, i => [put(poly([[-t * .75, 0], [t * .75, 0], [t * .55, -q - .03], [-t * .55, -q - .03]]), 0, 0, 360 * i / p.spokes)])); if (b) r = union(r, [ellipse(0, 0, b)]); return b && p.hole ? cut(r, [ellipse(0, 0, b * c01(p.hole))]) : r;
      } },
    gearSaw: { of: 'gear', name: 'Saw blade', ar: 1, p: { teeth: N('Teeth', 14, 4, 40, 2, 100), depth: P('Tooth length', 24, 5, 60, -60, 150), hook: P('Hook', 45, 0, 100, -200, 400), holes: N('Small holes', 4, 0, 10, 0, 24), hole: P('Hole', 20, 0, 70, 0, 120) },
      g(p) {
        const n = p.teeth, st = 360 / n, q = 1 - c01(p.depth), h = c01(p.hook) * .55, k = []; for (let i = 0; i < n; i++) { const a = i * st - 90; if (!i) k.push(deg(a, 1)); k.push([...deg(a + st * h * .35, lerp(q, 1, .6)), ...deg(a + st * (h * .75 - .1), q), ...deg(a + st * (.22 + h * .3), q)], [...deg(a + st * (.5 + h * .2), q), ...deg(a + st * .8, lerp(q, 1, .62)), ...deg(a + st, 1)]); }
        return cutAll([curve(...k)], [...(p.hole ? [[ellipse(0, 0, c01(p.hole) * q)]] : []), ...range(p.holes, i => { const m = lerp(c01(p.hole), 1, .55) * q; return spin([ribbon(range(6, j => deg(-22 + 9 * j, m)), u => .042 * q * Math.sqrt(Math.max(.02, Math.sin(PI * u))))], 360 * i / p.holes); })]);
      } },
    // ---------- sun ----------
    sunPulsar: { of: 'sun', name: 'Pulsar', ar: .62, p: { core: P('Star size', 24, 5, 60, 2, 150), beam: P('Beam width', 40, 5, 100, 1, 350), long: P('Beam length', 100, 40, 160, 10, 400), rings: N('Field lines', 3, 0, 7, 0, 16), thick: P('Line thickness', 40, 10, 100, 3, 300), tilt: D('Tilt', 25, -90, 90, -360, 360) },
      g(p) {
        const R = c01(p.core), b = c01(p.beam) * .45, L = 1.3 * c01(p.long), t = c01(p.thick) * .09, g = .05, beam = [poly([[-R * .3, -R - g], [R * .3, -R - g], [R * .3 + b, -R - g - L], [0, -R - g - L - b * .5], [-R * .3 - b, -R - g - L]])], wide = [poly([[-R * .3 - g, 0], [R * .3 + g, 0], [R * .3 + b + g * 1.6, -R - L], [-R * .3 - b - g * 1.6, -R - L]])]; let l = [];
        for (let i = 0; i < p.rings; i++) { const x = (R + .12 + .62 * (i + 1) / Math.max(3, p.rings)) / 2, y = x * 1.22; l = l.concat(cut([ellipse(x, 0, x, y)], [ellipse(x - t * .2, 0, near(x - t * .8), near(y - t))])); }
        l = cutAll(l, [wide, scale(wide, 1, -1), [ellipse(0, 0, R + g)]]); return spin([ellipse(0, 0, R), ...beam, ...scale(beam, 1, -1), ...l, ...mirror(l)], p.tilt);
      } },
    sunFlares: { of: 'sun', name: 'Sun with flares', ar: 1, p: { flares: N('Flares', 11, 0, 30, 0, 80), len: P('Flare length', 50, 5, 100, -60, 300), width: P('Flare width', 55, 10, 100, 3, 400), curl: P('Curl', 55, -100, 100, -500, 500), loops: N('Fire loops', 0, 0, 8, 0, 24), spots: N('Dark spots', 3, 0, 10, 0, 30) },
      g(p) {
        const R = .58, L = [], n = Math.max(1, p.flares); for (let i = 0; i < p.flares; i++) { const a = 360 * (i + .25 * some(i + 3)) / n, l = c01(p.len) * ((i % 2 ? .45 : .8) + .4 * some(i * 7 + 2)), w = c01(p.width) * .2 * (.75 + .5 * some(i + 9)) / Math.max(1, n / 14), c = c01(p.curl) * 46 * (some(i + 31) > .14 ? 1 : -.7); L.push([ribbon([0, .22, .45, .7, 1].map(q => deg(a + c * q * q + 7 * Math.sin(q * 6 + i), R - .07 + (l + .07) * q)), q => w * Math.pow(1 - q, .8))]); }
        let r = addAll([ellipse(0, 0, R)], L); for (let i = 0; i < p.loops; i++) { const a = 360 * i / p.loops + 40, z = .15 + .07 * some(i + 60), [x, y] = deg(a, R + .03), o = [put(ellipse(0, 0, z * .85, z * 1.25), x, y, a + 90)]; r = union(r, cut(cut(o, [put(ellipse(0, 0, z * .6, z * .98), x, y, a + 90)]), [ellipse(0, 0, R * .98)])); }
        return cutAll(r, range(p.spots, i => [put(ellipse(0, 0, .085 - .012 * (i % 5), .05 - .006 * (i % 5)), ...(i < 4 ? [[.16, .2], [.3, .12], [.2, .05], [.31, .25]][i] : deg(i * 137, R * (.3 + .4 * some(i + 80)))), -18)]));
      } },
    // ---------- eye ----------
    eyeSeeing: { of: 'eye', name: 'All-seeing eye', ar: 1, p: { rays: N('Rays', 18, 0, 40, 0, 100), len: P('Ray length', 45, 5, 100, 1, 300), border: P('Border', 35, 10, 80, 2, 100), open: P('How open', 60, 10, 110, 1, 200), pupil: P('Pupil size', 55, 10, 95, 0, 200) },
      g(p) {
        const T = z => poly(range(3, i => deg(120 * i - 90, z))), b = c01(p.border) * .5, o = c01(p.open) * .3, c = .08; let r = [T(1)], k = .9 - b; if (k > 0) r = cut(r, [T(k)]);
        const lid = [curve([-.46, c], [-.22, c - o * 1.35, .22, c - o * 1.35, .46, c], [.22, c + o * 1.2, -.22, c + o * 1.2, -.46, c])], R = Math.min(o * .86, .26); r = union(r, cut(lid, [ellipse(0, c - o * .03, R)])); if (p.pupil) r = r.concat([ellipse(0, c - o * .03, R * c01(p.pupil))]);
        const n = p.rays, l = range(n, i => { const a = 360 * i / n - 90; return poly([deg(a - 110 / n, .2), deg(a + 110 / n, .2), deg(a + 45 / n, 1.12 + (i % 2 ? .6 : 1) * c01(p.len)), deg(a - 45 / n, 1.12 + (i % 2 ? .6 : 1) * c01(p.len))]); });
        return r.concat(cut(l, [T(1.17)]));
      } },
    eyeMonster: { of: 'eye', name: 'Monster eye', ar: 1, p: { iris: P('Iris size', 52, 20, 90, 5, 110), slit: P('Slit (cat eye)', 78, 0, 95, -100, 120), veins: N('Veins', 9, 0, 24, 0, 60), long: P('Vein length', 60, 10, 100, 0, 200), spikes: N('Spikes', 0, 0, 24, 0, 60), look: P('Look left or right', 0, -100, 100, -250, 250) },
      g(p) {
        const I = c01(p.iris), x = c01(p.look) * .34, q = I * .86, e = Math.max(.02, 1 - c01(p.slit)); let r = addAll([ellipse(0, 0, 1)], range(p.spikes, i => [put(poly([[-1.7 / p.spikes, .06], [1.7 / p.spikes, .06], [0, -.32]]), ...deg(360 * i / p.spikes - 90, 1), 360 * i / p.spikes)]));
        r = cutAll(r, range(p.veins, i => { const a = 360 * (i + .4 * some(i)) / p.veins + 12, z = (1 - I) * c01(p.long) * (.65 + .5 * some(i + 8)), [X, Y] = deg(a, 1.02), [U, W] = deg(a + 10 * (some(i + 4) - .5), 1 - z); return [crack([X, Y], [U, W], 5, .05, .042, .004, i * 7)]; }));
        r = cut(r, [ellipse(x, 0, I)]); return r.concat(cut([ellipse(x, 0, q)], [ellipse(x, 0, q * .82 * e, q * .9)]).reduce((a, c) => a.concat(c), []), [ellipse(x - q * .42 * Math.max(e, .55), -q * .45, q * .0001)]).filter(c => c.n.length > 1 && Math.abs(c.n[0][0] - c.n[1][0]) > .001);
      } },
    // ---------- skull ----------
    skullJaw: { of: 'skull', name: 'Skull with jaw', ar: .72, p: { eyes: P('Eye size', 90, 30, 130, 5, 190), angry: P('Angry eyes', 45, 0, 100, -300, 350), open: P('Open mouth', 35, 0, 100, -10, 400), teeth: N('Teeth', 6, 2, 12, 1, 26), fangs: P('Fangs', 40, 0, 100, 0, 500) },
      g(p) {
        const e = c01(p.eyes), n = c01(p.angry), o = .04 + c01(p.open) * .5, f = c01(p.fangs) * .24, T = p.teeth, W = .46;
        let r = [curve([0, -1.05], [.62, -1.05, 1, -.65, 1, -.12], [1, .16, .93, .28, .8, .4], [.7, .48, .6, .5, .52, .5], [.52, .62], [-.52, .62], [-.52, .5], [-.6, .5, -.7, .48, -.8, .4], [-.93, .28, -1, .16, -1, -.12], [-1, -.65, -.62, -1.05, 0, -1.05])];
        const E = xf([curve([.14, -.02 + n * .1], [.2, -.3 + n * .12, .48, -.4 - n * .16, .64, -.28 - n * .14], [.82, -.12, .74, .22, .5, .26], [.28, .3, .1, .2, .14, -.02 + n * .1])], [e, 0, 0, e, .45 - .45 * e, -.02 + .02 * e]);
        r = cut(cut(r, E), mirror(E)); r = cut(r, [poly([[0, .14], [.11, .38], [0, .33], [-.11, .38]])]); const w = 2 * W / T, tooth = (i, y, h, d) => roundPoly([[-W + w * i + .012, y], [-W + w * (i + 1) - .012, y], [-W + w * (i + 1) - .022, y + h * d], [-W + w * i + .022, y + h * d]], [0, 0, w * .3, w * .3]);
        const fang = (i, y, d) => { const x = -W + w * (i + .5); return poly([[x - w * .46, y], [x + w * .46, y], [x, y + d * (.17 + f)]]); }, up1 = range(T, i => f && T > 3 && (i === 1 || i === T - 2) ? fang(i, .655, 1) : tooth(i, .655, .15, 1));
        const jaw = [curve([-.97, .46], [-.95, .8, -.88, 1.08, -.66, 1.3], [-.5, 1.46, -.3, 1.5, 0, 1.5], [.3, 1.5, .5, 1.46, .66, 1.3], [.88, 1.08, .95, .8, .97, .46], [.94, .42, .84, .46, .76, .52], [.76, .7, .68, .86, .54, 1.06], [-.54, 1.06], [-.68, .86, -.76, .7, -.76, .52], [-.84, .46, -.94, .42, -.97, .46])], low = range(T, i => f && T > 3 && (i === 0 || i === T - 1) ? fang(i, 1.02, -1) : tooth(i, 1.02, .15, -1));
        return r.concat(up1, move(cut(jaw, r).concat(low), 0, o));
      } },
    skullBroken: { of: 'skull', name: 'Damaged skull', ar: .9, p: { eyes: P('Eye size', 85, 30, 130, 5, 200), angry: P('Angry eyes', 30, 0, 100, -300, 400), damage: P('Damage', 55, 0, 100, 0, 220), cracks: N('Cracks', 4, 0, 8, 0, 24), lost: N('Lost teeth', 2, 0, 6, 0, 6) },
      g(p) {
        const d = c01(p.damage), k = []; let r = move(old('skull', 2, 2.22, { eyes: p.eyes, angry: p.angry, teeth: 6 }), 0, .06);
        if (d) k.push([poly(range(11, i => { const a = TAU * i / 11, q = (.12 + .34 * d) * (i % 2 ? .7 : 1.15) * (.8 + some(i + 2) * .4); return [.66 + Math.cos(a) * q, -.84 + Math.sin(a) * q]; }))], [poly([[-1.1, .28], [-.86, .32], [-.8 + .12 * d, .46], [-.72, .5], [-.74, .7], [-1.1, .7]])]);
        const S = [[.5, -.72, .42, -.3], [.42, -.66, -.12, -.5], [-.5, -1.1, -.42, -.36], [-1.02, -.1, -.62, .02], [0, .4, .1, .75], [1.02, .05, .74, .16]]; for (let i = 0; i < p.cracks; i++) { const c = S[i] || [...deg(i * 137, 1.05), ...deg(i * 137 + 30, .5)]; k.push([crack([c[0], c[1]], [c[2], c[3]], 6, .05, .04, .006, i * 11 + 4)]); }
        [2, 4, 0, 5, 1, 3].slice(0, p.lost).forEach(i => { const x = lerp(-.5, .5, (i + .5) / 6); k.push([box(x - .083, .9, x + .083, 1.4)]); }); return k.reduce((a, q) => cut(a, q), r);
      } },
    // ---------- wing ----------
    wingBat: { of: 'wing', name: 'Bat wing', ar: 1.67, p: { fingers: N('Fingers', 4, 2, 9, 1, 24), spread: D('Spread', 115, 50, 170, 10, 340), dip: P('Torn edge depth', 50, 0, 100, -150, 250), bones: P('Bones', 45, 0, 100, 0, 350), claw: P('Claw', 50, 0, 100, 0, 400) },
      g(p) {
        const n = p.fingers, W = [0, 0], tip = i => { const q = n > 1 ? i / (n - 1) : .5; return deg(-12 + p.spread * q, 1.75 - .62 * q); }, S = [-.95, 1.12], d = c01(p.dip) * .62, b = c01(p.bones) * .045, k = [S, [-.95, .55, -.5, .1, 0, -.05], [...deg(-30, .6), ...deg(-22, 1.2), ...tip(0)]]; let a = tip(0);
        const dip = (a, e) => { const m = [(a[0] + e[0]) / 2 * (1 - d * .75), (a[1] + e[1]) / 2 * (1 - d * .75)]; return [...[0, 1].map(j => lerp(a[j], m[j], .75)), ...[0, 1].map(j => lerp(e[j], m[j], .75)), ...e]; }; for (let i = 1; i < n; i++) { k.push(dip(a, tip(i))); a = tip(i); }
        const m = [lerp(a[0], S[0], .5), lerp(a[1], S[1], .5) - d * .5]; k.push([lerp(a[0], m[0], .7), lerp(a[1], m[1], .7), lerp(S[0], m[0], .7), lerp(S[1], m[1], .7), ...S]); let r = [curve(...k)];
        if (b) r = cutAll(r, range(n - 1, i => [jagged([deg(4, .09), [lerp(0, tip(i + 1)[0], .55) + .03, lerp(0, tip(i + 1)[1], .55) - .03], tip(i + 1).map(v => v * .97)], q => b * (1.2 - q * .9))])); if (p.claw) { const c = c01(p.claw); r = union(r, [curve([-.16, .02], [-.14, -.16, -.1, -.3 * c - .1, .06 + .16 * c, -.1 - .5 * c], [.04, -.2 * c - .1, .1, -.1, .18, -.02], [.1, .1, -.06, .12, -.16, .02])]); } return r;
      } },
    wingMetal: { of: 'wing', name: 'Machine wing', ar: 1, p: { blades: N('Blades', 6, 2, 14, 1, 36), spread: D('Spread', 62, 20, 160, -180, 360), width: P('Blade width', 70, 25, 130, 5, 400), cut: P('Sharp tips', 60, 0, 100, -100, 250), bolt: P('Bolt size', 55, 0, 100, 0, 250) },
      g(p) {
        const n = p.blades, w = c01(p.width) * .24, c = c01(p.cut) * .5, B = c01(p.bolt) * .3; let r = []; const blade = (i, e) => { const q = n > 1 ? i / (n - 1) : 0, l = lerp(2.05, .85, Math.pow(q, .85)); return put(poly([[.1, -w * .5 - e], [l * .45, -w - e], [l + e, -w * .8 - e], [l - c * w * 2.4 + e * 1.4, w * .75 + e], [l * .4, w * .8 + e], [.1, w * .4 + e]]), 0, q * .4, -24 + p.spread * q); };
        for (let i = n - 1; i >= 0; i--) r = cut(r, [blade(i, .032)]).concat([blade(i, 0)]); if (B) r = cut(r, [ellipse(.05, .2, B + .05)]).concat(cut([ellipse(.05, .2, B)], [poly(range(6, i => { const a = deg(60 * i, B * .5); return [a[0] + .05, a[1] + .2]; }))])); return r;
      } },
    // ---------- horns ----------
    hornsRam: { of: 'horns', name: 'Ram horns', ar: 2.47, p: { curl: D('Curl', 400, 120, 600, 20, 1400), thick: P('Thickness', 62, 15, 100, 4, 250), ridges: N('Ridges', 9, 0, 20, 0, 50), gap: P('Space between', 22, 0, 100, -100, 400) },
      g(p) {
        const M = Math.max(10, Math.ceil(p.curl / 20)), t = c01(p.thick) * .34, at = q => { const a = deg(205 + p.curl * q, .78 * Math.pow(1 - q * .86, 1.1)); return [a[0] + .84 + c01(p.gap) * .6, a[1]]; }, hw = q => t * Math.pow(1 - q * .96, .85); let r = [ribbon(range(M + 1, i => at(i / M)), hw)];
        r = cutAll(r, range(p.ridges, i => { const q = (i + 1) / (p.ridges + 1.6) * .8, a = at(q - .01), b = at(q + .01), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, m = at(q), w = hw(q) * 1.1, e = at(q + .022); return [ribbon([[m[0] - nx * w, m[1] - ny * w], [e[0] - nx * w * .1, e[1] - ny * w * .1], [m[0] + nx * w * .55, m[1] + ny * w * .55]], u => .021 * (1 - u * .85))]; }));
        return r.concat(mirror(r));
      } },
    hornsAntler: { of: 'horns', name: 'Antlers', ar: .98, p: { tines: N('Points', 4, 0, 10, 0, 24), long: P('Point length', 60, 10, 100, -50, 300), spread: P('Spread', 55, 0, 100, -100, 350), thick: P('Thickness', 50, 15, 100, 3, 300), gap: P('Space between', 25, 0, 100, -60, 400) },
      g(p) {
        const x0 = .08 + c01(p.gap) * .35, w = c01(p.spread), t = c01(p.thick) * .15, at = q => [x0 + (Math.sin(q * 2.3) * 1.0 + .12 * q) * w + .05 * q, .95 - 1.95 * Math.pow(q, 1.15)], hw = q => t * Math.pow(1 - q, .62) + .004; let r = [ribbon(range(9, i => at(i / 8)), hw)];
        const L = []; for (let i = 0; i < p.tines; i++) { const q = .12 + .68 * (i + .3) / Math.max(1, p.tines), [x, y] = at(q), l = c01(p.long) * (1.05 - q * .55), side = i % 2 ? 1 : -1, a = side < 0 ? -105 - 8 * (1 - q) : -28 - 10 * q; let px = x, py = y, b = a; const pts = [[x, y]]; for (let j = 0; j < 4; j++) { px += Math.cos(rad(b)) * l / 4; py += Math.sin(rad(b)) * l / 4; b += side < 0 ? 12 : -18; pts.push([px, py]); } L.push([ribbon(pts, u => hw(q) * .78 * Math.pow(1 - u, .7))]); }
        r = addAll(r, L); r = union(r, [ellipse(x0 + .01, .95, t * 1.45, t * .7)]); return union(r, mirror(r));
      } },
    // ---------- crown ----------
    crownRoyal: { of: 'crown', name: 'Royal crown', ar: 1.09, p: { puff: P('Puffiness', 55, 0, 100, -150, 300), thick: P('Arch thickness', 50, 15, 100, 3, 250), arches: N('Arches', 4, 2, 8, 2, 16), jewels: N('Jewels', 5, 0, 11, 0, 30), cross: P('Cross', 60, 0, 100, 0, 300) },
      g(p) {
        const t = c01(p.thick) * .22, k = .75 + c01(p.puff) * .5, n = p.arches, L = [], pearls = []; for (let i = 0; i < n; i++) { const x = lerp(-1, 1, i / (n - 1)), pts = [[x * .82, .62], [x * k * 1.02, .1], [x * k * .86, -.38], [x * .34, -.66], [0, -.56]]; L.push(line(pts, t, { soft: true, cap: 'butt' })); if (Math.abs(x) > .01) pearls.push([ellipse(x * k * 1.04, -.02, t * .72)], [ellipse(x * k * .78, -.46, t * .6)]); }
        let r = L.reduce((a, b) => union(a, b)); r = addAll(r, pearls); r = union(r, [closed([...arcNodes(0, .5, .88, .12, PI, 0).map(q => [q[0], q[1] + .06, q[2], q[3] + .06, q[4], q[5] + .06]), ...arcNodes(0, .9, .88, .12, 0, PI)])]);
        r = cutAll(r, range(p.jewels, i => { const x = p.jewels > 1 ? lerp(-.7, .7, i / (p.jewels - 1)) : 0, y = .8 + .115 * Math.sqrt(1 - x * x), z = Math.min(.085, .62 / p.jewels); return i % 2 ? [ellipse(x, y, z * .75)] : [poly([[x, y - z * 1.15], [x + z, y], [x, y + z * 1.15], [x - z, y]])]; }));
        r = union(r, [ellipse(0, -.68, .15)]); const c = c01(p.cross) * .42; if (c) r = union(r, [poly([[-.3, -1], [-.14, -.6], [-.5, -.72], [-.5, -.28], [-.14, -.4], [-.2, .1], [.2, .1], [.14, -.4], [.5, -.28], [.5, -.72], [.14, -.6], [.3, -1]].map(([x, y]) => [x * c, y * c - .82]))]); return r;
      } },
    crownDark: { of: 'crown', name: 'Dark crown', ar: .97, p: { spikes: N('Spikes', 7, 2, 15, 1, 40), depth: P('Spike length', 65, 10, 100, -50, 350), barbs: P('Thorns', 50, 0, 100, -100, 300), flare: P('Flare', 35, -40, 100, -300, 300), eyes: N('Slits', 4, 0, 10, 0, 24) },
      g(p) {
        const n = p.spikes, W = 1.7 / n, b = c01(p.barbs) * W * .55, f = c01(p.flare), L = []; for (let i = 0; i < n; i++) { const u = n > 1 ? lerp(-1, 1, i / (n - 1)) : 0, x = u * .8, h = (.35 + 1.35 * c01(p.depth)) * ((i % 2) === (Math.floor(n / 2) % 2) ? 1 : .62) * (1 - Math.abs(u) * .22), lean = u * f * h * .75, at = q => x + lean * q * q, w = W * .62; L.push([poly([[at(0) - w, .2], [at(.35) - w * .5, -h * .35], [at(.42) - w * .5 - b, -h * .56], [at(.5) - w * .38, -h * .5], [at(1), -h], [at(.6) + w * .3, -h * .6], [at(.66) + w * .3 + b * .8, -h * .78], [at(.45) + w * .46, -h * .38], [at(0) + w, .2]])]); }
        let r = addAll([curve([-.98, .08], [-.5, .2, .5, .2, .98, .08], [.9, .55], [.45, .7, .2, .68, 0, .8], [-.2, .68, -.45, .7, -.9, .55])], L);
        return cutAll(r, range(p.eyes, i => { const x = p.eyes > 1 ? lerp(-.66, .66, i / (p.eyes - 1)) : 0, z = Math.min(.1, .5 / p.eyes); return [put(curve([-z, 0], [-z * .3, -z * .6, z * .3, -z * .6, z, 0], [z * .3, z * .5, -z * .3, z * .5, -z, 0]), x, .4, x * -14 + (x < 0 ? 16 : x > 0 ? -16 : 0))]; }));
      } },
    // ---------- flame ----------
    flameTorch: { of: 'flame', name: 'Torch', ar: .33, p: { fire: P('Flame size', 100, 40, 160, 10, 350), sway: P('Sway', 25, -100, 100, -500, 500), core: P('Inner flame', 45, 0, 90, 0, 190), long: P('Handle length', 60, 10, 100, 0, 300), bands: N('Wraps', 4, 0, 10, 0, 30) },
      g(p) {
        const z = c01(p.fire), L = .3 + 1.9 * c01(p.long); let hd = [poly([[-.15, .24], [.15, .24], [.085, L], [-.085, L]])]; hd = cutAll(hd, range(p.bands, i => { const y = lerp(.4, L - .12, (i + .5) / p.bands); return [bar([-.3, y + .07], [.3, y - .07], .035)]; }));
        const r = hd.concat([roundPoly([[-.36, -.02], [.36, -.02], [.24, .19], [-.24, .19]], .04), ellipse(0, L + .07, .12, .07)]); return r.concat(move(old('flame', .95 * z, 1.25 * z, { sway: p.sway, core: p.core }), 0, -.07 - .625 * z));
      } },
    flameBall: { of: 'flame', name: 'Fireball', ar: 1, p: { tail: P('Tail length', 65, 10, 100, -40, 350), tongues: N('Flames', 5, 1, 12, 1, 30), wild: P('Wildness', 50, 0, 100, -200, 400), core: P('Middle size', 60, 0, 90, 0, 115), turn: D('Direction', 45, -180, 180, -720, 720) },
      g(p) {
        const n = p.tongues, L = [], k = c01(p.wild); for (let i = 0; i < n; i++) { const u = n > 1 ? lerp(-1, 1, i / (n - 1)) : 0, l = c01(p.tail) * 2.5 * (1 - Math.abs(u) * .5) * (.75 + .4 * some(i + 12)), w = (.4 / Math.sqrt(n) + .06) * (1.15 - Math.abs(u) * .25); L.push([ribbon([0, .2, .42, .66, 1].map(q => [u * (.3 + .4 * q) + Math.sin(q * 5 + i * 2.1) * .2 * k * q, -q * l - .02]), q => w * Math.pow(1 - q, .75) * Math.min(1, .35 + q * 4))]); }
        let r = addAll([ellipse(0, 0, .6)], L); const c = c01(p.core) * .6; if (c) r = cut(r, [curve([0, c], [-c * .56, c, -c, c * .56, -c, 0], [-c, -c * .7, -c * .2, -c * .9, c * .1, -c * 1.9], [c * .2, -c * 1.1, c, -c * .8, c, 0], [c, c * .56, c * .56, c, 0, c])]).concat([ellipse(0, c * .12, c * .62)]); return spin(r, p.turn);
      } },
    // ---------- sword ----------
    swordSaber: { of: 'sword', name: 'Curved sword', ar: .29, p: { blade: P('Blade width', 45, 10, 100, 2, 400), curve: P('Blade curve', 45, -100, 100, -300, 300), guard: P('Guard width', 55, 15, 100, 2, 350), grip: P('Grip length', 24, 10, 45, 3, 90), notch: N('Notches', 0, 0, 8, 0, 20) },
      g(p) {
        const b = .07 + .26 * c01(p.blade), k = c01(p.curve) * .9, G = 4 * c01(p.grip), L = 3.2, at = q => [k * q * q * .9 - k * .1 * q, -L * q], E = range(9, i => i / 8), off = q => { const a = at(Math.max(0, q - .01)), c = at(Math.min(1, q + .01)), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; };
        const back = E.map((q, i) => { const a = at(q), o = off(q); return [a[0] - o[0] * b * .5 * (1 - q), a[1] - o[1] * b * .5 * (1 - q), i && i < 8 ? 1 : 0]; }), edge = E.slice(0, 8).map((q, i) => { const a = at(q), o = off(q), w = b * (.75 + .75 * Math.sin(PI * Math.min(1, q * .78 + .05))) * (q > .84 ? .78 : 1); return [a[0] + o[0] * w, a[1] + o[1] * w, i ? 1 : 0]; });
        let r = [blob([...back, ...edge.reverse()])]; r = cutAll(r, range(p.notch, i => { const q = .25 + .5 * (i + .5) / p.notch, a = at(q), o = off(q); return [ellipse(a[0] + o[0] * b * 1.55, a[1] + o[1] * b * 1.55, b * .42)]; }));
        const g = .25 + c01(p.guard) * .7; return addAll(r, [[curve([-g, .1], [-g * .5, -.06, g * .5, -.02, g * .8, -.2], [g * 1.02, -.18, g * 1.02, .02, g * .8, .06], [g * .4, .2, -g * .5, .2, -g * .95, .3], [-g * 1.15, .26, -g * 1.15, .12, -g, .1])], [blob([[-.1, .1], [-.11, .1 + G * .5, 1], [-.04, .14 + G], [.18, .1 + G], [.1, .1 + G * .5, 1], [.1, .1]])], [put(ellipse(0, 0, .2, .13), .07, .17 + G, -12)]]);
      } },
    swordBroken: { of: 'sword', name: 'Broken sword', ar: 0.39, p: { blade: P('Blade width', 55, 10, 100, 2, 500), guard: P('Guard width', 70, 20, 100, 5, 400), at: P('Where it broke', 48, 10, 85, 0, 100), apart: P('Space between', 45, 0, 100, -100, 500), bits: N('Little pieces', 5, 0, 12, 0, 40) },
      g(p) {
        const r = old('sword', .8, 2.2, { blade: p.blade, guard: p.guard, groove: 0 }), y = -1.1 + 1.5 * c01(p.at), d = c01(p.apart) * .4, z = [[-1, .03], [-.12, .06], [-.06, -.05], [-.01, .07], [.05, -.08], [.11, .02], [1, -.04]].map(v => [v[0], v[1] + y]), top = [poly([...z, [1, -3], [-1, -3]])], T = overlap(r, top);
        return cut(r, top).concat(move(xf(T, [Math.cos(d), Math.sin(d), -Math.sin(d), Math.cos(d), 0, 0]), -Math.sin(d) * -y + d * .12 - .0, -d * .42 + y * (1 - Math.cos(d))), range(p.bits, i => put(poly([[0, -.06], [.05, .03], [-.04, .04]].map(v => v.map(q => q * (.6 + some(i + 3))))), (some(i + 20) - .5) * .5 + (i % 2 ? .34 : -.34), y - d * .35 + (some(i + 40) - .5) * .45, some(i) * 360)));
      } },
    // ---------- axe ----------
    axeViking: { of: 'axe', name: 'Viking axe', ar: .39, p: { size: P('Blade size', 70, 30, 100, 5, 300), beard: P('Beard', 60, 0, 100, -80, 300), hook: P('Blade curve', 50, 0, 100, -300, 500), wraps: N('Wraps', 4, 0, 10, 0, 30), bend: P('Handle bend', 25, -100, 100, -400, 400) },
      g(p) {
        const z = c01(p.size), x = .3 + .85 * z, k = c01(p.hook) * .4, b = c01(p.beard) * .95, m = c01(p.bend) * .3; let h = [ribbon([[0, -1], [m * .2, -.4], [m, .5], [m * .8, 1.3], [-m * .3, 2.1]], q => .085 + .035 * q)];
        h = cutAll(h, range(p.wraps, i => { const y = 1.25 + .7 * (i + .5) / p.wraps, q = lerp(m * .85, -m * .1, (y - 1.2) / .8); return [bar([q - .3, y + .06], [q + .3, y - .06], .035)]; }));
        return union(h, [curve([-.17, -.82], [.1, -.84, .35, -.86, x, -1.12 - z * .12], [x + k, -.7, x + k, b * .4 - .2, x - .06, -.1 + b], [x - .25, .1 + b * .35, .4, -.28, .16, -.32], [-.17, -.34], [-.3, -.45, -.3, -.7, -.17, -.82])]);
      } },
    axeHalberd: { of: 'axe', name: 'Halberd', ar: .36, p: { spear: P('Spear length', 55, 0, 100, 0, 350), size: P('Blade size', 65, 25, 100, 5, 300), hook: P('Back hook', 60, 0, 100, -60, 400), pole: P('Pole length', 60, 20, 100, 0, 300), hole: P('Blade holes', 50, 0, 100, 0, 200) },
      g(p) {
        const z = c01(p.size), L = .9 + 2.3 * c01(p.pole), H = c01(p.hook) * .75, S = c01(p.spear) * 1.5; let a = [curve([0, -.28], [.2, -.2, .35, -.42 * z, .2 + .6 * z, -.72 * z], [.35 + .78 * z, -.3 * z, .35 + .78 * z, .3 * z, .2 + .6 * z, .72 * z], [.35, .42 * z, .2, .2, 0, .28])]; if (p.hole) a = cut(a, [ellipse(.3 + .18 * z, -.2 * z, .085 * z * c01(p.hole) * 2), ellipse(.3 + .18 * z, .2 * z, .085 * z * c01(p.hole) * 2)]);
        let r = union([poly([[-.085, -.5], [.085, -.5], [.085, L], [0, L + .16], [-.085, L]])], a); if (H) r = union(r, [curve([0, -.22], [-H * .6, -.2, -H * .9, -.05, -H - .15, .3], [-H * .7, .12, -H * .3, .16, 0, .24])]); if (S) r = union(r, [poly([[-.1, -.4], [-.07, -.62], [-.19, -.62 - S * .3], [0, -.6 - S], [.19, -.62 - S * .3], [.07, -.62], [.1, -.4]])]);
        return union(r, [box(-.14, .3, .14, .4), box(-.14, -.46, .14, -.36)]);
      } },
    // ---------- banner ----------
    bannerHang: { of: 'banner', name: 'Hanging banner', ar: .92, p: { tails: N('Points', 2, 1, 7, 1, 24), long: P('Point length', 45, 0, 100, -100, 300), border: P('Border', 40, 0, 100, 0, 300), torn: P('Torn edge', 0, 0, 100, 0, 250), pole: P('Pole width', 50, 10, 100, 3, 300) },
      g(p) {
        const n = p.tails, d = c01(p.long) * .8, y = 1.2, b = c01(p.border) * .13, k = c01(p.torn) * .26, w = .78, e = [[w, y]]; for (let i = 0; i < n; i++) { const a = lerp(w, -w, i / n), c = lerp(w, -w, (i + 1) / n), m = (a + c) / 2; if (n === 2) e.push(...(i ? [[-w, y + d]] : [[w, y + d], [0, y]])); else e.push([m, y + d], [c, y]); }
        let edge = e.filter((q, i) => !i || q[0] !== e[i - 1][0] || q[1] !== e[i - 1][1]); if (k) { const o = []; edge.forEach((q, i) => { o.push(q); const t = edge[i + 1]; if (t) for (let j = 1; j < 6; j++) o.push([lerp(q[0], t[0], j / 6), lerp(q[1], t[1], j / 6) - (j % 2 ? k * (.5 + some(i * 7 + j)) : 0)]); }); edge = o; }
        const body = (z, up0) => poly([[-w * z, -.72 + up0], [w * z, -.72 + up0], ...edge.map(q => [q[0] * z, q[1] - (1 - z) * 1.1])]); let r = [body(1, 0)]; if (b) r = cut(r, [body(1 - b * 1.3, b)]).concat([body(1 - b * 2.2, b * 1.75)]);
        const t = .04 + .09 * c01(p.pole); r = r.concat([box(-.98, -.86 - t, .98, -.86 + t, t)].flatMap(q => union([q], [ellipse(-1.04, -.86, t * 1.7)], [ellipse(1.04, -.86, t * 1.7)]))); return union(r, [box(-.64, -.95, -.44, -.7), box(-.1, -.95, .1, -.7), box(.44, -.95, .64, -.7)]);
      } },
    bannerFlag: { of: 'banner', name: 'Waving flag', ar: 1.05, p: { wave: P('Wave', 45, -100, 100, -400, 400), waves: s('How many waves', .5, 4, 1.25, '', .25, 0, 10), notch: P('Tail notch', 45, 0, 100, -150, 250), stripe: N('Stripes', 0, 0, 5, 0, 14), pole: P('Pole length', 70, 0, 100, 0, 300) },
      g(p) {
        const M = Math.max(6, Math.ceil(p.waves * 6)), a = c01(p.wave) * .2, y = q => Math.sin(q * TAU * p.waves) * a * (.35 + .65 * q), X = q => -.82 + 1.85 * q, H = .58, pt = (q, v, sm) => [X(q), y(q) + v, sm], n = c01(p.notch) * .4, top = range(M + 1, i => pt(i / M, -H, i && i < M ? 1 : 0)), bot = range(M + 1, i => pt(i / M, H, i && i < M ? 1 : 0)).reverse();
        let r = [blob([...top, [X(1 - n), y(1 - n), 0], ...bot])]; r = cutAll(r, range(p.stripe, i => { const v = lerp(-H, H, (i + 1) / (p.stripe + 1)); return [ribbon(range(M + 1, j => [X(lerp(-.1, 1.1, j / M)), y(lerp(-.1, 1.1, j / M)) + v]), () => .035)]; }));
        const L = -.5 + 2 * c01(p.pole); return r.concat(union([box(-1, -.74, -.88, Math.max(.2, L + .1), .03)], [ellipse(-.94, -.82, .12)]));
      } },
    // ---------- laurel ----------
    laurelWheat: { of: 'laurel', name: 'Wheat wreath', ar: 1.19, p: { leaves: N('Grains', 9, 3, 18, 1, 34), size: P('Grain size', 90, 30, 160, 5, 450), open: D('Top opening', 80, 10, 180, 0, 340), hair: P('Whiskers', 55, 0, 100, 0, 350) },
      g(p) {
        const n = p.leaves, R = .76, a0 = 96, a1 = -90 + p.open / 2, L = [], stem = closed([...arcNodes(0, 0, R + .016, R + .016, rad(a1), rad(a0 + 8)), ...arcNodes(0, 0, R - .016, R - .016, rad(a0 + 8), rad(a1))]);
        for (let i = 0; i < n; i++) { const a = lerp(a0 - 34, a1, (i + .4) / n), l = (1.9 / n + .07) * c01(p.size) * lerp(1, .8, i / n); for (const k of [-1, 1]) { L.push([put(curve([0, 0], [l * .34, -l * .2, l * .3, -l * .75, 0, -l], [-l * .3, -l * .75, -l * .34, -l * .2, 0, 0]), ...deg(a, R + k * .018), a - 0 + k * 24)]); if (p.hair) L.push([put(poly([[-.008, 0], [.008, 0], [0, -l * .5 - c01(p.hair) * .4]]), ...deg(a, R + k * .03), a + k * 20)]); } }
        L.push([put(leafAt(.3 * c01(p.size), .07 * c01(p.size)), ...deg(a0 - 14, R), a0 - 40)], [put(curve([0, 0], [.04, -.05, .04, -.13, 0, -.17], [-.04, -.13, -.04, -.05, 0, 0]), ...deg(a1, R), a1)]); const r = addAll([stem], L); return union(r, mirror(r));
      } },
    laurelThorn: { of: 'laurel', name: 'Thorn wreath', ar: 1, p: { vines: N('Vines', 3, 1, 5, 1, 10), waves: N('Twists', 5, 2, 12, 1, 24), thick: P('Vine thickness', 45, 10, 100, 2, 250), thorns: N('Thorns', 22, 0, 50, 0, 120), long: P('Thorn length', 50, 10, 100, -100, 350) },
      g(p) {
        const t = c01(p.thick) * .13, v = p.vines, at = (j, a) => .76 + .1 * Math.sin(rad(a) * p.waves + TAU * j / v) * (v > 1 || p.waves ? 1 : 0); let r = []; for (let j = 0; j < v; j++) { const M = Math.max(14, p.waves * 6), side = k => smooth(range(M, i => { const a = 360 * i / M; return deg(a, Math.max(.02, at(j, a) + k * t / 2)); }), true, 1); r = union(r, [side(1), side(-1)]); }
        return addAll(r, range(p.thorns, i => { const a = 360 * i / p.thorns + 9 * some(i), j = i % v, o = i % 3 ? 1 : -1, l = c01(p.long) * .3 * (.7 + .6 * some(i + 5)); return [put(curve([-t * .75, .01], [-t * .2, -l * .4, t * .1, -l * .8, t * .9, -l], [t * .6, -l * .6, t * .5, -l * .3, t * .75, .01]), ...deg(a, at(j, a) + o * t * .3), a + (o > 0 ? 90 : -90))]; }));
      } },
    // ---------- claws ----------
    clawsTorn: { of: 'claws', name: 'Torn claw marks', ar: .95, p: { count: N('How many', 3, 1, 7, 1, 20), rough: P('Torn edge', 55, 0, 100, -100, 350), thick: P('Thickness', 60, 10, 100, 3, 350), lean: D('Lean', 18, -60, 60, -180, 180), bits: N('Little pieces', 6, 0, 20, 0, 60) },
      g(p) {
        const r = range(p.count, i => { const t = p.count > 1 ? i / (p.count - 1) - .5 : 0, L = 1 - Math.abs(t) * .5, x = t * p.count * .44, M = 13, w = .16 * c01(p.thick), k = c01(p.rough), A = [], B = []; for (let j = 0; j <= M; j++) { const q = j / M, h = w * Math.sin(PI * Math.pow(q, .7)), c = x + .12 * (1 - (q * 2 - 1) ** 2), y = (q * 2 - 1) * L; A.push([c + h * (1 + k * (some(i * 31 + j) - .25) * 1.5), y + k * .05 * some(j + i)]); if (j && j < M) B.unshift([c - h * (1 + k * (some(i * 17 + j + 50) - .25) * 1.5), y]); } return poly(A.concat(B)); });
        return spin(r.concat(range(p.bits, i => put(poly([[0, -.06], [.035, .02], [-.03, .04]].map(v => v.map(q => q * (.6 + some(i + 70))))), (some(i + 8) - .5) * (p.count * .44 + .5), (some(i + 88) - .5) * 1.9, some(i) * 360))).reduce((a, c) => a.length ? union(a, [c]) : [c], []), p.lean);
      } },
    clawsCross: { of: 'claws', name: 'Crossed slashes', ar: .93, p: { count: N('Slashes each way', 2, 1, 5, 1, 14), angle: D('Angle', 42, 10, 80, -180, 180), curve: P('Curve', 25, -100, 100, -500, 500), thick: P('Thickness', 50, 10, 100, 2, 350), space: P('Space between', 45, 10, 100, -100, 300) },
      g(p) {
        const one = range(p.count, i => { const x = (i - (p.count - 1) / 2) * c01(p.space) * .7, L = 1 - Math.abs(i - (p.count - 1) / 2) * .12; return ribbon(range(7, j => { const q = j / 3 - 1; return [x + c01(p.curve) * .4 * (1 - q * q), q * L]; }), q => .22 * c01(p.thick) * Math.sin(PI * Math.pow(q, .7)) * .7); }); let r = one.reduce((a, c) => union(a, [c]), []); r = spin(r, p.angle); return union(r, mirror(r));
      } },
    // ---------- snowflake ----------
    snowCrystal: { of: 'snow', name: 'Ice crystal', ar: .87, p: { arms: N('Arms', 6, 3, 10, 2, 24), plate: P('Middle size', 42, 10, 80, 0, 120), tips: P('Tip size', 55, 10, 100, 0, 350), thick: P('Thickness', 45, 15, 100, 3, 300), twigs: N('Twigs', 1, 0, 4, 0, 10) },
      g(p) {
        const n = p.arms, t = c01(p.thick) * .15, z = c01(p.tips) * .3, m = c01(p.plate) * .62, L = [poly([[-t / 2, -m * .5], [-t / 2, -1 + z], [t / 2, -1 + z], [t / 2, -m * .5]])], hx = r => poly(range(n, i => deg(360 * i / n - 90, r))); let a = union(L, [poly([[0, -1], [z * .62, -1 + z * .8], [0, -1 + z * 2], [-z * .62, -1 + z * .8]])]);
        for (let i = 0; i < p.twigs; i++) { const y = -lerp(m, 1 - z * 1.5, (i + .7) / (p.twigs + .4)), l = .26 * (1 - i / p.twigs * .4); a = union(a, [bar([0, y], [l * .85, y - l * .55], t * .9)], [bar([0, y], [-l * .85, y - l * .55], t * .9)]); }
        if (z > .1) a = cut(a, [poly([[0, -1 + z * .42], [z * .25, -1 + z * .86], [0, -1 + z * 1.35], [-z * .25, -1 + z * .86]])]); let r = []; for (let i = 0; i < n; i++) r = union(r, spin(a, 360 * i / n)); if (m) { r = union(r, [hx(m)]); r = cut(r, [hx(near(m - t))]); const q = m - t * 1.8; if (q > .05) r = r.concat(cut([hx(q)], range(n, i => bar([0, 0], deg(360 * i / n - 90, 1), t * .35)).reduce((x, c) => union(x, [c]), []))); } return r;
      } },
    snowStar: { of: 'snow', name: 'Ice star', ar: .87, p: { arms: N('Big spikes', 6, 3, 12, 2, 30), wide: P('Spike width', 45, 10, 100, 2, 350), small: P('Small spikes', 58, 0, 100, 0, 220), line: P('Line thickness', 35, 0, 100, 0, 350), wild: P('Different lengths', 0, 0, 100, -200, 250) },
      g(p) {
        const n = p.arms, w = c01(p.wide) * .34, g = c01(p.line) * .05, q = .28, l = i => 1 - c01(p.wild) * .7 * some(i + 2), one = (L, w) => kite(L, w, q / Math.max(.1, L)); let r = []; if (p.small) r = addAll(r, range(n, i => [put(one(c01(p.small), w * .8), 0, 0, 360 * (i + .5) / n)]));
        for (let i = 0; i < n; i++) { const k = [put(one(l(i), w), 0, 0, 360 * i / n)]; r = union(r, k); } if (g) r = cutAll(r, [...range(n, i => [poly([[-g / 2, 0], [g / 2, 0], [0, -l(i) * .96]].map(v => put({ c: true, n: [node(...v)] }, 0, 0, 360 * i / n).n[0]))]), ...(p.small ? range(n, i => [put(poly([[-g * .4, 0], [g * .4, 0], [0, -c01(p.small) * .94]]), 0, 0, 360 * (i + .5) / n)]) : [])]); return r;
      } },
    // ---------- flower ----------
    flowerRose: { of: 'flower', name: 'Rose', ar: .95, p: { layers: N('Layers', 4, 1, 8, 1, 11), petals: N('Petals', 5, 3, 9, 2, 20), gap: P('Line thickness', 45, 10, 100, 2, 350), turn: D('Turn each layer', 36, 0, 90, -360, 360), leaves: N('Leaves', 3, 0, 8, 0, 20) },
      g(p) {
        const n = p.petals, g = c01(p.gap) * .06, one = addAll([ellipse(0, 0, .72)], range(n, i => [ellipse(...deg(360 * i / n, .62), Math.sin(PI / n) * .92)])), lay = (R, d) => scale(spin(one, d), R); let r = [];
        r = addAll(r, range(p.leaves, i => [put(curve([0, -.5], [.2, -.6, .26, -.95, 0, -1.28], [-.26, -.95, -.2, -.6, 0, -.5]), 0, 0, 360 * i / p.leaves + 60)])); if (p.leaves) r = cutAll(r, range(p.leaves, i => [put(poly([[-.014, -.5], [.014, -.5], [0, -1.2]]), 0, 0, 360 * i / p.leaves + 60)]));
        for (let j = 0; j < p.layers; j++) { const R = .9 * Math.pow(1 - j / (p.layers + .35), .9); r = cut(r, lay(R + g, p.turn * j - 90)).concat(lay(R, p.turn * j - 90)); } const c = .9 * Math.pow(1 - p.layers / (p.layers + .35), .9) * .9; return cut(r, [ribbon(range(13, i => deg(i * 40, c * 1.1 * i / 12 + .012)), q => g * .55 * (.5 + q * .5))]);
      } },
    flowerLotus: { of: 'flower', name: 'Lotus', ar: 1.55, p: { petals: N('Petals', 7, 3, 15, 1, 25), spread: D('Spread', 150, 40, 200, 0, 400), width: P('Petal width', 70, 20, 130, 4, 400), sharp: P('Pointed petals', 70, 0, 100, -200, 300), gap: P('Line thickness', 45, 0, 100, 0, 300) },
      g(p) {
        const n = p.petals, w = c01(p.width) * .42, k = lerp(.6, .04, c01(p.sharp)) * w, g = c01(p.gap) * .055, petal = (i, e) => { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, L = 1.15 - .12 * Math.abs(u), W = w + e; return put(curve([0, .05 + e], [W * 1.1, -L * .2, W * 1.15, -L * .6, k, -L - e * 1.6], ...(k > .06 ? [[k * .3, -L - e * 1.7, -k * .3, -L - e * 1.7, -k, -L - e * 1.6]] : [[0, -L - .05 - e * 1.6], [-k, -L - e * 1.6]]), [-W * 1.15, -L * .6, -W * 1.1, -L * .2, 0, .05 + e]), 0, 0, u * p.spread / 2); };
        const order = range(n, i => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2)); let r = []; for (const i of order) r = cut(r, [petal(i, g)]).concat([petal(i, 0)]); return r;
      } },
    // ---------- leaf ----------
    leafMaple: { of: 'leaf', name: 'Maple leaf', ar: .99, p: { deep: P('Deep cuts', 50, 0, 100, -150, 220), vein: P('Veins', 35, 0, 100, 0, 350), stem: P('Stem length', 50, 0, 100, 0, 300), sharp: P('Sharp teeth', 60, 0, 100, -100, 250) },
      g(p) {
        const d = lerp(1.35, .65, c01(p.deep)), z = lerp(.75, 1.15, c01(p.sharp)), v = (x, y) => [x * d, lerp(.1, y, d)], t = (x, y) => [x * z, lerp(.05, y, z)], S = .55 + c01(p.stem) * .7;
        const H = [[0, -1.02], [.12, -.8], t(.27, -.82), v(.17, -.36), t(.36, -.52), t(.43, -.43), t(.66, -.5), t(.62, -.32), [.95, -.16], t(.74, .02), v(.5, .18), t(.6, .4), v(.3, .4), [.04, .42]], q = c01(p.vein) * .055; let r = [poly([...H, ...H.slice(1).reverse().map(([x, y]) => [-x, y])])];
        if (q) r = cutAll(r, [[jagged([[0, .5], [0, -.8]], u => q * (1 - u * .9))], ...[-1, 1].flatMap(k => [[jagged([[0, .33], [k * .72, -.14]], u => q * (1 - u * .9))], [jagged([[0, .02], [k * .3, -.36]], u => q * .7 * (1 - u * .9))]])]); if (p.stem) r = union(r, [poly([[-.035, .4], [.035, .4], [.05 + .05 * S, S], [-.03 + .05 * S, S]])]); return r;
      } },
    leafFern: { of: 'leaf', name: 'Fern', ar: .39, p: { leaves: N('Leaves', 11, 3, 22, 1, 45), size: P('Leaf size', 80, 30, 150, 5, 450), angle: D('Leaf angle', 58, 10, 90, -180, 180), bend: P('Bend', 30, -100, 100, -450, 450) },
      g(p) {
        const n = p.leaves, b = c01(p.bend), at = q => [b * 1.1 * q * q, 1 - 2 * q], r = [ribbon(range(9, i => at(i / 8)), q => .028 * (1 - q * .85))], L = []; for (let i = 0; i < n; i++) { const q = .14 + .83 * i / n, [x, y] = at(q), l = (1.02 - q * .86) * .85 * Math.min(1, .55 + i * .16) * c01(p.size), a = Math.atan2(2.2 * b * q, 2) * 180 / PI; for (const k of [-1, 1]) { const w = Math.min(.1, 1.15 / n * .62) * (.6 + .5 * c01(p.size)); L.push([put(curve([0, 0], [w * 1.2, -l * .2, w, -l * .65, k * w * .35, -l], [-w, -l * .65, -w * 1.2, -l * .2, 0, 0]), x, y, a + k * p.angle)]); } }
        return addAll(r, [...L, [put(leafAt(.2, .05), ...at(.98), Math.atan2(2.2 * b, 2) * 180 / PI)]]);
      } },
    // ---------- lightning ----------
    boltFork: { of: 'bolt', name: 'Forked lightning', ar: .62, p: { forks: N('Forks', 5, 0, 12, 0, 36), zig: P('Zigzag', 50, 10, 100, -200, 350), thick: P('Thickness', 45, 15, 100, 4, 350), long: P('Fork length', 55, 10, 100, 0, 300) },
      g(p) {
        const M = 7, z = c01(p.zig) * .24, at = i => [(i % 2 ? 1 : -1) * z * (.45 + some(i * 3 + 1)) * (i ? 1 : .4), -1 + 2 * i / M], w = c01(p.thick) * .22, pts = range(M + 1, at); let r = [jagged(pts, q => w * Math.pow(1 - q, .6) * Math.min(1, .4 + q * 4) + .003)];
        for (let i = 0; i < p.forks; i++) { const k = 1 + (i * 2 + (i > 3 ? 1 : 0)) % (M - 2), a = pts[k], s1 = k % 2 ? 1 : -1, l = c01(p.long) * (.6 + .5 * some(i + 7)) * (1.15 - k / M * .6), e = deg(90 - s1 * (44 + 22 * some(i + 3)), l); r = union(r, [crack(a, [a[0] + e[0], a[1] + e[1]], 4, z * .2, w * .55 * (1 - k / M * .6), .003, i * 13 + 5)]); } return r;
      } },
    boltStorm: { of: 'bolt', name: 'Storm cloud', ar: .95, p: { bolts: N('Bolts', 1, 0, 5, 0, 14), bumps: N('Bumps', 8, 5, 14, 3, 30), puff: P('Puffiness', 60, 20, 100, 0, 400), long: P('Bolt length', 60, 10, 100, 0, 300), rain: N('Rain drops', 4, 0, 12, 0, 40) },
      g(p) {
        const cl = move(old('cloud', 2.1, 1.15, { bumps: p.bumps, puff: p.puff }), 0, -.6), L = .5 + c01(p.long) * .9, n = p.bolts, bolt = e => { const z = L; return poly([[.1 * z + e, -.36 - e], [-.34 * z - e * 1.6, .42 * z + e * .2 - .12], [-.04 * z - e * .4, .42 * z + e * .2 - .12], [-.22 * z - e, 1.05 * z + e * 3 - .12], [.36 * z + e * 2, .24 * z - e * .8 - .12], [.06 * z + e * .9, .24 * z - e * .8 - .12], [.34 * z + e * 2, -.36 - e]]); }; let r = cl; const k = n > 2 ? .75 : 1, X = i => n > 1 ? lerp(-.62, .62, i / (n - 1)) : 0, sc = (e, i) => xf([bolt(e)], [k, 0, 0, k, X(i), 0]);
        for (let i = 0; i < n; i++) r = cut(r, sc(.045, i)); for (let i = 0; i < n; i++) r = r.concat(sc(0, i)); const bs = range(n, i => sc(.05, i)).flat(), d = range(p.rain, i => { const q = p.rain > 1 ? i / (p.rain - 1) : .5, x = lerp(-.85, .85, q), y = .16 + .3 * some(i + 4); return bar([x, y], [x - .1, y + .28], .055); }); return r.concat(n ? cut(d, bs) : d);
      } },
    // ---------- gem ----------
    gemRound: { of: 'gem', name: 'Round gem', ar: 1, p: { sides: N('Facets', 8, 4, 16, 3, 40), mid: P('Flat top size', 52, 15, 85, 0, 100), gap: P('Line thickness', 40, 5, 100, 1, 300) }, g: p => facets([ellipse(0, 0, 1)], (i, r) => deg(360 * i / p.sides - 90, r), near(c01(p.mid)), p.sides, c01(p.gap) * .09) },
    gemSquare: { of: 'gem', name: 'Square gem', ar: 1, p: { corner: P('Cut corners', 42, 0, 100, -60, 100), steps: N('Steps', 2, 1, 5, 1, 12), mid: P('Flat top size', 50, 15, 85, 1, 100), gap: P('Line thickness', 40, 5, 100, 1, 300) },
      g(p) {
        const k = c01(p.corner) * .9, g = c01(p.gap) * .08, O = z => [[-1 + k, -1], [1 - k, -1], [1, -1 + k], [1, 1 - k], [1 - k, 1], [-1 + k, 1], [-1, 1 - k], [-1, -1 + k]].map(v => [v[0] * z, v[1] * z]).filter((v, i, a) => { const b = a[(i + 1) % a.length]; return Math.hypot(v[0] - b[0], v[1] - b[1]) > .001; }), m = near(c01(p.mid)), A = O(1.04), B = O(m); let r = [poly(O(1))];
        r = cutAll(r, A.map((a, i) => [bar(B[i], a, g)])); for (let i = 0; i < p.steps; i++) r = cut(r, line(O(lerp(m, 1, i / p.steps)), g, { loop: true })); return r;
      } },
    gemPentagon: { of: 'gem', name: 'Pentagon gem', ar: 1.05, p: { sides: N('Sides', 5, 3, 10, 3, 30), mid: P('Flat top size', 50, 15, 85, 1, 100), star: P('Star cut', 0, 0, 100, -80, 180), gap: P('Line thickness', 40, 5, 100, 1, 300) },
      g(p) {
        const n = p.sides, g = c01(p.gap) * .09, m = near(c01(p.mid)), cs = Math.cos(PI / n), v = (i, z) => deg(360 * i / n - 90, z), mid = (i, z) => deg(360 * (i + .5) / n - 90, z * cs), k = lerp(1, .55, c01(p.star)); let r = [poly(range(n, i => v(i, 1)))];
        const T = range(n, i => [v(i, m), mid(i, m * k)]).flat(); r = cutAll(r, range(n, i => [[bar(v(i, m), v(i, 1.05), g)], [bar(mid(i, m * k), v(i, 1.03), g)], [bar(mid(i, m * k), v(i + 1, 1.03), g)]]).flat()); return cut(r, line(p.star ? T : range(n, i => v(i, m)), g, { loop: true }));
      } },
    gemDrop: { of: 'gem', name: 'Teardrop gem', ar: .72, p: { sides: N('Facets', 8, 5, 16, 3, 36), mid: P('Flat top size', 52, 15, 85, 1, 100), sharp: P('Sharpness', 60, 0, 100, -100, 300), gap: P('Line thickness', 40, 5, 100, 1, 300) },
      g(p) {
        const o = old('drop', 1.44, 2, { sharp: p.sharp }), n = p.sides, c = [0, .32], hit = a => { const d = deg(a, 1); let t = 2.2, lo = 0; for (let i = 0; i < 16; i++) { const m = (lo + t) / 2, q = inside(o[0], [c[0] + d[0] * m, c[1] + d[1] * m]); if (q) lo = m; else t = m; } return lo; }, at = (i, r) => { const a = 360 * i / n - 90, h = hit(a), d = deg(a, h * r); return [c[0] + d[0], c[1] + d[1]]; };
        return facets(o, at, near(c01(p.mid)), n, c01(p.gap) * .085);
      } },
    gemHeart: { of: 'gem', name: 'Heart gem', ar: 1.05, p: { sides: N('Facets', 8, 6, 16, 4, 36), mid: P('Flat top size', 52, 15, 85, 1, 100), dip: P('Top dip', 45, 0, 100, -150, 200), gap: P('Line thickness', 40, 5, 100, 1, 300) },
      g(p) {
        const o = old('heart', 2.1, 2, { dip: p.dip }), n = p.sides, hit = a => { const d = deg(a, 1); let t = 2.2, lo = 0; for (let i = 0; i < 16; i++) { const m = (lo + t) / 2; if (inside(o[0], [d[0] * m, d[1] * m])) lo = m; else t = m; } return lo; }, at = (i, r) => { const a = 360 * i / n - 90; return deg(a, hit(a) * r); };
        return facets(o, at, near(c01(p.mid)), n, c01(p.gap) * .085);
      } },
    gemCrystal: { of: 'gem', name: 'Crystals', ar: 1.21, p: { count: N('Crystals', 5, 1, 11, 1, 30), spread: D('Spread', 95, 0, 180, -360, 360), width: P('Width', 55, 20, 100, 4, 350), gap: P('Line thickness', 40, 5, 100, 1, 300), rock: P('Rock', 50, 0, 100, 0, 250) },
      g(p) {
        const n = p.count, g = c01(p.gap) * .05, order = range(n, i => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2)); let r = []; for (const i of order) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, L = (1.5 - Math.abs(u) * .55) * (.82 + .3 * some(i + 3)), w = c01(p.width) * .4 * (.75 + .4 * some(i + 9)), a = u * p.spread / 2, k = L * .24, gem = e => put(poly([[-w * .7 - e, .1 + e], [w * .7 + e, .1 + e], [w + e, -L + k], [w * .15, -L - e * 1.6], [-w - e, -L + k * 1.25]]), u * .3, 0, a); let c = [gem(0)]; c = cutAll(c, [[put(bar([w * .2, -L + k * 1.5], [w * .12, .2], g), u * .3, 0, a)], [put(bar([w * .2, -L + k * 1.5], [w * 1.1, -L + k * .9], g), u * .3, 0, a)], [put(bar([w * .2, -L + k * 1.5], [-w * 1.1, -L + k * 1.2], g), u * .3, 0, a)], [put(bar([w * .2, -L + k * 1.5], [w * .15, -L - .05], g), u * .3, 0, a)]]); r = cut(r, [gem(g * 1.1)]).concat(c); }
        if (p.rock) { const z = c01(p.rock), R = [poly([[-.95, .34], [-.8, .1 - .12 * z], [-.5, .12 - .3 * z], [-.22, .1 - .16 * z], [.1, .1 - .34 * z], [.42, .1 - .18 * z], [.74, .12 - .24 * z], [.98, .34]])]; r = behind(r, R, g).concat(R); } return r;
      } },
    // ---------- tower ----------
    towerArcher: { of: 'tower', name: 'Archery tower', ar: .55, p: { teeth: N('Battlements', 4, 2, 8, 1, 18), slits: N('Arrow slits', 3, 0, 8, 0, 20), roof: P('Roof', 60, 0, 100, 0, 300), flare: P('Top flare', 45, 0, 100, -100, 250), door: P('Door', 45, 0, 100, 0, 220) },
      g(p) {
        const k = .56, f = k + .1 + c01(p.flare) * .5, n = p.teeth * 2 - 1, st = 2 * f / n, q = []; for (let i = 0; i < n; i++) { const x = -f + st * i, y = i % 2 ? -.86 : -1.08; q.push([x, y], [x + st, y]); }
        let r = [poly([...q, [f, -.6], [k, -.36], [k, 1.25], [k + .16, 1.6], [-k - .16, 1.6], [-k, 1.25], [-k, -.36], [-f, -.6]])]; const R = c01(p.roof) * 1.05, cutters = [], d = c01(p.door) * .44;
        if (R) r = union(r, [box(-f * .72, -1.5, -f * .72 + .1, -.8)], [box(f * .72 - .1, -1.5, f * .72, -.8)], [box(-.05, -1.5, .05, -.8)], [curve([-f - .14, -1.4], [-f * .5, -1.5 - R * .2, -.12, -1.45 - R * .6, 0, -1.5 - R], [.12, -1.45 - R * .6, f * .5, -1.5 - R * .2, f + .14, -1.4])]);
        for (let i = 0; i < p.slits; i++) { const y = p.slits > 1 ? lerp(-.16, d ? .66 : 1.2, i / (p.slits - 1)) : .1, x = p.slits > 1 ? (i % 2 ? .24 : -.24) : 0, z = Math.min(1, 4 / p.slits); cutters.push([box(x - .032, y - .17 * z, x + .032, y + .17 * z)], [box(x - .1, y - .045, x + .1, y + .015)]); } cutters.push([box(-k * .98, -.5, k * .98, -.45)]); if (d) cutters.push([closed([...arcNodes(0, 1.6 - d * 1.2, d * .72, d * .72, PI, TAU), node(d * .72, 1.8), node(-d * .72, 1.8)])]); return cutAll(r, cutters);
      } },
    towerClock: { of: 'tower', name: 'Clock tower', ar: .34, p: { hour: N('Hour', 10, 1, 12, 1, 24), minute: s('Minutes', 0, 55, 10, '', 5, 0, 60), clock: P('Clock size', 75, 30, 100, 5, 170), roof: P('Roof height', 60, 10, 100, 0, 350), door: P('Door', 50, 0, 100, 0, 200) },
      g(p) {
        const R = .4 + 1.25 * c01(p.roof), C = .45 * c01(p.clock), y = -.72; let r = [poly([[-.62, -1.3], [.62, -1.3], [.62, -.12], [.48, 0], [.48, 1.35], [.62, 1.42], [.62, 1.65], [-.62, 1.65], [-.62, 1.42], [-.48, 1.35], [-.48, 0], [-.62, -.12]])]; r = union(r, [box(-.74, -1.36, .74, -1.22)], [poly([[-.74, -1.36], [-.4, -1.36 - R * .42], [0, -1.36 - R], [.4, -1.36 - R * .42], [.74, -1.36]])], [box(-.025, -1.6 - R, .025, -1.3 - R)], [ellipse(0, -1.42 - R, .06)]);
        const d = c01(p.door) * .42, K = [[box(-.7, -1.2, .7, -1.17)], [box(-.5, .02, .5, .06)]]; if (d) K.push([closed([...arcNodes(0, 1.65 - d * 1.2, d * .66, d * .66, PI, TAU), node(d * .66, 1.8), node(-d * .66, 1.8)])]); K.push([closed([...arcNodes(0, .38, .1, .1, PI, TAU), node(.1, .66), node(-.1, .66)])]); r = cutAll(r, K); r = cut(r, [ellipse(0, y, C)]);
        const hand = (a, l, t) => put(poly([[-t, C * .12], [t, C * .12], [t * .6, -l], [0, -l - t], [-t * .6, -l]]), 0, y, a); return r.concat(addAll([ellipse(0, y, C * .12)], [[hand(p.hour * 30 + p.minute / 2, C * .5, C * .085)], [hand(p.minute * 6, C * .78, C * .06)]]), range(12, i => { const [a, b] = deg(i * 30 - 90, C * .87); return ellipse(a, b + y, C * (i % 3 ? .035 : .06)); }));
      } },
    // ---------- mountain ----------
    mountainVolcano: { of: 'mountain', name: 'Volcano', ar: .97, p: { lava: N('Lava streams', 4, 0, 9, 0, 24), long: P('Lava length', 55, 10, 100, 0, 250), crater: P('Crater size', 35, 10, 80, 0, 200), smoke: N('Smoke clouds', 5, 0, 10, 0, 24), rocks: N('Flying rocks', 6, 0, 16, 0, 50) },
      g(p) {
        const c = .12 + c01(p.crater) * .5, H = -.55, side = x => { const u = clamp((Math.abs(x) - c) / (1.45 - c), 0, 1); return lerp(H, 1, Math.pow(u, .62)); }, B = [curve([-c, H], [-c * .5, H + .12, c * .5, H + .12, c, H], [c + .16, .2, .95, .68, 1.45, 1], [-1.45, 1], [-.95, .68, -c - .16, .2, -c, H])]; let r = B;
        if (p.lava) { const n = p.lava, w = Math.min(.085, c * 1.5 / n * .42), L = [[curve([-c * 1.1, H - .1], [c * 1.1, H - .1], [c * .82, H + .12], [c * .4, H + .2, -c * .4, H + .2, -c * .82, H + .12])]]; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, l = c01(p.long) * 1.5 * (.6 + .5 * some(i + 4)), x = u * c * .72, pts = range(6, j => { const q = j / 5; return [x + u * q * q * l * .55 + Math.sin(q * 7 + i * 2) * .035, H + .06 + q * l]; }); L.push([ribbon(pts, q => w * (q > .99 ? .25 : .75 + .5 * Math.sin(q * 3.2)))], [ellipse(pts[5][0], pts[5][1], w * .95)]); } r = cutAll(r, L); }
        const S = []; for (let i = 0; i < p.smoke; i++) { const q = (i + 1) / p.smoke; S.push([ellipse(Math.sin(i * 2.2) * .2 * q + q * .32, H - .2 - q * .95, .13 + .2 * q * (.7 + .5 * some(i + 2)), .12 + .17 * q * (.7 + .5 * some(i + 2)))]); } const K = range(p.rocks, i => { const a = -90 + (i % 2 ? 1 : -1) * (24 + 50 * some(i + 6)), l = .4 + .7 * some(i + 16), [x, y] = deg(a, l), z = .035 + .04 * some(i + 26); return [put(poly([[-z, z * .4], [-z * .5, -z], [z * .7, -z * .8], [z, z * .3], [0, z]]), x, H + y, i * 50)]; }); return r.concat(addAll([], [...S, ...K]));
      } },
    mountainMoon: { of: 'mountain', name: 'Sharp peak', ar: 1.46, p: { rough: P('Jagged', 55, 0, 100, -150, 300), shade: P('Shadow', 60, 0, 100, 0, 160), small: P('Small peaks', 60, 0, 100, 0, 180), moon: P('Moon size', 50, 0, 100, 0, 250), gap: P('Line thickness', 45, 10, 100, 2, 300) },
      g(p) {
        const k = c01(p.rough) * .1, g = c01(p.gap) * .07, e = (a, b, n, sd) => range(n, i => { const q = (i + 1) / (n + 1); return [lerp(a[0], b[0], q) + (i % 2 ? k : -k) * (.5 + some(sd + i)), lerp(a[1], b[1], q) + (i % 2 ? -k : k) * .5 * some(sd + i + 9)]; }), peak = (x, h, w, sd) => [poly([[x - w, 1], ...e([x - w, 1], [x, 1 - h], 5, sd), [x, 1 - h], ...e([x, 1 - h], [x + w, 1], 5, sd + 20), [x + w, 1]])], dark = (x, h, w, sd) => { const z = c01(p.shade), o = [[x, 1 - h + h * .06]]; for (let i = 1; i < 6; i++) { const q = i / 6; o.push([x + (i % 2 ? .16 : -.04) * w * z * (1 + q), 1 - h + h * q]); } return [poly([...o, [x + w * .12, 1.1], [x + w * .12 + w * .5 * z, 1.1], [x + w * .1 + w * .34 * z, 1 - h * .3], [x + w * .05 + w * .22 * z, 1 - h * .5], [x + w * .12 * z + .01, 1 - h * .75]])]; };
        let r = p.moon ? [ellipse(.52, -.62, .12 + .42 * c01(p.moon))] : []; const s1 = c01(p.small); for (const [x, h, w, sd] of [[-.88, 1.25 * s1, .62, 5], [.9, 1.05 * s1, .6, 50], [0, 2.05, .95, 90]]) { if (h < .05) continue; const m = peak(x, h, w, sd); r = behind(r, m, g); r = r.concat(p.shade ? cut(m, dark(x, h, w, sd)) : m); } return overlap(r, [box(-9, -9, 9, 1)]);
      } },
    // ---------- paw ----------
    pawBear: { of: 'paw', name: 'Bear paw', ar: 1.16, p: { toes: N('Toes', 5, 3, 7, 1, 16), size: P('Toe size', 85, 40, 130, 5, 350), claws: P('Claws', 75, 0, 100, -100, 450), pad: P('Pad size', 60, 20, 100, -50, 250) },
      g(p) {
        const n = p.toes, z = c01(p.size) * .95 / n, b = c01(p.pad), r = [curve([-.82, .3], [-.8, -.02 - b * .22, -.3, -.12 - b * .26, 0, -.12 - b * .26], [.3, -.12 - b * .26, .8, -.02 - b * .22, .82, .3], [.84, .62, .55, .6 + b * .2, .3, .62 + b * .12], [.12, .56 + b * .1, -.12, .56 + b * .1, -.3, .62 + b * .12], [-.55, .6 + b * .2, -.84, .62, -.82, .3])];
        for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, x = u * .88, y = -.5 - b * .2 + u * u * .34, a = u * 24; r.push(put(ellipse(0, 0, z * .98, z * 1.2), x, y, a)); if (p.claws) { const l = c01(p.claws) * .62; r.push(put(curve([-z * .42, -z * 1.45], [-z * .42, -z * 1.45 - l * .5, -z * .1, -z * 1.45 - l * .8, z * .15, -z * 1.45 - l], [z * .4, -z * 1.45 - l * .6, z * .5, -z * 1.45 - l * .3, z * .42, -z * 1.45], [z * .2, -z * 1.3, -z * .2, -z * 1.3, -z * .42, -z * 1.45]), x, y, a)); } } return r.slice(1).reduce((a, c) => union(a, [c]), r.slice(0, 1));
      } },
    pawDragon: { of: 'paw', name: 'Dragon foot', ar: .79, p: { toes: N('Toes', 3, 2, 6, 1, 14), spread: D('Spread', 95, 30, 180, -90, 360), thick: P('Thickness', 55, 15, 100, 4, 300), claws: P('Claws', 65, 0, 100, -60, 400), back: N('Back toes', 1, 0, 3, 0, 9) },
      g(p) {
        const t = c01(p.thick) * .24, l = [], c = c01(p.claws) * .55, toe = (a, L, k) => { const w = t * k; l.push([put(blob([[-w * .75, .05], [-w * .62, -L * .25, 1], [-w * .95, -L * .42, 1], [-w * .6, -L * .6, 1], [-w * .9, -L * .82, 1], [0, -L, 1], [w * .9, -L * .82, 1], [w * .6, -L * .6, 1], [w * .95, -L * .42, 1], [w * .62, -L * .25, 1], [w * .75, .05]]), 0, 0, a)]); if (c) K.push(put(curve([-w * .62, -L - .05], [-w * .5, -L - c * .5, -w * .1, -L - c * .8, w * .3, -L - c - .05], [w * .55, -L - c * .6, w * .7, -L - c * .3, w * .62, -L - .05], [w * .3, -L - .01 + w * .1, -w * .3, -L - .01 + w * .1, -w * .62, -L - .05]), 0, 0, a)); }, K = [];
        for (let i = 0; i < p.toes; i++) { const u = p.toes > 1 ? i / (p.toes - 1) * 2 - 1 : 0; toe(u * p.spread / 2, 1 - Math.abs(u) * .14, 1); } for (let i = 0; i < p.back; i++) toe(180 + (p.back > 1 ? (i / (p.back - 1) - .5) * 80 : 0), .55, .85); const r = addAll([ellipse(0, 0, t * 1.35)], l); return K.length ? K.reduce((a, q) => union(a, [q]), r) : r;
      } },

    // ---------- more basic shapes ----------
    ring: { name: 'Ring', cat: 'Basic shapes', ar: 1, p: { thick: P('Thickness', 30, 5, 95, 1, 100), gap: D('Opening', 0, 0, 300, 0, 355), cuts: N('Pieces', 1, 1, 12, 1, 40), ends: P('Pointed ends', 0, 0, 100, 0, 100) },
      f(w, h, p) { return scale(this.g(p), w / 2, h / 2); }, // stays a true circle, however big the opening
      g(p) {
        const q = 1 - c01(p.thick); if (!p.gap) return ring(1, q); const n = p.cuts, span = Math.max(1, 360 / n - p.gap / n), e = c01(p.ends), m = (1 + q) / 2, h = (1 - q) / 2; return range(n, i => { const a = 360 * i / n - 90 + (360 / n - span) / 2; if (!e) return arc(near(q), 1, rad(a), rad(a + span)); const M = Math.max(6, Math.ceil(span / 18)); return ribbon(range(M + 1, j => deg(a + span * j / M, m)), u => h * Math.pow(Math.sin(PI / 2 * Math.min(1, Math.min(u, 1 - u) / Math.max(.01, .5 * e))), .8)); });
      } },
    half: { name: 'Half circle', cat: 'Basic shapes', ar: 2, p: { round: P('Round corners', 0, 0, 100, 0, 100), hole: P('Hole', 0, 0, 90, 0, 98) },
      g(p) { const z = c01(p.round) * .3, q = c01(p.hole), o = z ? closed([...arcNodes(0, 0, 1, 1, PI + z * .9, TAU - z * .9), ...smoothCorner(z)]) : closed(arcNodes(0, 0, 1, 1, PI, TAU)); return q ? cut([o], [ellipse(0, 0, q)]) : [o]; } },
    pill: { name: 'Pill', cat: 'Basic shapes', ar: 2.2, p: { left: P('Left end', 100, 0, 100, -100, 100), right: P('Right end', 100, 0, 100, -100, 100), slant: P('Slant', 0, -80, 80, -400, 400) }, f(w, h, p) { const k = c01(p.slant) * .5 * Math.min(w, h), a = Math.abs(k), W = w / 2, H = h / 2, m = Math.min(W, H); return [roundPoly([[-W + a + k, -H], [W - a + k, -H], [W - a - k, H], [-W + a - k, H]], [c01(p.left) * m, c01(p.right) * m, c01(p.right) * m, c01(p.left) * m])]; } },
    trapezoid: { name: 'Trapezoid', cat: 'Basic shapes', ar: 1.5, p: { top: P('Top width', 55, 0, 100, -200, 300), lean: P('Lean', 0, -100, 100, -500, 500), round: P('Round corners', 0, 0, 100, -100, 100) }, f(w, h, p) { const t = c01(p.top), x = c01(p.lean) * (1 - Math.min(1, Math.abs(t)) + .0001), q = [[-t + x, -1], [t + x, -1], [1, 1], [-1, 1]], lo = Math.min(...q.map(v => v[0])), hi = Math.max(...q.map(v => v[0])); return [roundPoly(q.map(v => [((v[0] - lo) / (hi - lo) - .5) * w, v[1] * h / 2]).filter((v, i, a) => i !== 1 || Math.abs(v[0] - a[0][0]) > .01), Math.min(w, h) / 2 * c01(p.round) * .6)]; } },
    arch: { name: 'Arch', cat: 'Basic shapes', ar: 1.18, p: { thick: P('Thickness', 35, 8, 100, 2, 100), legs: P('Leg length', 50, 0, 100, 0, 350), point: P('Pointed top', 0, 0, 100, -80, 300) },
      g(p) { const L = c01(p.legs) * 1.4, k = c01(p.point), A = z => { const c = .5523 * z, t = -z * (1 + k * .6); return closed(curve([-z, L + .001], [-z, 0], [-z, -c, -c * (1 - k * .75), t * (1 - k * .3), 0, t], [c * (1 - k * .75), t * (1 - k * .3), z, -c, z, 0], [z, L + .001]).n); }, q = 1 - c01(p.thick); let r = [A(1)]; if (q > .01) { const i = xf([A(1)], [q, 0, 0, q, 0, 0]); r = cut(r, union(i, [box(-q, 0, q, L + 1)])); } return r; } },
    wave: { name: 'Wave', cat: 'Basic shapes', ar: 3.08, p: { waves: s('Waves', 1, 8, 2, '', .5, .5, 24), high: P('Height', 50, 0, 100, -200, 300), thick: P('Thickness', 40, 5, 100, 1, 300), taper: P('Thin ends', 0, 0, 100, 0, 100) }, g(p) { const M = Math.ceil(p.waves * 8), T = c01(p.taper), t = c01(p.thick) * .34; return [ribbon(range(M + 1, i => [lerp(-2, 2, i / M), -Math.sin(TAU * p.waves * i / M) * c01(p.high) * 1.1]), q => t * lerp(1, Math.pow(Math.sin(PI * clamp(q, .001, .999)), .7), T))]; } },
    zigzag: { name: 'Zigzag', cat: 'Basic shapes', ar: 3.15, p: { count: N('Points', 4, 1, 12, 1, 40), high: P('Height', 55, 0, 100, -200, 300), thick: P('Thickness', 40, 5, 100, 1, 250), round: P('Round corners', 0, 0, 100, 0, 100) }, g(p) { const n = p.count * 2, h = c01(p.high) * .9, t = Math.max(.01, c01(p.thick) * .7), X = i => lerp(-2, 2, i / n), y = i => i % 2 ? -h : h, q = roundPoly([...range(n + 1, i => [X(i), y(i) - t / 2]), ...range(n + 1, i => [X(n - i), y(n - i) + t / 2])], range(2 * n + 2, i => i % (n + 1) === 0 || i % (n + 1) === n ? 0 : c01(p.round) * 1.6 / n)); return [q]; } },
    corner: { name: 'Corner', cat: 'Basic shapes', ar: 1, p: { thick: P('Thickness', 35, 5, 95, 1, 99), across: P('Other side length', 100, 10, 100, 2, 100), round: P('Round corners', 0, 0, 100, -60, 100), cut: P('Cut ends', 0, 0, 100, -200, 200) }, f(w, h, p) { const t = Math.min(w, h) * c01(p.thick), W = w * c01(p.across), x = -w / 2, y = -h / 2, e = t * c01(p.cut), r = Math.min(w, h) * .5 * c01(p.round); return fit([roundPoly([[x, y], [x + Math.max(t * .5, W), y], [x + Math.max(t, W - e), y + t], [x + t, y + t], [x + t, y + h - Math.max(0, e)], [x, y + h - Math.min(0, e)]], [r, 0, 0, Math.max(0, r - t), 0, 0])], w, h); } },
    bubble: { name: 'Speech bubble', cat: 'Basic shapes', ar: 1.35, p: { round: P('Round corners', 60, 0, 100, -60, 100), tail: P('Tail length', 45, 0, 100, 0, 300), at: P('Tail place', -35, -80, 80, -90, 90), lean: P('Tail lean', -30, -100, 100, -400, 400) }, g(p) { const x = c01(p.at) * 1.1, l = c01(p.tail) * .8, r = [roundPoly([[-1.35, -.85], [1.35, -.85], [1.35, .85], [-1.35, .85]], .85 * c01(p.round))]; return l ? union(r, [poly([[x - .24, .6], [x + .24, .6], [x + c01(p.lean) * .8, .85 + l]])]) : r; } },
    burst: { name: 'Badge', cat: 'Basic shapes', ar: 1, p: { points: N('Bumps', 16, 5, 40, 3, 90), depth: P('Bump size', 14, 2, 60, -60, 100), soft: P('Softness', 100, 0, 100, -100, 250), hole: P('Hole', 0, 0, 90, 0, 98) }, g(p) { const n = p.points, q = 1 - c01(p.depth), a = range(n * 2, i => polar(up + PI * i / n, i % 2 ? q : 1)), o = smooth(a, true, 1.15 * c01(p.soft)); return p.hole ? [o, ellipse(0, 0, Math.min(1, q) * c01(p.hole))] : [o]; } },
  };
  for (const d of Object.values(V)) { d.cat ||= 'Emblem shapes'; d.f ||= (w, h, p) => fit(d.g(p), w, h); for (const q of Object.values(d.p)) { q.lo ??= q.min; q.hi ??= q.max; } }
  return V;
};
// the two round corners at the bottom of a half circle
const smoothCorner = z => { const a = polar(TAU - z * .9, 1), b = polar(PI + z * .9, 1); return [[a[0], a[1], a[0], a[1], 1, 0], [1 - z * 1.1, 0, 1, 0, 1 - z * 1.1, 0], [-1 + z * 1.1, 0, -1 + z * 1.1, 0, -1, 0], [b[0], b[1], -1, 0, b[0], b[1]]].map((n, i) => i === 0 ? [a[0], a[1], a[0], a[1], 1 + (a[0] - 1) * .2, a[1] * .3] : n); };
const inside = (c, q) => { let n = false; const P = c.flat ||= flat(c); for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < (P[j][0] - P[i][0]) * (q[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) n = !n; return n; };
const flat = c => c.n.flatMap((a, i) => { const b = c.n[(i + 1) % c.n.length]; return range(16, k => { const t = k / 16, u = 1 - t; return [0, 1].map(d => u * u * u * a[d] + 3 * u * u * t * a[4 + d] + 3 * u * t * t * b[2 + d] + t * t * t * b[d]); }); });
