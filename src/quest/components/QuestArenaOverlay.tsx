import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Clock, Flame, HelpCircle, Skull, Sparkles, Swords, X } from 'lucide-react';
import {
  type ArenaHudState,
  type ArenaResultPayload,
  QuestArenaEngine,
  type TowerSlotOutcomeId,
} from '../arenaEngine';
import type { LoadedQuestAssets } from '../assets';
import type { QuestAudioManager } from '../audio';
import {
  QUEST_ACTIVE_SKILLS,
  QUEST_PASSIVE_SKILLS,
  getArenaConfigForEpisode,
  getFieldSkirmishArenaConfig,
  getInfiniteTowerConfig,
} from '../rpgData';
import type { ArenaLaunchRequest, ChoiceOption, QuestLang, QuestSaveData } from '../types';
import { FloatingJoystick } from './FloatingJoystick';
import { QuestBottomHud } from './QuestBottomHud';
import {
  QuestUltimateFxOverlay,
  type QuestUltimateEvent,
  type QuestUltimateKind,
} from './QuestUltimateFxOverlay';
import { TowerSlotMachineModal } from './TowerSlotMachineModal';
import { QuestTopLeftHudCard } from './QuestTopLeftHudCard';
import { ScarecrowTutorialOverlay, isTutorialDone } from './ScarecrowTutorialOverlay';

interface QuestArenaOverlayProps {
  request: ArenaLaunchRequest;
  assets: LoadedQuestAssets;
  audio: QuestAudioManager;
  save: QuestSaveData;
  lang: QuestLang;
  autoPlay: boolean;
  activeCompanionIds?: string[];
  inventoryOpen?: boolean;
  onOpenInventory?: () => void;
  onToggleAutoPlay: () => void;
  onEnableAutoPlay?: () => void;
  onVictory: (payload: ArenaResultPayload) => void;
  onDefeat: (hpLost: number) => void;
  onRetreat: () => void;
}

const AUTO_SKILL_COUNTDOWN_MS = 2000;
const AUTO_LOOT_RETURN_MS = 2500;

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

