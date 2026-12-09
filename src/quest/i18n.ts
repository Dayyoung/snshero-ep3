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
  bossDefeatTitle: string;
  nextEpisodeWalkToast: string;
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
  // Open-world UI strings
  worldMapTab: string;
  chaptersTab: string;
  worldMapLegendQuest: string;
  worldMapLegendPlayer: string;
  worldMapLegendPath: string;
  worldMapLegendGateLocked: string;
  worldMapLegendGateOpen: string;
  worldMapLegendChest: string;
  worldMapLegendElite: string;
  worldMapFastTravelHint: string;
  gateUnlockedBanner: string;
  partyLabel: string;
  companionCelia: string;
  companionIgnis: string;
  companionGrimli: string;
  companionJoinedToast: string;
  grimliArrivedToast: string;
  grimliDepartedToast: string;
  grimliArrivedBubble: string;
  eliteDefeatedToast: string;
  worldChestFoundToast: string;
  exploreStatsLabel: string;
  vehicleHorse: string;
  vehicleCarriage: string;
  vehicleShip: string;
  vehicleParaglider: string;
  vehicleDismount: string;
  gliderWindBoostTag: string;
  // World Raid Boss strings
  worldRaidBadge: string;
  worldRaidJoinBtn: string;
  worldRaidParticipants: string;
  worldRaidAoeWarning: string;
  worldRaidRespawnSoon: string;
  worldRaidEscapedToast: string;
  worldRaidDefeatedToast: string;
  worldRaidReturnBtn: string;
}

