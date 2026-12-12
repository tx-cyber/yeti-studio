// A back street on a wet night: two small shops, neon, houses fading into the haze and all of it again in the wet ground
import * as THREE from 'three';
import { dropShape } from './wardrobe.js';
import { rng, tex, mat, put, box, words, glow, melt } from './kit.js';


// One house front, painted once: wall, windows with somebody at home in some of them
function front(w, h, wall, seed, haze) {
  const r = rng(seed), S = 96, W = Math.round(w * S), H = Math.round(h * S), cols = Math.max(2, Math.round(w / 0.78)), rows = Math.floor((h - 0.5) / 0.98), cw = W / cols, lit = [];
  const paint = (x, glow) => {
    x.fillStyle = glow ? '#000' : wall; x.fillRect(0, 0, W, H);
    if (!glow) { x.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < H; y += 13) x.fillRect(0, y, W, 2); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(0, 0, W, 16); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = lit[j * cols + i] || (lit[j * cols + i] = { on: r() < 0.5, c: ['#ffcf6b', '#ffb65c', '#ff8fb0', '#8fd8ff', '#ffe3a1'][Math.floor(r() * 5)], k: Math.floor(r() * 6), s: r() }), ww = cw * 0.52, wh = S * 0.62, X = i * cw + (cw - ww) / 2, Y = 34 + j * S * 0.98;
      if (!glow) { x.fillStyle = 'rgba(12,5,38,.55)'; x.fillRect(X - 5, Y - 5, ww + 10, wh + 10); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(X - 9, Y + wh + 5, ww + 18, 6); }
      if (o.on) { const g = x.createLinearGradient(0, Y, 0, Y + wh); g.addColorStop(0, o.c); g.addColorStop(1, '#d9663f'); x.fillStyle = g; x.globalAlpha = glow ? 0.95 * haze : 1; } else { x.fillStyle = glow ? '#000' : 'rgba(46,34,104,1)'; x.globalAlpha = 1; }
      x.fillRect(X, Y, ww, wh); x.globalAlpha = 1;
      x.fillStyle = 'rgba(22,10,50,.82)';
      if (o.on && o.k === 0) { x.fillRect(X, Y, ww * 0.3, wh); x.fillRect(X + ww * 0.72, Y, ww * 0.28, wh); } // curtains
      if (o.on && o.k === 1) { for (let q = 0; q < 6; q++) x.fillRect(X, Y + q * 8, ww, 3); } // blinds
      if (o.on && o.k === 2) { const cx = X + ww * 0.62, cy = Y + wh; x.beginPath(); x.ellipse(cx, cy - 9, 10, 11, 0, 0, 7); x.arc(cx - 2, cy - 24, 7, 0, 7); x.fill(); x.beginPath(); x.moveTo(cx - 9, cy - 26); x.lineTo(cx - 7, cy - 36); x.lineTo(cx - 2, cy - 29); x.lineTo(cx + 3, cy - 36); x.lineTo(cx + 5, cy - 26); x.fill(); } // a cat
      if (o.on && o.k === 3) { x.fillRect(X + ww * 0.3, Y + wh - 12, 15, 12); for (const a of [-0.6, 0, 0.6]) { x.beginPath(); x.ellipse(X + ww * 0.3 + 7 + a * 11, Y + wh - 21, 4, 11, a, 0, 7); x.fill(); } } // a plant
      x.fillRect(X + ww / 2 - 1.5, Y, 3, wh); x.fillRect(X, Y + wh * 0.42, ww, 3);
    }
  };
  return { map: tex(W, H, (x) => paint(x, false)), emissiveMap: tex(W, H, (x) => paint(x, true)) };
}
function house(g, x, z, w, h, wall, seed, haze = 1) {
  const f = new THREE.MeshStandardMaterial({ ...front(w, h, wall, seed, haze), emissive: '#ffffff', emissiveIntensity: 0.95, roughness: 0.9 }), side = mat(wall, { roughness: 1 });
  put(g, box(w, h, 1.6), [side, side, side, side, f, side], x, h / 2, z);
  put(g, box(w + 0.16, 0.14, 1.75), side, x, h + 0.02, z);
  return side;
}
function neon(g, points, r, color, closed) { return put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), 90, r, 8, closed), new THREE.MeshBasicMaterial({ color }), 0, 0, 0); }
function awning(g, x, y, z, w, a, b) { const n = Math.round(w / 0.24); for (let i = 0; i < n; i++) { const m = mat(i % 2 ? a : b, { roughness: 0.5, side: 2 }); put(g, box(w / n, 0.03, 0.72), m, x - w / 2 + (i + 0.5) * (w / n), y, z + 0.3, 0.42); put(g, new THREE.CylinderGeometry(w / n / 2, w / n / 2, 0.03, 16, 1, false, -Math.PI / 2, Math.PI), m, x - w / 2 + (i + 0.5) * (w / n), y - 0.145, z + 0.635, Math.PI / 2, 0, 0); } }

