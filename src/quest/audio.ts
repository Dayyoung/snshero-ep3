import {
  muted as plinkMuted,
  play as plinkPlay,
  preload as plinkPreload,
  stopAll as plinkStopAll,
  unlockAudio as plinkUnlock,
  volume as plinkVolume,
} from './plinkfx/play';
import { PLINK_PRESETS, type PlinkEffectName } from './plinkfx/presets';
import { getOstTrackById, type OstTrackId } from './ostCatalog';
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
  village: '/quest-assets/ost/06_kaze_elwin_village.mp3',
  forest: '/quest-assets/ost/04_silia_gale.mp3',
  cave: '/quest-assets/ost/08_balian_crimson_order.mp3',
  beach: '/quest-assets/ost/03_kadan_starlight.mp3',
  desert: '/quest-assets/ost/05_ignis_white_flame.mp3',
  lavaland: '/quest-assets/ost/09_leonar_sky_grandmaster.mp3',
  boss: '/quest-assets/ost/10_abyss_lucian_finale.mp3',
};

// Softened SFX volumes (~35% of original) to eliminate ear fatigue
const SFX_MP3_VOLUME = 0.085;
const BGM_VOLUME = 0.065;
const PLINK_MASTER_VOLUME = 0.105;
const GLOBAL_SFX_THROTTLE_MS = 120;

// Repetitive combat sounds permanently silenced to prevent audio spam in dense battles
const SUPPRESSED_REPETITIVE_SFX = new Set<QuestSoundName>([
  'hit1',
  'hit2',
  'hurt',
  'kill1',
  'kill2',
  'loot',
  'noloot',
]);

const SUPPRESSED_REPETITIVE_PLINKS = new Set<PlinkEffectName>([
  'kadan_slash',
  'celia_gust',
  'ignis_flame',
  'grimli_axe',
]);

const SOUND_COOLDOWN_MS: Partial<Record<QuestSoundName, number>> = {
  heal: 220,
  chest: 180,
  achievement: 250,
  firefox: 250,
  npc: 150,
};

export class QuestAudioManager {
  private muted = false;
  private unlocked = false;
  private pools = new Map<QuestSoundName, HTMLAudioElement[]>();
  private audioCtx: AudioContext | null = null;
  private sfxBuffers = new Map<QuestSoundName, AudioBuffer>();
  private sfxLoading = new Set<QuestSoundName>();
  private lastPlayedAt = new Map<QuestSoundName, number>();
  private lastAnySfxAt = 0;
  private currentZone: ZoneId = 'village';
  private customBgmTrack: string | null = null;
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
    this.ensureAudioContext();
    if (this.audioCtx) {
      this.preloadWebAudioBuffers(['achievement', 'firefox', 'chest', 'heal', 'teleport', 'npc']);
    }
    if (!this.muted) {
      this.syncBgmTrack();
    }
  }

  private ensureAudioContext(): void {
    if (typeof window === 'undefined') return;
    if (!this.audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctor) {
        try {
          this.audioCtx = new Ctor();
        } catch {
          this.audioCtx = null;
        }
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
  }

  private preloadWebAudioBuffers(names: QuestSoundName[]): void {
    for (const name of names) {
      this.ensureBufferLoaded(name);
    }
  }

  private ensureBufferLoaded(name: QuestSoundName): void {
    if (!this.audioCtx || this.sfxBuffers.has(name) || this.sfxLoading.has(name)) return;
    if (typeof fetch !== 'function') return;
    this.sfxLoading.add(name);
    fetch(`/quest-assets/audio/sounds/${name}.mp3`)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr || !this.audioCtx || this.audioCtx.state === 'closed') return null;
        return this.audioCtx.decodeAudioData(arr);
      })
      .then((buf) => {
        if (buf) {
          this.sfxBuffers.set(name, buf);
        }
      })
      .catch(() => {})
      .finally(() => {
        this.sfxLoading.delete(name);
      });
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
    if (!this.customBgmTrack && this.unlocked && !this.muted) {
      this.syncBgmTrack();
    }
  }

  public playCustomTrack(trackUrl: string | null): void {
    this.customBgmTrack = trackUrl;
    if (!this.muted) {
      this.syncBgmTrack();
    }
  }

  public playOstTrack(trackId: OstTrackId): void {
    const meta = getOstTrackById(trackId);
    this.playCustomTrack(meta.url);
  }

  public play(name: QuestSoundName): void {
    if (this.muted) return;
    if (SUPPRESSED_REPETITIVE_SFX.has(name)) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastAnySfxAt < GLOBAL_SFX_THROTTLE_MS) return;
    const minCd = SOUND_COOLDOWN_MS[name] ?? 50;
    const prevAt = this.lastPlayedAt.get(name) ?? 0;
    if (now - prevAt < minCd) return;
    this.lastAnySfxAt = now;
    this.lastPlayedAt.set(name, now);

    if (this.unlocked) {
      this.ensureAudioContext();
      const ctx = this.audioCtx;
      const buf = this.sfxBuffers.get(name);
      if (ctx && buf && ctx.state !== 'closed') {
        try {
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const gain = ctx.createGain();
          gain.gain.value = SFX_MP3_VOLUME;
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(0);
          return;
        } catch {}
      } else if (ctx && ctx.state !== 'closed') {
        this.ensureBufferLoaded(name);
      }
    }

    const pool = this.pools.get(name);
    if (!pool || pool.length === 0) return;

    const el = pool.find((item) => item.paused || item.ended);
    if (!el) return;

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
    if (SUPPRESSED_REPETITIVE_PLINKS.has(name)) return;
    const preset = PLINK_PRESETS[name];
    if (!preset) return;
    try {
      const softenedVol = Math.max(0.04, volume * 0.35);
      plinkPlay(preset, { volume: softenedVol, cooldown: 0.28, voices: 2 });
    } catch {
      // Ignore audio errors
    }
  }

  private syncBgmTrack(): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
    const targetSrc = this.customBgmTrack || ZONE_BGM_TRACKS[this.currentZone] || ZONE_BGM_TRACKS.village;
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
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      try {
        void this.audioCtx.close().catch(() => {});
      } catch {}
      this.audioCtx = null;
    }
    this.sfxBuffers.clear();
    try {
      plinkStopAll();
    } catch {}
  }
}
