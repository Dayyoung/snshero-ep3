import type { QuestLang } from './types';

export interface QuestUIStrings {
  gameTitle: string;
  subtitle: string;
  heroNameLabel: string;
  heroNamePlaceholder: string;
  playNew: string;
  playContinue: string;
  resetSave: string;
  resetConfirm: string;
  loadingAssets: string;
  hp: string;
  weapon: string;
  armor: string;
  zone: string;
  invincible: string;
  achievements: string;
  worldMap: string;
  soundOn: string;
  soundOff: string;
  licenseBtn: string;
  close: string;
  attack: string;
  talk: string;
  openChest: string;
  loot: string;
  wave: string;
  playerWaveText: string;
  deathTitle: string;
  deathDesc: string;
  respawn: string;
  victoryTitle: string;
  victoryDesc: string;
  continueExploring: string;
  achievementUnlocked: string;
  hiddenAchievement: string;
  statsKills: string;
  statsDamage: string;
  statsRevives: string;
  statsBots: string;
  checkpointSaved: string;
  controlsHintDesktop: string;
  controlsHintMobile: string;
  minimapTitle: string;
  minimapLegendPlayer: string;
  minimapLegendBot: string;
  minimapLegendBoss: string;
  minimapGoalHint: string;
  minimapViewZoom: string;
  minimapViewFull: string;
  minimapLegendDoor: string;
  minimapLegendChest: string;
  minimapLegendGoal: string;
  minimapTapNav: string;
  licenseTitle: string;
  licenseIntro: string;
  licenseCode: string;
  licenseContent: string;
  licensePortNote: string;
  zoomIn: string;
  zoomOut: string;
  tapHint: string;
  autoOn: string;
  autoOff: string;
  choiceTitleBlessing: string;
  choiceTitleLoot: string;
  choiceTitleNpc: string;
  autoPickingIn: string;
  recommended: string;
  equipGear: string;
  keepAndHeal: string;
  nextLine: string;
  sayHi: string;
  leave: string;
  oneHandHint: string;
}

