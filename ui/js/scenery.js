// Landmarks for the Gallery. The worker caches these on the still layer.
// Coordinates use the same 600-unit height as worlds.js.
import { hash, circ, SIGN } from './rare.js';
const { sin, cos, PI, min } = Math, TAU = 2 * PI;
const sides = [-1, 1];
function ticks(s, x, y, n, inner, outer, width, color) {
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, r = inner + (i % 5 ? (outer - inner) * .45 : 0);
    s.line([x + cos(a) * r, y + sin(a) * r, x + cos(a) * outer, y + sin(a) * outer], width, .95, color);
  }
}
const pane = 'M-5 5V-1Q-5 -4 0 -6Q5 -4 5 -1V5Z';
function windowLight(s, x, y, w, h, light, trim) {
  s.shape(pane, x, y, 1, 0, 1, trim, 0, w + .6, h + .5);
  s.shape(pane, x, y, 1, 0, 1, light, 0, w, h);
  s.line([x, y - h * 5, x, y + h * 5], 1.8, 1, trim);
  s.line([x - w * 5, y - h, x + w * 5, y - h], 1.8, 1, trim);
  s.soft(x, y, h * 9, .32, light);
}
function jewel(s, x, y, r, c, shine) {
  s.fill([x, y - r, x + r * .6, y, x, y + r, x - r * .6, y], 1, c);
  s.fill([x, y - r, x, y + r * .55, x - r * .6, y], .88, shine);
}

// Four specimen tanks share a manifold. Each branch has its own valve and pressure dial.
export function lab(s, W) {
  const steel = '#44512b', dark = '#101a0f', lime = '#ccfc46';
  function pipe(p) {
    s.line(p, 24, 1, dark); s.line(p, 17, 1, steel);
    s.line(p.map((v, i) => v - (i % 2 ? 4 : 3)), 3, .8, '#899864');
  }
  pipe([0, 207, W, 207]);
  for (let i = 0; i < 4; i++) {
    const x = W * (i + .5) / 4;
    pipe([x, 207, x, 319]);
    for (const y of [224, 298]) s.rect(x - 16, y, 32, 7, 1, '#75894a');
    s.dot(x, 261, 33, 1, dark); s.ring(x, 261, 29, 4, 1, '#819858');
    ticks(s, x, 261, 24, 17, 22, 2, lime);
    const a = -2.6 + i * .69;
    s.line([x, 261, x + cos(a) * 18, 261 + sin(a) * 18], 3, 1, '#ffaf3a'); s.dot(x, 261, 4, 1, '#ffffca');
    for (const y of [310, 511]) {
      s.rect(x - 66, y, 132, 19, 1, steel);
      for (let k = -5; k <= 5; k++) s.fill([x + k * 11 - 5, y + 16, x + k * 11 + 1, y + 3, x + k * 11 + 7, y + 3, x + k * 11 + 1, y + 16], .9, k % 2 ? dark : '#ffc143');
    }
    for (const d of sides) {
      s.line([x + d * 54, 337, x + d * 54, 507], 4, .82, '#657a38');
      for (let j = 0; j < 13; j++) s.rect(x + d * 45, 356 + 12 * j, -d * (j % 3 ? 4 : 9), 1.6, .8, lime);
    }
    s.rect(x - 20, 331, 40, 14, 1, dark);
    for (let j = 0; j <= i; j++) s.dot(x + (j - i / 2) * 8, 338, 2.5, 1, lime);
    if (i === 3) continue;
    const v = x + W / 8;
    pipe([v, 0, v, 381, x + 62, 381]);
    s.dot(v, 207, 24, 1, dark); s.ring(v, 207, 19, 5, 1, '#df7536');
    ticks(s, v, 207, 4, 0, 18, 4, '#df7536');
  }
}

