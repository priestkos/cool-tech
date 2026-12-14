// Puppet Theater (c) 2026 nqkane, https://github.com/nqkane. MIT License, see LICENSE.
// sound.js — the pit: a small generative music box and wooden stage noises, all synthesised (no audio files).
// Quiet by design: the music is a bed under the story, the effects are single soft knocks.
//
// Exports: Sound.

const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10], harmonicMinor: [0, 2, 3, 5, 7, 8, 11], pentatonic: [0, 2, 4, 7, 9, 12, 14], phrygian: [0, 1, 3, 5, 7, 8, 10],
};
// chord roots as scale degrees, one per bar
const PROG = { major: [0, 5, 3, 4, 0, 3, 4, 0], minor: [0, 5, 3, 4, 0, 2, 4, 0], dorian: [0, 3, 0, 6, 0, 3, 6, 0], lydian: [0, 1, 0, 4, 0, 1, 4, 0], mixolydian: [0, 6, 3, 0, 0, 6, 3, 0], harmonicMinor: [0, 3, 4, 0, 5, 3, 4, 0], pentatonic: [0, 3, 0, 2, 0, 3, 2, 0], phrygian: [0, 1, 0, 6, 0, 1, 6, 0] };
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Sound {
  /** music: { mode, root (MIDI note), bpm, voice: musicbox|organ|glass|celesta|kalimba, feel: waltz|march|arp|drone, seed } or false */
  constructor(music = {}) { this.cfg = music; this.on = true; this.quiet = false; this.ctx = null; this.bar = 0; this.next = 0; }
  /** call from a user gesture (browsers keep audio locked until then) */
  unlock() {
    if (this.ctx) { this.ctx.resume && this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0; this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.gain.value = 0.0; this.fxBus = c.createGain(); this.fxBus.gain.value = 0.5;
    // a short dark room: two feedback delays
    const d1 = c.createDelay(1), d2 = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), wet = c.createGain();
    d1.delayTime.value = 0.19; d2.delayTime.value = 0.31; fb.gain.value = 0.32; lp.type = 'lowpass'; lp.frequency.value = 2200; wet.gain.value = 0.3;
    this.musicBus.connect(this.master); this.fxBus.connect(this.master);
    this.musicBus.connect(d1); this.fxBus.connect(d1); d1.connect(d2); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(wet); wet.connect(this.master);
    const n = c.sampleRate, buf = c.createBuffer(1, n, n), ch = buf.getChannelData(0), r = mulberry(9); for (let i = 0; i < n; i++) ch[i] = r() * 2 - 1; this.noise = buf;
    if (this.cfg) this.startMusic();
  }
  setOn(v) { this.on = v; if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ctx.currentTime, 0.05); }
  /** change the tune (between acts): any of { mode, root, bpm, voice, feel, seed, level } */
  music(cfg) { if (cfg === false) { this.stopMusic(); this.cfg = false; return; } this.cfg = { ...(this.cfg || {}), ...cfg }; this.rand = null; if (this.ctx && !this.timer) this.startMusic(); }
  startMusic() {
    if (!this.ctx || !this.cfg) return; const c = this.ctx;
    this.musicBus.gain.setTargetAtTime(this.cfg.level ?? 0.16, c.currentTime, 0.8); this.next = c.currentTime + 0.15; this.bar = 0;
    clearInterval(this.timer); this.timer = setInterval(() => this._schedule(), 90);
  }
  stopMusic() { clearInterval(this.timer); this.timer = null; if (this.ctx) this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4); }
  _schedule() {
    const c = this.ctx, m = this.cfg; if (!c || !m || c.state !== 'running') return;
    const mode = MODES[m.mode] || MODES.major, prog = PROG[m.mode] || PROG.major, feel = m.feel || 'waltz';
    const beats = feel === 'waltz' ? 3 : 4, spb = 60 / (m.bpm || 96), barLen = beats * spb;
    const deg = (d, oct = 0) => (m.root || 57) + mode[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
    while (this.next < c.currentTime + 0.35) {
      const b = this.bar, t0 = this.next, ch = prog[b % 8], r = mulberry(((m.seed || 7) * 131 + (b % 16) * 17) | 0), phrase = Math.floor(b / 8) % 2;
      if (feel === 'drone') {
        if (b % 2 === 0) { this._note(deg(0, -1), t0, barLen * 2.2, 0.5, 'pad'); this._note(deg(4, -1), t0, barLen * 2.2, 0.3, 'pad'); }
        for (let i = 0; i < beats; i++) if (r() < 0.6) this._note(deg([0, 2, 4, 7, 9, 4, 3][Math.floor(r() * 7)], 1), t0 + i * spb + (r() < 0.3 ? spb / 2 : 0), spb * 2, 0.5);
      } else if (feel === 'arp') {
        this._note(deg(ch, -1), t0, barLen, 0.45, 'pad');
        const pat = [0, 2, 4, 7, 4, 2, 4, 7]; for (let i = 0; i < beats * 2; i++) this._note(deg(ch + pat[(i + phrase) % 8], 0), t0 + (i * spb) / 2, spb * 1.5, i % 2 ? 0.3 : 0.5);
        if (b % 2 === 1 && r() < 0.8) this._note(deg(ch + [4, 7, 9, 6][Math.floor(r() * 4)], 1), t0 + spb * Math.floor(r() * beats), spb * 3, 0.5);
      } else {
        // oom-pah: bass on one, chord after; a wandering melody on top
        this._note(deg(ch, -1), t0, spb * 1.2, 0.6, 'bass');
        for (let i = 1; i < beats; i++) { if (feel === 'march' && i === 2) this._note(deg(ch + 4, -1), t0 + i * spb, spb, 0.5, 'bass'); else { this._note(deg(ch + 2, 0), t0 + i * spb, spb * 0.5, 0.22); this._note(deg(ch + 4, 0), t0 + i * spb, spb * 0.5, 0.22); } }
        let d = ch + [2, 4, 7, 4][b % 4] + (phrase ? 0 : 0);
        for (let i = 0; i < beats; i++) {
          const roll = r();
          if (b % 8 === 7 && i > 0) break;
          if (roll < 0.62) { this._note(deg(d, 1), t0 + i * spb, spb * 1.4, 0.55); d += r() < 0.5 ? 1 : -1; }
          else if (roll < 0.86) { this._note(deg(d, 1), t0 + i * spb, spb * 0.7, 0.5); this._note(deg(d + (r() < 0.5 ? 1 : -1), 1), t0 + (i + 0.5) * spb, spb * 0.7, 0.42); d += r() < 0.5 ? 2 : -2; }
          if (d > ch + 9) d -= 3; if (d < ch) d += 3;
        }
      }
      this.next += barLen; this.bar++;
    }
  }
  _note(midi, t, dur, vel = 0.5, role) {
    const c = this.ctx, f = mtof(midi), v = this.cfg.voice || 'musicbox', g = c.createGain(); g.connect(this.musicBus);
    const osc = (type, freq, gain, det = 0) => { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = freq; o.detune.value = det; og.gain.value = gain; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 1.6); return o; };
    if (role === 'pad') { osc('sine', f, 0.5); osc('triangle', f * 2, 0.12, 5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.5, t + dur * 0.4); g.gain.linearRampToValueAtTime(0, t + dur + 1.2); return; }
    if (role === 'bass') { osc('triangle', f, 0.7); osc('sine', f / 2, 0.3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.7, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.3, dur)); return; }
    if (v === 'organ') { osc('square', f, 0.16, -6); osc('triangle', f, 0.5, 5); osc('sine', f * 2, 0.14); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.42, t + 0.03); g.gain.setValueAtTime(vel * 0.42, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur * 0.95 + 0.06); return; }
    if (v === 'glass') { osc('sine', f, 0.6); osc('sine', f * 2.01, 0.2); osc('sine', f * 3.98, 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.6, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 1.4); return; }
    if (v === 'kalimba') { osc('triangle', f, 0.7); osc('sine', f * 3.9, 0.1); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.8, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55 + dur * 0.3); return; }
    if (v === 'celesta') { osc('sine', f, 0.6); osc('sine', f * 4, 0.16); osc('sine', f * 6.02, 0.05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.7, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1 + dur * 0.4); return; }
    osc('sine', f, 0.6); osc('sine', f * 3.01, 0.22); osc('sine', f * 5.4, 0.07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.75, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9 + dur * 0.4);
  }
  // ---- effects. Each is one soft event; call sparingly.
  _burst(dur, freq, q, gain, { type = 'bandpass', sweep = null, attack = 0.004, when = 0 } = {}) {
    const c = this.ctx; if (!c || this.quiet || c.state !== 'running') return;
    const t = c.currentTime + when, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.fxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  _ping(freq, dur, gain, { type = 'sine', when = 0, bend = null } = {}) {
    const c = this.ctx; if (!c || this.quiet || c.state !== 'running') return;
    const t = c.currentTime + when, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (bend) o.frequency.exponentialRampToValueAtTime(bend, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(this.fxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  /** a wooden foot on the boards */
  step() { this._burst(0.07, 700 + Math.random() * 300, 3, 0.35); this._ping(150 + Math.random() * 40, 0.08, 0.3); }
  /** two wooden parts knocking */
  clack() { this._burst(0.05, 1500, 5, 0.5); this._ping(520, 0.06, 0.25, { type: 'triangle' }); }
  thud() { this._ping(90, 0.35, 0.9, { bend: 45 }); this._burst(0.2, 220, 1, 0.5, { type: 'lowpass' }); }
  /** cloth and air: the curtain, a flat flying in, a cloak */
  whoosh(dur = 1.2) { this._burst(dur, 300, 0.8, 0.28, { sweep: 1400, attack: dur * 0.4 }); }
  /** a rope and pulley */
  creak() { this._ping(180, 0.4, 0.12, { type: 'sawtooth', bend: 260 }); }
  /** magic, stars, an idea: n rising glints */
  chime(n = 3, base = 76) { for (let i = 0; i < n; i++) { this._ping(mtof(base + [0, 4, 7, 12, 16][i % 5]), 1.2, 0.22, { when: i * 0.09 }); this._ping(mtof(base + [0, 4, 7, 12, 16][i % 5]) * 3, 0.5, 0.05, { when: i * 0.09 }); } }
  bell(midi = 60) { this._ping(mtof(midi), 2.4, 0.4); this._ping(mtof(midi) * 2.76, 1.2, 0.14); this._ping(mtof(midi) * 5.4, 0.6, 0.06); }
  splash() { this._burst(0.5, 2400, 0.7, 0.4, { sweep: 500, type: 'highpass' }); this._burst(0.25, 400, 1, 0.3, { type: 'lowpass' }); }
  thunder() { this._burst(2.4, 120, 0.6, 1.2, { type: 'lowpass', sweep: 40, attack: 0.05 }); this._burst(0.3, 900, 0.8, 0.5, { when: 0.02 }); }
  /** a slide whistle: up (1) or down (-1) */
  whistle(dir = 1) { this._ping(dir > 0 ? 500 : 1300, 0.5, 0.16, { bend: dir > 0 ? 1300 : 420 }); }
  tick() { this._burst(0.02, 3200, 8, 0.3); }
}
