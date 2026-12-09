// Small tools every place is built with
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
export const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
export const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
export const box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
export const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 24) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), cone = (r, h, n = 24) => new THREE.ConeGeometry(r, h, n), ring = (r, k, n = 36, arc = 6.2832) => new THREE.TorusGeometry(r, k, 10, n, arc);
export const plain = (color) => new THREE.MeshBasicMaterial({ color });
export const group = (g, x = 0, y = 0, z = 0, turn = 0, size = 1) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(size); g.add(o); return o; };
export const rope = (points, r = 0.012, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, 6);
export function words(text, color, w, h, font = 700) { return new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(512, Math.round((512 * h) / w), (x, W, H) => { x.font = `${font} ${H * 0.72}px "Lilita One", "Familjen Grotesk Variable", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = color; x.shadowBlur = H * 0.16; x.fillStyle = color; x.fillText(text, W / 2, H * 0.54); x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText(text, W / 2, H * 0.54); }) }); }
export const glow = (color, k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, k: { value: k } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float k; void main(){ float d = max(0., 1. - length(v - .5) * 2.); gl_FragColor = vec4(c, d * d * k); }' });

// A line of hills all the way round, so there is something behind him wherever you look from
export function ridge(g, R, color, seed, base, high, rough = 0) {
  const n = 240, r = rng(seed), f = Array.from({ length: 5 }, (_, i) => [2 + i * 3 + Math.floor(r() * 3), r() * 6.3, 1 / (1 + i * 0.8)]), p = [], ix = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; let y = 0; for (const [k, o, w] of f) y += Math.sin(a * k + o) * w; y = base + high * (0.5 + y * 0.22) + (r() - 0.5) * rough; if (i === n) y = p[4]; p.push(Math.sin(a) * R, -2, -Math.cos(a) * R, Math.sin(a) * R, y, -Math.cos(a) * R); if (i < n) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  return put(g, geo, new THREE.MeshBasicMaterial({ color, side: 2 }), 0, 0, 0);
}
export const puffs = (g, list, m) => { for (const [x, y, z, s] of list) for (const [dx, dy, r] of [[-1, 0, 0.55], [-0.35, 0.28, 0.8], [0.45, 0.16, 0.7], [1.1, -0.02, 0.45]]) put(g, ball(r * s, 20), m, x + dx * s, y + dy * s, z).scale.set(1.15, 0.72, 0.5); };
// Paint on the ground: a clear sheet that still takes his shadow
export function ground(g, w, d, x, z, draw, y = 0.004, size = 1024) { const o = put(g, new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex(size, Math.round((size * d) / w), draw), transparent: true, depthWrite: false, roughness: 0.95 }), x, y, z, -Math.PI / 2); o.receiveShadow = true; o.renderOrder = 1; return o; }
// Colours that change along a shape
export const tint = (geo, f) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) k.set(f(p.getX(i), p.getY(i), p.getZ(i), i)).toArray(c, i * 3); geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
export const many = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: 2 });

// Hundreds of small plain parts become two big ones, their colours kept point by point
export function melt(city, { keep = [], cast = false } = {}) {
  city.updateMatrixWorld(true);
  const piles = { lit: [], near: [], glow: [] }, at = new THREE.Vector3(), gone = [], back = new THREE.Matrix4().copy(city.matrixWorld).invert(), m4 = new THREE.Matrix4();
  city.traverse((o) => {
    if (!o.isMesh || keep.includes(o) || Array.isArray(o.material) || o.material.map || o.material.transparent || o.material.isShaderMaterial) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(m4.multiplyMatrices(back, o.matrixWorld)), n = g.attributes.position.count, c = new Float32Array(n * 3);
    const own = o.material.vertexColors && g.attributes.color;
    if (own) c.set(own.array); else for (let i = 0; i < n; i++) o.material.color.toArray(c, i * 3);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); piles[o.material.isMeshBasicMaterial ? 'glow' : cast && o.getWorldPosition(at).z > -4 ? 'near' : 'lit'].push(g); gone.push(o);
  });
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); }
  for (const k of ['lit', 'near']) if (piles[k].length) { const lit = new THREE.Mesh(mergeGeometries(piles[k]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: 2 })); lit.receiveShadow = true; lit.castShadow = k === 'near'; // only what stands close to him throws a shadow
    city.add(lit); }
  if (piles.glow.length) city.add(new THREE.Mesh(mergeGeometries(piles.glow), new THREE.MeshBasicMaterial({ vertexColors: true, side: 2 })));
  return city;
}
