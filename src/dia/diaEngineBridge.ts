import { BrowserQuestEngine } from '../quest/engine';
import {
  applyDiaClassLevelTest,
  applyDiaResistanceToDamage,
  autoEquipBestDiaGear,
  autoInvestRecommendedDiaStats,
  collectDiaDropPayload,
  computeDiaScaledXp,
  getAltarClassSetDef,
  getDiaRpgState,
  getPersistedDiaTestModes,
  grantDiaTestItems,
  grantHoradricTestBundle,
  openDiaTestCatalogModal,
  openEp4SetupModal,
  refreshDiaDerivedStateOnly,
  registerDiaGoldBridgeHandlers,
  registerDiaPotionEffectHandler,
  registerDiaStatsMutatedCallback,
  resetAllDiaTestModes,
  resetDiaRpgState,
  selectDiaBuildAndAutoInvest,
  setDiaPlayersCount,
  setDiaTestAutoPlay,
  setDiaTestSpeedMult,
  setDiaTestWorldClockHour,
  setDiaTestXpMult,
  swapDiaWeaponSet,
  syncDiaEngineContext,
  toggleDiaTestSpeedBoost,
  toggleDiaTestXpBoost,
  useDiaBeltSlot,
} from './diaRpgState';
import { getDiaBuildPresetsForClass } from './diaBuildPresets';
import { ELWIN_ALTAR_UPGRADES } from '../quest/rpgData';
import { getActiveDiaMovementSkill, type DiaClassId } from './diaSkillsData';
import {
  computeD2MonsterAttackRating,
  getD2DifficultyLeechMult,
  getD2FhrStunReduction,
  getD2FrwSpeedMult,
  getD2IasAttackSpeedMult,
  rollD2EnemyHitPlayer,
} from './diaD2CombatFormulas';
import {
  buildAllDiaTestCatalogItems,
  buildDiaTestCatalogItem,
  computeAuthenticD2Mlvl,
  getDiaTestItemCatalog,
  isSantaDropBoostActive,
  rollD2MonsterDrops,
  rollDiaSupplyChestDrops,
  rollForcedD2CategoryDrop,
  type DiaDropPayload,
  type DiaMonsterArchetype,
} from './diaDropEngine';
import {
  drainDiaArenaDropsFromEarned,
  getActiveDiaArenaEngine,
  makeFakeArenaEquipFromD2,
  syncDiaStatsToArena,
} from './diaArenaSkillsBridge';
import { getDiaActBossForAct, getDiaActBossForEpisode } from './diaActBossConfig';

let bridgeInstalled = false;
let activeEngine: any = null;

declare global {
  interface Window {
    diaCmd?: (cmd: string) => boolean;
    testClass?: () => boolean;
    __diaRollSupplyChestItems?: (tier: 'bronze' | 'silver' | 'gold', heroLevel: number) => any[];
    __openFarmAltarModal?: () => void;
    __launchTestActBossBattle?: (ep: number) => void;
    __launchTestEpisode?: (ep: number) => void;
    __getDiaBalanceState?: () => any;
    __DIA_LAST_ARENA_RESULT__?: { status: 'victory' | 'defeat'; episode: number; at: number } | null;
  }
}

export function getActiveDiaEngine(): any {
  return activeEngine;
}

function applyNicknameToEngine(engine: any): void {
  if (!engine || !engine.player) return;
  const { profile } = getDiaRpgState();
  if (profile.nickname && profile.nickname.trim().length > 0) {
    engine.player.name = profile.nickname.trim();
  }
}

function ensureDiaSanctuaryHubFacility(engine: any): void {
  const world = engine?.assets?.world;
  if (!world) return;
  if (!Array.isArray(world.hubFacilities)) {
    world.hubFacilities = [];
  }
  // Anchor all 4 Diablo hub facilities relative to world.hubSpawn (NW Elwin Base Village)
  const hubX = world.hubSpawn?.x ?? 62;
  const hubY = world.hubSpawn?.y ?? 42;
  const dx = hubX - 140;
  const dy = hubY - 178;

  // Update tavern entry to central-south of Base Village + Christmas (Home) label
  const tavernFac = world.hubFacilities.find((f: any) => f?.id === 'tavern');
  if (tavernFac) {
    tavernFac.x = 137 + dx;
    tavernFac.y = 179 + dy;
    tavernFac.doorX = 140 + dx;
    tavernFac.doorY = 187 + dy;
    tavernFac.labelKo = '🎄 선술집(홈)';
    tavernFac.labelEn = '🎄 Tavern (Home)';
  }
  const existingSanctuary = world.hubFacilities.find((f: any) => f?.id === 'class_sanctuary');
  if (existingSanctuary) {
    existingSanctuary.x = 166 + dx;
    existingSanctuary.y = 180 + dy;
    existingSanctuary.doorX = 169 + dx;
    existingSanctuary.doorY = 188 + dy;
    existingSanctuary.labelKo = '전직 제단';
    existingSanctuary.labelEn = 'Class Altar';
  } else {
    world.hubFacilities.push({
      id: 'class_sanctuary',
      zoneId: 'basic',
      style: 'blue_gable',
      x: 166 + dx,
      y: 180 + dy,
      doorX: 169 + dx,
      doorY: 188 + dy,
      flagColor: '#10b981',
      labelKo: '전직 제단',
      labelEn: 'Class Altar',
    });
  }
  if (!world.hubFacilities.some((f: any) => f?.id === 'colosseum')) {
    world.hubFacilities.push({
      id: 'colosseum',
      zoneId: 'basic',
      style: 'red_gable',
      x: 127 + dx,
      y: 179 + dy,
      doorX: 130 + dx,
      doorY: 187 + dy,
      flagColor: '#dc2626',
      labelKo: '콜로세움 투기장',
      labelEn: 'Colosseum Arena',
    });
  }
  if (!world.hubFacilities.some((f: any) => f?.id === 'farm_altar')) {
    world.hubFacilities.push({
      id: 'farm_altar',
      zoneId: 'basic',
      style: 'gold_gable',
      x: 147 + dx,
      y: 179 + dy,
      doorX: 150 + dx,
      doorY: 187 + dy,
      flagColor: '#f59e0b',
      labelKo: '앵벌재단',
      labelEn: 'Farm Altar',
    });
  }
}

function isEditableInput(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function spawnD2DropOnFieldOrCollect(
  engine: any,
  d2: DiaDropPayload,
  originGx?: number,
  originGy?: number,
  fromChest = false,
): void {
  if (!engine || !Array.isArray(engine.items) || !engine.player) {
    collectDiaDropPayload(d2, false);
    return;
  }
  const baseGx = typeof originGx === 'number' ? originGx : Math.round(engine.player.gridX || 0);
  const baseGy = typeof originGy === 'number' ? originGy : Math.round(engine.player.gridY || 0);
  const offsets: Array<[number, number]> = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ];
  let chosenGx = baseGx;
  let chosenGy = baseGy;
  for (const [ox, oy] of offsets) {
    const tx = baseGx + ox;
    const ty = baseGy + oy;
    const occupied = engine.items.some((it: any) => it.gridX === tx && it.gridY === ty);
    const blocked = typeof engine.isBlocked === 'function' ? engine.isBlocked(tx, ty) : false;
    if (!occupied && !blocked) {
      chosenGx = tx;
      chosenGy = ty;
      break;
    }
  }

  const rarity = d2.item?.rarity;
  const kind =
    rarity === 'unique' || rarity === 'runeword' || d2.kind === 'rune'
      ? 'goldensword'
      : rarity === 'set'
        ? 'goldenarmor'
        : rarity === 'rare' || rarity === 'magic'
          ? 'bluesword'
          : d2.kind === 'potion'
            ? 'flask'
            : 'sword2';

  const groundItem: any = {
    id: engine.nextEntityId ? engine.nextEntityId++ : Date.now() + Math.floor(Math.random() * 10000),
    kind,
    gridX: chosenGx,
    gridY: chosenGy,
    fromChest,
    droppedByPlayerKill: !fromChest,
    __diaDrop: d2,
  };
  engine.items.push(groundItem);

  if (rarity === 'unique' || rarity === 'runeword' || rarity === 'set' || d2.kind === 'rune') {
    engine.audio?.playDiabloDrop?.(rarity === 'set' ? 'legendary' : 'mythic');
  }
}

export function jumpToEpisode4ClassTest(): boolean {
  const engine = activeEngine;
  if (engine) {
    try {
      engine.audio?.unlock?.();
      if (!engine.started && typeof engine.startGame === 'function') {
        engine.startGame(getDiaRpgState().profile.nickname || undefined, 4);
      } else if (typeof engine.loadStage === 'function') {
        engine.started = true;
        engine.loadStage(4, true, true);
      }
      if (typeof engine.showToast === 'function') {
        engine.showToast(
          engine.lang === 'en'
            ? '[TEST] Moved to Episode 4 start — Opening Nickname & Class Selection.'
            : '[테스트] 에피소드 4 시작으로 이동했습니다. 닉네임·직업 선택창을 엽니다.',
        );
      }
    } catch (err) {
      console.warn('[dia] jumpToEpisode4ClassTest warning:', err);
    }
  }
  syncDiaEngineContext({ episode: 4, started: true });
  openEp4SetupModal(true);
  return true;
}

const VALID_DROP_CATEGORIES = new Set([
  'potion',
  'gem',
  'rune',
  'highrune',
  'charm',
  'jewel',
  'normal',
  'eth',
  'socket',
  'magic',
  'rare',
  'set',
  'unique',
  'runeword',
]);

