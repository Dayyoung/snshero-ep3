import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Fish, X } from 'lucide-react';
import type { QuestLang } from '../types';
import { overlayPrimary, overlaySecondary, overlaySurface } from './QuestOverlayPanel';

export type FishingCatchQuality = 'perfect' | 'good' | 'miss';

export interface BoatFishingModalProps {
  lang: QuestLang;
  onAttempt: (
    quality: FishingCatchQuality,
    streak: number,
  ) => {
    quality: FishingCatchQuality;
    labelKo: string;
    labelEn: string;
  };
  onClose: () => void;
}

export interface FishingTierSpec {
  tier: number; // 1..5
  nameKo: string;
  nameEn: string;
  rewardMultLabel: string;
  goodHalfWidth: number; // %
  perfectHalfWidth: number; // %
  speedMin: number; // % per sec
  speedMax: number; // % per sec
}

export const FISHING_TIERS: FishingTierSpec[] = [
  {
    tier: 1,
    nameKo: '1단계 · 잔잔한 연안',
    nameEn: 'Tier 1 · Calm Shore',
    rewardMultLabel: '×1',
    goodHalfWidth: 18, // 36% wide — easy start!
    perfectHalfWidth: 5,
    speedMin: 56,
    speedMax: 64,
  },
  {
    tier: 2,
    nameKo: '2단계 · 푸른 외해',
    nameEn: 'Tier 2 · Open Sea',
    rewardMultLabel: '×2',
    goodHalfWidth: 13.5, // 27%
    perfectHalfWidth: 4,
    speedMin: 76,
    speedMax: 86,
  },
  {
    tier: 3,
    nameKo: '3단계 · 거친 파도',
    nameEn: 'Tier 3 · Rough Waves',
    rewardMultLabel: '×3.5',
    goodHalfWidth: 10, // 20%
    perfectHalfWidth: 3.2,
    speedMin: 98,
    speedMax: 110,
  },
  {
    tier: 4,
    nameKo: '4단계 · 심해 해구',
    nameEn: 'Tier 4 · Deep Trench',
    rewardMultLabel: '×6',
    goodHalfWidth: 7, // 14%
    perfectHalfWidth: 2.4,
    speedMin: 122,
    speedMax: 136,
  },
  {
    tier: 5,
    nameKo: '5단계 · 심연의 전설',
    nameEn: 'Tier 5 · Abyssal Legend',
    rewardMultLabel: '×10',
    goodHalfWidth: 4.8, // 9.6% — pro clutch timing!
    perfectHalfWidth: 1.8,
    speedMin: 148,
    speedMax: 164,
  },
];

interface RoundConfig {
  spec: FishingTierSpec;
  targetCenter: number;
  speedPctPerSec: number;
}

function getTierSpec(streak: number): FishingTierSpec {
  const idx = Math.max(0, Math.min(FISHING_TIERS.length - 1, Math.floor(streak)));
  return FISHING_TIERS[idx];
}

function rollRoundConfig(streak: number): RoundConfig {
  const spec = getTierSpec(streak);
  const margin = Math.max(18, spec.goodHalfWidth + 6);
  const minC = Math.min(48, margin);
  const maxC = Math.max(52, 100 - margin);
  return {
    spec,
    targetCenter: Math.round(minC + Math.random() * (maxC - minC)),
    speedPctPerSec: spec.speedMin + Math.random() * (spec.speedMax - spec.speedMin),
  };
}

/**
 * Progressive NBA Free-Throw style horizontal timing bar for boat fishing.
 * Starts easy with modest rewards (Tier 1) and scales up in speed, narrower zone,
 * and bigger rewards on each consecutive catch up to Tier 5 (×10).
 */
