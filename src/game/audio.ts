// Pure Web Audio API 8-bit chiptune SFX synthesizer (zero external audio file dependencies)

class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  public muted = false;
  private lastSlashAt = 0;
  private lastHitAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Classic webnovel "Ding!" system notification chime */
  playDing() {
    this.tone(1318.5, 0.12, 'triangle', 0.14, 0);
    this.tone(1975.5, 0.28, 'sine', 0.12, 0.07);
    this.tone(2637.0, 0.22, 'triangle', 0.07, 0.11);
  }

  playSlash() {
    const now = performance.now();
    if (now - this.lastSlashAt < 90) return;
    this.lastSlashAt = now;
    this.tone(540, 0.07, 'sawtooth', 0.045, 0, 180);
  }

  playHit(isCrit: boolean) {
    const now = performance.now();
    if (now - this.lastHitAt < 55) return;
    this.lastHitAt = now;
    if (isCrit) {
      this.tone(720, 0.08, 'square', 0.065, 0, 1280);
    } else {
      this.tone(240, 0.05, 'triangle', 0.045, 0, 110);
    }
  }

  playThunder() {
    this.tone(420, 0.14, 'sawtooth', 0.08, 0, 75);
    this.tone(180, 0.18, 'square', 0.06, 0.04, 55);
  }

  playDash() {
    this.tone(320, 0.1, 'triangle', 0.07, 0, 880);
  }

  playLoot(isHighRarity: boolean) {
    if (isHighRarity) {
      this.tone(659.25, 0.09, 'square', 0.09, 0);
      this.tone(880, 0.09, 'square', 0.09, 0.07);
      this.tone(1318.5, 0.22, 'triangle', 0.12, 0.14);
    } else {
      this.tone(880, 0.06, 'triangle', 0.05, 0, 1174);
    }
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.14, 'square', 0.08, i * 0.07);
    });
  }

  playBreakthrough() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1567.98];
    notes.forEach((n, i) => {
      this.tone(n, 0.2, 'sawtooth', 0.085, i * 0.08);
    });
  }

  playBossWarn() {
    this.tone(190, 0.2, 'sawtooth', 0.1, 0, 140);
    this.tone(190, 0.22, 'sawtooth', 0.1, 0.26, 120);
  }
}

export const sfx = new ChiptuneAudio();
