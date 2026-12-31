import test from 'node:test';
import assert from 'node:assert/strict';
import { Round, makeIsland, weekKey, hash, SHAPES, SIZE, CELLS, LAND, SEA, DURATION, DEAD_TIME, QUIET_LINE, RIM, WIND, TEMPOS, DISC_LINE, BLOOM_MIN, BLOOM_SPREAD } from '../js/core.js';

const at = (x, y) => Math.floor(y) * SIZE + Math.floor(x);
/** Leere Testinsel: 60 × 60 Felder Land ab (30, 30), Figuren an festen Plätzen, Gegner stehen still. */
function field(mode = 'night') {
  const r = new Round({ seed: 1, mode });
  r.type.fill(SEA); for (let y = 30; y < 90; y++) for (let x = 30; x < 90; x++) r.type[at(x, y)] = LAND;
  r.island.land = 3600;
  r.owner.fill(-1); r.trail.fill(-1); r.bloom.fill(0); r.items.length = 0; r.itemClock = 1e9;
  r.figures.forEach((f, i) => { f.area = f.blooms = 0; f.bot = false; f.moving = false; r.settle(f, 40.5 + (i % 3) * 20, 40.5 + Math.floor(i / 3) * 25, 3); });
  return r;
}
const walk = (r, f, ...points) => { for (const [x, y] of points) while (Math.hypot(x - f.x, y - f.y) > 0.01) { const d = Math.hypot(x - f.x, y - f.y), k = Math.min(1, 0.15 / d); f.px = f.x; f.py = f.y; r.travel(f, f.x + (x - f.x) * k, f.y + (y - f.y) * k); } };
/** Zählwerke müssen immer zum Raster passen. */
function consistent(r) {
  const area = r.figures.map(() => 0), blooms = r.figures.map(() => 0);
  for (let i = 0; i < CELLS; i++) {
    if (r.owner[i] >= 0) { area[r.owner[i]]++; assert.equal(r.type[i], LAND); if (r.bloom[i]) blooms[r.owner[i]]++; } else assert.equal(r.bloom[i], 0);
    if (r.trail[i] >= 0) assert.ok(r.figures[r.trail[i]].line.includes(i), 'verwaister Faden');
  }
  for (const f of r.figures) for (const i of f.line) assert.ok(r.trail[i] >= 0, 'Lücke im Faden');
  assert.deepEqual(r.figures.map(f => f.area), area); assert.deepEqual(r.figures.map(f => f.blooms), blooms);
}

test('Inseln: gleiche Zahl ergibt gleiche Insel, alles Land hängt zusammen, Rand ist Meer', () => {
  const shapes = new Set();
  for (let n = 0; n < 60; n++) {
    const seed = hash('insel' + n), a = makeIsland(seed), b = makeIsland(seed);
    assert.deepEqual(a.type, b.type); shapes.add(a.shape);
    assert.ok(a.land > 4000, `${a.shape} zu klein: ${a.land}`);
    const start = a.type.indexOf(LAND), seen = new Set([start]), q = [start];
    for (const i of q) for (const d of [1, -1, SIZE, -SIZE]) if (a.type[i + d] === LAND && !seen.has(i + d)) { seen.add(i + d); q.push(i + d); }
    assert.equal(seen.size, a.land);
    for (let i = 0; i < SIZE; i++) for (const c of [i, i * SIZE, i * SIZE + SIZE - 1, CELLS - 1 - i]) assert.equal(a.type[c], SEA);
  }
  assert.equal(shapes.size, SHAPES.length);
});

test('Kalenderwoche nach ISO, auch am Jahreswechsel', () => {
  assert.equal(weekKey(new Date(2026, 11, 31)), '2026-W53');
  assert.equal(weekKey(new Date(2027, 0, 3)), '2026-W53');
  assert.equal(weekKey(new Date(2027, 0, 4)), '2027-W01');
  assert.equal(weekKey(new Date(2024, 11, 30)), '2025-W01');
});

