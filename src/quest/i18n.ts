import type { QuestLang } from './types';

export interface QuestUIStrings {
  gameTitle: string;
  subtitle: string;
  heroNameLabel: string;
  heroNamePlaceholder: string;
  playNew: string;
  playContinue: string;
  openChapters: string;
  resetSave: string;
  loadingAssets: string;
  hp: string;
  weapon: string;
  armor: string;
  zone: string;
  invincible: string;
  relicsBtn: string;
  campaignMap: string;
  soundOn: string;
  soundOff: string;
  licenseBtn: string;
  close: string;
  wave: string;
  playerWaveText: string;
  deathTitle: string;
  deathDesc: string;
  respawn: string;
  stageClearTitle: string;
  nextStageBtn: string;
  replayStageBtn: string;
  openMapBtn: string;
  relicUnlockedLabel: string;
  relicCodexTitle: string;
  relicBonusSummary: string;
  relicLockedDesc: string;
  relicEpisodeTag: string;
  campaignTitle: string;
  campaignSub: string;
  stagePlay: string;
  stageReplay: string;
  stageLocked: string;
  stageClearedBadge: string;
  stageCurrentBadge: string;
  coopLabel: string;
  coopLiveGlobal: string;
  coopLiveLocal: string;
  coopSolo: string;
  waveProgress: string;
  bossLabel: string;
  storyNpcHint: string;
  storyNpcDone: string;
  statsKills: string;
  statsDamage: string;
  statsRevives: string;
  controlsHintDesktop: string;
  controlsHintMobile: string;
  licenseTitle: string;
  licenseIntro: string;
  licenseCode: string;
  licenseContent: string;
  licensePortNote: string;
  autoOn: string;
  autoOff: string;
  autoPickingIn: string;
  autoNextIn: string;
  recommended: string;
  nextLine: string;
  oneHandHint: string;
  chroniclesTab: string;
  chroniclesTitle: string;
  chroniclesSub: string;
  chronicleUnlockedBadge: string;
  chronicleLockedHint: string;
  chronicleReadBtn: string;
  chronicleBackBtn: string;
}

const EN_STRINGS: QuestUIStrings = {
  gameTitle: 'SNSHero Quest',
  subtitle: '40-Episode Story Action RPG · Real-Time Co-op · AUTO Mode',
  heroNameLabel: 'Paladin Name',
  heroNamePlaceholder: 'Enter hero name...',
  playNew: 'Start Story (Ep.0)',
  playContinue: 'Continue Ep.{ep}',
  openChapters: '40-Ep Chapters',
  resetSave: 'Reset Story Progress',
  loadingAssets: 'Loading Elwin Story & Pixel Sprites...',
  hp: 'HP',
  weapon: 'Weapon',
  armor: 'Armor',
  zone: 'Chapter',
  invincible: 'STAR SURGE',
  relicsBtn: 'Relics',
  campaignMap: 'Chapters',
  soundOn: 'Sound On',
  soundOff: 'Muted',
  licenseBtn: 'Credits & License',
  close: 'Close',
  wave: 'HI',
  playerWaveText: 'For Elwin Village!',
  deathTitle: 'Kadan Has Fallen...',
  deathDesc: 'Revive right inside this stage. All cleared episodes, gear, and relics stay safe.',
  respawn: 'Revive in Stage',
  stageClearTitle: 'Episode Cleared!',
  nextStageBtn: 'Next Episode',
  replayStageBtn: 'Replay',
  openMapBtn: 'Chapters',
  relicUnlockedLabel: 'Relic Unlocked!',
  relicCodexTitle: 'Story Relic Codex (20)',
  relicBonusSummary: 'Active Relic Passive',
  relicLockedDesc: 'Clear the story episode to unseal this relic.',
  relicEpisodeTag: 'Ep.{ep}',
  campaignTitle: 'Kadan’s Journey — 8 Chapters · 40 Episodes',
  campaignSub: 'Select any unlocked episode to play solo or co-op.',
  stagePlay: 'PLAY',
  stageReplay: 'REPLAY',
  stageLocked: 'LOCKED',
  stageClearedBadge: 'CLEARED',
  stageCurrentBadge: 'NOW',
  coopLabel: 'Co-op',
  coopLiveGlobal: 'LIVE',
  coopLiveLocal: 'LOCAL',
  coopSolo: 'SOLO',
  waveProgress: 'Wave',
  bossLabel: 'BOSS',
  storyNpcHint: 'Tap (!) NPC for story',
  storyNpcDone: 'Story ✓',
  statsKills: 'Kills',
  statsDamage: 'Damage',
  statsRevives: 'Revives',
  controlsHintDesktop:
    'Drag or WASD to move · Auto-attacks nearby foes · Click (!) NPC for story · AUTO for full auto-clear',
  controlsHintMobile:
    'One-handed drag: Floating stick · Tap (!) NPC for story · Auto-combat ON · AUTO: Full auto-stage',
  licenseTitle: 'SNSHero Quest · Credits & Licenses',
  licenseIntro:
    'SNSHero 40-Episode Action RPG built upon the BrowserQuest 2D pixel engine & tile art (Little Workshop / Mozilla 2012) with original SNSHero story, relics, and real-time MQTT co-op.',
  licenseCode: 'Engine Base: Mozilla Public License, v. 2.0 (MPL 2.0)',
  licenseContent: 'Base Tile & Sprite Art: Creative Commons Attribution-ShareAlike 3.0 (CC-BY-SA 3.0)',
  licensePortNote:
    'All SNSHero story data & progress are saved locally in quest_story_* localStorage keys.',
  autoOn: 'AUTO ON',
  autoOff: 'AUTO',
  autoPickingIn: 'AUTO picking in {s}s (tap to choose)',
  autoNextIn: 'AUTO advancing in {s}s',
  recommended: 'AUTO PICK',
  nextLine: 'Next',
  oneHandHint: 'Drag to move · Tap (!) NPC for story · Auto-combat ON',
  chroniclesTab: 'Past (EP 1–3)',
  chroniclesTitle: 'Past Chronicles (EP 1–3)',
  chroniclesSub: 'Unlock the forgotten past of Kadan’s parents and the Seven Pursuers by advancing.',
  chronicleUnlockedBadge: 'Chronicle Recorded: EP {ep}',
  chronicleLockedHint: 'Clear EP {ep} to unlock',
  chronicleReadBtn: 'Read',
  chronicleBackBtn: 'Back to Chronicles',
};