const DIA_CLASS_ALIASES: Record<string, DiaClassId> = {
  amazon: 'amazon',
  ama: 'amazon',
  아마존: 'amazon',
  assassin: 'assassin',
  asn: 'assassin',
  sin: 'assassin',
  암살자: 'assassin',
  어쌔신: 'assassin',
  necromancer: 'necromancer',
  nec: 'necromancer',
  necro: 'necromancer',
  강령술사: 'necromancer',
  네크로맨서: 'necromancer',
  barbarian: 'barbarian',
  bar: 'barbarian',
  barb: 'barbarian',
  야만용사: 'barbarian',
  바바리안: 'barbarian',
  paladin: 'paladin',
  pal: 'paladin',
  pala: 'paladin',
  성기사: 'paladin',
  팔라딘: 'paladin',
  sorceress: 'sorceress',
  sor: 'sorceress',
  sorc: 'sorceress',
  원소술사: 'sorceress',
  소서리스: 'sorceress',
  druid: 'druid',
  dru: 'druid',
  드루이드: 'druid',
  warlock: 'warlock',
  war: 'warlock',
  lock: 'warlock',
  악마술사: 'warlock',
};

function pushDiaSystemChatAndToast(text: string): void {
  const engine = activeEngine;
  if (!engine) return;
  try {
    engine.showToast?.(text);
    if (Array.isArray(engine.chatMessages)) {
      engine.chatMessages = [
        ...engine.chatMessages.slice(-99),
        {
          id: `dia-sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          senderId: 'system',
          senderName: 'SYSTEM',
          text,
          timestamp: Date.now(),
          isSelf: false,
          kind: 'system',
        },
      ];
      engine.emitHud?.();
    }
  } catch {
    // non-fatal
  }
}

export function handleDiaSlashCommand(rawInput: string): boolean {
  const normalized = rawInput.trim().toLowerCase().replace(/\s+/g, ' ');
  const isEn = (activeEngine?.lang || getDiaRpgState().lang) === 'en';

  // /test off -> Disable & clear all persisted /test modes (speed, xp, time, auto)
  if (/^\/test\s*off$/.test(normalized)) {
    const prev = resetAllDiaTestModes();
    if (prev.autoPlay !== null) {
      activeEngine?.setAutoPlay?.(false);
      getActiveDiaArenaEngine()?.setAutoPlay?.(false);
    }
    activeEngine?.emitHud?.();
    pushDiaSystemChatAndToast(
      isEn
        ? '[TEST MODE] All /test modes disabled & cleared (1x speed · 1x XP).'
        : '[테스트 모드] 모든 /test 모드를 해제하고 기본 상태로 복귀했습니다. (속도 1배 · 경험치 1배)',
    );
    return true;
  }

  if (normalized === '/test class' || normalized === '/testclass') {
    return jumpToEpisode4ClassTest();
  }

  const testLevelMatch = normalized.match(/^\/test\s*level(?:\s+(on|off|1|10))?$/);
  if (testLevelMatch) {
    const arg = testLevelMatch[1];
    const nextMult =
      arg === 'on' || arg === '10'
        ? setDiaTestXpMult(10)
        : arg === 'off' || arg === '1'
          ? setDiaTestXpMult(1)
          : toggleDiaTestXpBoost();
    pushDiaSystemChatAndToast(
      nextMult > 1
        ? isEn
          ? `[TEST MODE] ${nextMult}x XP Gain Enabled! Persists across reload until /test off`
          : `[테스트 모드] 경험치 획득 ${nextMult}배 활성화! (/test off 입력 전까지 새로고침 유지)`
        : isEn
          ? '[TEST MODE] XP Gain restored to normal (1x)'
          : '[테스트 모드] 경험치 획득 기본(1배) 복귀',
    );
    return true;
  }

  // /test speed [10|1|on|off|<num>] -> Global game speed multiplier (1x ~ 20x) for fast testing
  const testSpeedMatch = normalized.match(/^\/test\s*speed(?:\s+(on|off|\d+(?:\.\d+)?))?$/);
  if (testSpeedMatch) {
    const arg = testSpeedMatch[1];
    const nextMult =
      arg === 'on'
        ? setDiaTestSpeedMult(10)
        : arg === 'off'
          ? setDiaTestSpeedMult(1)
          : arg
            ? setDiaTestSpeedMult(parseFloat(arg))
            : toggleDiaTestSpeedBoost();
    pushDiaSystemChatAndToast(
      nextMult > 1
        ? isEn
          ? `[TEST MODE] Game Speed ${nextMult}x Enabled! Persists across reload until /test off`
          : `[테스트 모드] 전체 게임 속도 ${nextMult}배 가속 활성화! (/test off 입력 전까지 새로고침 유지)`
        : isEn
          ? '[TEST MODE] Game Speed restored to normal (1x)'
          : '[테스트 모드] 게임 속도 기본(1배) 복귀',
    );
    return true;
  }

  // /test itemst (or /test items / /test itemlist) -> List Unique / Set / Runeword catalog with numeric IDs
  if (/^\/test\s*(?:itemst|items|itemlist)$/.test(normalized)) {
    const catalog = getDiaTestItemCatalog();
    const uCount = catalog.filter((c) => c.category === 'unique').length;
    const sCount = catalog.filter((c) => c.category === 'set').length;
    const rCount = catalog.filter((c) => c.category === 'runeword').length;
    try {
      console.table(
        catalog.map((c) => ({
          id: c.numId,
          code: c.strId,
          type: c.category,
          ko: c.nameKo,
          en: c.nameEn,
          reqLv: c.reqLevel,
        })),
      );
    } catch {
      // console.table optional
    }
    openDiaTestCatalogModal();
    pushDiaSystemChatAndToast(
      isEn
        ? `[ITEM LIST] Unique #1~${uCount} · Set #${uCount + 1}~${uCount + sCount} · Runeword #${uCount + sCount + 1}~${catalog.length} (${rCount} RW). Use "/test item <id>" or "/test item all".`
        : `[아이템 목록] 전설 #1~${uCount} · 세트 #${uCount + 1}~${uCount + sCount} · 룬워드 #${uCount + sCount + 1}~${catalog.length}. "/test item <번호>" 또는 "/test item all" 입력!`,
    );
    return true;
  }

  // /test item all -> Grant all Unique + Set + Runeword items
  if (/^\/test\s*item\s+all$/.test(normalized)) {
    const allItems = buildAllDiaTestCatalogItems();
    const res = grantDiaTestItems(allItems, true);
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST ITEM ALL] Granted ${res.added} new D2 items (Total Bag: ${res.totalBag})!`
        : `[전체 아이템 지급] 신규 ${res.added}종 지급 완료! (가방 총 ${res.totalBag}개)`,
    );
    return true;
  }

  // /test item <numId | strId> -> Grant specific item by numeric ID or string ID
  const testItemMatch = normalized.match(/^\/test\s*item\s+([a-z0-9_-]+)$/);
  if (testItemMatch) {
    const token = testItemMatch[1];
    const catalog = getDiaTestItemCatalog();
    const built = buildDiaTestCatalogItem(token);
    if (!built) {
      pushDiaSystemChatAndToast(
        isEn
          ? `[TEST ITEM] Unknown item ID "${token}". Valid range: 1~${catalog.length} (check /test itemst).`
          : `[테스트 아이템] "${token}" ID를 찾을 수 없습니다. #1~#${catalog.length} 범위 (/test itemst 확인).`,
      );
      return true;
    }
    const res = grantDiaTestItems([built.item], false);
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST ITEM #${built.entry.numId}] Acquired ${built.item.nameEn}! (Bag: ${res.totalBag})`
        : `[테스트 아이템 #${built.entry.numId}] ${built.item.nameKo} 획득! (가방 ${res.totalBag}개)`,
    );
    return true;
  }

  // /test farm | /test altar -> Open Farm Altar (앵벌재단) Repeat Farming Modal
  if (/^\/test\s*(?:farm|altar)$/.test(normalized)) {
    window.__openFarmAltarModal?.();
    pushDiaSystemChatAndToast(
      isEn
        ? '[TEST] Opened Farm Altar (Repeat Episode Farming).'
        : '[테스트] 앵벌재단(에피소드 반복 사냥) 제단을 열었습니다.',
    );
    return true;
  }

  // /test boss [1|2|3|4|10|20|30|38] -> Launch Special D2 Act Boss Battle immediately
  const testBossMatch = normalized.match(/^\/test\s*boss(?:\s+(\d+))?$/);
  if (testBossMatch) {
    const rawNum = testBossMatch[1] ? parseInt(testBossMatch[1], 10) : 4;
    const spec =
      (rawNum >= 1 && rawNum <= 4
        ? getDiaActBossForAct(rawNum)
        : getDiaActBossForEpisode(rawNum)) || getDiaActBossForAct(4)!;
    window.__launchTestActBossBattle?.(spec.episode);
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST BOSS] Summoning ACT ${spec.act} (EP ${spec.episode}) · ${spec.nameEn}!`
        : `[테스트 보스] ACT ${spec.act} (EP ${spec.episode}) · ${spec.nameKo} 특별 보스전 진입!`,
    );
    return true;
  }

  // /test ep<N> | /test ep <N> (e.g. /test ep4, /test ep 10) -> Start immediately at Episode N
  const testEpMatch = normalized.match(/^\/test\s*ep\s*(\d+)$/);
  if (testEpMatch) {
    const targetEp = Math.max(1, Math.min(40, parseInt(testEpMatch[1], 10)));
    if (typeof window !== 'undefined' && typeof window.__launchTestEpisode === 'function') {
      window.__launchTestEpisode(targetEp);
    } else if (activeEngine) {
      if (activeEngine.save) {
        activeEngine.save.highestUnlockedStage = Math.max(
          activeEngine.save.highestUnlockedStage || 1,
          targetEp,
        );
      }
      if (typeof activeEngine.selectAndPlayStage === 'function') {
        activeEngine.selectAndPlayStage(targetEp);
      } else if (typeof activeEngine.loadStage === 'function') {
        activeEngine.started = true;
        activeEngine.loadStage(targetEp, true, true);
      }
    }
    syncDiaEngineContext({ episode: targetEp, started: true });
    if (targetEp === 4 && !getDiaRpgState().profile.ep4SetupCompleted) {
      openEp4SetupModal(true);
    }
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST] Started Episode ${targetEp}!`
        : `[테스트] 에피소드 ${targetEp} 시작으로 이동했습니다!`,
    );
    return true;
  }

  // /test time <day|noon|morning|evening|night> -> Switch Day/Night Sky (Sweating Sun vs Smiling Moon)
  const testTimeMatch = normalized.match(/^\/test\s*time(?:\s+(day|noon|morning|evening|night|낮|밤|아침|저녁))?$/);
  if (testTimeMatch) {
    const token = testTimeMatch[1] || 'night';
    const hour =
      token === 'night' || token === '밤'
        ? 23.0
        : token === 'morning' || token === '아침'
          ? 8.5
          : token === 'evening' || token === '저녁'
            ? 19.0
            : 13.0;
    setDiaTestWorldClockHour(hour);
    if (activeEngine) {
      activeEngine.worldClockHour = hour;
      activeEngine.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      hour >= 21 || hour < 5
        ? isEn
          ? '[TEST TIME] Nighttime active — Serene smiling Moon floating in sky!'
          : '[테스트 시간] 밤 시간대 전환 — 온화하게 미소 짓는 달이 하늘에 떴습니다!'
        : isEn
          ? '[TEST TIME] Daytime active — Sweating Sun floating in sky!'
          : '[테스트 시간] 낮 시간대 전환 — 땀 뻘뻘 흘리는 해가 하늘에 떴습니다!',
    );
    return true;
  }

  // /test reinc <0|1|2|...> -> Set Reincarnation difficulty (Normal=0, Nightmare=1, Hell=2+)
  const testReincMatch = normalized.match(/^\/test\s*reinc(?:\s+(\d+))?$/);
  if (testReincMatch) {
    const nextReinc = Math.max(0, Math.min(10, parseInt(testReincMatch[1] || '0', 10)));
    const engine = activeEngine;
    if (engine?.save) {
      engine.save.reincarnation = nextReinc;
      engine.persistSave?.(true);
    }
    syncDiaEngineContext({ reincarnation: nextReinc });
    refreshDiaDerivedStateOnly();
    if (engine) {
      engine.invalidateHeroStatsCache?.();
      engine.syncPlayerStats?.();
      engine.persistSave?.(true);
      engine.emitHud?.();
    }
    const arena = getActiveDiaArenaEngine();
    if (arena) {
      if (arena.saveSnapshot) arena.saveSnapshot.reincarnation = nextReinc;
      arena.refreshCachedStats?.();
      syncDiaStatsToArena(arena, Date.now(), true);
      arena.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST] Reincarnation set to ${nextReinc}!`
        : `[테스트] 환생 회차가 ${nextReinc}회차로 설정되었습니다!`,
    );
    return true;
  }

  // /test altar <none|half|max|full> -> Set Elwin Altar upgrades (full also imprints class elite set)
  const testAltarMatch = normalized.match(/^\/test\s*altar\s+(none|0|half|max|full)$/);
  if (testAltarMatch) {
    const mode = testAltarMatch[1];
    const engine = activeEngine;
    const { profile } = getDiaRpgState();
    const nextAltars: Record<string, number> = {};
    for (const alt of ELWIN_ALTAR_UPGRADES) {
      if (mode === 'none' || mode === '0') nextAltars[alt.id] = 0;
      else if (mode === 'half') nextAltars[alt.id] = Math.ceil(alt.maxLevel * 0.5);
      else nextAltars[alt.id] = alt.maxLevel;
    }
    if (engine?.save) {
      engine.save.altarLevels = nextAltars;
    }
    if (!profile.unlockedAltarSetPieces) profile.unlockedAltarSetPieces = {};
    if (mode === 'full') {
      const classSet = getAltarClassSetDef(profile.classId);
      profile.unlockedAltarSetPieces[classSet.id] = classSet.pieces.map((p) => p.pieceId);
    } else {
      profile.unlockedAltarSetPieces = {};
    }
    refreshDiaDerivedStateOnly();
    if (engine) {
      engine.invalidateHeroStatsCache?.();
      engine.syncPlayerStats?.();
      engine.persistSave?.(true);
      engine.emitHud?.();
    }
    const arena = getActiveDiaArenaEngine();
    if (arena) {
      if (arena.saveSnapshot) arena.saveSnapshot.altarLevels = { ...nextAltars };
      arena.refreshCachedStats?.();
      syncDiaStatsToArena(arena, Date.now(), true);
      arena.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST] Altar preset "${mode}" applied!`
        : `[테스트] 제단 업그레이드 프리셋(${mode}) 적용 완료!`,
    );
    return true;
  }

  // /test build [presetId|index] -> Auto-invest skills & stats using built-in class build recommender
  const testBuildMatch = normalized.match(/^\/test\s*build(?:\s+([a-z0-9_-]+))?$/);
  if (testBuildMatch) {
    const token = testBuildMatch[1];
    const { profile } = getDiaRpgState();
    const presets = getDiaBuildPresetsForClass(profile.classId);
    if (presets.length === 0) {
      pushDiaSystemChatAndToast('[TEST] Select a class first before /test build.');
      return true;
    }
    const numericIdx = token && /^\d+$/.test(token) ? parseInt(token, 10) : -1;
    const picked =
      numericIdx >= 0 && numericIdx < presets.length
        ? presets[numericIdx]
        : token
          ? presets.find((p) => p.id.toLowerCase() === token) || presets[0]
          : presets[0];
    const skillRes = selectDiaBuildAndAutoInvest(picked.id, true);
    const statRes = autoInvestRecommendedDiaStats();
    refreshDiaDerivedStateOnly();
    activeEngine?.invalidateHeroStatsCache?.();
    activeEngine?.syncPlayerStats?.();
    activeEngine?.emitHud?.();
    const arena = getActiveDiaArenaEngine();
    if (arena) {
      arena.refreshCachedStats?.();
      syncDiaStatsToArena(arena, Date.now(), true);
      arena.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      isEn
        ? `[TEST BUILD] ${picked.nameEn}: skills +${skillRes.spent}, stats +${statRes.spent}`
        : `[테스트 빌드] ${picked.nameKo}: 스킬 +${skillRes.spent}, 스탯 +${statRes.spent}`,
    );
    return true;
  }

  // /test reset_run -> Clear QuestArena carry-over buffs/skills/relics for isolated balance runs
  if (/^\/test\s*(?:reset_run|resetrun)$/.test(normalized)) {
    const engine = activeEngine;
    if (engine?.save) {
      engine.save.level = 1;
      engine.save.currentStage = 1;
      engine.save.highestUnlockedStage = 1;
      engine.save.altarLevels = {};
      engine.save.passiveSkills = {};
      engine.save.activeSkills = {};
      engine.save.collectedRelics = [];
      engine.save.heroTraits = {};
      engine.save.equipped = {};
      engine.save.inventory = [];
      engine.save.clearedStages = [];
      engine.save.blessings = {};
      engine.save.siegeBuffUntil = 0;
      engine.save.xp = 0;
      engine.save.hpPotions = 3;
      engine.save.mpPotions = 3;
      engine.consecutiveAutoDeaths = 0;
      engine.invalidateHeroStatsCache?.();
      engine.syncPlayerStats?.();
      engine.persistSave?.(true);
      engine.emitHud?.();
    }
    pushDiaSystemChatAndToast('[TEST] Isolated run state reset.');
    return true;
  }

  // /test clear_gear -> Reset equipped gear, inventory & imprinted altar sets (clean baseline test)
  if (/^\/test\s*(?:clear_gear|cleargear)$/.test(normalized)) {
    const { profile } = getDiaRpgState();
    const eq = profile.equipment as unknown as Record<string, any>;
    for (const k of Object.keys(eq)) eq[k] = null;
    profile.inventory = [];
    profile.unlockedAltarSetPieces = {};
    refreshDiaDerivedStateOnly();
    activeEngine?.invalidateHeroStatsCache?.();
    activeEngine?.syncPlayerStats?.();
    activeEngine?.emitHud?.();
    const arena = getActiveDiaArenaEngine();
    if (arena) {
      arena.refreshCachedStats?.();
      syncDiaStatsToArena(arena, Date.now(), true);
      arena.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      isEn ? '[TEST] Cleared all gear, bag & altar sets.' : '[테스트] 장비·가방·제단 세트 각인을 초기화했습니다.',
    );
    return true;
  }

  // /test autogear -> Equip best wearable gear from bag (3 passes for +allStats unlock cascades)
  if (/^\/test\s*(?:autogear|auto_gear)$/.test(normalized)) {
    let totalEq = 0;
    for (let i = 0; i < 3; i++) {
      const r = autoEquipBestDiaGear();
      totalEq += r.equippedCount;
      if (r.equippedCount === 0) break;
    }
    refreshDiaDerivedStateOnly();
    activeEngine?.invalidateHeroStatsCache?.();
    activeEngine?.syncPlayerStats?.();
    activeEngine?.emitHud?.();
    const arena = getActiveDiaArenaEngine();
    if (arena) {
      arena.refreshCachedStats?.();
      syncDiaStatsToArena(arena, Date.now(), true);
      arena.emitHud?.();
    }
    pushDiaSystemChatAndToast(
      isEn ? `[TEST] Auto-equipped ${totalEq} items.` : `[테스트] 최적 장비 ${totalEq}개 자동 장착 완료.`,
    );
    return true;
  }

  // /test auto <on|off> -> Toggle Auto-Play in both field and active Arena
  const testAutoMatch = normalized.match(/^\/test\s*auto(?:\s+(on|off|1|0))?$/);
  if (testAutoMatch) {
    const token = testAutoMatch[1];
    const nextOn =
      token === 'on' || token === '1'
        ? true
        : token === 'off' || token === '0'
          ? false
          : !Boolean(activeEngine?.autoPlay);
    setDiaTestAutoPlay(nextOn);
    activeEngine?.setAutoPlay?.(nextOn);
    getActiveDiaArenaEngine()?.setAutoPlay?.(nextOn);
    pushDiaSystemChatAndToast(
      isEn ? `[TEST] Auto-Play: ${nextOn ? 'ON' : 'OFF'}` : `[테스트] 자동사냥: ${nextOn ? 'ON' : 'OFF'}`,
    );
    return true;
  }

  // /test arena <ep> -> Launch Episode Arena battle directly (for repeatable balance benchmarking)
  const testArenaMatch = normalized.match(/^\/test\s*arena\s+(\d+)$/);
  if (testArenaMatch) {
    const targetEp = Math.max(1, Math.min(40, parseInt(testArenaMatch[1], 10)));
    if (activeEngine?.save) {
      activeEngine.save.highestUnlockedStage = Math.max(
        activeEngine.save.highestUnlockedStage || 1,
        targetEp,
      );
      activeEngine.save.currentStage = targetEp;
      activeEngine.persistSave?.(true);
    }
    if (typeof window !== 'undefined') {
      window.__DIA_LAST_ARENA_RESULT__ = null;
    }
    window.__launchTestActBossBattle?.(targetEp);
    syncDiaEngineContext({ episode: targetEp, started: true });
    pushDiaSystemChatAndToast(
      isEn ? `[TEST ARENA] Launched EP ${targetEp}!` : `[테스트 아레나] EP ${targetEp} 전투 시작!`,
    );
    return true;
  }

  // /test <class> [level] (e.g. /test amazon 30, /test 아마존 30)
  const testClassLevelMatch = normalized.match(/^\/test\s+([a-z가-힣]+)(?:\s+(\d+))?$/);
  if (testClassLevelMatch) {
    const classToken = testClassLevelMatch[1];
    const classId = DIA_CLASS_ALIASES[classToken];
    if (classId) {
      const targetLevel = testClassLevelMatch[2] ? parseInt(testClassLevelMatch[2], 10) : 30;
      const applied = applyDiaClassLevelTest(classId, targetLevel);
      if (applied) {
        const engine = activeEngine;
        if (engine) {
          if (engine.save) {
            engine.save.level = applied.level;
            engine.save.xp = 0;
            engine.save.highestUnlockedStage = Math.max(engine.save.highestUnlockedStage || 1, 4);
          }
          if (engine.player) {
            engine.player.level = applied.level;
          }
          engine.syncPlayerStats?.();
          engine.persistSave?.(true);
          engine.emitHud?.();
        }
        const arena = getActiveDiaArenaEngine();
        if (arena) {
          arena.level = applied.level;
          arena.refreshCachedStats?.();
          syncDiaStatsToArena(arena, Date.now(), true);
          arena.emitHud?.();
        }
        pushDiaSystemChatAndToast(
          isEn
            ? `[TEST] ${applied.classDef.nameEn} Lv.${applied.level} ready! (+${applied.statPoints} Stats / +${applied.skillPoints} Skills)`
            : `[테스트] ${applied.classDef.nameKo} Lv.${applied.level} 적용 완료! (스탯 +${applied.statPoints} / 스킬 +${applied.skillPoints})`,
        );
        return true;
      }
    }
  }

  // Authentic Diablo II /players 1..8 & /p1..8
  const playersMatch = normalized.match(/^\/(?:players\s*|p)([1-8])$/);
  if (playersMatch) {
    const count = parseInt(playersMatch[1], 10);
    setDiaPlayersCount(count);
    const isEn = activeEngine?.lang === 'en';
    activeEngine?.showToast?.(
      isEn
        ? `Diablo II Monsters & NoDrop scaled to /players ${count}`
        : `디아블로 2 난이도·드랍율 적용: /players ${count}`,
    );
    return true;
  }

  if (normalized === '/cube gift' || normalized === '/cubegift') {
    grantHoradricTestBundle();
    activeEngine?.showToast?.(
      activeEngine?.lang === 'en'
        ? '[Horadric Gift] Granted Jah + Ith + Ber + 3os Mage Plate!'
        : '[호라드림 시험 꾸러미] 자·아이드·베르 룬 + 3홈 메이지 플레이트 지급!',
    );
    return true;
  }

  // /drop <category> (e.g. /drop unique, /drop rune, /drop highrune, /drop set, /drop runeword, /drop eth, /drop charm)
  const dropMatch = normalized.match(/^\/drop(?:\s+([a-z]+))?$/);
  if (dropMatch) {
    const rawCat = dropMatch[1] || 'unique';
    const cat = (VALID_DROP_CATEGORIES.has(rawCat) ? rawCat : 'unique') as Parameters<
      typeof rollForcedD2CategoryDrop
    >[0];
    const mlvl = Math.max(85, getDiaRpgState().profile.level || 1);
    const payload = rollForcedD2CategoryDrop(cat, mlvl);
    const ok = collectDiaDropPayload(payload, false);
    if (!ok && activeEngine) {
      spawnD2DropOnFieldOrCollect(activeEngine, payload);
    }
    activeEngine?.showToast?.(
      activeEngine?.lang === 'en'
        ? `[D2 Drop] ${payload.labelEn}`
        : `[D2 드랍] ${payload.labelKo}`,
    );
    return true;
  }

  return false;
}

