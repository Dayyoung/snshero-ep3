export type SoundKey =
  | 'UI_Button'
  | 'UI_Confirm'
  | 'UI_SkillConfirm'
  | 'UI_ItemChange'
  | 'ExpPickup'
  | 'GoldPickup'
  | 'GoldDrop'
  | 'RuneDrop'
  | 'SoulStone'
  | 'SkillUp'
  | 'UpgradeBig'
  | 'UpgradeSmall'
  | 'FireExplosion'
  | 'BombExplosion'
  | 'BossDieExplosion'
  | 'MonsterHit'
  | 'RunSuccess'
  | 'RunOver'
  | 'Blacksmith'
  | 'Sell'
  | 'WarriorSFX_AxeThrow'
  | 'WizardSFX_ArcaneBall'
  | 'BrawlerSFX_Fist'
  | 'HunterSFX_BombExplosion'
  | 'BossSFX_SkullKingAttack'
  | 'BossSFX_HellBlossomAppearance'
  | 'BossSFX_HellBlossomFireBall'
  | 'BossSFX_SwampPrincessDash'
  | 'BossSFX_NightmareSlash'
  | 'BossSFX_FrozenJudgeIceBeam'
  | 'BossSFX_DoomThunderAppear'
  | 'BossSFX_DoomThunderElectricShock';

class TowerAudioManager {
  private ctx: AudioContext | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private currentBgmKey: string | null = null;
  private sfxCache = new Map<string, string>();
  private availableAudio = new Set<string>();
  private manifestLoaded = false;
  private lastSfxTime = new Map<string, number>();

  public bgmVolume = 0.42;
  public sfxVolume = 0.62;
  public muted = false;

  async loadManifest() {
    if (this.manifestLoaded) return;
    this.manifestLoaded = true;
    try {
      const res = await fetch('/tower-assets/manifest.json');
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.audio) {
        for (const [k, url] of Object.entries(data.audio as Record<string, string>)) {
          this.availableAudio.add(k);
          this.sfxCache.set(k, url);
        }
      }
    } catch {
      // Fallback to WebAudio synth
    }
  }

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.getCtx();
    if (this.bgmAudio && this.bgmAudio.paused && !this.muted && this.currentBgmKey) {
      this.bgmAudio.play().catch(() => {});
    }
  }

  public syncSettings(bgmVol: number, sfxVol: number, muted: boolean) {
    this.bgmVolume = bgmVol;
    this.sfxVolume = sfxVol;
    this.muted = muted;
    if (this.bgmAudio) {
      this.bgmAudio.volume = muted ? 0 : Math.max(0, Math.min(1, bgmVol));
      if (muted) {
        this.bgmAudio.pause();
      } else if (this.currentBgmKey && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
    }
  }

  public playBgm(key: string) {
    if (this.currentBgmKey === key && this.bgmAudio && !this.bgmAudio.paused) return;
    this.currentBgmKey = key;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    if (!this.availableAudio.has(key)) {
      return;
    }
    const url = this.sfxCache.get(key)!;
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = this.muted ? 0 : this.bgmVolume;
    this.bgmAudio = audio;
    if (!this.muted) {
      audio.play().catch(() => {});
    }
  }

  public stopBgm() {
    this.currentBgmKey = null;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
  }

  public playSfx(key: SoundKey, throttleMs = 70) {
    if (this.muted || this.sfxVolume <= 0.01) return;
    const now = performance.now();
    const prev = this.lastSfxTime.get(key) || 0;
    if (now - prev < throttleMs) return;
    this.lastSfxTime.set(key, now);

    if (this.availableAudio.has(key)) {
      const url = this.sfxCache.get(key)!;
      const a = new Audio(url);
      a.volume = Math.min(1, this.sfxVolume);
      a.play().catch(() => this.playSynthFallback(key));
      return;
    }
    this.playSynthFallback(key);
  }

  public playLegendaryDrop() {
    if (this.muted) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.06);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.14 * this.sfxVolume, ctx.currentTime + i * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.06 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.06);
      osc.stop(ctx.currentTime + i * 0.06 + 0.48);
    });
  }

  private playSynthFallback(key: SoundKey) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (key === 'ExpPickup' || key === 'GoldPickup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(key === 'ExpPickup' ? 880 : 1174, t);
      osc.frequency.exponentialRampToValueAtTime(key === 'ExpPickup' ? 1320 : 1568, t + 0.07);
      gain.gain.setValueAtTime(0.06 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    } else if (key === 'MonsterHit' || key === 'BrawlerSFX_Fist') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.06);
      gain.gain.setValueAtTime(0.08 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    } else if (key === 'SkillUp' || key === 'UpgradeBig' || key === 'RunSuccess') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.setValueAtTime(554, t + 0.08);
      osc.frequency.setValueAtTime(659, t + 0.16);
      gain.gain.setValueAtTime(0.11 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(220, t + 0.06);
      gain.gain.setValueAtTime(0.06 * this.sfxVolume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }
}

export const towerAudio = new TowerAudioManager();
