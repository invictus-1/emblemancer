// Packs finished video pictures into a file: MP4 (H.264) when the computer can make it, WebM (VP9 or VP8) when it cannot. Nothing is recorded in real time, so a slow computer gives exactly the same video.
const text = s => Uint8Array.from(s, c => c.charCodeAt(0)), u8 = (...a) => Uint8Array.from(a), u16 = (...a) => u8(...a.flatMap(v => [v >> 8 & 255, v & 255])), u32 = (...a) => u8(...a.flatMap(v => [v >>> 24, v >> 16 & 255, v >> 8 & 255, v & 255]));
const join = l => { const n = l.reduce((s, a) => s + a.length, 0), out = new Uint8Array(n); let at = 0; for (const a of l) { out.set(a, at); at += a.length; } return out; };
const box = (type, ...l) => { const b = join(l); return join([u32(b.length + 8), text(type), b]); }, full = (type, v, flags, ...l) => box(type, u32(v << 24 | flags), ...l);
const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
export function mp4({ w, h, fps, frames, conf }) { // frames: [{ data, key }], conf: the avcC block of the encoder
  const T = Math.round(fps * 1000), D = 1000, N = frames.length, long = N * D, ms = Math.round(long / T * 1000), keys = frames.flatMap((f, i) => f.key ? [i + 1] : []), head = box('ftyp', text('isom'), u32(512), text('isomiso2avc1mp41'));
  const moov = at => box('moov', full('mvhd', 0, 0, u32(0, 0, 1000, ms, 0x10000), u16(0x100, 0), u32(0, 0), MATRIX, u32(0, 0, 0, 0, 0, 0, 2)),
    box('trak', full('tkhd', 0, 3, u32(0, 0, 1, 0, ms, 0, 0), u16(0, 0, 0, 0), MATRIX, u32(w << 16, h << 16)),
      box('mdia', full('mdhd', 0, 0, u32(0, 0, T, long), u16(0x55c4, 0)), full('hdlr', 0, 0, u32(0), text('vide'), u32(0, 0, 0), text('Video\0')),
        box('minf', full('vmhd', 0, 1, u16(0, 0, 0, 0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), box('avc1', u8(0, 0, 0, 0, 0, 0), u16(1), u32(0, 0, 0, 0), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff), box('avcC', conf))),
            full('stts', 0, 0, u32(1, N, D)), full('stss', 0, 0, u32(keys.length, ...keys)), full('stsc', 0, 0, u32(1, 1, N, 1)), full('stsz', 0, 0, u32(0, N), join(frames.map(f => u32(f.data.length)))), full('stco', 0, 0, u32(1, at)))))));
  const size = moov(0).length; return new Blob([head, moov(head.length + size + 8), u32(frames.reduce((n, f) => n + f.data.length, 8)), text('mdat'), ...frames.map(f => f.data)], { type: 'video/mp4' });
}
const vint = n => { let k = 1; while (k < 8 && n >= 2 ** (7 * k) - 1) k++; const b = []; for (let i = k - 1; i >= 0; i--) b.push(Math.floor(n / 2 ** (8 * i)) % 256); b[0] |= 1 << 8 - k; return u8(...b); }, num = n => { const b = []; do { b.unshift(n % 256); n = Math.floor(n / 256); } while (n); return u8(...b); };
const tag = (id, ...l) => { const b = join(l.map(v => typeof v === 'number' ? num(v) : typeof v === 'string' ? text(v) : v)); return join([num(id), vint(b.length), b]); }, float = v => new Uint8Array(new Float64Array([v]).buffer).reverse();
export function webm({ w, h, fps, frames, codec }) {
  const at = i => Math.round(i * 1000 / fps), groups = []; frames.forEach((f, i) => { if (!groups.length || f.key && at(i) - at(groups[groups.length - 1][0]) > 1500 || at(i) - at(groups[groups.length - 1][0]) > 30000) groups.push([]); groups[groups.length - 1].push(i); });
  const body = [tag(0x1549A966, tag(0x2AD7B1, 1000000), tag(0x4489, float(at(frames.length))), tag(0x4D80, 'Emblemancer'), tag(0x5741, 'Emblemancer')), tag(0x1654AE6B, tag(0xAE, tag(0xD7, 1), tag(0x73C5, 1), tag(0x83, 1), tag(0x86, codec), tag(0x23E383, Math.round(1e9 / fps)), tag(0xE0, tag(0xB0, w), tag(0xBA, h)))), ...groups.map(g => tag(0x1F43B675, tag(0xE7, at(g[0])), ...g.map(i => { const d = at(i) - at(g[0]); return tag(0xA3, u8(0x81, d >> 8 & 255, d & 255, frames[i].key ? 0x80 : 0), frames[i].data); })))];
  return new Blob([tag(0x1A45DFA3, tag(0x4286, 1), tag(0x42F7, 1), tag(0x42F2, 4), tag(0x42F3, 8), tag(0x4282, 'webm'), tag(0x4287, 2), tag(0x4285, 2)), tag(0x18538067, ...body)], { type: 'video/webm' });
}
const TRY = [['avc1.640033', 0], ['avc1.64002a', 0], ['avc1.4d0033', 0], ['avc1.42e033', 0], ['avc1.42e01f', 0], ['vp09.00.51.08', 'V_VP9'], ['vp09.00.41.08', 'V_VP9'], ['vp8', 'V_VP8']];
export async function recorder(w, h, fps, only) { // only: 'webm' skips MP4. add(canvas, i) for every picture, then finish()
  if (typeof VideoEncoder === 'undefined') return null; const bitrate = Math.round(Math.min(40e6, Math.max(2e6, w * h * fps * .16)));
  for (const [codec, mkv] of TRY) {
    if (only === 'webm' && !mkv) continue; const want = { codec, width: w, height: h, framerate: fps, bitrate, latencyMode: 'quality', ...(mkv ? {} : { avc: { format: 'avc' } }) }; let yes = false; try { yes = (await VideoEncoder.isConfigSupported(want)).supported; } catch { } if (!yes) continue;
    const frames = []; let conf = null, bad = null, before = -1; const e = new VideoEncoder({ output(c, meta) { const d = new Uint8Array(c.byteLength); c.copyTo(d); if (meta?.decoderConfig?.description) { const q = meta.decoderConfig.description; conf ||= new Uint8Array(q.buffer ? q.buffer.slice(q.byteOffset, q.byteOffset + q.byteLength) : q.slice(0)); } if (c.timestamp <= before) bad = new Error('the pictures came out in the wrong order'); before = c.timestamp; frames.push({ data: d, key: c.type === 'key' }); }, error(x) { bad = x; } });
    try { e.configure(want); } catch { continue; }
    return { type: mkv ? 'webm' : 'mp4', async add(canvas, i) { if (bad) throw bad; const f = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); e.encode(f, { keyFrame: i % Math.round(fps * 2) === 0 }); f.close(); while (e.encodeQueueSize > 6 && !bad) await new Promise(r => setTimeout(r, 4)); }, async finish() { await e.flush(); if (bad) throw bad; e.close(); if (!frames.length || !mkv && !conf) throw new Error('no pictures were recorded'); return mkv ? webm({ w, h, fps, frames, codec: mkv }) : mp4({ w, h, fps, frames, conf }); } };
  } return null;
}
