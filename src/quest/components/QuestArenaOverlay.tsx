import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bot, Check, Clock, Crown, Flame, HelpCircle, Repeat, Share2, Skull, Sparkles, Square, X } from 'lucide-react';
import { shareQuestVictory } from '../shareBridge';
import {
  type ArenaHudState,
  type ArenaProgressSnapshot,
  type ArenaResultPayload,
  QuestArenaEngine,
  type TowerSlotOutcomeId,
} from '../arenaEngine';
import type { LoadedQuestAssets } from '../assets';
import type { QuestAudioManager } from '../audio';
import {
  QUEST_ACTIVE_SKILLS,
  QUEST_PASSIVE_SKILLS,
  RARITY_COLORS,
  RARITY_ORDER,
  getArenaConfigForEpisode,
  getColosseumArenaConfig,
  getFieldSkirmishArenaConfig,
  getInfiniteTowerConfig,
  getSiegeArenaConfig,
  getWhimsydaleArenaConfig,
} from '../rpgData';
import type { ArenaLaunchRequest, ChoiceOption, QuestLang, QuestSaveData } from '../types';
import { castDiaSkillBarSlot } from '../../dia/diaArenaSkillsBridge';
import { FloatingJoystick } from './FloatingJoystick';
import { QuestAiAutoButton } from './QuestAiAutoButton';
import { QuestBottomHud } from './QuestBottomHud';
import {
  QuestUltimateFxOverlay,
  type QuestUltimateEvent,
  type QuestUltimateKind,
} from './QuestUltimateFxOverlay';
import { TowerSlotMachineModal } from './TowerSlotMachineModal';
import { QuestTopLeftHudCard } from './QuestTopLeftHudCard';
import { QuestOverlayClose, QuestOverlayPanel, overlayControl, overlayFocus, overlayPrimary, overlaySecondary, overlaySection, overlaySelected, overlaySurface } from './QuestOverlayPanel';
import { ScarecrowTutorialOverlay, isTutorialDone } from './ScarecrowTutorialOverlay';
import {
  getDiaBuildPresetById,
  getDiaBuildPresetsForClass,
} from '../../dia/diaBuildPresets';
import { getDiaSkillIconUrl } from '../../dia/diaSkillSpriteMap';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';
import {
  getDiaRpgState,
  getDiaTestSpeedMult,
  subscribeDiaRpg,
  type DiaRuntimeUiState,
} from '../../dia/diaRpgState';
import { isDiaRuntimeActive } from '../../dia/diaViewMode';

interface QuestArenaOverlayProps {
  request: ArenaLaunchRequest;
  assets: LoadedQuestAssets;
  audio: QuestAudioManager;
  save: QuestSaveData;
  lang: QuestLang;
  autoPlay: boolean;
  autoLocked?: boolean;
  activeCompanionIds?: string[];
  onlinePeers?: Array<{ id: string; name: string }>;
  inventoryOpen?: boolean;
  onOpenInventory?: () => void;
  onToggleAutoPlay: () => void;
  onEnableAutoPlay?: () => void;
  onVictory: (payload: ArenaResultPayload) => void;
  onDefeat: (hpLost: number, progress?: ArenaProgressSnapshot) => void;
  onRetreat: (progress?: ArenaProgressSnapshot) => void;
  onBossActiveChange?: (bossActive: boolean) => void;
  farmRepeatEpisode?: number | null;
  farmRepeatCount?: number;
  onStopFarmRepeat?: () => void;
}

const AUTO_SKILL_COUNTDOWN_MS = 2000;
const AUTO_LOOT_RETURN_MS = 2500;
const ARENA_COMBO_DECAY_MS = 4500;

interface ComboRankMeta {
  rank: 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  labelKo: string;
  labelEn: string;
  rankColor: string;
  borderClass: string;
  barColor: string;
  bgStyle: string;
  showCrest: boolean;
  prismatic?: boolean;
}

function getArenaComboRank(count: number): ComboRankMeta {
  if (count >= 60) {
    return {
      rank: 'SSS',
      labelKo: '신화 강림',
      labelEn: 'GODLIKE',
      rankColor: '#a12f35',
      borderClass: 'border-[#9c7432] quest-combo-prismatic',
      barColor: 'linear-gradient(90deg, #a12f35, #d97706, #2563eb)',
      bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
      showCrest: true,
      prismatic: true,
    };
  }
  if (count >= 40) {
    return {
      rank: 'SS',
      labelKo: '무쌍',
      labelEn: 'UNSTOPPABLE',
      rankColor: '#a12f35',
      borderClass: 'border-[#a12f35] shadow-md',
      barColor: 'linear-gradient(90deg, #a12f35, #d97706)',
      bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
      showCrest: true,
    };
  }
  if (count >= 25) {
    return {
      rank: 'S',
      labelKo: '학살',
      labelEn: 'RAMPAGE',
      rankColor: '#704c24',
      borderClass: 'border-[#9c7432] shadow-md',
      barColor: 'linear-gradient(90deg, #9c7432, #d97706)',
      bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
      showCrest: true,
    };
  }
  if (count >= 15) {
    return {
      rank: 'A',
      labelKo: '광란',
      labelEn: 'FRENZY',
      rankColor: '#704c24',
      borderClass: 'border-[#9c7432]',
      barColor: '#9c7432',
      bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
      showCrest: false,
    };
  }
  if (count >= 8) {
    return {
      rank: 'B',
      labelKo: '맹공',
      labelEn: 'ONSLAUGHT',
      rankColor: '#365f4d',
      borderClass: 'border-[#365f4d]',
      barColor: '#365f4d',
      bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
      showCrest: false,
    };
  }
  return {
    rank: 'C',
    labelKo: '연쇄 처치',
    labelEn: 'COMBO',
    rankColor: '#704c24',
    borderClass: 'border-[#cfc3b5]',
    barColor: '#9c7432',
    bgStyle: 'linear-gradient(135deg, rgba(250, 247, 240, 0.96) 0%, rgba(245, 238, 227, 0.96) 100%)',
    showCrest: false,
  };
}

function pickBestAutoSkill(choices: ChoiceOption[], activeCount: number): ChoiceOption {
  let best = choices[0];
  let bestScore = -1;
  for (const opt of choices) {
    let score = opt.id.startsWith('active:') ? 75 : 55;
    if (opt.recommended) score += 18;
    if (opt.id.startsWith('active:') && activeCount < 4) score += 15;
    if (score > bestScore) {
      bestScore = score;
      best = opt;
    }
  }
  return best;
}

function getChoiceIconMeta(opt: ChoiceOption): { iconUrl?: string; color: string } {
  if (opt.id.startsWith('active:')) {
    const id = opt.id.slice('active:'.length);
    const sk = QUEST_ACTIVE_SKILLS.find((s) => s.id === id);
    return { iconUrl: sk?.iconUrl, color: sk?.color || '#fbbf24' };
  }
  if (opt.id.startsWith('passive:')) {
    const id = opt.id.slice('passive:'.length);
    const ps = QUEST_PASSIVE_SKILLS.find((s) => s.id === id);
    return { iconUrl: ps?.iconUrl, color: ps?.color || '#38bdf8' };
  }
  return { color: '#fbbf24' };
}

interface AutoCountdownBarProps {
  testId: string;
  durationMs: number;
  labelPrefix: string;
  trailingLabel: string;
  onExpire: () => void;
}

const AutoCountdownBar: React.FC<AutoCountdownBarProps> = React.memo(({
  testId,
  durationMs,
  labelPrefix,
  trailingLabel,
  onExpire,
}) => {
  const [remainMs, setRemainMs] = useState(durationMs);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    expiredRef.current = false;
    setRemainMs(durationMs);
    let elapsed = 0;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTick = now;
        return;
      }
      elapsed += (now - lastTick) * getDiaTestSpeedMult();
      lastTick = now;
      const left = Math.max(0, durationMs - elapsed);
      setRemainMs(left);
      if (left <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        window.clearInterval(timer);
        onExpireRef.current();
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [durationMs]);

  return (
    <div
      data-testid={testId}
      className={`${overlaySection} mt-3 px-3 py-2`}
    >
      <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-[#286044]">
        <span role="timer" className="flex items-center gap-1.5 tabular-nums">
          <Bot className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {`${labelPrefix} (${(remainMs / 1000).toFixed(1)}s)`}
        </span>
        <span className="text-[#574b42]">{trailingLabel}</span>
      </div>
      <div className="h-1.5 overflow-hidden bg-[#e8d9ce]" aria-hidden="true">
        <div
          className="h-full bg-[#286044] transition-[width] duration-100 motion-reduce:transition-none"
          style={{ width: `${Math.max(0, Math.min(100, (remainMs / Math.max(1, durationMs)) * 100))}%` }}
        />
      </div>
    </div>
  );
});
AutoCountdownBar.displayName = 'AutoCountdownBar';

