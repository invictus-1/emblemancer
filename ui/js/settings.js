// Storage, settings, themes and sounds.
import { log, logSettings } from './log.js';
import { tune, setOwn, BEAT, HOME } from './tunes.js';
export const NATIVE = location.hostname === 'emb.localhost';

// ---------- storage: real files in the Windows app, IndexedDB when opened in a browser ----------
let db; const idb = () => db ||= new Promise((ok, no) => { const r = indexedDB.open('emblemancer', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (m, f) => {
  const transaction = (await idb()).transaction('kv', m);
  return new Promise((ok, no) => {
    const r = f(transaction.objectStore('kv'));
    transaction.oncomplete = () => ok(r.result);
    transaction.onabort = () => no(transaction.error || new Error('Storage was interrupted.'));
  });
};
const api = async (path, opt) => { const r = await fetch('/api/' + path, opt); if (!r.ok) { const m = await r.text() || r.status; log('ERROR', path.split('/')[0], m); throw new Error(m); } return r; };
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
export const set = { theme: 'venom', motion: true, sound: true, vol: 40, scaleLines: true, font: 'cinzel', colors: [], big: false, seen: false, fast: false, notes: 'piano', tune: 'free', world: true, transitions: true, pets: {}, favorites: [], book: {}, outfits: {}, recipes: [], banners: {}, places: {} };
export async function loadSettings() { try { Object.assign(set, JSON.parse(await kv.get('settings/main') || '{}')); } catch { /* start fresh */ } if (set.tune === 'mine') await loadSong(); }
export const loadSong = async () => { try { const q = JSON.parse(await kv.get('settings/song') || 'null'); if (q?.parts?.length) setOwn(q); } catch { /* then there is no song yet */ } };
let t, writing = Promise.resolve();
export function keepSettings() {
  if (!set.sound || !set.vol) silence();
  clearTimeout(t);
  t = setTimeout(flushSettings, 250);
}
export function flushSettings() {
  if (!t) return writing;
  clearTimeout(t); t = null;
  logSettings(set);
  const snapshot = JSON.stringify(set);
  writing = writing.then(() => kv.put('settings/main', snapshot)).catch(e => log('ERROR saving settings', e.message));
  return writing;
}

// ---------- themes ----------
// order: chrome, panel, raised, line, text, quiet text, accent, text on accent, stage, checks
export function discover(key) {
  if (set.book[key]) return false;
  set.book[key] = true;
  keepSettings();
  return true;
}
export const portals = { steam: 'Steam bloom', tesla: 'Electrical storm' };
export const unlocked = ([k]) => !portals[k] || set.book['mix/' + portals[k]] || set.theme === k;
export const THEMES = {
  steam: ['Steam Gardens', '#120c18', '#201428', '#392137', '#754454', '#fff5e9', '#e3b6b1', '#ffad75', '#2b0c19', '#100711', '#291322', '#361929'],
  tesla: ['Tesla Isles', '#060c1c', '#0c1831', '#172a48', '#31527c', '#edfaff', '#9bbde4', '#52ffdf', '#041727', '#030716', '#101e35', '#152644'],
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

// ---------- sounds: made on the fly, no files. Every button press plays the next note: of a gentle tune that never repeats, or of a real song ----------
// w: how strong each overtone is. att: how fast a note starts. hold: it keeps sounding (bowed or blown) instead of fading away. vib: a trembling tone. drone: the low hum of a bagpipe
export const NOTES = { piano: 'Piano', box: 'Music box', harp: 'Harp', violin: 'Violin', trumpet: 'Trumpet', bagpipe: 'Bagpipe' };
const TONE = {
  piano: { w: [0, 1, .45, .22, .13, .07, .05, .03, .02], len: 1.5, open: 7, up: 0, loud: 1 }, box: { w: [0, 1, 0, .04, .3, 0, 0, .1], len: 1.3, open: 14, up: 12, loud: .6 }, harp: { w: [0, 1, .6, .12, .05, .02], len: 1, open: 5, up: 0, loud: 1.05 },
  violin: { w: [0, 1, .62, .5, .42, .2, .24, .12, .13, .08, .07, .05, .04], open: 6, up: 0, loud: .5, hold: true, att: .055, off: .13, vib: 5.6, deep: 13 }, trumpet: { w: [0, .75, 1, .92, .7, .5, .36, .25, .17, .11, .07, .04], open: 7, up: 0, loud: .54, hold: true, att: .03, off: .07, vib: 5, deep: 4, brass: true },
  bagpipe: { w: [0, .5, .8, 1, .55, .75, .4, .45, .24, .2, .12, .1, .06], open: 12, up: 0, loud: .44, hold: true, att: .008, off: .03, vib: 0, drone: true },
};
const SCALE = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81]; let ac, nap, step = 5, last = 0, waves = {}, ringing = [], spot = 0; // five-note scale: any order sounds good
const walk = () => { step += [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]; if (step < 1) step = 3; if (step > 10) step = 8; return SCALE[step]; };
const PLAY = { tick: () => [[walk(), 0, .7]], pick: () => [[walk(), 0, .7]], place: () => [[60, 0, .9], [67, .09, .9]], paint: () => [[walk(), 0, .7], [walk(), .08, .6]], erase: () => [[57, 0, .8], [52, .1, .8]], cut: () => [[76, 0, .6], [69, .05, .7], [57, .1, .9]], snap: () => [[67, 0, .8], [74, .07, .8]], fuse: () => [[57, 0, .7], [64, .05, .7], [69, .1, .7], [76, .15, .8]], pet: () => [[76, 0, .6], [81, .08, .6]], save: () => [[67, 0, .7], [72, .09, .7], [76, .18, .8]] };
// Stop the current preview too, including notes scheduled for later beats.
function silence() {
  if (!ac || !ringing.length) return;
  const now = ac.currentTime;
  for (const { g } of ringing) {
    g.gain.cancelAndHoldAtTime(now);
    g.gain.linearRampToValueAtTime(0, now + .015);
  }
  ringing = [];
}
export const quietFor = () => performance.now() - last; // how long ago the last sound was
export const rewind = () => { spot = 0; };
function note(T, w, m, t, v, dur, low) { // one note. low: a bagpipe's hum
  const f = 440 * 2 ** ((m + T.up - 69) / 12), p = set.vol / 100 * .2 * v * T.loud, o = ac.createOscillator(), q = ac.createBiquadFilter(), g = ac.createGain(); g.gain.value = 0; o.setPeriodicWave(w); o.frequency.value = f; let end;
  if (!T.hold) { end = t + T.len; q.frequency.setValueAtTime(f * T.open, t); q.frequency.exponentialRampToValueAtTime(f * 1.8, t + .5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + .006); g.gain.exponentialRampToValueAtTime(p * .38, t + .2); g.gain.exponentialRampToValueAtTime(.0001, end); }
  else {
    end = t + dur + T.off; q.frequency.setValueAtTime(f * (T.brass ? 1.6 : T.open), t); if (T.brass) { q.frequency.linearRampToValueAtTime(f * T.open, t + .07); q.frequency.linearRampToValueAtTime(f * 4, t + .25); o.detune.setValueAtTime(-35, t); o.detune.linearRampToValueAtTime(0, t + .05); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + (low ? .05 : T.att)); g.gain.setValueAtTime(p * (T.drone ? 1 : .85), Math.max(t + T.att + .01, t + dur)); g.gain.linearRampToValueAtTime(0, end + (low ? .15 : 0)); if (low) end += .15;
    if (T.vib && dur > .22) { const l = ac.createOscillator(), d = ac.createGain(); l.frequency.value = T.vib; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(T.deep, t + .3); l.connect(d).connect(o.detune); l.start(t); l.stop(end + .02); }
    if (T.drone && !low && t > 0) { o.frequency.setValueAtTime(f * 1.335, t); o.frequency.setValueAtTime(f, t + .028); } // the quick little flick a piper plays before a note
  }
  o.connect(q).connect(g).connect(ac.destination); o.start(t); o.stop(end + .02); ringing.push({ g, end }); return end;
}
export function sound(n, many = 1) { // many: how many beats of the tune to play (only to let him hear a tune in Settings)
  const idle = performance.now() - last; last = performance.now(); if (!set.sound || !set.vol || !PLAY[n]) return; ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
  const T = TONE[set.notes] || TONE.piano, w = waves[set.notes] ||= ac.createPeriodicWave(new Float32Array(T.w.length), new Float32Array(T.w)), now = ac.currentTime + .005, song = tune(set.tune); let end = now, l = [];
  if (song?.length) { if (idle > 25000) spot = 0; const B = BEAT[set.tune]; for (let i = 0; i < many; i++) for (const [m, at, d] of song[spot++ % song.length]) l.push([m, (i + at) * B, .9, Math.max(.1, d * B * (T.hold ? .97 : 1))]); } else l = PLAY[n]().map(([m, at, v]) => [m, at, v, T.drone ? .3 : .34]);
  ringing = ringing.filter(q => q.end > now); if (song?.length || T.hold) for (const q of ringing) { q.g.gain.cancelAndHoldAtTime(now); q.g.gain.setTargetAtTime(0, now, .025); } // the next beat takes over from the last one
  for (const [m, at, v, d] of l) end = Math.max(end, note(T, w, m, now + at, v, d)); if (T.drone) { const h = HOME[set.tune] || (set.tune === 'mine' && song ? 48 + song[0][0][0] % 12 : 57), z = end - now + .1; note(T, w, h - 12, now, .34, z, true); note(T, w, h, now, .2, z, true); }
  clearTimeout(nap); nap = setTimeout(() => ac.suspend(), Math.max(3000, (end - now) * 1000 + 600)); // no sound running while nothing happens
}