export function consoleRoom(s, W, screens) {
  const green = '#1ad874', dim = '#12713f';
  for (let k = 0; k < 5; k++) {
    const [x, y, w, h] = screens[k];
    // Copper tracks behind the glass, a pixel grid and corner brackets.
    for (let i = 0; i < 4; i++) {
      const X = x + w * (.34 + i * .07), b = y + h + 12;
      s.line([X, b, X, b + 6, X - 16, b + 22], 1.6, .7, dim);
      s.dot(X - 16, b + 22, 2, 1, green);
    }
    for (let u = 16; u < w; u += 16) s.rect(x + u, y + 19, 1, h - 20, .23, dim);
    for (let v = 34; v < h; v += 16) s.rect(x + 1, y + v, w - 2, 1, .23, dim);
    for (const a of sides) for (const b of sides) {
      const X = x + (a < 0 ? 0 : w), Y = y + (b < 0 ? 0 : h);
      s.line([X - a * 13, Y, X, Y, X, Y - b * 13], 2.4, 1, green);
    }
    for (let i = 0; i < 24; i++) s.rect(x + w - 9 - i * 4, y + 6, 2, 6, hash(i, k) > .5 ? .85 : .2, green);
  }
  const [x,y,w,h] = screens[2], cx = x + w / 2, cy = y + h / 2 + 8, r = min(w,h) * .4;
  ticks(s, cx, cy, 60, r - 6, r, 1.5, green);
  s.line([cx - r, cy, cx + r, cy], 1, .8, dim); s.line([cx, cy - r, cx, cy + r], 1, .8, dim);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) {
    const X = W * (.365 + i * .0208), Y = 447 + j * 20;
    s.rect(X, Y, W * .017, 1.5, .8, green);
    for (let z = 0; z < 3; z++) s.rect(X + 4 + 3 * z, Y + 5, 2, hash(i + z * 4, j) > .5 ? 6 : 2, .7, green);
  }
  // The owl insignia on the console matches the Circuit Owl crest.
  const center = W * .51;
  for (const d of sides) {
    const x = center + d * 13;
    s.line([center, 565, x, 574, center + d*38, 542, x, 550, center, 548], 2, 1, green);
    s.ring(x, 559, 6, 2, 1, green); s.dot(x, 559, 2, 1, '#adffb5');
    s.line([center + d*34, 560, center + d*70, 560, center + d*80, 570, center + d*120, 570], 1.7, .8, dim);
    s.dot(center + d*120,570,3,1,green);
  }
  for (let i = 0; i < 32; i++) {
    const x = (i + .5) * W / 32;
    s.rect(x - 6, 582, 12, 4, .45, dim);
    s.rect(x - 6, 577, 12, 3, hash(i, 6), green);
  }
}

export function crypt(s, W) {
  const C = W / 2, violet = '#996fd4', dark = '#130a25', mint = '#7cfbb4';
  // A ruined rose window behind the drifting spirits.
  s.soft(C, 216, 210, .46, '#a05eff');
  for (const [r, c] of [[112, dark], [102, violet], [99, '#41236f']]) s.dot(C, 216, r, 1, c);
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    const X = C + cos(a) * 58, Y = 216 + sin(a) * 58;
    const p = 'M-40 0Q-10 -30 16 -13L40 0L16 13Q-10 30 -40 0Z';
    s.shape(p, X, Y, 1, a, 1, dark, 0, 1, 1);
    s.shape(p, X, Y, .83, a, 1, i % 2 ? '#8251b2' : '#426578', 0, 1, 1);
    s.dot(C + cos(a) * 78, 216 + sin(a) * 78, 4, 1, mint);
  }
  s.dot(C, 216, 32, 1, dark); s.ring(C, 216, 29, 2, 1, violet);
  s.shape(SIGN.moon, C, 216, 4, -.45, 1, mint, 0, 1, 1);
  for (const d of sides) {
    const x = C + d * 154;
    s.line([C, 69, C + d * 86, 91, x, 155, x, 471], 24, 1, dark);
    s.line([C, 80, C + d * 79, 100, x - d * 10, 160, x - d * 10, 470], 3, 1, violet);
    for (const y of [152, 180, 391, 460]) s.rect(x - 22, y, 44, 11, 1, '#55357b');
    s.fill([x - 19, 151, x, 72, x + 19, 151], 1, dark);
    for (let j = 0; j < 5; j++) jewel(s, x, 218 + j * 33, 8, '#526093', mint);
    for (let j = 1; j <= 6; j++) {
      const X = x + d * j * 19, Y = 364 + 6 * j;
      s.line([X, 501, X, Y], 4, 1, dark); jewel(s, X, Y, 11, dark, '#51326c');
    }
    s.line([x, 397, x + d * 119, 434], 6, 1, dark);
  }
}

