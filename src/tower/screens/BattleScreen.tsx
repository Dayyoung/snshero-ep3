import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RefreshCw, Sparkles, Ban, ShieldAlert, Zap, LogOut, ArrowRight, HelpCircle, X, Bot } from 'lucide-react';
import { TowerIcon } from '../components/TowerIcon';
import { ELEMENT_LABELS, RARITY_LABELS, tr } from '../data/i18n';
import { PASSIVE_SKILLS, getActiveSkillDef } from '../data/skills';
import { BattleEngine, BattleHudSnapshot, LevelUpChoice } from '../engine/BattleEngine';
import { EquipItem, FloorDef, RunResultSummary, TowerLang, TowerSaveData } from '../types';
import { towerAudio } from '../audio';

interface BattleScreenProps {
  lang: TowerLang;
  floor: FloorDef;
  save: TowerSaveData;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
  onChangeQuality: (quality: 'auto' | 'high' | 'low') => void;
  onFinishRun: (summary: RunResultSummary, equippedFromLoot: EquipItem[]) => void;
  onAutoCampPitStop?: (summary: RunResultSummary, nextFloorNum: number, isChaos: boolean, isRetry: boolean) => void;
  onExitToCamp: () => void;
  onNextFloor: (nextFloorNum: number, isChaos?: boolean) => void;
}

function getNextStageTarget(
  res: RunResultSummary,
  currentChaosLevel: number
): { nextNum: number; nextIsChaos: boolean; mode: 'normal' | 'enter_chaos' | 'chaos' } | null {
  if (!res.victory) return null;
  if (!res.isChaos) {
    if (res.floor < 18) {
      return { nextNum: res.floor + 1, nextIsChaos: false, mode: 'normal' };
    }
    return {
      nextNum: Math.max(1, Math.min(150, currentChaosLevel)),
      nextIsChaos: true,
      mode: 'enter_chaos',
    };
  }
  const curChaosLv = Math.max(1, res.floor - 18);
  if (curChaosLv < 150) {
    return { nextNum: curChaosLv + 1, nextIsChaos: true, mode: 'chaos' };
  }
  return null;
}

const AUTO_ACTIVE_PRIORITY = new Map<string, number>([
  ['Skill1204', 100], // Phoenix
  ['Skill1202', 96],  // Meteor
  ['Skill1602', 94],  // Summon Reaper
  ['Skill1102', 92],  // Spinning Hammer
  ['Skill1401', 90],  // Lightning Ball
  ['Skill1104', 88],  // Spin Cutter
  ['Skill1304', 86],  // Blizzard
  ['Skill1302', 84],  // Icicle Rain
  ['Skill1503', 82],  // Sanctuary
  ['Skill1603', 80],  // Dark Tornado
  ['Skill1303', 78],  // Ice Ball
  ['Skill1203', 76],  // Fire Ball
  ['Skill1403', 75],  // Chain Lightning
]);

const AUTO_PASSIVE_PRIORITY = new Map<string, number>([
  ['P101', 74], // All Damage
  ['P102', 72], // Attack Speed
  ['P108', 70], // Cooldown Reduction
  ['P103', 68], // Crit Rate
  ['P104', 66], // Crit Damage
  ['P106', 65], // Armor + Max HP
  ['P107', 63], // Vital Regeneration
  ['P109', 60], // Pickup Range
  ['P105', 58], // Swiftness
  ['P110', 56], // Gold / EXP Gain
]);

function computeAutoBestChoice(choices: LevelUpChoice[], activeCount: number): LevelUpChoice {
  let bestChoice = choices[0];
  let bestScore = -1;
  for (const c of choices) {
    let score = c.kind === 'active' ? (AUTO_ACTIVE_PRIORITY.get(c.id) ?? 72) : (AUTO_PASSIVE_PRIORITY.get(c.id) ?? 52);
    if (!c.isNew) {
      score += c.kind === 'active' ? 18 : 8;
    } else if (c.kind === 'active' && activeCount < 6) {
      score += 14;
    }
    if (score > bestScore) {
      bestScore = score;
      bestChoice = c;
    }
  }
  return bestChoice;
}

const AUTO_SKILL_COUNTDOWN_MS = 3000;

