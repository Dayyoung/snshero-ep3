import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, FastForward, Sparkles } from 'lucide-react';
import { getStageTitle } from '../storyCampaign';
import { getDiaUiVfxUrl } from '../../dia/diaUiVfxAssets';
import type { QuestLang } from '../types';

export interface ActDef {
  act: 1 | 2 | 3 | 4;
  startEp: number;
  endEp: number;
  titleKo: string;
  titleEn: string;
  subKo: string;
  subEn: string;
}

export const QUEST_ACTS: ActDef[] = [
  {
    act: 1,
    startEp: 1,
    endEp: 10,
    titleKo: '엘윈 마을과 설원의 각성',
    titleEn: 'Awakening of Elwin Village',
    subKo: '작은 방패에 새겨진 백은의 맹세, 카단의 대장정이 시작된다',
    subEn: 'A silver vow forged in Elwin Village begins the great journey',
  },
  {
    act: 2,
    startEp: 11,
    endEp: 20,
    titleKo: '붉은 궁정과 반역의 불꽃',
    titleEn: 'The Red Palace & Rebel Flame',
    subKo: '황실의 그림자를 뚫고 네 영웅의 의지가 하나로 맞물린다',
    subEn: 'Cutting through royal shadows as four heroes unite their blades',
  },
  {
    act: 3,
    startEp: 21,
    endEp: 30,
    titleKo: '어둠의 미궁과 고대 유적',
    titleEn: 'Labyrinth of Shadows & Ancient Ruins',
    subKo: '심연의 봉인이 풀리고 잠든 성물의 진실이 모습을 드러낸다',
    subEn: 'Ancient seals shatter and forgotten relics awaken in the abyss',
  },
  {
    act: 4,
    startEp: 31,
    endEp: 40,
    titleKo: '심연의 왕좌와 최후의 방패',
    titleEn: 'Throne of the Abyss & Eternal Shield',
    subKo: '세계의 운명을 건 최후의 결전, 영원한 여명이 밝아온다',
    subEn: 'The final clash for the realm as dawn pierces the endless night',
  },
];

export function getActDef(actNumber: number): ActDef {
  return QUEST_ACTS.find((a) => a.act === actNumber) || QUEST_ACTS[0];
}

export interface ActFloralTitleBannerProps {
  actNumber: 1 | 2 | 3 | 4;
  lang: QuestLang;
  autoPlay: boolean;
  onComplete: () => void;
}

/**
 * Centered floral ornamental frame announcing the start of an Act (including Act 1 start).
 */
export const ActFloralTitleBanner: React.FC<ActFloralTitleBannerProps> = ({
  actNumber,
  lang,
  autoPlay,
  onComplete,
}) => {
  const isKo = lang === 'ko';
  const act = getActDef(actNumber);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [secondsLeft, setSecondsLeft] = useState(3);

  useEffect(() => {
    const startAt = Date.now();
    const totalMs = 3200;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startAt;
      const rem = Math.max(0, Math.ceil((totalMs - elapsed) / 1000));
      setSecondsLeft(rem);
      if (elapsed >= totalMs) {
        window.clearInterval(interval);
        onCompleteRef.current();
      }
    }, 150);
    return () => window.clearInterval(interval);
  }, [actNumber]);

  return (
    <div
      role="dialog"
      aria-modal="false"
      data-testid="quest-act-floral-banner"
      onClick={() => onCompleteRef.current()}
      className="pointer-events-none fixed inset-0 z-[72] flex items-center justify-center bg-transparent px-3 py-4 font-mono sm:p-4"
    >
      <div
        className="pointer-events-auto relative flex w-full max-w-md cursor-pointer flex-col items-center px-6 py-5 text-center text-white sm:px-8 sm:py-6"
        style={{
          background:
            'linear-gradient(180deg, rgba(16, 11, 8, 0) 0%, rgba(16, 11, 8, 0.86) 14%, rgba(16, 11, 8, 0.9) 86%, rgba(16, 11, 8, 0) 100%)',
          textShadow: '0 2px 10px rgba(0,0,0,0.95), 0 0 18px rgba(0,0,0,0.85)',
        }}
      >
        {/* Bespoke Google Flow Nano Banana 3 Antique Gold Filigree Crest Divider */}
        <img
          src={getDiaUiVfxUrl('ui_act_divider_gold')}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none mb-2 h-11 w-60 object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)] sm:h-12 sm:w-72"
        />

        <div className="inline-flex items-center gap-1.5 rounded-sm border border-amber-200/50 bg-[#1a120c]/90 px-3 py-1 text-[11px] font-black tracking-[0.2em] text-amber-100 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-yellow-200" aria-hidden="true" />
          <span>{isKo ? `ACT ${act.act} 시작` : `ACT ${act.act} BEGINS`}</span>
        </div>

        <h2 className="mt-2.5 text-xl font-black tracking-tight text-white sm:text-3xl">
          {isKo ? act.titleKo : act.titleEn}
        </h2>
        <p className="mt-1.5 max-w-[30ch] text-xs font-bold leading-relaxed text-amber-50/95 sm:max-w-[36ch] sm:text-sm">
          {isKo ? act.subKo : act.subEn}
        </p>
        <div className="mt-2 text-[11px] font-extrabold tracking-wider text-amber-200/95 sm:text-xs">
          {isKo ? `제${act.startEp}화 ~ 제${act.endEp}화` : `Episodes ${act.startEp} – ${act.endEp}`}
        </div>

        <img
          src={getDiaUiVfxUrl('ui_act_divider_gold')}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="pointer-events-none mt-2 h-9 w-52 -scale-y-100 object-contain opacity-90 drop-shadow-[0_3px_10px_rgba(0,0,0,0.92)] sm:h-10 sm:w-60"
        />

        <div className="mt-2 text-[10px] font-bold text-amber-100/85 tabular-nums">
          {isKo
            ? `${autoPlay ? '자동 진행 중 · ' : ''}${secondsLeft}초 후 계속 (터치 시 즉시 진행)`
            : `${autoPlay ? 'AUTO · ' : ''}Continues in ${secondsLeft}s (Tap to skip)`}
        </div>
      </div>
    </div>
  );
};

