// The yeti's skeleton at rest. Shared by the bake tool and the app. Metres, y up, he looks along +z, his left is +x.
const SCULPT = [
  // name, parent, position in the world
  ['root', null, [0, 0, 0]],
  ['hips', 'root', [0, 0.6, 0]],
  ['chest', 'hips', [0, 0.98, 0]],
  ['head', 'chest', [0, 1.3, 0]],
  ['tuft', 'head', [0, 1.93, 0]],
  ['armL', 'chest', [0.37, 1.13, 0]],
  ['foreL', 'armL', [0.62, 0.88, 0]],
  ['handL', 'foreL', [0.77, 0.62, 0.03]],
  ['armR', 'chest', [-0.37, 1.13, 0]],
  ['foreR', 'armR', [-0.62, 0.88, 0]],
  ['handR', 'foreR', [-0.77, 0.62, 0.03]],
  ['legL', 'hips', [0.2, 0.52, 0]],
  ['shinL', 'legL', [0.215, 0.31, 0.015]],
  ['footL', 'shinL', [0.22, 0.1, 0]],
  ['legR', 'hips', [-0.2, 0.52, 0]],
  ['shinR', 'legR', [-0.215, 0.31, 0.015]],
  ['footR', 'shinR', [-0.22, 0.1, 0]]
];
const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// He is sculpted short and then stretched: long legs, a longer back, longer arms. Everything he wears stretches with him.
export const LEG = 0.34, BACK = 0.14, UP = LEG + BACK;
export const bodyY = (y) => y + LEG * s(0.13, 0.6, y) + BACK * s(0.62, 1.16, y);
export const armY = (y) => y + UP - 0.2 * s(1.12, 0.64, y);
export const INDEX = Object.fromEntries(SCULPT.map((b, i) => [b[0], i]));
// Where things were sculpted vs where the bones really are
export const FORM = Object.fromEntries(SCULPT.map((b) => [b[0], b[2]]));
export const BONES = SCULPT.map(([n, up, p]) => [n, up, [p[0], (/^(arm|fore|hand)/.test(n) ? armY : bodyY)(p[1]), p[2]]]);
export const REST = Object.fromEntries(BONES.map((b) => [b[0], b[2]]));
