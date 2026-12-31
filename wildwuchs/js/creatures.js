/* Wildwuchs – die sechs Figuren und ihre Pflanzen, komplett aus Pfaden gezeichnet.
   Alle Figuren schauen nach rechts (+x) und sind etwa 2 Einheiten groß. */
export const KINDS = {
  glowworm: { name: 'Du',          color: '#cfe04a', dark: '#54661a', light: '#f3f7a8', bloom: '#fff3c4' },
  snail:    { name: 'Schnecke',    color: '#e07a9d', dark: '#6d2f4a', light: '#f8bfd0', bloom: '#ffe3ec' },
  moth:     { name: 'Motte',       color: '#a9cde0', dark: '#3f5f73', light: '#e2f2f8', bloom: '#ffffff' },
  beetle:   { name: 'Hirschkäfer', color: '#dc6b2f', dark: '#6b2c12', light: '#f7ab74', bloom: '#ffd9a8' },
  cricket:  { name: 'Grille',      color: '#2fb394', dark: '#0f5547', light: '#8ce6cd', bloom: '#d6fff2' },
  spider:   { name: 'Spinne',      color: '#8f7be0', dark: '#3b2f78', light: '#c9bdf8', bloom: '#ece6ff' },
};

const circle = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };
const oval = (c, x, y, rx, ry, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fillStyle = fill; c.fill(); };
const line = (c, pts, width, color) => {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.lineWidth = width; c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; c.stroke();
};
function eyes(c, x, gap, r = 0.17) {
  for (const s of [1, -1]) { circle(c, x, gap * s, r, '#fff'); circle(c, x + r * 0.35, gap * s, r * 0.55, '#14181c'); }
}

