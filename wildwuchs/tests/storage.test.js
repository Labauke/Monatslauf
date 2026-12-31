import test from 'node:test';
import assert from 'node:assert/strict';
import { clean } from '../js/storage.js';
import { PLANTS } from '../js/plants.js';

test('Kaputter Spielstand fällt auf Startwerte zurück', () => {
  for (const bad of [null, 5, 'x', [], { settings: 3, weeks: 'a', best: null, plants: {}, bloom: 7 }]) {
    const s = clean(bad); assert.equal(s.level, 'awake'); assert.deepEqual(s.plants, []); assert.equal(s.bloom, null); assert.equal(s.settings.sound, true); assert.deepEqual(s.weeks, {});
  }
});
test('Gültiger Spielstand bleibt erhalten, Fremdes fliegt raus', () => {
  const s = clean({ settings: { sound: false, steer: 'point' }, level: 'wild', weeks: { '2026-W53': 900, 'x': 4, '2026-W52': -3 }, best: { wild: 12.7 }, plants: ['taukelch', 'taukelch', 'toString', 'nix'], bloom: 'taukelch', quietTime: 200, learned: true });
  assert.deepEqual(s.weeks, { '2026-W53': 900 }); assert.deepEqual(s.plants, ['taukelch']); assert.equal(s.bloom, 'taukelch'); assert.equal(s.best.wild, 12); assert.equal(s.settings.steer, 'point');
  assert.deepEqual(s.quiet, { insel: 200 }); assert.equal(s.settings.tempo, 'fast');
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s))), s);
});
test('Pflanzen: eindeutig, und eine leere Runde schaltet nur Harmloses frei', () => {
  assert.equal(new Set(PLANTS.map(p => p.id)).size, 12);
  const none = { night: false, level: null, rank: 1, share: 1, deaths: 0, hits: 0, dew: 0, fog: 0, spore: 0, maxBlooms: 0, glide: 0, taken: 0, biggest: 0 };
  assert.deepEqual(PLANTS.filter(p => p.test(none)), []);
});
