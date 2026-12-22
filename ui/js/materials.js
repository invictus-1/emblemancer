// The same gradient and facets drive both renderers. Coordinates use a 100-unit square.
const cracks = 'M0 25L19 35L31 28L40 42L60 38L70 19L100 8M31 28L25 0M40 42L35 60L51 74L43 100M35 60L18 58L0 76M60 38L76 62L100 50M76 62L70 84L82 100M51 74L70 84M70 19L58 0';
const facets = 'M0 0L31 28L0 53ZM31 28L70 19L40 42ZM40 42L76 62L35 60ZM51 74L70 84L43 100ZM70 19L100 50L100 8ZM18 58L35 60L0 100Z';
const gleam = 'M0 50L100 8V11L0 53ZM0 55L100 13V14L0 56ZM0 85L100 43V53L0 95Z';
export const finishes = {
  lava: ['Molten lava', ['#270b17','#993022','#380d11','#170d18','#702421'], [[cracks,'#f22d09',4],[cracks,'#ffac16',2],[cracks,'#fff598',.65]]],
  ice: ['Cracked ice', ['#2566ad','#ddffff','#56bfee','#06346f','#b9faff'], [[facets,'#f1ffff',0,.34],[cracks,'#134587',1.3,.6],[cracks,'#ffffff',.7]]],
  gold: ['Polished gold', ['#743613','#ffbe29','#fffdd2','#efae22','#763210','#ffdd5c','#fff4a3','#a65710'], [[gleam,'#fffbc2',0,.36]]],
  holo: ['Holographic metal', ['#244eb2','#8affe9','#f8fcff','#ffadf3','#7362cd','#4bdbff','#ffeabc','#bd5ff9'], [[gleam,'#ffffff',0,.44],[facets,'#ccffff',0,.18]]],
  gem: ['Glowing crystal', ['#28114a','#b758ff','#fffaff','#6dfdff','#4134cd','#270748'], [[facets,'#edcbff',0,.54],[cracks,'#ffffff',.4,.68],[gleam,'#c6feff',0,.24]]]
};
// ---------- everything below the first five is made with these. The same numbers come out every time ----------
const TAU = Math.PI*2, {sin, cos, floor, hypot} = Math;
const N = v => String(Math.round(v*10)/10), at = (x,y) => N(x)+' '+N(y);
const dice = n => () => { n = n+0x6D2B79F5|0; let t = Math.imul(n^n>>>15,1|n); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const many = (n,f) => Array.from({length:n},(_,i)=>f(i)).join('');
const dot = (x,y,r) => 'M'+at(x-r,y)+'a'+N(r)+' '+N(r)+' 0 1 0 '+N(2*r)+' 0a'+N(r)+' '+N(r)+' 0 1 0 '+N(-2*r)+' 0';
const box = (x,y,w,h) => 'M'+at(x,y)+'h'+N(w)+'v'+N(h)+'h'+N(-w)+'Z';
const poly = p => 'M'+p.map(q=>at(...q)).join('L')+'Z';
function round(p) { // a soft closed shape through the middles of its sides
  const mid = i => { const q=p[i%p.length], r=p[(i+1)%p.length]; return at((q[0]+r[0])/2,(q[1]+r[1])/2); };
  return 'M'+mid(p.length-1)+p.map((q,i)=>'Q'+at(...q)+' '+mid(i)).join('')+'Z';
}
const blob = (R,x,y,r,rough=.5,n=9) => round(Array.from({length:n},(_,i)=>{ const b=i/n*TAU, z=r*(1-rough/2+R()*rough); return [x+cos(b)*z,y+sin(b)*z]; }));
function vein(R,x,y,b,step,n,bend=.8,fork=0) { // a crooked line that can split
  let d='M'+at(x,y), more='';
  for (let i=0;i<n;i++) {
    b+=(R()-.5)*bend; x+=cos(b)*step*(.6+R()*.8); y+=sin(b)*step*(.6+R()*.8); d+='L'+at(x,y);
    if (R()<fork) more+=vein(R,x,y,b+(R()<.5?-1:1)*(.5+R()*.6),step*.8,floor(n*.45),bend,fork*.5);
  }
  return d+more;
}
function cells(R,cols,rows,loose=.8) { // the square, cut into cells around loosely placed points
  const p=[]; for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) p.push([(i+.5+(R()-.5)*loose)*100/cols,(j+.5+(R()-.5)*loose)*100/rows]);
  return p.map(a=>{
    let c=[[-3,-3],[103,-3],[103,103],[-3,103]];
    for (const b of p) {
      if (a===b||hypot(a[0]-b[0],a[1]-b[1])>90) continue;
      const nx=b[0]-a[0], ny=b[1]-a[1], k=(b[0]*b[0]+b[1]*b[1]-a[0]*a[0]-a[1]*a[1])/2, side=q=>q[0]*nx+q[1]*ny-k, out=[];
      c.forEach((q,i)=>{ const r=c[(i+1)%c.length], u=side(q), v=side(r); if(u<=0)out.push(q); if(u*v<0){const t=u/(u-v);out.push([q[0]+(r[0]-q[0])*t,q[1]+(r[1]-q[1])*t]);} });
      c=out;
    }
    return {c, x:c.reduce((n,q)=>n+q[0],0)/c.length, y:c.reduce((n,q)=>n+q[1],0)/c.length};
  });
}
const shrink = ({c,x,y},k) => c.map(q=>[x+(q[0]-x)*k,y+(q[1]-y)*k]);
const deal = (list,n,f) => Array.from({length:n},(_,k)=>list.filter((_,i)=>i%n===k).map(f).join('')); // the pieces, spread over n colors
function drips(R,top,long,wide) { // something thick that runs down from the top edge
  let d='M-3 -3H103', x=103; d+='V'+N(top);
  while (x>-3) { const w=wide*(.6+R()*.8), l=top+long*R()**1.5, r=w*.32; d+='C'+at(x-w*.2,top)+' '+at(x-w*.18,top+2)+' '+at(x-w*.2,l)+'C'+at(x-w*.2,l+r*2)+' '+at(x-w*.8,l+r*2)+' '+at(x-w*.8,l)+'C'+at(x-w*.82,top+2)+' '+at(x-w*.8,top)+' '+at(x-w,top); x-=w; }
  return d+'Z';
}
const specks = (R,n,a,b) => many(n,()=>dot(R()*100,R()*100,a+R()*R()*(b-a)));
const hexagon = (x,y,r) => poly([0,1,2,3,4,5].map(i=>[x+cos((i+.5)*TAU/6)*r,y+sin((i+.5)*TAU/6)*r]));

