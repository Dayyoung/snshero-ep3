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

export type CombatFoleyKind =
  | 'hit'
  | 'crit'
  | 'kill'
  | 'hurt'
  | 'parry'
  | 'slash'
  | 'dash'
  | 'boss_roar'
  | 'loot_pickup'
  | 'level_up'
  | 'potion';

const FOLEY_COOLDOWN_MS: Record<CombatFoleyKind, number> = {
  hit: 75,
  slash: 75,
  crit: 95,
  kill: 90,
  hurt: 130,
  parry: 110,
  dash: 140,
  loot_pickup: 70,
  potion: 180,
  boss_roar: 900,
  level_up: 600,
};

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
  private lastFoleyAt = new Map<CombatFoleyKind, number>();
  private activeFoleyEnds: number[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private noiseBufferCtx: AudioContext | null = null;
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

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBufferCtx === ctx) {
      return this.noiseBuffer;
    }
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.35));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Subtle pink-tilted smoothing eliminates brittle digital fizz
        prev = prev * 0.32 + white * 0.68;
        data[i] = prev;
      }
      this.noiseBuffer = buf;
      this.noiseBufferCtx = ctx;
      return buf;
    } catch {
      return null;
    }
  }

  /**
   * Velvet-tuned procedural WebAudio combat Foley synthesizer.
   * Per-kind throttled, polyphony-ducked, pitch-randomized, and lowpass-shaped for zero ear fatigue.
   */
  public playCombatFoley(kind: CombatFoleyKind): void {
    if (this.sfxMuted || !this.unlocked || this.disposed || typeof window === 'undefined') return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prevAt = this.lastFoleyAt.get(kind) ?? 0;
    const minCd = FOLEY_COOLDOWN_MS[kind] ?? 80;
    if (nowMs - prevAt < minCd) return;

    // Prune expired voices & enforce soft concurrency ceiling so dense combat never clips
    let write = 0;
    for (let i = 0; i < this.activeFoleyEnds.length; i++) {
      if (this.activeFoleyEnds[i] > nowMs) {
        this.activeFoleyEnds[write++] = this.activeFoleyEnds[i];
      }
    }
    this.activeFoleyEnds.length = write;

    const isLowPriority = kind === 'hit' || kind === 'slash' || kind === 'loot_pickup';
    if (isLowPriority && this.activeFoleyEnds.length >= 6) return;

    try {
      this.ensureAudioContext();
      const ctx = this.audioCtx;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      this.lastFoleyAt.set(kind, nowMs);
      const polyDuck = this.activeFoleyEnds.length >= 4 ? 0.68 : this.activeFoleyEnds.length >= 2 ? 0.84 : 1.0;

      const t0 = ctx.currentTime;
      const isMelodic = kind === 'loot_pickup' || kind === 'level_up' || kind === 'potion';
      // ±10-14% organic pitch variation (melodic chimes scale uniformly so intervals stay pure)
      const p = isMelodic ? 0.90 + Math.random() * 0.20 : 0.88 + Math.random() * 0.24;

      const master = ctx.createGain();
      const baseVolMap: Record<CombatFoleyKind, number> = {
        hit: 0.085,
        slash: 0.072,
        crit: 0.135,
        kill: 0.12,
        hurt: 0.13,
        parry: 0.125,
        dash: 0.10,
        loot_pickup: 0.095,
        potion: 0.115,
        boss_roar: 0.165,
        level_up: 0.155,
      };
      const durMsMap: Record<CombatFoleyKind, number> = {
        hit: 80,
        slash: 95,
        crit: 190,
        kill: 170,
        hurt: 150,
        parry: 240,
        dash: 130,
        loot_pickup: 135,
        potion: 240,
        boss_roar: 780,
        level_up: 880,
      };
      const ceiling = Math.max(0.06, Math.min(0.17, baseVolMap[kind] * polyDuck));
      master.gain.setValueAtTime(ceiling, t0);
      master.connect(ctx.destination);
      this.activeFoleyEnds.push(nowMs + durMsMap[kind]);

      const triggerNoise = (
        filterType: BiquadFilterType,
        startFreq: number,
        endFreq: number,
        q: number,
        peakGain: number,
        durSec: number,
        delaySec = 0,
        midFreq?: number,
      ) => {
        const buf = this.getNoiseBuffer(ctx);
        if (!buf) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const flt = ctx.createBiquadFilter();
        flt.type = filterType;
        flt.Q.setValueAtTime(q, t0 + delaySec);
        flt.frequency.setValueAtTime(Math.max(60, startFreq), t0 + delaySec);
        if (midFreq !== undefined) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(60, midFreq), t0 + delaySec + durSec * 0.42);
          flt.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), t0 + delaySec + durSec);
        } else if (endFreq !== startFreq) {
          flt.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), t0 + delaySec + durSec);
        }
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0008, t0 + delaySec);
        g.gain.linearRampToValueAtTime(peakGain, t0 + delaySec + Math.min(0.014, durSec * 0.2));
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + delaySec + durSec);
        src.connect(flt);
        flt.connect(g);
        g.connect(master);
        src.start(t0 + delaySec);
        src.stop(t0 + delaySec + durSec + 0.02);
      };

      switch (kind) {
        case 'hit': {
          // Warm muted sub-thump (135->55Hz triangle, 65ms) + soft filtered body click (bandpass 900Hz, 35ms)
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(135 * p, t0);
          osc.frequency.exponentialRampToValueAtTime(55 * p, t0 + 0.065);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(420, t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.88, t0 + 0.004);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.07);
          osc.connect(lp);
          lp.connect(g);
          g.connect(master);
          osc.start(t0);
          osc.stop(t0 + 0.08);
          triggerNoise('bandpass', 900 * p, 680 * p, 2.2, 0.44, 0.035);
          break;
        }
        case 'crit': {
          // Punchy low-end snap (180->60Hz) + bright crystalline metallic harmonic ping (1320 + 1980Hz, 160ms)
          const snap = ctx.createOscillator();
          const snapG = ctx.createGain();
          snap.type = 'triangle';
          snap.frequency.setValueAtTime(180 * p, t0);
          snap.frequency.exponentialRampToValueAtTime(60 * p, t0 + 0.08);
          snapG.gain.setValueAtTime(0.001, t0);
          snapG.gain.linearRampToValueAtTime(0.92, t0 + 0.004);
          snapG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
          snap.connect(snapG);
          snapG.connect(master);
          snap.start(t0);
          snap.stop(t0 + 0.1);

          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(4200, t0);
          lp.connect(master);
          for (const [freq, amp] of [
            [1320 * p, 0.46],
            [1980 * p, 0.3],
          ] as const) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(amp, t0 + 0.006);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.165);
            osc.connect(g);
            g.connect(lp);
            osc.start(t0);
            osc.stop(t0 + 0.18);
          }
          triggerNoise('bandpass', 2200 * p, 1400 * p, 2.4, 0.22, 0.028);
          break;
        }
        case 'kill': {
          // Satisfying low bass drop (115->38Hz, 120ms) + soft airy dissolve chime (740->988Hz, 130ms)
          const sub = ctx.createOscillator();
          const subG = ctx.createGain();
          sub.type = 'triangle';
          sub.frequency.setValueAtTime(115 * p, t0);
          sub.frequency.exponentialRampToValueAtTime(38 * p, t0 + 0.12);
          subG.gain.setValueAtTime(0.001, t0);
          subG.gain.linearRampToValueAtTime(0.86, t0 + 0.006);
          subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.13);
          sub.connect(subG);
          subG.connect(master);
          sub.start(t0);
          sub.stop(t0 + 0.145);

          const chime = ctx.createOscillator();
          const chimeLp = ctx.createBiquadFilter();
          const chimeG = ctx.createGain();
          chime.type = 'sine';
          chime.frequency.setValueAtTime(740 * p, t0 + 0.015);
          chime.frequency.exponentialRampToValueAtTime(988 * p, t0 + 0.145);
          chimeLp.type = 'lowpass';
          chimeLp.frequency.setValueAtTime(2800, t0);
          chimeG.gain.setValueAtTime(0.001, t0 + 0.015);
          chimeG.gain.linearRampToValueAtTime(0.32, t0 + 0.032);
          chimeG.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.15);
          chime.connect(chimeLp);
          chimeLp.connect(chimeG);
          chimeG.connect(master);
          chime.start(t0 + 0.015);
          chime.stop(t0 + 0.165);

          triggerNoise('bandpass', 1400 * p, 700 * p, 1.8, 0.18, 0.095, 0.01);
          break;
        }
        case 'hurt': {
          // Heavy dull impact thud (95->35Hz sine/triangle, 130ms) with subtle lowpass grit
          const thud1 = ctx.createOscillator();
          const thud2 = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const g = ctx.createGain();
          thud1.type = 'sine';
          thud2.type = 'triangle';
          thud1.frequency.setValueAtTime(95 * p, t0);
          thud1.frequency.exponentialRampToValueAtTime(35 * p, t0 + 0.13);
          thud2.frequency.setValueAtTime(76 * p, t0);
          thud2.frequency.exponentialRampToValueAtTime(30 * p, t0 + 0.13);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(340, t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.88, t0 + 0.006);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.138);
          thud1.connect(lp);
          thud2.connect(lp);
          lp.connect(g);
          g.connect(master);
          thud1.start(t0);
          thud2.start(t0);
          thud1.stop(t0 + 0.15);
          thud2.stop(t0 + 0.15);
          triggerNoise('lowpass', 420 * p, 190 * p, 1.2, 0.42, 0.09);
          break;
        }
        case 'parry': {
          // Crisp ringing steel clang (1680 + 2520 + 3140Hz inharmonic metallic shimmer, 220ms)
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(5200, t0);
          lp.connect(master);
          const partials: Array<[number, OscillatorType, number, number]> = [
            [1680 * p, 'triangle', 0.44, 0.22],
            [2520 * p, 'sine', 0.34, 0.21],
            [3140 * p, 'sine', 0.24, 0.19],
          ];
          for (const [freq, type, amp, dur] of partials) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(amp, t0 + 0.003);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(t0);
            osc.stop(t0 + dur + 0.02);
          }
          triggerNoise('bandpass', 2800 * p, 1900 * p, 3.0, 0.32, 0.026);
          break;
        }
        case 'slash': {
          // Tight filtered whoosh/blade swish (bandpass sweep 1600->480Hz, 80ms)
          triggerNoise('bandpass', 1600 * p, 480 * p, 2.5, 0.85, 0.082);
          const air = ctx.createOscillator();
          const airG = ctx.createGain();
          air.type = 'triangle';
          air.frequency.setValueAtTime(480 * p, t0);
          air.frequency.exponentialRampToValueAtTime(175 * p, t0 + 0.055);
          airG.gain.setValueAtTime(0.001, t0);
          airG.gain.linearRampToValueAtTime(0.16, t0 + 0.008);
          airG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
          air.connect(airG);
          airG.connect(master);
          air.start(t0);
          air.stop(t0 + 0.07);
          break;
        }
        case 'dash': {
          // Brisk airy wind-blink sweep (bandpass 450->1800->600Hz, 110ms) + tiny arcane pop
          triggerNoise('bandpass', 450 * p, 600 * p, 2.0, 0.78, 0.112, 0, 1800 * p);
          const pop = ctx.createOscillator();
          const popG = ctx.createGain();
          pop.type = 'sine';
          pop.frequency.setValueAtTime(420 * p, t0);
          pop.frequency.exponentialRampToValueAtTime(880 * p, t0 + 0.052);
          popG.gain.setValueAtTime(0.001, t0);
          popG.gain.linearRampToValueAtTime(0.32, t0 + 0.006);
          popG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.062);
          pop.connect(popG);
          popG.connect(master);
          pop.start(t0);
          pop.stop(t0 + 0.072);
          break;
        }
        case 'boss_roar': {
          // Deep ominous Diablo-style war-horn / dread sub-swell (78 + 117Hz sawtooth through lowpass 280Hz, 0.75s)
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.Q.setValueAtTime(2.1, t0);
          lp.frequency.setValueAtTime(160, t0);
          lp.frequency.linearRampToValueAtTime(280, t0 + 0.16);
          lp.frequency.exponentialRampToValueAtTime(135, t0 + 0.75);
          const env = ctx.createGain();
          env.gain.setValueAtTime(0.001, t0);
          env.gain.linearRampToValueAtTime(0.88, t0 + 0.09);
          env.gain.setValueAtTime(0.76, t0 + 0.36);
          env.gain.exponentialRampToValueAtTime(0.001, t0 + 0.75);
          lp.connect(env);
          env.connect(master);

          for (const [freq, type] of [
            [78 * p, 'sawtooth'],
            [117 * p, 'sawtooth'],
            [52 * p, 'sine'],
          ] as const) {
            const osc = ctx.createOscillator();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.92, t0 + 0.75);
            osc.connect(lp);
            osc.start(t0);
            osc.stop(t0 + 0.78);
          }
          triggerNoise('lowpass', 220, 110, 1.2, 0.25, 0.55, 0.03);
          break;
        }
        case 'loot_pickup': {
          // Tactile coin/gem sparkle arpeggio (1046Hz -> 1568Hz quick crisp sine, 110ms)
          const notes: Array<[number, number, number, number]> = [
            [1046.5 * p, 0, 0.068, 0.42],
            [1567.98 * p, 0.036, 0.088, 0.46],
            [2093.0 * p, 0.048, 0.068, 0.16],
          ];
          for (const [freq, delay, dur, amp] of notes) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0 + delay);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(amp, t0 + delay + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + delay + dur);
            osc.connect(g);
            g.connect(master);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + dur + 0.02);
          }
          break;
        }
        case 'level_up': {
          // Radiant heroic triad arpeggio (523.25 -> 659.25 -> 783.99 -> 1046.5Hz with warm shimmer, 0.85s)
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(4400, t0);
          lp.connect(master);

          const root = ctx.createOscillator();
          const rootG = ctx.createGain();
          root.type = 'triangle';
          root.frequency.setValueAtTime(261.63 * p, t0);
          rootG.gain.setValueAtTime(0.001, t0);
          rootG.gain.linearRampToValueAtTime(0.32, t0 + 0.04);
          rootG.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.82);
          root.connect(rootG);
          rootG.connect(lp);
          root.start(t0);
          root.stop(t0 + 0.85);

          const triad = [523.25, 659.25, 783.99, 1046.5];
          triad.forEach((baseFreq, idx) => {
            const start = t0 + idx * 0.075;
            const dur = 0.85 - idx * 0.075;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === triad.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(baseFreq * p, start);
            g.gain.setValueAtTime(0.001, start);
            g.gain.linearRampToValueAtTime(idx === triad.length - 1 ? 0.44 : 0.34, start + 0.014);
            g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(start);
            osc.stop(start + dur + 0.03);
          });
          break;
        }
        case 'potion': {
          // Warm glassy bubble-gulp + soft ascending heal chime (440 -> 660 -> 880Hz, 220ms)
          for (const [f0, f1, delay] of [
            [290 * p, 520 * p, 0],
            [360 * p, 640 * p, 0.042],
          ] as const) {
            const gulp = ctx.createOscillator();
            const gulpG = ctx.createGain();
            gulp.type = 'sine';
            gulp.frequency.setValueAtTime(f0, t0 + delay);
            gulp.frequency.exponentialRampToValueAtTime(f1, t0 + delay + 0.044);
            gulpG.gain.setValueAtTime(0.001, t0 + delay);
            gulpG.gain.linearRampToValueAtTime(0.38, t0 + delay + 0.008);
            gulpG.gain.exponentialRampToValueAtTime(0.001, t0 + delay + 0.048);
            gulp.connect(gulpG);
            gulpG.connect(master);
            gulp.start(t0 + delay);
            gulp.stop(t0 + delay + 0.056);
          }
          const healNotes: Array<[number, number]> = [
            [440 * p, 0.06],
            [660 * p, 0.105],
            [880 * p, 0.15],
          ];
          for (const [freq, delay] of healNotes) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0 + delay);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(0.32, t0 + delay + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.235);
            osc.connect(g);
            g.connect(master);
            osc.start(t0 + delay);
            osc.stop(t0 + 0.25);
          }
          break;
        }
      }
    } catch {
      // Ignore audio errors in headless/restricted environments
    }
  }

  public play(name: QuestSoundName | string): void {
    if (this.sfxMuted) return;

    // Route combat/loot foley aliases through procedural velvet synthesizer (zero extra MP3 fetches)
    if (name === 'hit1' || name === 'hit2' || name === 'hit') {
      this.playCombatFoley('hit');
      return;
    }
    if (name === 'kill1' || name === 'kill2') {
      this.playCombatFoley('kill');
      return;
    }
    if (name === 'hurt') {
      this.playCombatFoley('hurt');
      return;
    }
    if (name === 'loot') {
      this.playCombatFoley('loot_pickup');
      return;
    }
    if (name === 'slash') {
      this.playCombatFoley('slash');
      return;
    }
    if (name === 'parry') {
      this.playCombatFoley('parry');
      return;
    }

    const qName = name as QuestSoundName;
    if (SUPPRESSED_REPETITIVE_SFX.has(qName)) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastAnySfxAt < GLOBAL_SFX_THROTTLE_MS) return;
    const minCd = SOUND_COOLDOWN_MS[qName] ?? 50;
    const prevAt = this.lastPlayedAt.get(qName) ?? 0;
    if (now - prevAt < minCd) return;
    this.lastAnySfxAt = now;
    this.lastPlayedAt.set(qName, now);

    if (this.unlocked) {
      this.ensureAudioContext();
      const ctx = this.audioCtx;
      const buf = this.sfxBuffers.get(qName);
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
        this.ensureBufferLoaded(qName);
      }
    }

    const pool = this.pools.get(qName);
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
    this.noiseBuffer = null;
    this.noiseBufferCtx = null;
    this.activeFoleyEnds.length = 0;
    this.sfxBuffers.clear();
    try {
      plinkStopAll();
    } catch {}
  }
}
