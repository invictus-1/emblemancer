// Studio works on drafts until Apply. Evolution always makes a new document.
import { S, selected, clone, touch, toast, commit } from './model.js';
import { set, keepSettings, sound, discover, portals, unlocked, THEMES } from './settings.js';
import { openMid, closePop, h, btn, refresh, thumb, crestPic } from './panels.js';
import { comboFor } from './rare.js';
import { KINDS, MOST } from './parts.js';
import { finishes, swatch } from './materials.js';
import { EVOS, evolve, magic, material, layer, editable } from './evolutions.js';

const pages = ['Theme magic','Materials','Evolution','Chaos lab','In the scene'];
const quiet = text => h('p',{class:'quiet'},text);
const mix = list => ({ ...list[0], on:true, mix:list.length > 1, more:list.slice(1), rare:list[0].rare || 'lots' });
const visible = objs => objs.filter(o => !o.hide && !o.ref);
// ---------- surprises: materials and evolutions are unknown until the dice bring them ----------
const have = (what,key) => !!set.book[what+'/'+key];
const unknown = () => h('div',{class:'unknown'},'?');
export function luckyOne(keys, what, last) { // mostly one he has not had yet
  const fresh = keys.filter(k=>!have(what,k)), list = fresh.length && Math.random() < .85 ? fresh : keys.filter(k=>k!==last);
  return list[Math.floor(Math.random()*list.length)] || keys[0];
}
const PIPS = [[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
function dieFace(die,n) { die.replaceChildren(...PIPS[n].map(at=>h('i',{style:'grid-area:'+Math.ceil(at/3)+'/'+((at-1)%3+1)}))); }
function roller(keys, what, last, f) { // the button with its die. f gets the key, and if it is a new one
  const die = h('span',{class:'die','aria-hidden':'true'}); let busy = false; dieFace(die,4);
  const b = h('button',{class:'main dice',title:'You get a random one. Most of the time it is one you do not have yet',onclick:()=>{
    if (busy) return; busy = true; const key = luckyOne(keys,what,last), end = () => { if (b.isConnected) f(key,discover(what+'/'+key)); };
    if (!set.motion) { sound('fuse'); return end(); }
    die.classList.add('roll'); let n = 0;
    const turn = () => { if (!b.isConnected) return; if (n === 7) { sound('fuse'); return end(); } dieFace(die,(n*5+Math.floor(Math.random()*5)+1)%6); if (n%2===0) sound('tick'); n++; setTimeout(turn,45+n*13); }; turn();
  }},die,'Roll The Dice');
  return b;
}
const tally = (keys,what) => h('strong',{class:'tally'},keys.filter(k=>have(what,k)).length+' of '+keys.length+' found');
function recordMix(list) {
  const combos = comboFor(list.map(p=>p.kind));
  for (const q of combos) {
    const portal = Object.keys(portals).find(k=>portals[k] === q.name);
    if (discover('mix/'+q.name) && portal) toast(THEMES[portal][0]+' is now in Settings and themes!');
  }
  return combos.map(q=>q.name).join(' · ');
}
export function openStudio({copy, display, animate, scene}) {
  const doc = S.doc, selection = selected(), targets = (selection.length ? selection : doc.objs).filter(editable);
  let theme = set.theme, finish = Object.keys(finishes).find(k=>have('finish',k)), evo = Object.keys(EVOS).find(k=>have('evo',k)), news = '', page = 0, allLayers = !!selection.length;
  const start = targets.find(o=>o.parts.on)?.parts;
  let list = start ? clone([start,...(start.mix ? start.more || [] : [])]).map(({more,at,...q})=>q.from==='custom'?{...q,from:'edge'}:q) : [layer('flames','#ff8629','#ffe89f')];
  const name = h('input',{placeholder:'Recipe name',maxLength:32,'aria-label':'Recipe name'});
  const nav = h('div',{class:'studio-nav'}), area = h('div',{class:'studio-area'});
  const displayArt = (objs,size) => thumb(visible(objs),size,Math.round(size*.14),true);
  const evolved = new Map(), grown = key => { if (!evolved.has(key)) evolved.set(key,evolve(doc.objs,[key])[0]); return evolved.get(key); }, pictures = new Map();
  // Pictures of evolutions are drawn one at a time, and only when they are on the screen.
  let queue = [], drawing = 0;
  const next = () => { drawing = 0; const el = queue.shift(); if (el?.isConnected) { const key = el.dataset.evo; if (!pictures.has(key)) pictures.set(key,displayArt(grown(key).objs,104)); el.replaceChildren(pictures.get(key)); } if (queue.length) drawing = setTimeout(next,25); };
  const watcher = new IntersectionObserver(list=>{ for (const e of list) { if (e.isIntersecting) { watcher.unobserve(e.target); queue.push(e.target); } } if (queue.length && !drawing) drawing = setTimeout(next,25); });
  const reveal = () => { const box = area.querySelector('.surprises'), el = box.querySelector('.on'); if (el) { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) box.scrollTop += a.top-b.top-(b.height-a.height)/2; } }; // show the one that came out
  function evolutions() {
    const keys = Object.keys(EVOS), split = h('div',{class:'studio-split'}), scroll = area.querySelector('.surprises')?.scrollTop || 0;
    const make = () => copy(grown(evo));
    split.append(h('div',{class:'studio-preview'},h('div',{style:'background:'+(doc.bg || 'var(--stage)')},displayArt(evo ? grown(evo).objs : doc.objs,246)),
      evo ? h('strong',{class:'got'},news+EVOS[evo][0]) : quiet('Roll the dice to see what it turns into.'), evo && btn('Make this one',null,make,'main'), evo && quiet('It becomes a new drawing. Your original stays in the Gallery.')),
      h('div',{class:'studio-options'},h('div',{class:'between'},tally(keys,'evo'),roller(keys,'evo',evo,(key,fresh)=>{evo=key;news=fresh?'New: ':'';draw();})),
        h('div',{class:'grid g4 surprises'},keys.map(key=>{
          if (!have('evo',key)) return h('div',{class:'sample hidden-one',title:'Roll the dice to find it'},unknown());
          const place = h('div',{class:'place'}); place.dataset.evo = key; if (pictures.has(key)) place.append(pictures.get(key)); else watcher.observe(place);
          return h('button',{class:'sample'+(key===evo?' on':''),onclick:()=>{evo=key;news='';draw();}},place,EVOS[key][0]);
        }))));
    watcher.takeRecords(); area.replaceChildren(split); split.querySelector('.surprises').scrollTop = scroll; reveal();
  }
  function draw(n = page) {
    if (n !== page) news = '';
    page = n;
    nav.replaceChildren(...pages.map((title,i)=>btn(title,null,()=>draw(i),i===n?'on':'')));
    const eligible = n===2 || n===4 ? visible(doc.objs) : targets;
    if (!eligible.length || (n===2 && !doc.objs.some(editable))) {
      area.replaceChildren(quiet('Add a shape or select an unlocked layer to try this tool.')); return;
    }
    if (n===2) {
      return evolutions();
    }
    // Limit particle work on complex emblems unless more layers are requested.
    const active = n===3 && !allLayers ? targets.slice(0,1) : targets;
    const draft = n===4 ? [] : clone(active), opts = h('div',{class:'studio-options'});
    if (n===0) {
      magic(draft,theme);
      opts.append(h('div',{class:'grid g2'}, Object.entries(THEMES).filter(unlocked).map(([k,t])=>
        h('button',{class:k===theme?'on':'',onclick:()=>{theme=k;draw();}},crestPic(k,30),t[0]))));
    } else if (n===1) {
      if (finish) material(draft,finish);
      const keys = Object.keys(finishes);
      opts.append(h('div',{class:'between'},tally(keys,'finish'),roller(keys,'finish',finish,(key,fresh)=>{finish=key;news=fresh?'New: ':'';draw();})),
        h('div',{class:'grid g4 surprises'},keys.map(k=>have('finish',k)
          ? h('button',{class:'sample'+(k===finish?' on':''),onclick:()=>{finish=k;news='';draw();}},swatch(k),finishes[k][0])
          : h('div',{class:'sample hidden-one',title:'Roll the dice to find it'},unknown()))));
      opts.append(quiet('Fills get the texture. Open lines get its color. Pictures keep their pixels.'));
    } else if (n===3) {
      const combos = recordMix(list);
      draft.forEach(o=>o.parts=clone(mix(list)));
      const labels = list.map(p=>KINDS[p.kind]).join(' + ');
      opts.append(h('div',{class:'between'},h('strong',0,combos || labels),
        targets.length>1 && btn(allLayers?'Use base only':'Use all layers',null,()=>{allLayers=!allLayers;draw();})),h('div',{class:'grid g4'},Object.entries(KINDS).map(([k,title])=>{
        const i = list.findIndex(p=>p.kind===k);
        return btn(title,null,()=>{
          if (i>=0) { if(list.length===1)return toast('Keep one effect in the mix.'); list.splice(i,1); }
          else if (list.length<MOST) list.push(layer(k,THEMES[theme][7],THEMES[theme][5]));
          else return toast('Pick a highlighted effect to make room.');
          draw();
        },i>=0?'on':'');
      })),h('div',{class:'row'},name,btn('Save recipe','save',()=>{
        const title = name.value.trim() || labels;
        if (set.recipes.some(r=>r.name===title)) return toast('Choose a different name to keep both recipes.');
        set.recipes.push({name:title,list:clone(list)}); keepSettings(); name.value=''; draw(); sound('save');
      })), h('div',{class:'recipe-list'},set.recipes.map(r=>btn(r.name,null,()=>{list=clone(r.list);draw();}))));
    } else {
      const s = scene?.() || {anims:[],place:'small'}, pick = (label,list,now) => { const e = h('select',{'aria-label':label},Object.entries(list).map(([k,v])=>h('option',{value:k},v))); e.value = now; return [h('label',{class:'between'},label,e),e]; };
      const [a,what] = pick('What moves',{none:'Only the particles',...Object.fromEntries(s.anims.map(q=>[q.id,q.name]))},s.anims.find(q=>q.id===s.now)?.id || s.anims[0]?.id || 'none'), [b,where] = pick('Place',{small:'Small, in the scene',big:'Big, in the middle',full:'The whole background'},s.place);
      opts.append(h('h3',0,THEMES[set.theme][0]), quiet('This page lives in the Gallery scene of this theme, with its animation and its particles. Use Play to see it up close.'), a, b,
        btn('Show my emblem','stuff',()=>display(true,what.value,where.value),'main'), btn('Hide my emblem',null,()=>display(false)),
        h('h3',0,'Living emblems'), btn('Make a GIF or video','export',animate));
    }
    const ready = n!==1 || finish, scroll = n===1 && area.querySelector('.surprises')?.scrollTop || 0;
    const edited = new Map(draft.map(o=>[o.id,o]));
    const preview = doc.objs.map(o=>edited.get(o.id)||o);
    const caption = n===4 ? 'Whole page' : n===3 && !allLayers && targets.length>1 ? 'Base layer only' : selection.length ? 'Selected shapes' : 'All unlocked shapes';
    const apply = () => {
      if (S.doc !== doc) return;
      active.forEach((o,i)=>{
        for (const k of n===3 ? ['parts'] : n===0 ? ['fill','glow','stroke','parts'] : ['fill','glow','stroke']) o[k]=draft[i][k];
        touch(o);
      });
      if (n===1) discover('finish/'+finish);
      closePop(); commit(); refresh(); sound('paint');
    };
    area.replaceChildren(h('div',{class:'studio-split'},h('div',{class:'studio-preview'},
      h('div',{style:'background:'+(doc.bg || 'var(--stage)')},displayArt(n===4 ? doc.objs : preview,246)), n===1 && finish && h('strong',{class:'got'},news+finishes[finish][0]), quiet(ready ? caption : 'Roll the dice to get your first material.'),
      n!==4 && ready && btn(n===3?'Apply mix':n===1?'Apply material':'Apply '+pages[n].toLowerCase(),null,apply,'main')), opts));
    if (scroll) area.querySelector('.surprises').scrollTop = scroll;
    if (n===1) reveal();
  }
  openMid([h('h2',0,'Studio'),nav,area],()=>watcher.disconnect()); draw();
}
