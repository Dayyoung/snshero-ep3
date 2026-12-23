import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, FastForward, Sparkles, X } from 'lucide-react';
import { getStageTitle } from '../storyCampaign';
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
      className="pointer-events-none fixed inset-0 z-[72] flex items-center justify-center bg-transparent p-4 font-mono"
    >
      <div className="pointer-events-auto relative flex w-full max-w-md cursor-pointer flex-col items-center bg-transparent px-4 py-3 text-center text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.95),0_0_20px_rgba(0,0,0,0.85)]">
        {/* Corner & Top/Bottom Botanical Floral Frame SVGs (luminous white-gold overlay) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 280 44"
          className="pointer-events-none mb-2 h-9 w-64 text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
          fill="none"
        >
          <path d="M20 22 C65 6, 105 6, 140 22 C175 6, 215 6, 260 22" stroke="currentColor" strokeWidth="1.6" />
          <path d="M36 26 C75 36, 108 34, 140 22 C172 34, 205 36, 244 26" stroke="#fde68a" strokeWidth="1.2" opacity="0.9" />
          <circle cx="140" cy="18" r="5" fill="#fde047" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="131" cy="14" r="3.2" fill="#ffffff" />
          <circle cx="149" cy="14" r="3.2" fill="#ffffff" />
          <circle cx="133" cy="24" r="3" fill="#fef08a" />
          <circle cx="147" cy="24" r="3" fill="#fef08a" />
          <circle cx="76" cy="14" r="3" fill="#ffffff" />
          <circle cx="204" cy="14" r="3" fill="#ffffff" />
          <circle cx="24" cy="22" r="2.6" fill="#fde047" />
          <circle cx="256" cy="22" r="2.6" fill="#fde047" />
        </svg>

        <div className="inline-flex items-center gap-1.5 border border-white/45 bg-black/25 px-3 py-0.5 text-[11px] font-black tracking-[0.22em] text-white uppercase">
          <Sparkles className="h-3.5 w-3.5 text-yellow-200" aria-hidden="true" />
          <span>{isKo ? `ACT ${act.act} 시작` : `ACT ${act.act} BEGINS`}</span>
        </div>

        <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
          {isKo ? act.titleKo : act.titleEn}
        </h2>
        <p className="mt-1.5 text-xs font-bold leading-relaxed text-white/95 sm:text-sm">
          {isKo ? act.subKo : act.subEn}
        </p>
        <div className="mt-2 text-xs font-extrabold text-white/90">
          {isKo ? `제${act.startEp}화 ~ 제${act.endEp}화` : `Episodes ${act.startEp} – ${act.endEp}`}
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 280 40"
          className="pointer-events-none mt-2 h-8 w-64 text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
          fill="none"
        >
          <path d="M24 18 C72 34, 108 32, 140 18 C172 32, 208 34, 256 18" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="140" cy="20" r="4.5" fill="#fde047" stroke="#ffffff" strokeWidth="1.3" />
          <circle cx="129" cy="22" r="2.8" fill="#ffffff" />
          <circle cx="151" cy="22" r="2.8" fill="#ffffff" />
          <circle cx="84" cy="27" r="2.5" fill="#ffffff" />
          <circle cx="196" cy="27" r="2.5" fill="#ffffff" />
        </svg>

        <div className="mt-2 text-[10px] font-bold text-white/85 tabular-nums">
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
 * Displays a 10-episode summary webtoon recap strip before transitioning to the next Act.
 */
export const ActSummaryWebtoonModal: React.FC<ActSummaryWebtoonModalProps> = ({
  completedAct,
  nextAct,
  lang,
  autoPlay,
  onProceed,
}) => {
  const isKo = lang === 'ko';
  const prevDef = getActDef(completedAct);
  const nextDef = getActDef(nextAct);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const onProceedRef = useRef(onProceed);
  onProceedRef.current = onProceed;
  const [autoCountdown, setAutoCountdown] = useState(6);

  const episodeCards = Array.from({ length: 10 }, (_, idx) => {
    const ep = prevDef.startEp + idx;
    const pad = String(ep).padStart(2, '0');
    return {
      ep,
      imgUrl: `/webtoon-v2/${isKo ? 'ko' : 'en'}/ep${pad}/slice_01.webp`,
      title: getStageTitle(ep, isKo),
    };
  });

  useEffect(() => {
    if (!autoPlay) return;
    let remaining = 6;
    setAutoCountdown(6);
    const id = window.setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollBy({ top: 150, behavior: 'smooth' });
      }
      remaining -= 1;
      setAutoCountdown(Math.max(0, remaining));
      if (remaining <= 0) {
        window.clearInterval(id);
        onProceedRef.current();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [autoPlay, completedAct]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="quest-act-summary-webtoon"
      className="fixed inset-0 z-[72] flex items-center justify-center bg-[#18120e]/82 p-2.5 font-mono sm:p-5"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col border-2 border-[#9a7849] bg-[#faf7f0] text-[#241c17] shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] bg-[#f1eadf] px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-[#a12f35] uppercase">
              <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isKo
                  ? `ACT ${completedAct} 요약 웹툰 (제${prevDef.startEp}~${prevDef.endEp}화)`
                  : `ACT ${completedAct} SUMMARY WEBTOON (EP ${prevDef.startEp}–${prevDef.endEp})`}
              </span>
            </div>
            <h2 className="truncate text-sm font-black text-[#241c17] sm:text-base">
              {isKo ? prevDef.titleKo : prevDef.titleEn}
            </h2>
          </div>
          <button
            type="button"
            data-testid="quest-act-summary-skip-btn"
            onClick={() => onProceedRef.current()}
            aria-label={isKo ? '요약 건너뛰고 다음 액트 시작' : 'Skip summary & start next Act'}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-[#cfc3b5] bg-[#faf7f0] px-2.5 text-xs font-bold text-[#241c17] hover:bg-[#f1eadf]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#241c17]/95 p-3 sm:p-4"
        >
          {episodeCards.map((card) => (
            <div
              key={card.ep}
              className="overflow-hidden border border-[#9a7849]/70 bg-[#faf7f0]"
            >
              <div className="flex items-center justify-between border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-1.5 text-xs font-black text-[#704c24]">
                <span>{isKo ? `제${card.ep}화` : `Episode ${card.ep}`}</span>
                <span className="truncate pl-2 text-[#241c17]">{card.title}</span>
              </div>
              <img
                src={card.imgUrl}
                alt={card.title}
                loading="lazy"
                className="aspect-[16/9] w-full bg-[#18120e] object-cover"
              />
            </div>
          ))}
        </div>

        <div className="flex shrink-0 flex-col gap-2 border-t border-[#ded3c7] bg-[#f1eadf] p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[11px] font-bold text-[#574b42]">
            {isKo
              ? `다음 여정: ACT ${nextAct} · ${nextDef.titleKo}`
              : `Next Chapter: ACT ${nextAct} · ${nextDef.titleEn}`}
            {autoPlay && (
              <span className="ml-2 font-black text-[#a12f35] tabular-nums">
                ({autoCountdown}s AUTO)
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="quest-act-summary-next-btn"
            onClick={() => onProceedRef.current()}
            className="flex min-h-[46px] items-center justify-center gap-1.5 border border-[#704c24] bg-[#a12f35] px-4 text-xs font-black text-[#faf7f0] hover:bg-[#86272c]"
          >
            <FastForward className="h-4 w-4" aria-hidden="true" />
            <span>
              {isKo
                ? `ACT ${nextAct} 시작 (${nextDef.startEp}화~)`
                : `Start ACT ${nextAct} (EP ${nextDef.startEp}+)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