export const QuestArenaOverlay: React.FC<QuestArenaOverlayProps> = ({
  request,
  assets,
  audio,
  save,
  lang,
  autoPlay,
  activeCompanionIds,
  inventoryOpen = false,
  onOpenInventory,
  onToggleAutoPlay,
  onEnableAutoPlay,
  onVictory,
  onDefeat,
  onRetreat,
}) => {
  const isKo = lang === 'ko';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<QuestArenaEngine | null>(null);

  const config = useMemo(() => {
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
  const [ultCooldownUntil, setUltCooldownUntil] = useState(0);
  const [ultCooldownLeftSec, setUltCooldownLeftSec] = useState(0);
  const [arenaTutorialOpen, setArenaTutorialOpen] = useState<boolean>(() => !isTutorialDone('tower'));
  const [ultFx, setUltFx] = useState<QuestUltimateEvent | null>(null);
  const [shakeSeq, setShakeSeq] = useState(0);
  const [shakeActive, setShakeActive] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);
  const ultSeqRef = useRef(0);

  const fireUltimateCutIn = useCallback((kind: QuestUltimateKind) => {
    ultSeqRef.current += 1;
    setUltFx({ seq: ultSeqRef.current, kind });
    setShakeSeq((s) => s + 1);
    setShakeActive(true);
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setShakeActive(false), 950);
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);
  const [autoPickRemainMs, setAutoPickRemainMs] = useState(AUTO_SKILL_COUNTDOWN_MS);
  const autoPickedRef = useRef(false);
  const [autoReturnRemainMs, setAutoReturnRemainMs] = useState(AUTO_LOOT_RETURN_MS);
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
      onHudUpdate: (s) => setArenaHud(s),
      onVictory,
      onDefeat,
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }
    if (!isTutorialDone('tower')) {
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
      setZoom: (z: number) => engine.setZoom(z),
    };

    const onResize = () => {
      engine.resize(window.innerWidth, window.innerHeight);
    };
    const onWheel = (e: WheelEvent) => {
      if (engine.hasBlockingModal()) return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        engine.setZoom(engine.getZoom() * factor);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyQ') {
        engine.useHpPotion();
        return;
      }
      if (e.code === 'KeyE') {
        engine.useMpPotion();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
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
        e.preventDefault();
        engine.triggerDash();
        return;
      }
      engine.setKeyDown(e.code, true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKeyDown(e.code, false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      delete (window as unknown as { __QUEST_ARENA_DEBUG__?: unknown }).__QUEST_ARENA_DEBUG__;
      engine.detach();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  useEffect(() => {
    engineRef.current?.setSlotPaused(slotOpen || inventoryOpen);
  }, [slotOpen, inventoryOpen]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  const choices = arenaHud?.levelUpChoices || null;
  const activeCount = arenaHud ? Object.keys(arenaHud.activeSkills).length : 1;
  const bestAutoChoice = useMemo(
    () => (choices && choices.length > 0 ? pickBestAutoSkill(choices, activeCount) : null),
    [choices, activeCount],
  );

  // AUTO Mode: Automatically pick the highest-priority level-up skill after a brief 2.0s countdown
  useEffect(() => {
    autoPickedRef.current = false;
    setAutoPickRemainMs(AUTO_SKILL_COUNTDOWN_MS);
    if (!autoPlay || !choices || choices.length === 0 || !bestAutoChoice) return;

    const targetId = bestAutoChoice.id;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, AUTO_SKILL_COUNTDOWN_MS - (Date.now() - startedAt));
      setAutoPickRemainMs(left);
      if (left <= 0 && !autoPickedRef.current) {
        autoPickedRef.current = true;
        window.clearInterval(timer);
        engineRef.current?.resolveLevelUpChoice(targetId);
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [autoPlay, choices, bestAutoChoice]);

  const victorySummary = arenaHud?.victorySummary || null;

  // AUTO Mode: Automatically claim loot and return to the open world after 2.5s
  useEffect(() => {
    autoReturnedRef.current = false;
    setAutoReturnRemainMs(AUTO_LOOT_RETURN_MS);
    if (!autoPlay || !victorySummary) return;

    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const left = Math.max(0, AUTO_LOOT_RETURN_MS - (Date.now() - startedAt));
      setAutoReturnRemainMs(left);
      if (left <= 0 && !autoReturnedRef.current) {
        autoReturnedRef.current = true;
        window.clearInterval(timer);
        engineRef.current?.confirmVictoryReturn();
      }
    }, 60);

    return () => window.clearInterval(timer);
  }, [autoPlay, victorySummary]);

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
      slotCooldownLeftSec > 0 ||
      Boolean(choices) ||
      Boolean(victorySummary) ||
      arenaHud?.status !== 'running'
    ) {
      return;
    }
    engineRef.current?.setSlotPaused(true);
    setSlotOpen(true);
  }, [slotOpen, slotCooldownLeftSec, choices, victorySummary, arenaHud?.status]);

  // Key 5 shortcut -> open & spin Tower Roulette / Slot Machine
  useEffect(() => {
    const onSlotKey = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Digit5' || e.code === 'Numpad5') {
        e.preventDefault();
        handleOpenSlotLever();
      }
    };
    window.addEventListener('keydown', onSlotKey);
    return () => window.removeEventListener('keydown', onSlotKey);
  }, [handleOpenSlotLever]);

  useEffect(() => {
    if (ultCooldownUntil <= Date.now()) {
      setUltCooldownLeftSec(0);
      return;
    }
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((ultCooldownUntil - Date.now()) / 1000));
      setUltCooldownLeftSec(rem);
      if (rem <= 0) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [ultCooldownUntil]);

  const handleCastUltimateBtn = useCallback(() => {
    if (ultCooldownLeftSec > 0 || slotOpen || arenaTutorialOpen || victorySummary || arenaHud?.status !== 'running') {
      return;
    }
    const res = engineRef.current?.castHeroUltimate();
    if (res?.ok) {
      fireUltimateCutIn(res.kind);
      setUltCooldownUntil(Date.now() + 12000);
      setUltCooldownLeftSec(12);
    }
  }, [ultCooldownLeftSec, slotOpen, arenaTutorialOpen, victorySummary, arenaHud?.status, fireUltimateCutIn]);

  const handleCompleteSlot = (outcome: TowerSlotOutcomeId) => {
    setSlotOpen(false);
    const nextCd = Date.now() + 10000;
    setSlotCooldownUntil(nextCd);
    setSlotCooldownLeftSec(10);
    engineRef.current?.setSlotPaused(false);
    engineRef.current?.applySlotOutcome(outcome);
    if (outcome === 'silia_wind' || outcome === 'kadan_ice' || outcome === 'ignis_flame') {
      fireUltimateCutIn(outcome);
    } else if (outcome === 'atk_surge') {
      fireUltimateCutIn('star_surge');
    }
  };

  return (
    <div
      data-testid="quest-arena-overlay"
      data-screen-shaking={shakeActive ? 'true' : 'false'}
      className={`fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[#0c0e14] font-mono text-[#f3efe2] select-none ${
        shakeActive ? (shakeSeq % 2 === 0 ? 'quest-ult-shake-a' : 'quest-ult-shake-b') : ''
      }`}
    >
      <canvas ref={canvasRef} data-testid="quest-arena-canvas" className="block h-full w-full touch-none" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5]"
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 35%, ${config.theme.fog} 100%)`,
        }}
      />

      <FloatingJoystick
        disabled={Boolean(choices || slotOpen)}
        getZoom={() => engineRef.current?.getZoom() ?? 1.1}
        onJoystickMove={(dx, dy) => engineRef.current?.setJoystickVector(dx, dy)}
        onTap={() => {}}
        onZoomChange={(nextZoom) => engineRef.current?.setZoom(nextZoom)}
      />

      {/* Right-Middle Royal Tower Slot Lever (Free · 10s Cooldown · Auto-Activates on Match) */}
      {!victorySummary && arenaHud?.status === 'running' && (
        <button
          type="button"
          data-testid="tower-slot-lever-btn"
          disabled={slotCooldownLeftSec > 0 || slotOpen}
          onClick={handleOpenSlotLever}
          title={isKo ? '타워 슬롯머신 당기기 (5)' : 'Pull Tower Slot Lever (5)'}
          aria-label={isKo ? '타워 슬롯머신 당기기 (5)' : 'Pull Tower Slot Lever (5)'}
          className={`fixed right-2 sm:right-3 top-1/2 -translate-y-1/2 z-30 flex min-h-[76px] min-w-[54px] flex-col items-center justify-center gap-1 rounded-sm border-2 px-1.5 py-2 shadow-2xl transition ${
            slotCooldownLeftSec > 0 || slotOpen
              ? 'cursor-not-allowed border-slate-600/80 bg-[#0c101a]/90 text-slate-400'
              : 'border-amber-300 bg-gradient-to-b from-[#3b1c0c]/95 to-[#160d24]/95 text-[#fcd34d] hover:brightness-110 active:scale-95'
          }`}
        >
          <span className="absolute right-1 top-0.5 font-mono text-[9px] font-black text-amber-200/90">5</span>
          <svg viewBox="0 0 28 32" className="h-7 w-7" aria-hidden="true">
            <rect x="4" y="14" width="12" height="14" rx="2" fill="#1e293b" stroke="currentColor" strokeWidth="1.8" />
            <text x="10" y="24" textAnchor="middle" fontSize="8" fontWeight="900" fill="currentColor">7</text>
            <path d="M16 22 H22 V10" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="22" cy="7.5" r="3.5" fill={slotCooldownLeftSec > 0 ? '#64748b' : '#ef4444'} stroke="#fef08a" strokeWidth="1.2" />
          </svg>
          <span className="text-[10px] font-black leading-none tracking-tight">
            {isKo ? '슬롯' : 'SLOT'}
          </span>
          <span
            data-testid="tower-slot-cooldown"
            className="text-[9px] font-bold tabular-nums leading-none"
          >
            {slotCooldownLeftSec > 0 ? `${slotCooldownLeftSec}s` : isKo ? '무료' : 'FREE'}
          </span>
        </button>
      )}

      {/* Right-Lower Hero ULTIMATE Finisher Button */}
      {!victorySummary && arenaHud?.status === 'running' && (
        <button
          type="button"
          data-testid="arena-ultimate-btn"
          disabled={ultCooldownLeftSec > 0 || slotOpen}
          onClick={handleCastUltimateBtn}
          title={isKo ? '영웅 필살기 발동' : 'Cast Hero Ultimate'}
          aria-label={isKo ? '영웅 필살기 발동' : 'Cast Hero Ultimate'}
          className={`fixed right-2 sm:right-3 top-[calc(50%+68px)] z-30 flex min-h-[64px] min-w-[54px] flex-col items-center justify-center gap-0.5 rounded-sm border-2 px-1.5 py-1.5 shadow-2xl transition ${
            ultCooldownLeftSec > 0 || slotOpen
              ? 'cursor-not-allowed border-slate-600/80 bg-[#0c101a]/90 text-slate-400'
              : 'border-rose-400 bg-gradient-to-b from-[#5c121b]/95 to-[#240914]/95 text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.55)] hover:brightness-110 active:scale-95'
          }`}
        >
          <Flame className={`h-5 w-5 ${ultCooldownLeftSec > 0 ? 'text-slate-500' : 'text-amber-300'}`} />
          <span className="text-[10px] font-black leading-none tracking-tight">
            {isKo ? '필살기' : 'ULT'}
          </span>
          <span className="text-[9px] font-bold tabular-nums leading-none text-amber-200">
            {ultCooldownLeftSec > 0 ? `${ultCooldownLeftSec}s` : isKo ? '준비' : 'READY'}
          </span>
        </button>
      )}

      {/* Top Arena Header: Timer, Boss HP, AUTO, Retreat */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 p-2.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <QuestTopLeftHudCard
            lang={lang}
            reincarnation={save.reincarnation || 0}
            episodeLabel={
              config.mode === 'infinite_tower'
                ? isKo
                  ? `무한의 탑 ${config.towerFloor}층`
                  : `Tower F${config.towerFloor}`
                : isKo
                  ? `EP ${config.episode} · ${config.titleKo.replace(/^\[[^\]]+\]\s*EP\s*\d+\s*·\s*/i, '')}`
                  : `EP ${config.episode} · ${config.titleEn.replace(/^\[[^\]]+\]\s*EP\s*\d+\s*·\s*/i, '')}`
            }
            level={arenaHud?.level || save.level || 1}
            companionNames={(arenaHud?.companions || []).map((c) => (isKo ? c.nameKo : c.nameEn))}
            gold={(save.gold || 0) + (arenaHud?.goldEarned || 0)}
            slotAtkBuffSec={arenaHud?.slotAtkBuffSec || 0}
            onClickInventory={() => onOpenInventory?.()}
          />

          {/* Center Countdown / Boss Alert / Cleared Status */}
          <div
            data-testid="arena-center-status"
            className="border border-amber-300/65 bg-[#14100d]/95 px-3.5 py-1.5 text-center shadow-xl"
          >
            {arenaHud?.status === 'victory' ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                <Sparkles className="h-4 w-4 text-emerald-300" />
                <span>{isKo ? '타워 클리어!' : 'TOWER CLEARED!'}</span>
              </div>
            ) : arenaHud?.bossActive ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-300">
                <Skull className="h-4 w-4 text-rose-400" />
                <span>{isKo ? '보스 출현!' : 'BOSS ENGAGED!'}</span>
              </div>
            ) : (arenaHud?.timeRemainingSec ?? config.durationSec) <= 0 ? (
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Skull className="h-4 w-4 text-amber-300" />
                <span>{isKo ? '보스 진입 중...' : 'BOSS INCOMING...'}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-200 tabular-nums">
                <Clock className="h-3.5 w-3.5 text-amber-300" />
                <span>
                  {isKo ? '보스 등장까지 ' : 'Boss in '}
                  {arenaHud?.timeRemainingSec ?? config.durationSec}s
                </span>
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              data-testid="arena-tutorial-help-btn"
              onClick={() => {
                engineRef.current?.setSlotPaused(true);
                setArenaTutorialOpen(true);
              }}
              className="flex h-11 w-11 items-center justify-center border border-amber-400/60 bg-[#221a12] text-amber-200 hover:bg-[#312519]"
              title={isKo ? '허수아비 타워 튜토리얼 다시 보기' : 'Replay Scarecrow Tower Tutorial'}
              aria-label={isKo ? '타워 튜토리얼 도움말' : 'Tower Tutorial Help'}
            >
              <HelpCircle className="h-5 w-5" />
            </button>
            <button
              type="button"
              data-testid="arena-retreat-btn"
              onClick={onRetreat}
              className="flex h-11 w-11 items-center justify-center border border-stone-600 bg-stone-800 text-stone-200 hover:bg-stone-700"
              title={isKo ? '아레나 퇴각' : 'Retreat'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Left-Center Circular Spinning AUTO Button (Unified with Open-World) */}
        <button
          type="button"
          data-testid="arena-auto-btn"
          aria-pressed={autoPlay}
          aria-label={isKo ? '자동 플레이 토글' : 'Toggle Auto-Play'}
          onClick={onToggleAutoPlay}
          className={`pointer-events-auto fixed left-2.5 top-1/2 z-30 -translate-y-1/2 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-mono text-[10px] font-black shadow-2xl transition sm:left-4 sm:h-16 sm:w-16 ${
            autoPlay
              ? 'border-emerald-300 bg-[#062e23]/95 text-emerald-100 shadow-[0_0_22px_rgba(16,185,129,0.6)]'
              : 'border-stone-500/80 bg-[#141720]/90 text-stone-300 hover:border-amber-300/70'
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1 rounded-full border-2 border-dashed ${
              autoPlay ? 'border-emerald-400/90 animate-spin' : 'border-stone-500/35'
            }`}
            style={autoPlay ? { animationDuration: '2.4s' } : undefined}
          />
          <Bot
            className={`h-5 w-5 ${
              autoPlay ? 'text-emerald-300 animate-spin' : 'text-stone-400'
            }`}
            style={autoPlay ? { animationDuration: '3.2s' } : undefined}
          />
          <span className="mt-0.5 leading-none tracking-wider">AUTO</span>
        </button>

        {/* Boss HP Bar */}
        {arenaHud?.bossActive && (
          <div
            data-testid="arena-boss-hp-bar"
            className="mx-auto flex w-full max-w-md items-center gap-2 border border-rose-500/80 bg-[#1a0b0f]/95 px-3 py-1.5 shadow-xl"
          >
            <img
              src={arenaHud.bossCutoutUrl}
              alt={arenaHud.bossName}
              className="h-8 w-8 border border-rose-400/70 object-cover object-top"
            />
            <span className="max-w-[130px] truncate text-xs font-black text-rose-200">
              {arenaHud.bossName}
            </span>
            <div className="h-3 flex-1 overflow-hidden border border-rose-900 bg-stone-950">
              <div
                className="h-full bg-gradient-to-r from-red-700 to-rose-400 transition-all duration-100"
                style={{ width: `${Math.max(0, Math.min(100, (arenaHud.bossHp / Math.max(1, arenaHud.bossMaxHp)) * 100))}%` }}
              />
            </div>
            <span className="text-[10px] font-black tabular-nums text-white">
              {arenaHud.bossHp}
            </span>
          </div>
        )}
      </div>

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
          onUseHpPotion={() => engineRef.current?.useHpPotion()}
          onUseMpPotion={() => engineRef.current?.useMpPotion()}
          onTriggerDash={() => engineRef.current?.triggerDash()}
          onCastSkill={(id) => engineRef.current?.castSkillManual(id)}
        />
      )}

      {/* Novel Quote / Boss Intro / Climax / Defeat Ment Cut-in Banner */}
      {arenaHud?.bossCutin && !arenaHud.victorySummary && (() => {
        const cutin = arenaHud.bossCutin;
        const isVillain = cutin.role === 'villain';
        const isDefeat = cutin.phase === 'defeat';
        const isClimax = cutin.phase === 'climax';
        const isOpening = cutin.phase === 'opening';
        const frameClass = isVillain
          ? 'border-rose-500/85 bg-[#1b0b10]/96'
          : isDefeat
            ? 'border-emerald-400/85 bg-[#0d1914]/96'
            : 'border-amber-400/85 bg-[#14110b]/96';
        const badgeClass = isVillain
          ? 'bg-rose-700 text-white'
          : isDefeat
            ? 'bg-emerald-700 text-white'
            : 'bg-amber-700 text-amber-50';
        const badgeLabel = isVillain
          ? isClimax
            ? isKo
              ? '악역 대사 · 광폭화'
              : 'VILLAIN · CLIMAX'
            : isKo
              ? '악역 대사 · 보스 출현'
              : 'VILLAIN · BOSS APPEARS'
          : isOpening
            ? isKo
              ? '웹소설 명대사'
              : 'NOVEL QUOTE'
            : isClimax
              ? isKo
                ? '결전 명대사'
                : 'CLIMAX QUOTE'
              : isKo
                ? '승리 명대사'
                : 'VICTORY QUOTE';

        return (
          <div
            data-testid="arena-boss-cutin"
            data-phase={cutin.phase}
            data-role={cutin.role}
            className={`pointer-events-none fixed inset-x-0 bottom-24 z-30 mx-auto w-[94%] max-w-xl border-2 p-2.5 shadow-2xl sm:bottom-28 sm:p-4 ${frameClass}`}
          >
            <div className="flex items-center gap-2.5 sm:gap-3">
              <img
                src={cutin.cutoutUrl}
                alt={cutin.name}
                className="h-14 w-14 shrink-0 border border-amber-400/70 object-cover object-top sm:h-20 sm:w-20"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-1.5 py-0.5 text-[10px] font-black uppercase ${badgeClass}`}>
                    {badgeLabel}
                  </span>
                  <span className="truncate text-[10px] font-bold text-amber-300 sm:text-[11px]">
                    {cutin.title}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-black text-white sm:text-sm">
                  {cutin.name}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-stone-200 sm:text-xs">
                  “{cutin.quote}”
                </p>
              </div>
              <button
                type="button"
                data-testid="arena-cutin-continue-btn"
                onClick={() => engineRef.current?.advanceBossCutin()}
                className="pointer-events-auto min-h-[44px] shrink-0 border border-amber-400/70 bg-amber-900/80 px-3 text-xs font-black text-amber-100 hover:bg-amber-800"
              >
                {isKo ? '계속' : 'Next'}
              </button>
            </div>
          </div>
        );
      })()}

      {/* Post-Battle Loot & Rewards Summary Modal */}
      {arenaHud?.victorySummary && (
        <div
          data-testid="arena-loot-summary-modal"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/82 p-3 sm:p-4"
        >
          <div className="w-full max-w-md border-2 border-amber-400/80 bg-[#15110c] p-4 shadow-2xl sm:p-5">
            <div className="border-b border-amber-500/30 pb-2.5 text-center">
              <div className="inline-flex items-center gap-1.5 border border-emerald-400/60 bg-emerald-950/80 px-2.5 py-0.5 text-[10px] font-black text-emerald-200">
                <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                <span>
                  {arenaHud.victorySummary.mode === 'field_skirmish'
                    ? isKo
                      ? '타워 소탕전 승리!'
                      : 'FIELD SKIRMISH VICTORY!'
                    : isKo
                      ? '보스전 승리 · 전리품 요약'
                      : 'VICTORY · LOOT SUMMARY'}
                </span>
              </div>
              <h3 className="mt-1.5 text-base font-black text-amber-100">
                {isKo ? config.titleKo : config.titleEn}
              </h3>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="border border-stone-700 bg-[#1e1812] p-2">
                <div className="text-[10px] text-stone-400">{isKo ? '처치' : 'Kills'}</div>
                <div className="text-sm font-black text-sky-300 tabular-nums">
                  {arenaHud.victorySummary.kills}
                </div>
              </div>
              <div className="border border-stone-700 bg-[#1e1812] p-2">
                <div className="text-[10px] text-stone-400">{isKo ? '획득 골드' : 'Gold'}</div>
                <div className="text-sm font-black text-yellow-300 tabular-nums">
                  +{arenaHud.victorySummary.goldEarned.toLocaleString()}G
                </div>
              </div>
              <div className="border border-stone-700 bg-[#1e1812] p-2">
                <div className="text-[10px] text-stone-400">{isKo ? '경험치' : 'EXP'}</div>
                <div className="text-sm font-black text-emerald-300 tabular-nums">
                  +{arenaHud.victorySummary.xpEarned.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto border border-stone-700/80 bg-[#0f0c09] p-2.5">
              <div className="text-[10px] font-black text-amber-300">
                {isKo ? '획득 장비 & 룬' : 'Looted Gear & Runes'}
              </div>
              {arenaHud.victorySummary.itemsEarned.length === 0 &&
              Object.values(arenaHud.victorySummary.runesEarned).every((v) => !v) ? (
                <div className="text-[11px] text-stone-400">
                  {isKo ? '골드와 경험치를 모두 회수했습니다.' : 'All gold and EXP collected.'}
                </div>
              ) : (
                <>
                  {arenaHud.victorySummary.itemsEarned.map((eq) => (
                    <div
                      key={eq.uid}
                      className="flex items-center justify-between border border-stone-800 bg-[#18130e] px-2 py-1 text-[11px]"
                    >
                      <span className="truncate font-bold text-amber-100">
                        {isKo ? eq.nameKo : eq.nameEn}
                      </span>
                      <span className="ml-2 shrink-0 text-[10px] font-black uppercase text-sky-300">
                        {eq.rarity}
                      </span>
                    </div>
                  ))}
                  {Object.entries(arenaHud.victorySummary.runesEarned)
                    .filter(([, cnt]) => (Number(cnt) || 0) > 0)
                    .map(([rk, cnt]) => (
                      <div
                        key={rk}
                        className="flex items-center justify-between border border-stone-800 bg-[#18130e] px-2 py-1 text-[11px]"
                      >
                        <span className="font-bold text-purple-300 uppercase">{rk} Rune</span>
                        <span className="font-black text-purple-200">×{cnt}</span>
                      </div>
                    ))}
                </>
              )}
            </div>

            {autoPlay && (
              <div
                data-testid="arena-auto-return-bar"
                className="mt-3 border border-emerald-500/50 bg-emerald-950/40 px-3 py-2"
              >
                <div className="mb-1 flex items-center justify-between text-[11px] font-black text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <Bot className="h-3.5 w-3.5" />
                    {isKo
                      ? `AUTO 자동 복귀 (${(autoReturnRemainMs / 1000).toFixed(1)}s)`
                      : `AUTO returning in ${(autoReturnRemainMs / 1000).toFixed(1)}s`}
                  </span>
                  <span className="text-amber-200">{isKo ? '필드로 이동' : 'To Field'}</span>
                </div>
                <div className="h-1.5 overflow-hidden bg-stone-900">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, (autoReturnRemainMs / AUTO_LOOT_RETURN_MS) * 100))}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              data-testid="arena-loot-return-btn"
              onClick={() => {
                autoReturnedRef.current = true;
                engineRef.current?.confirmVictoryReturn();
              }}
              className="mt-4 flex min-h-[48px] w-full items-center justify-center border border-amber-400 bg-amber-700 px-4 text-sm font-black text-white hover:bg-amber-600"
            >
              {isKo ? '전리품 수령 및 필드로 복귀' : 'Claim Loot & Return to Field'}
            </button>
          </div>
        </div>
      )}

      {/* /tower-Grade Level-Up 3-Skill Choice Modal with AUTO Countdown */}
      {choices && arenaHud?.status === 'running' && !arenaHud?.victorySummary && (
        <div
          data-testid="arena-levelup-modal"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 sm:p-4"
        >
          <div className="w-full max-w-xl border-2 border-amber-400/75 bg-[#16120e] p-4 shadow-[0_0_50px_rgba(245,158,11,0.22)] sm:p-5">
            <div className="text-center">
              <div className="inline-flex items-center gap-1.5 border border-amber-400/60 bg-amber-950/70 px-3 py-0.5 text-[11px] font-black tracking-widest text-amber-200 uppercase">
                <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
                <span>{isKo ? `레벨 업! Lv.${arenaHud?.level || 1}` : `LEVEL UP! Lv.${arenaHud?.level || 1}`}</span>
              </div>
              <div className="mt-1.5 text-sm font-black text-stone-100">
                {isKo ? '각성할 SNSHero 스킬을 선택하세요' : 'Choose an SNSHero Skill to Empower'}
              </div>
            </div>

            {autoPlay && bestAutoChoice && (
              <div
                data-testid="arena-auto-pick-bar"
                className="mt-3 border border-emerald-500/50 bg-emerald-950/40 px-3 py-2"
              >
                <div className="mb-1 flex items-center justify-between text-[11px] font-black text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <Bot className="h-3.5 w-3.5" />
                    {isKo
                      ? `AUTO 자동 선택 (${(autoPickRemainMs / 1000).toFixed(1)}s)`
                      : `AUTO selecting in ${(autoPickRemainMs / 1000).toFixed(1)}s`}
                  </span>
                  <span className="text-amber-200">{isKo ? bestAutoChoice.titleKo : bestAutoChoice.titleEn}</span>
                </div>
                <div className="h-1.5 overflow-hidden bg-stone-900">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, (autoPickRemainMs / AUTO_SKILL_COUNTDOWN_MS) * 100))}%` }}
                  />
                </div>
              </div>
            )}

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
                    className={`flex min-h-[112px] flex-row items-center gap-3 border p-3 text-left transition sm:flex-col sm:text-center ${
                      isBestAuto
                        ? 'border-emerald-400 bg-[#1a261f] ring-1 ring-emerald-400/70'
                        : 'border-amber-500/45 bg-[#221b15] hover:border-amber-300 hover:bg-[#2d241c]'
                    }`}
                  >
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden border border-amber-400/60 bg-[#0f0c0a]"
                      style={{ boxShadow: `0 0 14px ${iconMeta.color}33` }}
                    >
                      {iconMeta.iconUrl ? (
                        <img src={iconMeta.iconUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Sparkles className="h-7 w-7" style={{ color: iconMeta.color }} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1 sm:justify-center">
                        <span className="border border-amber-400/50 bg-amber-950/90 px-1.5 py-0.5 text-[9px] font-black text-amber-200">
                          {isKo ? opt.badgeKo : opt.badgeEn}
                        </span>
                        {isBestAuto && (
                          <span className="border border-emerald-400/60 bg-emerald-900/80 px-1.5 py-0.5 text-[9px] font-black text-emerald-200">
                            AUTO
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-black text-amber-100">
                        {isKo ? opt.titleKo : opt.titleEn}
                      </div>
                      <div className="mt-1 text-[10px] leading-snug text-stone-300">
                        {isKo ? opt.descKo : opt.descEn}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* 3x3 Tower Battle Slot Machine Modal */}
      {slotOpen && (
        <TowerSlotMachineModal lang={lang} onComplete={handleCompleteSlot} />
      )}

      {/* Full-Screen Hero Ultimate Cut-In & Elemental Storm Overlay */}
      <QuestUltimateFxOverlay event={ultFx} lang={lang} onDone={() => setUltFx(null)} />

      {arenaTutorialOpen && (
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
