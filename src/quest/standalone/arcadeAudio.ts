// Shared WebAudio synthesizer for SNSHero Quest standalone pages
// Zero external audio dependency — crisp tactile SFX for Library, Slot, Last War & Slime Race

class ArcadeAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureCtx();
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    vol = 0.14,
    delay = 0,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol * 0.38, t0 + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(duration: number, filterFreq: number, vol = 0.1, delay = 0, q = 1.2): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleCount = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol * 0.38, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
  }

  // --- Library Book SFX ---
  public playPageFlip(direction: 'next' | 'prev' = 'next'): void {
    const f0 = direction === 'next' ? 1400 : 1050;
    this.noise(0.18, f0, 0.09, 0, 0.9);
    this.noise(0.12, f0 * 1.35, 0.06, 0.05, 1.4);
    this.tone(direction === 'next' ? 240 : 190, direction === 'next' ? 320 : 140, 0.09, 'sine', 0.04, 0.02);
  }

  public playPageZoom(): void {
    this.tone(360, 540, 0.11, 'sine', 0.07);
  }

  // --- Slot Machine SFX ---
  public playSlotLever(): void {
    this.tone(180, 95, 0.12, 'sawtooth', 0.11);
    this.tone(320, 480, 0.14, 'triangle', 0.08, 0.06);
  }

  public playReelTick(): void {
    this.tone(520 + Math.random() * 120, 380, 0.032, 'square', 0.035);
  }

  public playReelStop(reelIndex: number, isSpecial = false): void {
    const base = 150 + reelIndex * 38;
    this.tone(base, base * 0.65, 0.09, 'triangle', 0.16);
    this.noise(0.05, 650, 0.06);
    if (isSpecial) {
      this.tone(523.25 * (1 + reelIndex * 0.12), 783.99 * (1 + reelIndex * 0.1), 0.22, 'sine', 0.14, 0.02);
    }
  }

  public playTeaseTension(): void {
    [440, 493.88, 554.37, 622.25, 698.46].forEach((f, idx) => {
      this.tone(f, f * 1.04, 0.14, 'sawtooth', 0.06, idx * 0.11);
    });
  }

  public playSlotWin(tier: 'small' | 'big' | 'mega'): void {
    const notes =
      tier === 'mega'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093]
        : tier === 'big'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
          : [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, tier === 'mega' ? 0.28 : 0.18, 'triangle', 0.15, idx * 0.075);
      if (tier !== 'small') {
        this.tone(n * 2, n * 2, 0.14, 'sine', 0.06, idx * 0.075 + 0.02);
      }
    });
  }

  public playCoinDrop(delay = 0): void {
    this.tone(1850 + Math.random() * 220, 2400, 0.07, 'sine', 0.05, delay);
  }

  // --- Last War SFX ---
  public playGunshot(weaponTier: number): void {
    if (weaponTier >= 3) {
      this.tone(920, 220, 0.085, 'sawtooth', 0.07);
      this.noise(0.05, 1900, 0.04);
    } else if (weaponTier === 2) {
      this.tone(320, 120, 0.055, 'square', 0.06);
      this.noise(0.04, 1200, 0.045);
    } else if (weaponTier === 1) {
      this.noise(0.09, 750, 0.09);
      this.tone(170, 70, 0.08, 'triangle', 0.08);
    } else {
      this.tone(420, 160, 0.045, 'square', 0.055);
    }
  }

  public playGatePass(positive: boolean): void {
    if (positive) {
      this.tone(440, 880, 0.16, 'triangle', 0.14);
      this.tone(660, 1320, 0.16, 'sine', 0.1, 0.05);
    } else {
      this.tone(240, 95, 0.2, 'sawtooth', 0.13);
    }
  }

  public playExplosion(big = false): void {
    this.noise(big ? 0.42 : 0.22, big ? 280 : 480, big ? 0.18 : 0.12, 0, 0.7);
    this.tone(big ? 120 : 165, 38, big ? 0.36 : 0.18, 'sawtooth', big ? 0.16 : 0.1);
  }

  // --- Slime Race SFX ---
  public playRaceStartHorn(): void {
    this.tone(392, 392, 0.14, 'square', 0.09, 0);
    this.tone(392, 392, 0.14, 'square', 0.09, 0.28);
    this.tone(784, 820, 0.35, 'sawtooth', 0.14, 0.56);
  }

  public playSlimeBoost(): void {
    this.tone(380, 960, 0.15, 'sine', 0.1);
  }

  public playSlimeMud(): void {
    this.tone(170, 85, 0.14, 'triangle', 0.1);
    this.noise(0.1, 320, 0.07);
  }

  public playSlimeSkill(): void {
    [523.25, 659.25, 1046.5].forEach((f, i) => {
      this.tone(f, f * 1.12, 0.14, 'triangle', 0.1, i * 0.045);
    });
  }

  public playFanfare(victory: boolean): void {
    if (victory) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.tone(f, f, i === 3 ? 0.4 : 0.15, 'triangle', 0.15, i * 0.11);
      });
    } else {
      [330, 293.66, 246.94, 196].forEach((f, i) => {
        this.tone(f, f * 0.96, 0.2, 'sawtooth', 0.09, i * 0.13);
      });
    }
  }

  // --- Full-Screen Hero Ultimate Impact SFX ---
  public playUltimateImpact(element: 'ice' | 'wind' | 'fire' | 'iron' | 'star' = 'ice'): void {
    // Sub-bass shockwave boom
    this.tone(135, 34, 0.55, 'sawtooth', 0.2);
    this.noise(0.45, element === 'wind' ? 1400 : element === 'ice' ? 2100 : 420, 0.18, 0, 0.75);
    // Elemental harmonic fanfare sweep
    const chord =
      element === 'ice'
        ? [587.33, 880, 1174.66, 1760]
        : element === 'wind'
          ? [523.25, 783.99, 1046.5, 1567.98]
          : element === 'fire'
            ? [440, 554.37, 659.25, 1108.73]
            : [392, 587.33, 783.99, 1174.66];
    chord.forEach((f, idx) => {
      this.tone(f, f * 1.06, 0.34, 'triangle', 0.12, 0.04 + idx * 0.055);
    });
  }
}

export const arcadeAudio = new ArcadeAudioEngine();