const EN_STRINGS: QuestUIStrings = {
  gameTitle: 'BrowserQuest',
  subtitle: 'One-Handed Auto-Combat RPG · Zero Server · Local AI Bots',
  heroNameLabel: 'Adventurer Name',
  heroNamePlaceholder: 'Enter hero name...',
  playNew: 'Start Adventure',
  playContinue: 'Continue Quest',
  resetSave: 'Reset Progress',
  resetConfirm: 'Reset your saved gear and achievements?',
  loadingAssets: 'Loading world map & pixel sprites...',
  hp: 'HP',
  weapon: 'Weapon',
  armor: 'Armor',
  zone: 'Zone',
  invincible: 'FIREFOX',
  achievements: 'Achievements',
  worldMap: 'World Map',
  soundOn: 'Sound On',
  soundOff: 'Muted',
  licenseBtn: 'Credits & License',
  close: 'Close',
  attack: 'ATK',
  talk: 'TALK',
  openChest: 'OPEN',
  loot: 'LOOT',
  wave: 'HI',
  playerWaveText: 'Hello, fellow adventurers!',
  deathTitle: 'You have fallen...',
  deathDesc: 'Your spirit returns to the nearest checkpoint. All gear & achievements are safe.',
  respawn: 'Revive at Checkpoint',
  victoryTitle: 'Skeleton King Defeated!',
  victoryDesc: 'You conquered the volcanic sanctuary and claimed the Golden Sword!',
  continueExploring: 'Continue Exploring',
  achievementUnlocked: 'Achievement Unlocked!',
  hiddenAchievement: 'Hidden Achievement — Explore to discover!',
  statsKills: 'Kills',
  statsDamage: 'Damage Taken',
  statsRevives: 'Revives',
  statsBots: 'AI Adventurers',
  checkpointSaved: 'Checkpoint saved!',
  controlsHintDesktop: 'Drag anywhere or WASD/Arrows to move · Auto-attacks nearby foes · Click tile to path · AUTO toggle for full auto-hunt · Wheel to zoom',
  controlsHintMobile: 'One-handed drag anywhere: Floating thumb stick · Auto-attacks nearby foes · Tap: Move/Interact · AUTO: Full auto-hunt · 2 fingers: Pinch zoom',
  minimapTitle: 'World Map & Progression Guide',
  minimapLegendPlayer: 'You',
  minimapLegendBot: 'AI Bot',
  minimapLegendBoss: 'Skeleton King (Final Boss)',
  minimapGoalHint: 'Path: Village (South) → Forest → Beach / Desert → Caves → Lavaland → Boss Sanctuary (North-East)',
  minimapViewZoom: 'Nearby Radar',
  minimapViewFull: 'Full World',
  minimapLegendDoor: 'Dungeon / Door',
  minimapLegendChest: 'Chest',
  minimapLegendGoal: 'Next Goal & Route',
  minimapTapNav: 'Tap any road or door on the map to auto-walk there!',
  licenseTitle: 'Credits & Open Source Licenses',
  licenseIntro: 'Original game created by Little Workshop and Mozilla (2012). Ported to a 100% static client edition with one-handed floating stick, auto-combat, and local AI bots.',
  licenseCode: 'Source Code: Mozilla Public License, v. 2.0 (MPL 2.0) — http://mozilla.org/MPL/2.0/',
  licenseContent: 'Art, Sprites & Audio Content: Creative Commons Attribution-ShareAlike 3.0 (CC-BY-SA 3.0) — http://creativecommons.org/licenses/by-sa/3.0/',
  licensePortNote: 'All progress is saved locally in your browser (quest_* keys) with no backend server.',
  zoomIn: 'Zoom In',
  zoomOut: 'Zoom Out',
  tapHint: 'Tap to close',
  autoOn: 'AUTO ON',
  autoOff: 'AUTO',
  choiceTitleBlessing: 'Choose Combat Blessing',
  choiceTitleLoot: 'Equipment Found',
  choiceTitleNpc: 'NPC Conversation',
  autoPickingIn: 'AUTO picking in {s}s (tap to choose)',
  recommended: 'AUTO PICK',
  equipGear: 'Equip',
  keepAndHeal: 'Salvage (+40 HP)',
  nextLine: 'Next',
  sayHi: 'Wave & Greet',
  leave: 'Close',
  oneHandHint: 'Drag anywhere to move · Auto-combat ON',
};