export const BoatFishingModal: React.FC<BoatFishingModalProps> = ({
  lang,
  onAttempt,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [streak, setStreak] = useState<number>(0);
  const [round, setRound] = useState<RoundConfig>(() => rollRoundConfig(0));
  const [phase, setPhase] = useState<'sliding' | 'resolved'>('sliding');
  const [cursorPct, setCursorPct] = useState<number>(8);
  const [lastResult, setLastResult] = useState<{
    quality: FishingCatchQuality;
    labelKo: string;
    labelEn: string;
  } | null>(null);

  const cursorRef = useRef<number>(8);
  const dirRef = useRef<1 | -1>(1);
  const phaseRef = useRef<'sliding' | 'resolved'>('sliding');
  const roundRef = useRef<RoundConfig>(round);
  const streakRef = useRef<number>(streak);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    roundRef.current = round;
  }, [round]);

  useEffect(() => {
    streakRef.current = streak;
  }, [streak]);

  // Smooth 60fps oscillating cursor
  useEffect(() => {
    if (phase !== 'sliding') return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        if (phaseRef.current === 'sliding') {
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }
      const dt = Math.min(0.03, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      let next = cursorRef.current + dirRef.current * roundRef.current.speedPctPerSec * dt;
      if (next >= 98) {
        next = 98;
        dirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        dirRef.current = 1;
      }
      cursorRef.current = next;
      setCursorPct(next);
      if (phaseRef.current === 'sliding') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, round]);

  const handleCatch = useCallback(() => {
    if (phaseRef.current !== 'sliding') return;
    phaseRef.current = 'resolved';
    setPhase('resolved');

    const pos = cursorRef.current;
    const cfg = roundRef.current;
    const curStreak = streakRef.current;
    const dist = Math.abs(pos - cfg.targetCenter);
    const quality: FishingCatchQuality =
      dist <= cfg.spec.perfectHalfWidth
        ? 'perfect'
        : dist <= cfg.spec.goodHalfWidth
          ? 'good'
          : 'miss';

    const outcome = onAttempt(quality, curStreak);
    const nextStreak = quality === 'miss' ? 0 : Math.min(FISHING_TIERS.length - 1, curStreak + 1);
    streakRef.current = nextStreak;
    setStreak(nextStreak);
    setLastResult({
      quality: outcome.quality,
      labelKo: outcome.labelKo,
      labelEn: outcome.labelEn,
    });
  }, [onAttempt]);

  const handleCastAgain = useCallback(() => {
    const nextCfg = rollRoundConfig(streakRef.current);
    cursorRef.current = Math.random() < 0.5 ? 4 : 96;
    dirRef.current = cursorRef.current < 50 ? 1 : -1;
    setRound(nextCfg);
    setCursorPct(cursorRef.current);
    setLastResult(null);
    phaseRef.current = 'sliding';
    setPhase('sliding');
  }, []);

  // Space / Enter triggers catch or recast; Escape closes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (e.repeat) return;
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'BUTTON' ||
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        if (phaseRef.current === 'sliding') {
          handleCatch();
        } else {
          handleCastAgain();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCatch, handleCastAgain, onClose]);

  const spec = round.spec;
  const goodLeft = Math.max(0, round.targetCenter - spec.goodHalfWidth);
  const goodWidth = spec.goodHalfWidth * 2;
  const perfLeft = Math.max(0, round.targetCenter - spec.perfectHalfWidth);
  const perfWidth = spec.perfectHalfWidth * 2;
  const nextSpec = getTierSpec(streak);

  return (
    <div
      data-testid="quest-boat-fishing-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-tier={spec.tier}
      className="pointer-events-auto fixed inset-x-0 bottom-[152px] z-50 flex justify-center px-3 sm:bottom-[136px]"
    >
      <div className={`${overlaySurface} relative w-full max-w-md p-4 font-mono`}>
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#ded3c7] pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Fish className="h-5 w-5 shrink-0 text-[#1e4d73]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span id={titleId} className="text-sm font-extrabold tracking-tight text-[#241c17]">
                  {isKo ? '바다 낚시 타이밍 캐치' : 'Ocean Fishing Timing Catch'}
                </span>
                <span
                  data-testid="fishing-tier-badge"
                  className="rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#704c24]"
                >
                  {isKo ? spec.nameKo : spec.nameEn} · {isKo ? `보상 ${spec.rewardMultLabel}` : `Loot ${spec.rewardMultLabel}`}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#574b42]">
                {isKo
                  ? '연속 성공할수록 어려워지고 보상이 커집니다!'
                  : 'Consecutive catches raise difficulty & rewards up to ×10!'}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="fishing-modal-close-btn"
            aria-label={isKo ? '낚시 닫기' : 'Close Fishing'}
            onClick={onClose}
            className={`${overlaySecondary} grid h-11 w-11 shrink-0 place-items-center px-0`}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* NBA Free-Throw Style Horizontal Timing Bar */}
        <div className="mt-3.5">
          <div
            data-testid="fishing-timing-track"
            aria-hidden="true"
            onClick={phase === 'sliding' ? handleCatch : undefined}
            className="relative h-12 w-full cursor-pointer overflow-hidden rounded-sm border border-[#241c17] bg-[#241c17] select-none"
          >
            {/* Miss danger stripes */}
            <div className="absolute inset-0 bg-[#5c1c20]" />

            {/* Good Catch Zone (Sage Green) */}
            <div
              data-testid="fishing-good-zone"
              data-width-pct={goodWidth.toFixed(1)}
              style={{ left: `${goodLeft}%`, width: `${goodWidth}%` }}
              className="absolute inset-y-0 border-x border-[#1f4d36] bg-[#365f4d]"
            />

            {/* Perfect Sweet Spot (Gold) */}
            <div
              data-testid="fishing-perfect-zone"
              style={{ left: `${perfLeft}%`, width: `${perfWidth}%` }}
              className="absolute inset-y-0 border-x border-[#704c24] bg-[#d9a441]"
            />

            {/* Target Center Tick */}
            <div
              style={{ left: `${round.targetCenter}%` }}
              className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#241c17]/80"
            />

            {/* Sliding Needle Marker */}
            <div
              data-testid="fishing-cursor-needle"
              data-pct={cursorPct.toFixed(1)}
              style={{ left: `${cursorPct}%` }}
              className="pointer-events-none absolute inset-y-0 w-2 -translate-x-1/2 border border-[#241c17] bg-[#faf7f0]"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#574b42]">
            <span>MISS</span>
            <span className="text-[#286044]">{isKo ? '■ 캐치 구간' : '■ CATCH'}</span>
            <span className="text-[#704c24]">{isKo ? '■ 퍼펙트' : '■ PERFECT'}</span>
            <span>MISS</span>
          </div>
        </div>

        {/* Result Banner (after tap) */}
        {lastResult && (
          <div
            data-testid="fishing-result-banner"
            role="status"
            aria-live="polite"
            data-quality={lastResult.quality}
            className={`mt-3 border px-3 py-2 text-center text-xs font-bold ${
              lastResult.quality === 'perfect'
                ? 'border-[#cfc3b5] bg-[#f5eee3] text-[#704c24]'
                : lastResult.quality === 'good'
                  ? 'border-[#365f4d] bg-[#eaf3ee] text-[#286044]'
                  : 'border-[#d7a9a6] bg-[#f8ebe7] text-[#852229]'
            }`}
          >
            {isKo ? lastResult.labelKo : lastResult.labelEn}
          </div>
        )}

        {/* Primary Action Button */}
        <div className="mt-3.5 flex gap-2">
          {phase === 'sliding' ? (
            <button
              type="button"
              data-testid="fishing-catch-btn"
              onClick={handleCatch}
              className={`${overlayPrimary} flex min-h-[50px] flex-1 cursor-pointer items-center justify-center gap-2 text-sm`}
            >
              <Fish className="h-4 w-4" aria-hidden="true" />
              <span>
                {isKo ? '지금 캐치!' : 'CATCH NOW!'}
                <span className="hidden sm:inline"> (SPACE)</span>
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="fishing-recast-btn"
                onClick={handleCastAgain}
                className={`${overlayPrimary} flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 text-xs`}
              >
                <Fish className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  {isKo
                    ? `다음 단계 도전 (${nextSpec.tier}단계 · ${nextSpec.rewardMultLabel})`
                    : `Next Cast (Tier ${nextSpec.tier} · ${nextSpec.rewardMultLabel})`}
                </span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`${overlaySecondary} flex min-h-[48px] cursor-pointer items-center justify-center px-4 text-xs`}
              >
                {isKo ? '닫기' : 'Close'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

BoatFishingModal.displayName = 'BoatFishingModal';
