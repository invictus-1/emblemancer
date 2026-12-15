// The living scene behind the Gallery, one for every theme. Runs in worldworker.js, on another processor core.
// Everything is drawn 600 units high and W units wide. s = the particle "sink" (parts.js), x = the canvas.
import { hash, ngon, circ, F, fig, eye, SIGN, COGS, RARE } from './rare.js';
import * as detail from './scenery.js';
import { emitParts, tiny } from './parts.js';
const H = 600, TAU = Math.PI * 2, { sin, cos, floor, min, abs, hypot, PI } = Math, lerp = (a, b, t) => a + (b - a) * t, mod = (a, n) => (a % n + n) % n;

// ---------- helpers ----------
const sky = (x, W, ...c) => { const g = x.createLinearGradient(0, 0, 0, H); c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q)); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, W, H); };
const ridge = (W, y, amp, n, seed, soft) => { const p = [-20, H + 20]; if (soft) for (let i = 0; i <= 50; i++) { const u = i / 50; p.push(-20 + u * (W + 40), y + sin(u * n + seed) * amp + sin(u * n * 2.3 + seed * 2) * amp * .4); } else for (let i = 0; i <= n; i++) p.push(-20 + i / n * (W + 40), y - (i % 2 ? amp * lerp(.55, 1, hash(i, seed)) : -amp * .3 * hash(i, seed))); p.push(W + 20, H + 20); return p; };
const row = (n, x0, x1, y, nx = 0, ny = -1) => Array.from({ length: n }, (_, i) => [lerp(x0, x1, n > 1 ? i / (n - 1) : .5), y, nx, ny, 0]);
const far = (W, n, seed, f) => { for (let i = 0; i < n; i++) f(hash(i, seed) * W, hash(i, seed + 1) * H, hash(i, seed + 2), i); };
const tree = (s, x, y, h, w, c, seed) => { s.fill([x - w, y, x - w * .45, y - h * .6, x - w * .3, y - h, x + w * .3, y - h, x + w * .5, y - h * .6, x + w, y], 1, c); for (let i = 0; i < 7; i++) { const k = i % 2 ? 1 : -1, Y = y - h * lerp(.35, .97, i / 6), L = h * lerp(.14, .3, hash(i, seed)); s.line([x, Y, x + k * L * .6, Y - L * .25, x + k * L, Y - L * .75], w * .34, 1, c); s.line([x + k * L * .6, Y - L * .25, x + k * L * 1.1, Y - L * .2], w * .2, 1, c); } };
export const bolt = (s, x0, y0, x1, y1, seed, al, c, c2) => { const p = [], d = hypot(x1 - x0, y1 - y0); for (let i = 0; i <= 12; i++) { const a = i / 12, j = i % 12 ? d * .11 : 0; p.push(lerp(x0, x1, a) + (hash(i, seed) - .5) * j * 2, lerp(y0, y1, a) + (hash(i, seed + 5) - .5) * j); } s.line(p, 12, al * .22, c2); s.line(p, 5, al * .7, c2); s.line(p, 2, al, c); const m = [p[10], p[11]]; s.line([...m, m[0] + (hash(1, seed) - .5) * d * .5, m[1] + d * .16, m[0] + (hash(2, seed) - .5) * d * .7, m[1] + d * .33], 2.5, al * .8, c2); };
const sway = (s, x, y, L, w, t, c) => { const p = [x, y]; for (let i = 1; i <= 8; i++) p.push(x + sin(t + i * .55) * i * L * .018, y - L * i / 8); s.line(p, w, 1, c); };
const RAY = COGS[2].split('Z')[0] + 'Z'; // a cog without holes

// Extra scenery is painted into the still layer once per theme or resize.
function cavern(s, W) {
  const cx = W * .74;
  // A guardian carved into the cave wall. The live eyes sit in these sockets.
  for (const d of [-1, 1]) {
    const face = (p, c) => s.fill(p.map((v, i) => i % 2 ? v : cx + d * v), 1, c);
    face([0, 194, 81, 213, 158, 278, 132, 367, 60, 427, 0, 447], '#092d1c');
    face([0, 194, 81, 213, 158, 278, 130, 266, 60, 242], '#135236');
    face([15, 319, 127, 269, 101, 357, 41, 368], '#02180f');
    face([3, 318, 128, 256, 115, 279, 18, 332], '#20714a');
    face([0, 341, 53, 394, 0, 423], '#104029');
    face([16, 400, 31, 390, 30, 406, 18, 413], '#02180f');
    face([51, 428, 79, 416, 56, 477], '#5d9976');
    face([51, 428, 62, 423, 56, 477], '#bfd8aa');
    for (let k = 0; k < 4; k++) {
      const x = cx + d * (121 - k * 19), y = 365 + k * 14;
      s.line([x, y, x - d * 9, y + 14, x - d * 23, y + 9], 3, .75, '#22704a');
    }
  }
  s.fill([cx, 219, cx + 21, 256, cx, 295, cx - 21, 256], 1, '#198755');
  s.fill([cx, 219, cx, 282, cx - 21, 256], 1, '#7be991');
  for (let i = 0; i < 19; i++) {
    const x = W * hash(i, 12), y = 537 + 8 * sin(i), h = 18 + hash(i, 11) * 60;
    for (const d of [-1, 1]) {
      const X = x + d * h * .28, Y = y - h * (d < 0 ? .7 : 1);
      s.fill([x - 14, y, X - 6, Y + 12, X, Y, X + 8, Y + 14, x + 11, y], 1, '#0f603b');
      s.fill([x, y, X - 6, Y + 12, X, Y], .74, '#3bdf77');
      s.line([X, Y, X + 8, Y + 14], 1.6, .8, '#c4ffaf');
    }
  }
}
function reef(s, W) {
  const cx = W * .2;
  // Torn sails, stays, a broken rail and warm light behind the portholes.
  for (const a of [-60, 20]) {
    const x = cx + a - 18;
    s.line([x - 38, 353, x + 36, 347], 5, 1, '#091921');
    s.line([x - 78, 475, x, 330, x + 90, 454], 1.8, .85, '#091921');
    s.fill([x - 36, 354, x + 35, 348, x + 23, 374, x + 39, 412, x + 14, 401, x + 4, 418, x - 3, 395, x - 23, 409, x - 42, 391], .85, '#255569');
    s.line([x - 34, 355, x - 40, 385, x - 23, 407], 2, .5, '#608896');
  }
  for (let i = 0; i < 7; i++) {
    const x = cx - 106 + i * 34, y = 495 + i * 4;
    s.ring(x, y, 8, 2, 1, '#285465');
    if (i % 3 !== 1) { s.soft(x, y, 24, .48, '#ffc269'); s.dot(x, y, 5, .8, '#ffdb87'); }
    s.line([x - 10, y - 30, x - 9, y - 48, x + 18, y - 45], 3, 1, '#0a1a20');
  }
  // Branching coral fans; small tips carry a bead of light.
  function sprig(x, y, a, len, n, c) {
    const X = x + sin(a) * len, Y = y - cos(a) * len;
    s.line([x, y, X, Y], n * 1.6 + 1, .94, c);
    if (!n) return s.dot(X, Y, 1.8, .86, '#ffccac');
    sprig(X, Y, a - .43, len * .74, n - 1, c);
    sprig(X, Y, a + .55, len * .7, n - 1, c);
  }
  for (let i = 0; i < 12; i++) sprig(W * hash(i, 19), 592, -.3, 14 + hash(i, 17) * 22, 4, ['#cc5780', '#288994', '#995cad'][i % 3]);
}
function mushrooms(s, W) {
  for (let i = 0; i < 10; i++) {
    const x = W * hash(i, 21), y = 560 + hash(i, 20) * 35;
    for (let j = 0; j < 3; j++) {
      const X = x + (j - 1) * 24, h = 13 + hash(i, j) * 35, c = j ? '#72efcb' : '#b498ff';
      s.soft(X, y - h, h, .27, c);
      s.line([X + 3, y, X - 2, y - h * .48, X, y - h], h * .14, .9, '#82bbac');
      s.shape('M-5 0 Q-4 -4 0 -4 Q4 -4 5 0 Q0 2 -5 0Z', X, y - h, h * .105, sin(i + j) * .23, .93, c, .28, 1, 1);
      s.shape('M-5 0 Q-4 -4 0 -4 Q4 -4 5 0 Q0 -1 -5 0Z', X, y - h, h * .105, sin(i + j) * .23, .89, c, 0, 1, 1);
      s.dot(X - h * .14, y - h * 1.2, h * .056, .85, '#effff6');
    }
  }
}

