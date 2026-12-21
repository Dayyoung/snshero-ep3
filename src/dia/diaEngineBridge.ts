import { BrowserQuestEngine } from '../quest/engine';
import type { DiaEquipSlot } from './diaItemsData';
import {
  addDiaLootToBag,
  getDiaRpgState,
  openEp4SetupModal,
  registerDiaStatsMutatedCallback,
  syncDiaEngineContext,
} from './diaRpgState';

let bridgeInstalled = false;
let activeEngine: any = null;
let lastLootAt = 0;

declare global {
  interface Window {
    diaCmd?: (cmd: string) => boolean;
    testClass?: () => boolean;
  }
}

export function getActiveDiaEngine(): any {
  return activeEngine;
}

function applyNicknameToEngine(engine: any): void {
  if (!engine || !engine.player) return;
  const { profile } = getDiaRpgState();
  if (profile.nickname && profile.nickname.trim().length > 0) {
    engine.player.name = profile.nickname.trim();
  }
}

export function jumpToEpisode4ClassTest(): boolean {
  const engine = activeEngine;
  if (engine) {
    try {
      engine.audio?.unlock?.();
      if (!engine.started && typeof engine.startGame === 'function') {
        engine.startGame(getDiaRpgState().profile.nickname || undefined, 4);
      } else if (typeof engine.loadStage === 'function') {
        engine.started = true;
        engine.loadStage(4, true, true);
      }
      if (typeof engine.showToast === 'function') {
        engine.showToast(
          engine.lang === 'en'
            ? '[TEST] Moved to Episode 4 start — Opening Nickname & Class Selection.'
            : '[테스트] 에피소드 4 시작으로 이동했습니다. 닉네임·직업 선택창을 엽니다.',
        );
      }
    } catch (err) {
      console.warn('[dia] jumpToEpisode4ClassTest warning:', err);
    }
  }
  syncDiaEngineContext({ episode: 4, started: true });
  openEp4SetupModal(true);
  return true;
}

export function handleDiaSlashCommand(rawInput: string): boolean {
  const normalized = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  if (normalized === '/test class' || normalized === '/testclass') {
    return jumpToEpisode4ClassTest();
  }
  return false;
}

function installChatCommandInterceptor(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Expose console helpers for /test class
  window.diaCmd = (cmd: string) => handleDiaSlashCommand(cmd);
  window.testClass = () => jumpToEpisode4ClassTest();

  // Intercept Enter key in any in-game chat input when the user types "/test class"
  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA')) return;
      if (target.dataset?.diaIgnoreCmd === 'true') return;
      const val = (target.value || '').trim();
      if (!val.startsWith('/')) return;
      if (handleDiaSlashCommand(val)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const nativeSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value',
        )?.set;
        if (nativeSetter && target.tagName === 'INPUT') {
          nativeSetter.call(target, '');
        } else {
          target.value = '';
        }
        target.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
    true,
  );
}

export function installDiaRpgBridge(): void {
  if (bridgeInstalled) return;
  bridgeInstalled = true;

  installChatCommandInterceptor();

  registerDiaStatsMutatedCallback(() => {
    if (!activeEngine) return;
    try {
      applyNicknameToEngine(activeEngine);
      activeEngine.invalidateHeroStatsCache?.();
      if (activeEngine.player && typeof activeEngine.computePlayerMaxHp === 'function') {
        const nextMax = activeEngine.computePlayerMaxHp(activeEngine.player.armorLevel || 0);
        activeEngine.player.maxHp = nextMax;
        activeEngine.player.hp = Math.min(nextMax, activeEngine.player.hp || nextMax);
      }
      activeEngine.emitHud?.();
    } catch {
      // keep engine resilient
    }
  });

  const proto = BrowserQuestEngine.prototype as any;
  const origGetHeroTotalStats = proto.getHeroTotalStats;
  const origGrantXp = proto.grantXp;
  const origStartGame = proto.startGame;
  const origLoadStage = proto.loadStage;
  const origPickupItem = proto.pickupItem;
  const origEmitHud = proto.emitHud;

  if (typeof origGetHeroTotalStats === 'function') {
    proto.getHeroTotalStats = function patchedGetHeroTotalStats(now?: number) {
      activeEngine = this;
      const base = origGetHeroTotalStats.call(this, now);
      if (!base) return base;
      const { derived } = getDiaRpgState();
      return {
        ...base,
        attackPower: (base.attackPower || 0) + derived.engineAtkBonus,
        maxHp: (base.maxHp || 0) + derived.engineHpBonus,
        maxMp: (base.maxMp || 0) + derived.engineMpBonus,
        defense: (base.defense || 0) + derived.engineDefBonus,
        critRate: Math.min(85, (base.critRate || 0) + derived.engineCritBonus),
      };
    };
  }

  if (typeof origGrantXp === 'function') {
    proto.grantXp = function patchedGrantXp(amount: number, now: number) {
      activeEngine = this;
      const beforeLv = Math.max(1, this.save?.level || 1);
      const res = origGrantXp.call(this, amount, now);
      const afterLv = Math.max(1, this.save?.level || 1);
      if (afterLv > beforeLv) {
        syncDiaEngineContext({ level: afterLv });
      }
      return res;
    };
  }

  if (typeof origStartGame === 'function') {
    proto.startGame = function patchedStartGame(playerName?: string, targetStage?: number) {
      activeEngine = this;
      const res = origStartGame.call(this, playerName, targetStage);
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || 1,
        level: Math.max(1, this.save?.level || 1),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return res;
    };
  }

  if (typeof origLoadStage === 'function') {
    proto.loadStage = function patchedLoadStage(episode: number, ...rest: any[]) {
      activeEngine = this;
      const res = origLoadStage.call(this, episode, ...rest);
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || episode || 1,
        level: Math.max(1, this.save?.level || 1),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return res;
    };
  }

  if (typeof origPickupItem === 'function') {
    proto.pickupItem = function patchedPickupItem(item: any, now: number) {
      activeEngine = this;
      const kind = String(item?.kind || '');
      const res = origPickupItem.call(this, item, now);
      // Convert picked-up weapons/armor/gear drops into compatible /dia 10-slot equipment
      if (now - lastLootAt > 600 && kind && !['flask', 'burger', 'cake', 'firepotion'].includes(kind)) {
        lastLootAt = now;
        let preferredSlot: DiaEquipSlot | undefined;
        if (kind.includes('sword') || kind.includes('axe') || kind.includes('morningstar')) {
          preferredSlot = 'weapon';
        } else if (kind.includes('armor') || kind === 'firefox') {
          preferredSlot = Math.random() < 0.55 ? 'armor' : 'helm';
        }
        addDiaLootToBag(Math.max(1, this.save?.level || 1), preferredSlot);
      }
      return res;
    };
  }

  if (typeof origEmitHud === 'function') {
    proto.emitHud = function patchedEmitHud() {
      activeEngine = this;
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || 1,
        level: Math.max(1, this.save?.level || 1),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return origEmitHud.call(this);
    };
  }
}
