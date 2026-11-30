import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RefreshCw, Sparkles, Ban, ShieldAlert, Zap, LogOut, ArrowRight } from 'lucide-react';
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
  onFinishRun: (summary: RunResultSummary, equippedFromLoot: EquipItem[]) => void;
  onExitToCamp: () => void;
  onNextFloor: (nextFloorNum: number) => void;
}

export const BattleScreen: React.FC<BattleScreenProps> = ({
  lang,
  floor,
  save,
  onFinishRun,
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
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<RunResultSummary | null>(null);
  const [equippedLootUids, setEquippedLootUids] = useState<Set<string>>(new Set());

  // Touch Virtual Joystick state (sync ref for rock-solid multi-touch & 0-lag response + knob visual)
  const joyRef = useRef<{
    active: boolean;
    pointerId: number | null;
    ox: number;
    oy: number;
    mode: 'fixed' | 'floating';
  }>({
    active: false,
    pointerId: null,
    ox: 0,
    oy: 0,
    mode: 'fixed',
  });
  const [joyKnob, setJoyKnob] = useState<{ active: boolean; dx: number; dy: number; mode: 'fixed' | 'floating'; ox: number; oy: number }>({
    active: false,
    dx: 0,
    dy: 0,
    mode: 'fixed',
    ox: 0,
    oy: 0,
  });

  // Reset joystick cleanly whenever modal/pause interrupts battle
  useEffect(() => {
    if (paused || levelUpState || result) {
      joyRef.current = { active: false, pointerId: null, ox: 0, oy: 0, mode: 'fixed' };
      setJoyKnob({ active: false, dx: 0, dy: 0, mode: 'fixed', ox: 0, oy: 0 });
      engineRef.current?.setJoystick(0, 0);
    }
  }, [paused, levelUpState, result]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    towerAudio.playBgm(floor.bgmKey);

    const engine = new BattleEngine(canvas, floor, save, lang, {
      onHudUpdate: (snap) => setHud(snap),
      onLevelUpChoices: (choices, rerolls, banishes, blesses) => {
        setBlessArmed(false);
        setLevelUpState({ choices, rerolls, banishes, blesses });
      },
      onRunFinished: (summary) => {
        setLevelUpState(null);
        setPaused(false);
        setResult(summary);
      },
    });
    engineRef.current = engine;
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

  const handleTogglePause = () => {
    if (levelUpState || result) return;
    towerAudio.playSfx('UI_Button');
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handlePickLevelUp = (choice: LevelUpChoice) => {
    setLevelUpState(null);
    engineRef.current?.applyLevelUpChoice(choice, blessArmed);
    setBlessArmed(false);
  };

  const commitRunAnd = (action: () => void) => {
    if (!result) {
      action();
      return;
    }
    const pickedItems = result.itemsDropped.filter((i) => equippedLootUids.has(i.uid));
    onFinishRun(result, pickedItems);
    action();
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${rem.toString().padStart(2, '0')}`;
  };

  // Virtual joystick pointer handlers (synchronous ref + multi-touch pointerId filtering)
  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const { ox, oy, mode } = joyRef.current;
    const rawDx = clientX - ox;
    const rawDy = clientY - oy;
    const maxR = 42;
    const dist = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(rawDy, rawDx);
    const dx = dist > 1 ? Math.cos(ang) * clamped : 0;
    const dy = dist > 1 ? Math.sin(ang) * clamped : 0;
    setJoyKnob({ active: true, dx, dy, mode, ox, oy });
    engineRef.current?.setJoystick(dx / maxR, dy / maxR);
  };

  const handleFixedJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused || levelUpState || result) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;
    joyRef.current = { active: true, pointerId: e.pointerId, ox, oy, mode: 'fixed' };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may omit active pointer capture
    }
    updateJoyFromPoint(e.clientX, e.clientY);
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
      mode: 'floating',
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events fallback
    }
    setJoyKnob({ active: true, dx: 0, dy: 0, mode: 'floating', ox: e.clientX, oy: e.clientY });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || joyRef.current.pointerId !== e.pointerId) return;
    e.preventDefault();
    updateJoyFromPoint(e.clientX, e.clientY);
  };

  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyRef.current.active || joyRef.current.pointerId !== e.pointerId) return;
    joyRef.current = { active: false, pointerId: null, ox: 0, oy: 0, mode: 'fixed' };
    setJoyKnob({ active: false, dx: 0, dy: 0, mode: 'fixed', ox: 0, oy: 0 });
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
        className="absolute inset-x-0 top-16 bottom-[88px] z-10 touch-none"
        onPointerDown={handleFloatingJoyStart}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyEnd}
        onPointerCancel={handleJoyEnd}
        onLostPointerCapture={handleJoyEnd}
      />

      {/* Desktop / Playfield Floating Visual Joystick Indicator (when dragging outside fixed pad) */}
      {joyKnob.active && joyKnob.mode === 'floating' && (
        <div
          className="pointer-events-none fixed z-20 w-24 h-24 -ml-12 -mt-12 rounded-full border-2 border-amber-400/55 bg-black/35"
          style={{ left: joyKnob.ox, top: joyKnob.oy }}
        >
          <div
            className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full bg-amber-400/85 shadow-[0_0_12px_rgba(251,191,36,0.85)]"
            style={{ left: 48 + joyKnob.dx, top: 48 + joyKnob.dy }}
          />
        </div>
      )}

      {/* Always-Visible Mobile Virtual Joystick (centered above bottom HUD on < md screens) */}
      {!paused && !levelUpState && !result && (
        <div
          data-testid="mobile-joystick"
          role="application"
          aria-label={tr(lang, '이동 가상 조이스틱', 'Movement Virtual Joystick')}
          onPointerDown={handleFixedJoyStart}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyEnd}
          onPointerCancel={handleJoyEnd}
          onLostPointerCapture={handleJoyEnd}
          className={`md:hidden fixed bottom-[92px] left-1/2 -translate-x-1/2 z-20 w-28 h-28 rounded-full touch-none select-none flex items-center justify-center transition-opacity ${
            joyKnob.active ? 'opacity-100 border-amber-300/90 bg-black/55' : 'opacity-85 border-amber-500/55 bg-black/40'
          } border-2 shadow-[0_0_18px_rgba(0,0,0,0.75)]`}
        >
          {/* Subtle Inner Crosshair & 4-Way Ticks */}
          <div className="pointer-events-none absolute inset-2 rounded-full border border-amber-400/25" />
          <span className="pointer-events-none absolute top-1.5 text-[9px] text-amber-300/60 font-bold">▲</span>
          <span className="pointer-events-none absolute bottom-1.5 text-[9px] text-amber-300/60 font-bold">▼</span>
          <span className="pointer-events-none absolute left-2 text-[9px] text-amber-300/60 font-bold">◀</span>
          <span className="pointer-events-none absolute right-2 text-[9px] text-amber-300/60 font-bold">▶</span>

          {/* Movable Thumb Stick */}
          <div
            data-testid="mobile-joystick-knob"
            className="pointer-events-none w-12 h-12 rounded-full border-2 border-amber-200/90 bg-gradient-to-b from-amber-400 to-amber-600 shadow-[0_0_14px_rgba(251,191,36,0.85)]"
            style={{
              transform: `translate3d(${joyKnob.dx}px, ${joyKnob.dy}px, 0)`,
            }}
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

      {/* LEVEL-UP SKILL DRAFT MODAL */}
      {levelUpState && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-3 sm:p-5">
          <div className="tower-panel-gold rounded w-full max-w-2xl p-4 sm:p-5 max-h-[92dvh] overflow-y-auto tower-scroll">
            <div
              className="text-center mb-4 py-2 px-4 rounded"
              style={{
                backgroundImage: "url('/tower-assets/ui/LevelUpBar.webp')",
                backgroundSize: '100% 100%',
              }}
            >
              <div className="text-xs font-bold text-amber-300 uppercase tracking-widest drop-shadow">
                LEVEL {hud?.level}
              </div>
              <h2 className="tower-display text-xl sm:text-2xl font-black text-amber-100 drop-shadow">
                {tr(lang, '운명의 스킬 선택', 'Choose Your Blessing')}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {levelUpState.choices.map((c) => {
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
                    className="tower-panel rounded p-3 flex flex-col justify-between gap-2.5 border-[#5a4228] hover:border-amber-400 transition"
                  >
                    <button
                      type="button"
                      onClick={() => handlePickLevelUp(c)}
                      className="text-left flex flex-col gap-2 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-12 h-12 rounded bg-black/65 border border-amber-700/60 flex items-center justify-center p-1.5 shrink-0">
                          <TowerIcon kind="skill" iconKey={iconKey} className="w-full h-full object-contain" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase" style={{ color: elColor }}>
                            {c.isNew
                              ? tr(lang, '신규 습득', 'NEW')
                              : `Lv.${c.currentLevel} → Lv.${blessArmed ? c.currentLevel + 2 : c.nextLevel}`}
                          </div>
                          <div className="text-sm font-black text-amber-100 leading-tight">{name}</div>
                        </div>
                      </div>
                      <p className="text-xs text-stone-300 leading-relaxed">{desc}</p>
                    </button>

                    <div className="flex items-center gap-1.5 pt-1 border-t border-stone-800">
                      <button
                        type="button"
                        onClick={() => handlePickLevelUp(c)}
                        className="tower-btn-primary flex-1 py-2 rounded text-xs font-bold cursor-pointer"
                      >
                        {tr(lang, '선택', 'Select')}
                      </button>
                      {levelUpState.banishes > 0 && (
                        <button
                          type="button"
                          title={tr(lang, '이번 런에서 제외 (Ban)', 'Ban this run')}
                          onClick={() => engineRef.current?.banishChoice(c.id)}
                          className="tower-btn-ghost px-2.5 py-2 rounded text-xs text-red-400 cursor-pointer"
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
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={levelUpState.rerolls <= 0}
                onClick={() => engineRef.current?.rerollLevelUpChoices()}
                className="tower-btn-ghost px-4 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                {tr(lang, `다시 뽑기 (${levelUpState.rerolls})`, `Reroll (${levelUpState.rerolls})`)}
              </button>
              <button
                type="button"
                disabled={levelUpState.blesses <= 0}
                onClick={() => setBlessArmed((b) => !b)}
                className={`tower-btn-ghost px-4 py-2 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  blessArmed ? 'border-amber-400 bg-amber-900/40 text-amber-200' : ''
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                {tr(lang, `축복 +2Lv (${levelUpState.blesses})`, `Bless +2Lv (${levelUpState.blesses})`)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {paused && !levelUpState && !result && (
        <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
          <div className="tower-panel-gold rounded w-full max-w-md p-5">
            <h2 className="tower-display text-xl font-black text-amber-200 text-center mb-3">
              {tr(lang, '전투 일시정지', 'Battle Paused')}
            </h2>

            <div className="p-3 rounded bg-black/45 border border-[#32251d] space-y-1.5 max-h-52 overflow-y-auto tower-scroll text-xs">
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

      {/* VICTORY / DEFEAT RESULT MODAL */}
      {result && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5">
          <div className="tower-panel-gold rounded w-full max-w-lg p-4 sm:p-5 max-h-[92dvh] overflow-y-auto tower-scroll">
            <div className="text-center">
              <div className={`text-xs font-black uppercase tracking-widest ${result.victory ? 'text-amber-400' : 'text-red-400'}`}>
                {result.victory ? tr(lang, '바벨탑 층 정복 완료!', 'FLOOR CLEARED!') : tr(lang, '전투 불능 · 철수', 'FALLEN IN BATTLE')}
              </div>
              <h2 className="tower-display text-2xl font-black text-amber-100 mt-1">
                {result.victory ? tr(lang, '승리의 전리품 정산', 'Victory Spoils') : tr(lang, '생존 기록 정산', 'Run Summary')}
              </h2>
            </div>

            {/* Key Metrics */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div className="p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '처치 수', 'Kills')}</div>
                <div className="text-base font-black text-red-300">{result.kills}</div>
              </div>
              <div className="p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '생존 시간', 'Time')}</div>
                <div className="text-base font-black text-stone-200">{formatTime(result.durationSec)}</div>
              </div>
              <div className="p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '획득 골드', 'Gold')}</div>
                <div className="text-base font-black text-amber-300">+{result.goldEarned.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded bg-black/50 border border-[#32251d]">
                <div className="text-stone-400">{tr(lang, '망자의 영혼', 'Souls')}</div>
                <div className="text-base font-black text-purple-300">+{result.soulsEarned}</div>
              </div>
            </div>

            {/* Dropped Equipment */}
            {result.itemsDropped.length > 0 && (
              <div className="mt-4">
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

            {/* Skill DPS Chart */}
            <div className="mt-4 p-3 rounded bg-black/45 border border-[#32251d]">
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

            {/* Footer CTAs */}
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => commitRunAnd(onExitToCamp)}
                className="tower-btn-ghost flex-1 py-3 rounded font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4" />
                {tr(lang, '야영지로 복귀', 'Return to Camp')}
              </button>
              {result.victory && !result.isChaos && result.floor < 18 && (
                <button
                  type="button"
                  onClick={() => commitRunAnd(() => onNextFloor(result.floor + 1))}
                  className="tower-btn-primary flex-1 py-3 rounded font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {tr(lang, `${result.floor + 1}층 계속 도전`, `Next Floor (${result.floor + 1}F)`)}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
