// Places to stand in. Each one is a sky, a floor, some light and a few things lying around.
import { buildCity } from './city.js';
import { buildVillage, buildPool, buildIce, buildDisco, buildMoon } from './places.js';

export const SCENES = {
  well: { name: 'Village pump', sky: ['#ffd27a', '#ff9a55'], floor: '#d8683a', sun: ['#fff0cf', 3.1, [3.2, 5, 4]], fill: ['#ffd9b0', '#b4522c', 1.5], build: buildVillage },
  pool: { name: 'Pool day', sky: ['#7fe0ea', '#c4f5ea'], floor: '#f7f3e6', tiles: ['#ffffff', '#ff8fb8'], sun: ['#ffffff', 3.2, [-3, 6, 4]], fill: ['#d5fff8', '#7fd6cf', 1.7], build: buildPool },
  rain: { name: 'Rainy night', sky: ['#2a1a5e', '#b4538f'], floor: '#33225f', wet: 1, mirror: 0.8, sun: ['#ffc4dd', 2.5, [-2.6, 4, 3.8]], fill: ['#a48dff', '#5a2f7a', 1.7], build(g) { const tick = buildCity(g); return (t, s) => { s.lamp = 15; tick(t); }; } },
  lake: { name: 'Pink ice', sky: ['#ffd6e8', '#ffb3d2'], floor: '#ffe9f3', sun: ['#fff4e0', 2.8, [4, 4, 3]], fill: ['#ffe3f1', '#e79cc6', 1.8], build: buildIce },
  disco: { name: 'Dance floor', sky: ['#4a1392', '#2a0a5e'], floor: '#240a55', wet: 1, mirror: 0.55, sun: ['#ffe6f4', 2.4, [2, 5, 4]], fill: ['#ff9ad0', '#4a1f9e', 1.6], build: buildDisco },
  moon: { name: 'The moon', sky: ['#1f8f86', '#0c3f46'], floor: '#e9e2cf', sun: ['#fff6da', 2.9, [-4, 4.5, 3]], fill: ['#9fe5d6', '#6e6a56', 1.1], build: buildMoon },
  plain: { name: 'Plain colour', plain: 1, sky: ['#ff5a36', '#ff5a36'], floor: '#ff5a36', sun: ['#ffffff', 2.35, [2.6, 5, 4.4]], fill: ['#ffffff', '#ffffff', 1.15], build: () => () => {} }
};
