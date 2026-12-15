// Studio works on drafts until Apply. Evolution always makes a new document.
import { S, selected, clone, touch, toast, commit, frame, transform, snapshot } from './model.js';
import { set, keepSettings, sound, discover, portals, unlocked, THEMES } from './settings.js';
import { openMid, closePop, h, btn, refresh, thumb, crestPic, START } from './panels.js';
import { comboFor } from './rare.js';
import { KINDS, MOST } from './parts.js';
import { finishes } from './materials.js';

const kinds = { steam:'smoke', tesla:'lightning', venom:'eyes', slime:'toxic', terminal:'code', forest:'fireflies', necro:'skulls', ember:'flames', blood:'bats', ocean:'bubbles', storm:'lightning', clock:'gears', ice:'snow', arcade:'glitch', space:'stars', tomb:'magic', meadow:'wind' };
const pages = ['Theme magic','Materials','Evolution','Chaos lab','In the scene'];
const quiet = text => h('p',{class:'quiet'},text);
const editable = o => !o.hide && !o.lock && !o.ref;
const fillable = o => !['img','none'].includes(o.fill.t) && (o.k !== 'line' || o.closed);
const layer = (kind,color,color2) => ({kind, color, color2, speed:45, spread:110, form:'natural', from:'edge', dir:0, ...START[kind], count:32});
const mix = list => ({ ...list[0], on:true, mix:list.length > 1, more:list.slice(1), rare:list[0].rare || 'lots' });
const visible = objs => objs.filter(o => !o.hide && !o.ref);
function magic(objs, key) {
  const t = THEMES[key], light = t[5], accent = t[7], dark = t[3];
  objs.forEach((o,i) => {
    if (fillable(o)) {
      const rgb = parseInt(o.fill.a.slice(1),16);
      const shade = ((rgb>>16)*3 + (rgb>>8&255)*6 + (rgb&255))/10;
      const deep = shade < 108 && objs.length > 1;
      o.fill = {...o.fill, t:'linear', ang:64, a:deep ? t[4] : shade>195 ? light : accent, b:deep ? t[1] : shade>195 ? accent : t[4] };
    }
    if (o.stroke.on || !fillable(o)) o.stroke.color = i%2 ? dark : accent;
    o.glow = {on:true, color:accent, size:30, power: i ? 26 : 52};
    o.parts = i ? {...o.parts,on:false} : {...layer(kinds[key],accent,light),on:true};
  });
}
function material(objs, key) {
  const [,colors] = finishes[key];
  for (const [i,o] of objs.entries()) {
    if (fillable(o)) {
      o.fill = {...o.fill,t:'material',material:key,a:colors[1]};
      // Keep the silhouette of smaller details against a textured base.
      if (i && !o.stroke.on) {
        const b = frame([o]);
        o.stroke = {...o.stroke,on:true,w:Math.max(.5,Math.min(b.w,b.h)*.038),color:key==='lava'?'#ffca62':'#140e26'};
      }
    }
    else if (o.stroke.on || o.k === 'line') o.stroke.color = colors[1];
    o.glow = {on:true,color:colors[1],size:key === 'gem' ? 48 : 22,power:key === 'gem' ? 66 : 28};
  }
}
export function evolve(source) {
  return ['ember','ice','clock','arcade','space','forest'].map((key,i) => {
    const objs = clone(source), change = objs.filter(editable);
    if (change.length) {
      magic(change,key);
      if (i < 5) {
        const key = Object.keys(finishes)[i];
        material(change,key);
        if (change.length > 1 && fillable(change[0])) {
          change[0].fill = {...change[0].fill,t:'radial',a:finishes[key][1][0],b:'#090918'};
        }
      }
      const b = frame(change);
      // Keep mirror centers and custom particle origins together.
      transform(snapshot(change),{pivot:b.c,s:.88 + i*.018,d:[-9,6,0,-6,9,0][i],keepWarp:true});
      change[0].parts.form = ['fountain','orbit','natural','stream','vortex','swarm'][i];
    }
    return {objs,name:['Volcanic','Glacier','Gilded','Spectrum','Starlight','Wildwood'][i]};
  });
}
function recordMix(list) {
  const combos = comboFor(list.map(p=>p.kind));
  for (const q of combos) {
    const portal = Object.keys(portals).find(k=>portals[k] === q.name);
    if (discover('mix/'+q.name) && portal) toast(THEMES[portal][0]+' is now in Settings and themes!');
  }
  return combos.map(q=>q.name).join(' · ');
}
export function openStudio({copy, display, animate}) {
  const doc = S.doc, selection = selected(), targets = (selection.length ? selection : doc.objs).filter(editable);
  let theme = set.theme, finish = 'gold', page = 0, allLayers = !!selection.length;
  const start = targets.find(o=>o.parts.on)?.parts;
  let list = start ? clone([start,...(start.mix ? start.more || [] : [])]).map(({more,at,...q})=>q.from==='custom'?{...q,from:'edge'}:q) : [layer('flames','#ff8629','#ffe89f')];
  const name = h('input',{placeholder:'Recipe name',maxLength:32,'aria-label':'Recipe name'});
  const nav = h('div',{class:'studio-nav'}), area = h('div',{class:'studio-area'});
  const displayArt = (objs,size) => thumb(visible(objs),size,Math.round(size*.14),true);
  function draw(n = page) {
    page = n;
    nav.replaceChildren(...pages.map((title,i)=>btn(title,null,()=>draw(i),i===n?'on':'')));
    const eligible = n===2 || n===4 ? visible(doc.objs) : targets;
    if (!eligible.length || (n===2 && !doc.objs.some(editable))) {
      area.replaceChildren(quiet('Add a shape or select an unlocked layer to try this tool.')); return;
    }
    if (n===2) {
      area.replaceChildren(quiet('Choose a new drawing. Your original stays in the Gallery.'),h('div',{class:'grid g3'},evolve(doc.objs).map(v=>
        h('button',{class:'sample',onclick:()=>copy(v)},displayArt(v.objs,154),v.name))));
      return;
    }
    // Limit particle work on complex emblems unless more layers are requested.
    const active = n===3 && !allLayers ? targets.slice(0,1) : targets;
    const draft = n===4 ? [] : clone(active), opts = h('div',{class:'studio-options'});
    if (n===0) {
      magic(draft,theme);
      opts.append(h('div',{class:'grid g2'}, Object.entries(THEMES).filter(unlocked).map(([k,t])=>
        h('button',{class:k===theme?'on':'',onclick:()=>{theme=k;draw();}},crestPic(k,30),t[0]))));
    } else if (n===1) {
      material(draft,finish);
      opts.append(h('div',{class:'grid'},Object.entries(finishes).map(([k,[title,colors]])=>
        h('button',{class:k===finish?'on':'',onclick:()=>{finish=k;draw();}},
          h('i',{class:'swatch',style:'background:linear-gradient(115deg,'+colors.join(',')+')'}),title))));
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
      opts.append(h('h3',0,THEMES[set.theme][0]), quiet('Show a snapshot of this page inside the Gallery scene. Use Play to see it up close.'),
        btn('Show my emblem','stuff',()=>display(true),'main'), btn('Hide my emblem',null,()=>display(false)),
        h('h3',0,'Living emblems'), btn('Animated GIF or video','export',animate));
    }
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
      h('div',{style:'background:'+(doc.bg || 'var(--stage)')},displayArt(n===4 ? doc.objs : preview,246)), quiet(caption),
      n!==4 && btn(n===3?'Apply mix':'Apply '+pages[n].toLowerCase(),null,apply,'main')), opts));
  }
  openMid([h('h2',0,'Studio'),nav,area]); draw();
}
