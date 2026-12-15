import { S } from './model.js';
import { bake } from './render.js';
import { openMid, h, btn } from './panels.js';
import { saveFile, showFolder, NATIVE, sound } from './settings.js';

export function living(title) {
  let stop;
  const choices=h('select',{'aria-label':'Movement'},['Float','Breathe','Particles only'].map(v=>h('option',0,v)));
  const status=h('p',{role:'status'},'Choose a movement and a file type.');
  const progress=h('progress',{max:1,value:0,hidden:true});
  const controls=h('div',{class:'row'},btn('Save GIF',null,()=>start(false),'main'));
  if(window.MediaRecorder?.isTypeSupported('video/webm')) controls.append(btn('Save WebM video',null,()=>start(true)));
  function start(video) {
    const stamp=new Date().toISOString().replace(/[:.]/g,'-');
    const doc=S.doc, file=title+' '+stamp+(video?'.webm':'.gif'), chunks=[];
    const job=new Worker(new URL('./movie.js',import.meta.url),{type:'module'});
    let recorder,stream,stopped=false,started;
    controls.inert=true; progress.hidden=false; progress.value=0;
    status.textContent='Drawing frames…';
    stop=()=>{
      stopped=true; job.terminate();
      if(recorder?.state==='recording') recorder.stop();
      stream?.getTracks().forEach(t=>t.stop());
      controls.inert=false; progress.hidden=true;
    };
    const fail=e=>{stop(); status.textContent='Could not export. '+(e.message||'Try saving as GIF.');};
    async function save(blob) {
      if(stopped) return;
      if(!blob.size) return fail(new Error('No frames recorded.'));
      try {
        const where=await saveFile(file,blob);
        if(stopped) return;
        status.textContent='Saved '+file+' in '+where;
        if(NATIVE) status.append(btn('Open folder','open',()=>showFolder(file)));
        sound('save'); stop();
      } catch(e) {fail(e);}
    }
    const c=h('canvas'), g=c.getContext('2d');
    job.onerror=fail;
    job.onmessage=({data:m})=>{
      try {
        if(m.error) return fail(new Error(m.error));
        if(m.blob) return save(m.blob);
        if(m.done) {recorder.stop(); return;}
        progress.value=(m.i+1)/m.frames;
        if(!m.bitmap) return;
        if(!recorder) {
          c.width=m.bitmap.width; c.height=m.bitmap.height;
          stream=c.captureStream(24); recorder=new MediaRecorder(stream,{mimeType:'video/webm'});
          recorder.ondataavailable=e=>chunks.push(e.data);
          recorder.onerror=fail;
          recorder.onstop=()=>save(new Blob(chunks,{type:'video/webm'}));
          recorder.start(); started=performance.now();
        }
        g.drawImage(m.bitmap,0,0); m.bitmap.close();
        setTimeout(()=>{if(!stopped)job.postMessage('next');},Math.max(0,started+3000*progress.value-performance.now()));
      } catch(e) {fail(e);}
    };
    job.postMessage({doc:{w:doc.w,h:doc.h,bg:doc.bg,imgs:doc.imgs,objs:doc.objs.filter(o=>!o.hide&&!o.ref).map(bake)},video,style:choices.value});
  }
  openMid([h('h2',0,'Living emblems'),h('div',{class:'studio-options'},
    h('p',0,'Three seconds of movement. GIF loops at 384 px. Video uses 720 px where available. Transparent pages use a dark background.'),
    h('label',{class:'between'},'Movement',choices),controls,progress,status,
    h('small',0,'Closing stops a recording in progress. Particles only keeps the artwork still.'))],()=>stop?.());
}
