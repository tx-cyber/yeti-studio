// Reads the baked file and builds skinned meshes on one shared skeleton.
import * as THREE from 'three';
import { BONES, INDEX } from './rig.js';

export async function loadModels(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const view = new DataView(buf), len = view.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))), base = 8 + len;
  const out = {};
  for (const [name, h] of Object.entries(head)) {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(h.v * 3), form = new Float32Array(h.v), src = new Int16Array(buf, base + h.pos, h.v * 4);
    for (let i = 0; i < h.v; i++) for (let q = 0; q < 3; q++) { pos[i * 3 + q] = src[i * 4 + q] / 12000; form[i] = src[i * 4 + 3] / 12000; }
    const packed = (Type, at, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Type(buf, base + at, h.v * 4), 4), Type === Int8Array ? 3 : 4, 0, norm);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('form', new THREE.BufferAttribute(form, 1));
    g.setAttribute('normal', packed(Int8Array, h.nor, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, base + h.skin, h.v * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, base + h.weight, h.v * 4), 4, true));
    g.setAttribute('extra', new THREE.BufferAttribute(new Uint8Array(buf, base + h.extra, h.v * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(h.wide ? new Uint32Array(buf, base + h.index, h.i) : new Uint16Array(buf, base + h.index, h.i), 1));
    out[name] = g;
  }
  return out;
}

export function makeSkeleton() {
  const bones = BONES.map(([name, parent, at]) => {
    const b = new THREE.Bone();
    b.name = name;
    const from = parent ? BONES[INDEX[parent]][2] : [0, 0, 0];
    b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    return b;
  });
  BONES.forEach(([, parent], i) => { if (parent) bones[INDEX[parent]].add(bones[i]); });
  bones[0].updateMatrixWorld(true);
  return { bones, skeleton: new THREE.Skeleton(bones), at: Object.fromEntries(BONES.map(([n], i) => [n, bones[i]])) };
}