export const QuestArenaOverlay: React.FC<QuestArenaOverlayProps> = ({
  request,
  assets,
  audio,
  save,
  lang,
  autoPlay,
  autoLocked = false,
  activeCompanionIds,
  onlinePeers,
  inventoryOpen = false,
  onOpenInventory,
  onToggleAutoPlay,
  onEnableAutoPlay,
  onVictory,
  onDefeat,
  onRetreat,
  onBossActiveChange,
  farmRepeatEpisode = null,
  farmRepeatCount = 0,
  onStopFarmRepeat,
}) => {
  const isKo = lang === 'ko';
  const lootTitleId = useId();
  const levelUpTitleId = useId();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<QuestArenaEngine | null>(null);

  const config = useMemo(() => {
    if (request.mode === 'colosseum') {
      return getColosseumArenaConfig(save.level || 1, save.reincarnation || 0);
    }
    if (request.mode === 'whimsydale') {
      return getWhimsydaleArenaConfig(save.level || 1, save.reincarnation || 0);
    }
    if (request.mode === 'siege') {
      return getSiegeArenaConfig(save.level || 1, save.reincarnation || 0);
    }
    if (request.mode === 'infinite_tower') {
      return getInfiniteTowerConfig(request.towerFloor || 1, save.reincarnation || 0);
    }
    if (request.mode === 'field_skirmish') {
      return getFieldSkirmishArenaConfig({
        episode: request.episode,
        regionId: request.regionId,
        mobId: request.mobId,
        mobKind: request.mobKind,
        mobNameKo: request.mobNameKo,
        mobNameEn: request.mobNameEn,
        isElite: request.isElite,
        reincarnation: save.reincarnation || 0,
      });
    }
    return getArenaConfigForEpisode(request.episode, save.reincarnation || 0);
  }, [request, save.reincarnation]);

  const [arenaHud, setArenaHud] = useState<ArenaHudState | null>(null);
  const [slotOpen, setSlotOpen] = useState(false);
  const [slotCooldownUntil, setSlotCooldownUntil] = useState(0);
  const [slotCooldownLeftSec, setSlotCooldownLeftSec] = useState(0);
  const [arenaTutorialOpen, setArenaTutorialOpen] = useState<boolean>(
    () => request.mode !== 'siege' && request.mode !== 'colosseum' && !isTutorialDone('tower'),
  );
  const [ultFx, setUltFx] = useState<QuestUltimateEvent | null>(null);
  const [shakeSeq, setShakeSeq] = useState(0);
  const [shakeActive, setShakeActive] = useState(false);
  const [arenaZoom, setArenaZoom] = useState<number>(1.1);
  const [actBossPopupOpen, setActBossPopupOpen] = useState<boolean>(false);
  const actBossPopupShownRef = useRef<boolean>(false);
  const [stdBossCutinOpen, setStdBossCutinOpen] = useState<boolean>(false);
  const stdBossCutinShownRef = useRef<boolean>(false);
  const [comboCount, setComboCount] = useState<number>(0);
  const [comboPopSeq, setComboPopSeq] = useState<number>(0);
  const [comboRemainRatio, setComboRemainRatio] = useState<number>(0);
  const prevKillsRef = useRef<number>(0);
  const comboDeadlineRef = useRef<number>(0);
  const shakeTimerRef = useRef<number | null>(null);
  const ultSeqRef = useRef(0);

  useEffect(() => {
    if (arenaHud?.bossActive && arenaHud.actBossAct) {
      if (!actBossPopupShownRef.current) {
        actBossPopupShownRef.current = true;
        if (!(farmRepeatEpisode != null && farmRepeatCount > 0)) {
          setActBossPopupOpen(true);
          const timer = window.setTimeout(() => {
            setActBossPopupOpen(false);
          }, Math.max(300, Math.round(2200 / getDiaTestSpeedMult())));
          return () => window.clearTimeout(timer);
        }
      }
    } else if (!arenaHud?.bossActive) {
      actBossPopupShownRef.current = false;
      setActBossPopupOpen(false);
    }
  }, [arenaHud?.bossActive, arenaHud?.actBossAct, farmRepeatEpisode, farmRepeatCount]);

  // Standard Episode/Arena Boss Encounter 2.1s Cinematic Cut-In (skipped during repeat-farm)
  useEffect(() => {
    if (arenaHud?.bossActive && !arenaHud.actBossAct) {
      if (!stdBossCutinShownRef.current) {
        stdBossCutinShownRef.current = true;
        if (!(farmRepeatCount > 0)) {
          setStdBossCutinOpen(true);
          const timer = window.setTimeout(() => {
            setStdBossCutinOpen(false);
          }, Math.max(300, Math.round(2100 / getDiaTestSpeedMult())));
          return () => window.clearTimeout(timer);
        }
      }
    } else if (!arenaHud?.bossActive) {
      stdBossCutinShownRef.current = false;
      setStdBossCutinOpen(false);
    }
  }, [arenaHud?.bossActive, arenaHud?.actBossAct, farmRepeatCount]);

  // Reset kill-combo & cut-in guards when a new arena config launches
  useEffect(() => {
    prevKillsRef.current = 0;
    comboDeadlineRef.current = 0;
    setComboCount(0);
    setComboRemainRatio(0);
    stdBossCutinShownRef.current = false;
    setStdBossCutinOpen(false);
  }, [config]);

  // Dynamic Kill-Combo / Rampage Tracker (4.5s decay window; zero idle timers when comboCount === 0)
  useEffect(() => {
    const kills = arenaHud?.kills ?? 0;
    const status = arenaHud?.status;
    if (status && status !== 'running') {
      prevKillsRef.current = kills;
      comboDeadlineRef.current = 0;
      setComboCount(0);
      setComboRemainRatio(0);
      return;
    }
    if (kills < prevKillsRef.current) {
      prevKillsRef.current = kills;
      comboDeadlineRef.current = 0;
      setComboCount(0);
      setComboRemainRatio(0);
      return;
    }
    if (kills > prevKillsRef.current) {
      const delta = kills - prevKillsRef.current;
      prevKillsRef.current = kills;
      comboDeadlineRef.current = Date.now() + ARENA_COMBO_DECAY_MS;
      setComboCount((prev) => prev + delta);
      setComboPopSeq((seq) => seq + 1);
      setComboRemainRatio(1);
    }
  }, [arenaHud?.kills, arenaHud?.status]);

  useEffect(() => {
    if (comboCount <= 0) return;
    const timer = window.setInterval(() => {
      const remain = comboDeadlineRef.current - Date.now();
      if (remain <= 0) {
        comboDeadlineRef.current = 0;
        setComboCount(0);
        setComboRemainRatio(0);
      } else {
        setComboRemainRatio(Math.max(0, Math.min(1, remain / ARENA_COMBO_DECAY_MS)));
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [comboCount]);

  const fireUltimateCutIn = useCallback((kind: QuestUltimateKind) => {
    ultSeqRef.current += 1;
    setUltFx({ seq: ultSeqRef.current, kind });
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!reducedMotion) {
      setShakeSeq((s) => s + 1);
      setShakeActive(true);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = window.setTimeout(() => setShakeActive(false), 950);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const isBossActive = Boolean(arenaHud?.bossActive);
  useEffect(() => {
    onBossActiveChange?.(isBossActive);
  }, [isBossActive, onBossActiveChange]);

  useEffect(() => {
    return () => {
      onBossActiveChange?.(false);
    };
  }, [onBossActiveChange]);
  const autoPickedRef = useRef(false);
  const autoReturnedRef = useRef(false);

  useEffect(() => {
    const engine = new QuestArenaEngine({
      assets,
      audio,
      config,
      save,
      lang,
      autoPlay,
      activeCompanionIds,
      onlinePeers,
      onHudUpdate: (s) => setArenaHud(s),
      onVictory,
      onDefeat,
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }
    if (request.mode !== 'siege' && !isTutorialDone('tower')) {
      engine.setSlotPaused(true);
    }

    (window as unknown as { __QUEST_ARENA_DEBUG__?: unknown }).__QUEST_ARENA_DEBUG__ = {
      skipToBoss: () => engine.skipToBoss(),
      defeatArenaBoss: () => engine.defeatArenaBoss(),
      triggerLevelUp: () => engine.triggerLevelUpForTest(),
      openSlotModal: () => {
        engine.setSlotPaused(true);
        setSlotOpen(true);
      },
      triggerUltimate: (kind?: QuestUltimateKind) => {
        const res = engine.castHeroUltimate();
        fireUltimateCutIn(kind || res.kind);
      },
      advanceBossCutin: () => engine.advanceBossCutin(),
      triggerNovelQuote: (phase?: 'opening' | 'intro' | 'climax' | 'defeat') => engine.triggerNovelQuoteForTest(phase),
      confirmVictoryReturn: () => engine.confirmVictoryReturn(),
      applySlotOutcome: (outcome: TowerSlotOutcomeId) => engine.applySlotOutcome(outcome),
      setSlotPaused: (paused: boolean) => engine.setSlotPaused(paused),
      getArenaState: () => engine.getHudState(),
      getZoom: () => engine.getZoom(),
      setZoom: (z: number) => {
        engine.setZoom(z);
        setArenaZoom(engine.getZoom());
      },
    };
    setArenaZoom(engine.getZoom());

    const onResize = () => {
      const el = canvasRef.current;
      const parent = el?.parentElement;
      const w = parent?.clientWidth || el?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || el?.clientHeight || window.innerHeight;
      engine.resize(w, h);
    };
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvasRef.current?.parentElement) {
      ro = new ResizeObserver(onResize);
      ro.observe(canvasRef.current.parentElement);
    }
    const onWheel = (e: WheelEvent) => {
      if (engine.hasBlockingModal() || (e.target instanceof Element && e.target.closest('[role="dialog"]'))) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        engine.setZoom(engine.getZoom() * factor);
        setArenaZoom(engine.getZoom());
      }
    };
    const pressedKeys = new Set<string>();
    const isTypingTarget = () => {
      const el = document.activeElement as HTMLElement | null;
      return Boolean(
        el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable),
      );
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget()) return;
      if (e.code === 'KeyQ') {
        if (!e.repeat && !engine.hasBlockingModal()) engine.useHpPotion();
        return;
      }
      if (e.code === 'KeyE') {
        if (!e.repeat && !engine.hasBlockingModal()) engine.useMpPotion();
        return;
      }
      if (
        e.code === 'Digit1' ||
        e.code === 'Digit2' ||
        e.code === 'Digit3' ||
        e.code === 'Digit4' ||
        e.code === 'Numpad1' ||
        e.code === 'Numpad2' ||
        e.code === 'Numpad3' ||
        e.code === 'Numpad4'
      ) {
        if (!e.repeat && !engine.hasBlockingModal()) {
          const slotIdx = (Number(e.code.slice(-1)) - 1) as 0 | 1 | 2 | 3;
          if (isDiaRuntimeActive()) {
            e.preventDefault();
            castDiaSkillBarSlot(slotIdx);
          } else {
            const st = engine.getHudState();
            const learned = QUEST_ACTIVE_SKILLS.filter((sk) => (st.activeSkills[sk.id] || 0) > 0).slice(0, 4);
            const target = learned[slotIdx];
            if (target) {
              e.preventDefault();
              engine.castSkillManual(target.id);
            }
          }
        }
        return;
      }
      if (e.code === 'Space') {
        const activeEl = document.activeElement as HTMLElement | null;
        if (activeEl && (activeEl.tagName === 'BUTTON' || activeEl.tagName === 'A')) {
          return;
        }
        e.preventDefault();
        if (e.repeat) return;
        const st = engine.getHudState();
        if (st.bossCutin && !st.victorySummary) {
          engine.advanceBossCutin();
          return;
        }
        if (st.victorySummary) {
          engine.confirmVictoryReturn();
          return;
        }
        if (st.levelUpChoices && st.levelUpChoices.length > 0) {
          engine.resolveLevelUpChoice(st.levelUpChoices[0].id);
          return;
        }
        if (engine.hasBlockingModal()) {
          return;
        }
        engine.triggerDash();
        return;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (engine.hasBlockingModal()) return;
        e.preventDefault();
        if (!e.repeat) engine.triggerDash();
        return;
      }
      pressedKeys.add(e.code);
      engine.setKeyDown(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.delete(e.code);
      engine.setKeyDown(e.code, false);
    };
    const onWindowBlur = () => {
      for (const code of pressedKeys) {
        engine.setKeyDown(code, false);
      }
      pressedKeys.clear();
    };
    const onVisibilityChange = () => {
      if (document.hidden) onWindowBlur();
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      delete (window as unknown as { __QUEST_ARENA_DEBUG__?: unknown }).__QUEST_ARENA_DEBUG__;
      engine.detach();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    engineRef.current?.setSlotPaused(slotOpen || inventoryOpen || arenaTutorialOpen);
  }, [slotOpen, inventoryOpen, arenaTutorialOpen]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  const choices = arenaHud?.levelUpChoices || null;
  const offeredDiaSkillIds = useMemo(
    () =>
      (choices || [])
        .filter((c) => c.id.startsWith('dia:'))
        .map((c) => c.id.slice('dia:'.length)),
    [choices],
  );
  const isDiaLevelUp = offeredDiaSkillIds.length > 0;
  const [diaRpgState, setDiaRpgState] = useState<DiaRuntimeUiState>(() => getDiaRpgState());
  const [hoveredDiaSkillId, setHoveredDiaSkillId] = useState<string | null>(null);

  useEffect(() => {
    if (!isDiaLevelUp) return;
    setDiaRpgState(getDiaRpgState());
    return subscribeDiaRpg((next) => setDiaRpgState(next));
  }, [isDiaLevelUp]);

  useEffect(() => {
    setHoveredDiaSkillId(offeredDiaSkillIds[0] || null);
  }, [offeredDiaSkillIds]);

  const activeCount = arenaHud ? Object.keys(arenaHud.activeSkills).length : 1;
  const bestAutoChoice = useMemo(
    () => (choices && choices.length > 0 ? pickBestAutoSkill(choices, activeCount) : null),
    [choices, activeCount],
  );

  // AUTO Mode: Reset one-shot guard when level-up choices change (timer runs inside AutoCountdownBar)
  useEffect(() => {
    autoPickedRef.current = false;
  }, [autoPlay, choices, bestAutoChoice]);

  const victorySummary = arenaHud?.victorySummary || null;
  const [victoryShareState, setVictoryShareState] = useState<'idle' | 'copied' | 'shared'>('idle');
  const [sharePausedAuto, setSharePausedAuto] = useState(false);
  const shareResetTimerRef = useRef<number | null>(null);

  // AUTO Mode: Reset one-shot guard & share state when victory summary changes
  useEffect(() => {
    autoReturnedRef.current = false;
    setVictoryShareState('idle');
    setSharePausedAuto(false);
    if (shareResetTimerRef.current) {
      window.clearTimeout(shareResetTimerRef.current);
      shareResetTimerRef.current = null;
    }
  }, [autoPlay, victorySummary]);

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current) window.clearTimeout(shareResetTimerRef.current);
    };
  }, []);

  const handleShareArenaVictory = useCallback(async () => {
    if (!victorySummary) return;
    setSharePausedAuto(true);
    const status = await shareQuestVictory({
      lang,
      mode: victorySummary.mode,
      episode: config.episode,
      stageTitle: isKo ? config.titleKo : config.titleEn,
      heroName: save.playerName || (isKo ? '카단' : 'Kadan'),
      kills: victorySummary.kills,
      towerFloor: config.towerFloor,
      reincarnation: save.reincarnation || 0,
    });
    if (status === 'copied' || status === 'shared') {
      setVictoryShareState(status);
      if (shareResetTimerRef.current) window.clearTimeout(shareResetTimerRef.current);
      shareResetTimerRef.current = window.setTimeout(() => setVictoryShareState('idle'), 2400);
    }
  }, [victorySummary, lang, config.episode, config.titleKo, config.titleEn, config.towerFloor, isKo, save.playerName, save.reincarnation]);

  const handleAutoPickExpire = useCallback(() => {
    if (autoPickedRef.current) return;
    if (isDiaLevelUp && diaRpgState.profile.classId) {
      const activeBuild = getDiaBuildPresetById(
        diaRpgState.profile.classId,
        diaRpgState.profile.activeBuildId,
      );
      if (activeBuild) {
        autoPickedRef.current = true;
        engineRef.current?.resolveLevelUpChoice(`dia_build:${activeBuild.id}`);
        return;
      }
    }
    if (!bestAutoChoice) return;
    autoPickedRef.current = true;
    engineRef.current?.resolveLevelUpChoice(bestAutoChoice.id);
  }, [bestAutoChoice, isDiaLevelUp, diaRpgState.profile.classId, diaRpgState.profile.activeBuildId]);

  const handleAutoReturnExpire = useCallback(() => {
    if (autoReturnedRef.current) return;
    autoReturnedRef.current = true;
    engineRef.current?.confirmVictoryReturn();
  }, []);

  // 10s free Tower Slot cooldown countdown
  useEffect(() => {
    if (slotCooldownUntil <= Date.now()) {
      setSlotCooldownLeftSec(0);
      return;
    }
    const tick = () => {
      const remain = Math.max(0, Math.ceil((slotCooldownUntil - Date.now()) / 1000));
      setSlotCooldownLeftSec(remain);
      return remain;
    };
    tick();
    const timer = window.setInterval(() => {
      if (tick() <= 0) window.clearInterval(timer);
    }, 200);
    return () => window.clearInterval(timer);
  }, [slotCooldownUntil]);

  const handleOpenSlotLever = useCallback(() => {
    if (
      slotOpen ||
      inventoryOpen ||
      arenaTutorialOpen ||
      slotCooldownLeftSec > 0 ||
      Boolean(choices) ||
      Boolean(victorySummary) ||
      arenaHud?.status !== 'running'
    ) {
      return;
    }
    engineRef.current?.setSlotPaused(true);
    setSlotOpen(true);
  }, [slotOpen, inventoryOpen, arenaTutorialOpen, slotCooldownLeftSec, choices, victorySummary, arenaHud?.status]);

  // Key 5 shortcut -> open & spin Tower Roulette / Slot Machine
  useEffect(() => {
    const onSlotKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) return;
      if (e.code === 'Digit5' || e.code === 'Numpad5') {
        e.preventDefault();
        if (!e.repeat) handleOpenSlotLever();
      }
    };
    window.addEventListener('keydown', onSlotKey);
    return () => window.removeEventListener('keydown', onSlotKey);
  }, [handleOpenSlotLever]);

  const handleCompleteSlot = (outcome: TowerSlotOutcomeId) => {
    setSlotOpen(false);
    const nextCd = Date.now() + 10000;
    setSlotCooldownUntil(nextCd);
    setSlotCooldownLeftSec(10);
    engineRef.current?.setSlotPaused(false);
    engineRef.current?.applySlotOutcome(outcome);
    if (
      outcome === 'silia_wind' ||
      outcome === 'kadan_ice' ||
      outcome === 'ignis_flame' ||
      outcome === 'grimli_whirl'
    ) {
      fireUltimateCutIn(outcome);
    } else if (outcome === 'atk_surge') {
      fireUltimateCutIn('star_surge');
    }
  };

  const arenaEpisodeLabel = useMemo(() => {
    if (config.mode === 'infinite_tower') {
      return isKo ? `무한의 탑 ${config.towerFloor}층` : `Tower F${config.towerFloor}`;
    }
    const cleanTitle = (isKo ? config.titleKo : config.titleEn).replace(
      /^\[[^\]]+\]\s*(?:EP\s*\d+\s*·\s*)?/i,
      '',
    );
    if (config.mode === 'field_skirmish') {
      return cleanTitle
        .replace(/^필드\s*(?:타워\s*)?/i, '')
        .replace(/^Field\s*(?:Tower\s*)?/i, '');
    }
    if (
      config.mode === 'colosseum' ||
      config.mode === 'whimsydale' ||
      config.mode === 'siege'
    ) {
      return cleanTitle;
    }
    return `EP ${config.episode} · ${cleanTitle}`;
  }, [config.mode, config.towerFloor, config.episode, config.titleKo, config.titleEn, isKo]);
  const arenaCompanionKey = (arenaHud?.companions || [])
    .map((c) => (isKo ? c.nameKo : c.nameEn))
    .join('\u0001');
  const arenaCompanionNames = useMemo(
    () => (arenaCompanionKey ? arenaCompanionKey.split('\u0001') : []),
    [arenaCompanionKey],
  );
  const handleArenaOpenInventory = useCallback(() => onOpenInventory?.(), [onOpenInventory]);
  const handleArenaHpPotion = useCallback(() => engineRef.current?.useHpPotion(), []);
  const handleArenaMpPotion = useCallback(() => engineRef.current?.useMpPotion(), []);
  const handleArenaDash = useCallback(() => engineRef.current?.triggerDash(), []);
  const handleArenaCastSkill = useCallback((id: string) => engineRef.current?.castSkillManual(id), []);
  const getArenaZoom = useCallback(() => engineRef.current?.getZoom() ?? 1.1, []);
  const handleJoystickMove = useCallback((dx: number, dy: number) => engineRef.current?.setJoystickVector(dx, dy), []);
  const handleJoystickTap = useCallback(() => {}, []);
  const handleJoystickZoomChange = useCallback((nextZoom: number) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setZoom(nextZoom);
    setArenaZoom(eng.getZoom());
  }, []);

  return (
    <div
      data-testid="quest-arena-overlay"
      data-screen-shaking={shakeActive ? 'true' : 'false'}
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#241c17] font-mono text-[#faf7f0] select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="quest-arena-canvas"
        aria-label={isKo ? '아레나 전투 화면' : 'Arena battle canvas'}
        className={`block h-full w-full touch-none ${
          shakeActive ? (shakeSeq % 2 === 0 ? 'quest-ult-shake-a' : 'quest-ult-shake-b') : ''
        }`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 35%, ${config.theme.fog} 100%)`,
        }}
      />

      <FloatingJoystick
        disabled={Boolean(choices || slotOpen || victorySummary || inventoryOpen || arenaTutorialOpen)}
        getZoom={getArenaZoom}
        onJoystickMove={handleJoystickMove}
        onTap={handleJoystickTap}
        onZoomChange={handleJoystickZoomChange}
      />

      {/* Right-Middle Royal Tower Slot Lever (Square when Ready · Circular Spinning while Active/Cooldown) */}
      {!victorySummary && arenaHud?.status === 'running' && (() => {
        const isSlotCircular = slotCooldownLeftSec > 0 || slotOpen;
        return (
          <button
            type="button"
            data-testid="tower-slot-lever-btn"
            data-slot-ready={isSlotCircular ? 'false' : 'true'}
            disabled={isSlotCircular}
            onClick={handleOpenSlotLever}
            title={isKo ? '타워 필살기 발동 (5)' : 'Activate Tower Ultimate (5)'}
            aria-label={isKo ? '타워 필살기 발동 (5)' : 'Activate Tower Ultimate (5)'}
            className={`${overlayControl} fixed right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 flex-col items-center justify-center gap-0.5 px-0 transition-colors ${
              isSlotCircular
                ? '!rounded-full border-[#7b2328] bg-[#a12f35] text-[#faf7f0] shadow-lg disabled:opacity-100'
                : 'rounded-sm border-[#9c7432] bg-[#faf7f0] text-[#241c17] shadow-md enabled:hover:bg-[#f5eee3]'
            }`}
          >
            {isSlotCircular && (
              <span
                data-testid="tower-slot-spin-ring"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-dashed border-amber-300 border-t-[#faf7f0] animate-spin motion-reduce:animate-none"
                style={{ animationDuration: '2.2s' }}
              />
            )}
            {!isSlotCircular && (
              <span className="absolute right-1 top-0.5 hidden text-[9px] font-bold leading-none text-[#704c24] sm:inline" aria-hidden="true">
                5
              </span>
            )}
            <svg viewBox="0 0 28 32" className={isSlotCircular ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} aria-hidden="true">
              <rect x="4" y="14" width="12" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <text x="10" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="currentColor">7</text>
              <path d="M16 22 H22 V10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="22" cy="7.5" r="3.5" fill={isSlotCircular ? '#95877a' : '#a12f35'} stroke="currentColor" strokeWidth="1.2" />
            </svg>
            {slotCooldownLeftSec > 0 ? (
              <span
                data-testid="tower-slot-cooldown"
                className="text-[10px] font-bold tabular-nums leading-none"
              >
                {slotCooldownLeftSec}s
              </span>
            ) : (
              <span className="text-[10px] font-black leading-none tracking-tight">
                {isKo ? '필살기' : 'ULT'}
              </span>
            )}
          </button>
        );
      })()}

      {/* Keep the arena AUTO control at HUD z-20 so modals and Scarecrow Tutorial render cleanly above it */}
      <QuestAiAutoButton
        active={autoPlay}
        locked={autoLocked}
        onClick={onToggleAutoPlay}
        ariaLabel={isKo ? 'AI Auto 자동 플레이 토글' : 'Toggle AI Auto-Play'}
        testId="arena-auto-btn"
        spinRingTestId="arena-auto-spin-ring"
      />

      {/* Top Arena Header: Timer, Boss HP, AUTO, Retreat */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-1 sm:gap-2 p-1.5 sm:p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 sm:items-start sm:gap-2 sm:grid-cols-[minmax(0,1.4fr)_auto_minmax(96px,0.6fr)]">
          <QuestTopLeftHudCard
            lang={lang}
            reincarnation={save.reincarnation || 0}
            episodeLabel={arenaEpisodeLabel}
            level={arenaHud?.level || save.level || 1}
            companionNames={arenaCompanionNames}
            gold={(save.gold || 0) + (arenaHud?.goldEarned || 0)}
            currentHp={arenaHud?.hp}
            maxHp={arenaHud?.maxHp}
            currentMp={arenaHud?.mp}
            maxMp={arenaHud?.maxMp}
            zoom={arenaZoom}
            slotAtkBuffSec={arenaHud?.slotAtkBuffSec || 0}
            onClickInventory={handleArenaOpenInventory}
          />

          {/* Center Countdown / Boss Alert / Cleared Status (Forged Dark-Obsidian ARPG HUD Chrome) */}
          <div
            data-testid="arena-center-status"
            data-arena-mode={request.mode}
            className={`quest-obsidian-hud ${
              arenaHud?.bossActive &&
              request.mode !== 'siege' &&
              request.mode !== 'colosseum' &&
              arenaHud?.status !== 'victory'
                ? 'hidden sm:flex'
                : 'col-span-2 row-start-2 mt-0.5 justify-self-center sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:mt-0 sm:flex'
            } rounded-sm px-2.5 py-1 text-center sm:min-h-11 sm:items-center sm:px-3 sm:py-1`}
          >
            {request.mode === 'colosseum' ? (
              <div
                data-testid="arena-colosseum-hud"
                role="status"
                className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-extrabold text-[#704c24] tabular-nums"
              >
                <span className="inline-flex items-center gap-1 text-[#a12f35]">
                  <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isKo
                      ? `${arenaHud?.colosseumStreak ?? 0}연승`
                      : `${arenaHud?.colosseumStreak ?? 0} Streak`}
                  </span>
                </span>
                <span className="text-[#574b42]">
                  ({isKo ? '최고' : 'Best'} {arenaHud?.colosseumBestStreak ?? 0})
                </span>
                {arenaHud?.colosseumOpponentName && (
                  <span className="break-words text-[#241c17]">
                    · {arenaHud.colosseumOpponentName}
                  </span>
                )}
              </div>
            ) : arenaHud?.status === 'victory' ? (
              <div role="status" className="flex items-center gap-1.5 text-xs font-bold text-[#365f4d]">
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {request.mode === 'siege'
                    ? isKo
                      ? '성 탈환 성공!'
                      : 'CASTLE RECAPTURED!'
                    : isKo
                      ? '타워 클리어!'
                      : 'TOWER CLEARED!'}
                </span>
              </div>
            ) : arenaHud?.bossActive ? (
              <div role="status" className="flex items-center gap-1.5 text-xs font-bold text-[#a12f35] tabular-nums">
                <Skull className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {request.mode === 'siege'
                    ? isKo
                      ? `공성전 3페이즈 (3/3) · 성주 보스전 (${Math.floor((arenaHud?.timeRemainingSec ?? 0) / 60)}:${String((arenaHud?.timeRemainingSec ?? 0) % 60).padStart(2, '0')})`
                      : `SIEGE PHASE 3/3 · CITADEL BOSS (${Math.floor((arenaHud?.timeRemainingSec ?? 0) / 60)}:${String((arenaHud?.timeRemainingSec ?? 0) % 60).padStart(2, '0')})`
                    : isKo
                      ? '보스 출현!'
                      : 'BOSS ENGAGED!'}
                </span>
              </div>
            ) : (arenaHud?.timeRemainingSec ?? config.durationSec) <= 0 ? (
              <div role="status" className="flex items-center gap-1.5 text-xs font-bold text-[#704c24]">
                <Skull className="h-4 w-4 shrink-0 text-[#a12f35]" aria-hidden="true" />
                <span>{isKo ? '보스 진입 중...' : 'BOSS INCOMING...'}</span>
              </div>
            ) : (
              <div role="timer" className="flex items-center gap-1.5 text-xs font-bold text-[#241c17] tabular-nums">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#9c7432]" aria-hidden="true" />
                <span>
                  {request.mode === 'siege'
                    ? (() => {
                        const sec = Math.max(0, arenaHud?.timeRemainingSec ?? 0);
                        const mmss = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
                        const ph = arenaHud?.siegeWave || 1;
                        if (isKo) {
                          return ph === 1
                            ? `공성전 1페이즈 (1/3) · 2페이즈까지 ${mmss}`
                            : `공성전 2페이즈 (2/3) · 3페이즈 보스까지 ${mmss}`;
                        }
                        return ph === 1
                          ? `SIEGE PHASE 1/3 · Phase 2 in ${mmss}`
                          : `SIEGE PHASE 2/3 · Phase 3 Boss in ${mmss}`;
                      })()
                    : `${isKo ? '보스 등장까지 ' : 'Boss in '}${arenaHud?.timeRemainingSec ?? config.durationSec}s`}
                </span>
              </div>
            )}
          </div>

          <div className="pointer-events-auto col-start-2 row-start-1 flex items-center justify-self-end gap-1.5 sm:col-start-3">
            <button
              type="button"
              data-testid="arena-tutorial-help-btn"
              onClick={() => {
                engineRef.current?.setSlotPaused(true);
                setArenaTutorialOpen(true);
              }}
              className="quest-obsidian-btn grid h-11 w-11 place-items-center rounded-sm text-[#704c24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
              title={isKo ? '허수아비 타워 튜토리얼 다시 보기' : 'Replay Scarecrow Tower Tutorial'}
              aria-label={isKo ? '타워 튜토리얼 도움말' : 'Tower Tutorial Help'}
            >
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="arena-retreat-btn"
              onClick={() => {
                if (victorySummary) {
                  engineRef.current?.confirmVictoryReturn();
                  return;
                }
                onRetreat(engineRef.current?.getProgressSnapshot());
              }}
              className="quest-obsidian-btn flex h-11 min-w-11 items-center justify-center gap-1 rounded-sm px-2.5 text-[#241c17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
              title={request.mode === 'colosseum' ? (isKo ? '투기장 퇴장' : 'Exit Arena') : (isKo ? '아레나 퇴각' : 'Retreat')}
              aria-label={request.mode === 'colosseum' ? (isKo ? '투기장 퇴장' : 'Exit Arena') : (isKo ? '아레나 퇴각' : 'Retreat')}
            >
              <X className="h-5 w-5" aria-hidden="true" />
              {request.mode === 'colosseum' && (
                <span className="hidden text-[11px] font-black sm:inline">
                  {isKo ? '퇴장' : 'Exit'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Active Repeat-Farm Status Pill */}
        {farmRepeatEpisode != null && (
          <div
            data-testid="arena-farm-repeat-pill"
            className="pointer-events-auto mx-auto flex items-center gap-1.5 rounded-sm border border-[#9c7432] bg-[#faf7f0]/95 px-2 py-0.5 text-[10px] font-bold text-[#241c17] shadow-md sm:gap-2 sm:px-2.5 sm:py-1 sm:text-[11px]"
          >
            <Repeat className="h-3 w-3 shrink-0 text-[#9c7432] sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="tabular-nums">
              {isKo
                ? `앵벌 반복: EP ${farmRepeatEpisode} (${farmRepeatCount}회)`
                : `Repeat: EP ${farmRepeatEpisode} (${farmRepeatCount})`}
            </span>
            {onStopFarmRepeat && (
              <button
                type="button"
                data-testid="arena-farm-stop-btn"
                onClick={onStopFarmRepeat}
                className="ml-0.5 flex min-h-[44px] items-center gap-1 rounded-sm border border-[#85262c] bg-[#a12f35] px-2.5 text-[11px] font-black text-[#faf7f0] transition-colors hover:bg-[#852229] sm:ml-1"
              >
                <Square className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                <span>{isKo ? '중지' : 'Stop'}</span>
              </button>
            )}
          </div>
        )}

        {/* Boss HP Bar (Compact Slim Bar on Mobile · Ornate Segmented Bar on Desktop) */}
        {arenaHud?.bossActive && arenaHud.actBossAct ? (() => {
          const accent = arenaHud.actBossAccent || '#a12f35';
          const secondary = arenaHud.actBossSecondary || '#d97706';
          const archetype = isKo ? arenaHud.actBossBadgeKo : arenaHud.actBossBadgeEn;
          const actBossHpPct = Math.max(0, Math.min(100, (arenaHud.bossHp / Math.max(1, arenaHud.bossMaxHp)) * 100));
          const isPhase3 = actBossHpPct <= 30;
          return (
            <div
              data-testid="arena-act-boss-hp-bar"
              className={`mx-auto w-full max-w-[330px] rounded-sm border bg-[#faf7f0]/96 px-2 py-1 text-[#241c17] shadow-lg sm:max-w-lg sm:border-2 sm:px-3 sm:py-2 ${isPhase3 ? 'quest-boss-phase3-pulse' : ''}`}
              style={{ borderColor: isPhase3 ? '#a12f35' : accent }}
            >
              <div className="mb-0.5 flex items-center justify-between gap-1.5 sm:mb-1 sm:gap-2">
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <div className="relative h-7 w-7 shrink-0 sm:h-9 sm:w-9">
                    <img
                      src={arenaHud.bossCutoutUrl || getDiaUiVfxUrl('ui_boss_skull_crest')}
                      alt=""
                      decoding="async"
                      className="h-full w-full border object-cover object-top"
                      style={{ borderColor: accent }}
                    />
                    <img
                      src={getDiaUiVfxUrl('ui_boss_skull_crest')}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      className="pointer-events-none absolute -right-1.5 -bottom-1.5 h-4 w-4 object-contain drop-shadow"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 sm:gap-1.5">
                      <span
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-sm px-1 py-0.5 text-[9px] font-black tracking-wider text-[#18120e] sm:gap-1 sm:px-1.5 sm:text-[10px]"
                        style={{ backgroundColor: accent }}
                      >
                        <Crown className="h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3" aria-hidden="true" />
                        <span className="sm:hidden">ACT {arenaHud.actBossAct}</span>
                        <span className="hidden sm:inline">
                          {isKo ? `ACT ${arenaHud.actBossAct} 보스` : `ACT ${arenaHud.actBossAct} BOSS`}
                        </span>
                      </span>
                      <span className="truncate text-[11px] font-black tracking-tight sm:text-sm">
                        {arenaHud.bossName}
                      </span>
                    </div>
                    {archetype && (
                      <div className="hidden truncate text-[10px] font-bold text-[#574b42] sm:block">
                        {archetype}
                      </div>
                    )}
                  </div>
                </div>
                <span className="shrink-0 text-[10px] font-black tabular-nums text-[#704c24] sm:text-xs">
                  <span className="sm:hidden">{arenaHud.bossHp.toLocaleString()}</span>
                  <span className="hidden sm:inline">
                    {arenaHud.bossHp.toLocaleString()} / {arenaHud.bossMaxHp.toLocaleString()}
                  </span>
                </span>
              </div>
              <div
                role="meter"
                aria-label={`${arenaHud.bossName} ${isKo ? '체력' : 'HP'}`}
                aria-valuemin={0}
                aria-valuemax={Math.max(1, arenaHud.bossMaxHp)}
                aria-valuenow={Math.max(0, Math.min(arenaHud.bossHp, arenaHud.bossMaxHp))}
                className="relative h-2 w-full overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9] sm:h-3.5"
              >
                {/* Ghost-Damage Trailing Bar */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 bg-[#f4d483]/85 transition-[width] duration-500 delay-150 ease-out motion-reduce:transition-none"
                  style={{ width: `${actBossHpPct}%` }}
                />
                {/* Live Foreground Boss HP Fill */}
                <div
                  className="relative z-[1] h-full transition-[width] duration-100 motion-reduce:transition-none"
                  style={{
                    width: `${actBossHpPct}%`,
                    backgroundImage: `linear-gradient(90deg, ${accent}, ${secondary})`,
                  }}
                />
                {/* Diegetic Boss Threshold Notches (15% Execution +35% · 30% Phase 3 · 65% Phase 2) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-[15%] z-[2] w-[2px] ${actBossHpPct <= 15 ? 'bg-[#fde047] shadow-[0_0_6px_rgba(251,113,133,0.9)]' : 'bg-[#fda4af]/80 shadow-[0_0_4px_rgba(36,28,23,0.65)]'}`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-[30%] z-[2] w-[2px] ${actBossHpPct > 30 ? 'bg-[#faf7f0]/90 shadow-[0_0_4px_rgba(36,28,23,0.7)]' : 'bg-[#241c17]/25'}`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-[65%] z-[2] w-[2px] ${actBossHpPct > 65 ? 'bg-[#faf7f0]/90 shadow-[0_0_4px_rgba(36,28,23,0.7)]' : 'bg-[#241c17]/25'}`}
                />
              </div>
            </div>
          );
        })() : arenaHud?.bossActive ? (() => {
          const bossHpPct = Math.max(0, Math.min(100, (arenaHud.bossHp / Math.max(1, arenaHud.bossMaxHp)) * 100));
          const isPhase3 = bossHpPct <= 30;
          return (
            <div
              data-testid="arena-boss-hp-bar"
              className={`quest-obsidian-hud mx-auto flex w-full max-w-[330px] items-center gap-2 rounded-sm border-[#a12f35] px-2 py-1 text-[#241c17] sm:max-w-md sm:gap-2.5 sm:px-3 sm:py-1.5 ${isPhase3 ? 'quest-boss-phase3-pulse' : ''}`}
            >
              <div className="relative h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                <img
                  src={arenaHud.bossCutoutUrl || getDiaUiVfxUrl('ui_boss_skull_crest')}
                  alt=""
                  decoding="async"
                  className="h-full w-full border border-[#a12f35] bg-[#f5eee3] object-cover object-top"
                />
                <img
                  src={getDiaUiVfxUrl('ui_boss_skull_crest')}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="pointer-events-none absolute -right-1 -bottom-1 h-3.5 w-3.5 object-contain drop-shadow-sm"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 items-center gap-1">
                    <span className="shrink-0 rounded-sm bg-[#a12f35] px-1 py-0.5 text-[9px] font-black tracking-wider text-[#faf7f0] uppercase">
                      {isKo ? '보스' : 'BOSS'}
                    </span>
                    <span className="truncate text-[11px] font-extrabold text-[#241c17] sm:text-xs">
                      {arenaHud.bossName}
                    </span>
                  </div>
                  <span className="shrink-0 text-[10px] font-black text-[#704c24] tabular-nums sm:text-[11px]">
                    <span className="sm:hidden">{arenaHud.bossHp.toLocaleString()}</span>
                    <span className="hidden sm:inline">
                      {arenaHud.bossHp.toLocaleString()} / {arenaHud.bossMaxHp.toLocaleString()}
                    </span>
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label={`${arenaHud.bossName} ${isKo ? '체력' : 'HP'}`}
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, arenaHud.bossMaxHp)}
                  aria-valuenow={Math.max(0, Math.min(arenaHud.bossHp, arenaHud.bossMaxHp))}
                  className="relative h-2 w-full overflow-hidden border border-[#cfc3b5] bg-[#e9dfc9] sm:h-2.5"
                >
                  {/* Ghost-Damage Trailing Bar */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 bg-[#f4d483] transition-[width] duration-500 delay-150 ease-out motion-reduce:transition-none"
                    style={{ width: `${bossHpPct}%` }}
                  />
                  {/* Live Crimson Boss HP Fill */}
                  <div
                    className="relative z-[1] h-full bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#f43f5e] transition-[width] duration-100 motion-reduce:transition-none"
                    style={{ width: `${bossHpPct}%` }}
                  />
                  {/* Diegetic Boss Threshold Notches (15% Execution +35% · 30% Phase 3 · 65% Phase 2) */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-[15%] z-[2] w-[2px] ${bossHpPct <= 15 ? 'bg-[#fde047] shadow-[0_0_6px_rgba(251,113,133,0.9)]' : 'bg-[#fda4af]/80 shadow-[0_0_4px_rgba(36,28,23,0.65)]'}`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-[30%] z-[2] w-[2px] ${bossHpPct > 30 ? 'bg-[#faf7f0]/90 shadow-[0_0_4px_rgba(36,28,23,0.7)]' : 'bg-[#241c17]/25'}`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-[65%] z-[2] w-[2px] ${bossHpPct > 65 ? 'bg-[#faf7f0]/90 shadow-[0_0_4px_rgba(36,28,23,0.7)]' : 'bg-[#241c17]/25'}`}
                  />
                </div>
              </div>
            </div>
          );
        })() : null}
      </div>

      {/* Dynamic Arena Kill-Combo / Rampage Meter (3+ kills; shifts cleanly below Boss HP bar) */}
      {comboCount >= 3 && arenaHud?.status === 'running' && (() => {
        const tier = getArenaComboRank(comboCount);
        return (
          <div
            data-testid="arena-kill-combo"
            data-combo-rank={tier.rank}
            aria-live="off"
            className={`pointer-events-none fixed right-2 z-20 transition-[top] duration-200 motion-reduce:transition-none sm:right-4 ${
              arenaHud?.bossActive ? 'top-[116px] sm:top-[126px]' : 'top-[88px] sm:top-[68px]'
            }`}
          >
            <div
              key={comboPopSeq}
              className="quest-combo-pop relative flex min-w-[104px] items-center gap-1.5 bg-transparent px-1.5 py-1 [text-shadow:0_2px_8px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:min-w-[126px] sm:gap-2 sm:px-2"
            >
              {tier.showCrest && (
                <img
                  src={getDiaUiVfxUrl('ui_rampage_sss_crest')}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="h-6 w-6 shrink-0 object-contain drop-shadow-[0_0_6px_rgba(251,191,36,0.85)] sm:h-7 sm:w-7"
                />
              )}
              <span
                className="text-lg font-black italic leading-none tracking-tighter drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)] sm:text-2xl"
                style={{ color: tier.rankColor }}
              >
                {tier.rank}
              </span>
              <div className="min-w-0 flex-1 text-right leading-tight">
                <div className="text-xs font-black text-[#faf7f0] tabular-nums sm:text-sm">
                  {comboCount} {isKo ? '연쇄' : 'HIT'}
                </div>
                <div
                  className="truncate text-[10px] font-black tracking-wider uppercase"
                  style={{ color: '#fde68a' }}
                >
                  {isKo ? tier.labelKo : tier.labelEn}
                </div>
              </div>
              {/* Thin Floating Bottom Decay Timer Bar */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-transparent"
              >
                <div
                  className="h-full drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] transition-[width] duration-100 ease-linear motion-reduce:transition-none"
                  style={{
                    width: `${Math.round(comboRemainRatio * 100)}%`,
                    background: tier.barColor,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* One-Shot Act Boss Entrance Cinematic Cut-In (background-free, auto-closes after 2.2s or tap to dismiss) */}
      {actBossPopupOpen && arenaHud?.bossActive && arenaHud.actBossAct && (() => {
        const accent = arenaHud.actBossAccent || '#f43f5e';
        const archetype = isKo ? arenaHud.actBossBadgeKo : arenaHud.actBossBadgeEn;
        const quote = isKo ? arenaHud.actBossEntranceQuoteKo : arenaHud.actBossEntranceQuoteEn;
        return (
          <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-4">
            <div
              role="status"
              data-testid="arena-act-boss-entrance"
              onClick={() => setActBossPopupOpen(false)}
              className="quest-boss-cutin-enter pointer-events-auto relative w-full max-w-[310px] cursor-pointer bg-transparent p-3 text-center text-[#faf7f0] [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:max-w-md sm:p-4"
            >
              {/* Top & Bottom Cinema Accent Lines */}
              <div
                aria-hidden="true"
                className="quest-boss-cinema-line pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, transparent, ${accent}, #fde68a, ${accent}, transparent)` }}
              />
              <div
                aria-hidden="true"
                className="quest-boss-cinema-line pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
                style={{ background: `linear-gradient(90deg, transparent, ${accent}, #fde68a, ${accent}, transparent)` }}
              />
              {/* Nano Banana 3 Forged Boss Slash Crest Backdrop */}
              <img
                src={getDiaUiVfxUrl('ui_boss_slash_crest')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="pointer-events-none absolute inset-x-0 top-1/2 z-0 mx-auto h-28 w-auto -translate-y-1/2 object-contain opacity-45 drop-shadow-[0_0_14px_rgba(244,63,94,0.55)]"
              />
              <button
                type="button"
                data-testid="arena-act-boss-entrance-close"
                aria-label={isKo ? '닫기' : 'Close'}
                onClick={(e) => {
                  e.stopPropagation();
                  setActBossPopupOpen(false);
                }}
                className="absolute right-0 top-0 z-10 grid h-11 w-11 place-items-center bg-transparent text-[#faf7f0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] hover:text-[#fde68a]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="relative z-10 mx-auto mb-2 h-16 w-16 sm:h-20 sm:w-20">
                <img
                  src={arenaHud.bossCutoutUrl || getDiaUiVfxUrl('ui_boss_skull_crest')}
                  alt=""
                  decoding="async"
                  className="h-full w-full border-2 object-cover object-top drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
                  style={{ borderColor: accent }}
                />
                <img
                  src={getDiaUiVfxUrl('ui_boss_skull_crest')}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  className="pointer-events-none absolute -right-2 -bottom-2 h-7 w-7 object-contain drop-shadow-md"
                />
              </div>
              <div
                className="relative z-10 inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-widest text-[#fde68a]"
              >
                <Crown className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} aria-hidden="true" />
                <span>{isKo ? `ACT ${arenaHud.actBossAct} 스페셜 보스` : `ACT ${arenaHud.actBossAct} SPECIAL BOSS`}</span>
              </div>
              <div className="relative z-10 mt-1 text-lg font-black text-[#faf7f0] sm:text-2xl">
                {arenaHud.bossName}
              </div>
              <img
                src={getDiaUiVfxUrl('ui_act_divider_gold')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="relative z-10 mx-auto my-1 h-2.5 w-36 object-contain opacity-95 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:h-3 sm:w-44"
              />
              {archetype && (
                <div className="relative z-10 text-[11px] font-bold text-[#fde68a] sm:text-xs">
                  {archetype}
                </div>
              )}
              {quote && (
                <div className="relative z-10 mt-1.5 pt-1 text-xs font-semibold italic text-[#f5eee3]">
                  “{quote}”
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Sleek Non-Blocking 2.1s Standard Boss Encounter Cut-In Banner (background-free, skipped on repeat farm) */}
      {stdBossCutinOpen && arenaHud?.bossActive && !arenaHud.actBossAct && (
        <div className="pointer-events-none fixed inset-x-0 top-[118px] z-[32] flex justify-center px-3 sm:top-[128px]">
          <div
            role="status"
            data-testid="arena-boss-cutin"
            onClick={() => setStdBossCutinOpen(false)}
            className="quest-boss-cutin-enter pointer-events-auto relative flex w-full max-w-[320px] cursor-pointer items-center gap-2.5 bg-transparent px-2.5 py-2 text-[#faf7f0] [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_3px_rgba(0,0,0,0.98)] sm:max-w-[400px] sm:gap-3 sm:px-3"
          >
            {/* Top & Bottom Cinema Accent Lines */}
            <div
              aria-hidden="true"
              className="quest-boss-cinema-line pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-rose-400 to-transparent"
            />
            <div
              aria-hidden="true"
              className="quest-boss-cinema-line pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            />
            {/* Nano Banana 3 Forged Boss Slash Crest Accent */}
            <img
              src={getDiaUiVfxUrl('ui_boss_slash_crest')}
              alt=""
              aria-hidden="true"
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="pointer-events-none absolute right-2 top-1/2 h-14 w-auto -translate-y-1/2 object-contain opacity-45 drop-shadow-[0_0_10px_rgba(244,63,94,0.55)]"
            />
            <div className="relative z-10 h-11 w-11 shrink-0 sm:h-12 sm:w-12">
              <img
                src={arenaHud.bossCutoutUrl || getDiaUiVfxUrl('ui_boss_skull_crest')}
                alt=""
                decoding="async"
                className="h-full w-full border border-[#a12f35] object-cover object-top drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)]"
              />
              <img
                src={getDiaUiVfxUrl('ui_boss_skull_crest')}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="pointer-events-none absolute -right-1.5 -bottom-1.5 h-5 w-5 object-contain drop-shadow"
              />
            </div>
            <div className="relative z-10 min-w-0 flex-1 text-left">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-black tracking-widest text-[#fda4af] uppercase">
                  <Skull className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{isKo ? '보스 출현' : 'BOSS ENCOUNTER'}</span>
                </span>
                <span className="truncate text-[9px] font-bold text-[#e7decb]">
                  {isKo ? '터치하여 닫기' : 'Tap to dismiss'}
                </span>
              </div>
              <div className="mt-0.5 truncate text-sm font-black text-[#faf7f0] sm:text-base">
                {arenaHud.bossName}
              </div>
              <img
                src={getDiaUiVfxUrl('ui_act_divider_gold')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="mt-0.5 h-2 w-28 object-contain object-left opacity-90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:w-36"
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom RPG HUD */}
      {arenaHud && (
        <QuestBottomHud
          lang={lang}
          hp={arenaHud.hp}
          maxHp={arenaHud.maxHp}
          mp={arenaHud.mp}
          maxMp={arenaHud.maxMp}
          xp={arenaHud.xp}
          xpToNext={arenaHud.xpToNext}
          level={arenaHud.level}
          gold={(save.gold || 0) + arenaHud.goldEarned}
          hpPotions={arenaHud.hpPotions}
          mpPotions={arenaHud.mpPotions}
          dashCooldownPct={arenaHud.dashCooldownPct}
          activeSkills={arenaHud.activeSkills}
          skillCooldowns={arenaHud.skillCooldowns}
          onUseHpPotion={handleArenaHpPotion}
          onUseMpPotion={handleArenaMpPotion}
          onTriggerDash={handleArenaDash}
          onCastSkill={handleArenaCastSkill}
        />
      )}

      {/* Novel Quote / Boss Cut-in Banner removed for uninterrupted combat */}

      {/* Post-Battle Loot & Rewards Summary Modal */}
      {arenaHud?.victorySummary && (
        <div
          data-testid="arena-loot-summary-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#241c17]/55 p-3 sm:p-5"
        >
          <QuestOverlayPanel
            labelledBy={lootTitleId}
            onDismiss={() => {
              autoReturnedRef.current = true;
              engineRef.current?.confirmVictoryReturn();
            }}
            className="max-w-md overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5"
          >
            <QuestOverlayClose
              testId="arena-loot-summary-close"
              onClick={() => engineRef.current?.confirmVictoryReturn()}
              label={isKo ? '전리품 수령 및 필드로 복귀' : 'Claim Loot & Return to Field'}
            />
            <div className="flex items-center gap-3 border-b border-[#ded3c7] pb-3 pr-12">
              <img
                src={getDiaUiVfxUrl('ui_victory_crest')}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="h-12 w-12 shrink-0 object-contain drop-shadow-sm sm:h-14 sm:w-14"
              />
              <div className="min-w-0">
                <h2 id={lootTitleId} className="flex items-center gap-1.5 text-xs font-bold text-[#286044]">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {arenaHud.victorySummary.mode === 'field_skirmish'
                      ? isKo
                        ? '타워 소탕전 승리!'
                        : 'FIELD SKIRMISH VICTORY!'
                      : isKo
                        ? '보스전 승리 · 전리품 요약'
                        : 'VICTORY · LOOT SUMMARY'}
                  </span>
                </h2>
                <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug sm:text-base">
                  {isKo ? config.titleKo.replace(/^\[[^\]]+\]\s*/i, '') : config.titleEn.replace(/^\[[^\]]+\]\s*/i, '')}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className={`${overlaySection} p-2`}>
                <div className="text-[11px] text-[#574b42]">{isKo ? '처치' : 'Kills'}</div>
                <div className="text-sm font-bold tabular-nums">
                  {arenaHud.victorySummary.kills}
                </div>
              </div>
              <div className={`${overlaySection} p-2`}>
                <div className="text-[11px] text-[#574b42]">{isKo ? '획득 골드' : 'Gold'}</div>
                <div className="text-sm font-bold tabular-nums wrap-break-word">
                  +{arenaHud.victorySummary.goldEarned.toLocaleString()}G
                </div>
              </div>
              <div className={`${overlaySection} p-2`}>
                <div className="text-[11px] text-[#574b42]">{isKo ? '경험치' : 'EXP'}</div>
                <div className="text-sm font-bold tabular-nums wrap-break-word">
                  +{arenaHud.victorySummary.xpEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className={`${overlaySection} mt-3 space-y-1.5 p-3`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold">
                  {isKo ? '주요 전리품' : 'Key Loot'}
                </h3>
                <span className="text-[10px] font-bold text-[#574b42] tabular-nums">
                  {isKo
                    ? `총 ${arenaHud.victorySummary.itemsEarned.length}점`
                    : `${arenaHud.victorySummary.itemsEarned.length} items`}
                </span>
              </div>
              {arenaHud.victorySummary.itemsEarned.length === 0 &&
              Object.values(arenaHud.victorySummary.runesEarned).every((v) => !v) ? (
                <div className="text-xs text-[#574b42]">
                  {isKo ? '골드와 경험치를 모두 회수했습니다.' : 'All gold and EXP collected.'}
                </div>
              ) : (() => {
                const sortedItems = [...arenaHud.victorySummary.itemsEarned].sort(
                  (a, b) => (RARITY_ORDER[b.rarity] || 0) - (RARITY_ORDER[a.rarity] || 0),
                );
                const MAX_FEATURED = 3;
                const featuredItems = sortedItems.slice(0, MAX_FEATURED);
                const otherItemsCount = Math.max(0, sortedItems.length - featuredItems.length);
                const earnedRunes = Object.entries(arenaHud.victorySummary.runesEarned).filter(
                  ([, cnt]) => (Number(cnt) || 0) > 0,
                );
                const totalRunesCount = earnedRunes.reduce((sum, [, cnt]) => sum + (Number(cnt) || 0), 0);

                return (
                  <>
                    {featuredItems.map((eq) => {
                      const rc = RARITY_COLORS[eq.rarity];
                      return (
                        <div
                          key={eq.uid}
                          data-testid="arena-loot-featured-item"
                          className="flex items-center justify-between gap-2 border-t border-[#ded3c7] py-1.5 text-xs"
                        >
                          <span className="min-w-0 truncate font-bold">
                            {isKo ? eq.nameKo : eq.nameEn}
                          </span>
                          <span
                            className="shrink-0 rounded-sm px-1.5 py-0.5 text-[10px] font-black uppercase"
                            style={{ color: rc?.hex || '#574b42', backgroundColor: '#f5eee3', border: '1px solid #cfc3b5' }}
                          >
                            {isKo ? rc?.ko || eq.rarity : rc?.en || eq.rarity}
                          </span>
                        </div>
                      );
                    })}
                    {earnedRunes.length > 0 && (
                      <div
                        data-testid="arena-loot-runes-summary"
                        className="flex flex-wrap items-center justify-between gap-1 border-t border-[#ded3c7] py-1.5 text-xs"
                      >
                        <span className="font-bold text-[#7c2d12]">
                          {isKo ? `고대 룬 ×${totalRunesCount}` : `Ancient Runes ×${totalRunesCount}`}
                        </span>
                        <span className="text-[11px] font-bold uppercase text-[#574b42]">
                          {earnedRunes.map(([rk, cnt]) => `${rk}×${cnt}`).join(' · ')}
                        </span>
                      </div>
                    )}
                    {otherItemsCount > 0 && (
                      <div
                        data-testid="arena-loot-other-summary"
                        className="flex items-center justify-between gap-2 border-t border-[#ded3c7] bg-[#efe5d8]/70 px-2 py-1.5 text-xs font-bold text-[#574b42]"
                      >
                        <span>{isKo ? '기타 전리품' : 'Other Loot'}</span>
                        <span>
                          {isKo ? `+${otherItemsCount}개 (인벤토리 지급)` : `+${otherItemsCount} (In Inventory)`}
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {(autoPlay || farmRepeatEpisode != null) && !sharePausedAuto && (
              <AutoCountdownBar
                testId="arena-auto-return-bar"
                durationMs={farmRepeatEpisode != null ? 1100 : AUTO_LOOT_RETURN_MS}
                labelPrefix={
                  farmRepeatEpisode != null
                    ? isKo
                      ? `반복 사냥 자동 진행 (EP ${farmRepeatEpisode})`
                      : `Repeat farming next run (EP ${farmRepeatEpisode})`
                    : isKo
                      ? 'AUTO 자동 복귀'
                      : 'AUTO returning'
                }
                trailingLabel={
                  farmRepeatEpisode != null
                    ? isKo
                      ? '연속 입장'
                      : 'Next Run'
                    : isKo
                      ? '필드로 이동'
                      : 'To Field'
                }
                onExpire={handleAutoReturnExpire}
              />
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {farmRepeatEpisode != null && onStopFarmRepeat ? (
                <button
                  type="button"
                  data-testid="arena-victory-stop-repeat-btn"
                  onClick={() => {
                    onStopFarmRepeat();
                    autoReturnedRef.current = true;
                    engineRef.current?.confirmVictoryReturn();
                  }}
                  className={`${overlaySecondary} min-h-12 flex-1`}
                >
                  {isKo ? '반복 사냥 중지 후 복귀' : 'Stop Repeat & Return'}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="arena-victory-share-btn"
                  onClick={() => {
                    void handleShareArenaVictory();
                  }}
                  className={`${overlaySecondary} flex min-h-12 items-center justify-center gap-1.5 sm:px-4`}
                >
                  {victoryShareState !== 'idle' ? (
                    <Check className="h-4 w-4 shrink-0 text-[#365f4d]" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-4 w-4 shrink-0 text-[#704c24]" aria-hidden="true" />
                  )}
                  <span>
                    {victoryShareState === 'copied'
                      ? isKo
                        ? '도전장 링크 복사됨!'
                        : 'Challenge Copied!'
                      : victoryShareState === 'shared'
                        ? isKo
                          ? '도전장 공유 완료!'
                          : 'Challenge Shared!'
                        : isKo
                          ? '도전장 공유'
                          : 'Share Run'}
                  </span>
                </button>
              )}
              <button
                type="button"
                data-testid="arena-loot-return-btn"
                onClick={() => {
                  autoReturnedRef.current = true;
                  engineRef.current?.confirmVictoryReturn();
                }}
                className={`${overlayPrimary} min-h-12 flex-1`}
              >
                {farmRepeatEpisode != null
                  ? isKo
                    ? `전리품 수령 & EP ${farmRepeatEpisode} 즉시 재입장`
                    : `Claim & Relaunch EP ${farmRepeatEpisode}`
                  : isKo
                    ? '전리품 수령 및 필드로 복귀'
                    : 'Claim Loot & Return to Field'}
              </button>
            </div>
          </QuestOverlayPanel>
        </div>
      )}

      {/* /tower-Grade Level-Up Modal (3-Build AI Selector in /dia mode, 3-Skill Picker in early episodes) */}
      {choices && arenaHud?.status === 'running' && !arenaHud?.victorySummary && (() => {
        const showDiaBuildPicker = isDiaLevelUp && Boolean(diaRpgState.profile.classId);
        const diaBuildPresets = showDiaBuildPicker
          ? getDiaBuildPresetsForClass(diaRpgState.profile.classId)
          : [];
        const activeDiaBuild = showDiaBuildPicker
          ? getDiaBuildPresetById(diaRpgState.profile.classId, diaRpgState.profile.activeBuildId)
          : null;
        const resolveDefaultChoice = () => {
          if (showDiaBuildPicker && activeDiaBuild) {
            engineRef.current?.resolveLevelUpChoice(`dia_build:${activeDiaBuild.id}`);
            return;
          }
          const pick = bestAutoChoice || choices[0];
          if (pick) engineRef.current?.resolveLevelUpChoice(pick.id);
        };
        return (
          <div
            data-testid="arena-levelup-modal"
            className="fixed inset-0 z-30 flex items-center justify-center bg-[#241c17]/60 p-2 sm:p-4"
          >
            <QuestOverlayPanel
              labelledBy={levelUpTitleId}
              onDismiss={resolveDefaultChoice}
              className={
                showDiaBuildPicker
                  ? 'flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden p-3 sm:p-4'
                  : 'max-w-xl overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5'
              }
            >
              <QuestOverlayClose
                testId="arena-levelup-close"
                onClick={resolveDefaultChoice}
                label={
                  showDiaBuildPicker
                    ? isKo
                      ? '현재 빌드로 AI 자동 투자'
                      : 'Auto-invest active build'
                    : isKo
                      ? '추천 스킬 선택'
                      : 'Choose suggested skill'
                }
              />
              <div className="shrink-0 border-b border-[#ded3c7] pb-2.5 pr-12">
                <h2 id={levelUpTitleId} className="flex items-center gap-2 text-base font-bold">
                  <img
                    src={getDiaUiVfxUrl('ui_levelup_crown_crest')}
                    alt=""
                    aria-hidden="true"
                    decoding="async"
                    className="h-8 w-10 shrink-0 object-contain"
                  />
                  <span>{isKo ? `레벨 업! Lv.${arenaHud?.level || 1}` : `LEVEL UP! Lv.${arenaHud?.level || 1}`}</span>
                </h2>
                <p className="mt-0.5 text-xs text-[#574b42]">
                  {showDiaBuildPicker
                    ? isKo
                      ? '원하는 빌드를 선택하면 AI가 알아서 스킬을 투자합니다 (세부 수정은 햄버거 메뉴 → 스킬트리)'
                      : 'Choose a build and AI will auto-invest your skill point (fine-tune anytime in Skill Tree)'
                    : isKo
                      ? '각성할 SNSHero 스킬을 선택하세요'
                      : 'Choose an SNSHero Skill to Empower'}
                </p>
              </div>

              {autoPlay && (showDiaBuildPicker ? activeDiaBuild : bestAutoChoice) && (
                <div className="shrink-0">
                  <AutoCountdownBar
                    testId="arena-auto-pick-bar"
                    durationMs={AUTO_SKILL_COUNTDOWN_MS}
                    labelPrefix={isKo ? 'AUTO 자동 투자' : 'AUTO investing'}
                    trailingLabel={
                      showDiaBuildPicker && activeDiaBuild
                        ? isKo
                          ? activeDiaBuild.nameKo
                          : activeDiaBuild.nameEn
                        : isKo
                          ? bestAutoChoice!.titleKo
                          : bestAutoChoice!.titleEn
                    }
                    onExpire={handleAutoPickExpire}
                  />
                </div>
              )}

              {showDiaBuildPicker ? (
                <div
                  data-testid="arena-levelup-build-picker"
                  className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y space-y-2.5"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {diaBuildPresets.map((preset) => {
                      const isCurrent = activeDiaBuild?.id === preset.id;
                      const isBestAuto = autoPlay && isCurrent;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`arena-build-opt-${preset.id}`}
                          onClick={() =>
                            engineRef.current?.resolveLevelUpChoice(`dia_build:${preset.id}`)
                          }
                          className={`flex min-h-[136px] min-w-0 flex-col justify-between rounded-sm border p-3 text-left transition ${overlayFocus} ${
                            isCurrent
                              ? 'border-[#a12f35] bg-[#f8ebe7] ring-1 ring-[#a12f35]/35 hover:bg-[#f2d9d6]'
                              : 'border-[#95877a] bg-[#faf7f0] hover:bg-[#efe5d8]'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate rounded-sm bg-[#efe5d8] px-1.5 py-0.5 text-[10px] font-bold text-[#574b42]">
                                {isKo ? preset.tagKo : preset.tagEn}
                              </span>
                              {isCurrent && (
                                <span className="shrink-0 rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[10px] font-bold text-[#faf7f0]">
                                  {isBestAuto ? 'AUTO' : isKo ? '현재 빌드' : 'Active'}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-[#cfc3b5] bg-[#f5eee3]">
                                <img
                                  src={getDiaSkillIconUrl(preset.iconSkillId)}
                                  alt=""
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-[#241c17] leading-tight">
                                  {isKo ? preset.nameKo : preset.nameEn}
                                </div>
                                {isKo && (
                                  <div className="truncate text-[10px] font-bold text-[#6b6058]">
                                    {preset.nameEn}
                                  </div>
                                )}
                              </div>
                            </div>
                            <p className="text-[11px] leading-relaxed text-[#574b42]">
                              {isKo ? preset.descKo : preset.descEn}
                            </p>
                          </div>
                          <div className="mt-2 border-t border-[#ded3c7] pt-1.5 text-[11px] font-black text-[#a12f35]">
                            {isKo ? '터치 시 AI 자동 스킬 투자' : 'Tap for AI Auto-Skill'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-center text-[11px] font-bold text-[#6b6058]">
                    {isKo
                      ? '※ 스킬 추가/빼기 등 세세한 조정은 햄버거 메뉴 → 스킬트리 창에서 언제든 가능합니다.'
                      : '※ Fine-tune or refund individual skills anytime in Menu → Skill Tree.'}
                  </p>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {choices.map((opt) => {
                    const iconMeta = getChoiceIconMeta(opt);
                    const isBestAuto = autoPlay && bestAutoChoice?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`arena-skill-opt-${opt.id}`}
                        onClick={() => engineRef.current?.resolveLevelUpChoice(opt.id)}
                        className={`flex min-h-[72px] min-w-0 flex-row items-center gap-3 rounded-sm border p-2.5 text-left sm:flex-col sm:items-stretch ${overlayFocus} ${
                          isBestAuto
                            ? 'border-[#a12f35] bg-[#f8ebe7] hover:bg-[#f2d9d6]'
                            : 'border-[#95877a] bg-[#faf7f0] hover:bg-[#efe5d8]'
                        }`}
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-[#cfc3b5] bg-[#f5eee3]"
                        >
                          {iconMeta.iconUrl ? (
                            <img src={iconMeta.iconUrl} alt="" decoding="async" className="h-full w-full object-cover" />
                          ) : (
                            <Sparkles className="h-7 w-7" style={{ color: iconMeta.color }} aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="rounded-sm bg-[#efe5d8] px-1.5 py-0.5 text-[11px] font-bold text-[#574b42]">
                              {isKo ? opt.badgeKo : opt.badgeEn}
                            </span>
                            {isBestAuto && (
                              <span className="rounded-sm bg-[#a12f35] px-1.5 py-0.5 text-[11px] font-bold text-[#faf7f0]">
                                AUTO
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-xs font-bold">
                            {isKo ? opt.titleKo : opt.titleEn}
                          </div>
                          <div className="mt-1 text-[11px] leading-relaxed text-[#574b42]">
                            {isKo ? opt.descKo : opt.descEn}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </QuestOverlayPanel>
          </div>
        );
      })()}
      {/* 3x3 Tower Battle Slot Machine Modal */}
      {slotOpen && (
        <TowerSlotMachineModal lang={lang} onComplete={handleCompleteSlot} />
      )}

      {/* Full-Screen Hero Ultimate Cut-In & Elemental Storm Overlay */}
      <QuestUltimateFxOverlay event={ultFx} lang={lang} onDone={() => setUltFx(null)} />

      {arenaTutorialOpen && !victorySummary && !choices && !slotOpen && !inventoryOpen && (
        <ScarecrowTutorialOverlay
          mode="tower"
          lang={lang}
          onFinish={({ enableAuto }) => {
            setArenaTutorialOpen(false);
            engineRef.current?.setSlotPaused(false);
            if (enableAuto) {
              onEnableAutoPlay?.();
            }
          }}
        />
      )}
    </div>
  );
};
