import {
  muted as plinkMuted,
  play as plinkPlay,
  preload as plinkPreload,
  stopAll as plinkStopAll,
  unlockAudio as plinkUnlock,
  volume as plinkVolume,
} from './plinkfx/play';
import { PLINK_PRESETS, type PlinkEffectName } from './plinkfx/presets';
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

const ZONE_BGM_TRACKS: Record<ZoneId, string> = {
  village: '/hs-assets/snshero-audio/bgm/tavern_hub.mp3',
  forest: '/hs-assets/snshero-audio/bgm/collection.mp3',
  cave: '/hs-assets/snshero-audio/bgm/collection.mp3',
  beach: '/hs-assets/snshero-audio/bgm/mulligan.mp3',
  desert: '/hs-assets/snshero-audio/bgm/mulligan.mp3',
  lavaland: '/hs-assets/snshero-audio/bgm/duel_1.mp3',
  boss: '/hs-assets/snshero-audio/bgm/duel_2.mp3',
};

const SFX_MP3_VOLUME = 0.24;
const BGM_VOLUME = 0.2;
const PLINK_MASTER_VOLUME = 0.3;

export class QuestAudioManager {
  private muted = false;
  private unlocked = false;
  private pools = new Map<QuestSoundName, HTMLAudioElement[]>();
  private currentZone: ZoneId = 'village';
  private activeBgmTrack: string | null = null;
  private bgmAudio: HTMLAudioElement | null = null;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    plinkVolume(PLINK_MASTER_VOLUME);
    plinkMuted(initialMuted);
    this.preloadSounds();
  }

  private preloadSounds(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    for (const name of SOUND_NAMES) {
      try {
        const audio = new Audio(`/quest-assets/audio/sounds/${name}.mp3`);
        audio.preload = 'auto';
        audio.volume = SFX_MP3_VOLUME;
        this.pools.set(name, [audio]);
      } catch {
        // Ignore in restricted environments
      }
    }
    try {
      plinkUnlock();
      void plinkPreload(Object.values(PLINK_PRESETS), 2).catch(() => {});
    } catch {
      // Ignore in headless/non-AudioContext environments
    }
  }

  public unlock(): void {
    if (!this.unlocked) {
      this.unlocked = true;
      try {
        plinkVolume(PLINK_MASTER_VOLUME);
        plinkUnlock();
      } catch {}
    }
    if (!this.muted) {
      this.syncBgmTrack();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    plinkMuted(muted);
    if (muted) {
      this.stopBgm();
      try {
        plinkStopAll();
      } catch {}
    } else if (this.unlocked) {
      this.syncBgmTrack();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;
    if (this.unlocked && !this.muted) {
      this.syncBgmTrack();
    }
  }

  public play(name: QuestSoundName): void {
    if (this.muted) return;
    const pool = this.pools.get(name);
    if (!pool || pool.length === 0) return;

    let el = pool.find((item) => item.paused || item.ended);
    if (!el && pool.length < 3) {
      try {
        el = pool[0].cloneNode(true) as HTMLAudioElement;
        el.volume = SFX_MP3_VOLUME;
        pool.push(el);
      } catch {
        el = pool[0];
      }
    }
    if (!el) el = pool[0];

    try {
      el.volume = SFX_MP3_VOLUME;
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    } catch {}
  }

  public playPlink(name: PlinkEffectName, volume = 0.34): void {
    if (this.muted || !this.unlocked) return;
    const preset = PLINK_PRESETS[name];
    if (!preset) return;
    try {
      plinkPlay(preset, { volume, cooldown: 0.2, voices: 2 });
    } catch {
      // Ignore audio errors
    }
  }

  private syncBgmTrack(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const targetSrc = ZONE_BGM_TRACKS[this.currentZone] || ZONE_BGM_TRACKS.village;
    if (this.activeBgmTrack === targetSrc && this.bgmAudio) {
      if (this.bgmAudio.paused && !this.muted) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }

    this.stopBgm();
    this.activeBgmTrack = targetSrc;
    try {
      const bgm = new Audio(targetSrc);
      bgm.loop = true;
      bgm.volume = BGM_VOLUME;
      this.bgmAudio = bgm;
      if (!this.muted) {
        bgm.play().catch(() => {});
      }
    } catch {
      // Ignore in restricted environments
    }
  }

  private stopBgm(): void {
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {}
      this.bgmAudio = null;
    }
  }

  public dispose(): void {
    this.stopBgm();
    try {
      plinkStopAll();
    } catch {}
  }
}
