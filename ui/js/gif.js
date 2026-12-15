// GIF89a with a local palette per frame. Split populated RGB boxes at
// their midpoint, prioritizing boxes with wide ranges and many pixels.
function quantize(rgba) {
  const count = new Uint32Array(32768), pixels = new Uint16Array(rgba.length / 4), colors=[];
  for(let i=0,j=0;i<rgba.length;i+=4) {
    const k = (rgba[i]>>3)<<10 | (rgba[i+1]>>3)<<5 | rgba[i+2]>>3;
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
  while(boxes.length<256) {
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
  return {palette,indices:Uint8Array.from(pixels,k=>map[k])};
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
export function gif(w,h) {
  const bytes=(...a)=>new Uint8Array(a), size=bytes(w,w>>8,h,h>>8);
  const chunks=['GIF89a',size,bytes(112,0,0,33,255,11),'NETSCAPE2.0',bytes(3,1,0,0,0)];
  return {
    frame(rgba,delay) {
      const {palette,indices}=quantize(rgba);
      chunks.push(bytes(33,249,4,4,delay,delay>>8,0,0,44,0,0,0,0),size,bytes(135),palette,lzw(indices));
    },
    finish:()=>new Blob([...chunks,bytes(59)],{type:'image/gif'})
  };
}
