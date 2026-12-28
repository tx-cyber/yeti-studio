// Sculpts the yeti and his clothes as distance fields, turns them into meshes with bone weights and writes one small file.
// Clothes are the body's own shape grown outwards and cut to size, so every piece fits.   node tools/bake.mjs
import fs from 'node:fs';
import { FORM as REST, INDEX, bodyY, armY } from '../src/rig.js';

const { min, max, abs, hypot, sqrt, sin, cos, PI, floor } = Math;
const clamp = (x, a, b) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);

const ball = (p, c, r) => { // stretched ball
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = hypot(x, y, z), k1 = hypot(x / r[0], y / r[1], z / r[2]);
  return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1;
};
const seg = (p, a, b) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]]; const h = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1); return [hypot(q[0] - d[0] * h, q[1] - d[1] * h, q[2] - d[2] * h), h]; };
const limb = (p, a, b, ra, rb) => { const [d, h] = seg(p, a, b); return d - mix(ra, rb, h); };
const side = (p) => (p[0] < 0 ? [-p[0], p[1], p[2]] : p); // both halves are the same

// ---------------------------------------------------------------- the body
const torso = (p) => smin(ball(p, [0, 0.8, 0.01], [0.375, 0.4, 0.315]), ball(p, [0, 1.09, 0], [0.4, 0.29, 0.31]), 0.16);
const skull = (p) => smin(ball(p, [0, 1.56, -0.02], [0.335, 0.4, 0.33]), ball(p, [0, 1.37, 0.0], [0.4, 0.23, 0.33]), 0.12);
const arm = (q) => smin(limb(q, REST.armL, REST.foreL, 0.135, 0.125), limb(q, REST.foreL, REST.handL, 0.125, 0.135), 0.05);
const hand = (q) => { let d = ball(q, [0.835, 0.505, 0.05], [0.115, 0.14, 0.095]); for (const [x, z] of [[0.755, 0.105], [0.845, 0.115], [0.92, 0.075]]) d = smin(d, limb(q, [x * 0.99, 0.47, z * 0.8], [x + 0.012, 0.36, z], 0.047, 0.043), 0.03); return smin(d, limb(q, [0.75, 0.55, 0.09], [0.685, 0.47, 0.16], 0.045, 0.04), 0.03); };
const leg = (q) => limb(q, REST.legL, [0.22, 0.13, 0], 0.185, 0.16);
const foot = (q) => { let d = ball(q, [0.235, 0.075, 0.1], [0.155, 0.095, 0.24]); for (const [x, z, r] of [[0.13, 0.29, 0.062], [0.225, 0.325, 0.068], [0.325, 0.295, 0.058]]) d = smin(d, ball(q, [x, 0.06, z], [r, 0.058, r * 1.05]), 0.025); return smax(d, -q[1] + 0.002, 0.02); };
const ears = (q) => ball(q, [0.42, 1.56, 0.0], [0.075, 0.11, 0.052]);
const body = (p) => {
  const q = side(p);
  let d = smin(torso(p), skull(p), 0.09);
  d = smin(d, ears(q), 0.03); d = smax(d, -ball(q, [0.475, 1.56, 0.045], [0.03, 0.062, 0.028]), 0.02);
  d = smin(d, arm(q), 0.09);
  d = smin(d, leg(q), 0.08);
  d = smin(d, hand(q), 0.035);
  return smin(d, foot(q), 0.04);
};
// The naked part of his face, a little proud of the fur line
const muzzle = (p) => ball(p, [0, 1.375, 0.285], [0.262, 0.175, 0.185]);
const mask = (p) => ball(p, [0, 1.575, 0.2], [0.29, 0.155, 0.17]);
const brow = (q) => smin(limb(q, [0, 1.683, 0.335], [0.13, 1.7, 0.318], 0.034, 0.04), limb(q, [0.13, 1.7, 0.318], [0.255, 1.655, 0.225], 0.04, 0.03), 0.02);
const faceShape = (p) => smin(smin(mask(p), brow(side(p)), 0.025), muzzle(p), 0.022);

