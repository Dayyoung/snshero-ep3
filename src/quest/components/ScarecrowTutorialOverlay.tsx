import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ChevronLeft, Clock, HelpCircle, Sparkles } from 'lucide-react';
import { RedModalCloseButton } from './RedModalCloseButton';
import { ELWIN_HUB_FACILITIES, ELWIN_HUB_STORY_NPC } from '../elwinHubData';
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
    titleKo: '에피소드 0 · 허수아비 교관의 특훈 (AUTO 강제)',
    titleEn: 'Episode 0 · Scarecrow Basic Training (AUTO Locked)',
    bodyKo:
      '반가워, 카단! 눈히어로는 ① 오픈월드 탐험 → ② 에피소드 보스/타워 전투 → ③ 엘윈 기지마을 장비 강화 3단계로 성장해. 에피소드 0 특훈 중에는 원활한 적응을 위해 AUTO 모드가 자동 고정되니, 화면 버튼들을 하나씩 편하게 익혀봐!',
    bodyEn:
      'Welcome, Kadan! SNSHero flows through 3 steps: (1) Open-World Exploration → (2) Boss/Tower Battles → (3) Elwin Village Gear Upgrades. During Episode 0 training, AUTO mode stays locked ON so you can comfortably learn every control!',
    highlightNoteKo: '★ 에피소드 0 특훈 구간(EP 1 클리어 전)에는 AUTO 모드가 자동 고정됩니다!',
    highlightNoteEn: '★ AUTO mode is locked ON throughout Episode 0 training (until EP 1 clear)!',
  },
  {
    id: 'field_quest_flow',
    titleKo: '스토리 진행 & 보스전 진입 방법',
    titleEn: 'Story Progression & Boss Battles',
    bodyKo:
      '필드의 황금 화살표와 보스 머리 위 [!] 표식을 따라가 대화를 마치고 타워 전투로 들어가면 다음 에피소드와 20종 스토리 유물이 열려. AUTO 상태에서는 길 찾기·대화·전투 진입까지 카단이 알아서 이어가!',
    bodyEn:
      'Follow golden arrows and [!] NPC/Boss markers on the field to trigger story dialogue, enter Tower boss combat, and unlock the next episode plus 20 Story Relics. In AUTO mode, Kadan handles navigation and battle entry for you!',
  },
  {
    id: 'field_status',
    selector: '[data-testid="quest-unified-topleft-hud"]',
    titleKo: '영웅 상태 · 장비 · 유물',
    titleEn: 'Hero Status · Gear · Relics',
    bodyKo:
      '현재 환생 횟수, 진행 중인 에피소드, 레벨, 동료, 보유 골드가 표시돼. 이 카드를 누르면 언제든 인벤토리에서 골드로 무기와 방어구를 업그레이드할 수 있어!',
    bodyEn:
      'Shows your reincarnation, episode, level, companions, and Gold. Tap this card anytime to open Inventory and upgrade Weapons & Armor with Gold!',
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
      '푸른 포털을 누르면 언제든 엘윈 기지마을로 이동해 은행, 무기고, 대장간, 성진의 제단, 보급소, 3D 도서관, 3D 영화관, 오락실 등 모든 시설을 이용할 수 있어!',
    bodyEn:
      'Tap the portal to travel to Elwin Base Village for the Bank, Armory, Blacksmith, Star Altar, Supply Shop, 3D Library, 3D Cinema, Arcade, and more!',
  },
  {
    id: 'field_growth_loop',
    titleKo: '적이 강할 때? 장비 강화 & 안전 부활!',
    titleEn: 'Tough Foes? Upgrade Gear & Safe Respawn!',
    bodyKo:
      '보스가 버거울 땐 무기고·대장간·성진의 제단에서 골드로 능력치를 올려봐. 설령 전투 중 쓰러져도 패널티 없이 엘윈 기지마을로 안전 복귀해 자동 강화 후 다시 도전하니 걱정 마!',
    bodyEn:
      'When a boss feels tough, spend Gold at the Armory, Blacksmith, or Star Altar. Even if defeated, you safely respawn in Elwin Base Village, auto-upgrade gear, and never lose progress!',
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
    id: 'field_world_events',
    titleKo: '30분 주기 월드 레이드 & 성체 공성전',
    titleEn: 'World Raids & Central Castle Siege',
    bodyKo:
      '상단에 월드 레이드나 성체 공성전 알림이 뜨면 터치해 즉시 참전할 수 있어. AUTO 상태에서는 이벤트 종료 후 자동으로 원래 에피소드 맵으로 돌아와 모험을 이어가!',
    bodyEn:
      'When World Raid or Castle Siege banners appear at the top, tap to join immediately. With AUTO ON, finishing a World Event automatically returns you to your active episode!',
  },
  {
    id: 'field_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: '1줄 스킬창(4스킬+대시) · HP/MP 오브 물약',
    titleEn: 'Single-Row Skill Bar (4 Skills + Dash) · Orb Potions',
    bodyKo:
      '하단 중앙 1줄 바에 4개 스킬(1~4)과 회피 대시(Space/Shift) 5개가 나란히 배치돼 있어. 양쪽 HP·MP 오브 위에 보유 물약 개수가 표시되며, HP 오브(Q)나 MP 오브(E)를 직접 누르면 즉시 물약을 마실 수 있어!',
    bodyEn:
      'The center bar puts 4 active skills (1–4) and Dash (Space/Shift) in one clean row. Potion counts appear above the HP & MP orbs—tap the HP Orb (Q) or MP Orb (E) directly to drink a potion!',
  },
  {
    id: 'field_auto',
    selector: '[data-testid="quest-auto-toggle"]',
    titleKo: '에피소드 0 특훈 · AUTO 모드 자동 고정!',
    titleEn: 'Episode 0 Training · AUTO Mode Locked ON!',
    bodyKo:
      '가장 중요한 규칙이야! 에피소드 0 특훈(EP 1 클리어 전) 동안에는 AUTO 모드가 강제로 고정돼 이동, 사냥, 보스전, 레벨업까지 스스로 진행해. EP 1을 클리어하면 그때부터 자유롭게 끄고 켤 수 있어!',
    bodyEn:
      'Most important rule: During Episode 0 training (until EP 1 is cleared), AUTO mode stays locked ON to handle movement, hunting, bosses, and leveling. After clearing EP 1, you can toggle AUTO freely!',
    highlightNoteKo: '★ EP 0 특훈 중 AUTO 자동 고정 · EP 1 클리어 후 수동 전환 해금!',
    highlightNoteEn: '★ AUTO stays locked ON in EP 0 · Free toggle unlocks after EP 1!',
  },
];

