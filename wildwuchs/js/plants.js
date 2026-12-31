/* Wildwuchs – Herbarium: zwölf erfundene Pflanzen. Jede hat ein Ziel und lässt sich danach als eigene Blüte wählen.
   test(s): s = Ergebnis einer Runde, siehe result() in game.js */
export const PLANTS = [
  { id: 'sternmoos',    name: 'Sternmoos',        goal: 'Spiel eine Nacht bis zum Sonnenaufgang.',   test: s => s.night && !s.lost, petals: 6, shape: 'point', a: '#fff3c4', b: '#e9b93c', core: '#8a5a12' },
  { id: 'taukelch',     name: 'Taukelch',         goal: 'Sammle 3 Tautropfen in einer Runde.',        test: s => s.dew >= 3, petals: 5, shape: 'round', a: '#bfe9f5', b: '#4aa3c7', core: '#f6fbff' },
  { id: 'nebelfarn',    name: 'Nebelhaube',       goal: 'Sammle 2 Nebelkappen in einer Nacht.',       test: s => s.night && s.fog >= 2, petals: 9, shape: 'thin', a: '#e8e4f4', b: '#9d92c4', core: '#5b4f8c' },
  { id: 'mondviole',    name: 'Mondviole',        goal: 'Lass 400 Felder gleichzeitig blühen.',       test: s => s.maxBlooms >= 400, petals: 5, shape: 'heart', a: '#d3b6f2', b: '#7a4fc0', core: '#ffe27a' },
  { id: 'teichgloeck',  name: 'Windglöckchen',    goal: 'Gleite auf einer runden Insel 5 Sekunden am Stück am Rand.', test: s => s.glide >= 5, petals: 4, shape: 'round', a: '#8ce6e0', b: '#1c8f95', core: '#fdf7cf' },
  { id: 'bovist',       name: 'Riesenbovist',     goal: 'Erobere 350 Felder mit einer Schleife.',     test: s => s.biggest >= 350, petals: 12, shape: 'round', a: '#fbf3e3', b: '#cfae86', core: '#f1dfc2' },
  { id: 'irrnelke',     name: 'Irrlichtnelke',    goal: 'Lass in einer Nacht 5 Gegner erlöschen.',    test: s => s.night && s.hits >= 5, petals: 10, shape: 'heart', a: '#ff9d7a', b: '#d1372f', core: '#ffe9a8' },
  { id: 'stillkraut',   name: 'Stillkraut',       goal: 'Übersteh eine Nacht, ohne zu erlöschen.',    test: s => s.night && s.deaths === 0, petals: 7, shape: 'thin', a: '#d9f5c0', b: '#5aa648', core: '#fffbe0' },
  { id: 'morgenrose',   name: 'Morgenröschen',    goal: 'Gewinne eine Nacht.',                        test: s => s.night && s.rank === 1, petals: 8, shape: 'round', a: '#ffc9d6', b: '#e2577f', core: '#ffd866' },
  { id: 'felsenkrone',  name: 'Räuberkrone',      goal: 'Übernimm in einer Nacht 1.500 Felder von Gegnern.', test: s => s.night && s.taken >= 1500, petals: 8, shape: 'point', a: '#e6e0d2', b: '#a07c4a', core: '#d1442f' },
  { id: 'inselkoenigin', name: 'Inselkönigin',    goal: 'Halte am Morgen 40 % der Insel.',            test: s => s.night && s.share >= 0.4, petals: 13, shape: 'point', a: '#ffe06b', b: '#f08a24', core: '#6b2c12' },
  { id: 'wildstern',    name: 'Wildstern',        goal: 'Gewinne eine freie Insel auf Stufe Wild.',   test: s => s.night && s.rank === 1 && s.level === 'wild', petals: 5, shape: 'point', a: '#ff8ad1', b: '#7b1fa2', core: '#d8ff5e' },
];
export const PLANT = Object.fromEntries(PLANTS.map(p => [p.id, p]));
export const DEFAULT_PLANT = { petals: 5, shape: 'round', a: '#fff8d8', b: '#e8d27a', core: '#e0982a' };

/** Blüte mit Radius r um den Nullpunkt. */
export function drawFlower(c, p, r) {
  const layers = p.petals > 8 ? 2 : 1;
  for (let l = 0; l < layers; l++) {
    const len = r * (l ? 0.66 : 1), n = p.petals;
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate((i + l * 0.5) / n * Math.PI * 2);
      const w = Math.min(0.5, 2.1 / n) * len * (p.shape === 'thin' ? 0.6 : 1.12);
      c.beginPath(); c.moveTo(len * 0.12, 0);
      if (p.shape === 'point') { c.quadraticCurveTo(len * 0.5, -w * 1.3, len, 0); c.quadraticCurveTo(len * 0.5, w * 1.3, len * 0.12, 0); }
      else if (p.shape === 'heart') { c.bezierCurveTo(len * 0.35, -w * 1.5, len * 1.05, -w * 1.2, len * 0.86, 0); c.bezierCurveTo(len * 1.05, w * 1.2, len * 0.35, w * 1.5, len * 0.12, 0); }
      else { c.bezierCurveTo(len * 0.4, -w * 1.25, len, -w * 1.25, len, 0); c.bezierCurveTo(len, w * 1.25, len * 0.4, w * 1.25, len * 0.12, 0); }
      c.fillStyle = l ? p.b : p.a; c.fill();
      c.lineWidth = r * 0.05; c.strokeStyle = p.b; c.stroke();
      if (!l) { c.beginPath(); c.moveTo(len * 0.2, 0); c.lineTo(len * 0.62, 0); c.lineWidth = r * 0.07; c.lineCap = 'round'; c.stroke(); }
      c.restore();
    }
  }
  c.beginPath(); c.arc(0, 0, r * 0.24, 0, 7); c.fillStyle = p.core; c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(Math.cos(i * 1.257) * r * 0.13, Math.sin(i * 1.257) * r * 0.13, r * 0.035, 0, 7); c.fill(); }
}

/** Ganze Pflanze mit Stiel und Blättern für das Herbarium, passt in ein Feld von w × h. */
export function drawPlant(c, p, w, h, seed = 0) {
  const x = w / 2, top = h * 0.33, r = Math.min(w, h) * 0.25, bend = (seed % 2 ? 1 : -1) * w * 0.07;
  c.beginPath(); c.moveTo(x - bend, h * 0.96); c.quadraticCurveTo(x + bend * 2, h * 0.65, x, top);
  c.lineWidth = Math.max(1.5, w * 0.022); c.strokeStyle = '#4c6b34'; c.lineCap = 'round'; c.stroke();
  for (let i = 0; i < 2 + seed % 3; i++) {
    const s = i % 2 ? 1 : -1;
    c.save(); c.translate(x + bend * (0.55 - i * 0.1), h * (0.85 - i * 0.11)); c.rotate(s > 0 ? -0.5 - i * 0.1 : Math.PI + 0.5 + i * 0.1);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 0.13, -h * 0.07, w * 0.27, 0); c.quadraticCurveTo(w * 0.13, h * 0.05, 0, 0);
    c.fillStyle = i % 2 ? '#6d8c45' : '#587a3a'; c.fill(); c.restore();
  }
  c.save(); c.translate(x, top); c.rotate(seed * 0.3); drawFlower(c, p, r); c.restore();
}
