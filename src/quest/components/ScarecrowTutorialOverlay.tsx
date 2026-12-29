import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, Clock, HelpCircle, Sparkles } from 'lucide-react';
import { RedModalCloseButton } from './RedModalCloseButton';
import type { ElwinFacilityId, QuestLang } from '../types';

export type TutorialMode = 'field' | 'tower' | 'village';

export const TUTORIAL_STEP_AUTO_MS = 5000;

export const TUTORIAL_DONE_KEYS: Record<TutorialMode, string> = {
  field: 'snshero_quest_tut_field_v1',
  tower: 'snshero_quest_tut_tower_v1',
  village: 'snshero_quest_tut_village_v1',
};

export function isTutorialDone(mode: TutorialMode): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(TUTORIAL_DONE_KEYS[mode]) === 'done';
  } catch {
    return false;
  }
}

export function markTutorialDone(mode: TutorialMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TUTORIAL_DONE_KEYS[mode], 'done');
  } catch {
    // ignore
  }
}

export function resetAllTutorials(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.values(TUTORIAL_DONE_KEYS)) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}

export interface TutorialStepDef {
  id: string;
  selector?: string;
  facilityId?: ElwinFacilityId | 'story_npc';
  titleKo: string;
  titleEn: string;
  bodyKo: string;
  bodyEn: string;
  highlightNoteKo?: string;
  highlightNoteEn?: string;
}

const FIELD_TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'field_intro',
    selector: '[data-testid="quest-auto-toggle"]',
    titleKo: '입문 특훈 · AUTO 자동 진행',
    titleEn: 'Starter Training · AUTO Mode',
    bodyKo:
      '눈히어로는 ① 필드 탐험 → ② 타워 보스전 → ③ 엘윈 기지마을 성장 3단계로 진행돼. EP 1 클리어 전까지는 AUTO 모드가 고정돼 이동·사냥·보스전까지 알아서 이어가!',
    bodyEn:
      'SNSHero flows through Field Exploration → Tower Boss Battles → Elwin Village Growth. Until EP 1 is cleared, AUTO stays ON to handle movement, combat, and bosses automatically!',
    highlightNoteKo: 'EP 1 클리어 후 언제든 수동/AUTO 자유 전환!',
    highlightNoteEn: 'Free manual/AUTO toggle unlocks after EP 1!',
  },
  {
    id: 'field_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: '1줄 스킬·대시 & 터치 물약 오브',
    titleEn: '1-Row Skills & Dash · Orb Potions',
    bodyKo:
      '하단 중앙에서 4개 스킬과 회피 대시를 쓰고(PC: 1~4, Space), 양쪽 HP·MP 오브를 직접 터치하면 즉시 물약을 마실 수 있어!',
    bodyEn:
      'Cast 4 skills and Dash in the bottom bar (PC: 1–4, Space), and tap the HP or MP orb directly to drink potions anytime!',
  },
  {
    id: 'field_portal',
    selector: '[data-testid="quest-portal-btn"]',
    titleKo: '기지마을 · 장비 강화 · 전체 지도',
    titleEn: 'Base Village · Upgrades · World Map',
    bodyKo:
      '푸른 포털로 엘윈 기지마을에 들어가 장비 강화·마을 경영(농사/채광/무역)을 할 수 있고, 우상단 메뉴에서 지도·인벤토리·보급소(광고제거)를 열 수 있어!',
    bodyEn:
      'Use the portal to visit Elwin Village for Gear Upgrades & Town Management (Farming/Mining/Trade), and open the top-right menu for Map, Inventory, and Supply Shop!',
  },
];

