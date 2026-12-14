// The stage: camera, light, scene, water. It knows nothing about buttons.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SCENES } from './scenes.js';
import { jerrycan } from './wardrobe.js';
import { BPM } from './moves.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);

export class Stage {
  constructor(canvas, { low = false } = {}) {
    this.low = low;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 160);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -2.6, right: 2.6, top: 3.4, bottom: -1.8, near: 0.5, far: 16 });
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 5;
    this.fill = new THREE.HemisphereLight('#fff', '#fff', 1);
    this.rimL = new THREE.DirectionalLight('#fff', 0.8);
    this.rimL.position.set(-3, 3, -4);
    this.scene.add(this.sun, this.fill, this.rimL);
    // One lamp is always there (dark unless a place needs it), so that changing places never has to rebuild materials
    this.lamp = new THREE.PointLight('#ffd36b', 0, 9); this.lamp.position.set(1.42, 3.0, -1.9); this.scene.add(this.lamp);
    canvas.addEventListener('webglcontextrestored', () => { this.scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; });
    // Sky and floor in one: colours only, so there is never an edge
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a, b; void main(){ float k = clamp(normalize(p).y * 2.1 - .01, 0., 1.); gl_FragColor = vec4(mix(b, a, sqrt(k)), 1.);\n#include <colorspace_fragment>\n}' }));
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(38, 64), new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floorU = { uSky: { value: new THREE.Color() }, uTile: { value: 0 }, uB: { value: new THREE.Color() }, uFade: { value: 1 }, uNear: { value: 5 }, uFar: { value: 17 } };
    this.floor.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.floorU); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; uniform vec3 uSky, uB; uniform float uTile, uFade, uNear, uFar;').replace('#include <color_fragment>', 'if (uTile > .5) { vec2 q = floor(vP / .62); diffuseColor.rgb = mix(diffuseColor.rgb, uB, mod(q.x + q.y, 2.)); }').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, uSky, smoothstep(uNear, uFar, length(vP)) * uFade);\n#include <opaque_fragment>'); };
    this.scene.add(this.sky, this.floor);
    this.view = { yaw: 0, pitch: 0.07, dist: 1, ty: 0, tp: 0.07, td: 1 };
    this.state = { beat: 0, pumping: false };
    this.built = {};
    this.time = 0;
    this.margin = { left: 0, right: 0, top: 0, bottom: 0 };
    this.waterworks();
  }

  setScene(id, colour, top = colour) {
    const S = SCENES[id] || SCENES.well;
    if (this.current) this.current.group.visible = false;
    if (!this.built[id]) { const group = new THREE.Group(), tick = S.build(group); this.scene.add(group); this.built[id] = { group, tick }; }
    this.current = this.built[id];
    this.current.group.visible = true;
    const sky = S.plain ? [top, colour] : S.sky, u = this.floorU;
    this.sky.material.uniforms.a.value.set(sky[0]);
    this.sky.material.uniforms.b.value.set(sky[1]);
    u.uSky.value.set(sky[1]);
    this.floor.material.color.set(S.plain ? colour : S.tiles ? S.tiles[0] : S.floor);
    this.floor.material.roughness = S.wet ? 0.3 : 0.95;
    if (this.floor.material.transparent !== !!S.mirror) { this.floor.material.transparent = !!S.mirror; this.floor.material.needsUpdate = true; }
    this.floor.material.opacity = S.mirror || 1;
    u.uTile.value = S.tiles ? 1 : 0; u.uNear.value = S.plain ? 1.6 : 5; u.uFar.value = S.plain ? 7 : 17;
    if (S.tiles) u.uB.value.set(S.tiles[1]);
    this.sun.color.set(S.sun[0]); this.sun.intensity = S.sun[1] * 0.74; this.sun.position.set(...S.sun[2]);
    this.fill.color.set(S.fill[0]); this.fill.groundColor.set(S.fill[1]); this.fill.intensity = S.fill[2] * 0.62;
    this.sceneId = id;
  }

  // ---- the bucket of water that comes with every donation
  waterworks() {
    const w = (this.water = new THREE.Group());
    w.visible = false;
    this.can = jerrycan('#ffc60a');
    this.can.scale.setScalar(1.9);
    this.streamU = { t: { value: 0 }, from: { value: 0 }, to: { value: 0 } };
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.23, 1, 26, 24, true), new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: this.streamU,
      vertexShader: 'uniform float t; varying vec2 vU; varying float vN; void main(){ vU = uv; vec3 p = position; float w = sin(uv.y * 16. + t * 26. + uv.x * 12.) * .012 + sin(uv.x * 37. + t * 19.) * .012; p.xz *= 1. + w * 6.; vec4 m = modelViewMatrix * vec4(p, 1.); vN = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform float t, from, to; varying vec2 vU; varying float vN; void main(){ float y = 1. - vU.y; if (y < from || y > to) discard; float s = sin(vU.x * 44. + sin(vU.y * 9. + t * 21.) * 1.6); float foam = smoothstep(.55, 1., s) * .75 + smoothstep(.35, .0, vN) * .6; float end = smoothstep(1., .9, y); vec3 c = mix(vec3(.05, .52, .92), vec3(.86, .97, 1.), clamp(foam, 0., 1.)); gl_FragColor = vec4(c, .86 * end);\n#include <colorspace_fragment>\n}' }));
    const n = (this.drops = 190);
    this.spray = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#58c4ff', roughness: 0.05, clearcoat: 1, emissive: '#1477c9', emissiveIntensity: 0.25 }), n);
    this.spray.frustumCulled = false;
    this.bits = Array.from({ length: n }, () => ({ p: new THREE.Vector3(0, -5, 0), v: new THREE.Vector3(), s: 0 }));
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 60), new THREE.MeshPhysicalMaterial({ color: '#7fd2ff', roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.62, depthWrite: false }));
    const a = this.puddle.geometry.attributes.position;
    for (let i = 1; i < a.count; i++) { const u = Math.atan2(a.getY(i), a.getX(i)), k = 1 + Math.sin(u * 3 + 1) * 0.09 + Math.sin(u * 5) * 0.06; a.setXY(i, a.getX(i) * k, a.getY(i) * k); }
    this.puddle.rotation.x = -Math.PI / 2;
    this.puddle.position.y = 0.014;
    w.add(this.can, this.stream, this.spray, this.puddle);
    this.scene.add(w);
    this.next = 0;
  }
  toss(x, y, z, vx, vy, vz, s = 1) { const b = this.bits[(this.next = (this.next + 1) % this.drops)]; b.p.set(x, y, z); b.v.set(vx, vy, vz); b.s = s; }

  // Resolves when he is dry again. Calls back on the way: 'soaked', 'shaking'
  pour(yeti, on = () => {}) {
    return new Promise((done) => { this.shower = { t: 0, yeti, on, done, said: new Set() }; this.water.visible = true; this.state.pumping = true; yeti.act = 'look'; });
  }
  pourTick(dt) {
    const s = this.shower;
    if (s) {
      const t = (s.t += dt), y = s.yeti, once = (k, f) => { if (!s.said.has(k)) { s.said.add(k); f(); } };
      const inn = ease(clamp(t / 0.7, 0, 1)), out = ease(clamp((t - 3.5) / 0.6, 0, 1)), tip = ease(clamp((t - 0.75) / 0.45, 0, 1)) * (1 - ease(clamp((t - 3.1) / 0.4, 0, 1)));
      const T = this.tall / 1.3, crown = 2.36 * T, lip = crown + 0.85;
      this.can.position.set(-0.556 - (1 - tip) * 0.05, lip + 0.54 + (1 - inn) * 2 + out * 2.2, 0.03);
      this.can.rotation.set(0, 0, -tip * 2.05 + Math.sin(t * 24) * 0.02 * tip);
      const top = lip, a = clamp((t - 1.02) / 0.22, 0, 1), b = clamp((t - 3.15) / 0.24, 0, 1);
      this.stream.visible = a > 0 && b < 1;
      this.stream.position.set(0.02, (top + crown - 0.12) / 2, 0.03); this.stream.scale.set(1, top - crown + 0.12, 1);
      this.streamU.t.value = t; this.streamU.to.value = a; this.streamU.from.value = b;
      if (t > 0.9) once('brace', () => { y.act = 'braced'; });
      if (t > 1.22) once('wet', () => { y.wet = 1; s.on('soaked'); });
      if (t > 1.2 && t < 3.4) for (let i = 0; i < 5; i++) { const u = Math.random() * 6.3, k = 0.8 + Math.random() * 1.5; this.toss(Math.cos(u) * 0.3, crown - 0.05 + Math.random() * 0.12, Math.sin(u) * 0.3, Math.cos(u) * k, 0.8 + Math.random() * 1.5, Math.sin(u) * k, 0.6 + Math.random()); }
      if (t > 3.75) once('shake', () => { y.act = 'shake'; s.on('shaking'); });
      if (t > 3.8 && t < 5) for (let i = 0; i < 6; i++) { const u = Math.random() * 6.3, h = 0.6 + Math.random() * 1.8, k = 2 + Math.random() * 1.8; this.toss(Math.cos(u) * 0.45, h, Math.sin(u) * 0.45, Math.cos(u) * k, 1 + Math.random() * 1.4, Math.sin(u) * k, 0.5 + Math.random() * 0.8); }
      if (t > 4.1) y.wet = 0;
      if (t > 5.1) { y.act = null; this.shower = null; this.state.pumping = false; s.done(); }
      this.puddleSize = Math.min(1.25, (this.puddleSize || 0) + (t > 1.3 && t < 3.6 ? dt * 0.55 : 0));
    } else if (this.puddleSize > 0) this.puddleSize = Math.max(0, this.puddleSize - dt * 0.11);
    if (!this.water.visible) return;
    this.can.visible = !!s; if (!s) this.stream.visible = false;
    this.puddle.scale.set(this.puddleSize || 0.001, (this.puddleSize || 0.001) * 0.82, 1);
    const m = new THREE.Matrix4(); let alive = 0;
    this.bits.forEach((b, i) => { if (b.s > 0) { b.v.y -= 9.5 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < 0.02) b.s = 0; else alive++; } const st = 1 + Math.min(1.4, Math.abs(b.v.y) * 0.18); m.makeScale(b.s || 0, (b.s || 0) * st, b.s || 0).setPosition(b.p); this.spray.setMatrixAt(i, m); });
    this.spray.instanceMatrix.needsUpdate = true;
    if (!s && !alive && !this.puddleSize) this.water.visible = false;
  }

  // ---- camera
  size(w, h, ratio) { if (this.w === w && this.h === h && this.ratio === ratio) return; this.ratio = ratio; this.w = w; this.h = h; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); }
  frame(w, h, m = this.margin) {
    const c = this.camera, v = this.view, iw = w - m.left - m.right, ih = h - m.top - m.bottom;
    c.aspect = w / h;
    // He should fill the free part of the picture: 2.35 m high, 2.0 m wide
    const tan = Math.tan((c.fov * Math.PI) / 360), tall = this.tall || 1, need = Math.max((2.98 * tall / 2 / tan) * (h / ih), (2.1 / 2 / tan / c.aspect) * (w / iw)), d = need * v.dist + 0.4;
    const y = 1.33 * tall;
    c.position.set(Math.sin(v.yaw) * Math.cos(v.pitch) * d, y + Math.sin(v.pitch) * d, Math.cos(v.yaw) * Math.cos(v.pitch) * d);
    c.lookAt(0, y, 0);
    this.sky.position.copy(c.position);
    c.setViewOffset(w, h, (m.right - m.left) / 2, (m.bottom - m.top) / 2, w, h);
    c.updateProjectionMatrix();
  }
  tick(dt, yeti) {
    const v = this.view, k = 1 - Math.exp(-dt * 9);
    this.time += dt;
    this.state.beat = this.heard ?? (this.time * BPM) / 60;
    v.yaw += (v.ty - v.yaw) * k; v.pitch += (v.tp - v.pitch) * k; v.dist += (v.td - v.dist) * k;
    this.state.lamp = 0; if (this.current) this.current.tick(this.time, this.state); this.lamp.intensity = this.state.lamp;
    this.pourTick(dt);
    if (yeti) this.tall = (this.tall || yeti.stand || 1) + ((yeti.stand || 1) * (this.shower ? 1.3 : 1) - (this.tall || 1)) * k * (this.shower ? 0.6 : 1); if (yeti) yeti.update(this.time, dt, this.state.beat);
  }
  draw() { this.frame(this.w, this.h); this.renderer.render(this.scene, this.camera); }

  // While a clip is made the stage has the size of the clip
  film(w, h, m) { this.clip = { w, h, m, ratio: this.renderer.getPixelRatio() }; this.renderer.setPixelRatio(1); this.renderer.setSize(w, h, false); }
  drawFilm() { const c = this.clip; this.frame(c.w, c.h, c.m); this.renderer.render(this.scene, this.camera); }
  unfilm() { this.renderer.setPixelRatio(this.clip.ratio); this.clip = null; this.renderer.setSize(this.w, this.h, false); }

  // One picture of another size, for downloads. Leaves the stage as it was.
  shoot(w, h, use, margin = { left: 0, right: 0, top: 0, bottom: 0 }) {
    const r = this.renderer, ratio = r.getPixelRatio();
    r.setPixelRatio(1); r.setSize(w, h, false);
    this.frame(w, h, margin);
    r.render(this.scene, this.camera);
    use(r.domElement);
    r.setPixelRatio(ratio); r.setSize(this.w, this.h, false);
  }
}
