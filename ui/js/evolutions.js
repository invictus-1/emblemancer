// Every evolution turns a copy of the drawing into something new. The original and locked layers never change.
// To add one: a key, its name and what it does. l: the shapes it may change. base: the biggest one. rest: the others. u: a hundredth of the whole size.
import { S, clone, frame, transform, snapshot, touch, make, newId, geo, flipObj } from './model.js';
import { THEMES } from './settings.js';
import { START } from './panels.js';
import { finishes } from './materials.js';
import { SHAPES } from './shapes.js';

export const editable = o => !o.hide && !o.lock && !o.ref;
export const fillable = o => !['img','none'].includes(o.fill.t) && (o.k !== 'line' || o.closed);
const kinds = { steam:'smoke', tesla:'lightning', venom:'eyes', slime:'toxic', terminal:'code', forest:'fireflies', necro:'skulls', ember:'flames', blood:'bats', ocean:'bubbles', storm:'lightning', clock:'gears', ice:'snow', arcade:'glitch', space:'stars', tomb:'magic', meadow:'wind' };
export const layer = (kind,color,color2) => ({kind, color, color2, speed:45, spread:110, form:'natural', from:'edge', dir:0, ...START[kind], count:32});
export function magic(objs, key) {
  const t = THEMES[key], light = t[5], accent = t[7], dark = t[3];
  objs.forEach((o,i) => {
    if (fillable(o)) {
      const shade = tone(o), deep = shade < 108 && objs.length > 1;
      o.fill = {...o.fill, t:'linear', ang:64, a:deep ? t[4] : shade>195 ? light : accent, b:deep ? t[1] : shade>195 ? accent : t[4] };
    }
    if (o.stroke.on || !fillable(o)) o.stroke.color = i%2 ? dark : accent;
    o.glow = {on:true, color:accent, size:30, power: i ? 26 : 52};
    o.parts = i ? {...o.parts,on:false} : {...layer(kinds[key],accent,light),on:true};
  });
}
export function material(objs, key) {
  const [,colors,,look={}] = finishes[key], light = look.light || colors[1];
  for (const [i,o] of objs.entries()) {
    if (fillable(o)) {
      o.fill = {...o.fill,t:'material',material:key,a:colors[1]};
      // Keep the silhouette of smaller details against a textured base.
      if (i && !o.stroke.on) {
        const b = frame([o]);
        o.stroke = {...o.stroke,on:true,w:Math.max(.5,Math.min(b.w,b.h)*.038),color:look.edge || (key==='lava'?'#ffca62':'#140e26')};
      }
    }
    else if (o.stroke.on || o.k === 'line') o.stroke.color = light;
    o.glow = {on:true,color:light,size:key === 'gem' ? 48 : 22,power:key === 'gem' ? 66 : 28};
  }
}
function tone(o) { const v = parseInt(o.fill.a.slice(1),16); return ((v>>16)*3 + (v>>8&255)*6 + (v&255))/10; } // how bright its color is, 0 to 255

// ---------- small helpers ----------
const solid = a => ({t:'solid',a}), blend = (a,b,ang=90,more) => ({t:'linear',a,b,ang,...(more?{more}:{})}), orb = (a,b,more) => ({t:'radial',a,b,...(more?{more}:{})});
const cloth = (pat,size,a,b,more) => ({t:'pattern',pat,size,a,b,...(more?{more}:{})}), stuff = key => ({t:'material',material:key,a:finishes[key][1][1]});
function skin(o, fill, color) { // color: for open lines and shapes without a fill
  if (o.fill.t === 'img') return;
  if (fillable(o)) o.fill = {b:'#0a7a34',ang:90,pat:'stripes',size:40,...fill}; else o.stroke = {on:true,w:o.stroke.w,dash:0,cap:'round',color:color || fill.a};
}
const thin = o => { const b = frame([o]); return Math.max(.5,Math.min(b.w,b.h)*.035); };
function rim(o, w, color, ...more) { if (fillable(o) || o.fill.t === 'img') o.stroke = {on:true,w,color,dash:0,cap:'round',...(more.length?{more:more.map(([w,color])=>({w,color}))}:{})}; }
const shine = (o, color, size, power) => { o.glow = {on:true,color,size,power}; };
const drop = (o, dist, blur, color='#000000') => { o.shadow = {on:true,color,dist,ang:45,blur}; };
const bend = (o, w) => { if (o.k !== 'line' && o.fill.t !== 'img') { o.warp = {...o.warp,...w}; touch(o); } };
const byTone = (o, deep, mid, light) => { const t = fillable(o) ? tone(o) : 160; return t < 75 ? deep : t < 165 ? mid : light; };
const wheel = i => ['#ff3b5c','#ff9a1f','#ffe03a','#3ddc5a','#2fb5ff','#8a5bff','#ff5fd0'][i%7];

