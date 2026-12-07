// Puts him together: fur, face, clothes, accessories and the way he moves.
import * as THREE from 'three';
import { makeSkeleton } from './body.js';
import { furMesh, PATTERNS, HAIRS } from './fur.js';
import { ITEMS, SLOTS, build, clothMaterial, BELLY, GRIP } from './wardrobe.js';
import { Poser, MOVES, EXTRA, HOLDS } from './moves.js';
import { FORM, UP } from './rig.js';

export const MOODS = { happy: 'Easy', sleepy: 'Sleepy', side: 'Side eye', wow: 'Wow', angry: 'Grumpy', love: 'In love', dizzy: 'Dizzy' };
export const PAINTS = ['none', 'blush', 'stripes', 'freckles', 'mask', 'half', 'tribal'];
export const MOUTHS = { smile: 'Smile', grin: 'Grin', fang: 'Fang', tongue: 'Tongue', gold: 'Gold teeth', o: 'Ooh', flat: 'Flat' };

const canvasTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const INK = '#17131f';

// A sphere's texture looks along +z at u = 0.75 once the ball is turned by a quarter
function eyeTexture(mood, eye) {
  return canvasTexture(512, 256, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.translate(w / 2, h / 2); x.scale(0.94, 1);
    x.fillStyle = INK; x.strokeStyle = INK; x.lineCap = 'round';
    const r = { wow: 26, happy: 45, angry: 38, side: 42, sleepy: 44 }[mood];
    if (mood === 'love') { x.fillStyle = '#f0386b'; x.translate(0, -4); x.beginPath(); x.moveTo(0, 48); x.bezierCurveTo(-78, -4, -48, -62, 0, -26); x.bezierCurveTo(48, -62, 78, -4, 0, 48); x.fill(); } else if (mood === 'dizzy') { x.lineWidth = 9; x.beginPath(); for (let a = 0; a < 19; a += 0.1) x.lineTo(Math.cos(a) * a * 2.9, Math.sin(a) * a * 2.9); x.stroke(); } else {
      const iris = r * 1.32; x.beginPath(); x.arc(0, 0, iris, 0, 7); x.fillStyle = eye; x.fill(); x.lineWidth = 5; x.strokeStyle = 'rgba(10,20,40,.55)'; x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(0, 0, r * 0.72, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(r * 0.32, -r * 0.36, r * 0.3, 0, 7); x.fill(); x.beginPath(); x.arc(-r * 0.32, r * 0.34, r * 0.13, 0, 7); x.fill();
    }
  });
}
function mouthTexture(kind) {
  return canvasTexture(512, 256, (x, w) => {
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = INK; x.lineWidth = 15;
    const smile = (wide, deep, y = 80) => { x.beginPath(); x.moveTo(w / 2 - wide, y); x.quadraticCurveTo(w / 2, y + deep * 2, w / 2 + wide, y); };
    const open = (fill = '#5b1230') => { x.beginPath(); x.moveTo(110, 74); x.quadraticCurveTo(256, 96, 402, 74); x.quadraticCurveTo(384, 224, 256, 224); x.quadraticCurveTo(128, 224, 110, 74); x.closePath(); x.fillStyle = fill; x.fill(); };
    const teeth = (colour) => { x.save(); open(); x.clip(); x.fillStyle = colour; x.fillRect(90, 60, 340, 72); x.strokeStyle = 'rgba(23,19,31,.28)'; x.lineWidth = 5; for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(110 + i * 49, 70); x.lineTo(110 + i * 49, 132); x.stroke(); } x.fillStyle = '#e2597a'; x.beginPath(); x.ellipse(256, 226, 88, 46, 0, 0, 7); x.fill(); x.restore(); open('transparent'); x.stroke(); };
    if (kind === 'smile') { smile(112, 52); x.stroke(); } else if (kind === 'flat') { x.beginPath(); x.moveTo(166, 128); x.lineTo(346, 120); x.stroke(); } else if (kind === 'grin') teeth('#fff'); else if (kind === 'gold') teeth('#ffc60a');
    else if (kind === 'fang') { smile(128, 40, 104); x.stroke(); x.fillStyle = '#fff'; for (const k of [-1, 1]) { x.beginPath(); x.moveTo(256 + k * 104, 128); x.lineTo(256 + k * 78, 52); x.lineTo(256 + k * 46, 146); x.closePath(); x.fill(); x.lineWidth = 9; x.stroke(); x.lineWidth = 15; } } else if (kind === 'tongue') { x.fillStyle = '#f2577f'; x.beginPath(); x.moveTo(214, 126); x.bezierCurveTo(206, 250, 326, 250, 312, 122); x.closePath(); x.fill(); x.lineWidth = 10; x.stroke(); x.beginPath(); x.moveTo(263, 132); x.lineTo(265, 184); x.lineWidth = 6; x.stroke(); x.lineWidth = 15; smile(118, 44, 84); x.stroke(); } else { x.fillStyle = '#5b1230'; x.beginPath(); x.ellipse(256, 132, 50, 62, 0, 0, 7); x.fill(); x.lineWidth = 13; x.stroke(); }
  });
}
function mouthPatch() {
  const g = new THREE.PlaneGeometry(1, 1, 28, 14), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i) * 0.36, y = 1.345 + a.getY(i) * 0.18;
    a.setXYZ(i, x, y, 0.29 + 0.185 * Math.sqrt(Math.max(0.02, 1 - (x / 0.262) ** 2 - ((y - 1.375) / 0.175) ** 2)));
  }
  g.computeVertexNormals();
  return g;
}

