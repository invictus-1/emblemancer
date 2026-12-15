// Landmark, location in the scene, name, body, color, marking.
import { SIGN, F, fig, COGS } from './rare.js';
const {sin,cos,PI} = Math;
export const secrets = {
  venom:['Wake the nest',.74,330,'Jade basilisk','dragon','#65e395','eye'],
  slime:['Stir the pond',.375,430,'Bubble newt','axolotl','#b9ed37','bubble'],
  terminal:['Open the vault',.83,145,'Bit kitten','cat','#4aff9c','chip'],
  forest:['Touch the moon',.72,150,'Lantern moth','moth','#71ffd8','moon'],
  necro:['Wake the portal',.5,216,'Wisp keeper','ghost','#c291ff','skull'],
  ember:['Hatch a dragon',.56,170,'Cinder hatchling','dragon','#ff7940','flame'],
  blood:['Ring the castle bell',.22,300,'Count Velvet','cat','#fc677d','bat'],
  ocean:['Search the reef',.2,465,'Pearl axolotl','axolotl','#4be4ff','pearl'],
  meadow:['Visit the windmill',.705,300,'Clover bun','rabbit','#a3e35b','leaf'],
  storm:['Change destination',.82,360,'Thunder hare','rabbit','#ffcc50','bolt'],
  clock:['Wind the clock',.5,300,'Pocket owl','owl','#ffb342','gear'],
  ice:['Tap the crystal',.74,450,'Snow lynx','cat','#9be4ff','gem'],
  arcade:['Hit the dance floor',.5,480,'Disco jelly','jelly','#ff69fc','star5'],
  space:['Touch the vortex',.64,265,'Orbit whale','whale','#ad96ff','planet'],
  tomb:['Read the glyphs',.6,260,'Scarab prince','moth','#38d9ba','sun'],
  steam:['Turn the rose',.5,238,'Rose phoenix','owl','#ff9f86','flame'],
  tesla:['Charge the coil',.5,207,'Ion ray','moth','#4adfff','bolt']
};
export const routes = ['Thunder Peak','Frost Keep','Moon Junction','Dragon Pass'];
const white='#fff8df', ink='#171327', gold='#ffdb69';
export function friend(name, body, c, mark) {
  return [name,['cat','rabbit','axolotl'].includes(body)?'walk':'fly',(s,{t,g,go})=>{
    const wave=sin(t*(go?10:3)), y=wave*1.6-g*5;
    const shape = (path,x,v,r,color,angle=0,sx=1,sy=1,w=0)=>s.shape(path,x,y+v,r,angle,1,color,w,sx,sy);
    s.soft(0,y,40,.32,c);
    for(const d of [-1,1]) {
      if(body==='moth' || body==='dragon' || mark==='bat') {
        const fin=body==='moth'?'M10 0Q55 -48 40 -4Q31 12 10 6Q43 8 29 21Q20 25 9 8Z':'M10 3Q20 -25 44 -16L37 -6L42 3Q27 -2 25 12L10 6Z';
        shape(fin,0,0,1,ink,d*wave*.18,d,1);
        shape(fin,0,0,.88,c,d*wave*.18,d,1);
        s.dot(d*29,y-4+wave*5,3,1,gold);
      }
      if(['cat','owl','dragon'].includes(body)) shape('M4 -10L18 -24L18 -1Z',0,0,1,body==='dragon'?gold:c,0,d);
      if(body==='rabbit') {
        shape(SIGN.leaf,d*9,-18,2.8,c,d*(1.23+.1*wave),1,.48);
        shape(SIGN.leaf,d*9,-18,2.1,'#ffd5c9',d*(1.23+.1*wave),1,.29);
      }
      if(body==='axolotl') for(let i=-1;i<=1;i++) shape(SIGN.leaf,22*d,i*9,1.8,'#ff86ad',d*(i*.51+.1*wave),1,.5);
      if(body==='jelly'||body==='ghost') for(let j=0;j<2;j++) s.line([d*(5+j*8),y+10,d*(5+j*8)+wave*4,y+18,d*(5+j*8)-wave*3,y+25-j*4],5,1,c);
      else s.dot(10*d,y+14+d*wave*(go?3:0),5,1,ink);
    }
    if(body==='whale') shape('M-12 0Q-29 9 -31 -13L-45 -19L-40 -9L-47 -4L-34 -3Q-27 21 -9 12Z',0,0,1,c,wave*.14);
    s.dot(0,y,19,1,ink); s.dot(0,y,17.5,1,c); s.dot(0,y+6,11,.64,white);
    for(const d of [-1,1]) {
      if(body==='owl') s.dot(d*8,y,8,1,white);
      if(g) s.line([d*5,y+1,d*8,y-2,d*11,y+1],2,1,ink);
      else { s.dot(d*8,y,3.6,1,ink); s.dot(d*8+1,y-1,1,1,white); }
      s.dot(d*12,y+5,2,.8,'#ff8292');
    }
    s.line([-3,y+5,0,y+7,3,y+5],1.5,1,ink);
    if(mark==='gear') shape(COGS[1],0,-11,1,ink,t);
    else if(mark==='skull') fig(s,F.skull,0,y-11,1,0,1,white,ink);
    else if(mark==='planet') shape('M-26 6Q-53 23 1 11T22 -7',0,0,1,gold,0,1,1,2);
    else if(mark==='eye') { s.dot(0,y-10,5,1,white);s.dot(0,y-10,2,1,ink); }
    else if(mark==='bubble'||mark==='pearl') { s.dot(0,y-11,5,.7,white); s.dot(1,y-13,1.7,1,white); }
    else shape(SIGN[mark] || SIGN.hex,0,-11,1.08,mark==='sun'?gold:ink);
    if(g) shape(SIGN.heart,19,-22,1.4,'#ff6687');
  },'make it smile',[0,body==='rabbit'?-31:-23]];
}
export function populate(pets) {
  pets.steam=[friend('Peach puff','ghost','#ffa585','heart'),friend('Teacup','cat','#f49b9f','leaf'),friend('Mint wing','moth','#74e5c0','gear')];
  pets.tesla=[friend('Volt','jelly','#64fff5','bolt'),friend('Nimbus','whale','#98afff','star4'),friend('Circuit','owl','#67e2ff','chip')];
  for(const [key,data] of Object.entries(secrets)) pets[key].push(friend(...data.slice(3)));
}
export function dress(s, outfit, hat, k) {
  const [dx,y]=hat||[0,-29], x=dx*k;
  if(outfit.hat==='Crown') fig(s,F.crown,x,y,2,0,1,gold,gold);
  if(outfit.hat==='Wizard') {
    s.fill([x-11,y+2,x+2,y-21,x+10,y+2],1,'#8353ff');
    s.line([x-14,y+2,x+14,y+2],4,1,'#b191ff');
    s.shape(SIGN.star4,x,y-6,.8,0,1,gold,0,1,1);
  }
  if(outfit.hat==='Halo') s.shape('M-12 0A12 4 0 1 0 12 0A12 4 0 1 0 -12 0',x,y-6,1,0,1,gold,2,1,1);
  if(outfit.charm==='Bow') { s.fill([-10,10,10,20,10,10,-10,20],1,'#ff5284'); s.dot(0,15,3,1,white); }
  if(outfit.charm==='Medal') { s.line([-10,10,0,20,10,10],3,1,'#62dfff'); s.shape(SIGN.star5,0,20,1.4,0,1,gold,0,1,1); }
}
export const tint = outfit => outfit?.hue ? 'hue-rotate('+outfit.hue+'deg)' : 'none';