export function buildCity(g) {
  const city = new THREE.Group(), blink = [];
  g.add(city);
  // Far to near: the further away, the more of the pink haze
  for (const [x, z, w, h, c, s, k] of [[-9.2, -18, 3.4, 6.2, '#8d5299', 3, 0.35], [-5.2, -19, 3.2, 7.4, '#874e97', 9, 0.35], [-1.9, -20, 2.4, 4.6, '#93569b', 12, 0.35], [2.1, -20, 2.6, 5.4, '#8d5299', 15, 0.35], [5.4, -19, 3.2, 6.8, '#874e97', 21, 0.35], [9.2, -18, 3.6, 5.8, '#8d5299', 33, 0.35], [13, -18, 3.4, 7, '#874e97', 36, 0.35], [-13.6, -18, 3.4, 6.8, '#874e97', 37, 0.35],
    [-7.4, -11, 3, 5.6, '#5c3884', 5, 0.7], [-3.9, -11.4, 2.7, 4.5, '#543383', 14, 0.7], [3.9, -11.4, 2.7, 4.9, '#5c3884', 17, 0.7], [7.4, -11, 3.1, 4.4, '#543383', 25, 0.7], [11, -11, 3, 5.8, '#5c3884', 26, 0.7], [-11.2, -11, 3, 4.8, '#543383', 27, 0.7]]) house(city, x, z, w, h, c, s, k);
  const a = house(city, -3.35, -5.6, 3.3, 4.7, '#46306f', 41), b = house(city, 3.45, -5.7, 3.5, 5.3, '#3c2a69', 57); house(city, -7.2, -5.8, 3.4, 5.6, '#402c6c', 63); house(city, 7.5, -5.8, 3.6, 4.6, '#46306f', 71);
  // The moon behind thin clouds
  put(city, new THREE.CircleGeometry(1.0, 48), new THREE.MeshBasicMaterial({ color: '#ffe9c4' }), 0.35, 7.7, -26); put(city, new THREE.PlaneGeometry(7.5, 7.5), glow('#ffb7a8', 0.55), 0.35, 7.7, -25.9);
  const cloud = new THREE.MeshBasicMaterial({ color: '#6a3a86', transparent: true, opacity: 0.8 }); for (const [x, y, w] of [[-1.3, 7.2, 2.4], [2.2, 8.05, 2.0], [-6, 8.5, 3.2], [6.6, 9, 3.4]]) { const c = put(city, new THREE.SphereGeometry(1, 24, 14), cloud, x, y, -25.5); c.scale.set(w, 0.24, 0.1); }
  // On the roofs
  put(city, new THREE.CylinderGeometry(0.42, 0.42, 0.7, 20), mat('#6b4760'), 4.1, 6.05, -5.8); put(city, new THREE.ConeGeometry(0.5, 0.34, 20), mat('#8d5a6e'), 4.1, 6.56, -5.8); for (const [x, z] of [[3.85, -5.55], [4.35, -5.55], [4.1, -6.05]]) put(city, box(0.05, 0.5, 0.05), a, x, 5.5, z);
  put(city, box(0.04, 1.1, 0.04), b, -4.2, 5.2, -5.5); for (const y of [5.35, 5.55, 5.72]) put(city, box(0.6 - (y - 5.3) * 0.5, 0.03, 0.03), b, -4.2, y, -5.5);

  // Left: a noodle bar
  const warm = new THREE.MeshBasicMaterial({ map: tex(512, 256, (x, W, H) => { const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#ffe2a0'); q.addColorStop(1, '#ff9448'); x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = '#7a2f33'; x.fillRect(0, H * 0.72, W, H * 0.28); x.fillStyle = '#4a1b34'; for (const [cx, k] of [[96, 1], [236, 0.86], [396, 1.06]]) { x.beginPath(); x.arc(cx, H * 0.42, 27 * k, 0, 7); x.fill(); x.beginPath(); x.roundRect(cx - 40 * k, H * 0.52, 80 * k, 70, 24); x.fill(); } x.fillStyle = '#fff3d4'; for (const cx of [166, 318]) { x.beginPath(); x.arc(cx, H * 0.7, 22, 0, Math.PI); x.fill(); } x.strokeStyle = 'rgba(74,27,52,.8)'; x.lineWidth = 9; for (const cx of [2, 170, 341, 510]) { x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx, H); x.stroke(); } }) });
  put(city, box(3.0, 1.95, 0.24), mat('#6a2540'), -3.35, 0.98, -4.78); put(city, new THREE.PlaneGeometry(1.75, 0.95), warm, -3.75, 1.12, -4.65); put(city, box(1.95, 0.09, 0.36), mat('#a3483f'), -3.75, 0.6, -4.58);
  put(city, new THREE.PlaneGeometry(0.62, 1.55), new THREE.MeshBasicMaterial({ color: '#ffad5e' }), -2.36, 0.82, -4.65); put(city, box(0.05, 1.55, 0.03), mat('#6a2540'), -2.36, 0.82, -4.63);
  awning(city, -3.35, 1.98, -4.7, 3.1, '#ff5a36', '#fff1d8');
  for (const [x, h] of [[-4.6, 1.52], [-2.86, 1.5], [-1.98, 1.54]]) { const l = put(city, new THREE.SphereGeometry(0.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#ff5b45' }), x, h, -4.0); l.scale.y = 1.2; put(city, new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), mat('#2a1230'), x, h + 0.18, -4.0); put(city, new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), mat('#2a1230'), x, h - 0.18, -4.0); put(city, new THREE.PlaneGeometry(1.1, 1.1), glow('#ff6a3c', 0.5), x, h, -3.98); blink.push([l, x]); }
  const noodle = words('NOODLES', '#ff5fa0', 2.1, 0.52); put(city, new THREE.PlaneGeometry(2.1, 0.52), noodle, -3.35, 2.52, -4.72);
  // Right: a launderette
  put(city, box(3.2, 1.95, 0.24), mat('#1f5a78'), 3.45, 0.98, -4.86);
  put(city, new THREE.PlaneGeometry(2.05, 1.1), new THREE.MeshBasicMaterial({ map: tex(512, 276, (x, W, H) => { const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#d5fbff'); q.addColorStop(1, '#6fd3ee'); x.fillStyle = q; x.fillRect(0, 0, W, H); for (let i = 0; i < 4; i++) { const cx = 68 + i * 126; x.fillStyle = '#f4fdff'; x.beginPath(); x.roundRect(cx - 54, 86, 108, 178, 12); x.fill(); x.fillStyle = '#2b7fa3'; x.beginPath(); x.arc(cx, 182, 40, 0, 7); x.fill(); x.fillStyle = ['#ff7ab0', '#ffc94a', '#9be36b', '#b78cff'][i]; x.beginPath(); x.arc(cx, 190, 29, 0.25, 3.3); x.fill(); x.fillStyle = '#ff5a36'; x.beginPath(); x.arc(cx - 32, 106, 6, 0, 7); x.fill(); x.fillStyle = '#2b7fa3'; x.fillRect(cx + 4, 101, 36, 9); } }) }), 3.1, 1.02, -4.73);
  put(city, new THREE.PlaneGeometry(0.64, 1.55), new THREE.MeshBasicMaterial({ color: '#a6ecfb' }), 4.62, 0.82, -4.73); put(city, box(0.05, 1.55, 0.03), mat('#1f5a78'), 4.62, 0.82, -4.71);
  awning(city, 3.45, 1.98, -4.78, 3.3, '#1da7cf', '#f1fbff');
  put(city, new THREE.PlaneGeometry(1.9, 0.54), words('WASH 24H', '#6feaff', 1.9, 0.54), 3.75, 2.55, -4.8);
  const drop = dropShape(0.27).getPoints(40).map((p) => new THREE.Vector3(p.x + 2.2, p.y + 2.72, -4.62)); drop.pop(); neon(city, drop, 0.028, '#7ef2ff', true); put(city, new THREE.PlaneGeometry(1.7, 1.7), glow('#35c8ff', 0.55), 2.2, 2.72, -4.6);
  put(city, new THREE.PlaneGeometry(4.2, 2.4), glow('#ff4f93', 0.32), -3.35, 2.5, -4.6); put(city, new THREE.PlaneGeometry(3.4, 2.6), glow('#ffb04a', 0.3), -3.6, 1.05, -4.5); put(city, new THREE.PlaneGeometry(3.8, 2.6), glow('#53d6ff', 0.3), 3.3, 1.05, -4.55);
  // Between the shops the street goes on, with its lamps
  for (const [z, k] of [[-8, 1], [-12, 0.8], [-16.5, 0.66]]) for (const s of [-1, 1]) { const x = s * 1.32; put(city, box(0.05, 2.7, 0.05), mat('#24153f'), x, 1.35, z); put(city, new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffe2a2' }), x - s * 0.16, 2.72, z); put(city, new THREE.PlaneGeometry(1.7, 1.7), glow('#ffc25e', 0.6 * k), x - s * 0.16, 2.72, z + 0.05); }
  // A wire of small lights across the street
  const wire = new THREE.CatmullRomCurve3([[-1.9, 3.35, -4.6], [-0.7, 2.98, -4.3], [0.6, 2.95, -4.3], [1.8, 3.4, -4.6]].map((p) => new THREE.Vector3(...p))); put(city, new THREE.TubeGeometry(wire, 40, 0.008, 5), mat('#1a0f30'), 0, 0, 0); for (let i = 1; i < 10; i++) { const p = wire.getPoint(i / 10); put(city, new THREE.SphereGeometry(0.05, 12, 9), new THREE.MeshBasicMaterial({ color: ['#ffd36b', '#ff7ab0', '#7ef2ff'][i % 3] }), p.x, p.y - 0.06, p.z); }
  // Kerb, hydrant and the umbrella that gave up
  put(city, box(6.2, 0.1, 0.9), mat('#4a3a78'), -4.8, 0.05, -4.2); put(city, box(6.2, 0.1, 0.9), mat('#4a3a78'), 4.9, 0.05, -4.3);
  const hy = mat('#ff5a36', { roughness: 0.4 }); put(city, new THREE.CylinderGeometry(0.13, 0.15, 0.46, 18), hy, -1.95, 0.24, -2.5); put(city, new THREE.SphereGeometry(0.135, 18, 12, 0, 6.3, 0, 1.6), hy, -1.95, 0.46, -2.5); for (const s of [-1, 1]) put(city, new THREE.CylinderGeometry(0.055, 0.055, 0.1, 12), hy, -1.95 + s * 0.16, 0.33, -2.5, 0, 0, Math.PI / 2); put(city, new THREE.CylinderGeometry(0.19, 0.19, 0.05, 18), hy, -1.95, 0.03, -2.5);
  const um = new THREE.Group(); um.position.set(1.85, 0.42, -1.75); um.rotation.set(0.35, 0.3, 1.95); city.add(um); for (let i = 0; i < 8; i++) put(um, new THREE.ConeGeometry(0.58, 0.3, 2, 1, true, (i / 8) * 6.2832, 6.2832 / 8), mat(i % 2 ? '#8b5cf6' : '#ffc60a', { side: 2, roughness: 0.4 }), 0, 0, 0, Math.PI); put(um, new THREE.CylinderGeometry(0.014, 0.014, 0.95, 8), mat('#d9dbe3', { metalness: 0.6, roughness: 0.3 }), 0, 0.3, 0); put(um, new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI), mat('#1b1c22'), 0.06, 0.78, 0);
  city.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial && o.position.z > -3) o.castShadow = true; });

  // Street lamp beside him, with its cone of light
  const lamp = mat('#1a1130', { roughness: 0.4 }); put(city, new THREE.CylinderGeometry(0.045, 0.07, 3.15, 14), lamp, 1.95, 1.57, -2.4); put(city, new THREE.CylinderGeometry(0.12, 0.15, 0.2, 16), lamp, 1.95, 0.1, -2.4); neonLess(city, lamp); put(city, new THREE.ConeGeometry(0.24, 0.17, 26, 1, true), mat('#1a1130', { side: 2 }), 1.42, 3.12, -2.4); put(city, new THREE.SphereGeometry(0.115, 18, 12), new THREE.MeshBasicMaterial({ color: '#fff0c0' }), 1.42, 3.05, -2.4); put(city, new THREE.PlaneGeometry(1.9, 1.9), glow('#ffd27a', 0.75), 1.42, 3.03, -2.36);
  put(g, new THREE.ConeGeometry(1.15, 3.0, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; varying float e; void main(){ h = uv.y; vec4 m = modelViewMatrix * vec4(position, 1.); e = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float h; varying float e; void main(){ gl_FragColor = vec4(1., .78, .42, h * h * .2 * smoothstep(0., .9, e)); }' }), 1.42, 1.52, -2.4);

  melt(city, { keep: blink.map(([l]) => l) });
  // The wet ground: the whole street once more, upside down, under a dark sheet of road
  const mirror = city.clone(true); mirror.scale.y = -1; mirror.traverse((o) => { o.castShadow = false; }); g.add(mirror);

  // Road markings, wet sheen and the dark patch he stands on
  const paint = new THREE.MeshBasicMaterial({ color: '#d9c9ff', transparent: true, opacity: 0.3, depthWrite: false }); for (let i = -4; i < 5; i++) put(g, new THREE.PlaneGeometry(0.42, 1.25), paint, i * 0.86, 0.006, -1.5, -Math.PI / 2);
  put(g, new THREE.PlaneGeometry(2.7, 2.1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ float d = max(0., 1. - length(v - .5) * 2.); gl_FragColor = vec4(.045, .015, .12, min(.72, d * 1.25)); }' }), 0, 0.009, 0.05, -Math.PI / 2);
  // Rain in three depths, rings where it lands, drips from the awnings
  const layers = [[260, -7, -3, 9, 0.16, 0.34, '#a99cff'], [260, -3, 1.2, 6, 0.24, 0.5, '#cfc6ff'], [70, 1.2, 3, 4, 0.36, 0.36, '#ffffff']].map(([n, z0, z1, wide, len, op, c], q) => { const r = rng(91 + q), p = new Float32Array(n * 6), s = Array.from({ length: n }, () => [(r() - 0.5) * wide * 2, r(), z0 + r() * (z1 - z0), 0.95 + r() * 0.35]), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); l.frustumCulled = false; g.add(l); return { p, s, geo, len }; });
  const N = 46, ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 28), new THREE.MeshBasicMaterial({ color: '#cdbfff', transparent: true, opacity: 0.4, depthWrite: false }), N), r = rng(5), at = Array.from({ length: N }, () => [(r() - 0.5) * 6.5, -3.2 + r() * 5, r(), 0.8 + r() * 0.7]), M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), V = new THREE.Vector3(), Z = new THREE.Vector3(); ring.frustumCulled = false; g.add(ring);
  return (t) => {
    for (const { p, s, geo, len } of layers) { s.forEach(([x, h, z, v], i) => { const y = 5.6 - ((h + t * 1.25 * v) % 1) * 5.6, o = i * 6; p[o] = x + y * 0.07; p[o + 1] = y; p[o + 2] = z; p[o + 3] = x + (y + len) * 0.07; p[o + 4] = y + len; p[o + 5] = z; }); geo.attributes.position.needsUpdate = true; }
    at.forEach(([x, z, h, v], i) => { const k = (h + t * v) % 1, c = Math.floor(h + t * v), s = 0.02 + k * 0.17, fade = k > 0.75 ? (1 - k) * 4 : 1; ring.setMatrixAt(i, M.compose(V.set(x + Math.sin(c * 12.9 + i) * 0.6, 0.012, z + Math.cos(c * 7.3 + i) * 0.5), Q, Z.setScalar(s * fade + 0.0001))); }); ring.instanceMatrix.needsUpdate = true;
    blink.forEach(([l, x]) => { l.rotation.z = Math.sin(t * 1.5 + x) * 0.07; });
    noodle.opacity = Math.sin(t * 0.9) > 0.985 || Math.abs(Math.sin(t * 7.3) * Math.sin(t * 0.53)) > 0.985 ? 0.45 : 1; // one tired tube, never a strobe
  };
}
function neonLess(g, m) { const c = new THREE.CatmullRomCurve3([[1.95, 3.1, -2.4], [1.9, 3.3, -2.4], [1.68, 3.34, -2.4], [1.42, 3.22, -2.4]].map((p) => new THREE.Vector3(...p))); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.035, 8), m)); }