test('Schleife: Umrundetes gehört danach dem Läufer', () => {
  const r = field(), me = r.figures[0];
  walk(r, me, [50.5, 40.5], [50.5, 50.5], [40.5, 50.5]);
  assert.ok(me.line.length > 0); assert.equal(r.owner[at(47, 47)], -1);
  walk(r, me, [40.5, 41.5]);
  assert.equal(me.line.length, 0); assert.equal(r.owner[at(47, 47)], 0); assert.equal(r.owner[at(52, 47)], -1);
  assert.ok(me.stats.biggest > 60); consistent(r);
});

test('Schräger Faden hat keine Lücken', () => {
  const r = field(), me = r.figures[0], other = r.figures[3];
  walk(r, me, [55.2, 55.9]);
  r.placeAt(other, 44.5, 52.5); other.line = [];
  walk(r, other, [56.5, 45.3]);
  assert.ok(me.dead > 0);
});

test('Fremder Faden: ganzes Grün geht an den anderen, Neuanfang woanders ohne altes Feld', () => {
  const r = field(), me = r.figures[0], foe = r.figures[1];
  r.time = BLOOM_MIN + BLOOM_SPREAD + 1; r.stepBlooms(); const mine = me.area, theirs = foe.area;
  walk(r, me, [40.5, 55.5]); walk(r, foe, [35.5, 50.5]);
  assert.equal(foe.stats.hits, 1); assert.equal(me.stats.deaths, 1); assert.equal(me.area, 0); assert.equal(me.line.length, 0);
  assert.equal(r.owner[at(40, 40)], 1); assert.equal(foe.area, theirs + mine); assert.equal(foe.stats.taken, mine); consistent(r);
  for (let t = 0; t < DEAD_TIME + 0.1; t += 1 / 60) r.step(1 / 60);
  assert.equal(me.dead, 0); assert.ok(me.area > 20 && me.area < 60); assert.equal(r.owner[me.cell], 0); assert.equal(r.owner[at(40, 40)], 1); consistent(r);
});

test('Nur ein Leben: Runde endet, wenn man selbst oder alle anderen erloschen sind', () => {
  const a = field(); a.restart = false; a.extinguish(a.figures[0], a.figures[2]); a.step(1 / 60);
  assert.equal(a.over, true); assert.equal(a.figures[0].area, 0); assert.equal(a.ranking()[5].id, 0);
  const b = field(); b.restart = false;
  for (const f of b.figures.slice(1)) { assert.equal(b.over, false); b.extinguish(f, b.figures[0]); b.step(1 / 60); }
  assert.equal(b.over, true); assert.equal(b.ranking()[0].id, 0); assert.equal(b.ranking()[1].id, 5); consistent(b);
});

test('Eigener Faden ist harmlos, Nebel schützt', () => {
  const r = field(), me = r.figures[0], foe = r.figures[1];
  walk(r, me, [40.5, 55.5], [45.5, 55.5], [45.5, 50.5], [37.5, 50.5]);
  assert.equal(me.dead, 0);
  me.fog = 5; walk(r, foe, [60.5, 53.5], [36.5, 53.5]);
  assert.equal(me.dead, 0);
  walk(r, me, [40.5, 41.5]); assert.equal(me.line.length, 0); consistent(r);
});

test('Wer kein Grün mehr hat, erlischt und bekommt ein neues Startfeld', () => {
  const r = field(), me = r.figures[0], foe = r.figures[1];
  walk(r, me, [54.5, 40.5], [54.5, 33.5], [66.5, 33.5], [66.5, 47.5], [54.5, 47.5], [40.5, 47.5], [40.5, 40.5]);
  assert.equal(foe.area, 0); assert.ok(foe.dead > 0); assert.equal(foe.stats.deaths, 1);
  for (let t = 0; t < DEAD_TIME + 0.1; t += 1 / 60) r.step(1 / 60);
  assert.ok(foe.area > 0); consistent(r);
});

