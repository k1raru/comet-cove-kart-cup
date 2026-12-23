// Procedural WebAudio: engine hum, item jingles, hits and a cheerful loop.
// Everything is synthesised; no audio files ship with the game.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = 0;
    this.note = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Two detuned saws through a lowpass make a puttering kart engine.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 70;
      const sub = this.ctx.createOscillator();
      sub.type = 'square';
      sub.frequency.value = 35;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      sub.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      sub.start();
      this.subOsc = sub;
    } catch { this.ctx = null; }
  }

  setEngine(speedRatio, drifting) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const freq = 65 + speedRatio * 190 + (drifting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.subOsc.frequency.setTargetAtTime(freq / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(0.035 + speedRatio * 0.05, t, 0.08);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.2); this.tone(1318, 0.18, 'triangle', 0.2, null, 0.07); }
  boost() { this.tone(300, 0.45, 'sawtooth', 0.12, 980); }
  driftBoost() { this.tone(520, 0.3, 'square', 0.1, 1240); }
  spin() { this.tone(700, 0.55, 'triangle', 0.22, 140); }
  pop() { this.tone(420, 0.16, 'sine', 0.24, 90); }
  launch() { this.tone(240, 0.4, 'sawtooth', 0.1, 760); }
  count(final) { this.tone(final ? 1046 : 523, final ? 0.5 : 0.22, 'square', 0.16); }
  lap() { [659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.18, null, i * 0.09)); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.2, null, i * 0.13)); }

  // A bouncy pentatonic loop under the race, one note per beat.
  updateMusic(dt, racing) {
    if (!this.ctx || this.muted || !racing) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.24;
      const scale = [523, 587, 659, 784, 880, 784, 659, 587, 523, 659, 784, 1046, 880, 784, 659, 587];
      this.tone(scale[this.note % scale.length], 0.2, 'triangle', 0.045);
      if (this.note % 4 === 0) this.tone(131, 0.3, 'sine', 0.09);
      this.note++;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
