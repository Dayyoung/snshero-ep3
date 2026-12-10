import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RedModalCloseButton } from './RedModalCloseButton';
import type { QuestLang } from '../types';

export type FishingCatchQuality = 'perfect' | 'good' | 'miss';

export interface BoatFishingModalProps {
  lang: QuestLang;
  onAttempt: (quality: FishingCatchQuality) => {
    quality: FishingCatchQuality;
    labelKo: string;
    labelEn: string;
  };
  onClose: () => void;
}

interface RoundConfig {
  targetCenter: number; // 24..76 (%)
  goodHalfWidth: number; // +/- 6.5% (13% total green zone)
  perfectHalfWidth: number; // +/- 2.2% (4.4% gold sweet spot)
  speedPctPerSec: number; // cursor travel speed (% per sec)
}

function rollRoundConfig(): RoundConfig {
  return {
    targetCenter: Math.round(24 + Math.random() * 52),
    goodHalfWidth: 6.5,
    perfectHalfWidth: 2.2,
    speedPctPerSec: 138 + Math.random() * 34,
  };
}

/**
 * NBA Free-Throw style horizontal sliding timing bar for boat fishing.
 * The player must stop the fast-oscillating needle inside the narrow green/gold zone.
 */
export const BoatFishingModal: React.FC<BoatFishingModalProps> = ({
  lang,
  onAttempt,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const [round, setRound] = useState<RoundConfig>(() => rollRoundConfig());
  const [phase, setPhase] = useState<'sliding' | 'resolved'>('sliding');
  const [cursorPct, setCursorPct] = useState<number>(8);
  const [lastResult, setLastResult] = useState<{
    quality: FishingCatchQuality;
    label: string;
  } | null>(null);

  const cursorRef = useRef<number>(8);
  const dirRef = useRef<1 | -1>(1);
  const phaseRef = useRef<'sliding' | 'resolved'>('sliding');
  const roundRef = useRef<RoundConfig>(round);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    roundRef.current = round;
  }, [round]);

  // Smooth 60fps oscillating cursor
  useEffect(() => {
    if (phase !== 'sliding') return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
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
    const dist = Math.abs(pos - cfg.targetCenter);
    const quality: FishingCatchQuality =
      dist <= cfg.perfectHalfWidth
        ? 'perfect'
        : dist <= cfg.goodHalfWidth
          ? 'good'
          : 'miss';

    const outcome = onAttempt(quality);
    setLastResult({
      quality: outcome.quality,
      label: isKo ? outcome.labelKo : outcome.labelEn,
    });
  }, [isKo, onAttempt]);

  const handleCastAgain = useCallback(() => {
    const nextCfg = rollRoundConfig();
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

  const goodLeft = Math.max(0, round.targetCenter - round.goodHalfWidth);
  const goodWidth = round.goodHalfWidth * 2;
  const perfLeft = Math.max(0, round.targetCenter - round.perfectHalfWidth);
  const perfWidth = round.perfectHalfWidth * 2;

  return (
    <div
      data-testid="quest-boat-fishing-modal"
      className="pointer-events-auto fixed inset-x-0 bottom-[154px] z-50 flex justify-center px-3 sm:bottom-[166px]"
    >
      <div className="bq-parchment-sheet relative w-full max-w-md rounded-sm border-2 border-[#231e19] bg-[#ddd7c2] p-4 font-mono text-[#231e19] shadow-[6px_6px_0_#231e19]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#231e19]/25 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎣</span>
            <div>
              <div className="text-sm font-black tracking-tight text-[#231e19]">
                {isKo ? '바다 낚시 타이밍 캐치' : 'Ocean Fishing Timing Catch'}
              </div>
              <div className="text-[11px] font-bold text-[#5b5146]">
                {isKo
                  ? '녹색·황금 구간에 바늘이 올 때 정확히 누르세요!'
                  : 'Tap CATCH right inside the green/gold sweet spot!'}
              </div>
            </div>
          </div>
          <RedModalCloseButton
            onClick={onClose}
            testId="fishing-modal-close-btn"
            ariaLabel={isKo ? '낚시 닫기' : 'Close Fishing'}
          />
        </div>

        {/* NBA Free-Throw Style Horizontal Timing Bar */}
        <div className="mt-4">
          <div
            data-testid="fishing-timing-track"
            onClick={phase === 'sliding' ? handleCatch : undefined}
            className="relative h-12 w-full cursor-pointer overflow-hidden rounded-sm border-2 border-[#231e19] bg-[#231e19] select-none"
          >
            {/* Miss danger stripes */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#5c1618] via-[#2b2520] to-[#5c1618] opacity-90" />

            {/* Good Catch Zone (Green) */}
            <div
              data-testid="fishing-good-zone"
              style={{ left: `${goodLeft}%`, width: `${goodWidth}%` }}
              className="absolute inset-y-0 border-x border-[#14532d] bg-[#16a34a]"
            />

            {/* Perfect Sweet Spot (Gold) */}
            <div
              data-testid="fishing-perfect-zone"
              style={{ left: `${perfLeft}%`, width: `${perfWidth}%` }}
              className="absolute inset-y-0 border-x border-[#713f12] bg-[#facc15]"
            />

            {/* Target Center Tick */}
            <div
              style={{ left: `${round.targetCenter}%` }}
              className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#231e19]/80"
            />

            {/* Sliding Needle Marker */}
            <div
              data-testid="fishing-cursor-needle"
              data-pct={cursorPct.toFixed(1)}
              style={{ left: `${cursorPct}%` }}
              className="pointer-events-none absolute inset-y-0 w-2 -translate-x-1/2 border border-[#231e19] bg-[#fdfcfc] shadow-[0_0_8px_rgba(255,255,255,0.95)]"
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-[#5b5146]">
            <span>MISS</span>
            <span className="text-[#15803d]">{isKo ? '■ 캐치 구간' : '■ CATCH'}</span>
            <span className="text-[#a16207]">{isKo ? '■ 퍼펙트' : '■ PERFECT'}</span>
            <span>MISS</span>
          </div>
        </div>

        {/* Result Banner (after tap) */}
        {lastResult && (
          <div
            data-testid="fishing-result-banner"
            data-quality={lastResult.quality}
            className={`mt-3 rounded-sm border-2 border-[#231e19] px-3 py-2 text-center text-xs font-black ${
              lastResult.quality === 'perfect'
                ? 'bg-[#f5d27a] text-[#231e19]'
                : lastResult.quality === 'good'
                  ? 'bg-[#bbf7d0] text-[#14532d]'
                  : 'bg-[#fecaca] text-[#7f1d1d]'
            }`}
          >
            {lastResult.label}
          </div>
        )}

        {/* Primary Action Button */}
        <div className="mt-3.5 flex gap-2">
          {phase === 'sliding' ? (
            <button
              type="button"
              data-testid="fishing-catch-btn"
              onClick={handleCatch}
              className="flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-4 text-sm font-black text-[#fdfcfc] shadow-[3px_3px_0_#231e19] transition hover:bg-[#b4252a] active:translate-y-0.5 active:shadow-[1px_1px_0_#231e19]"
            >
              <span>🎣</span>
              <span>{isKo ? '지금 캐치! (SPACE)' : 'CATCH NOW! (SPACE)'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="fishing-recast-btn"
                onClick={handleCastAgain}
                className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm border-2 border-[#231e19] bg-[#9f1d20] px-4 text-xs font-black text-[#fdfcfc] shadow-[3px_3px_0_#231e19] transition hover:bg-[#b4252a]"
              >
                <span>🎣</span>
                <span>{isKo ? '다시 던지기 (SPACE)' : 'Cast Again (SPACE)'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-sm border-2 border-[#231e19] bg-[#fdfcfc] px-4 text-xs font-black text-[#231e19] hover:bg-[#f1ecdf]"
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
