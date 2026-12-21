class DiaAudioEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    gainVal: number,
    delaySec = 0,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + Math.min(0.015, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  private noise(durationSec: number, gainVal: number, filterFreq: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  }

  playSlash() {
    this.noise(0.09, 0.09, 1400);
    this.tone(320, 110, 0.08, 'sawtooth', 0.05);
  }

  playHit(crit = false) {
    if (crit) {
      this.tone(180, 55, 0.14, 'sawtooth', 0.12);
      this.tone(760, 420, 0.1, 'triangle', 0.08);
      this.noise(0.09, 0.11, 900);
    } else {
      this.tone(150, 62, 0.08, 'triangle', 0.09);
      this.noise(0.05, 0.06, 650);
    }
  }

  playSpell(kind: 'fire' | 'frost' | 'lightning' | 'holy' | 'physical') {
    if (kind === 'fire') {
      this.noise(0.24, 0.11, 450);
      this.tone(240, 75, 0.22, 'sawtooth', 0.07);
    } else if (kind === 'frost') {
      this.tone(1180, 640, 0.16, 'sine', 0.07);
      this.tone(1620, 960, 0.12, 'triangle', 0.05, 0.03);
    } else if (kind === 'lightning') {
      this.noise(0.14, 0.12, 2600);
      this.tone(980, 220, 0.14, 'sawtooth', 0.06);
    } else if (kind === 'holy') {
      this.tone(523.25, 659.25, 0.18, 'triangle', 0.07);
      this.tone(783.99, 1046.5, 0.22, 'sine', 0.06, 0.04);
    } else {
      this.noise(0.16, 0.12, 520);
      this.tone(190, 65, 0.16, 'sawtooth', 0.09);
    }
  }

  playPotion() {
    this.tone(420, 720, 0.09, 'sine', 0.08);
    this.tone(580, 960, 0.11, 'sine', 0.07, 0.07);
  }

  playGold() {
    this.tone(1318.5, 1760, 0.06, 'sine', 0.06);
    this.tone(1760, 2093, 0.09, 'triangle', 0.05, 0.045);
  }

  playUniqueDrop() {
    // Classic Diablo-style metallic ring chime
    this.tone(880, 880, 0.22, 'sine', 0.09);
    this.tone(1318.5, 1318.5, 0.28, 'triangle', 0.08, 0.06);
    this.tone(1760, 1760, 0.42, 'sine', 0.09, 0.13);
  }

  playLevelUp() {
    const notes = [293.66, 369.99, 440, 587.33, 739.99];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, 0.32, 'triangle', 0.08, idx * 0.065);
    });
  }

  playPortal() {
    this.tone(220, 660, 0.35, 'sine', 0.07);
    this.tone(330, 880, 0.38, 'triangle', 0.05, 0.06);
  }

  playDeath() {
    this.tone(220, 82, 0.55, 'sawtooth', 0.09);
    this.tone(165, 62, 0.65, 'triangle', 0.08, 0.1);
  }
}

export const diaAudio = new DiaAudioEngine();
