// Draws every little picture on the panel once. Run with `npm run thumbs`.
import * as THREE from 'three'; import '@fontsource-variable/familjen-grotesk'; import '@fontsource/lilita-one';
import bin from '../src/assets/yeti.bin?url'; import { loadModels } from '../src/body.js'; import { Yeti } from '../src/yeti.js'; import { Stage } from '../src/stage.js';
import { ITEMS, SLOTS, PRINTS } from '../src/wardrobe.js'; import { PATTERNS, HAIRS } from '../src/fur.js'; import { MOVES } from '../src/moves.js'; import { SCENE_IDS, MOOD_IDS, MOUTH_IDS, HORN_IDS, PAINT_IDS } from '../src/lists.js'; import { START, LOOKS, clean } from '../src/look.js';
const N = 176, s = new Stage(document.getElementById('c')), y = new Yeti(await loadModels(bin), { layers: 30 }), r = s.renderer;
s.scene.add(y.group); s.setScene('plain', '#ffffff'); r.setClearColor(0, 0);
const shots = []; await document.fonts.load('400 40px "Lilita One"');
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);
const run = (l, t = 1.4, act = null) => { y.act = act; y.apply(clean({ ...START, ...l })); y.gaze = null; for (let i = 0; i < 40; i++) y.update(t, 1 / 20, (t * 92) / 60); };
function shoot(name, at, size, yaw = 0.25, pitch = 0.08, w = N, h = N) {
  r.setPixelRatio(1); r.setSize(w * 2, h * 2, false); cam.aspect = w / h; const d = size / 2 / Math.tan(Math.PI / 15); cam.position.set(at[0] + Math.sin(yaw) * d, at[1] + Math.sin(pitch) * d, at[2] + Math.cos(yaw) * d); cam.lookAt(...at); cam.updateProjectionMatrix();
  r.render(s.scene, cam); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, w, h); shots.push([name, c]);
}
const bare = (on) => { s.sky.visible = s.floor.visible = !on; };
bare(true);
// things on their own
const AT = { hat: [[0, 2.4, 0], 1.0], eyes: [[0, 2.1, 0.3], 0.86], neck: [[0, 1.5, 0.2], 0.92], top: [[0, 1.33, 0], 1.75], legs: [[0, 0.68, 0], 1.15], feet: [[0, 0.13, 0.06], 0.86], hold: [[0, 0.95, 0.5], 1.25], paws: [[0.86, 0.86, 0.05], 0.7], back: [[0, 1.4, -0.4], 1.6] };
const body = y.rig.children.slice();
for (const slot of SLOTS) for (const [id, it] of Object.entries(ITEMS[slot])) {
  run({ ...START, [slot]: [id, it.c, it.c2], caption: 'gm' }); if (it.skin) { shoot(slot + '-' + id, [0.86, 0.86, 0.05], 0.62, 0.38, 0.1); continue; } for (const b of body) if (b.isMesh) b.visible = false; const f = y.faceHolder; f.visible = false; y.claws.forEach((c) => { c.visible = false; });
  const p = y.worn[slot]; let [at, size] = AT[slot];
  if (!p.mesh) { y.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p.objects[0]), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()); at = c.toArray(); size = Math.max(z.x, z.y) * 1.16; }
  shoot(slot + '-' + id, at, size, slot === 'eyes' ? 0.3 : slot === 'back' ? 2.75 : 0.38, slot === 'feet' ? 0.4 : slot === 'neck' ? 0.45 : 0.14);
  for (const b of body) b.visible = true; f.visible = true;
}
y.pose = 'chill';
for (const p of PATTERNS) { run({ pattern: p, fur: '#6fb1ff', fur2: '#33343d' }); shoot('pattern-' + p, [0, 1.32, 0], 2.85, 0.6); }
for (const m of MOOD_IDS) { run({ mood: m }); shoot('mood-' + m, [0, 2.04, 0.2], 0.78, 0); }
for (const m of MOUTH_IDS) { run({ mouth: m }); shoot('mouth-' + m, [0, 1.88, 0.3], 0.5, 0); }
for (const [m, k] of Object.entries(MOVES)) { void k; run({ move: m }, { twostep: 1.45, floss: 1.55, robot: 0.4, spin: 0.25 }[m] ?? 0.95); shoot('move-' + m, [0, 1.42, 0], 3.1, 0.15); }
for (const h of HAIRS) { run({ hair: h, fur: '#ff8a5c' }); shoot('hair-' + h, [0, 2.2, 0], 1.25, 0.55); }
for (const h of HORN_IDS) { run({ horns: h, hornc: '#ff5a36' }); shoot('horns-' + h, [0, 2.26, 0], 1.35, 0.35); }
for (const p of PAINT_IDS) { run({ paint: p }); shoot('paint-' + p, [0, 2.0, 0.2], 0.78, 0.2); }
for (const [i] of PRINTS.entries()) { run({ top: ['tee', '#ffffff', '#ff5a36', i] }); shoot('print-' + i, [0, 1.35, 0.1], 0.95, 0); }
bare(false);
for (const id of SCENE_IDS) { s.setScene(id, '#ff5a36'); y.group.visible = false; s.tick(0.5, null); shoot('scene-' + id, [0, 1.0, -0.6], 4.2, 0, 0.12); }
y.group.visible = true;
for (const [i, k] of LOOKS.entries()) { s.setScene(k.look.scene, k.look.bg); for (let j = 0; j < 40; j++) s.tick(0.04, null); run(k.look, [1.45, 0.95, 0.95, 1.55, 0.95, 0.95][i]); shoot('look-' + i, [0, 1.34, 0], 3.0, 0, 0.07, N * 1.5, N * 1.5); }
const cols = 12, size = 176, small = shots.filter(([n]) => !n.startsWith('look')), big = shots.filter(([n]) => n.startsWith('look')), rows = Math.ceil(small.length / cols);
const o = document.createElement('canvas'); o.width = cols * size; o.height = rows * size; const x = o.getContext('2d'), map = {}; small.forEach(([n, c], i) => { map[n] = i; x.drawImage(c, (i % cols) * size, Math.floor(i / cols) * size); });
const o2 = document.createElement('canvas'); o2.width = 264 * 3; o2.height = 264 * 2; const x2 = o2.getContext('2d'); big.forEach(([, c], i) => x2.drawImage(c, (i % 3) * 264, Math.floor(i / 3) * 264));
window.OUT = { map: { cols, rows, map }, sheet: o.toDataURL('image/webp', 0.86), looks: o2.toDataURL('image/webp', 0.86) }; document.body.dataset.ready = 1;
