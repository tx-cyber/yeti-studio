// Every move is a small function of the beat. It says where hips, hands and feet are; the joints follow by themselves.
import * as THREE from 'three';
import { REST, LEG, UP } from './rig.js';

export const BPM = 92;
const { sin, cos, PI, abs, max, min, floor } = Math, TAU = PI * 2;
const ease = (x) => x * x * (3 - 2 * x), clamp = (x, a, b) => min(b, max(a, x));
const snap = (x) => { const f = x - floor(x); return floor(x) + ease(clamp(f * 2.6, 0, 1)); }; // moves fast, then holds

const base = () => ({ hip: [0, 0.6, 0], hipR: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], handL: [0.68, 0.66, 0.1], handR: [-0.68, 0.66, 0.1], palmL: [0, 0, 0], palmR: [0, 0, 0], footL: [0.24, 0, 0.02, 0.18], footR: [-0.24, 0, 0.02, -0.18], out: [0.4, 0.4], turn: [0], blink: [0] });

export const MOVES = {
  chill: { name: 'Chill', beats: 8, f(b) { const p = base(), s = sin(b * PI / 2); p.hip = [s * 0.025, 0.592 + sin(b * PI) * 0.006, 0]; p.chest = [0.02 + sin(b * PI) * 0.02, 0, -s * 0.05]; p.head = [0.03, sin(b * PI / 4) * 0.22, s * 0.05]; p.handL[1] += sin(b * PI) * 0.012; p.handR[1] += sin(b * PI + 0.6) * 0.012; return p; } },
  wave: { name: 'Hello', beats: 4, f(b) { const p = base(), w = sin(b * PI * 2); p.hip = [-0.05, 0.59, 0]; p.hipR = [0, 0, -0.05]; p.chest = [0, 0.1, 0.1]; p.head = [0, -0.05, 0.16 + w * 0.04]; p.handL = [0.66 + w * 0.1, 1.6 - abs(w) * 0.03, 0.18]; p.palmL = [0, 0, w * 0.35]; p.handR = [-0.63, 0.7, 0.2]; p.out[0] = 0.1; return p; } },
  twostep: { name: 'Two-step', beats: 4, f(b) { const p = base(), s = -cos(snap(b) * PI), l = abs(sin(b * PI)), up = (k) => max(0, sin(b * PI) * k); p.hip = [s * 0.13, 0.575 + l * 0.05, 0]; p.hipR = [0, s * 0.18, -s * 0.09]; p.chest = [0.06, -s * 0.28, s * 0.14]; p.head = [0.04, s * 0.15, -s * 0.12]; p.footL = [0.24 + s * 0.05, up(1) * 0.1, 0.02, 0.2]; p.footR = [-0.24 + s * 0.05, up(-1) * 0.1, 0.02, -0.2]; p.handL = [0.5 + s * 0.1, 0.95 + sin(b * TAU) * 0.1, 0.4]; p.handR = [-0.5 + s * 0.1, 0.95 - sin(b * TAU) * 0.1, 0.4]; p.out = [0.9, 0.9]; return p; } },
  bounce: { name: 'Hands up', beats: 2, f(b) { const p = base(), d = abs(sin(b * PI)), k = d * d; p.hip = [0, 0.5 + k * 0.17, 0]; p.chest = [0.12 - k * 0.2, 0, 0]; p.head = [-0.08 + k * 0.12, 0, sin(b * PI) * 0.08]; p.handL = [0.58, 1.42 + k * 0.28, 0.16]; p.handR = [-0.58, 1.42 + k * 0.28, 0.16]; p.palmL = [0, 0, 0.3]; p.palmR = [0, 0, -0.3]; const j = max(0, k - 0.72) * 0.35; p.footL[1] = p.footR[1] = j; return p; } },
  floss: { name: 'Side swing', beats: 2, f(b) { const p = base(), s = cos(b * PI), k = s * (1.5 - 0.5 * s * s), go = (a) => [0.74 * sin(a), 0.84 + 0.05 * cos(a * 1.3), 0.08 + 0.52 * cos(a)], a = 1.75 - (1 - k) * 0.8, c = 1.75 - (1 + k) * 0.8; p.hip = [-k * 0.12, 0.572 + abs(sin(b * PI)) * 0.014, 0]; p.hipR = [0, 0, k * 0.12]; p.chest = [0.05, k * 0.12, -k * 0.1]; p.head = [0.02, k * 0.18, k * 0.05]; p.handL = go(a); p.handR = go(c); p.handR[0] *= -1; p.out = [0.8, 0.8]; return p; } },
  robot: { name: 'Robot', beats: 8, f(b) { const p = base(), k = floor(b) % 4, e = ease(clamp((b - floor(b)) * 5, 0, 1)), K = [[0.52, 1.25, 0.42, 0.52, 0.8, 0.42, -0.4], [0.52, 0.8, 0.42, 0.52, 1.25, 0.42, 0.4], [0.75, 1.3, 0.1, 0.75, 1.3, 0.1, 0.15], [0.45, 1, 0.5, 0.45, 1, 0.5, -0.15]], A = K[(k + 3) % 4], B = K[k], m = A.map((a, i) => a + (B[i] - a) * e); p.handL = m.slice(0, 3); p.handR = [-m[3], m[4], m[5]]; p.chest = [0, m[6], 0]; p.head = [0, -m[6] * 1.5, 0]; p.hip = [0, 0.585 - (1 - e) * 0.015, 0]; p.out = [1, 1]; return p; } },
  spin: { name: 'Spin', beats: 4, f(b) { const p = base(), k = clamp((b % 4) / 2, 0, 1), land = clamp((b % 4) - 2, 0, 2); p.turn = [ease(k) * TAU + floor(b / 4) * TAU]; const lift = sin(k * PI); p.hip = [0, 0.56 + lift * 0.07 - (k === 1 ? sin(min(land, 1) * PI) * 0.06 : 0), 0]; p.handL = k < 1 ? [0.35 + (1 - lift) * 0.3, 1.0, 0.36] : [0.72, 1.05 + sin(min(land * 2, 1) * PI / 2) * 0.35, 0.22]; p.handR = k < 1 ? [-0.35 - (1 - lift) * 0.3, 1.0, 0.36] : [-0.68, 0.72, 0.18]; p.footL[1] = lift * 0.06; p.chest = [0, 0, k < 1 ? 0 : 0.1]; p.head = [0, 0, k < 1 ? 0 : 0.12]; p.out = [0.8, 0.5]; return p; } },
  flex: { name: 'Show off', beats: 4, f(b) { const p = base(), q = abs(sin(b * PI)), s = floor(b / 2) % 2 ? -1 : 1; p.hip = [s * 0.04, 0.585 - q * 0.015, 0]; p.chest = [-0.08, s * 0.25, 0]; p.head = [0, s * 0.35, s * 0.06]; p.handL = [0.72 - q * 0.04, 1.42, 0.16 + q * 0.05]; p.handR = [-0.72 + q * 0.04, 1.42, 0.16 + q * 0.05]; p.palmL = [0, 0, 0.8]; p.palmR = [0, 0, -0.8]; p.out = [0.1, 0.1]; return p; } },
  splash: { name: 'Splash', beats: 4, f(b) { const p = base(), c = b % 4, low = ease(clamp(c < 1.5 ? c / 1.2 : (2.1 - c) / 0.6, 0, 1)), up = ease(clamp((c - 1.6) / 0.5, 0, 1)) * (1 - ease(clamp((c - 3.2) / 0.8, 0, 1))); p.hip = [0, 0.585 - low * 0.17 + up * 0.04, -low * 0.09]; p.hipR = [low * 0.25, 0, 0]; p.chest = [low * 0.42 - up * 0.16, 0, 0]; p.head = [low * 0.1 - up * 0.22, 0, 0]; const g = (k) => [k * (0.6 - low * 0.34 + up * 0.02), 0.66 - low * 0.36 + up * 0.98, 0.1 + low * 0.5 + up * 0.1]; p.handL = g(1); p.handR = g(-1); p.out = [0.3, 0.3]; return p; } }
};
// Not in the menu
export const EXTRA = {
  shiver: { f(b, t) { const p = base(), s = sin(t * 47) * 0.012, a = sin(t * 1.3); p.hip = [s, 0.565, 0]; p.chest = [0.14, s * 2, 0]; p.head = [0.12, a * 0.3, s * 2]; p.handL = [0.2 + s, 0.93, 0.52]; p.handR = [-0.2 + s, 0.91, 0.52]; p.palmL = [-0.5, -0.5, 0]; p.palmR = [-0.5, 0.5, 0]; p.footL = [0.17, 0, 0.03, -0.05]; p.footR = [-0.17, 0, 0.03, 0.05]; p.out = [0.5, 0.5]; p.fist = 1; return p; } },
  braced: { f(b, t) { const p = base(), s = sin(t * 30) * 0.008; p.hip = [s, 0.51, 0]; p.chest = [0.22, 0, 0]; p.head = [0.3, 0, s * 3]; p.handL = [0.6, 0.85 + s, 0.3]; p.handR = [-0.6, 0.85 - s, 0.3]; p.out = [1, 1]; return p; } },
  shake: { f(b, t) { const p = base(), s = sin(t * 26); p.hip = [s * 0.05, 0.55, 0]; p.hipR = [0, s * 0.3, 0]; p.chest = [0.12, -s * 0.5, 0]; p.head = [0.1, s * 0.75, s * 0.15]; p.handL = [0.78, 0.8 + s * 0.1, 0.1 + s * 0.2]; p.handR = [-0.78, 0.8 - s * 0.1, 0.1 - s * 0.2]; return p; } },
  look: { f(b, t) { const p = MOVES.chill.f(b); p.head = [0.42, sin(t * 2.2) * 0.45, 0]; p.chest = [0.1, sin(t * 2.2) * 0.12, 0]; p.handL = [0.5, 0.78, 0.36]; p.handR = [-0.5, 0.78, 0.36]; return p; } }
};

