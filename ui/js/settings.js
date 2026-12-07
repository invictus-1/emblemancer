// Storage, settings, themes and sounds.
export const NATIVE = location.hostname === 'emb.localhost';

// ---------- storage: real files in the Windows app, IndexedDB when opened in a browser ----------
let db; const idb = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('emblemancer', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (m, f) => { const s = (await idb()).transaction('kv', m).objectStore('kv'); return new Promise((ok, no) => { const r = f(s); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
const api = async (path, opt) => { const r = await fetch('/api/' + path, opt); if (!r.ok) throw new Error(await r.text() || r.status); return r; };
export const kv = NATIVE ? {
  get: async k => { const r = await fetch('/api/kv/' + k); return r.status === 404 ? null : r.ok ? r.text() : Promise.reject(new Error(await r.text())); },
  put: (k, v) => api('put/' + k, { method: 'POST', body: v }),
  del: k => api('del/' + k, { method: 'POST' }),
  list: async d => (await api('list/' + d)).json(),
} : {
  get: async k => (await tx('readonly', s => s.get(k))) ?? null, put: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)),
  list: async d => (await tx('readonly', s => s.getAll(IDBKeyRange.bound(d + '/', d + '/￿')))).map(v => JSON.parse(v)),
};
export async function saveFile(name, blob) { // returns where it went
  if (NATIVE) return (await api('export/' + encodeURIComponent(name), { method: 'POST', body: blob })).text();
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return 'your Downloads folder';
}
export const showFolder = name => NATIVE && api('reveal/' + encodeURIComponent(name || ''), { method: 'POST' });

// ---------- settings ----------
export const set = { theme: 'venom', motion: true, sound: true, vol: 40, scaleLines: true, font: 'cinzel', colors: [], big: false, seen: false, fast: false };
export async function loadSettings() { try { Object.assign(set, JSON.parse(await kv.get('settings/main') || '{}')); } catch { /* start fresh */ } }
let t; export function keepSettings() { clearTimeout(t); t = setTimeout(() => kv.put('settings/main', JSON.stringify(set)), 250); }

// ---------- themes ----------
// order: chrome, panel, raised, line, text, quiet text, accent, text on accent, stage, checks
export const THEMES = {
  venom: ['Venom', '#080b09', '#0e1310', '#1a231d', '#2b3a30', '#e8f6ec', '#9ab3a2', '#36f06c', '#021408', '#040605', '#111713', '#171f1a'],
  slime: ['Slime', '#0a0c06', '#11150a', '#1e2512', '#36421f', '#f3fbe0', '#aab98a', '#b5f51d', '#121a00', '#050702', '#14180c', '#1b2111'],
  terminal: ['Hacker', '#000000', '#020a04', '#06190b', '#0d4a1d', '#5dff85', '#2cb954', '#00ff41', '#001a06', '#000000', '#04100a', '#071910'],
  forest: ['Haunted Forest', '#0b1a14', '#10241c', '#1a372b', '#2b5341', '#e4f7ec', '#97bfab', '#6df2b0', '#032015', '#07120e', '#122a20', '#183629'],
  necro: ['Necromancer', '#0d0913', '#150f1e', '#231934', '#3d2c59', '#efe8fb', '#ac9cc6', '#5dff7f', '#03180a', '#07050b', '#1a1326', '#221a31'],
  ember: ['Dragon Fire', '#0e0806', '#170e0a', '#2a1811', '#4c2b1d', '#fdeee5', '#c3a290', '#ff7a2f', '#210a00', '#080403', '#1c120d', '#251811'],
  blood: ['Blood Moon', '#0e0607', '#180b0d', '#2c1318', '#521f29', '#fde9eb', '#c8989f', '#ff4559', '#210005', '#080304', '#1d0f12', '#271418'],
  ocean: ['Deep Sea', '#050d13', '#0a1620', '#122838', '#1f4560', '#e3f4ff', '#8fb3ca', '#35d4ff', '#001821', '#03080c', '#0e1d29', '#132635'],
  meadow: ['Meadow (light)', '#dcebdd', '#eef7ee', '#ffffff', '#b4cfb8', '#12241a', '#48634f', '#0a8a3a', '#ffffff', '#c6dac9', '#ffffff', '#e8efe9'],
};
export function applyTheme(k = set.theme) {
  const t = THEMES[k] || THEMES.venom, r = document.documentElement.style; set.theme = THEMES[k] ? k : 'venom';
  ['bg', 'panel', 'raise', 'line', 'ink', 'dim', 'acc', 'acc-ink', 'stage', 'check1', 'check2'].forEach((n, i) => r.setProperty('--' + n, t[i + 1]));
  r.setProperty('color-scheme', k === 'meadow' ? 'light' : 'dark'); r.setProperty('--bad', k === 'meadow' ? '#c2263a' : '#ff6b7a');
  document.body.classList.toggle('still', !set.motion); document.body.classList.toggle('big', !!set.big);
}

// ---------- sounds: tiny, made on the fly, no files ----------
let ac, nap; const TONES = { pick: [[520, .04]], place: [[330, .05], [495, .07]], paint: [[620, .05], [780, .05]], erase: [[240, .05], [170, .08]], snap: [[440, .04], [880, .06]], fuse: [[294, .08], [440, .08], [587, .16]], save: [[523, .07], [784, .12]], tick: [[700, .025]] };
export function sound(n) {
  if (!set.sound || !set.vol || !TONES[n]) return; ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); clearTimeout(nap); nap = setTimeout(() => ac.suspend(), 2500); // no sound running while nothing happens
  let t = ac.currentTime + .005;
  for (const [f, d] of TONES[n]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(set.vol / 100 * .16, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d + .05); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .06); t += d * .8; }
}
