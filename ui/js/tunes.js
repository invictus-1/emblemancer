// The tunes behind the buttons. Every click plays the next beat, so clicking along plays the song.
// Written as one beat per word: a-g are notes, ' is an octave up, , an octave down, # sharp, . is a rest.
// Inside a beat the notes share the time evenly, and - holds the note before it a little longer.
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function beats(text) { // → [[ [note, when, how long], ... ], ...]. when and how long: parts of one beat
  return text.trim().split(/[\s|]+/).map(w => {
    const l = w.match(/[a-g]#?[',]*|\.|-/g) || [], out = []; l.forEach((t, i) => { if (t === '-') { if (out.length) out[out.length - 1][2] += 1 / l.length; } else if (t !== '.') out.push([60 + STEP[t[0]] + (t.includes('#') ? 1 : 0) + 12 * ((t.match(/'/g) || []).length - (t.match(/,/g) || []).length), i / l.length, 1 / l.length]); }); return out;
  }).filter(b => b.length);
}
// Scotland the Brave: traditional, also known as Scotland Forever
const BRAVE = `g g--a | bg bd' | g' g'--f#' | g'd' bg | c' e'--c' | bd' bg | a d'--e' | d'c' ba | g g--a | bg bd' | g' g'--f#' | g'd' bg | c' e'--c' | bd' bg | a g--f# | g f#'g' |
  a' a'--a' | a'f#' d' | g' b'--a' | g'e' d' | g' g'--g' | f#' g'--f#' | e'g' f#'e' | d' d'c'ba | g g--a | bg bd' | g' g'--f#' | g'd' bg | c' e'--c' | bd' bg | a g--f# | g`;
// Boss Battle: written for this app. A low riff that keeps pushing, a climb, and a big finish
const BOSS = `eb, e | gf# e | b-a | gf# g | cg, c | ed c | g-f# | ed# e | a,e a | c'b a | e'-d' | c'b a | b,f# b | d#'c' b | agf#g | f#ed#b, |
  e'e' d' | bg e | d'd' c' | af# d | c'c' b | ge c | bagf# | b | e'e' g' | f#'e' d' | c'c' e' | d'c' b | ac'e'a' | g'f#'e'd#' | e'-b | g-e | eg be' | d#'f#'b' a' | g'f#'e'd#' | e' ee`;
// In the Hall of the Mountain King: Edvard Grieg, 1875
const KING = `a,b, cd | ec e | d#b, d# | db, d | a,b, cd | ec ea | ge ce | g | a,b, cd | ec e | d#b, d# | db, d | a,b, cd | ec ea | ge ce | a | ab c'd' | e'c' e' | d#'b d#' | d'b d' | ab c'd' | e'c' e'a' | g'e' c'e' | g' | ab c'd' | e'c' e' | d#'b d#' | d'b d' | ab c'd' | e'c' e'a' | g'e' c'e' | a'`;
// Ode to Joy: Ludwig van Beethoven, 1824
const JOY = `e' e' f' g' | g' f' e' d' | c' c' d' e' | e'--d' d' | e' e' f' g' | g' f' e' d' | c' c' d' e' | d'--c' c' | d' d' e' c' | d' e'f' e' c' | d' e'f' e' d' | c' d' g | e' e' f' g' | g' f' e' d' | c' c' d' e' | d'--c' c'`;
export const TUNES = { free: 'No tune (always different)', brave: 'Scotland the Brave', boss: 'Boss Battle', king: 'Mountain King', joy: 'Ode to Joy', mine: 'My song' };
const READY = {}, TEXT = { brave: BRAVE, boss: BOSS, king: KING, joy: JOY };
export const BEAT = { brave: .44, boss: .36, king: .36, joy: .5, mine: .46 }, HOME = { brave: 55, boss: 52, king: 57, joy: 60 }; // how long a beat lasts, and the low note a bagpipe keeps humming
let own = null; export const setOwn = s => { own = s; }; // { name, parts: [beats, ...], part }
export const ownSong = () => own;
export const tune = k => k === 'mine' ? own?.parts[own.part % own.parts.length] : TEXT[k] && (READY[k] ||= beats(TEXT[k]));

// ---------- My song: reads a MIDI file. It stays on this PC ----------
export function readMidi(buf) {
  const d = new DataView(buf), word = i => String.fromCharCode(d.getUint8(i), d.getUint8(i + 1), d.getUint8(i + 2), d.getUint8(i + 3)); let p = 0; if (buf.byteLength >= 20 && word(0) === 'RIFF') p = 20; // some files are wrapped in one more layer
  if (buf.byteLength < p + 14 || word(p) !== 'MThd') throw new Error('That is not a MIDI file. Its name should end in .mid'); const tracks = d.getUint16(p + 10), div = d.getUint16(p + 12); if (div & 0x8000) throw new Error('This MIDI file uses a kind of timing that does not work here.'); p += 8 + d.getUint32(p + 4); const all = {};
  for (let k = 0; k < tracks && p + 8 <= buf.byteLength; k++) {
    const id = word(p), end = Math.min(buf.byteLength, p + 8 + d.getUint32(p + 4)); p += 8; if (id !== 'MTrk') { p = end; k--; continue; } let t = 0, st = 0; const on = {}, num = () => { let v = 0, b; do { b = d.getUint8(p++); v = v << 7 | b & 127; } while (b & 128); return v; };
    const stop = (c, n) => { const q = on[c + '_' + n]; if (q) { q[2] = Math.max(1, t - q[1]); delete on[c + '_' + n]; } };
    try { while (p < end) { t += num(); let b = d.getUint8(p); if (b & 128) { st = b; p++; } else if (!(st & 128)) break; const h = st & 240, c = st & 15; if (st === 255) { p++; const l = num(); p += l; } else if (st === 240 || st === 247) { const l = num(); p += l; } else if (h === 192 || h === 208) p++; else { const n = d.getUint8(p++), v = d.getUint8(p++); if (h === 144 && v) { stop(c, n); if (c !== 9) (all[k + '_' + c] ||= []).push(on[c + '_' + n] = [n, t, div / 2]); } else if (h === 128 || h === 144) stop(c, n); } } } catch { /* a file that stops early still gives what came before */ }
    p = end;
  }
  const parts = Object.values(all).filter(l => l.length > 5).map(l => { // the highest note at every moment is the melody
    l.sort((a, b) => a[1] - b[1] || b[0] - a[0]); const top = []; for (const n of l) if (!top.length || n[1] - top[top.length - 1][1] > div / 12) top.push(n); const mean = top.reduce((s, n) => s + n[0], 0) / top.length, groups = {}; for (const n of top) (groups[Math.floor((n[1] + div / 24) / div)] ||= []).push(n);
    let up = 0; while (mean + up < 60) up += 12; while (mean + up > 84) up -= 12; const keys = Object.keys(groups).map(Number).sort((a, b) => a - b); return { score: top.length * (mean > 55 ? 1 : .4) * (l.length / top.length > 1.8 ? .6 : 1), beats: keys.slice(0, 1500).map(k => groups[k].slice(0, 8).map(n => [n[0] + up, +Math.max(0, n[1] / div - k).toFixed(3), +Math.min(2, n[2] / div).toFixed(3)])) };
  }).sort((a, b) => b.score - a.score).slice(0, 6).map(q => q.beats); if (!parts.length) throw new Error('No melody was found in that file. Try another one.'); return parts;
}
