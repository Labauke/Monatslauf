/* Wildwuchs – Spielregeln. Kein Browser-Code, damit alles testbar bleibt.
   Die Insel ist ein Raster aus SIZE × SIZE Feldern, Figuren bewegen sich frei darüber. */
import { think, BOT_KINDS, LEVELS } from './bots.js';

export const SIZE = 128, CELLS = SIZE * SIZE;
export const SEA = 0, LAND = 1, POND = 2, ROCK = 3;
export const DURATION = 120;
export const TEMPOS = { easy: 9, fast: 13, rush: 17 };  // Felder pro Sekunde, gilt für alle Figuren
export const DEAD_TIME = 2.5;
export const BLOOM_MIN = 17, BLOOM_SPREAD = 6;
export const ITEMS = { dew: 5, spore: 0, fog: 6 };  // Wirkdauer in Sekunden
export const QUIET_GOAL = 0.95;    // Stille Nacht: ab diesem Anteil ist die Insel geschafft
export const QUIET_LINE = 160;     // Stille Nacht: längere Fäden verblassen am Anfang, sonst reicht eine Runde am Ufer
export const DISC = 52, RIM = DISC - 0.6;  // Runde Insel: Radius und die Linie, auf der man am Ufer gleitet
export const WIND = 1.6;           // Uferwind: höchstens so viel schneller (1.6 = 2,6-faches Tempo)
export const DISC_LINE = 260;      // Runde Insel: Fadenlänge, sonst gewinnt eine einzige schnelle Uferrunde alles
const MAX_ITEMS = 4, ITEM_EVERY = 8;