const TOWER_TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'tower_intro',
    selector: '[data-testid="arena-center-status"]',
    titleKo: '타워 웨이브 격파 & 보스전',
    titleEn: 'Tower Waves & Stage Boss',
    bodyKo:
      '몰려오는 적을 처치해 경험치 보석으로 스킬을 각성하고, 타이머 종료 시 등장하는 보스를 쓰러뜨리면 클리어! EP 1 클리어 전까지는 AUTO가 안전하게 진행해 줘.',
    bodyEn:
      'Defeat waves, collect EXP gems to awaken skills, and beat the boss when the countdown hits 0s! AUTO guides you safely until EP 1 is cleared.',
  },
  {
    id: 'tower_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: '스킬·대시 & HP/MP 물약 오브',
    titleEn: 'Skills, Dash & Tap Orb Potions',
    bodyKo:
      '하단 스킬과 대시로 보스 공격을 피하고, 체력·마나가 부족할 땐 양쪽 HP·MP 오브를 직접 터치해 즉시 회복해!',
    bodyEn:
      'Dodge boss attacks with Dash, fire skills from the bottom bar, and tap the HP or MP orb directly for instant potions!',
  },
  {
    id: 'tower_slot',
    selector: '[data-testid="tower-slot-lever-btn"]',
    titleKo: '100% 발동 4대 영웅 필살기',
    titleEn: '100% Hero Ultimate Lever',
    bodyKo:
      '10초마다 필살기를 누르면 카단(3초 무적 방패)·실리아(3초 회복 순풍)·이그니스(3초 화염 운석)·그림리(3초 지진 둔화) 중 하나가 실패 없이 즉시 발동돼!',
    bodyEn:
      'Every 10s, trigger Kadan (3s Shield), Celia (3s Heal Wind), Ignis (3s Meteors), or Grimli (3s Quake Slow) with 0% failure!',
    highlightNoteKo: '완료 시 AUTO 전투가 바로 이어집니다!',
    highlightNoteEn: 'AUTO combat resumes right away!',
  },
];

function buildVillageSteps(): TutorialStepDef[] {
  return [
    {
      id: 'village_intro',
      titleKo: '엘윈 기지마을에 오신 것을 환영합니다!',
      titleEn: 'Welcome to Elwin Base Village!',
      bodyKo:
        '이곳은 모험을 정비하는 거점이야. 대장간·무기고·성진의 제단에서 장비를 강화하고, 마을 경영(주민 고용·농사·채광·무역)으로 골드와 전설 장비를 얻을 수 있어!',
      bodyEn:
        'Your adventure hub! Upgrade gear at the Blacksmith, Armory, and Star Altar, and manage your town (Hire Workers · Farming · Mining · Trade) for Gold and legendary loot!',
    },
    {
      id: 'village_blacksmith',
      facilityId: 'armory',
      titleKo: '장비 강화 & 성진의 제단',
      titleEn: 'Blacksmith & Star Altar',
      bodyKo:
        '전투에서 모은 골드로 대장간·무기고·성진의 제단에서 공격력과 방어력을 영구 강화해 보스에 도전해 봐!',
      bodyEn:
        'Spend Gold at the Blacksmith, Armory, and Star Altar to permanently boost Attack and Defense before boss fights!',
    },
    {
      id: 'village_story_npc',
      facilityId: 'story_npc',
      titleKo: '연대기 · 마을 경영 · 미니게임',
      titleEn: 'Chronicles · Town Management · Minigames',
      bodyKo:
        '마을 곳곳을 거니는 NPC들과 대화하고, 기지마을 경영소에서 주민을 고용해 농사·채광·무역을 시작해 봐!',
      bodyEn:
        'Chat with strolling villagers and visit the Town Hall to hire workers for Farming, Mining, and Trade!',
    },
  ];
}

