/* Wildwuchs – Verhalten der Gegner. Jede Art hat eigene Vorlieben, die Stufe bestimmt, wie wach alle sind. */
const SIZE = 128, CELLS = SIZE * SIZE, LAND = 1;
const DIRS = [1, -1, SIZE, -SIZE];

export const BOT_KINDS = ['snail', 'moth', 'beetle', 'cricket', 'spider'];
export const LEVELS = {
  calm:  { pace: 0.88, react: 0.30, sight: 0.55, nerve: 0.55 },
  awake: { pace: 0.97, react: 0.16, sight: 1, nerve: 1 },
  wild:  { pace: 1.03, react: 0.09, sight: 1.35, nerve: 1.3 },
};
/* depth/width: Größe der Runden · care: wie früh sie umkehren · nerve: wie gern sie jagen
   sight: wie weit sie Fäden sehen · greed: wie weit sie für Fundstücke fliegen · jitter: Flattern */
const TRAITS = {
  glowworm: { depth: [7, 14], width: [7, 14], care: 1.1, nerve: 0.7, sight: 14, greed: 12, jitter: 0, pace: 1 },
  snail:    { depth: [4, 8], width: [6, 11], care: 1.7, nerve: 0.2, sight: 6, greed: 5, jitter: 0, pace: 0.93 },
  moth:     { depth: [6, 13], width: [5, 12], care: 0.9, nerve: 0.5, sight: 10, greed: 26, jitter: 0.55, pace: 1.02 },
  beetle:   { depth: [6, 12], width: [5, 9], care: 0.8, nerve: 1.5, sight: 24, greed: 6, jitter: 0, pace: 1 },
  cricket:  { depth: [13, 22], width: [10, 18], care: 0.95, nerve: 0.4, sight: 9, greed: 10, jitter: 0.08, pace: 1.04 },
  spider:   { depth: [4, 9], width: [5, 9], care: 1.3, nerve: 1.2, sight: 15, greed: 7, jitter: 0, pace: 0.98, homebody: true },
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const point = i => ({ x: i % SIZE + 0.5, y: Math.floor(i / SIZE) + 0.5 });

export function think(round, f, dt) {
  const T = TRAITS[f.kind], L = LEVELS[round.level];
  const b = f.brain ??= { clock: round.random() * L.react, mode: 'plan', goals: [], field: null, stuck: 0, best: Infinity, pace: T.pace, phase: round.random() * 6 };
  b.clock -= dt;
  if (b.clock > 0) return;
  b.clock = L.react * (0.8 + round.random() * 0.4) * 9 / round.speed; // schnelleres Spiel, schnellere Reaktion

  const out = f.line.length > 0;
  let home = 0;
  if (out) {
    b.field = homeField(round, f.id, b.field);
    home = b.field[f.cell] < 0 ? 40 : b.field[f.cell];
    if (b.mode !== 'home' && (inDanger(round, f, home, T) || f.line.length > (T.depth[1] + T.width[1]) * 2.4 || round.left * round.speed < home * 1.3 + 4)) b.mode = 'home';
  } else if (b.mode === 'home') { b.mode = 'plan'; b.goals = []; }
  if (b.mode === 'home') { steer(round, f, homeward(round, f, b.field), 0); return; }

  const prey = findPrey(round, f, T, L);
  if (prey) { b.goals = []; steer(round, f, prey, 0); return; }

  const item = nearest(round.items, f, T.greed);
  if (item) { b.goals = []; steer(round, f, item, T.jitter * 0.4); return; }

  if (!b.goals.length) {
    if (out) { b.mode = 'home'; steer(round, f, homeward(round, f, b.field), 0); return; }
    b.goals = planLoop(round, f, T); b.best = Infinity; b.stuck = 0;
  }
  const goal = b.goals[0], d = dist(goal, f);
  if (d < b.best - 0.3) { b.best = d; b.stuck = 0; } else b.stuck += L.react;
  if (d < 1.6 || b.stuck > 1.5) { b.goals.shift(); b.best = Infinity; b.stuck = 0; }
  steer(round, f, goal, T.jitter * Math.sin(round.time * 5 + b.phase));
}

/** Feld für Feld der Abstand zum eigenen Grün, über begehbares Land. */
export function homeField(round, id, field) {
  field ??= new Int16Array(CELLS);
  field.fill(-1);
  const q = round.queue; let tail = 0;
  for (let i = 0; i < CELLS; i++) if (round.owner[i] === id) { field[i] = 0; q[tail++] = i; }
  for (let head = 0; head < tail; head++) for (const d of DIRS) {
    const n = q[head] + d;
    if (n >= 0 && n < CELLS && field[n] < 0 && round.type[n] === LAND) { field[n] = field[q[head]] + 1; q[tail++] = n; }
  }
  return field;
}

function homeward(round, f, field) {
  let near = null, best = Infinity;
  for (let i = 0; i < CELLS; i++) if (round.owner[i] === f.id) {
    const d = (i % SIZE + 0.5 - f.x) ** 2 + (Math.floor(i / SIZE) + 0.5 - f.y) ** 2;
    if (d < best) { best = d; near = i; }
  }
  if (near !== null && inSight(round, f, point(near))) return point(near);
  let i = f.cell; // sonst dem Abstandsfeld folgen, das führt um Buchten herum
  for (let n = 0; n < 4; n++) for (const d of DIRS) if (field[i + d] >= 0 && field[i + d] < field[i]) { i += d; break; }
  return point(i);
}

function inSight(round, a, b) {
  const n = Math.ceil(dist(a, b) * 2);
  for (let k = 1; k < n; k++) if (!round.isLand(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)) return false;
  return true;
}

function inDanger(round, f, home, T) {
  if (f.fog > home / (round.speed * 0.9)) return false;
  for (const e of round.figures) {
    if (e === f || e.dead > 0) continue;
    let near = dist(e, f);
    for (let k = 0; k < f.line.length; k += 3) near = Math.min(near, dist(point(f.line[k]), e));
    if (near < home * T.care * 0.75 + 2) return true;
  }
  return false;
}

function findPrey(round, f, T, L) {
  let best = T.sight * L.sight, target = null;
  for (const e of round.figures) {
    if (e === f || e.dead > 0 || e.fog > 0 || !e.line.length) continue;
    const escape = dist(point(e.line[0]), e) + 2;
    for (let k = 0; k < e.line.length; k += 2) {
      const p = point(e.line[k]), d = dist(p, f);
      if (d >= best || d > escape * T.nerve * L.nerve) continue;
      if (T.homebody && f.line.length > 14) continue;
      best = d; target = p;
    }
  }
  return target;
}

function nearest(list, f, range) {
  let best = range, hit = null;
  for (const it of list) { const d = dist(it, f); if (d < best) { best = d; hit = it; } }
  return hit;
}

/** Sucht eine Richtung mit viel freiem Land und legt zwei Wegpunkte fest. */
function planLoop(round, f, T) {
  const r = round.random, depth = T.depth[0] + r() * (T.depth[1] - T.depth[0]), width = (T.width[0] + r() * (T.width[1] - T.width[0])) * (r() < 0.5 ? -1 : 1);
  let best = -Infinity, goals = null;
  for (let k = 0; k < 10; k++) {
    const a = (k + r()) / 10 * 6.283, cx = Math.cos(a), cy = Math.sin(a);
    let d = 0, gain = 0, outside = 0;
    for (; d < 90 && outside < depth; d++) {
      const x = f.x + cx * (d + 1), y = f.y + cy * (d + 1);
      if (!round.isLand(x, y)) break;
      const o = round.owner[Math.floor(y) * SIZE + Math.floor(x)];
      if (o !== f.id) { outside++; gain += o >= 0 ? 1.15 : 1; }
    }
    if (outside < 2) continue;
    const score = gain * 2 - (d - outside) * 0.7 + r() * 7;
    if (score <= best) continue;
    const A = { x: f.x + cx * d, y: f.y + cy * d };
    let w = width;
    while (Math.abs(w) > 2 && !round.isLand(A.x - cy * w, A.y + cx * w)) w *= 0.8;
    best = score; goals = [A, { x: A.x - cy * w, y: A.y + cx * w }];
  }
  if (goals) return goals;
  const [x, y] = round.randomLand();
  return [{ x, y }];
}

function steer(round, f, goal, wobble) {
  const a = Math.atan2(goal.y - f.y, goal.x - f.x) + wobble;
  for (const off of [0, 0.35, 0.7, 1.05, 1.4, 1.9, 2.5]) for (const s of off ? [f.side || 1, -(f.side || 1)] : [1]) {
    const cx = Math.cos(a + off * s), cy = Math.sin(a + off * s);
    if (round.isLand(f.x + cx * 1.1, f.y + cy * 1.1) && (off > 1.2 || round.isLand(f.x + cx * 2.4, f.y + cy * 2.4))) { f.want = a + off * s; return; }
  }
  f.want = a;
}