// ---------------------------------------------------------------- bone weights
const PARTS = [
  ['hips', (p) => ball(p, [0, 0.66, 0.02], [0.4, 0.24, 0.36])],
  ['chest', (p) => ball(p, [0, 1.06, 0], [0.36, 0.25, 0.32])],
  ['head', (p) => ball(p, [0, 1.56, 0.02], [0.42, 0.33, 0.39])],
  ['armL', (p) => limb(p, [0.42, 1.08, 0], [0.58, 0.92, 0], 0.12, 0.12)],
  ['foreL', (p) => limb(p, [0.665, 0.8, 0.01], [0.74, 0.67, 0.02], 0.12, 0.12)],
  ['handL', (p) => ball(p, [0.84, 0.47, 0.06], [0.12, 0.15, 0.11])],
  ['armR', (p) => limb(p, [-0.42, 1.08, 0], [-0.58, 0.92, 0], 0.12, 0.12)],
  ['foreR', (p) => limb(p, [-0.665, 0.8, 0.01], [-0.74, 0.67, 0.02], 0.12, 0.12)],
  ['handR', (p) => ball(p, [-0.84, 0.47, 0.06], [0.12, 0.15, 0.11])],
  ['legL', (p) => limb(p, [0.21, 0.47, 0], [0.215, 0.38, 0], 0.16, 0.16)],
  ['shinL', (p) => limb(p, [0.215, 0.25, 0.01], [0.22, 0.18, 0], 0.15, 0.15)],
  ['footL', (p) => ball(p, [0.23, 0.07, 0.11], [0.16, 0.08, 0.23])],
  ['legR', (p) => limb(p, [-0.21, 0.47, 0], [-0.215, 0.38, 0], 0.16, 0.16)],
  ['shinR', (p) => limb(p, [-0.215, 0.25, 0.01], [-0.22, 0.18, 0], 0.15, 0.15)],
  ['footR', (p) => ball(p, [-0.23, 0.07, 0.11], [0.16, 0.08, 0.23])]
];
const weigh = (p, only, split) => {
  const w = [];
  for (const [name, f] of PARTS) {
    if (only && !only.includes(name)) continue;
    if (/[LR]$/.test(name) && (name.endsWith('L') ? p[0] < -0.02 : p[0] > 0.02)) continue;
    const d = max(0, f(p) + 0.03);
    let k = 1 / (d + 0.012) ** 4.6;
    if (split) { const a = split(p); if (/^(arm|fore|hand)/.test(name)) k *= a[0]; else k *= a[1]; }
    if (k > 0) w.push([INDEX[name], k]);
  }
  w.sort((a, b) => b[1] - a[1]);
  const top = w.slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0);
  while (top.length < 4) top.push([0, 0]);
  return [top.map((x) => x[0]), top.map((x) => x[1] / sum)];
};

// ---------------------------------------------------------------- surface nets
function mesh(f, lo, hi, step) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / step) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]);
  const id = new Int32Array(v.length).fill(-1), P = [], F = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = C.map(([a, b, d]) => v[at(i + a, j + b, k + d)]);
    let s = [0, 0, 0], m = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) s[q] += mix(C[a][q], C[b][q], t); m++; }
    if (!m) continue;
    id[at(i, j, k)] = P.length;
    P.push([lo[0] + (i + s[0] / m) * step, lo[1] + (j + s[1] / m) * step, lo[2] + (k + s[2] / m) * step]);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = v[at(i, j, k)] < 0;
    const quad = (w, x, y, z, flip) => { if (min(w, x, y, z) < 0) return; if (flip) F.push([w, y, x], [w, z, y]); else F.push([w, x, y], [w, y, z]); };
    if (a !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  // Pull the points onto the surface and read the normals from the field
  const g = (p, e = step * 0.35) => { const d = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return f(a) - f(b); }), l = hypot(...d) || 1; return d.map((x) => x / l); };
  const N = P.map((p) => { for (let r = 0; r < 2; r++) { const q = g(p), d = clamp(f(p), -step * 0.5, step * 0.5); for (let i = 0; i < 3; i++) p[i] -= q[i] * d; } return g(p); });
  return { P, N, F };
}

