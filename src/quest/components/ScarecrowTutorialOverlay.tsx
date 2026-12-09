import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, HelpCircle, Sparkles } from 'lucide-react';
import { RedModalCloseButton } from './RedModalCloseButton';
import { ELWIN_HUB_FACILITIES, ELWIN_HUB_STORY_NPC } from '../elwinHubData';
import type { ElwinFacilityId, QuestLang } from '../types';

export type TutorialMode = 'field' | 'tower' | 'village';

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
    titleKo: '에피소드 0 · 허수아비 교관의 특훈',
    titleEn: 'Episode 0 · Scarecrow Instructor',
    bodyKo:
      '반가워, 카단! 본격적인 모험을 떠나기 전에 화면의 모든 버튼 사용법을 허수아비 교관이 하나씩 짚어줄게.',
    bodyEn:
      'Welcome, Kadan! Before heading into adventure, I will spotlight every button on your screen one by one.',
  },
  {
    id: 'field_status',
    selector: '[data-testid="quest-unified-topleft-hud"]',
    titleKo: '영웅 상태 & 인벤토리',
    titleEn: 'Hero Status & Inventory',
    bodyKo:
      '현재 환생 횟수, 진행 중인 에피소드, 레벨, 동료, 보유 골드가 표시돼. 이 카드를 누르면 언제든 인벤토리와 장비 강화 창이 열려!',
    bodyEn:
      'Shows your reincarnation, episode, level, companions, and Gold. Tap this card anytime to open Inventory & Gear Upgrade!',
  },
  {
    id: 'field_online',
    selector: '[data-testid="quest-online-warp-btn"]',
    titleKo: '실시간 접속 모험가 목록',
    titleEn: 'Live Online Adventurers',
    bodyKo:
      '지금 함께 모험 중인 다른 플레이어들을 확인할 수 있어. 클릭해서 함께 사냥하거나 1:1 PK 결투를 신청해 봐!',
    bodyEn:
      'See other adventurers currently online. Tap to warp and hunt together or challenge them to a live PK duel!',
  },
  {
    id: 'field_weather',
    selector: '[data-testid="quest-time-weather-badge"]',
    titleKo: '월드 시간대 · 날씨 표시',
    titleEn: 'World Time & Weather',
    bodyKo:
      '엘윈 대륙의 낮과 밤, 눈·비·안개 같은 실시간 날씨 변화를 한눈에 확인할 수 있어.',
    bodyEn:
      'Tracks Elwin Continent day/night cycles and dynamic weather effects in real time.',
  },
  {
    id: 'field_portal',
    selector: '[data-testid="quest-portal-btn"]',
    titleKo: '엘윈 기지마을 포털',
    titleEn: 'Elwin Base Village Portal',
    bodyKo:
      '푸른 포털을 누르면 언제든 엘윈 기지마을로 이동해 은행, 무기고, 보급소, 도서관, 오락실 등 모든 시설을 이용할 수 있어!',
    bodyEn:
      'Tap the portal to travel to Elwin Base Village for the Bank, Armory, Supply Shop, Library, Arcade, and more!',
  },
  {
    id: 'field_menu',
    selector: '[data-testid="quest-hamburger-btn"]',
    titleKo: '메뉴 · 보급소 · 도움말(?)',
    titleEn: 'Menu · Supply Shop · Help (?)',
    bodyKo:
      '인벤토리, 전체 지도, 성물 도감, 보급소(광고제거·스킨), 소리/언어 설정이 모여 있어. 메뉴 안의 ? 버튼으로 이 튜토리얼을 언제든 다시 볼 수 있지!',
    bodyEn:
      'Opens Inventory, World Map, Relics, Supply Shop (No Ads & Skins), Sound/Language, and the ? button to replay this tutorial anytime!',
  },
  {
    id: 'field_vehicle',
    selector: '[data-testid="quest-vehicle-bar"]',
    titleKo: '4종 탈것 퀵바',
    titleEn: '4-Vehicle Quick-Mount Bar',
    bodyKo:
      '말, 마차, 선박, 패러글라이더를 원탭으로 타고 내리며 넓은 오픈월드를 빠르게 탐험할 수 있어.',
    bodyEn:
      'Mount or dismount Horse, Carriage, Ship, and Paraglider with one tap to traverse the open world faster.',
  },
  {
    id: 'field_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: 'HP/MP 오브 · 스킬 · 물약 · 대시',
    titleEn: 'HP/MP Orbs · Skills · Potions · Dash',
    bodyKo:
      '하단 바에서 체력/마나 상태를 보고 스킬(1~4), 물약(Q/E), 회피 대시(Space/Shift)를 즉시 발동할 수 있어.',
    bodyEn:
      'Monitor HP & MP orbs and cast active skills (1–4), potions (Q/E), and evasive Dash (Space/Shift) from the bottom bar.',
  },
  {
    id: 'field_auto',
    selector: '[data-testid="quest-auto-toggle"]',
    titleKo: '필수 당부: AUTO 자동 성장 모드!',
    titleEn: 'Essential Tip: Turn ON AUTO Mode!',
    bodyKo:
      '가장 중요한 당부야! 캐릭터 자동 성장을 원하면 AUTO 모드는 꼭 켜라! 이동, 사냥, 보스전, 레벨업까지 카단이 스스로 척척 성장해!',
    bodyEn:
      'Most important rule: If you want automatic character growth, ALWAYS keep AUTO mode ON! Kadan will automatically hunt, level up, and progress!',
    highlightNoteKo: '★ 캐릭터 자동 성장을 원하면 AUTO 모드는 꼭 켜세요!',
    highlightNoteEn: '★ Keep AUTO mode ON for effortless automatic growth!',
  },
];

