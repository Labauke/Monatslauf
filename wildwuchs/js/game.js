/* Wildwuchs – Ablauf, Bedienung und Oberfläche */
import { Round, weekKey, hash, islandName, DURATION, ITEMS } from './core.js';
import { View, drawItemIcon } from './render.js';
import { KINDS, drawCreature } from './creatures.js';
import { PLANTS, PLANT, drawPlant } from './plants.js';
import { Sound } from './sound.js';
import { load, save } from './storage.js';

const $ = s => document.querySelector(s);
const STEP = 1 / 60;
const TEMPO_KEYS = { easy: '', fast: '-schnell', rush: '-rasant' }; // Rekorde ohne Zusatz stammen aus der Zeit vor der Tempowahl
const quietKey = (disc, tempo) => `insel${disc ? '-rund' : ''}${TEMPO_KEYS[tempo]}`;
const LEVEL_NAMES = { calm: 'Ruhig', awake: 'Wach', wild: 'Wild' };
const num = n => Math.round(n).toLocaleString('de-DE');
const points = n => `${num(n)} ${Math.round(n) === 1 ? 'Punkt' : 'Punkte'}`;
const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const framed = window.top !== window;

const state = load(), sound = new Sound(), view = new View($('#stage'));
sound.on = state.settings.sound;
let round = null, plan = null;           // plan: { type: 'week'|'free'|'quiet'|'duel', seed, level, week?, goal? }
let phase = 'menu';                      // menu, ready, play, ending, pause, result
let resumeTo = 'play', acc = 0, last = 0, hudClock = 0, warnClock = 0, endClock = 0, lesson = 0, lessonClock = 0, wasOut = false, windy = false, lastTick = 0;

/* ---------- Herausforderung aus dem Link ---------- */
const duel = (() => {
  const q = new URLSearchParams(location.search), island = q.get('insel') || '', goal = Number(q.get('ziel'));
  if (!/^[0-9a-z]{1,7}$/.test(island) || !Number.isInteger(goal) || goal < 1 || goal > 30000) return null;
  const level = Object.keys(LEVEL_NAMES).includes(q.get('stufe')) ? q.get('stufe') : 'awake';
  return { type: 'duel', seed: parseInt(island, 36) >>> 0, level, goal, disc: q.get('rund') === '1', restart: q.get('neustart') !== '0', tempo: Object.hasOwn(TEMPO_KEYS, q.get('tempo') ?? '') ? q.get('tempo') : 'easy' };
})();
const duelLink = ({ seed, level, disc, restart, tempo }, goal) => { const u = new URL(location.href); u.hash = ''; u.search = new URLSearchParams({ insel: seed.toString(36), stufe: level, ziel: goal, tempo, ...(disc ? { rund: 1 } : {}), ...(restart === false ? { neustart: 0 } : {}) }); return u.href; };

/* ---------- Kleine Bilder ---------- */
function icon(kind, size = 72, scale = 0.27) {
  const el = document.createElement('canvas'); el.width = el.height = size; paintIcon(el, kind, scale); return el;
}
function paintIcon(el, kind, scale = 0.27) { const c = el.getContext('2d'), s = el.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s, s); c.translate(s / 2, s / 2); c.scale(s * scale, s * scale); drawCreature(c, kind, 0.4); }
function plantPicture(p) { const el = document.createElement('canvas'); el.width = 200; el.height = 240; drawPlant(el.getContext('2d'), p, 200, 240, PLANTS.indexOf(p)); return el; }
function paintHelp() {
  document.querySelectorAll('canvas[data-kind]').forEach(el => paintIcon(el, el.dataset.kind));
  document.querySelectorAll('canvas[data-item]').forEach(el => { const c = el.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 72, 72); c.translate(36, 36); c.scale(32, 32); drawItemIcon(c, el.dataset.item); });
}
paintHelp();
view.onrestore = () => { paintHelp(); if (plan && round) buildRanks(); if (phase === 'pause') view.frame(0, 1, false); };