// ---------------------------------------------------------------- clothes
const FURLESS = 0.012;
// The lining deep inside a piece, which nobody can see
const cloth = (inner, thick, region) => {
  const f = (p) => { const d = inner(p); return smax(max(d - thick(p), -(d - FURLESS)), region(p), 0.012); };
  f.hide = (p) => inner(p) < FURLESS + 0.012 && region(p) < -0.05;
  return f;
};
const joined = (a, b, k) => { const f = (p) => smin(a(p), b(p), k); f.hide = a.hide; return f; };
const along = (q) => { // how far down the arm: 0 shoulder, 1 wrist
  const [d1, h1] = seg(q, REST.armL, REST.foreL), [d2, h2] = seg(q, REST.foreL, REST.handL);
  return d1 < d2 ? h1 * 0.5 : 0.5 + h2 * 0.5;
};
const isArm = (q) => arm(q) < torso(q) - 0.015 && q[0] > 0.3;
// Sleeves and trunk are cut separately and only meet at the armhole, like real clothes, so nothing webs or tears when he lifts his arms
const shoulderCap = (p) => { const q = side(p); return smin(torso(p), ball(q, [0.33, 1.13, 0], [0.13, 0.13, 0.14]), 0.1); };
const trunkCut = (hem, neck, open = 0) => (p) => { let d = max(hem - p[1], p[1] - neck - p[2] * -0.12); if (open && p[2] > 0) d = max(d, open - abs(p[0]) - max(0, p[1] - 1.05) * 0.4); return d; };
const sleeve = (thick, end) => cloth((p) => arm(side(p)), thick, (p) => (along(side(p)) - end) * 0.6);
const puff = (n, a, b) => (p) => a + b * sqrt(abs(sin((p[1] - 0.5) * n * PI)));
const puffArm = (a, b) => (p) => a + b * sqrt(abs(sin(along(side(p)) * 4.2 * PI)));
const hoodRing = (p) => { const y = p[1] - 1.2, z = p[2] + 0.12; const r = hypot(p[0] / 0.4, z / 0.36); const ring = hypot((r - 1) * 0.37, y * 0.9 + (p[2] < 0 ? -0.05 : 0.05)); return ring - (0.085 + (p[2] < -0.05 ? 0.045 : 0)); };
const inHead = (p) => skull(p) - 0.01;

// How far inside the second colour a point is, in metres (negative: outside)
const cuff = (end) => (q) => (along(q) - end) * 0.62;
const zip = (p, w) => min(w - abs(p[0]), p[2] - 0.05);
const TRIM = {
  tee: (p, q, a) => (a ? cuff(0.385)(q) : max(p[1] - 1.225, 0.62 - p[1])),
  hoodie: (p, q, a) => (a ? cuff(0.86)(q) : 0.61 - p[1]),
  puffer: (p, q, a) => (a ? cuff(0.87)(q) : max(0.58 - p[1], p[1] - 1.24)),
  varsity: (p, q, a) => (a ? cuff(0.8)(q) * -1 : max(0.625 - p[1], p[1] - 1.225)),
  raincoat: (p, q, a) => (a ? cuff(0.86)(q) : max(0.42 - p[1], p[1] - 1.215)),
  shirt: () => -1,
  vest: (p) => max(0.72 - p[1], 0.03 - abs(p[1] - 0.96)),
  shorts: (p) => max(p[1] - 0.6, 0.285 - p[1]),
  sweats: (p) => max(p[1] - 0.6, 0.175 - p[1], min(0.04 - abs(p[2]), abs(p[0]) - 0.3)),
  trunks: (p) => p[1] - 0.6,
  boots: (p) => max(0.04 - p[1], p[1] - 0.275),
  sneakers: (p) => max(0.052 - p[1], min(0.012 - abs(((p[2] * 12) % 1) - 0.5) / 12, p[2] - 0.12, p[1] - 0.12, 0.06 - abs(abs(p[0]) - 0.235))),
  slides: (p) => 0.045 - p[1],
  gloves: (p, q) => (0.95 - along(q)) * 0.6
};
const legBag = (p) => { const q = side(p); return smin(smin(torso(p), leg(q), 0.13), limb(q, [0.21, 0.5, 0], [0.225, 0.12, 0], 0.2, 0.185), 0.05); };
const shoe = (q, w, l) => smax(smin(ball(q, [0.235, 0.09, 0.11], [0.172 + w, 0.135, 0.285 + l]), limb(q, [0.22, 0.1, -0.02], [0.22, 0.2, -0.01], 0.17 + w * 0.5, 0.17 + w * 0.5), 0.05), -q[1] - 0.012, 0.02);
const hollowLeg = (q) => leg(q) - 0.02;