const TOWER_TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'tower_intro',
    titleKo: '허수아비의 타워 모드 가이드',
    titleEn: 'Scarecrow Tower Mode Guide',
    bodyKo:
      '타워 전투에 온 걸 환영해! 여기서는 몰려오는 적들을 물리치고 보스를 격파해야 해. 타워의 모든 버튼을 빠르게 알려줄게!',
    bodyEn:
      'Welcome to Tower Mode! Survive enemy waves and defeat the stage boss. Let me spotlight every button here!',
  },
  {
    id: 'tower_status',
    selector: '[data-testid="quest-unified-topleft-hud"]',
    titleKo: '전투 현황 & 인벤토리',
    titleEn: 'Battle Status & Inventory',
    bodyKo:
      '현재 층수/에피소드, 레벨, 참전 동료, 획득 골드를 확인하고 클릭해 장비를 즉시 점검할 수 있어.',
    bodyEn:
      'Check current floor/episode, level, active companions, and Gold. Tap to inspect your gear anytime.',
  },
  {
    id: 'tower_timer',
    selector: '[data-testid="arena-center-status"]',
    titleKo: '보스 등장 카운트다운',
    titleEn: 'Boss Countdown Timer',
    bodyKo:
      '남은 시간이 0초가 되면 스테이지 보스가 출현해! 보스를 쓰러뜨리면 타워 클리어 보상과 전리품을 획득해.',
    bodyEn:
      'When the timer hits 0s, the Stage Boss appears! Defeat the boss to claim victory loot and clear the floor.',
  },
  {
    id: 'tower_retreat',
    selector: '[data-testid="arena-retreat-btn"]',
    titleKo: '전장 퇴각 버튼',
    titleEn: 'Retreat Button',
    bodyKo:
      '정비가 필요할 때 X 버튼을 누르면 즉시 필드나 마을로 안전하게 복귀할 수 있어.',
    bodyEn:
      'Tap X anytime if you want to safely retreat back to the open world or village.',
  },
  {
    id: 'tower_auto',
    selector: '[data-testid="arena-auto-btn"]',
    titleKo: '타워 AUTO 자동 전투',
    titleEn: 'Tower AUTO Battle',
    bodyKo:
      'AUTO를 켜면 회피, 공격, 레벨업 스킬 선택까지 자동으로 진행돼. 튜토리얼이 끝나면 자동으로 켜줄게!',
    bodyEn:
      'With AUTO ON, movement, dodging, combat, and level-up skill picks happen automatically. I will enable it for you right after this!',
  },
  {
    id: 'tower_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: '전투 스킬 · 물약 · 대시',
    titleEn: 'Combat Skills · Potions · Dash',
    bodyKo:
      '위급할 때 물약(Q/E)으로 회복하고 대시(Space/Shift)로 보스 공격을 피해봐!',
    bodyEn:
      'Use HP/MP potions (Q/E) and Dash (Space/Shift) to dodge heavy boss attacks!',
  },
  {
    id: 'tower_slot',
    selector: '[data-testid="tower-slot-lever-btn"]',
    titleKo: '필살기 레버 (단축키 5)',
    titleEn: 'Ultimate Lever (Key 5)',
    bodyKo:
      '마지막 핵심! 10초마다 무료로 필살기 레버를 당겨봐 — 카단·실리아·이그니스 필살기 발동, 공격력 +45% 버프, 체력 회복까지 한 번에 터져! 자, 이제 AUTO 모드로 멋지게 싸워보자!',
    bodyEn:
      'Final key button! Pull the free ultimate lever every 10s to unleash Hero Ultimates (Kadan/Silia/Ignis), +45% ATK surge, or instant healing! Now let us fight in AUTO mode!',
    highlightNoteKo: '★ 완료 시 AUTO 모드로 자동 전투가 바로 이어집니다!',
    highlightNoteEn: '★ AUTO mode will activate automatically when you finish!',
  },
];