const TOWER_TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'tower_intro',
    titleKo: '허수아비의 타워 모드 가이드',
    titleEn: 'Scarecrow Tower Mode Guide',
    bodyKo:
      '타워 전투에 온 걸 환영해! 여기서는 몰려오는 적 웨이브를 막아내고 보스를 격파해야 해. 에피소드 0 특훈 중에는 타워 전투도 AUTO 모드로 안전하게 진행되며, 핵심 버튼들을 하나씩 알려줄게!',
    bodyEn:
      'Welcome to Tower Mode! Survive enemy waves and defeat the stage boss. During Episode 0 training, Tower battles also run in locked AUTO mode—let me spotlight every key UI element!',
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
    id: 'tower_levelup_skills',
    titleKo: '경험치 보석 · 레벨업 스킬 각성 & 4인 파티',
    titleEn: 'EXP Gems · Skill Awakening & 4-Hero Party',
    bodyKo:
      '적을 쓰러뜨려 경험치 보석을 모으면 레벨업과 함께 3가지 스킬 카드 중 하나를 선택해 강해져! 카단·실리아·이그니스·그림리 동료들이 함께 싸우며, AUTO 중엔 추천 스킬을 자동 선택해.',
    bodyEn:
      'Collect EXP gems to level up and pick 1 of 3 Skill Awakening cards! Fight alongside Silia, Ignis, and Grimli—AUTO mode automatically picks optimal skills for you.',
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
    titleKo: '타워 AUTO 자동 전투 (EP 0 고정)',
    titleEn: 'Tower AUTO Battle (Locked in EP 0)',
    bodyKo:
      '에피소드 0 특훈 중에는 타워 AUTO도 자동으로 고정돼 회피, 공격, 레벨업 스킬 선택까지 알아서 진행해! 튜토리얼이 끝나면 즉시 AUTO 전투가 시작돼.',
    bodyEn:
      'During Episode 0 training, Tower AUTO stays locked ON to handle movement, dodging, and skill picks! Battle resumes in AUTO right after this guide.',
  },
  {
    id: 'tower_bottom',
    selector: '[data-testid="quest-bottom-hud"]',
    titleKo: '1줄 스킬·대시 바 & HP/MP 오브 물약',
    titleEn: '1-Row Skills & Dash · Clickable Orb Potions',
    bodyKo:
      '중앙 1줄 바에서 4스킬(1~4)과 대시(Space/Shift)로 보스 공격을 피하고, 위급할 땐 양쪽 HP 오브(Q)·MP 오브(E)를 직접 클릭해 물약을 마셔 회복해 봐!',
    bodyEn:
      'Cast 4 skills (1–4) and Dash (Space/Shift) from the single center row, and tap the HP Orb (Q) or MP Orb (E) directly whenever you need an instant potion!',
  },
  {
    id: 'tower_slot',
    selector: '[data-testid="tower-slot-lever-btn"]',
    titleKo: '필살기 레버 (단축키 5)',
    titleEn: 'Ultimate Lever (Key 5)',
    bodyKo:
      '마지막 핵심! 10초마다 필살기 버튼을 누르면 실패 없이 카단(용의 숨결 · 3초 무적 보호막), 실리아(바람의 노래 · 3초 체력재생), 이그니스(운석 소환 · 3초 화염), 그림리(지면강타 · 3초 지진 둔화) 중 하나가 100% 발동돼! 자, 이제 AUTO 모드로 멋지게 싸워보자!',
    bodyEn:
      'Final key button! Press Ultimate every 10s with 0% failure to trigger Kadan (Dragon’s Breath · 3s Invulnerable Barrier), Silia (Song of the Wind · 3s HP Regen), Ignis (Meteor Summon · 3s Burn), or Grimli (Earthquake Slam · 3s Slow)! Now let us fight in AUTO mode!',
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

  // 5-second auto-advance timer on every tutorial step (advances to next step or finishes on last step)
  useEffect(() => {
    let fired = false;
    const startedAt = Date.now();
    setRemainMs(TUTORIAL_STEP_AUTO_MS);
    const id = window.setInterval(() => {
      const left = Math.max(0, TUTORIAL_STEP_AUTO_MS - (Date.now() - startedAt));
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

  // Move card to top when spotlighting middle/lower targets (village buildings, mid-screen controls, or bottom HUD) so it never overlaps the target or mid-screen floating buttons
  const placeCardTop =
    Boolean(rect) &&
    typeof window !== 'undefined' &&
    rect!.top + rect!.height > window.innerHeight * 0.45;
  const cardPositionClass = placeCardTop
    ? 'top-[68px] sm:top-[76px]'
    : 'bottom-[96px] sm:bottom-[104px]';
  const badgeAlignClass =
    rect && rect.top <= 44
      ? typeof window !== 'undefined' && rect.left > window.innerWidth * 0.5
        ? 'right-1 -bottom-7'
        : 'left-2 -bottom-7'
      : 'left-1/2 -translate-x-1/2 -top-8';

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
          <div className="absolute -inset-1.5 rounded-sm border border-yellow-300/75" />
          <div
            className={`absolute rounded-sm border border-amber-300 bg-[#1a1209] px-2 py-0.5 text-[10px] font-black text-amber-200 whitespace-nowrap shadow-lg ${badgeAlignClass}`}
          >
            {rect.top > 44 ? '▼ ' : '▲ '}
            {isKo ? '여기를 확인!' : 'LOOK HERE!'}
          </div>
        </div>
      )}

      {/* Scarecrow Speech Bubble Card — fixed box height prevents CLS on 5s auto-advance */}
      <div
        data-testid="scarecrow-tutorial-card"
        className={`fixed inset-x-3 ${cardPositionClass} z-[75] mx-auto flex h-[388px] max-h-[72dvh] w-auto max-w-md flex-col overflow-hidden border border-[#a58c69] bg-[#faf7f0] p-3 text-[#241c17] sm:inset-x-4 sm:h-[396px] sm:p-4`}
      >
        <div className="flex min-h-0 flex-1 items-start gap-3">
          {/* Scarecrow NPC Portrait */}
          <div className="relative h-14 w-14 shrink-0 overflow-hidden border border-[#a58c69] bg-[#eee3ce] sm:h-16 sm:w-16">
            <img
              src="/quest-assets/webtoon/actors/scarecrow.webp"
              alt={isKo ? '허수아비 교관' : 'Scarecrow Instructor'}
              width={64}
              height={64}
              className="h-full w-full object-cover object-top"
            />
            <span className="absolute right-0 bottom-0 bg-amber-500 px-1 text-[8px] font-black text-black">
              NPC
            </span>
          </div>

          <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-black text-[#805531]">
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

            <div className="mt-1 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
              <h3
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
            className="bq-row flex min-h-11 items-center gap-1 px-3 text-xs font-bold disabled:opacity-45"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{isKo ? '이전' : 'Back'}</span>
          </button>

          <button
            type="button"
            data-testid="scarecrow-tutorial-next"
            onClick={handleNext}
            className="bq-btn-red flex min-h-11 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-bold tabular-nums"
          >
            {isLast ? (
              mode === 'field' ? (
                <>
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>{isKo ? `AUTO 켜고 타워 튜토리얼로! (${remainSec}s)` : `Enable AUTO & Go to Tower! (${remainSec}s)`}</span>
                </>
              ) : mode === 'tower' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{isKo ? `완료 · AUTO로 전투 계속! (${remainSec}s)` : `Done · Fight in AUTO! (${remainSec}s)`}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{isKo ? `마을 안내 완료! (${remainSec}s)` : `Village Tour Complete! (${remainSec}s)`}</span>
                </>
              )
            ) : (
              <>
                <span>{isKo ? `다음 (${remainSec}s)` : `Next (${remainSec}s)`}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
