/* Wildwuchs – Spielstand, nur auf diesem Gerät. Kaputte oder fremde Werte fallen auf den Startwert zurück. */
import { PLANT } from './plants.js';
const KEY = 'wildwuchs-stand';

const count = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
export function clean(raw) {
  const d = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const s = d.settings && typeof d.settings === 'object' ? d.settings : {};
  const scores = src => Object.fromEntries(Object.entries(src && typeof src === 'object' ? src : {}).filter(([, v]) => count(v)).map(([k, v]) => [k, count(v)]));
  const weeks = scores(d.weeks);
  const plants = [...new Set(Array.isArray(d.plants) ? d.plants : [])].filter(p => Object.hasOwn(PLANT, p));
  return {
    settings: { sound: s.sound !== false, buzz: s.buzz !== false, disc: s.disc === true, restart: s.restart !== false, tempo: ['easy', 'fast', 'rush'].includes(s.tempo) ? s.tempo : 'fast', steer: s.steer === 'point' ? 'point' : 'swipe' },
    level: ['calm', 'awake', 'wild'].includes(d.level) ? d.level : 'awake',
    weeks: Object.fromEntries(Object.keys(weeks).filter(k => /^\d{4}-W\d{2}(-schnell|-rasant)?$/.test(k)).sort().slice(-36).map(k => [k, weeks[k]])),
    best: scores(d.best),
    quiet: { ...scores({ insel: d.quietTime, 'insel-rund': d.quietDisc }), ...scores(d.quiet) }, // ältere Stände hatten zwei einzelne Zeiten
    plants, bloom: plants.includes(d.bloom) ? d.bloom : null,
    nights: count(d.nights), wins: count(d.wins), learned: d.learned === true,
  };
}
export function load() { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return clean(null); } }
export function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