// Tops hang over the trousers: at the hips they follow the trouser shape, a little wider
const drape = (p) => smin(shoulderCap(p), legBag(p) - 0.03 * smooth(0.9, 0.6, p[1]), 0.05);
const CLOTHES = {
  tee: { f: cloth(drape, () => 0.055, trunkCut(0.56, 1.24)), box: [[-0.62, 0.45, -0.5], [0.62, 1.36, 0.55]], sleeve: sleeve(() => 0.058, 0.46) },
  hoodie: { f: joined(cloth(drape, (p) => 0.075 + 0.022 * smooth(0, 0.02, min(p[2] - 0.2, p[1] - 0.68, 0.92 - p[1], 0.24 - abs(p[0]))), trunkCut(0.54, 1.24)), (p) => max(hoodRing(p), -inHead(p)), 0.03), box: [[-0.66, 0.42, -0.72], [0.66, 1.45, 0.62]], sleeve: sleeve(() => 0.072, 0.95) },
  puffer: { f: cloth(drape, puff(6.4, 0.06, 0.06), trunkCut(0.52, 1.28)), box: [[-0.7, 0.4, -0.6], [0.7, 1.42, 0.64]], sleeve: sleeve(puffArm(0.055, 0.05), 0.93) },
  varsity: { f: cloth(drape, () => 0.066, trunkCut(0.56, 1.255)), box: [[-0.64, 0.42, -0.52], [0.64, 1.38, 0.58]], sleeve: sleeve(() => 0.066, 0.93) },
  raincoat: { f: joined(cloth((p) => { const flare = max(0, 1.0 - p[1]) * 0.12; return smin(shoulderCap(p), ball(p, [0, 0.78, 0.01], [0.4 + flare, 0.66, 0.335 + flare]), 0.12); }, () => 0.06, trunkCut(0.36, 1.25)), (p) => max(hoodRing(p) + 0.018, -inHead(p)), 0.02), box: [[-0.72, 0.28, -0.7], [0.72, 1.44, 0.66]], sleeve: sleeve(() => 0.066, 0.95) },
  shirt: { f: cloth(drape, () => 0.062, trunkCut(0.5, 1.26, 0.055)), box: [[-0.64, 0.4, -0.52], [0.64, 1.38, 0.58]], sleeve: sleeve(() => 0.068, 0.5) },
  vest: { f: cloth((p) => smin(torso(p), legBag(p) - 0.024 * smooth(0.9, 0.6, p[1]), 0.05), (p) => { const q = side(p); return puff(5.2, 0.075, 0.045)(p) * (1 - 0.55 * smooth(0.31, 0.2, seg([q[0], p[1], 0], [0.45, 1.0, 0], [0.43, 1.34, 0])[0])); }, (p) => { const q = side(p); return max(0.6 - p[1], p[1] - 1.26, 0.2 - seg([q[0], p[1], 0], [0.45, 1.0, 0], [0.43, 1.34, 0])[0]); }), box: [[-0.62, 0.5, -0.55], [0.62, 1.4, 0.62]] },
  shorts: { f: cloth(legBag, (p) => 0.056 - 0.006 * smooth(0.5, 0.58, p[1]), (p) => max(0.25 - p[1], p[1] - 0.66)), box: [[-0.6, 0.18, -0.5], [0.6, 0.75, 0.56]] },
  sweats: { f: cloth(legBag, (p) => 0.057 - 0.007 * smooth(0.5, 0.58, p[1]) + 0.018 * smooth(0.3, 0.18, p[1]) * smooth(0.13, 0.17, p[1]), (p) => max(0.13 - p[1], p[1] - 0.66)), box: [[-0.6, 0.06, -0.5], [0.6, 0.75, 0.56]] },
  trunks: { f: cloth(legBag, (p) => 0.052 - 0.002 * smooth(0.5, 0.58, p[1]), (p) => max(0.36 - p[1], p[1] - 0.65)), box: [[-0.6, 0.28, -0.5], [0.6, 0.74, 0.55]] },
  boots: { f: (p) => { const q = side(p); let d = smin(shoe(q, 0.03, 0.03), limb(q, [0.22, 0.1, -0.01], [0.22, 0.32, 0], 0.21, 0.24), 0.04); d = smax(d, p[1] - 0.33, 0.012); d = max(d, -max(hollowLeg(q) - 0.004, 0.24 - p[1])); return smax(max(d, -q[1] - 0.01), 0.022 - abs(p[0]), 0.015); }, box: [[-0.58, -0.05, -0.3], [0.58, 0.42, 0.5]] },
  sneakers: { f: (p) => { const q = side(p); let d = shoe(q, 0.032, 0.035); d = smin(d, max(ball(q, [0.235, 0.02, 0.11], [0.225, 0.09, 0.33]), abs(p[1] - 0.02) - 0.03), 0.012); d = smax(d, p[1] - 0.215 - max(0, -p[2]) * 0.25, 0.015); return max(d, -max(hollowLeg(q) + 0.006, 0.16 - p[1])); }, box: [[-0.55, -0.05, -0.3], [0.55, 0.36, 0.52]] },
  slides: { f: (p) => { const q = side(p); const sole = max(ball(q, [0.235, 0.0, 0.1], [0.2, 0.2, 0.33]), abs(p[1] - 0.008) - 0.026); const strap = max(foot(q) - 0.034, -(foot(q) - 0.004), abs(q[2] - 0.17) - 0.075, 0.01 - p[1]); return smin(sole, strap, 0.008); }, box: [[-0.5, -0.05, -0.3], [0.5, 0.3, 0.5]] }
};
const BONES_FOR = {
  legs: ['hips', 'chest', 'legL', 'shinL', 'legR', 'shinR'], feet: ['footL', 'footR', 'shinL', 'shinR'], top: ['hips', 'chest', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'legR'], hands: ['foreL', 'handL', 'foreR', 'handR']
};
const GROUP = { shorts: 'legs', sweats: 'legs', trunks: 'legs', boots: 'feet', sneakers: 'feet', slides: 'feet', gloves: 'hands' };

