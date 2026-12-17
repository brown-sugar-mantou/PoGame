// Pure Web Audio API 8-bit chiptune & heavy impact SFX synthesizer

class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  public muted = false;
  private lastSlashAt = 0;
  private lastHitAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDing() {
    this.tone(1318.5, 0.12, 'triangle', 0.14, 0);
    this.tone(1975.5, 0.28, 'sine', 0.12, 0.07);
    this.tone(2637.0, 0.22, 'triangle', 0.07, 0.11);
  }

  /** Heavy melee sword swing (pitched by combo step 1/2/3) */
  playMeleeSlash(step: number) {
    if (step === 3) {
      this.tone(420, 0.16, 'sawtooth', 0.12, 0, 95);
      this.tone(190, 0.18, 'square', 0.1, 0.02, 55);
    } else if (step === 2) {
      this.tone(520, 0.11, 'sawtooth', 0.09, 0, 150);
    } else {
      this.tone(620, 0.09, 'sawtooth', 0.08, 0, 200);
    }
  }

  /** Charged Iaijutsu armor-break slash */
  playChargeRelease() {
    this.tone(880, 0.1, 'triangle', 0.11, 0, 1760);
    this.tone(360, 0.22, 'sawtooth', 0.13, 0.04, 70);
  }

  /** Ranged flying sword shot */
  playSlash() {
    const now = performance.now();
    if (now - this.lastSlashAt < 80) return;
    this.lastSlashAt = now;
    this.tone(740, 0.07, 'triangle', 0.05, 0, 320);
  }

  playHit(isCrit: boolean, heavy = false) {
    const now = performance.now();
    if (now - this.lastHitAt < 45) return;
    this.lastHitAt = now;
    if (heavy) {
      this.tone(160, 0.12, 'square', 0.11, 0, 52);
      this.tone(680, 0.08, 'sawtooth', 0.07, 0, 1240);
    } else if (isCrit) {
      this.tone(720, 0.08, 'square', 0.065, 0, 1280);
    } else {
      this.tone(240, 0.055, 'triangle', 0.05, 0, 110);
    }
  }

  /** Perfect dodge bullet-time trigger */
  playPerfectDodge() {
    this.tone(987.77, 0.1, 'sine', 0.13, 0, 1567.98);
    this.tone(1567.98, 0.26, 'triangle', 0.11, 0.06, 523.25);
  }

  /** Boss shield shatter / stagger break */
  playShieldBreak() {
    this.tone(1046.5, 0.1, 'sawtooth', 0.13, 0, 220);
    this.tone(783.99, 0.14, 'square', 0.11, 0.06, 140);
    this.tone(1567.98, 0.28, 'triangle', 0.12, 0.12, 880);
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
    this.tone(150, 0.28, 'sawtooth', 0.13, 0, 90);
    this.tone(150, 0.32, 'sawtooth', 0.13, 0.32, 75);
  }
}

export const sfx = new ChiptuneAudio();