export interface ActSummaryWebtoonModalProps {
  completedAct: 1 | 2 | 3;
  nextAct: 2 | 3 | 4;
  lang: QuestLang;
  autoPlay: boolean;
  onProceed: () => void;
}

/**
 * Displays a 10-episode summary webtoon recap in a fullscreen ending-style cinematic slideshow
 * before transitioning to the next Act.
 */
export const ActSummaryWebtoonModal: React.FC<ActSummaryWebtoonModalProps> = ({
  completedAct,
  nextAct,
  lang,
  autoPlay,
  onProceed,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const prevDef = getActDef(completedAct);
  const nextDef = getActDef(nextAct);
  const firedRef = useRef(false);
  const onProceedRef = useRef(onProceed);
  onProceedRef.current = onProceed;
  const [slideIdx, setSlideIdx] = useState(0);

  const episodeCards = useMemo(
    () =>
      Array.from({ length: 10 }, (_, idx) => {
        const ep = prevDef.startEp + idx;
        const pad = String(ep).padStart(2, '0');
        return {
          ep,
          imgUrl: `/webtoon-v2/${isKo ? 'ko' : 'en'}/ep${pad}/slice_01.webp`,
          title: getStageTitle(ep, isKo),
        };
      }),
    [prevDef.startEp, isKo],
  );

  const slideDurationMs = useMemo(() => {
    if (typeof window === 'undefined') return 1800;
    const raw = new URLSearchParams(window.location.search).get('actSummarySec');
    const sec = raw ? Number(raw) : NaN;
    if (!Number.isNaN(sec) && sec > 0 && sec <= 120) {
      return Math.max(80, Math.round((sec * 1000) / episodeCards.length));
    }
    return 1800;
  }, [episodeCards.length]);

  const handleFinish = useCallback(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    onProceedRef.current();
  }, []);

  // Reset slide index when completedAct changes
  useEffect(() => {
    firedRef.current = false;
    setSlideIdx(0);
  }, [completedAct]);

  // Auto-advance slides with Ken Burns pacing (pauses while tab is hidden)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setSlideIdx((prev) => {
        const next = prev + 1;
        if (next >= episodeCards.length) {
          window.clearInterval(id);
          window.setTimeout(() => handleFinish(), 120);
          return prev;
        }
        return next;
      });
    }, slideDurationMs);
    return () => window.clearInterval(id);
  }, [slideDurationMs, episodeCards.length, handleFinish]);

  // Escape key skips slideshow immediately to the next Act
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFinish]);

  const activeCard = episodeCards[Math.min(episodeCards.length - 1, Math.max(0, slideIdx))];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="quest-act-summary-webtoon"
      className="fixed inset-0 z-[72] flex flex-col items-center justify-center bg-[#060812]/95 p-3 text-center font-mono sm:p-5"
    >
      <div className="relative flex w-full max-w-2xl flex-col items-center gap-3.5">
        <div className="w-full overflow-hidden rounded-sm border-2 border-amber-400/50 bg-[#0d101b] shadow-2xl">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-black">
            {episodeCards.map((card, idx) =>
              idx <= slideIdx + 1 ? (
                <img
                  key={card.ep}
                  src={card.imgUrl}
                  decoding="async"
                  aria-hidden={idx !== slideIdx}
                  alt={isKo ? `제${card.ep}화 · ${card.title}` : `Episode ${card.ep} · ${card.title}`}
                  className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 motion-reduce:transition-none ${
                    idx === slideIdx
                      ? 'scale-105 opacity-100 motion-reduce:scale-100'
                      : 'scale-100 opacity-0'
                  }`}
                />
              ) : null,
            )}

            <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/55 to-transparent" />

            <div className="absolute right-2.5 top-2.5 flex items-center gap-2">
              <span className="rounded-sm border border-amber-400/40 bg-black/80 px-2.5 py-1 text-[11px] font-bold tabular-nums text-amber-300">
                {slideIdx + 1} / {episodeCards.length}
              </span>
              <button
                type="button"
                data-testid="quest-act-summary-skip-btn"
                onClick={handleFinish}
                aria-label={isKo ? '요약 건너뛰고 다음 액트 시작' : 'Skip summary & start next Act'}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-sm border border-amber-300/70 bg-black/82 px-3.5 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/25"
              >
                <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isKo ? '건너뛰기' : 'Skip'}</span>
              </button>
            </div>
          </div>

          {/* Dedicated dark cinema letterbox below 16:9 art so webtoon panel stays 100% unobstructed */}
          <div aria-live="polite" className="border-t border-amber-400/35 bg-[#0c0e17] px-4 py-3 text-left sm:px-5 sm:py-3.5">
            <div className="text-[10px] font-black tracking-widest text-amber-400 uppercase sm:text-[11px]">
              {isKo
                ? `ACT ${completedAct} 요약 · 제${activeCard.ep}화`
                : `ACT ${completedAct} RECAP · EP ${activeCard.ep}`}
            </div>
            <h2 id={titleId} className="mt-0.5 truncate text-base font-black text-white sm:text-xl">
              {activeCard.title}
            </h2>
            <div className="mt-0.5 truncate text-xs font-medium text-slate-300 sm:text-sm">
              {isKo
                ? `ACT ${completedAct} · ${prevDef.titleKo}`
                : `ACT ${completedAct} · ${prevDef.titleEn}`}
            </div>
          </div>
        </div>

        {/* 10-Slide Progress Bar */}
        <div className="flex w-full items-center gap-1 px-1" aria-hidden="true">
          {episodeCards.map((card, idx) => (
            <div
              key={card.ep}
              className={`h-1.5 flex-1 rounded-sm transition-colors ${
                idx <= slideIdx ? 'bg-amber-400' : 'bg-white/20'
              }`}
            />
          ))}
        </div>

        {/* Controls & Next Act CTA */}
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-center gap-2 sm:justify-start">
            <button
              type="button"
              data-testid="quest-act-summary-prev-slide-btn"
              disabled={slideIdx <= 0}
              onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
              aria-label={isKo ? '이전 장면' : 'Previous scene'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-white/25 bg-black/70 px-3 text-xs font-bold text-white/90 hover:bg-white/15 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="quest-act-summary-next-slide-btn"
              disabled={slideIdx >= episodeCards.length - 1}
              onClick={() => setSlideIdx((p) => Math.min(episodeCards.length - 1, p + 1))}
              aria-label={isKo ? '다음 장면' : 'Next scene'}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm border border-white/25 bg-black/70 px-3 text-xs font-bold text-white/90 hover:bg-white/15 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-left text-xs font-semibold text-amber-200/85">
              {isKo
                ? `${autoPlay ? '자동 진행 · ' : ''}종료 시 ACT ${nextAct} 자동 시작`
                : `${autoPlay ? 'AUTO · ' : ''}ACT ${nextAct} starts automatically`}
            </span>
          </div>

          <button
            type="button"
            data-testid="quest-act-summary-next-btn"
            onClick={handleFinish}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-sm border border-amber-300/70 bg-amber-500/20 px-4 text-xs font-black text-amber-200 hover:bg-amber-500/35"
          >
            <FastForward className="h-4 w-4" aria-hidden="true" />
            <span>
              {isKo
                ? `ACT ${nextAct} 바로 시작 (${nextDef.startEp}화~)`
                : `Start ACT ${nextAct} (EP ${nextDef.startEp}+)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