// ---------------------------------------------------------------- write
const ARMS = new Set(['armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'].map((n) => INDEX[n]));
const bin = [], head = {};
let offset = 0;
const push = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), o = offset; bin.push(b); offset += b.length; const pad = (4 - (offset % 4)) % 4; if (pad) { bin.push(Buffer.alloc(pad)); offset += pad; } return o; };
function save(name, m, only, extra, hide, split) {
  if (hide) {
    const gone = m.P.map((p, i) => hide(p, m.part ? m.part[i] : 0)), keep = m.F.filter((f) => !f.every((i) => gone[i])), id = new Map(), P = [], N = [], part = [];
    m.F = keep.map((f) => f.map((i) => { if (!id.has(i)) { id.set(i, P.length); P.push(m.P[i]); N.push(m.N[i]); if (m.part) part.push(m.part[i]); } return id.get(i); }));
    m.P = P; m.N = N; if (m.part) m.part = part;
  }
  const nv = m.P.length, pos = new Int16Array(nv * 4), nor = new Int8Array(nv * 4), sk = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), ex = new Uint8Array(nv * 4), ix = nv > 65535 ? new Uint32Array(m.F.length * 3) : new Uint16Array(m.F.length * 3);
  m.P.forEach((p, i) => {
    pos[i * 4 + 3] = Math.round(p[1] * 12000); // the height he was sculpted at: patterns and hems are measured there
    for (let q = 0; q < 3; q++) { pos[i * 4 + q] = Math.round(p[q] * 12000); nor[i * 4 + q] = Math.round(m.N[i][q] * 127); }
    const part = m.part ? m.part[i] : 0, [b, w] = weigh(p, only, split && ((q) => split(q, part)));
    const arms = b.reduce((s, x, q) => s + (ARMS.has(x) ? w[q] : 0), 0);
    pos[i * 4 + 1] = Math.round(mix(bodyY(p[1]), armY(p[1]), arms) * 12000);
    let rest = 255;
    for (let q = 0; q < 4; q++) { const u = q === 3 ? rest : min(rest, Math.round(w[q] * 255)); sk[i * 4 + q] = b[q]; sw[i * 4 + q] = u; rest -= u; }
    if (rest > 0) sw[i * 4] += rest;
    extra(p, side(p), m.N[i], part).forEach((x, q) => { ex[i * 4 + q] = Math.round(clamp(x, 0, 1) * 255); });
  });
  m.F.forEach((f, i) => ix.set(f, i * 3));
  head[name] = { v: nv, i: ix.length, wide: ix instanceof Uint32Array, pos: push(pos), nor: push(nor), skin: push(sk), weight: push(sw), extra: push(ex), index: push(ix) };
  console.log(name.padEnd(10), nv, 'points', m.F.length, 'faces');
}

