// A small diary of what the app did, to find out later why something went wrong. It stays on this PC: Documents\Emblemancer\log.txt
// It never holds names of art, what is in a drawing, or anything about the person.
const NATIVE = location.hostname === 'emb.localhost', two = n => String(n).padStart(2, '0');
let lines = [], timer = 0, total = 0, last = '', same = 0; const recent = [];
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
const add = l => { lines.push(l); recent.push(l); if (recent.length > 400) recent.shift(); if (!timer) timer = setTimeout(flushLog, 800); };
export function log(...a) {
  const m = a.map(v => typeof v === 'string' ? v : v instanceof Error ? (v.stack || v.message) : JSON.stringify(v)).join(' ').replace(/\s*\n\s*/g, ' | ').replace(/(Users[\\/]+)[^\\/]+/gi, '$1...').slice(0, 900);
  if (m === last) { same++; return; } if (same) add(`${stamp()}   (the same ${same} more times)`); last = m; same = 0; if (++total > 2000) return; add(`${stamp()} ${m}`); // a mistake that keeps coming back must not fill the disk
}
export function flushLog() { clearTimeout(timer); timer = 0; if (!lines.length) return; const t = lines.join('\n') + '\n'; lines = []; if (NATIVE) return fetch('/api/log', { method: 'POST', body: t, keepalive: t.length < 60000 }).catch(() => { }); }
export const readLog = async () => { if (same) { add(`${stamp()}   (the same ${same} more times)`); same = 0; } await flushLog(); if (!NATIVE) return recent.join('\n'); const r = await fetch('/api/readlog'); return r.ok ? r.text() : recent.join('\n'); };
export const showLog = () => NATIVE && fetch('/api/showlog', { method: 'POST' });

// every mistake ends up in the diary, also the ones the app solved by itself
const err = console.error.bind(console); console.error = (...a) => { err(...a); log('ERROR', ...a); };
addEventListener('error', e => log('ERROR', e.error || e.message || 'a file could not be loaded', e.filename ? `${e.filename.split('/').pop()}:${e.lineno}` : '')); addEventListener('unhandledrejection', e => log('ERROR', e.reason || 'promise'));
addEventListener('pagehide', flushLog); document.addEventListener('visibilitychange', () => { log(document.hidden ? 'window hidden' : 'window back'); flushLog(); });
let lastLong = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 400 && e.startTime - lastLong > 5000) { lastLong = e.startTime; log(`SLOW the app stood still for ${Math.round(e.duration)} ms`, doing()); } }).observe({ entryTypes: ['longtask'] }); } catch { /* not in every browser */ }
let doing = () => ''; export const tellDoing = f => { doing = () => { try { return f(); } catch { return ''; } }; };
export async function logStart(set) {
  let v = 'preview', gpu = '?'; if (NATIVE) v = await fetch('/api/version').then(r => r.text()).catch(() => '?');
  try { const g = new OffscreenCanvas(1, 1).getContext('webgl'), d = g?.getExtension('WEBGL_debug_renderer_info'); gpu = d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'none'; g?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* unknown */ }
  log(`==== Emblemancer ${v} started. Engine ${navigator.userAgent.match(/(?:Edg|Chrome)\/([\d.]+)/)?.[1]}, ${navigator.hardwareConcurrency} processor threads, ${navigator.deviceMemory || '?'}+ GB memory, window ${innerWidth}x${innerHeight} at ${devicePixelRatio}x, graphics: ${gpu}, Windows animations ${matchMedia('(prefers-reduced-motion: reduce)').matches ? 'OFF' : 'on'}`);
  logSettings(set);
}
let was = {}; const WATCH = ['theme', 'motion', 'world', 'fast', 'big', 'sound', 'vol', 'notes', 'tune', 'scaleLines'];
export function logSettings(set) { const now = Object.fromEntries(WATCH.map(k => [k, set[k]])), d = WATCH.filter(k => now[k] !== was[k]); if (d.length) log('settings:', d.map(k => `${k}=${now[k]}`).join(' ')); was = now; }