test('Neuanfang nie in fremdem Grün, auch wenn nur noch wenig frei ist', () => {
  for (const [hole, rad] of [[10, 4], [5, 2], [3, 1]]) {
    const r = field(), me = r.figures[0], foe = r.figures[1];
    for (let y = 30; y < 90; y++) for (let x = 30; x < 90; x++) if (!(x >= 70 && x < 70 + hole && y >= 75 && y < 75 + hole)) { const i = at(x, y); if (r.owner[i] < 0) r.setOwner(i, 1); }
    r.extinguish(me, foe); assert.equal(me.dead, DEAD_TIME); const before = foe.area;
    for (let t = 0; t < DEAD_TIME + 0.1; t += 1 / 60) r.step(1 / 60);
    assert.equal(me.dead, 0); assert.equal(foe.area, before, 'fremdes Grün überschrieben'); assert.ok(me.area >= 5 && me.x > 70 && me.y > 75, `Radius ${rad}`); consistent(r);
  }
});
test('Alles belegt: Wer erlischt, ist endgültig raus', () => {
  const full = () => { const r = field(); for (let i = 0; i < CELLS; i++) if (r.type[i] === LAND && r.owner[i] < 0) r.setOwner(i, 2); return r; };
  const a = full(); a.extinguish(a.figures[3], a.figures[2]); assert.equal(a.figures[3].dead, Infinity);
  a.step(1 / 60); assert.equal(a.over, false, 'Runde läuft für die anderen weiter');
  a.extinguish(a.figures[0], a.figures[2]); a.step(1 / 60); assert.equal(a.over, true); assert.equal(a.figures[0].outAt < Infinity, true); consistent(a);
  // Erst frei, dann während der Wartezeit zugewachsen
  const b = field(); b.extinguish(b.figures[0], b.figures[1]); assert.equal(b.figures[0].dead, DEAD_TIME);
  for (let i = 0; i < CELLS; i++) if (b.type[i] === LAND && b.owner[i] < 0) b.setOwner(i, 2);
  for (let t = 0; t < DEAD_TIME + 0.1; t += 1 / 60) b.step(1 / 60);
  assert.equal(b.over, true); assert.equal(b.figures[0].area, 0);
});

test('Spore draußen verbindet sich mit dem Faden', () => {
  const r = field(), me = r.figures[0];
  walk(r, me, [40.5, 60.5]); r.items.push({ kind: 'spore', x: 40.5, y: 60.5, born: 0 }); r.stepItems(0.01);
  assert.equal(me.line.length, 0); assert.equal(r.owner[at(40, 50)], 0); assert.equal(r.owner[at(43, 60)], 0); consistent(r);
});

for (const level of ['calm', 'awake', 'wild']) for (const disc of [false, true]) test(`Ganze Nächte (${level}${disc ? ', rund' : ''}): Zählwerke stimmen, niemand steckt fest, niemand verlässt das Land`, () => {
  for (let n = 0; n < 3; n++) {
    const r = new Round({ seed: hash(level + n), level, disc, tempo: ['easy', 'fast', 'rush'][n % 3], demo: true }), still = r.figures.map(() => 0);
    for (let k = 0; !r.over; k++) {
      r.step(1 / 60); r.events.length = r.changed.length = 0;
      for (const f of r.figures) { assert.ok(r.isLand(f.x, f.y)); still[f.id] = f.dead > 0 || Math.hypot(f.x - f.px, f.y - f.py) > 0.001 ? 0 : still[f.id] + 1; assert.ok(still[f.id] < 60, `${f.kind} steckt fest`); }
      if (k % 300 === 0) consistent(r);
    }
    assert.ok(Math.abs(r.time - DURATION) < 0.1 || r.figures[0].outAt < Infinity || r.figures.slice(1).every(f => f.outAt < Infinity)); consistent(r);
  }
});

test('Stille Nacht: keine Gegner, keine Uhr, Ende bei fast voller Insel', () => {
  const r = new Round({ seed: 5, mode: 'quiet' }); assert.equal(r.figures.length, 1);
  r.figures[0].moving = false; r.time = 500; r.step(1 / 60); assert.equal(r.over, false);
  for (let i = 0; i < CELLS; i++) r.setOwner(i, 0);
  r.step(1 / 60); assert.equal(r.over, true); consistent(r);
});

