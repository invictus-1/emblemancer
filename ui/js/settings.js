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
export const set = { theme: 'venom', motion: true, sound: true, vol: 40, scaleLines: true, font: 'cinzel', colors: [], big: false, seen: false, fast: false, notes: 'piano', world: true, pets: {} };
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
  storm: ['Thunder Peak', '#0a0d14', '#10151f', '#1c2433', '#33415a', '#eef3ff', '#a3b1cc', '#ffe14a', '#1d1700', '#06080d', '#131925', '#1a2231'],
  clock: ['Clockwork', '#100c07', '#1a140c', '#2d2315', '#544125', '#fbf1de', '#c7b08c', '#e8a33d', '#1f1200', '#0a0704', '#1e170e', '#281f13'],
  ice: ['Frost Keep', '#08121a', '#0e1c27', '#183040', '#2c5066', '#eefaff', '#a2c3d3', '#9be8ff', '#00202c', '#050c12', '#112230', '#172c3c'],
  arcade: ['Neon Arcade', '#0c0616', '#140b24', '#251441', '#47267a', '#fbeaff', '#bfa0d8', '#ff4fd8', '#26001d', '#07030e', '#190e2c', '#221339'],
  space: ['Event Horizon', '#050509', '#0b0b13', '#191926', '#32324a', '#f1f0ff', '#a5a4c4', '#a78bff', '#0e0033', '#020204', '#10101a', '#171724'],
  tomb: ['Cursed Tomb', '#0f0d06', '#19160b', '#2a2613', '#4d4622', '#fdf6dd', '#c4b88c', '#35e0b0', '#00231a', '#090803', '#1d190d', '#272212'],
  meadow: ['Meadow (light)', '#dcebdd', '#eef7ee', '#ffffff', '#b4cfb8', '#12241a', '#48634f', '#0a8a3a', '#ffffff', '#c6dac9', '#ffffff', '#e8efe9'],
};
export function applyTheme(k = set.theme) {
  const t = THEMES[k] || THEMES.venom, r = document.documentElement.style; set.theme = THEMES[k] ? k : 'venom';
  ['bg', 'panel', 'raise', 'line', 'ink', 'dim', 'acc', 'acc-ink', 'stage', 'check1', 'check2'].forEach((n, i) => r.setProperty('--' + n, t[i + 1]));
  r.setProperty('color-scheme', k === 'meadow' ? 'light' : 'dark'); r.setProperty('--bad', k === 'meadow' ? '#c2263a' : '#ff6b7a');
  document.body.classList.toggle('still', !set.motion); document.body.classList.toggle('big', !!set.big);
}

// ---------- sounds: soft notes, made on the fly, no files. Every button press plays the next note of a gentle tune that never repeats ----------
export const NOTES = { piano: 'Piano', box: 'Music box', harp: 'Harp' }; const TONE = { piano: { w: [0, 1, .45, .22, .13, .07, .05, .03, .02], len: 1.5, open: 7, up: 0, loud: 1 }, box: { w: [0, 1, 0, .04, .3, 0, 0, .1], len: 1.3, open: 14, up: 12, loud: .6 }, harp: { w: [0, 1, .6, .12, .05, .02], len: 1, open: 5, up: 0, loud: 1.05 } };
const SCALE = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81]; let ac, nap, step = 5, last = 0, waves = {}; // five-note scale: any order sounds good
const walk = () => { step += [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]; if (step < 1) step = 3; if (step > 10) step = 8; return SCALE[step]; };
const PLAY = { tick: () => [[walk(), 0, .7]], pick: () => [[walk(), 0, .7]], place: () => [[60, 0, .9], [67, .09, .9]], paint: () => [[walk(), 0, .7], [walk(), .08, .6]], erase: () => [[57, 0, .8], [52, .1, .8]], cut: () => [[76, 0, .6], [69, .05, .7], [57, .1, .9]], snap: () => [[67, 0, .8], [74, .07, .8]], fuse: () => [[57, 0, .7], [64, .05, .7], [69, .1, .7], [76, .15, .8]], pet: () => [[76, 0, .6], [81, .08, .6]], save: () => [[67, 0, .7], [72, .09, .7], [76, .18, .8]] };
export const quietFor = () => performance.now() - last; // how long ago the last sound was
export function sound(n) {
  last = performance.now(); if (!set.sound || !set.vol || !PLAY[n]) return; ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); clearTimeout(nap); nap = setTimeout(() => ac.suspend(), 3000); // no sound running while nothing happens
  const T = TONE[set.notes] || TONE.piano, w = waves[set.notes] ||= ac.createPeriodicWave(new Float32Array(T.w.length), new Float32Array(T.w));
  for (const [m, at, v] of PLAY[n]()) {
    const f = 440 * 2 ** ((m + T.up - 69) / 12), t = ac.currentTime + .005 + at, p = set.vol / 100 * .2 * v * T.loud, o = ac.createOscillator(), q = ac.createBiquadFilter(), g = ac.createGain(); o.setPeriodicWave(w); o.frequency.value = f; q.frequency.setValueAtTime(f * T.open, t); q.frequency.exponentialRampToValueAtTime(f * 1.8, t + .5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + .006); g.gain.exponentialRampToValueAtTime(p * .38, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + T.len); o.connect(q).connect(g).connect(ac.destination); o.start(t); o.stop(t + T.len + .02);
  }
}