const DRAW = {
  glowworm(c, k, t) {
    const pulse = 0.85 + Math.sin(t * 4) * 0.15;
    for (let i = 4; i >= 0; i--) {
      const x = -i * 0.36, y = Math.sin(t * 9 - i * 0.9) * 0.05 * i, r = 0.5 - i * 0.05;
      circle(c, x, y, r + 0.07, k.dark);
      circle(c, x, y, r, i > 2 ? '#fffbd0' : i % 2 ? '#b9a04a' : '#a08a3c');
      if (i > 2) { c.globalAlpha = 0.5 * pulse; circle(c, x, y, r * 1.8, k.light); c.globalAlpha = 1; }
    }
    circle(c, 0.38, 0, 0.5, k.dark); circle(c, 0.38, 0, 0.44, '#7d6b32');
    line(c, [0.62, 0.22, 1.0, 0.5, 1.12, 0.42], 0.07, k.dark); line(c, [0.62, -0.22, 1.0, -0.5, 1.12, -0.42], 0.07, k.dark);
    eyes(c, 0.58, 0.23, 0.19);
  },
  snail(c, k, t) {
    const s = Math.sin(t * 5) * 0.08;
    c.beginPath(); c.moveTo(-1.15 - s, 0); c.quadraticCurveTo(-0.2, 0.62, 0.8 + s, 0.34); c.quadraticCurveTo(1.15 + s, 0, 0.8 + s, -0.34); c.quadraticCurveTo(-0.2, -0.62, -1.15 - s, 0);
    c.fillStyle = '#f3d9b8'; c.fill(); c.lineWidth = 0.08; c.strokeStyle = k.dark; c.stroke();
    line(c, [0.85 + s, 0.2, 1.3 + s, 0.34], 0.09, '#f3d9b8'); line(c, [0.85 + s, -0.2, 1.3 + s, -0.34], 0.09, '#f3d9b8');
    circle(c, 1.32 + s, 0.36, 0.12, '#14181c'); circle(c, 1.32 + s, -0.36, 0.12, '#14181c');
    circle(c, -0.2, 0, 0.72, k.dark); circle(c, -0.2, 0, 0.64, k.color);
    c.beginPath(); for (let a = 0; a < 14; a += 0.3) { const r = 0.58 - a * 0.038; c.lineTo(-0.2 + Math.cos(a) * r, Math.sin(a) * r); }
    c.lineWidth = 0.1; c.strokeStyle = k.light; c.stroke();
  },
  moth(c, k, t) {
    const flap = 0.62 + Math.abs(Math.sin(t * 11)) * 0.38;
    for (const s of [1, -1]) {
      c.save(); c.scale(1, s * flap);
      oval(c, -0.55, 0.62, 0.42, 0.55, k.dark, 0.6); oval(c, -0.55, 0.62, 0.34, 0.47, '#8fb3c8', 0.6);
      c.beginPath(); c.moveTo(0.3, 0.1); c.quadraticCurveTo(0.65, 1.35, -0.15, 1.4); c.quadraticCurveTo(-0.75, 1.0, -0.4, 0.1); c.closePath();
      c.fillStyle = k.color; c.fill(); c.lineWidth = 0.08; c.strokeStyle = k.dark; c.stroke();
      circle(c, 0.02, 0.86, 0.2, k.dark); circle(c, 0.02, 0.86, 0.1, '#fff');
      c.restore();
    }
    oval(c, -0.12, 0, 0.75, 0.24, k.dark); oval(c, -0.12, 0, 0.66, 0.18, k.light);
    circle(c, 0.6, 0, 0.27, k.light);
    line(c, [0.75, 0.1, 1.15, 0.45], 0.07, k.dark); line(c, [0.75, -0.1, 1.15, -0.45], 0.07, k.dark);
    eyes(c, 0.68, 0.15, 0.13);
  },
  beetle(c, k, t) {
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const g = Math.sin(t * 16 + i * 2.1 + (s > 0 ? 0 : 3.1)) * 0.14, x = 0.25 - i * 0.42;
      line(c, [x, 0.4 * s, x + g + 0.05, 0.85 * s, x + g - 0.12, 1.02 * s], 0.1, k.dark);
    }
    oval(c, -0.35, 0, 0.88, 0.62, k.dark); oval(c, -0.35, 0, 0.78, 0.53, k.color);
    line(c, [-1.1, 0, 0.3, 0], 0.07, k.dark); oval(c, -0.45, -0.25, 0.4, 0.1, k.light, 0.1);
    oval(c, 0.45, 0, 0.32, 0.5, k.dark); oval(c, 0.45, 0, 0.25, 0.42, '#8d3f1a');
    const bite = Math.sin(t * 3) * 0.06;
    for (const s of [1, -1]) {
      c.beginPath(); c.moveTo(0.65, 0.26 * s); c.quadraticCurveTo(1.2, (0.75 + bite) * s, 1.45, (0.16 + bite) * s);
      c.lineWidth = 0.15; c.strokeStyle = k.dark; c.lineCap = 'round'; c.stroke();
      line(c, [1.12, (0.5 + bite) * s, 1.05, (0.24 + bite) * s], 0.1, k.dark);
    }
    eyes(c, 0.62, 0.24, 0.13);
  },
  cricket(c, k, t) {
    const hop = Math.abs(Math.sin(t * 8)) * 0.16;
    for (const s of [1, -1]) {
      line(c, [-0.1, 0.25 * s, -0.75 + hop, 0.95 * s, -1.45 + hop, 0.42 * s], 0.15, k.dark);
      line(c, [0.35, 0.2 * s, 0.65, 0.62 * s, 0.88, 0.62 * s], 0.08, k.dark);
      line(c, [0.95, 0.1 * s, 1.5, 0.42 * s, 1.85, 0.3 * s + Math.sin(t * 6) * 0.08], 0.05, k.dark);
    }
    oval(c, -0.25, 0, 1.05, 0.36, k.dark); oval(c, -0.25, 0, 0.96, 0.28, k.color);
    oval(c, -0.4, 0.1, 0.72, 0.1, k.light, 0.05);
    circle(c, 0.76, 0, 0.36, k.dark); circle(c, 0.76, 0, 0.3, k.color);
    eyes(c, 0.88, 0.2, 0.15);
  },
  spider(c, k, t) {
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const a = 0.55 + i * 0.55 + Math.sin(t * 12 + i * 1.7 + s) * 0.1, x = Math.cos(a), y = Math.sin(a) * s;
      line(c, [x * 0.3 + 0.15, y * 0.3, x * 0.95 + 0.15, y * 1.0, x * 1.25 + 0.05, y * 1.4], 0.09, k.dark);
    }
    circle(c, -0.45, 0, 0.64, k.dark); circle(c, -0.45, 0, 0.55, k.color);
    line(c, [-0.8, 0, -0.1, 0], 0.09, k.light); line(c, [-0.6, 0.26, -0.6, -0.26], 0.09, k.light); line(c, [-0.32, 0.2, -0.32, -0.2], 0.09, k.light);
    circle(c, 0.38, 0, 0.42, k.dark); circle(c, 0.38, 0, 0.35, k.color);
    eyes(c, 0.52, 0.17, 0.15); circle(c, 0.66, 0.05, 0.05, '#14181c'); circle(c, 0.66, -0.05, 0.05, '#14181c');
  },
};
export function drawCreature(c, kind, t) { DRAW[kind](c, KINDS[kind], t); }