export const EVOS = {
  // the first six
  ...Object.fromEntries([['volcanic','Volcanic','ember','lava'],['glacier','Glacier','ice','ice'],['gilded','Gilded','clock','gold'],['spectrum','Spectrum','arcade','holo'],['starlight','Starlight','space','gem'],['wildwood','Wildwood','forest']].map(([key,name,theme,finish],i)=>[key,[name,({l})=>{
    magic(l,theme);
    if (finish) {
      material(l,finish);
      if (l.length > 1 && fillable(l[0])) l[0].fill = {...l[0].fill,t:'radial',a:finishes[finish][1][0],b:'#090918'};
    }
    // Keep mirror centers and custom particle origins together.
    transform(snapshot(l),{pivot:frame(l).c,s:.88 + i*.018,d:[-9,6,0,-6,9,0][i],keepWarp:true});
    l[0].parts.form = ['fountain','orbit','natural','stream','vortex','swarm'][i];
  },true]])),

  neon: ['Neon sign', ({l,base,u,back,fx}) => {
    const wall = back('square',1.36,cloth('bricks',11*u,'#2b1626','#120810')); rim(wall,1.2*u,'#4a2a40');
    l.forEach((o,i)=>{ const c=['#ff3fa4','#3ff0ff','#ffe14a','#7dff6a'][i%4]; if(o.fill.t==='img')return; if(fillable(o)){ o.fill={...o.fill,t:'none'}; o.stroke={on:true,w:1.5*u,color:'#ffffff',dash:0,cap:'round',more:[{w:.8*u,color:c}]}; } else o.stroke={...o.stroke,on:true,color:c}; shine(o,c,9*u,95); });
    fx(['lightning','#3ff0ff','#ffffff',{type:2,count:10,size:7,spread:46}]);
  }],
  machine: ['War machine', ({l,base,rest,u,back,fx}) => {
    const cog = back('gear',1.42,stuff('rust'),{teeth:14}); rim(cog,.7*u,'#120a05');
    skin(base,stuff('damascus'),'#c8dcf0'); rim(base,1.6*u,'#0d1013',[.8*u,'#8f9aa5']);
    rest.forEach(o=>{ skin(o,byTone(o,stuff('carbon'),stuff('damascus'),solid('#ff3a2f')),'#ff3a2f'); rim(o,thin(o),'#0d1013'); if(byTone(o,0,0,1)) shine(o,'#ff3a2f',5*u,80); });
    fx(['gears','#aab4be','#ff8a3a',{count:22,size:16}]);
  }],
  cursed: ['Cursed', ({l,base,rest,u,back,fx}) => {
    const eye = back('vortexPortal',1.5,orb('#7a1fd6','#0a0214')); shine(eye,'#a03bff',9*u,60); eye.op=85;
    skin(base,blend('#4a1178','#0c0416',90),'#b05bff'); rim(base,1.1*u,'#c77dff'); bend(base,{rough:9});
    rest.forEach(o=>{ skin(o,byTone(o,solid('#0a0312'),blend('#8a2be2','#3a0a66'),blend('#e6ff5a','#7bd80f')),'#d8ff4a'); shine(o,'#a03bff',3*u,45); });
    fx(['tentacles','#1a0630','#a44dff',{count:46,size:20,spread:120,back:true}],['eyes','#e6ff5a','#8a2be2',{count:16,size:15}]);
  }],
  undead: ['Undead', ({l,base,rest,u,back,fx}) => {
    const cross = back('laurelThorn',1.42,blend('#4d5a3a','#161c10')); rim(cross,.4*u,'#0a0d07');
    skin(base,stuff('bone'),'#efe3c2'); rim(base,1.4*u,'#1d1409'); bend(base,{rough:6});
    rest.forEach(o=>{ skin(o,byTone(o,solid('#120d08'),blend('#3f4a2c','#171c0e'),blend('#a6ff6a','#2c8f2c')),'#7dff5a'); rim(o,thin(o)*.7,'#120d08'); if(byTone(o,0,0,1)) shine(o,'#5dff4a',5*u,70); });
    fx(['skulls','#efe3c2','#8dbb5a',{type:2,count:26,size:20}],['ghosts','#a6ff6a','#e9ffd8',{count:9,size:18}]);
  }],
  candy: ['Sweet tooth', ({l,base,rest,u,fx}) => {
    skin(base,stuff('candy'),'#ff5f9e'); rim(base,2*u,'#ffffff',[1.4*u,'#ff5f9e'],[1*u,'#7a2bd8']); bend(base,{soft:40}); drop(base,2.2*u,1.4*u,'#5a1040');
    rest.forEach((o,i)=>{ const p=[['#8ff0ff','#2fa8ff'],['#fff28a','#ffb01f'],['#c8ffa0','#4ed04a'],['#e8c0ff','#a05bff']][i%4]; skin(o,blend(...p),p[1]); rim(o,thin(o)*1.3,'#ffffff'); });
    fx(['bubbles','#ff9ad0','#8ff0ff',{count:46,size:17,form:'fountain'}]);
  }],
  cathedral: ['Cathedral', ({l,base,rest,u,back,fx}) => {
    const sun = back('sun',1.55,blend('#ffe08a','#b8741a')); shine(sun,'#ffcf5a',10*u,55); sun.op=80;
    skin(base,stuff('glass'),'#ffd98a'); rim(base,1.6*u,'#0b0a10',[.8*u,'#d9a13a']);
    rest.forEach((o,i)=>{ skin(o,byTone(o,blend('#1b2b7a','#0b1240'),orb(wheel(i+4),'#2a1050'),orb('#fff6d0','#ffb52e')),'#ffd98a'); rim(o,thin(o)*1.3,'#0b0a10'); });
    fx(['magic','#ffe08a','#ff8ad0',{count:44,size:15,form:'orbit'}]);
  }],
  royal: ['Royal guard', ({l,base,rest,u,back,front,fx}) => {
    const wreath = back('laurel',1.5,stuff('gold')); rim(wreath,.35*u,'#3a1c05'); wreath.y += 4*u;
    skin(base,cloth('harlequin',9*u,'#5a1a8f','#36105c'),'#ffd24a'); rim(base,1.1*u,'#ffd24a',[.9*u,'#2a0b45'],[1.1*u,'#f5b52e']); drop(base,2*u,2*u);
    rest.forEach(o=>{ skin(o,byTone(o,blend('#36105c','#1a0630'),stuff('gold'),blend('#fff6d8','#ffc53a')),'#ffd24a'); rim(o,thin(o)*.8,'#2a0b45'); });
    front('crownRoyal',.34,stuff('gold'),-.62);
    fx(['stars','#ffd24a','#fff6d8',{count:30,size:15}]);
  }],
  toxic: ['Toxic waste', ({l,base,rest,u,fx}) => {
    skin(base,stuff('slime'),'#9bff2e'); rim(base,1*u,'#0b2f04',[.9*u,'#c9ff3a']); bend(base,{melt:26}); shine(base,'#7dff1f',7*u,65);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#0b2003'),blend('#ffe21f','#c98a00'),blend('#fbffb0','#c9ff3a')),'#ffe21f'); rim(o,thin(o),'#0b2003'); });
    fx(['toxic','#9bff2e','#ffe21f',{type:2,count:32,size:20}],['bubbles','#c9ff3a','#4fae12',{count:26,size:13}]);
  }],
  hologram: ['Hologram', ({l,base,u,back,fx}) => {
    const beam = back('trapezoid',1.1,blend('#36e0ff','#04121a')); beam.op=22; beam.r=180; beam.y+=22*u;
    l.forEach((o,i)=>{ skin(o,cloth('stripes',2.6*u,i%2?'#d8fbff':'#38dcff','#0b4a66'),'#8ff4ff'); if(fillable(o)) o.fill.ang=0; o.op=i?84:68; rim(o,.55*u,'#d8fbff'); shine(o,'#27d3ff',4*u,60); });
    bend(base,{glitch:7}); fx(['glitch','#38dcff','#ff4fd8',{type:2,count:34,size:9}]);
  }],
  champion: ['Champion', ({l,base,rest,u,fx}) => {
    skin(base,blend('#ff3b5c','#ff9a1f',30,['#ffe03a','#3ddc5a','#2fb5ff','#8a5bff','#ff5fd0']),'#ffe03a'); rim(base,1.5*u,'#ffffff',[1.1*u,'#111426'],[.8*u,'#ffe03a']); shine(base,'#ffffff',5*u,35);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#111426'),blend('#ffffff','#cfd8ff'),solid('#ffffff')),'#ffffff'); rim(o,thin(o)*1.2,byTone(o,'#ffffff','#111426','#111426')); });
    fx(['sparks','#ffe03a','#ff5fd0',{type:2,count:44,size:13,spread:150}]);
  }],
  bloodmoon: ['Blood moon', ({l,base,rest,u,back,fx}) => {
    const moon = back('moonCrater',1.42,orb('#ff5a4a','#7a0418')); shine(moon,'#ff2438',12*u,75);
    skin(base,blend('#1b1620','#050307'),'#0a070c'); rim(base,.5*u,'#ff3347');
    rest.forEach(o=>{ skin(o,byTone(o,solid('#000000'),blend('#2a1f2a','#0b070d'),blend('#ff4a5a','#8a0418')),'#ff3347'); rim(o,thin(o)*.5,'#ff3347'); });
    fx(['bats','#160c14','#ff3347',{count:44,size:24,spread:150}]);
  }],
  guardian: ['Stone guardian', ({l,base,rest,u,fx}) => {
    skin(base,stuff('stone'),'#9fce6a'); rim(base,1.6*u,'#14170f'); bend(base,{rough:7}); drop(base,2.4*u,1.6*u);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#1d2119'),stuff('stone'),orb('#e6ffd0','#5ad61f')),'#8fff5a'); rim(o,thin(o),'#14170f'); if(byTone(o,0,0,1)) shine(o,'#7dff3a',5*u,75); });
    fx(['crystals','#8fff5a','#2f7a2a',{count:26,size:20,spread:95,back:true}],['fireflies','#c8ff8a','#7dff3a',{count:20}]);
  }],
  deepsea: ['Deep sea', ({l,base,rest,u,fx}) => {
    skin(base,cloth('waves',13*u,'#0a4a8a','#06305e',['#1277b0','#0f5f9c']),'#4ff0e0'); rim(base,1.2*u,'#4ff0e0',[1*u,'#04203f']); bend(base,{wave:7}); shine(base,'#1fb0ff',8*u,50);
    rest.forEach(o=>{ skin(o,byTone(o,blend('#04203f','#020d1c'),blend('#ff8a6a','#d8326a'),blend('#fff1cf','#ffb88a')),'#ff8a6a'); rim(o,thin(o)*.8,'#04203f'); });
    fx(['bubbles','#8ff4ff','#ff8ad8',{type:2,count:30,size:22,spread:130}],['tentacles','#ff6a5a','#ffc0a0',{type:1,count:20,size:16,spread:80,back:true}]);
  }],
  dragonborn: ['Dragonborn', ({l,base,rest,u,wings,front,fx}) => {
    wings('wingBat',.82,blend('#c8342a','#4a0a10'),w=>rim(w,.6*u,'#1a0406'));
    skin(base,stuff('scales'),'#35ff78'); rim(base,1.3*u,'#01140a',[1*u,'#ffc53a']);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#02180a'),blend('#c8342a','#5a0c12'),stuff('gold')),'#ffc53a'); rim(o,thin(o)*.9,'#01140a'); });
    front('hornsRam',.78,stuff('bone'),-.5,'#1a0c04');
    fx(['flames','#ff7a1f','#ffd24a',{type:2,count:30,size:18,spread:130}]);
  }],
  ascended: ['Ascended', ({l,base,rest,u,wings,front,fx}) => {
    wings('wing',.78,blend('#ffffff','#b8c8ff'),w=>{rim(w,.45*u,'#8a94c8');shine(w,'#fff0b8',7*u,45);});
    skin(base,stuff('marble'),'#fff6d8'); rim(base,1.2*u,'#ffd24a',[.6*u,'#8a5c14']); shine(base,'#fff0b8',12*u,70);
    rest.forEach(o=>{ skin(o,byTone(o,blend('#5a6aa8','#2c3768'),stuff('gold'),blend('#ffffff','#ffe9a8')),'#ffd24a'); rim(o,thin(o)*.7,'#6a4a10'); });
    const halo = front('circle',.62,solid('#ffe98a'),-.68); halo.h=halo.w*.26; halo.p={...halo.p,hole:80}; touch(halo); shine(halo,'#ffe98a',6*u,90);
    fx(['fireflies','#fff6c0','#ffffff',{count:36,size:12}]);
  }],
  kaleidoscope: ['Kaleidoscope', ({l,base,rest,u,c,R,under,fx}) => {
    skin(base,orb('#ffffff','#ff5fd0',['#8a5bff']),'#ff5fd0'); rim(base,1.2*u,'#ffffff',[1*u,'#2a0b5a']); rest.forEach((o,i)=>{ skin(o,blend(wheel(i),wheel(i+2)),wheel(i)); rim(o,thin(o),'#ffffff'); });
    const all=[]; for(let i=0;i<6;i++) { const q=clone(l); q.forEach(o=>{ o.id=newId(); delete o.g; delete o.gr; delete o.fs; delete o.tw; delete o.tf; delete o.tc; o.parts={...o.parts,on:false}; o.glow={...o.glow,on:false}; skin(o,o===q[l.indexOf(base)]?blend(wheel(i),wheel(i+1)):solid('#1a0b34'),wheel(i)); rim(o,.5*u,'#ffffff'); }); transform(snapshot(q),{pivot:c,s:.5,keepWarp:true}); q.forEach(o=>{o.y-=R*.52;}); transform(snapshot(q),{pivot:c,d:i*60}); all.push(...q); }
    under(all); transform(snapshot(l),{pivot:c,s:.72,keepWarp:true});
    fx(['magic','#ff5fd0','#3ff0ff',{type:2,count:30,size:17,form:'vortex'}]);
  }],
  sticker: ['Sticker', ({l,base,rest,u,c}) => {
    skin(base,solid('#2f7bff')); rim(base,1.2*u,'#101626',[3.2*u,'#ffffff'],[.5*u,'#c8d0dc']); drop(base,1.8*u,2.4*u);
    rest.forEach((o,i)=>{ skin(o,byTone(o,solid('#101626'),solid(['#ff4f6a','#ffc21a','#3ddc84'][i%3]),solid('#ffffff'))); rim(o,Math.min(1.2*u,thin(o)*1.6),'#101626'); });
    transform(snapshot(l),{pivot:c,d:-8,keepWarp:true});
  }],
  comic: ['Comic hero', ({l,base,rest,u,c,back,fx}) => {
    const red = back('star',1.95,solid('#ff2f3f'),{points:15,depth:38}); rim(red,1.6*u,'#101010'); red.r=9; const pow = back('star',1.62,blend('#ffe21f','#ff9a1f'),{points:15,depth:34}); rim(pow,1.6*u,'#101010');
    skin(base,cloth('dots',4.4*u,'#0f5fd6','#35a8ff'),'#101010'); rim(base,2.2*u,'#101010');
    rest.forEach((o,i)=>{ skin(o,byTone(o,solid('#101010'),cloth('dots',3*u,'#d61f3a','#ff5a6a'),solid('#ffffff')),'#101010'); rim(o,Math.min(1.8*u,thin(o)*2),byTone(o,'#ffffff','#101010','#101010')); });
    fx(['boom','#ffe21f','#ff2f3f',{count:22,size:16}]);
  }],
  blueprint: ['Blueprint', ({l,base,u,back}) => {
    const paper = back('square',1.36,cloth('grid',7*u,'#2f6fc0','#12407e')); rim(paper,.8*u,'#d8ebff'); const ring = back('circle',1.2,solid('#ffffff')); ring.fill.t='none'; ring.stroke={on:true,w:.3*u,color:'#9fc8ff',dash:60,cap:'flat'};
    l.forEach((o,i)=>{ if(o.fill.t==='img')return; if(fillable(o)){ o.fill={...o.fill,t:'none'}; o.stroke={on:true,w:(o===base?1.1:.7)*u,color:o===base?'#ffffff':['#ffe98a','#9fd8ff'][i%2],dash:0,cap:'round'}; } else o.stroke={...o.stroke,on:true,color:'#ffffff'}; });
  }],
  thunder: ['Thunder god', ({l,base,rest,u,back,fx}) => {
    for (let i=0;i<8;i++) { const g=i*Math.PI/4+Math.PI/8, b = back('bolt',i%2?.62:.5,blend('#fffbd0','#ffb800')); b.x+=Math.cos(g)*62*u; b.y+=Math.sin(g)*62*u; b.r=((i*45+22.5-90)%360+360)%360; shine(b,'#ffe14a',4*u,60); rim(b,.4*u,'#5a3a00'); }
    skin(base,blend('#2a3f86','#080d24',90,['#3a5fd0']),'#ffe14a'); rim(base,1.2*u,'#ffe14a',[.9*u,'#0a1030']); shine(base,'#5a8bff',10*u,70);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#050a1c'),blend('#8fb4ff','#2f56c0'),blend('#fffbd0','#ffd21f')),'#ffe14a'); rim(o,thin(o)*.8,'#0a1030'); });
    fx(['lightning','#fffbd0','#5a8bff',{count:34,size:13,stab:40,spread:150}]);
  }],
  celestial: ['Celestial', ({l,base,rest,u,back,fx}) => {
    const ring = back('circle',1.5,solid('#ffd98a')); ring.fill.t='none'; ring.stroke={on:true,w:.6*u,color:'#ffd98a',dash:0,cap:'round'}; shine(ring,'#ffd98a',4*u,60);
    const star = back('star',1.5,blend('#ffe9b8','#b8862a'),{points:8,depth:72}); star.op=70;
    skin(base,stuff('galaxy'),'#d9b8ff'); rim(base,1*u,'#ffe9b8',[.5*u,'#5a3a10']); shine(base,'#8a5bff',10*u,65);
    rest.forEach(o=>{ skin(o,byTone(o,blend('#1a1050','#06031a'),stuff('gold'),blend('#ffffff','#ffe9b8')),'#ffe9b8'); rim(o,thin(o)*.7,'#1a1050'); });
    fx(['stars','#ffe9b8','#d9b8ff',{type:2,count:36,size:13,spread:150}]);
  }],
  hacker: ['Hacker', ({l,base,rest,u,fx}) => {
    skin(base,stuff('circuit'),'#36ffa0'); rim(base,.9*u,'#36ffa0',[.8*u,'#02140c'],[.4*u,'#36ffa0']); bend(base,{blocks:22}); shine(base,'#1fff8a',7*u,60);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#010805'),blend('#0f7a48','#04301c'),solid('#c8ffe4')),'#36ffa0'); rim(o,thin(o)*.7,'#36ffa0'); });
    fx(['code','#36ffa0','#c8ffe4',{count:44,size:17}]);
  }],
  wildwest: ['Wanted', ({l,base,rest,u,c,back,fx}) => {
    const sign = back('square',1.36,stuff('wood')); rim(sign,1.2*u,'#241005'); drop(sign,2*u,2*u); bend(sign,{rough:5});
    skin(base,stuff('leather'),'#ffb765'); rim(base,1*u,'#120603',[.7*u,'#e8b04a']);
    rest.forEach(o=>{ skin(o,byTone(o,solid('#1c0c05'),blend('#c8372a','#6a120c'),stuff('gold')),'#ffb765'); rim(o,thin(o)*.8,'#1c0c05'); });
    fx(['wind','#d9b07a','#8a5a2a',{count:26,size:12}]);
  }],
};