const KO_STRINGS: QuestUIStrings = {
  gameTitle: 'BrowserQuest',
  subtitle: '한 손 자동전투 정적 RPG · 서버 없는 플레이 · 로컬 AI 모험가 봇',
  heroNameLabel: '모험가 이름',
  heroNamePlaceholder: '이름을 입력하세요...',
  playNew: '모험 시작하기',
  playContinue: '이어서 모험하기',
  resetSave: '저장 데이터 초기화',
  resetConfirm: '저장된 장비와 업적을 모두 초기화할까요?',
  loadingAssets: '월드 맵과 도트 리소스를 불러오는 중...',
  hp: '체력',
  weapon: '무기',
  armor: '방어구',
  zone: '지역',
  invincible: '파이어폭스 무적',
  achievements: '업적',
  worldMap: '월드 맵',
  soundOn: '사운드 켜짐',
  soundOff: '음소거',
  licenseBtn: '라이선스 & 크레딧',
  close: '닫기',
  attack: '공격',
  talk: '대화',
  openChest: '열기',
  loot: '줍기',
  wave: '인사',
  playerWaveText: '안녕하세요, 모험가 여러분!',
  deathTitle: '모험가가 쓰러졌습니다...',
  deathDesc: '가장 가까운 체크포인트에서 부활합니다. 획득한 장비와 업적은 그대로 유지됩니다.',
  respawn: '체크포인트에서 부활',
  victoryTitle: '스켈레톤 킹 토벌 성공!',
  victoryDesc: '화산 성소의 최종 보스를 물리치고 궁극의 황금 검을 손에 넣었습니다!',
  continueExploring: '계속 탐험하기',
  achievementUnlocked: '업적 달성!',
  hiddenAchievement: '숨겨진 업적 — 세계를 탐험해 발견하세요!',
  statsKills: '처치 수',
  statsDamage: '받은 피해',
  statsRevives: '부활 횟수',
  statsBots: 'AI 모험가',
  checkpointSaved: '체크포인트 자동 저장 완료!',
  controlsHintDesktop: '아무 곳이나 드래그 또는 WASD/방향키 이동 · 근접 적 자동 공격 · 바닥 클릭 이동 · AUTO 전체 자동전투 · 휠 확대/축소',
  controlsHintMobile: '한 손 조작: 화면 아무 곳이나 드래그(플로팅 스틱) · 적 접근 시 자동 공격 · 탭 이동 · AUTO 자동사냥 · 두 손가락 핀치 줌',
  minimapTitle: '전체 월드 맵 & 공략 가이드',
  minimapLegendPlayer: '나',
  minimapLegendBot: 'AI 모험가',
  minimapLegendBoss: '스켈레톤 킹 (최종 보스)',
  minimapGoalHint: '여정 순서: 남쪽 마을 → 어둠의 숲 → 남쪽 해변 / 사막 → 동굴 → 화산 지대 → 북동쪽 보스 성소',
  minimapViewZoom: '주변 정밀',
  minimapViewFull: '전체 지도',
  minimapLegendDoor: '던전/출입문',
  minimapLegendChest: '보물상자',
  minimapLegendGoal: '다음 목표 & 길안내',
  minimapTapNav: '지도의 길이나 던전 입구를 터치하면 바로 걸어갑니다!',
  licenseTitle: '크레딧 및 오픈소스 라이선스',
  licenseIntro: '원작: Little Workshop & Mozilla (2012). 서버 없이 한 손 플로팅 스틱·자동전투·스킬형 선택 팝업·로컬 AI 봇을 담아 정적 웹으로 포팅했습니다.',
  licenseCode: '소스 코드: Mozilla Public License, v. 2.0 (MPL 2.0) — http://mozilla.org/MPL/2.0/',
  licenseContent: '아트·스프라이트·사운드: Creative Commons Attribution-ShareAlike 3.0 (CC-BY-SA 3.0) — http://creativecommons.org/licenses/by-sa/3.0/',
  licensePortNote: '모든 게임 진행 데이터는 브라우저 로컬스토리지(quest_* 전용 키)에 안전하게 저장됩니다.',
  zoomIn: '확대',
  zoomOut: '축소',
  tapHint: '탭하여 닫기',
  autoOn: 'AUTO 켜짐',
  autoOff: 'AUTO',
  choiceTitleBlessing: '전투 축복 선택',
  choiceTitleLoot: '장비 획득 선택',
  choiceTitleNpc: 'NPC 대화',
  autoPickingIn: 'AUTO {s}초 후 자동 선택 (직접 선택 가능)',
  recommended: 'AUTO 추천',
  equipGear: '장착하기',
  keepAndHeal: '분해 (+40 HP 회복)',
  nextLine: '다음 대화',
  sayHi: '인사 건네기',
  leave: '닫기',
  oneHandHint: '한 손 드래그 이동 · 근접 자동 전투',
};

export function getQuestStrings(lang: QuestLang): QuestUIStrings {
  return lang === 'ko' ? KO_STRINGS : EN_STRINGS;
}

export function detectInitialQuestLang(savedLang?: QuestLang): QuestLang {
  try {
    const params = new URLSearchParams(window.location.search);
    const qLang = params.get('lang')?.toLowerCase();
    if (qLang === 'ko' || qLang === 'en') {
      return qLang;
    }
  } catch {}
  if (savedLang === 'ko' || savedLang === 'en') {
    return savedLang;
  }
  try {
    const navLang = navigator.language?.toLowerCase() || '';
    if (navLang.startsWith('ko')) return 'ko';
  } catch {}
  return 'en';
}