/* ---------- Zufall mit Startwert ---------- */
export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Fester Zufallswert 0..1 je Feld, für Blühzeit und Zeichnung. */
export const cellNoise = i => { let h = Math.imul(i + 1, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** ISO-Kalenderwoche des lokalen Datums, z. B. „2026-W53“. */
export function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const week = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/* ---------- Insel ---------- */
const NAME_A = ['Farn', 'Nebel', 'Moos', 'Eulen', 'Binsen', 'Mond', 'Dorn', 'Schilf', 'Raben', 'Flecht', 'Silber', 'Wurzel', 'Otter', 'Hasel', 'Nacht', 'Ginster'];
const NAME_B = ['holm', 'werder', 'oog', 'sand', 'grund', 'eiland', 'hallig', 'ufer', 'warft', 'bucht'];
export const SHAPES = ['round', 'crescent', 'ring', 'twin'];

export function islandName(seed) {
  const r = rng(seed ^ 0x5bd1e995);
  return NAME_A[Math.floor(r() * NAME_A.length)] + NAME_B[Math.floor(r() * NAME_B.length)];
}

export function makeIsland(seed, disc = false) {
  const r = rng(seed), type = new Uint8Array(CELLS), C = SIZE / 2;
  const drawn = SHAPES[Math.floor(r() * SHAPES.length)], shape = disc ? 'disc' : drawn;
  const wobble = amp => {
    const waves = [2, 3, 4, 5, 7].map(k => [k, (r() * 0.6 + 0.4) * amp / Math.sqrt(k), r() * 6.283]);
    return a => waves.reduce((s, [k, m, p]) => s + m * Math.sin(k * a + p), 1);
  };
  const tilt = r() * 6.283, edge = wobble(0.085), edge2 = wobble(0.085);
  const inBlob = (x, y, bx, by, rad, w) => { const dx = x - bx, dy = y - by; return Math.hypot(dx, dy) < rad * w(Math.atan2(dy, dx)); };
  const ox = Math.cos(tilt), oy = Math.sin(tilt);
  for (let y = 5; y < SIZE - 5; y++) for (let x = 5; x < SIZE - 5; x++) {
    const px = x + 0.5, py = y + 0.5;
    let land;
    // Etwas mehr als RIM, damit unter jedem Punkt der Gleitlinie sicher Land liegt
    if (disc) land = Math.hypot(px - C, py - C) < DISC + 0.11;
    else if (shape === 'twin') land = inBlob(px, py, C + ox * 22, C + oy * 22, 33, edge) || inBlob(px, py, C - ox * 22, C - oy * 22, 33, edge2);
    else land = inBlob(px, py, C, C, 50, edge);
    if (shape === 'crescent' && inBlob(px, py, C + ox * 46, C + oy * 46, 27, edge2)) land = false;
    if (land) type[y * SIZE + x] = LAND;
  }
  keepLargest(type);

  // Teiche und Felsen: nur mit Abstand zu allem anderen, damit überall Wege bleiben
  const features = [];
  const place = (kind, bx, by, rad) => {
    const w = wobble(0.13), cells = [], margin = rad * 1.35 + 2.5;
    for (let y = Math.floor(by - margin); y <= by + margin; y++) for (let x = Math.floor(bx - margin); x <= bx + margin; x++) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return false;
      const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
      if (d < margin && type[y * SIZE + x] !== LAND) return false;
      if (inBlob(x + 0.5, y + 0.5, bx, by, rad, w)) cells.push(y * SIZE + x);
    }
    if (!cells.length) return false;
    for (const i of cells) type[i] = kind;
    features.push({ kind, x: bx, y: by, r: rad, cells });
    return true;
  };
  if (shape === 'ring') place(POND, C, C, 13);
  const scatter = (kind, count, min, max) => {
    for (let n = 0, tries = 0; n < count && tries < 400; tries++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 50;
      if (place(kind, C + Math.cos(a) * d, C + Math.sin(a) * d, min + r() * (max - min))) n++;
    }
  };
  scatter(POND, 2 + Math.floor(r() * 3), 2.6, 5);
  scatter(ROCK, 7 + Math.floor(r() * 6), 1, 2.1);
  keepLargest(type);

  let land = 0;
  for (let i = 0; i < CELLS; i++) if (type[i] === LAND) land++;
  return { seed, shape, type, features, land, name: islandName(seed) };
}

/** Behält nur das größte zusammenhängende Landstück. */
function keepLargest(type) {
  const seen = new Uint8Array(CELLS); let best = [];
  for (let s = 0; s < CELLS; s++) {
    if (type[s] !== LAND || seen[s]) continue;
    const part = [s]; seen[s] = 1;
    for (let q = 0; q < part.length; q++) for (const d of [1, -1, SIZE, -SIZE]) {
      const n = part[q] + d;
      if (type[n] === LAND && !seen[n]) { seen[n] = 1; part.push(n); }
    }
    if (part.length > best.length) best = part;
  }
  const keep = new Uint8Array(CELLS);
  for (const i of best) keep[i] = 1;
  for (let i = 0; i < CELLS; i++) if (type[i] === LAND && !keep[i]) type[i] = SEA;
}

/* ---------- Runde ---------- */
const newStats = () => ({ loops: 0, biggest: 0, hits: 0, taken: 0, deaths: 0, dew: 0, spore: 0, fog: 0, maxBlooms: 0, ponds: 0, rocks: 0 });
const turnTo = (from, to) => { const d = (to - from) % (Math.PI * 2); return ((d + Math.PI * 3) % (Math.PI * 2)) - Math.PI; };

export class Round {
  /** mode: 'night' (mit Gegnern und Uhr) oder 'quiet' (allein, ohne Uhr). demo: auch Figur 0 steuert sich selbst. */
  constructor({ seed, mode = 'night', level = 'awake', demo = false, disc = false, restart = true, tempo = 'easy' }) {
    this.seed = seed >>> 0; this.mode = mode; this.level = LEVELS[level] ? level : 'awake'; this.demo = demo;
    this.tempo = TEMPOS[tempo] ? tempo : 'easy'; this.speed = TEMPOS[this.tempo];
    this.maxLine = disc ? DISC_LINE : mode === 'quiet' ? QUIET_LINE : Infinity;
    this.restart = restart; // Darf man nach dem Erlöschen woanders neu anfangen?
    this.disc = disc; this.island = makeIsland(this.seed, disc);
    this.type = this.island.type;
    this.random = rng(this.seed ^ 0x9e3779b9);
    this.owner = new Int8Array(CELLS).fill(-1);
    this.trail = new Int8Array(CELLS).fill(-1);
    this.since = new Float32Array(CELLS);
    this.bloom = new Uint8Array(CELLS);
    this.reached = new Uint8Array(CELLS); this.queue = new Int32Array(CELLS);
    this.duration = mode === 'quiet' ? Infinity : DURATION;
    this.time = 0; this.over = false; this.events = []; this.items = [];
    this.changed = [];                 // Felder, die neu gezeichnet werden müssen
    this.bloomClock = 0; this.itemClock = 3;

    const kinds = ['glowworm', ...(mode === 'quiet' ? [] : BOT_KINDS)];
    const turn = this.random() * 6.283, slots = kinds.map((_, i) => i);
    for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
    this.figures = kinds.map((kind, id) => ({
      id, kind, bot: id > 0 || demo, x: 0, y: 0, px: 0, py: 0, angle: 0, want: 0, cell: 0, moving: true,
      line: [], path: [], dead: 0, dew: 0, fog: 0, rush: 0, hold: 0, outAt: Infinity, area: 0, blooms: 0, circled: new Set(), stats: newStats(), brain: null,
    }));
    this.figures.forEach((f, i) => {
      const [x, y] = this.startSpot(turn + slots[i] / kinds.length * 6.283);
      this.settle(f, x, y, 4);
      f.angle = f.want = Math.atan2(SIZE / 2 - y, SIZE / 2 - x);
    });
  }

  get left() { return Math.max(0, this.duration - this.time); }
  points(f) { return f.area + f.blooms; }
  share(f) { return f.area / this.island.land; }
  ranking() { return [...this.figures].sort((a, b) => this.points(b) - this.points(a) || (a.outAt === b.outAt ? a.id - b.id : b.outAt - a.outAt)); }
  isLand(x, y) { return x >= 0 && y >= 0 && x < SIZE && y < SIZE && this.type[Math.floor(y) * SIZE + Math.floor(x)] === LAND; }

  startSpot(a) {
    for (let off = 0; off < 3.2; off += 0.15) for (const s of [1, -1]) for (let d = 42; d > 6; d -= 1.5) {
      const x = SIZE / 2 + Math.cos(a + off * s) * d, y = SIZE / 2 + Math.sin(a + off * s) * d;
      if (this.clear(x, y, 5)) return [x, y];
    }
    return this.randomLand();
  }
  /** Rundum nur Land und kein fremdes Grün? */
  clear(x, y, rad) {
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy > rad * rad) continue;
      if (!this.isLand(x + dx, y + dy) || this.owner[Math.floor(y + dy) * SIZE + Math.floor(x + dx)] >= 0) return false;
    }
    return true;
  }
  randomLand() {
    for (;;) {
      const i = Math.floor(this.random() * CELLS);
      if (this.type[i] === LAND) return [i % SIZE + 0.5, Math.floor(i / SIZE) + 0.5];
    }
  }

  setOwner(i, id) {
    const old = this.owner[i];
    if (old === id || this.type[i] !== LAND) return false;
    if (old >= 0) { this.figures[old].area--; if (this.bloom[i]) this.figures[old].blooms--; }
    this.bloom[i] = 0; this.owner[i] = id; this.since[i] = this.time;
    this.figures[id].area++;
    this.changed.push(i);
    return true;
  }
  /** Färbt eine Kreisfläche ein, gibt die Zahl neuer Felder zurück. */
  paint(f, x, y, rad) {
    let n = 0;
    for (let cy = Math.max(0, Math.floor(y - rad)); cy <= Math.min(SIZE - 1, y + rad); cy++) for (let cx = Math.max(0, Math.floor(x - rad)); cx <= Math.min(SIZE - 1, x + rad); cx++)
      if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) <= rad && this.setOwner(cy * SIZE + cx, f.id)) n++;
    return n;
  }
  settle(f, x, y, rad) {
    this.paint(f, x, y, rad);
    this.placeAt(f, x, y);
  }
  placeAt(f, x, y) {
    f.x = f.px = x; f.y = f.py = y; f.cell = Math.floor(y) * SIZE + Math.floor(x);
    f.brain = null;
  }

  /* ---------- Zeitschritt ---------- */
  step(dt) {
    if (this.over) return;
    this.time += dt;
    for (const f of this.figures) if (f.bot && f.dead <= 0) think(this, f, dt);
    for (const f of this.figures) this.move(f, dt);
    this.stepItems(dt);
    this.bloomClock += dt;
    if (this.bloomClock >= 0.25) { this.bloomClock = 0; this.stepBlooms(); }
    const me = this.figures[0], decided = !this.restart && this.mode === 'night' && (me.outAt < Infinity || this.figures.every(f => f === me || f.outAt < Infinity));
    if (decided || this.time >= this.duration || (this.mode === 'quiet' && this.share(me) >= QUIET_GOAL)) {
      this.over = true; this.events.push({ type: 'end' });
    }
  }

  move(f, dt) {
    f.px = f.x; f.py = f.y;
    if (f.dead > 0) { f.dead -= dt; if (f.dead <= 0) this.revive(f); return; }
    f.dew = Math.max(0, f.dew - dt); f.fog = Math.max(0, f.fog - dt);
    if (!f.moving) return;
    const pace = f.bot ? LEVELS[this.level].pace * (f.brain?.pace ?? 1) : 1;
    const v = this.speed * pace * (f.dew > 0 ? 1.45 : 1) * (1 + WIND * f.rush);
    // Bei hohem Tempo in kleinen Schritten, damit kein Feld übersprungen wird
    for (let n = Math.ceil(v * dt / 0.3), k = 0; k < n && f.dead <= 0; k++) this.advance(f, v * dt / n, dt / n);
  }
  advance(f, v, dt) {
    const max = this.speed * dt;
    f.angle += Math.max(-max, Math.min(max, turnTo(f.angle, f.want)));
    if (this.disc && this.glide(f, v, dt)) return;
    f.rush = Math.max(0, f.rush - dt / 0.35);
    const slide = this.edge(f); if (slide !== null) f.angle = slide;
    // Enge Stellen: kleinste freie Abweichung suchen
    for (let off = 0; off <= 1.9; off += 0.16) for (const s of off ? [f.side || 1, -(f.side || 1)] : [1]) {
      const a = f.angle + off * s, cx = Math.cos(a), cy = Math.sin(a), len = v * Math.max(0.45, Math.cos(off));
      if (this.open(f.x + cx * 0.5, f.y + cy * 0.5) && this.isLand(f.x + cx * len, f.y + cy * len)) {
        if (off) f.side = s;
        this.travel(f, f.x + cx * len, f.y + cy * len);
        return;
      }
    }
  }

  /** Frei für die Bewegung. Der Rand der runden Insel zählt nicht als Hindernis, um ihn kümmert sich glide(). */
  open(x, y) { return this.isLand(x, y) || (this.disc && Math.hypot(x - SIZE / 2, y - SIZE / 2) > RIM); }
  /** Runde Insel: am Ufer entlanggleiten und dabei schneller werden. Gibt false zurück, wenn f nicht am Rand ist. */
  glide(f, v, dt) {
    const C = SIZE / 2, x = f.x - C, y = f.y - C, at = Math.atan2(y, x);
    const keep = !f.bot && f.rush > 0 && Math.hypot(x, y) > RIM - 0.05 && this.keepsGliding(f, at);
    if (!keep && Math.hypot(x + Math.cos(f.angle) * v, y + Math.sin(f.angle) * v) <= RIM) return false;
    // Neu am Rand: dorthin, wohin gelenkt wird. Gerade aufs Meer zu entscheidet der Schwung, stehen bleibt niemand.
    const side = Math.sin(f.want - at), s = keep ? f.side : Math.abs(side) >= 0.17 ? Math.sign(side) : f.rush > 0 && f.side || Math.sign(Math.sin(f.angle - at)) || 1;
    if (!keep) f.hold = f.want;
    if (s !== f.side) f.rush = 0;
    f.side = s; f.rush = Math.min(1, f.rush + dt / 0.6);
    const to = at + s * v / RIM, cx = Math.cos(to), cy = Math.sin(to);
    f.angle = to + s * Math.PI / 2;
    this.travel(f, C + cx * RIM, C + cy * RIM);
    // Den schmalen Streifen bis zum Wasser mitnehmen, sonst bliebe er kahl
    const outer = Math.floor(C + cy * (DISC + 0.1)) * SIZE + Math.floor(C + cx * (DISC + 0.1));
    if (f.line.length && f.dead <= 0 && this.type[outer] === LAND && this.owner[outer] !== f.id) this.enter(f, outer);
    return true;
  }

  /** Am Rand ist man oft schneller als der eigene Daumen. Darum zählt nur bewusstes Umlenken:
      f.hold merkt sich die letzte Lenkrichtung, die noch nach vorn zeigte. */
  keepsGliding(f, at) {
    const s = f.side, forward = Math.sin(f.want - at) * s >= 0, outward = Math.cos(f.want - at) >= 0;
    if (forward && outward) { f.hold = f.want; return true; }
    const turned = turnTo(f.hold, f.want) * s;      // positiv: in Fahrtrichtung mitgedreht
    if (forward) return Math.abs(turned) < 0.12;     // nach innen gelenkt: Rand verlassen
    return outward ? turned > -0.6 : Math.abs(turned) < 0.6;
  }

  /** Richtung entlang eines Hindernisses vor der Figur, oder null. Glättet die Stufen des Rasters. */
  edge(f) {
    if (this.open(f.x + Math.cos(f.angle) * 0.9, f.y + Math.sin(f.angle) * 0.9)) return null;
    let nx = 0, ny = 0;
    for (let cy = Math.floor(f.y) - 2; cy <= f.y + 2; cy++) for (let cx = Math.floor(f.x) - 2; cx <= f.x + 2; cx++) {
      const dx = cx + 0.5 - f.x, dy = cy + 0.5 - f.y, d2 = dx * dx + dy * dy;
      if (d2 < 6.8 && !this.open(cx + 0.5, cy + 0.5)) { nx += dx / d2; ny += dy / d2; }
    }
    const l = Math.hypot(nx, ny);
    if (!l) return null;
    nx /= l; ny /= l;
    const side = nx * Math.sin(f.want) - ny * Math.cos(f.want);
    if (Math.abs(side) < 0.17) return null; // fast senkrecht dagegen: anhalten
    const s = Math.sign(side); f.side = s;
    return Math.atan2(s * nx - ny * 0.25, -s * ny - nx * 0.25);
  }

  travel(f, x, y) {
    const from = f.cell, to = Math.floor(y) * SIZE + Math.floor(x);
    f.x = x; f.y = y; f.cell = to;
    if (from !== to) {
      const fx = from % SIZE, tx = to % SIZE, fy = (from - fx) / SIZE, ty = (to - tx) / SIZE;
      if (fx !== tx && fy !== ty) { // schräg: Zwischenfeld mitnehmen, damit Fäden keine Lücken haben
        const a = fy * SIZE + tx, b = ty * SIZE + fx;
        if (this.type[a] === LAND) this.enter(f, a); else if (this.type[b] === LAND) this.enter(f, b);
      }
      this.enter(f, to);
    } else if (this.owner[to] !== f.id && !f.line.length) this.enter(f, to); // Boden unter den Füßen verloren
    if (f.line.length) {
      const last = f.path[f.path.length - 1];
      if (!last || Math.hypot(last.x - x, last.y - y) > 0.35) f.path.push({ x, y });
    }
  }

  enter(f, i) {
    const t = this.trail[i];
    if (t >= 0 && t !== f.id && this.figures[t].fog <= 0) this.extinguish(this.figures[t], f);
    if (this.owner[i] === f.id) { if (f.line.length) this.claim(f); return; }
    if (this.trail[i] === f.id) return;
    if (!f.line.length) f.path = [{ x: f.px, y: f.py }];
    if (this.trail[i] < 0) this.trail[i] = f.id;
    f.line.push(i);
    if (f.line.length > this.maxLine) {
      if (!f.fading) { f.fading = true; this.events.push({ type: 'fade', id: f.id }); }
      const old = f.line.shift(); if (this.trail[old] === f.id) this.trail[old] = -1;
      while (f.path.length > 1 && this.trail[Math.floor(f.path[0].y) * SIZE + Math.floor(f.path[0].x)] !== f.id) f.path.shift();
    }
  }

  clearLine(f) {
    for (const i of f.line) if (this.trail[i] === f.id) this.trail[i] = this.figures.find(o => o !== f && o.line.includes(i))?.id ?? -1;
    f.line = []; f.path = []; f.fading = false;
  }

  /** Faden geschlossen: Faden und alles Umrundete gehört jetzt f. */
  claim(f) {
    const cells = [];
    for (const i of f.line) if (this.setOwner(i, f.id)) cells.push(i);
    this.clearLine(f);
    const seen = this.outside(f.id);
    for (let i = 0; i < CELLS; i++) if (!seen[i] && this.setOwner(i, f.id)) cells.push(i);
    for (const [n, feature] of this.island.features.entries()) {
      if (f.circled.has(n) || feature.cells.some(i => seen[i])) continue;
      f.circled.add(n);
      if (feature.kind === POND) { f.stats.ponds++; f.dew = ITEMS.dew; this.events.push({ type: 'pond', id: f.id, x: feature.x, y: feature.y }); }
      else f.stats.rocks++;
    }
    f.stats.loops++; f.stats.biggest = Math.max(f.stats.biggest, cells.length);
    this.events.push({ type: 'claim', id: f.id, cells, x: f.x, y: f.y });
    this.checkDisplaced(f);
  }
  /** Alle Felder, die man vom Meer aus erreicht, ohne das Grün von id zu betreten. */
  outside(id) {
    const { reached: seen, queue, owner } = this;
    seen.fill(0); seen[0] = 1; queue[0] = 0;
    for (let head = 0, tail = 1; head < tail; head++) {
      const i = queue[head], x = i % SIZE;
      if (x > 0 && !seen[i - 1] && owner[i - 1] !== id) { seen[i - 1] = 1; queue[tail++] = i - 1; }
      if (x < SIZE - 1 && !seen[i + 1] && owner[i + 1] !== id) { seen[i + 1] = 1; queue[tail++] = i + 1; }
      if (i >= SIZE && !seen[i - SIZE] && owner[i - SIZE] !== id) { seen[i - SIZE] = 1; queue[tail++] = i - SIZE; }
      if (i < CELLS - SIZE && !seen[i + SIZE] && owner[i + SIZE] !== id) { seen[i + SIZE] = 1; queue[tail++] = i + SIZE; }
    }
    return seen;
  }
  checkDisplaced(by) { for (const o of this.figures) if (o !== by && o.area === 0 && o.dead <= 0) this.extinguish(o, by); }

  /** o erlischt durch by: Alles Grün von o geht an by. */
  extinguish(o, by) {
    if (o.dead > 0) return;
    this.clearLine(o);
    const cells = [];
    if (o.area) for (let i = 0; i < CELLS; i++) if (this.owner[i] === o.id && this.setOwner(i, by.id)) cells.push(i);
    o.dew = o.fog = o.rush = 0; o.stats.deaths++;
    if (this.restart) o.dead = DEAD_TIME; else { o.dead = Infinity; o.outAt = this.time; }
    by.stats.hits++; by.stats.taken += cells.length;
    this.events.push({ type: 'out', id: o.id, by: by.id, x: o.x, y: o.y, cells });
  }

  /** Neuanfang an einer freien Stelle, möglichst weit weg von den anderen. */
  revive(f) {
    f.dead = 0;
    let best = -1, spot = null;
    for (let n = 0; n < 120; n++) {
      const [x, y] = this.randomLand();
      let near = 99;
      for (const o of this.figures) if (o !== f && o.dead <= 0) near = Math.min(near, Math.hypot(o.x - x, o.y - y));
      const score = Math.min(near, 25) + (this.clear(x, y, 4) ? 50 : 0);
      if (score > best) { best = score; spot = [x, y]; }
    }
    this.settle(f, ...spot, 4);
    this.checkDisplaced(f);
    this.events.push({ type: 'back', id: f.id, x: f.x, y: f.y });
  }

  stepBlooms() {
    for (let i = 0; i < CELLS; i++) {
      const o = this.owner[i];
      if (o < 0 || this.bloom[i] || this.time - this.since[i] < BLOOM_MIN + cellNoise(i) * BLOOM_SPREAD) continue;
      this.bloom[i] = 1; this.figures[o].blooms++; this.changed.push(i);
    }
    for (const f of this.figures) f.stats.maxBlooms = Math.max(f.stats.maxBlooms, f.blooms);
  }

  stepItems(dt) {
    this.itemClock -= dt;
    if (this.itemClock <= 0) {
      this.itemClock = ITEM_EVERY;
      if (this.items.length < MAX_ITEMS) {
        const [x, y] = this.randomLand(), roll = this.random();
        this.items.push({ kind: roll < 0.42 ? 'dew' : roll < 0.74 || this.mode === 'quiet' ? 'spore' : 'fog', x, y, born: this.time });
      }
    }
    for (const f of this.figures) {
      if (f.dead > 0) continue;
      const n = this.items.findIndex(it => Math.hypot(it.x - f.x, it.y - f.y) < 1.5);
      if (n < 0) continue;
      const [it] = this.items.splice(n, 1);
      f.stats[it.kind]++;
      this.events.push({ type: 'item', id: f.id, kind: it.kind, x: it.x, y: it.y });
      if (it.kind === 'spore') {
        this.paint(f, f.x, f.y, 5);
        if (f.line.length) this.claim(f); else this.checkDisplaced(f);
      } else f[it.kind] = ITEMS[it.kind];
    }
  }
}