export function basalt(s, W, vents, nest) {
  for (const [x, y, w] of vents) for (const d of sides) {
    for (let i = 0; i < 6; i++) {
      const u = i / 7, X = x + d * (28 + w * u * .77), Y = y + (540 - y) * (u + .08);
      s.fill([X, Y, X - d * w * .06, Y + 60, X + d * w * .1, Y + 50, X + d * w * .16, Y + 120], .65, i % 2 ? '#732211' : '#45120b');
      s.line([X, Y, X - d * w * .06, Y + 60, X, Y + 47], 1.8, .7, '#db571c');
    }
  }
  // A cracked volcanic shelf with a bright seam of magma and jagged pillars.
  s.soft(nest, 556, 175, .34, '#ff6510');
  for (let i = 0; i < 45; i++) {
    const x = i * W / 44, h = 48 + hash(i, 8) * 124, r = W / 82;
    if (Math.abs(x - nest) < 153) continue;
    const y = 584 - h;
    s.fill([x-r, 600, x-r, y, x, y-8, x+r, y+2, x+r, 600], 1, '#170708');
    s.fill([x-r, y, x, y+7, x, 590, x-r, 600], 1, '#3e110c');
    s.fill([x-r, y, x, y-8, x+r, y+2, x, y+7], 1, '#a63815');
    s.line([x-r, y, x, y+7, x+r, y+2], 1.6, 1, '#ff9638');
  }
  const crack = [];
  for (let i = 0; i <= 48; i++) crack.push(i * W / 48, 573 + hash(i, 12) * 23);
  for (const [w,c] of [[13,'#611208'], [6,'#ff4717'], [2,'#ffd055']]) s.line(crack, w, 1, c);
}


// The near wing folds over the body on the downstroke.
export function dragon(s, x, y, z, t) {
  const flap = sin(t), ink = '#21080b';
  const wing = 'M6 0Q-12 -43 -55 -41Q-38 -33 -43 -21Q-22 -26 -26 -10Q-9 -15 -12 2Z';
  const body = 'M-72 7Q-52 -2 -35 1L-39 -4L-25 0L-30 -8L-15 -3L-20 -12L-3 -6Q11 -1 21 -17L12 -26L29 -21L22 -30L39 -21L52 -16L50 -9L31 -10Q13 17 -18 8Q-37 0 -72 7Z';
  s.shape(wing,x+3*z,y,z,.32,1,'#50140c',0,.83,.35+.64*sin(t+.45));
  s.shape(body,x,y,z,0,1,ink,0,1,1);
  s.shape('M-72 7Q-39 0 -18 8Q13 17 31 -10L50 -9',x,y,z,0,1,'#df5620',1.4,1,1);
  s.shape(wing,x,y,z,-.07,1,ink,0,1,.32+.72*flap);
  s.shape('M6 0Q-12 -43 -55 -41M-12 -21L-43 -21M-7 -14L-26 -10',x,y,z,-.07,.85,'#bd4618',1.3,1,.32+.72*flap);
  s.dot(x+35*z,y-16*z,1.9*z,1,'#ffdd62');
  s.line([x-71*z,y+7*z,x-84*z,y+(11+sin(t)*4)*z,x-94*z,y+(8+sin(t+.5)*7)*z],2.6*z,1,ink);
}