/* ---------- Bildschirme ---------- */
const SCREENS = ['menu', 'pause', 'result', 'plants', 'help', 'settings'];
function show(name) {
  for (const s of SCREENS) $('#' + s).hidden = s !== name;
  $('#hud').hidden = ['menu', 'result', 'plants', 'help', 'settings'].includes(name);
  if (name) { $('#' + name).scrollTop = 0; $(`#${name} h2`)?.focus({ preventScroll: true }); }
}
let opener = null;
const openFrom = (name, btn) => { opener = btn; sound.tap(); show(name); };
function closeDialog() { menuTexts(); show('menu'); opener?.focus({ preventScroll: true }); opener = null; }

/** Menütexte, die von den Einstellungen abhängen. */
function menuTexts() {
  const { disc, tempo } = state.settings, quiet = state.quiet[quietKey(disc, tempo)], week = weekKey(), best = state.weeks[week + TEMPO_KEYS[tempo]];
  $('#playWeek span').textContent = `${islandName(hash(week))} · ${best ? `dein Rekord: ${num(best)} Punkte` : 'noch kein Rekord'}`;
  $('#playFree span').textContent = (disc ? 'Rund, mit Uferwind' : 'Jedes Mal eine neue') + (state.settings.restart ? '' : ', nur ein Leben');
  $('#playQuiet span').textContent = quiet ? `Ohne Gegner und Uhr · Bestzeit ${clockText(quiet)}` : 'Ohne Gegner und Uhr';
}
let demoRun = 0;                         // zählt hoch, sobald eine vorbereitete Hintergrundrunde nicht mehr gebraucht wird
function showMenu() {
  phase = 'menu'; plan = null; round = null; releaseWake();
  const seed = hash(weekKey());
  menuTexts();
  $('#playDuel').hidden = !duel;
  $('#playWeek').classList.toggle('main', !duel);
  if (duel) $('#playDuel span').textContent = `${islandName(duel.seed)}, Stufe ${LEVEL_NAMES[duel.level]} · schlag ${points(duel.goal)}`;
  $('#plantCount').textContent = `${state.plants.length}/${PLANTS.length}`;
  show('menu');
  prepareDemo(new Round({ seed, demo: true }));
}
/** Hintergrund im Menü: eine Nacht, die schon läuft. In kleinen Portionen gerechnet, damit das Menü sofort reagiert. */
function prepareDemo(demo) {
  const run = ++demoRun;
  (function slice() {
    if (run !== demoRun) return;
    for (const end = performance.now() + 8; performance.now() < end && demo.time < 22;) demo.step(STEP);
    if (demo.time < 22) { setTimeout(slice); return; }
    demo.events.length = 0; round = demo; acc = 0; view.start(round, state.bloom);
  })();
}

/* ---------- Runde ---------- */
function begin(next) {
  plan = next; demoRun++; sound.unlock(); sound.tap();
  round = new Round({ seed: plan.seed, level: plan.level, disc: !!plan.disc, restart: plan.restart !== false, tempo: plan.tempo, mode: plan.type === 'quiet' ? 'quiet' : 'night' });
  round.figures[0].moving = false;
  view.start(round, state.bloom); view.cam.zoom = 1.25;
  phase = 'ready'; acc = 0; warnClock = 0; wasOut = windy = false; lastTick = 0; lesson = state.learned ? 9 : 0; lessonClock = 0;
  stick = null; keys.clear(); $('#hud').classList.remove('warn');
  buildRanks(); show(null); updateHud();
  hint(matchMedia('(pointer: coarse)').matches ? (state.settings.steer === 'point' ? 'Tippe, wohin du fliegen willst' : 'Wische, um loszufliegen') : 'Klick oder Pfeiltaste, um loszufliegen');
  $('#target').hidden = !plan.goal; $('#target').classList.remove('done');
  if (plan.goal) $('#target').textContent = `Ziel: ${num(plan.goal)}`;
  keepAwake();
}
const beginWeek = () => { const week = weekKey(); begin({ type: 'week', seed: hash(week), level: 'awake', week, tempo: state.settings.tempo }); };
const randomSeed = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; };
const beginFree = () => begin({ type: 'free', seed: randomSeed(), level: state.level, disc: state.settings.disc, restart: state.settings.restart, tempo: state.settings.tempo });
const beginQuiet = () => begin({ type: 'quiet', seed: randomSeed(), level: 'calm', disc: state.settings.disc, tempo: state.settings.tempo });
function again() { if (plan.type === 'free') beginFree(); else if (plan.type === 'quiet') beginQuiet(); else if (plan.type === 'week') beginWeek(); else begin(plan); }