const t = Date.now();
// Body: trunk and arms are two pieces with a ball joint at the shoulder; the fur hides the seam. extra: fur length, foot, arm position, z
{
  const trunk = (p) => { const q = side(p); let d = smin(shoulderCap(p), skull(p), 0.09); d = smin(d, ears(q), 0.05); d = smin(d, leg(q), 0.08); return smin(d, foot(q), 0.04); };
  const m = mesh(trunk, [-0.66, -0.04, -0.55], [0.66, 2.08, 0.6], 0.0335), a = mesh((p) => { const q = side(p); return smin(arm(q), hand(q), 0.035); }, [-1.05, 0.26, -0.3], [1.05, 1.36, 0.32], 0.0185), n = m.P.length;
  m.part = m.P.map(() => 0); m.P.push(...a.P); m.N.push(...a.N); for (const f of a.F) m.F.push(f.map((x) => x + n)); a.P.forEach(() => m.part.push(1));
  save('body', m, null, (p, q, nn, on) => {
    const naked = on ? smooth(0.045, 0.02, hand(q)) * smooth(0.6, 0.55, q[1] + (q[0] - 0.8) * 0.3) : max(smooth(0.04, 0.015, foot(q)) * smooth(0.02, 0.09, p[2]) * smooth(0.17, 0.12, p[1]), smooth(0.055, 0.015, faceShape(p)) * smooth(0.1, 0.17, p[2]), smooth(0.04, 0.012, ears(q)) * smooth(0.37, 0.395, q[0]));
    return [clamp(1 - naked - smooth(0.62, 0.5, p[1]) * 0.15, 0, 1), smooth(0.12, 0.07, p[1]), on ? 0.1 + along(q) * 0.9 : 0, clamp((p[2] + 0.6) / 1.2, 0, 1)];
  }, null, (p, on) => { const q = side(p); return on ? [1, 0] : [0.35 * smooth(0.3, 0.45, q[0]) * smooth(1.02, 1.15, p[1]), 1]; });
}
save('face', mesh((p) => smax(faceShape(p), -(skull(p) + 0.07), 0.02), [-0.4, 1.15, 0.0], [0.4, 1.8, 0.52], 0.0165), ['head'], (p) => [smooth(0.012, -0.004, muzzle(p) - min(mask(p), brow(side(p)))), 0, 0, 0]);
const STEP = { hoodie: 0.024, raincoat: 0.025, boots: 0.0185, sneakers: 0.0185, slides: 0.0175, shorts: 0.021, sweats: 0.022, trunks: 0.021, gloves: 0.02 };
for (const [name, c] of Object.entries(CLOTHES)) {
  const step = STEP[name] || 0.0225, m = mesh(c.f, ...c.box, step), top = !GROUP[name];
  m.part = m.P.map(() => 0);
  if (c.sleeve) { const a = mesh(c.sleeve, [-1.0, 0.4, -0.3], [1.0, 1.4, 0.3], step), n = m.P.length; m.P.push(...a.P); m.N.push(...a.N); for (const f of a.F) m.F.push(f.map((x) => x + n)); a.P.forEach(() => m.part.push(1)); }
  const only = name === 'vest' ? ['hips', 'chest'] : BONES_FOR[GROUP[name] || 'top'];
  save(name, m, only, (p, q, n, a) => [0.5 + clamp(TRIM[name](p, q, a) / 0.12, -0.5, 0.5), a || GROUP[name] === 'hands' ? max(0.03, along(q)) : 0, abs(n[0]), clamp(p[2] + 0.5, 0, 1)], (p, a) => (a ? c.sleeve.hide(p) : c.f.hide && c.f.hide(p)),
    top ? (p, a) => { const q = side(p), k = 0; void k; return a ? [1, 0] : [0.5 * smooth(0.26, 0.4, q[0]) * smooth(1.0, 1.12, p[1]), 1]; } : null);
}
const json = Buffer.from(JSON.stringify(head)), lead = Buffer.alloc(8 + Math.ceil(json.length / 4) * 4, 32);
lead.writeUInt32LE(0x59455449, 0);
lead.writeUInt32LE(lead.length - 8, 4);
json.copy(lead, 8);
fs.mkdirSync(new URL('../src/assets/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../src/assets/yeti.bin', import.meta.url), Buffer.concat([lead, ...bin]));
console.log(((lead.length + offset) / 1024).toFixed(0), 'KB in', ((Date.now() - t) / 1000).toFixed(1), 's');
