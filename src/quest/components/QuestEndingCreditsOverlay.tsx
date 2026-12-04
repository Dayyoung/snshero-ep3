import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, RotateCcw, Sparkles } from 'lucide-react';
import type { QuestLang, StageClearBanner } from '../types';

const EP40_CUTSCENES = [
  '/webtoon-assets/episode_40/scene_00.webp',
  '/webtoon-assets/episode_40/scene_05.webp',
  '/webtoon-assets/episode_40/scene_12.webp',
  '/webtoon-assets/episode_40/scene_19.webp',
  '/webtoon-assets/episode_40/scene_26.webp',
  '/webtoon-assets/episode_40/scene_33.webp',
  '/webtoon-assets/episode_40/scene_40.webp',
  '/webtoon-assets/episode_40/scene_46.webp',
  '/webtoon-assets/episode_40/scene_50.webp',
  '/webtoon-assets/episode_40/scene_52.webp',
] as const;

export interface QuestEndingCreditsOverlayProps {
  lang: QuestLang;
  banner: StageClearBanner;
  level: number;
  autoPlay: boolean;
  onConfirmReincarnation: () => void;
}

export const QuestEndingCreditsOverlay: React.FC<QuestEndingCreditsOverlayProps> = ({
  lang,
  banner,
  level,
  autoPlay,
  onConfirmReincarnation,
}) => {
  const isKo = lang === 'ko';
  const [phase, setPhase] = useState<'CREDITS' | 'REINCARNATION_POPUP'>('CREDITS');
  const [slideIdx, setSlideIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState(5000);
  const firedRef = useRef(false);
  const onConfirmRef = useRef(onConfirmReincarnation);
  onConfirmRef.current = onConfirmReincarnation;

  const slideDurationMs = useMemo(() => {
    if (typeof window === 'undefined') return 1800;
    const raw = new URLSearchParams(window.location.search).get('endingCreditSec');
    const sec = raw ? Number(raw) : NaN;
    if (!Number.isNaN(sec) && sec > 0 && sec <= 120) {
      return Math.max(80, Math.round((sec * 1000) / EP40_CUTSCENES.length));
    }
    return 1800;
  }, []);

  const creditSections = useMemo(
    () => [
      {
        labelKo: '제40화 대단원 완결',
        labelEn: 'EPISODE 40 FINALE COMPLETE',
        titleKo: '엘윈마을과 카단의 여정',
        titleEn: "Elwin Village & Kadan's Journey",
        subKo: '여명에서 최후의 성채까지 이어진 40화의 서사시',
        subEn: 'A 40-Episode Open-World Saga from Dawn to Final Citadel',
      },
      {
        labelKo: '함께 싸운 동료들',
        labelEn: 'COMPANIONS OF LIGHT',
        titleKo: '카단 · 셀리아 · 이그니스 · 그림리',
        titleEn: 'Kadan · Celia · Ignis · Grimli',
        subKo: '일곱 스승과 모든 영웅들의 유산이 하나 된 승리',
        subEn: 'Six Masters and Champions united to reclaim peace',
      },
      {
        labelKo: '원작 스토리 · 오픈월드 연출',
        labelEn: 'STORY · OPEN-WORLD DIRECTION',
        titleKo: 'SNSHero 퀘스트 어드벤처',
        titleEn: 'SNSHero Quest Open-World',
        subKo: '제40화 엔딩 웹툰 시네마틱 컷신',
        subEn: 'Episode 40 Webtoon Ending Cutscene Showcase',
      },
      {
        labelKo: '새로운 윤회와 환생',
        labelEn: 'NEW REINCARNATION AWAITS',
        titleKo: '더 강해진 적들과 끝없는 성장',
        titleEn: 'Stronger Foes & Endless Growth',
        subKo: '현재 레벨과 성물·장비를 계승해 에피소드 1화부터 다시 시작!',
        subEn: 'Carry your level, relics, and gear into a fiercer cycle from Episode 1!',
      },
    ],
    [],
  );

  // Cycle EP 40 webtoon cutscene slides automatically
  useEffect(() => {
    if (phase !== 'CREDITS') return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => {
        if (prev + 1 >= EP40_CUTSCENES.length) {
          window.clearInterval(id);
          setRemainingMs(5000);
          setPhase('REINCARNATION_POPUP');
          return prev;
        }
        return prev + 1;
      });
    }, slideDurationMs);
    return () => window.clearInterval(id);
  }, [phase, slideDurationMs]);

  const handleSkipCredits = useCallback(() => {
    if (phase !== 'CREDITS') return;
    setRemainingMs(5000);
    setPhase('REINCARNATION_POPUP');
  }, [phase]);

  const handleConfirm = useCallback(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    onConfirmRef.current();
  }, []);

  // Auto-reincarnate 5s countdown once REINCARNATION_POPUP opens (guarantees smooth AUTO progression too)
  useEffect(() => {
    if (phase !== 'REINCARNATION_POPUP') return;
    const startTs = Date.now();
    const id = window.setInterval(() => {
      const elapsed = Date.now() - startTs;
      const next = Math.max(0, 5000 - elapsed);
      setRemainingMs(next);
      if (next <= 0) {
        window.clearInterval(id);
        handleConfirm();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, handleConfirm]);

  const nextReinc = Math.max(1, banner.nextReincarnation || 1);
  const activeCredit =
    creditSections[
      Math.min(
        creditSections.length - 1,
        Math.floor((slideIdx / EP40_CUTSCENES.length) * creditSections.length),
      )
    ];

  return (
    <div
      data-testid={
        phase === 'CREDITS' ? 'quest-ending-credits-overlay' : 'quest-reincarnation-modal'
      }
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060812]/95 p-4 text-center backdrop-blur-md"
    >
      {phase === 'CREDITS' ? (
        <div className="relative flex w-full max-w-2xl flex-col items-center gap-4">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border-2 border-amber-400/50 bg-black shadow-2xl">
            {EP40_CUTSCENES.map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`EP 40 ending ${idx + 1}`}
                className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${
                  idx === slideIdx ? 'scale-105 opacity-100' : 'scale-100 opacity-0'
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/40" />
            <div className="absolute right-3 top-3 flex items-center gap-2">
              <span className="rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                {slideIdx + 1} / {EP40_CUTSCENES.length}
              </span>
              <button
                type="button"
                data-testid="quest-ending-skip-btn"
                onClick={handleSkipCredits}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-amber-300/60 bg-black/75 px-3.5 py-1.5 text-xs font-black text-amber-200 hover:bg-amber-500/20"
              >
                <FastForward className="h-3.5 w-3.5" />
                <span>{isKo ? '건너뛰기' : 'Skip'}</span>
              </button>
            </div>
            <div className="absolute bottom-3 left-4 right-4 text-left">
              <div className="text-[11px] font-black tracking-widest text-amber-400 uppercase">
                {isKo ? activeCredit.labelKo : activeCredit.labelEn}
              </div>
              <div className="text-lg font-black text-white sm:text-2xl">
                {isKo ? activeCredit.titleKo : activeCredit.titleEn}
              </div>
              <div className="text-xs font-medium text-slate-200 sm:text-sm">
                {isKo ? activeCredit.subKo : activeCredit.subEn}
              </div>
            </div>
          </div>

          <div className="text-xs font-semibold text-amber-200/80">
            {isKo
              ? '엔딩 영상 종료 후 환생 안내 화면으로 자동 이동합니다.'
              : 'Reincarnation rewards & next cycle prompt will open after credits.'}
          </div>
        </div>
      ) : (
        <div className="bq-parchment-sheet relative w-full max-w-md overflow-hidden rounded-sm p-5 text-center shadow-2xl">
          <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-600/50 bg-amber-100 px-3 py-1 text-xs font-black text-amber-900">
            <Sparkles className="h-3.5 w-3.5 text-amber-700" />
            <span>
              {isKo ? `환생 ${nextReinc}회차 개방!` : `Reincarnation #${nextReinc} Unlocked!`}
            </span>
          </div>

          <h2 className="bq-text-gold text-xl font-black">
            {isKo ? '제40화 대단원 완결 · 환생 안내' : 'Episode 40 Complete · Reincarnation'}
          </h2>
          <p className="mt-1.5 text-xs font-bold text-[#3f382d]">
            {isKo ? banner.victoryMentKo : banner.victoryMentEn}
          </p>

          <div className="bq-row mt-4 space-y-2 p-3 text-left text-xs text-[#231f1a]">
            <div className="flex items-center justify-between font-extrabold text-amber-900">
              <span>{isKo ? '새 여정 회차' : 'Next Cycle'}</span>
              <span>
                {isKo
                  ? `환생 ${nextReinc}회차 · 제1화(수련장)부터 다시 시작`
                  : `NG+${nextReinc} · Restart from Episode 1`}
              </span>
            </div>
            <div className="flex items-center justify-between font-bold text-rose-800">
              <span>{isKo ? '적 강화 배율' : 'Enemy Scaling'}</span>
              <span>
                {isKo
                  ? `모든 적 체력 +${nextReinc * 45}% · 공격력 +${Math.round(nextReinc * 1.5)}`
                  : `Foes HP +${nextReinc * 45}% · ATK +${Math.round(nextReinc * 1.5)}`}
              </span>
            </div>
            <div className="flex items-center justify-between font-bold text-emerald-800">
              <span>{isKo ? '계승 · 환생 보너스' : 'Carried & Bonus'}</span>
              <span>
                {isKo
                  ? `Lv.${level} · 성물·장비 유지 (+공격 ${nextReinc * 6} · +HP ${nextReinc * 25})`
                  : `Keep Lv.${level}, Relics & Gear (+${nextReinc * 6} ATK, +${nextReinc * 25} HP)`}
              </span>
            </div>
          </div>

          <div className="mt-3 text-[11px] font-bold text-[#615643]">
            {isKo
              ? `${(remainingMs / 1000).toFixed(1)}초 후 ${autoPlay ? '자동(AUTO)으로 ' : ''}환생 1화부터 다시 시작합니다...`
              : `Restarting from Episode 1${autoPlay ? ' in AUTO mode' : ''} in ${(remainingMs / 1000).toFixed(1)}s...`}
          </div>

          <button
            type="button"
            data-testid="quest-reincarnation-confirm-btn"
            onClick={handleConfirm}
            className="bq-btn-emerald mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 px-4 text-sm font-black uppercase"
          >
            <RotateCcw className="h-4 w-4" />
            <span>
              {isKo
                ? `환생 ${nextReinc}회차 시작하기 (1화~)`
                : `Reincarnate & Start Run #${nextReinc}`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