// Castle, moon and viaduct.
export function citadel(s, W, moon, towers) {
  const C = W * .22, stone = '#300711', black = '#0f0309';
  s.ring(moon, 230, 163, 3, .6, '#ffb07d');
  s.ring(moon, 230, 178, 1.5, .42, '#ff6568');
  for (let i = 0; i < 66; i++) {
    const a = hash(i, 5) * TAU, r = hash(i, 3) * 145;
    s.dot(moon + r * cos(a), 230 + r * sin(a), 1 + 8 * hash(i, 1), .15, '#8c193b');
  }
  for (const [a, w, h, k] of towers) {
    const x = C + a, y = 560 - h, tip = y - w * k;
    s.fill([x, tip, x + w * .68, y, x, y], 1, '#520d1a');
    s.line([x, tip - 34, x, tip, x + w * .68, y], 2.5, 1, '#b23343');
    s.fill([x, tip - 34, x + 25, tip - 30, x + 44, tip - 35, x + 29, tip - 20, x, tip - 19], 1, '#af1129');
    s.rect(x - w * .64, y, w * 1.28, 6, 1, stone);
    s.rect(x + w * .28, y + 6, w * .18, h - 6, 1, stone);
    for (let j = 0; j < h / 80; j++) windowLight(s, x, y + 25 + j * 62, 1.35, 2.3, j % 2 ? '#ffb065' : '#ff5946', black);
  }
  const start = C + 125;
  for (let x = start; x < W + 88; x += 88) {
    s.shape('M0 130V0H88V130H78V78Q78 45 44 30Q10 45 10 78V130Z', x, 434, 1, 0, 1, black, 0, 1, 1);
    s.line([x, 434, x + 88, 434], 4, 1, '#611324');
    s.line([x, 430, x, 402], 4, 1, black);
    s.dot(x, 401, 4, 1, '#ffbd68'); s.soft(x, 401, 23, .6, '#ff7525');
    for (let i = 0; i < 4; i++) s.rect(x + i * 22, 427, 12, 9, 1, black);
  }
}

export function meadowHills(s, W) {
  for (const [x, y] of [[W * .33, 396], [W * .705, 406]]) {
    s.shape('M-1 1Q0 -1 1 1Z', x, y, 1, 0, 1, '#a9d9a0', 0, W * .26, 103);
    s.shape(circ(5), x, y + 12, 1, 0, .76, '#85bf79', 0, 18, 1.7);
  }
}
export function cottage(s, W) {
  const X = W * .33, Y = 404, cream = '#fff3cd', oak = '#834736';
  // The lane bends from the door between the hedges.
  s.shape('M0 0C-6 72 251 46 82 201H255C341 44 34 63 18 0Z', X, Y, 1, 0, 1, '#eac48a', 0, 1, 1);
  s.rect(X-66, Y-76, 132, 81, 1, cream); s.rect(X+25,Y-129,20,63,1,oak);
  s.fill([X-85,Y-69,X-45,Y-117,X+51,Y-117,X+85,Y-69],1,'#bb5037');
  for (let i = 0; i < 4; i++) s.rect(X-50-8*i,Y-112+i*11,104+16*i,3,1,'#f58c58');
  s.fill([X-34,Y-58,X,Y-110,X+34,Y-58],1,cream);
  s.line([X-39,Y-57,X,Y-110,X+39,Y-57],7,1,oak);
  s.dot(X,Y-75,10,1,oak); s.dot(X,Y-75,6,1,'#98e8eb');
  s.shape(pane, X+5, Y-19, 1, 0, 1, '#47868b', 0, 2.4, 4.6);
  s.dot(X+11,Y-16,2,1,'#ffc756');
  for (const d of sides) {
    windowLight(s, X+d*43, Y-34, 2, 2.2, '#f9bf62', oak);
    for (let j = 0; j < 3; j++) {
      const x = X + d * (34 + j * 22);
      s.dot(x, Y, 16, 1, '#409c54'); s.dot(x-3, Y-6, 10, 1, '#72bc55');
      s.dot(x, Y-6, 3.5, 1, '#fff3b9');
    }
    const a = W * (d < 0 ? .02 : .72);
    for (const y of [485, 501]) s.rect(a, y, W * .25, 6, 1, '#ecd4aa');
    for (let j = 0; j <= 6; j++) s.rect(a + j * W / 24, 475, 9, 46, 1, cream);
  }
  const x = W * .705;
  s.fill([x-44,412,x-22,284,x+22,284,x+44,412],1,'#fff1c9');
  s.fill([x+12,284,x+22,284,x+44,412,x+21,412],1,'#dec39d');
  s.fill([x-37,289,x,239,x+37,289],1,'#bd5539');
  windowLight(s,x,368,1.5,2.5,'#75d2d9',oak);
}
export function sails(s, W, t) {
  const x = W * .705;
  for (let i = 0; i < 4; i++) {
    const a = t * .18 + i * PI / 2;
    s.line([x,300,x+cos(a)*93,300+sin(a)*93],4,1,'#7b4a37');
    s.shape('M24 0H93V-21L24 -9Z', x, 300, 1, a, 1, '#fff7e1', 0, 1, 1);
    s.shape('M24 0H93V-21L24 -9ZM40 0V-12M57 0V-15M74 0V-18', x, 300, 1, a, 1, '#a96b47', 1.7, 1, 1);
  }
  s.dot(x,300,10,1,'#8e4832'); s.dot(x,300,5,1,'#efb750');
}