function launch(angle) {
  if (phase !== 'ready') return;
  const me = round.figures[0]; me.moving = true; if (Number.isFinite(angle)) me.want = angle;
  phase = 'play'; hint(lesson === 0 ? 'Flieg aus deinem Grün hinaus' : '');
}
function pause() {
  if (phase !== 'play' && phase !== 'ready') return;
  resumeTo = phase; phase = 'pause'; stick = null; keys.clear(); releaseWake();
  const me = round.figures[0];
  $('#pauseInfo').textContent = round.mode === 'quiet' ? `${round.island.name}, zu ${num(round.share(me) * 100)} % bewachsen.` : `${round.island.name}, noch ${clockText(Math.ceil(round.left))} bis Sonnenaufgang.`;
  show('pause');
}
function resume() { if (phase !== 'pause') return; phase = resumeTo; last = 0; show(null); sound.unlock(); keepAwake(); }

/* ---------- Ereignisse ---------- */
const buzz = p => { if (state.settings.buzz) navigator.vibrate?.(p); };
function handle(e) {
  view.effect(e);
  if (phase === 'menu') return;
  const mine = e.id === 0;
  if (e.type === 'claim' && mine) {
    if (e.cells.length) { sound.claim(e.cells.length); buzz(Math.min(40, 8 + e.cells.length / 10)); }
    if (lesson === 1) { lesson = 2; lessonClock = 5.5; hint('Alles Umrundete gehört dir. Lass niemanden deinen Lichtfaden kreuzen!'); if (round.mode === 'quiet') hint('Alles Umrundete gehört dir. Zu lange Fäden verblassen, zieh lieber mehrere Bögen.'); state.learned = true; save(state); }
  }
  if (e.type === 'item' && mine) { sound.item(e.kind); buzz(15); }
  if (e.type === 'pond' && mine) { sound.item('dew'); flash('Teich umrundet: Tau!'); }
  if (e.type === 'out') { if (mine) { if (lesson === 1) lesson = 0; sound.out(); buzz([60, 40, 90]); flash(`${KINDS[round.figures[e.by].kind].name} hat dein Grün übernommen`); } else if (e.by === 0) { sound.hit(); buzz([20, 30, 20]); } }
  if (e.type === 'fade' && mine) flash('Dein Faden ist zu lang und verblasst am Anfang');
  if (e.type === 'back' && mine) sound.back();
  if (e.type === 'end') { phase = 'ending'; endClock = 1.4; updateHud(); hint(''); $('#hud').classList.remove('warn'); sound.end(round.mode === 'quiet' || round.ranking()[0].id === 0); }
}

