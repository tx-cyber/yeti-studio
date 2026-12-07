// Fur made of many thin layers over the skin. Each layer keeps only the dots that are still long enough there.
import * as THREE from 'three';
import { BELLY, BULGE, GRIP, CURL, CURL_HEAD } from './wardrobe.js';

const DOTS = 256, CELLS = 40;
// One small tile: red = how long the hair in this spot is, green = how close to the middle of the hair, blue = clump
function dots() {
  const d = new Uint8Array(DOTS * DOTS * 4), px = [], rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(7);
  for (let i = 0; i < CELLS * CELLS; i++) px.push([rnd(), rnd(), 0.45 + rnd() * 0.55, rnd()]);
  for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) {
    const u = (x / DOTS) * CELLS, v = (y / DOTS) * CELLS, cx = Math.floor(u), cy = Math.floor(v);
    let best = 9, h = 0, c = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const a = (cx + i + CELLS) % CELLS, b = (cy + j + CELLS) % CELLS, p = px[b * CELLS + a], r = Math.hypot(cx + i + 0.15 + p[0] * 0.7 - u, cy + j + 0.15 + p[1] * 0.7 - v);
      if (r < best) { best = r; h = p[2]; c = p[3]; }
    }
    const o = (y * DOTS + x) * 4;
    d[o] = h * 255; d[o + 1] = Math.max(0, 1 - best / 0.72) * 255; d[o + 2] = c * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, DOTS, DOTS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const PATTERNS = ['plain', 'dip', 'spots', 'tiger', 'mitts', 'cow', 'belly', 'hoops', 'camo', 'rainbow'];
export const HAIRS = ['tuft', 'short', 'mohawk', 'fringe', 'big'];

const COMMON = /* glsl */ `
  uniform vec3 uFurA, uFurB, uSkin, uRoot;
  uniform float uHair, uMane, uBelly, uLength, uPattern, uWet, uTime, uLayers;
  uniform vec4 uCover;   // hem y, neck y, sleeve end, trouser end y
  uniform vec4 uCover2;  // trouser top y, shoe top y, hat line y, glove start
`;