export function railway(s, W) {
  const rock = '#101728', steel = '#394865';
  // A riveted trestle crossing the valley, with the station on the right.
  for (let i = 0; i < 9; i++) {
    const x = i * W / 9, w = W / 9;
    s.line([x,557,x,395,x+w,395,x+w,557],10,1,rock);
    s.line([x,536,x+w,404,x,404,x+w,536],5,1,steel);
    s.line([x,536,x+w,404,x,404,x+w,536],2.8,1,rock);
    s.dot(x+w/2,470,5,1,steel);
    s.line([x,421,x+w,421],4,1,rock);
  }
  s.rect(0,389,W,13,1,'#080f1e'); s.rect(0,389,W,2,1,'#8299b6');
  for (let i = 0; i < 55; i++) s.rect(i*W/55,392,8,5,1,steel);
  const x = W * .82;
  s.rect(x-58,330,116,59,1,'#132038'); s.rect(x-31,288,62,100,1,rock);
  s.fill([x-78,338,x-45,309,x+45,309,x+78,338],1,'#354360');
  s.fill([x-44,291,x,254,x+44,291],1,'#354360');
  s.line([x,258,x,195],4,1,rock);
  for (const y of [218,233]) s.line([x-16,y,x+16,y],3,1,rock);
  s.soft(x,195,14,.7,'#ffb154'); s.dot(x,195,3,1,'#ffe68a');
  for (let i = -2; i <= 2; i++) windowLight(s,x+20*i,361,1.25,2,'#ffcb6f',rock);
  s.dot(x,303,9,1,'#fed687'); s.line([x-4,301,x,303,x+3,297],2,1,rock);
}
export function train(s, W, t, route = 0) {
  const paint = ['#76403a','#2f7ca3','#7143a8','#d6381f'][route];
  const front = (t * 37 % (W + 370)) - 50;
  for (let i = 0; i < 3; i++) {
    const x = front - i * 99;
    s.line([x-100,380,x-6,380],4,1,'#060c18');
    s.fill([x-92,380,x-92,351,x-86,345,x-19,345,x,363,x,380],1,paint);
    s.rect(x-91,371,89,5,1,'#f2ad49');
    for (let j = 0; j < 5; j++) s.rect(x-84+j*14,351,10,13,1,'#ffdc86');
    for (const k of [18,75]) { s.dot(x-k,382,7,1,'#050b15'); s.dot(x-k,382,3,1,'#64748e'); }
  }
  s.fill([front,367,front+85,351,front+85,385],.16,'#ffe094');
  s.soft(front,367,27,.88,'#ffc861'); s.dot(front,367,4,1,'#fff7d5');
}