// ---------- scenes: (W) => [still part (drawn once), moving part] ----------
export const WORLDS = {
  steam(W) {
    const rose = (s,X,Y,r,t) => {
      for (let j=0;j<8;j++) {
        const a = j*PI/4 + t;
        s.shape(SIGN.leaf,X+cos(a)*r*.6,Y+sin(a)*r*.6,r*.135,a,.88,j%2?'#ff959c':'#ffcd8a',0,1,1);
      }
      s.shape(COGS[1],X,Y,r*.11,-t,1,'#87304e',0,1,1);
      s.dot(X,Y,r*.16,.97,'#fffcb3');
    };
    return [(s,x)=>{
      sky(x,W,'#30193e','#bb5367','#ffba79','#43223f');
      s.soft(W*.72,188,208,.9,'#ffbc89'); s.dot(W*.72,188,70,.95,'#ffe5b5');
      for(let j=0;j<3;j++) s.fill(ridge(W,350+j*60,60,9,j,true),1,['#a55269','#5a3253','#2f1e3b'][j]);
      for(let j=0;j<10;j++) {
        const X = j*W/9, Y = 366+sin(j*6.9)*65;
        s.line([X,550,X,Y],25,1,'#421f37'); s.line([X-6,550,X-6,Y],5,.8,'#f48c61');
        s.line([X-16,Y,X+16,Y],12,1,'#773849'); s.line([X-16,Y-4,X+16,Y-4],3,1,'#ffcd89');
        for(let k=0;k<4;k++) s.shape(SIGN.leaf,X+(k%2?19:-19),Y+44+k*22,6,k%2?-.6:.6,1,'#489085',0,1,.65);
      }
      for(let i=0;i<80;i++) rose(s,hash(i,11)*W,505+hash(i,12)*110,9+hash(i,13)*22,i);
    },(s,x,t)=>{
      for(let j=0;j<10;j++) {
        const X = j*W/9, Y = 366+sin(j*6.9)*65;
        for(let k=0;k<6;k++) {
          const u = (t*.17+k/6+j*.7)%1;
          s.soft(X+sin(t+j+u*7)*u*42,Y-u*215,22+u*57,.55*(1-u),'#fff6e2');
        }
        rose(s,X,Y-17,26+7*sin(j*47),t*.24+j);
      }
      rose(s,W*.5,238,66,t*.22);
      for(let i=0;i<36;i++) s.dot(hash(i,82)*W+sin(i+t)*20,545-(t*25+i*71)%520,1.7,.72,'#fff69e');
    }];
  },
  tesla(W) {
    return [(s,x)=>{
      sky(x,W,'#080e32','#342470','#227fa4','#090f31');
      for(let i=0;i<170;i++) s.dot(hash(i,1)*W,hash(i,2)*380,.5+hash(i,3),.75,'#bdfaff');
      s.soft(W*.5,207,245,.8,'#258fff');
      for(let j=0;j<5;j++) s.ring(W*.5,207,64+j*16,1,.32,'#6ff8ff');
      for(let i=0;i<3;i++) s.fill(ridge(W,495+i*59,85,18,23+i),1,['#2b497d','#182752','#0b1230'][i]);
    },(s,x,t)=>{
      for(let j=-2;j<=2;j++) {
        const X=W*(.5+.21*j), Y=320+sin(t*.7+j)*9+abs(j)*44;
        const a=X-81, b=X+81;
        s.fill([a,Y,b,Y,X+37,Y+79,X+19,Y+62,X-8,Y+115,X-44,Y+52],1,'#0b1633');
        s.fill([a,Y,X-23,Y,X-8,Y+115,X-44,Y+52],1,'#283d77');
        for(let i=-3;i<=3;i++) {
          const h = 94-abs(i)*21+sin(i*4)*14, v=X+18*i;
          s.fill([v-10,Y,v-6,Y-h+20,v,Y-h,v+9,Y-h+16,v+10,Y],1,i%2?'#4753bf':'#21306b');
          s.line([v,Y-h,v+8,Y-h+16,v+9,Y-6],2,.9,'#83ffef');
        }
        s.line([a,Y,b,Y],5,1,'#4ef8ea'); s.soft(X,Y-115,60,.8,'#6bb7ff');
        s.dot(X,Y-115,9,1,'#daffff'); s.ring(X,Y-115,17,2,.8,'#38ffff');
        if(j<2) bolt(s,X,Y-115,X+.21*W,Y-115+44*(j<0?-1:1),floor(t*3)+10*j,.65,'#9fffff','#b77eff');
        for(let i=0;i<9;i++) {
          const u=(t*.33+i*.64)%1;
          s.line([X+i*12-48,Y+60+u*108,X+i*12-48,Y+76+u*108],2,.7*(1-u),'#39fff3');
        }
      }
      for(let i=0;i<8;i++) s.shape(SIGN.star4,W*.5+cos(i*PI/4+t*.35)*97,207+sin(i*PI/4+t*.35)*97,1.6,t,1,'#eaffff',0,1,1);
    }];
  },
  venom(W) { // a snake pit: venom pool, vines, and something watching
    const drip = tiny('toxic', '#36f06c', '#b5f51d', [.12, .31, .5, .68, .87].map(u => [W * u, 175 + sin(u * 20) * 30, 0, 1, 0]), { count: 9, size: 17, spread: 330, v: .5 }), bub = tiny('bubbles', '#8dffac', '#36f06c', row(14, 0, W, 560), { count: 26, size: 12, spread: 90, v: .5 });
    return [(s, x) => {
      sky(x, W, '#03110a', '#072415', '#0b3a1f'); s.fill(ridge(W, 400, 170, 9, 4), 1, '#06200f');
      for (let i = 0; i < 9; i++) { const X = W * (i + .5) / 9, l = 90 + hash(i, 2) * 130; s.fill([X - 46, -5, X + 46, -5, X + 8, l, X, l + 24, X - 8, l], 1, i % 2 ? '#041709' : '#05200e'); }
      for (let i = 0; i < 12; i++) { const X = hash(i, 8) * W, l = 120 + hash(i, 9) * 160, p = []; for (let k = 0; k <= 10; k++) p.push(X + sin(k * .8 + i) * 12, l * k / 10); s.line(p, 5, 1, '#0d4a24'); for (let k = 2; k < 10; k += 2) s.shape(SIGN.leaf, p[k * 2] + 8, p[k * 2 + 1], 2.2, .6 + (k % 4) * .5, 1, '#13693a', 0, 1, 1); }
      cavern(s, W);
      s.fill(ridge(W, 535, 8, 7, 1, true), 1, '#15803a'); s.fill(ridge(W, 552, 6, 9, 3, true), 1, '#1fae4d');
    }, (s, x, t) => {
      s.soft(W * .5, 640, W * .55, .3 + .06 * sin(t), '#36f06c'); for (let i = 0; i < 6; i++) { const k = (t * .16 + i / 6) % 1; s.shape(circ(5), W * hash(i, 4), 565, 3 + k * 14, 0, (1 - k) * .6, '#b5ffc6', .25 / (1 + k), 1, .18); }
      const o = t % 9 < .25 ? .08 : 1, g = sin(t * .5) * .8; for (const d of [-1, 1]) { s.soft(W * .74 + d * 62, 330, 80, .35, '#b5f51d'); eye(s, W * .74 + d * 62, 330, 38, o * .8, 1, '#b5f51d', '#36a012', g, .2); } emitParts(s, drip, t); emitParts(s, bub, t);
    }];
  },
  slime(W) { // a lab where things float in tanks
    const bub = tiny('bubbles', '#e4ff8a', '#b5f51d', row(16, 0, W, 520), { count: 34, size: 20, spread: 150, v: .5 });
    const ooze = (s, t, y, amp, n, c, seed) => { const p = [-10, -10]; for (let i = 0; i <= n * 6; i++) { const u = i / (n * 6), k = floor(u * n), l = hash(k, seed) * amp * (.8 + .2 * sin(t * .5 + k * 2)); p.push(u * (W + 20) - 10, y + l * abs(sin(PI * (u * n - k))) ** 1.6); } p.push(W + 10, -10); s.fill(p, 1, c); };
    return [(s, x) => { sky(x, W, '#0b1003', '#1a2408', '#2a3b0b'); for (let i = 0; i < 4; i++) { const X = W * (i + .5) / 4; s.rect(X - 60, 330, 120, 200, 1, '#1a2410'); s.rect(X - 48, 350, 96, 170, 1, '#39520f'); s.rect(X - 70, 320, 140, 16, 1, '#2b3a18'); s.soft(X, 440, 90, .35, '#b5f51d'); s.rect(X - 40, 360, 10, 150, .25, '#f3fbe0'); } detail.lab(s, W); }, (s, x, t) => {
      ['skull', 'duck', 'fish', 'robot'].forEach((k, i) => { const X = W * (i + .5) / 4; fig(s, F[k], X + sin(t * .6 + i) * 10, 440 + sin(t * .8 + i * 2) * 26, 7, sin(t * .4 + i) * .5, .75, '#d8f58c', '#7fae1b'); }); ooze(s, t, 20, 190, 11, '#4d6e10', 3); ooze(s, t + 3, 4, 150, 8, '#8fc41c', 7);
      const p = [-10, 610]; for (let i = 0; i <= 40; i++) p.push(i / 40 * (W + 20) - 10, 530 + sin(i * .6 + t * 1.2) * 7 + sin(i * .27 - t) * 6); p.push(W + 10, 610); s.fill(p, 1, '#9ad31c'); emitParts(s, bub, t);
      for (let i = 0; i < 5; i++) { const X = W * hash(i, 6), o = sin(t * .7 + i * 2) > -.3 ? 1 : .05; for (const d of [-9, 9]) { s.dot(X + d, 566, 7, o, '#ffffff'); s.dot(X + d + sin(t) * 3, 566, 3, o, '#101a00'); } }
    }];
  },
  terminal(W) { // a wall of screens: DNA scan, neural network, radar, code, heartbeat
    const g = '#00ff41', d = '#0c7a2b', S = [[.03, 40, .3, 250], [.36, 60, .3, 330], [.69, 30, .28, 210], [.05, 330, .28, 220], [.69, 280, .28, 260]].map(q => [q[0] * W, q[1], q[2] * W, q[3]]), net = [3, 5, 6, 5, 2].flatMap((n, l) => Array.from({ length: n }, (_, i) => [l, S[1][0] + S[1][2] * (l + .6) / 5.2, S[1][1] + 40 + (S[1][3] - 60) * (i + .5) / n]));
    const layers = [1, 2, 3, 4].map(layer => net.filter(q => q[0] === layer));
    return [(s, x) => {
      sky(x, W, '#000000', '#010a04', '#02140a'); for (let i = 0; i < 14; i++) { const X = W * (i + .5) / 14; s.line([X, 0, X, 600], 1, .5, '#06260f'); }
      for (const [X, Y, w, h] of S) { s.rect(X - 8, Y - 8, w + 16, h + 16, 1, '#0a1c10'); s.rect(X, Y, w, h, 1, '#010a04'); s.line([X, Y, X + w, Y, X + w, Y + h, X, Y + h], 2, 1, d, true); s.rect(X, Y, w, 18, 1, '#06300f'); for (let i = 0; i < 3; i++) s.dot(X + 12 + i * 13, Y + 9, 3.5, 1, i ? d : g); }
      s.rect(W * .36, 440, W * .3, 90, 1, '#07180c'); for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) s.rect(W * .365 + i * W * .0208, 447 + r * 20, W * .017, 15, 1, '#0d3a1b'); for (const [a, b, l] of net) for (const [c, e, f] of net) if (c === a + 1) s.line([b, l, e, f], .8, .5, d);
      detail.consoleRoom(s, W, S);
    }, (s, x, t) => {
      { const [X, Y, w, h] = S[0], m = Y + h / 2 + 8, sc = X + 14 + (sin(t * .7) * .5 + .5) * (w - 28); for (let i = 0; i < 26; i++) { const u = i / 25, px = X + 16 + u * (w - 32), a = u * 9 + t * 1.6, y1 = m + sin(a) * h * .3, y2 = m - sin(a) * h * .3, on = abs(px - sc) < 22; s.line([px, y1, px, y2], 1.6, on ? 1 : .45, on ? '#d9ffe3' : d); s.dot(px, y1, 3 + cos(a) * 1.4, 1, on ? '#ffffff' : g); s.dot(px, y2, 3 - cos(a) * 1.4, 1, on ? '#ffffff' : '#17b53c'); } s.rect(sc - 1, Y + 20, 2, h - 22, .9, g); s.soft(sc, m, 46, .35, g); }
      for (const [l, X, Y] of net) { const k = sin(t * 2.2 - l * 1.1 + Y) * .5 + .5; s.soft(X, Y, 15, k * .7, g); s.dot(X, Y, 5, 1, k > .6 ? '#d9ffe3' : g); } for (let i = 0; i < 16; i++) { const u = t * .55 + hash(i, 1), k = u % 1, n = floor(u) * 31 + i, A = net[floor(hash(n, 2) * 19)], B = layers[A[0]], C = B[floor(hash(n, 3) * B.length)]; if (C) s.dot(lerp(A[1], C[1], k), lerp(A[2], C[2], k), 2.6, 1, '#ffffff'); }
      { const [X, Y, w, h] = S[2], cx = X + w / 2, cy = Y + h / 2 + 8, r = min(w, h) * .4, a = t * 1.1; for (const k of [.33, .66, 1]) s.ring(cx, cy, r * k, 1.2, .8, d); for (let i = 0; i < 12; i++) s.line([cx, cy, cx + cos(a - i * .05) * r, cy + sin(a - i * .05) * r], 3, .5 * (1 - i / 12), g); for (let i = 0; i < 5; i++) { const b = hash(i, 4) * TAU, f = 1 - mod(a - b, TAU) / TAU; s.dot(cx + cos(b) * r * hash(i, 5), cy + sin(b) * r * hash(i, 5), 4, f, g); } }
      { const [X, Y, w, h] = S[3]; for (let i = 0; i < 13; i++) { const sc = floor(t * 3) + i, l = hash(sc, 2); s.rect(X + 12 + (hash(sc, 3) > .6 ? 18 : 0), Y + 28 + i * (h - 34) / 13, l * (w - 60) + 10, 5, i === 12 ? 1 : .6, l > .8 ? '#b9ffcb' : g); } }
      { const [X, Y, w, h] = S[4], p = []; for (let i = 0; i <= 60; i++) { const u = i / 60, v = mod(u * 2.4 - t * .5, 1); p.push(X + 8 + u * (w - 16), Y + 80 - (v > .4 && v < .46 ? 46 : v >= .46 && v < .5 ? -24 : 0)); } s.line(p, 2, 1, g); for (let i = 0; i < 12; i++) { const k = (.3 + .7 * abs(sin(t * 1.3 + i * 1.7))) * (h - 170); s.rect(X + 12 + i * (w - 20) / 12, Y + h - 10 - k, (w - 20) / 12 - 5, k, .75, i % 3 ? d : g); } }
    }];
  },
  forest(W) {
    const eyes = tiny('eyes', '#d6ffe9', '#2fbf7f', Array.from({ length: 22 }, (_, i) => [hash(i, 1) * W, 300 + hash(i, 2) * 190, 0, 0, 0]), { count: 34, size: 17, spread: 20, v: .5 }), fly = tiny('fireflies', '#c8ff8a', '#6df2b0', row(16, 0, W, 430), { count: 26, size: 9, spread: 200, v: .4 }), leaf = tiny('wind', '#6df2b0', '#2b8f62', row(8, -60, W * .7, 260, 1, 0), { count: 14, size: 10, spread: 260, v: .4 });
    return [(s, x) => {
      sky(x, W, '#06140f', '#0f3325', '#1d5a41'); s.soft(W * .72, 150, 230, .5, '#b9ffe0'); s.dot(W * .72, 150, 72, 1, '#dcfff0'); for (const [a, b, r] of [[-22, -16, 14], [26, 14, 10], [-4, 32, 8]]) s.dot(W * .72 + a, 150 + b, r, .25, '#6db899');
      for (let l = 0; l < 3; l++) for (let i = 0; i < 9 - l; i++) tree(s, W * (i + hash(i, l) * .8) / (8 - l), 560 + l * 20, [350, 440, 560][l], [11, 18, 30][l], ['#15442f', '#0c2c1e', '#05150e'][l], i + l * 9); s.fill(ridge(W, 560, 10, 9, 2, true), 1, '#04120b'); mushrooms(s, W);
    }, (s, x, t) => { emitParts(s, eyes, t); for (let i = 0; i < 9; i++) s.soft(mod(i * 190 + t * (8 + i * 2), W + 500) - 250, 520 + sin(t * .3 + i) * 20, 190, .16, '#a9e8cc'); emitParts(s, fly, t); emitParts(s, leaf, t); }];
  },
  necro(W) { // a graveyard ritual
    const gh = tiny('ghosts', '#d9ffe2', '#5dff7f', row(9, W * .1, W * .9, 500), { count: 22, size: 26, spread: 330, v: .4 }), C = W * .5;
    return [(s, x) => {
      sky(x, W, '#0a0612', '#2a1547', '#51297a'); s.soft(C, 470, 380, .4, '#5dff7f'); s.fill(ridge(W, 420, 110, 11, 6), 1, '#1d0f33'); tree(s, W * .1, 560, 420, 24, '#0c0616', 3); tree(s, W * .93, 560, 350, 20, '#0c0616', 8); s.fill(ridge(W, 500, 14, 6, 1, true), 1, '#140a22');
      detail.crypt(s, W);
      for (let i = 0; i < 9; i++) { const X = W * (i + .6) / 9.4, z = 5 + hash(i, 3) * 4, Y = 500 + hash(i, 4) * 26; if (abs(X - C) < 130) continue; s.shape(i % 3 ? 'M-3 5V-2A3 3 0 0 1 3 -2V5Z' : 'M-1 5V-.5H-3.500V-2.500H-1V-5H1V-2.500H3.500V-.5H1V5Z', X, Y, z, (hash(i, 5) - .5) * .25, 1, '#33204f', 0, 1, 1); if (i % 3) s.shape('M0 -3V1M-1.200 -1.700H1.200', X, Y, z, 0, 1, '#150b24', .6, 1, 1); }
    }, (s, x, t) => {
      const z = 26 + sin(t) * .8, Y = 385 + sin(t * 1.2) * 14; for (const [d, w] of [[circ(5), .25], [circ(4.2), .12]]) s.shape(d, C, 520, z, 0, 1, '#5dff7f', w, 1, .26); for (const [n, k, r, a] of [[7, 3, 4.2, t * .25], [3, 1, 2.3, -t * .5]]) { const p = []; for (let i = 0; i < n; i++) p.push(C + cos(a + i * k * TAU / n) * r * z, 520 + sin(a + i * k * TAU / n) * r * z * .26); s.line(p, 4, 1, '#5dff7f', true); }
      s.soft(C, 515, 200, .35 + .1 * sin(t * 2), '#5dff7f'); fig(s, F.skull, C, Y, 13, sin(t * .7) * .12, 1, '#efe8fb', '#5dff7f'); for (const d of [-23, 23]) s.soft(C + d, Y - 7, 24, 1, '#5dff7f');
      for (let i = 0; i < 8; i++) { const b = i * TAU / 8 + t * .2, X = C + cos(b) * 190, Y = 505 + sin(b) * 46; s.rect(X - 4, Y - 14, 8, 22, 1, '#e8dcc0'); s.soft(X, Y - 22, 22, .6, '#5dff7f'); s.shape(SIGN.flame, X, Y - 22, 1.7 + .2 * sin(t * 8 + i), 0, 1, '#b7ffc6', 0, 1, 1); } emitParts(s, gh, t);
    }];
  },
  ember(W) { // volcanoes, lava, dragons in the sky and a nest of dragon eggs
    const V = [[.2, 250, 230], [.56, 170, 310], [.9, 300, 190]].map(q => [q[0] * W, q[1], q[2]]), up = V.map(([X, Y], i) => tiny('embers', '#ffc21a', '#ff5a1f', row(5, X - 22, X + 22, Y), { form: 'fountain', count: 34 - i * 6, size: 12, spread: 190 - i * 25, v: .7, seed: i })), sm = V.map(([X, Y]) => tiny('smoke', '#5c3a30', '#8a3a20', row(4, X - 20, X + 20, Y - 10), { count: 10, size: 17, spread: 190, v: .35 })), air = tiny('embers', '#ff9a1f', '#ff4a1f', row(16, 0, W, 590), { count: 36, size: 6, spread: 520, v: .4 }), N = W * .35;
    return [(s, x) => { sky(x, W, '#180503', '#4a1208', '#a8360f'); V.forEach(([X, Y, w], i) => { s.soft(X, Y, 170, .7, '#ff6a1f'); s.fill([X - w, 610, X - w * .45, lerp(Y, 600, .45), X - 30, Y, X - 10, Y + 9, X + 12, Y + 5, X + 30, Y, X + w * .5, lerp(Y, 600, .5), X + w, 610], 1, ['#2b0f0a', '#230b07', '#32120c'][i]); }); s.fill(ridge(W, 540, 12, 8, 2, true), 1, '#120503'); detail.basalt(s, W, V, N); }, (s, x, t) => {
      V.forEach(([X, Y], i) => { emitParts(s, sm[i], t); s.soft(X, Y, 70 + 12 * sin(t * 2 + i), .8, '#ff8a1f'); for (const [d, l] of [[-16, 150], [6, 230], [20, 110]]) { const p = []; for (let k = 0; k <= 9; k++) p.push(X + d + d * k * .5 + sin(k * 1.4 + i + d) * 9, Y + 4 + l * k / 9); s.line(p, 9, 1, '#ff4a14'); s.line(p, 4, .6 + .4 * sin(t * 3 + d), '#ffd04a'); } emitParts(s, up[i], t); });
      for (let i = 0; i < 2; i++) { const k = mod(t * .035 + i * .5, 1), X = k * (W + 200) - 100, Y = 110 + i * 60 + sin(t * .8 + i) * 20; detail.dragon(s, X, Y, 1 - i * .25, t * 4 + i); }
      s.soft(N, 530, 170, .5 + .1 * sin(t * 1.5), '#ff7a2f'); for (let i = 0; i < 5; i++) { const wob = sin(t * .9 + i * 1.8) > .82 ? sin(t * 26) * .12 : 0, X = N + (i - 2) * 42, Y = 514 - (i % 2) * 14; s.shape('M0 -5C2.600 -5 3.600 -1 3.600 1.400C3.600 3.800 2 5 0 5C-2 5 -3.600 3.800 -3.600 1.400C-3.600 -1 -2.600 -5 0 -5Z', X, Y, 8, wob, 1, ['#c23a1a', '#36a05a', '#8a3ad0', '#e0a020', '#3a7ad0'][i], 0, 1, 1); for (const [a, b] of [[-8, -6], [8, 2], [-4, 14], [5, -20]]) s.dot(X + a, Y + b, 3.4, .35, '#ffffff'); }
      for (let i = 0; i < 26; i++) { const X = N + (i - 12.5) * 11; s.line([X - 24, 560 - hash(i, 1) * 26, X + 24, 548 + hash(i, 2) * 22], 6, 1, i % 3 ? '#3b1a0e' : '#5a2a14'); } emitParts(s, air, t);
    }];
  },
  blood(W) { // a vampire castle under a red moon
    const bats = tiny('bats', '#1c0408', '#1c0408', row(9, W * .15, W * .7, 330), { count: 34, size: 44, spread: 420, v: .35 }), M = W * .62;
    return [(s, x) => {
      sky(x, W, '#0d0204', '#3a0810', '#7a1420'); s.soft(M, 230, 400, .7, '#ff4559'); s.dot(M, 230, 165, 1, '#ff5a66'); for (const [a, b, r] of [[-60, -50, 34], [50, 40, 26], [10, -90, 16], [80, -50, 18], [-40, 70, 22]]) s.dot(M + a, 230 + b, r, .25, '#8a0f20'); s.fill(ridge(W, 480, 70, 13, 5), 1, '#24050a');
      const towers = [[-130, 46, 190, 1.9], [-70, 60, 250, 1.7], [0, 90, 310, 1.5], [75, 56, 230, 1.8], [135, 44, 170, 2]];
      for (const [a, w, h, k] of towers) { const X = W * .22 + a; s.rect(X - w / 2, 560 - h, w, h + 60, 1, '#120205'); s.fill([X - w * .7, 560 - h, X, 560 - h - w * k, X + w * .7, 560 - h], 1, '#120205'); for (let j = 0; j < h / 80; j++) s.rect(X - 5, 575 - h + j * 62, 10, 20, hash(j, floor(X)) * .5 + .5, j % 2 ? '#ffb04a' : '#ff5a3a'); } detail.citadel(s, W, M, towers); s.fill(ridge(W, 560, 12, 7, 3, true), 1, '#0a0103');
    }, (s, x, t) => { for (let i = 0; i < 8; i++) s.soft(mod(i * 210 - t * (7 + i), W + 500) - 250, 250 + (i % 4) * 70, 170, .2, '#5a0a18'); emitParts(s, bats, t); for (let i = 0; i < 6; i++) s.soft(mod(i * 260 + t * 12, W + 500) - 250, 580, 200, .25, '#c22a3a'); }];
  },
  ocean(W) { // a shipwreck, jellyfish and an anglerfish
    const bub = tiny('bubbles', '#c8f2ff', '#35d4ff', row(9, 0, W, 560), { count: 40, size: 13, spread: 480, v: .45 }), A = W * .84;
    return [(s, x) => { sky(x, W, '#0d5a7a', '#083048', '#020c16'); s.fill(ridge(W, 480, 60, 9, 8), 1, '#04202f'); s.shape('M-5 1L-4 -1H3L5 -3L4.500 2L3 4H-3.500Z', W * .2, 490, 34, .12, 1, '#0a1a20', 0, 1, 1); for (const a of [-60, 20]) s.line([W * .2 + a, 470, W * .2 + a - 18, 330], 8, 1, '#0a1a20'); s.fill(ridge(W, 560, 12, 8, 1, true), 1, '#0b1c24'); reef(s, W); }, (s, x, t) => {
      for (let i = 0; i < 6; i++) { const X = W * (i + .5) / 6 + sin(t * .3 + i) * 30; s.fill([X - 14, -5, X + 22, -5, X + 110, 520, X - 40, 520], .05 + .025 * sin(t * .7 + i * 2), '#b8f0ff'); } for (let i = 0; i < 18; i++) sway(s, W * hash(i, 3), 590, 90 + hash(i, 4) * 170, 8, t * .9 + i, i % 2 ? '#0e5a46' : '#127a58');
      for (let i = 0; i < 4; i++) { const X = W * (.3 + i * .16) + sin(t * .25 + i * 2) * 40, Y = 170 + i * 45 + sin(t * .5 + i) * 34, p = 1 + .12 * sin(t * 2 + i), c = ['#c98aff', '#6df2ff', '#ff8ad0', '#8affc8'][i]; s.soft(X, Y, 70, .45, c); s.shape('M-5 1C-5 -6 5 -6 5 1Q2.500 -.5 0 1Q-2.500 -.5 -5 1Z', X, Y, 5.5, 0, .85, c, 0, p, 2 - p); for (let k = -2; k < 3; k++) { const q = []; for (let j = 0; j < 7; j++) q.push(X + k * 9 + sin(t * 2 + j * .8 + k) * 5, Y + 6 + j * 10); s.line(q, 2, .7, c); } }
      for (let i = 0; i < 14; i++) { const k = i < 7 ? 1 : -1, X = mod(k * t * 26 + i * 37 + (i < 7 ? 0 : 400), W + 260) - 130, Y = (i < 7 ? 300 : 415) + sin(t + i) * 8 + (i % 3) * 22; fig(s, F.fish, X, Y, 2.6, 0, .9, i < 7 ? '#ffc04a' : '#35d4ff', '#ffffff', k); }
      const Y = 480 + sin(t * .6) * 12; fig(s, F.fish, A, Y, 14, 0, 1, '#123a4a', '#123a4a', -1); s.line([A - 20, Y - 36, A - 60, Y - 74, A - 88, Y - 34], 3, 1, '#1d566c'); s.soft(A - 88, Y - 28, 70 + 8 * sin(t * 3), .9, '#b8fff0'); s.dot(A - 88, Y - 28, 8, 1, '#f0fffb'); s.dot(A - 34, Y - 8, 8, 1, '#ffffff'); for (let i = 0; i < 4; i++) s.fill([A - 62 + i * 9, Y + 8, A - 54 + i * 9, Y + 8, A - 58 + i * 9, Y + 22], 1, '#ffffff'); emitParts(s, bub, t);
    }];
  },
  meadow(W) {
    const pet = tiny('wind', '#0a8a3a', '#ffffff', row(8, -60, W * .6, 260, 1, 0), { count: 10, size: 9, spread: 260, v: .35 });
    return [(s, x) => { sky(x, W, '#8fd4f2', '#c8eef7', '#eafbe8'); s.fill(ridge(W, 400, 36, 7, 1, true), 1, '#a9d9a0'); detail.meadowHills(s, W); s.fill(ridge(W, 460, 30, 6, 4, true), 1, '#83c77e'); s.fill(ridge(W, 520, 20, 8, 2, true), 1, '#5cb062'); detail.cottage(s, W);
      for (const u of [.02, .10, .19, .59, .83, .96]) { const X = W * u, Y = 421 + hash(Math.round(u * 100), 6) * 36; s.rect(X - 5, Y, 10, 46, 1, '#8a5a33'); for (const [a, b, r] of [[-18, 0, 24], [18, 0, 24], [0, -22, 28]]) s.dot(X + a, Y + b, r, 1, '#3f9a4a'); } }, (s, x, t) => {
      detail.sails(s, W, t);
      s.soft(W * .82, 110, 190, .9, '#fff3b0'); s.shape(RAY, W * .82, 110, 15, t * .1, .8, '#ffe27a', 0, 1, 1); s.dot(W * .82, 110, 56, 1, '#ffd23f'); for (let i = 0; i < 5; i++) fig(s, F.cloud, mod(i * 290 + t * (6 + i * 2), W + 300) - 150, 70 + (i % 3) * 62, 15 + i * 2, 0, .92, '#ffffff', '#ffffff');
      for (let i = 0; i < 36; i++) { const X = W * hash(i, 1), Y = 540 + hash(i, 2) * 46, w = sin(t * 1.3 + X * .01) * 5; s.line([X, Y + 22, X + w, Y], 2.5, 1, '#2f8a45'); for (let k = 0; k < 5; k++) s.dot(X + w + cos(k * TAU / 5) * 5, Y + sin(k * TAU / 5) * 5, 4, 1, ['#ff6fa0', '#ffffff', '#b07aff', '#ff9a4a'][i % 4]); s.dot(X + w, Y, 3.4, 1, '#ffd23f'); }
      for (let i = 0; i < 5; i++) s.shape('M0 0C-1 -5 -5 -5 -5 -2C-5 0 -2 1 0 0C-3 1 -4 4 -2 4.500C-.5 4.500 0 2 0 0C1 -5 5 -5 5 -2C5 0 2 1 0 0C3 1 4 4 2 4.500C.5 4.500 0 2 0 0Z', W * (.15 + i * .17) + sin(t * .6 + i * 2) * 60, 430 + sin(t * 1.1 + i) * 50, 2.6, sin(t + i) * .3, 1, ['#ff7a2f', '#2766ff', '#c23bff', '#ffc21a', '#ff4fa3'][i], 0, .3 + .7 * abs(sin(t * 7 + i)), 1); emitParts(s, pet, t);
    }];
  },
  storm(W) { // the lightning glows softly and never flashes the whole screen
    const wind = tiny('wind', '#8a9ab8', '#c8d4ec', row(7, -80, W * .6, 420, 1, 0), { count: 20, size: 10, spread: 330, v: .9 });
    return [(s, x) => { sky(x, W, '#0a0e18', '#25304a', '#50628a'); s.fill(ridge(W, 400, 230, 9, 2), 1, '#1c2740'); s.fill(ridge(W, 480, 190, 11, 7), 1, '#121a2c'); detail.railway(s, W); for (let i = 0; i < 11; i++) s.shape('M-1 5V1L-2.500 1L-1 -1.500L-2 -1.500L0 -5L2 -1.500L1 -1.500L2.500 1L1 1V5Z', W * (i + .5) / 11 + hash(i, 4) * 40, 570 - hash(i, 5) * 20, 8 + hash(i, 6) * 5, 0, 1, '#0a0f1a', 0, 1, 1); s.fill(ridge(W, 580, 8, 9, 3, true), 1, '#080c15'); }, (s, x, t, route) => {
      detail.train(s, W, t, route);
      for (let j = 0; j < 2; j++) { const u = t / 2.6 + j * .55, k = floor(u), a = (u - k) * 2.6; if (a > .9 || hash(k, j + 3) < .25) continue; const X = W * lerp(.1, .9, hash(k, j)), al = (1 - a / .9) ** 1.5 * min(1, a * 8); s.soft(X, 90, 260, al * .5, '#fff3b0'); bolt(s, X, 80, X + (hash(k, 7) - .5) * 200, 350 + hash(k, 8) * 120, k * 7 + j, al, '#ffffff', '#ffe14a'); }
      for (let i = 0; i < 16; i++) s.soft(mod(i * 120 + t * (9 + i % 5 * 4), W + 400) - 200, 40 + (i % 3) * 34, 170, .75, i % 2 ? '#1a2236' : '#2c3854'); for (let i = 0; i < 70; i++) { const k = (t * 1.5 + hash(i, 1)) % 1, X = hash(i, 2) * (W + 100) - k * 60; s.line([X, k * 640, X - 5, k * 640 + 22], 1.5, .4, '#b8c8ea'); } emitParts(s, wind, t);
    }];
  },
  clock(W) { // the clock shows the real time
    const G = Array.from({ length: 13 }, (_, i) => [W * (i % 5 + .2 + hash(i, 1) * .6) / 5, 70 + floor(i / 5) * 215 + hash(i, 2) * 70, 9 + hash(i, 3) * 15, i % 3])
      .filter(([x, y, z]) => hypot(abs(x - W / 2) - W * .305, y - 258) >= 78 + z * 4);
    const C = W * .5, st = tiny('smoke', '#b8a284', '#8a7a60', row(3, W * .1, W * .12, 560), { count: 9, size: 13, spread: 300, v: .4 });
    return [(s, x) => { sky(x, W, '#150e06', '#2e2010', '#4d3517'); for (let i = 0; i < 8; i++) { s.rect(W * i / 8, 0, 4, 600, .5, '#120b04'); for (let k = 0; k < 9; k++) s.dot(W * i / 8 + 14, 30 + k * 68, 4, .7, '#7a5a2a'); } s.rect(W * .08, 330, W * .06, 280, 1, '#5a3d18'); s.rect(W * .075, 320, W * .07, 16, 1, '#8a6228'); for (const y of [60, 585]) { s.line([0, y, W, y], 16, 1, '#6b4a1e'); s.line([0, y - 4, W, y - 4], 4, .6, '#d69a4a'); } detail.orrery(s, W); }, (s, x, t) => {
      G.forEach(([X, Y, z, k], i) => { const a = (i % 2 ? -1 : 1) * t * 6 / z; s.shape(COGS[k], X + 5, Y + 6, z, a, .4, '#000000', 0, 1, 1); s.shape(COGS[k], X, Y, z, a, 1, ['#8a5f24', '#b57f35', '#6a4a22', '#a0522d'][i % 4], 0, 1, 1); }); emitParts(s, st, t);
      const n = new Date(), sec = n.getSeconds(), m = n.getMinutes() + sec / 60, p = sin(t * 2.4) * .3, bx = C + sin(p) * 250, by = 300 + cos(p) * 250; s.line([C, 300, bx, by], 9, 1, '#d69a4a'); s.dot(bx, by, 34, 1, '#e8a33d'); s.dot(bx - 9, by - 8, 10, .5, '#fff0c8'); s.shape(RAY, C, 300, 35, t * .12, 1, '#8a5f24', 0, 1, 1); s.dot(C, 300, 138, 1, '#f4e6c4'); s.ring(C, 300, 138, 8, 1, '#3a2610'); detail.clockTrim(s, C);
      for (let i = 0; i < 12; i++) { const a = i * PI / 6; s.line([C + sin(a) * 106, 300 - cos(a) * 106, C + sin(a) * 125, 300 - cos(a) * 125], i % 3 ? 4 : 9, 1, '#3a2610'); } for (const [a, l, w, c] of [[(n.getHours() % 12 + m / 60) * PI / 6, 66, 11, '#3a2610'], [m * PI / 30, 100, 7, '#3a2610'], [sec * PI / 30, 108, 3, '#c22a1a']]) s.line([C - sin(a) * 16, 300 + cos(a) * 16, C + sin(a) * l, 300 - cos(a) * l], w, 1, c); s.dot(C, 300, 9, 1, '#e8a33d');
    }];
  },
  ice(W) { // northern lights over an ice castle
    const sn = tiny('snow', '#ffffff', '#9be8ff', row(18, -40, W, 60), { count: 80, size: 15, spread: 620, v: .3 });
    return [(s, x) => {
      sky(x, W, '#04101c', '#0c3148', '#2a6f8f'); far(W, 70, 3, (X, Y, r) => s.dot(X, Y * .5, .8 + r * 1.4, .8, '#ffffff')); s.fill(ridge(W, 430, 220, 9, 4), 1, '#2c6c8c'); s.fill(ridge(W, 490, 170, 13, 9), 1, '#4d9bb8'); const X = W * .74;
      const spires = [[-95, 44, 190], [-50, 54, 250], [0, 70, 330], [52, 52, 240], [98, 42, 180]];
      for (const [a, w, h] of spires) { s.fill([X + a - w / 2, 560, X + a - w / 2, 560 - h * .7, X + a, 560 - h, X + a + w / 2, 560 - h * .7, X + a + w / 2, 560], 1, '#9be0f5'); s.fill([X + a, 560, X + a, 560 - h, X + a + w / 2, 560 - h * .7, X + a + w / 2, 560], 1, '#6cbcd8'); s.soft(X + a, 585 - h * .6, 14, .9, '#fff3b0'); } s.fill(ridge(W, 545, 12, 7, 2, true), 1, '#d8f4ff'); detail.frost(s, W, spires);
    }, (s, x, t) => { for (let l = 0; l < 3; l++) { const n = 34, w = W / n; for (let i = 0; i < n; i++) { const u = i / n, Y = 120 + l * 34 + sin(u * 7 + t * .35 + l * 2) * 42, a = (.5 + .5 * sin(u * 11 - t * .6 + l)) * .2; for (const [d, k] of [[-95, .35], [-55, .7], [-15, 1]]) s.rect(i * w, Y + d, w, 40, a * k, ['#5dffb0', '#35d4ff', '#a78bff'][l]); } } emitParts(s, sn, t); }];
  },
  arcade(W) {
    const C = W * .5, Y0 = 370, inv = ['00100000100', '10010001001', '10111111101', '11101110111', '11111111111', '01111111110', '00100000100', '01000000010'];
    return [(s, x) => {
      sky(x, W, '#0a0220', '#3a0a5a', '#c2267a'); far(W, 90, 5, (X, Y, r) => s.dot(X, Y * .5, .8 + r * 1.5, .9, r > .7 ? '#6df2ff' : '#ffffff')); s.soft(C, 290, 330, .7, '#ff4fd8'); x.globalAlpha = 1; const g = x.createLinearGradient(0, 140, 0, 400); g.addColorStop(0, '#ffe14a'); g.addColorStop(1, '#ff2f8a'); x.fillStyle = g; x.save(); x.beginPath(); x.arc(C, 285, 135, 0, TAU); x.clip(); for (let i = 0, y = 150; i < 12; i++) { const h = 28 - i * 1.6; x.fillRect(C - 140, y, 280, h); y += h + i * 1.1; } x.restore();
      for (let i = 0; i < 26; i++) { const X = W * i / 26, h = 40 + hash(i, 2) * 130 * (abs(X - C) > 130 ? 1 : .35); s.rect(X, Y0 - h, W / 26 + 1, h, 1, '#140528'); for (let k = 0; k < h / 16 - 1; k++) for (let j = 0; j < 3; j++) if (hash(i * 9 + k, j) > .55) s.rect(X + 5 + j * 12, Y0 - h + 6 + k * 16, 5, 7, .9, hash(k, i + j) > .5 ? '#6df2ff' : '#ff4fd8'); } s.rect(0, Y0, W, 240, 1, '#12031f'); detail.boulevard(s, W);
    }, (s, x, t) => {
      for (let i = -14; i <= 14; i++) s.line([C + i * 34, Y0, C + i * 190, 610], 1.6, .85, '#ff4fd8'); for (let i = 0; i < 11; i++) { const k = (i + (t * .8) % 1) / 11, y = Y0 + k * k * 240; s.line([0, y, W, y], 1 + k * 2, .3 + k * .7, '#6df2ff'); } s.line([0, Y0, W, Y0], 3, 1, '#6df2ff'); detail.roadster(s, C);
      for (let r = 0; r < 2; r++) for (let n = 0; n < 6; n++) { const X = W * .12 + n * W * .14 + floor(sin(t * .5) * 8) * 8, Y = 46 + r * 62; inv.forEach((l, j) => [...l].forEach((c, i) => { if (c === '1' && !(j === 7 && (i + floor(t * 2)) % 2)) s.rect(X + i * 4, Y + j * 4, 4.2, 4.2, .9, r ? '#6df2ff' : '#b5f51d'); })); }
    }];
  },
  space(W) { // a black hole eating a star
    const C = W * .64, Y0 = 265, P = W * .17;
    return [(s, x) => { sky(x, W, '#020208', '#0b0820', '#1a0f38'); for (let i = 0; i < 9; i++) s.soft(W * hash(i, 4), 600 * hash(i, 5), 260, .16, ['#7a3cff', '#2766ff', '#c23bff'][i % 3]); far(W, 240, 7, (X, Y, r) => s.dot(X, Y, .5 + r * r * 1.9, .5 + r * .5, r > .9 ? '#ffe98a' : r > .8 ? '#8ad4ff' : '#ffffff')); s.soft(P, 440, 170, .4, '#35d4ff'); s.dot(P, 440, 78, 1, '#1d6a9a'); for (const [y, w] of [[-34, 62], [-8, 72], [20, 68], [46, 50]]) s.line([P - w, 440 + y, P + w, 440 + y + 4], 9, .35, '#8ae0ff'); s.shape(circ(5), P, 440, 27, -.35, .9, '#b8d8ff', .4, 1, .24); s.shape('M-5 0A5 5 0 0 1 5 0Z', P, 440, 15.6, -.35, 1, '#1d6a9a', 0, 1, 1); detail.orbit(s, W, P); }, (s, x, t) => {
      far(W, 26, 7, (X, Y, r, i) => s.shape(SIGN.star4, X, Y, 1.6 + r, 0, .5 + .5 * sin(t * 2 + i * 2), '#ffffff', 0, 1, 1)); s.soft(C, Y0, 300, .5, '#a78bff');
      for (const half of [0, 1]) { for (let i = 0; i < 130; i++) { const r = 95 + hash(i, 1) * 130, b = hash(i, 2) * TAU + t * 190 / r, u = hash(i, 3); if (sin(b) > 0 === !!half) s.line([C + cos(b) * r, Y0 + sin(b) * r * .24 - cos(b) * r * .12, C + cos(b - .16) * r, Y0 + sin(b - .16) * r * .24 - cos(b - .16) * r * .12], 3.4, .85, u < .4 ? '#ffc98a' : u < .7 ? '#ffffff' : '#ff8ad0'); } if (!half) { s.soft(C, Y0, 128, .9, '#ffb46a'); s.dot(C, Y0, 74, 1, '#000000'); s.ring(C, Y0, 76, 4, 1, '#fff0d8'); } }
      for (let j = 0; j < 2; j++) { const u = t / 5 + j * .5, k = floor(u), a = (u - k) * 4; if (a < 1) { const X = W * hash(k, j + 2) + a * 330, Y = 40 + 200 * hash(k, j + 5) + a * 140; s.line([X - 70, Y - 30, X, Y], 3, 1 - a, '#ffffff'); s.soft(X, Y, 16, 1 - a, '#8ad4ff'); } }
    }];
  },
  tomb(W) { // pyramids, green torches and scarabs
    const P = [[.24, 250, 200], [.6, 130, 320], [.92, 300, 170]].map(q => [q[0] * W, q[1], q[2]]), sand = tiny('wind', '#d8b45a', '#f4dc9a', row(8, -80, W * .7, 500, 1, 0), { count: 18, size: 8, spread: 330, v: .6 });
    return [(s, x) => { sky(x, W, '#070b1c', '#22304a', '#8a6a3a'); far(W, 120, 3, (X, Y, r) => s.dot(X, Y * .6, .6 + r * 1.5, .9, '#fff6d8')); s.soft(W * .1, 90, 120, .5, '#fff0c0'); s.shape(SIGN.moon, W * .1, 90, 9, .3, 1, '#fff0c0', 0, 1, 1); for (const [X, Y, w] of P) { s.fill([X - w, 540, X, Y, X + w * .25, 540], 1, '#c2963f'); s.fill([X + w * .25, 540, X, Y, X + w, 540], 1, '#7a5a22'); for (let k = 1; k < 9; k++) { const u = k / 9; s.line([X - w * u, lerp(Y, 540, u), X + w * .25 * u, lerp(Y, 540, u), X + w * u, lerp(Y, 540, u)], 1.5, .35, '#3a2a10'); } } s.fill(ridge(W, 520, 18, 6, 1, true), 1, '#a87e34'); s.fill(ridge(W, 556, 12, 8, 4, true), 1, '#5a4218'); detail.temple(s, W); }, (s, x, t) => {
      const X = P[1][0] - 12, Y = P[1][1], o = t % 11 < .3 ? .1 : 1; s.soft(X, Y + 130, 120 + 14 * sin(t * 1.4), .6, '#35e0b0'); eye(s, X, Y + 130, 44, o * .75, 1, '#eafff8', '#12a07a', sin(t * .5), 0, false); s.line([X, Y + 158, X, Y + 186], 5, o, '#35e0b0'); s.line([X + 20, Y + 156, X + 38, Y + 182, X + 54, Y + 176], 5, o, '#35e0b0');
      for (const u of [.06, .36, .8]) { const a = u * W; s.line([a, 590, a, 490], 9, 1, '#3a2610'); s.soft(a, 470, 85 + sin(t * 7 + u * 9) * 6, .6, '#35e0b0'); for (const [z, c] of [[5.6, '#12a07a'], [4, '#35e0b0'], [2.2, '#eafff8']]) s.shape(SIGN.flame, a + sin(t * 6 + u * 9) * 2, 492 - z * 4.4, z, sin(t * 5 + u * 7) * .09, 1, c, 0, 1, 1 + .1 * sin(t * 9 + u)); } emitParts(s, sand, t);
      for (let i = 0; i < 4; i++) { const a = mod(t * 22 + i * 310, W + 80) - 40, b = 575 - i % 2 * 8; for (let k = -1; k < 2; k++) s.line([a + k * 6, b + 2, a + k * 8 + sin(t * 14 + k * 2) * 3, b + 13], 2, 1, '#0a4a3c'); s.shape('M0 -5C3 -5 4 -2 4 1C4 4 2 5 0 5C-2 5 -4 4 -4 1C-4 -2 -3 -5 0 -5Z', a, b, 2.4, PI / 2, 1, '#12a080', 0, 1, 1); }
    }];
  },
};

