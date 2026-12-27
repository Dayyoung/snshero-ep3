import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Gift, Megaphone, Sparkles } from 'lucide-react';
import type { QuestLang } from '../types';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlayPrimary,
  overlaySection,
} from './QuestOverlayPanel';

export const SANTA_GOBLIN_EVENT_DISMISSED_KEY = 'snshero_santa_goblin_event_dismissed_v1';

interface SantaGoblinEventModalProps {
  lang: QuestLang;
  onClose: (dontShowAgain: boolean) => void;
}

const LATEST_PATCH_ITEMS = [
  {
    tagKo: '타워 VFX',
    tagEn: 'TOWER VFX',
    titleKo: '트레이서 스타일 대시 잔상 & 빙결 결정 강화',
    titleEn: 'Tracer-Style Dash Afterimages & Ice Shard VFX',
    descKo:
      '타워 모드 대시 시 6단계 시공간 잔상·에너지 리본과 쿨타임 수치(%)가 표시되며, 얼음 작렬 빙결 결정 연출이 강화되었습니다.',
    descEn:
      'Tower dash now leaves 6-step chrono afterimages, light ribbons, and a cooldown % readout, alongside enhanced Ice Blast frost shards.',
  },
  {
    tagKo: '제단 자동 정비',
    tagEn: 'STAR ALTAR',
    titleKo: '연속 사망 시 성진의 제단 세트 효과 자동 구매',
    titleEn: 'Auto-Buy Class Set Imprints on Consecutive Deaths',
    descKo:
      '2연속 사망 후 엘윈 성진의 제단 자동 정비 시 보유 골드(금고 포함)로 직업별 세트 영구 각인까지 자동 구매합니다.',
    descEn:
      'Pit-stops at Elwin Star Altar after 2+ consecutive deaths now also purchase Class Set Imprints automatically when gold permits.',
  },
  {
    tagKo: '필드 모션',
    tagEn: 'FIELD IDLE',
    titleKo: '카단·실리아 필드 정지 숨쉬기 동작 추가',
    titleEn: 'Kadan & Celia Field Idle Breathing Animation',
    descKo:
      '필드 및 엘윈 허브에서 정지 상태일 때도 그림리·이그니스처럼 카단과 실리아가 자연스럽게 숨쉬는 동작을 표현합니다.',
    descEn:
      'Kadan and Celia now feature natural foot-anchored idle breathing in Field Mode and Elwin Hub, matching Grimli and Ignis.',
  },
  {
    tagKo: 'UI 편의성',
    tagEn: 'UI POLISH',
    titleKo: '스킬트리 연결선·단축키 K·인벤토리 가독성 개선',
    titleEn: 'Skill Tree Arrows, Hotkey K & Inventory Readability',
    descKo:
      '스킬트리 화살표–텍스트 겹침을 해소하고 단축키 K(기존 T와 병행)를 추가했으며, 장착 장비명 2줄 표시와 허리띠 안내를 정비했습니다.',
    descEn:
      'Fixed skill-tree arrow/label overlap, added K hotkey support alongside T, and improved equipped gear names & belt hints.',
  },
] as const;

