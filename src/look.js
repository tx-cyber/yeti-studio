// A look is everything about one yeti. It travels as a short text in the link.
import { ITEMS, SLOTS, FURS, SKINS, COLOURS, PRINTS } from './wardrobe.js';
import { PATTERNS, HAIRS } from './fur.js';
import { MOVES } from './moves.js';
import { SCENE_IDS, MOOD_IDS, MOUTH_IDS, STYLES, SHAPE, HORN_IDS, PAINT_IDS } from './lists.js';

export const EVEN = Object.fromEntries(Object.keys(SHAPE).map((k) => [k, 50]));
export const START = { shape: EVEN, hair: 'tuft', horns: 'curl', hornc: '', muzzle: '', eye: '#2ea8ec', paint: 'none', paintc: '#ff5a36', text: '', bg2: '#ffc60a', paws: null, back: null, fur: '#fdfcf8', fur2: '#ffb8d2', skin: '#6f9fe8', pattern: 'plain', mood: 'happy', mouth: 'smile', move: 'chill', scene: 'well', bg: '#ff5a36', caption: '', style: 'melt', hat: null, eyes: null, neck: null, top: null, legs: null, feet: null, hold: null };

const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d), one = (list, v, d) => (list.includes(v) ? v : d);
// eslint-disable-next-line no-control-regex
const parts = (s) => (typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(s)].map((x) => x.segment) : [...s]);
const short = (s, max) => { let o = ''; for (const p of parts(s)) { if ((o + p).length > max) break; o += p; } return o; };
export const words = (v, max = 60) => short(String(v ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').split('\n').slice(0, 3).join('\n'), max);
export const nameOf = (v) => words(v, 20).replace(/[\n@]/g, '').trim();

// [what, colour, second colour, print]
function item(s, [id, c, c2, print]) {
  const it = ITEMS[s][id], a = hex(c, it.c);
  if (!it.cloth) return [id, a];
  let b = hex(c2, it.c2); if (b === a) b = a === '#1b1c22' ? '#ffffff' : '#1b1c22';
  const n = print === undefined || print === '' ? NaN : Number(print);
  return [id, a, b, Number.isInteger(n) && n >= 0 && n < PRINTS.length ? n : it.print || 0];
}
export function clean(l) {
  const o = { fur: hex(l.fur, START.fur), fur2: hex(l.fur2, START.fur2), skin: hex(l.skin, START.skin), pattern: one(PATTERNS, l.pattern, 'plain'), mood: one(MOOD_IDS, l.mood, 'happy'), mouth: one(MOUTH_IDS, l.mouth, 'smile'), move: one(Object.keys(MOVES), l.move, 'chill'), scene: one(SCENE_IDS, l.scene, 'well'), bg: hex(l.bg, START.bg), caption: words(l.caption), style: one(STYLES, l.style, 'melt') };
  Object.assign(o, { hair: one(HAIRS, l.hair, 'tuft'), horns: one(HORN_IDS, l.horns, 'curl'), hornc: hex(l.hornc, ''), muzzle: hex(l.muzzle, ''), eye: hex(l.eye, START.eye), paint: one(PAINT_IDS, l.paint, 'none'), paintc: hex(l.paintc, START.paintc), text: words(l.text, 10).replace(/\n/g, ''), bg2: hex(l.bg2, START.bg2) });
  o.shape = Object.fromEntries(Object.keys(SHAPE).map((k) => { const v = Math.round(Number(l.shape?.[k] ?? 50)); return [k, v >= 0 && v <= 100 ? v : 50]; }));
  for (const s of SLOTS) { const v = l[s]; o[s] = Array.isArray(v) && Object.hasOwn(ITEMS[s], v[0]) ? item(s, v) : null; }
  return o;
}

const PLAIN = ['pattern', 'mood', 'mouth', 'move', 'scene', 'style', 'hair', 'horns', 'paint', 'caption', 'text'], TINT = ['fur', 'fur2', 'skin', 'bg', 'bg2', 'hornc', 'muzzle', 'eye', 'paintc'];
export function encode(look, by = '', from = '') {
  const a = [1, ...PLAIN.map((k) => look[k]), TINT.map((k) => look[k].slice(1)).join('.'), Object.keys(SHAPE).map((k) => look.shape[k]).join('.'), SLOTS.map((s) => (look[s] ? look[s].map((v) => String(v).replace('#', '')).join('.') : '')).join('~'), nameOf(by), nameOf(from)];
  let raw = ''; for (const b of new TextEncoder().encode(JSON.stringify(a))) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(text) {
  try {
    if (!text || text.length > 2400) return null;
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    if (!Array.isArray(a) || a[0] !== 1) return null;
    const l = { shape: {} }, n = PLAIN.length;
    PLAIN.forEach((k, i) => { l[k] = a[i + 1]; });
    String(a[n + 1]).split('.').forEach((v, i) => { if (TINT[i]) l[TINT[i]] = '#' + v; });
    String(a[n + 2]).split('.').forEach((v, i) => { const k = Object.keys(SHAPE)[i]; if (k) l.shape[k] = v; });
    String(a[n + 3]).split('~').forEach((v, i) => { const [id, c, c2, p] = v.split('.'); if (SLOTS[i]) l[SLOTS[i]] = id ? [id, '#' + c, '#' + c2, p] : null; });
    return { look: clean(l), by: nameOf(a[n + 4]), from: nameOf(a[n + 5]) };
  } catch { return null; }
}

const pick = (a, r) => a[Math.floor(r() * a.length)];
export function surprise(now, r = Math.random) {
  const l = { ...now, fur: pick(FURS, r), fur2: pick(FURS, r), skin: pick(SKINS, r), pattern: r() < 0.45 ? 'plain' : pick(PATTERNS, r), mood: pick(MOOD_IDS, r), mouth: pick(MOUTH_IDS, r), move: pick(Object.keys(MOVES), r), scene: pick(SCENE_IDS.filter((s) => s !== 'plain'), r) };
  if (l.fur2 === l.fur) l.fur2 = FURS[(FURS.indexOf(l.fur) + 5) % FURS.length];
  l.shape = Object.fromEntries(Object.keys(SHAPE).map((k) => [k, r() < 0.45 ? 50 : Math.round(12 + r() * 76)]));
  Object.assign(l, { hair: pick(HAIRS, r), horns: pick(HORN_IDS, r), hornc: r() < 0.6 ? '' : pick(COLOURS, r), muzzle: '', eye: pick(['#2ea8ec', '#13a56b', '#ffc60a', '#8b5cf6', '#f0386b', '#7b4a2d'], r), paint: r() < 0.6 ? 'none' : pick(PAINT_IDS, r), paintc: pick(COLOURS, r) });
  const chance = { paws: 0.2, back: 0.25, hat: 0.75, eyes: 0.5, neck: 0.4, top: 0.9, legs: 0.7, feet: 0.75, hold: 0.3 };
  for (const s of SLOTS) { const id = pick(Object.keys(ITEMS[s]), r); l[s] = r() < chance[s] ? [id, r() < 0.4 ? ITEMS[s][id].c : pick(COLOURS, r), pick(COLOURS, r), r() < 0.45 ? ITEMS[s][id].print || 0 : Math.floor(r() * PRINTS.length)] : null; }
  if (l.eyes && ['snorkel', 'goggles'].includes(l.eyes[0])) l.hat = null;
  // Things that do not go together
  if (l.hold && l.hold[0] === 'sign' && !l.caption) l.hold = null;
  if (l.hat && !['band', 'halo', 'flowers', 'crown', 'party', 'phones'].includes(l.hat[0]) && ['ram', 'antlers', 'uni'].includes(l.horns)) l.horns = 'none';
  if (l.back && l.back[0] === 'pack' && ['bounce', 'flex', 'wave', 'splash'].includes(l.move)) l.move = 'twostep';
  if (l.neck && l.top && l.top[0] === 'vest') l.neck = null;
  if (l.neck && l.top && [1, 3].includes(l.top[3])) l.top[3] = 0;
  return clean(l);
}

const L = (name, o) => ({ name, look: clean({ ...START, ...o }) });
export const LOOKS = [
  L('Pool boss', { horns: 'devil', scene: 'pool', move: 'twostep', fur: '#fdfcf8', skin: '#e0607e', top: ['shirt', '#19b8e6'], legs: ['trunks', '#f0386b'], hat: ['straw', '#f2c879'], eyes: ['shades', '#1b1c22'], feet: ['slides', '#1b1c22'], mouth: 'grin', caption: 'do not disturb' }),
  L('Rain check', { shape: { mane: 85 }, eye: '#13a56b', caption: 'forgot my umbrella', scene: 'rain', move: 'twostep', fur: '#ff8a5c', fur2: '#fdfcf8', pattern: 'dip', skin: '#2f9c95', top: ['raincoat', '#ffc60a'], feet: ['boots', '#ff5a36'], hat: ['bucket', '#ffc60a'], mouth: 'fang' }),
  L('Big drip', { shape: { belly: 78, shoulders: 80, horn: 80 }, horns: 'ram', hornc: '#ffc60a', scene: 'disco', move: 'flex', fur: '#6fb1ff', fur2: '#33343d', pattern: 'tiger', skin: '#e0607e', top: ['puffer', '#ff5a36'], legs: ['sweats', '#1b1c22'], feet: ['sneakers', '#ffffff'], eyes: ['visor', '#ffc60a'], neck: ['drop', '#ffc60a'], mouth: 'gold', caption: 'real drip' }),
  L('Cold plunge', { shape: { legs: 18, belly: 95, wide: 62, eyes: 80 }, horns: 'nubs', paint: 'blush', paintc: '#f0386b', caption: 'it’s fine. i’m fine.', style: 'plain', scene: 'lake', move: 'floss', fur: '#ffb8d2', fur2: '#fdfcf8', pattern: 'mitts', skin: '#6d5bd0', hat: ['shower', '#19b8e6'], legs: ['trunks', '#13a56b'], hold: ['ring', '#ffc60a'], mood: 'wow', mouth: 'o' }),
  L('Tape deck', { horns: 'antlers', hornc: '#ffd34d', caption: 'one more song', style: 'tag', scene: 'moon', move: 'bounce', fur: '#b594ff', fur2: '#ffd34d', pattern: 'cow', skin: '#4a4b57', hat: ['phones', '#ff5a36'], top: ['hoodie', '#13a56b'], legs: ['shorts', '#1b1c22'], feet: ['sneakers', '#ffc60a'], hold: ['boombox', '#f0386b'], mood: 'love', mouth: 'tongue' }),
  L('Water run', { shape: { legs: 88, wide: 30, arms: 75 }, hair: 'fringe', text: 'H2O', scene: 'well', move: 'chill', fur: '#a8e06b', fur2: '#59cdb9', pattern: 'spots', skin: '#3f6fd6', hat: ['cap', '#ff5a36'], top: ['tee', '#ffffff'], legs: ['shorts', '#2f6bff'], feet: ['sneakers', '#ffffff'], hold: ['can', '#ffc60a'], mood: 'side', mouth: 'flat', caption: 'leg day, but useful', style: 'tag' })
];