// ---------- clicking on a scene makes something happen there ----------
export const POKE = { steam: ['smoke','bubbles','fireflies'], tesla: ['lightning','pulse','stars'], venom: ['toxic', 'eyes', 'maws'], slime: ['bubbles', 'toxic', 'ducks'], terminal: ['code', 'glitch', 'pulse'], forest: ['ghosts', 'fireflies', 'eyes'], necro: ['skulls', 'occult', 'ghosts'], ember: ['boom', 'flames', 'embers'], blood: ['bats', 'spiders', 'chains'], ocean: ['tentacles', 'bubbles'], meadow: ['ducks', 'magic', 'wind'], storm: ['lightning', 'wind'], clock: ['gears', 'sparks', 'pulse'], ice: ['snow', 'crystals'], arcade: ['glitch', 'sparks', 'stars'], space: ['stars', 'void', 'rift'], tomb: ['occult', 'spiders', 'magic'] };
export function poke(s, p, t, C) { // p = { x, y, t0, kind, n }. Says false once it is over
  const a = (t - p.t0) / 2.2; if (a >= 1) return false; const q = p.q ||= tiny(p.kind, C.ink, C.acc, Array.from({ length: 14 }, (_, i) => { const b = i * TAU / 14; return [p.x + cos(b) * 16, p.y + sin(b) * 16, cos(b), sin(b), 0]; }), { count: 34, size: 18, form: 'burst', seed: p.n });
  q.spread = 30 + 130 * (1 - (1 - a) ** 3); if (a < .4) emitParts(s, q, t); RARE[p.kind]({ s, q, t, x: p.x, y: p.y, r: 62, a, e: min(1, a * 7, (1 - a) * 5), c: C.ink, c2: C.acc, n: p.n }); return true;
}
