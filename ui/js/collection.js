import { h, btn, openMid, closePop, crestPic } from './panels.js';
import { set, THEMES, unlocked, discover, portals } from './settings.js';
import { CRESTS } from './presets.js';
import { petList, pickPet, explore } from './pets.js';
import { sinkOn, KINDS } from './parts.js';
import { COMBOS } from './rare.js';
import { secrets, dress, tint } from './friends.js';
import { finishes } from './materials.js';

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
export function collection(create) {
  const themes = Object.entries(THEMES).filter(unlocked);
  let key = set.pin?.split('/')[0] || set.theme, current = set.pin || key+'/0', page = 0;
  const pages = ['Pets','Crests','Secrets','Effects'];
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
    nav.replaceChildren(...pages.map((l,i)=>btn(l,null,()=>draw(i),n===i?'on':'')));
    if(n===0) {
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
      area.replaceChildren(quiet('Try a finish in Studio or combine particles in the Chaos lab. Each discovery stays here.'),
        h('h3',0,'Materials'), h('div',{class:'grid g3'},Object.entries(finishes).map(([k,[name]])=>h('div',{class:'entry'},(set.book['finish/'+k]?'★ ':'')+name))),
        h('h3',0,'Particle secrets'),h('div',{class:'grid g3'},COMBOS.map(q=>h('div',{class:'entry'},
          h('strong',0,set.book['mix/'+q.name]?'★ '+q.name:'?'),h('small',0,q.k.map(k=>KINDS[k]).join(' + '))))));
    }
  }
  openMid([h('h2',0,'Collection'),nav,area]);draw();
}
