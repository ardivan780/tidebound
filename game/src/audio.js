// Procedural sound: zero audio files, everything synthesised with
// WebAudio. Card snaps, hits that land, a coin for gold, a low bell for
// bosses, and a slow two-voice tide loop whose tempo follows the tide.
'use strict';
const Sound = {
  ctx: null, muted: false, musicTimer: null, step: 0, tide: 1,
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type, gain, slideTo) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain || 0.12, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  },
  noise(dur, gain, filterFreq) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
    const amp = ctx.createGain(); amp.gain.value = gain || 0.15;
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start();
  },
  card() { this.noise(0.09, 0.08, 2400); this.tone(520, 0.08, 'triangle', 0.05, 760); },
  hit() { this.noise(0.14, 0.2, 700); this.tone(150, 0.16, 'square', 0.08, 70); },
  block() { this.tone(340, 0.14, 'triangle', 0.1, 300); this.noise(0.06, 0.05, 1800); },
  burn() { this.noise(0.3, 0.1, 500); this.tone(220, 0.3, 'sawtooth', 0.04, 440); },
  coin() { this.tone(1180, 0.09, 'square', 0.05); setTimeout(() => this.tone(1560, 0.14, 'square', 0.05), 70); },
  relic() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.09), i * 90)); },
  hurt() { this.tone(200, 0.22, 'sawtooth', 0.1, 90); },
  boss() { this.tone(98, 1.1, 'sine', 0.22); this.tone(147, 1.1, 'triangle', 0.1); this.noise(0.7, 0.06, 300); },
  tideShift() { this.noise(0.5, 0.07, 600); this.tone(392, 0.4, 'sine', 0.05, 587); },
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.1), i * 120)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, 'triangle', 0.1), i * 160)); },
  startMusic() {
    if (this.musicTimer) return;
    const bass = [110, 110, 131, 98, 110, 110, 147, 131];
    const bell = [440, 0, 523, 0, 659, 0, 523, 392];
    const tick = () => {
      if (!this.muted && this.ctx) {
        const i = this.step % 8;
        this.tone(bass[i], 0.42, 'triangle', 0.045);
        if (bell[i]) this.tone(bell[i], 0.5, 'sine', 0.03);
        this.step++;
      }
      this.musicTimer = setTimeout(tick, this.tide === 2 ? 330 : this.tide === 0 ? 520 : 420);
    };
    tick();
  },
  toggleMute() { this.muted = !this.muted; return this.muted; },
};