function installChatAndBeltHotkeys(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  window.diaCmd = (cmd: string) => handleDiaSlashCommand(cmd);
  window.testClass = () => jumpToEpisode4ClassTest();
  window.__getDiaBalanceState = () => {
    const { profile, derived, activeEpisode, started } = getDiaRpgState();
    const engine = activeEngine;
    const arena = getActiveDiaArenaEngine();
    const equippedSlots = Object.entries(profile.equipment || {})
      .filter(([, v]) => Boolean(v))
      .map(([k, v]) => ({ slot: k, name: v!.nameEn, rarity: v!.rarity, reqLevel: v!.reqLevel }));
    const imprintedCount = Object.values(profile.unlockedAltarSetPieces || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0,
    );
    const aliveBoss = Array.isArray(arena?.mobs)
      ? arena.mobs.find((m: any) => m && m.isBoss && m.hp > 0)
      : null;
    const altarTotalLv = Object.values(engine?.save?.altarLevels || {}).reduce(
      (sum: number, v: any) => sum + (Number(v) || 0),
      0,
    );
    return {
      started,
      activeEpisode,
      testModes: getPersistedDiaTestModes(),
      classId: profile.classId,
      activeBuildId: profile.activeBuildId || null,
      level: profile.level,
      reincarnation: profile.reincarnation || 0,
      unspentStatPoints: profile.unspentStatPoints,
      unspentSkillPoints: profile.unspentSkillPoints,
      altarLevels: { ...(engine?.save?.altarLevels || {}) },
      altarTotalLv,
      imprintedSetCount: imprintedCount,
      equippedCount: equippedSlots.length,
      equippedSlots,
      derived: {
        maxHp: derived.maxHp,
        maxMp: derived.maxMp,
        meleeAtk: derived.meleeAtk,
        rangedAtk: derived.rangedAtk,
        spellPowerPct: derived.spellPowerPct,
        defense: derived.defense,
        attackRating: derived.attackRating,
        blockChance: derived.blockChance,
        drPct: derived.drPct,
        fireRes: derived.fireRes,
        coldRes: derived.coldRes,
        lightRes: derived.lightRes,
        poisonRes: derived.poisonRes,
        allSkills: derived.allSkills,
        resPenalty: derived.resPenalty,
      },
      field: engine
        ? {
            currentStage: engine.currentStageDef?.episode || engine.save?.currentStage || 1,
            hp: engine.player?.hp || 0,
            maxHp: engine.player?.maxHp || 0,
            autoPlay: Boolean(engine.autoPlay),
            consecutiveAutoDeaths: engine.consecutiveAutoDeaths || 0,
            isDead: Boolean(engine.player?.isDead),
          }
        : null,
      arena: arena
        ? {
            status: arena.status,
            episode: arena.config?.episode || 0,
            mode: arena.config?.mode || '',
            titleKo: arena.config?.titleKo || '',
            reincarnation: arena.saveSnapshot?.reincarnation ?? 0,
            elapsedSec: Number((arena.elapsedSec || 0).toFixed(2)),
            timeRemainingSec: Number((arena.timeRemainingSec || 0).toFixed(2)),
            durationSec: arena.config?.durationSec || 0,
            mobHpBase: arena.config?.mobHpBase || 0,
            mobDmgBase: arena.config?.mobDmgBase || 0,
            bossHpCfg: arena.config?.bossHp || 0,
            bossDmgCfg: arena.config?.bossDmg || 0,
            bossSpawned: Boolean(arena.bossSpawned),
            bossHp: aliveBoss ? Math.round(aliveBoss.hp) : 0,
            bossMaxHp: aliveBoss ? Math.round(aliveBoss.maxHp) : arena.config?.bossHp || 0,
            bossName: arena.config?.bossNameKo || '',
            bossAliveSec: Number((arena.bossAliveSec || 0).toFixed(2)),
            playerHp: Math.round(arena.hp || 0),
            playerMaxHp: Math.round(arena.maxHp || 0),
            playerMp: Math.round(arena.mp || 0),
            playerMaxMp: Math.round(arena.maxMp || 0),
            minHpPct: arena.__diaMinHpPct !== undefined ? Number(arena.__diaMinHpPct.toFixed(1)) : 100,
            minMpPct: arena.__diaMinMpPct !== undefined ? Number(arena.__diaMinMpPct.toFixed(1)) : 100,
            hpDipCount: arena.__diaHpDipCount || 0,
            mpDipCount: arena.__diaMpDipCount || 0,
            manaBurns: arena.__diaManaBurnCount || 0,
            hpPotionsLeft: arena.hpPotions ?? 0,
            mpPotionsLeft: arena.mpPotions ?? 0,
            playerArmor: Math.round(arena.cachedStats?.armor || 0),
            playerAtk: Math.round(arena.cachedStats?.attackPower || 0),
            level: arena.level || 1,
            kills: arena.kills || 0,
            aliveMobs: Array.isArray(arena.mobs) ? arena.mobs.filter((m: any) => m && m.hp > 0).length : 0,
            hasLevelUpChoices: Boolean(arena.levelUpChoices),
            hitsTaken: arena.__diaHitsTaken || 0,
            lastHitInfo: arena.__diaLastHitInfo || null,
            damageBySource: arena.__diaDamageBySource || {},
          }
        : null,
    };
  };

  window.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229) return;

      // 1) Slash command interception in chat inputs
      if (e.key === 'Enter') {
        const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
          if (target.dataset?.diaIgnoreCmd === 'true') return;
          const val = (target.value || '').trim();
          if (val.startsWith('/') && handleDiaSlashCommand(val)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const nativeSetter = Object.getOwnPropertyDescriptor(
              window.HTMLInputElement.prototype,
              'value',
            )?.set;
            if (nativeSetter && target.tagName === 'INPUT') {
              nativeSetter.call(target, '');
            } else {
              target.value = '';
            }
            target.dispatchEvent(new Event('input', { bubbles: true }));
            return;
          }
        }
      }

      // 2) Authentic Diablo II 1-4 Belt Potion Hotkeys & X Weapon Swap (e.code works in both EN & KO IME)
      if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && !isEditableInput(e.target)) {
        const arena = getActiveDiaArenaEngine();
        const hasOpenModal = Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
        const isDigitBelt =
          e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4' ||
          e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4';
        if (isDigitBelt) {
          if (arena && arena.levelUpChoices) return; // Don't steal 1/2/3 from Arena level-up modal
          if (activeEngine && activeEngine.activeChoice) return;
          if (getDiaRpgState().showEp4Modal || hasOpenModal) return;
          const digit = e.code.startsWith('Digit') ? parseInt(e.code.slice(5), 10) : parseInt(e.key, 10);
          const idx = (digit - 1) as 0 | 1 | 2 | 3;
          if (useDiaBeltSlot(idx)) {
            e.preventDefault();
          }
        } else if (e.code === 'KeyX' || e.key === 'x' || e.key === 'X') {
          if (arena && arena.levelUpChoices) return;
          if (activeEngine && activeEngine.activeChoice) return;
          if (getDiaRpgState().showEp4Modal || hasOpenModal) return;
          const res = swapDiaWeaponSet();
          if (res.ok) {
            e.preventDefault();
            activeEngine?.invalidateHeroStatsCache?.();
            activeEngine?.showToast?.(activeEngine?.lang === 'en' ? res.msgEn : res.msgKo);
            activeEngine?.emitHud?.();
          }
        }
      }
    },
    true,
  );
}

