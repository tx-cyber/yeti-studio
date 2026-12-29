// Measures how deep his arms, hands and elbows go into him, for every move, grip, shape and hat
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { makeSkeleton } from '../src/body.js'; import { MOVES, EXTRA, HOLDS, Poser, depth } from '../src/moves.js';
const HAT = [[[0, 2.34, 0], [0.72, 0.1, 0.72]]], SHAPES = { normal: {}, puffer: { cloth: 0.12 }, round: { belly: 1, cloth: 0.12 }, short: { arm: 0.74, leg: 0.5 }, long: { arm: 1.3, leg: 1.45, paw: 1.7 }, bigHead: { head: [1.4, 1.4, 1.4] }, brim: { hat: HAT }, broad: { wide: 0.09, paw: 0.7 }, thin: { wide: -0.09 } };
export function measure(shape, hold, only) {
  const out = [];
  for (const [name, m] of Object.entries({ ...MOVES, ...(hold ? {} : EXTRA) })) {
    if (only && only !== name) continue;
    const { at } = makeSkeleton(), P = new Poser(at); Object.assign(P.size, shape);
    let worst = 0, when = 0, what = '', jump = 0, last = null;
    for (let i = 0; i < 260; i++) {
      const b = 16 + i / 32, p = m.f(b, b * 0.652); if (hold) HOLDS[hold](p, P.reachOut()); P.set(p, 0.29);
      if (i < 40) continue;
      const pts = P.arm.flatMap((a, n) => [['elbow' + n, a.e, 0.09], ['forearm' + n, a.e.clone().lerp(a.end, 0.5), 0.085], ['wrist' + n, a.end, 0.075], ['palm' + n, P.palm[n], 0.05 * P.size.paw]]);
      for (const [w, q, r] of pts) for (const s of P.solid) { const d = depth(q, s, r); if (d > worst) { worst = d; when = b % 8; what = w; } }
      if (last) pts.forEach(([, q], k) => { jump = Math.max(jump, q.distanceTo(last[k])); }); last = pts.map((q) => q[1].clone());
    }
    out.push({ name, worst: +worst.toFixed(3), when: +when.toFixed(2), what, jump: +jump.toFixed(3) });
  }
  return out;
}
test('arms stay outside of him', () => {
  const bad = [];
  for (const [s, shape] of Object.entries(SHAPES)) for (const h of [null, ...Object.keys(HOLDS)]) for (const r of measure(shape, h)) if (r.worst > 0.045 + (shape.cloth || 0) * 0.12 || // thick quilting gives a little
       r.jump > 0.32) bad.push(`${s} ${h || '-'} ${r.name} ${r.what}: ${r.worst} at ${r.when}, jump ${r.jump}`);
  if (bad.length) console.log(bad.length + ' bad\n' + bad.join('\n'));
  assert.equal(bad.length, 0);
});