const EN_STRINGS: QuestUIStrings = {
  gameTitle: 'SNSHero Quest',
  subtitle: 'Seamless Open-World Action RPG · 40-Ep Story · Co-op · AUTO',
  heroNameLabel: 'Paladin Name',
  heroNamePlaceholder: 'Enter hero name...',
  playNew: 'Enter Open World (Ep.0)',
  playContinue: 'Continue Ep.{ep}',
  openChapters: 'World Map & Chapters',
  resetSave: 'Reset Story Progress',
  loadingAssets: 'Loading SNSHero Open-World & Pixel Assets...',
  hp: 'HP',
  weapon: 'Weapon',
  armor: 'Armor',
  zone: 'Region',
  invincible: 'STAR SURGE',
  relicsBtn: 'Relics',
  campaignMap: 'World Map',
  soundOn: 'Sound On',
  soundOff: 'Muted',
  licenseBtn: 'Credits & Info',
  close: 'Close',
  wave: 'HI',
  playerWaveText: 'For Elwin Village!',
  deathTitle: '{name} Has Fallen...',
  deathDesc: 'Revive safely at the nearest sanctuary. Unbanked pocket gold drops on the ground; banked gold, episodes, companions, and relics stay safe.',
  respawn: 'Revive in World',
  stageClearTitle: 'Quest Completed!',
  nextStageBtn: 'Follow Next Quest (!)',
  replayStageBtn: 'Replay',
  openMapBtn: 'World Map',
  relicUnlockedLabel: 'Relic Unlocked!',
  relicCodexTitle: 'Story Relic Codex (20)',
  relicBonusSummary: 'Active Relic Passive',
  relicLockedDesc: 'Clear the story episode to unseal this relic.',
  relicEpisodeTag: 'Ep.{ep}',
  campaignTitle: 'SNSHero Continent — Seamless Open World',
  campaignSub: 'Follow (!) Main Quests to unseal gates, or explore freely for elites & chests.',
  stagePlay: 'GO',
  stageReplay: 'REPLAY',
  stageLocked: 'LOCKED',
  stageClearedBadge: 'CLEARED',
  stageCurrentBadge: 'ACTIVE (!)',
  coopLabel: 'Co-op',
  coopLiveGlobal: 'LIVE',
  coopLiveLocal: 'LOCAL',
  coopSolo: 'SOLO',
  waveProgress: 'Wave',
  bossLabel: 'BOSS',
  bossDefeatTitle: 'BOSS DEFEATED · LAST WORDS',
  nextEpisodeWalkToast: 'EP {ep} unlocked! Walk toward the gold (!) marker.',
  storyNpcHint: 'Tap (!) NPC to advance story',
  storyNpcDone: 'Story ✓',
  statsKills: 'Kills',
  statsDamage: 'Damage',
  statsRevives: 'Revives',
  controlsHintDesktop:
    'Drag or WASD to roam the continent · Follow (!) gold markers · Party skills auto-cast · AUTO full-clear',
  controlsHintMobile:
    'One-handed stick to explore · Follow (!) marker · Party skills auto-assist · AUTO full-clear',
  licenseTitle: 'SNSHero Quest · Original Open-World RPG',
  licenseIntro:
    'SNSHero seamless 2D open-world action RPG featuring original SNSHero 16/32-bit pixel-art biomes, landmarks, character/companion/boss sprites, pixel skill VFX, synthesized plinkfx audio, and SNSHero 40-episode lore.',
  licenseCode: 'Engine & Effects: TypeScript 2D Canvas Engine · SNSHero Pixel VFX · plinkfx WebAudio',
  licenseContent: 'Art & Audio: Original SNSHero 16/32-bit Pixel Art · SNSHero Upper-HD Cutouts & OST',
  licensePortNote:
    'All open-world progress, opened chests, defeated elites, and relics are isolated in quest_story_* localStorage.',
  autoOn: 'AUTO ON',
  autoOff: 'AUTO',
  autoPickingIn: 'AUTO picking in {s}s (tap to choose)',
  autoNextIn: 'AUTO advancing in {s}s',
  recommended: 'AUTO PICK',
  nextLine: 'Next',
  oneHandHint: 'Explore freely · Follow (!) Quest · Party auto-assists',
  chroniclesTab: 'Past (EP 1–3)',
  chroniclesTitle: 'Past Chronicles (EP 1–3)',
  chroniclesSub: 'Unlock the forgotten past of Kadan’s parents and the Seven Pursuers by advancing.',
  chronicleUnlockedBadge: 'Chronicle Recorded: EP {ep}',
  chronicleLockedHint: 'Clear EP {ep} to unlock',
  chronicleReadBtn: 'Read',
  chronicleBackBtn: 'Back to Chronicles',
  worldMapTab: 'World Map',
  chaptersTab: '40 Episodes',
  worldMapLegendQuest: 'Main Quest (!)',
  worldMapLegendPlayer: 'Kadan',
  worldMapLegendPath: 'Quest Route',
  worldMapLegendGateLocked: 'Sealed Gate',
  worldMapLegendGateOpen: 'Open Bridge',
  worldMapLegendChest: 'Chest',
  worldMapLegendElite: 'Field Elite',
  worldMapFastTravelHint: 'Tap any continent region to fast-travel freely, or explore by horse, carriage, ship, or paraglider.',
  gateUnlockedBanner: 'Gate Unsealed',
  partyLabel: 'Party',
  companionCelia: 'Celia',
  companionIgnis: 'Ignis',
  companionGrimli: 'Grimli',
  companionJoinedToast: '{name} joined your 1-column party!',
  grimliArrivedToast: 'Master Grimli leaps in to assist in battle!',
  grimliDepartedToast: 'Master Grimli departs: "I will return when needed!"',
  grimliArrivedBubble: 'Hold steady, Kadan! Need a hand?',
  eliteDefeatedToast: 'Field Elite defeated: {name}!',
  worldChestFoundToast: 'Treasure Chest opened!',
  exploreStatsLabel: 'Continent Exploration',
  vehicleHorse: 'Horse',
  vehicleCarriage: 'Carriage',
  vehicleShip: 'Ship',
  vehicleParaglider: 'Glider',
  vehicleDismount: 'Dismount',
  gliderWindBoostTag: 'WIND BOOST',
  worldRaidBadge: 'WORLD RAID',
  worldRaidJoinBtn: 'JOIN RAID',
  worldRaidParticipants: 'Fighters',
  worldRaidAoeWarning: 'AOE INCOMING!',
  worldRaidRespawnSoon: 'Rapid Raid Respawn in {s}s...',
  worldRaidEscapedToast: '{name} retreated after 5 minutes! Raid ended.',
  worldRaidDefeatedToast: '{name} SLAIN! Diablo Mythic/Legendary loot shower!',
  worldRaidReturnBtn: 'Return to Battle',
};