function wireGoldAndPotionHandlers(): void {
  registerDiaGoldBridgeHandlers(
    (cost: number) => {
      if (activeEngine && typeof activeEngine.spendGold === 'function') {
        const ok = Boolean(activeEngine.spendGold(cost));
        if (ok) {
          syncDiaEngineContext({ gold: activeEngine.save?.gold || 0 });
        }
        return ok;
      }
      const curGold = getDiaRpgState().liveGold;
      if (curGold < cost) return false;
      syncDiaEngineContext({ gold: Math.max(0, curGold - cost) });
      return true;
    },
    (amount: number) => {
      if (activeEngine && typeof activeEngine.grantGold === 'function') {
        activeEngine.grantGold(amount);
        syncDiaEngineContext({ gold: activeEngine.save?.gold || 0 });
        return;
      }
      syncDiaEngineContext({ gold: getDiaRpgState().liveGold + amount });
    },
  );

  registerDiaPotionEffectHandler((ev) => {
    const now = performance.now();
    const isThrow = Boolean(ev.throwKind);
    const dmg =
      isThrow && ev.throwMin !== undefined && ev.throwMax !== undefined
        ? Math.round(ev.throwMin + Math.random() * Math.max(1, ev.throwMax - ev.throwMin))
        : 0;

    // A) Apply inside active Arena / Tower battle if running
    const arena = getActiveDiaArenaEngine();
    if (arena && arena.status === 'running') {
      if (!isThrow) {
        const addHp = Math.round(ev.hpFlat + ((arena.maxHp || 100) * ev.hpPct) / 100);
        const addMp = Math.round(ev.mpFlat + ((arena.maxMp || 50) * ev.mpPct) / 100);
        if (addHp > 0) {
          arena.hp = Math.min(arena.maxHp || 100, (arena.hp || 0) + addHp);
        }
        if (addMp > 0) {
          arena.mp = Math.min(arena.maxMp || 50, (arena.mp || 0) + addMp);
        }
        arena.audio?.play?.('heal');
      } else if (Array.isArray(arena.mobs)) {
        const radius = ev.throwKind === 'gas' ? 190 : 165;
        for (const mob of [...arena.mobs]) {
          if (!mob || mob.hp <= 0) continue;
          const dist = Math.hypot((mob.x || 0) - (arena.playerX || 0), (mob.y || 0) - (arena.playerY || 0));
          if (dist <= radius) {
            if (typeof arena.damageMob === 'function') {
              arena.damageMob(mob, dmg, ev.throwKind === 'fire');
            } else {
              mob.hp = Math.max(0, mob.hp - dmg);
            }
          }
        }
        arena.audio?.play?.('hit');
      }
      arena.emitHud?.();
    }

    // B) Also apply to Field player state
    if (activeEngine && activeEngine.player) {
      const p = activeEngine.player;
      if (!isThrow) {
        const addHp = Math.round(ev.hpFlat + ((p.maxHp || 100) * ev.hpPct) / 100);
        const addMp = Math.round(ev.mpFlat + ((p.maxMp || 50) * ev.mpPct) / 100);
        if (addHp > 0) {
          p.hp = Math.min(p.maxHp || 100, (p.hp || 0) + addHp);
          activeEngine.pushFloatingText?.(p.x + 8, p.y - 14, `+${addHp} HP`, '#f87171', now);
        }
        if (addMp > 0 && typeof p.mp === 'number') {
          p.mp = Math.min(p.maxMp || 50, p.mp + addMp);
          activeEngine.pushFloatingText?.(p.x + 8, p.y - 24, `+${addMp} MP`, '#60a5fa', now);
        }
        activeEngine.audio?.play?.('heal');
      } else {
        const fx = ev.throwKind === 'gas' ? 'celia_gust' : 'ignis_flame';
        activeEngine.pushPixelFx?.(fx, p.x, p.y, 650, 'fx', now);
        activeEngine.pushFloatingText?.(
          p.x + 8,
          p.y - 16,
          `${activeEngine.lang === 'en' ? ev.potionNameEn : ev.potionNameKo} (${dmg})`,
          ev.throwKind === 'gas' ? '#4ade80' : '#fb923c',
          now,
        );
        if (Array.isArray(activeEngine.mobs)) {
          for (const mob of activeEngine.mobs) {
            if (!mob || mob.dead || mob.hp <= 0) continue;
            const dGrid = Math.hypot((mob.gridX || 0) - (p.gridX || 0), (mob.gridY || 0) - (p.gridY || 0));
            if (dGrid <= 3.5) {
              mob.hp = Math.max(0, mob.hp - dmg);
            }
          }
        }
      }
      activeEngine.emitHud?.();
    }
  });
}