export const SantaGoblinEventModal: React.FC<SantaGoblinEventModalProps> = ({
  lang,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const checkboxId = useId();
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [slideIndex, setSlideIndex] = useState<0 | 1>(0);
  const touchStartXRef = useRef<number | null>(null);

  const handleClose = () => {
    onClose(dontShowAgain);
  };

  const goPrev = () => setSlideIndex((prev) => (prev === 0 ? 1 : 0));
  const goNext = () => setSlideIndex((prev) => (prev === 1 ? 0 : 1));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSlideIndex(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlideIndex(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (deltaX <= -40) {
      setSlideIndex(1);
    } else if (deltaX >= 40) {
      setSlideIndex(0);
    }
  };

  return (
    <div
      data-testid="santa-goblin-event-modal"
      className="fixed inset-0 z-[80] flex h-[100dvh] items-center justify-center bg-[#241c17]/60 p-2.5 font-mono sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={handleClose}
        className="flex max-h-[90dvh] max-w-xl flex-col overflow-hidden rounded-sm"
      >
        <QuestOverlayClose
          testId="santa-event-close-btn"
          onClick={handleClose}
          label={isKo ? '닫기' : 'Close'}
        />

        {/* Slide Switcher Tabs (Event / Latest Patch Notice) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#ded3c7] bg-[#f5eee3] px-3 py-1.5 pr-16 sm:px-4 sm:py-2">
          <div className="flex items-center gap-1.5" role="tablist" aria-label={isKo ? '이벤트 및 공지 슬라이드' : 'Event and Notice Slides'}>
            <button
              type="button"
              role="tab"
              aria-selected={slideIndex === 0}
              data-testid="santa-event-tab-event"
              onClick={() => setSlideIndex(0)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-black transition-colors ${
                slideIndex === 0
                  ? 'border-[#a12f35] bg-[#a12f35] text-[#faf7f0]'
                  : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42] hover:bg-[#efe6d8]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isKo ? '이벤트' : 'Event'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={slideIndex === 1}
              data-testid="santa-event-tab-patch"
              onClick={() => setSlideIndex(1)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-black transition-colors ${
                slideIndex === 1
                  ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                  : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42] hover:bg-[#efe6d8]'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isKo ? '패치 공지' : 'Patch Notes'}</span>
            </button>
          </div>
          <span className="shrink-0 text-[11px] font-black text-[#6b6058] tabular-nums">
            {slideIndex + 1} / 2
          </span>
        </div>

        {/* Carousel Track (Swipe + Arrow Navigation) */}
        <div
          className="relative min-h-0 flex-1 overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="flex h-full w-full transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${slideIndex * 100}%)` }}
          >
            {/* SLIDE 1: Santa Goblin Winter Event */}
            <div
              data-testid="santa-event-slide-0"
              aria-hidden={slideIndex !== 0}
              className="flex h-full w-full shrink-0 flex-col overflow-y-auto overscroll-contain"
            >
              {/* Hero 16:9 Nano Banana 3 Event Banner */}
              <div className="relative w-full shrink-0 overflow-hidden border-b border-[#cfc3b5] bg-[#1b2230]">
                <img
                  src="/quest-assets/events/santa_goblin_event_banner.webp"
                  alt={
                    isKo
                      ? '산타 고블린과 무지개 동산 포탈 이벤트 배너'
                      : 'Santa Goblin and Whimsydale Rainbow Portal Event Banner'
                  }
                  data-testid="santa-event-banner-img"
                  decoding="async"
                  className="aspect-video w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-sm border border-[#fef08a]/70 bg-[#a12f35] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#faf7f0]">
                  <Sparkles className="h-3 w-3 text-[#fde047]" aria-hidden="true" />
                  <span>{isKo ? '겨울 특별 이벤트' : 'WINTER EVENT'}</span>
                </div>
              </div>

              {/* Event Description & Rewards */}
              <div className="space-y-3 p-3.5 sm:p-5">
                <div className="space-y-1">
                  <h2
                    id={slideIndex === 0 ? titleId : undefined}
                    className="flex items-center gap-1.5 text-base font-black tracking-tight text-[#241c17] sm:text-lg"
                  >
                    <Gift className="h-4 w-4 shrink-0 text-[#a12f35]" aria-hidden="true" />
                    <span>
                      {isKo
                        ? '산타 고블린 출몰 이벤트!'
                        : 'Santa Goblin Event!'}
                    </span>
                  </h2>
                  <p className="text-xs leading-relaxed text-[#574b42]">
                    {isKo
                      ? '필드 전장을 누비는 산타 고블린을 만나 처치하면 무지개 동산 타워모드와 강력한 2배 드랍 축복이 열립니다!'
                      : 'Encounter and defeat the Santa Goblin roaming the battlefield to unlock Whimsydale Tower Mode and double your item drop rate!'}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className={`${overlaySection} rounded-sm p-2.5 space-y-1`}>
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#a12f35]">
                      <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isKo ? '무지개 동산 타워모드' : 'Whimsydale Tower Mode'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#574b42]">
                      {isKo
                        ? '산타 고블린 처치 시 비밀의 무지개 동산 차원문이 즉시 개방됩니다.'
                        : 'Slaying a Santa Goblin opens the secret Whimsydale Rainbow Portal.'}
                    </p>
                  </div>

                  <div className={`${overlaySection} rounded-sm p-2.5 space-y-1`}>
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#365f4d]">
                      <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isKo ? '아이템 드랍 확률 2배' : '2x Item Drop Rate'}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#574b42]">
                      {isKo
                        ? '필드·상자·타워·무지개 동산에서 아이템 드랍 확률이 2배로 증가합니다.'
                        : 'Doubles item drop chances across fields, chests, towers, and Whimsydale.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 2: Latest Patch Notes Notice */}
            <div
              data-testid="santa-event-slide-1"
              aria-hidden={slideIndex !== 1}
              className="flex h-full w-full shrink-0 flex-col overflow-y-auto overscroll-contain"
            >
              {/* Patch Notice Header Banner */}
              <div className="relative shrink-0 border-b border-[#cfc3b5] bg-gradient-to-br from-[#241c17] via-[#34261e] to-[#1f342a] px-4 py-4 text-[#faf7f0] sm:px-5 sm:py-5">
                <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-sm border border-[#86efac]/60 bg-[#365f4d] px-2 py-0.5 text-[10px] font-black tracking-wider text-[#f0fdf4]">
                  <Megaphone className="h-3 w-3 text-[#bbf7d0]" aria-hidden="true" />
                  <span>{isKo ? '공지사항 · 최신 패치노트' : 'NOTICE · LATEST PATCH'}</span>
                </div>
                <h2
                  id={slideIndex === 1 ? titleId : undefined}
                  className="text-base font-black tracking-tight text-[#faf7f0] sm:text-lg"
                >
                  {isKo
                    ? '최신 업데이트 변경사항 안내'
                    : 'Latest Update & Patch Highlights'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#e6dacb]">
                  {isKo
                    ? '전투 손맛과 디아블로 2 감성 UI·VFX가 대폭 개선되었습니다.'
                    : 'Combat feel, Diablo 2 VFX polish, and quality-of-life improvements are now live.'}
                </p>
              </div>

              {/* Patch Change List */}
              <div className="space-y-2 p-3.5 sm:p-5">
                {LATEST_PATCH_ITEMS.map((item, idx) => (
                  <div
                    key={idx}
                    className={`${overlaySection} rounded-sm p-2.5 space-y-1`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-sm bg-[#241c17] px-1.5 py-0.5 text-[9px] font-black tracking-wider text-[#fde68a]">
                        {isKo ? item.tagKo : item.tagEn}
                      </span>
                      <span className="text-xs font-black text-[#241c17]">
                        {isKo ? item.titleKo : item.titleEn}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#574b42]">
                      {isKo ? item.descKo : item.descEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Slide Controls + Dot Indicators (Zero text overlap on mobile!) */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#ded3c7]/70 bg-[#faf7f0] px-3 py-1 sm:px-5">
          <button
            type="button"
            data-testid="santa-event-prev-btn"
            onClick={goPrev}
            aria-label={isKo ? '이전 슬라이드' : 'Previous slide'}
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-2.5 text-[11px] font-black text-[#241c17] transition hover:bg-[#ebe1d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{isKo ? '이전' : 'Prev'}</span>
          </button>

          <div className="flex items-center justify-center gap-2">
            {([0, 1] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={
                  idx === 0
                    ? isKo
                      ? '1번 슬라이드: 산타 고블린 이벤트'
                      : 'Slide 1: Santa Goblin Event'
                    : isKo
                      ? '2번 슬라이드: 최신 패치 공지'
                      : 'Slide 2: Latest Patch Notes'
                }
                className="flex min-h-[44px] min-w-[28px] items-center justify-center"
              >
                <span
                  className={`block h-2 rounded-full transition-all ${
                    slideIndex === idx
                      ? idx === 0
                        ? 'w-6 bg-[#a12f35]'
                        : 'w-6 bg-[#365f4d]'
                      : 'w-2 bg-[#cfc3b5] hover:bg-[#9c8f82]'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            data-testid="santa-event-next-btn"
            onClick={goNext}
            aria-label={isKo ? '다음 슬라이드 (최신 패치 공지)' : 'Next slide (Patch Notes)'}
            className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-sm border border-[#cfc3b5] bg-[#f5eee3] px-2.5 text-[11px] font-black text-[#241c17] transition hover:bg-[#ebe1d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
          >
            <span className="hidden sm:inline">{isKo ? '다음' : 'Next'}</span>
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {/* Footer: Don't Show Again Checkbox + Confirm CTA (44px+ Touch Targets) */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-[#ded3c7] bg-[#f5eee3] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3">
          <label
            htmlFor={checkboxId}
            className="flex min-h-[44px] cursor-pointer select-none items-center gap-2 text-xs font-bold text-[#241c17]"
          >
            <input
              id={checkboxId}
              type="checkbox"
              data-testid="santa-event-dont-show-checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="h-5 w-5 shrink-0 cursor-pointer accent-[#a12f35]"
            />
            <span>{isKo ? '다시 보지 않기' : "Don't show again"}</span>
          </label>

          <button
            type="button"
            data-testid="santa-event-confirm-btn"
            onClick={handleClose}
            className={`${overlayPrimary} w-full px-4 text-xs font-black sm:w-auto`}
          >
            {isKo ? '확인하고 모험 시작' : "Got It, Let's Play!"}
          </button>
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
