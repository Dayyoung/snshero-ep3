import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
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

interface DiaSlotCooldownState {
  startedAt: number;
  durationMs: number;
  castFlashUntil: number;
  readyFlashUntil: number;
  wasOnCd: boolean;
}

interface LevelUpBannerState {
  from: number;
  to: number;
  key: number;
}

const SKILL_SLOT_INDICES = [0, 1, 2, 3] as const;
const EXP_SEGMENTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const POTION_FLASH_MS = 480;
const CAST_RIPPLE_MS = 320;
const READY_GLEAM_MS = 380;
const LEVEL_UP_BANNER_MS = 2000;

const ORB_BUBBLES = [
  { left: '24%', bottom: '10%', size: 3.5, delay: '0s', duration: '2.5s' },
  { left: '53%', bottom: '6%', size: 4.5, delay: '0.85s', duration: '3.1s' },
  { left: '74%', bottom: '13%', size: 3, delay: '1.65s', duration: '2.3s' },
] as const;

export const QuestBottomHud: React.FC<QuestBottomHudProps> = React.memo(({
  lang,
  hp,
  maxHp,
  mp,
  maxMp,
  xp,
  xpToNext,
  level,
  gold: _gold,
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

  // Potion consumption flash + micro-pop state (only on decrement, never on mount)
  const prevHpPotionsRef = useRef<number>(hpPotions);
  const prevMpPotionsRef = useRef<number>(mpPotions);
  const hpFlashTimerRef = useRef<number | null>(null);
  const mpFlashTimerRef = useRef<number | null>(null);
  const [hpFlashSeq, setHpFlashSeq] = useState(0);
  const [hpFlashActive, setHpFlashActive] = useState(false);
  const [mpFlashSeq, setMpFlashSeq] = useState(0);
  const [mpFlashActive, setMpFlashActive] = useState(false);

  // Golden Level-Up Pillar Celebration Banner (only when level > prevLevel && prevLevel > 0)
  const prevLevelRef = useRef<number>(level);
  const levelUpTimerRef = useRef<number | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<LevelUpBannerState | null>(null);

  // Per-slot Dia cooldown sweep + cast ripple + ready gleam (zero idle RAF cost!)
  const diaSlotCdRef = useRef<Record<number, DiaSlotCooldownState>>({});
  const rafIdRef = useRef<number | null>(null);
  const [rafNow, setRafNow] = useState<number>(() =>
    typeof performance !== 'undefined' ? performance.now() : 0,
  );

  // Non-Dia skill max cooldown duration memory (for smooth radial sweep)
  const legacySkillMaxCdRef = useRef<Record<string, number>>({});

  // Dash ready gleam detection
  const prevDashOnCdRef = useRef<boolean>(dashCooldownPct > 0.05);
  const dashGleamTimerRef = useRef<number | null>(null);
  const [dashGleamSeq, setDashGleamSeq] = useState(0);
  const [dashGleamActive, setDashGleamActive] = useState(false);

  const startCooldownRaf = useCallback(() => {
    if (rafIdRef.current !== null || typeof window === 'undefined') return;
    const step = (now: number) => {
      let anyActive = false;
      const map = diaSlotCdRef.current;
      for (const idx of SKILL_SLOT_INDICES) {
        const entry = map[idx];
        if (!entry) continue;
        const cdEnd = entry.startedAt + entry.durationMs;
        if (entry.wasOnCd && now >= cdEnd) {
          entry.wasOnCd = false;
          entry.readyFlashUntil = Math.max(entry.readyFlashUntil, now + READY_GLEAM_MS);
        }
        if (now < cdEnd || now < entry.castFlashUntil || now < entry.readyFlashUntil) {
          anyActive = true;
        }
      }
      setRafNow(now);
      if (anyActive) {
        rafIdRef.current = window.requestAnimationFrame(step);
      } else {
        rafIdRef.current = null;
      }
    };
    rafIdRef.current = window.requestAnimationFrame(step);
  }, []);

  const recordDiaSlotCast = useCallback(
    (slotIndex: number, cooldownMs: number, fromDirectTap = false) => {
      if (slotIndex < 0 || slotIndex > 3 || typeof performance === 'undefined') return;
      const now = performance.now();
      const prev = diaSlotCdRef.current[slotIndex];
      const safeCdMs = Math.max(220, Number.isFinite(cooldownMs) ? cooldownMs : 260);
      // If event already recorded a longer cooldown just milliseconds ago, keep the longer sweep
      if (fromDirectTap && prev && now - prev.startedAt < 60 && prev.durationMs >= safeCdMs) {
        prev.castFlashUntil = Math.max(prev.castFlashUntil, now + CAST_RIPPLE_MS);
        startCooldownRaf();
        return;
      }
      diaSlotCdRef.current[slotIndex] = {
        startedAt: now,
        durationMs: safeCdMs,
        castFlashUntil: now + CAST_RIPPLE_MS,
        readyFlashUntil: 0,
        wasOnCd: true,
      };
      setRafNow(now);
      startCooldownRaf();
    },
    [startCooldownRaf],
  );

  // Listen for Track 1's 'snshero:dia-skill-cast' custom event
  useEffect(() => {
    const onDiaSkillCast = (event: Event) => {
      const detail = (
        event as CustomEvent<{ slotIndex?: number; cooldownMs?: number; skillId?: string } | undefined>
      ).detail;
      if (!detail || typeof detail.slotIndex !== 'number') return;
      recordDiaSlotCast(detail.slotIndex, detail.cooldownMs ?? 280, false);
    };
    window.addEventListener('snshero:dia-skill-cast', onDiaSkillCast);
    return () => {
      window.removeEventListener('snshero:dia-skill-cast', onDiaSkillCast);
    };
  }, [recordDiaSlotCast]);

  // Trigger HP potion orb flash on decrement
  useEffect(() => {
    const prev = prevHpPotionsRef.current;
    prevHpPotionsRef.current = hpPotions;
    if (hpPotions < prev) {
      setHpFlashSeq((s) => s + 1);
      setHpFlashActive(true);
      if (hpFlashTimerRef.current !== null) window.clearTimeout(hpFlashTimerRef.current);
      hpFlashTimerRef.current = window.setTimeout(() => {
        hpFlashTimerRef.current = null;
        setHpFlashActive(false);
      }, POTION_FLASH_MS);
    }
  }, [hpPotions]);

  // Trigger MP potion orb flash on decrement
  useEffect(() => {
    const prev = prevMpPotionsRef.current;
    prevMpPotionsRef.current = mpPotions;
    if (mpPotions < prev) {
      setMpFlashSeq((s) => s + 1);
      setMpFlashActive(true);
      if (mpFlashTimerRef.current !== null) window.clearTimeout(mpFlashTimerRef.current);
      mpFlashTimerRef.current = window.setTimeout(() => {
        mpFlashTimerRef.current = null;
        setMpFlashActive(false);
      }, POTION_FLASH_MS);
    }
  }, [mpPotions]);

  // Trigger Golden Level-Up Pillar Celebration Banner on level increment
  useEffect(() => {
    const prev = prevLevelRef.current;
    prevLevelRef.current = level;
    if (prev > 0 && level > prev) {
      setLevelUpBanner({ from: prev, to: level, key: Date.now() });
      if (levelUpTimerRef.current !== null) window.clearTimeout(levelUpTimerRef.current);
      levelUpTimerRef.current = window.setTimeout(() => {
        levelUpTimerRef.current = null;
        setLevelUpBanner(null);
      }, LEVEL_UP_BANNER_MS);
    }
  }, [level]);

  // Trigger Dash ready gleam when cooldown finishes
  useEffect(() => {
    const isOnCd = dashCooldownPct > 0.05;
    if (prevDashOnCdRef.current && !isOnCd) {
      setDashGleamSeq((s) => s + 1);
      setDashGleamActive(true);
      if (dashGleamTimerRef.current !== null) window.clearTimeout(dashGleamTimerRef.current);
      dashGleamTimerRef.current = window.setTimeout(() => {
        dashGleamTimerRef.current = null;
        setDashGleamActive(false);
      }, READY_GLEAM_MS);
    }
    prevDashOnCdRef.current = isOnCd;
  }, [dashCooldownPct]);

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
      const fired = castDiaSkillBarSlot(idx);
      if (fired) {
        recordDiaSlotCast(idx, 260, true);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
      if (hpFlashTimerRef.current !== null) window.clearTimeout(hpFlashTimerRef.current);
      if (mpFlashTimerRef.current !== null) window.clearTimeout(mpFlashTimerRef.current);
      if (levelUpTimerRef.current !== null) window.clearTimeout(levelUpTimerRef.current);
      if (dashGleamTimerRef.current !== null) window.clearTimeout(dashGleamTimerRef.current);
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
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
  const isLowHp = hp > 0 && hpPct <= 30;
  const now = Date.now();
  const dashElapsedDeg = Math.round((1 - Math.max(0, Math.min(1, dashCooldownPct))) * 360);

  const learnedSkills = QUEST_ACTIVE_SKILLS.filter((sk) => (activeSkills[sk.id] || 0) > 0).slice(0, 4);

  // AAA-014: Delayed damage/spend ghost-drain trails inside HP & MP crystal orbs
  const [hpTrailPct, setHpTrailPct] = useState<number>(hpPct);
  const [mpTrailPct, setMpTrailPct] = useState<number>(mpPct);
  const hpTrailTimerRef = useRef<number | null>(null);
  const mpTrailTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (hpTrailTimerRef.current !== null) {
      window.clearTimeout(hpTrailTimerRef.current);
      hpTrailTimerRef.current = null;
    }
    setHpTrailPct((prev) => {
      if (hpPct >= prev) return hpPct;
      hpTrailTimerRef.current = window.setTimeout(() => {
        hpTrailTimerRef.current = null;
        setHpTrailPct(hpPct);
      }, 140);
      return prev;
    });
  }, [hpPct]);

  useEffect(() => {
    if (mpTrailTimerRef.current !== null) {
      window.clearTimeout(mpTrailTimerRef.current);
      mpTrailTimerRef.current = null;
    }
    setMpTrailPct((prev) => {
      if (mpPct >= prev) return mpPct;
      mpTrailTimerRef.current = window.setTimeout(() => {
        mpTrailTimerRef.current = null;
        setMpTrailPct(mpPct);
      }, 140);
      return prev;
    });
  }, [mpPct]);

  // AAA-014: Subtle golden shimmer sweep across 10-segment EXP bar on XP gain
  const prevXpRef = useRef<number>(xp);
  const prevXpLevelRef = useRef<number>(level);
  const expGlintTimerRef = useRef<number | null>(null);
  const [expGlintSeq, setExpGlintSeq] = useState(0);
  const [expGlintActive, setExpGlintActive] = useState(false);

  useEffect(() => {
    const gained =
      (level === prevXpLevelRef.current && xp > prevXpRef.current) ||
      (prevXpLevelRef.current > 0 && level > prevXpLevelRef.current);
    prevXpRef.current = xp;
    prevXpLevelRef.current = level;
    if (gained) {
      setExpGlintSeq((s) => s + 1);
      setExpGlintActive(true);
      if (expGlintTimerRef.current !== null) window.clearTimeout(expGlintTimerRef.current);
      expGlintTimerRef.current = window.setTimeout(() => {
        expGlintTimerRef.current = null;
        setExpGlintActive(false);
      }, 460);
    }
  }, [xp, level]);

  // AAA-014: Cast ripple & cooldown-ready gleam parity for standard /game skill hotbar
  const prevLegacyOnCdRef = useRef<Record<string, boolean>>({});
  const legacyTimersRef = useRef<Record<string, number>>({});
  const [legacyCastSeq, setLegacyCastSeq] = useState<Record<string, number>>({});
  const [legacyReadySeq, setLegacyReadySeq] = useState<Record<string, number>>({});

  const triggerLegacyCastRipple = useCallback((skillId: string) => {
    setLegacyCastSeq((prev) => ({ ...prev, [skillId]: (prev[skillId] || 0) + 1 }));
    const timerKey = `cast:${skillId}`;
    if (legacyTimersRef.current[timerKey]) window.clearTimeout(legacyTimersRef.current[timerKey]);
    legacyTimersRef.current[timerKey] = window.setTimeout(() => {
      delete legacyTimersRef.current[timerKey];
      setLegacyCastSeq((prev) => {
        if (!(skillId in prev)) return prev;
        const next = { ...prev };
        delete next[skillId];
        return next;
      });
    }, CAST_RIPPLE_MS);
  }, []);

  useEffect(() => {
    if (isDiaMode) return;
    const ts = Date.now();
    for (const sk of QUEST_ACTIVE_SKILLS) {
      const isOnCd = (skillCooldowns[sk.id] || 0) > ts;
      const wasOnCd = Boolean(prevLegacyOnCdRef.current[sk.id]);
      if (wasOnCd && !isOnCd) {
        setLegacyReadySeq((prev) => ({ ...prev, [sk.id]: (prev[sk.id] || 0) + 1 }));
        const timerKey = `ready:${sk.id}`;
        if (legacyTimersRef.current[timerKey]) window.clearTimeout(legacyTimersRef.current[timerKey]);
        legacyTimersRef.current[timerKey] = window.setTimeout(() => {
          delete legacyTimersRef.current[timerKey];
          setLegacyReadySeq((prev) => {
            if (!(sk.id in prev)) return prev;
            const next = { ...prev };
            delete next[sk.id];
            return next;
          });
        }, READY_GLEAM_MS);
      }
      prevLegacyOnCdRef.current[sk.id] = isOnCd;
    }
  }, [skillCooldowns, isDiaMode]);

  useEffect(() => {
    return () => {
      if (hpTrailTimerRef.current !== null) window.clearTimeout(hpTrailTimerRef.current);
      if (mpTrailTimerRef.current !== null) window.clearTimeout(mpTrailTimerRef.current);
      if (expGlintTimerRef.current !== null) window.clearTimeout(expGlintTimerRef.current);
      for (const key of Object.keys(legacyTimersRef.current)) {
        window.clearTimeout(legacyTimersRef.current[key]);
      }
      legacyTimersRef.current = {};
    };
  }, []);
  const dashMoveSkill =
    isDiaMode && diaState
      ? getActiveDiaMovementSkill(diaState.profile, diaState.derived)
      : null;

  return (
    <>
      {/* Low-HP Heartbeat Vignette (Non-blocking crimson radial pulse when 0 < hpPct <= 30%) */}
      {isLowHp && (
        <div
          data-testid="hud-low-hp-vignette"
          aria-hidden="true"
          className="quest-low-hp-vignette pointer-events-none fixed inset-0 z-[18]"
        />
      )}

      {/* Golden Level-Up Pillar Celebration Banner (Warm Parchment + Forged Brass Crest) */}
      {levelUpBanner && (
        <div
          key={levelUpBanner.key}
          data-testid="hud-levelup-banner"
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[94px] z-[28] flex justify-center px-3 font-mono sm:top-[84px]"
        >
          <div className="quest-levelup-banner relative flex flex-col items-center">
            <img
              src={getDiaUiVfxUrl('vfx_levelup_pillar')}
              alt=""
              aria-hidden="true"
              decoding="async"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="quest-levelup-pillar pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[180px] w-[140px] -translate-x-1/2 -translate-y-1/2 object-contain opacity-60 sm:h-[220px] sm:w-[170px]"
            />

            {/* Warm Parchment & Brass Level-Up Emblem Card */}
            <div className="relative flex flex-col items-center rounded-sm border-2 border-[#9c7432] bg-[#faf7f0]/97 px-4 py-2 text-center text-[#241c17] shadow-[0_10px_26px_rgba(36,28,23,0.26),inset_0_0_0_1.5px_#f4d483] sm:px-6 sm:py-2.5">
              <div className="flex items-center gap-2">
                <img
                  src={getDiaUiVfxUrl('ui_levelup_crown_crest')}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="quest-levelup-crown h-7 w-7 shrink-0 object-contain sm:h-9 sm:w-9"
                />
                <div className="flex flex-col items-start text-left">
                  <span className="text-[13px] font-black tracking-[0.14em] text-[#a12f35] uppercase sm:text-base">
                    {isKo ? '레벨 업!' : 'LEVEL UP!'}
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-sm border border-[#9c7432] bg-[#fbf2dc] px-1.5 py-px text-[10px] font-black text-[#704c24] tabular-nums sm:text-xs">
                    Lv.{levelUpBanner.from} → Lv.{levelUpBanner.to}
                  </span>
                </div>
              </div>
              <img
                src={getDiaUiVfxUrl('ui_act_divider_gold')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="mt-1 h-2.5 w-36 object-contain opacity-90 sm:h-3 sm:w-48"
              />
            </div>
          </div>
        </div>
      )}

      <div
        data-testid="quest-bottom-hud"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center overflow-x-clip px-3.5 pb-[max(12px,env(safe-area-inset-bottom))] font-mono min-[390px]:px-4 sm:px-5 sm:pb-4"
      >
        <div className="pointer-events-auto flex w-full max-w-[500px] items-end justify-center gap-1.5 min-[390px]:gap-2 sm:gap-3">
          {/* Left Clickable Ruby Glass HP Orb with Forged Brass Rim (Tap or Q to Drink HP Potion) */}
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
            {/* HP Potion Count Badge Floating Above HP Orb (Parchment + Brass Pill) */}
            <span
              data-testid="hud-hp-potion-count"
              className={`relative z-30 -mb-1.5 inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums shadow-sm ${
                hpPotions > 0
                  ? 'border-[#9c7432] bg-[#faf7f0] text-[#a12f35] ring-1 ring-[#f4d483]'
                  : 'border-[#cfc3b5] bg-[#f5eee3] text-[#6c5e50]'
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
              <span className="hidden text-[9px] text-[#704c24] sm:inline">(Q)</span>
            </span>

            <div
              data-testid="hud-hp-orb"
              aria-hidden="true"
              className={`relative flex h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-[#f4d483] bg-[#e9dfc9] shadow-[0_6px_16px_rgba(36,28,23,0.28),0_0_0_1px_#9c7432] transition group-hover:border-[#a12f35] sm:h-[74px] sm:w-[74px] ${
                hpFlashActive ? 'quest-orb-potion-pop' : ''
              } ${isLowHp ? 'quest-orb-low-hp-ring' : ''}`}
            >
              {hpFlashActive && (
                <span
                  key={`hp-flash-${hpFlashSeq}`}
                  data-testid="hud-hp-orb-flash"
                  className="quest-orb-flash-ring pointer-events-none absolute -inset-1 z-[25] rounded-full border-2 border-[#f4d483] shadow-[0_0_16px_rgba(244,63,94,0.75)]"
                />
              )}

              <img
                src={getDiaUiVfxUrl('ui_orb_bezel_hp')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-[130%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 select-none object-contain drop-shadow-[0_3px_6px_rgba(36,28,23,0.35)] min-[390px]:h-[134%] sm:h-[146%]"
              />

              {/* Inner Ruby Crystal Sphere */}
              <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#6e2630_0%,#4b151d_68%,#350c12_100%)]">
                {/* Delayed damage ghost-drain trail */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-out motion-reduce:transition-none"
                  style={{
                    height: `${Math.max(hpPct, hpTrailPct)}%`,
                    background: 'linear-gradient(180deg, rgba(254, 243, 199, 0.78) 0%, rgba(251, 191, 36, 0.42) 100%)',
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
                  style={{
                    height: `${hpPct}%`,
                    background:
                      hpPct <= 30
                        ? 'radial-gradient(circle at 32% 28%, #fda4af 0%, #e11d48 45%, #9f1239 85%, #6b1025 100%)'
                        : 'radial-gradient(circle at 32% 28%, #ff8593 0%, #dc2626 45%, #a12f35 85%, #6b151b 100%)',
                  }}
                >
                  {hpPct > 3 && hpPct < 99 && (
                    <div className="pointer-events-none absolute inset-x-0 -top-[5px] h-[9px] overflow-hidden sm:-top-[6px] sm:h-[11px]">
                      <svg
                        viewBox="0 0 120 12"
                        preserveAspectRatio="none"
                        className="quest-orb-wave-a absolute top-0 left-0 h-full w-[200%]"
                      >
                        <path
                          d="M0 6 Q15 1 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                          fill="rgba(255, 205, 213, 0.65)"
                        />
                      </svg>
                      <svg
                        viewBox="0 0 120 12"
                        preserveAspectRatio="none"
                        className="quest-orb-wave-b absolute top-[1px] left-0 h-full w-[200%]"
                      >
                        <path
                          d="M0 6 Q15 10 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                          fill="rgba(244, 63, 94, 0.78)"
                        />
                      </svg>
                    </div>
                  )}

                  {hpPct > 12 &&
                    ORB_BUBBLES.map((b, i) => (
                      <span
                        key={i}
                        className="quest-orb-bubble pointer-events-none absolute rounded-full bg-rose-100/75 shadow-[0_0_4px_rgba(254,205,211,0.85)]"
                        style={{
                          left: b.left,
                          bottom: b.bottom,
                          width: `${b.size}px`,
                          height: `${b.size}px`,
                          animationDelay: b.delay,
                          animationDuration: b.duration,
                        }}
                      />
                    ))}
                </div>

                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    boxShadow:
                      'inset 0 4px 10px rgba(255,255,255,0.32), inset 0 -8px 14px rgba(53,12,18,0.55)',
                  }}
                />
                <div
                  className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.14) 68%, rgba(255,255,255,0) 100%)',
                  }}
                />
                <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/50 blur-[0.5px]" />

                <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_2px_rgba(36,28,23,0.85)]">
                  <span className="text-[10px] font-black tracking-wider text-rose-50">HP</span>
                  <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                    {Math.round(hp)}
                  </span>
                </div>
              </div>
            </div>
          </button>

          {/* Center Warm Parchment Action Dock + Zelda Ocarina A/B/C Gem Buttons + EXP Bar */}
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
                  className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10px] font-black tracking-wide shadow-sm ${
                    isHumanTemp
                      ? 'border-[#0284c7] bg-[#eff6ff] text-[#1e3a8a]'
                      : 'border-[#9c7432] bg-[#fbf2dc] text-[#704c24]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isHumanTemp ? 'bg-[#0284c7]' : 'bg-[#d97706] animate-pulse motion-reduce:animate-none'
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
              className="quest-skill-dock grid w-full max-w-[292px] grid-cols-5 items-center gap-0.5 rounded-sm p-0.5 sm:gap-1.5 sm:p-1.5"
            >
              {/* 4 Active Skill Slots (Slot 1 = Zelda A Sapphire Primary · Slots 2–4 = Zelda C Amber Tactical) */}
              {SKILL_SLOT_INDICES.map((idx) => {
                const isPrimaryGem = idx === 0;
                const keycapGemClass = isPrimaryGem
                  ? 'border-b border-r border-[#f4d483] bg-[#0369a1] text-white'
                  : 'border-b border-r border-[#9c7432] bg-[#f4d483] text-[#241c17]';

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
                  const cdEntry = diaSlotCdRef.current[idx];
                  const cdRemainingMs = cdEntry
                    ? Math.max(0, cdEntry.startedAt + cdEntry.durationMs - rafNow)
                    : 0;
                  const isDiaOnCd = cdRemainingMs > 0;
                  const cdElapsedDeg =
                    isDiaOnCd && cdEntry
                      ? Math.round((1 - cdRemainingMs / Math.max(1, cdEntry.durationMs)) * 360)
                      : 360;
                  const showCastRipple = Boolean(cdEntry && rafNow < cdEntry.castFlashUntil);
                  const showReadyGleam = Boolean(cdEntry && rafNow < cdEntry.readyFlashUntil);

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
                        className={`quest-skill-socket relative flex h-11 w-full min-w-[44px] select-none items-center justify-center rounded-[3px] text-[#704c24] transition hover:border-[#9c7432] hover:bg-[#efe4cf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35] sm:h-12 ${isPressing ? 'scale-95 ring-2 ring-[#9c7432]' : ''}`}
                      >
                        <span className={`absolute top-0 left-0 px-1 py-0.5 text-[9px] font-black leading-none tabular-nums ${keycapGemClass}`}>
                          {idx + 1}
                        </span>
                        <Plus className="h-4 w-4 text-[#704c24]/80" aria-hidden="true" />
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
                          ? `${idx + 1}번 스킬: ${diaSkill.nameKo} (Lv.${effRank}) · 짧게 터치: 사용 / 길게 누르기: 스킬 등록·변경`
                          : `Slot ${idx + 1}: ${diaSkill.nameEn} (Lv.${effRank}) · Tap: Cast / Hold: Assign or change`
                      }
                      aria-label={
                        isKo
                          ? `${idx + 1}번 스킬 ${diaSkill.nameKo} 레벨 ${effRank}, 짧게 터치해 사용하거나 길게 눌러 변경`
                          : `Slot ${idx + 1} ${diaSkill.nameEn} Level ${effRank}, tap to cast or hold to change`
                      }
                      className={`quest-skill-socket-filled relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden rounded-[3px] transition hover:border-[#704c24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35] sm:h-12 ${isPrimaryGem ? 'ring-1 ring-[#0284c7]/55' : 'ring-1 ring-[#d97706]/45'} ${isPressing ? 'scale-95 ring-2 ring-[#9c7432]' : ''}`}
                    >
                      <img
                        src={getDiaSkillIconUrl(diaSkill.id)}
                        decoding="async"
                        alt={isKo ? diaSkill.nameKo : diaSkill.nameEn}
                        className={`h-full w-full object-cover transition-[filter] duration-100 motion-reduce:transition-none ${isDiaOnCd ? 'brightness-75 saturate-75' : ''}`}
                      />
                      <span className="absolute right-0 bottom-0 z-[2] border-t border-l border-[#9c7432] bg-[#faf7f0]/95 px-1 py-0.5 text-[9px] font-black leading-none text-[#241c17] tabular-nums">
                        {effRank}
                      </span>
                      <span className={`absolute top-0 left-0 z-[2] px-1 py-0.5 text-[9px] font-black leading-none tabular-nums ${keycapGemClass}`}>
                        {idx + 1}
                      </span>

                      {isDiaOnCd && (
                        <>
                          <div
                            data-testid={`hud-skill-cd-${idx}`}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 z-[3]"
                            style={{
                              background: `conic-gradient(transparent 0deg ${cdElapsedDeg}deg, rgba(36,28,23,0.62) ${cdElapsedDeg}deg 360deg)`,
                            }}
                          />
                          {cdRemainingMs >= 80 && (
                            <span className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center text-[10px] font-black text-[#faf7f0] tabular-nums drop-shadow-[0_1px_2px_rgba(36,28,23,0.95)]">
                              {(cdRemainingMs / 1000).toFixed(1)}s
                            </span>
                          )}
                        </>
                      )}

                      {showCastRipple && (
                        <span
                          key={`cast-${cdEntry?.startedAt}`}
                          aria-hidden="true"
                          className="quest-skill-cast-ripple pointer-events-none absolute inset-0 z-[5] border border-[#f4d483]"
                        />
                      )}

                      {showReadyGleam && (
                        <span
                          key={`gleam-${cdEntry?.readyFlashUntil}`}
                          aria-hidden="true"
                          className="quest-skill-ready-gleam pointer-events-none absolute inset-y-0 left-0 z-[5] w-[62%]"
                        />
                      )}
                    </button>
                  );
                }

                const sk = learnedSkills[idx];
                if (!sk) {
                  return (
                    <div
                      key={idx}
                      aria-hidden="true"
                      className="quest-skill-socket flex h-11 w-full min-w-[44px] items-center justify-center rounded-[3px] text-[10px] font-bold text-[#704c24]/75 sm:h-12"
                    >
                      {idx + 1}
                    </div>
                  );
                }
                const readyAt = skillCooldowns[sk.id] || 0;
                const onCd = readyAt > now;
                const cdRemainMs = onCd ? readyAt - now : 0;
                if (onCd) {
                  legacySkillMaxCdRef.current[sk.id] = Math.max(
                    legacySkillMaxCdRef.current[sk.id] || 1000,
                    cdRemainMs,
                  );
                } else {
                  delete legacySkillMaxCdRef.current[sk.id];
                }
                const maxCdMs = legacySkillMaxCdRef.current[sk.id] || 1000;
                const legacyElapsedDeg = onCd
                  ? Math.round((1 - Math.max(0, Math.min(1, cdRemainMs / maxCdMs))) * 360)
                  : 360;
                const cdSec = onCd ? Math.ceil(cdRemainMs / 1000) : 0;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    data-testid={`hud-skill-slot-${idx}`}
                    onClick={() => {
                      if (!onCd) triggerLegacyCastRipple(sk.id);
                      onCastSkill(sk.id);
                    }}
                    aria-disabled={onCd || undefined}
                    aria-label={
                      isKo
                        ? `${idx + 1}번 스킬 ${sk.nameKo} 레벨 ${activeSkills[sk.id]}, MP ${sk.mpCost}${onCd ? `, 재사용 대기 ${cdSec}초` : ''}`
                        : `Skill ${idx + 1} ${sk.nameEn} Level ${activeSkills[sk.id]}, MP ${sk.mpCost}${onCd ? `, cooldown ${cdSec}s` : ''}`
                    }
                    title={`${isKo ? sk.nameKo : sk.nameEn} (MP ${sk.mpCost})`}
                    className={`quest-skill-socket-filled relative flex h-11 w-full min-w-[44px] items-center justify-center overflow-hidden rounded-[3px] transition-transform duration-100 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 hover:border-[#704c24] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35] sm:h-12 ${isPrimaryGem ? 'ring-1 ring-[#0284c7]/55' : 'ring-1 ring-[#d97706]/45'}`}
                  >
                    <img
                      src={sk.iconUrl}
                      decoding="async"
                      alt={isKo ? sk.nameKo : sk.nameEn}
                      className={`h-full w-full object-cover transition-opacity motion-reduce:transition-none ${onCd ? 'opacity-55 grayscale-[30%]' : ''}`}
                    />
                    <span className="absolute right-0 bottom-0 z-[2] border-t border-l border-[#9c7432] bg-[#faf7f0]/95 px-1 py-0.5 text-[9px] font-black leading-none text-[#241c17] tabular-nums">
                      {activeSkills[sk.id]}
                    </span>
                    <span className={`absolute top-0 left-0 z-[2] px-1 py-0.5 text-[9px] font-black leading-none tabular-nums ${keycapGemClass}`}>
                      {idx + 1}
                    </span>
                    {onCd && (
                      <div
                        data-testid={`hud-skill-cd-${idx}`}
                        className="pointer-events-none absolute inset-0 z-[3] flex items-center justify-center text-[11px] font-black text-[#faf7f0] tabular-nums drop-shadow-[0_1px_2px_rgba(36,28,23,0.95)]"
                        style={{
                          background: `conic-gradient(transparent 0deg ${legacyElapsedDeg}deg, rgba(36,28,23,0.62) ${legacyElapsedDeg}deg 360deg)`,
                        }}
                      >
                        {cdSec}s
                      </div>
                    )}
                    {legacyCastSeq[sk.id] !== undefined && (
                      <span
                        key={`legacy-cast-${legacyCastSeq[sk.id]}`}
                        aria-hidden="true"
                        className="quest-skill-cast-ripple pointer-events-none absolute inset-0 z-[5] border border-[#f4d483]"
                      />
                    )}
                    {legacyReadySeq[sk.id] !== undefined && (
                      <span
                        key={`legacy-ready-${legacyReadySeq[sk.id]}`}
                        aria-hidden="true"
                        className="quest-skill-ready-gleam pointer-events-none absolute inset-y-0 left-0 z-[5] w-[62%]"
                      />
                    )}
                  </button>
                );
              })}

              {/* Slot 5: Zelda A Sapphire Movement Skill OR Zelda B Kokiri Emerald Dash Button */}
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
                  className="quest-zelda-a-btn relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden rounded-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] sm:h-12"
                >
                  <img
                    src={getDiaSkillIconUrl(dashMoveSkill.skill.id)}
                    decoding="async"
                    alt={isKo ? dashMoveSkill.skill.nameKo : dashMoveSkill.skill.nameEn}
                    className={`h-full w-full object-cover mix-blend-luminosity opacity-85 transition-opacity motion-reduce:transition-none ${dashCooldownPct > 0.05 ? 'opacity-45 grayscale-[30%]' : ''}`}
                  />
                  <span className="absolute top-0 left-0 z-[2] border-b border-r border-[#f4d483] bg-[#0369a1]/95 px-1 py-0.5 text-[8px] font-black leading-none text-white">
                    A
                  </span>
                  <span className="absolute top-0 right-0 z-[2] border-b border-l border-[#9c7432] bg-[#faf7f0]/95 px-1 py-0.5 text-[9px] font-black leading-none text-[#241c17] tabular-nums">
                    {dashMoveSkill.effRank}
                  </span>
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] truncate bg-[#1e3a8a]/92 px-0.5 py-0.5 text-center text-[8px] font-black leading-tight text-white">
                    {isKo ? dashMoveSkill.skill.nameKo : dashMoveSkill.skill.nameEn}
                  </span>
                  {dashCooldownPct > 0.05 && (
                    <>
                      <div
                        data-testid="hud-dash-cd"
                        className="pointer-events-none absolute inset-0 z-[3]"
                        style={{
                          background: `conic-gradient(transparent 0deg ${dashElapsedDeg}deg, rgba(15,32,72,0.68) ${dashElapsedDeg}deg 360deg)`,
                        }}
                      />
                      <span className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center text-[10px] font-black text-white tabular-nums drop-shadow-[0_1px_2px_rgba(15,32,72,0.95)]">
                        {Math.round(dashCooldownPct * 100)}%
                      </span>
                    </>
                  )}
                  {dashGleamActive && (
                    <span
                      key={`dash-gleam-${dashGleamSeq}`}
                      aria-hidden="true"
                      className="quest-skill-ready-gleam pointer-events-none absolute inset-y-0 left-0 z-[5] w-[62%]"
                    />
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
                  className="quest-zelda-b-btn relative flex h-11 w-full min-w-[44px] select-none items-center justify-center overflow-hidden rounded-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#365f4d] sm:h-12"
                >
                  <img
                    src={getDiaUiVfxUrl('icon_dash_evade')}
                    decoding="async"
                    alt=""
                    aria-hidden="true"
                    className={`h-full w-full object-cover opacity-90 transition-opacity motion-reduce:transition-none ${dashCooldownPct > 0.05 ? 'opacity-45 grayscale-[30%]' : ''}`}
                  />
                  <span className="pointer-events-none absolute top-0 left-0 z-[2] border-b border-r border-[#f4d483] bg-[#047857]/95 px-1 py-0.5 text-[8px] font-black leading-none text-white">
                    B
                  </span>
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] bg-[#064e3b]/92 py-0.5 text-center text-[8px] font-black tracking-tight leading-none text-white">
                    DASH
                  </span>
                  {dashCooldownPct > 0.05 && (
                    <>
                      <div
                        data-testid="hud-dash-cd"
                        className="pointer-events-none absolute inset-0 z-[3]"
                        style={{
                          background: `conic-gradient(transparent 0deg ${dashElapsedDeg}deg, rgba(6,78,59,0.68) ${dashElapsedDeg}deg 360deg)`,
                        }}
                      />
                      <span className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center text-[10px] font-black text-white tabular-nums drop-shadow-[0_1px_2px_rgba(6,78,59,0.95)]">
                        {Math.round(dashCooldownPct * 100)}%
                      </span>
                    </>
                  )}
                  {dashGleamActive && (
                    <span
                      key={`dash-gleam-${dashGleamSeq}`}
                      aria-hidden="true"
                      className="quest-skill-ready-gleam pointer-events-none absolute inset-y-0 left-0 z-[5] w-[62%]"
                    />
                  )}
                </button>
              )}
            </div>

            {/* Warm Parchment & Brass 10-Segment EXP Bar + Gold */}
            <div className="flex w-full max-w-[292px] items-center gap-1.5 rounded-sm border-[1.5px] border-[#9c7432] bg-[#faf7f0]/96 px-2 py-0.5 text-[10px] text-[#241c17] shadow-[0_3px_10px_rgba(36,28,23,0.16),inset_0_0_0_1px_#f4d483]">
              <span className="shrink-0 font-black text-[#704c24]">EXP</span>
              <div
                data-testid="hud-exp-bar"
                role="progressbar"
                aria-label={isKo ? `경험치 ${Math.round(xpPct)}%` : `Experience ${Math.round(xpPct)}%`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(xpPct)}
                className="relative h-2 min-w-[56px] flex-1 overflow-hidden rounded-[2px] border border-[#9c7432]/70 bg-[#e9dfc9]"
              >
                <div
                  className="h-full bg-gradient-to-r from-[#365f4d] via-[#059669] to-[#d97706] transition-[width] duration-150 motion-reduce:transition-none"
                  style={{ width: `${xpPct}%` }}
                />
                {expGlintActive && (
                  <span
                    key={`exp-glint-${expGlintSeq}`}
                    aria-hidden="true"
                    className="quest-exp-gain-glint pointer-events-none absolute inset-y-0 left-0 w-[44%]"
                  />
                )}
                {/* 10-Segment Tick Dividers */}
                <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
                  {EXP_SEGMENTS.map((idx) => (
                    <div
                      key={idx}
                      className={idx < 9 ? 'border-r border-[#9c7432]/35' : ''}
                    />
                  ))}
                </div>
              </div>
              <span className="shrink-0 font-extrabold text-[#704c24] tabular-nums">
                {Math.round(xpPct)}%
              </span>
            </div>
          </div>

          {/* Right Clickable Sapphire Glass MP Orb with Forged Brass Rim (Tap or E to Drink MP Potion) */}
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
            className="group relative flex shrink-0 cursor-pointer flex-col items-center transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284c7] motion-reduce:transition-none"
          >
            {/* MP Potion Count Badge Floating Above MP Orb (Parchment + Brass Pill) */}
            <span
              data-testid="hud-mp-potion-count"
              className={`relative z-30 -mb-1.5 inline-flex items-center gap-0.5 rounded-sm border px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums shadow-sm ${
                mpPotions > 0
                  ? 'border-[#9c7432] bg-[#faf7f0] text-[#0369a1] ring-1 ring-[#f4d483]'
                  : 'border-[#cfc3b5] bg-[#f5eee3] text-[#6c5e50]'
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
              <span className="hidden text-[9px] text-[#704c24] sm:inline">(E)</span>
            </span>

            <div
              data-testid="hud-mp-orb"
              aria-hidden="true"
              className={`relative flex h-[50px] w-[50px] min-[390px]:h-[54px] min-[390px]:w-[54px] shrink-0 items-center justify-center rounded-full border-[2.5px] border-[#f4d483] bg-[#e9dfc9] shadow-[0_6px_16px_rgba(36,28,23,0.28),0_0_0_1px_#9c7432] transition group-hover:border-[#0284c7] sm:h-[74px] sm:w-[74px] ${
                mpFlashActive ? 'quest-orb-potion-pop' : ''
              }`}
            >
              {mpFlashActive && (
                <span
                  key={`mp-flash-${mpFlashSeq}`}
                  data-testid="hud-mp-orb-flash"
                  className="quest-orb-flash-ring pointer-events-none absolute -inset-1 z-[25] rounded-full border-2 border-[#f4d483] shadow-[0_0_16px_rgba(56,189,248,0.8)]"
                />
              )}

              <img
                src={getDiaUiVfxUrl('ui_orb_bezel_mp')}
                alt=""
                aria-hidden="true"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="pointer-events-none absolute left-1/2 top-1/2 z-20 h-[128%] w-auto max-w-none -translate-x-1/2 -translate-y-1/2 select-none object-contain drop-shadow-[0_3px_6px_rgba(36,28,23,0.35)] min-[390px]:h-[132%] sm:h-[144%]"
              />

              {/* Inner Sapphire Crystal Sphere */}
              <div className="relative h-full w-full overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#1e4b8f_0%,#153468_68%,#0f224a_100%)]">
                {/* Delayed mana spend ghost-drain trail */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-out motion-reduce:transition-none"
                  style={{
                    height: `${Math.max(mpPct, mpTrailPct)}%`,
                    background: 'linear-gradient(180deg, rgba(224, 242, 254, 0.72) 0%, rgba(125, 211, 252, 0.36) 100%)',
                  }}
                />
                <div
                  className="absolute inset-x-0 bottom-0 transition-[height] duration-150 motion-reduce:transition-none"
                  style={{
                    height: `${mpPct}%`,
                    background:
                      'radial-gradient(circle at 32% 28%, #7dd3fc 0%, #0284c7 45%, #1e3a8a 85%, #172554 100%)',
                  }}
                >
                  {mpPct > 3 && mpPct < 99 && (
                    <div className="pointer-events-none absolute inset-x-0 -top-[5px] h-[9px] overflow-hidden sm:-top-[6px] sm:h-[11px]">
                      <svg
                        viewBox="0 0 120 12"
                        preserveAspectRatio="none"
                        className="quest-orb-wave-a absolute top-0 left-0 h-full w-[200%]"
                      >
                        <path
                          d="M0 6 Q15 1 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                          fill="rgba(186, 230, 253, 0.65)"
                        />
                      </svg>
                      <svg
                        viewBox="0 0 120 12"
                        preserveAspectRatio="none"
                        className="quest-orb-wave-b absolute top-[1px] left-0 h-full w-[200%]"
                      >
                        <path
                          d="M0 6 Q15 10 30 6 T60 6 T90 6 T120 6 L120 12 L0 12 Z"
                          fill="rgba(56, 189, 248, 0.78)"
                        />
                      </svg>
                    </div>
                  )}

                  {mpPct > 12 &&
                    ORB_BUBBLES.map((b, i) => (
                      <span
                        key={i}
                        className="quest-orb-bubble pointer-events-none absolute rounded-full bg-sky-100/80 shadow-[0_0_4px_rgba(186,230,253,0.9)]"
                        style={{
                          left: b.left,
                          bottom: b.bottom,
                          width: `${b.size}px`,
                          height: `${b.size}px`,
                          animationDelay: b.delay,
                          animationDuration: b.duration,
                        }}
                      />
                    ))}
                </div>

                <div
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    boxShadow:
                      'inset 0 4px 10px rgba(255,255,255,0.32), inset 0 -8px 14px rgba(15,34,74,0.55)',
                  }}
                />
                <div
                  className="pointer-events-none absolute top-[10%] left-[15%] h-[28%] w-[44%] -rotate-[26deg] rounded-full"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(255,255,255,0.14) 68%, rgba(255,255,255,0) 100%)',
                  }}
                />
                <div className="pointer-events-none absolute top-[22%] right-[18%] h-[10%] w-[10%] rounded-full bg-white/50 blur-[0.5px]" />

                <div className="relative z-10 flex h-full w-full flex-col items-center justify-center text-center leading-tight drop-shadow-[0_1px_2px_rgba(15,32,72,0.85)]">
                  <span className="text-[10px] font-black tracking-wider text-sky-50">MP</span>
                  <span className="text-[11px] font-black tabular-nums text-white sm:text-xs">
                    {Math.round(mp)}
                  </span>
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>
    </>
  );
});