/** Ein Büschel der Pflanzenart, etwa Radius 1. Jede Art hat eine eigene Struktur, nicht nur eine eigene Farbe. */
export function drawTuft(c, kind, r) {
  const k = KINDS[kind], shade = () => (r() < 0.5 ? k.light : k.dark);
  const spot = m => { const a = r() * 6.283, d = Math.sqrt(r()) * m; return [Math.cos(a) * d, Math.sin(a) * d]; };
  circle(c, 0, 0, 0.92, k.color);
  c.globalAlpha = 0.34;
  if (kind === 'glowworm') for (let i = 0; i < 16; i++) { const [x, y] = spot(0.85); circle(c, x, y, 0.07 + r() * 0.1, shade()); }
  if (kind === 'snail') for (let i = 0; i < 3; i++) { const [x, y] = spot(0.5), a = r() * 6; for (let n = 0; n < 3; n++) circle(c, x + Math.cos(a + n * 2.09) * 0.2, y + Math.sin(a + n * 2.09) * 0.2, 0.19, i % 2 ? k.dark : k.light); }
  if (kind === 'moth') for (let i = 0; i < 3; i++) { const [x, y] = spot(0.5); c.beginPath(); c.arc(x, y, 0.16 + r() * 0.22, 0, 7); c.lineWidth = 0.1; c.strokeStyle = shade(); c.stroke(); }
  if (kind === 'beetle') { const a = r() * 6.283; c.save(); c.rotate(a); line(c, [-0.75, 0, 0.75, 0], 0.09, k.dark); for (let i = -3; i <= 3; i++) { const l = 0.42 - Math.abs(i) * 0.06; line(c, [i * 0.2, 0, i * 0.2 + 0.18, l], 0.09, k.dark); line(c, [i * 0.2, 0, i * 0.2 + 0.18, -l], 0.09, k.light); } c.restore(); }
  if (kind === 'cricket') for (let i = 0; i < 9; i++) { const [x, y] = spot(0.7), a = -1.57 + (r() - 0.5) * 0.9; line(c, [x, y + 0.2, x + Math.cos(a) * 0.5, y + 0.2 + Math.sin(a) * 0.5], 0.08, shade()); }
  if (kind === 'spider') for (let i = 0; i < 2; i++) { const [x, y] = spot(0.45), a = r() * 3; for (let n = 0; n < 6; n++) line(c, [x, y, x + Math.cos(a + n * 1.047) * 0.36, y + Math.sin(a + n * 1.047) * 0.36], 0.07, i ? k.dark : k.light); }
  c.globalAlpha = 1;
}
