// GIF89a with a local palette per frame. Split populated RGB boxes at
// their midpoint, prioritizing boxes with wide ranges and many pixels.
function quantize(rgba, skip) { // skip: pixels that stay out, they get number 255
  const count = new Uint32Array(32768), pixels = new Uint16Array(rgba.length / 4), colors=[];
  for(let i=0,j=0;i<rgba.length;i+=4) {
    const k = (rgba[i]>>3)<<10 | (rgba[i+1]>>3)<<5 | rgba[i+2]>>3;
    if(skip && skip[j]) { j++; continue; }
    pixels[j++]=k;
    if(!count[k]++) colors.push(k);
  }
  function box(keys) {
    let size=0, range=0, axis=0, split=0;
    for(const k of keys) size+=count[k];
    for(const shift of [5,10,0]) {
      let lo=32,hi=0;
      for(const k of keys) { const v=k>>shift&31; lo=Math.min(lo,v); hi=Math.max(hi,v); }
      if(hi-lo>range) { range=hi-lo; axis=shift; split=(lo+hi)/2; }
    }
    return {keys,axis,split,score:range*Math.sqrt(size)};
  }
  const boxes=[box(colors)];
  while(boxes.length<(skip?255:256)) {
    let at=0;
    for(let i=1;i<boxes.length;i++) if(boxes[i].score>boxes[at].score) at=i;
    const {score,keys,axis,split}=boxes[at];
    if(!score) break;
    const a=[],b=[];
    for(const k of keys) ((k>>axis&31)<=split?a:b).push(k);
    boxes[at]=box(a); boxes.push(box(b));
  }
  const palette=new Uint8Array(768), map=new Uint8Array(32768);
  boxes.forEach(({keys},i)=>{
    let r=0,g=0,b=0,total=0;
    for(const k of keys) {
      map[k]=i;
      const n=count[k]; total+=n; r+=n*(k>>10); g+=n*(k>>5&31); b+=n*(k&31);
    }
    palette.set([r,g,b].map(c=>Math.round(c*255/(31*total))),3*i);
  });
  return {palette,indices:Uint8Array.from(pixels,(k,i)=>skip && skip[i] ? 255 : map[k])};
}
function lzw(indices) {
  const bytes=[], dict=new Map();
  let width=9, next=258, bits=0, pending=0;
  function send(code) {
    pending|=code<<bits; bits+=width;
    while(bits>=8) { bytes.push(pending&255); pending>>>=8; bits-=8; }
  }
  send(256);
  let prefix=indices[0];
  for(let i=1;i<indices.length;i++) {
    const suffix=indices[i], key=prefix*256+suffix;
    if(dict.has(key)) { prefix=dict.get(key); continue; }
    send(prefix);
    if(next===4096) {
      send(256); dict.clear(); next=258; width=9;
    } else {
      // The decoder adds a dictionary entry one code later.
      if(next===(1<<width)) width++;
      dict.set(key,next++);
    }
    prefix=suffix;
  }
  send(prefix);
  if(next===(1<<width) && width<12) width++;
  send(257);
  if(bits) bytes.push(pending&255);
  const out=[8];
  for(let i=0;i<bytes.length;i+=255) {
    const block=bytes.slice(i,i+255);
    out.push(block.length,...block);
  }
  out.push(0);
  return new Uint8Array(out);
}
// clear: see-through where nothing is. Otherwise only what changed since the picture before is stored, which makes the file much smaller.
export function gif(w,h,clear=false) {
  let before=null;
  const bytes=(...a)=>new Uint8Array(a), size=bytes(w,w>>8,h,h>>8);
  const chunks=['GIF89a',size,bytes(112,0,0,33,255,11),'NETSCAPE2.0',bytes(3,1,0,0,0)];
  return {
    frame(rgba,delay) {
      let x0=0,y0=0,x1=w,y1=h, skip=null; const now=new Uint32Array(rgba.buffer.slice(rgba.byteOffset,rgba.byteOffset+rgba.byteLength));
      if(clear) { skip=new Uint8Array(w*h); for(let i=0;i<skip.length;i++) skip[i]=rgba[i*4+3]<110; }
      else if(before) {
        x0=w; y0=h; x1=y1=0; for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i++) if(now[i]!==before[i]) { if(x<x0) x0=x; if(x>=x1) x1=x+1; if(y<y0) y0=y; y1=y+1; }
        if(!x1) { x0=y0=0; x1=y1=1; }
        const W=x1-x0,H=y1-y0,part=new Uint8ClampedArray(W*H*4); skip=new Uint8Array(W*H);
        for(let y=0,i=0;y<H;y++) for(let x=0;x<W;x++,i++) { const k=(y+y0)*w+x+x0; if(now[k]===before[k]) skip[i]=1; else part.set(rgba.subarray(k*4,k*4+4),i*4); }
        rgba=part;
      }
      before=now;
      const {palette,indices}=quantize(rgba,skip), W=x1-x0, H=y1-y0;
      chunks.push(bytes(33,249,4,(clear?8:4)|(skip?1:0),delay,delay>>8,skip?255:0,0,44,x0,x0>>8,y0,y0>>8,W,W>>8,H,H>>8,135),palette,lzw(indices));
    },
    finish:()=>new Blob([...chunks,bytes(59)],{type:'image/gif'})
  };
}
