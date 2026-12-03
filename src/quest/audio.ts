import type { ZoneId } from './types';

export type QuestSoundName =
  | 'loot'
  | 'hit1'
  | 'hit2'
  | 'hurt'
  | 'heal'
  | 'chat'
  | 'revive'
  | 'death'
  | 'firefox'
  | 'achievement'
  | 'kill1'
  | 'kill2'
  | 'noloot'
  | 'teleport'
  | 'chest'
  | 'npc'
  | 'npc-end';

const SOUND_NAMES: QuestSoundName[] = [
  'loot',
  'hit1',
  'hit2',
  'hurt',
  'heal',
  'chat',
  'revive',
  'death',
  'firefox',
  'achievement',
  'kill1',
  'kill2',
  'noloot',
  'teleport',
  'chest',
  'npc',
  'npc-end',
];

const ZONE_MELODIES: Record<ZoneId, number[]> = {
  village: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63],
  forest: [220.0, 261.63, 329.63, 293.66, 261.63, 220.0],
  beach: [293.66, 369.99, 440.0, 587.33, 440.0, 369.99],
  desert: [220.0, 233.08, 293.66, 329.63, 293.66, 233.08],
  cave: [146.83, 174.61, 196.0, 174.61, 164.81, 146.83],
  lavaland: [164.81, 196.0, 220.0, 233.08, 220.0, 196.0],
  boss: [130.81, 155.56, 196.0, 185.0, 155.56, 130.81],
};

export class QuestAudioManager {
  private muted = false;
  private unlocked = false;
  private pools = new Map<QuestSoundName, HTMLAudioElement[]>();
  private currentZone: ZoneId = 'village';
  private audioCtx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    this.preloadSounds();
  }

  private preloadSounds(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    for (const name of SOUND_NAMES) {
      try {
        const audio = new Audio(`/quest-assets/audio/sounds/${name}.mp3`);
        audio.preload = 'auto';
        audio.volume = 0.55;
        this.pools.set(name, [audio]);
      } catch {
        // Ignore in restricted environments
      }
    }
  }

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx && !this.audioCtx) {
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
    } catch {}
    if (!this.muted) {
      this.startAmbientBgm();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAmbientBgm();
    } else if (this.unlocked) {
      this.startAmbientBgm();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;
    this.bgmStep = 0;
  }

  public play(name: QuestSoundName): void {
    if (this.muted) return;
    const pool = this.pools.get(name);
    if (!pool || pool.length === 0) return;

    let el = pool.find((item) => item.paused || item.ended);
    if (!el && pool.length < 3) {
      try {
        el = pool[0].cloneNode(true) as HTMLAudioElement;
        el.volume = 0.55;
        pool.push(el);
      } catch {
        el = pool[0];
      }
    }
    if (!el) el = pool[0];

    try {
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } catch {}
  }

  private startAmbientBgm(): void {
    if (this.bgmTimer !== null || typeof window === 'undefined') return;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.audioCtx || this.audioCtx.state !== 'running') return;
      try {
        const notes = ZONE_MELODIES[this.currentZone] || ZONE_MELODIES.village;
        const freq = notes[this.bgmStep % notes.length];
        this.bgmStep += 1;

        const now = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = this.currentZone === 'boss' || this.currentZone === 'lavaland' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.025, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.68);
      } catch {}
    }, 750);
  }

  private stopAmbientBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public dispose(): void {
    this.stopAmbientBgm();
    if (this.audioCtx) {
      try {
        void this.audioCtx.close().catch(() => {});
      } catch {}
      this.audioCtx = null;
    }
  }
}