test('Gleitet an einer Stufe im Ufer vorbei', () => {
  for (const deg of [10, 20, 30, 45]) {
    const r = field(), me = r.figures[0];
    for (let x = 60; x < 90; x++) r.type[at(x, 89)] = SEA; // Ufer springt bei x = 60 ein Feld nach oben
    r.placeAt(me, 45.5, 88.5); me.moving = true; me.angle = 0; me.want = deg * Math.PI / 180;
    for (let t = 0; t < 4; t += 1 / 60) r.step(1 / 60);
    assert.ok(me.x > 66, `${deg} Grad: hängt bei ${me.x.toFixed(1)}`);
  }
});

test('Faden über fremdem Nebelfaden bleibt nach dessen Ende lückenlos', () => {
  const r = field(), [me, foe, third] = r.figures;
  foe.fog = 9; walk(r, foe, [60.5, 52.5], [48.5, 52.5]); walk(r, me, [40.5, 50.5], [52.5, 50.5], [52.5, 56.5]);
  r.clearLine(foe); consistent(r);
  r.placeAt(third, 55.5, 52.5); walk(r, third, [50.5, 52.5]); assert.ok(me.dead > 0);
});

test('Stille Nacht: Faden verblasst, eine Uferrunde reicht nicht, mit mehreren Bögen ist sie zu schaffen', () => {
  const lap = field('quiet'), me = lap.figures[0];
  walk(lap, me, [40.5, 31.5], [88.5, 31.5], [88.5, 88.5], [31.5, 88.5], [31.5, 40.5], [40.5, 40.5]);
  assert.ok(lap.share(me) < 0.2); assert.equal(me.line.length, 0); consistent(lap);
  const long = field('quiet'); walk(long, long.figures[0], [40.5, 88.5], [88.5, 88.5], [88.5, 31.5], [60.5, 31.5]); assert.equal(long.figures[0].line.length, QUIET_LINE); consistent(long);
  const r = new Round({ seed: 5, mode: 'quiet', demo: true });
  while (!r.over && r.time < 1500) { r.step(1 / 60); r.events.length = r.changed.length = 0; }
  assert.ok(r.share(r.figures[0]) > 0.8, `nur ${r.share(r.figures[0])}`);
});

test('Runde Insel: am Rand wird man schneller, innen wieder langsamer, und der Rand bleibt nicht kahl', () => {
  for (const tempo in TEMPOS) for (const push of [0.2, 0.8, 1.3]) for (const s of [1, -1]) {
    const r = new Round({ seed: 3, mode: 'quiet', disc: true, tempo }), me = r.figures[0], C = SIZE / 2;
    r.items.length = 0; r.itemClock = 1e9; me.moving = true;
    const radius = () => Math.hypot(me.x - C, me.y - C), speed = () => Math.hypot(me.x - me.px, me.y - me.py) * 60;
    r.placeAt(me, C + RIM - 1, C); me.angle = me.want = 0; let far = 0;
    for (let k = 0; k < 150; k++) { me.want = Math.atan2(me.y - C, me.x - C) + s * (Math.PI / 2 - push); r.step(1 / 60); assert.ok(radius() <= RIM + 1e-6); far = Math.max(far, speed()); }
    assert.ok(Math.abs(far - TEMPOS[tempo] * (1 + WIND)) < 0.3, `Tempo ${far}`); assert.ok(radius() > RIM - 0.01);
    const line = new Set(me.line), a = Math.atan2(me.y - C, me.x - C);
    for (let i = 0; i < CELLS; i++) {
      const x = i % SIZE + 0.5 - C, y = Math.floor(i / SIZE) + 0.5 - C, back = ((a - Math.atan2(y, x)) * s + 12.566) % 6.283;
      if (r.type[i] === LAND && Math.hypot(x, y) > RIM - 0.3 && back > 0.05 && back < 0.4) assert.ok(line.has(i) || r.owner[i] === 0, 'Lücke am Rand');
    }
    consistent(r);
    for (let k = 0; k < 70; k++) { me.want = Math.atan2(C - me.y, C - me.x); r.step(1 / 60); }
    assert.equal(me.rush, 0);
  }
});

