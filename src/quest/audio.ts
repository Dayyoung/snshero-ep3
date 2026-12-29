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
// On iOS Safari HTMLAudioElement.volume is read-only (1.0), whereas Web Audio GainNode honors linear gain;
// 0.14 balances cleanly against Web Audio SFX (0.085-0.165) on iPhone speakers without ear fatigue.
const IOS_WEBAUDIO_BGM_VOLUME = 0.14;
const PLINK_MASTER_VOLUME = 0.105;
const GLOBAL_SFX_THROTTLE_MS = 120;
const BGM_FADE_OUT_MS = 160;
const BGM_FADE_IN_MS = 300;
const BGM_WEBAUDIO_FADE_SEC = 0.45;
const BGM_PLAY_WATCHDOG_MS = 1800;
// 44-byte silent WAV data URI used to synchronously unlock the persistent HTMLAudioElement on iOS Safari
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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
  | 'potion'
  | 'skill_flame'
  | 'skill_frost'
  | 'skill_lightning'
  | 'skill_astral'
  | 'stagger_break'
  | 'elem_reaction';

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
  skill_flame: 160,
  skill_frost: 160,
  skill_lightning: 140,
  skill_astral: 160,
  stagger_break: 450,
  elem_reaction: 180,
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
  private bgmElementUnlocked = false;
  private bgmMode: 'html' | 'webaudio' = 'html';
  private preferWebAudioBgm = false;
  private bgmRequestSeq = 0;
  private bgmFadeTimerId: number | null = null;
  private bgmWatchdogTimerId: number | null = null;
  private bgmNeedsResume = false;
  private bgmMasterGain: GainNode | null = null;
  private bgmMasterGainCtx: AudioContext | null = null;
  private bgmWebSource: AudioBufferSourceNode | null = null;
  private bgmWebGain: GainNode | null = null;
  private bgmWebFadingNodes: Array<{ source: AudioBufferSourceNode; gain: GainNode; timerId: number }> = [];
  private bgmWebBufferCache: { url: string; buffer: AudioBuffer } | null = null;
  private bgmWebLoadingSeq: number | null = null;
  private warmBgmRaw: { url: string; data: ArrayBuffer } | null = null;
  private warmBgmInFlightUrl: string | null = null;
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

  private isIosWebKit(): boolean {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua)) return true;
    return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
  }

  private getWebAudioBgmVolume(): number {
    return this.isIosWebKit() ? IOS_WEBAUDIO_BGM_VOLUME : BGM_VOLUME;
  }

  private primeIosAudioSession(): void {
    if (typeof navigator === 'undefined') return;
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session && session.type !== 'playback') {
        session.type = 'playback';
      }
    } catch {
      // Ignore on unsupported browsers
    }
  }

  private primeAudioContextSilentTick(): void {
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed') return;
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const silentBuf = ctx.createBuffer(1, 1, Math.max(8000, ctx.sampleRate || 22050));
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore in restricted environments
    }
  }

  private ensurePersistentBgmElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (this.bgmAudio) return this.bgmAudio;
    try {
      const el = new Audio();
      el.preload = 'auto';
      el.volume = BGM_VOLUME;
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.addEventListener('playing', () => {
        this.bgmElementUnlocked = true;
        this.bgmNeedsResume = false;
        this.clearBgmWatchdog();
      });
      this.bgmAudio = el;
      return el;
    } catch {
      return null;
    }
  }

  private primePersistentBgmElementSilently(): void {
    if (this.bgmElementUnlocked) return;
    const el = this.ensurePersistentBgmElement();
    if (!el) return;
    try {
      if (!el.src) {
        el.src = SILENT_WAV_DATA_URI;
      }
      el.muted = true;
      el.volume = 0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.bgmElementUnlocked = true;
          if (this.bgmMuted || el.src === SILENT_WAV_DATA_URI) {
            try {
              el.pause();
              el.currentTime = 0;
            } catch {}
          }
        }).catch(() => {});
      }
    } catch {
      // Ignore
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

    // Synchronously unlock iOS audioSession, Web Audio AudioContext, and persistent HTMLAudioElement
    // inside the user-gesture call stack so subsequent automatic Boss BGM transitions never hit NotAllowedError.
    this.primeIosAudioSession();
    this.ensureAudioContext();
    this.primeAudioContextSilentTick();

    if (!this.bgmMuted && !this.adSuspended) {
      if (!this.bgmElementUnlocked || this.bgmNeedsResume || !this.isBgmActuallyPlaying()) {
        this.syncBgmTrack(true);
      }
    } else if (!this.bgmElementUnlocked) {
      this.primePersistentBgmElementSilently();
    }

    if (!this.sfxPreloaded) {
      if (this.unlockTimerId !== null) {
        window.clearTimeout(this.unlockTimerId);
      }
      // Defer heavy SFX buffer preloading off the user-gesture frame to avoid 200ms+ Long Tasks.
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
      }, 32);
    }
  }

  /**
   * Lightweight passive recovery called on user interactions / visibility restore.
   * No-op when BGM is already playing cleanly; revives audio if iOS suspended or blocked playback.
   */
  public ensureBgmResumed(): void {
    if (this.disposed || this.adSuspended) return;
    if (!this.unlocked) {
      this.unlock();
      return;
    }
    this.primeIosAudioSession();
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    if (this.bgmMuted) return;
    if (this.bgmMode === 'webaudio') {
      if (this.bgmWebLoadingSeq === this.bgmRequestSeq) {
        return;
      }
      if (!this.bgmWebSource || this.bgmNeedsResume) {
        this.syncBgmTrack(true);
      }
      return;
    }
    if (!this.bgmAudio || this.bgmAudio.paused || this.bgmNeedsResume) {
      this.syncBgmTrack(true);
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
    const changed = this.bgmMuted !== muted;
    this.bgmMuted = muted;
    if (muted) {
      this.silenceBgmKeepingElementAlive();
    } else if (this.unlocked && (changed || this.bgmNeedsResume || !this.isBgmActuallyPlaying())) {
      this.syncBgmTrack(true);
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
    this.adPrevBgmWasPlaying = this.isBgmActuallyPlaying();
    this.sfxMuted = true;
    this.bgmMuted = true;
    plinkMuted(true);
    try {
      plinkStopAll();
    } catch {}
    this.silenceBgmKeepingElementAlive();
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
    if (this.audioCtx && this.audioCtx.state === 'suspended' && (!this.sfxMuted || !this.bgmMuted)) {
      try {
        void this.audioCtx.resume().catch(() => {});
      } catch {}
    }
    if (!this.bgmMuted && this.unlocked && this.adPrevBgmWasPlaying) {
      this.syncBgmTrack(false);
    }
    this.adPrevBgmWasPlaying = false;
  }

  public setZone(zone: ZoneId): void {
    if (this.currentZone === zone) return;
    this.currentZone = zone;
    if (!this.customBgmTrack && this.unlocked && !this.bgmMuted) {
      this.syncBgmTrack(false);
    }
  }

  public playCustomTrack(trackUrl: string | null): void {
    this.customBgmPlaylist = null;
    this.customBgmPlaylistIndex = 0;
    this.customBgmTrack = trackUrl;
    if (this.unlocked && !this.bgmMuted) {
      this.syncBgmTrack(false);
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
      this.syncBgmTrack(false);
    }
  }

  /**
   * Low-memory (~3MB compressed MP3) prefetch for an upcoming track (e.g., Tower Boss OST during Wave)
   * so iOS Web Audio GainNode fallback can decode & crossfade with zero network wait when the Boss spawns.
   */
  public warmOstTrack(trackId: OstTrackId): void {
    if (this.disposed || this.bgmMuted || typeof fetch !== 'function') return;
    const url = getOstTrackById(trackId)?.url;
    if (!url) return;
    if (this.warmBgmRaw?.url === url || this.warmBgmInFlightUrl === url || this.bgmWebBufferCache?.url === url) {
      return;
    }
    this.warmBgmInFlightUrl = url;
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (this.disposed || !arr) return;
        this.warmBgmRaw = { url, data: arr };
      })
      .catch(() => {})
      .finally(() => {
        if (this.warmBgmInFlightUrl === url) {
          this.warmBgmInFlightUrl = null;
        }
      });
  }

  public getActiveBgmTrack(): string | null {
    return this.activeBgmTrack;
  }

  public getBgmDebugState(): {
    mode: 'html' | 'webaudio';
    preferWebAudio: boolean;
    activeTrack: string | null;
    unlocked: boolean;
    elementUnlocked: boolean;
    muted: boolean;
    playing: boolean;
    needsResume: boolean;
    htmlElementRefCount: number;
  } {
    return {
      mode: this.bgmMode,
      preferWebAudio: this.preferWebAudioBgm,
      activeTrack: this.activeBgmTrack,
      unlocked: this.unlocked,
      elementUnlocked: this.bgmElementUnlocked,
      muted: this.bgmMuted,
      playing: this.isBgmActuallyPlaying(),
      needsResume: this.bgmNeedsResume,
      htmlElementRefCount: this.bgmAudio ? 1 : 0,
    };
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
  public playCombatFoley(kind: CombatFoleyKind, pitchScale = 1): void {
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
      const isMelodic =
        kind === 'loot_pickup' ||
        kind === 'level_up' ||
        kind === 'potion' ||
        kind === 'skill_frost' ||
        kind === 'skill_astral' ||
        kind === 'elem_reaction';
      const clampedScale = Number.isFinite(pitchScale) ? Math.max(0.78, Math.min(1.28, pitchScale)) : 1;
      // ±10-14% organic pitch variation (melodic chimes scale uniformly so intervals stay pure)
      const p = (isMelodic ? 0.92 + Math.random() * 0.16 : 0.88 + Math.random() * 0.24) * clampedScale;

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
        skill_flame: 0.13,
        skill_frost: 0.12,
        skill_lightning: 0.125,
        skill_astral: 0.12,
        stagger_break: 0.165,
        elem_reaction: 0.15,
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
        skill_flame: 290,
        skill_frost: 310,
        skill_lightning: 230,
        skill_astral: 320,
        stagger_break: 480,
        elem_reaction: 360,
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
        case 'skill_flame': {
          // Warm roaring flame whoosh + resonant sub-ignition thump (280ms)
          triggerNoise('bandpass', 200 * p, 120 * p, 1.35, 0.85, 0.26, 0, 560 * p);
          triggerNoise('highpass', 1400 * p, 900 * p, 0.8, 0.22, 0.18, 0.02);
          const sub = ctx.createOscillator();
          const subG = ctx.createGain();
          sub.type = 'triangle';
          sub.frequency.setValueAtTime(145 * p, t0);
          sub.frequency.exponentialRampToValueAtTime(48 * p, t0 + 0.22);
          subG.gain.setValueAtTime(0.001, t0);
          subG.gain.linearRampToValueAtTime(0.68, t0 + 0.016);
          subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
          sub.connect(subG);
          subG.connect(master);
          sub.start(t0);
          sub.stop(t0 + 0.27);
          break;
        }
        case 'skill_frost': {
          // Crystalline ice shimmer triad + crisp frost-snap noise (300ms)
          triggerNoise('bandpass', 2600 * p, 1100 * p, 2.4, 0.52, 0.16, 0);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(5200, t0);
          lp.connect(master);
          const iceNotes: Array<[number, number, number]> = [
            [1318.5 * p, 0, 0.22],
            [1760.0 * p, 0.028, 0.25],
            [2637.0 * p, 0.056, 0.24],
          ];
          for (const [freq, delay, dur] of iceNotes) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0 + delay);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.985, t0 + delay + dur);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(0.32, t0 + delay + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + delay + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + dur + 0.02);
          }
          break;
        }
        case 'skill_lightning': {
          // Crisp electric arc snap + dual-tap voltage crackle (220ms)
          triggerNoise('bandpass', 3400 * p, 850 * p, 2.8, 0.88, 0.12, 0);
          triggerNoise('bandpass', 2400 * p, 720 * p, 2.2, 0.54, 0.11, 0.065);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(2200, t0);
          lp.connect(master);
          const zap = ctx.createOscillator();
          const zapG = ctx.createGain();
          zap.type = 'sawtooth';
          zap.frequency.setValueAtTime(980 * p, t0);
          zap.frequency.exponentialRampToValueAtTime(210 * p, t0 + 0.14);
          zapG.gain.setValueAtTime(0.001, t0);
          zapG.gain.linearRampToValueAtTime(0.36, t0 + 0.005);
          zapG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
          zap.connect(zapG);
          zapG.connect(lp);
          zap.start(t0);
          zap.stop(t0 + 0.17);
          break;
        }
        case 'skill_astral': {
          // Radiant starlight beam/resonance harmonic sweep (310ms)
          triggerNoise('bandpass', 900 * p, 2400 * p, 2.0, 0.42, 0.22, 0, 1800 * p);
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(4200, t0);
          lp.connect(master);
          const astralNotes: Array<[number, OscillatorType, number, number]> = [
            [587.33 * p, 'triangle', 0, 0.28],
            [880.0 * p, 'sine', 0.024, 0.27],
            [1174.66 * p, 'sine', 0.052, 0.24],
          ];
          for (const [freq, type, delay, dur] of astralNotes) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0 + delay);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t0 + delay + dur);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(0.3, t0 + delay + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + delay + dur);
            osc.connect(g);
            g.connect(lp);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + dur + 0.02);
          }
          break;
        }
        case 'stagger_break': {
          // Heavy armor-shatter bass drop + crystalline fracture burst (460ms)
          const sub = ctx.createOscillator();
          const subG = ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(148 * p, t0);
          sub.frequency.exponentialRampToValueAtTime(36 * p, t0 + 0.36);
          subG.gain.setValueAtTime(0.001, t0);
          subG.gain.linearRampToValueAtTime(0.95, t0 + 0.012);
          subG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.42);
          sub.connect(subG);
          subG.connect(master);
          sub.start(t0);
          sub.stop(t0 + 0.44);

          triggerNoise('bandpass', 1800 * p, 420 * p, 1.5, 0.82, 0.24, 0.01);
          const shards: Array<[number, number, number]> = [
            [880 * p, 0.018, 0.22],
            [1244.5 * p, 0.042, 0.26],
            [1760 * p, 0.072, 0.28],
          ];
          for (const [freq, delay, dur] of shards) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, t0 + delay);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t0 + delay + dur);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(0.36, t0 + delay + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + delay + dur);
            osc.connect(g);
            g.connect(master);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + dur + 0.02);
          }
          break;
        }
        case 'elem_reaction': {
          // Layered elemental detonation punch + resonant harmonic chord (340ms)
          const punch = ctx.createOscillator();
          const punchG = ctx.createGain();
          punch.type = 'triangle';
          punch.frequency.setValueAtTime(165 * p, t0);
          punch.frequency.exponentialRampToValueAtTime(52 * p, t0 + 0.2);
          punchG.gain.setValueAtTime(0.001, t0);
          punchG.gain.linearRampToValueAtTime(0.84, t0 + 0.01);
          punchG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
          punch.connect(punchG);
          punchG.connect(master);
          punch.start(t0);
          punch.stop(t0 + 0.26);

          triggerNoise('bandpass', 2200 * p, 640 * p, 1.8, 0.68, 0.18, 0.008);
          const chord: Array<[number, number]> = [
            [659.25 * p, 0.016],
            [987.77 * p, 0.044],
            [1318.5 * p, 0.072],
          ];
          for (const [freq, delay] of chord) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, t0 + delay);
            g.gain.setValueAtTime(0.001, t0 + delay);
            g.gain.linearRampToValueAtTime(0.32, t0 + delay + 0.01);
            g.gain.exponentialRampToValueAtTime(0.0008, t0 + delay + 0.26);
            osc.connect(g);
            g.connect(master);
            osc.start(t0 + delay);
            osc.stop(t0 + delay + 0.28);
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

  private isBgmActuallyPlaying(): boolean {
    if (this.bgmMode === 'webaudio') {
      return Boolean(this.bgmWebSource && this.audioCtx && this.audioCtx.state === 'running');
    }
    return Boolean(
      this.bgmAudio &&
        !this.bgmAudio.paused &&
        !this.bgmAudio.ended &&
        this.bgmAudio.src &&
        this.bgmAudio.src !== SILENT_WAV_DATA_URI,
    );
  }

  private clearBgmFadeTimer(): void {
    if (this.bgmFadeTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmFadeTimerId);
      this.bgmFadeTimerId = null;
    }
  }

  private clearBgmWatchdog(): void {
    if (this.bgmWatchdogTimerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.bgmWatchdogTimerId);
      this.bgmWatchdogTimerId = null;
    }
  }

  private animateHtmlBgmVolume(
    bgm: HTMLAudioElement,
    fromVol: number,
    toVol: number,
    durationMs: number,
    reqSeq: number,
    onDone?: () => void,
  ): void {
    this.clearBgmFadeTimer();
    if (this.isIosWebKit() || durationMs <= 0 || typeof window === 'undefined') {
      try {
        bgm.volume = Math.max(0, Math.min(1, toVol));
      } catch {}
      onDone?.();
      return;
    }
    const startAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      bgm.volume = Math.max(0, Math.min(1, fromVol));
    } catch {}
    this.bgmFadeTimerId = window.setInterval(() => {
      if (this.disposed || this.bgmRequestSeq !== reqSeq || this.bgmAudio !== bgm) {
        this.clearBgmFadeTimer();
        return;
      }
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const t = Math.min(1, (now - startAt) / durationMs);
      try {
        bgm.volume = Math.max(0, Math.min(1, fromVol + (toVol - fromVol) * t));
      } catch {}
      if (t >= 1) {
        this.clearBgmFadeTimer();
        onDone?.();
      }
    }, 24);
  }

  private ensureBgmMasterGain(ctx: AudioContext): GainNode | null {
    if (this.bgmMasterGain && this.bgmMasterGainCtx === ctx) {
      return this.bgmMasterGain;
    }
    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(this.bgmMuted ? 0 : this.getWebAudioBgmVolume(), ctx.currentTime);
      master.connect(ctx.destination);
      this.bgmMasterGain = master;
      this.bgmMasterGainCtx = ctx;
      return master;
    } catch {
      return null;
    }
  }

  private stopWebAudioBgm(fadeSec = 0): void {
    const ctx = this.audioCtx;
    const prevSrc = this.bgmWebSource;
    const prevGain = this.bgmWebGain;
    this.bgmWebSource = null;
    this.bgmWebGain = null;

    if (prevSrc && prevGain && ctx && ctx.state !== 'closed' && fadeSec > 0 && typeof window !== 'undefined') {
      try {
        prevSrc.onended = null;
        const now = ctx.currentTime;
        prevGain.gain.cancelScheduledValues(now);
        prevGain.gain.setValueAtTime(Math.max(0.0001, prevGain.gain.value), now);
        prevGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
        const timerId = window.setTimeout(() => {
          try {
            prevSrc.stop();
          } catch {}
          try {
            prevSrc.disconnect();
            prevGain.disconnect();
          } catch {}
          this.bgmWebFadingNodes = this.bgmWebFadingNodes.filter((n) => n.source !== prevSrc);
        }, Math.ceil(fadeSec * 1000) + 60);
        this.bgmWebFadingNodes.push({ source: prevSrc, gain: prevGain, timerId });
      } catch {
        try {
          prevSrc.stop();
          prevSrc.disconnect();
          prevGain.disconnect();
        } catch {}
      }
    } else if (prevSrc) {
      try {
        prevSrc.onended = null;
        prevSrc.stop();
        prevSrc.disconnect();
      } catch {}
      try {
        prevGain?.disconnect();
      } catch {}
    }

    if (fadeSec <= 0) {
      for (const item of this.bgmWebFadingNodes) {
        if (typeof window !== 'undefined') {
          window.clearTimeout(item.timerId);
        }
        try {
          item.source.stop();
          item.source.disconnect();
          item.gain.disconnect();
        } catch {}
      }
      this.bgmWebFadingNodes = [];
    }
  }

  private advanceCustomBgmPlaylist(): void {
    if (this.disposed || this.bgmMuted) return;
    if (!this.customBgmPlaylist || this.customBgmPlaylist.length < 2) return;
    this.customBgmPlaylistIndex = (this.customBgmPlaylistIndex + 1) % this.customBgmPlaylist.length;
    this.customBgmTrack = this.customBgmPlaylist[this.customBgmPlaylistIndex];
    this.syncBgmTrack(false);
  }

  /**
   * iOS-proof Web Audio API BGM engine using the already-unlocked AudioContext + GainNode volume crossfade.
   * Never blocked by iOS HTMLMediaElement autoplay restrictions when bosses spawn automatically on timers.
   * Strictly bounds RAM to at most 1 decoded AudioBuffer at a time.
   */
  private async playBgmViaWebAudio(targetSrc: string, shouldRotate: boolean, reqSeq: number): Promise<void> {
    if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;
    this.ensureAudioContext();
    const ctx = this.audioCtx;
    if (!ctx || ctx.state === 'closed') {
      this.bgmNeedsResume = true;
      return;
    }
    this.primeIosAudioSession();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        this.bgmNeedsResume = true;
      }
    }
    if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;

    this.bgmMode = 'webaudio';
    this.clearBgmFadeTimer();
    this.clearBgmWatchdog();
    // Silence HTMLAudioElement without destroying it so both engines never double-play
    if (this.bgmAudio) {
      try {
        this.bgmAudio.onended = null;
        this.bgmAudio.muted = true;
        this.bgmAudio.pause();
      } catch {}
    }

    let decoded: AudioBuffer | null =
      this.bgmWebBufferCache && this.bgmWebBufferCache.url === targetSrc ? this.bgmWebBufferCache.buffer : null;

    if (!decoded) {
      this.bgmWebLoadingSeq = reqSeq;
      try {
        let rawBytes: ArrayBuffer | null = null;
        if (this.warmBgmRaw && this.warmBgmRaw.url === targetSrc) {
          rawBytes = this.warmBgmRaw.data.slice(0);
          this.warmBgmRaw = null;
        } else if (typeof fetch === 'function') {
          const res = await fetch(targetSrc);
          if (res.ok) {
            rawBytes = await res.arrayBuffer();
          }
        }
        if (!rawBytes || this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq || this.audioCtx !== ctx) {
          return;
        }
        decoded = await ctx.decodeAudioData(rawBytes);
        if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq || this.audioCtx !== ctx) {
          return;
        }
        // Strictly cache only the single active BGM track to keep iOS Safari RAM lean
        this.bgmWebBufferCache = { url: targetSrc, buffer: decoded };
      } catch {
        this.bgmNeedsResume = true;
        return;
      } finally {
        if (this.bgmWebLoadingSeq === reqSeq) {
          this.bgmWebLoadingSeq = null;
        }
      }
    }

    const master = this.ensureBgmMasterGain(ctx);
    if (!master || !decoded || this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;

    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(this.getWebAudioBgmVolume(), now);

      // Volume-crossfade out any previous Web Audio BGM track cleanly
      this.stopWebAudioBgm(BGM_WEBAUDIO_FADE_SEC);

      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.loop = !shouldRotate;

      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.0001, now);
      trackGain.gain.linearRampToValueAtTime(1.0, now + BGM_WEBAUDIO_FADE_SEC);

      src.connect(trackGain);
      trackGain.connect(master);

      if (shouldRotate) {
        src.onended = () => {
          if (this.bgmWebSource !== src) return;
          this.bgmWebSource = null;
          this.bgmWebGain = null;
          this.advanceCustomBgmPlaylist();
        };
      }

      this.bgmWebSource = src;
      this.bgmWebGain = trackGain;
      this.activeBgmTrack = targetSrc;
      this.bgmNeedsResume = ctx.state !== 'running';
      src.start(now);
    } catch {
      this.bgmNeedsResume = true;
    }
  }

  private syncBgmTrack(fromUserGesture = false): void {
    if (typeof window === 'undefined' || typeof Audio === 'undefined' || this.disposed) return;
    const targetSrc = this.customBgmTrack || ZONE_BGM_TRACKS[this.currentZone] || ZONE_BGM_TRACKS.village;
    const playlist = this.customBgmPlaylist;
    const shouldRotate = Boolean(playlist && playlist.length > 1 && this.customBgmTrack === targetSrc);

    // Same track already actively playing -> ensure volume/unmute and skip restart
    if (this.activeBgmTrack === targetSrc && this.isBgmActuallyPlaying() && !this.bgmMuted) {
      if (this.bgmMode === 'html' && this.bgmAudio) {
        this.bgmAudio.loop = !shouldRotate;
        this.bgmAudio.muted = false;
        this.bgmAudio.onended = shouldRotate ? () => this.advanceCustomBgmPlaylist() : null;
      }
      return;
    }

    const reqSeq = ++this.bgmRequestSeq;
    this.activeBgmTrack = targetSrc;
    this.clearBgmFadeTimer();
    this.clearBgmWatchdog();

    if (this.bgmMuted) {
      this.silenceBgmKeepingElementAlive();
      return;
    }

    // If HTMLAudioElement previously proved restricted on this iOS session, stay on Web Audio GainNode crossfade!
    if (this.preferWebAudioBgm) {
      void this.playBgmViaWebAudio(targetSrc, shouldRotate, reqSeq);
      return;
    }

    const bgm = this.ensurePersistentBgmElement();
    if (!bgm) {
      this.preferWebAudioBgm = true;
      void this.playBgmViaWebAudio(targetSrc, shouldRotate, reqSeq);
      return;
    }

    const startHtmlPlayback = () => {
      if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;
      this.bgmMode = 'html';
      this.stopWebAudioBgm(0);

      try {
        const resolvedTarget = new URL(targetSrc, window.location.href).href;
        const alreadyLoadedSameSrc = bgm.src === resolvedTarget && bgm.src !== SILENT_WAV_DATA_URI;

        bgm.loop = !shouldRotate;
        bgm.onended = shouldRotate ? () => this.advanceCustomBgmPlaylist() : null;
        bgm.muted = false;

        // Reuse the EXACT SAME pre-unlocked HTMLAudioElement (never destroy/recreate, never call .load()!)
        if (!alreadyLoadedSameSrc) {
          bgm.src = targetSrc;
        }
        bgm.volume = this.isIosWebKit() ? BGM_VOLUME : 0.001;

        const playPromise = bgm.play();
        const triggerWebAudioFallback = (reason?: unknown) => {
          if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;
          const errName = (reason as { name?: string } | null)?.name;
          if (errName === 'AbortError') return;
          this.preferWebAudioBgm = true;
          this.bgmNeedsResume = true;
          void this.playBgmViaWebAudio(targetSrc, shouldRotate, reqSeq);
        };

        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq) return;
              this.bgmElementUnlocked = true;
              this.bgmNeedsResume = false;
              this.clearBgmWatchdog();
              if (!this.isIosWebKit()) {
                this.animateHtmlBgmVolume(bgm, 0.001, BGM_VOLUME, BGM_FADE_IN_MS, reqSeq);
              }
            })
            .catch(triggerWebAudioFallback);
        }

        // Watchdog: if iOS Safari silently refuses or stalls playback after src swap (e.g. boss spawn),
        // seamlessly engage the Web Audio GainNode volume-crossfade engine instead of leaving silence.
        this.bgmWatchdogTimerId = window.setTimeout(() => {
          this.bgmWatchdogTimerId = null;
          if (this.disposed || this.bgmMuted || this.bgmRequestSeq !== reqSeq || this.bgmMode !== 'html') return;
          const iosSilentClockFreeze = this.isIosWebKit() && bgm.currentTime === 0 && bgm.readyState >= 2;
          if (bgm.paused || bgm.error || iosSilentClockFreeze) {
            triggerWebAudioFallback(new Error('BGM playback stalled on iOS/mobile'));
          }
        }, BGM_PLAY_WATCHDOG_MS);
      } catch (err) {
        this.preferWebAudioBgm = true;
        this.bgmNeedsResume = true;
        void this.playBgmViaWebAudio(targetSrc, shouldRotate, reqSeq);
      }
    };

    // On iOS WebKit or direct user gesture, swap & play immediately (no setTimeout that breaks gesture token).
    // On desktop/Android background transitions, smoothly duck volume down before swapping on the same element.
    const wasActivelyPlaying =
      this.bgmMode === 'html' && !bgm.paused && bgm.src && bgm.src !== SILENT_WAV_DATA_URI;
    if (!this.isIosWebKit() && !fromUserGesture && wasActivelyPlaying) {
      this.animateHtmlBgmVolume(bgm, bgm.volume, 0.001, BGM_FADE_OUT_MS, reqSeq, startHtmlPlayback);
    } else {
      startHtmlPlayback();
    }
  }

  /**
   * Mutes/pauses BGM while keeping the persistent HTMLAudioElement and AudioContext unlocked for later reuse.
   */
  private silenceBgmKeepingElementAlive(): void {
    this.bgmRequestSeq += 1;
    this.clearBgmFadeTimer();
    this.clearBgmWatchdog();
    this.stopWebAudioBgm(0.12);
    if (this.bgmMasterGain && this.audioCtx && this.audioCtx.state !== 'closed') {
      try {
        const now = this.audioCtx.currentTime;
        this.bgmMasterGain.gain.cancelScheduledValues(now);
        this.bgmMasterGain.gain.setTargetAtTime(0, now, 0.04);
      } catch {}
    }
    if (this.bgmAudio) {
      try {
        this.bgmAudio.onended = null;
        this.bgmAudio.muted = true;
        this.bgmAudio.volume = 0;
        this.bgmAudio.pause();
      } catch {}
    }
  }

  private stopBgm(): void {
    this.silenceBgmKeepingElementAlive();
    this.bgmWebBufferCache = null;
    this.warmBgmRaw = null;
    if (this.bgmMasterGain) {
      try {
        this.bgmMasterGain.disconnect();
      } catch {}
      this.bgmMasterGain = null;
      this.bgmMasterGainCtx = null;
    }
    if (this.bgmAudio) {
      try {
        this.bgmAudio.src = '';
      } catch {}
      this.bgmAudio = null;
      this.bgmElementUnlocked = false;
    }
  }

  private lastWildlifeAt = new Map<'bird' | 'seagull' | 'sheep', number>();

  /**
   * Procedural living-world wildlife ambience:
   * - 'bird': cheerful sunlit songbird chirp (2-3 bright melodic pitch glides)
   * - 'seagull': airy coastal gull cry
   * - 'sheep': warm formant-filtered vibrato bleat ("음매~")
   */
  public playWildlifeSound(kind: 'bird' | 'seagull' | 'sheep'): void {
    if (this.sfxMuted || !this.unlocked || this.disposed || typeof window === 'undefined') return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minCd = kind === 'bird' ? 4200 : kind === 'seagull' ? 5800 : 6200;
    const prev = this.lastWildlifeAt.get(kind) ?? 0;
    if (nowMs - prev < minCd) return;

    try {
      this.ensureAudioContext();
      const ctx = this.audioCtx;
      if (!ctx || ctx.state === 'closed') return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      this.lastWildlifeAt.set(kind, nowMs);
      const t0 = ctx.currentTime + 0.01;

      if (kind === 'bird') {
        // 2-3 crisp melodic songbird chirps ("짹짹!")
        const chirpCount = Math.random() < 0.55 ? 2 : 3;
        const basePitch = 2350 + Math.random() * 650;
        let offset = 0;
        for (let i = 0; i < chirpCount; i++) {
          const ct = t0 + offset;
          const dur = 0.068 + Math.random() * 0.032;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const hp = ctx.createBiquadFilter();
          osc.type = 'sine';
          const p0 = basePitch * (0.94 + i * 0.07 + Math.random() * 0.06);
          osc.frequency.setValueAtTime(p0, ct);
          osc.frequency.exponentialRampToValueAtTime(p0 * 1.42, ct + dur * 0.45);
          osc.frequency.exponentialRampToValueAtTime(p0 * 1.08, ct + dur);

          hp.type = 'highpass';
          hp.frequency.setValueAtTime(1400, ct);

          gain.gain.setValueAtTime(0.0001, ct);
          gain.gain.linearRampToValueAtTime(0.058, ct + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, ct + dur);

          osc.connect(hp);
          hp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ct);
          osc.stop(ct + dur + 0.015);
          offset += dur + 0.055 + Math.random() * 0.045;
        }
      } else if (kind === 'seagull') {
        // Breezy coastal gull call
        const calls = Math.random() < 0.65 ? 1 : 2;
        let offset = 0;
        for (let i = 0; i < calls; i++) {
          const ct = t0 + offset;
          const dur = 0.24 + Math.random() * 0.07;
          const osc = ctx.createOscillator();
          const bp = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          const f0 = 1280 + Math.random() * 220;
          osc.frequency.setValueAtTime(f0, ct);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, ct + dur * 0.32);
          osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, ct + dur);

          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1750, ct);
          bp.Q.setValueAtTime(2.6, ct);

          gain.gain.setValueAtTime(0.0001, ct);
          gain.gain.linearRampToValueAtTime(0.052, ct + 0.035);
          gain.gain.exponentialRampToValueAtTime(0.0001, ct + dur);

          osc.connect(bp);
          bp.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ct);
          osc.stop(ct + dur + 0.02);
          offset += dur + 0.14;
        }
      } else {
        // Warm realistic sheep bleat ("음매~") using vibrato-modulated sawtooth + vocal formants
        const dur = 0.52 + Math.random() * 0.14;
        const f0 = 225 + Math.random() * 38;

        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f0 * 0.92, t0);
        osc.frequency.linearRampToValueAtTime(f0 * 1.08, t0 + 0.08);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.86, t0 + dur);

        // Signature sheep vocal vibrato (~15Hz wobble)
        const vib = ctx.createOscillator();
        const vibGain = ctx.createGain();
        vib.type = 'sine';
        vib.frequency.setValueAtTime(14.5 + Math.random() * 2.5, t0);
        vibGain.gain.setValueAtTime(17, t0);
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);

        // Parallel vocal formants ("eh / ae" vowel resonance)
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(690, t0);
        f1.Q.setValueAtTime(3.4, t0);

        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(1520, t0);
        f2.Q.setValueAtTime(4.2, t0);

        const ampMod = ctx.createGain();
        const trem = ctx.createOscillator();
        const tremGain = ctx.createGain();
        trem.type = 'sine';
        trem.frequency.setValueAtTime(15, t0);
        tremGain.gain.setValueAtTime(0.24, t0);
        trem.connect(tremGain);
        tremGain.connect(ampMod.gain);
        ampMod.gain.setValueAtTime(0.85, t0);

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.linearRampToValueAtTime(0.095, t0 + 0.045);
        env.gain.setValueAtTime(0.088, t0 + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(f1);
        osc.connect(f2);
        f1.connect(ampMod);
        f2.connect(ampMod);
        ampMod.connect(env);
        env.connect(ctx.destination);

        osc.start(t0);
        vib.start(t0);
        trem.start(t0);
        osc.stop(t0 + dur + 0.02);
        vib.stop(t0 + dur + 0.02);
        trem.stop(t0 + dur + 0.02);
      }
    } catch {
      // Ignore WebAudio transient errors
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