// How he carries things. A grip says where the thing sits in his hand, which way his fingers point (F) and which way
// his palm looks (P); arm and wrist follow. `c` is how tightly the fingers close: 1 / radius of what they go around.
// Heights are his real ones, z grows with his belly and with thick clothes.
export const HOLDS = {
  cup: (p, o) => { still(p); p.grip = { R: { at: [-0.4, 1.42, 0.3 + o.front], F: [0.35, 0.1, 1], P: [1, 0, -0.35], c: 11 } }; p.out[1] = 0.55; },
  up: (p, o) => { p.grip = { R: { at: [-0.62 - o.hat, 1.5, 0.2 + o.front], F: [0.3, 0.15, 1], P: [1, 0, -0.3], c: 17 } }; p.out[1] = 0.6; },
  mic: (p, o) => { still(p); p.grip = { R: { at: [-0.05, o.mouth - 0.27, max(o.lips + 0.13, o.front + 0.1)], F: [1, -0.12, 0.1], P: [0, 0.1, -1], c: 14 } }; p.out[1] = 0.8; p.head[1] *= 0.3; },
  show: (p, o) => { still(p); p.grip = { R: { at: [-0.5, 1.5, 0.28 + o.front], F: [0.12, 1, 0.08], P: [0.1, 0, 1], c: 4.5, palm: 1 } }; p.out[1] = 0.5; },
  low: (p, o) => { p.grip = { R: { at: [-0.72 - o.side, 0.88, 0.08], F: [0, -1, 0], P: [1, 0, 0], c: 17 } }; p.out[1] = 0.5; },
  sides: (p, o) => { still(p); const z = 0.13 + o.front; p.grip = { L: { at: [0.42, 1.2, z], F: [-0.3, 0.12, 1], P: [-1, 0.4, 0], c: 3.4, palm: 1 }, R: { at: [-0.42, 1.2, z], F: [0.3, 0.12, 1], P: [1, 0.4, 0], c: 3.4, palm: 1 } }; both(p); },
  board: (p, o) => { still(p); const z = 0.1 + o.front; p.grip = { L: { at: [0.43, 1.2, z], F: [-0.1, 0.1, 1], P: [-1, 0, 0], c: 15 }, R: { at: [-0.43, 1.2, z], F: [0.1, 0.1, 1], P: [1, 0, 0], c: 15 } }; both(p); },
  ball: (p, o) => { still(p); const z = 0.33 + o.front; p.grip = { L: { at: [0.3, 1.1, z], F: [-0.35, 0.05, 1], P: [-1, 0.6, -0.2], c: 3, palm: 1 }, R: { at: [-0.3, 1.1, z], F: [0.35, 0.05, 1], P: [1, 0.6, -0.2], c: 3, palm: 1 } }; both(p); },
  ring: (p, o) => { p.grip = { L: { at: [0.6 + o.side, 1.29, 0.2], F: [0.35, -0.12, 1], P: [0.25, -1, 0], c: 6.5, palm: 1, hips: 1 }, R: { at: [-0.6 - o.side, 1.29, 0.2], F: [-0.35, -0.12, 1], P: [-0.25, -1, 0], c: 6.5, palm: 1, hips: 1 } }; p.out = [0.9, 0.9]; p.chest[1] *= 0.3; }
};
// With something in front of him he bows and squats less, or his nose would end up in it
function still(p) { p.chest[0] *= 0.3; p.hipR[0] *= 0.3; p.head[0] *= 0.4; p.hip[1] = 0.6 - (0.6 - p.hip[1]) * 0.55; p.hip[2] *= 0.4; }
function both(p) { p.out = [0.75, 0.75]; p.chest[1] *= 0.3; p.chest[2] *= 0.4; }