const KO_STRINGS: QuestUIStrings = {
  gameTitle: 'SNSHero 퀘스트',
  subtitle: '카단의 여정 40화 스토리 액션 RPG · 실시간 협동 · AUTO 지원',
  heroNameLabel: '모험가 이름',
  heroNamePlaceholder: '이름을 입력하세요...',
  playNew: '프롤로그 시작 (0화)',
  playContinue: '{ep}화 이어하기',
  openChapters: '8챕터 40화 선택',
  resetSave: '스토리 진행 초기화',
  loadingAssets: '카단의 여정과 픽셀 에셋을 불러오는 중...',
  hp: '체력',
  weapon: '무기',
  armor: '방어구',
  zone: '챕터',
  invincible: '성진호흡 무적',
  relicsBtn: '성물 도감',
  campaignMap: '챕터 선택',
  soundOn: '사운드 켜짐',
  soundOff: '음소거',
  licenseBtn: '크레딧 & 라이선스',
  close: '닫기',
  wave: '인사',
  playerWaveText: '엘윈마을을 위하여!',
  deathTitle: '카단이 쓰러졌습니다...',
  deathDesc: '현재 스테이지에서 즉시 부활합니다. 클리어 기록과 장비·성물은 모두 유지됩니다.',
  respawn: '스테이지 부활',
  stageClearTitle: '스테이지 클리어!',
  nextStageBtn: '다음 화 도전',
  replayStageBtn: '다시하기',
  openMapBtn: '챕터 목록',
  relicUnlockedLabel: '신규 성물 해금!',
  relicCodexTitle: '20종 스토리 성물 도감',
  relicBonusSummary: '보유 성물 패시브',
  relicLockedDesc: '해당 스토리 회차를 클리어하면 봉인이 해제됩니다.',
  relicEpisodeTag: '{ep}화',
  campaignTitle: '카단의 여정 — 8챕터 · 40화 캠페인',
  campaignSub: '해금된 회차를 선택해 솔로 또는 실시간 협동으로 도전하세요.',
  stagePlay: '출전',
  stageReplay: '재도전',
  stageLocked: '잠김',
  stageClearedBadge: '클리어',
  stageCurrentBadge: '진행중',
  coopLabel: '협동',
  coopLiveGlobal: '실시간',
  coopLiveLocal: '로컬',
  coopSolo: '솔로',
  waveProgress: '웨이브',
  bossLabel: '보스',
  storyNpcHint: '(!) NPC 터치로 스토리 확인',
  storyNpcDone: '스토리 ✓',
  statsKills: '처치',
  statsDamage: '피해',
  statsRevives: '부활',
  controlsHintDesktop:
    '드래그/WASD 이동 · 근접 자동 공격 · (!) NPC 클릭 시 스토리 대화 · AUTO 자동 클리어',
  controlsHintMobile:
    '한 손 드래그 이동 · (!) NPC 터치 스토리 대화 · 근접 자동 전투 · AUTO 자동 스테이지 진행',
  licenseTitle: 'SNSHero 퀘스트 · 크레딧 & 라이선스',
  licenseIntro:
    'SNSHero 『엘윈마을과 카단의 여정』 40화 서사, 20종 성물, 실시간 협동 전투를 Mozilla BrowserQuest 2D 픽셀 엔진 기반으로 구현한 오리지널 액션 RPG입니다.',
  licenseCode: '기반 엔진 소스: Mozilla Public License, v. 2.0 (MPL 2.0)',
  licenseContent: '기반 타일·스프라이트: Creative Commons Attribution-ShareAlike 3.0 (CC-BY-SA 3.0)',
  licensePortNote:
    '모든 스토리 진행 데이터는 quest_story_* 로컬스토리지 전용 키에 안전하게 격리 저장됩니다.',
  autoOn: 'AUTO 켜짐',
  autoOff: 'AUTO',
  autoPickingIn: 'AUTO {s}초 후 자동 선택 (직접 선택 가능)',
  autoNextIn: 'AUTO {s}초 후 다음 화 이동',
  recommended: 'AUTO 추천',
  nextLine: '다음 대사',
  oneHandHint: '드래그 이동 · (!) NPC 터치로 스토리 확인 · 자동 전투',
  chroniclesTab: '과거 기록(1~3화)',
  chroniclesTitle: '과거의 기록 (EP 1~3)',
  chroniclesSub: '여정을 진행하며 부모님과 일곱 추적자의 과거 서사를 기록으로 해금하세요.',
  chronicleUnlockedBadge: '과거 기록 해금: 제{ep}화',
  chronicleLockedHint: '제{ep}화 클리어 시 해금',
  chronicleReadBtn: '기록 열람',
  chronicleBackBtn: '목록으로',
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
