/* Wildwuchs – Zeichnen. Boden und Bewuchs liegen auf zwei großen Bildern, neu gemalt werden nur geänderte Kacheln. */
import { SIZE, CELLS, DISC, LAND, POND, ROCK, SEA, DURATION, cellNoise, rng } from './core.js';
import { KINDS, drawCreature, drawTuft } from './creatures.js';
import { PLANT, DEFAULT_PLANT, drawFlower } from './plants.js';

const PX = 16, TILE = 8, TILES = SIZE / TILE;         // Pixel je Feld, Felder je Kachel
const TUFT = 44, VARIANTS = 6, TILES_PER_FRAME = 14;
const SEA_COLOR = '#0a1c2c';

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const blob = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); };

export class View {
  constructor(el) {
    this.el = el; this.c = el.getContext('2d', { alpha: false });
    this.ground = canvas(SIZE * PX); this.moss = canvas(SIZE * PX);
    this.g = this.ground.getContext('2d'); this.m = this.moss.getContext('2d');
    this.cam = { x: SIZE / 2, y: SIZE / 2, zoom: 1 }; this.shake = 0; this.clock = 0;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.onrestore = null; this.restoring = 0;
    for (const cv of [el, this.ground, this.moss]) this.guard(cv);
    this.buildSprites();
    this.resize();
  }
  /** Verliert das Gerät seinen Grafikspeicher (lange im Hintergrund), sind alle Bilder leer: neu malen. */
  guard(cv) {
    cv.addEventListener('contextrestored', () => {
      clearTimeout(this.restoring);
      this.restoring = setTimeout(() => {
        this.buildSprites();
        if (this.round) { this.buildFlowers(); this.paintGround(); this.paintAll(); }
        this.onrestore?.();
      }, 50);
    });
    return cv;
  }
  buildSprites() {
    this.tufts = {}; this.glow = {};
    const r = rng(7);
    for (const kind in KINDS) {
      this.tufts[kind] = Array.from({ length: VARIANTS }, () => {
        const t = canvas(TUFT), c = t.getContext('2d'); c.translate(TUFT / 2, TUFT / 2); c.scale(TUFT / 2, TUFT / 2); drawTuft(c, kind, r); return t;
      });
      const g = canvas(128), c = g.getContext('2d'), grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      const [R, G, B] = [1, 3, 5].map(i => parseInt(KINDS[kind].color.slice(i, i + 2), 16));
      grad.addColorStop(0, `rgba(${R},${G},${B},.55)`); grad.addColorStop(0.4, `rgba(${R},${G},${B},.18)`); grad.addColorStop(1, `rgba(${R},${G},${B},0)`);
      c.fillStyle = grad; c.fillRect(0, 0, 128, 128); this.glow[kind] = g;
    }
  }
  resize() {
    const box = this.el.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, Math.round(box.width * dpr)); this.h = Math.max(1, Math.round(box.height * dpr)); this.dpr = dpr;
    if (this.el.width !== this.w || this.el.height !== this.h) { this.el.width = this.w; this.el.height = this.h; }
  }

  /** Neue Runde vorbereiten. */
  start(round, bloomId) {
    this.round = round; this.sparks = []; this.waves = []; this.texts = []; this.shake = 0;
    this.dirty = new Set(); round.changed.length = 0;
    this.bloomId = bloomId; this.buildFlowers();
    this.paintGround(); this.paintAll();
    const r = rng(round.seed);
    this.flies = Array.from({ length: this.calm.matches ? 14 : 46 }, () => ({ x: r() * SIZE, y: r() * SIZE, p: r() * 6.3, s: 0.4 + r() * 0.8 }));
    const me = round.figures[0]; this.cam.x = me.x; this.cam.y = me.y;
  }
  paintAll() { for (let ty = 0; ty < TILES; ty++) for (let tx = 0; tx < TILES; tx++) this.paintTile(tx, ty); }
  buildFlowers() {
    this.flowers = Object.fromEntries(Object.entries(KINDS).map(([kind, k]) => {
      const t = canvas(48), c = t.getContext('2d'); c.translate(24, 24);
      drawFlower(c, kind === 'glowworm' ? PLANT[this.bloomId] || DEFAULT_PLANT : { petals: 4 + Object.keys(KINDS).indexOf(kind), shape: 'round', a: k.bloom, b: k.light, core: k.dark }, 22);
      return [kind, t];
    }));
  }

  paintGround() {
    const { g, round } = this, { type, features } = round.island, r = rng(round.seed ^ 77), S = SIZE * PX;
    g.fillStyle = SEA_COLOR; g.fillRect(0, 0, S, S);
    const layer = (pick, rad, color, lift = 0) => {
      g.beginPath();
      for (let i = 0; i < CELLS; i++) if (pick(i)) blob(g, (i % SIZE + 0.5) * PX, (Math.floor(i / SIZE) + 0.5) * PX + lift, (rad + cellNoise(i) * 0.25) * PX);
      g.fillStyle = color; g.fill();
    };
    const solid = i => type[i] !== SEA, coast = i => type[i] !== SEA && [1, -1, SIZE, -SIZE].some(d => type[i + d] === SEA);
    // Wasser wird zum Ufer hin heller, dann Schaum, Sand, Erde
    if (round.disc) { // echte Kreise statt Felder
      const ring = (rad, color, lift = 0) => { g.beginPath(); g.arc(S / 2, S / 2 + lift, rad * PX, 0, 7); g.fillStyle = color; g.fill(); };
      ring(DISC + 5.2, '#0c2435'); ring(DISC + 3.4, '#103143'); ring(DISC + 2, '#1a4a58'); ring(DISC + 1.2, '#4f8a8c');
      ring(DISC + 0.6, '#241a14', 7); ring(DISC + 0.6, '#8a7350'); ring(DISC - 0.5, '#2c2a21');
    } else {
    layer(coast, 5.2, '#0c2435'); layer(coast, 3.4, '#103143'); layer(coast, 2, '#1a4a58');
    layer(coast, 1.35, '#4f8a8c'); layer(solid, 0.85, '#241a14', 7); layer(solid, 0.85, '#8a7350'); layer(i => type[i] !== SEA && !coast(i), 0.62, '#2c2a21');
    }
    // Erde: Flecken, Kiesel, Laub
    for (let i = 0; i < CELLS; i++) {
      if (type[i] !== LAND || coast(i)) continue;
      const x = (i % SIZE + r()) * PX, y = (Math.floor(i / SIZE) + r()) * PX, k = r();
      if (k < 0.3) { g.beginPath(); blob(g, x, y, PX * (0.35 + r() * 0.8)); g.fillStyle = r() < 0.5 ? 'rgba(20,24,20,.35)' : 'rgba(88,74,50,.2)'; g.fill(); }
      else if (k < 0.38) { g.beginPath(); blob(g, x, y, 1.5 + r() * 2.5); g.fillStyle = r() < 0.5 ? '#5d584a' : '#43443c'; g.fill(); }
      else if (k < 0.42) { g.save(); g.translate(x, y); g.rotate(r() * 6); g.beginPath(); g.ellipse(0, 0, 6, 2.6, 0, 0, 7); g.fillStyle = r() < 0.5 ? '#6e4a2a' : '#54522c'; g.fill(); g.restore(); }
      else if (k < 0.45) { g.strokeStyle = 'rgba(110,130,80,.5)'; g.lineWidth = 1.6; g.beginPath(); for (const d of [-4, 0, 4]) { g.moveTo(x, y); g.lineTo(x + d, y - 8); } g.stroke(); }
    }
    this.rocks = []; // liegen über dem Bewuchs, damit man sie immer sieht: siehe paintTile
    for (const f of features) {
      const inside = new Set(f.cells), pick = i => inside.has(i), cx = f.x * PX, cy = f.y * PX;
      if (f.kind === POND) {
        layer(pick, 1.05, '#1b1f1a'); layer(pick, 0.8, '#1f5e66'); layer(i => pick(i) && [1, -1, SIZE, -SIZE].every(d => inside.has(i + d)), 0.6, '#174a56');
        for (let n = 0; n < f.r * 1.4; n++) { // Seerosenblätter
          const a = r() * 6.3, d = Math.sqrt(r()) * f.r * 0.7 * PX, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, t = r() * 6;
          g.beginPath(); g.moveTo(x, y); g.arc(x, y, 5 + r() * 6, t, t + 5.6); g.fillStyle = r() < 0.5 ? '#3d7a4c' : '#2f6644'; g.fill();
          if (r() < 0.3) { g.save(); g.translate(x, y); drawFlower(g, { petals: 7, shape: 'point', a: '#f7e6ee', b: '#d79ab4', core: '#f4c64a' }, 7); g.restore(); }
        }
        g.strokeStyle = 'rgba(190,235,230,.25)'; g.lineWidth = 2;
        for (let n = 0; n < 3; n++) { g.beginPath(); g.arc(cx + (r() - 0.5) * f.r * PX, cy + (r() - 0.5) * f.r * PX, 6 + r() * 12, 3.6, 5.4); g.stroke(); }
      } else {
        const n = 8, pts = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283 + r() * 0.35, d = (f.r + 0.35) * PX * (0.85 + r() * 0.25); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.92]; });
        this.rocks.push({ x: f.x, y: f.y, r: f.r, pts });
      }
    }
  }
  paintRock(g, { x, y, pts }) {
    const cx = x * PX, cy = y * PX, poly = (dx, dy, k, color) => { g.beginPath(); for (const [x, y] of pts) g.lineTo(cx + (x - cx) * k + dx, cy + (y - cy) * k + dy); g.closePath(); g.fillStyle = color; g.fill(); };
    poly(3, 7, 1.08, 'rgba(8,12,12,.55)'); poly(0, 0, 1, '#4a5257'); poly(-2, -4, 0.8, '#6d777a'); poly(-4, -7, 0.45, '#8b9594');
    g.strokeStyle = 'rgba(20,26,28,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(...pts[1]); g.lineTo(cx, cy); g.lineTo(...pts[5]); g.stroke();
  }

  paintTile(tx, ty) {
    const { m, round } = this, { owner, bloom, figures } = round, x0 = tx * TILE, y0 = ty * TILE;
    m.save(); m.beginPath(); m.rect(x0 * PX, y0 * PX, TILE * PX, TILE * PX); m.clip();
    m.clearRect(x0 * PX, y0 * PX, TILE * PX, TILE * PX);
    if (round.disc) { m.save(); m.beginPath(); m.arc(SIZE / 2 * PX, SIZE / 2 * PX, (DISC + 0.35) * PX, 0, 7); m.clip(); } // Bewuchs endet genau am runden Ufer
    const cells = [];
    for (let y = Math.max(0, y0 - 2); y < Math.min(SIZE, y0 + TILE + 2); y++) for (let x = Math.max(0, x0 - 2); x < Math.min(SIZE, x0 + TILE + 2); x++) if (owner[y * SIZE + x] >= 0) cells.push(y * SIZE + x);
    const spot = i => { const n = cellNoise(i); return [(i % SIZE + 0.5 + (n - 0.5) * 0.7) * PX, (Math.floor(i / SIZE) + 0.5 + (((n * 57) % 1) - 0.5) * 0.7) * PX, n]; };
    if (cells.length) {
      // Dunkler Rand unter dem Rand des Bewuchses gibt Höhe
      for (const i of cells) if ([1, -1, SIZE, -SIZE].some(d => owner[i + d] !== owner[i])) {
        const [x, y] = spot(i); m.beginPath(); m.arc(x, y + 3, PX * 0.98, 0, 7); m.fillStyle = KINDS[figures[owner[i]].kind].dark; m.fill();
      }
      for (const i of cells) { m.fillStyle = KINDS[figures[owner[i]].kind].color; m.fillRect((i % SIZE) * PX, Math.floor(i / SIZE) * PX, PX, PX); } // keine Lücken
      for (const i of cells) { const [x, y, n] = spot(i), d = PX * (1.7 + ((n * 13) % 1) * 0.5); m.drawImage(this.tufts[figures[owner[i]].kind][Math.floor(n * 997) % VARIANTS], x - d / 2, y - d / 2, d, d); }
      for (const i of cells) if (bloom[i]) {
        const [x, y, n] = spot(i), kind = figures[owner[i]].kind;
        if ((n * 31) % 1 < 0.42) { const d = PX * (1.15 + n * 0.7); m.drawImage(this.flowers[kind], x - d / 2, y - d / 2, d, d); }
        else { m.beginPath(); m.arc(x, y, PX * 0.16, 0, 7); m.fillStyle = KINDS[kind].bloom; m.fill(); }
      }
    }
    if (round.disc) m.restore();
    for (const o of this.rocks) if (o.x + o.r + 1.5 > x0 && o.x - o.r - 1.5 < x0 + TILE && o.y + o.r + 1.5 > y0 && o.y - o.r - 1.5 < y0 + TILE) this.paintRock(m, o);
    m.restore();
  }

  markChanges() {
    const { changed } = this.round;
    for (const i of changed) {
      const x = i % SIZE, y = Math.floor(i / SIZE); // Büschel ragen in Nachbarkacheln
      for (const yy of [y - 2, y + 2]) for (const xx of [x - 2, x + 2]) if (xx >= 0 && yy >= 0 && xx < SIZE && yy < SIZE) this.dirty.add(Math.floor(yy / TILE) * TILES + Math.floor(xx / TILE));
    }
    changed.length = 0;
    if (!this.dirty.size) return;
    // Sichtbare Kacheln zuerst, der Rest über die nächsten Bilder verteilt
    const cx = this.cam.x / TILE, cy = this.cam.y / TILE, order = [...this.dirty].sort((a, b) => Math.hypot(a % TILES - cx, Math.floor(a / TILES) - cy) - Math.hypot(b % TILES - cx, Math.floor(b / TILES) - cy));
    for (const t of order.slice(0, TILES_PER_FRAME)) { this.dirty.delete(t); this.paintTile(t % TILES, Math.floor(t / TILES)); }
  }

  /** Effekt zu einem Ereignis der Runde. */
  effect(e) {
    const f = this.round.figures[e.id], calm = this.calm.matches;
    const burst = (x, y, n, color, v) => { for (let i = 0; i < (calm ? n / 4 : n) && this.sparks.length < 260; i++) { const a = Math.random() * 6.283, s = v * (0.3 + Math.random()); this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, fade: 0.8 + Math.random() * 1.1, r: 0.1 + Math.random() * 0.18, color }); } };
    if (e.type === 'claim' && e.cells.length) {
      if (!calm) this.waves.push({ cells: e.cells, x: e.x, y: e.y, t: 0, color: KINDS[f.kind].light });
      if (e.id === 0 && !this.round.demo) this.texts.push({ text: `+${e.cells.length}`, x: e.x, y: e.y - 1.5, t: 0, big: e.cells.length > 150 });
    }
    if (e.type === 'out') {
      if (!calm && e.cells.length) this.waves.push({ cells: e.cells, x: e.x, y: e.y, t: 0, color: KINDS[this.round.figures[e.by].kind].light });
      burst(e.x, e.y, 34, KINDS[f.kind].light, 9); if (e.id === 0 && !calm && !this.round.demo) this.shake = 1; if (e.by === 0 && !this.round.demo) this.texts.push({ text: `${KINDS[f.kind].name} erlischt! +${e.cells.length}`, x: e.x, y: e.y - 1.5, t: 0, big: e.cells.length > 150 });
    }
    if (e.type === 'item' || e.type === 'pond') burst(e.x, e.y, 18, e.kind === 'spore' ? '#e7f08a' : e.kind === 'fog' ? '#ded7ff' : '#aeeaff', 6);
    if (e.type === 'back') burst(e.x, e.y, 12, KINDS[f.kind].light, 4);
  }

  frame(dt, alpha, drift) {
    const { c, w, h, round, cam } = this; this.clock += dt;
    this.markChanges();
    const me = round.figures[0], mix = (a, b) => a + (b - a) * alpha;
    // Kamera: folgt weich, zoomt mit wachsendem Gebiet leicht heraus
    const zoomTo = drift ? 0.86 : 1 / (1 + Math.min(0.3, round.share(me) * 0.7) + me.rush * 0.3), k = 1 - Math.exp(-dt * (me.dead > 0 ? 2.2 : 7 * round.speed / 9 * (1 + me.rush * 1.2)));
    const tx = drift ? SIZE / 2 + Math.cos(this.clock * 0.05) * 20 : mix(me.px, me.x), ty = drift ? SIZE / 2 + Math.sin(this.clock * 0.07) * 20 : mix(me.py, me.y);
    cam.x += (tx - cam.x) * (drift ? 1 - Math.exp(-dt) : k); cam.y += (ty - cam.y) * (drift ? 1 - Math.exp(-dt) : k); cam.zoom += (zoomTo - cam.zoom) * (1 - Math.exp(-dt * 1.5));
    if (drift && this.calm.matches) { cam.x = cam.y = SIZE / 2; cam.zoom = zoomTo; }
    const s = Math.sqrt(w * h) / 36 * cam.zoom; this.scale = s;
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const jx = Math.sin(this.clock * 71) * this.shake * 0.35, jy = Math.cos(this.clock * 83) * this.shake * 0.35;
    const left = cam.x + jx - w / 2 / s, top = cam.y + jy - h / 2 / s;

    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = SEA_COLOR; c.fillRect(0, 0, w, h);
    c.setTransform(s, 0, 0, s, -left * s, -top * s);
    // Nur den sichtbaren Ausschnitt der großen Bilder kopieren
    const x0 = Math.max(0, left), y0 = Math.max(0, top), x1 = Math.min(SIZE, left + w / s), y1 = Math.min(SIZE, top + h / s);
    if (x1 > x0 && y1 > y0) for (const img of [this.ground, this.moss]) c.drawImage(img, x0 * PX, y0 * PX, (x1 - x0) * PX, (y1 - y0) * PX, x0, y0, x1 - x0, y1 - y0);
    const seen = (x, y, m = 2) => x > left - m && y > top - m && x < left + w / s + m && y < top + h / s + m;

    this.waves = this.waves.filter(o => (o.t += dt) < 1.4);
    for (const o of this.waves) {
      c.fillStyle = o.color;
      for (const i of o.cells) {
        const x = i % SIZE, y = Math.floor(i / SIZE), p = (o.t - Math.hypot(x - o.x, y - o.y) * 0.018) / 0.42;
        if (p <= 0 || p >= 1 || !seen(x, y)) continue;
        c.globalAlpha = Math.sin(p * Math.PI) * 0.5; c.fillRect(x, y, 1, 1);
      }
    }
    c.globalAlpha = 1;

    if (round.disc) this.drawWind();
    for (const f of round.figures) this.drawLine(f, mix(f.px, f.x), mix(f.py, f.y));
    for (const it of round.items) if (seen(it.x, it.y)) this.drawItem(it);
    for (const f of round.figures) {
      const x = mix(f.px, f.x), y = mix(f.py, f.y);
      if (f.dead > 0 || !seen(x, y, 6)) continue;
      const pulse = f.id ? 7 : 11 + Math.sin(this.clock * 3) * 0.6;
      c.globalCompositeOperation = 'lighter'; c.drawImage(this.glow[f.kind], x - pulse / 2, y - pulse / 2, pulse, pulse); c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(x, y); c.save(); c.translate(0.12, 0.3); c.beginPath(); c.ellipse(0, 0, 0.95, 0.7, 0, 0, 7); c.fillStyle = 'rgba(5,12,14,.35)'; c.fill(); c.restore();
      c.rotate(f.angle); c.scale(f.id ? 0.95 : 1.12, f.id ? 0.95 : 1.12);
      if (f.fog > 0) { c.globalAlpha = f.fog < 1.5 ? 0.35 + 0.35 * Math.abs(Math.sin(this.clock * 9)) : 0.7; }
      drawCreature(c, f.kind, this.clock + f.id); c.globalAlpha = 1;
      if (f.fog > 0) { c.beginPath(); c.arc(0, 0, 1.6, 0, 7); c.lineWidth = 0.14; c.strokeStyle = 'rgba(230,224,255,.7)'; c.setLineDash([0.5, 0.35]); c.lineDashOffset = -this.clock * 2; c.stroke(); c.setLineDash([]); }
      c.restore();
    }

    for (const p of this.flies) { // Glühpünktchen in der Luft
      const x = p.x + Math.sin(this.clock * 0.3 * p.s + p.p) * 3, y = p.y + Math.cos(this.clock * 0.23 * p.s + p.p * 2) * 3;
      if (!seen(x, y)) continue;
      c.globalAlpha = 0.18 + 0.4 * Math.max(0, Math.sin(this.clock * p.s * 1.7 + p.p)); c.fillStyle = '#eef7b0'; c.beginPath(); c.arc(x, y, 0.09, 0, 7); c.fill();
    }
    this.sparks = this.sparks.filter(p => (p.life -= dt * p.fade) > 0);
    for (const p of this.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 2; p.vy *= 1 - dt * 2; c.globalAlpha = p.life; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.r * (0.5 + p.life / 2), 0, 7); c.fill(); }
    c.globalAlpha = 1;

    // Morgenrot in der letzten halben Minute
    c.setTransform(1, 0, 0, 1, 0, 0);
    const dawn = round.mode === 'night' ? Math.max(0, Math.min(1, (round.time - (DURATION - 30)) / 30)) : 0;
    if (dawn > 0) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(255,150,96,${0.3 * dawn})`); g.addColorStop(1, `rgba(214,84,120,${0.12 * dawn})`); c.fillStyle = g; c.fillRect(0, 0, w, h); }

    this.texts = this.texts.filter(o => (o.t += dt) < 1.3);
    c.textAlign = 'center'; c.lineJoin = 'round';
    for (const o of this.texts) {
      const p = o.t / 1.3, size = (o.big ? 34 : 23) * this.dpr;
      c.globalAlpha = Math.min(1, (1 - p) * 2.5); c.font = `800 ${size}px "Alegreya Sans",sans-serif`;
      const half = c.measureText(o.text).width / 2 + 10 * this.dpr, x = Math.max(half, Math.min(w - half, (o.x - left) * s)), y = Math.max(110 * this.dpr, Math.min(h - 40 * this.dpr, (o.y - top) * s)) - p * 46 * this.dpr;
      c.lineWidth = size * 0.2; c.strokeStyle = '#12211c'; c.strokeText(o.text, x, y); c.fillStyle = '#f6f9c4'; c.fillText(o.text, x, y);
    }
    c.globalAlpha = 1;
    this.origin = { x: (mix(me.px, me.x) - left) * s / this.dpr, y: (mix(me.py, me.y) - top) * s / this.dpr };
  }

  drawLine(f, x, y) {
    if (!f.line.length || !f.path.length || f.dead > 0) return;
    const { c } = this, k = KINDS[f.kind];
    c.beginPath(); c.moveTo(f.path[0].x, f.path[0].y);
    for (const p of f.path) c.lineTo(p.x, p.y);
    c.lineTo(x, y); c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = f.fog > 0 ? 0.25 : 0.4; c.lineWidth = 1.05; c.strokeStyle = k.color; c.stroke();
    c.globalAlpha = f.fog > 0 ? 0.5 : 1; c.lineWidth = 0.34; c.strokeStyle = k.light; if (f.fog > 0) c.setLineDash([0.6, 0.6]); c.stroke(); c.setLineDash([]);
    // Lichtperlen wandern den Faden entlang
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = Math.floor(this.clock * 9) % 7; i < f.path.length; i += 7) blob(c, f.path[i].x, f.path[i].y, 0.2);
    c.fill(); c.globalAlpha = 1;
  }

  /** Uferwind: helle Striche ziehen ums Ufer, hinter schnellen Figuren wehen lange Schlieren. */
  drawWind() {
    const { c, round } = this, C = SIZE / 2, t = this.calm.matches ? 0 : this.clock;
    c.lineCap = 'round'; c.strokeStyle = '#d9f3ea';
    for (const [rad, dash, speed, alpha] of [[DISC + 1.5, [2.4, 5.6], 5, 0.4], [DISC + 2.5, [1.4, 8.6], 3.2, 0.22]]) {
      c.beginPath(); c.arc(C, C, rad, 0, 6.2832); c.setLineDash(dash); c.lineDashOffset = -t * speed; c.lineWidth = 0.16; c.globalAlpha = alpha; c.stroke();
    }
    c.setLineDash([]);
    for (const f of round.figures) {
      if (f.rush < 0.15 || f.dead > 0) continue;
      const a = Math.atan2(f.y - C, f.x - C), s = f.side || 1;
      for (let i = 0; i < 4; i++) {
        const from = a - s * (0.035 + i * 0.012), len = (0.05 + ((i * 7) % 4) * 0.02) * f.rush;
        c.beginPath(); c.arc(C, C, DISC - 1.7 + i * 0.75, from - s * len, from, s < 0); c.lineWidth = 0.17; c.globalAlpha = 0.75 * f.rush; c.stroke();
      }
    }
    c.globalAlpha = 1;
  }

  drawItem(it) {
    const { c } = this, t = this.clock, grow = Math.min(1, (this.round.time - it.born) * 3), bob = Math.sin(t * 3 + it.x) * 0.12;
    c.save(); c.translate(it.x, it.y + bob); c.scale(grow * 1.15, grow * 1.15);
    c.globalAlpha = 0.3 + Math.sin(t * 4) * 0.1; c.beginPath(); c.arc(0, 0, 1.35, 0, 7); c.fillStyle = it.kind === 'dew' ? '#9fe3ff' : it.kind === 'fog' ? '#cfc5ff' : '#e7f08a'; c.fill(); c.globalAlpha = 1;
    drawItemIcon(c, it.kind); c.restore();
  }

  /** Kleine Übersichtskarte, ein Pixel je Feld. */
  map(el) {
    const { round } = this, c = el.getContext('2d'), img = this.mapData ??= c.createImageData(SIZE, SIZE), d = img.data;
    const rgb = this.mapColors ??= Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, [1, 3, 5].map(i => parseInt(v.color.slice(i, i + 2), 16))]));
    for (let i = 0; i < CELLS; i++) {
      const o = round.owner[i], t = round.type[i], p = i * 4, col = o >= 0 ? rgb[round.figures[o].kind] : t === LAND ? [64, 60, 48] : t === ROCK ? [120, 130, 132] : t === POND ? [40, 110, 122] : null;
      if (col) { d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255; } else d[p + 3] = 0;
    }
    c.putImageData(img, 0, 0);
    for (const f of round.figures) if (f.dead <= 0) { c.beginPath(); c.arc(f.x, f.y, f.id ? 3 : 5, 0, 7); c.fillStyle = f.id ? KINDS[f.kind].dark : '#fff'; c.fill(); if (f.id) { c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke(); } }
  }
}

/** Fundstücke, etwa Radius 0,8. Auch für die Anzeige am Rand. */
export function drawItemIcon(c, kind) {
  c.lineJoin = 'round';
  if (kind === 'dew') {
    c.beginPath(); c.moveTo(0, -0.95); c.bezierCurveTo(0.25, -0.4, 0.68, -0.05, 0.62, 0.36); c.arc(0, 0.32, 0.62, 0.05, 3.09); c.bezierCurveTo(-0.68, -0.05, -0.25, -0.4, 0, -0.95);
    c.fillStyle = '#5cc4ee'; c.fill(); c.lineWidth = 0.13; c.strokeStyle = '#164b66'; c.stroke();
    c.beginPath(); c.ellipse(-0.22, 0.2, 0.12, 0.26, 0.3, 0, 7); c.fillStyle = '#eafaff'; c.fill();
  } else if (kind === 'spore') {
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72); c.lineWidth = 0.1; c.strokeStyle = '#6f7d1f'; c.stroke(); c.beginPath(); c.arc(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.17, 0, 7); c.fillStyle = '#f4f7b2'; c.fill(); }
    c.beginPath(); c.arc(0, 0, 0.42, 0, 7); c.fillStyle = '#cfe04a'; c.fill(); c.lineWidth = 0.12; c.strokeStyle = '#54661a'; c.stroke();
  } else {
    c.beginPath(); c.moveTo(-0.85, 0.3); c.bezierCurveTo(-0.8, -1.05, 0.8, -1.05, 0.85, 0.3); c.quadraticCurveTo(0.42, 0.05, 0, 0.3); c.quadraticCurveTo(-0.42, 0.05, -0.85, 0.3);
    c.fillStyle = '#cfc5ff'; c.fill(); c.lineWidth = 0.13; c.strokeStyle = '#4a3d8a'; c.stroke();
    for (const x of [-0.4, 0, 0.4]) { c.beginPath(); c.moveTo(x, 0.45); c.quadraticCurveTo(x + 0.15, 0.65, x, 0.88); c.lineWidth = 0.12; c.strokeStyle = '#e9e4ff'; c.stroke(); }
  }
}