const V = (a) => new THREE.Vector3(...a), v = [0, 0, 0, 0, 0, 0].map(() => new THREE.Vector3());
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qa = new THREE.Quaternion(), m1 = new THREE.Matrix4(), e1 = new THREE.Euler();
const frame = (dir, pole, out) => { // rotation whose x runs along dir and whose y leans to pole
  const x = v[0].copy(dir).normalize(), z = v[1].crossVectors(x, pole).normalize(), y = v[2].crossVectors(z, x);
  return out.setFromRotationMatrix(m1.makeBasis(x, y, z));
};
const LIMBS = [['armL', 'foreL', 'handL', 1], ['armR', 'foreR', 'handR', -1], ['legL', 'shinL', 'footL', 1], ['legR', 'shinR', 'footR', -1]].map(([a, b, c, k], i) => {
  const d1 = V(REST[b]).sub(V(REST[a])), d2 = V(REST[c]).sub(V(REST[b])), arm = i < 2, pole = arm ? new THREE.Vector3(k * 0.3, 0, -1) : new THREE.Vector3(0, 0, 1);
  return { p1: d1.clone(), p2: d2.clone(), a, b, c, k, arm, l1: d1.length(), l2: d2.length(), r1: frame(d1, pole, new THREE.Quaternion()).invert(), r2: frame(d2, pole, new THREE.Quaternion()).invert() };
});