/** Ergebnis der Runde, auch Grundlage für die Pflanzenziele. */
function result() {
  const me = round.figures[0], rank = round.ranking().indexOf(me) + 1;
  return { ...me.stats, night: round.mode === 'night', level: plan.type === 'free' ? round.level : null, rank, lost: me.outAt < Infinity, points: round.points(me), blooms: me.blooms, share: round.share(me), time: round.time };
}
function finish() {
  phase = 'result'; releaseWake();
  const r = result(), info = []; let title;
  if (r.night) {
    state.nights++; if (r.rank === 1) state.wins++;
    title = r.rank === 1 ? 'Die Nacht gehört dir' : r.lost ? 'Erloschen' : `Platz ${r.rank}`;
    if (r.lost) info.push(`Nach ${clockText(r.time)} war Schluss, dein Grün gehört jetzt jemand anderem.`);
    else if (r.time < DURATION - 0.1) info.push('Alle anderen sind erloschen.');
    const [table, key] = plan.type === 'week' ? [state.weeks, plan.week + TEMPO_KEYS[plan.tempo]] : plan.type === 'free' ? [state.best, plan.level + (plan.disc ? '-rund' : '') + (plan.restart === false ? '-einleben' : '') + TEMPO_KEYS[plan.tempo]] : [null];
    if (plan.goal) info.push(r.points > plan.goal ? `Herausforderung gewonnen: ${num(r.points)} gegen ${num(plan.goal)} Punkte!` : `Noch nicht geschlagen: Dir ${plan.goal === r.points ? 'fehlt' : 'fehlen'} ${points(plan.goal - r.points + 1)}.`);
    if (table) {
      const old = table[key] || 0;
      if (r.points > old) { table[key] = r.points; info.push(old ? `Neuer Rekord! Bisher waren es ${num(old)}.` : `Dein erster Rekord: ${num(r.points)} Punkte.`); }
      else if (old) info.push(`Dein Rekord bleibt bei ${num(old)} Punkten.`);
    }
  } else {
    title = 'Alles ist zugewachsen';
    const t = Math.ceil(r.time), key = quietKey(plan.disc, plan.tempo);
    if (!state.quiet[key] || t < state.quiet[key]) { info.push(state.quiet[key] ? `Neue Bestzeit: ${clockText(t)}.` : `Geschafft in ${clockText(t)}.`); state.quiet[key] = t; } else info.push(`Geschafft in ${clockText(t)}, Bestzeit ${clockText(state.quiet[key])}.`);
  }
  const fresh = PLANTS.filter(p => !state.plants.includes(p.id) && p.test(r));
  state.plants.push(...fresh.map(p => p.id));
  if (fresh.length && !state.bloom) state.bloom = fresh[0].id;
  if (!save(state)) info.push('Der Spielstand konnte nicht gespeichert werden.');

  $('#resultT').textContent = title;
  $('#resultInfo').textContent = `${round.island.name}. ${info.join(' ')}`;
  const list = round.ranking(), most = Math.max(1, round.points(list[0]));
  $('#bars').hidden = !r.night;
  $('#bars').replaceChildren(...list.map(f => {
    const li = document.createElement('li'), bar = document.createElement('div'), n = document.createElement('span');
    li.className = f.id ? '' : 'me'; bar.className = 'bar'; bar.style.width = `${round.points(f) / most * 100}%`; bar.style.setProperty('--c', KINDS[f.kind].color);
    n.className = 'n'; n.textContent = num(round.points(f)); li.setAttribute('aria-label', `${KINDS[f.kind].name}: ${num(round.points(f))} Punkte`);
    li.append(icon(f.kind), bar, n); return li;
  }));
  const facts = [['der Insel', `${num(r.share * 100)} %`], ['Blüten', num(r.blooms)], ['Felder in der größten Schleife', num(r.biggest)], ...(r.night ? [['Gegner erloschen', r.hits], ['Felder von Gegnern übernommen', num(r.taken)], ['Fundstücke', r.dew + r.spore + r.fog]] : [])];
  $('#facts').replaceChildren(...facts.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  $('#found').hidden = !fresh.length;
  $('#found').replaceChildren(...fresh.map(p => { const d = document.createElement('div'), s = document.createElement('span'), b = document.createElement('b'); b.textContent = p.name; s.append('Neu im Herbarium: ', b); d.append(plantPicture(p), s); return d; }));
  $('#share').hidden = !r.night || framed; $('#share').parentElement.style.gridTemplateColumns = $('#share').hidden ? '1fr' : '';
  $('#shareInfo').textContent = '';
  show('result');
}

async function share() {
  const pts = round.points(round.figures[0]), url = duelLink(plan, pts), text = `Ich habe auf ${round.island.name} ${num(pts)} Punkte geholt. Schaffst du mehr?`;
  if (navigator.share) { try { await navigator.share({ title: 'Wildwuchs', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(`${text} ${url}`); $('#shareInfo').textContent = 'Link kopiert. Schick ihn deinen Freunden.'; }
  catch { $('#shareInfo').textContent = url; }
}

/* ---------- Anzeige ---------- */
let rankRows = [];
function buildRanks() {
  rankRows = round.figures.map(f => { const li = document.createElement('li'), n = document.createElement('span'); if (!f.id) li.className = 'me'; li.append(icon(f.kind), n); return { li, n, f }; });
  $('#ranks').replaceChildren(...rankRows.map(r => r.li));
}
let effectEls = {};
function updateHud() {
  const me = round.figures[0], quiet = round.mode === 'quiet';
  const order = round.ranking().map(f => rankRows[f.id].li), box = $('#ranks');
  order.forEach((li, i) => { if (box.children[i] !== li) box.insertBefore(li, box.children[i] || null); });
  for (const { li, n, f } of rankRows) { n.textContent = quiet ? `${Math.floor(round.share(f) * 100)} %` : num(round.points(f)); li.classList.toggle('out', f.dead > 0); }
  const p = quiet ? round.share(me) : Math.min(1, round.time / DURATION), a = Math.PI * (1 - p);
  $('#moon').setAttribute('cx', 50 + Math.cos(a) * 42); $('#moon').setAttribute('cy', 36 - Math.sin(a) * 34);
  $('#moon').style.fill = !quiet && p > 0.75 ? '#ffc07a' : '';
  $('#time').textContent = clockText(quiet ? round.time : Math.ceil(round.left));
  $('.clock').classList.toggle('late', !quiet && round.left <= 15);
  if (plan.goal && round.points(me) > plan.goal) { $('#target').classList.add('done'); $('#target').textContent = `${num(plan.goal)} geschlagen`; }
  else if (plan.goal) { $('#target').classList.remove('done'); $('#target').textContent = `Ziel: ${num(plan.goal)}`; }
  for (const kind of ['dew', 'fog']) {
    if (me[kind] > 0) {
      if (!effectEls[kind]) { const d = document.createElement('div'), el = document.createElement('canvas'); d.className = 'effect'; el.width = el.height = 80; const c = el.getContext('2d'); c.translate(40, 40); c.scale(30, 30); drawItemIcon(c, kind); d.append(el); $('#effects').append(d); effectEls[kind] = d; }
      effectEls[kind].style.setProperty('--p', me[kind] / ITEMS[kind] * 100);
    } else if (effectEls[kind]) { effectEls[kind].remove(); delete effectEls[kind]; }
  }
  view.map($('#map'));
}
let hintTimer = 0;
function hint(text) { hintTimer = 0; const el = $('#hint'); el.hidden = !text; if (el.textContent !== text) el.textContent = text; }
function flash(text) { hint(text); hintTimer = 1.8; }

function watch(dt) {
  const me = round.figures[0], out = me.line.length > 0;
  if (out && !wasOut) { sound.leave(); if (lesson === 0) { lesson = 1; hint('Zieh einen Bogen und flieg zurück in dein Grün'); } }
  wasOut = out;
  if (me.rush > 0.5 && !windy) sound.wind();
  windy = me.rush > (windy ? 0.1 : 0.5);
  if (lesson === 2 && (lessonClock -= dt) <= 0) { lesson = 9; hint(''); }
  if (hintTimer > 0 && (hintTimer -= dt) <= 0) hint(lesson === 0 ? 'Flieg aus deinem Grün hinaus' : '');
  // Warnung: Gegner nahe am eigenen Faden
  let danger = false;
  if (out && me.fog <= 0) for (const f of round.figures) if (f.id && f.dead <= 0 && !danger) for (let k = 0; k < me.path.length && !danger; k += 2) danger = Math.hypot(me.path[k].x - f.x, me.path[k].y - f.y) < round.speed / 2;
  $('#hud').classList.toggle('warn', danger);
  warnClock -= dt;
  if (danger && warnClock <= 0) { warnClock = 1.6; sound.warn(); buzz(12); }
  const left = Math.ceil(round.left);
  if (left <= 5 && left !== lastTick) { lastTick = left; sound.tick(); }
}

/* ---------- Bildtakt ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (document.hidden || !round) return;
  const running = phase === 'play' || (phase === 'menu' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (running) {
    steerByKeys();
    for (acc += dt; acc >= STEP; acc -= STEP) {
      round.step(STEP);
      for (const e of round.events.splice(0)) handle(e);
      if (round.over) { acc = 0; break; }
    }
    if (phase === 'play') watch(dt);
    if (phase === 'menu' && round.over) { showNextDemo(); return; }
  }
  if (phase === 'ending' && (endClock -= dt) <= 0) finish();
  if (phase === 'pause') return;
  if (view.dpr !== Math.min(2, devicePixelRatio || 1)) view.resize();
  view.frame(phase === 'result' ? dt * 0.4 : dt, running ? acc / STEP : 1, phase === 'menu' || phase === 'result');
  if (phase === 'play') { sound.night(dt); if ((hudClock -= dt) <= 0) { hudClock = 0.2; updateHud(); } }
}
function showNextDemo() { round = new Round({ seed: randomSeed(), demo: true }); view.start(round, state.bloom); }

/* ---------- Bedienung ---------- */
const stage = $('#stage'), keys = new Set();
let stick = null; // Finger: Kennung und Ankerpunkt
const steer = a => { if (phase === 'ready') launch(a); if (phase === 'play') round.figures[0].want = a; };
const aim = e => { const o = view.origin, dx = e.clientX - o.x, dy = e.clientY - o.y; if (Math.hypot(dx, dy) > 10) steer(Math.atan2(dy, dx)); };
stage.addEventListener('pointerdown', e => {
  sound.unlock();
  if (phase !== 'play' && phase !== 'ready') return;
  if (e.pointerType === 'mouse') { if (e.button === 0) aim(e); return; }
  if (stick) return;
  e.preventDefault(); stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; stage.setPointerCapture?.(e.pointerId);
  if (state.settings.steer === 'point') aim(e);
});
stage.addEventListener('pointermove', e => {
  if (phase !== 'play' && phase !== 'ready') return;
  if (e.pointerType === 'mouse') { if (phase === 'play' && !keys.size) aim(e); return; }
  if (!stick && e.buttons) stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; // zweiter Daumen übernimmt
  if (!stick || stick.id !== e.pointerId) return;
  if (state.settings.steer === 'point') { aim(e); return; }
  const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy);
  if (d < 9) return;
  steer(Math.atan2(dy, dx));
  if (d > 44) { stick.x = e.clientX - dx / d * 44; stick.y = e.clientY - dy / d * 44; } // Anker wandert mit, so reichen kleine Bewegungen
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, e => { if (stick?.id === e.pointerId) stick = null; });
stage.addEventListener('contextmenu', e => e.preventDefault());

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
function steerByKeys() {
  let x = 0, y = 0; for (const k of keys) { x += KEYS[k][0]; y += KEYS[k][1]; }
  if (x || y) steer(Math.atan2(y, x));
}
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || (e.code === 'KeyP' && phase !== 'menu')) {
    if (phase === 'pause') resume(); else if (phase === 'play' || phase === 'ready') pause(); else if (phase === 'menu' && $('#menu').hidden) closeDialog();
    return;
  }
  if (KEYS[e.code] && (phase === 'play' || phase === 'ready')) { e.preventDefault(); sound.unlock(); keys.add(e.code); steerByKeys(); }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => { last = 0; if (document.hidden) { pause(); sound.sleep(); } else if (phase === 'ending') sound.unlock(); });
new ResizeObserver(() => { view.resize(); if (round) view.frame(0, 1, phase === 'menu' || phase === 'result'); }).observe(stage);

let wake = null;
async function keepAwake() { try { const w = await navigator.wakeLock?.request('screen'); if (phase === 'play' || phase === 'ready' || phase === 'ending') { wake?.release(); wake = w; } else w?.release(); } catch { /* nicht überall möglich */ } }
function releaseWake() { wake?.release().catch(() => {}); wake = null; }

/* ---------- Knöpfe ---------- */
const on = (s, fn) => $(s).addEventListener('click', fn);
on('#playWeek', beginWeek); on('#playFree', beginFree); on('#playQuiet', beginQuiet); on('#playDuel', () => begin(duel));
on('#pauseBtn', pause); $('#pauseBtn').addEventListener('pointerup', pause); // Klicks fehlen, solange ein zweiter Finger steuert
 on('#resume', resume); on('#restart', () => begin(plan)); on('#quit', showMenu); on('#again', again); on('#home', showMenu); on('#share', share);
on('#openHelp', e => openFrom('help', e.currentTarget)); on('#openSettings', e => openFrom('settings', e.currentTarget));
on('#openPlants', e => { drawPlants(); openFrom('plants', e.currentTarget); });
document.querySelectorAll('.close').forEach(b => b.addEventListener('click', closeDialog));

function drawPlants() {
  $('#plantList').replaceChildren(...PLANTS.map(p => {
    const has = state.plants.includes(p.id), li = document.createElement('li'), el = document.createElement(has ? 'button' : 'div'), b = document.createElement('b'), s = document.createElement('span');
    el.className = `plant${has ? '' : ' locked'}`; b.textContent = p.name;
    const label = () => { s.textContent = !has ? p.goal : state.bloom === p.id ? 'Blüht bei dir' : 'Gefunden'; if (has) el.setAttribute('aria-pressed', state.bloom === p.id); };
    label(); el.append(plantPicture(p), b, s); li.append(el);
    if (has) el.addEventListener('click', () => { state.bloom = state.bloom === p.id ? null : p.id; save(state); sound.tap(); drawPlants(); $('#plantList').children[PLANTS.indexOf(PLANT[p.id])].firstChild.focus({ preventScroll: true }); });
    return li;
  }));
}

document.querySelectorAll('[name=level]').forEach(r => { r.checked = r.value === state.level; r.addEventListener('change', () => { state.level = r.value; save(state); }); });
document.querySelectorAll('[name=steer]').forEach(r => { r.checked = r.value === state.settings.steer; r.addEventListener('change', () => { state.settings.steer = r.value; save(state); }); });
document.querySelectorAll('[name=tempo]').forEach(r => { r.checked = r.value === state.settings.tempo; r.addEventListener('change', () => { state.settings.tempo = r.value; save(state); sound.tap(); }); });
$('#setSound').checked = state.settings.sound; $('#setSound').addEventListener('change', e => { state.settings.sound = e.target.checked; sound.setOn(e.target.checked); save(state); });
$('#setDisc').checked = state.settings.disc; $('#setDisc').addEventListener('change', e => { state.settings.disc = e.target.checked; save(state); sound.tap(); });
$('#setRestart').checked = state.settings.restart; $('#setRestart').addEventListener('change', e => { state.settings.restart = e.target.checked; save(state); sound.tap(); });
$('#setBuzz').checked = state.settings.buzz; $('#setBuzz').addEventListener('change', e => { state.settings.buzz = e.target.checked; save(state); buzz(20); });
$('#buzzRow').hidden = !('vibrate' in navigator);

/* ---------- App ---------- */
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('#iosInstall').hidden = !ios || installed || framed;
$('#menuInstall').hidden = ios || installed || framed;
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('#install').hidden = false; $('#menuInstall').hidden = true; });
addEventListener('appinstalled', () => { $('#install').hidden = $('#menuInstall').hidden = true; });
on('#install', async () => { const e = installEvent; installEvent = null; $('#install').hidden = true; await e?.prompt(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !framed) navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});

showMenu();
requestAnimationFrame(frame);