export const BattleScreen: React.FC<BattleScreenProps> = ({
  lang,
  floor,
  save,
  autoPlay,
  onToggleAutoPlay,
  onChangeQuality,
  onFinishRun,
  onAutoCampPitStop,
  onExitToCamp,
  onNextFloor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);

  const [hud, setHud] = useState<BattleHudSnapshot | null>(null);
  const [levelUpState, setLevelUpState] = useState<{
    choices: LevelUpChoice[];
    rerolls: number;
    banishes: number;
    blesses: number;
  } | null>(null);
  const [blessArmed, setBlessArmed] = useState(false);
  const [skillInfoChoice, setSkillInfoChoice] = useState<LevelUpChoice | null>(null);
  const [autoPickRemainMs, setAutoPickRemainMs] = useState(AUTO_SKILL_COUNTDOWN_MS);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RunResultSummary | null>(null);
  const [resultPopup, setResultPopup] = useState<'loot' | 'dps' | null>(null);
  const [equippedLootUids, setEquippedLootUids] = useState<Set<string>>(new Set());
  const committedRef = useRef(false);

  // Touch Virtual Joystick state (sync ref for rock-solid multi-touch & 0-lag response + knob visual)
  const joyRef = useRef<{
    active: boolean;
    pointerId: number | null;
    ox: number;
    oy: number;
  }>({
    active: false,
    pointerId: null,
    ox: 0,
    oy: 0,
  });
  const [joyKnob, setJoyKnob] = useState<{ active: boolean; dx: number; dy: number; ox: number; oy: number }>({
    active: false,
    dx: 0,
    dy: 0,
    ox: 0,
    oy: 0,
  });

  // Reset joystick cleanly whenever modal/pause interrupts battle
  useEffect(() => {
    if (paused || levelUpState || result) {
      joyRef.current = { active: false, pointerId: null, ox: 0, oy: 0 };
      setJoyKnob({ active: false, dx: 0, dy: 0, ox: 0, oy: 0 });
      engineRef.current?.setJoystick(0, 0);
    }
  }, [paused, levelUpState, result]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    committedRef.current = false;
    setResult(null);
    setResultPopup(null);
    setLevelUpState(null);
    setSkillInfoChoice(null);
    setPaused(false);
    setEquippedLootUids(new Set());
    towerAudio.playBgm(floor.bgmKey);

    const engine = new BattleEngine(canvas, floor, save, lang, {
      onHudUpdate: (snap) => setHud(snap),
      onLevelUpChoices: (choices, rerolls, banishes, blesses) => {
        setBlessArmed(false);
        setSkillInfoChoice(null);
        setLevelUpState({ choices, rerolls, banishes, blesses });
      },
      onRunFinished: (summary) => {
        setLevelUpState(null);
        setSkillInfoChoice(null);
        setResultPopup(null);
        setPaused(false);
        setResult(summary);
      },
    });
    engineRef.current = engine;
    engine.setAutoPlay(autoPlay);
    engine.start();

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'Space') {
        engine.triggerDash();
      } else if (e.code === 'Escape') {
        setPaused((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      } else {
        engine.setKey(e.code, true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => engine.setKey(e.code, false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor.floor, floor.isChaos]);

  useEffect(() => {
    engineRef.current?.setLang(lang);
  }, [lang]);

  useEffect(() => {
    engineRef.current?.setAutoPlay(autoPlay);
  }, [autoPlay]);

  const choicesSignature = levelUpState ? levelUpState.choices.map((c) => `${c.id}:${c.nextLevel}`).join('|') : '';

  // Reset 3s countdown whenever new draft choices appear (or rerolled/banished)
  useEffect(() => {
    if (levelUpState && autoPlay) {
      setAutoPickRemainMs(AUTO_SKILL_COUNTDOWN_MS);
    }
  }, [choicesSignature, autoPlay]);

  // Auto-Play: 3.0s countdown on skill choice modal (pauses cleanly when viewing `?` info popup!)
  useEffect(() => {
    if (!autoPlay || !levelUpState || paused || result || skillInfoChoice !== null || levelUpState.choices.length === 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setAutoPickRemainMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(timer);
          const bestChoice = computeAutoBestChoice(levelUpState.choices, hud?.activeSkills.length ?? 1);
          const useBless = levelUpState.blesses > 0 && !bestChoice.isNew;
          setLevelUpState(null);
          setSkillInfoChoice(null);
          engineRef.current?.applyLevelUpChoice(bestChoice, useBless);
          setBlessArmed(false);
          return 0;
        }
        return prev - 100;
      });
    }, 100);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, choicesSignature, paused, result, skillInfoChoice]);

  // Auto-Play: automatically visit Camp at end of every stage (victory or defeat), auto-upgrade gear, & relaunch!
  useEffect(() => {
    if (!autoPlay || !result) return;
    const target = result.victory
      ? getNextStageTarget(result, save.chaosLevel)
      : result.isChaos
        ? { nextNum: Math.max(1, result.floor - 18), nextIsChaos: true, mode: 'chaos' as const }
        : { nextNum: result.floor, nextIsChaos: false, mode: 'normal' as const };
    if (!target) return;
    const isRetry = !result.victory;

    const rarityRank: Record<string, number> = { common: 1, magic: 2, rare: 3, legendary: 4 };
    const bestBySlot = new Map<string, EquipItem>();
    for (const eq of result.itemsDropped) {
      const curEquipped = save.equipped[eq.slot];
      const bestDropped = bestBySlot.get(eq.slot);
      const eqScore = (rarityRank[eq.rarity] || 1) * 1000 + eq.level;
      const curScore = curEquipped ? (rarityRank[curEquipped.rarity] || 1) * 1000 + curEquipped.level + curEquipped.enhanceLevel * 5 : 0;
      const dropScore = bestDropped ? (rarityRank[bestDropped.rarity] || 1) * 1000 + bestDropped.level : 0;
      if (eqScore > curScore && eqScore > dropScore) {
        bestBySlot.set(eq.slot, eq);
      }
    }
    const autoPickUids = Array.from(bestBySlot.values()).map((x) => x.uid);
    if (autoPickUids.length > 0) {
      setEquippedLootUids(new Set(autoPickUids));
    }

    const timer = window.setTimeout(() => {
      if (committedRef.current) return;
      committedRef.current = true;
      const snapshot = result;
      setResult(null);
      setResultPopup(null);
      if (onAutoCampPitStop) {
        onAutoCampPitStop(snapshot, target.nextNum, target.nextIsChaos, isRetry);
      } else {
        const pickedItems = snapshot.itemsDropped.filter((i) => autoPickUids.includes(i.uid));
        onFinishRun(snapshot, pickedItems);
        onNextFloor(target.nextNum, target.nextIsChaos);
      }
    }, 950);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, result]);

  const handleTogglePause = () => {
    if (levelUpState || result) return;
    towerAudio.playSfx('UI_Button');
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handlePickLevelUp = (choice: LevelUpChoice) => {
    setLevelUpState(null);
    setSkillInfoChoice(null);
    engineRef.current?.applyLevelUpChoice(choice, blessArmed);
    setBlessArmed(false);
  };

  const commitRunAnd = (action: () => void) => {
    if (!result || committedRef.current) {
      action();
      return;
    }
    committedRef.current = true;
    const pickedItems = result.itemsDropped.filter((i) => equippedLootUids.has(i.uid));
    const snapshot = result;
    setResult(null);
    setResultPopup(null);
    onFinishRun(snapshot, pickedItems);
    action();
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
  };

  // Virtual joystick pointer handlers (floating on touch, zero clutter at rest)
  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const { ox, oy } = joyRef.current;
    const rawDx = clientX - ox;
    const rawDy = clientY - oy;
    const maxR = 42;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(rawDy, rawDx);
    const dx = dist > 1 ? Math.cos(ang) * clamped : 0;
    const dy = dist > 1 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ active: true, dx, dy, ox, oy });
    engineRef.current?.setJoystick(dx / maxR, dy / maxR);
  };

  const handleFloatingJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused || levelUpState || result) return;
    if (joyRef.current.active) return;
    e.preventDefault();
    joyRef.current = {
      active: true,
      pointerId: e.pointerId,
      ox: e.clientX,
      oy: e.clientY,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events fallback
    }
    setJoyKnob({ active: true, dx: 0, dy: 0, ox: e.clientX, oy: e.clientY });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || joyRef.current.pointerId !== e.pointerId) return;
    e.preventDefault();
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || joyRef.current.pointerId !== e.pointerId) return;
    joyRef.current = { active: false, pointerId: null, ox: 0, oy: 0 };
    setJoyKnob({ active: false, dx: 0, dy: 0, ox: 0, oy: 0 });
    engineRef.current?.setJoystick(0, 0);
  };

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)) : 100;
  const mpPct = hud ? Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100)) : 100;
  const xpPct = hud ? Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)) : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090607] select-none touch-none">
      {/* 60fps Game Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block touch-none" />

      {/* Playfield Floating Touch Joystick Pad (works anywhere above bottom HUD) */}
      <div
        data-testid="playfield-touch-pad"
        className="absolute inset-x-0 top-16 bottom-[84px] z-10 touch-none"
        onPointerDown={handleFloatingJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        onLostPointerCapture={handleJoyEnd}
      />

      {/* Floating Visual Joystick Indicator (appears only while dragging) */}
      {joyKnob.active && (
        <div
          data-testid="floating-joystick"
          className="pointer-events-none fixed z-20 w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-amber-400/60 bg-black/35 shadow-[0_0_16px_rgba(0,0,0,0.65)]"
          style={{ left: joyKnob.ox, top: joyKnob.oy }}
        >
          <div
            data-testid="floating-joystick-knob"
            className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full bg-amber-400/90 shadow-[0_0_12px_rgba(251,191,36,0.85)]"
            style={{ left: 48 + joyKnob.dx, top: 48 + joyKnob.dy }}
          />
        </div>
      )}

      {/* TOP HUD */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-2.5 sm:p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          {/* Floor & Timer */}
          <div className="pointer-events-auto tower-panel rounded px-3 py-1.5 flex items-center gap-3 text-xs">
            <div>
              <div className="font-bold text-amber-300 leading-tight">
                {lang === 'ko' ? floor.nameKo : floor.nameEn}
              </div>
              <div className="text-[11px] text-stone-400">
                Lv.{hud?.level ?? 1} · {formatTime(hud?.elapsedSec ?? 0)} / {formatTime(floor.durationSec)}
              </div>
            </div>
          </div>

          {/* Stats & Pause */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="tower-panel rounded px-2.5 py-1.5 text-xs flex items-center gap-2.5">
              <span className="text-red-300 font-bold">☠ {hud?.kills ?? 0}</span>
              <span className="text-amber-300 font-bold">🪙 {hud?.goldEarned ?? 0}</span>
              <span className="hidden sm:inline text-orange-300 font-bold">⚔ {hud?.itemsDropped.length ?? 0}</span>
            </div>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label="Pause"
              className="tower-panel rounded w-11 h-11 flex items-center justify-center text-amber-200 hover:border-amber-400 cursor-pointer"
            >
              {paused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Left-Center Circular Spinning AUTO Button */}
        <button
          type="button"
          data-testid="autoplay-toggle"
          onClick={() => {
            towerAudio.playSfx('UI_Button');
            onToggleAutoPlay();
          }}
          aria-pressed={autoPlay}
          aria-label={tr(lang, '자동 플레이 토글', 'Toggle Auto-Play')}
          className={`pointer-events-auto fixed left-2.5 top-1/2 z-30 -translate-y-1/2 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 font-mono text-[10px] font-black shadow-2xl transition cursor-pointer sm:left-4 sm:h-16 sm:w-16 ${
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

        {/* BOSS HP BAR */}
        {hud?.boss && (
          <div className="mx-auto w-full max-w-lg tower-panel-gold rounded px-3 py-2 border-red-600/80">
            <div className="flex items-center justify-between text-xs font-black text-red-200 mb-1">
              <span>☠ {lang === 'ko' ? hud.boss.nameKo : hud.boss.nameEn}</span>
              <span>
                {hud.boss.hp.toLocaleString()} / {hud.boss.maxHp.toLocaleString()}
              </span>
            </div>
            <div className="h-2.5 w-full bg-black/70 rounded overflow-hidden border border-red-900/60">
              <div
                className="h-full bg-gradient-to-r from-red-700 via-red-500 to-amber-500 transition-all duration-100"
                style={{ width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Event Banner */}
        {hud?.bannerText && (
          <div className="mx-auto px-4 py-1.5 rounded bg-black/80 border border-amber-500/80 text-amber-200 text-xs sm:text-sm font-black tracking-wide shadow-lg">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* BOTTOM GOTHIC HUD (Original BottomBar + Orbs + SkillOutLine + XP Bar) */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-20 px-1.5 sm:px-5 pb-2.5 flex flex-col gap-1.5">
        <div
          className="flex items-end justify-between gap-1 sm:gap-2 max-w-3xl mx-auto w-full px-2 sm:px-3 py-2 rounded-t-lg"
          style={{
            backgroundImage: "url('/tower-assets/ui/BottomBar.webp')",
            backgroundSize: '100% 100%',
          }}
        >
          {/* HP Orb with BallDeco */}
          <div className="relative flex flex-col items-center shrink-0">
            <img
              src="/tower-assets/ui/BallDeco.webp"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] object-contain z-20"
            />
            <div className="tower-orb w-11 h-11 sm:w-16 sm:h-16">
              <div
                className="tower-orb-fill"
                style={{
                  height: `${hpPct}%`,
                  background: 'linear-gradient(180deg, #ef4444 0%, #7f1d1d 100%)',
                }}
              />
              <div className="relative z-10 w-full h-full flex items-center justify-center text-[10px] sm:text-[11px] font-black text-white drop-shadow">
                {hud?.hp ?? 0}
              </div>
            </div>
          </div>

          {/* 6 Active Skill Slots with SkillOutLine */}
          <div className="flex items-center justify-center gap-0.5 sm:gap-2 flex-nowrap pb-0.5 sm:pb-1">
            {Array.from({ length: 6 }).map((_, idx) => {
              const sk = hud?.activeSkills[idx];
              return (
                <div
                  key={idx}
                  className="relative w-7 h-7 sm:w-12 sm:h-12 flex items-center justify-center overflow-hidden bg-black/75 shrink-0"
                  style={{
                    backgroundImage: "url('/tower-assets/ui/SkillOutLine.webp')",
                    backgroundSize: '100% 100%',
                  }}
                >
                  {sk ? (
                    <>
                      <TowerIcon kind="skill" iconKey={sk.iconKey} className="w-5 h-5 sm:w-9 sm:h-9 object-contain" />
                      <div
                        className="absolute bottom-0 left-0 right-0 bg-black/65 pointer-events-none"
                        style={{ height: `${sk.cooldownRatio * 100}%` }}
                      />
                      <span className="absolute bottom-0 right-0.5 text-[8px] sm:text-[9px] font-black text-amber-300 drop-shadow">
                        {sk.level}
                      </span>
                    </>
                  ) : (
                    <span className="text-[10px] text-stone-700">•</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dash Button + MP Orb with BallDeco */}
          <div className="flex items-end gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => engineRef.current?.triggerDash()}
              className="pointer-events-auto relative w-10 h-10 sm:w-13 sm:h-13 rounded-full tower-panel-gold flex flex-col items-center justify-center text-[9px] sm:text-[10px] font-black text-amber-200 overflow-hidden cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
              <span>DASH</span>
              {hud && hud.dashCooldownRatio > 0.02 && (
                <div
                  className="absolute inset-0 bg-black/70"
                  style={{ height: `${hud.dashCooldownRatio * 100}%` }}
                />
              )}
            </button>

            <div className="relative flex flex-col items-center shrink-0">
              <img
                src="/tower-assets/ui/BallDeco.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1.5 w-[calc(100%+12px)] h-[calc(100%+12px)] object-contain z-20"
              />
              <div className="tower-orb w-11 h-11 sm:w-16 sm:h-16">
                <div
                  className="tower-orb-fill"
                  style={{
                    height: `${mpPct}%`,
                    background: 'linear-gradient(180deg, #3b82f6 0%, #1e3a8a 100%)',
                  }}
                />
                <div className="relative z-10 w-full h-full flex items-center justify-center text-[10px] sm:text-[11px] font-black text-white drop-shadow">
                  {hud?.mp ?? 0}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* XP Progress Bar */}
        <div className="max-w-3xl mx-auto w-full h-2 rounded-full bg-black/75 border border-amber-900/60 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 transition-all duration-100"
            style={{ width: `${xpPct}%` }}
          />
        </div>
      </div>

      {/* LEVEL-UP SKILL DRAFT MODAL (Zero-scroll on Mobile + `?` Info Popup + 3s AUTO Timer) */}
      {levelUpState && (() => {
        const autoRecId = autoPlay && levelUpState.choices.length > 0
          ? computeAutoBestChoice(levelUpState.choices, hud?.activeSkills.length ?? 1).id
          : null;
        const autoSec = Math.max(1, Math.ceil(autoPickRemainMs / 1000));
        const autoPct = Math.max(0, Math.min(100, (autoPickRemainMs / AUTO_SKILL_COUNTDOWN_MS) * 100));

        return (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-2.5 sm:p-5">
          <div
            data-testid="levelup-modal"
            className="tower-panel-gold rounded w-full max-w-2xl p-3 sm:p-5"
          >
            <div
              className="text-center mb-2 sm:mb-3 py-1.5 sm:py-2 px-3 rounded"
              style={{
                backgroundImage: "url('/tower-assets/ui/LevelUpBar.webp')",
                backgroundSize: '100% 100%',
              }}
            >
              <div className="text-[11px] font-bold text-amber-300 uppercase tracking-widest drop-shadow">
                LEVEL {hud?.level}
              </div>
              <h2 className="tower-display text-lg sm:text-2xl font-black text-amber-100 drop-shadow">
                {tr(lang, '운명의 스킬 선택', 'Choose Your Blessing')}
              </h2>
            </div>

            {autoPlay && (
              <div data-testid="auto-pick-timer" className="mb-2 sm:mb-3 px-1">
                <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                  <span className="text-emerald-300 flex items-center gap-1">
                    <Bot className="w-3.5 h-3.5" />
                    {skillInfoChoice
                      ? tr(lang, 'AUTO 타이머 일시정지됨', 'AUTO timer paused')
                      : tr(lang, `AUTO ${autoSec}초 후 자동 선택 (직접 선택 가능)`, `AUTO picking in ${autoSec}s (tap to choose)`)}
                  </span>
                  <span className="text-emerald-200 tabular-nums">{(autoPickRemainMs / 1000).toFixed(1)}s</span>
                </div>
                <div className="h-1.5 rounded-full bg-black/75 border border-emerald-800/60 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${autoPct}%` }}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
              {levelUpState.choices.map((c) => {
                const isAutoRec = c.id === autoRecId;
                const activeDef = c.kind === 'active' ? getActiveSkillDef(c.id) : null;
                const passiveDef = c.kind === 'passive' ? PASSIVE_SKILLS.find((p) => p.id === c.id) : null;
                const name = activeDef
                  ? lang === 'ko'
                    ? activeDef.nameKo
                    : activeDef.nameEn
                  : passiveDef
                    ? lang === 'ko'
                      ? passiveDef.nameKo
                      : passiveDef.nameEn
                    : c.id;
                const desc = activeDef
                  ? lang === 'ko'
                    ? activeDef.descKo
                    : activeDef.descEn
                  : passiveDef
                    ? lang === 'ko'
                      ? passiveDef.descKo
                      : passiveDef.descEn
                    : '';
                const iconKey = activeDef?.iconKey || passiveDef?.iconKey || 'UI_AllDamage';
                const elColor = activeDef ? ELEMENT_LABELS[activeDef.element].color : '#fbbf24';

                return (
                  <div
                    key={c.id}
                    className={`tower-panel rounded p-2.5 sm:p-3 flex sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:gap-2.5 transition relative ${
                      isAutoRec ? 'border-emerald-400/90 ring-1 ring-emerald-500/40' : 'border-[#5a4228] hover:border-amber-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handlePickLevelUp(c)}
                      className="flex-1 flex items-center sm:flex-col sm:items-stretch gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded bg-black/65 border border-amber-700/60 flex items-center justify-center p-1.5 shrink-0">
                          <TowerIcon kind="skill" iconKey={iconKey} className="w-full h-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-black uppercase" style={{ color: elColor }}>
                              {c.isNew
                                ? tr(lang, '신규 습득', 'NEW')
                                : `Lv.${c.currentLevel} → Lv.${blessArmed ? c.currentLevel + 2 : c.nextLevel}`}
                            </span>
                            {isAutoRec && (
                              <span className="px-1 py-0.2 rounded bg-emerald-600/90 text-[9px] font-black text-white">
                                AUTO
                              </span>
                            )}
                          </div>
                          <div className="text-sm font-black text-amber-100 leading-tight truncate sm:whitespace-normal">{name}</div>
                        </div>
                      </div>
                      <p className="hidden sm:block text-xs text-stone-300 leading-relaxed">{desc}</p>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0 sm:pt-1 sm:border-t sm:border-stone-800">
                      <button
                        type="button"
                        data-testid="skill-help-btn"
                        aria-label={tr(lang, `${name} 설명 보기`, `Info for ${name}`)}
                        onClick={(e) => {
                          e.stopPropagation();
                          towerAudio.playSfx('UI_Button');
                          setSkillInfoChoice(c);
                        }}
                        className="tower-btn-ghost w-10 h-10 sm:w-8 sm:h-8 rounded flex items-center justify-center text-amber-300 hover:border-amber-400 cursor-pointer shrink-0"
                      >
                        <HelpCircle className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePickLevelUp(c)}
                        className="hidden sm:flex tower-btn-primary flex-1 py-2 rounded text-xs font-bold items-center justify-center cursor-pointer"
                      >
                        {tr(lang, '선택', 'Select')}
                      </button>
                      {levelUpState.banishes > 0 && (
                        <button
                          type="button"
                          title={tr(lang, '이번 런에서 제외 (Ban)', 'Ban this run')}
                          onClick={(e) => {
                            e.stopPropagation();
                            engineRef.current?.banishChoice(c.id);
                          }}
                          className="tower-btn-ghost w-10 h-10 sm:w-8 sm:h-8 rounded flex items-center justify-center text-xs text-red-400 cursor-pointer shrink-0"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reroll & Bless Controls */}
            <div className="mt-2.5 sm:mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={levelUpState.rerolls <= 0}
                onClick={() => {
                  setSkillInfoChoice(null);
                  engineRef.current?.rerollLevelUpChoices();
                }}
                className="tower-btn-ghost flex-1 sm:flex-initial px-3 sm:px-4 py-2.5 sm:py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                {tr(lang, `다시 뽑기 (${levelUpState.rerolls})`, `Reroll (${levelUpState.rerolls})`)}
              </button>
              <button
                type="button"
                disabled={levelUpState.blesses <= 0}
                onClick={() => setBlessArmed((b) => !b)}
                className={`tower-btn-ghost flex-1 sm:flex-initial px-3 sm:px-4 py-2.5 sm:py-2 rounded text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  blessArmed ? 'border-amber-400 bg-amber-900/40 text-amber-200' : ''
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {tr(lang, `축복 +2Lv (${levelUpState.blesses})`, `Bless +2Lv (${levelUpState.blesses})`)}
              </button>
            </div>
          </div>
        </div>
        );
      })()}
      {levelUpState && skillInfoChoice && (() => {
        const activeDef = skillInfoChoice.kind === 'active' ? getActiveSkillDef(skillInfoChoice.id) : null;
        const passiveDef = skillInfoChoice.kind === 'passive' ? PASSIVE_SKILLS.find((p) => p.id === skillInfoChoice.id) : null;
        const name = activeDef
          ? lang === 'ko'
            ? activeDef.nameKo
            : activeDef.nameEn
          : passiveDef
            ? lang === 'ko'
              ? passiveDef.nameKo
              : passiveDef.nameEn
            : skillInfoChoice.id;
        const desc = activeDef
          ? lang === 'ko'
            ? activeDef.descKo
            : activeDef.descEn
          : passiveDef
            ? lang === 'ko'
              ? passiveDef.descKo
              : passiveDef.descEn
            : '';
        const iconKey = activeDef?.iconKey || passiveDef?.iconKey || 'UI_AllDamage';
        const elInfo = activeDef ? ELEMENT_LABELS[activeDef.element] : { ko: '패시브', en: 'Passive', color: '#fbbf24' };

        return (
          <div
            data-testid="skill-info-popup"
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
            onClick={() => setSkillInfoChoice(null)}
          >
            <div
              className="tower-panel-gold rounded w-full max-w-sm p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded bg-black/70 border border-amber-700/60 flex items-center justify-center p-1.5 shrink-0">
                    <TowerIcon kind="skill" iconKey={iconKey} className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase" style={{ color: elInfo.color }}>
                      {lang === 'ko' ? elInfo.ko : elInfo.en} ·{' '}
                      {skillInfoChoice.isNew
                        ? tr(lang, '신규 습득', 'NEW')
                        : `Lv.${skillInfoChoice.currentLevel} → Lv.${blessArmed ? skillInfoChoice.currentLevel + 2 : skillInfoChoice.nextLevel}`}
                    </div>
                    <h3 className="text-base font-black text-amber-100 leading-tight">{name}</h3>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={tr(lang, '닫기', 'Close')}
                  onClick={() => setSkillInfoChoice(null)}
                  className="tower-btn-ghost w-9 h-9 rounded flex items-center justify-center text-stone-300 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 p-3 rounded bg-black/50 border border-[#32251d] text-xs text-stone-200 leading-relaxed">
                {desc}
                {activeDef && (
                  <div className="mt-2 pt-2 border-t border-stone-800 flex items-center gap-3 text-[11px] text-amber-300">
                    <span>{tr(lang, `재사용: ${activeDef.baseCooldown.toFixed(1)}초`, `CD: ${activeDef.baseCooldown.toFixed(1)}s`)}</span>
                    <span>•</span>
                    <span>{tr(lang, `기본 피해: ${activeDef.baseDamage}`, `Base Dmg: ${activeDef.baseDamage}`)}</span>
                  </div>
                )}
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => setSkillInfoChoice(null)}
                  className="tower-btn-ghost px-4 py-2.5 rounded text-xs font-bold cursor-pointer"
                >
                  {tr(lang, '닫기', 'Close')}
                </button>
                <button
                  type="button"
                  onClick={() => handlePickLevelUp(skillInfoChoice)}
                  className="tower-btn-primary flex-1 py-2.5 rounded text-xs font-bold cursor-pointer"
                >
                  {tr(lang, '이 스킬 선택', 'Select Skill')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PAUSE MODAL */}
      {paused && !levelUpState && !result && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="tower-panel-gold rounded w-full max-w-md p-5">
            <h2 className="tower-display text-xl font-black text-amber-200 text-center mb-3">
              {tr(lang, '전투 일시정지', 'Battle Paused')}
            </h2>

            <div className="p-3 rounded bg-black/45 border border-[#32251d] space-y-1.5 max-h-44 overflow-y-auto tower-scroll text-xs">
              <div className="font-bold text-amber-300 mb-1">{tr(lang, '활성 스킬 누적 피해', 'Skill Damage Breakdown')}</div>
              {hud?.activeSkills.map((sk) => (
                <div key={sk.id} className="flex justify-between">
                  <span className="text-stone-200">
                    {lang === 'ko' ? sk.nameKo : sk.nameEn} (Lv.{sk.level})
                  </span>
                  <span className="font-bold text-amber-300">{sk.totalDamage.toLocaleString()}</span>
                </div>
              ))}
            </div>

            {/* Graphics Quality / FPS Mode Toggle */}
            <div className="mt-3 p-2.5 rounded bg-black/45 border border-[#32251d]">
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-300 mb-1.5">
                <span>{tr(lang, '그래픽 화질 · 성능 최적화', 'Quality & Performance Mode')}</span>
                <span className="text-amber-300">
                  {(save.settings.quality || 'auto') === 'auto'
                    ? tr(lang, '자동 조절', 'Auto')
                    : save.settings.quality === 'high'
                      ? tr(lang, '높음', 'High')
                      : tr(lang, '절전(60FPS)', 'Saver')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'auto', ko: '자동', en: 'Auto' },
                    { id: 'high', ko: '높음', en: 'High' },
                    { id: 'low', ko: '절전', en: 'Saver' },
                  ] as const
                ).map((opt) => {
                  const active = (save.settings.quality || 'auto') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        towerAudio.playSfx('UI_Button', 40);
                        onChangeQuality(opt.id);
                        engineRef.current?.setQuality(opt.id);
                      }}
                      className={`min-h-[44px] py-2 rounded text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-black border border-amber-300'
                          : 'bg-black/60 text-stone-300 border border-[#3b2a20] hover:border-amber-700'
                      }`}
                    >
                      {tr(lang, opt.ko, opt.en)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="tower-btn-primary w-full py-3 rounded font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {tr(lang, '전투 계속하기', 'Resume Battle')}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.forceRetreat()}
                className="tower-btn-ghost w-full py-3 rounded font-bold text-sm text-red-300 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                {tr(lang, '야영지로 철수 (전리품 정산)', 'Retreat to Camp (Keep Loot)')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RESULT MODAL (Zero-scroll on Mobile + Popups) */}
      {result && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2.5 sm:p-5">
          <div className="tower-panel-gold rounded w-full max-w-lg p-3.5 sm:p-5">
            <div className="text-center">
              <div className={`text-xs font-black uppercase tracking-widest ${result.victory ? 'text-amber-400' : 'text-red-400'}`}>
                {result.victory
                  ? result.isChaos
                    ? tr(lang, `카오스 던전 Lv.${Math.max(1, result.floor - 18)} 정복 완료!`, `CHAOS LV.${Math.max(1, result.floor - 18)} CLEARED!`)
                    : result.floor >= 18
                      ? tr(lang, '바벨탑 18층 완전 정복 · 카오스 개방!', 'FLOOR 18 CONQUERED · CHAOS AWAITS!')
                      : tr(lang, '바벨탑 층 정복 완료!', 'FLOOR CLEARED!')
                  : tr(lang, '전투 불능 · 철수', 'FALLEN IN BATTLE')}
              </div>
              <h2 className="tower-display text-xl sm:text-2xl font-black text-amber-100 mt-1">
                {result.victory ? tr(lang, '승리의 전리품 정산', 'Victory Spoils') : tr(lang, '생존 기록 정산', 'Run Summary')}
              </h2>
            </div>

            {/* Key Metrics */}
            <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2 text-center text-[11px] sm:text-xs">
              <div className="p-2 sm:p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '처치', 'Kills')}</div>
                <div className="text-sm sm:text-base font-black text-red-300">{result.kills}</div>
              </div>
              <div className="p-2 sm:p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '시간', 'Time')}</div>
                <div className="text-sm sm:text-base font-black text-stone-200">{formatTime(result.durationSec)}</div>
              </div>
              <div className="p-2 sm:p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '골드', 'Gold')}</div>
                <div className="text-sm sm:text-base font-black text-amber-300">+{result.goldEarned.toLocaleString()}</div>
              </div>
              <div className="p-2 sm:p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '영혼', 'Souls')}</div>
                <div className="text-sm sm:text-base font-black text-purple-300">+{result.soulsEarned}</div>
              </div>
            </div>

            {/* Mobile Summary Popup Triggers (Zero-scroll) */}
            <div className="mt-3 flex sm:hidden gap-2">
              {result.itemsDropped.length > 0 && (
                <button
                  type="button"
                  onClick={() => setResultPopup('loot')}
                  className="tower-btn-ghost flex-1 py-2.5 rounded text-xs font-bold text-amber-200 cursor-pointer"
                >
                  {tr(lang, `전리품 확인 (${result.itemsDropped.length})`, `Loot (${result.itemsDropped.length})`)}
                </button>
              )}
              <button
                type="button"
                onClick={() => setResultPopup('dps')}
                className="tower-btn-ghost flex-1 py-2.5 rounded text-xs font-bold text-stone-200 cursor-pointer"
              >
                {tr(lang, '스킬 피해 분석', 'Damage Stats')}
              </button>
            </div>

            {/* Desktop Inline Dropped Equipment */}
            {result.itemsDropped.length > 0 && (
              <div className="hidden sm:block mt-4">
                <div className="text-xs font-bold text-amber-300 mb-2">
                  {tr(lang, `획득한 장비 (${result.itemsDropped.length})`, `Looted Equipment (${result.itemsDropped.length})`)}
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto tower-scroll pr-1">
                  {result.itemsDropped.map((eq) => {
                    const rStyle = RARITY_LABELS[eq.rarity];
                    const willEquip = equippedLootUids.has(eq.uid);
                    return (
                      <div
                        key={eq.uid}
                        className="p-2 rounded border flex items-center justify-between gap-2 text-xs"
                        style={{ borderColor: rStyle.color + '88', background: rStyle.bg }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <TowerIcon kind="equip" iconKey={eq.iconKey} className="w-7 h-7 object-contain shrink-0" />
                          <span className="font-bold truncate" style={{ color: rStyle.color }}>
                            {lang === 'ko' ? eq.nameKo : eq.nameEn}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEquippedLootUids((prev) => {
                              const next = new Set(prev);
                              if (next.has(eq.uid)) next.delete(eq.uid);
                              else next.add(eq.uid);
                              return next;
                            })
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                            willEquip ? 'bg-amber-500 text-black' : 'bg-black/60 text-stone-300 border border-stone-700'
                          }`}
                        >
                          {willEquip ? tr(lang, '즉시 장착 ✓', 'Equip ✓') : tr(lang, '가방 보관', 'Keep')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Desktop Inline Skill DPS Chart */}
            <div className="hidden sm:block mt-4 p-3 rounded bg-black/45 border border-[#32251d]">
              <div className="text-xs font-bold text-amber-300 mb-2">{tr(lang, '스킬별 누적 피해량', 'Damage Dealt by Skill')}</div>
              <div className="space-y-1.5 text-xs">
                {result.skillDps.slice(0, 5).map((s) => {
                  const maxD = Math.max(1, result.skillDps[0]?.totalDamage || 1);
                  return (
                    <div key={s.skillId}>
                      <div className="flex justify-between text-[11px]">
                        <span>{lang === 'ko' ? s.nameKo : s.nameEn}</span>
                        <span className="font-bold text-amber-200">{s.totalDamage.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 bg-stone-900 rounded overflow-hidden mt-0.5">
                        <div
                          className="h-full"
                          style={{
                            width: `${(s.totalDamage / maxD) * 100}%`,
                            backgroundColor: ELEMENT_LABELS[s.element].color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Auto-Play Pit-Stop Notice */}
            {autoPlay && (
              <div className="mt-3 px-3 py-1.5 rounded bg-emerald-950/60 border border-emerald-500/60 text-emerald-200 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  {tr(lang, 'AUTO: 야영지로 이동해 장비 강화·룬·제단 정비 후 자동 출격합니다...', 'AUTO: Visiting Camp to upgrade gear before next run...')}
                </span>
              </div>
            )}

            {/* Footer CTAs */}
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => commitRunAnd(onExitToCamp)}
                className="tower-btn-ghost flex-1 py-3 rounded font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                {tr(lang, '야영지로 복귀', 'Return to Camp')}
              </button>
              {(() => {
                const target = getNextStageTarget(result, save.chaosLevel);
                if (!target) return null;
                let label = '';
                if (target.mode === 'normal') {
                  label = autoPlay
                    ? tr(lang, `AUTO → ${target.nextNum}층 이동 중...`, `AUTO → Floor ${target.nextNum}...`)
                    : tr(lang, `${target.nextNum}층 계속 도전`, `Next Floor (${target.nextNum}F)`);
                } else if (target.mode === 'enter_chaos') {
                  label = autoPlay
                    ? tr(lang, `AUTO → 카오스 Lv.${target.nextNum} 이동 중...`, `AUTO → Chaos Lv.${target.nextNum}...`)
                    : tr(lang, `카오스 던전 도전 (Lv.${target.nextNum})`, `Enter Chaos (Lv.${target.nextNum})`);
                } else {
                  label = autoPlay
                    ? tr(lang, `AUTO → 카오스 Lv.${target.nextNum} 이동 중...`, `AUTO → Chaos Lv.${target.nextNum}...`)
                    : tr(lang, `카오스 Lv.${target.nextNum} 계속 도전`, `Next Chaos (Lv.${target.nextNum})`);
                }
                return (
                  <button
                    type="button"
                    onClick={() => commitRunAnd(() => onNextFloor(target.nextNum, target.nextIsChaos))}
                    className={`flex-1 py-3 rounded font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                      target.nextIsChaos
                        ? 'bg-gradient-to-r from-rose-600 to-purple-700 hover:from-rose-500 hover:to-purple-600 text-white border border-rose-400/50 shadow-lg shadow-rose-950/60'
                        : 'tower-btn-primary'
                    }`}
                  >
                    {label}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Mobile Result Detail Popups */}
          {resultPopup && (
            <div
              className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
              onClick={() => setResultPopup(null)}
            >
              <div
                className="tower-panel-gold rounded w-full max-w-md p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-black text-amber-200">
                    {resultPopup === 'loot'
                      ? tr(lang, `획득한 장비 (${result.itemsDropped.length})`, `Looted Equipment (${result.itemsDropped.length})`)
                      : tr(lang, '스킬별 누적 피해량', 'Damage Dealt by Skill')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setResultPopup(null)}
                    className="tower-btn-ghost w-8 h-8 rounded flex items-center justify-center text-stone-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {resultPopup === 'loot' ? (
                  <div className="space-y-1.5">
                    {result.itemsDropped.slice(0, 6).map((eq) => {
                      const rStyle = RARITY_LABELS[eq.rarity];
                      const willEquip = equippedLootUids.has(eq.uid);
                      return (
                        <div
                          key={eq.uid}
                          className="p-2 rounded border flex items-center justify-between gap-2 text-xs"
                          style={{ borderColor: rStyle.color + '88', background: rStyle.bg }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <TowerIcon kind="equip" iconKey={eq.iconKey} className="w-7 h-7 object-contain shrink-0" />
                            <span className="font-bold truncate" style={{ color: rStyle.color }}>
                              {lang === 'ko' ? eq.nameKo : eq.nameEn}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setEquippedLootUids((prev) => {
                                const next = new Set(prev);
                                if (next.has(eq.uid)) next.delete(eq.uid);
                                else next.add(eq.uid);
                                return next;
                              })
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                              willEquip ? 'bg-amber-500 text-black' : 'bg-black/60 text-stone-300 border border-stone-700'
                            }`}
                          >
                            {willEquip ? tr(lang, '즉시 장착 ✓', 'Equip ✓') : tr(lang, '가방 보관', 'Keep')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    {result.skillDps.slice(0, 6).map((s) => {
                      const maxD = Math.max(1, result.skillDps[0]?.totalDamage || 1);
                      return (
                        <div key={s.skillId}>
                          <div className="flex justify-between text-[11px]">
                            <span>{lang === 'ko' ? s.nameKo : s.nameEn}</span>
                            <span className="font-bold text-amber-200">{s.totalDamage.toLocaleString()}</span>
                          </div>
                          <div className="h-1.5 bg-stone-900 rounded overflow-hidden mt-0.5">
                            <div
                              className="h-full"
                              style={{
                                width: `${(s.totalDamage / maxD) * 100}%`,
                                backgroundColor: ELEMENT_LABELS[s.element].color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setResultPopup(null)}
                  className="tower-btn-primary w-full mt-3 py-2.5 rounded text-xs font-bold cursor-pointer"
                >
                  {tr(lang, '확인', 'OK')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