// Turned brass around the real-time clock.
export function orrery(s, W) {
  for (const d of sides) {
    const x = W * (.5 + d * .305), y = 258;
    for (const a of [-58,58]) {
      s.line([x+a,62,x+a,564], 8, 1, '#241109');
      s.line([x+a,62,x+a,564], 3, 1, '#be8043');
      for (let i = 0; i < 15; i++) s.rect(x+a-5,76+i*34,10,4,1,'#efbb5d');
    }
    s.dot(x,y,84,1,'#140f1c'); s.ring(x,y,82,5,1,'#ecae51');
    ticks(s,x,y,60,69,78,1.5,'#c7904a');
    for (const r of [26,43,61]) s.ring(x,y,r,1,.7,'#dfac67');
    for (let i=0;i<36;i++) {
      const a = hash(i,2)*TAU, r = hash(i,3)*65;
      s.dot(x+cos(a)*r,y+sin(a)*r,1,.9,'#ffedc3');
    }
    s.soft(x,y,34,.7,'#ffb02e'); s.dot(x,y,13,1,'#ffdc82');
    for (const [a,r,z,c] of [[.5,26,4,'#ffe3c1'],[3,43,6,'#68d4c6'],[4.8,61,8,'#e88556']]) {
      s.dot(x+cos(a*d)*r,y+sin(a*d)*r,z,1,c);
    }
  }
}
// One path for the 60 minute marks, reused while the hands turn.
const minuteMarks = Array.from({ length: 60 }, (_, i) => {
  const a = TAU*i/60, r = i%5 ? 121 : 117;
  return 'M' + r*cos(a) + ' ' + r*sin(a) + 'L' + 125*cos(a) + ' ' + 125*sin(a);
}).join('');
export function clockTrim(s, C) {
  s.ring(C,300,145,5,1,'#ecae51'); s.ring(C,300,132,2,1,'#b77832');
  s.shape(minuteMarks,C,300,1,0,1,'#89511d',1.5,1,1);
  s.ring(C,300,101,1.5,1,'#ab7234'); s.ring(C,300,85,1,1,'#b9955c');
  for (let i=0;i<8;i++) s.shape('M0 0L-10 -26L0 -78L10 -26Z',C,300,1,i*PI/4,.58,i%2?'#c9974d':'#ae6832',0,1,1);
  for (const d of sides) jewel(s,C+d*92,300,7,'#16756d','#6bd6ce');
}


export function frost(s, W, spires) {
  const C = W * .74;
  for (const [offset,w,h] of spires) {
    const x = C + offset, y = 560 - h * .7;
    s.line([x-w/2,y,x,560-h,x+w/2,y],2,1,'#e6ffff');
    s.line([x-w/2,y,x,y+13,x+w/2,y],5,1,'#4486b6');
    s.line([x-w/2,y-3,x,y+10,x+w/2,y-3],2,1,'#eaffff');
    jewel(s,x,558-h,10,'#6ae7fa','#efffff');
    for (let j = 0; j < 3; j++) {
      const Y = y + 35 + j * 42;
      if (Y > 526) break;
      for (const d of sides) windowLight(s,x + d*w*.2,Y,w*.002+.58,1.6,'#ffedac','#3270a1');
    }
  }
  s.shape(pane,C,503,1,0,1,'#347299',0,6,8);
  s.shape(pane,C,507,1,0,1,'#173860',0,5,7);
  for(let j=-2;j<=2;j++) s.line([C+j*9,486,C+j*9,540],2,1,'#488bb7');
  jewel(s,C,476,12,'#44c9fa','#edffff');
  for(let i=0;i<6;i++) s.rect(C-30-i*6,539+i*7,60+i*12,4,1,'#86bed9');
  // Ice shards around a frozen pond.
  const X = W * .267;
  s.shape(circ(5),X,557,1,0,1,'#77c7e9',0,W*.04,5.7);
  for (let j=0;j<18;j++) s.rect(X + (hash(j,5)-.5)*W*.29,539+hash(j,6)*37,16+hash(j,7)*30,2,.78,'#eaffff');
  for (let i=0;i<14;i++) {
    const x = W * (.09 + hash(i,2)*.39), y = 531 + hash(i,3)*12, a = (hash(i,11)-.5)*.86, z = .5 + hash(i,7);
    s.shape('M-8 0V-42L0 -64L9 -43V0Z',x,y,z,a,1,'#45a9d5',0,1,1);
    s.shape('M-8 0V-42L0 -64V0Z',x,y,z,a,1,'#acf7ff',0,1,1);
    s.shape('M-8 -42L0 -64L9 -43L0 -34Z',x,y,z,a,1,'#f0ffff',0,1,1);
  }
}