test('Runde Insel: eine einzige schnelle Uferrunde nimmt nicht die ganze Insel ein', () => {
  const r = new Round({ seed: 3, disc: true, tempo: 'rush' }), me = r.figures[0], C = SIZE / 2;
  r.figures.slice(1).forEach(f => { f.bot = false; f.moving = false; }); r.items.length = 0; r.itemClock = 1e9;
  let turned = 0, last = Math.atan2(me.y - C, me.x - C), longest = 0;
  while (turned < 6.6 && r.time < 60) {
    const a = Math.atan2(me.y - C, me.x - C); turned += Math.abs(((a - last + 9.4248) % 6.2832) - 3.1416); last = a;
    me.want = a + 0.9; r.step(1 / 60); longest = Math.max(longest, me.line.length); r.events.length = 0;
  }
  assert.ok(longest <= DISC_LINE); assert.ok(turned >= 6.6); assert.ok(r.share(me) < 0.6, `Anteil ${r.share(me)}`); consistent(r);
});

/** Figur am Rand, die schon in Richtung s (1 oder -1) gleitet. */
function onRim(tempo, s) {
  const r = new Round({ seed: 3, mode: 'quiet', disc: true, tempo }), me = r.figures[0], C = SIZE / 2;
  r.items.length = 0; r.itemClock = 1e9; me.moving = true; r.placeAt(me, C + RIM - 0.5, C);
  const at = () => Math.atan2(me.y - C, me.x - C), radius = () => Math.hypot(me.x - C, me.y - C);
  me.angle = me.want = s * 1.2;
  /** Ein Schritt; liefert die Bewegung am Rand entlang, positiv = in Richtung s. */
  const go = () => { const a = at(); r.step(1 / 60); r.events.length = 0; return (((at() - a + 9.4248) % 6.2832) - 3.1416) * s; };
  for (let k = 0; k < 40; k++) { me.want = at() + s * 1.2; go(); }
  return { r, me, at, radius, go };
}
test('Runder Rand: stiller, träger oder zittriger Daumen kehrt nicht um und bleibt nicht hängen', () => {
  for (const tempo in TEMPOS) for (const s of [1, -1]) {
    const still = onRim(tempo, s);
    for (let k = 0; k < 240; k++) assert.ok(still.go() > 0.001, `${tempo} still: Umkehr nach ${k} Schritten`);
    const slow = onRim(tempo, s), past = [];
    for (let k = 0; k < 400; k++) { // Daumen hinkt 0,5 s hinterher und wackelt um ±17 Grad
      past.push(slow.at() + s * 0.35); slow.me.want = past[Math.max(0, past.length - 30)] + Math.sin(k * 0.9) * 0.3;
      assert.ok(slow.go() > 0.001, `${tempo} träge: Umkehr nach ${k} Schritten`);
    }
  }
});
test('Runder Rand: gerade aufs Meer zu hält niemand an', () => {
  const { r, me, go } = onRim('fast', 1); me.rush = 0; me.want = me.angle = Math.atan2(me.y - SIZE / 2, me.x - SIZE / 2);
  for (let k = 0; k < 5; k++) go(); assert.ok(Math.abs(go()) > 0.001); consistent(r);
});
test('Runder Rand: bewusstes Umlenken klappt sofort, nach innen und zurück', () => {
  for (const s of [1, -1]) {
    const back = onRim('rush', s); back.me.want = back.at() - s * 1.2; back.go(); let way = 0;
    for (let k = 0; k < 10; k++) way += back.go(); assert.ok(way < 0, 'kehrt nicht um');
    for (const inward of [0.3, 1, 1.6]) { const t = onRim('rush', s); t.me.want = t.at() + s * (Math.PI / 2 + inward); for (let k = 0; k < 20; k++) t.go(); assert.ok(t.radius() < RIM - 0.5, `klebt bei ${inward}`); }
  }
});
