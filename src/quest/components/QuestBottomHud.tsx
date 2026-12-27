import React, { useEffect, useRef, useState } from 'react';
import { Coins, Plus } from 'lucide-react';
import { QUEST_ACTIVE_SKILLS } from '../rpgData';
import type { QuestLang } from '../types';
import {
  getActiveDiaShapeshiftForm,
  getDefaultDiaShapeshiftForm,
  getDiaRpgState,
  openDiaSkillTreeWindow,
  subscribeDiaRpg,
  type DiaRuntimeUiState,
} from '../../dia/diaRpgState';
import { castDiaSkillBarSlot } from '../../dia/diaArenaSkillsBridge';
import { findSkillInClass, getActiveDiaMovementSkill } from '../../dia/diaSkillsData';
import { getDiaSkillIconUrl } from '../../dia/diaSkillSpriteMap';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';
import { isDiaRuntimeActive } from '../../dia/diaViewMode';

interface QuestBottomHudProps {
  lang: QuestLang;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  xp: number;
  xpToNext: number;
  level: number;
  gold: number;
  hpPotions: number;
  mpPotions: number;
  dashCooldownPct: number;
  activeSkills: Record<string, number>;
  skillCooldowns: Record<string, number>;
  onUseHpPotion: () => void;
  onUseMpPotion: () => void;
  onTriggerDash: () => void;
  onCastSkill: (skillId: string) => void;
}

