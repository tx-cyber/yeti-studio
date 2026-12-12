// A small lazy beat, made on the spot. 92 beats a minute, the same as his feet.
import { BPM } from './moves.js';
const STEP = 60 / BPM / 4, hz = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 67], [50, 53, 57, 60, 64], [55, 59, 62, 65, 69]], TUNE = [72, 0, 0, 76, 0, 74, 0, 0, 71, 0, 0, 67, 0, 0, 69, 0, 69, 0, 72, 0, 0, 76, 0, 77, 0, 0, 74, 0, 71, 0, 0, 0];

export class Beat {
  constructor() { this.on = false; }
  open() {
    if (this.ctx) return;
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = c.createGain(); this.master.gain.value = 0;
    const squash = c.createDynamicsCompressor();
    this.master.connect(squash);
    this.loud = c.createGain(); squash.connect(this.loud); this.loud.connect(c.destination);
    this.tap = c.createMediaStreamDestination(); squash.connect(this.tap);
    this.fx = c.createGain(); this.fx.connect(squash);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    const k = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), e = k.getChannelData(0);
    for (let i = 0; i < e.length; i++) e[i] = (Math.random() * 2 - 1) * 0.004 + (Math.random() < 0.00014 ? (Math.random() - 0.5) * 0.35 : 0);
    const s = c.createBufferSource(); s.buffer = k; s.loop = true; s.connect(this.master); s.start();
  }
  // Phones only allow sound that starts with a tap
  wake() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ } this.open(); this.ctx.resume(); }
  play() { this.wake(); this.on = true; this.step = 0; this.next = this.ctx.currentTime + 0.06; this.zero = this.next; this.master.gain.setTargetAtTime(0.75, this.ctx.currentTime, 0.15); clearInterval(this.timer); this.timer = setInterval(() => this.fill(), 60); this.fill(); }
  stop() { this.on = false; clearInterval(this.timer); if (this.ctx) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); }
  // Which beat is heard right now, so he can dance on it
  beat() { return this.on ? Math.max(0, (this.ctx.currentTime - this.zero) / (STEP * 4)) : null; }
  fill() { if (this.ctx.currentTime - this.next > 1) { this.next = this.ctx.currentTime + 0.05; this.zero = this.next - this.step * STEP; } while (this.next < this.ctx.currentTime + 0.35) { this.bar(this.step, this.next + (this.step % 2 ? STEP * 0.16 : 0)); this.step++; this.next += STEP; } }
  tone(t, f, len, vol, type = 'sine', cut = 0) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + len); let end = g; if (cut) { end = c.createBiquadFilter(); end.type = 'lowpass'; end.frequency.value = cut; g.connect(end); } o.connect(g); end.connect(this.master); o.start(t); o.stop(t + len + 0.05); return o; }
  hiss(t, len, vol, type, f, out = this.master) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); s.buffer = this.noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.02); return [g, b]; }
  bar(i, t) {
    const s = i % 16, ch = CHORDS[Math.floor(i / 16) % 4];
    if (s === 0 || s === 7 || s === 10) this.tone(t, 120, 0.32, 0.9).frequency.exponentialRampToValueAtTime(42, t + 0.12);
    if (s === 4 || s === 12) { this.hiss(t, 0.17, 0.4, 'bandpass', 1900); this.tone(t, 190, 0.12, 0.3, 'triangle'); }
    if (s % 2 === 0) this.hiss(t, s % 4 === 2 ? 0.07 : 0.035, s % 4 === 2 ? 0.13 : 0.08, 'highpass', 7500);
    if (s === 0 || s === 6 || s === 11) ch.forEach((n, k) => { this.tone(t + k * 0.012, hz(n), s ? 0.5 : 1.3, 0.085, 'triangle', 1500); this.tone(t, hz(n) * 2.003, 0.3, 0.018); });
    if ([0, 3, 7, 10, 14].includes(s)) this.tone(t, hz(ch[s === 14 ? 2 : 0] - 24), 0.34, 0.42, 'triangle', 420);
    const m = TUNE[i % 32]; if (m && Math.floor(i / 32) % 4 !== 3) this.tone(t, hz(m), 0.42, 0.07, 'sine');
  }
  // Water over his head, for as long as the can is tipped
  splash(sec) { this.open(); this.ctx.resume(); const t = this.ctx.currentTime, [g, b] = this.hiss(t, sec, 0.5, 'bandpass', 900, this.fx); g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42, t + 0.12); g.gain.setValueAtTime(0.42, t + sec - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + sec); b.Q.value = 0.5; for (let x = 0; x < sec; x += 0.07) b.frequency.linearRampToValueAtTime(700 + Math.random() * 900, t + x); }
  pop() { if (!this.ctx) return; const t = this.ctx.currentTime, c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.07); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + 0.12); }
}