// To add one: its name, the colors of the blend, and what is drawn on it. edge = the thin line around small details, light = its glow.
const MADE = {
  obsidian: ['Obsidian', ['#06060c','#2b2350','#0a0b14','#4a3a7a','#050509'], () => {
    const R=dice(5), [a,b,c]=deal(cells(R,4,4),3,q=>poly(q.c)), arcs=(x,y,n)=>many(n,i=>{const r=5+i*4.5;return 'M'+at(x-r,y+r*.25)+'Q'+at(x-r*.2,y-r*1.1)+' '+at(x+r,y-r*.3);});
    return [[a,'#8d6dff',0,.3],[b,'#000000',0,.5],[c,'#3aa6ff',0,.2],[a+b+c,'#cbbcff',.5,.75],[arcs(28,40,6)+arcs(72,84,5)+arcs(82,22,4),'#ffffff',.5,.28],['M6 30L38 4L44 6L10 38ZM56 96L96 58L97 64L64 98Z','#ffffff',0,.26]];
  }, {edge:'#8f7bff',light:'#6a4dff'}],
  marble: ['White marble', ['#ffffff','#f2f0f4','#dfe0e8','#fbfaf7','#ccced8'], () => {
    const R=dice(11), soft=many(6,i=>vein(R,-4,i*22-14,.5,9,16,.7)), thin=many(7,i=>vein(R,i*17-12,-4,1.1,6,24,.9,.12)), gold=vein(R,-4,64,-.45,6,24,.8,.16)+vein(R,40,-4,1.2,5,24,.8,.1);
    return [[blob(R,20,30,24)+blob(R,76,70,28)+blob(R,82,14,16),'#b8bccb',0,.22],[soft,'#8f95a8',3.2,.2],[thin,'#6d7288',.55,.7],[gold,'#8a5c14',1.3,.55],[gold,'#f0c052',.75]];
  }, {edge:'#4b4f60',light:'#dfe4ff'}],
  wood: ['Old wood', ['#5a3216','#a9682f','#8a4f22','#b97a3c','#6a3b19'], () => {
    const R=dice(3), rows=[0,1,2,3,4], grain=(n,k)=>rows.map(j=>many(n,()=>{const y=j*20+2+R()*16,b=(R()-.5)*k;return 'M-2 '+N(y)+'C'+at(30,y+b)+' '+at(66,y-b)+' '+at(102,y+b*.4);})).join('');
    const knot=(x,y)=>[1,1.9,2.9].map(r=>'M'+at(x-r*2,y)+'a'+N(r*2)+' '+N(r)+' 0 1 0 '+N(r*4)+' 0a'+N(r*2)+' '+N(r)+' 0 1 0 '+N(-r*4)+' 0').join('');
    const ends=rows.map(j=>'M'+N([62,28,80,44,18][j])+' '+j*20+'v20').join(''), nails=rows.map(j=>[-3,3].map(k=>dot([62,28,80,44,18][j]+k,j*20+10,.8)).join('')).join('');
    return [[box(-1,20,102,20)+box(-1,60,102,20),'#3a1c08',0,.2],[grain(9,5),'#4a2609',.7,.5],[grain(4,3),'#ffd9a0',.5,.35],[knot(24,9)+knot(74,50)+knot(38,89),'#3a1c08',.8,.75],[rows.map(j=>'M-2 '+j*20+'H102').join('')+ends,'#241005',1.3,.95],[rows.map(j=>'M-2 '+N(j*20+1)+'H102').join(''),'#ffdca8',.4,.45],[nails,'#1a0c04',0,.9]];
  }, {edge:'#241005',light:'#ffb35c'}],
  circuit: ['Circuit board', ['#04231a','#0c5c40','#063a29','#0f6a49','#03201a'], () => {
    const R=dice(8), pads=[]; const lines=k=>many(k,()=>{ let x=floor(R()*24)*4+2, y=floor(R()*24)*4+2, d='M'+at(x,y); pads.push([x,y]); let g=floor(R()*4); for(let i=0;i<3;i++){const l=(1+floor(R()*4))*4,[a,b]=[[1,0],[0,1],[-1,0],[0,-1]][g]; x+=a*l;y+=b*l;d+='L'+at(x,y); const m=(g+(R()<.5?1:3))%4,[e,f]=[[1,0],[0,1],[-1,0],[0,-1]][m]; x+=(a+e)*4;y+=(b+f)*4;d+='L'+at(x,y);g=m;} pads.push([x,y]); return d; });
    const l1=lines(26), l2=lines(8), chips=[[22,24,20,14],[62,58,24,24],[70,12,14,20],[12,70,16,16]], pins=chips.map(([x,y,w,h])=>many(floor(w/4),i=>box(x+1+i*4,y-2,1.6,h+4))+many(floor(h/4),i=>box(x-2,y+1+i*4,w+4,1.6))).join('');
    return [[l1,'#2fbf7a',.9,.85],[l2,'#a8ffce',.8,.95],[pads.map(p=>dot(...p,1.5)).join(''),'#e8b84a',0],[pads.map(p=>dot(...p,.6)).join(''),'#04231a',0],[pins,'#cfd6da',0],[chips.map(c=>box(...c)).join(''),'#0a0f12',0],[chips.map(([x,y,w,h])=>box(x+1.2,y+1.2,w-2.4,h-2.4)).join(''),'#33434a',.5],[chips.map(([x,y,w,h])=>dot(x+3.2,y+3.2,.9)).join(''),'#5effb0',0],[box(66,66,16,2)+box(66,71,11,1.4)+box(26,29,11,1.6),'#8fa3a8',0,.8]];
  }, {edge:'#04140e',light:'#36ffa0'}],
  scales: ['Dragon scales', ['#0a4a1e','#26b553','#127a35','#4be07a','#0b5524'], () => {
    const R=dice(6), w=12.5, H=9.5, all=[]; for(let j=-1;j<12;j++)for(let i=-1;i<9;i++)all.push([i*w+(j%2?w/2:0),j*H]);
    const down=(x,y,k)=>'C'+at(x,y+H*.5)+' '+at(x+k*w*.18,y+H*.85)+' '+at(x+k*w/2,y+H), up=(x,y,k)=>'C'+at(x+k*w*.32,y-H*.15)+' '+at(x+k*w/2,y-H*.5)+' '+at(x+k*w/2,y-H);
    const edge=([x,y])=>'M'+at(x,y)+down(x,y,1)+'M'+at(x+w,y)+down(x+w,y,-1), one=([x,y])=>'M'+at(x,y)+up(x,y,1)+'M'+at(x+w/2,y+H)+'L'+at(x,y)+down(x,y,1)+'M'+at(x,y)+'L'+at(x+w/2,y-H)+'L'+at(x+w,y)+up(x+w,y,-1)+'L'+at(x,y)+'L'+at(x+w,y)+down(x+w,y,-1)+'Z';
    const gold=all.filter(()=>R()<.08), dark=all.filter(q=>!gold.includes(q)&&R()<.3), pick=(l,f)=>l.map(f).join('');
    return [[pick(dark,one),'#02200c',0,.4],[pick(gold,one),'#ffc53a',0,.95],[pick(all,([x,y])=>'M'+at(x+w*.2,y-H*.2)+'Q'+at(x+w/2,y-H*1.2)+' '+at(x+w*.8,y-H*.2)+'Q'+at(x+w/2,y-H*.5)+' '+at(x+w*.2,y-H*.2)+'Z'),'#011407',0,.45],[pick(all,([x,y])=>'M'+at(x+w/2,y-H*.3)+'V'+N(y+H*.8)),'#02200c',.5,.5],[pick(all,edge),'#010f06',2,.95],[pick(all,([x,y])=>'M'+at(x+w*.13,y-H*.05)+'C'+at(x+w*.14,y+H*.35)+' '+at(x+w*.26,y+H*.62)+' '+at(x+w/2,y+H*.78)),'#e4ffd8',.9,.6]];
  }, {edge:'#01140a',light:'#35ff78'}],
  glass: ['Stained glass', ['#1b2b7a','#3b6cff','#7a2bd8','#ff5a8a','#ffb52e'], () => {
    const R=dice(21), all=cells(R,5,5,.9), C=['#ff3b4a','#ffb01f','#1fbf5a','#1f8fff','#8a3bff','#ff5fb0','#16d0d0'], list=deal(all,7,q=>poly(q.c));
    return [...list.map((d,i)=>[d,C[i],0,.86]),[all.map(q=>poly([[q.x,q.y],...shrink(q,.8).slice(0,2)])).join(''),'#ffffff',0,.3],[all.map(q=>poly(q.c)).join(''),'#0b0a10',2.6],[all.map(q=>poly(q.c)).join(''),'#5c5f6e',.6,.9]];
  }, {edge:'#0b0a10',light:'#ffd98a'}],
  galaxy: ['Galaxy', ['#05031a','#3d1b86','#0d1d5a','#8a2b8f','#04020f'], () => {
    const R=dice(17), arm=(k,n,s)=>many(n,i=>{const u=i/n,b=u*5.2+k*TAU/2,r=4+u*46;return dot(50+cos(b)*r+(R()-.5)*s*(1+u*2),52+(sin(b)*r+(R()-.5)*s*(1+u*2))*.62,.25+R()*.7);}), cloud=(n,s)=>[0,1].map(k=>many(n,i=>{const u=i/n,b=u*4.8+k*TAU/2,r=5+u*40;return blob(R,50+cos(b)*r,52+sin(b)*r*.62,s*(.6+u));})).join('');
    return [[cloud(26,10),'#ff4fc4',0,.07],[cloud(26,8),'#ff4fc4',0,.08],[cloud(28,6.2),'#8a6bff',0,.1],[cloud(30,4.6),'#5fb4ff',0,.12],[cloud(34,3),'#bfe0ff',0,.13],[specks(R,90,.12,.45),'#ffffff',0,.85],[arm(0,90,4)+arm(1,90,4),'#d8e6ff',0,.95],[blob(R,50,52,13,.2),'#ffb0f0',0,.25],[blob(R,50,52,8,.2),'#ffe9c0',0,.5],[dot(50,52,3.6),'#ffffff',0,.95],[many(6,()=>{const x=R()*100,y=R()*100,r=1.6+R()*2;return 'M'+at(x,y-r)+'L'+at(x+r*.2,y-r*.2)+'L'+at(x+r,y)+'L'+at(x+r*.2,y+r*.2)+'L'+at(x,y+r)+'L'+at(x-r*.2,y+r*.2)+'L'+at(x-r,y)+'L'+at(x-r*.2,y-r*.2)+'Z';}),'#ffffff',0]];
  }, {edge:'#d9b8ff',light:'#8a5bff'}],
  slime: ['Slime', ['#123f06','#62d419','#2b8f10','#9af22b','#174f08'], () => {
    const R=dice(9), b=Array.from({length:20},()=>[R()*100,34+R()*66,1.2+R()*R()*6]);
    return [[drips(R,40,58,17),'#1d6b0b',0,.65],[drips(R,22,52,15),'#a6ff2e',0,.8],[drips(R,8,34,12),'#e2ff8a',0,.75],[b.map(q=>dot(...q)).join(''),'#0f4a05',0,.5],[b.map(([x,y,r])=>dot(x,y,r)).join(''),'#eaffb0',.6,.9],[b.map(([x,y,r])=>dot(x-r*.35,y-r*.35,r*.28)).join(''),'#ffffff',0,.95]];
  }, {edge:'#0b2f04',light:'#9bff2e'}],
  bone: ['Ancient bone', ['#a8925f','#f0e5c6','#d6c190','#fff9e8','#9c8452'], () => {
    const R=dice(33), crack=vein(R,-3,26,.35,6,20,.7,.07)+vein(R,72,103,-1.4,5,9,.7,.1), pits=Array.from({length:16},()=>[R()*100,R()*100,1.2+R()*R()*3.6]);
    return [[specks(R,170,.2,.7),'#8d7346',0,.5],[many(60,()=>{const x=R()*100,y=R()*100,l=6+R()*18;return 'M'+at(x,y)+'q'+at(1.2,l*.5)+' '+at(0,l);}),'#8d7346',.4,.45],[many(30,()=>{const x=R()*100,y=R()*100,l=6+R()*14;return 'M'+at(x,y)+'q'+at(-1,l*.5)+' '+at(0,l);}),'#ffffff',.5,.6],[pits.map(([x,y,r])=>blob(R,x,y,r*1.5,.5)).join(''),'#8d7346',0,.4],[pits.map(([x,y,r])=>blob(R,x,y,r,.6)).join(''),'#2e210e',0,.9],[crack,'#2e210e',1.5,.9],[crack.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,x,y)=>at(+x+.9,+y+.9)),'#fffdf0',.5,.8]];
  }, {edge:'#2e210e',light:'#ffe9b0'}],
  rust: ['Rusty iron', ['#3c4046','#7d858d','#565c63','#8f979e','#33373c'], () => {
    const R=dice(14), spots=Array.from({length:9},()=>[R()*100,R()*100,6+R()*13]), S=(k,r)=>spots.map(([x,y,z])=>blob(R,x,y,z*k,r,13)).join(''), rivets=[8,36,64,92].flatMap(x=>[[x,5],[x,95]]).concat([33,50,67].flatMap(y=>[[5,y],[95,y]]));
    return [[many(34,()=>{const x=R()*100,y=R()*100;return 'M'+at(x,y)+'l'+at(4+R()*9,-1+R()*2);}),'#dfe6ea',.3,.45],[S(1.15,.7),'#6b2f0e',0,.6],[S(.85,.8),'#b4521a',0,.75],[S(.5,.9),'#ea8a35',0,.7],[specks(R,90,.2,1),'#4a1c06',0,.75],[spots.map(([x,y,z])=>'M'+at(x,y+z*.7)+'q'+at(.8,8)+' '+at(0,10+z*.5)).join(''),'#8a3b10',1.6,.45],[box(1,1,98,98)+'M10 10H90V90H10Z','#17191c',.8,.8],[rivets.map(q=>dot(...q,2.3)).join(''),'#2a2d31',0],[rivets.map(([x,y])=>dot(x-.4,y-.5,1.5)).join(''),'#aab2b8',0]];
  }, {edge:'#1b0d04',light:'#ff8a3a'}],
  patina: ['Old copper', ['#5c2510','#d87a3c','#8f401c','#f3a86c','#6a2c13'], () => {
    const R=dice(23), hit=Array.from({length:46},()=>[R()*100,R()*100,4+R()*4]), S=Array.from({length:8},()=>[R()*100,R()*100,8+R()*13]);
    return [[hit.map(([x,y,r])=>dot(x,y,r)).join(''),'#3a1408',.5,.4],[hit.map(([x,y,r])=>'M'+at(x-r*.7,y-r*.4)+'Q'+at(x,y-r*1.1)+' '+at(x+r*.7,y-r*.4)).join(''),'#ffd9b0',.7,.6],[S.map(([x,y,r])=>blob(R,x,y,r*1.15,.8,14)).join(''),'#1d7a6a',0,.65],[S.map(([x,y,r])=>blob(R,x,y,r*.85,.9,14)).join(''),'#3fc4a6',0,.75],[S.map(([x,y,r])=>blob(R,x,y,r*.4,.9)).join(''),'#b0f5dc',0,.6],[specks(R,70,.25,1.1),'#57d6b8',0,.7],[drips(R,2,34,11),'#2fa88e',0,.6]];
  }, {edge:'#2a0f05',light:'#52e6c4'}],
  damascus: ['Damascus steel', ['#2a3037','#aab4be','#59636e','#e2e8ee','#363e47'], () => {
    const row=(y,k)=>{let d='';for(let x=-2;x<=102;x+=4)d+=(d?'L':'M')+at(x,y+sin(x*.11+y*.09)*4+sin(x*.23-y*.13+k)*2.4+cos(x*.05+y*.2)*3);return d;};
    return [[many(20,i=>row(i*5.4-3,0)),'#14181c',1.5,.7],[many(20,i=>row(i*5.4-1.200,.5)),'#f4f8fb',.6,.75],[many(20,i=>row(i*5.4+.6,1)),'#3a434c',.4,.8],[gleam,'#ffffff',0,.2]];
  }, {edge:'#0d1013',light:'#c8dcf0'}],
  camo: ['Camouflage', ['#5d6b38','#6d7d42','#5a6836','#74844a','#525f31'], () => {
    const R=dice(41), S=(n,a,b)=>many(n,()=>blob(R,R()*100,R()*100,a+R()*b,1,8));
    return [[S(13,8,9),'#2f3d1f',0],[S(12,6,8),'#a39a63',0],[S(12,5,7),'#40331f',0],[S(7,4,5),'#6d7d42',0],[S(8,2,3),'#151a10',0]];
  }, {edge:'#11150c',light:'#b5d15a'}],
  neon: ['Neon grid', ['#0a0224','#3a0c6e','#a0186f','#1b0640','#05010f'], () => {
    const R=dice(4), H=56, down=many(17,i=>{const x=(i-8)*3.2;return 'M'+at(50+x,H)+'L'+at(50+x*9,102);}), across=many(8,i=>'M-2 '+N(H+46*(i/7.4)**2.1)+'H102');
    return [[specks(R,46,.15,.6),'#ffffff',0,.8],['M26 '+H+'A24 24 0 0 1 74 '+H+'Z','#ff2f8e',0],['M31 '+(H-13)+'A24 24 0 0 1 69 '+(H-13)+'Z','#ffb02e',0,.95],[[2.4,6.6,10.2,13.4].map((y,i)=>box(50-Math.sqrt(576-y*y),H-y-2.2+i*.4,2*Math.sqrt(576-y*y),1.9-i*.3)).join(''),'#2a0850',0],[box(-1,H,102,50),'#12022e',0,.85],[down+across,'#ff3fd0',1.6,.35],[down+across,'#58f4ff',.55],['M-2 '+H+'H102','#ffffff',.9]];
  }, {edge:'#58f4ff',light:'#ff3fd0'}],
  carbon: ['Carbon fiber', ['#0d0f12','#343a43','#181b20','#414954','#0b0d0f'], () => {
    const n=16, z=100/n, A=[], B=[]; for(let j=0;j<n;j++)for(let i=0;i<n;i++)((i+j)%4<2?A:B).push([i*z,j*z]);
    return [[A.map(([x,y])=>box(x+.2,y+.2,z-.4,z-.4)).join(''),'#6d7886',0,.5],[A.map(([x,y])=>many(3,k=>'M'+at(x+.5,y+1.3+k*1.8)+'h'+N(z-1))).join(''),'#c3ced9',.4,.4],[B.map(([x,y])=>box(x+.2,y+.2,z-.4,z-.4)).join(''),'#050607',0,.7],[B.map(([x,y])=>many(3,k=>'M'+at(x+1.3+k*1.8,y+.5)+'v'+N(z-1))).join(''),'#5a6470',.4,.4],[gleam,'#ffffff',0,.16]];
  }, {edge:'#9fb0c0',light:'#7fa6c8'}],
  blood: ['Blood', ['#24000a','#a80620','#5e0010','#cf1a34','#1a0006'], () => {
    const R=dice(77), S=(n,a,b)=>many(n,()=>{const x=R()*100,y=30+R()*70,r=a+R()*R()*b;return blob(R,x,y,r,.5)+many(4,()=>{const g=R()*TAU;return dot(x+cos(g)*r*2,y+sin(g)*r*2,r*.2+.2);});});
    return [[drips(R,44,56,20),'#3d0008',0,.6],[S(13,1,6),'#2a0006',0,.6],[drips(R,20,62,14),'#e01030',0,.75],[drips(R,6,38,11),'#7a0014',0,.85],[S(9,.6,3),'#ff3a50',0,.8],['M10 9q8 5 6 26M44 7q-3 12 -1 24M72 6q5 12 2 34M90 9q-3 8 -1 16','#ffc0c8',1,.55]];
  }, {edge:'#120004',light:'#ff2a44'}],
  honey: ['Honeycomb', ['#8a4200','#ffb21a','#d87a06','#ffd24a','#7a3a00'], () => {
    const R=dice(12), r=7, all=[]; for(let j=-1;j<11;j++)for(let i=-1;i<9;i++)all.push([i*r*1.732+(j%2?r*.866:0),j*r*1.5]);
    const kind=all.map(()=>R()), pick=(a,b,k)=>all.filter((_,i)=>kind[i]>=a&&kind[i]<b).map(([x,y])=>hexagon(x,y,r*k)).join('');
    return [[pick(0,.24,.86),'#4a2000',0,.85],[pick(.24,.6,.86),'#ffc53a',0,.8],[pick(.6,.72,.86),'#fff0a8',0,.85],[all.map(([x,y])=>hexagon(x,y,r)).join(''),'#6b3000',2.2],[all.map(([x,y])=>hexagon(x,y,r)).join(''),'#ffe08a',.8],[all.filter((_,i)=>kind[i]>=.24).map(([x,y])=>'M'+at(x-3.4,y+1)+'V'+N(y-2)+'L'+at(x-.6,y-3.8)).join(''),'#ffffff',.8,.6]];
  }, {edge:'#4a2000',light:'#ffc53a'}],
  stone: ['Mossy stone', ['#3b4046','#838b92','#5b6269','#959da3','#31353a'], () => {
    const R=dice(19), all=cells(R,5,6,.7), P=(q,k)=>round(shrink(q,k).flatMap((p,i,l)=>{const n=l[(i+1)%l.length];return [p,[(p[0]*2+n[0])/3,(p[1]*2+n[1])/3],[(p[0]+n[0]*2)/3,(p[1]+n[1]*2)/3]];})), [a,b,c]=deal(all,3,q=>P(q,.93));
    return [[box(-1,-1,102,102),'#14170f',0,.88],[a,'#7d858c',0],[b,'#969ea4',0],[c,'#646c73',0],[all.map(q=>P({...q,x:q.x-1,y:q.y-1.4},.66)).join(''),'#ffffff',0,.14],[many(7,()=>vein(R,R()*100,R()*100,R()*TAU,3,6,1.2)),'#24282c',.5,.8],[all.filter(()=>R()<.45).map(q=>many(7,()=>{const p=q.c[floor(R()*q.c.length)],k=.75+R()*.25;return blob(R,q.x+(p[0]-q.x)*k,q.y+(p[1]-q.y)*k,1.2+R()*2.6,.6,7);})).join(''),'#4f8a2a',0,.95],[specks(R,46,.3,1.1),'#a5d85a',0,.55]];
  }, {edge:'#14170f',light:'#9fce6a'}],
  leather: ['Studded leather', ['#241009','#7d4021','#4d2412','#93502b','#1f0d07'], () => {
    const R=dice(28), s=20, knots=[]; for(let j=0;j<=10;j++)for(let i=0;i<=5;i++)knots.push([i*s+(j%2?s/2:0),j*s/2]);
    const line=k=>many(13,i=>'M'+at((i-6)*s+k,-1)+'l101 101M'+at((i-1)*s+k,-1)+'l-101 101'), stitch=[-1.5,1.5].map(k=>many(13,i=>many(34,j=>{const u=j*3+.6,x=(i-6)*s+k+u;return x>-3&&x<103?'M'+at(x,u)+'l1.6 1.6':'';})+many(34,j=>{const u=j*3+.6,x=(i-1)*s+k-u;return x>-3&&x<103?'M'+at(x,u)+'l-1.6 1.6':'';}))).join('');
    return [[specks(R,170,.2,.8),'#1c0a04',0,.45],[line(0),'#120603',2,.75],[line(.9),'#c98452',.4,.4],[stitch,'#e8c08a',.45,.85],[knots.map(q=>dot(...q,2.4)).join(''),'#1a0b05',0],[knots.map(q=>dot(...q,1.9)).join(''),'#d9a13a',0],[knots.map(([x,y])=>dot(x-.6,y-.6,.7)).join(''),'#fff3c4',0]];
  }, {edge:'#120603',light:'#ffb765'}],
  candy: ['Candy swirl', ['#ff9ac4','#ff5f9e','#ffc0da','#ff7ab0','#ffd4e6'], () => {
    const R=dice(2), ray=(k,n)=>many(n,i=>{const p=[[50,50]],q=[];for(let j=1;j<=9;j++){const r=j*8.4,b=(i+k)*TAU/n+j*.17;p.push([50+cos(b)*r,50+sin(b)*r]);q.unshift([50+cos(b+TAU/n/2)*r,50+sin(b+TAU/n/2)*r]);}return poly([...p,...q]);}), C=['#3ad6ff','#ffe03a','#7dff6a','#a05bff'];
    return [[ray(0,9),'#ffffff',0,.95],[ray(.25,9),'#e8306f',.9,.8],...C.map(c=>[many(13,()=>{const x=R()*100,y=R()*100,b=R()*TAU;return 'M'+at(x,y)+'l'+at(cos(b)*2.6,sin(b)*2.6);}),c,1.3]),['M8 34Q18 10 44 6Q24 16 15 38Z','#ffffff',0,.7]];
  }, {edge:'#b0185a',light:'#ff8ac0'}],
};
const PAINTED = new Map(); // the details are worked out the first time a material is used, never at start-up
for (const [key,[title,colors,draw,look]] of Object.entries(MADE)) finishes[key] = [title, colors, () => PAINTED.get(key) || PAINTED.set(key,draw()).get(key), look];

