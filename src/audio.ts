export class ArcadeAudio {
  private ctx?: AudioContext;
  enabled = true;
  private step = 0;
  private nextBeat = 0;

  unlock() {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume().catch(() => {});
    } catch { /* Audio is optional on devices without Web Audio. */ }
  }

  tone(freq: number, duration: number, type: OscillatorType = 'square', volume = 0.025, end = freq) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  shot(heavy = false) { this.tone(heavy ? 160 : 260, 0.065, 'sawtooth', 0.022, 45); }
  jump() { this.tone(160, 0.15, 'square', 0.018, 440); }
  hit() { this.tone(140, 0.17, 'sawtooth', 0.04, 30); }
  explosion() { this.tone(95, 0.45, 'sawtooth', 0.07, 20); this.tone(55, 0.5, 'triangle', 0.1, 20); }
  pickup() { [440, 660, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.12), i * 70)); }
  music(now: number) {
    if (!this.enabled || now < this.nextBeat) return;
    this.nextBeat = now + 185;
    const notes = [82.41, 82.41, 123.47, 82.41, 98, 98, 146.83, 110];
    this.tone(notes[this.step % notes.length], 0.15, 'triangle', 0.045);
    if (this.step % 2 === 0) this.tone(80, 0.06, 'sine', 0.07, 25);
    if (this.step % 4 === 2) this.tone(320, 0.04, 'sawtooth', 0.009, 80);
    this.step++;
  }
}