export interface ScarecrowTutorialOverlayProps {
  mode: TutorialMode;
  lang: QuestLang;
  onFocusFacility?: (facilityId: ElwinFacilityId | 'story_npc' | null) => void;
  onGetFacilityRect?: (facilityId: ElwinFacilityId | 'story_npc') => SpotlightRect | null;
  onFinish: (opts: { launchTower?: boolean; enableAuto?: boolean; skipped?: boolean }) => void;
}

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const ScarecrowTutorialOverlay: React.FC<ScarecrowTutorialOverlayProps> = ({
  mode,
  lang,
  onFocusFacility,
  onGetFacilityRect,
  onFinish,
}) => {
  const isKo = lang === 'ko';
  const titleId = useId();
  const [steps] = useState<TutorialStepDef[]>(() =>
    mode === 'field'
      ? FIELD_TUTORIAL_STEPS
      : mode === 'tower'
        ? TOWER_TUTORIAL_STEPS
        : buildVillageSteps(),
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [remainMs, setRemainMs] = useState<number>(TUTORIAL_STEP_AUTO_MS);

  const currentStep = steps[Math.min(stepIdx, steps.length - 1)];
  const isLast = stepIdx >= steps.length - 1;
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const onFocusRef = useRef(onFocusFacility);
  const onGetRectRef = useRef(onGetFacilityRect);
  onFocusRef.current = onFocusFacility;
  onGetRectRef.current = onGetFacilityRect;

  // Focus village camera onto the highlighted building when in village mode
  useEffect(() => {
    if (mode !== 'village') return;
    onFocusRef.current?.(currentStep?.facilityId ?? null);
  }, [mode, currentStep?.facilityId]);

  useEffect(() => {
    if (mode !== 'village') return;
    return () => {
      onFocusRef.current?.(null);
    };
  }, [mode]);

  // Measure target element bounding box relative to this fixed overlay's actual containing block
  useLayoutEffect(() => {
    const toLocalRect = (r: SpotlightRect, pad = 0): SpotlightRect => {
      const ov = overlayRef.current?.getBoundingClientRect();
      const ox = ov ? ov.left : 0;
      const oy = ov ? ov.top : 0;
      return {
        left: Math.max(4, Math.round(r.left - ox - pad)),
        top: Math.max(4, Math.round(r.top - oy - pad)),
        width: Math.round(r.width + pad * 2),
        height: Math.round(r.height + pad * 2),
      };
    };

    const measure = () => {
      if (mode === 'village' && currentStep?.facilityId) {
        onFocusRef.current?.(currentStep.facilityId);
        const facRect = onGetRectRef.current?.(currentStep.facilityId) ?? null;
        setRect(facRect ? toLocalRect(facRect, 0) : null);
        return;
      }

      if (!currentStep?.selector) {
        setRect(null);
        return;
      }

      const el = document.querySelector(currentStep.selector);
      if (!el) {
        setRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) {
        setRect(null);
        return;
      }
      setRect(toLocalRect({ left: r.left, top: r.top, width: r.width, height: r.height }, 6));
    };

    measure();
    const raf = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 120);
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.removeEventListener('resize', measure);
    };
  }, [mode, currentStep]);

  const handleNext = () => {
    if (!isLast) {
      setStepIdx((i) => i + 1);
      return;
    }
    markTutorialDone(mode);
    if (mode === 'field') {
      onFinish({ launchTower: true, enableAuto: true, skipped: false });
    } else if (mode === 'tower') {
      onFinish({ enableAuto: true, skipped: false });
    } else {
      onFinish({ skipped: false });
    }
  };

  const handleNextRef = useRef(handleNext);
  handleNextRef.current = handleNext;

  // 5-second auto-advance timer on every tutorial step (pauses while tab is hidden)
  useEffect(() => {
    let fired = false;
    let elapsedMs = 0;
    let lastTickAt = Date.now();
    setRemainMs(TUTORIAL_STEP_AUTO_MS);
    const id = window.setInterval(() => {
      const now = Date.now();
      if (document.hidden) {
        lastTickAt = now;
        return;
      }
      elapsedMs += Math.max(0, now - lastTickAt);
      lastTickAt = now;
      const left = Math.max(0, TUTORIAL_STEP_AUTO_MS - elapsedMs);
      setRemainMs(left);
      if (left <= 0 && !fired) {
        fired = true;
        window.clearInterval(id);
        handleNextRef.current();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [mode, stepIdx]);

  const remainSec = Math.max(1, Math.ceil(remainMs / 1000));
  const remainPct = Math.max(0, Math.min(100, (remainMs / TUTORIAL_STEP_AUTO_MS) * 100));

  const handleSkip = () => {
    markTutorialDone(mode);
    onFinish({ skipped: true, enableAuto: mode === 'field' || mode === 'tower' });
  };

  const handleSkipRef = useRef(handleSkip);
  handleSkipRef.current = handleSkip;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkipRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Move card to top when spotlighting middle/lower targets (village buildings, mid-screen controls, or bottom HUD) so it never overlaps the target or mid-screen floating buttons
  const placeCardTop =
    Boolean(rect) &&
    typeof window !== 'undefined' &&
    rect!.top + rect!.height > window.innerHeight * 0.45;
  const isMidScreenTarget = Boolean(rect) && rect!.top < 440;
  const cardPositionClass = placeCardTop
    ? isMidScreenTarget
      ? 'top-[12px] sm:top-[68px]'
      : 'top-[68px] sm:top-[76px]'
    : 'bottom-[96px] sm:bottom-[104px]';
  const badgeHorizClass =
    rect && typeof window !== 'undefined'
      ? rect.left < 72
        ? 'left-0'
        : rect.left + rect.width > window.innerWidth - 72
          ? 'right-0'
          : 'left-1/2 -translate-x-1/2'
      : 'left-1/2 -translate-x-1/2';
  const showBadgeBelow = Boolean(rect) && (rect!.top <= 44 || placeCardTop);
  const badgeAlignClass = showBadgeBelow
    ? `${badgeHorizClass} -bottom-8`
    : `${badgeHorizClass} -top-8`;

  return (
    <div
      ref={overlayRef}
      data-testid="scarecrow-tutorial-overlay"
      data-tutorial-mode={mode}
      data-tutorial-step={currentStep.id}
      className="fixed inset-0 z-[70] font-mono"
    >
      {/* Dimmed backdrop when no target rect is focused */}
      {!rect && <div className="fixed inset-0 bg-[#241c17]/68 backdrop-blur-[2px]" />}

      {/* Spotlight Cutout Ring + Bouncing Arrow */}
      {rect && (
        <div
          aria-hidden="true"
          data-testid="scarecrow-spotlight-ring"
          style={{
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(5, 6, 12, 0.74)',
          }}
          className="pointer-events-none fixed z-[71] rounded-sm border-2 border-amber-300 transition-all duration-200"
        >
          <div className="absolute -inset-1.5 rounded-sm border border-yellow-300/75" />
          <div
            className={`absolute rounded-sm border border-[#9c7432] bg-[#faf7f0] px-2 py-0.5 text-[10px] font-black text-[#704c24] whitespace-nowrap shadow-lg ${badgeAlignClass}`}
          >
            {showBadgeBelow ? '▲ ' : '▼ '}
            {isKo ? '여기를 확인!' : 'LOOK HERE!'}
          </div>
        </div>
      )}

      {/* Scarecrow Speech Bubble Card — compact auto-height without dead whitespace */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="scarecrow-tutorial-card"
        className={`fixed inset-x-3 ${cardPositionClass} z-[75] mx-auto flex h-auto min-h-[212px] max-h-[68dvh] w-auto max-w-md flex-col overflow-hidden rounded-sm border border-[#a58c69] bg-[#faf7f0] p-3 text-[#241c17] shadow-2xl sm:inset-x-4 sm:p-4`}
      >
        <div className="flex min-h-0 flex-1 items-start gap-3">
          {/* Scarecrow NPC Portrait */}
          <div className="relative h-14 w-14 shrink-0 overflow-hidden border border-[#a58c69] bg-[#eee3ce] sm:h-16 sm:w-16">
            <img
              src="/quest-assets/webtoon/actors/scarecrow.webp"
              alt={isKo ? '허수아비 교관' : 'Scarecrow Instructor'}
              width={64}
              height={64}
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
            <span className="absolute right-0 bottom-0 bg-amber-500 px-1 text-[8px] font-black text-black">
              NPC
            </span>
          </div>

          <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-black text-[#805531] tabular-nums">
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isKo ? '허수아비 교관' : 'Scarecrow Guide'} · {stepIdx + 1}/{steps.length}
                </span>
              </div>
              <RedModalCloseButton
                testId="scarecrow-tutorial-skip"
                onClick={handleSkip}
                ariaLabel={isKo ? '튜토리얼 닫기' : 'Close tutorial'}
                title={isKo ? '튜토리얼 닫기 (건너뛰기)' : 'Close Tutorial (Skip)'}
              />
            </div>

            <div className="mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
              <h3
                id={titleId}
                data-testid="scarecrow-tutorial-title"
                className="text-xs font-black sm:text-sm"
              >
                {isKo ? currentStep.titleKo : currentStep.titleEn}
              </h3>
              <p
                data-testid="scarecrow-tutorial-body"
                className="mt-1 text-[11px] leading-snug text-[#635340] sm:text-xs sm:leading-relaxed"
              >
                {isKo ? currentStep.bodyKo : currentStep.bodyEn}
              </p>

              {(currentStep.highlightNoteKo || currentStep.highlightNoteEn) && (
                <div className="mt-2 border border-[#a6b194] bg-[#e5ebdb] px-2.5 py-1.5 text-[11px] font-bold text-[#365f4d]">
                  {isKo ? currentStep.highlightNoteKo : currentStep.highlightNoteEn}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5-Second Auto-Advance Countdown Bar */}
        <div
          role="timer"
          data-testid="scarecrow-tutorial-timer"
          data-remain-sec={remainSec}
          className="mt-2.5 shrink-0 space-y-1 border-t border-[#d5c8b0] pt-2"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-[#704c24] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#a12f35]" aria-hidden="true" />
              <span>
                {isLast
                  ? isKo
                    ? `${remainSec}초 후 튜토리얼 자동 완료`
                    : `Auto-completing in ${remainSec}s`
                  : isKo
                    ? `${remainSec}초 후 다음으로 자동 이동`
                    : `Auto-advancing in ${remainSec}s`}
              </span>
            </span>
            <span className="text-[#a12f35]">{remainSec}s</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden border border-[#cfc3b5] bg-[#f5eee3]">
            <div
              className="h-full bg-[#a12f35] transition-[width] duration-100 motion-reduce:transition-none"
              style={{ width: `${remainPct}%` }}
            />
          </div>
        </div>

        {/* Footer Controls */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="bq-row flex min-h-11 items-center gap-1 px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a7849] disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>{isKo ? '이전' : 'Back'}</span>
          </button>

          <button
            type="button"
            data-testid="scarecrow-tutorial-next"
            onClick={handleNext}
            className="bq-btn-red flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
          >
            {isLast ? (
              mode === 'field' ? (
                <>
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isKo ? `AUTO 켜고 타워 튜토리얼로! (${remainSec}s)` : `Enable AUTO & Go to Tower! (${remainSec}s)`}</span>
                </>
              ) : mode === 'tower' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isKo ? `완료 · AUTO로 전투 계속! (${remainSec}s)` : `Done · Fight in AUTO! (${remainSec}s)`}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{isKo ? `마을 안내 완료! (${remainSec}s)` : `Village Tour Complete! (${remainSec}s)`}</span>
                </>
              )
            ) : (
              <>
                <span>{isKo ? `다음 (${remainSec}s)` : `Next (${remainSec}s)`}</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