export function boulevard(s, W) {
  // Palm trees and the neon towers behind the moving road.
  for (const d of sides) {
    const x = W * (.5 + d * .326);
    s.soft(x,288,142,.34,'#ff28cb');
    for (let j = -1; j <= 1; j++) {
      const X = x + j * 34, y = j ? 228 : 180;
      s.rect(X-15,y,30,370-y,1,'#110726');
      s.line([X-15,369,X-15,y,X,y-12,X+15,y,X+15,369],2,1,j?'#9d50ff':'#5bfaff');
      s.line([X,y-8,X,y-37],2,1,'#f65cce'); s.dot(X,y-37,3,1,'#fff1ad');
      for (let k = y+8; k < 360; k+=13) s.rect(X-8,k,16,4,.85,k%3?'#ff44d1':'#40d0f4');
    }
    for (let i = 0; i < 2; i++) {
      const X = W * (.5 + d * (.42-i*.192)), z = i ? .65 : 1, y = 370-148*z;
      s.line([X-d*23*z,370,X-d*17*z,y+55*z,X,y],10*z,1,'#110321');
      s.line([X-d*29*z,370,X-d*23*z,y+55*z,X-d*6*z,y],2,1,'#ff6aca');
      for (const sign of sides) for (const a of [-.58,.04,.7]) {
        const leaf = 'M0 0Q44 -40 75 6L49 -3L51 5L29 -7L33 0Z';
        s.shape(leaf,X,y,z,sign*a,1,'#100426',0,sign,1);
        s.shape('M0 0Q44 -40 75 6',X,y,z,sign*a,1,'#ff4fd8',2,sign,1);
      }
    }
  }
}
export function roadster(s, C) {
  const x = C, y = 482, ink = '#18072d';
  s.soft(x,y+25,104,.4,'#6648eb');
  s.shape('M-99 30V-2L-66 -14L-42 -50H42L66 -14L99 -2V30Z',x,y,1,0,1,ink,0,1,1);
  s.line([x-99,y+26,x-99,y-2,x-66,y-14,x-42,y-50,x+42,y-50,x+66,y-14,x+99,y-2,x+99,y+26],3,1,'#ff62d5');
  s.fill([x-57,y-15,x-39,y-44,x+39,y-44,x+57,y-15],1,'#2360a0');
  for (let i=0;i<4;i++) s.rect(x-40-i*4,y-42+i*7,80+i*8,3,.85,'#71e9ff');
  s.rect(x-95,y+21,190,4,1,'#8346ff'); s.rect(x-99,y+28,198,4,1,'#62f4ff');
  for (const d of sides) {
    const X = x + d * 69;
    s.rect(X-13,y+32,26,11,1,ink); s.soft(X,y+7,30,.65,'#ff3b8a');
    for(let i=-1;i<=1;i++) s.rect(X-6+i*15,y,12,13,1,'#ff5579');
    s.line([x+d*34,y+5,x+d*18,y+5,x+d*13,y+12],2,1,'#ffce55');
  }
}

