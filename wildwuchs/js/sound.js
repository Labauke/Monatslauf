/* Wildwuchs – alle Klänge entstehen im Browser, es gibt keine Tondateien. */
const SCALE = [0, 3, 5, 7, 10];                       // Moll-Pentatonik
const note = n => 220 * 2 ** ((SCALE[((n % 5) + 5) % 5] + Math.floor(n / 5) * 12) / 12);

export class Sound {
  constructor() { this.on = true; this.ctx = null; this.chirps = 0; }
  /** Nur aus einer Berührung heraus aufrufen, sonst bleibt der Ton gesperrt. */
  unlock() {
    if (!this.on) return;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.bus = this.ctx.createGain(); this.bus.gain.value = 0.5;
        const limit = this.ctx.createDynamicsCompressor(); this.bus.connect(limit); limit.connect(this.ctx.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch { this.ctx = null; }
  }
  setOn(on) { this.on = on; if (on) this.unlock(); else this.sleep(); }
  sleep() { this.ctx?.suspend?.().catch(() => {}); }
  get ready() { return this.on && this.ctx?.state === 'running'; }

  tone(freq, { at = 0, len = 0.3, vol = 0.2, type = 'sine', to = freq } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + len + 0.02);
  }
  pluck(n, at, vol = 0.16) { this.tone(note(n), { at, len: 0.5, vol, type: 'triangle' }); this.tone(note(n) * 2, { at, len: 0.22, vol: vol * 0.35 }); }

  claim(size) { const steps = Math.min(8, 2 + Math.floor(Math.sqrt(size) / 3)); for (let i = 0; i < steps; i++) this.pluck(i + 2, i * 0.055, 0.13 + steps * 0.006); }
  leave() { this.tone(330, { len: 0.12, vol: 0.05, to: 440 }); }
  wind() { this.tone(240, { len: 0.5, vol: 0.09, to: 620 }); this.tone(360, { at: 0.05, len: 0.5, vol: 0.05, to: 930 }); }
  item(kind) { if (kind === 'spore') { this.tone(120, { len: 0.4, vol: 0.3, to: 320 }); this.pluck(7, 0.1); } else for (let i = 0; i < 3; i++) this.pluck((kind === 'dew' ? 8 : 5) + i * 2, i * 0.07, 0.12); }
  out() { this.tone(420, { len: 0.7, vol: 0.28, type: 'triangle', to: 70 }); this.tone(90, { len: 0.35, vol: 0.35, to: 45 }); }
  hit() { this.tone(180, { len: 0.16, vol: 0.3, to: 90 }); this.pluck(10, 0.04); this.pluck(12, 0.12); }
  back() { this.pluck(3, 0, 0.1); this.pluck(5, 0.09, 0.1); }
  warn() { this.tone(150, { len: 0.12, vol: 0.2, type: 'triangle' }); this.tone(150, { at: 0.16, len: 0.12, vol: 0.2, type: 'triangle' }); }
  tick() { this.tone(660, { len: 0.07, vol: 0.08 }); }
  end(won) { (won ? [2, 4, 5, 7, 9, 10, 12] : [5, 4, 2, 0]).forEach((n, i) => this.pluck(n, i * 0.13, 0.18)); }
  tap() { this.tone(520, { len: 0.06, vol: 0.06 }); }
  /** Leises Zirpen im Hintergrund. */
  night(dt) {
    if (!this.ready || (this.chirps -= dt) > 0) return;
    this.chirps = 0.9 + Math.random() * 2.2;
    const f = 3300 + Math.random() * 900;
    for (let i = 0; i < 3; i++) this.tone(f, { at: i * 0.06, len: 0.045, vol: 0.012 });
  }
}