export const HORNS = { curl: 'Curl', nubs: 'Nubs', ram: 'Ram', antlers: 'Antlers', devil: 'Pointy', uni: 'Unicorn', none: 'None' };
const HORN = {
  curl: [[0.058, 0.07, [0.185, 1.84, 0.03], [0.245, 1.95, 0.04], [0.265, 2.06, 0.03], [0.235, 2.17, 0.01], [0.2, 2.25, 0]]],
  nubs: [[0.078, 0, [0.185, 1.82, 0.06], [0.235, 1.95, 0.08], [0.265, 2.06, 0.08]]],
  ram: [[0.088, 0.09, [0.2, 1.83, 0.0], [0.33, 1.95, -0.06], [0.48, 1.9, -0.13], [0.555, 1.74, -0.1], [0.53, 1.6, 0.03], [0.54, 1.62, 0.17], [0.6, 1.71, 0.2]]],
  antlers: [[0.036, 0, [0.17, 1.84, 0], [0.25, 1.99, -0.02], [0.37, 2.13, -0.02], [0.41, 2.36, 0]], [0.028, 0, [0.26, 2.0, -0.02], [0.27, 2.12, 0.05], [0.24, 2.22, 0.09]], [0.028, 0, [0.36, 2.11, -0.02], [0.47, 2.17, 0.03], [0.55, 2.27, 0.04]], [0.024, 0, [0.4, 2.22, 0], [0.34, 2.3, 0.02], [0.31, 2.38, 0.03]]],
  devil: [[0.05, 0, [0.15, 1.86, 0.1], [0.21, 1.97, 0.12], [0.2, 2.1, 0.15]]],
  uni: [[0.052, 0.16, [0, 1.8, 0.27], [0, 1.99, 0.35], [0, 2.22, 0.45]]], none: []
};
function hornMesh([r, ridge, ...pts], k, mat, root) {
  // Drawn from its root, so that size changes keep it on his head
  const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3((p[0] - root[0]) * k, p[1] - root[1], p[2] - root[2]))), g = new THREE.TubeGeometry(path, 44, 1, 18), a = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) { const u = Math.floor(i / 19) / 44; path.getPointAt(u, c); v.fromBufferAttribute(a, i).sub(c).multiplyScalar(r * Math.pow(1 - u, 0.62) * (1 + ridge * Math.sin(u * 34) * (1 - u)) + 0.0015).add(c); a.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.position.set(root[0] * k * 0.96, root[1] - 0.02, root[2]); return m;
}

// Brims, horns and bags his arms go around: [middle, size] where they were drawn, stretched to his real height
const up = (y) => y + UP, WIDE = Object.fromEntries(Object.entries({ straw: [[0, 1.86, 0], [0.8, 0.13, 0.8]], cowboy: [[0, 1.92, 0], [0.72, 0.2, 0.66]], bucket: [[0, 1.78, 0], [0.58, 0.16, 0.56]], tophat: [[0, 1.92, 0], [0.5, 0.12, 0.5]], chef: [[0, 2.1, 0], [0.43, 0.25, 0.43]], phones: [[0, 1.6, 0], [0.58, 0.2, 0.16]], shower: [[0, 1.8, 0], [0.47, 0.35, 0.45]], ram: [[0, 1.76, 0], [0.64, 0.28, 0.25]], antlers: [[0, 2.2, 0], [0.58, 0.26, 0.12]], pack: [[0, 0.98, -0.48], [0.27, 0.32, 0.2]], board: [[0, 0.98, -0.47], [0.24, 0.8, 0.09]] }).map(([k, [c, r]]) => [k, [[[c[0], up(c[1]), c[2]], r]]]));