const paths = new Map();
function surface(f) {
  const [, colors, layers] = finishes[f.material] || finishes.gold;
  return [colors.map((c,i) => [i/(colors.length-1), i === 1 ? f.a : c]), typeof layers === 'function' ? layers() : layers];
}
const textures = new Map();
function draw(f, size) { // the whole square, size dots wide
  const [stops, layers] = surface(f), c = new OffscreenCanvas(size,size), x = c.getContext('2d');
  x.scale(size/100,size/100);
  const grad = x.createLinearGradient(15,0,85,100);
  for (const stop of stops) grad.addColorStop(...stop);
  x.fillStyle = grad; x.fillRect(0,0,100,100);
  for (const [d,color,width,alpha=1] of layers) {
    if (!paths.has(d)) paths.set(d,new Path2D(d));
    x.globalAlpha = alpha; x.strokeStyle = x.fillStyle = color;
    x.lineWidth = width || 1; x.lineJoin = 'round';
    if (width) x.stroke(paths.get(d)); else x.fill(paths.get(d));
  }
  return c;
}
function texture(f) {
  const key = f.material + f.a;
  if (textures.has(key)) return textures.get(key);
  const c = draw(f,512);
  if (textures.size >= 10) textures.delete(textures.keys().next().value);
  textures.set(key,c);
  return c;
}
const swatches = new Map();
export function swatch(key) { // a small picture for the buttons
  if (!swatches.has(key)) swatches.set(key,draw({material:key,a:finishes[key][1][1]},160));
  const c = document.createElement('canvas'); c.width = 160; c.height = 92;
  c.getContext('2d').drawImage(swatches.get(key),0,34,160,92,0,0,160,92);
  return c;
}
export function materialPaint(ctx, f, b) {
  const p = ctx.createPattern(texture(f),'no-repeat');
  p.setTransform(new DOMMatrix().translate(b.x0-.2,b.y0-.2).scale((b.x1-b.x0+.4)/512,(b.y1-b.y0+.4)/512));
  return p;
}
export function materialSVG(f, i) {
  const [stops, layers] = surface(f);
  const gradient = stops.map(([u,c]) => '<stop offset="'+u+'" stop-color="'+c+'"/>').join('');
  const detail = layers.map(([d,c,w,a=1]) => '<path d="'+d+'" opacity="'+a+'" '+(w ? 'fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linejoin="round"' : 'fill="'+c+'"')+'/>').join('');
  return '<linearGradient id="metal'+i+'" x1="15%" y1="0%" x2="85%" y2="100%">'+gradient+'</linearGradient>'+
    '<pattern id="f'+i+'" width="1" height="1" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="url(#metal'+i+')"/>'+detail+'</pattern>';
}
