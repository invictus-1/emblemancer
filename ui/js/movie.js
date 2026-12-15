// Runs in a dedicated worker so exporting cannot replace the open artwork.
import { S } from './model.js';
import { drawPage, pictureLoaded } from './render.js';
import { gif } from './gif.js';

onmessage = async ({data:{doc,style,video}}) => {
  try {
    S.doc=doc;
    await Promise.all(doc.objs.map(o=>o.fill.img && pictureLoaded(o.fill.img)));
    const k=(video?720:384)/Math.max(doc.w,doc.h);
    const w=Math.max(2,Math.round(doc.w*k/2)*2), h=Math.max(2,Math.round(doc.h*k/2)*2);
    const canvas=new OffscreenCanvas(w,h), g=canvas.getContext('2d',{alpha:false,willReadFrequently:!video});
    const result=gif(w,h), frames=video?72:36;
    for(let i=0;i<frames;i++) {
      const a=i*2*Math.PI/frames, float=style==='Float', scale=float ? .94 : style==='Breathe' ? .94-.06*Math.cos(a) : 1;
      g.fillStyle=doc.bg || '#0b0f0c'; g.fillRect(0,0,w,h);
      g.save(); g.translate(w/2,h/2+(float?h*.028*Math.sin(a):0));
      g.scale(k*scale,k*scale); g.translate(-doc.w/2,-doc.h/2);
      drawPage(g,k*scale,8+3*i/frames,{bg:false,max:video?720:384}); g.restore();
      if(video) {
        const bitmap=canvas.transferToImageBitmap();
        const ready=new Promise(resolve=>onmessage=resolve);
        postMessage({bitmap,i,frames},[bitmap]); await ready;
      } else {
        result.frame(g.getImageData(0,0,w,h).data,i%3===1?9:8);
        postMessage({i,frames});
      }
    }
    postMessage(video?{done:true}:{blob:result.finish()});
  } catch(e) { postMessage({error:e.message}); }
};