function buildVillageSteps(): TutorialStepDef[] {
  const intro: TutorialStepDef = {
    id: 'village_intro',
    titleKo: '엘윈 기지마을 건물 안내',
    titleEn: 'Elwin Base Village Tour',
    bodyKo:
      '엘윈 기지마을에 처음 왔구나! 허수아비 교관이 마을의 모든 건물을 하나씩 비춰주며 소개해 줄게.',
    bodyEn:
      'Welcome to Elwin Base Village! Let me spotlight and introduce every building in town for you.',
  };

  const facilitySteps: TutorialStepDef[] = ELWIN_HUB_FACILITIES.map((fac) => ({
    id: `village_${fac.id}`,
    facilityId: fac.id,
    titleKo: `${fac.labelKo} (${fac.npcNameKo})`,
    titleEn: `${fac.labelEn} (${fac.npcNameEn})`,
    bodyKo: fac.descKo,
    bodyEn: fac.descEn,
  }));

  const storyStep: TutorialStepDef = {
    id: 'village_story_npc',
    facilityId: 'story_npc',
    titleKo: `${ELWIN_HUB_STORY_NPC.roleKo} (${ELWIN_HUB_STORY_NPC.nameKo})`,
    titleEn: `${ELWIN_HUB_STORY_NPC.roleEn} (${ELWIN_HUB_STORY_NPC.nameEn})`,
    bodyKo: ELWIN_HUB_STORY_NPC.descKo,
    bodyEn: ELWIN_HUB_STORY_NPC.descEn,
  };

  return [intro, ...facilitySteps, storyStep];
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
  const [steps] = useState<TutorialStepDef[]>(() =>
    mode === 'field'
      ? FIELD_TUTORIAL_STEPS
      : mode === 'tower'
        ? TOWER_TUTORIAL_STEPS
        : buildVillageSteps(),
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);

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

  const handleSkip = () => {
    markTutorialDone(mode);
    onFinish({ skipped: true, enableAuto: mode === 'tower' });
  };

  // Move card to top when spotlighting middle/lower village buildings so it never covers the target
  const placeCardTop =
    mode === 'village' &&
    Boolean(rect) &&
    typeof window !== 'undefined' &&
    (rect!.top + rect!.height > window.innerHeight * 0.50);
  const cardPositionClass = placeCardTop
    ? 'top-[68px] sm:top-[76px]'
    : 'bottom-[92px] sm:bottom-[104px]';

  return (
    <div
      ref={overlayRef}
      data-testid="scarecrow-tutorial-overlay"
      data-tutorial-mode={mode}
      data-tutorial-step={currentStep.id}
      className="fixed inset-0 z-[70] font-mono"
    >
      {/* Dimmed backdrop when no target rect is focused */}
      {!rect && <div className="fixed inset-0 bg-black/72" />}

      {/* Spotlight Cutout Ring + Bouncing Arrow */}
      {rect && (
        <div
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
          <div className="absolute -inset-1.5 animate-pulse rounded-sm border-2 border-yellow-300/75" />
          <div
            className={`absolute left-1/2 -translate-x-1/2 rounded-sm border border-amber-300 bg-[#1a1209] px-2 py-0.5 text-[10px] font-black text-amber-200 whitespace-nowrap shadow-lg ${
              rect.top > 44 ? '-top-8' : '-bottom-8'
            }`}
          >
            {rect.top > 44 ? '▼ ' : '▲ '}
            {isKo ? '여기를 확인!' : 'LOOK HERE!'}
          </div>
        </div>
      )}

      {/* Scarecrow Speech Bubble Card */}
      <div
        data-testid="scarecrow-tutorial-card"
        className={`fixed inset-x-3 ${cardPositionClass} z-[75] mx-auto w-auto max-w-md border-2 border-amber-400/90 bg-[#17120d]/96 p-3.5 text-[#fdfcfc] shadow-2xl sm:inset-x-4 sm:p-4`}
      >
        <div className="flex items-start gap-3">
          {/* Scarecrow NPC Portrait */}
          <div className="relative h-14 w-14 shrink-0 overflow-hidden border-2 border-amber-400/80 bg-[#261c12] sm:h-16 sm:w-16">
            <img
              src="/quest-assets/webtoon/actors/scarecrow.webp"
              alt={isKo ? '허수아비 교관' : 'Scarecrow Instructor'}
              className="h-full w-full object-cover object-top"
            />
            <span className="absolute right-0 bottom-0 bg-amber-500 px-1 text-[8px] font-black text-black">
              NPC
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-black text-amber-300">
                <HelpCircle className="h-3.5 w-3.5" />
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

            <h3
              data-testid="scarecrow-tutorial-title"
              className="mt-1 text-xs font-black text-amber-100 sm:text-sm"
            >
              {isKo ? currentStep.titleKo : currentStep.titleEn}
            </h3>
            <p
              data-testid="scarecrow-tutorial-body"
              className="mt-1 text-[11px] leading-relaxed text-stone-200 sm:text-xs"
            >
              {isKo ? currentStep.bodyKo : currentStep.bodyEn}
            </p>

            {(currentStep.highlightNoteKo || currentStep.highlightNoteEn) && (
              <div className="mt-2 border border-emerald-400/60 bg-emerald-950/75 px-2.5 py-1.5 text-[11px] font-black text-emerald-200">
                {isKo ? currentStep.highlightNoteKo : currentStep.highlightNoteEn}
              </div>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="flex min-h-[44px] items-center gap-1 rounded-sm border border-stone-700 bg-stone-900 px-3 text-xs font-bold text-stone-300 disabled:opacity-35 hover:bg-stone-800"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{isKo ? '이전' : 'Back'}</span>
          </button>

          <button
            type="button"
            data-testid="scarecrow-tutorial-next"
            onClick={handleNext}
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-sm border border-amber-300 bg-amber-700 px-4 text-xs font-black text-white shadow-md transition hover:bg-amber-600 active:scale-[0.99]"
          >
            {isLast ? (
              mode === 'field' ? (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{isKo ? 'AUTO 켜고 타워 튜토리얼로!' : 'Enable AUTO & Go to Tower!'}</span>
                </>
              ) : mode === 'tower' ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isKo ? '완료 · AUTO로 전투 계속!' : 'Done · Fight in AUTO!'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isKo ? '마을 안내 완료!' : 'Village Tour Complete!'}</span>
                </>
              )
            ) : (
              <>
                <span>{isKo ? '다음' : 'Next'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
