import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { START, LOOKS, clean, encode, decode, surprise, words } from '../src/look.js';
import { ITEMS, SLOTS, PRINTS } from '../src/wardrobe.js'; import { PATTERNS, HAIRS } from '../src/fur.js'; import { MOVES, EXTRA, HOLDS } from '../src/moves.js';
import { SCENE_IDS, MOOD_IDS, MOUTH_IDS, HORN_IDS, PAINT_IDS, SHAPE } from '../src/lists.js'; import { TREASURY, COINS } from '../src/config.js'; import { units, donation, received, check } from '../src/chain.js';

test('a look survives the trip through a link', () => {
  for (let i = 0; i < 400; i++) { const l = { ...surprise(START), caption: 'Ẹ kú ọjọ́ 🥶\nline', text: 'NO. 7' }, c = clean(l), back = decode(encode(c, 'Vida', 'Tola')); assert.deepEqual(back.look, c); assert.equal(back.by, 'Vida'); assert.equal(back.from, 'Tola'); assert.ok(encode(c, 'x').length < 1000); }
});
test('rubbish in a link does no harm', () => {
  for (const t of ['', 'x', 'AAAA', btoa('[2]'), btoa('{"a":1}'), 'a'.repeat(5000)]) assert.equal(decode(t), null);
  const l = clean({ fur: 'red;}', hat: ['constructor', '#ffffff'], top: ['tee', 'url(x)', '#zzzzzz', 99], scene: '__proto__', shape: { legs: 1e9, wide: 'x', head: -4 }, caption: '<b>'.repeat(99), text: 'a\nb' });
  assert.equal(l.fur, START.fur); assert.equal(l.hat, null); assert.deepEqual(l.top, ['tee', ITEMS.top.tee.c, ITEMS.top.tee.c2, 1]); assert.equal(l.scene, 'well'); assert.equal(l.shape.legs, 50); assert.equal(l.shape.head, 50); assert.ok(l.caption.length <= 60);
  assert.equal(words('a\u202eb'), 'ab');
});
test('every choice has a picture on the panel', () => {
  const { map } = JSON.parse(fs.readFileSync(new URL('../src/assets/thumbs.json', import.meta.url)));
  const need = [...SLOTS.flatMap((s) => Object.keys(ITEMS[s]).map((i) => `${s}-${i}`)), ...PATTERNS.map((p) => 'pattern-' + p), ...HAIRS.map((p) => 'hair-' + p), ...HORN_IDS.map((p) => 'horns-' + p), ...PAINT_IDS.map((p) => 'paint-' + p), ...PRINTS.map((_, i) => 'print-' + i), ...MOOD_IDS.map((p) => 'mood-' + p), ...MOUTH_IDS.map((p) => 'mouth-' + p), ...Object.keys(MOVES).map((p) => 'move-' + p), ...SCENE_IDS.map((p) => 'scene-' + p)];
  assert.deepEqual(need.filter((n) => !(n in map)), []); assert.equal(LOOKS.length, 6); assert.equal(Object.keys(SHAPE).length, 12);
});
test('moves and grips never produce a broken pose', () => {
  for (const m of [...Object.values(MOVES), ...Object.values(EXTRA)]) for (let b = 0; b < 16; b += 0.13) for (const g of [null, ...Object.values(HOLDS)]) { const p = m.f(b, b * 0.65); if (g) g(p, { front: 0.4, side: 0 }); for (const v of Object.values(p).filter(Array.isArray).flat()) assert.ok(Number.isFinite(v)); }
  for (const s of Object.values(ITEMS.hold)) assert.ok(!s.pose || HOLDS[s.pose]);
});
test('amounts are exact', () => {
  assert.equal(units('3', 9), 3000000000n); assert.equal(units('0.000000001', 9), 1n); assert.equal(units('2.5', 6), 2500000n); assert.equal(units('9007199.254740993', 9), 9007199254740993n);
  for (const t of ['0', '', '-1', '1e3', '1.1234567', 'NaN', '1,5']) assert.equal(units(t, 6), null);
});
test('the whole gift goes to the water fund and nowhere else', () => {
  for (const coin of Object.keys(COINS)) {
    const d = donation(coin, '3').getData(), move = d.commands.filter((c) => c.TransferObjects), pure = d.inputs.filter((i) => i.Pure).map((i) => Buffer.from(i.Pure.bytes, 'base64').toString('hex'));
    assert.equal(move.length, 1); assert.deepEqual(pure, [TREASURY.slice(2)]); assert.equal(d.commands.length, 2);
    assert.equal(String(d.commands[0].$Intent.data.balance), String(3n * 10n ** BigInt(COINS[coin].decimals)));
  }
});
test('only money that reached the fund counts as given', async () => {
  const t = (address, coinType, amount, success = true) => ({ status: { success }, balanceChanges: [{ address, coinType, amount }] });
  assert.deepEqual(received(t(TREASURY, '0x2::sui::SUI', '1500000000')), { coin: 'SUI', amount: '1.5' }); assert.deepEqual(received(t(TREASURY, COINS.USDC.type, '2000000')), { coin: 'USDC', amount: '2' });
  assert.equal(received(t('0x5', '0x2::sui::SUI', '5')), null); assert.equal(received(t(TREASURY, '0x5::fake::SUI', '5')), null); assert.equal(received(t(TREASURY, '0x2::sui::SUI', '-5')), null); assert.equal(received(t(TREASURY, '0x2::sui::SUI', '5', false)), null);
  await assert.rejects(check('hello'), /does not look like/);
});
test('the contract pays the same address as the app', () => { const m = fs.readFileSync(new URL('../move/sources/studio.move', import.meta.url), 'utf8'); assert.ok(m.includes('@' + TREASURY)); assert.ok(m.includes(COINS.USDC.type.slice(2))); });