export class Yeti {
  constructor(models, { layers = 26 } = {}) {
    this.models = models;
    this.group = new THREE.Group();
    const { skeleton, at } = makeSkeleton();
    this.skeleton = skeleton;
    this.bone = at;
    this.poser = new Poser(at);
    this.rig = new THREE.Group();
    this.rig.add(at.root);
    this.group.add(this.rig);
    this.fur = furMesh(models.body, skeleton, layers);
    this.rig.add(this.fur.mesh);
    // One plain body throws the shadow, the fur itself would be far too much work
    const ghost = new THREE.SkinnedMesh(models.body, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    ghost.bind(skeleton, new THREE.Matrix4());
    ghost.castShadow = true;
    ghost.frustumCulled = false;
    this.rig.add(ghost);
    this.worn = {};
    this.cache = new Map();
    this.wet = 0;
    this.face();
    this.pose = 'chill';
  }

  // Hangs something on a bone although it was drawn in the coordinates of the whole yeti
  hang(bone, obj) { const o = new THREE.Group(), r = FORM[bone]; o.position.set(-r[0], -r[1], -r[2]); o.add(obj); this.bone[bone].add(o); return o; }

  face() {
    const skin = (this.skin = new THREE.MeshPhysicalMaterial({ roughness: 0.55, sheen: 0.3 })), f = new THREE.Group();
    this.pale = { value: new THREE.Color() }; this.paint = { value: 0 }; this.paintC = { value: new THREE.Color() };
    skin.onBeforeCompile = (p) => { p.uniforms.uPale = this.pale; p.uniforms.uPaint = this.paint; p.uniforms.uPaintC = this.paintC; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 extra; attribute float form; varying float vPale; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPale = extra.x; vP = vec3(position.x, form, position.z);'); p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPale; varying vec3 vP; uniform vec3 uPale, uPaintC; uniform float uPaint;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb, uPale, smoothstep(.35, .65, vPale)); { vec2 q = vec2(abs(vP.x), vP.y); float m = 0.; if (uPaint > .5 && uPaint < 1.5) m = .75 * (1. - smoothstep(.2, 1., length((q - vec2(.185, 1.44)) / vec2(.062, .046)))); else if (uPaint > 1.5 && uPaint < 2.5) m = step(.1, q.x) * step(q.x, .235) * (step(abs(q.y - 1.46 + q.x * .12), .013) + step(abs(q.y - 1.42 + q.x * .12), .013)); else if (uPaint > 2.5 && uPaint < 3.5) { for (int i = 0; i < 5; i++) m = max(m, 1. - smoothstep(.0085, .0115, length(q - vec2(.125 + float(i) * .024, 1.445 + (i == 1 || i == 3 ? .022 : i == 2 ? -.016 : 0.))))); } else if (uPaint > 3.5 && uPaint < 4.5) m = smoothstep(1.525, 1.535, q.y) * (1. - smoothstep(1.645, 1.655, q.y)); else if (uPaint > 4.5 && uPaint < 5.5) m = step(0., vP.x); else if (uPaint > 5.5) m = step(q.x, .026) * step(1.6, q.y) + step(abs(q.x - .13), .02) * step(q.y, 1.47); diffuseColor.rgb = mix(diffuseColor.rgb, uPaintC, clamp(m, 0., 1.)); }'); };
    const plate = new THREE.SkinnedMesh(this.models.face, skin);
    plate.bind(this.skeleton, new THREE.Matrix4());
    plate.frustumCulled = false;
    this.rig.add(plate);
    this.nose = new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.5 }), nose = new THREE.Mesh(new THREE.SphereGeometry(0.066, 30, 22), this.nose);
    nose.scale.set(1.32, 0.86, 0.8); nose.position.set(0, 1.487, 0.434);
    const snout = (this.snout = new THREE.Group()); snout.position.set(0, 1.487, 0.434); nose.position.set(0, 0, 0); snout.add(nose); f.add(snout);
    for (const k of [1, -1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 10), dark); h.scale.set(1.15, 0.9, 0.6); h.position.set(k * 0.033, -0.013, 0.048); snout.add(h); }
    this.horn = new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.35 });
    this.horns = new THREE.Group();
    f.add(this.horns);
    // Claws on his toes
    const claw = new THREE.MeshPhysicalMaterial({ color: '#f4f7fb', roughness: 0.3 });
    for (const [bone, k] of [['footL', 1], ['footR', -1]]) { const g = new THREE.Group(); for (const [x, z] of [[0.13, 0.342], [0.225, 0.385], [0.325, 0.342]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.019, 0.055, 12), claw); m.position.set(x * k, 0.058, z); m.rotation.x = 1.9; g.add(m); } this.claws = [...(this.claws || []), this.hang(bone, g)]; }
    this.eyeMat = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1 });
    this.lidMat = new THREE.MeshPhysicalMaterial({ roughness: 0.55 });
    this.eyes = [];
    for (const k of [1, -1]) {
      const e = new THREE.Group();
      e.position.set(k * 0.122, 1.588, 0.305);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 36, 26), this.eyeMat);
      ball.rotation.y = -Math.PI / 2;
      const lidMat = this.lidMat.clone(), lid = new THREE.Mesh(new THREE.SphereGeometry(0.084, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), lidMat), low = lid.clone();
      const lash = new THREE.Mesh(new THREE.TorusGeometry(0.0845, 0.0052, 8, 40), dark); lash.rotation.x = Math.PI / 2; lid.add(lash);
      e.add(ball, lid, low);
      f.add(e);
      this.eyes.push({ e, ball, lid, low, k, lash });
    }
    this.mouthMat = new THREE.MeshPhysicalMaterial({ transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
    f.add(new THREE.Mesh(mouthPatch(), this.mouthMat));
    this.faceHolder = this.hang('head', f);
    this.textures = {};
    this.setMood('happy', 'smile');
  }

  setMood(mood, mouth, eye = '#2ea8ec') {
    const T = this.textures;
    this.mood = mood;
    const old = this.eyeMat.map; if (this.eyeKey !== mood + eye) { this.eyeKey = mood + eye; this.eyeMat.map = eyeTexture(mood, eye); if (old) old.dispose(); }
    this.mouthMat.map = T['m' + mouth] || (T['m' + mouth] = mouthTexture(mouth));
    this.eyeMat.needsUpdate = this.mouthMat.needsUpdate = true;
  }

  // ---- clothes
  piece(slot, [id, colour, trim, print]) {
    const item = ITEMS[slot][id], key = slot + id;
    if (item.skin) { const u = this.fur.uniforms; u.uGloveA.value.set(colour); u.uGloveB.value.set(trim); return { objects: [], id, colour, bone: 'none' }; } // gloves are his own hands in another colour
    let p = this.cache.get(key);
    const fit = /neck|back/.test(slot) ? this.fit : null, key2 = fit ? `${fit.out}/${fit.belly}/${fit.hood}` : '';
    if (p && p.colour === colour && p.key2 === key2 && !item.cloth) return p;
    if (item.cloth) {
      if (!p) {
        const mesh = new THREE.SkinnedMesh(this.models[id], clothMaterial(item, colour, item.c2));
        mesh.bind(this.skeleton, new THREE.Matrix4());
        mesh.frustumCulled = false;
        mesh.castShadow = mesh.receiveShadow = true;
        p = { objects: [mesh], mesh };
      }
      p.mesh.material.userData.u.uA.value.set(colour);
      if (item.kind === undefined) p.mesh.material.sheenColor.set(colour).lerp(new THREE.Color('#fff'), 0.5);
      p.mesh.material.userData.u.uB.value.set(trim);
      p.mesh.material.userData.u.uPrint.value = print;
    } else {
      if (p) this.drop(p);
      const [bone, g, offset] = build(id, colour, fit || undefined);
      p = { objects: [g], bone, offset };
    }
    p.colour = colour;
    p.key2 = key2;
    p.id = id;
    this.cache.set(key, p);
    return p;
  }
  drop(p) { for (const o of p.objects) { o.removeFromParent(); o.traverse((m) => { if (m.geometry && !p.mesh) { m.geometry.dispose(); for (const x of [].concat(m.material)) { if (x.map) x.map.dispose(); x.dispose(); } } }); } }

  wear(slot, w) {
    const was = this.worn[slot], [id, colour] = w || [], cloth = id && ITEMS[slot][id].cloth;
    if (was && (!id || was.id !== id || (!cloth && (was.colour !== colour || (/neck|back/.test(slot) && was.key2 !== `${this.fit.out}/${this.fit.belly}/${this.fit.hood}`))))) { for (const o of was.objects) (o.userData.holder || o).removeFromParent(); this.worn[slot] = null; }
    if (id && this.worn[slot]) this.piece(slot, w);
    else if (id) {
      const p = this.piece(slot, w), o = p.objects[0];
      if (!o) { /* part of him */ } else if (p.mesh) this.rig.add(p.mesh); else if (p.bone === 'hands' || p.bone === 'float') this.rig.add(o); else if (/^(hand|palm)R$/.test(p.bone)) this.inHand(o, p.bone === 'palmR'); else o.userData.holder = this.hang(p.bone, o);
      this.worn[slot] = p;
    }
    const n = this.worn.neck, t = this.worn.top;
    const ring = this.worn.hold; if (ring && ring.id === 'ring') ring.objects[0].scale.setScalar(1 + Math.max(0, this.belly || 0) * 0.13);
    this.cover();
  }

  // Puts a thing into his right hand: y towards the thumb, z along the fingers
  inHand(o, palm) { o.position.set(-0.07, palm ? -0.135 : -0.215, palm ? -0.05 : -0.03); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0))); this.bone.handR.add(o); }

  // Fur lies flat under clothes
  cover() {
    const u = this.fur.uniforms, w = this.worn, I = (s) => (w[s] ? ITEMS[s][w[s].id] : null), t = I('top'), l = I('legs'), f = I('feet'), h = I('hat');
    u.uCover.value.set(t ? t.cover[0] : 9, t ? t.cover[1] : 9, t ? t.cover[2] : -1, l ? l.cover[0] : 9);
    for (const c of this.claws) c.visible = !f || w.feet.id === 'slides';
    u.uCover2.value.set(l ? l.cover[1] : -9, f ? f.cover : -9, h ? h.line : 9, w.paws ? 0.9 : 9);
    u.uNeck.value = (I('neck') && !(this.fit && w.top)) ? I('neck').low || 0 : 0;
    // Trousers end where the top begins, boots where the trousers begin, so nothing pokes through
    if (w.legs) w.legs.mesh.material.userData.u.uTop.value.set(t ? t.cover[0] + 0.03 : 9, t && t.open ? 1 : 0);
    if (w.feet && w.feet.id === 'boots') w.feet.mesh.material.userData.u.uTop.value.set(l && w.legs.id !== 'trunks' ? l.cover[0] + 0.005 : 9, 0);
    u.uStrip.value.set((h && h.strip) || 9, (I('eyes') && I('eyes').strip) || 9);
    u.uOpen.value = t && t.open ? 1 : w.top && w.top.id === 'vest' ? 2 : 0;
    u.uSlides.value = w.feet && w.feet.id === 'slides' ? 1 : 0;
  }

  apply(look) {
    const u = this.fur.uniforms, S = look.shape, k = (n, lo, hi) => { const v = S[n]; return v < 50 ? lo + (1 - lo) * (v / 50) : 1 + (hi - 1) * ((v - 50) / 50); };
    // Body: every slider sits at 50 when he is himself
    const wide = k('wide', 0.78, 1.32), head = k('head', 0.72, 1.4);
    this.rig.scale.set(wide, 1, wide);
    Object.assign(this.poser.size, { leg: k('legs', 0.5, 1.45), arm: k('arms', 0.74, 1.3), wide: (S.shoulders - 50) * 0.0018, paw: k('paws', 0.7, 1.7), head: [head / wide, head, head / wide] });
    this.bone.head.scale.set(head / wide, head, head / wide);
    for (const s of ['L', 'R']) { this.bone['hand' + s].scale.setScalar(k('paws', 0.7, 1.7)); this.bone['foot' + s].scale.setScalar(k('paws', 0.85, 1.35)); }
    BELLY.value = this.belly = (S.belly - 50) / (S.belly < 50 ? 140 : 50);
    this.stand = 1 + (k('legs', 0.5, 1.45) - 1) * 0.76 / 2.45 + (head - 1) * 0.34;
    u.uLength.value = 0.085 * k('fluff', 0.28, 2.1);
    u.uMane.value = Math.min(S.mane / 50 < 1 ? S.mane / 50 : 1 + (S.mane - 50) / 30, look.top ? 1.5 : 9);
    u.uHair.value = Math.max(0, HAIRS.indexOf(look.hair));
    this.snout.scale.setScalar(k('nose', 0.55, 1.6));
    for (const e of this.eyes) { e.e.scale.setScalar(look.eyes ? Math.min(1.08, k('eyes', 0.72, 1.42)) : k('eyes', 0.72, 1.42)); e.e.position.x = e.k * (0.105 + 0.017 * k('eyes', 0.72, 1.42)); }
    // Horns
    if (this.hornStyle !== look.horns) { this.hornStyle = look.horns; for (const h of [...this.horns.children]) { h.geometry.dispose(); h.removeFromParent(); } for (const part of HORN[look.horns]) for (const side of part[2][0] ? [1, -1] : [1]) this.horns.add(hornMesh(part, side, this.horn, HORN[look.horns][0][2])); const q = HORN[look.horns][0]; u.uHorn.value.set(q ? q[2][0] : 0, q ? q[2][1] : 9, q ? q[2][2] : 0, q ? 1 : 0); }
    const hatOn = look.hat && look.hat[0], closed = ['beanie', 'bucket', 'cap', 'straw', 'shower', 'tophat', 'cowboy', 'chef', 'propeller'].includes(hatOn);
    this.horns.visible = !(closed && (['nubs', 'devil', 'uni'].includes(look.horns) || (look.horns === 'curl' && (['cowboy', 'chef', 'tophat'].includes(hatOn) || S.horn > 65))));
    const hs = k('horn', 0.72, 1.6); for (const h of this.horns.children) h.scale.setScalar(hs);
    // Colours
    u.uFurA.value.set(look.fur);
    u.uFurB.value.set(look.fur2);
    u.uSkin.value.set(look.skin);
    const root = new THREE.Color(look.fur).getHSL({});
    u.uRoot.value.setHSL(root.h, 0.35, root.l > 0.85 ? 0.62 : 0.5);
    u.uPattern.value = Math.max(0, PATTERNS.indexOf(look.pattern));
    this.skin.color.set(look.skin);
    this.lidMat.color.set(look.skin).multiplyScalar(0.8);
    if (look.muzzle) this.pale.value.set(look.muzzle); else this.pale.value.set(look.skin).lerp(new THREE.Color('#ffffff'), 0.74);
    const tone = new THREE.Color(look.skin).getHSL({}).l, paint = new THREE.Color(look.paintc);
    if (!look.muzzle && tone > 0.86) this.pale.value.set(look.skin).multiplyScalar(0.8);
    this.nose.color.set(look.skin); if (tone < 0.22) this.nose.color.lerp(new THREE.Color('#ffffff'), 0.2); else this.nose.color.multiplyScalar(tone > 0.86 ? 0.4 : 0.72);
    if (look.paint === 'half') this.nose.color.lerp(paint, 0.5);
    for (const e of this.eyes) { e.lid.material.color.copy(this.lidMat.color); if (look.paint === 'mask' || (look.paint === 'half' && e.k > 0)) e.lid.material.color.copy(paint).multiplyScalar(0.8); }
    if (look.hornc) this.horn.color.set(look.hornc); else this.horn.color.set(look.skin).multiplyScalar(0.55);
    this.paint.value = Math.max(0, PAINTS.indexOf(look.paint)); this.paintC.value.set(look.paintc);
    this.setMood(look.mood, look.mouth, look.eye);
    const TH = { puffer: 0.12, raincoat: 0.085, vest: 0.11, hoodie: 0.09, shirt: 0.075, varsity: 0.08, tee: 0.07 }, topId = look.top && look.top[0];
    this.fit = { hood: topId === 'hoodie' || topId === 'raincoat' ? 0.14 : 0, out: topId ? TH[topId] + 0.008 : 0.045 + 0.02 * u.uLength.value / 0.085, belly: Math.round(this.belly * 20) / 20 };
    for (const s of SLOTS) this.wear(s, look[s]);
    // What his arms have to stay out of
    const top = this.worn.top, hatId = this.worn.hat && this.worn.hat.id, backId = this.worn.back && this.worn.back.id;
    Object.assign(this.poser.size, { belly: this.belly, neck: { scarf: 0.1, bow: 0.05, bell: 0.09, medal: 0.03, drop: 0.04 }[this.worn.neck && this.worn.neck.id] || 0, cloth: top ? { puffer: 0.12, raincoat: 0.085, vest: 0.09, hoodie: 0.08 }[top.id] || 0.06 : 0.02, hat: [...(WIDE[hatId] || []), ...(WIDE[look.horns] || []).map(([c, z]) => [c, z.map((v) => v * Math.max(1, hs * 0.92))])], back: WIDE[backId] || null });
    this.pose = look.move;
    if (this.worn.eyes) { const n = Math.max(0, k('nose', 0.55, 1.6) - 1); this.worn.eyes.objects[0].position.set(0, n * 0.05, n * 0.07 + (this.worn.eyes.id === 'patch' ? 0 : 0.012)); }
    this.horns.scale.x = (hatOn === 'phones' && look.horns === 'ram' ? 1.2 : 1);
    this.sign(look.caption);
    this.shirtText(look.text);
  }

  // His name, a number, anything: on the front and back of his top
  shirtText(text) {
    const t = this.worn.top; if (!t) return;
    const u = t.mesh.material.userData.u, ink = '#' + u.uB.value.getHexString();
    u.uHas.value = text ? (ITEMS.top[t.id].open ? 2 : 1) : 0;
    if (text && (u.uPrint.value === 1 || u.uPrint.value === 3)) u.uPrint.value = 0;
    if (!text) return;
    if (!this.print) { const c = document.createElement('canvas'); c.width = 768; c.height = 274; this.print = new THREE.CanvasTexture(c); this.print.colorSpace = THREE.SRGBColorSpace; this.print.anisotropy = 4; this.print.generateMipmaps = false; this.print.minFilter = THREE.LinearFilter; }
    u.uText.value = this.print;
    const c = this.print.image, x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.font = '400 230px "Lilita One", "Familjen Grotesk Variable", sans-serif';
    const w = x.measureText(text.toUpperCase()).width, k = Math.min(1, 720 / w); x.font = `400 ${230 * k}px "Lilita One", "Familjen Grotesk Variable", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    if (['puffer', 'raincoat', 'vest', 'shirt'].includes(t.id)) { const pw = Math.min(764, w * k + 70); x.fillStyle = '#' + u.uA.value.getHexString(); x.beginPath(); x.roundRect(384 - pw / 2, 146 - 125 * k, pw, 250 * k, 40 * k); x.fill(); }
    x.lineWidth = 26 * k; x.strokeStyle = '#' + u.uA.value.getHexString(); x.strokeText(text.toUpperCase(), 384, 146); x.fillStyle = ink; x.fillText(text.toUpperCase(), 384, 146);
    this.print.needsUpdate = true;
  }

  // The words on the sign he holds
  sign(text) {
    const p = this.worn.hold;
    if (!p || p.id !== 'sign') return;
    const face = p.objects[0].getObjectByName('text'), { canvas, texture, colour } = face.userData, x = canvas.getContext('2d'), words = (text || (this.hint ? 'your words here' : '')).trim();
    if (face.userData.said === words) return;
    face.userData.said = words;
    x.fillStyle = colour; x.fillRect(0, 0, 1024, 640);
    const dark = new THREE.Color(colour).getHSL({}).l < 0.45;
    x.fillStyle = dark ? '#fff' : INK; x.textAlign = 'center'; x.textBaseline = 'middle';
    let size = 200, lines;
    for (; size > 40; size -= 8) { x.font = `700 ${size}px "Familjen Grotesk Variable", sans-serif`; lines = wrap(x, words, 900); if (lines.length * size * 0.98 < 540 && lines.every((l) => x.measureText(l).width < 910)) break; }
    lines.forEach((l, i) => x.fillText(l, 512, 326 + (i - (lines.length - 1) / 2) * size * 0.98));
    texture.needsUpdate = true;
  }

  // The inside of a closed hand, in his own space before he turns
  grip(s) { const P = this.poser, i = s === 'L' ? 0 : 1, k = i ? -1 : 1, z = P.size.paw; return new THREE.Vector3(0, -0.08 * z, 0.02 * z).applyQuaternion(P.turnQ[i]).add(P.palm[i]).add(new THREE.Vector3(0, 0, 0).multiplyScalar(k)); }

  // ---- every frame
  update(t, dt, beat) {
    const extra = EXTRA[this.act], move = extra || MOVES[this.pose] || MOVES.chill, p = move.f(beat, t), hold = this.worn.hold, how = hold && ITEMS.hold[hold.id].pose;
    if (how && !extra) HOLDS[how](p, this.poser.reachOut());
    this.poser.set(p, 1 - Math.exp(-dt * (extra ? 14 : 16)));
    GRIP.value.set(this.poser.curl[0], this.poser.curl[1]);
    if (hold) {
      const wd = this.rig.scale.x, pw = this.poser.size.paw;
      if (hold.bone === 'hands' || hold.bone === 'float') hold.objects[0].scale.set(1 / wd, 1, 1 / wd); else if (hold.bone !== 'hips') hold.objects[0].scale.setScalar(Math.pow(pw, -0.6));
      const o = hold.objects[0], P = this.poser, turn = this.bone.root.rotation.y, y = new THREE.Vector3(0, 1, 0);
      if (hold.bone === 'float') { o.position.copy(this.grip('R')).applyAxisAngle(y, turn); o.rotation.set(0, turn, Math.sin(t * 1.1) * 0.04); }
      if (hold.bone === 'hands') {
        const sign = hold.id === 'sign', a = sign ? this.grip('L') : P.palm[0].clone(), b = sign ? this.grip('R') : P.palm[1].clone(), off = new THREE.Vector3(0, sign ? 0.07 : 0, 0);
        o.position.copy(a).add(b).multiplyScalar(0.5).add(off).applyAxisAngle(y, turn);
        o.rotation.set(sign ? -0.06 : 0, turn, Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z)), 'YXZ');
        const k = 1 + Math.max(0, 1 - (beat % 1) * 3) * 0.16;
        if (hold.id === 'boombox') o.traverse((c) => { if (c.name === 'cone') c.scale.set(k, k, 0.4 * k); });
      }
    }
    const hat = this.worn.hat; if (hat && hat.id === 'propeller') { const b = hat.objects[0].getObjectByName('spin'); b.rotation.z = beat * 7; }
    const back = this.worn.back; if (back && back.id === 'wings') for (const c of back.objects[0].children) c.rotation.y = (c.name === 'wingL' ? 1 : -1) * (0.35 + Math.sin(beat * Math.PI) * 0.22);
    // Eyes: lids for the mood, a blink now and then, pupils that look at whoever watches
    const blink = Math.max(0, 1 - Math.abs(((t + 0.7) % 3.7) - 0.1) * 11), lid = { happy: -0.95, sleepy: -0.3, side: -0.55, wow: -1.7, angry: -0.62, love: -1.7, dizzy: -1.7 }[this.mood], low = { happy: 1.35, love: 1.3 }[this.mood] || 1.6;
    for (const e of this.eyes) {
      const shut = this.act === 'braced' ? 1 : blink;
      e.lid.rotation.set(lid + (0.12 - lid) * shut, 0, this.mood === 'angry' ? e.k * 0.42 : this.mood === 'sleepy' ? -e.k * 0.1 : 0, 'ZYX');
      e.lash.visible = e.lid.rotation.x > -1.25;
      e.low.rotation.set(Math.PI + low - (low - 0.1) * shut * 0.8, 0, 0);
      const gx = (this.gaze ? this.gaze.x : 0) * 0.42, gy = (this.gaze ? this.gaze.y : 0) * 0.3;
      const side = this.mood === 'side' ? 0.55 : 0;
      if (this.mood === 'dizzy') e.ball.rotation.set(0, -Math.PI / 2, 0); else e.ball.rotation.set(0, -Math.PI / 2 + gx + side, 0);
      e.ball.parent.rotation.x = 0; e.ball.rotation.order = 'YXZ'; e.ball.rotation.z = -gy;
    }
    const u = this.fur.uniforms;
    u.uWet.value += ((this.wet || 0) - u.uWet.value) * (1 - Math.exp(-dt * 5));
    u.uTime.value = t;
    // Fur lags behind a little
    const h = this.bone.hips.position, s = u.uSway.value;
    if (this.last) { s.x += ((this.last.x - h.x) * 9 - s.x) * 0.2; s.y += ((this.last.y - h.y) * 6 - s.y) * 0.2; }
    this.last = h.clone();
  }
}
export const second = (item, colour) => (item.c2.toLowerCase() === colour.toLowerCase() ? (colour === '#1b1c22' ? '#ffffff' : '#1b1c22') : item.c2);
export function wrap(x, text, width) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let w of para.split(/\s+/)) {
      // One endless word is cut wherever it has to be
      while (w.length > 1 && x.measureText(w).width > width) { let n = w.length - 1; while (n > 1 && x.measureText(w.slice(0, n)).width > width) n--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, n)); w = w.slice(n); }
      const next = line ? line + ' ' + w : w; if (line && x.measureText(next).width > width) { out.push(line); line = w; } else line = next;
    }
    out.push(line);
  }
  return out;
}