const KO_STRINGS: QuestUIStrings = {
  gameTitle: 'SNSHero 퀘스트',
  subtitle: '심리스 2D 오픈월드 액션 RPG · 40화 서사 · 실시간 협동 · AUTO',
  heroNameLabel: '모험가 이름',
  heroNamePlaceholder: '이름을 입력하세요...',
  playNew: '오픈월드 모험 시작 (0화)',
  playContinue: '{ep}화 이어하기',
  openChapters: '전체 지도 · 40화',
  resetSave: '스토리 진행 초기화',
  loadingAssets: 'SNSHero 오픈월드 및 픽셀 에셋 로딩 중...',
  hp: '체력',
  weapon: '무기',
  armor: '방어구',
  zone: '지역',
  invincible: '성진호흡 무적',
  relicsBtn: '성물 도감',
  campaignMap: '전체 지도',
  soundOn: '사운드 켜짐',
  soundOff: '음소거',
  licenseBtn: '정보 · 크레딧',
  close: '닫기',
  wave: '인사',
  playerWaveText: '엘윈마을을 위하여!',
  deathTitle: '{name}이(가) 쓰러졌습니다...',
  deathDesc: '가까운 안전 거점에서 즉시 부활합니다. 미예치 골드는 바닥에 떨어지며, 은행 예치금·탐험 기록·동료·성물은 안전하게 유지됩니다.',
  respawn: '월드에서 부활',
  stageClearTitle: '메인 퀘스트 완료!',
  nextStageBtn: '다음 퀘스트(!) 추적',
  replayStageBtn: '다시하기',
  openMapBtn: '전체 지도',
  relicUnlockedLabel: '신규 성물 해금!',
  relicCodexTitle: '20종 스토리 성물 도감',
  relicBonusSummary: '보유 성물 패시브',
  relicLockedDesc: '해당 스토리 회차를 클리어하면 봉인이 해제됩니다.',
  relicEpisodeTag: '{ep}화',
  campaignTitle: 'SNSHero 대륙 — 심리스 오픈월드',
  campaignSub: '메인 퀘스트(!)를 완료해 봉인 관문을 열고, 정예 몹과 보물상자를 자유롭게 탐험하세요.',
  stagePlay: '이동',
  stageReplay: '재도전',
  stageLocked: '잠김',
  stageClearedBadge: '클리어',
  stageCurrentBadge: '진행중 (!)',
  coopLabel: '협동',
  coopLiveGlobal: '실시간',
  coopLiveLocal: '로컬',
  coopSolo: '솔로',
  waveProgress: '웨이브',
  bossLabel: '보스',
  bossDefeatTitle: '보스 격파 · 최후의 말',
  nextEpisodeWalkToast: 'EP {ep} 해금! 황금 (!) 방향을 따라 걸어 이동하세요.',
  storyNpcHint: '(!) NPC 터치로 퀘스트 진행',
  storyNpcDone: '스토리 ✓',
  statsKills: '처치',
  statsDamage: '피해',
  statsRevives: '부활',
  controlsHintDesktop:
    '드래그/WASD 대륙 자유 이동 · (!) 황금 마커 추적 · 동료 1열 스킬 지원 · AUTO 자동 클리어',
  controlsHintMobile:
    '한 손 조이스틱 자유 탐험 · (!) 퀘스트 추적 · 동료 스킬 자동 지원 · AUTO 자동 진행',
  licenseTitle: 'SNSHero 퀘스트 · 오리지널 오픈월드 RPG',
  licenseIntro:
    'SNSHero 웹소설·웹툰 세계관 전용 신규 16/32비트 도트 픽셀아트 배경 타일셋·랜드마크·캐릭터·동료·적/보스 스프라이트·스킬 VFX·SNSHero 고화질 상반신 컷아웃 및 OST로 구축된 심리스 2D 오픈월드 액션 RPG입니다.',
  licenseCode: '엔진 · VFX · SFX: SNSHero 2D 오픈월드 엔진 · 픽셀 스킬 VFX · plinkfx 신스 오디오',
  licenseContent: '아트 · BGM: SNSHero 전용 16/32비트 도트 픽셀아트 · 상반신 컷아웃 · SNSHero OST',
  licensePortNote:
    '모든 오픈월드 진행·보물상자·필드 정예·성물은 quest_story_* 로컬스토리지에 안전하게 격리 저장됩니다.',
  autoOn: 'AUTO 켜짐',
  autoOff: 'AUTO',
  autoPickingIn: 'AUTO {s}초 후 자동 선택 (직접 선택 가능)',
  autoNextIn: 'AUTO {s}초 후 다음 화 이동',
  recommended: 'AUTO 추천',
  nextLine: '다음 대사',
  oneHandHint: '자유 탐험 · (!) 메인 퀘스트 추적 · 동료 자동 지원',
  chroniclesTab: '과거 기록(1~3화)',
  chroniclesTitle: '과거의 기록 (EP 1~3)',
  chroniclesSub: '여정을 진행하며 부모님과 일곱 추적자의 과거 서사를 기록으로 해금하세요.',
  chronicleUnlockedBadge: '과거 기록 해금: 제{ep}화',
  chronicleLockedHint: '제{ep}화 클리어 시 해금',
  chronicleReadBtn: '기록 열람',
  chronicleBackBtn: '목록으로',
  worldMapTab: '전체 지도',
  chaptersTab: '40화 챕터',
  worldMapLegendQuest: '메인 퀘스트(!)',
  worldMapLegendPlayer: '카단 위치',
  worldMapLegendPath: '길안내 경로',
  worldMapLegendGateLocked: '봉인된 관문',
  worldMapLegendGateOpen: '열린 관문/다리',
  worldMapLegendChest: '보물상자',
  worldMapLegendElite: '필드 정예',
  worldMapFastTravelHint: '원하는 대륙 지역을 터치해 어디든 자유롭게 이동하거나 말·마차·배·패러글라이딩으로 탐험하세요.',
  gateUnlockedBanner: '관문 봉인 해제',
  partyLabel: '동행',
  companionCelia: '셀리아',
  companionIgnis: '이그니스',
  companionGrimli: '그림리',
  companionJoinedToast: '{name} 동료가 1열 편대에 합류했습니다!',
  grimliArrivedToast: '그림리 스승이 위기를 감지하고 지원 참전했습니다!',
  grimliDepartedToast: '그림리 스승이 "필요할 때 다시 오마!"라며 물러났습니다.',
  grimliArrivedBubble: '버텨라 카단! 내 도끼가 필요할 때가 왔군!',
  eliteDefeatedToast: '필드 정예 처치: {name}!',
  worldChestFoundToast: '숨겨진 보물상자 개봉!',
  exploreStatsLabel: '대륙 탐험 현황',
  vehicleHorse: '말',
  vehicleCarriage: '마차',
  vehicleShip: '배',
  vehicleParaglider: '글라이더',
  vehicleDismount: '하차',
  gliderWindBoostTag: '바람 가속',
  worldRaidBadge: '월드 레이드',
  worldRaidJoinBtn: '즉시 합류',
  worldRaidParticipants: '참전',
  worldRaidAoeWarning: '광역기 경보!',
  worldRaidRespawnSoon: '레이드 전장 빠른 부활 {s}초...',
  worldRaidEscapedToast: '{name}이(가) 5분 경과로 이탈했습니다. 레이드가 종료됩니다.',
  worldRaidDefeatedToast: '{name} 토벌 성공! 전설·신화 대량 전리품 드랍!',
  worldRaidReturnBtn: '전투귀환',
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

  try {
    const lsLang =
      window.localStorage.getItem('hero_language') ||
      window.localStorage.getItem('snshero_lang');
    if (lsLang === 'ko' || lsLang === 'en') return lsLang;
  } catch {}

  if (savedLang === 'ko' || savedLang === 'en') return savedLang;
  if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ko')) {
    return 'ko';
  }
  return 'en';
}