export function furMaterial(layers) {
  const uniforms = {
    uFurA: { value: new THREE.Color('#ffffff') }, uFurB: { value: new THREE.Color('#ffffff') }, uSkin: { value: new THREE.Color('#ffffff') }, uRoot: { value: new THREE.Color('#ffffff') },
    uLength: { value: 0.085 }, uHair: { value: 0 }, uMane: { value: 1 }, uBelly: BELLY, uGrip: GRIP, uOpen: { value: 0 }, uStrip: { value: new THREE.Vector2(9, 9) }, uNeck: { value: 0 }, uGloveA: { value: new THREE.Color() }, uGloveB: { value: new THREE.Color() }, uHorn: { value: new THREE.Vector4(0.185, 1.84, 0.03, 1) }, uSlides: { value: 0 }, uPattern: { value: 0 }, uWet: { value: 0 }, uTime: { value: 0 }, uLayers: { value: layers },
    uCover: { value: new THREE.Vector4(9, 9, -1, 9) }, uCover2: { value: new THREE.Vector4(-9, -9, 9, 9) }, uDots: { value: dots() }, uSway: { value: new THREE.Vector3() }
  };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 extra; attribute float form; uniform vec3 uSway;
      varying vec3 vRest, vRestN; varying float vLayer, vFur, vHid; uniform float uOpen, uSlides; uniform vec2 uStrip; uniform vec4 uHorn; uniform float uNeck; varying float vArm, vGlove; ${COMMON} ${CURL_HEAD}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + CURL.replace('UPPER', 'extra.z'))
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      transformed = gP;
      vLayer = float(gl_InstanceID) / max(1., uLayers - 1.);
      vRest = vec3(position.x, form, position.z); vRestN = normal;
      float isArm = step(.02, extra.z), arm = (extra.z - .1) / .9, y = form;
      float cut = 1.;
      float inTop = (1. - isArm) * smoothstep(uCover.x - .03, uCover.x + .03, y) * (1. - smoothstep(uCover.y - .03, uCover.y + .03, y));
      float inSleeve = isArm * (1. - smoothstep(uCover.z - .04, uCover.z + .04, arm)) * step(0., uCover.z);
      float inLegs = (1. - isArm) * smoothstep(uCover.w - .02, uCover.w + .03, y) * (1. - smoothstep(uCover2.x - .03, uCover2.x + .02, y));
      float inShoe = (1. - isArm) * (1. - smoothstep(uCover2.y - .03, uCover2.y + .01, y));
      float inHat = (1. - isArm) * smoothstep(uCover2.z - .05, uCover2.z + .05, y + max(0., -position.z) * .25) * (1. - smoothstep(.36, .41, abs(position.x)));
      float inGlove = isArm * smoothstep(uCover2.w - .012, uCover2.w + .012, arm);
      if (uOpen > 1.5) { vec2 q = vec2(abs(position.x) - .45, y - 1.), e = vec2(-.02, .34); inTop *= smoothstep(.205, .27, length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.))); }
      else if (uOpen > .5) inTop *= max(step(position.z, 0.), smoothstep(.05, .11, abs(position.x)));
      float strip = (1. - isArm) * max(1. - smoothstep(.05, .085, abs(y - uStrip.x)), (1. - smoothstep(.035, .065, abs(y - uStrip.y))) * step(position.z, .28)) * .9;
      if (uNeck > .1) { vec2 q = normalize(position.xz / vec2(.36, .31)); float t = (1. - q.y) * .5, yc = uNeck + (1.345 - uNeck) * pow(min(1., t / .2), .72); cut -= (1. - isArm * .3) * .8 * (1. - smoothstep(.03, .075, abs(y - yc))) * (1. - smoothstep(.17, .24, t)); }
      if (uSlides > .5) cut -= (1. - isArm) * (1. - smoothstep(.09, .14, y));
      cut -= strip;
      cut -= max(max(max(inTop, inSleeve), max(inLegs, inShoe)), max(inHat * .86, inGlove));
      float hid = max(max(inTop, inSleeve), max(inLegs, inShoe));
      vHid = hid; vGlove = isArm * step(uCover2.w, 2.) * arm;
      transformed += gN * inGlove * (form > .605 ? .036 : .012);
      if (uSlides > .5 && isArm < .5) transformed.y = max(transformed.y, .055);
      transformed -= gN * hid * (inShoe > .5 ? .035 : .03);
      vFur = extra.x * clamp(cut, 0., 1.);
      float ax = abs(position.x), crown = smoothstep(1.66, 1.85, y), hair;
      if (uHair < .5) hair = 1.1 * smoothstep(1.78, 1.95, y) * (1. - smoothstep(.0, .26, ax));
      else if (uHair < 1.5) hair = -.55 * crown;
      else if (uHair < 2.5) hair = smoothstep(1.62, 1.8, y) * mix(3.1 * (1. - smoothstep(.05, .085, ax)), -.72, smoothstep(.06, .1, ax));
      else if (uHair < 3.5) hair = 2.1 * smoothstep(1.7, 1.78, y) * smoothstep(.02, .18, position.z) * (1. - smoothstep(.16, .32, ax));
      else hair = 1.35 * smoothstep(1.5, 1.8, y) * (1. - smoothstep(.08, .24, position.z) * (1. - smoothstep(1.72, 1.84, y)));
      float shaggy = 1. + (1. - isArm) * hair + 1.5 * (uMane - .5) * smoothstep(1.17, 1.3, y) * (1. - smoothstep(1.55, 1.7, y)) * (1. - isArm) + .35 * isArm * smoothstep(.55, .9, arm) + .35 * (1. - isArm) * (1. - smoothstep(.16, .3, y));
      ${BULGE.replace('%', '(1. - isArm)')}
      float len = uLength * vFur * shaggy * mix(1., .42, uWet);
      float inFace = smoothstep(.05, .2, position.z) * (1. - isArm) * step(1.17, y) * (1. - smoothstep(1.7, 1.78, y));
      len = min(len, mix(.34, .15, inFace));
      for (int k = 0; k < 2; k++) len *= mix(1., smoothstep(.05, .13, length(position.xyz * vec3(k == 0 ? 1. : -1., 0., 1.) + vec3(0., y, 0.) - vec3(uHorn.x, uHorn.y, uHorn.z))), uHorn.w);
      vArm = isArm * arm;
      vec3 comb = normalize(gN + vec3(0., -.75 - uWet * 1.1, 0.) * vLayer * .62 + uSway * vLayer);
      transformed += comb * len * vLayer;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uDots; varying vec3 vRest, vRestN; varying float vLayer, vFur, vHid, vArm, vGlove; uniform vec3 uGloveA, uGloveB; ${COMMON}
      float hash1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float blob(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) { vec3 g = vec3(x, y, z), c = i + g; vec3 o = vec3(hash1(c.xy + c.z * 7.), hash1(c.yz + c.x * 13.), hash1(c.zx + c.y * 17.)); d = min(d, length(g + o - f)); } return d; }`)
      .replace('#include <color_fragment>', /* glsl */ `
      if (vHid > .995) discard; // deep under clothes nobody can see him
      vec3 an = abs(vRestN);
      vec2 uvF = an.x > an.y && an.x > an.z ? vRest.zy : an.y > an.z ? vRest.xz : vRest.xy;
      vec3 d = texture2D(uDots, uvF * 1.9).rgb;
      float clump = texture2D(uDots, uvF * .42 + .37).b;
      float tall = d.r * mix(.78 + .3 * clump, .5 + .8 * clump, uWet);
      if (vLayer > 0.) {
        if (vFur < .04) discard;
        float left = 1. - vLayer / tall;
        if (left < 0. || d.g < .62 - .56 * sqrt(max(left, 0.))) discard;
      }
      float two = 0.;
      vec3 bow = clamp(abs(mod(vRest.y * 3.4 + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
      if (uPattern > 8.5) two = 0.;
      else if (uPattern > 7.5) { float n = sin(vRest.x * 9. + sin(vRest.y * 11.) * 1.6) + sin(vRest.y * 13. + sin(vRest.z * 8.) * 2.); two = smoothstep(.25, .4, n); }
      else if (uPattern > 6.5) two = smoothstep(-.15, .15, sin(vRest.y * 26.)) * step(abs(vRest.x), 2.);
      else if (uPattern > 5.5) two = smoothstep(.02, .1, vRest.z) * (1. - smoothstep(.85, 1., length((vRest.xy - vec2(0., .82)) / vec2(.25, .34))));
      else if (uPattern > 4.5) two = 1. - smoothstep(.40, .43, blob(vRest * 2.7 + 3.));
      else if (uPattern > 3.5) two = max((1. - smoothstep(.34, .38, vRest.y)) * step(vArm, .001), smoothstep(.6, .64, vArm));
      else if (uPattern > 2.5) two = smoothstep(.45, .6, sin(vRest.y * 24. + sin(vRest.x * 9.) * 1.3 + abs(vRest.x) * 7.)) * (1. - smoothstep(.03, .2, vRest.z - abs(vRest.x) * .55));
      else if (uPattern > 1.5) two = 1. - smoothstep(.27, .31, blob(vRest * 5.2));
      else if (uPattern > .5) two = 1. - smoothstep(.62, .98, vRest.y + (clump - .5) * .12);
      vec3 fur = mix(uFurA, uFurB, two);
      if (uPattern > 8.5) fur = mix(bow, vec3(1.), .22);
      fur *= .93 + .12 * d.b;
      fur = mix(fur * uRoot, fur, .15 + .85 * pow(max(vLayer, 0.), .75));
      fur *= mix(1., .62, uWet);
      vec3 col = mix(uSkin, fur, smoothstep(.05, .1, vFur));
      if (vGlove > .001 && uCover2.w < 2. && vGlove > uCover2.w - .004) col = vGlove < .985 && vRest.y > .57 ? uGloveB : uGloveA;
      diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(.52, .95, smoothstep(.02, .2, vFur)), .35, uWet);')
      .replace('#include <opaque_fragment>', /* glsl */ `
      float rim = pow(1. - max(0., dot(normalize(vViewPosition), normal)), 2.6);
      outgoingLight += diffuseColor.rgb * rim * mix(.38, .16, smoothstep(.75, .95, min(uFurA.r, min(uFurA.g, uFurA.b)))) * vLayer * (1. - uWet * .6);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fur11';
  return { material: m, uniforms };
}

export function furMesh(geometry, skeleton, layers) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  Object.assign(g.attributes, geometry.attributes);
  g.instanceCount = layers;
  const { material, uniforms } = furMaterial(layers);
  const mesh = new THREE.SkinnedMesh(g, material);
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.frustumCulled = false;
  return { mesh, uniforms, get layers() { return g.instanceCount; }, setLayers(n) { g.instanceCount = n; uniforms.uLayers.value = n; } };
}