// The moves are written for the short body he was sculpted with; here they are carried over to his long limbs
const hipY = (y) => 0.6 + LEG + (y - 0.6) * 1.45, reach = (h, hip) => new THREE.Vector3(h[0] * 1.04, h[1] + UP - 0.2 * clamp((1.12 - h[1]) / 0.5, 0, 1.2) + (hip - 0.6) * 0.45 + Math.max(0, h[1] - 1.3) * 0.35, h[2] * 1.05);

// ---- what he must not reach through. Balls that move with a bone: [bone, middle, size]
const BODY = [['hips', [0, 1.0, 0.01], [0.36, 0.34, 0.31]], ['chest', [0, 1.45, 0], [0.4, 0.38, 0.31]], ['head', [0, 1.98, -0.02], [0.41, 0.45, 0.38]], ['head', [0, 1.855, 0.25], [0.27, 0.2, 0.235]]];
// Middle of the palm and the inside of closed fingers, seen from the wrist (left hand)
const PALM = [0.07, -0.135, -0.05], GRIP = [0.07, -0.215, -0.03], TIP = [0.075, -0.27, 0.06], SHOULDER_PAD = 0.115;
const RELAX = 4.5;

export class Poser {
  constructor(bones) {
    this.b = bones; this.now = base(); this.fresh = true;
    this.size = { leg: 1, arm: 1, wide: 0, paw: 1, head: [1, 1, 1], belly: 0, cloth: 0, hat: null, back: null };
    this.swing = [0, 0]; this.turnQ = [new THREE.Quaternion(), new THREE.Quaternion()];
    this.curl = [RELAX, RELAX];
    this.palm = [new THREE.Vector3(), new THREE.Vector3()];
  }
  // How far his front and sides stick out, for things held against them
  reachOut() { const z = this.size; const h = z.head; return { hat: z.hat && z.hat.length ? 0.14 + max(0, h[1] - 1) * 0.35 : 0, mouth: REST.head[1] + (1.35 + UP - REST.head[1]) * h[1], lips: 0.475 * h[2], front: 0.33 + z.cloth + (z.neck || 0) + Math.max(0, z.belly) * 0.17, side: z.cloth * 0.6 + Math.max(0, z.belly) * 0.05 + z.wide * 0.5 }; }
  // Slides from whatever he did before into the new pose
  set(pose, k = 1) {
    const z = this.size, tall = (z.leg - 1) * 0.76, lift = hipY(pose.hip[1]) - 0.6 - LEG + tall, t = { ...pose };
    if (this.fresh) k = 1;
    for (const [i, s, key] of [[0, 'L', 'handL'], [1, 'R', 'handR']]) {
      const g = pose.grip && pose.grip[s];
      if (g) {
        const Q = facing(g.F, g.P, s === 'L' ? 1 : -1), off = V(g.palm ? PALM : GRIP).multiplyScalar(z.paw); if (s === 'R') off.x *= -1;
        const at = V(g.at); if (g.hips) { const c = new THREE.Vector3(0, 0.6 + LEG, 0); at.sub(c).applyEuler(e1.set(pose.hipR[0], pose.hipR[1], pose.hipR[2], 'YXZ')).add(c); }
        t[key] = at.add(new THREE.Vector3(pose.hip[0], lift, pose.hip[2])).sub(off.applyQuaternion(Q)).toArray();
        if (this.held && this.held[i] && k < 1) this.turnQ[i].slerp(Q, Math.max(k, 0.2)); else this.turnQ[i].copy(Q);
      } else t[key] = reach(pose[key], pose.hip[1]).add(new THREE.Vector3((s === 'L' ? 1 : -1) * z.wide, tall, 0)).toArray();
      if (!g && t[key][2] > 0.2) t[key][2] += (z.cloth * 0.8 + Math.max(0, z.belly) * 0.13) * Math.min(1, (t[key][2] - 0.2) / 0.2);
      t[key][1] = Math.max(t[key][1], 0.05 + 0.29 * z.paw);
      this.curl[i] += ((g ? g.c : pose.fist ? 14 : RELAX) - this.curl[i]) * k;
    }
    this.held = [!!(pose.grip && pose.grip.L), !!(pose.grip && pose.grip.R)];
    for (const key of Object.keys(this.now)) {
      const a = this.now[key], b = t[key];
      if (key === 'turn') { a[0] = pose.turn[0]; continue; }
      for (let i = 0; i < a.length; i++) a[i] += ((b[i] ?? 0) - a[i]) * k;
    }
    this.apply(this.now);
    this.fresh = false;
  }
  // The balls, standing where the bones are now
  solids(frames) {
    const z = this.size, list = [], b = Math.max(0, z.belly);
    for (const [i, [bone, c, r]] of BODY.entries()) {
      const f = frames[bone], m = bone === 'head' ? z.head : [1, 1, 1], R = REST[bone], pad = i < 2 ? z.cloth + 0.02 : 0.07;
      const o = new THREE.Vector3((c[0] - R[0]) * m[0], (c[1] - R[1]) * m[1], (c[2] - R[2]) * m[2]); if (i === 0) o.z += b * 0.09;
      list.push({ q: f.q, i: f.i, c: o.applyQuaternion(f.q).add(f.p), r: [r[0] * m[0] + pad + (i === 0 ? b * 0.08 : 0), r[1] * m[1] + pad, r[2] * m[2] + pad + (i === 0 ? b * 0.09 : i === 1 ? b * 0.03 : 0)] });
    }
    for (const [bone, x] of [['head', z.hat], ['chest', z.back]]) if (x) { const f = frames[bone], m = bone === 'head' ? z.head : [1, 1, 1], R = REST[bone]; for (const [c, r] of x) list.push({ worn: bone === 'head', q: f.q, i: f.i, c: new THREE.Vector3((c[0] - R[0]) * m[0], (c[1] - R[1]) * m[1], (c[2] - R[2]) * m[2]).applyQuaternion(f.q).add(f.p), r: [r[0] * m[0], r[1] * m[1], r[2] * m[2]] }); }
    return list;
  }
  apply(p) {
    const B = this.b, euler = (r) => q1.setFromEuler(e1.set(r[0], r[1], r[2], 'YXZ')), z = this.size, tall = (z.leg - 1) * 0.76;
    B.root.rotation.y = p.turn[0];
    B.hips.position.set(p.hip[0], hipY(p.hip[1]) + tall, p.hip[2]);
    B.hips.quaternion.copy(euler(p.hipR));
    B.chest.quaternion.copy(euler(p.chest));
    B.head.quaternion.copy(euler(p.head));
    // Raised arms take the shoulder with them, so sleeves do not tear
    for (const l of LIMBS) { const k = l.arm ? z.arm : z.leg; B[l.b].position.copy(l.p1).multiplyScalar(k); B[l.c].position.copy(l.p2).multiplyScalar(k); if (l.arm) { const up = clamp((p[l.c][1] - tall - 1.6) / 0.5, 0, 1); B[l.a].position.set(l.k * (REST.armL[0] + z.wide - up * 0.01), REST.armL[1] - REST.chest[1] + up * 0.1, 0); } }
    // All of this happens in his own space, before he turns
    const hipQ = qa.copy(B.hips.quaternion), hipP = v[5].copy(B.hips.position), chestQ = hipQ.clone().multiply(B.chest.quaternion), chestP = B.chest.position.clone().applyQuaternion(hipQ).add(hipP), headQ = chestQ.clone().multiply(B.head.quaternion), headP = B.head.position.clone().applyQuaternion(chestQ).add(chestP);
    const fr = (q, at) => ({ q, i: q.clone().invert(), p: at }), frames = { hips: fr(hipQ.clone(), hipP.clone()), chest: fr(chestQ, chestP), head: fr(headQ, headP) }, solid = this.solids(frames);
    this.frames = frames; this.solid = solid;
    const other = []; // the arm that was placed first, as a string of balls
    LIMBS.forEach((l, n) => {
      const pq = l.arm ? chestQ : hipQ, S = B[l.a].position.clone().applyQuaternion(pq).add(l.arm ? chestP : hipP);
      const L1 = l.l1 * (l.arm ? z.arm : z.leg), L2 = l.l2 * (l.arm ? z.arm : z.leg), foot = !l.arm && p[l.c], T = l.arm ? V(p[l.c]) : new THREE.Vector3(foot[0], 0.1 + foot[1], foot[2]);
      let hq = null;
      if (l.arm) {
        hq = this.held && this.held[n] ? this.turnQ[n] : null;
        const c = V(PALM).multiplyScalar(z.paw); c.x *= l.k;
        const r = 0.1 * z.paw;
        for (let i = 0; i < 3; i++) {
          // Without a grip the hand goes on in the direction of the lower arm, more or less
          const mid = hq ? c.clone().applyQuaternion(hq) : T.clone().sub(S).normalize().multiplyScalar(0.1 * z.paw), at = T.clone().add(mid), from = at.clone();
          for (const s of solid) push(at, s, r + (s.worn ? 0.09 : 0));
          for (const s of other) { const d = at.clone().sub(s.c), len = d.length(), need = s.r + r * 0.75; if (len < need) at.addScaledVector(len > 1e-4 ? d.divideScalar(len) : new THREE.Vector3(0, 0, 1), need - len); }
          T.add(at.sub(from));
          const w = T.clone(); for (const s of solid) push(w, s, 0.085); T.copy(w);
          // Never quite straight, so there is always room to bend around him
          const d = T.clone().sub(S), len = d.length(), max_ = (L1 + L2) * 0.955; if (len > max_) T.copy(S).addScaledVector(d, max_ / len);
        }
      }
      const D = T.clone().sub(S), far = max(abs(L1 - L2) + 0.03, min(D.length(), (L1 + L2) * 0.998)), dir = D.normalize();
      const pole = l.arm ? new THREE.Vector3(l.k * p.out[l.k > 0 ? 0 : 1], -0.35, -0.55) : new THREE.Vector3(l.k * 0.25 + Math.sin(foot[3]) * 0.5, 0, 1);
      const c1 = clamp((L1 * L1 + far * far - L2 * L2) / (2 * L1 * far), -1, 1), s1 = Math.sqrt(1 - c1 * c1);
      pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(l.k, 0, 0).addScaledVector(dir, -l.k * dir.x); const bend = pole.normalize();
      const elbow = (b) => S.clone().addScaledVector(dir, L1 * c1).addScaledVector(b, L1 * s1), end = S.clone().addScaledVector(dir, far);
      if (l.arm) {
        // Swing the elbow around until the arm is free
        const cost = (a) => { const e = elbow(turned(bend, dir, a)); let c = abs(a) * 0.05 + abs(a - this.swing[n]) * (this.fresh ? 0 : 0.03); for (const [x, y, r] of [[S, e, 0.65], [S, e, 0.85], [e, end, 0], [e, end, 0.3], [e, end, 0.6], [e, end, 0.85]]) { const at = x.clone().lerp(y, r); for (const s of solid) c += depth(at, s, SHOULDER_PAD * (y === e ? 0.75 : 0.85)) * 6; for (const s of other) c += max(0, s.r + 0.1 - at.distanceTo(s.c)) * 5; } return c; };
        let best = 0, low = 1e9; for (let a = -2.1; a <= 2.11; a += 0.3) { const c = cost(a); if (c < low) { low = c; best = a; } }
        this.swing[n] += (best - this.swing[n]) * (this.fresh ? 1 : 0.42);
        bend.copy(turned(bend, dir, this.swing[n]));
        const e = elbow(bend); for (const r of [0.15, 0.4, 0.65, 0.9]) other.push({ c: e.clone().lerp(end, r), r: 0.105 }); other.push({ c: end.clone().addScaledVector(end.clone().sub(e).normalize(), 0.13 * z.paw), r: 0.1 * z.paw });
        this.arm = this.arm || []; this.arm[n] = { S, e, end };
      }
      const up = dir.clone().multiplyScalar(L1 * c1).addScaledVector(bend, L1 * s1), low = dir.clone().multiplyScalar(far).sub(up);
      const w1 = frame(up, bend, new THREE.Quaternion()).multiply(l.r1), w2 = frame(low, bend, new THREE.Quaternion()).multiply(l.r2);
      B[l.a].quaternion.copy(q2.copy(pq).invert()).multiply(w1);
      B[l.b].quaternion.copy(q2.copy(w1).invert()).multiply(w2);
      if (hq) B[l.c].quaternion.copy(q2.copy(w2).invert()).multiply(hq);
      else if (l.arm) B[l.c].quaternion.copy(euler(l.k > 0 ? p.palmL : p.palmR));
      else B[l.c].quaternion.copy(q2.copy(w2).invert()).multiply(q1.setFromEuler(e1.set(foot[1] * 1.6, foot[3], 0, 'YXZ')));
      if (l.arm) { const c = V(PALM).multiplyScalar(z.paw); c.x *= l.k; this.palm[n].copy(c.applyQuaternion(hq || w2.clone().multiply(B[l.c].quaternion))).add(end); }
    });
  }
}
// Turns a hand so that its fingers point along F and its palm looks along P
function facing(F, P, k) {
  const f = V(F).normalize(), p = V(P); p.addScaledVector(f, -p.dot(f)).normalize();
  const x = f.clone().cross(p); // at rest: fingers -y, palm -z
  void k; return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, f.clone().negate(), p.clone().negate()));
}
const turned = (b, axis, a) => b.clone().applyAxisAngle(axis, a);
const local = (at, s) => at.clone().sub(s.c).applyQuaternion(s.i);
export function depth(at, s, r) { const p = local(at, s), k = Math.hypot(p.x / (s.r[0] + r), p.y / (s.r[1] + r), p.z / (s.r[2] + r)); return k < 1 ? (1 - k) * min(s.r[0] + r, s.r[1] + r, s.r[2] + r) : 0; }
function push(at, s, r) { const p = local(at, s), k = Math.hypot(p.x / (s.r[0] + r), p.y / (s.r[1] + r), p.z / (s.r[2] + r)); if (k < 1) at.copy(p.multiplyScalar(1 / Math.max(k, 0.05)).applyQuaternion(s.q).add(s.c)); }