export function orbit(s, W, planet) {
  const x = W * .217, y = 198, blue = '#7edfff';
  // A research satellite with a segmented pair of solar arrays.
  s.soft(x,y,122,.32,'#218bfa');
  for (const d of sides) {
    s.line([x,y,x+d*119,y-27*d],6,1,'#d7caff');
    for (let i=0;i<5;i++) {
      const a = d*(48+i*18);
      for (let j=-1;j<=1;j++) {
        const X = x + a + j*3.3, Y = y - a*.23+j*14;
        s.shape('M-8 -6H8V6H-8Z',X,Y,1,-.226,1,i%2?'#3565ad':'#203c79',0,1,1);
        s.shape('M-8 -6H8V6H-8Z',X,Y,1,-.226,1,blue,1,1,1);
      }
    }
  }
  s.shape('M-30 -24H30V24H-30Z',x,y,1,-.226,1,'#af8edf',0,1,1);
  s.shape('M-28 -20H-7V23H-28Z',x,y,1,-.226,1,'#5c4c96',0,1,1);
  s.line([x,y,x+16,y-46],6,1,'#f7d7f4');
  s.shape('M-30 0Q0 40 30 0Z',x+14,y-47,1,.47,1,'#d5e4ff',0,1,1);
  s.line([x+14,y-41,x+26,y-68],2,1,blue);
  s.dot(x+26,y-68,4,1,'#ffbf66');
  s.dot(x+5,y,16,1,'#202349'); s.ring(x+5,y,12,2,1,blue);
  s.dot(x+2,y-4,4,1,'#c9fbff');
  s.ring(planet,440,79,2,.55,blue);
  for (const [r,opacity] of [[30,.44],[32,.36],[35,.22]]) s.shape(circ(5),planet,440,r,-.35,opacity,'#badfff',.13,1,.24);
  for(let i=0;i<48;i++) {
    const X = W * i/48, Y = 545 + 30*sin(i*.21) + 25*hash(i,1), z = 2+hash(i,3)*5;
    s.shape('M-4 -1L-2 -4L2 -3L5 0L2 4L-3 3Z',X,Y,z,i,1,'#513574',0,1,.78);
    s.shape('M-4 -1L-2 -4L2 -3L5 0L-1 -1Z',X,Y,z,i,1,'#a088ce',0,1,.78);
  }
}

export function temple(s, W) {
  const x = W * .6 - 12, gold = '#facb61', ink = '#352118', mint = '#4affcc';
  // The path narrows to the doorway under the moving eye.
  s.fill([x-146,600,x-37,486,x+37,486,x+146,600],1,'#916330');
  for(let j=0;j<9;j++) {
    const w = 35 + j*12;
    s.rect(x-w,490+j*12,w*2,4,.75,'#ebbb5f');
  }
  s.rect(x-54,362,108,128,1,ink); s.rect(x-38,378,76,112,1,'#080f1e');
  for (const d of sides) {
    s.rect(x + d*48-3,370,6,114,1,gold);
    s.line([x+d*3,419,x+d*24,395,x+d*24,479,x+d*3,455],2,1,mint);
    const X = x + d*126;
    s.fill([X-26,525,X-17,340,X,298,X+17,340,X+26,525],1,'#382228');
    s.fill([X,525,X,298,X+17,340,X+26,525],1,'#725025');
    s.fill([X-17,340,X,298,X+17,340],1,gold);
    for (let j=0;j<5;j++) {
      const Y = 363+j*30;
      if(j%2) jewel(s,X,Y,10,'#22d0ae','#cbffe8');
      else { s.ring(X,Y-4,5,2,1,gold); s.line([X,Y,X,Y+10],2,1,gold); s.line([X-7,Y+3,X+7,Y+3],2,1,gold); }
    }
    s.rect(X-32,518,64,9,1,ink);
    for(let i=0;i<5;i++) s.line([x+d*(16+i*7),350,x+d*(74+i*5),333-i*3],4,1,i%2?'#215451':'#347568');
  }
  s.rect(x-64,356,128,9,1,gold); s.dot(x,348,17,1,ink); s.dot(x,348,12,1,mint);
  s.soft(x,435,88,.29,mint);
}
