import { h, btn, openMid, closePop, crestPic } from './panels.js';
import { set, THEMES, unlocked, discover, portals, sound } from './settings.js';
import { CRESTS } from './presets.js';
import { petList, pickPet, explore } from './pets.js';
import { sinkOn, tiny, KINDS } from './parts.js';
import { ALL, LASTS, comesWith } from './bestiary.js';
import { summon } from './flair.js';
import { middle } from './stage.js';
import { S, selected } from './model.js';
import { COMBOS } from './rare.js';
import { secrets, dress, tint } from './friends.js';
import { finishes } from './materials.js';
import { EVOS } from './evolutions.js';

const quiet = text=>h('p',{class:'quiet'},text);
function portrait(id, outfit = set.outfits[id] || {}, size = 82) {
  const [k,index] = id.split('/'), [, , draw, , hat] = petList[k][index];
  const c = h('canvas',{width:200,height:200,style:'width:'+size+'px;height:'+size+'px;filter:'+tint(outfit)});
  const ctx = c.getContext('2d'); ctx.translate(100,110); ctx.scale(1.65,1.65);
  sinkOn(ctx,s=>{
    draw(s,{t:2,go:false,k:1,a:0,g:0,fell:false});
    dress(s,outfit,hat,1);
  });
  return c;
}
// ---------- the Bestiary ----------
const SIZES = {big:['Big ones','1 in 6,000 particles'],kind:['Each kind’s own','1 in 1,000 particles'],small:['Small ones','1 in 500 particles']};
const got = id=>!!set.book['rare/'+id];
const colorsOf = e=>{ // its own kind has nice colors to show it in
  const css=getComputedStyle(document.documentElement), v=n=>css.getPropertyValue(n).trim();
  return e.size==='big' ? [v('--acc')||'#36f06c','#c04dff'] : [v('--acc')||'#36f06c',v('--ink')||'#ffffff'];
};
function rarePic(e,px,alive) { // a picture, or a moving one that stops by itself when it leaves the page
  const D=Math.min(2,devicePixelRatio)*(alive?1:.8), c=h('canvas',{width:Math.round(px*D),height:Math.round(px*D),style:'width:'+px+'px;height:'+px+'px'});
  const x=c.getContext('2d'), r=px*(e.size==='small'?.34:e.size==='big'?.23:.25), mid=px*.52, [a1,a2]=colorsOf(e), q=tiny(e.kind||'embers',a1,a2,[[px/2,mid,0,-1,0]],{}), long=LASTS[e.size], t0=performance.now();
  const paint=(a,t,f=1)=>{x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,px,px);sinkOn(x,s=>e.f({s,q,x:px/2,y:mid,r,a,t,e:f,c:a1,c2:a2,n:3}));};
  paint(.42,8.4);
  if(alive&&set.motion) {
    let last=0;
    const go=now=>{
      if(!c.isConnected)return;
      requestAnimationFrame(go); if(now-last<(set.fast?40:15))return; last=now;
      const u=(now-t0)/1000/long+.12, a=u%1; paint(a,5+(now-t0)/1000,Math.max(0,Math.min(1,a*7,(1-a)*7)));
    };
    requestAnimationFrame(go);
  }
  return c;
}
let shown='big', chosen='';
function bestiary() {
  const all=Object.values(ALL), split=h('div',{class:'studio-split bestiary'}), have=all.filter(e=>got(e.id)).length;
  const hint=e=>e.size==='big'?'Any kind of particle can bring it':'Comes with '+comesWith(e).map(k=>KINDS[k]).slice(0,4).join(', ')+(e.kind&&e.type>1?' (Type '+e.type+')':'');
  function draw() {
    const list=all.filter(e=>e.size===shown); let e=ALL[chosen];
    if(!e||e.size!==shown) e=list.find(q=>got(q.id))||list[0]; chosen=e.id; const mine=got(e.id);
    const call=()=>{ const o=S.doc&&!document.body.classList.contains('home'), p=o&&selected().find(q=>q.parts.on)?.parts, [c,c2]=p?[p.color,p.color2||p.color]:colorsOf(e); closePop(); summon(e,o?middle():[innerWidth/2,innerHeight/2],c,c2); sound('fuse'); };
    split.replaceChildren(h('div',{class:'wardrobe'},mine?rarePic(e,200,true):h('div',{class:'unknown big'},'?'),h('strong',0,mine?e.name:'Not caught yet'),mine&&quiet(e.text),
      h('small',0,hint(e)+'.'),h('small',0,SIZES[e.size][1]+'.'),mine?btn('Summon','play',call,'main','It appears in your drawing for a few seconds. It is not saved in it'):quiet('When you see it in your drawing, click it with the Select tool.')),
      h('div',{class:'studio-options'},h('div',{class:'grid g3'},Object.entries(SIZES).map(([k,[l]])=>{const m=all.filter(q=>q.size===k);return btn(l+' '+m.filter(q=>got(q.id)).length+'/'+m.length,null,()=>{shown=k;chosen='';draw();},k===shown?'on':'');})),
        h('div',{class:'grid g4 rares'},list.map(q=>h('button',{class:'sample'+(q===e?' on':''),onclick:()=>{chosen=q.id;const y=split.querySelector('.rares').scrollTop;draw();split.querySelector('.rares').scrollTop=y;}},got(q.id)?rarePic(q,74):h('div',{class:'unknown'},'?'),got(q.id)?q.name:'?')))));
  }
  draw();
  return [h('div',{class:'between'},quiet('Rare particles appear by chance. Click one while you draw to catch it. Then you can summon it from here.'),h('strong',{style:'white-space:nowrap'},have+' of '+all.length+' caught')),split];
}
export function collection(create, first = 0) {
  const themes = Object.entries(THEMES).filter(unlocked);
  let key = set.pin?.split('/')[0] || set.theme, current = set.pin || key+'/0', page = first;
  const pages = ['Pets','Crests','Secrets','Effects','Bestiary'], order = [0,4,1,2,3];
  const nav = h('div',{class:'studio-nav'}), area = h('div',{class:'studio-area'});
  const choose = h('select',{'aria-label':'Pet world',onchange:()=>{key=choose.value;current=key+'/0';draw();}},
    themes.map(([k,t])=>h('option',{value:k,selected:k===key},t[0])));
  function wardrobe() {
    const [k,i] = current.split('/'), species = petList[k][i][0];
    const outfit = {...set.outfits[current]}, image = h('div');
    const paint = ()=>image.replaceChildren(portrait(current,outfit,145));
    const name = h('input',{value:outfit.name||'',placeholder:species,maxLength:22,'aria-label':'Nickname'});
    const pick = (label,prop,options)=> h('label',{class:'between'},label,h('select',{'aria-label':label,onchange:e=>{
      outfit[prop]=e.target.value;paint();
    }},options.map(([v,l])=>h('option',{value:v,selected:String(outfit[prop]||'')===v},l))));
    paint();
    return h('div',{class:'wardrobe'},image,h('strong',0,species),name,
      pick('Hat','hat',[['','Automatic'],['Wizard','Wizard'],['Crown','Crown'],['Halo','Halo'],['None','None']]),
      pick('Accessory','charm',[['','None'],['Bow','Bow'],['Medal','Medal']]),
      pick('Color','hue',[['','Original'],['55','+55°'],['115','+115°'],['180','Opposite'],['240','+240°'],['295','+295°']]),
      btn('Keep this pet','play',()=>{ outfit.name=name.value.trim(); set.outfits[current]=outfit; pickPet(current); draw(); },'main'),
      btn('Rotate visitors',null,()=>{pickPet('');draw();},!set.pin?'on':''));
  }
  function draw(n = page) {
    page = n;
    nav.replaceChildren(...order.map(i=>btn(pages[i],null,()=>draw(i),n===i?'on':'')));
    if(n===4) area.replaceChildren(...bestiary());
    else if(n===0) {
      const cards = petList[key].map(([name],i)=>{
        const id=key+'/'+i, found=set.book['pet/'+id];
        if(i===3&&!set.book['secret/'+key]) return btn('Secret friend · '+secrets[key][0],null,()=>draw(2),'sample');
        return h('button',{class:'sample'+(current===id?' on':''),onclick:()=>{current=id;discover('pet/'+id);draw();}},
          portrait(id), set.outfits[id]?.name || name, h('small',0,set.pin===id?'Staying with you':found?'Met':'Meet me'));
      });
      const count = Object.keys(set.book).filter(k=>k.startsWith('pet/')).length;
      area.replaceChildren(h('div',{class:'studio-split'},wardrobe(),h('div',{class:'studio-options'},
        h('div',{class:'between'},choose,h('strong',0,count+(count===1?' friend met':' friends met'))),
        h('div',{class:'grid g2'},cards),quiet('Pick a friend to dress up. Keep this pet saves the name and outfit across all worlds.'))));
    } else if(n===1) {
      area.replaceChildren(quiet('Make a crest to collect it, or light its stars in Play.'),h('div',{class:'grid g4'},themes.map(([k])=>{
        const p=CRESTS[k];
        return h('button',{class:'sample',onclick:()=>{discover('crest/'+k); closePop(); create(p.f,p.name);}},
          crestPic(k,90),p.name,h('small',0,set.stars?.[k]?'★ Stars lit':set.book['crest/'+k]?'Collected':'Make crest'));
      })));
    } else if(n===2) {
      const action=secrets[set.theme][0];
      area.replaceChildren(h('h3',0,THEMES[set.theme][0]),
        quiet('Try the landmark in Play, or discover its friend right here. Switch worlds in Settings and themes.'),
        btn(action,null,()=>{explore();key=set.theme;choose.value=key;current=key+'/3';draw(0);},'main'),
        h('h3',0,'Hidden worlds'),h('div',{class:'grid g2'},Object.entries(portals).map(([k,name])=>
          h('div',{class:'entry'},set.book['mix/'+name]?THEMES[k][0]:'Mix '+COMBOS.find(q=>q.name===name).k.map(v=>KINDS[v]).join(' + ')+' in Studio'))),
        h('h3',0,'Landmarks'),h('div',{class:'grid g3'},themes.map(([k,t])=>h('div',{class:'entry'},h('strong',0,t[0]),h('small',0,set.book['secret/'+k]?'★ '+secrets[k][3]:secrets[k][0])))));
    } else {
      area.replaceChildren(quiet('Roll the dice in Studio to find materials and evolutions, or combine particles in the Chaos lab. Each discovery stays here.'),
        ...[['Materials','finish',finishes],['Evolutions','evo',EVOS]].flatMap(([title,what,all])=>{ const list=Object.entries(all), n=list.filter(([k])=>set.book[what+'/'+k]).length;
          return [h('h3',0,title+' · '+n+' of '+list.length+' found'),h('div',{class:'grid g4'},list.map(([k,[name]])=>h('div',{class:'entry'},set.book[what+'/'+k]?'★ '+name:'?')))]; }),
        h('h3',0,'Particle secrets'),h('div',{class:'grid g3'},COMBOS.map(q=>h('div',{class:'entry'},
          h('strong',0,set.book['mix/'+q.name]?'★ '+q.name:'?'),h('small',0,q.k.map(k=>KINDS[k]).join(' + '))))));
    }
  }
  openMid([h('h2',0,'Collection'),nav,area]);draw();
}
