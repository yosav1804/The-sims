class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.playTone(540, 0.07, 'triangle', 0.06);
  }

  build() {
    this.playTone(190, 0.11, 'triangle', 0.1);
    this.playTone(280, 0.09, 'sine', 0.06, 0.03);
  }

  cash() {
    this.playTone(880, 0.09, 'sine', 0.07);
    this.playTone(1318, 0.16, 'sine', 0.08, 0.07);
  }

  success() {
    this.playTone(523.25, 0.12, 'triangle', 0.07);
    this.playTone(659.25, 0.12, 'triangle', 0.07, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.08, 0.18);
  }

  demolish() {
    this.playTone(150, 0.13, 'sawtooth', 0.05);
    this.playTone(110, 0.15, 'triangle', 0.06, 0.05);
  }
}

export const sfx = new SoundEngine();
