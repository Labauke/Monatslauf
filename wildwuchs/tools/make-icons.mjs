// Erzeugt die App-Icons aus den Spielfiguren. Aufruf: node wildwuchs/tools/make-icons.mjs (braucht Playwright mit Chromium)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const browser = await chromium.launch(), page = await browser.newPage();
await page.addScriptTag({ content: `${read('js/creatures.js')};${read('js/plants.js')};window.K={drawCreature,drawTuft,drawFlower,PLANT,DEFAULT_PLANT}` });
const draw = (size, zoom) => page.evaluate(([size, zoom]) => {
  const el = document.createElement('canvas'); el.width = el.height = size; const c = el.getContext('2d');
  let a = 9; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  c.scale(size / 100, size / 100); c.fillStyle = '#12303d'; c.fillRect(0, 0, 100, 100);
  c.translate(50, 50); c.scale(zoom, zoom); c.translate(-50, -50);
  // Bewuchs unten, eine Schleife aus Licht, das Glühwürmchen an ihrer Spitze
  for (let y = -20; y < 125; y += 6) for (let x = -20; x < 125; x += 6) if (y > 66 + Math.sin(x / 13) * 6) { c.save(); c.translate(x + r() * 3, y + r() * 3); c.scale(7.5, 7.5); K.drawTuft(c, 'glowworm', r); c.restore(); }
  for (const [x, y, s, p] of [[17, 83, 11, 'morgenrose'], [80, 86, 9, 'taukelch'], [49, 91, 7, null]]) { c.save(); c.translate(x, y); K.drawFlower(c, K.PLANT[p] || K.DEFAULT_PLANT, s); c.restore(); }
  c.lineCap = 'round';
  for (const [w, col] of [[11, 'rgba(207,224,74,.35)'], [4, '#f3f7a8']]) { c.beginPath(); c.moveTo(20, 68); c.bezierCurveTo(2, 20, 40, 8, 58, 26); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  const g = c.createRadialGradient(60, 40, 0, 60, 40, 42); g.addColorStop(0, 'rgba(240,248,150,.6)'); g.addColorStop(1, 'rgba(240,248,150,0)'); c.fillStyle = g; c.fillRect(-20, -20, 140, 140);
  c.translate(66, 38); c.rotate(0.75); c.scale(16, 16); K.drawCreature(c, 'glowworm', 0.35);
  return el.toDataURL('image/png').split(',')[1];
}, [size, zoom]);
const save = async (name, size, zoom) => { const b = await draw(size, zoom); writeFileSync(new URL(`icons/${name}`, root), Buffer.from(b, 'base64')); return b; };
const small = await save('icon-192.png', 192, 1);
await save('icon-512.png', 512, 1); await save('apple-touch-icon.png', 180, 1); await save('icon-maskable-512.png', 512, 0.78);
writeFileSync(new URL('icons/icon.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><clipPath id="r"><rect width="192" height="192" rx="42"/></clipPath><image width="192" height="192" clip-path="url(#r)" href="data:image/png;base64,${small}"/></svg>\n`);
await browser.close();