export function installDiaRpgBridge(): void {
  if (bridgeInstalled) return;
  bridgeInstalled = true;

  installChatAndBeltHotkeys();
  wireGoldAndPotionHandlers();

  registerDiaStatsMutatedCallback(() => {
    if (!activeEngine) return;
    try {
      applyNicknameToEngine(activeEngine);
      activeEngine.invalidateHeroStatsCache?.();
      if (activeEngine.player && typeof activeEngine.computePlayerMaxHp === 'function') {
        const nextMax = activeEngine.computePlayerMaxHp(activeEngine.player.armorLevel || 0);
        activeEngine.player.maxHp = nextMax;
        activeEngine.player.hp = Math.min(nextMax, activeEngine.player.hp || nextMax);
      }
      const activeArena = getActiveDiaArenaEngine();
      if (activeArena && typeof activeArena.refreshCachedStats === 'function') {
        activeArena.refreshCachedStats();
      }
      activeEngine.emitHud?.();
    } catch {
      // keep engine resilient
    }
  });

  const proto = BrowserQuestEngine.prototype as any;
  const origGetHeroTotalStats = proto.getHeroTotalStats;
  const origGrantXp = proto.grantXp;
  const origStartGame = proto.startGame;
  const origLoadStage = proto.loadStage;
  const origResetProgress = proto.resetProgress;
  const origOpenChest = proto.openChest;
  const origPickupItem = proto.pickupItem;
  const origGrantFieldMobDrops = proto.grantFieldMobDrops;
  const origGrantSupplyChestItems = proto.grantSupplyChestItems;
  const origCompleteArenaBattle = proto.completeArenaBattle;
  const origFailArenaBattle = proto.failArenaBattle;
  const origPerformAttack = proto.performAttack;
  const origApplyRaidDamageToPlayer = proto.applyRaidDamageToPlayer;
  const origSpawnRaidAiAllies = proto.spawnRaidAiAllies;
  const origGetFieldDashCooldownMs = proto.getFieldDashCooldownMs;
  const origTriggerDash = proto.triggerDash;
  const origEmitHud = proto.emitHud;
  const origSendLiveChat = proto.sendLiveChat;
  const origUpdate = proto.update;

  if (typeof origSendLiveChat === 'function') {
    proto.sendLiveChat = function patchedSendLiveChat(rawText: string) {
      activeEngine = this;
      const clean = (rawText || '').trim();
      if (clean.startsWith('/') && handleDiaSlashCommand(clean)) {
        return true;
      }
      return origSendLiveChat.call(this, rawText);
    };
  }

  if (typeof origSpawnRaidAiAllies === 'function') {
    proto.spawnRaidAiAllies = function patchedSpawnRaidAiAllies(def: any, bossX: number, bossY: number, now: number) {
      const res = origSpawnRaidAiAllies.call(this, def, bossX, bossY, now);
      if (Array.isArray(this.raidAiAllies) && this.raidAiAllies.length > 4) {
        const picks = [0, 2, 5, 7].filter((idx) => idx < this.raidAiAllies.length);
        this.raidAiAllies = picks.map((idx) => this.raidAiAllies[idx]);
      }
      return res;
    };
  }

  if (typeof origUpdate === 'function') {
    proto.update = function patchedUpdatePauseForClassModal(dt: number, now: number) {
      activeEngine = this;
      if (!this.__diaRestoredTestModes) {
        this.__diaRestoredTestModes = true;
        const tm = getPersistedDiaTestModes();
        const activeTags: string[] = [];
        const isEnLang = (this.lang || getDiaRpgState().lang) === 'en';
        if (tm.speedMult > 1) {
          activeTags.push(isEnLang ? `Speed ${tm.speedMult}x` : `속도 ${tm.speedMult}배`);
        }
        if (tm.xpMult > 1) {
          activeTags.push(isEnLang ? `XP ${tm.xpMult}x` : `경험치 ${tm.xpMult}배`);
        }
        if (tm.worldClockHour !== null) {
          this.worldClockHour = tm.worldClockHour;
          activeTags.push(
            tm.worldClockHour >= 21 || tm.worldClockHour < 5
              ? isEnLang
                ? 'Night'
                : '밤 시간대'
              : isEnLang
                ? 'Day'
                : '낮 시간대',
          );
        }
        if (tm.autoPlay !== null) {
          this.setAutoPlay?.(tm.autoPlay);
          activeTags.push(isEnLang ? `Auto ${tm.autoPlay ? 'ON' : 'OFF'}` : `자동사냥 ${tm.autoPlay ? 'ON' : 'OFF'}`);
        }
        if (activeTags.length > 0) {
          this.emitHud?.();
          pushDiaSystemChatAndToast(
            isEnLang
              ? `[TEST MODE RESTORED] ${activeTags.join(' · ')} (Type /test off to disable)`
              : `[테스트 모드 유지] ${activeTags.join(' · ')} (해제: /test off)`,
          );
        }
      }
      if (getDiaRpgState().showEp4Modal) {
        this.__diaPausedByEp4Modal = true;
        if (typeof this.setUiOverlayPaused === 'function') {
          this.setUiOverlayPaused(true);
        }
        return;
      }
      if (this.__diaPausedByEp4Modal) {
        this.__diaPausedByEp4Modal = false;
        if (typeof this.setUiOverlayPaused === 'function') {
          this.setUiOverlayPaused(false);
        }
      }
      const res = origUpdate.call(this, dt, now);
      // Keep raidAiAllies capped at 4 and nudge overlapping bots apart so zoomed views stay crisp and fast
      if (Array.isArray(this.raidAiAllies) && this.raidAiAllies.length > 0) {
        if (this.raidAiAllies.length > 4) {
          const picks = [0, 2, 5, 7].filter((idx) => idx < this.raidAiAllies.length);
          this.raidAiAllies = picks.map((idx) => this.raidAiAllies[idx]);
        }
        const allies = this.raidAiAllies;
        for (let i = 0; i < allies.length; i++) {
          const a = allies[i];
          if (!a || a.isDead) continue;
          for (let j = i + 1; j < allies.length; j++) {
            const b = allies[j];
            if (!b || b.isDead) continue;
            const dx = (b.x ?? 0) - (a.x ?? 0);
            const dy = (b.y ?? 0) - (a.y ?? 0);
            const d = Math.hypot(dx, dy);
            if (d > 0.01 && d < 26) {
              const push = (26 - d) * 0.25;
              const ux = dx / d;
              const uy = dy / d;
              a.x -= ux * push;
              a.y -= uy * push;
              b.x += ux * push;
              b.y += uy * push;
            }
          }
        }
      }
      return res;
    };
  }

  if (typeof origApplyRaidDamageToPlayer === 'function') {
    proto.applyRaidDamageToPlayer = function patchedApplyRaidDamageToPlayer(dmg: number, now: number) {
      if (this.activeChoice || this.uiOverlayPaused || this.pendingArenaRequest) return;
      if (this.player?.isDead || (this.player?.invincibleUntil || 0) > now) return;
      const { profile, derived } = getDiaRpgState();
      const isRunningPenalty =
        Array.isArray(this.player?.path) &&
        this.player.path.length > 1 &&
        now > (this.lastAttackAt || 0) + 900;
      const mlvl = Math.max(1, (this.save?.level || profile.level || 1) + derived.reincarnation * 18);
      const mAR = computeD2MonsterAttackRating(mlvl, false, true);
      const hitRoll = rollD2EnemyHitPlayer(
        mAR,
        derived.defense,
        mlvl,
        Math.max(1, profile.level || 1),
        isRunningPenalty,
      );
      if (!hitRoll.hit) {
        this.player.invincibleUntil = Math.max(this.player.invincibleUntil || 0, now + 220);
        this.audio?.play?.('parry');
        this.pushFloatingText?.(
          this.player.x + 8,
          this.player.y - 14,
          this.lang === 'ko' ? '회피!' : 'MISS!',
          '#cbd5e1',
          now,
        );
        return;
      }
      const effBlock = isRunningPenalty ? Math.floor(derived.blockChance / 3) : derived.blockChance;
      if (effBlock > 0 && Math.random() * 100 < effBlock) {
        this.player.invincibleUntil = Math.max(this.player.invincibleUntil || 0, now + 240);
        this.audio?.play?.('parry');
        this.pushFloatingText?.(
          this.player.x + 8,
          this.player.y - 14,
          this.lang === 'ko' ? '방패 막기!' : 'BLOCKED!',
          '#38bdf8',
          now,
        );
        return;
      }
      const afterDr =
        derived.drPct > 0
          ? Math.max(1, Math.round(dmg * (1 - Math.min(50, derived.drPct) / 100)))
          : dmg;
      const mitigated = applyDiaResistanceToDamage(afterDr, 'mixed');
      const res = origApplyRaidDamageToPlayer.call(this, mitigated, now);
      // Authentic D2R Faster Hit Recovery (FHR): shortens hit-stun/hit-flash recovery window
      const fhrRed = getD2FhrStunReduction(derived.fhrPct);
      if (fhrRed > 0 && this.player?.hitFlashUntil && this.player.hitFlashUntil > now) {
        const rem = this.player.hitFlashUntil - now;
        this.player.hitFlashUntil = now + Math.max(40, Math.round(rem * (1 - fhrRed)));
      }
      return res;
    };
  }

  if (typeof origPerformAttack === 'function') {
    proto.performAttack = function patchedPerformAttack(attacker: any, target: any, now: number) {
      activeEngine = this;
      // Never allow non-World-Raid field monsters (Stage Bosses, Elites, Roaming, Quest Grunts)
      // to damage or kill the player on the field — especially during NPC/story dialogues!
      if (
        this.worldMode === 'field' &&
        attacker?.kind === 'mob' &&
        target?.kind === 'player' &&
        !attacker.isWorldRaidBoss
      ) {
        if (this.activeChoice || this.uiOverlayPaused || this.pendingArenaRequest) {
          return;
        }
        if (
          !attacker.isStageBoss &&
          !attacker.isRoamingMob &&
          !attacker.isFieldElite
        ) {
          if (
            !this.isInWorldRaidCombat?.() &&
            !this.player?.isDead &&
            now >= (this.player?.invincibleUntil || 0) &&
            now >= (this.fieldEncounterCooldownUntil || 0) &&
            !this.hasPendingRaidGroundDrops?.() &&
            now - (this.lastArenaTriggerAt || 0) > 1200
          ) {
            this.lastArenaTriggerAt = now;
            this.player.path = [];
            this.player.targetId = null;
            this.pendingArenaRequest = {
              mode: 'field_skirmish',
              episode: this.currentStageDef?.episode || 1,
              regionId: attacker.regionId ?? this.currentRegionId,
              mobId: attacker.id,
              mobKind: attacker.mobKind || 'crimsonraider',
              mobNameKo: attacker.name,
              mobNameEn: attacker.name,
              isElite: false,
            };
            this.emitHud?.();
          }
          return;
        }
        // For Stage Boss / Roaming / Elite mobs on the field, origPerformAttack only opens dialogue or Tower
        // and never applies field melee HP damage.
        return origPerformAttack.call(this, attacker, target, now);
      }

      const questGrunt =
        attacker?.kind === 'player' &&
        target?.kind === 'mob' &&
        !target.isStageBoss &&
        !target.isWorldRaidBoss &&
        !target.isRoamingMob &&
        !target.isFieldElite &&
        Array.isArray(this.questMobs) &&
        this.questMobs.includes(target)
          ? target
          : attacker?.kind === 'mob' &&
              !attacker.isStageBoss &&
              !attacker.isWorldRaidBoss &&
              !attacker.isRoamingMob &&
              !attacker.isFieldElite &&
              target?.kind === 'player' &&
              Array.isArray(this.questMobs) &&
              this.questMobs.includes(attacker)
            ? attacker
            : null;
      if (questGrunt && this.worldMode === 'field') {
        if (this.isInWorldRaidCombat?.()) {
          return;
        }
        if (
          !this.activeChoice &&
          !this.uiOverlayPaused &&
          !this.pendingArenaRequest &&
          !this.player?.isDead &&
          now >= (this.player?.invincibleUntil || 0) &&
          now >= (this.fieldEncounterCooldownUntil || 0) &&
          !this.hasPendingRaidGroundDrops?.() &&
          now - (this.lastArenaTriggerAt || 0) > 1200
        ) {
          this.lastArenaTriggerAt = now;
          this.player.path = [];
          this.player.targetId = null;
          this.pendingArenaRequest = {
            mode: 'field_skirmish',
            episode: this.currentStageDef?.episode || 1,
            regionId: questGrunt.regionId ?? this.currentRegionId,
            mobId: questGrunt.id,
            mobKind: questGrunt.mobKind || 'crimsonraider',
            mobNameKo: questGrunt.name,
            mobNameEn: questGrunt.name,
            isElite: false,
          };
          this.emitHud?.();
        }
        return;
      }
      const res = origPerformAttack.call(this, attacker, target, now);
      // Field World Raid boss attack: apply authentic D2 Life/Mana Steal
      if (
        attacker?.kind === 'player' &&
        target?.isWorldRaidBoss &&
        this.player &&
        !this.player.isDead
      ) {
        const { derived } = getDiaRpgState();
        const leechMult = getD2DifficultyLeechMult(derived.reincarnation);
        const estDmg = Math.max(12, derived.meleeAtk || 24);
        if (derived.lifeStealPct > 0 && this.player.hp < this.player.maxHp) {
          const heal = Math.min(
            Math.max(2, Math.round((this.player.maxHp || 100) * 0.06)),
            Math.max(1, Math.round((estDmg * derived.lifeStealPct * leechMult) / 100)),
          );
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
          this.save.hp = this.player.hp;
        }
        if (
          derived.manaStealPct > 0 &&
          typeof this.mp === 'number' &&
          typeof this.maxMp === 'number' &&
          this.mp < this.maxMp
        ) {
          const restore = Math.min(
            Math.max(1, Math.round(this.maxMp * 0.08)),
            Math.max(1, Math.round((estDmg * derived.manaStealPct * leechMult) / 100)),
          );
          this.mp = Math.min(this.maxMp, this.mp + restore);
        }
      }
      return res;
    };
  }

  if (typeof origGetHeroTotalStats === 'function') {
    proto.getHeroTotalStats = function patchedGetHeroTotalStats(now?: number) {
      activeEngine = this;
      const base = origGetHeroTotalStats.call(this, now);
      if (!base) return base;
      const { derived } = getDiaRpgState();
      return {
        ...base,
        attackPower: (base.attackPower || 0) + derived.engineAtkBonus,
        maxHp: (base.maxHp || 0) + derived.engineHpBonus,
        maxMp: (base.maxMp || 0) + derived.engineMpBonus,
        defense: (base.defense || 0) + derived.engineDefBonus,
        critRate: Math.min(85, (base.critRate || 0) + derived.engineCritBonus),
        attackSpeed:
          typeof base.attackSpeed === 'number' && base.attackSpeed > 0
            ? base.attackSpeed / getD2IasAttackSpeedMult(derived.iasPct, derived.weaponSpeed)
            : base.attackSpeed,
        moveSpeed: Math.round((base.moveSpeed || 195) * getD2FrwSpeedMult(derived.frwPct)),
      };
    };
  }

  if (typeof origGrantXp === 'function') {
    proto.grantXp = function patchedGrantXp(amount: number, now: number) {
      activeEngine = this;
      if (!Number.isFinite(amount) || amount <= 0) {
        return origGrantXp.call(this, amount, now);
      }
      const ep = Number(this.currentStageDef?.episode) || getDiaRpgState().activeEpisode || 1;
      const beforeLv = Math.max(1, this.save?.level || 1);
      this.__diaFieldXpFrac =
        (Number(this.__diaFieldXpFrac) || 0) + computeDiaScaledXp(amount, beforeLv, ep);
      const whole = Math.floor(this.__diaFieldXpFrac);
      if (whole <= 0) return;
      this.__diaFieldXpFrac -= whole;
      const res = origGrantXp.call(this, whole, now);
      const afterLv = Math.max(1, this.save?.level || 1);
      if (afterLv > beforeLv) {
        syncDiaEngineContext({ level: afterLv });
        if (!this.arenaSuspended && typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('snshero:dia-levelup-skill-tree', { detail: { level: afterLv } }),
          );
        }
      }
      return res;
    };
  }

  if (typeof origStartGame === 'function') {
    proto.startGame = function patchedStartGame(playerName?: string, targetStage?: number) {
      activeEngine = this;
      ensureDiaSanctuaryHubFacility(this);
      const res = origStartGame.call(this, playerName, targetStage);
      ensureDiaSanctuaryHubFacility(this);
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || 1,
        level: Math.max(1, this.save?.level || 1),
        reincarnation: Math.max(0, this.save?.reincarnation || 0),
        inArena: Boolean(this.arenaSuspended),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return res;
    };
  }

  if (typeof origLoadStage === 'function') {
    proto.loadStage = function patchedLoadStage(episode: number, ...rest: any[]) {
      activeEngine = this;
      const res = origLoadStage.call(this, episode, ...rest);
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || episode || 1,
        level: Math.max(1, this.save?.level || 1),
        reincarnation: Math.max(0, this.save?.reincarnation || 0),
        inArena: Boolean(this.arenaSuspended),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return res;
    };
  }

  if (typeof origResetProgress === 'function') {
    proto.resetProgress = function patchedResetProgress() {
      activeEngine = this;
      resetDiaRpgState();
      return origResetProgress.call(this);
    };
  }

  // Learned D2 Movement Skill / Enigma ('수수께끼') Teleport execution & cooldown on Field!
  if (typeof origGetFieldDashCooldownMs === 'function') {
    proto.getFieldDashCooldownMs = function patchedGetFieldDashCooldownMs() {
      const { profile, derived } = getDiaRpgState();
      const move = getActiveDiaMovementSkill(profile, derived);
      if (move) {
        return Math.round(move.cooldownSec * 1000);
      }
      if (derived.teleport) {
        return 650;
      }
      return origGetFieldDashCooldownMs.call(this);
    };
  }

  if (typeof origTriggerDash === 'function') {
    proto.triggerDash = function patchedFieldTriggerDash(this: any): boolean {
      activeEngine = this;
      const { profile, derived } = getDiaRpgState();
      const move = getActiveDiaMovementSkill(profile, derived);
      if (!move) {
        return origTriggerDash.call(this);
      }
      if (!this.started || !this.player || this.player.isDead) return false;
      const now = Date.now();
      const cdMs = this.getFieldDashCooldownMs();
      if (now - (this.lastDashAt || 0) < cdMs) return false;
      this.lastDashAt = now;

      const skId = move.skill.id;
      const prevX = this.player.x;
      const prevY = this.player.y;
      const dirMap: Record<'up' | 'down' | 'left' | 'right', [number, number]> = {
        up: [0, -1],
        down: [0, 1],
        left: [-1, 0],
        right: [1, 0],
      };
      const [dx, dy] = dirMap[(this.player.orientation || 'down') as 'up' | 'down' | 'left' | 'right'] || [0, 1];
      const maxSteps =
        skId === 'sor_teleport' || skId === 'war_blade_warp' || skId === 'asn_dragon_flight'
          ? 5
          : 4;
      for (let step = maxSteps; step >= 1; step--) {
        const nx = this.player.gridX + dx * step;
        const ny = this.player.gridY + dy * step;
        if (typeof this.isWalkable === 'function' ? this.isWalkable(nx, ny) : true) {
          this.player.gridX = nx;
          this.player.gridY = ny;
          this.player.x = nx * 16;
          this.player.y = ny * 16;
          break;
        }
      }
      this.player.invincibleUntil = Math.max(this.player.invincibleUntil || 0, now + 520);

      const vfxId =
        skId === 'sor_teleport' || skId === 'asn_dragon_flight'
          ? 'celia_gust'
          : skId === 'war_blade_warp'
            ? 'ignis_flame'
            : 'kadan_slash';
      this.pushPixelFx?.(vfxId, prevX + 8, prevY + 8, 360, 'dash-src', now);
      this.pushPixelFx?.(vfxId, this.player.x + 8, this.player.y + 8, 420, 'dash-dst', now);

      const soundName =
        skId === 'sor_teleport' || skId === 'war_blade_warp' || skId === 'asn_dragon_flight'
          ? 'teleport'
          : 'slash';
      this.audio?.play?.(soundName);

      const isEn = this.lang === 'en';
      const label = isEn ? `${move.skill.nameEn}!` : `${move.skill.nameKo}!`;
      const color =
        skId === 'sor_teleport'
          ? '#7dd3fc'
          : skId === 'war_blade_warp' || skId === 'asn_dragon_flight'
            ? '#e9d5ff'
            : '#fde047';
      this.pushFloatingText?.(this.player.x + 8, this.player.y - 12, label, color, now);

      // Offensive mobility skills also strike active World Raid Boss if landing nearby
      const offensiveMove =
        skId === 'war_blade_warp' ||
        skId === 'asn_dragon_flight' ||
        skId === 'pal_charge' ||
        skId === 'bar_leap_attack';
      if (offensiveMove && this.worldRaid && this.worldRaid.status === 'active') {
        const dist = Math.hypot(
          this.player.gridX - this.worldRaid.gridX,
          this.player.gridY - this.worldRaid.gridY,
        );
        if (dist <= 5.0 && typeof this.damageWorldRaidBoss === 'function') {
          const stats = this.getHeroTotalStats?.(now) || { attackPower: 40 };
          const dmg = Math.max(180, Math.min(640, Math.round((stats.attackPower || 40) * (3.6 + move.effRank * 0.45))));
          this.damageWorldRaidBoss(dmg, this.player.name, true, now);
          this.coop?.broadcastRaidBossHit?.(this.worldRaid.raidId, dmg, this.worldRaid.hp, this.player.name);
        }
      }

      this.emitHud?.();
      return true;
    };
  }

  // Authentic Diablo II Chest TC Drop Hook (100% D2 items, zero legacy equip drops)
  if (typeof origOpenChest === 'function') {
    proto.openChest = function patchedOpenChest(chest: any, now: number) {
      activeEngine = this;
      const wasOpened = Boolean(chest?.opened);
      const prevLen = Array.isArray(this.items) ? this.items.length : 0;
      this.__diaSuppressLegacyLootPopup = true;
      let res: any;
      try {
        res = origOpenChest.call(this, chest, now);
      } finally {
        this.__diaSuppressLegacyLootPopup = false;
      }
      if (Array.isArray(this.items) && this.items.length > prevLen) {
        for (let i = this.items.length - 1; i >= prevLen; i--) {
          const it = this.items[i];
          // Keep legacy gold/coin pickups only; strip legacy Quest equip & potion/herb drops so D2R rollD2MonsterDrops is the single drop source.
          if (it && !it.__diaDrop && !/gold|coin/i.test(String(it.kind || ''))) {
            this.items.splice(i, 1);
          }
        }
      }
      if (!wasOpened && chest?.opened) {
        const { profile, derived } = getDiaRpgState();
        const mlvl = computeAuthenticD2Mlvl(
          this.currentStageDef?.episode || 1,
          profile.reincarnation || this.save?.reincarnation || 0,
        );
        const drops = rollD2MonsterDrops({
          mlvl,
          archetype: 'chest',
          playersCount: profile.playersCount,
          magicFind: derived.magicFind,
          reincarnation: profile.reincarnation || this.save?.reincarnation || 0,
          dropRateMult: isSantaDropBoostActive() ? 2 : 1,
        });
        drops.forEach((d2, idx) => {
          if (idx === 0) {
            const ok = collectDiaDropPayload(d2, false);
            if (ok && this.player) {
              this.pushFloatingText?.(
                this.player.x + 8,
                this.player.y - 14,
                this.lang === 'en' ? d2.labelEn : d2.labelKo,
                d2.groundColor,
                now,
              );
              return;
            }
          }
          spawnD2DropOnFieldOrCollect(this, d2, chest.gridX, chest.gridY, true);
        });
        this.emitHud?.();
      }
      return res;
    };
  }

  // Authentic Diablo II Field Mob Kill Drop Hook (100% D2 items, zero legacy equip drops)
  if (typeof origGrantFieldMobDrops === 'function') {
    proto.grantFieldMobDrops = function patchedGrantFieldMobDrops(victim: any, now: number) {
      activeEngine = this;
      const prevLen = Array.isArray(this.items) ? this.items.length : 0;
      const res = origGrantFieldMobDrops.call(this, victim, now);
      if (Array.isArray(this.items) && this.items.length > prevLen) {
        for (let i = this.items.length - 1; i >= prevLen; i--) {
          const it = this.items[i];
          // Keep legacy gold/coin pickups only; strip legacy Quest equip & potion/herb drops so D2R rollD2MonsterDrops is the single drop source.
          if (it && !it.__diaDrop && !/gold|coin/i.test(String(it.kind || ''))) {
            this.items.splice(i, 1);
          }
        }
      }
      const { profile, derived } = getDiaRpgState();
      // Field kill LAEK (처생) & MAEK (마생)
      if (this.player && !this.player.isDead) {
        if (derived.laek > 0 && this.player.hp > 0 && this.player.hp < this.player.maxHp) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + derived.laek);
          this.save.hp = this.player.hp;
          if ((this.__diaLaekTxtAt || 0) < now - 500) {
            this.__diaLaekTxtAt = now;
            this.pushFloatingText?.(this.player.x + 8, this.player.y - 20, `+${derived.laek}`, '#4ade80', now);
          }
        }
        if (
          derived.maek > 0 &&
          typeof this.mp === 'number' &&
          typeof this.maxMp === 'number' &&
          this.mp < this.maxMp
        ) {
          this.mp = Math.min(this.maxMp, this.mp + derived.maek);
        }
      }
      const mlvl = computeAuthenticD2Mlvl(
        this.currentStageDef?.episode || 1,
        profile.reincarnation || this.save?.reincarnation || 0,
      );
      const spriteStr = String(victim?.kind || victim?.spriteName || '');
      const archetype: DiaMonsterArchetype = victim?.isStageBoss
        ? 'act_boss'
        : victim?.isFieldElite
          ? 'unique_elite'
          : /wraith|ghost|specter|skeleton|bat|eye/i.test(spriteStr)
            ? 'wraith_ghost'
            : 'normal_h2h';
      const drops = rollD2MonsterDrops({
        mlvl,
        archetype,
        playersCount: profile.playersCount,
        magicFind: derived.magicFind,
        reincarnation: profile.reincarnation || this.save?.reincarnation || 0,
        dropRateMult: isSantaDropBoostActive() ? 2 : 1,
      });
      for (const d2 of drops) {
        spawnD2DropOnFieldOrCollect(this, d2, victim?.gridX, victim?.gridY, false);
      }
      return res;
    };
  }

  // Authentic Diablo II Ground Item Pickup Hook
  if (typeof origPickupItem === 'function') {
    proto.pickupItem = function patchedPickupItem(item: any, now: number) {
      activeEngine = this;
      const d2 = item?.__diaDrop as DiaDropPayload | undefined;
      if (d2) {
        const ok = collectDiaDropPayload(d2, false);
        if (ok) {
          if (Array.isArray(this.items)) {
            const idx = this.items.indexOf(item);
            if (idx >= 0) this.items.splice(idx, 1);
          }
          this.audio?.play?.('loot');
          if (this.player) {
            this.pushFloatingText?.(
              this.player.x + 8,
              this.player.y - 14,
              this.lang === 'en' ? d2.labelEn : d2.labelKo,
              d2.groundColor,
              now,
            );
          }
          this.emitHud?.();
        } else if (typeof this.showToast === 'function') {
          this.showToast(
            this.lang === 'en'
              ? 'Inventory Bag is full (40/40)! Sell or discard items first.'
              : '가방이 가득 찼습니다 (40/40)! 장비를 먼저 처분해 주세요.',
          );
        }
        return;
      }

      // Suppress legacy chest sword1/clotharmor modal when D2 chest drop just rolled
      if (this.__diaSuppressLegacyLootPopup) {
        if (Array.isArray(this.items)) {
          const idx = this.items.indexOf(item);
          if (idx >= 0) this.items.splice(idx, 1);
        }
        return;
      }

      return origPickupItem.call(this, item, now);
    };
  }

  // Register Supply Shop (보급품) D2-only chest roller and route chest rewards strictly into D2 bag
  if (typeof window !== 'undefined') {
    window.__diaRollSupplyChestItems = (tier: 'bronze' | 'silver' | 'gold', heroLevel: number) => {
      const { profile, derived } = getDiaRpgState();
      const lv = Math.max(1, Math.floor(heroLevel || profile.level || 1));
      const reinc = profile.reincarnation || 0;
      const mlvl =
        tier === 'gold'
          ? Math.max(65, Math.min(99, lv + 15 + reinc * 15))
          : tier === 'silver'
            ? Math.max(38, Math.min(82, lv + 10 + reinc * 15))
            : Math.max(18, Math.min(60, lv + 5 + reinc * 12));
      const drops = rollDiaSupplyChestDrops(tier, mlvl, reinc, derived.magicFind);
      return drops.map((d) => makeFakeArenaEquipFromD2(d, mlvl));
    };
  }

  if (typeof origGrantSupplyChestItems === 'function') {
    proto.grantSupplyChestItems = function patchedGrantSupplyChestItems(items: any[]) {
      activeEngine = this;
      if (!Array.isArray(items) || items.length === 0) return;
      const mlvl = Math.max(20, (this.save?.level || getDiaRpgState().profile.level || 1) + 5);
      for (const item of items) {
        if (item?.__diaDrop) {
          collectDiaDropPayload(item.__diaDrop, false);
        } else {
          const fallbackD2 = rollForcedD2CategoryDrop('rare', mlvl);
          collectDiaDropPayload(fallbackD2, false);
        }
      }
      this.audio?.play?.('loot');
      this.showToast?.(
        this.lang === 'en'
          ? `[Supply Depot] ${items.length} Diablo II supply item(s) delivered to your D2 Bag!`
          : `[보급품] 디아블로 II 아이템 ${items.length}종이 D2 가방에 지급되었습니다!`,
      );
      this.emitHud?.();
    };
  }

  // Ensure no __diaDrop placeholder or legacy Quest items leak into QuestSaveData.inventory on Arena victory
  // Also mark defeated questMobs grunts dead on field_skirmish completion and advance wave if cleared
  if (typeof origCompleteArenaBattle === 'function') {
    proto.completeArenaBattle = function patchedCompleteArenaBattle(result: any) {
      activeEngine = this;
      if (typeof window !== 'undefined') {
        window.__DIA_LAST_ARENA_RESULT__ = {
          status: 'victory',
          episode: Number(result?.episode || this.currentStageDef?.episode || 0),
          at: Date.now(),
        };
      }
      if (result && Array.isArray(result.itemsEarned)) {
        drainDiaArenaDropsFromEarned(result);
        result.itemsEarned = [];
      }
      const res = origCompleteArenaBattle.call(this, result);
      if (result?.mode === 'field_skirmish' && result?.mobId && Array.isArray(this.questMobs)) {
        const qMob = this.questMobs.find((m: any) => m.id === result.mobId && !m.isDead);
        if (qMob) {
          qMob.hp = 0;
          qMob.isDead = true;
          qMob.deathTimer = 0;
          const aliveRemaining = this.questMobs.filter((m: any) => !m.isDead).length;
          if (aliveRemaining === 0 && !this.stageCleared && this.pendingStageClearAt === 0) {
            const nextWave = (this.currentWaveIndex ?? 0) + 1;
            if (nextWave < (this.currentStageDef?.waves?.length || 0) && typeof this.spawnWave === 'function') {
              this.spawnWave(nextWave);
              this.showToast?.(
                this.lang === 'ko'
                  ? `웨이브 ${nextWave + 1}/${this.currentStageDef.waves.length} 시작!`
                  : `Wave ${nextWave + 1}/${this.currentStageDef.waves.length}!`,
              );
            }
          }
          this.emitHud?.();
        }
      }
      return res;
    };
  }

  if (typeof origFailArenaBattle === 'function') {
    proto.failArenaBattle = function patchedFailArenaBattle(...args: any[]) {
      activeEngine = this;
      if (typeof window !== 'undefined') {
        window.__DIA_LAST_ARENA_RESULT__ = {
          status: 'defeat',
          episode: Number(this.currentStageDef?.episode || 0),
          at: Date.now(),
        };
      }
      return origFailArenaBattle.apply(this, args);
    };
  }

  if (typeof origEmitHud === 'function') {
    proto.emitHud = function patchedEmitHud() {
      activeEngine = this;
      ensureDiaSanctuaryHubFacility(this);
      applyNicknameToEngine(this);
      syncDiaEngineContext({
        started: Boolean(this.started),
        episode: this.currentStageDef?.episode || 1,
        level: Math.max(1, this.save?.level || 1),
        reincarnation: Math.max(0, this.save?.reincarnation || 0),
        inArena: Boolean(this.arenaSuspended),
        inElwinVillage: this.worldMode === 'elwin_hub',
        lang: this.lang === 'en' ? 'en' : 'ko',
        gold: this.save?.gold || 0,
      });
      return origEmitHud.call(this);
    };
  }
}
