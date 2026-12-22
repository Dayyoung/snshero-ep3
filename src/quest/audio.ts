import {
  context as plinkContext,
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
  private sfxMuted = false;
  private bgmMuted = false;
  private unlocked = false;
  private pools = new Map<QuestSoundName, HTMLAudioElement[]>();
  private audioCtx: AudioContext | null = null;
  private ownsAudioCtx = false;
  private unlockTimerId: number | null = null;
  private disposed = false;
  private sfxBuffers = new Map<QuestSoundName, AudioBuffer>();
  private sfxLoading = new Set<QuestSoundName>();
  private lastPlayedAt = new Map<QuestSoundName, number>();
  private lastAnySfxAt = 0;
  private currentZone: ZoneId = 'village';
  private customBgmTrack: string | null = null;
  private customBgmPlaylist: string[] | null = null;
  private customBgmPlaylistIndex = 0;
  private activeBgmTrack: string | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private adSuspended = false;
  private adPrevSfxMuted = false;
  private adPrevBgmMuted = false;
  private adPrevBgmWasPlaying = false;

  private sfxPreloaded = false;

  constructor(initialSfxMuted = false, initialBgmMuted = initialSfxMuted) {
    this.sfxMuted = initialSfxMuted;
    this.bgmMuted = initialBgmMuted;
    plinkVolume(PLINK_MASTER_VOLUME);
    plinkMuted(initialSfxMuted);
    // Defer SFX audio fetching and WebAudio preload until unlock() on first user gesture
    // so initial page load avoids 10+ speculative audio HTTP requests.
  }

  private preloadSounds(): void {
    if (this.sfxPreloaded || typeof window === 'undefined' || typeof Audio === 'undefined') return;
    this.sfxPreloaded = true;
    for (const name of SOUND_NAMES) {
      if (SUPPRESSED_REPETITIVE_SFX.has(name)) continue;
      try {
        const audio = new Audio(`/quest-assets/audio/sounds/${name}.mp3`);
        audio.preload = 'none';
        audio.volume = SFX_MP3_VOLUME;
        this.pools.set(name, [audio]);
      } catch {
        // Ignore in restricted environments
      }
    }
    const activePlinkPresets = Object.entries(PLINK_PRESETS)
      .filter(([key]) => !SUPPRESSED_REPETITIVE_PLINKS.has(key as PlinkEffectName))
      .map(([, preset]) => preset);
    if (activePlinkPresets.length > 0) {
      try {
        plinkUnlock();
        void plinkPreload(activePlinkPresets, 2).catch(() => {});
      } catch {
        // Ignore in headless/non-AudioContext environments
      }
    }
  }

  private hasUserGesture(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    return !ua || ua.hasBeenActive;
  }

  public unlock(): void {
    const canPlay = this.hasUserGesture();
    if (!this.unlocked && canPlay) {
      this.unlocked = true;
      try {
        plinkVolume(PLINK_MASTER_VOLUME);
        plinkUnlock();
      } catch {}
    }
    if (!canPlay || this.disposed) return;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    if (!this.sfxPreloaded || !this.bgmAudio) {
      if (this.unlockTimerId !== null) {
        window.clearTimeout(this.unlockTimerId);
      }
      // Defer AudioContext creation and asset preloading off the user-gesture frame to avoid 200ms+ Long Tasks.
      this.unlockTimerId = window.setTimeout(() => {
        this.unlockTimerId = null;
        if (this.disposed) return;
        if (!this.sfxMuted && !this.sfxPreloaded) {
          this.preloadSounds();
        }
        this.ensureAudioContext();
        if (this.audioCtx && !this.sfxMuted) {
          this.preloadWebAudioBuffers(['achievement', 'firefox', 'chest', 'heal', 'teleport', 'npc']);
        }
        if (!this.bgmMuted) {
          this.syncBgmTrack();
        }
      }, 32);
    }
  }

  private ensureAudioContext(): void {
    if (typeof window === 'undefined') return;
    if (!this.audioCtx) {
      try {
        this.audioCtx = plinkContext();
        this.ownsAudioCtx = false;
      } catch {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          try {
            this.audioCtx = new Ctor();
            this.ownsAudioCtx = true;
          } catch {
            this.audioCtx = null;
            this.ownsAudioCtx = false;
          }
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

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
    plinkMuted(muted);
    if (!muted) {
      if (this.unlocked) {
        this.preloadSounds();
      }
    } else {
      try {
        plinkStopAll();
      } catch {}
    }
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
    if (muted) {
      this.stopBgm();
    } else if (this.unlocked) {
      this.syncBgmTrack();
    }
  }

  public isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  public setMuted(muted: boolean): void {
    this.setSfxMuted(muted);
    this.setBgmMuted(muted);
  }

  public isMuted(): boolean {
    return this.sfxMuted && this.bgmMuted;
  }

  public suspendForAd(): void {
    if (this.adSuspended) return;
    this.adSuspended = true;
    this.adPrevSfxMuted = this.sfxMuted;
    this.adPrevBgmMuted = this.bgmMuted;
    this.adPrevBgmWasPlaying = Boolean(this.bgmAudio && !this.bgmAudio.paused);
    this.sfxMuted = true;
    this.bgmMuted = true;
    plinkMuted(true);
    try {
      plinkStopAll();
    } catch {}
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
      } catch {}
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      try {
        void this.audioCtx.suspend().catch(() => {});
      } catch {}
    }
  }

  public resumeAfterAd(): void {
    if (!this.adSuspended) return;
    this.adSuspended = false;
    this.sfxMuted = this.adPrevSfxMuted;
    this.bgmMuted = this.adPrevBgmMuted;
    plinkMuted(this.sfxMuted);
    if (this.disposed) return;
    if (this.audioCtx && this.audioCtx.state === 'suspended' && !this.sfxMuted) {
      try {
        void this.audioCtx.resume().catch(() => {});
      } catch {}
    }
    if (!this.bgmMuted && this.unlocked) {
      if (this.bgmAudio && this.adPrevBgmWasPlaying) {
        this.bgmAudio.play().catch(() => {});
      } else if (this.adPrevBgmWasPlaying) {
        this.syncBgmTrack();
      }
    }
    this.adPrevBgmWasPlaying = false;
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;
    if (!this.customBgmTrack && this.unlocked && !this.bgmMuted) {
      this.syncBgmTrack();
    }
  }

  public playCustomTrack(trackUrl: string | null): void {
    this.customBgmPlaylist = null;
    this.customBgmPlaylistIndex = 0;
    this.customBgmTrack = trackUrl;
    if (this.unlocked && !this.bgmMuted) {
      this.syncBgmTrack();
    }
  }

  public playOstTrack(trackId: OstTrackId): void {
    const meta = getOstTrackById(trackId);
    this.playCustomTrack(meta.url);
  }

  public playOstRotation(trackIds: readonly OstTrackId[], startIndex = 0): void {
    const urls = trackIds.map((id) => getOstTrackById(id).url).filter(Boolean);
    if (urls.length === 0) return;
    const safeIdx = ((startIndex % urls.length) + urls.length) % urls.length;
    this.customBgmPlaylist = urls;
    this.customBgmPlaylistIndex = safeIdx;
    this.customBgmTrack = urls[safeIdx];
    if (this.unlocked && !this.bgmMuted) {
      this.syncBgmTrack();
    }
  }

  public getActiveBgmTrack(): string | null {
    return this.activeBgmTrack;
  }

  /**
   * Diablo-style iconic Legendary (deep golden bell chime) & Mythic (primal crimson crystal fanfare) drop SFX.
   */
  public playDiabloDrop(rarity: 'legendary' | 'mythic'): void {
    if (this.sfxMuted || typeof window === 'undefined') return;
    try {
      this.ensureAudioContext();
      const ctx = this.audioCtx;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(rarity === 'mythic' ? 0.24 : 0.19, now);
      master.connect(ctx.destination);

      // 1. Deep resonant sub-thump (Diablo impact hit)
      const impactOsc = ctx.createOscillator();
      const impactGain = ctx.createGain();
      impactOsc.type = 'triangle';
      impactOsc.frequency.setValueAtTime(rarity === 'mythic' ? 140 : 120, now);
      impactOsc.frequency.exponentialRampToValueAtTime(42, now + 0.35);
      impactGain.gain.setValueAtTime(0.9, now);
      impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      impactOsc.connect(impactGain);
      impactGain.connect(master);
      impactOsc.start(now);
      impactOsc.stop(now + 0.45);

      // 2. Iconic metallic golden bell chime harmonics
      const notes =
        rarity === 'mythic'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98] // C5 major radiant fanfare
          : [587.33, 880.0, 1174.66, 1760.0]; // D5-A5-D6-A6 classic Diablo golden chime
      notes.forEach((freq, idx) => {
        const start = now + (rarity === 'mythic' ? idx * 0.065 : idx * 0.045);
        const dur = rarity === 'mythic' ? 1.45 : 1.15;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(rarity === 'mythic' ? 0.42 : 0.36, start + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + dur + 0.04);
      });
    } catch {
      // Ignore audio errors in headless environments
    }
  }

  public play(name: QuestSoundName): void {
    if (this.sfxMuted) return;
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
    if (this.sfxMuted || !this.unlocked) return;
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
      if (this.bgmAudio.paused && !this.bgmMuted) {
        this.bgmAudio.play().catch(() => {});
      }
      return;
    }

    this.stopBgm();
    this.activeBgmTrack = targetSrc;
    try {
      const bgm = new Audio(targetSrc);
      const playlist = this.customBgmPlaylist;
      const shouldRotate = Boolean(playlist && playlist.length > 1 && this.customBgmTrack === targetSrc);
      bgm.loop = !shouldRotate;
      bgm.volume = BGM_VOLUME;
      if (shouldRotate && playlist) {
        bgm.onended = () => {
          if (this.disposed || this.bgmMuted) return;
          if (!this.customBgmPlaylist || this.customBgmPlaylist.length < 2) return;
          this.customBgmPlaylistIndex = (this.customBgmPlaylistIndex + 1) % this.customBgmPlaylist.length;
          this.customBgmTrack = this.customBgmPlaylist[this.customBgmPlaylistIndex];
          this.syncBgmTrack();
        };
      }
      this.bgmAudio = bgm;
      if (!this.bgmMuted) {
        bgm.play().catch(() => {});
      }
    } catch {
      // Ignore in restricted environments
    }
  }

  private stopBgm(): void {
    if (this.bgmAudio) {
      try {
        this.bgmAudio.onended = null;
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {}
      this.bgmAudio = null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.unlockTimerId !== null) {
      window.clearTimeout(this.unlockTimerId);
      this.unlockTimerId = null;
    }
    this.stopBgm();
    if (this.ownsAudioCtx && this.audioCtx && this.audioCtx.state !== 'closed') {
      try {
        void this.audioCtx.close().catch(() => {});
      } catch {}
    }
    this.audioCtx = null;
    this.ownsAudioCtx = false;
    this.sfxBuffers.clear();
    try {
      plinkStopAll();
    } catch {}
  }
}