const SKILL_SLOT_INDICES = [0, 1, 2, 3] as const;
const EXP_SEGMENTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const QuestBottomHud: React.FC<QuestBottomHudProps> = React.memo(({
  lang,
  hp,
  maxHp,
  mp,
  maxMp,
  xp,
  xpToNext,
  level,
  gold,
  hpPotions,
  mpPotions,
  dashCooldownPct,
  activeSkills,
  skillCooldowns,
  onUseHpPotion,
  onUseMpPotion,
  onTriggerDash,
  onCastSkill,
}) => {
  const isKo = lang === 'ko';
  const isDiaMode = isDiaRuntimeActive();
  const [diaState, setDiaState] = useState<DiaRuntimeUiState | null>(() =>
    isDiaMode ? getDiaRpgState() : null,
  );

  const LONG_PRESS_MS = 380;
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const [pressingSlotIdx, setPressingSlotIdx] = useState<number | null>(null);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setPressingSlotIdx(null);
  };

  const handleDiaSlotPointerDown = (idx: 0 | 1 | 2 | 3) => {
    clearLongPress();
    longPressFiredRef.current = false;
    setPressingSlotIdx(idx);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressFiredRef.current = true;
      setPressingSlotIdx(null);
      openDiaSkillTreeWindow(idx);
    }, LONG_PRESS_MS);
  };

  const handleDiaSlotPointerUp = (idx: 0 | 1 | 2 | 3, canCast: boolean) => {
    const firedLongPress = longPressFiredRef.current;
    clearLongPress();
    if (!firedLongPress && canCast) {
      castDiaSkillBarSlot(idx);
    }
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isDiaMode) return;
    setDiaState(getDiaRpgState());
    return subscribeDiaRpg((next) => setDiaState(next));
  }, [isDiaMode]);

  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (mp / Math.max(1, maxMp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNext)) * 100));
  const now = Date.now();

  const learnedSkills = QUEST_ACTIVE_SKILLS.filter((sk) => (activeSkills[sk.id] || 0) > 0).slice(0, 4);
  const dashMoveSkill =
    isDiaMode && diaState
      ? getActiveDiaMovementSkill(diaState.profile, diaState.derived)
      : null;

  return (
    <div
      data-testid="quest-bottom-hud"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-1.5 pb-[max(6px,env(safe-area-inset-bottom))] font-mono min-[390px]:px-2 sm:px-3 sm:pb-2.5"
    >
      <div className="pointer-events-auto flex w-full max-w-[470px] items-end justify-center gap-1.5 min-[390px]:gap-2 sm:gap-2.5">
        {/* Left Diablo-Style Clickable Blood-Red Glass HP Orb (Tap or Q to Drink HP Potion) */}
        <button
          type="button"
          data-testid="hud-hp-potion-btn"
          onClick={onUseHpPotion}
          aria-disabled={hpPotions <= 0 || undefined}
          title={
            isKo
              ? `생명력 물약 사용 (Q) · 보유 ${hpPotions}개 · HP ${Math.round(hp)}/${Math.round(maxHp)}`
              : `Use HP Potion (Q) · ${hpPotions} left · HP ${Math.round(hp)}/${Math.round(maxHp)}`
          }
          aria-label={
            isKo
              ? `생명력 물약 사용 (Q), 보유 ${hpPotions}개, 현재 체력 ${Math.round(hp)}/${Math.round(maxHp)}`
              : `Use HP Potion (Q), ${hpPotions} remaining, HP ${Math.round(hp)}/${Math.round(maxHp)}`
          }
          className="group relative flex shrink-0 cursor-pointer flex-col items-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35] motion-reduce:transition-none"
        >
          {/* HP Potion Count Badge Floating Above HP Orb */}
          <span
            data-testid="hud-hp-potion-count"
            className={`relative z-20 -mb-1.5 inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums shadow-md ring-1 ring-black/75 ${
              hpPotions > 0
                ? 'border-rose-300/90 bg-[#2a080e]/95 text-rose-100'
                : 'border-stone-500/75 bg-[#1c1917]/95 text-stone-400'
            }`}
          >
            <img
              src={getDiaUiVfxUrl('icon_hp_elixir')}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="h-3.5 w-3.5 shrink-0 object-contain"
            />
            <span>{hpPotions}</span>
            <span className="hidden text-[9px] text-rose-300/85 sm:inline">(Q)</span>
          </span>

          <div
            data-testid="hud-hp-orb"
            aria-hidden="true"
            className="relative flex h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-amber-400/85 bg-[#120406] shadow-[0_6px_18px_rgba(0,0,0,0.85),0_0_12px_rgba(220,38,38,0.35)] transition group-hover:border-rose-200 sm:h-[74px] sm:w-[74px]"
          >
            {/* Inner Recessed Glass Sphere */}
            <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#2d0a10_0%,#140407_65%,#070102_100%)]">
              {/* 3D Liquid Fill */}
              <div
                className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
                style={{
                  height: `${hpPct}%`,
                  background:
                    hpPct <= 30
                      ? 'radial-gradient(circle at 32% 28%, #fda4af 0%, #e11d48 42%, #881337 82%, #3b0712 100%)'
                      : 'radial-gradient(circle at 32% 28%, #ff7b89 0%, #dc2626 42%, #7f1d1d 82%, #38060a 100%)',
                }}
              >
                {/* Luminous Liquid Meniscus Surface */}
                {hpPct > 3 && hpPct < 99 && (
                  <div className="h-[3px] w-full bg-gradient-to-r from-rose-300/20 via-rose-100/95 to-rose-300/20 shadow-[0_0_6px_rgba(254,205,211,0.9)]" />
                )}
              </div>

              {/* 3D Spherical Depth Shadow */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  boxShadow:
                    'inset 0 4px 10px rgba(255,255,255,0.22), inset 0 -10px 16px rgba(0,0,0,0.82), inset -6px -4px 12px rgba(0,0,0,0.55)',
                }}
              />

              {/* Top-Left Curved Specular Glass Highlight */}
              <div
                className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 68%, rgba(255,255,255,0) 100%)',
                }}
              />
              <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/45 blur-[0.5px]" />
              <div className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[10%] rounded-full bg-rose-300/25 blur-[2px]" />

              {/* Crisp Value Overlay */}
              <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                <span className="text-[10px] font-black tracking-wider text-rose-100/95">HP</span>
                <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                  {Math.round(hp)}
                </span>
              </div>
            </div>
          </div>
        </button>

        {/* Center Single-Row Diablo Action Bar (4 Active Skills + 1 Dash = 5 Slots in 1 Row) + 10-Segment EXP Bar */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
          {isDiaMode && diaState && (() => {
            const defaultForm = getDefaultDiaShapeshiftForm(diaState.profile);
            if (defaultForm === 'human') return null;
            const activeForm = getActiveDiaShapeshiftForm(diaState.profile);
            const isHumanTemp = activeForm === 'human';
            const label =
              activeForm === 'werewolf'
                ? isKo ? '늑대인간 변신 중' : 'WEREWOLF FORM'
                : activeForm === 'werebear'
                  ? isKo ? '곰인간 변신 중' : 'WEREBEAR FORM'
                  : isKo
                    ? `인간 복귀 (${diaState.shapeshiftRevertSkillKo || '마법 시전'})`
                    : `HUMAN FORM (${diaState.shapeshiftRevertSkillEn || 'Casting'})`;
            return (
              <div
                data-testid="hud-shapeshift-badge"
                className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-[10px] font-black tracking-wide shadow-md ${
                  isHumanTemp
                    ? 'border-sky-300/80 bg-[#0c1a2e]/95 text-sky-100'
                    : 'border-amber-400/85 bg-[#241409]/95 text-amber-200'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isHumanTemp ? 'bg-sky-300' : 'bg-amber-400 animate-pulse'
                  }`}
                />
                <span>{label}</span>
              </div>
            );
          })()}
          <div
            data-testid="hud-skill-row"
            role="group"
            aria-label={isKo ? '액티브 스킬 및 회피 질주' : 'Active skills and dash'}
            className="grid w-full max-w-[292px] grid-cols-5 items-center gap-0.5 border border-amber-500/55 bg-[#15110d]/95 p-0.5 shadow-[0_6px_16px_rgba(0,0,0,0.8)] sm:gap-1.5 sm:p-1.5"
          >
            {/* 4 Active Skill Slots */}
            {SKILL_SLOT_INDICES.map((idx) => {
              if (isDiaMode && diaState) {
                const regSkillId = diaState.profile.skillBar?.[idx] || null;
                const diaSkill =
                  regSkillId && diaState.profile.classId
                    ? findSkillInClass(diaState.profile.classId, regSkillId)
                    : null;
                const hardRank = regSkillId ? diaState.profile.skills[regSkillId] || 0 : 0;
                const effRank =
                  hardRank > 0 ? hardRank + (diaState.derived.allSkills || 0) : 0;

                const slotIdx = idx as 0 | 1 | 2 | 3;
                const isPressing = pressingSlotIdx === idx;
                if (!diaSkill || hardRank <= 0) {
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={`hud-skill-slot-${idx}`}
                      onPointerDown={() => handleDiaSlotPointerDown(slotIdx)}
                      onPointerUp={() => handleDiaSlotPointerUp(slotIdx, false)}
                      onPointerLeave={clearLongPress}
                      onPointerCancel={clearLongPress}
                      onContextMenu={(e) => e.preventDefault()}
                      title={
                        isKo
                          ? `${idx + 1}번 스킬창 · 길게 눌러 스킬트리창에서 스킬 등록`
                          : `Skill Slot ${idx + 1} · Hold to open Skill Tree & assign`
                      }
                      aria-label={
                        isKo
                          ? `${idx + 1}번 스킬창 비어 있음, 길게 눌러 스킬트리창 열기`
                          : `Empty skill slot ${idx + 1}, hold to open Skill Tree`
                      }
                      className={`relative flex h-11 w-full min-w-[44px] select-none items-center justify-center border border-stone-600/85 bg-[#0d0a08] text-stone-400 transition hover:border-amber-400 hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:h-12 ${isPressing ? 'scale-95 ring-2 ring-amber-300' : ''}`}
                    >
                      <span className="absolute top-0 left-0 bg-black/75 px-1 py-0.5 text-[9px] font-black leading-none text-stone-400 tabular-nums">
                        {idx + 1}
                      </span>
                      <Plus className="h-4 w-4 opacity-70" aria-hidden="true" />
                    </button>
                  );
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`hud-skill-slot-${idx}`}
                    onPointerDown={() => handleDiaSlotPointerDown(slotIdx)}
                    onPointerUp={() => handleDiaSlotPointerUp(slotIdx, true)}
                    onPointerLeave={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onContextMenu={(e) => e.preventDefault()}
                    title={
                      isKo
                        ? `${idx + 1}번 스킬: ${diaSkill.nameKo} (Lv.${effRank}) · 짧게 클릭: 사용 / 길게 누르기: 스킬 등록·변경`
                        : `Slot ${idx + 1}: ${diaSkill.nameEn} (Lv.${effRank}) · Tap: Cast / Hold: Assign or change`
                    }
                    aria-label={
                      isKo
                        ? `${idx + 1}번 스킬 ${diaSkill.nameKo} 레벨 ${effRank}, 짧게 클릭하여 사용하거나 길게 눌러 변경`
                        : `Slot ${idx + 1} ${diaSkill.nameEn} Level ${effRank}, tap to cast or hold to change`
                    }
                    className={`relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden border border-amber-400/80 bg-[#1c1510] transition hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:h-12 ${isPressing ? 'scale-95 ring-2 ring-amber-300' : ''}`}
                  >
                    <img
                      src={getDiaSkillIconUrl(diaSkill.id)}
                      decoding="async"
                      alt={isKo ? diaSkill.nameKo : diaSkill.nameEn}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute right-0 bottom-0 bg-black/85 px-1 py-0.5 text-[9px] font-black leading-none text-amber-200 tabular-nums">
                      {effRank}
                    </span>
                    <span className="absolute top-0 left-0 bg-black/75 px-1 py-0.5 text-[9px] font-black leading-none text-stone-200 tabular-nums">
                      {idx + 1}
                    </span>
                  </button>
                );
              }

              const sk = learnedSkills[idx];
              if (!sk) {
                return (
                  <div
                    key={idx}
                    aria-hidden="true"
                    className="flex h-11 w-full min-w-[44px] items-center justify-center border border-stone-700/80 bg-[#0d0a08] text-[10px] font-bold text-stone-600 sm:h-12"
                  >
                    {idx + 1}
                  </div>
                );
              }
              const readyAt = skillCooldowns[sk.id] || 0;
              const onCd = readyAt > now;
              const cdSec = onCd ? Math.ceil((readyAt - now) / 1000) : 0;
              return (
                <button
                  key={sk.id}
                  type="button"
                  data-testid={`hud-skill-slot-${idx}`}
                  onClick={() => onCastSkill(sk.id)}
                  aria-disabled={onCd || undefined}
                  aria-label={
                    isKo
                      ? `${idx + 1}번 스킬 ${sk.nameKo} 레벨 ${activeSkills[sk.id]}, MP ${sk.mpCost}${onCd ? `, 재사용 대기 ${cdSec}초` : ''}`
                      : `Skill ${idx + 1} ${sk.nameEn} Level ${activeSkills[sk.id]}, MP ${sk.mpCost}${onCd ? `, cooldown ${cdSec}s` : ''}`
                  }
                  title={`${isKo ? sk.nameKo : sk.nameEn} (MP ${sk.mpCost})`}
                  className="relative flex h-11 w-full min-w-[44px] items-center justify-center overflow-hidden border border-amber-400/75 bg-[#1c1510] hover:border-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 sm:h-12"
                >
                  <img
                    src={sk.iconUrl}
                    decoding="async"
                    alt={isKo ? sk.nameKo : sk.nameEn}
                    className={`h-full w-full object-cover transition-opacity motion-reduce:transition-none ${onCd ? 'opacity-45 grayscale-[35%]' : ''}`}
                  />
                  <span className="absolute right-0 bottom-0 bg-black/85 px-1 py-0.5 text-[9px] font-black leading-none text-amber-200 tabular-nums">
                    {activeSkills[sk.id]}
                  </span>
                  <span className="absolute top-0 left-0 bg-black/75 px-1 py-0.5 text-[9px] font-black leading-none text-stone-200 tabular-nums">
                    {idx + 1}
                  </span>
                  {onCd && (
                    <div
                      data-testid={`hud-skill-cd-${idx}`}
                      className="absolute inset-0 flex items-center justify-center bg-black/70 text-[11px] font-black text-amber-300 tabular-nums"
                    >
                      {cdSec}s
                    </div>
                  )}
                </button>
              );
            })}

            {/* Slot 5: Dash or Learned D2 Movement Skill (Space / Shift) */}
            {dashMoveSkill ? (
              <button
                type="button"
                data-testid="hud-dash-btn"
                data-dash-skill-id={dashMoveSkill.skill.id}
                onClick={onTriggerDash}
                aria-disabled={dashCooldownPct > 0.05 || undefined}
                title={
                  isKo
                    ? `${dashMoveSkill.skill.nameKo} (Lv.${dashMoveSkill.effRank} · Space / Shift)`
                    : `${dashMoveSkill.skill.nameEn} (Lv.${dashMoveSkill.effRank} · Space / Shift)`
                }
                aria-label={
                  isKo
                    ? `${dashMoveSkill.skill.nameKo} 레벨 ${dashMoveSkill.effRank} (Space / Shift)`
                    : `${dashMoveSkill.skill.nameEn} Level ${dashMoveSkill.effRank} (Space / Shift)`
                }
                className="relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden border border-cyan-400/85 bg-[#101820] hover:border-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:h-12"
              >
                <img
                  src={getDiaSkillIconUrl(dashMoveSkill.skill.id)}
                  decoding="async"
                  alt={isKo ? dashMoveSkill.skill.nameKo : dashMoveSkill.skill.nameEn}
                  className={`h-full w-full object-cover transition-opacity motion-reduce:transition-none ${dashCooldownPct > 0.05 ? 'opacity-50 grayscale-[35%]' : ''}`}
                />
                <span className="absolute top-0 left-0 bg-black/80 px-1 py-0.5 text-[8px] font-black leading-none text-cyan-200">
                  SP
                </span>
                <span className="absolute top-0 right-0 bg-black/85 px-1 py-0.5 text-[9px] font-black leading-none text-amber-200 tabular-nums">
                  {dashMoveSkill.effRank}
                </span>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-black/85 px-0.5 py-0.5 text-center text-[8px] font-black leading-tight text-cyan-100">
                  {isKo ? dashMoveSkill.skill.nameKo : dashMoveSkill.skill.nameEn}
                </span>
                {dashCooldownPct > 0.05 && (
                  <>
                    <div
                      data-testid="hud-dash-cd"
                      className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                      style={{ height: `${Math.round(dashCooldownPct * 100)}%` }}
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-black text-cyan-100 tabular-nums drop-shadow">
                      {Math.round(dashCooldownPct * 100)}%
                    </span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                data-testid="hud-dash-btn"
                onClick={onTriggerDash}
                aria-disabled={dashCooldownPct > 0.05 || undefined}
                title={isKo ? '회피 질주 (Space / Shift)' : 'Dash (Space / Shift)'}
                aria-label={isKo ? '회피 질주 (Space / Shift)' : 'Dash (Space / Shift)'}
                className="relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden border border-emerald-400/80 bg-[#101816] hover:border-emerald-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:h-12"
              >
                <img
                  src={getDiaUiVfxUrl('icon_dash_evade')}
                  decoding="async"
                  alt=""
                  aria-hidden="true"
                  className={`h-full w-full object-cover transition-opacity motion-reduce:transition-none ${dashCooldownPct > 0.05 ? 'opacity-45 grayscale-[35%]' : ''}`}
                />
                <span className="pointer-events-none absolute top-0 left-0 hidden bg-black/80 px-1 py-0.5 text-[8px] font-black leading-none text-emerald-200 sm:inline">
                  SP
                </span>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/82 py-0.5 text-center text-[8px] font-black tracking-tight leading-none text-emerald-200">
                  DASH
                </span>
                {dashCooldownPct > 0.05 && (
                  <>
                    <div
                      data-testid="hud-dash-cd"
                      className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/70"
                      style={{ height: `${Math.round(dashCooldownPct * 100)}%` }}
                    />
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-black text-emerald-100 tabular-nums drop-shadow">
                      {Math.round(dashCooldownPct * 100)}%
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Diablo 2 / PoE 2 Style 10-Segment Ornate EXP Bar + Gold */}
          <div className="flex w-full max-w-[292px] items-center gap-1.5 border border-amber-500/45 bg-[#120e0b]/95 px-2 py-0.5 text-[10px] shadow-md">
            <span className="shrink-0 font-black text-amber-300 tabular-nums">Lv.{level}</span>
            <div
              data-testid="hud-exp-bar"
              role="progressbar"
              aria-label={isKo ? `경험치 ${Math.round(xpPct)}%` : `Experience ${Math.round(xpPct)}%`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(xpPct)}
              className="relative h-2 min-w-[56px] flex-1 overflow-hidden border border-amber-700/70 bg-[#080605]"
            >
              <div
                className="h-full bg-gradient-to-r from-amber-700 via-amber-400 to-yellow-200 shadow-[0_0_8px_rgba(251,191,36,0.6)] transition-[width] duration-150 motion-reduce:transition-none"
                style={{ width: `${xpPct}%` }}
              />
              {/* 10-Segment Tick Dividers */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
                {EXP_SEGMENTS.map((idx) => (
                  <div
                    key={idx}
                    className={idx < 9 ? 'border-r border-black/60' : ''}
                  />
                ))}
              </div>
            </div>
            <span
              data-testid="hud-gold-value"
              className="inline-flex shrink-0 items-center gap-0.5 font-extrabold text-amber-200 tabular-nums"
            >
              <Coins className="h-3 w-3 text-amber-400" aria-hidden="true" />
              {gold.toLocaleString()}G
            </span>
          </div>
        </div>

        {/* Right Diablo-Style Clickable Sapphire-Blue Glass MP Orb (Tap or E to Drink MP Potion) */}
        <button
          type="button"
          data-testid="hud-mp-potion-btn"
          onClick={onUseMpPotion}
          aria-disabled={mpPotions <= 0 || undefined}
          title={
            isKo
              ? `마나 물약 사용 (E) · 보유 ${mpPotions}개 · MP ${Math.round(mp)}/${Math.round(maxMp)}`
              : `Use MP Potion (E) · ${mpPotions} left · MP ${Math.round(mp)}/${Math.round(maxMp)}`
          }
          aria-label={
            isKo
              ? `마나 물약 사용 (E), 보유 ${mpPotions}개, 현재 마나 ${Math.round(mp)}/${Math.round(maxMp)}`
              : `Use MP Potion (E), ${mpPotions} remaining, MP ${Math.round(mp)}/${Math.round(maxMp)}`
          }
          className="group relative flex shrink-0 cursor-pointer flex-col items-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38bdf8] motion-reduce:transition-none"
        >
          {/* MP Potion Count Badge Floating Above MP Orb */}
          <span
            data-testid="hud-mp-potion-count"
            className={`relative z-20 -mb-1.5 inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums shadow-md ring-1 ring-black/75 ${
              mpPotions > 0
                ? 'border-sky-300/90 bg-[#07162e]/95 text-sky-100'
                : 'border-stone-500/75 bg-[#1c1917]/95 text-stone-400'
            }`}
          >
            <img
              src={getDiaUiVfxUrl('icon_mp_elixir')}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="h-3.5 w-3.5 shrink-0 object-contain"
            />
            <span>{mpPotions}</span>
            <span className="hidden text-[9px] text-sky-300/85 sm:inline">(E)</span>
          </span>

          <div
            data-testid="hud-mp-orb"
            aria-hidden="true"
            className="relative flex h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-amber-400/85 bg-[#040a18] shadow-[0_6px_18px_rgba(0,0,0,0.85),0_0_12px_rgba(37,99,235,0.35)] transition group-hover:border-sky-200 sm:h-[74px] sm:w-[74px]"
          >
            {/* Inner Recessed Glass Sphere */}
            <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#0c1f44_0%,#050d20_65%,#02050d_100%)]">
              {/* 3D Liquid Fill */}
              <div
                className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
                style={{
                  height: `${mpPct}%`,
                  background:
                    'radial-gradient(circle at 32% 28%, #7dd3fc 0%, #2563eb 42%, #1e3a8a 82%, #091335 100%)',
                }}
              >
                {/* Luminous Liquid Meniscus Surface */}
                {mpPct > 3 && mpPct < 99 && (
                  <div className="h-[3px] w-full bg-gradient-to-r from-sky-300/20 via-sky-100/95 to-sky-300/20 shadow-[0_0_6px_rgba(186,230,253,0.9)]" />
                )}
              </div>

              {/* 3D Spherical Depth Shadow */}
              <div
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  boxShadow:
                    'inset 0 4px 10px rgba(255,255,255,0.22), inset 0 -10px 16px rgba(0,0,0,0.82), inset -6px -4px 12px rgba(0,0,0,0.55)',
                }}
              />

              {/* Top-Left Curved Specular Glass Highlight */}
              <div
                className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255,255,255,0.62) 0%, rgba(255,255,255,0.12) 68%, rgba(255,255,255,0) 100%)',
                }}
              />
              <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/45 blur-[0.5px]" />
              <div className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[10%] rounded-full bg-sky-300/25 blur-[2px]" />

              {/* Crisp Value Overlay */}
              <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                <span className="text-[10px] font-black tracking-wider text-sky-100/95">MP</span>
                <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                  {Math.round(mp)}
                </span>
              </div>
            </div>
          </div>
        </button>
      </div>
    </div>
  );
});