// ---------- one evolved copy of a drawing ----------
const biggest = o => Math.max(0,...geo(o).polys.map(P=>{ let a=0; P.pts.forEach((p,i)=>{ const q=P.pts[(i+1)%P.pts.length]; a+=p[0]*q[1]-q[0]*p[1]; }); return Math.abs(a/2); })); // its largest single area
function one(source, key) {
  const [name,change,classic] = EVOS[key], objs = clone(source), l = objs.filter(editable);
  if (!l.length) return {objs,name,key};
  if (classic) { change({l}); return {objs,name,key}; }
  const b = frame(l), c = b.c, R = Math.max(b.w,b.h,10), u = R/100;
  const areas = new Map(l.map(o=>[o,biggest(o)])), base = l.reduce((a,o)=>areas.get(o)>areas.get(a)*1.05?o:a), rest = l.filter(o=>o!==base), scale = R/700;
  for (const o of l) { o.glow = {...o.glow,on:false}; o.shadow = {...o.shadow,on:false}; o.parts = {...o.parts,on:false}; if (fillable(o)) o.stroke = {...o.stroke,on:false}; if (o.stroke.more) { o.stroke = {...o.stroke}; delete o.stroke.more; } }
  const extra = []; // the new pieces
  const piece = (k,wide,fill,p,x=0,y=0) => {
    const ar = SHAPES[k].ar || 1, w = R*wide*Math.min(1,ar), o = make(k,{x:c[0]+x,y:c[1]+y,w,h:w/ar,...(p?{p}:{})});
    delete o.warp; o.glow = {...o.glow,on:false}; o.shadow = {...o.shadow,on:false}; o.parts = {...o.parts,on:false}; o.stroke = {on:false,color:'#eafff0',w:10,dash:0,cap:'round'}; skin(o,fill); extra.push(o); return o;
  };
  const under = list => objs.splice(Math.max(0,objs.indexOf(l[0])),0,...list);
  const back = (k,wide,fill,p) => { const o = piece(k,wide,fill,p); under([o]); return o; }; // a later one goes above an earlier one
  change({ l, base, rest, u, R, c, back, under,
    front: (k,wide,fill,up=0,line='#2a1404') => { const o = piece(k,wide,fill,null,0,up*b.h); o.w=R*wide; o.h=o.w/(SHAPES[k].ar||1); rim(o,.6*u,line); objs.splice(objs.indexOf(l[l.length-1])+1,0,o); return o; },
    wings: (k,wide,fill,f) => { for (const side of [1,-1]) { const o = piece(k,1,fill,null,b.w*.34+R*wide*.34,-b.h*.1); o.w=R*wide; o.h=o.w/(SHAPES[k].ar||1); f?.(o); if (side<0) flipObj(o,c,false); under([o]); } },
    fx: (...list) => { const all = list.map(([k,c1,c2,more])=>{ const q={...layer(k,c1,c2),...more}; return {...q,size:q.size*scale,spread:q.spread*scale}; }), {back:behind,...first} = all[0]; base.parts = {...first,back:!!behind,on:true,mix:all.length>1,more:all.slice(1).map(({back,...q})=>q),rare:'some'}; },
  });
  const mine = objs.filter(o=>l.includes(o)||extra.includes(o)||!source.some(q=>q.id===o.id)); mine.forEach(touch);
  const f = frame(mine), W = S.doc?.w || 1000, H = S.doc?.h || 1000, k = Math.min(1,W*.96/f.w,H*.96/f.h); // new pieces still fit on the page
  if (k < 1) transform(snapshot(mine),{pivot:f.c,s:k,keepWarp:true});
  if (extra.length || k < 1) { const n = frame(mine), t = [0,1].map(i=>{ const half=(i?n.h:n.w)/2, all=i?H:W, m=all*.02; return Math.max(m+half-n.c[i],Math.min(0,all-m-half-n.c[i])); }); if (t[0]||t[1]) mine.forEach(o=>{o.x+=t[0];o.y+=t[1];}); }
  return {objs,name,key};
}
export const evolve = (source, keys = Object.keys(EVOS)) => keys.map(key => one(source,key));
