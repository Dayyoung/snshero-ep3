import {
  DIA_CLASS_MAP,
  findSkillInClass,
  type DiaClassDef,
  type DiaClassId,
  type DiaSkillDef,
} from './diaSkillsData';
import {
  getDiaBuildPresetById,
  type DiaClassBuildPreset,
} from './diaBuildPresets';
import {
  DIA_D2_BASES,
  DIA_D2_BASE_MAP,
  computeDiaWeaponDisplayRange,
  createStarterEquipmentAndBag,
  getD2ClassShieldBlockBonus,
  getDiaItemRequiredClass,
  mergeDiaStats,
  type DiaEquipItem,
  type DiaEquipSlot,
  type DiaSocketEntry,
} from './diaItemsData';
import {
  DIA_D2_GEMS,
  DIA_D2_GEM_MAP,
  DIA_D2_POTION_MAP,
  DIA_D2_RUNE_MAP,
} from './diaD2ConsumablesAndRunes';
import {
  DIA_D2_SETS,
  DIA_D2_UNIQUES,
  getSocketStatsForTargetSlot,
  recomputeSocketedItem,
} from './diaD2UniquesSetsRunewords';
import {
  buildDiaD2EquipInstance,
  getMaxSocketsForBaseAtIlvl,
  rollD2MonsterDrops,
  wrapEquipToDropPayload,
  type DiaDropPayload,
} from './diaDropEngine';
import {
  DIA_ACT_QUESTS,
  DIA_ENDGAME_ENCOUNTERS,
  DIA_MERC_TEMPLATE_MAP,
  DIA_MERCENARY_TEMPLATES,
  getCurrentTerrorZone,
  type DiaMercAuraId,
} from './diaD2MercenaryAndWorld';
import {
  computeD2EnemyHitChancePct,
  computeD2MonsterAttackRating,
  computeD2WeaponStatEdPct,
  getD2BattleOrdersLifeManaPct,
  getD2ConcentrateDefPct,
  getD2DefianceDefPct,
  getD2HolyShieldBonuses,
  getD2IronSkinDefPct,
  getD2ShoutDefPct,
} from './diaD2CombatFormulas';

export const DIA_STORAGE_KEY = 'dia_rpg_profile_v1';
export const DIA_BAG_CAPACITY = 40;
export const DIA_STASH_CAPACITY = 60;

export interface DiaCoreStats {
  str: number;
  dex: number;
  vit: number;
  ene: number;
}

export interface DiaPotionBuffState {
  staminaUntil: number;
  antidoteUntil: number;
  thawingUntil: number;
}

export interface DiaDropLifetimeStats {
  totalDrops: number;
  runesFound: number;
  gemsFound: number;
  uniquesFound: number;
  setsFound: number;
}

export type DiaMercSlot = 'weapon' | 'helm' | 'armor';

export interface DiaMercenaryState {
  templateId: string;
  alive: boolean;
  equipment: Record<DiaMercSlot, DiaEquipItem | null>;
}

export interface DiaRpgProfile {
  version: 1;
  nickname: string;
  classId: DiaClassId | null;
  /** Selected class build preset ID for AI auto-skill allocation */
  activeBuildId?: string | null;
  ep4SetupCompleted: boolean;
  level: number;
  reincarnation?: number;
  unspentSkillPoints: number;
  unspentStatPoints: number;
  investedStats: DiaCoreStats;
  skills: Record<string, number>;
  skillBar: [string | null, string | null, string | null, string | null];
  equipment: Record<DiaEquipSlot, DiaEquipItem | null>;
  inventory: DiaEquipItem[];
  // Authentic Diablo II Expansion Stashes, Belt, Weapon Swap, Mercenary & World State
  runes: Record<string, number>;
  gems: Record<string, number>;
  potions: Record<string, number>;
  belt: [string, string, string, string];
  playersCount: number; // /players 1 .. 8
  potionBuffs: DiaPotionBuffState;
  dropStats: DiaDropLifetimeStats;
  activeWeaponSet?: 1 | 2;
  equipmentSwap?: { weapon: DiaEquipItem | null; offhand: DiaEquipItem | null };
  equipmentStash?: DiaEquipItem[];
  mercenary?: DiaMercenaryState | null;
  questsCompleted?: Record<string, number>;
  larzukSocketsRemaining?: number;
  charsiImbueRemaining?: number;
  terrorZoneEnabled?: boolean;
  discoveredChronicleIds?: string[];
  /** Permanently imprinted Class Elite Set pieces bought at Maxed Star Altar (active even without equipping!) */
  unlockedAltarSetPieces?: Record<string, string[]>;
  /** Auto-run best gear optimization on every Episode Clear (default true) */
  autoOptimizeOnEpisodeClear?: boolean;
}

export interface DiaActiveSetSummary {
  setId: string;
  nameKo: string;
  nameEn: string;
  equippedCount: number;
  totalPieces: number;
  isFull: boolean;
  activeLinesKo: string[];
  activeLinesEn: string[];
}

export interface DiaDerivedStats {
  str: number;
  dex: number;
  vit: number;
  ene: number;
  meleeAtk: number;
  rangedAtk: number;
  spellPowerPct: number;
  attackRating: number;
  defense: number;
  blockChance: number;
  maxHp: number;
  stamina: number;
  maxMp: number;
  critChance: number;
  fireRes: number;
  coldRes: number;
  lightRes: number;
  poisonRes: number;
  maxFireRes: number;
  maxColdRes: number;
  maxLightRes: number;
  maxPoisonRes: number;
  reincarnation: number;
  difficultyTierKo: string;
  difficultyTierEn: string;
  resPenalty: number;
  statVitResBonus: number;
  statEneResBonus: number;
  avgRes: number;
  elementalDamageMult: number;
  // Extended Diablo II Combat & Loot Attributes
  allSkills: number;
  magicFind: number;
  goldFind: number;
  iasPct: number;
  fcrPct: number;
  frwPct: number;
  fhrPct: number;
  lifeStealPct: number;
  manaStealPct: number;
  laek: number;
  maek: number;
  evasionEstimatePct: number;
  battleOrdersPct: number;
  activeShoutDefPct: number;
  activeHolyShieldDefPct: number;
  activeHolyShieldBlockPct: number;
  weaponScaleRuleKo: string;
  weaponScaleRuleEn: string;
  weaponSpeed: number;
  weaponDmgMin: number;
  weaponDmgMax: number;
  cbPct: number;
  dsPct: number;
  owPct: number;
  drPct: number;
  enemyFireRes: number;
  enemyColdRes: number;
  enemyLightRes: number;
  enemyPoisonRes: number;
  sunderElements: string[];
  hasConvictionAura: boolean;
  hasMeditationAura: boolean;
  mercAura: DiaMercAuraId | null;
  questAllResBonus: number;
  questLifeBonus: number;
  cannotBeFrozen: boolean;
  teleport: boolean;
  activeSets: DiaActiveSetSummary[];
  activeCharmsCount: number;
  // Engine combat bridge deltas (applied cleanly on top of /dia combat)
  engineAtkBonus: number;
  engineHpBonus: number;
  engineMpBonus: number;
  engineDefBonus: number;
  engineCritBonus: number;
}

export interface DiaBuildSummary {
  totalSpent: number;
  treeTotals: [number, number, number];
  archetypeKo: string;
  archetypeEn: string;
}

export type DiaUiMode = 'simple' | 'veteran';
export const DIA_UI_MODE_STORAGE_KEY = 'dia_ui_mode_v1';

export interface DiaRuntimeUiState {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  buildSummary: DiaBuildSummary;
  uiMode: DiaUiMode;
  showEp4Modal: boolean;
  testCatalogModalOpen: boolean;
  activeEpisode: number;
  inElwinVillage: boolean;
  lang: 'ko' | 'en';
  started: boolean;
  liveGold: number;
  announcement: string;
}

function createStarterStash(): Pick<
  DiaRpgProfile,
  'runes' | 'gems' | 'potions' | 'belt' | 'playersCount' | 'potionBuffs' | 'dropStats'
> {
  return {
    // Low starter runes so the player can immediately try Stealth (Tal+Eth) or Spirit (Tal+Thul+Ort+Amn)
    runes: {
      r01: 1,
      r03: 1,
      r05: 1,
      r07: 1,
      r08: 1,
      r09: 1,
      r10: 1,
      r11: 1,
      r15: 1,
    },
    gems: {
      gem_ruby_1: 3,
      gem_sapphire_1: 2,
      gem_topaz_3: 1,
      gem_diamond_3: 1,
    },
    potions: {
      hp2: 5,
      mp2: 5,
      rvs: 2,
      vps: 1,
      yps: 1,
      wms: 1,
      opl: 2,
      gpl: 1,
    },
    belt: ['hp2', 'mp2', 'rvs', 'opl'],
    playersCount: 1,
    potionBuffs: { staminaUntil: 0, antidoteUntil: 0, thawingUntil: 0 },
    dropStats: { totalDrops: 0, runesFound: 0, gemsFound: 0, uniquesFound: 0, setsFound: 0 },
  };
}

export function getDiaQuestBonusTotals(profile?: DiaRpgProfile): {
  skillPoints: number;
  statPoints: number;
  lifeFlat: number;
  allRes: number;
} {
  const map = profile?.questsCompleted || {};
  let skillPoints = 0;
  let statPoints = 0;
  let lifeFlat = 0;
  let allRes = 0;
  for (const q of DIA_ACT_QUESTS) {
    const clears = Math.max(0, Math.min(3, Math.floor(Number(map[q.id]) || 0)));
    if (clears <= 0) continue;
    if (q.skillPoints) skillPoints += q.skillPoints * clears;
    if (q.statPoints) statPoints += q.statPoints * clears;
    if (q.lifeFlat) lifeFlat += q.lifeFlat * clears;
    if (q.allRes) allRes += q.allRes * clears;
  }
  return { skillPoints, statPoints, lifeFlat, allRes };
}

export function getDiaSkillPointBudget(level: number, profile?: DiaRpgProfile): number {
  const questBonus = profile ? getDiaQuestBonusTotals(profile).skillPoints : 0;
  return Math.max(1, Math.floor(Number(level) || 1) + questBonus);
}

export function getTotalSpentDiaSkillPoints(skills: Record<string, number> | undefined): number {
  if (!skills || typeof skills !== 'object') return 0;
  let total = 0;
  for (const rank of Object.values(skills)) {
    const r = Math.floor(Number(rank) || 0);
    if (r > 0) total += r;
  }
  return total;
}

/**
 * Enforces the strict Diablo II skill point invariant:
 * total permanent skill points (spent + unspent) === Math.max(1, level).
 * If spent exceeds budget (e.g. after level resync or stale save), trims excess
 * ranks from leaf/highest-reqLevel skills first so spent never exceeds level.
 */
export function reconcileDiaSkillPoints(p: DiaRpgProfile): boolean {
  let changed = false;
  const budget = getDiaSkillPointBudget(p.level, p);
  let spent = getTotalSpentDiaSkillPoints(p.skills);

  if (spent > budget && p.skills && typeof p.skills === 'object') {
    let excess = spent - budget;
    const cls = p.classId ? DIA_CLASS_MAP[p.classId] : null;
    const skillMeta = new Map<string, DiaSkillDef>();
    if (cls) {
      for (const tree of cls.trees) {
        for (const sk of tree.skills) skillMeta.set(sk.id, sk);
      }
    }
    while (excess > 0) {
      const investedIds = Object.keys(p.skills).filter((id) => (p.skills[id] || 0) > 0);
      if (investedIds.length === 0) break;
      // Prefer trimming skills that aren't required at rank 1 by another invested skill
      const isBlockedAtRank1 = (id: string): boolean => {
        if ((p.skills[id] || 0) > 1) return false;
        for (const otherId of investedIds) {
          if (otherId === id) continue;
          const meta = skillMeta.get(otherId);
          if (meta && meta.prereqs.includes(id)) return true;
        }
        return false;
      };
      const trimmable = investedIds.filter((id) => !isBlockedAtRank1(id));
      const pool = trimmable.length > 0 ? trimmable : investedIds;
      pool.sort((a, b) => {
        const reqDiff = (skillMeta.get(b)?.reqLevel || 0) - (skillMeta.get(a)?.reqLevel || 0);
        if (reqDiff !== 0) return reqDiff;
        return (p.skills[b] || 0) - (p.skills[a] || 0);
      });
      const targetId = pool[0];
      const nextRank = Math.max(0, Math.floor(Number(p.skills[targetId]) || 0) - 1);
      if (nextRank <= 0) {
        delete p.skills[targetId];
      } else {
        p.skills[targetId] = nextRank;
      }
      excess -= 1;
      changed = true;
    }
    if (Array.isArray(p.skillBar)) {
      for (let i = 0; i < 4; i++) {
        const sid = p.skillBar[i];
        if (sid && (p.skills[sid] || 0) <= 0) {
          p.skillBar[i] = null;
          changed = true;
        }
      }
    }
    spent = getTotalSpentDiaSkillPoints(p.skills);
  }

  const expectedUnspent = Math.max(0, budget - spent);
  if (p.unspentSkillPoints !== expectedUnspent) {
    p.unspentSkillPoints = expectedUnspent;
    changed = true;
  }
  return changed;
}

export function reconcileDiaStatPoints(p: DiaRpgProfile): boolean {
  const lv = Math.max(1, Math.floor(Number(p.level) || 1));
  const questStats = getDiaQuestBonusTotals(p).statPoints;
  const statBudget = Math.max(0, (lv - 1) * 5 + questStats);
  const invested =
    Math.max(0, Math.floor(Number(p.investedStats?.str) || 0)) +
    Math.max(0, Math.floor(Number(p.investedStats?.dex) || 0)) +
    Math.max(0, Math.floor(Number(p.investedStats?.vit) || 0)) +
    Math.max(0, Math.floor(Number(p.investedStats?.ene) || 0));
  const expectedUnspent = Math.max(0, statBudget - invested);
  if (p.unspentStatPoints !== expectedUnspent) {
    p.unspentStatPoints = expectedUnspent;
    return true;
  }
  return false;
}

function createDefaultProfile(): DiaRpgProfile {
  const { equipment, inventory } = createStarterEquipmentAndBag();
  return {
    version: 1,
    nickname: '',
    classId: null,
    ep4SetupCompleted: false,
    level: 1,
    unspentSkillPoints: 1,
    unspentStatPoints: 0,
    investedStats: { str: 0, dex: 0, vit: 0, ene: 0 },
    skills: {},
    skillBar: [null, null, null, null],
    equipment,
    inventory,
    ...createStarterStash(),
    activeWeaponSet: 1,
    equipmentSwap: { weapon: null, offhand: null },
    equipmentStash: [],
    mercenary: null,
    questsCompleted: {},
    larzukSocketsRemaining: 1,
    charsiImbueRemaining: 1,
    terrorZoneEnabled: false,
    discoveredChronicleIds: [],
  };
}

function recordChronicleKey(p: DiaRpgProfile, key: string | undefined | null): void {
  if (!key) return;
  if (!Array.isArray(p.discoveredChronicleIds)) {
    p.discoveredChronicleIds = [];
  }
  if (!p.discoveredChronicleIds.includes(key)) {
    p.discoveredChronicleIds.push(key);
  }
}

function recordChronicleKeysForEquip(p: DiaRpgProfile, item: DiaEquipItem | null | undefined): void {
  if (!item) return;
  if (item.uniqueId) recordChronicleKey(p, `u:${item.uniqueId}`);
  if (item.setPieceId) recordChronicleKey(p, `s:${item.setPieceId}`);
  if (item.runewordId) recordChronicleKey(p, `rw:${item.runewordId}`);
}

function backfillChronicleFromProfile(p: DiaRpgProfile): void {
  for (const eq of Object.values(p.equipment)) {
    recordChronicleKeysForEquip(p, eq);
  }
  for (const eq of p.inventory) {
    recordChronicleKeysForEquip(p, eq);
  }
  if (p.equipmentSwap) {
    recordChronicleKeysForEquip(p, p.equipmentSwap.weapon);
    recordChronicleKeysForEquip(p, p.equipmentSwap.offhand);
  }
  for (const eq of p.equipmentStash || []) {
    recordChronicleKeysForEquip(p, eq);
  }
  if (p.mercenary?.equipment) {
    for (const eq of Object.values(p.mercenary.equipment)) {
      recordChronicleKeysForEquip(p, eq);
    }
  }
  for (const [rk, cnt] of Object.entries(p.runes || {})) {
    if (typeof cnt === 'number' && cnt > 0) {
      recordChronicleKey(p, `r:${rk}`);
    }
  }
}

function migrateLegacyItem(it: DiaEquipItem | null): DiaEquipItem | null {
  if (!it) return null;
  if (it.iconUrl) return it;
  const fallbackIconBySlot: Record<DiaEquipSlot, string> = {
    weapon: '/dia-assets/items/wpn_short_sword.png',
    offhand: '/dia-assets/items/off_buckler.png',
    helm: '/dia-assets/items/hlm_shako.png',
    armor: '/dia-assets/items/arm_quilted.png',
    gloves: '/dia-assets/items/glv_leather.png',
    belt: '/dia-assets/items/blt_sash.png',
    boots: '/dia-assets/items/bts_boots.png',
    amulet: '/dia-assets/items/amulet_sun.png',
    ring1: '/dia-assets/items/ring_gold.png',
    ring2: '/dia-assets/items/ring_gold.png',
  };
  return {
    ...it,
    itemCategory: it.itemCategory || 'equip',
    iconUrl: fallbackIconBySlot[it.slot] || '/dia-assets/items/wpn_short_sword.png',
    socketed: Array.isArray(it.socketed) ? it.socketed : [],
    baseStats: it.baseStats || { ...it.stats },
  };
}

function loadProfileFromStorage(): DiaRpgProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(DIA_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<DiaRpgProfile>;
    const base = createDefaultProfile();

    const migratedEquip: Record<DiaEquipSlot, DiaEquipItem | null> = { ...base.equipment };
    if (parsed.equipment && typeof parsed.equipment === 'object') {
      for (const k of Object.keys(base.equipment) as DiaEquipSlot[]) {
        migratedEquip[k] =
          k in parsed.equipment ? migrateLegacyItem(parsed.equipment[k] || null) : base.equipment[k];
      }
    }

    const migratedBag = Array.isArray(parsed.inventory)
      ? (parsed.inventory
          .map((item) => migrateLegacyItem(item))
          .filter(Boolean) as DiaEquipItem[]).slice(0, 320)
      : base.inventory;

    const beltRaw = Array.isArray(parsed.belt) && parsed.belt.length === 4 ? parsed.belt : base.belt;
    const loadedClassId = parsed.classId && DIA_CLASS_MAP[parsed.classId] ? parsed.classId : null;
    const loadedSkills = parsed.skills && typeof parsed.skills === 'object' ? { ...parsed.skills } : {};
    const rawSkillBar = Array.isArray(parsed.skillBar) && parsed.skillBar.length === 4 ? parsed.skillBar : base.skillBar;
    const sanitizedSkillBar: [string | null, string | null, string | null, string | null] = [0, 1, 2, 3].map((i) => {
      const sid = rawSkillBar[i];
      if (typeof sid !== 'string' || !sid) return null;
      if (loadedClassId && (!findSkillInClass(loadedClassId, sid) || (loadedSkills[sid] || 0) <= 0)) {
        return null;
      }
      return sid;
    }) as [string | null, string | null, string | null, string | null];

    const migratedStash = Array.isArray(parsed.equipmentStash)
      ? (parsed.equipmentStash
          .map((item) => migrateLegacyItem(item))
          .filter(Boolean) as DiaEquipItem[]).slice(0, DIA_STASH_CAPACITY)
      : [];

    const parsedSwap = parsed.equipmentSwap;
    const migratedSwap = {
      weapon: migrateLegacyItem(parsedSwap?.weapon || null),
      offhand: migrateLegacyItem(parsedSwap?.offhand || null),
    };

    const parsedMerc = parsed.mercenary;
    const migratedMerc: DiaMercenaryState | null =
      parsedMerc && typeof parsedMerc === 'object' && DIA_MERC_TEMPLATE_MAP[parsedMerc.templateId]
        ? {
            templateId: parsedMerc.templateId,
            alive: parsedMerc.alive !== false,
            equipment: {
              weapon: migrateLegacyItem(parsedMerc.equipment?.weapon || null),
              helm: migrateLegacyItem(parsedMerc.equipment?.helm || null),
              armor: migrateLegacyItem(parsedMerc.equipment?.armor || null),
            },
          }
        : null;

    const loaded: DiaRpgProfile = {
      version: 1,
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname.slice(0, 16) : '',
      classId: loadedClassId,
      ep4SetupCompleted: Boolean(parsed.ep4SetupCompleted),
      level: Math.max(1, Math.floor(Number(parsed.level) || 1)),
      reincarnation: Math.max(0, Math.floor(Number(parsed.reincarnation) || 0)),
      unspentSkillPoints: Math.max(0, Math.floor(Number(parsed.unspentSkillPoints) || 0)),
      unspentStatPoints: Math.max(0, Math.floor(Number(parsed.unspentStatPoints) || 0)),
      investedStats: {
        str: Math.max(0, Number(parsed.investedStats?.str) || 0),
        dex: Math.max(0, Number(parsed.investedStats?.dex) || 0),
        vit: Math.max(0, Number(parsed.investedStats?.vit) || 0),
        ene: Math.max(0, Number(parsed.investedStats?.ene) || 0),
      },
      skills: loadedSkills,
      skillBar: sanitizedSkillBar,
      equipment: migratedEquip,
      inventory: migratedBag,
      runes: parsed.runes && typeof parsed.runes === 'object' ? { ...parsed.runes } : base.runes,
      gems: parsed.gems && typeof parsed.gems === 'object' ? { ...parsed.gems } : base.gems,
      potions: parsed.potions && typeof parsed.potions === 'object' ? { ...parsed.potions } : base.potions,
      belt: [
        String(beltRaw[0] || 'hp2'),
        String(beltRaw[1] || 'mp2'),
        String(beltRaw[2] || 'rvs'),
        String(beltRaw[3] || 'opl'),
      ],
      playersCount: Math.max(1, Math.min(8, Math.floor(Number(parsed.playersCount) || 1))),
      potionBuffs: {
        staminaUntil: Number(parsed.potionBuffs?.staminaUntil) || 0,
        antidoteUntil: Number(parsed.potionBuffs?.antidoteUntil) || 0,
        thawingUntil: Number(parsed.potionBuffs?.thawingUntil) || 0,
      },
      dropStats: {
        totalDrops: Number(parsed.dropStats?.totalDrops) || 0,
        runesFound: Number(parsed.dropStats?.runesFound) || 0,
        gemsFound: Number(parsed.dropStats?.gemsFound) || 0,
        uniquesFound: Number(parsed.dropStats?.uniquesFound) || 0,
        setsFound: Number(parsed.dropStats?.setsFound) || 0,
      },
      activeWeaponSet: parsed.activeWeaponSet === 2 ? 2 : 1,
      equipmentSwap: migratedSwap,
      equipmentStash: migratedStash,
      mercenary: migratedMerc,
      questsCompleted:
        parsed.questsCompleted && typeof parsed.questsCompleted === 'object'
          ? { ...parsed.questsCompleted }
          : {},
      larzukSocketsRemaining:
        typeof parsed.larzukSocketsRemaining === 'number'
          ? Math.max(0, Math.floor(parsed.larzukSocketsRemaining))
          : 1,
      charsiImbueRemaining:
        typeof parsed.charsiImbueRemaining === 'number'
          ? Math.max(0, Math.floor(parsed.charsiImbueRemaining))
          : 1,
      terrorZoneEnabled: Boolean(parsed.terrorZoneEnabled),
      discoveredChronicleIds: Array.isArray(parsed.discoveredChronicleIds)
        ? parsed.discoveredChronicleIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
    backfillChronicleFromProfile(loaded);
    if (reconcileDiaSkillPoints(loaded)) {
      saveProfileToStorage(loaded);
    }
    return loaded;
  } catch {
    return createDefaultProfile();
  }
}

function saveProfileToStorage(profile: DiaRpgProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DIA_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function computeDiaBuildSummary(profile: DiaRpgProfile): DiaBuildSummary {
  const cls = profile.classId ? DIA_CLASS_MAP[profile.classId] : null;
  if (!cls) {
    return {
      totalSpent: 0,
      treeTotals: [0, 0, 0],
      archetypeKo: '미선택',
      archetypeEn: 'Unassigned',
    };
  }
  const totals: [number, number, number] = [0, 0, 0];
  for (let ti = 0; ti < 3; ti++) {
    let sum = 0;
    for (const s of cls.trees[ti].skills) {
      sum += profile.skills[s.id] || 0;
    }
    totals[ti] = sum;
  }
  const totalSpent = totals[0] + totals[1] + totals[2];
  if (totalSpent === 0) {
    return {
      totalSpent: 0,
      treeTotals: totals,
      archetypeKo: '초보자 (미투자)',
      archetypeEn: 'Novice (Unspent)',
    };
  }
  const sorted = totals
    .map((pts, idx) => ({ pts, tree: cls.trees[idx] }))
    .sort((a, b) => b.pts - a.pts);

  const primaryRatio = sorted[0].pts / totalSpent;
  const secondaryRatio = sorted[1].pts / totalSpent;
  if (primaryRatio >= 0.72 || sorted[1].pts === 0) {
    return {
      totalSpent,
      treeTotals: totals,
      archetypeKo: `단일 트리 특화 · ${sorted[0].tree.nameKo}`,
      archetypeEn: `Single-Tree · ${sorted[0].tree.nameEn}`,
    };
  }
  if (secondaryRatio >= 0.2) {
    return {
      totalSpent,
      treeTotals: totals,
      archetypeKo: `2트리 하이브리드 · ${sorted[0].tree.nameKo} + ${sorted[1].tree.nameKo}`,
      archetypeEn: `Dual Hybrid · ${sorted[0].tree.nameEn} + ${sorted[1].tree.nameEn}`,
    };
  }
  return {
    totalSpent,
    treeTotals: totals,
    archetypeKo: '균형형 빌드',
    archetypeEn: 'Balanced Build',
  };
}

export function getDiaReincarnationDifficulty(reincarnation: number): {
  reincarnation: number;
  resPenalty: number;
  tierKo: string;
  tierEn: string;
} {
  const r = Math.max(0, Math.floor(Number(reincarnation) || 0));
  if (r === 0) return { reincarnation: 0, resPenalty: 0, tierKo: '노멀 (보통)', tierEn: 'Normal' };
  if (r === 1) return { reincarnation: 1, resPenalty: -40, tierKo: '나이트메어 (악몽)', tierEn: 'Nightmare' };
  if (r === 2) return { reincarnation: 2, resPenalty: -100, tierKo: '헬 (지옥)', tierEn: 'Hell' };
  const extraPenalty = Math.min(60, (r - 2) * 20);
  return {
    reincarnation: r,
    resPenalty: -(100 + extraPenalty),
    tierKo: `인페르노 (${r}환생)`,
    tierEn: `Inferno (NG+${r})`,
  };
}

export interface DiaLiveCombatBuffs {
  shoutUntil: number;
  shoutDefPct: number;
  battleOrdersUntil: number;
  battleOrdersPct: number;
  battleCommandUntil: number;
  holyShieldUntil: number;
  holyShieldDefPct: number;
  holyShieldBlockPct: number;
  concentrateUntil: number;
  concentrateDefPct: number;
  frenzyUntil: number;
  frenzyStacks: number;
  frenzyIasPct: number;
  frenzyFrwPct: number;
  berserkZeroDefUntil: number;
}

export type DiaLiveBuffKind =
  | 'shout'
  | 'battle_orders'
  | 'battle_command'
  | 'holy_shield'
  | 'concentrate'
  | 'frenzy'
  | 'berserk_zero_def';

const liveCombatBuffs: DiaLiveCombatBuffs = {
  shoutUntil: 0,
  shoutDefPct: 0,
  battleOrdersUntil: 0,
  battleOrdersPct: 0,
  battleCommandUntil: 0,
  holyShieldUntil: 0,
  holyShieldDefPct: 0,
  holyShieldBlockPct: 0,
  concentrateUntil: 0,
  concentrateDefPct: 0,
  frenzyUntil: 0,
  frenzyStacks: 0,
  frenzyIasPct: 0,
  frenzyFrwPct: 0,
  berserkZeroDefUntil: 0,
};

let diaStatsRevision = 1;

export function getDiaStatsRevision(): number {
  return diaStatsRevision;
}

export function clearDiaLiveCombatBuffs(): void {
  liveCombatBuffs.shoutUntil = 0;
  liveCombatBuffs.shoutDefPct = 0;
  liveCombatBuffs.battleOrdersUntil = 0;
  liveCombatBuffs.battleOrdersPct = 0;
  liveCombatBuffs.battleCommandUntil = 0;
  liveCombatBuffs.holyShieldUntil = 0;
  liveCombatBuffs.holyShieldDefPct = 0;
  liveCombatBuffs.holyShieldBlockPct = 0;
  liveCombatBuffs.concentrateUntil = 0;
  liveCombatBuffs.concentrateDefPct = 0;
  liveCombatBuffs.frenzyUntil = 0;
  liveCombatBuffs.frenzyStacks = 0;
  liveCombatBuffs.frenzyIasPct = 0;
  liveCombatBuffs.frenzyFrwPct = 0;
  liveCombatBuffs.berserkZeroDefUntil = 0;
  diaStatsRevision += 1;
}

export function getDiaLiveCombatBuffs(now = Date.now()): DiaLiveCombatBuffs {
  if (liveCombatBuffs.shoutUntil && liveCombatBuffs.shoutUntil <= now) {
    liveCombatBuffs.shoutUntil = 0;
    liveCombatBuffs.shoutDefPct = 0;
  }
  if (liveCombatBuffs.battleOrdersUntil && liveCombatBuffs.battleOrdersUntil <= now) {
    liveCombatBuffs.battleOrdersUntil = 0;
    liveCombatBuffs.battleOrdersPct = 0;
  }
  if (liveCombatBuffs.battleCommandUntil && liveCombatBuffs.battleCommandUntil <= now) {
    liveCombatBuffs.battleCommandUntil = 0;
  }
  if (liveCombatBuffs.holyShieldUntil && liveCombatBuffs.holyShieldUntil <= now) {
    liveCombatBuffs.holyShieldUntil = 0;
    liveCombatBuffs.holyShieldDefPct = 0;
    liveCombatBuffs.holyShieldBlockPct = 0;
  }
  if (liveCombatBuffs.concentrateUntil && liveCombatBuffs.concentrateUntil <= now) {
    liveCombatBuffs.concentrateUntil = 0;
    liveCombatBuffs.concentrateDefPct = 0;
  }
  if (liveCombatBuffs.frenzyUntil && liveCombatBuffs.frenzyUntil <= now) {
    liveCombatBuffs.frenzyUntil = 0;
    liveCombatBuffs.frenzyStacks = 0;
    liveCombatBuffs.frenzyIasPct = 0;
    liveCombatBuffs.frenzyFrwPct = 0;
  }
  if (liveCombatBuffs.berserkZeroDefUntil && liveCombatBuffs.berserkZeroDefUntil <= now) {
    liveCombatBuffs.berserkZeroDefUntil = 0;
  }
  return liveCombatBuffs;
}

export function setDiaLiveCombatBuff(
  buff: DiaLiveBuffKind,
  rank: number,
  durationMs: number,
  now = Date.now(),
): void {
  const r = Math.max(1, Math.floor(rank || 1));
  const until = now + Math.max(500, durationMs);
  if (buff === 'shout') {
    liveCombatBuffs.shoutUntil = until;
    liveCombatBuffs.shoutDefPct = getD2ShoutDefPct(r);
  } else if (buff === 'battle_orders') {
    liveCombatBuffs.battleOrdersUntil = until;
    liveCombatBuffs.battleOrdersPct = getD2BattleOrdersLifeManaPct(r);
  } else if (buff === 'battle_command') {
    liveCombatBuffs.battleCommandUntil = until;
  } else if (buff === 'holy_shield') {
    const hs = getD2HolyShieldBonuses(r);
    liveCombatBuffs.holyShieldUntil = until;
    liveCombatBuffs.holyShieldDefPct = hs.defPct;
    liveCombatBuffs.holyShieldBlockPct = hs.blockPct;
  } else if (buff === 'concentrate') {
    liveCombatBuffs.concentrateUntil = until;
    liveCombatBuffs.concentrateDefPct = getD2ConcentrateDefPct(r);
  } else if (buff === 'frenzy') {
    const prevStacks = liveCombatBuffs.frenzyUntil > now ? liveCombatBuffs.frenzyStacks : 0;
    const stacks = Math.min(5, prevStacks + 1);
    liveCombatBuffs.frenzyUntil = until;
    liveCombatBuffs.frenzyStacks = stacks;
    liveCombatBuffs.frenzyIasPct = 10 + stacks * 8 + Math.min(14, r);
    liveCombatBuffs.frenzyFrwPct = 14 + stacks * 12 + Math.min(20, r * 2);
  } else if (buff === 'berserk_zero_def') {
    liveCombatBuffs.berserkZeroDefUntil = until;
  }
  refreshDiaDerivedStateOnly();
}

export function refreshDiaDerivedStateOnly(): void {
  diaStatsRevision += 1;
  runtimeState = {
    ...runtimeState,
    derived: computeDiaDerivedStats(runtimeState.profile),
  };
  onStatsMutatedCb?.();
  for (const fn of listeners) {
    fn(runtimeState);
  }
}

const PALADIN_AURA_PRIORITY = [
  'pal_fanaticism',
  'pal_conviction',
  'pal_holy_shock',
  'pal_holy_freeze',
  'pal_concentration',
  'pal_sanctuary',
  'pal_salvation',
  'pal_redemption',
  'pal_meditation',
  'pal_vigor',
  'pal_holy_fire',
  'pal_blessed_aim',
  'pal_thorns',
  'pal_cleansing',
  'pal_defiance',
  'pal_resist_lightning',
  'pal_resist_cold',
  'pal_resist_fire',
  'pal_might',
  'pal_prayer',
] as const;

function getInlineActivePaladinAura(profile: DiaRpgProfile): string | null {
  if (profile.classId !== 'paladin') return null;
  let bestId: string | null = null;
  let bestScore = -1;
  for (let idx = 0; idx < PALADIN_AURA_PRIORITY.length; idx++) {
    const id = PALADIN_AURA_PRIORITY[idx];
    const r = profile.skills[id] || 0;
    if (r <= 0) continue;
    const score = r * 10 + (PALADIN_AURA_PRIORITY.length - idx);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

export function computeDiaDerivedStats(profile: DiaRpgProfile): DiaDerivedStats {
  const cls = DIA_CLASS_MAP[profile.classId || 'paladin'];
  const lv = Math.max(1, profile.level || 1);
  const now = Date.now();
  const diff = getDiaReincarnationDifficulty(profile.reincarnation || 0);

  let totalGearStats = {};
  const setPiecesEquipped = new Map<string, Set<string>>();

  // 1. Equipped 10-slot gear (excluding broken 0-durability Ethereal items unless indestructible!)
  for (const item of Object.values(profile.equipment)) {
    if (!item) continue;
    if (
      item.ethereal &&
      !item.stats.indestructible &&
      item.durability !== undefined &&
      item.durability <= 0
    ) {
      continue;
    }
    totalGearStats = mergeDiaStats(totalGearStats, item.stats);
    if (item.setId && item.setPieceId) {
      let setEntry = setPiecesEquipped.get(item.setId);
      if (!setEntry) {
        setEntry = new Set();
        setPiecesEquipped.set(item.setId, setEntry);
      }
      setEntry.add(item.setPieceId);
    }
  }

  // 1b. Permanently Imprinted Class Set Pieces (Star Altar ALL MAX Unlock — Active Even Without Equipping!)
  const unlockedAltarSets = profile.unlockedAltarSetPieces || {};
  for (const [setId, pieceIds] of Object.entries(unlockedAltarSets)) {
    if (!Array.isArray(pieceIds) || pieceIds.length === 0) continue;
    const setDef = DIA_D2_SETS.find((s) => s.id === setId);
    if (!setDef) continue;
    let setEntry = setPiecesEquipped.get(setId);
    if (!setEntry) {
      setEntry = new Set();
      setPiecesEquipped.set(setId, setEntry);
    }
    for (const pid of pieceIds) {
      const alreadyEquipped = setEntry.has(pid);
      setEntry.add(pid);
      if (!alreadyEquipped) {
        const pieceDef = setDef.pieces.find((p) => p.pieceId === pid);
        if (pieceDef?.stats) {
          totalGearStats = mergeDiaStats(totalGearStats, pieceDef.stats);
        }
      }
    }
  }

  // 2. Active Set Partial (2pc/3pc/4pc) & Full Set Bonuses
  const activeSets: DiaActiveSetSummary[] = [];
  for (const [setId, pieceSet] of setPiecesEquipped.entries()) {
    const setDef = DIA_D2_SETS.find((s) => s.id === setId);
    if (!setDef) continue;
    const count = pieceSet.size;
    const linesKo: string[] = [];
    const linesEn: string[] = [];
    for (const pb of setDef.partialBonuses) {
      if (count >= pb.minPieces) {
        totalGearStats = mergeDiaStats(totalGearStats, pb.stats);
        linesKo.push(pb.labelKo);
        linesEn.push(pb.labelEn);
      }
    }
    const isFull = count >= setDef.pieces.length;
    if (isFull) {
      totalGearStats = mergeDiaStats(totalGearStats, setDef.fullBonus.stats);
      linesKo.push(setDef.fullBonus.labelKo);
      linesEn.push(setDef.fullBonus.labelEn);
    }
    activeSets.push({
      setId: setDef.id,
      nameKo: setDef.nameKo,
      nameEn: setDef.nameEn,
      equippedCount: count,
      totalPieces: setDef.pieces.length,
      isFull,
      activeLinesKo: linesKo,
      activeLinesEn: linesEn,
    });
  }

  // 3. Passive Charms in Bag (Small / Large / Grand + Unique Charms honoring 1-per-uniqueId rule!)
  let activeCharmsCount = 0;
  const activeUniqueCharmIds = new Set<string>();
  const sunderElementsSet = new Set<string>();
  for (const bagItem of profile.inventory) {
    if (bagItem.itemCategory !== 'charm') continue;
    if (lv < bagItem.reqLevel) continue;
    if (bagItem.uniqueId) {
      if (activeUniqueCharmIds.has(bagItem.uniqueId)) continue;
      activeUniqueCharmIds.add(bagItem.uniqueId);
    }
    if (bagItem.stats.sunderElement) {
      sunderElementsSet.add(bagItem.stats.sunderElement);
    }
    totalGearStats = mergeDiaStats(totalGearStats, bagItem.stats);
    activeCharmsCount += 1;
  }

  // 3b. Active Mercenary Aura & Runeword Auras (Infinity Conviction, Insight Meditation, Act 2 Merc Aura)
  let mercAura: DiaMercAuraId | null = null;
  let mercConviction = false;
  let mercMeditation = false;
  if (profile.mercenary && profile.mercenary.alive) {
    const tpl = DIA_MERC_TEMPLATE_MAP[profile.mercenary.templateId];
    if (tpl?.auraId) mercAura = tpl.auraId;
    for (const mItem of Object.values(profile.mercenary.equipment)) {
      if (!mItem) continue;
      if (mItem.stats.convictionAura) mercConviction = true;
      if (mItem.stats.meditationAura) mercMeditation = true;
    }
  }

  const questBonus = getDiaQuestBonusTotals(profile);
  const tzBonusMf = profile.terrorZoneEnabled ? getCurrentTerrorZone().bonusMf : 0;

  const st = totalGearStats as DiaEquipItem['stats'];
  const liveBuffs = getDiaLiveCombatBuffs(now);
  const bcBonus = liveBuffs.battleCommandUntil > now ? 1 : 0;
  const allSkills = (st.allSkills || 0) + bcBonus;
  const gearStr = st.str || 0;
  const gearDex = st.dex || 0;
  const gearVit = st.vit || 0;
  const gearEne = st.ene || 0;
  const gearAtk = st.atk || 0;
  const gearRangedAtk = st.rangedAtk || 0;
  const gearSpellPct = st.spellPct || 0;
  const gearDef = st.def || 0;
  const gearBlock = st.blockPct || 0;
  const gearAr = st.ar || 0;
  const gearHp = st.hp || 0;
  const gearMp = st.mp || 0;
  const gearCrit = st.critPct || 0;
  const edPct = (st.edPct || 0) + (mercAura === 'might' ? 45 : 0);
  const edefPct = (st.edefPct || 0) + (mercAura === 'defiance' ? 65 : 0);

  // Base resistances start with Reincarnation (Normal/Nightmare/Hell/Inferno) penalty + gear/charm/set/quest resists
  let fireRes = diff.resPenalty + questBonus.allRes + (st.allRes || 0) + (st.fireRes || 0);
  let coldRes = diff.resPenalty + questBonus.allRes + (st.allRes || 0) + (st.coldRes || 0);
  let lightRes = diff.resPenalty + questBonus.allRes + (st.allRes || 0) + (st.lightRes || 0);
  let poisonRes = diff.resPenalty + questBonus.allRes + (st.allRes || 0) + (st.poisonRes || 0);

  // 4. Max Resistance Caps (base 75%, boosted by runes/uniques & potions up to Diablo II 95% hard cap)
  let maxFireCap = Math.min(95, 75 + (st.maxFireRes || 0));
  let maxColdCap = Math.min(95, 75 + (st.maxColdRes || 0));
  let maxLightCap = Math.min(95, 75 + (st.maxLightRes || 0));
  let maxPoisonCap = Math.min(95, 75 + (st.maxPoisonRes || 0));
  if ((profile.potionBuffs?.thawingUntil || 0) > now) {
    coldRes += 50;
    maxColdCap = Math.min(95, maxColdCap + 10);
  }
  if ((profile.potionBuffs?.antidoteUntil || 0) > now) {
    poisonRes += 50;
    maxPoisonCap = Math.min(95, maxPoisonCap + 10);
  }

  // 5. Invested Class Skills (+All Skills boosts every invested skill!)
  let skillAtkPct = 0;
  let skillSpellPct = allSkills * 8;
  let skillHpFlat = 0;
  let skillMpFlat = 0;
  let skillDefPct = 0;
  let skillCritPct = 0;
  let skillBlockPct = 0;
  let skillArPct = 0;

  const hasActiveShout = liveBuffs.shoutUntil > now && liveBuffs.shoutDefPct > 0;
  const hasActiveHolyShield = liveBuffs.holyShieldUntil > now && liveBuffs.holyShieldDefPct > 0;
  const hasActiveBo = liveBuffs.battleOrdersUntil > now && liveBuffs.battleOrdersPct > 0;
  const activePalAura = getInlineActivePaladinAura(profile);

  if (profile.classId) {
    for (const [skillId, rawRank] of Object.entries(profile.skills)) {
      if (!rawRank || rawRank <= 0) continue;
      const rank = rawRank + allSkills;
      const def = findSkillInClass(profile.classId, skillId);
      if (!def) continue;
      const b = def.bonusPerRank;
      skillAtkPct += (b.atkPct || 0) * rank;
      skillSpellPct += (b.spellPct || 0) * rank;
      skillHpFlat += (b.hpFlat || 0) * rank;
      skillMpFlat += (b.mpFlat || 0) * rank;
      // Authentic D2R Defense & Block buff skills (no double counting)
      if (skillId === 'bar_iron_skin') {
        skillDefPct += getD2IronSkinDefPct(rank);
      } else if (skillId === 'bar_shout') {
        if (!hasActiveShout) {
          skillDefPct += Math.round(getD2ShoutDefPct(rank) * 0.25);
        }
      } else if (skillId === 'pal_holy_shield') {
        if (!hasActiveHolyShield) {
          const hs = getD2HolyShieldBonuses(rank);
          skillDefPct += Math.round(hs.defPct * 0.25);
          skillBlockPct += Math.round(hs.blockPct * 0.25);
        }
      } else if (skillId === 'pal_defiance') {
        if (activePalAura === 'pal_defiance') {
          skillDefPct += getD2DefianceDefPct(rank);
        }
      } else {
        skillDefPct += (b.defPct || 0) * rank;
        skillBlockPct += (b.blockPct || 0) * rank;
      }
      skillCritPct += (b.critPct || 0) * rank;
      skillArPct += (b.arPct || 0) * rank;
      const allR = (b.allRes || 0) * rank;
      fireRes += allR + (b.fireRes || 0) * rank;
      coldRes += allR + (b.coldRes || 0) * rank;
      lightRes += allR + (b.lightRes || 0) * rank;
      poisonRes += allR + (b.poisonRes || 0) * rank;
    }
  }

  // Apply full active Warcry / Holy Shield / Concentrate combat buffs
  const activeShoutDefPct = hasActiveShout ? liveBuffs.shoutDefPct : 0;
  const activeHolyShieldDefPct = hasActiveHolyShield ? liveBuffs.holyShieldDefPct : 0;
  const activeHolyShieldBlockPct = hasActiveHolyShield ? liveBuffs.holyShieldBlockPct : 0;
  const activeConcentrateDefPct = liveBuffs.concentrateUntil > now ? liveBuffs.concentrateDefPct : 0;
  skillDefPct += activeShoutDefPct + activeHolyShieldDefPct + activeConcentrateDefPct;
  skillBlockPct += activeHolyShieldBlockPct;

  const str = cls.baseStats.str + profile.investedStats.str + gearStr;
  const dex = cls.baseStats.dex + profile.investedStats.dex + gearDex;
  const vit = cls.baseStats.vit + profile.investedStats.vit + gearVit;
  const ene = cls.baseStats.ene + profile.investedStats.ene + gearEne;

  // Authentic D2R: Vitality / Energy do NOT grant free elemental resistances
  const statVitResBonus = 0;
  const statEneResBonus = 0;

  // Authentic D2R weapon-subtype STR/DEX % Enhanced Damage scaling!
  const weaponScale = computeD2WeaponStatEdPct(profile.equipment.weapon, str, dex);
  const baseMeleeWeapon = Math.max(8, 10 + gearAtk + (lv - 1) * 1.6);
  const meleeAtk = Math.round(
    baseMeleeWeapon * (1 + (weaponScale.edPct + skillAtkPct + edPct * 0.75) / 100),
  );

  const baseRangedWeapon = Math.max(
    8,
    10 + gearRangedAtk + Math.round(gearAtk * 0.45) + (lv - 1) * 1.5,
  );
  const rangedAtk = Math.round(
    baseRangedWeapon * (1 + (dex * 1.0 + skillAtkPct + edPct * 0.75) / 100),
  );

  const spellPowerPct = Math.round(ene * 1.25 + gearSpellPct + skillSpellPct + (st.fcrPct || 0) * 0.35);

  // Authentic D2R Attack Rating & Defense base formulas (full edefPct, Berserk = 0 def)
  const baseAr = Math.max(15, dex * 5 - 35 + gearAr);
  const attackRating = Math.round(baseAr * (1 + skillArPct / 100));

  const baseDef = Math.floor(dex / 4) + gearDef;
  const berserkZeroDef = liveBuffs.berserkZeroDefUntil > now;
  const defense = berserkZeroDef
    ? 0
    : Math.round(baseDef * (1 + (skillDefPct + edefPct) / 100));

  // Same-level standing physical evasion estimate (D2R cap 95%)
  const estMar = computeD2MonsterAttackRating(lv, false, false);
  const evasionEstimatePct = Math.max(
    0,
    Math.min(95, 100 - computeD2EnemyHitChancePct(estMar, defense, lv, lv, false)),
  );

  // Exact D2R Chance to Block formula: floor((TotalBlocking * (Dex - 15)) / (clvl * 2)), capped at 75%
  // TotalBlocking includes charstats.txt class innate shield block bonus (+30% Pal, +25% Ama/Sin/Bar, +20% Sor/Nec/Dru/War)
  const hasOffhand = Boolean(profile.equipment.offhand);
  const classBlockBonus = hasOffhand && gearBlock > 0 ? getD2ClassShieldBlockBonus(profile.classId) : 0;
  const totalBlocking = gearBlock + classBlockBonus + skillBlockPct;
  const rawBlock =
    hasOffhand && totalBlocking > 0
      ? Math.floor((totalBlocking * Math.max(0, dex - 15)) / Math.max(1, lv * 2))
      : 0;
  const blockChance = Math.min(75, Math.max(0, rawBlock));

  // Exact D2R Level-Up HP & Mana formulas + Authentic Battle Orders rule:
  // Gear +Vitality / +Energy do NOT get multiplied by Battle Orders (+% Max Life/Mana);
  // only Base + Hard-Invested VIT/ENE + Level-Up + Flat +Life/+Mana + Quest Life scale with BO!
  const battleOrdersPct = hasActiveBo ? liveBuffs.battleOrdersPct : 0;
  const boMult = 1 + battleOrdersPct / 100;
  const boostableHp =
    cls.baseHp +
    profile.investedStats.vit * cls.hpPerVit +
    (lv - 1) * cls.hpPerLevel +
    gearHp +
    skillHpFlat +
    questBonus.lifeFlat;
  const nonBoostableVitHp = gearVit * cls.hpPerVit;
  const maxHp = Math.max(40, Math.round(boostableHp * boMult + nonBoostableVitHp));

  const boostableStamina =
    cls.baseStamina + profile.investedStats.vit * cls.staminaPerVit + (lv - 1) * (cls.staminaPerLevel ?? 1);
  const nonBoostableVitStamina = gearVit * cls.staminaPerVit;
  const stamina = Math.round(boostableStamina * boMult + nonBoostableVitStamina);

  const boostableMp =
    cls.baseMp +
    profile.investedStats.ene * cls.mpPerEne +
    (lv - 1) * cls.mpPerLevel +
    gearMp +
    skillMpFlat;
  const nonBoostableEneMp = gearEne * cls.mpPerEne;
  const maxMp = Math.max(10, Math.round(boostableMp * boMult + nonBoostableEneMp));

  // Authentic D2R Critical Strike (CS) + Deadly Strike (DS) independent sequential roll:
  // Total Double-Damage % = CS + (DS / 100) * (100 - CS)
  const baseCritPct = Math.min(85, Math.max(0, 5 + dex * 0.12 + gearCrit + skillCritPct));
  const clampedDsPct = Math.min(100, Math.max(0, st.dsPct || 0));
  const combinedCritPct = baseCritPct + ((100 - baseCritPct) * clampedDsPct) / 100;
  const critChance = Math.min(95, Math.round(combinedCritPct * 10) / 10);

  const clampRes = (v: number, cap = 75) => Math.max(-100, Math.min(cap, Math.round(v)));

  const totalIasPct = Math.max(0, Math.round((st.iasPct || 0) + (liveBuffs.frenzyUntil > now ? liveBuffs.frenzyIasPct : 0)));
  const totalFrwPct = Math.max(0, Math.round((st.frwPct || 0) + (liveBuffs.frenzyUntil > now ? liveBuffs.frenzyFrwPct : 0)));

  // Live combat bridge deltas (applied cleanly to BOTH Field & Tower combat!)
  const offensivePeak =
    Math.max(meleeAtk, rangedAtk) +
    Math.round(spellPowerPct * 0.38) +
    Math.round(totalIasPct * 0.35 + (st.cbPct || 0) * 0.5);
  const engineAtkBonus = Math.max(0, Math.round((offensivePeak - 22) * 0.65));
  const engineHpBonus = Math.max(0, Math.round((maxHp - 40) * 1.0));
  const engineMpBonus = Math.max(0, Math.round((maxMp - 15) * 1.0));
  const engineDefBonus = Math.max(0, Math.round(defense * 0.35 + (st.drPct || 0) * 2));
  const engineCritBonus = Math.max(0, Math.round((critChance - 5) * 0.6));

  return {
    str,
    dex,
    vit,
    ene,
    meleeAtk,
    rangedAtk,
    spellPowerPct,
    attackRating,
    defense,
    blockChance,
    maxHp,
    stamina,
    maxMp,
    critChance,
    fireRes: clampRes(fireRes, maxFireCap),
    coldRes: clampRes(coldRes, maxColdCap),
    lightRes: clampRes(lightRes, maxLightCap),
    poisonRes: clampRes(poisonRes, maxPoisonCap),
    maxFireRes: maxFireCap,
    maxColdRes: maxColdCap,
    maxLightRes: maxLightCap,
    maxPoisonRes: maxPoisonCap,
    reincarnation: diff.reincarnation,
    difficultyTierKo: diff.tierKo,
    difficultyTierEn: diff.tierEn,
    resPenalty: diff.resPenalty,
    statVitResBonus,
    statEneResBonus,
    avgRes: Math.round((clampRes(fireRes, maxFireCap) + clampRes(coldRes, maxColdCap) + clampRes(lightRes, maxLightCap) + clampRes(poisonRes, maxPoisonCap)) / 4),
    elementalDamageMult: Math.round((1 - Math.round((clampRes(fireRes, maxFireCap) + clampRes(coldRes, maxColdCap) + clampRes(lightRes, maxLightCap) + clampRes(poisonRes, maxPoisonCap)) / 4) / 100) * 100) / 100,
    allSkills,
    magicFind: Math.max(0, Math.round((st.mfPct || 0) + tzBonusMf)),
    goldFind: Math.max(0, Math.round(st.gfPct || 0)),
    iasPct: totalIasPct,
    fcrPct: Math.max(0, Math.round(st.fcrPct || 0)),
    frwPct: totalFrwPct,
    fhrPct: Math.max(0, Math.round(st.fhrPct || 0)),
    lifeStealPct: Math.max(0, Math.round(st.lifeStealPct || 0)),
    manaStealPct: Math.max(0, Math.round(st.manaStealPct || 0)),
    laek: Math.max(0, Math.round(st.laek || 0)),
    maek: Math.max(0, Math.round(st.maek || 0)),
    evasionEstimatePct,
    battleOrdersPct,
    activeShoutDefPct,
    activeHolyShieldDefPct,
    activeHolyShieldBlockPct,
    weaponScaleRuleKo: weaponScale.ruleKo,
    weaponScaleRuleEn: weaponScale.ruleEn,
    weaponSpeed: profile.equipment.weapon
      ? (computeDiaWeaponDisplayRange(profile.equipment.weapon)?.wsm ?? 0)
      : 0,
    weaponDmgMin: profile.equipment.weapon
      ? (computeDiaWeaponDisplayRange(profile.equipment.weapon)?.min ?? 1)
      : 1,
    weaponDmgMax: profile.equipment.weapon
      ? (computeDiaWeaponDisplayRange(profile.equipment.weapon)?.max ?? 3)
      : 3,
    cbPct: Math.max(0, Math.round(st.cbPct || 0)),
    dsPct: Math.max(0, Math.round(st.dsPct || 0)),
    owPct: Math.max(0, Math.round(st.owPct || 0)),
    drPct: Math.min(50, Math.max(0, Math.round(st.drPct || 0))),
    enemyFireRes: Math.max(0, Math.round(st.enemyFireRes || 0)),
    enemyColdRes: Math.max(0, Math.round(st.enemyColdRes || 0)),
    enemyLightRes: Math.max(0, Math.round(st.enemyLightRes || 0)),
    enemyPoisonRes: Math.max(0, Math.round(st.enemyPoisonRes || 0)),
    sunderElements: Array.from(sunderElementsSet),
    hasConvictionAura: Boolean(st.convictionAura || mercConviction),
    hasMeditationAura: Boolean(st.meditationAura || mercMeditation),
    mercAura,
    questAllResBonus: questBonus.allRes,
    questLifeBonus: questBonus.lifeFlat,
    cannotBeFrozen: Boolean(st.cannotBeFrozen),
    teleport: Boolean(st.teleport),
    activeSets,
    activeCharmsCount,
    engineAtkBonus,
    engineHpBonus,
    engineMpBonus,
    engineDefBonus,
    engineCritBonus,
  };
}

export function canUnlockOrUpgradeSkill(
  profile: DiaRpgProfile,
  skill: DiaSkillDef,
): { unlocked: boolean; canInvest: boolean; reasonKo?: string; reasonEn?: string } {
  const rank = profile.skills[skill.id] || 0;
  if (profile.level < skill.reqLevel) {
    return {
      unlocked: false,
      canInvest: false,
      reasonKo: `필요 레벨 Lv.${skill.reqLevel}`,
      reasonEn: `Requires Lv.${skill.reqLevel}`,
    };
  }
  for (const preId of skill.prereqs) {
    if ((profile.skills[preId] || 0) < 1) {
      const preDef = profile.classId ? findSkillInClass(profile.classId, preId) : undefined;
      return {
        unlocked: false,
        canInvest: false,
        reasonKo: `선행 스킬 필요: ${preDef?.nameKo || preId}`,
        reasonEn: `Requires: ${preDef?.nameEn || preId}`,
      };
    }
  }
  if (rank >= skill.maxRank) {
    return {
      unlocked: true,
      canInvest: false,
      reasonKo: '최대 랭크 도달',
      reasonEn: 'Max Rank Reached',
    };
  }
  if (profile.unspentSkillPoints <= 0) {
    return {
      unlocked: true,
      canInvest: false,
      reasonKo: '남은 스킬 포인트 부족',
      reasonEn: 'No Skill Points Remaining',
    };
  }
  return { unlocked: true, canInvest: true };
}

type Listener = (state: DiaRuntimeUiState) => void;
const listeners = new Set<Listener>();

function loadDiaUiMode(): DiaUiMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(DIA_UI_MODE_STORAGE_KEY);
      if (raw === 'veteran' || raw === 'simple') return raw;
    }
  } catch {
    // ignore storage restriction
  }
  return 'simple';
}

let runtimeState: DiaRuntimeUiState = (() => {
  const profile = loadProfileFromStorage();
  return {
    profile,
    derived: computeDiaDerivedStats(profile),
    buildSummary: computeDiaBuildSummary(profile),
    uiMode: loadDiaUiMode(),
    showEp4Modal: false,
    testCatalogModalOpen: false,
    activeEpisode: 1,
    inElwinVillage: false,
    lang: 'ko',
    started: false,
    liveGold: 0,
    announcement: '',
  };
})();

export function getDiaUiMode(): DiaUiMode {
  return runtimeState.uiMode;
}

export function setDiaUiMode(mode: DiaUiMode): void {
  if (runtimeState.uiMode === mode) return;
  runtimeState = { ...runtimeState, uiMode: mode };
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DIA_UI_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore
  }
  for (const fn of listeners) fn(runtimeState);
}

let onStatsMutatedCb: (() => void) | null = null;
export function registerDiaStatsMutatedCallback(cb: () => void): void {
  onStatsMutatedCb = cb;
}

function notify(announce?: string): void {
  diaStatsRevision += 1;
  runtimeState = {
    ...runtimeState,
    derived: computeDiaDerivedStats(runtimeState.profile),
    buildSummary: computeDiaBuildSummary(runtimeState.profile),
    announcement: announce !== undefined ? announce : runtimeState.announcement,
  };
  saveProfileToStorage(runtimeState.profile);
  onStatsMutatedCb?.();
  for (const fn of listeners) {
    fn(runtimeState);
  }
}

export function getDiaRpgState(): DiaRuntimeUiState {
  return runtimeState;
}

export function subscribeDiaRpg(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function applyDiaResistanceToDamage(
  rawDamage: number,
  element: 'physical' | 'fire' | 'cold' | 'light' | 'poison' | 'mixed' = 'mixed',
): number {
  if (!Number.isFinite(rawDamage) || rawDamage <= 0) return 0;
  const { derived } = runtimeState;
  const physMult = 1 - Math.min(50, Math.max(0, derived.drPct || 0)) / 100;
  if (element === 'physical') {
    return Math.max(1, Math.round(rawDamage * physMult));
  }
  if (element === 'mixed') {
    const elemMult = Math.max(0.05, 1 - (derived.avgRes || 0) / 100);
    return Math.max(1, Math.round(rawDamage * (0.6 * physMult + 0.4 * elemMult)));
  }
  const resVal =
    element === 'fire'
      ? derived.fireRes
      : element === 'cold'
        ? derived.coldRes
        : element === 'light'
          ? derived.lightRes
          : derived.poisonRes;
  const mult = Math.max(0.05, 1 - resVal / 100);
  return Math.max(1, Math.round(rawDamage * mult));
}

export function syncDiaEngineContext(ctx: {
  episode?: number;
  level?: number;
  reincarnation?: number;
  inArena?: boolean;
  inElwinVillage?: boolean;
  lang?: 'ko' | 'en';
  started?: boolean;
  gold?: number;
}): void {
  let changed = false;
  const p = runtimeState.profile;

  if (typeof ctx.level === 'number' && Number.isFinite(ctx.level) && !ctx.inArena) {
    const nextLevel = Math.max(1, Math.floor(ctx.level));
    if (nextLevel !== p.level) {
      p.level = nextLevel;
      changed = true;
    }
  }
  if (typeof ctx.reincarnation === 'number' && Number.isFinite(ctx.reincarnation)) {
    const nextReinc = Math.max(0, Math.floor(ctx.reincarnation));
    if ((p.reincarnation || 0) !== nextReinc) {
      if (nextReinc > (p.reincarnation || 0)) {
        const diffGain = nextReinc - (p.reincarnation || 0);
        p.larzukSocketsRemaining = (p.larzukSocketsRemaining ?? 1) + diffGain;
        p.charsiImbueRemaining = (p.charsiImbueRemaining ?? 1) + diffGain;
      }
      p.reincarnation = nextReinc;
      changed = true;
    }
  }
  if (reconcileDiaStatPoints(p)) {
    changed = true;
  }
  if (reconcileDiaSkillPoints(p)) {
    changed = true;
  }
  if (typeof ctx.episode === 'number' && ctx.episode !== runtimeState.activeEpisode) {
    runtimeState.activeEpisode = ctx.episode;
    changed = true;
  }
  if (typeof ctx.inElwinVillage === 'boolean' && ctx.inElwinVillage !== runtimeState.inElwinVillage) {
    runtimeState.inElwinVillage = ctx.inElwinVillage;
    changed = true;
  }
  if (ctx.lang && ctx.lang !== runtimeState.lang) {
    runtimeState.lang = ctx.lang;
    changed = true;
  }
  if (typeof ctx.started === 'boolean' && ctx.started !== runtimeState.started) {
    runtimeState.started = ctx.started;
    changed = true;
  }
  if (typeof ctx.gold === 'number' && ctx.gold !== runtimeState.liveGold) {
    runtimeState.liveGold = ctx.gold;
    changed = true;
  }

  if (
    runtimeState.started &&
    runtimeState.activeEpisode === 4 &&
    !p.ep4SetupCompleted &&
    !runtimeState.showEp4Modal
  ) {
    runtimeState.showEp4Modal = true;
    changed = true;
  }

  if (changed) {
    notify();
  }
}

export function setDiaPlayersCount(count: number): void {
  const clamped = Math.max(1, Math.min(8, Math.floor(count || 1)));
  runtimeState.profile.playersCount = clamped;
  notify(
    runtimeState.lang === 'ko'
      ? `/players ${clamped} 적용 — 몬스터 NoDrop 확률이 디아블로 II 공식대로 감소합니다.`
      : `/players ${clamped} set — Monster NoDrop odds reduced per D2 formula.`,
  );
}

export function openEp4SetupModal(forceResetSetup = false): void {
  if (forceResetSetup) {
    runtimeState.profile.ep4SetupCompleted = false;
  }
  runtimeState.showEp4Modal = true;
  notify();
}

export function closeEp4SetupModal(): void {
  runtimeState.showEp4Modal = false;
  notify();
}

export function openDiaTestCatalogModal(): void {
  runtimeState.testCatalogModalOpen = true;
  notify();
}

export function closeDiaTestCatalogModal(): void {
  runtimeState.testCatalogModalOpen = false;
  notify();
}

export function applyDiaClassLevelTest(
  classId: DiaClassId,
  targetLevel: number,
): { classDef: DiaClassDef; level: number; statPoints: number; skillPoints: number } | null {
  const cls = DIA_CLASS_MAP[classId];
  if (!cls) return null;
  const safeLevel = Math.max(1, Math.min(99, Math.floor(Number(targetLevel) || 1)));
  const p = runtimeState.profile;
  p.classId = classId;
  p.ep4SetupCompleted = true;
  p.level = safeLevel;
  p.skills = {};
  p.skillBar = [null, null, null, null];
  p.investedStats = { str: 0, dex: 0, vit: 0, ene: 0 };
  clearDiaLiveCombatBuffs();
  reconcileDiaStatPoints(p);
  reconcileDiaSkillPoints(p);
  runtimeState.showEp4Modal = false;
  notify(
    runtimeState.lang === 'ko'
      ? `[테스트 모드] ${cls.nameKo} Lv.${safeLevel} 적용 (스탯 +${p.unspentStatPoints}, 스킬 +${p.unspentSkillPoints})`
      : `[TEST MODE] ${cls.nameEn} Lv.${safeLevel} applied (+${p.unspentStatPoints} Stats, +${p.unspentSkillPoints} Skills)`,
  );
  return {
    classDef: cls,
    level: safeLevel,
    statPoints: p.unspentStatPoints,
    skillPoints: p.unspentSkillPoints,
  };
}

export function grantDiaTestItems(
  items: DiaEquipItem[],
  dedupe = false,
): { added: number; totalBag: number } {
  const p = runtimeState.profile;
  const existingKeys = new Set<string>();
  const keyOf = (it: DiaEquipItem | null | undefined): string | null => {
    if (!it) return null;
    if (it.uniqueId) return `u:${it.uniqueId}`;
    if (it.setPieceId) return `s:${it.setPieceId}`;
    if (it.runewordId) return `rw:${it.runewordId}`;
    return null;
  };
  if (dedupe) {
    for (const eq of Object.values(p.equipment)) {
      const k = keyOf(eq);
      if (k) existingKeys.add(k);
    }
    for (const eq of p.inventory) {
      const k = keyOf(eq);
      if (k) existingKeys.add(k);
    }
  }

  let added = 0;
  for (const item of items) {
    const k = keyOf(item);
    if (dedupe && k && existingKeys.has(k)) continue;
    p.inventory.push(item);
    recordChronicleKeysForEquip(p, item);
    if (item.rarity === 'unique') {
      p.dropStats.uniquesFound = (p.dropStats.uniquesFound || 0) + 1;
    } else if (item.rarity === 'set') {
      p.dropStats.setsFound = (p.dropStats.setsFound || 0) + 1;
    }
    if (k) existingKeys.add(k);
    added += 1;
  }

  notify(
    added === 1
      ? runtimeState.lang === 'ko'
        ? `[테스트 아이템] ${items[0].nameKo} 획득`
        : `[Test Item] Acquired ${items[0].nameEn}`
      : runtimeState.lang === 'ko'
        ? `[테스트 아이템] ${added}종 지급 완료 (보유 ${p.inventory.length}개)`
        : `[Test Items] Granted ${added} items (Bag: ${p.inventory.length})`,
  );
  return { added, totalBag: p.inventory.length };
}

const DIA_TEST_MODES_STORAGE_KEY = 'snshero_dia_test_modes_v1';

export interface DiaPersistedTestModes {
  xpMult: number;
  speedMult: number;
  worldClockHour: number | null;
  autoPlay: boolean | null;
}

function loadPersistedDiaTestModes(): DiaPersistedTestModes {
  const defaults: DiaPersistedTestModes = {
    xpMult: 1,
    speedMult: 1,
    worldClockHour: null,
    autoPlay: null,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(DIA_TEST_MODES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return defaults;
    const xpMult = Number.isFinite(parsed.xpMult)
      ? Math.max(1, Math.min(50, Math.round(parsed.xpMult)))
      : 1;
    const speedMult = Number.isFinite(parsed.speedMult)
      ? Math.max(1, Math.min(20, Math.round(parsed.speedMult * 10) / 10))
      : 1;
    const worldClockHour =
      typeof parsed.worldClockHour === 'number' && Number.isFinite(parsed.worldClockHour)
        ? Math.max(0, Math.min(24, parsed.worldClockHour))
        : null;
    const autoPlay = typeof parsed.autoPlay === 'boolean' ? parsed.autoPlay : null;
    return { xpMult, speedMult, worldClockHour, autoPlay };
  } catch {
    return defaults;
  }
}

const initialTestModes = loadPersistedDiaTestModes();
let diaTestXpMult = initialTestModes.xpMult;
let diaTestSpeedMult = initialTestModes.speedMult;
let diaTestWorldClockHour: number | null = initialTestModes.worldClockHour;
let diaTestAutoPlay: boolean | null = initialTestModes.autoPlay;

if (typeof window !== 'undefined' && diaTestSpeedMult > 1) {
  (window as unknown as { __DIA_TEST_SPEED_MULT__?: number }).__DIA_TEST_SPEED_MULT__ = diaTestSpeedMult;
}

function persistDiaTestModes(): void {
  if (typeof window === 'undefined') return;
  try {
    if (
      diaTestXpMult <= 1 &&
      diaTestSpeedMult <= 1 &&
      diaTestWorldClockHour === null &&
      diaTestAutoPlay === null
    ) {
      window.localStorage.removeItem(DIA_TEST_MODES_STORAGE_KEY);
      return;
    }
    const payload: DiaPersistedTestModes = {
      xpMult: diaTestXpMult,
      speedMult: diaTestSpeedMult,
      worldClockHour: diaTestWorldClockHour,
      autoPlay: diaTestAutoPlay,
    };
    window.localStorage.setItem(DIA_TEST_MODES_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function getPersistedDiaTestModes(): DiaPersistedTestModes {
  return {
    xpMult: diaTestXpMult,
    speedMult: diaTestSpeedMult,
    worldClockHour: diaTestWorldClockHour,
    autoPlay: diaTestAutoPlay,
  };
}

export function getDiaTestXpMult(): number {
  return diaTestXpMult;
}

export function setDiaTestXpMult(mult: number): number {
  const clamped = Number.isFinite(mult) ? Math.max(1, Math.min(50, Math.round(mult))) : 1;
  diaTestXpMult = clamped;
  persistDiaTestModes();
  return diaTestXpMult;
}

export function toggleDiaTestXpBoost(): number {
  return setDiaTestXpMult(diaTestXpMult > 1 ? 1 : 10);
}

export function getDiaTestSpeedMult(): number {
  return diaTestSpeedMult;
}

export function setDiaTestSpeedMult(mult: number): number {
  const clamped = Number.isFinite(mult) ? Math.max(1, Math.min(20, Math.round(mult * 10) / 10)) : 1;
  diaTestSpeedMult = clamped;
  if (typeof window !== 'undefined') {
    (window as unknown as { __DIA_TEST_SPEED_MULT__?: number }).__DIA_TEST_SPEED_MULT__ = clamped;
  }
  persistDiaTestModes();
  return diaTestSpeedMult;
}

export function toggleDiaTestSpeedBoost(): number {
  return setDiaTestSpeedMult(diaTestSpeedMult > 1 ? 1 : 10);
}

export function setDiaTestWorldClockHour(hour: number | null): number | null {
  diaTestWorldClockHour =
    typeof hour === 'number' && Number.isFinite(hour) ? Math.max(0, Math.min(24, hour)) : null;
  persistDiaTestModes();
  return diaTestWorldClockHour;
}

export function setDiaTestAutoPlay(enabled: boolean | null): boolean | null {
  diaTestAutoPlay = typeof enabled === 'boolean' ? enabled : null;
  persistDiaTestModes();
  return diaTestAutoPlay;
}

export function resetAllDiaTestModes(): DiaPersistedTestModes {
  const prev = getPersistedDiaTestModes();
  diaTestXpMult = 1;
  diaTestSpeedMult = 1;
  diaTestWorldClockHour = null;
  diaTestAutoPlay = null;
  if (typeof window !== 'undefined') {
    (window as unknown as { __DIA_TEST_SPEED_MULT__?: number }).__DIA_TEST_SPEED_MULT__ = 1;
    try {
      window.localStorage.removeItem(DIA_TEST_MODES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return prev;
}

/**
 * Diablo II style /dia XP pacing:
 * - Scales down vanilla Quest's fast arcade XP orbs (~5x slower) so Episode 1 finishes around Lv.2~3 instead of Lv.5.
 * - Applies D2 level-above-zone diminishing returns when outleveling the current Episode.
 * - When `/test level` is active (diaTestXpMult > 1), multiplies normal /dia XP by diaTestXpMult (10x) without zone penalty.
 */
export function computeDiaScaledXp(rawAmount: number, playerLevel: number, episode: number): number {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) return 0;
  if (diaTestXpMult > 1) {
    return Math.max(0, rawAmount * 0.2 * diaTestXpMult);
  }
  const ep = Math.max(1, Math.floor(episode || 1));
  const lv = Math.max(1, Math.floor(playerLevel || 1));
  const expectedLevel = Math.max(2, ep * 2);
  const over = Math.max(0, lv - expectedLevel);
  const overPenalty = over > 0 ? Math.max(0.25, 1 / (1 + over * 0.55)) : 1;
  return Math.max(0, rawAmount * 0.2 * overPenalty);
}

/**
 * Banks skill points earned during Episodes 0-3 (where skill selection popups are suppressed)
 * so the player can spend all accumulated early skill points immediately upon starting Episode 4.
 */
export function syncDiaArenaLevel(arenaLevel: number): void {
  if (!Number.isFinite(arenaLevel)) return;
  const p = runtimeState.profile;
  const nextLevel = Math.max(1, Math.floor(arenaLevel));
  let changed = false;
  if (nextLevel !== p.level) {
    p.level = nextLevel;
    changed = true;
  }
  if (reconcileDiaStatPoints(p)) changed = true;
  if (reconcileDiaSkillPoints(p)) changed = true;
  if (changed) notify();
}

export function bankEarlyDiaSkillPoints(_points: number, arenaLevel?: number): { total: number; gained: number } {
  const p = runtimeState.profile;
  const prevUnspent = p.unspentSkillPoints;
  if (typeof arenaLevel === 'number' && Number.isFinite(arenaLevel)) {
    const nextLevel = Math.max(1, Math.floor(arenaLevel));
    if (nextLevel !== p.level) {
      p.level = nextLevel;
    }
  }
  reconcileDiaStatPoints(p);
  reconcileDiaSkillPoints(p);
  const gained = Math.max(0, p.unspentSkillPoints - prevUnspent);
  notify();
  return { total: p.unspentSkillPoints, gained };
}

export function completeEp4Setup(
  nickname: string,
  classId: DiaClassId,
  buildId?: string | null,
): void {
  const cleanName = nickname.trim().slice(0, 16) || (runtimeState.lang === 'ko' ? '카단' : 'Kadan');
  const p = runtimeState.profile;
  p.nickname = cleanName;
  if (p.classId && p.classId !== classId) {
    p.skills = {};
    p.skillBar = [null, null, null, null];
  }
  p.classId = classId;
  const preset = getDiaBuildPresetById(classId, buildId || p.activeBuildId);
  p.activeBuildId = preset?.id || null;
  p.ep4SetupCompleted = true;
  reconcileDiaSkillPoints(p);
  runtimeState.showEp4Modal = false;
  const cls = DIA_CLASS_MAP[classId];
  const availablePts = p.unspentSkillPoints;
  notify(
    runtimeState.lang === 'ko'
      ? `${cleanName} (${cls.nameKo}) 선택 완료! 보유 스킬 포인트 ${availablePts}개를 지금 사용할 수 있습니다.`
      : `${cleanName} (${cls.nameEn}) selected! ${availablePts} banked skill point(s) ready to spend.`,
  );
}

export type DiaShapeshiftForm = 'human' | 'werewolf' | 'werebear';

export type DiaSkillFormRule =
  | 'transform_werewolf'
  | 'transform_werebear'
  | 'werewolf_only'
  | 'werebear_only'
  | 'any_beast'
  | 'allowed_while_shifted'
  | 'human_only';

const DRU_ALLOWED_WHILE_SHIFTED_IDS = new Set<string>([
  // All 10 Druid Summoning skills (D2 / D2R: usable while shapeshifted)
  'dru_raven',
  'dru_poison_creeper',
  'dru_oak_sage',
  'dru_spirit_wolf',
  'dru_carrion_vine',
  'dru_heart_of_wolverine',
  'dru_dire_wolf',
  'dru_solar_creeper',
  'dru_spirit_of_barbs',
  'dru_grizzly',
  // Persistent Elemental skills (D2R 2.4+: usable/maintained while shapeshifted)
  'dru_armageddon',
  'dru_hurricane',
  'dru_cyclone_armor',
  // Shapeshift passive
  'dru_lycanthropy',
]);

const DRU_WEREWOLF_ONLY_IDS = new Set<string>([
  'dru_feral_rage',
  'dru_rabies',
  'dru_fury',
]);

const DRU_WEREBEAR_ONLY_IDS = new Set<string>([
  'dru_maul',
  'dru_shock_wave',
]);

const DRU_ANY_BEAST_IDS = new Set<string>([
  'dru_fire_claws',
  'dru_hunger',
]);

/**
 * Authentic Diablo II (D2R 2.4+) shapeshift casting rules:
 * - Summons & persistent elemental skills (Armageddon, Hurricane, Cyclone Armor) can be used while shifted.
 * - Direct-cast elemental spells (Firestorm, Molten Boulder, Arctic Blast, Fissure, Twister, Volcano, Tornado)
 *   and other non-druid direct spells require reverting to Human form first.
 * - Beast-only attacks require matching Werewolf / Werebear form.
 */
export function classifyDiaSkillShapeshiftRule(skillId: string): DiaSkillFormRule {
  if (skillId === 'dru_werewolf') return 'transform_werewolf';
  if (skillId === 'dru_werebear') return 'transform_werebear';
  if (DRU_WEREWOLF_ONLY_IDS.has(skillId)) return 'werewolf_only';
  if (DRU_WEREBEAR_ONLY_IDS.has(skillId)) return 'werebear_only';
  if (DRU_ANY_BEAST_IDS.has(skillId)) return 'any_beast';
  if (DRU_ALLOWED_WHILE_SHIFTED_IDS.has(skillId)) return 'allowed_while_shifted';
  return 'human_only';
}

interface DiaShapeshiftOverride {
  form: DiaShapeshiftForm;
  untilMs: number;
  returnToForm: DiaShapeshiftForm;
  reasonKo?: string;
  reasonEn?: string;
}

let preferredShapeshiftForm: 'werewolf' | 'werebear' | null = null;
let shapeshiftOverride: DiaShapeshiftOverride | null = null;

export function getDefaultDiaShapeshiftForm(profile?: DiaRpgProfile): DiaShapeshiftForm {
  const p = profile || runtimeState.profile;
  if (p.classId !== 'druid') return 'human';
  const bar = Array.isArray(p.skillBar) ? p.skillBar : [];
  const hasWolfLearned = (p.skills['dru_werewolf'] || 0) > 0;
  const hasBearLearned = (p.skills['dru_werebear'] || 0) > 0;

  const wolfOnBar = hasWolfLearned && bar.includes('dru_werewolf');
  const bearOnBar = hasBearLearned && bar.includes('dru_werebear');

  if (wolfOnBar && bearOnBar) {
    if (preferredShapeshiftForm === 'werebear') return 'werebear';
    if (preferredShapeshiftForm === 'werewolf') return 'werewolf';
    return bar.indexOf('dru_werewolf') <= bar.indexOf('dru_werebear') ? 'werewolf' : 'werebear';
  }
  if (wolfOnBar) return 'werewolf';
  if (bearOnBar) return 'werebear';

  // If a beast-only skill is registered on the skill bar and its transform prereq is learned, default to that form
  for (const sid of bar) {
    if (!sid || (p.skills[sid] || 0) <= 0) continue;
    const rule = classifyDiaSkillShapeshiftRule(sid);
    if (rule === 'werewolf_only' && hasWolfLearned) return 'werewolf';
    if (rule === 'werebear_only' && hasBearLearned) return 'werebear';
    if (rule === 'any_beast') {
      if (preferredShapeshiftForm === 'werebear' && hasBearLearned) return 'werebear';
      if (hasWolfLearned) return 'werewolf';
      if (hasBearLearned) return 'werebear';
    }
  }

  return 'human';
}

export function getActiveDiaShapeshiftForm(
  profile?: DiaRpgProfile,
  nowMs = Date.now(),
): DiaShapeshiftForm {
  const defaultForm = getDefaultDiaShapeshiftForm(profile);
  if (defaultForm === 'human') return 'human';
  if (shapeshiftOverride && nowMs < shapeshiftOverride.untilMs) {
    return shapeshiftOverride.form;
  }
  return defaultForm;
}

export function getDiaShapeshiftStatus(
  profile?: DiaRpgProfile,
  nowMs = Date.now(),
): {
  defaultForm: DiaShapeshiftForm;
  activeForm: DiaShapeshiftForm;
  isTemporarilyHuman: boolean;
  reasonKo?: string;
  reasonEn?: string;
} {
  const defaultForm = getDefaultDiaShapeshiftForm(profile);
  const overrideActive = Boolean(
    defaultForm !== 'human' && shapeshiftOverride && nowMs < shapeshiftOverride.untilMs,
  );
  const activeForm = overrideActive && shapeshiftOverride ? shapeshiftOverride.form : defaultForm;
  return {
    defaultForm,
    activeForm,
    isTemporarilyHuman: overrideActive && activeForm === 'human',
    reasonKo: overrideActive ? shapeshiftOverride?.reasonKo : undefined,
    reasonEn: overrideActive ? shapeshiftOverride?.reasonEn : undefined,
  };
}

export function triggerTemporaryDiaFormShift(
  form: DiaShapeshiftForm,
  durationMs: number,
  returnToForm: DiaShapeshiftForm,
  reasonKo?: string,
  reasonEn?: string,
  nowMs = Date.now(),
): boolean {
  const prevActive = getActiveDiaShapeshiftForm(undefined, nowMs);
  shapeshiftOverride = {
    form,
    untilMs: nowMs + Math.max(250, durationMs),
    returnToForm,
    reasonKo,
    reasonEn,
  };
  if (prevActive !== form) {
    for (const fn of listeners) fn(runtimeState);
    return true;
  }
  return false;
}

export function setActiveDiaShapeshiftForm(form: 'werewolf' | 'werebear'): boolean {
  const prev = getActiveDiaShapeshiftForm();
  preferredShapeshiftForm = form;
  shapeshiftOverride = null;
  if (prev !== form) {
    for (const fn of listeners) fn(runtimeState);
    return true;
  }
  return false;
}

export function clearTemporaryDiaFormShift(): void {
  if (!shapeshiftOverride) return;
  shapeshiftOverride = null;
  for (const fn of listeners) fn(runtimeState);
}

/**
 * Checks if a temporary human-form cast window has expired; if so, restores the default beast form,
 * notifies HUD subscribers, and returns the re-entered beast form so the engine can play reshift VFX.
 */
export function tickDiaShapeshiftState(nowMs = Date.now()): 'werewolf' | 'werebear' | null {
  if (!shapeshiftOverride) return null;
  if (nowMs < shapeshiftOverride.untilMs) return null;
  const wasHuman = shapeshiftOverride.form === 'human';
  shapeshiftOverride = null;
  const restored = getDefaultDiaShapeshiftForm();
  for (const fn of listeners) fn(runtimeState);
  if (wasHuman && (restored === 'werewolf' || restored === 'werebear')) {
    return restored;
  }
  return null;
}

const DIA_PURE_PASSIVE_SKILL_IDS = new Set([
  'ama_critical_strike',
  'ama_dodge',
  'ama_avoid',
  'ama_penetrate',
  'ama_evade',
  'ama_pierce',
  'asn_weapon_block',
  'nec_summon_resist',
  'bar_increased_stamina',
  'bar_iron_skin',
  'bar_increased_speed',
  'bar_natural_resistance',
  'sor_warmth',
  'dru_lycanthropy',
  'war_enhanced_entropy',
  'war_blood_oath',
]);

export function isDiaSkillPurePassive(skillId: string): boolean {
  return skillId.endsWith('_mastery') || DIA_PURE_PASSIVE_SKILL_IDS.has(skillId);
}

/**
 * Automatically fills the first empty slot (`null`) in the 4-slot `skillBar`
 * when a non-passive active/aura/summon skill is learned.
 */
export function autoFillEmptyDiaSkillBarSlot(p: DiaRpgProfile, skillId: string): number | null {
  if (!p.classId || isDiaSkillPurePassive(skillId)) return null;
  if (!Array.isArray(p.skillBar) || p.skillBar.length !== 4) {
    p.skillBar = [null, null, null, null];
  }
  if (p.skillBar.includes(skillId)) return null;
  const emptyIdx = p.skillBar.findIndex((s) => !s);
  if (emptyIdx < 0) return null;
  p.skillBar[emptyIdx] = skillId;
  if (skillId === 'dru_werewolf') preferredShapeshiftForm = 'werewolf';
  else if (skillId === 'dru_werebear') preferredShapeshiftForm = 'werebear';
  return emptyIdx;
}

export function assignDiaSkillToBar(slotIndex: 0 | 1 | 2 | 3, skillId: string | null): boolean {
  const p = runtimeState.profile;
  if (!Array.isArray(p.skillBar) || p.skillBar.length !== 4) {
    p.skillBar = [null, null, null, null];
  }
  shapeshiftOverride = null;
  if (skillId === null) {
    p.skillBar[slotIndex] = null;
    notify(
      runtimeState.lang === 'ko'
        ? `하단 스킬창 ${slotIndex + 1}번 슬롯을 비웠습니다.`
        : `Cleared skill bar slot ${slotIndex + 1}.`,
    );
    return true;
  }
  if (!p.classId) return false;
  const skill = findSkillInClass(p.classId, skillId);
  if (!skill || (p.skills[skillId] || 0) <= 0) return false;
  for (let i = 0; i < 4; i++) {
    if (i !== slotIndex && p.skillBar[i] === skillId) {
      p.skillBar[i] = null;
    }
  }
  p.skillBar[slotIndex] = skillId;
  if (skillId === 'dru_werewolf') preferredShapeshiftForm = 'werewolf';
  else if (skillId === 'dru_werebear') preferredShapeshiftForm = 'werebear';

  const shiftNoteKo =
    skillId === 'dru_werewolf'
      ? ' — 늑대인간 변신 활성화!'
      : skillId === 'dru_werebear'
        ? ' — 곰인간 변신 활성화!'
        : '';
  const shiftNoteEn =
    skillId === 'dru_werewolf'
      ? ' — Werewolf form active!'
      : skillId === 'dru_werebear'
        ? ' — Werebear form active!'
        : '';

  notify(
    runtimeState.lang === 'ko'
      ? `하단 스킬창 ${slotIndex + 1}번 슬롯에 [${skill.nameKo}] 등록 완료!${shiftNoteKo}`
      : `Assigned [${skill.nameEn}] to skill bar slot ${slotIndex + 1}!${shiftNoteEn}`,
  );
  return true;
}

export function openDiaSkillTreeWindow(slotIndex?: 0 | 1 | 2 | 3): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('snshero:open-dia-skill-tree', {
      detail: { slotIndex: typeof slotIndex === 'number' ? slotIndex : null },
    }),
  );
}

export function openDiaInventoryWindow(subTab: 'gear' | 'gems' | 'potions' = 'gear'): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('snshero:open-dia-inventory', {
      detail: { subTab },
    }),
  );
}

export function investDiaSkill(skillId: string, amount = 1): boolean {
  const p = runtimeState.profile;
  if (!p.classId) return false;
  reconcileDiaSkillPoints(p);
  const skill = findSkillInClass(p.classId, skillId);
  if (!skill) return false;
  const check = canUnlockOrUpgradeSkill(p, skill);
  if (!check.canInvest) return false;
  const curRank = p.skills[skillId] || 0;
  const maxSpend = Math.min(
    Math.max(1, Math.floor(amount)),
    skill.maxRank - curRank,
    p.unspentSkillPoints,
  );
  if (maxSpend <= 0) return false;
  p.skills[skillId] = curRank + maxSpend;
  autoFillEmptyDiaSkillBarSlot(p, skillId);
  reconcileDiaSkillPoints(p);
  notify(
    runtimeState.lang === 'ko'
      ? `${skill.nameKo} 랭크 ${p.skills[skillId]} 달성${maxSpend > 1 ? ` (+${maxSpend})` : ''}`
      : `${skill.nameEn} Rank ${p.skills[skillId]}${maxSpend > 1 ? ` (+${maxSpend})` : ''}`,
  );
  return true;
}

export function investDiaStat(stat: keyof DiaCoreStats, amount = 1): boolean {
  const p = runtimeState.profile;
  if (p.unspentStatPoints <= 0) return false;
  const spend = Math.min(Math.max(1, amount), p.unspentStatPoints);
  p.investedStats[stat] += spend;
  p.unspentStatPoints -= spend;
  notify(
    runtimeState.lang === 'ko'
      ? `${stat.toUpperCase()} +${spend} 투자`
      : `Invested +${spend} ${stat.toUpperCase()}`,
  );
  return true;
}

function findNextInvestablePrereq(
  p: DiaRpgProfile,
  skillId: string,
  visited = new Set<string>(),
): DiaSkillDef | null {
  if (!p.classId || visited.has(skillId)) return null;
  visited.add(skillId);
  const skill = findSkillInClass(p.classId, skillId);
  if (!skill) return null;
  for (const preId of skill.prereqs) {
    if ((p.skills[preId] || 0) >= 1) continue;
    const preSkill = findSkillInClass(p.classId, preId);
    if (!preSkill) continue;
    const preCheck = canUnlockOrUpgradeSkill(p, preSkill);
    if (preCheck.canInvest) return preSkill;
    const deeper = findNextInvestablePrereq(p, preId, visited);
    if (deeper) return deeper;
  }
  return null;
}

function pickNextSkillForBuild(
  p: DiaRpgProfile,
  preset: DiaClassBuildPreset,
): DiaSkillDef | null {
  if (!p.classId) return null;
  for (const step of preset.plan) {
    const skill = findSkillInClass(p.classId, step.skillId);
    if (!skill) continue;
    const curRank = p.skills[skill.id] || 0;
    const cap = Math.min(skill.maxRank, step.targetRank);
    if (curRank >= cap) continue;
    const check = canUnlockOrUpgradeSkill(p, skill);
    if (check.canInvest) return skill;
    const prereqSkill = findNextInvestablePrereq(p, skill.id);
    if (prereqSkill) return prereqSkill;
  }
  return null;
}

function syncBuildSkillBar(p: DiaRpgProfile, preset: DiaClassBuildPreset): void {
  if (!p.classId) return;
  const learnedOrdered: string[] = [];
  for (const id of preset.skillBar) {
    if ((p.skills[id] || 0) > 0 && !learnedOrdered.includes(id)) {
      learnedOrdered.push(id);
    }
  }
  for (const step of preset.plan) {
    if (learnedOrdered.length >= 4) break;
    if ((p.skills[step.skillId] || 0) > 0 && !learnedOrdered.includes(step.skillId)) {
      learnedOrdered.push(step.skillId);
    }
  }
  for (const id of Object.keys(p.skills)) {
    if (learnedOrdered.length >= 4) break;
    if ((p.skills[id] || 0) > 0 && !learnedOrdered.includes(id)) {
      learnedOrdered.push(id);
    }
  }
  for (let i = 0; i < 4; i++) {
    if (learnedOrdered[i]) {
      p.skillBar[i] = learnedOrdered[i];
    }
  }
}

/**
 * Selects a class build preset and lets the AI immediately invest all unspent skill points
 * following that build's prerequisites, core skills, synergies, and 4-slot skill bar order.
 */
export function selectDiaBuildAndAutoInvest(
  buildId: string,
  investNow = true,
): {
  preset: DiaClassBuildPreset | null;
  spent: number;
  investedNamesKo: string[];
  investedNamesEn: string[];
} {
  const p = runtimeState.profile;
  if (!p.classId) {
    return { preset: null, spent: 0, investedNamesKo: [], investedNamesEn: [] };
  }
  const preset = getDiaBuildPresetById(p.classId, buildId);
  if (!preset) {
    return { preset: null, spent: 0, investedNamesKo: [], investedNamesEn: [] };
  }
  p.activeBuildId = preset.id;
  if (investNow && p.unspentSkillPoints > 0) {
    const res = autoInvestRecommendedDiaSkills();
    return { preset, ...res };
  }
  syncBuildSkillBar(p, preset);
  notify(
    runtimeState.lang === 'ko'
      ? `빌드 설정: ${preset.nameKo} (다음 레벨업부터 AI가 자동 투자합니다)`
      : `Build set: ${preset.nameEn} (AI will auto-invest on level-up)`,
  );
  return { preset, spent: 0, investedNamesKo: [], investedNamesEn: [] };
}

/**
 * Automatically invests unspent skill points into the active class's chosen Diablo II
 * build preset (resolving prerequisites & synergies automatically) and syncs the skill bar.
 */
export function autoInvestRecommendedDiaSkills(): {
  spent: number;
  investedNamesKo: string[];
  investedNamesEn: string[];
} {
  const investedNamesKo: string[] = [];
  const investedNamesEn: string[] = [];
  let spent = 0;
  const startProfile = runtimeState.profile;
  const preset = startProfile.classId
    ? getDiaBuildPresetById(startProfile.classId, startProfile.activeBuildId)
    : null;
  if (preset && !startProfile.activeBuildId) {
    startProfile.activeBuildId = preset.id;
  }

  for (let i = 0; i < 120; i++) {
    const p = runtimeState.profile;
    if (!p.classId || p.unspentSkillPoints <= 0) break;
    let target: DiaSkillDef | null = preset ? pickNextSkillForBuild(p, preset) : null;
    if (!target) {
      const choices = pickDiaSkillChoices(p, 1, { effectiveLevel: p.level });
      if (choices.length === 0) break;
      target = choices[0].skill;
    }
    if (!investDiaSkill(target.id, 1)) break;
    spent += 1;
    investedNamesKo.push(target.nameKo);
    investedNamesEn.push(target.nameEn);
  }

  if (preset) {
    syncBuildSkillBar(runtimeState.profile, preset);
  }

  if (spent > 0) {
    const uniqueKo = Array.from(new Set(investedNamesKo)).slice(0, 4).join(', ');
    const uniqueEn = Array.from(new Set(investedNamesEn)).slice(0, 4).join(', ');
    notify(
      runtimeState.lang === 'ko'
        ? `${preset ? `[${preset.nameKo}] ` : ''}AI 자동 투자 (${spent}P): ${uniqueKo}`
        : `${preset ? `[${preset.nameEn}] ` : ''}AI Auto-invested (${spent}P): ${uniqueEn}`,
    );
  }

  return { spent, investedNamesKo, investedNamesEn };
}

/**
 * Checks whether a learned skill can have 1 rank refunded without breaking
 * prerequisites of downstream learned skills.
 */
export function canUninvestDiaSkill(
  profile: DiaRpgProfile,
  skillId: string,
): { canUninvest: boolean; reasonKo?: string; reasonEn?: string } {
  if (!profile.classId) return { canUninvest: false };
  const curRank = profile.skills[skillId] || 0;
  if (curRank <= 0) return { canUninvest: false };
  if (curRank === 1) {
    const cls = DIA_CLASS_MAP[profile.classId];
    for (const tree of cls.trees) {
      for (const s of tree.skills) {
        if ((profile.skills[s.id] || 0) > 0 && s.prereqs.includes(skillId)) {
          return {
            canUninvest: false,
            reasonKo: `${s.nameKo}의 선행 스킬이라 0으로 뺄 수 없습니다`,
            reasonEn: `Required by ${s.nameEn} (cannot drop to 0)`,
          };
        }
      }
    }
  }
  return { canUninvest: true };
}

/**
 * Refunds 1 (or `amount`) hard skill point(s) from a learned skill back to unspentSkillPoints.
 * Automatically clears the skill from the 4-slot skill bar if rank reaches 0.
 */
export function uninvestDiaSkill(skillId: string, amount = 1): boolean {
  const p = runtimeState.profile;
  if (!p.classId) return false;
  const skill = findSkillInClass(p.classId, skillId);
  if (!skill) return false;
  const curRank = p.skills[skillId] || 0;
  if (curRank <= 0) return false;

  const cls = DIA_CLASS_MAP[p.classId];
  const hasInvestedDependent = cls.trees.some((t) =>
    t.skills.some((s) => (p.skills[s.id] || 0) > 0 && s.prereqs.includes(skillId)),
  );
  const minAllowedRank = hasInvestedDependent ? 1 : 0;
  const removable = Math.max(0, curRank - minAllowedRank);
  if (removable <= 0) {
    const check = canUninvestDiaSkill(p, skillId);
    notify(runtimeState.lang === 'ko' ? check.reasonKo : check.reasonEn);
    return false;
  }

  const delta = Math.min(Math.max(1, Math.floor(amount)), removable);
  const nextRank = curRank - delta;
  if (nextRank <= 0) {
    delete p.skills[skillId];
    for (let i = 0; i < 4; i++) {
      if (p.skillBar[i] === skillId) p.skillBar[i] = null;
    }
  } else {
    p.skills[skillId] = nextRank;
  }
  p.unspentSkillPoints += delta;
  notify(
    runtimeState.lang === 'ko'
      ? `${skill.nameKo} -${delta} 회수 (Lv.${nextRank} · 포인트 +${delta} 반환)`
      : `Refunded -${delta} ${skill.nameEn} (Lv.${nextRank} · +${delta} pt)`,
  );
  return true;
}

/**
 * Beginner-friendly 1-tap stat auto-allocator tailored to the active class archetype.
 */
export function autoInvestRecommendedDiaStats(): { spent: number; summaryKo: string; summaryEn: string } {
  const p = runtimeState.profile;
  const total = p.unspentStatPoints;
  if (total <= 0) {
    return {
      spent: 0,
      summaryKo: '남은 스탯 포인트가 없습니다.',
      summaryEn: 'No unspent stat points.',
    };
  }
  const cid = p.classId || 'paladin';
  const hasDruidShift =
    cid === 'druid' &&
    ((p.skills['dru_werewolf'] || 0) > 0 || (p.skills['dru_werebear'] || 0) > 0);
  const weights: Record<keyof DiaCoreStats, number> =
    cid === 'barbarian'
      ? { vit: 0.5, str: 0.35, dex: 0.15, ene: 0 }
      : cid === 'paladin'
        ? { vit: 0.5, str: 0.25, dex: 0.25, ene: 0 }
        : cid === 'amazon' || cid === 'assassin'
          ? { vit: 0.45, dex: 0.35, str: 0.2, ene: 0 }
          : cid === 'druid' && hasDruidShift
            ? { vit: 0.5, str: 0.3, dex: 0.2, ene: 0 }
            : { vit: 0.55, ene: 0.3, str: 0.15, dex: 0 };

  const orderedKeys: Array<keyof DiaCoreStats> = (['vit', 'str', 'dex', 'ene'] as Array<keyof DiaCoreStats>).sort(
    (a, b) => weights[b] - weights[a],
  );
  const alloc: DiaCoreStats = { str: 0, dex: 0, vit: 0, ene: 0 };
  let rem = total;
  // Allocate by largest descending weights so Barbarian strictly gets STR > DEX
  for (let i = 0; i < orderedKeys.length; i++) {
    const key = orderedKeys[i];
    const w = weights[key];
    if (w <= 0 || rem <= 0) continue;
    const isLastPositive = orderedKeys.slice(i + 1).every((k) => weights[k] <= 0);
    if (isLastPositive) {
      alloc[key] += rem;
      rem = 0;
    } else {
      const share = Math.min(rem, Math.floor(total * w));
      alloc[key] += share;
      rem -= share;
    }
  }
  // Distribute remaining fractional points in descending weight order (remainder to highest weight, starting with vit/primary)
  let rIdx = 0;
  while (rem > 0) {
    const key = orderedKeys[rIdx % orderedKeys.length];
    if (weights[key] > 0) {
      alloc[key] += 1;
      rem -= 1;
    }
    rIdx += 1;
  }

  p.investedStats.str += alloc.str;
  p.investedStats.dex += alloc.dex;
  p.investedStats.vit += alloc.vit;
  p.investedStats.ene += alloc.ene;
  p.unspentStatPoints = 0;

  const summaryKo = `추천 스탯 ${total}점 자동 분배 완료! (활력/주스탯 중심)`;
  const summaryEn = `Auto-allocated ${total} stat points for your class!`;
  notify(runtimeState.lang === 'ko' ? summaryKo : summaryEn);
  return { spent: total, summaryKo, summaryEn };
}

function scoreDiaEquipPower(item: DiaEquipItem | null | undefined): number {
  if (!item) return 0;
  const s = item.stats || {};
  const rarityBonus: Record<DiaEquipItem['rarity'], number> = {
    low: 0,
    normal: 5,
    superior: 10,
    socketed: 12,
    magic: 20,
    rare: 35,
    crafted: 50,
    set: 58,
    unique: 72,
    runeword: 95,
  };
  return (
    (s.atk || 0) * 1.4 +
    (s.rangedAtk || 0) * 1.4 +
    (s.spellPct || 0) * 1.8 +
    (s.def || 0) * 0.45 +
    (s.hp || 0) * 0.4 +
    (s.mp || 0) * 0.25 +
    (s.allSkills || 0) * 45 +
    (s.allRes || 0) * 1.6 +
    (s.edPct || 0) * 0.6 +
    (s.iasPct || 0) * 1.1 +
    (s.fcrPct || 0) * 1.1 +
    (s.critPct || 0) * 2.2 +
    (s.cbPct || 0) * 1.5 +
    (s.mfPct || 0) * 0.3 +
    (rarityBonus[item.rarity] || 0)
  );
}

/**
 * Beginner-friendly 1-tap auto-equip: equips strictly stronger wearable gear from the bag.
 */
export function autoEquipBestDiaGear(): { equippedCount: number; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  let equippedCount = 0;

  // Iterate snapshot IDs since equipDiaItem mutates inventory
  const candidates = p.inventory
    .filter((it) => it.itemCategory !== 'charm' && it.itemCategory !== 'jewel')
    .sort((a, b) => scoreDiaEquipPower(b) - scoreDiaEquipPower(a));

  for (const cand of candidates) {
    const derived = computeDiaDerivedStats(p);
    const reqClass = getDiaItemRequiredClass(cand);
    if (reqClass && p.classId !== reqClass) continue;
    if (p.level < cand.reqLevel || derived.str < cand.reqStr || derived.dex < cand.reqDex) continue;
    if (cand.ethereal && !cand.stats.indestructible && cand.durability !== undefined && cand.durability <= 0) continue;

    let targetSlot: DiaEquipSlot = cand.slot;
    if (cand.slot === 'ring1' || cand.slot === 'ring2') {
      const s1 = scoreDiaEquipPower(p.equipment.ring1);
      const s2 = scoreDiaEquipPower(p.equipment.ring2);
      targetSlot = s1 <= s2 ? 'ring1' : 'ring2';
    }
    const curScore = scoreDiaEquipPower(p.equipment[targetSlot]);
    const candScore = scoreDiaEquipPower(cand);
    if (!p.equipment[targetSlot] || candScore > curScore + 2) {
      const res = equipDiaItem(cand.id, targetSlot);
      if (res.ok) equippedCount += 1;
    }
  }

  const msgKo =
    equippedCount > 0
      ? `더 강력한 장비 ${equippedCount}개를 자동으로 장착했습니다!`
      : '이미 보유 중인 최적의 장비를 모두 착용하고 있습니다.';
  const msgEn =
    equippedCount > 0
      ? `Auto-equipped ${equippedCount} upgrade(s)!`
      : 'You already have your best wearable gear equipped.';
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { equippedCount, msgKo, msgEn };
}

/* ============================================================================
 * EQUIP / UNEQUIP / SELL / COLLECT LOOT PAYLOAD
 * ========================================================================== */

export function equipDiaItem(
  itemId: string,
  overrideSlot?: DiaEquipSlot,
): { ok: boolean; errorKo?: string; errorEn?: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((it) => it.id === itemId);
  if (idx < 0) return { ok: false };
  const item = p.inventory[idx];

  if (item.itemCategory === 'charm') {
    return {
      ok: false,
      errorKo: '부적(Charm)은 장착하지 않아도 가방에 보유 중이면 패시브 효과가 즉시 적용됩니다!',
      errorEn: 'Charms grant their passive bonuses automatically while carried in your bag!',
    };
  }
  if (item.itemCategory === 'jewel') {
    return {
      ok: false,
      errorKo: '주얼(Jewel)은 홈이 뚫린 무기·갑옷·투구·방패에 장착(소켓 삽입)하는 보석입니다.',
      errorEn: 'Jewels are socketed into socketed weapons, armors, helms, or shields.',
    };
  }
  if (item.ethereal && !item.stats.indestructible && item.durability !== undefined && item.durability <= 0) {
    return {
      ok: false,
      errorKo: '내구도가 0이 된 에테리얼(무형) 아이템은 조드(Zod) 룬을 박기 전까지 착용할 수 없습니다.',
      errorEn: 'Broken Ethereal items (0 durability) cannot be equipped without a Zod rune.',
    };
  }

  const derived = computeDiaDerivedStats(p);

  const reqClass = getDiaItemRequiredClass(item);
  if (reqClass && p.classId !== reqClass) {
    const reqCls = DIA_CLASS_MAP[reqClass];
    return {
      ok: false,
      errorKo: `${reqCls.nameKo} 전용 장비입니다 (현재: ${p.classId ? DIA_CLASS_MAP[p.classId].nameKo : '미선택'})`,
      errorEn: `${reqCls.nameEn}-only item (current: ${p.classId ? DIA_CLASS_MAP[p.classId].nameEn : 'None'})`,
    };
  }

  if (p.level < item.reqLevel) {
    return {
      ok: false,
      errorKo: `필요 레벨 Lv.${item.reqLevel} 부족 (현재 Lv.${p.level})`,
      errorEn: `Requires Lv.${item.reqLevel} (Current Lv.${p.level})`,
    };
  }
  if (derived.str < item.reqStr) {
    return {
      ok: false,
      errorKo: `필요 힘 ${item.reqStr} 부족 (현재 ${derived.str})`,
      errorEn: `Requires ${item.reqStr} STR (Current ${derived.str})`,
    };
  }
  if (derived.dex < item.reqDex) {
    return {
      ok: false,
      errorKo: `필요 민첩 ${item.reqDex} 부족 (현재 ${derived.dex})`,
      errorEn: `Requires ${item.reqDex} DEX (Current ${derived.dex})`,
    };
  }

  let targetSlot: DiaEquipSlot = overrideSlot || item.slot;
  if ((item.slot === 'ring1' || item.slot === 'ring2') && !overrideSlot) {
    targetSlot = !p.equipment.ring1 ? 'ring1' : !p.equipment.ring2 ? 'ring2' : 'ring1';
  }

  const isTwoHandedWeapon = (it: DiaEquipItem | null | undefined): boolean =>
    Boolean(
      it &&
        it.slot === 'weapon' &&
        (it.subtype === 'bow' || it.subtype === 'polearm' || it.subtype === 'staff'),
    );

  // Authentic D2R Two-Handed Weapon rule: equipping a 2H weapon (Bow/Polearm/Staff) auto-unequips Off-Hand,
  // and equipping an Off-Hand shield auto-unequips an active 2H weapon.
  const prev = p.equipment[targetSlot];
  let extraUnequip: DiaEquipItem | null = null;
  if (targetSlot === 'weapon' && isTwoHandedWeapon(item) && p.equipment.offhand) {
    if (p.inventory.length + (prev ? 1 : 0) >= DIA_BAG_CAPACITY) {
      return {
        ok: false,
        errorKo: '양손 무기 장착을 위해 보조무기를 해제할 가방 공간이 필요합니다.',
        errorEn: 'Need bag space to unequip Off-Hand before equipping a Two-Handed weapon.',
      };
    }
    extraUnequip = p.equipment.offhand;
    p.equipment.offhand = null;
  } else if (targetSlot === 'offhand' && isTwoHandedWeapon(p.equipment.weapon)) {
    if (p.inventory.length + (prev ? 1 : 0) >= DIA_BAG_CAPACITY) {
      return {
        ok: false,
        errorKo: '방패 장착을 위해 양손 무기를 해제할 가방 공간이 필요합니다.',
        errorEn: 'Need bag space to unequip Two-Handed weapon before equipping a Shield.',
      };
    }
    extraUnequip = p.equipment.weapon;
    p.equipment.weapon = null;
  }

  p.inventory.splice(idx, 1);
  if (prev) {
    p.inventory.push(prev);
  }
  if (extraUnequip) {
    p.inventory.push(extraUnequip);
  }
  p.equipment[targetSlot] = { ...item, slot: targetSlot };
  notify(
    runtimeState.lang === 'ko'
      ? `${item.nameKo} 장착 완료`
      : `Equipped ${item.nameEn}`,
  );
  return { ok: true };
}

export function unequipDiaItem(slot: DiaEquipSlot): boolean {
  const p = runtimeState.profile;
  const cur = p.equipment[slot];
  if (!cur) return false;
  if (p.inventory.length >= DIA_BAG_CAPACITY) return false;
  p.equipment[slot] = null;
  p.inventory.push(cur);
  notify(
    runtimeState.lang === 'ko'
      ? `${cur.nameKo} 장착 해제`
      : `Unequipped ${cur.nameEn}`,
  );
  return true;
}

export function estimateDiaItemSellGold(item: DiaEquipItem): number {
  const rarityMult: Record<DiaEquipItem['rarity'], number> = {
    low: 15,
    normal: 45,
    superior: 90,
    socketed: 110,
    magic: 165,
    rare: 340,
    crafted: 480,
    set: 620,
    unique: 950,
    runeword: 1500,
  };
  const base = rarityMult[item.rarity] || 60;
  return Math.min(35000, Math.round(base + (item.reqLevel || 1) * 18));
}

export function discardOrSellDiaBagItem(
  itemId: string,
  grantGoldFn?: (gold: number) => void,
): number {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === itemId);
  if (idx < 0) return 0;
  const [removed] = p.inventory.splice(idx, 1);
  const gold = estimateDiaItemSellGold(removed);
  grantGoldFn?.(gold);
  notify(
    runtimeState.lang === 'ko'
      ? `${removed.nameKo} 처분 완료 (+${gold.toLocaleString()} G)`
      : `Sold ${removed.nameEn} (+${gold.toLocaleString()} G)`,
  );
  return gold;
}

export function toggleDiaBagItemProtected(itemId: string): boolean {
  const p = runtimeState.profile;
  const item = p.inventory.find((x) => x.id === itemId);
  if (!item) return false;
  item.protected = !item.protected;
  notify();
  return Boolean(item.protected);
}

export function sellUncheckedDiaBagItems(
  grantGoldFn?: (gold: number) => void,
): { count: number; gold: number } {
  const p = runtimeState.profile;
  const toSell = p.inventory.filter((it) => !it.protected);
  if (toSell.length === 0) {
    return { count: 0, gold: 0 };
  }
  const totalGold = toSell.reduce((sum, it) => sum + estimateDiaItemSellGold(it), 0);
  p.inventory = p.inventory.filter((it) => Boolean(it.protected));
  if (totalGold > 0) {
    grantGoldFn?.(totalGold);
  }
  notify(
    runtimeState.lang === 'ko'
      ? `미체크 아이템 ${toSell.length}개 골드 처분 완료 (+${totalGold.toLocaleString()} G)`
      : `Sold ${toSell.length} unchecked items (+${totalGold.toLocaleString()} G)`,
  );
  return { count: toSell.length, gold: totalGold };
}

function extractCompactLootStatPills(
  stats: DiaEquipItem['stats'] | undefined,
  lang: 'ko' | 'en',
): string[] {
  if (!stats) return [];
  const ko = lang === 'ko';
  const out: string[] = [];
  const push = (text: string) => {
    if (out.length < 2) out.push(text);
  };
  if (stats.allSkills) push(ko ? `모든 스킬 +${stats.allSkills}` : `+${stats.allSkills} All Skills`);
  if (stats.teleport) push(ko ? '텔레포트 +1' : '+1 Teleport');
  if (stats.sunderElement) push(ko ? '면역 파괴' : 'Sunder');
  if (stats.edPct) push(ko ? `피해 +${stats.edPct}%` : `+${stats.edPct}% ED`);
  if (stats.atk) push(ko ? `공격 +${stats.atk}` : `+${stats.atk} ATK`);
  if (stats.rangedAtk) push(ko ? `원거리 +${stats.rangedAtk}` : `+${stats.rangedAtk} Ranged`);
  if (stats.spellPct) push(ko ? `주문 +${stats.spellPct}%` : `+${stats.spellPct}% Spell`);
  if (stats.iasPct) push(ko ? `공속 +${stats.iasPct}%` : `+${stats.iasPct}% IAS`);
  if (stats.fcrPct) push(ko ? `시전 +${stats.fcrPct}%` : `+${stats.fcrPct}% FCR`);
  if (stats.allRes) push(ko ? `모저 +${stats.allRes}%` : `+${stats.allRes}% All Res`);
  if (stats.mfPct) push(ko ? `매찬 +${stats.mfPct}%` : `+${stats.mfPct}% MF`);
  if (stats.cbPct) push(ko ? `강타 ${stats.cbPct}%` : `${stats.cbPct}% CB`);
  if (stats.critPct) push(ko ? `치명 +${stats.critPct}%` : `+${stats.critPct}% Crit`);
  if (stats.def) push(ko ? `방어 +${stats.def}` : `+${stats.def} DEF`);
  if (stats.hp) push(ko ? `생명 +${stats.hp}` : `+${stats.hp} Life`);
  if (stats.mp) push(ko ? `마나 +${stats.mp}` : `+${stats.mp} Mana`);
  if (stats.frwPct) push(ko ? `이속 +${stats.frwPct}%` : `+${stats.frwPct}% FRW`);
  if (stats.drPct) push(ko ? `피감 ${stats.drPct}%` : `${stats.drPct}% DR`);
  if (stats.str) push(ko ? `힘 +${stats.str}` : `+${stats.str} STR`);
  if (stats.dex) push(ko ? `민첩 +${stats.dex}` : `+${stats.dex} DEX`);
  if (stats.vit) push(ko ? `활력 +${stats.vit}` : `+${stats.vit} VIT`);
  if (stats.ene) push(ko ? `마력 +${stats.ene}` : `+${stats.ene} ENE`);
  return out;
}

function dispatchDiaLootToastEvent(detail: {
  id: string;
  nameKo: string;
  nameEn: string;
  rarity: string;
  iconUrl: string;
  statsKo: string[];
  statsEn: string[];
  kind: 'equip' | 'charm' | 'jewel' | 'rune' | 'gem';
}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('snshero:dia-loot-acquired', { detail }));
}

export function collectDiaDropPayload(payload: DiaDropPayload, silent = false): boolean {
  const p = runtimeState.profile;
  p.dropStats.totalDrops = (p.dropStats.totalDrops || 0) + 1;

  if (payload.kind === 'rune' && payload.runeId) {
    p.runes[payload.runeId] = (p.runes[payload.runeId] || 0) + 1;
    p.dropStats.runesFound = (p.dropStats.runesFound || 0) + 1;
    recordChronicleKey(p, `r:${payload.runeId}`);
    if (!silent) {
      const rDef = DIA_D2_RUNE_MAP[payload.runeId];
      const runeStatKo = rDef ? extractCompactLootStatPills(rDef.weaponStats, 'ko')[0] || extractCompactLootStatPills(rDef.armorHelmStats, 'ko')[0] : undefined;
      const runeStatEn = rDef ? extractCompactLootStatPills(rDef.weaponStats, 'en')[0] || extractCompactLootStatPills(rDef.armorHelmStats, 'en')[0] : undefined;
      dispatchDiaLootToastEvent({
        id: payload.uid || `rune_${payload.runeId}_${Date.now()}`,
        nameKo: rDef?.nameKo || payload.labelKo,
        nameEn: rDef?.nameEn || payload.labelEn,
        rarity: 'rune',
        iconUrl: rDef?.iconUrl || payload.iconUrl,
        statsKo: [
          rDef ? `#${rDef.num} ${rDef.key}` : '룬',
          ...(runeStatKo ? [runeStatKo] : []),
        ],
        statsEn: [
          rDef ? `#${rDef.num} ${rDef.key}` : 'Rune',
          ...(runeStatEn ? [runeStatEn] : []),
        ],
        kind: 'rune',
      });
      notify(
        runtimeState.lang === 'ko'
          ? `[룬 획득] ${payload.labelKo} (보유 ${p.runes[payload.runeId]}개)`
          : `[Rune] ${payload.labelEn} (x${p.runes[payload.runeId]})`,
      );
    } else {
      notify();
    }
    return true;
  }

  if (payload.kind === 'gem' && payload.gemId) {
    p.gems[payload.gemId] = (p.gems[payload.gemId] || 0) + 1;
    p.dropStats.gemsFound = (p.dropStats.gemsFound || 0) + 1;
    if (!silent) {
      const gDef = DIA_D2_GEM_MAP[payload.gemId];
      if (gDef && gDef.grade >= 4) {
        const gemStatKo = extractCompactLootStatPills(gDef.weaponStats, 'ko')[0] || extractCompactLootStatPills(gDef.armorHelmStats, 'ko')[0];
        const gemStatEn = extractCompactLootStatPills(gDef.weaponStats, 'en')[0] || extractCompactLootStatPills(gDef.armorHelmStats, 'en')[0];
        dispatchDiaLootToastEvent({
          id: payload.uid || `gem_${payload.gemId}_${Date.now()}`,
          nameKo: gDef.nameKo,
          nameEn: gDef.nameEn,
          rarity: 'gem',
          iconUrl: gDef.iconUrl || payload.iconUrl,
          statsKo: [
            gDef.grade >= 5 ? '최상급 보석' : '상급 보석',
            ...(gemStatKo ? [gemStatKo] : []),
          ],
          statsEn: [
            gDef.grade >= 5 ? 'Perfect Gem' : 'Flawless Gem',
            ...(gemStatEn ? [gemStatEn] : []),
          ],
          kind: 'gem',
        });
      }
      notify(
        runtimeState.lang === 'ko'
          ? `[보석 획득] ${payload.labelKo} (보유 ${p.gems[payload.gemId]}개)`
          : `[Gem] ${payload.labelEn} (x${p.gems[payload.gemId]})`,
      );
    } else {
      notify();
    }
    return true;
  }

  if (payload.kind === 'potion' && payload.potionId) {
    p.potions[payload.potionId] = (p.potions[payload.potionId] || 0) + 1;
    // Auto-populate empty belt slot if none holds this potion and a slot has 0 count
    for (let i = 0; i < 4; i++) {
      const curId = p.belt[i];
      if (!p.potions[curId] || p.potions[curId] <= 0) {
        p.belt[i] = payload.potionId;
        break;
      }
    }
    if (!silent) {
      notify(
        runtimeState.lang === 'ko'
          ? `[물약 획득] ${payload.labelKo} (보유 ${p.potions[payload.potionId]}개)`
          : `[Potion] ${payload.labelEn} (x${p.potions[payload.potionId]})`,
      );
    } else {
      notify();
    }
    return true;
  }

  if (payload.kind === 'equip' && payload.item) {
    if (p.inventory.length >= DIA_BAG_CAPACITY) {
      if (!silent) {
        notify(
          runtimeState.lang === 'ko'
            ? `가방이 가득 차서 ${payload.labelKo}을(를) 주울 수 없습니다! (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY})`
            : `Bag is full (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY}) — could not pick up ${payload.labelEn}!`,
        );
      }
      return false;
    }
    p.inventory.push(payload.item);
    recordChronicleKeysForEquip(p, payload.item);
    if (payload.item.rarity === 'unique') {
      p.dropStats.uniquesFound = (p.dropStats.uniquesFound || 0) + 1;
    } else if (payload.item.rarity === 'set') {
      p.dropStats.setsFound = (p.dropStats.setsFound || 0) + 1;
    }
    if (!silent) {
      const item = payload.item;
      const isNotableRarity =
        item.rarity === 'unique' ||
        item.rarity === 'set' ||
        item.rarity === 'runeword' ||
        item.rarity === 'rare' ||
        item.rarity === 'crafted';
      const isNotableCharmOrJewel =
        (item.itemCategory === 'charm' || item.itemCategory === 'jewel') &&
        item.rarity !== 'low' &&
        item.rarity !== 'normal';
      if (isNotableRarity || isNotableCharmOrJewel) {
        dispatchDiaLootToastEvent({
          id: item.id || payload.uid || `equip_${Date.now()}`,
          nameKo: item.nameKo || payload.labelKo,
          nameEn: item.nameEn || payload.labelEn,
          rarity: item.rarity,
          iconUrl: item.iconUrl || payload.iconUrl,
          statsKo: extractCompactLootStatPills(item.stats, 'ko'),
          statsEn: extractCompactLootStatPills(item.stats, 'en'),
          kind: item.itemCategory === 'charm' ? 'charm' : item.itemCategory === 'jewel' ? 'jewel' : 'equip',
        });
      }
      notify(
        runtimeState.lang === 'ko'
          ? `전리품 획득: ${payload.item.nameKo}`
          : `Loot acquired: ${payload.item.nameEn}`,
      );
    } else {
      notify();
    }
    return true;
  }

  return false;
}

export function addDiaLootToBag(level: number, _preferredSlot?: DiaEquipSlot): DiaEquipItem | null {
  const { profile, derived } = runtimeState;
  const mlvl = Math.max(1, level, profile.level);
  const rolled = rollD2MonsterDrops({
    mlvl,
    archetype: 'unique_elite',
    playersCount: profile.playersCount,
    magicFind: derived.magicFind,
  });
  for (const drop of rolled) {
    collectDiaDropPayload(drop, false);
    if (drop.item) return drop.item;
  }
  return null;
}

/* ============================================================================
 * LIVE SOCKETING (RUNES / GEMS / JEWELS -> RUNEWORD AWAKENING!) & HEL UNSOCKETING
 * ========================================================================== */

export type DiaItemTargetRef =
  | { source: 'equip'; slot: DiaEquipSlot }
  | { source: 'bag'; itemId: string };

function getTargetItem(p: DiaRpgProfile, ref: DiaItemTargetRef): DiaEquipItem | null {
  if (ref.source === 'equip') return p.equipment[ref.slot];
  return p.inventory.find((x) => x.id === ref.itemId) || null;
}

function setTargetItem(p: DiaRpgProfile, ref: DiaItemTargetRef, updated: DiaEquipItem): void {
  if (ref.source === 'equip') {
    p.equipment[ref.slot] = { ...updated, slot: ref.slot };
  } else {
    const idx = p.inventory.findIndex((x) => x.id === ref.itemId);
    if (idx >= 0) p.inventory[idx] = updated;
  }
}

export function socketIntoDiaItem(
  targetRef: DiaItemTargetRef,
  insert:
    | { kind: 'rune'; refId: string }
    | { kind: 'gem'; refId: string }
    | { kind: 'jewel'; bagItemId: string },
): { ok: boolean; msgKo: string; msgEn: string; awakenedRuneword?: string } {
  const p = runtimeState.profile;
  const item = getTargetItem(p, targetRef);
  if (!item) {
    return { ok: false, msgKo: '대상 아이템을 찾을 수 없습니다.', msgEn: 'Target item not found.' };
  }
  const maxS = item.maxSockets || 0;
  const curS = item.socketed?.length || 0;
  if (maxS <= 0 || curS >= maxS) {
    return {
      ok: false,
      msgKo: '남아있는 빈 홈(소켓)이 없습니다.',
      msgEn: 'No empty sockets remaining on this item.',
    };
  }

  let newEntry: DiaSocketEntry | null = null;

  if (insert.kind === 'rune') {
    if ((p.runes[insert.refId] || 0) <= 0) {
      return { ok: false, msgKo: '보유한 룬이 부족합니다.', msgEn: 'You do not have that Rune.' };
    }
    const built = getSocketStatsForTargetSlot(item.slot, 'rune', insert.refId);
    if (!built) return { ok: false, msgKo: '잘못된 룬입니다.', msgEn: 'Invalid rune.' };
    p.runes[insert.refId] -= 1;
    newEntry = built.entry;
  } else if (insert.kind === 'gem') {
    if ((p.gems[insert.refId] || 0) <= 0) {
      return { ok: false, msgKo: '보유한 보석이 부족합니다.', msgEn: 'You do not have that Gem.' };
    }
    const built = getSocketStatsForTargetSlot(item.slot, 'gem', insert.refId);
    if (!built) return { ok: false, msgKo: '잘못된 보석입니다.', msgEn: 'Invalid gem.' };
    p.gems[insert.refId] -= 1;
    newEntry = built.entry;
  } else {
    const jIdx = p.inventory.findIndex(
      (x) => x.id === insert.bagItemId && x.itemCategory === 'jewel',
    );
    if (jIdx < 0) {
      return { ok: false, msgKo: '가방에서 주얼을 찾을 수 없습니다.', msgEn: 'Jewel not found in bag.' };
    }
    if (targetRef.source === 'bag' && targetRef.itemId === insert.bagItemId) {
      return { ok: false, msgKo: '주얼 자신에게는 박을 수 없습니다.', msgEn: 'Cannot socket into itself.' };
    }
    const [jewel] = p.inventory.splice(jIdx, 1);
    newEntry = {
      kind: 'jewel',
      refId: jewel.uniqueId || jewel.id,
      codeLabel: 'Jwl',
      nameKo: jewel.nameKo,
      nameEn: jewel.nameEn,
      iconUrl: jewel.iconUrl || '/dia-assets/items/jewel_facet.png',
      appliedStats: { ...jewel.stats },
    };
  }

  const wasRarity = item.rarity;
  const nextItem = recomputeSocketedItem({
    ...item,
    socketed: [...(item.socketed || []), newEntry],
  });
  setTargetItem(p, targetRef, nextItem);
  unequipUnmetRequirements(p);

  if (wasRarity !== 'runeword' && nextItem.rarity === 'runeword') {
    recordChronicleKeysForEquip(p, nextItem);
    const msgKo = `룬어 각성! ${nextItem.runewordFormula} → [${nextItem.nameKo}] 완성!`;
    const msgEn = `Runeword Awakened! ${nextItem.runewordFormula} -> [${nextItem.nameEn}]!`;
    notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
    return { ok: true, msgKo, msgEn, awakenedRuneword: nextItem.nameKo };
  }

  const msgKo = `${newEntry.nameKo} 소켓 장착 완료 (${(nextItem.socketed || []).length}/${maxS}홈)`;
  const msgEn = `Socketed ${newEntry.nameEn} (${(nextItem.socketed || []).length}/${maxS})`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/**
 * Authentic Horadric Cube Unsocketing Recipe:
 * `1 Hel Rune (r15) + Scroll of Town Portal + Any Socketed Item`
 * Destroys the gems/runes/jewels inside and restores the clean socketed item!
 */
export function unsocketDiaItemWithHel(
  targetRef: DiaItemTargetRef,
): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const item = getTargetItem(p, targetRef);
  if (!item || !item.socketed || item.socketed.length === 0) {
    return {
      ok: false,
      msgKo: '제거할 소켓 내용물(보석/룬/주얼)이 없습니다.',
      msgEn: 'This item has no socketed runes/gems to remove.',
    };
  }
  if ((p.runes.r15 || 0) < 1) {
    return {
      ok: false,
      msgKo: '호라드림의 함 소켓 제거에는 헬 룬(#15 Hel) 1개가 필요합니다.',
      msgEn: 'Requires 1 Hel Rune (#15) to unsocket in the Horadric Cube.',
    };
  }
  p.runes.r15 -= 1;
  const cleaned = recomputeSocketedItem({
    ...item,
    socketed: [],
  });
  setTargetItem(p, targetRef, cleaned);
  unequipUnmetRequirements(p);
  const msgKo = `[호라드림의 함] 헬 룬 1개 소모 → ${cleaned.nameKo}의 소켓 내용물을 모두 제거했습니다!`;
  const msgEn = `[Horadric Cube] Consumed 1 Hel Rune -> Cleared all sockets on ${cleaned.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/* ============================================================================
 * HORADRIC CUBE SYNTHESIS (GEMS 3->1, RUNES 3->1 & 2->1, POTIONS, CUBE SOCKETING)
 * ========================================================================== */

export function cubeUpgradeGem(gemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const def = DIA_D2_GEM_MAP[gemId];
  if (!def || !def.cubeNextId) {
    return { ok: false, msgKo: '최상급 보석은 더 이상 상위 등급이 없습니다.', msgEn: 'Perfect gems cannot be upgraded further.' };
  }
  if ((p.gems[gemId] || 0) < 3) {
    return {
      ok: false,
      msgKo: `${def.nameKo} 3개가 필요합니다. (현재 ${p.gems[gemId] || 0}개)`,
      msgEn: `Requires 3x ${def.nameEn} (have ${p.gems[gemId] || 0}).`,
    };
  }
  const nextDef = DIA_D2_GEM_MAP[def.cubeNextId];
  p.gems[gemId] -= 3;
  p.gems[nextDef.id] = (p.gems[nextDef.id] || 0) + 1;
  const msgKo = `[호라드림의 함] ${def.nameKo} ×3 → ${nextDef.nameKo} ×1 변환 성공!`;
  const msgEn = `[Horadric Cube] 3x ${def.nameEn} -> 1x ${nextDef.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function cubeUpgradeRune(runeId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const def = DIA_D2_RUNE_MAP[runeId];
  if (!def || !def.cubeUpgrade) {
    return { ok: false, msgKo: '조드 룬(#33)은 최고 등급 룬입니다.', msgEn: 'Zod Rune (#33) is the highest rune.' };
  }
  const { runeCount, gemId, nextRuneId } = def.cubeUpgrade;
  const reqGem = gemId ? DIA_D2_GEM_MAP[gemId] : null;
  if ((p.runes[runeId] || 0) < runeCount) {
    return {
      ok: false,
      msgKo: `${def.nameKo} ${runeCount}개가 필요합니다. (현재 ${p.runes[runeId] || 0}개)`,
      msgEn: `Requires ${runeCount}x ${def.nameEn} (have ${p.runes[runeId] || 0}).`,
    };
  }
  if (reqGem && (p.gems[reqGem.id] || 0) < 1) {
    return {
      ok: false,
      msgKo: `룬 합성에 촉매 보석 [${reqGem.nameKo}] 1개가 필요합니다.`,
      msgEn: `Requires catalyst gem: 1x ${reqGem.nameEn}.`,
    };
  }

  p.runes[runeId] -= runeCount;
  if (reqGem) p.gems[reqGem.id] -= 1;
  const nextRune = DIA_D2_RUNE_MAP[nextRuneId];
  p.runes[nextRune.id] = (p.runes[nextRune.id] || 0) + 1;

  const msgKo = `[호라드림의 함] ${def.nameKo} ×${runeCount}${reqGem ? ` + ${reqGem.nameKo}` : ''} → ${nextRune.nameKo} (#${nextRune.num}) 합성 성공!`;
  const msgEn = `[Horadric Cube] ${runeCount}x ${def.nameEn}${reqGem ? ` + ${reqGem.nameEn}` : ''} -> 1x ${nextRune.nameEn} (#${nextRune.num})!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function cubeUpgradePotion(potionId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const def = DIA_D2_POTION_MAP[potionId];
  if (!def || !def.cubeNextId) {
    return { ok: false, msgKo: '3개 조합이 가능한 물약이 아닙니다.', msgEn: 'This potion cannot be upgraded 3-to-1.' };
  }
  if ((p.potions[potionId] || 0) < 3) {
    return {
      ok: false,
      msgKo: `${def.nameKo} 3개가 필요합니다. (현재 ${p.potions[potionId] || 0}개)`,
      msgEn: `Requires 3x ${def.nameEn} (have ${p.potions[potionId] || 0}).`,
    };
  }
  const nextDef = DIA_D2_POTION_MAP[def.cubeNextId];
  p.potions[potionId] -= 3;
  p.potions[nextDef.id] = (p.potions[nextDef.id] || 0) + 1;
  const msgKo = `[호라드림의 함] ${def.nameKo} ×3 → ${nextDef.nameKo} ×1 조합 성공!`;
  const msgEn = `[Horadric Cube] 3x ${def.nameEn} -> 1x ${nextDef.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/**
 * Authentic D2 Horadric Cube Rejuvenation Recipe:
 * `3 Healing Potions + 3 Mana Potions + 1 Chipped Gem = 1 Rejuvenation Potion (rvs)`
 * `3 Healing Potions + 3 Mana Potions + 1 Standard Gem = 1 Full Rejuvenation Potion (rvl)`
 */
export function cubeCraftRejuvPotion(full = false): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const hpIds = ['hp1', 'hp2', 'hp3', 'hp4', 'hp5'];
  const mpIds = ['mp1', 'mp2', 'mp3', 'mp4', 'mp5'];
  const totalHp = hpIds.reduce((s, id) => s + (p.potions[id] || 0), 0);
  const totalMp = mpIds.reduce((s, id) => s + (p.potions[id] || 0), 0);
  const targetGrade = full ? 3 : 1;
  const gemCandidate = DIA_D2_GEMS.find((g) => g.grade === targetGrade && (p.gems[g.id] || 0) >= 1);

  if (totalHp < 3 || totalMp < 3 || !gemCandidate) {
    return {
      ok: false,
      msgKo: full
        ? '치유 물약 3개 + 마나 물약 3개 + 일반 등급 보석 1개가 필요합니다.'
        : '치유 물약 3개 + 마나 물약 3개 + 최하급 보석 1개가 필요합니다.',
      msgEn: full
        ? 'Requires 3 Healing Potions + 3 Mana Potions + 1 Standard Gem.'
        : 'Requires 3 Healing Potions + 3 Mana Potions + 1 Chipped Gem.',
    };
  }

  let needHp = 3;
  for (const id of hpIds) {
    const take = Math.min(needHp, p.potions[id] || 0);
    p.potions[id] = (p.potions[id] || 0) - take;
    needHp -= take;
    if (needHp <= 0) break;
  }
  let needMp = 3;
  for (const id of mpIds) {
    const take = Math.min(needMp, p.potions[id] || 0);
    p.potions[id] = (p.potions[id] || 0) - take;
    needMp -= take;
    if (needMp <= 0) break;
  }
  p.gems[gemCandidate.id] -= 1;

  const outId = full ? 'rvl' : 'rvs';
  p.potions[outId] = (p.potions[outId] || 0) + 1;
  const outNameKo = DIA_D2_POTION_MAP[outId].nameKo;
  const outNameEn = DIA_D2_POTION_MAP[outId].nameEn;
  const msgKo = `[호라드림의 함] 치유×3 + 마나×3 + ${gemCandidate.nameKo} → ${outNameKo} 제작 완료!`;
  const msgEn = `[Horadric Cube] 3 HP + 3 MP + ${gemCandidate.nameEn} -> 1x ${outNameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/**
 * Authentic D2R `Cubemain.txt` 4 slot-specific Horadric Cube Normal-Base Socketing recipes:
 * - Weapon:  Ral (#8) + Amn (#11) + Perfect Amethyst
 * - Armor:   Tal (#7) + Thul (#10) + Perfect Topaz
 * - Helm:    Ral (#8) + Thul (#10) + Perfect Sapphire
 * - Shield:  Tal (#7) + Amn (#11) + Perfect Ruby
 */
export function getCubeSocketRecipeForSlot(slot: DiaEquipSlot): {
  rune1: string;
  rune2: string;
  gemId: string;
} | null {
  if (slot === 'weapon') return { rune1: 'r08', rune2: 'r11', gemId: 'gem_amethyst_5' };
  if (slot === 'armor') return { rune1: 'r07', rune2: 'r10', gemId: 'gem_topaz_5' };
  if (slot === 'helm') return { rune1: 'r08', rune2: 'r10', gemId: 'gem_sapphire_5' };
  if (slot === 'offhand') return { rune1: 'r07', rune2: 'r11', gemId: 'gem_ruby_5' };
  return null;
}

/**
 * Authentic D2R Horadric Cube Normal Base Socketing Recipe:
 * Rolls uniform `1..6`, clamped to `getMaxSocketsForBaseAtIlvl(base, ilvl)`!
 */
export function cubeSocketNormalItem(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  const base = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;

  if (item.rarity !== 'normal') {
    return {
      ok: false,
      msgKo: '호라드림의 함 소켓 뚫기는 홈이 없는 [일반] 등급 장비에만 가능합니다. (고급/저품질 불가 — 정통 디아2 규칙)',
      msgEn: 'Horadric Cube socketing works strictly on unsocketed Normal-quality items (not Superior/Low).',
    };
  }
  const recipe = getCubeSocketRecipeForSlot(item.slot);
  if (!base || !recipe || base.maxSockets <= 0 || (item.maxSockets || 0) > 0) {
    return {
      ok: false,
      msgKo: '이 베이스 아이템은 소켓을 뚫을 수 없거나 이미 소켓이 있습니다.',
      msgEn: 'This base type cannot hold sockets or is already socketed.',
    };
  }
  const r1Def = DIA_D2_RUNE_MAP[recipe.rune1];
  const r2Def = DIA_D2_RUNE_MAP[recipe.rune2];
  const gDef = DIA_D2_GEM_MAP[recipe.gemId];
  if ((p.runes[recipe.rune1] || 0) < 1 || (p.runes[recipe.rune2] || 0) < 1 || (p.gems[recipe.gemId] || 0) < 1) {
    return {
      ok: false,
      msgKo: `필요 재료: ${r1Def.nameKo}(#${r1Def.num}) + ${r2Def.nameKo}(#${r2Def.num}) + ${gDef.nameKo}`,
      msgEn: `Requires: ${r1Def.nameEn} (#${r1Def.num}) + ${r2Def.nameEn} (#${r2Def.num}) + ${gDef.nameEn}`,
    };
  }

  p.runes[recipe.rune1] -= 1;
  p.runes[recipe.rune2] -= 1;
  p.gems[recipe.gemId] -= 1;

  const roll1to6 = 1 + Math.floor(Math.random() * 6);
  const maxIlvlSockets = Math.max(1, getMaxSocketsForBaseAtIlvl(base, item.ilvl || p.level));
  const finalSockets = Math.min(maxIlvlSockets, roll1to6);
  const ethKo = item.ethereal ? '무형(에테리얼) ' : '';
  const ethEn = item.ethereal ? 'Ethereal ' : '';

  const socketedItem = recomputeSocketedItem({
    ...item,
    rarity: 'socketed',
    maxSockets: finalSockets,
    socketed: [],
    nameKo: `${ethKo}홈 있는 ${item.baseTypeKo} (${finalSockets}홈)`,
    nameEn: `${ethEn}Socketed ${item.baseTypeEn} (${finalSockets}os)`,
  });
  p.inventory[idx] = socketedItem;

  const msgKo = `[호라드림의 함] 1~6 주사위(${roll1to6}, ilvl 상한 ${maxIlvlSockets}) → ${socketedItem.nameKo} 소켓 생성 완료!`;
  const msgEn = `[Horadric Cube] Rolled ${roll1to6}/6 (ilvl cap ${maxIlvlSockets}) -> Created ${socketedItem.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/**
 * Convenience wrapper for Horadric Cube Hel-unsocketing on any item in bag or equipped.
 */
export function cubeUnsocketItem(itemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (p.inventory.some((x) => x.id === itemId)) {
    return unsocketDiaItemWithHel({ source: 'bag', itemId });
  }
  for (const slot of Object.keys(p.equipment) as DiaEquipSlot[]) {
    if (p.equipment[slot]?.id === itemId) {
      return unsocketDiaItemWithHel({ source: 'equip', slot });
    }
  }
  return { ok: false, msgKo: '아이템을 찾을 수 없습니다.', msgEn: 'Item not found.' };
}

/**
 * Authentic D2 Horadric Cube Magic Item / Grand Charm Reroll Recipe:
 * `1 Magic Item (or Charm) + 3 Any Perfect Gems` -> Rerolls affixes while preserving original `ilvl`!
 */
export function cubeRerollMagicItem(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  if (item.rarity !== 'magic') {
    return {
      ok: false,
      msgKo: '호라드림의 함 재연성(3 최상급 보석)은 [매직] 등급 장비 또는 부적에만 가능합니다.',
      msgEn: '3 Perfect Gems rerolling works strictly on Magic items or Magic Charms.',
    };
  }
  const base = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  if (!base) {
    return { ok: false, msgKo: '지원되지 않는 베이스 아이템입니다.', msgEn: 'Unsupported base item.' };
  }
  const perfGems = DIA_D2_GEMS.filter((g) => g.grade === 5 && (p.gems[g.id] || 0) > 0);
  const totalPerf = perfGems.reduce((s, g) => s + (p.gems[g.id] || 0), 0);
  if (totalPerf < 3) {
    return {
      ok: false,
      msgKo: `최상급 보석 3개가 필요합니다. (보유 총 ${totalPerf}개)`,
      msgEn: `Requires 3 Perfect Gems (have ${totalPerf} total).`,
    };
  }

  let need = 3;
  for (const g of perfGems) {
    const take = Math.min(need, p.gems[g.id] || 0);
    p.gems[g.id] = (p.gems[g.id] || 0) - take;
    need -= take;
    if (need <= 0) break;
  }

  const rerolled = buildDiaD2EquipInstance(base, item.ilvl || Math.max(20, p.level), 'magic', {
    forceEthereal: item.ethereal,
  });
  p.inventory[idx] = { ...rerolled, id: item.id };
  const msgKo = `[호라드림의 함] 최상급 보석 ×3 → [${rerolled.nameKo}] 재연성 완료!`;
  const msgEn = `[Horadric Cube] 3 Perfect Gems -> Rerolled [${rerolled.nameEn}]!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/**
 * Authentic D2R `Cubemain.txt` 8 Tier-Upgrade recipes (Unique vs Rare × Weapon vs Armor × Normal/Exceptional):
 * - Unique Normal->Excep:   Weapon (Ral+Sol+P.Emerald) | Armor (Tal+Shael+P.Diamond)
 * - Unique Excep->Elite:    Weapon (Lum+Pul+P.Emerald) | Armor (Ko+Lem+P.Diamond)
 * - Rare Normal->Excep:     Weapon (Ort+Amn+P.Sapphire) | Armor (Ral+Thul+P.Amethyst)
 * - Rare Excep->Elite:      Weapon (Fal+Um+P.Sapphire)  | Armor (Ko+Pul+P.Amethyst)
 */
export function getCubeUpgradeRecipeForItem(item: DiaEquipItem): {
  rune1: string;
  rune2: string;
  gemId: string;
  nextTier: 'exceptional' | 'elite';
} | null {
  if (item.rarity !== 'rare' && item.rarity !== 'unique') return null;
  const curBase = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  if (!curBase || curBase.tier === 'elite' || curBase.category !== 'equip') return null;
  const isWeapon = item.slot === 'weapon';
  const isNormal = curBase.tier === 'normal';
  const nextTier: 'exceptional' | 'elite' = isNormal ? 'exceptional' : 'elite';
  if (item.rarity === 'unique') {
    if (isNormal) {
      return isWeapon
        ? { rune1: 'r08', rune2: 'r12', gemId: 'gem_emerald_5', nextTier }
        : { rune1: 'r07', rune2: 'r13', gemId: 'gem_diamond_5', nextTier };
    }
    return isWeapon
      ? { rune1: 'r17', rune2: 'r21', gemId: 'gem_emerald_5', nextTier }
      : { rune1: 'r18', rune2: 'r20', gemId: 'gem_diamond_5', nextTier };
  }
  // Rare
  if (isNormal) {
    return isWeapon
      ? { rune1: 'r09', rune2: 'r11', gemId: 'gem_sapphire_5', nextTier }
      : { rune1: 'r08', rune2: 'r10', gemId: 'gem_amethyst_5', nextTier };
  }
  return isWeapon
    ? { rune1: 'r19', rune2: 'r22', gemId: 'gem_sapphire_5', nextTier }
    : { rune1: 'r18', rune2: 'r21', gemId: 'gem_amethyst_5', nextTier };
}

/**
 * Authentic D2 Horadric Cube Tier Upgrade (Normal -> Exceptional, Exceptional -> Elite)
 * for Rare & Unique Weapons/Armor/Helms/Shields/Gloves/Belts/Boots.
 */
export function cubeUpgradeEquipTier(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  const recipe = getCubeUpgradeRecipeForItem(item);
  if (!recipe) {
    return {
      ok: false,
      msgKo: '등급 업그레이드는 노멀/익셉셔널 등급의 [레어] 또는 [유니크] 장비만 가능합니다.',
      msgEn: 'Tier upgrading only works on Normal/Exceptional Rare or Unique gear.',
    };
  }
  const curBase = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  if (!curBase) {
    return { ok: false, msgKo: '상위 등급 베이스를 찾을 수 없습니다.', msgEn: 'No higher-tier base available.' };
  }
  const { nextTier, rune1: reqRune1, rune2: reqRune2, gemId: reqGem } = recipe;
  const nextBase =
    DIA_D2_BASES.find((b) => b.subtype === curBase.subtype && b.tier === nextTier) ||
    DIA_D2_BASES.find((b) => b.slot === curBase.slot && b.tier === nextTier);
  if (!nextBase) {
    return { ok: false, msgKo: '상위 등급 베이스를 찾을 수 없습니다.', msgEn: 'No higher-tier base available.' };
  }

  const r1Def = DIA_D2_RUNE_MAP[reqRune1];
  const r2Def = DIA_D2_RUNE_MAP[reqRune2];
  const gDef = DIA_D2_GEM_MAP[reqGem];
  if ((p.runes[reqRune1] || 0) < 1 || (p.runes[reqRune2] || 0) < 1 || (p.gems[reqGem] || 0) < 1) {
    return {
      ok: false,
      msgKo: `필요 재료: ${r1Def.nameKo}(#${r1Def.num}) + ${r2Def.nameKo}(#${r2Def.num}) + ${gDef.nameKo}`,
      msgEn: `Requires: ${r1Def.nameEn} (#${r1Def.num}) + ${r2Def.nameEn} (#${r2Def.num}) + ${gDef.nameEn}`,
    };
  }

  p.runes[reqRune1] -= 1;
  p.runes[reqRune2] -= 1;
  p.gems[reqGem] -= 1;

  const boostedBaseStats: DiaEquipItem['stats'] = { ...(item.baseStats || item.stats) };
  if (nextBase.baseAtk) {
    boostedBaseStats.atk = Math.max(boostedBaseStats.atk || 0, Math.round((nextBase.baseAtk[0] + nextBase.baseAtk[1]) * 0.72));
  }
  if (nextBase.baseRanged) {
    boostedBaseStats.rangedAtk = Math.max(boostedBaseStats.rangedAtk || 0, Math.round((nextBase.baseRanged[0] + nextBase.baseRanged[1]) * 0.72));
  }
  if (nextBase.baseDef) {
    boostedBaseStats.def = Math.max(boostedBaseStats.def || 0, nextBase.baseDef[1]);
  }
  const upgraded = recomputeSocketedItem({
    ...item,
    baseId: nextBase.id,
    baseTypeKo: nextBase.nameKo,
    baseTypeEn: nextBase.nameEn,
    tier: nextBase.tier,
    reqLevel: Math.max(item.reqLevel, nextBase.reqLevel + (nextTier === 'exceptional' ? 5 : 7)),
    baseReqStr: nextBase.reqStr,
    baseReqDex: nextBase.reqDex,
    baseStats: boostedBaseStats,
  });
  p.inventory[idx] = upgraded;
  unequipUnmetRequirements(p);

  const msgKo = `[호라드림의 함] ${upgraded.nameKo} (${nextBase.nameKo})로 등급 업그레이드 완료!`;
  const msgEn = `[Horadric Cube] Upgraded ${upgraded.nameEn} to ${nextBase.nameEn} (${nextTier})!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export type DiaCubeCraftRecipeId = 'blood_gloves' | 'caster_amulet' | 'blood_ring' | 'hitpower_gloves';

/**
 * Authentic D2 Horadric Cube Blood / Caster / Hit Power Crafting Recipes (Orange Crafted Rarity):
 * - blood_gloves: Magic Gloves base (or 150G) + Nef (#4) + Perfect Ruby
 * - caster_amulet: Magic Amulet base (or 250G) + Ral (#8) + Perfect Amethyst
 * - blood_ring: Magic Ring base (or 200G) + Sol (#12) + Perfect Ruby
 * - hitpower_gloves: Magic Gloves base (or 150G) + Ort (#9) + Perfect Sapphire
 */
function rollIntRange(min: number, max: number, rng = Math.random): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Authentic D2R Horadric Cube Crafted Item `ilvl` & `reqLevel` formulas:
 * - `outputIlvl = floor(clvl / 2) + floor(inputIlvl / 2)`
 * - `reqLevel = min(98, max(base.reqLevel, maxAffixReqLv + 10 + 3 * affixCount))`
 * - Fixed recipe mods rolled within exact D2R `Cubemain.txt` ranges + 1–4 random affixes!
 */
export function computeD2CraftedIlvl(clvl: number, inputIlvl: number): number {
  const c = Math.max(1, Math.min(99, Math.floor(clvl || 1)));
  const i = Math.max(1, Math.min(99, Math.floor(inputIlvl || c)));
  return Math.max(1, Math.min(99, Math.floor(c / 2) + Math.floor(i / 2)));
}

export function computeD2CraftedReqLevel(
  baseReqLevel: number,
  maxAffixReqLevel: number,
  affixCount: number,
): number {
  const affixes = Math.max(1, Math.min(4, Math.floor(affixCount || 1)));
  return Math.min(98, Math.max(baseReqLevel, maxAffixReqLevel + 10 + 3 * affixes));
}

export function cubeCraftItem(recipe: DiaCubeCraftRecipeId): { ok: boolean; msgKo: string; msgEn: string; item?: DiaEquipItem } {
  const p = runtimeState.profile;
  if (p.inventory.length >= DIA_BAG_CAPACITY) {
    return { ok: false, msgKo: '가방이 가득 찼습니다 (40/40).', msgEn: 'Bag is full (40/40).' };
  }
  const spec: Record<
    DiaCubeCraftRecipeId,
    {
      runeId: string;
      gemId: string;
      baseId: string;
      nameKo: string;
      nameEn: string;
      rollFixedStats: () => DiaEquipItem['stats'];
    }
  > = {
    blood_gloves: {
      runeId: 'r04',
      gemId: 'gem_ruby_5',
      baseId: 'vampirebone_gloves',
      nameKo: '피의 장갑 (크래프트)',
      nameEn: 'Blood Vampirebone Gloves',
      // Authentic D2R Blood Gloves: 5-10% CB, 1-3% Life Leech, +10-20 Life
      rollFixedStats: () => ({
        cbPct: rollIntRange(5, 10),
        lifeStealPct: rollIntRange(1, 3),
        hp: rollIntRange(10, 20),
      }),
    },
    caster_amulet: {
      runeId: 'r08',
      gemId: 'gem_amethyst_5',
      baseId: 'amulet',
      nameKo: '시전자의 목걸이 (크래프트)',
      nameEn: 'Caster Craft Amulet',
      // Authentic D2R Caster Amulet: 5-10% FCR, +10-20 Mana, +4-10% Mana Regen (mapped to spellPct)
      rollFixedStats: () => ({
        fcrPct: rollIntRange(5, 10),
        mp: rollIntRange(10, 20),
        spellPct: rollIntRange(4, 10),
      }),
    },
    blood_ring: {
      runeId: 'r12',
      gemId: 'gem_ruby_5',
      baseId: 'ring',
      nameKo: '피의 반지 (크래프트)',
      nameEn: 'Blood Craft Ring',
      // Authentic D2R Blood Ring: 1-3% Life Leech, +1-5 STR, +10-20 Life
      rollFixedStats: () => ({
        lifeStealPct: rollIntRange(1, 3),
        str: rollIntRange(1, 5),
        hp: rollIntRange(10, 20),
      }),
    },
    hitpower_gloves: {
      runeId: 'r09',
      gemId: 'gem_sapphire_5',
      baseId: 'heavy_bracers',
      nameKo: '타격강화 장갑 (크래프트)',
      nameEn: 'Hit Power Craft Gloves',
      // Authentic D2R Hit Power Gloves: Knockback, Frost Nova on struck, Attacker Takes Damage 3-7
      rollFixedStats: () => ({
        atk: rollIntRange(5, 10),
        def: rollIntRange(10, 20),
        coldRes: rollIntRange(5, 12),
      }),
    },
  };

  const cfg = spec[recipe];
  const rDef = DIA_D2_RUNE_MAP[cfg.runeId];
  const gDef = DIA_D2_GEM_MAP[cfg.gemId];
  if ((p.runes[cfg.runeId] || 0) < 1 || (p.gems[cfg.gemId] || 0) < 1) {
    return {
      ok: false,
      msgKo: `크래프트 재료 부족: ${rDef.nameKo} 1개 + ${gDef.nameKo} 1개 (주얼 포함 자동 변환)`,
      msgEn: `Requires: 1x ${rDef.nameEn} + 1x ${gDef.nameEn}`,
    };
  }

  p.runes[cfg.runeId] -= 1;
  p.gems[cfg.gemId] -= 1;

  const base = DIA_D2_BASE_MAP[cfg.baseId] || DIA_D2_BASES[0];
  // Use matching Magic base ilvl in bag if present, otherwise clvl
  const bagMagicBase = p.inventory.find((x) => x.rarity === 'magic' && x.slot === base.slot);
  const inputIlvl = bagMagicBase?.ilvl || p.level;
  const craftedIlvl = computeD2CraftedIlvl(p.level, inputIlvl);
  // Authentic D2R crafted affix count by ilvl: >=71 -> 4 affixes, >=51 -> 3-4, >=31 -> 2-4, else 1-4
  const affixCount =
    craftedIlvl >= 71 ? 4 : craftedIlvl >= 51 ? rollIntRange(3, 4) : craftedIlvl >= 31 ? rollIntRange(2, 4) : rollIntRange(1, 4);
  const magicRoll = buildDiaD2EquipInstance(base, craftedIlvl, 'rare');
  const fixedStats = cfg.rollFixedStats();
  const merged = mergeDiaStats(fixedStats, magicRoll.stats);
  const reqLevel = computeD2CraftedReqLevel(base.reqLevel, magicRoll.reqLevel, affixCount);
  const crafted: DiaEquipItem = {
    ...magicRoll,
    id: `dia-craft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: 'crafted',
    ilvl: craftedIlvl,
    nameKo: cfg.nameKo,
    nameEn: cfg.nameEn,
    reqLevel,
    baseStats: merged,
    stats: merged,
  };
  p.inventory.push(crafted);
  const msgKo = `[호라드림의 함] 주황색 제작 아이템 [${crafted.nameKo}] (ilvl ${craftedIlvl}, Req Lv.${reqLevel}) 연성 완료!`;
  const msgEn = `[Horadric Cube] Crafted orange [${crafted.nameEn}] (ilvl ${craftedIlvl}, Req Lv.${reqLevel})!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn, item: crafted };
}

/* ============================================================================
 * POTION BELT, DRINKING, THROWING & GOLD SHOP
 * ========================================================================== */

export function assignPotionToBelt(slotIndex: 0 | 1 | 2 | 3, potionId: string): void {
  if (!DIA_D2_POTION_MAP[potionId]) return;
  runtimeState.profile.belt[slotIndex] = potionId;
  notify();
}

let potionEffectHandler:
  | ((ev: {
      hpFlat: number;
      hpPct: number;
      mpFlat: number;
      mpPct: number;
      throwKind?: 'fire' | 'gas';
      throwMin?: number;
      throwMax?: number;
      potionNameKo: string;
      potionNameEn: string;
    }) => void)
  | null = null;

export function registerDiaPotionEffectHandler(
  fn: typeof potionEffectHandler,
): void {
  potionEffectHandler = fn;
}

/**
 * Authentic D2R Potion Class Multipliers:
 * - Healing: Barbarian 2.0x | Amazon/Paladin/Assassin 1.5x | Sorceress/Necromancer/Druid/Warlock 1.0x
 * - Mana:    Sorceress/Necromancer/Druid/Warlock 2.0x | Amazon/Paladin/Assassin 1.5x | Barbarian 1.0x
 */
export function getD2PotionClassMultiplier(
  classId: DiaClassId | null,
  kind: 'healing' | 'mana',
): number {
  const cls = classId || 'paladin';
  if (kind === 'healing') {
    if (cls === 'barbarian') return 2.0;
    if (cls === 'amazon' || cls === 'paladin' || cls === 'assassin') return 1.5;
    return 1.0;
  }
  if (cls === 'sorceress' || cls === 'necromancer' || cls === 'druid' || cls === 'warlock') {
    return 2.0;
  }
  if (cls === 'amazon' || cls === 'paladin' || cls === 'assassin') return 1.5;
  return 1.0;
}

/**
 * Authentic D2R 2x Critical Potion Recovery Chance:
 * Scales by Vitality for Healing potions and by Energy for Mana potions.
 * `< 200: stat / 400 (up to 50%)`, `>= 200: 0.5 + (stat - 200) / 800 (capped at 75%)`.
 */
export function getD2PotionCritChance(statVal: number): number {
  const v = Math.max(0, Math.floor(statVal || 0));
  if (v < 200) return v / 400;
  return Math.min(0.75, 0.5 + (v - 200) / 800);
}

export function useDiaPotion(potionId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const def = DIA_D2_POTION_MAP[potionId];
  if (!def || (p.potions[potionId] || 0) <= 0) {
    return {
      ok: false,
      msgKo: `${def ? def.nameKo : '물약'} 수량이 부족합니다.`,
      msgEn: `Out of ${def ? def.nameEn : 'potions'}.`,
    };
  }

  p.potions[potionId] -= 1;
  const now = Date.now();
  // Authentic D2R: Healing potion crit scales with VIT; Mana potion crit scales with ENE!
  const critStat = def.kind === 'mana' ? runtimeState.derived.ene : runtimeState.derived.vit;
  const critChance = getD2PotionCritChance(critStat);
  const doubleCrit = (def.kind === 'healing' || def.kind === 'mana') && Math.random() < critChance ? 2 : 1;

  if (def.buffType === 'stamina') {
    const base = Math.max(now, p.potionBuffs.staminaUntil || 0);
    p.potionBuffs.staminaUntil = base + (def.buffDurationSec || 30) * 1000;
  } else if (def.buffType === 'antidote') {
    const base = Math.max(now, p.potionBuffs.antidoteUntil || 0);
    p.potionBuffs.antidoteUntil = base + (def.buffDurationSec || 30) * 1000;
  } else if (def.buffType === 'thawing') {
    const base = Math.max(now, p.potionBuffs.thawingUntil || 0);
    p.potionBuffs.thawingUntil = base + (def.buffDurationSec || 30) * 1000;
  }

  const healClassMult = def.kind === 'healing' ? getD2PotionClassMultiplier(p.classId, 'healing') : 1.0;
  const manaClassMult = def.kind === 'mana' ? getD2PotionClassMultiplier(p.classId, 'mana') : 1.0;
  const hpFlat = Math.round((def.hpRestoreFlat || 0) * healClassMult * doubleCrit);
  const mpFlat = Math.round((def.mpRestoreFlat || 0) * manaClassMult * doubleCrit);
  const hpPct = def.hpRestorePct || 0;
  const mpPct = def.mpRestorePct || 0;

  potionEffectHandler?.({
    hpFlat,
    hpPct,
    mpFlat,
    mpPct,
    throwKind:
      def.kind === 'throwing_fire' ? 'fire' : def.kind === 'throwing_gas' ? 'gas' : undefined,
    throwMin: def.throwDmgMin,
    throwMax: def.throwDmgMax,
    potionNameKo: def.nameKo,
    potionNameEn: def.nameEn,
  });

  const critTagKo = doubleCrit === 2 ? ' (2배 크리티컬 회복!)' : '';
  const critTagEn = doubleCrit === 2 ? ' (2x Critical Heal!)' : '';
  const msgKo =
    def.kind === 'throwing_fire' || def.kind === 'throwing_gas'
      ? `${def.nameKo} 투척! 주변 적 광역 피해 (${def.throwDmgMin}~${def.throwDmgMax})`
      : `${def.nameKo} 사용!${critTagKo}`;
  const msgEn =
    def.kind === 'throwing_fire' || def.kind === 'throwing_gas'
      ? `Threw ${def.nameEn}! (${def.throwDmgMin}-${def.throwDmgMax} AoE dmg)`
      : `Used ${def.nameEn}!${critTagEn}`;

  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function useDiaBeltSlot(slotIndex: 0 | 1 | 2 | 3): boolean {
  const potionId = runtimeState.profile.belt[slotIndex];
  if (!potionId) return false;
  return useDiaPotion(potionId).ok;
}

let spendEngineGoldHandler: ((cost: number) => boolean) | null = null;
let grantEngineGoldHandler: ((amount: number) => void) | null = null;

export function registerDiaGoldBridgeHandlers(
  spendFn: (cost: number) => boolean,
  grantFn: (amount: number) => void,
): void {
  spendEngineGoldHandler = spendFn;
  grantEngineGoldHandler = grantFn;
}

export function getDiaGrantGoldHandler(): ((amount: number) => void) | undefined {
  return grantEngineGoldHandler || undefined;
}

export function buyDiaPotionWithGold(potionId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const def = DIA_D2_POTION_MAP[potionId];
  if (!def || def.buyGold <= 0) {
    return {
      ok: false,
      msgKo: '활력 물약은 상점에서 판매하지 않으며 사냥 드랍 또는 호라드림의 함 조합으로만 획득할 수 있습니다!',
      msgEn: 'Rejuvenation potions are drop & Horadric Cube exclusive (not sold by vendors)!',
    };
  }
  if (spendEngineGoldHandler) {
    if (!spendEngineGoldHandler(def.buyGold)) {
      return {
        ok: false,
        msgKo: `골드가 부족합니다. (${def.buyGold} G 필요)`,
        msgEn: `Not enough gold (needs ${def.buyGold} G).`,
      };
    }
  } else if (runtimeState.liveGold < def.buyGold) {
    return {
      ok: false,
      msgKo: `골드가 부족합니다. (${def.buyGold} G 필요)`,
      msgEn: `Not enough gold (needs ${def.buyGold} G).`,
    };
  }
  const p = runtimeState.profile;
  p.potions[potionId] = (p.potions[potionId] || 0) + 1;
  const msgKo = `${def.nameKo} 구매 완료 (-${def.buyGold} G, 보유 ${p.potions[potionId]}개)`;
  const msgEn = `Purchased ${def.nameEn} (-${def.buyGold} G, have ${p.potions[potionId]})`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/** Canonical Diablo II Class Elite Set mapped to each of the 8 SNSHero Diablo classes */
export const CLASS_ELITE_SET_ID: Record<DiaClassId, string> = {
  sorceress: 'set_tal_rasha',
  paladin: 'set_griswold',
  barbarian: 'set_ik',
  necromancer: 'set_trang_oul',
  amazon: 'set_mavina',
  assassin: 'set_natalya',
  druid: 'set_aldur',
  warlock: 'set_naj',
};

const ALTAR_SET_PIECE_COSTS = [15000, 22000, 32000, 45000, 65000, 85000] as const;

export function getAltarClassSetDef(classId: DiaClassId | null | undefined) {
  const cid: DiaClassId = classId && CLASS_ELITE_SET_ID[classId] ? classId : 'paladin';
  const setId = CLASS_ELITE_SET_ID[cid];
  return DIA_D2_SETS.find((s) => s.id === setId) || DIA_D2_SETS[0];
}

export function getAltarSetPieceCost(pieceIndex: number): number {
  const idx = Math.max(0, Math.min(ALTAR_SET_PIECE_COSTS.length - 1, pieceIndex));
  return ALTAR_SET_PIECE_COSTS[idx];
}

export function buyAltarSetPieceWithGold(
  setId: string,
  pieceId: string,
  pieceIndex: number,
): { ok: boolean; msgKo: string; msgEn: string } {
  const setDef = DIA_D2_SETS.find((s) => s.id === setId);
  const pieceDef = setDef?.pieces.find((p) => p.pieceId === pieceId);
  if (!setDef || !pieceDef) {
    return {
      ok: false,
      msgKo: '유효하지 않은 세트 부위입니다.',
      msgEn: 'Invalid class set piece.',
    };
  }
  const p = runtimeState.profile;
  if (!p.unlockedAltarSetPieces) p.unlockedAltarSetPieces = {};
  const ownedList = p.unlockedAltarSetPieces[setId] || [];
  if (ownedList.includes(pieceId)) {
    return {
      ok: false,
      msgKo: '이미 영구 각인된 세트 부위입니다.',
      msgEn: 'This set piece is already permanently imprinted.',
    };
  }
  const cost = getAltarSetPieceCost(pieceIndex);
  if (spendEngineGoldHandler) {
    if (!spendEngineGoldHandler(cost)) {
      return {
        ok: false,
        msgKo: `골드가 부족합니다. (${cost.toLocaleString()} G 필요)`,
        msgEn: `Not enough gold (needs ${cost.toLocaleString()} G).`,
      };
    }
  } else if (runtimeState.liveGold < cost) {
    return {
      ok: false,
      msgKo: `골드가 부족합니다. (${cost.toLocaleString()} G 필요)`,
      msgEn: `Not enough gold (needs ${cost.toLocaleString()} G).`,
    };
  } else {
    runtimeState.liveGold -= cost;
  }

  p.unlockedAltarSetPieces[setId] = [...ownedList, pieceId];
  const unlockedCount = p.unlockedAltarSetPieces[setId].length;
  const isFull = unlockedCount >= setDef.pieces.length;
  const msgKo = isFull
    ? `★ ${setDef.nameKo} 풀세트 영구 각인 완성! (미착용 시에도 전 효과 상시 적용)`
    : `${pieceDef.nameKo} 영구 각인 완료! (${unlockedCount}/${setDef.pieces.length})`;
  const msgEn = isFull
    ? `★ ${setDef.nameEn} Full Set permanently imprinted! (Always active without equipping)`
    : `Permanently imprinted ${pieceDef.nameEn}! (${unlockedCount}/${setDef.pieces.length})`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function isAutoOptimizeOnEpisodeClearEnabled(): boolean {
  return runtimeState.profile.autoOptimizeOnEpisodeClear !== false;
}

export function setAutoOptimizeOnEpisodeClear(enabled: boolean): void {
  runtimeState.profile.autoOptimizeOnEpisodeClear = Boolean(enabled);
  const msgKo = enabled
    ? '에피소드 클리어 시 자동 아이템 최적화가 활성화되었습니다.'
    : '에피소드 클리어 시 자동 아이템 최적화가 해제되었습니다.';
  const msgEn = enabled
    ? 'Auto-Optimize Gear on Episode Clear enabled.'
    : 'Auto-Optimize Gear on Episode Clear disabled.';
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
}

export function runEpisodeClearAutoOptimizeIfEnabled(): {
  ran: boolean;
  equippedCount: number;
  msgKo: string;
  msgEn: string;
} {
  if (!isAutoOptimizeOnEpisodeClearEnabled()) {
    return { ran: false, equippedCount: 0, msgKo: '', msgEn: '' };
  }
  const res = autoEquipBestDiaGear();
  return { ran: true, ...res };
}

export function getDiaChronicleDiscoveredSet(): Set<string> {
  const p = runtimeState.profile;
  backfillChronicleFromProfile(p);
  return new Set<string>(p.discoveredChronicleIds || []);
}

export function computeDiaVendorEquipPrice(item: DiaEquipItem): number {
  const qlvl = Math.max(1, item.qlvl || item.reqLevel || 5);
  const mult =
    item.rarity === 'runeword'
      ? 24
      : item.rarity === 'unique'
        ? 18
        : item.rarity === 'set'
          ? 14
          : item.rarity === 'crafted'
            ? 15
            : item.rarity === 'rare'
              ? 12
              : item.rarity === 'magic'
                ? 7
                : item.rarity === 'socketed'
                  ? 8
                  : 4;
  const socketBonus = (item.maxSockets || 0) * 65;
  const affixBonus = Math.min(8, Object.keys(item.stats || {}).length) * 35;
  return Math.max(65, Math.min(35000, Math.round(qlvl * mult + socketBonus + affixBonus)));
}

export function buyDiaVendorEquipWithGold(
  item: DiaEquipItem,
  priceGold: number,
): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (p.inventory.length >= DIA_BAG_CAPACITY) {
    return {
      ok: false,
      msgKo: `D2 가방이 가득 찼습니다 (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY}). 장비를 먼저 판매해 주세요.`,
      msgEn: `D2 Bag is full (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY}). Sell items first.`,
    };
  }
  const cost = Math.max(1, Math.floor(priceGold || computeDiaVendorEquipPrice(item)));
  if (spendEngineGoldHandler) {
    if (!spendEngineGoldHandler(cost)) {
      return {
        ok: false,
        msgKo: `골드가 부족합니다. (${cost.toLocaleString()} G 필요)`,
        msgEn: `Not enough gold (${cost.toLocaleString()} G required).`,
      };
    }
  } else if (runtimeState.liveGold < cost) {
    return {
      ok: false,
      msgKo: `골드가 부족합니다. (${cost.toLocaleString()} G 필요)`,
      msgEn: `Not enough gold (${cost.toLocaleString()} G required).`,
    };
  }

  const copy: DiaEquipItem = {
    ...item,
    id: `dia-shop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    stats: { ...item.stats },
    baseStats: item.baseStats ? { ...item.baseStats } : { ...item.stats },
    socketed: item.socketed ? item.socketed.map((s) => ({ ...s, appliedStats: { ...s.appliedStats } })) : [],
  };
  p.inventory.unshift(copy);
  recordChronicleKeysForEquip(p, copy);
  const msgKo = `[디아2 대장간] ${copy.nameKo} 구매 완료 (-${cost.toLocaleString()} G)`;
  const msgEn = `[D2 Forge] Purchased ${copy.nameEn} (-${cost.toLocaleString()} G)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function sellDiaInventoryItemForGold(
  itemId: string,
): { ok: boolean; gold: number; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === itemId);
  if (idx < 0) {
    return {
      ok: false,
      gold: 0,
      msgKo: '판매할 장비를 D2 가방에서 찾을 수 없습니다.',
      msgEn: 'Item not found in D2 Bag.',
    };
  }
  const [removed] = p.inventory.splice(idx, 1);
  const sellGold = Math.max(25, Math.min(35000, Math.round(computeDiaVendorEquipPrice(removed) * 0.45)));
  if (grantEngineGoldHandler) {
    grantEngineGoldHandler(sellGold);
  } else {
    runtimeState = { ...runtimeState, liveGold: runtimeState.liveGold + sellGold };
  }
  const msgKo = `[디아2 대장간] ${removed.nameKo} 판매 (+${sellGold.toLocaleString()} G)`;
  const msgEn = `[D2 Forge] Sold ${removed.nameEn} (+${sellGold.toLocaleString()} G)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, gold: sellGold, msgKo, msgEn };
}

export function grantHoradricTestBundle(): void {
  const p = runtimeState.profile;
  // Grant Jah + Ith + Ber + 3os Archon Plate so user can test socketing Enigma ('수수께끼') live!
  p.runes.r31 = (p.runes.r31 || 0) + 1; // Jah
  p.runes.r06 = (p.runes.r06 || 0) + 1; // Ith
  p.runes.r30 = (p.runes.r30 || 0) + 1; // Ber
  p.runes.r15 = (p.runes.r15 || 0) + 2; // Hel
  p.gems.gem_ruby_4 = (p.gems.gem_ruby_4 || 0) + 3;
  p.potions.rvs = (p.potions.rvs || 0) + 3;

  if (p.inventory.length < DIA_BAG_CAPACITY) {
    const base = DIA_D2_BASE_MAP.mage_plate;
    const plate: DiaEquipItem = recomputeSocketedItem({
      id: `dia-cube-plate-${Date.now()}`,
      slot: 'armor',
      itemCategory: 'equip',
      rarity: 'socketed',
      nameKo: '홈 있는 메이지 플레이트 (3홈)',
      nameEn: 'Socketed Mage Plate (3os)',
      baseTypeKo: base.nameKo,
      baseTypeEn: base.nameEn,
      baseId: base.id,
      subtype: base.subtype,
      tier: base.tier,
      iconUrl: base.iconUrl,
      reqLevel: base.reqLevel,
      reqStr: base.reqStr,
      reqDex: 0,
      durability: 60,
      maxDurability: 60,
      maxSockets: 3,
      socketed: [],
      baseStats: { def: 258 },
      stats: { def: 258 },
    });
    collectDiaDropPayload(wrapEquipToDropPayload(plate), true);
  }
  notify(
    runtimeState.lang === 'ko'
      ? '[호라드림 시험 꾸러미] 자(Jah)·아이드(Ith)·베르(Ber) 룬 + 3홈 메이지 플레이트 + 상급 루비×3 지급!'
      : '[Horadric Gift] Granted Jah + Ith + Ber + 3os Mage Plate + 3x Flawless Ruby!',
  );
}

/* ============================================================================
 * RESPEC & TOWER SKILL CHOICES
 * ========================================================================== */

function unequipUnmetRequirements(p: DiaRpgProfile): number {
  let moved = 0;
  const derived = computeDiaDerivedStats(p);
  for (const slot of Object.keys(p.equipment) as DiaEquipSlot[]) {
    const it = p.equipment[slot];
    if (!it) continue;
    if (
      derived.str < it.reqStr ||
      derived.dex < it.reqDex ||
      p.level < it.reqLevel ||
      (getDiaItemRequiredClass(it) && getDiaItemRequiredClass(it) !== p.classId)
    ) {
      if (p.inventory.length < DIA_BAG_CAPACITY) {
        p.equipment[slot] = null;
        p.inventory.push(it);
        moved += 1;
      }
    }
  }
  return moved;
}

export function respecStatsOnly(): void {
  const p = runtimeState.profile;
  const refund =
    p.investedStats.str + p.investedStats.dex + p.investedStats.vit + p.investedStats.ene;
  p.investedStats = { str: 0, dex: 0, vit: 0, ene: 0 };
  p.unspentStatPoints += refund;
  const unequippedCount = unequipUnmetRequirements(p);
  notify(
    runtimeState.lang === 'ko'
      ? `스탯 초기화 완료! 스탯 포인트 ${refund}점이 전액 환급되었습니다.${unequippedCount > 0 ? ` (요구치 미달 장비 ${unequippedCount}개 가방 이동)` : ''}`
      : `Stats reset! Refunded ${refund} stat points.${unequippedCount > 0 ? ` (${unequippedCount} item(s) moved to bag)` : ''}`,
  );
}

export function respecClassAndFullReset(
  newClassId: DiaClassId,
  buildId?: string | null,
): void {
  const p = runtimeState.profile;
  const statRefund =
    p.investedStats.str + p.investedStats.dex + p.investedStats.vit + p.investedStats.ene;
  const skillRefund = Object.values(p.skills).reduce((sum, r) => sum + (r || 0), 0);

  p.classId = newClassId;
  const preset = getDiaBuildPresetById(newClassId, buildId);
  p.activeBuildId = preset?.id || null;
  p.ep4SetupCompleted = true;
  p.investedStats = { str: 0, dex: 0, vit: 0, ene: 0 };
  p.skills = {};
  p.skillBar = [null, null, null, null];
  clearDiaLiveCombatBuffs();
  shapeshiftOverride = null;
  preferredShapeshiftForm = null;
  p.unspentStatPoints += statRefund;
  reconcileDiaSkillPoints(p);
  const unequippedCount = unequipUnmetRequirements(p);
  let autoSpent = 0;
  if (preset && p.unspentSkillPoints > 0) {
    autoSpent = autoInvestRecommendedDiaSkills().spent;
  }
  const cls = DIA_CLASS_MAP[newClassId];
  notify(
    runtimeState.lang === 'ko'
      ? `전직 완료: ${cls.nameKo}${preset ? ` [${preset.nameKo}]` : ''}!${autoSpent > 0 ? ` AI 스킬 ${autoSpent}점 자동 투자 ·` : ` 스킬 ${skillRefund}점·`} 스탯 ${statRefund}점 환급${unequippedCount > 0 ? ` · 요구치 미달 장비 ${unequippedCount}개 가방 이동` : ''}`
      : `Class changed to ${cls.nameEn}${preset ? ` [${preset.nameEn}]` : ''}!${autoSpent > 0 ? ` AI auto-invested ${autoSpent} skill pts ·` : ''} Refunded ${statRefund} stat pts.`,
  );
}

export interface DiaSkillChoiceItem {
  skill: DiaSkillDef;
  treeNameKo: string;
  treeNameEn: string;
  currentRank: number;
  nextRank: number;
  effectKo: string;
  effectEn: string;
  synergyPct: number;
  synergyTagKo?: string;
  synergyTagEn?: string;
}

export interface DiaSkillSynergySummary {
  totalPct: number;
  breakdown: Array<{
    sourceSkillId: string;
    nameKo: string;
    nameEn: string;
    hardRank: number;
    pctPerRank: number;
    bonusPct: number;
  }>;
}

/**
 * Authentic Diablo II rule: ONLY hard points invested directly into synergy skills (capped at 20)
 * grant synergy percentage bonuses; +All Skills soft bonuses do NOT increase synergy damage!
 */
export function computeDiaSkillSynergyBonus(
  profile: DiaRpgProfile,
  skillId: string,
): DiaSkillSynergySummary {
  if (!profile.classId) return { totalPct: 0, breakdown: [] };
  const skill = findSkillInClass(profile.classId, skillId);
  if (!skill?.synergies || skill.synergies.length === 0) {
    return { totalPct: 0, breakdown: [] };
  }
  const breakdown: DiaSkillSynergySummary['breakdown'] = [];
  let totalPct = 0;
  for (const syn of skill.synergies) {
    const srcSkill = findSkillInClass(profile.classId, syn.skillId);
    if (!srcSkill) continue;
    const hardRank = Math.min(20, Math.max(0, profile.skills[syn.skillId] || 0));
    const bonusPct = hardRank * syn.pctPerRank;
    totalPct += bonusPct;
    breakdown.push({
      sourceSkillId: syn.skillId,
      nameKo: srcSkill.nameKo,
      nameEn: srcSkill.nameEn,
      hardRank,
      pctPerRank: syn.pctPerRank,
      bonusPct,
    });
  }
  return { totalPct, breakdown };
}

/**
 * Authentic D2 rule: soft `+All Skills` bonuses apply only if hardRank >= 1.
 */
export function getEffectiveSkillRank(
  profile: DiaRpgProfile,
  derived: DiaDerivedStats,
  skillId: string,
): { hardRank: number; softBonus: number; effectiveRank: number } {
  const hardRank = Math.max(0, profile.skills[skillId] || 0);
  const softBonus = hardRank >= 1 ? Math.max(0, derived.allSkills || 0) : 0;
  return {
    hardRank,
    softBonus,
    effectiveRank: hardRank + softBonus,
  };
}

/**
 * Computes D2-Survivors style synergy alignment badge for level-up cards:
 * - Current synergy % received from already-invested hard skills
 * - How many already-invested skills this skill boosts in return!
 */
export function getSkillCardSynergyTag(
  profile: DiaRpgProfile,
  skillId: string,
): {
  synergyPct: number;
  boostsInvestedCount: number;
  tagKo?: string;
  tagEn?: string;
} {
  const syn = computeDiaSkillSynergyBonus(profile, skillId);
  let boostsInvestedCount = 0;
  if (profile.classId) {
    const cls = DIA_CLASS_MAP[profile.classId];
    if (cls) {
      for (const t of cls.trees) {
        for (const s of t.skills) {
          if ((profile.skills[s.id] || 0) <= 0) continue;
          if (s.synergies?.some((ref) => ref.skillId === skillId)) {
            boostsInvestedCount += 1;
          }
        }
      }
    }
  }
  if (syn.totalPct > 0 && boostsInvestedCount > 0) {
    return {
      synergyPct: syn.totalPct,
      boostsInvestedCount,
      tagKo: `시너지 +${syn.totalPct}% · 연계 +${boostsInvestedCount}`,
      tagEn: `Synergy +${syn.totalPct}% · Boosts ${boostsInvestedCount}`,
    };
  }
  if (syn.totalPct > 0) {
    return {
      synergyPct: syn.totalPct,
      boostsInvestedCount,
      tagKo: `시너지 +${syn.totalPct}%`,
      tagEn: `Synergy +${syn.totalPct}%`,
    };
  }
  if (boostsInvestedCount > 0) {
    return {
      synergyPct: 0,
      boostsInvestedCount,
      tagKo: `주력 스킬 시너지 +${boostsInvestedCount}`,
      tagEn: `Synergizes w/ ${boostsInvestedCount}`,
    };
  }
  return { synergyPct: 0, boostsInvestedCount: 0 };
}

export function formatDiaSkillEffectSummary(skill: DiaSkillDef, lang: 'ko' | 'en'): string {
  const b = skill.bonusPerRank;
  const parts: string[] = [];
  if (b.atkPct) parts.push(lang === 'ko' ? `공격력 +${b.atkPct}%` : `ATK +${b.atkPct}%`);
  if (b.spellPct) parts.push(lang === 'ko' ? `주문력 +${b.spellPct}%` : `Spell +${b.spellPct}%`);
  if (b.hpFlat) parts.push(lang === 'ko' ? `HP +${b.hpFlat}` : `HP +${b.hpFlat}`);
  if (b.mpFlat) parts.push(lang === 'ko' ? `MP +${b.mpFlat}` : `MP +${b.mpFlat}`);
  if (b.defPct) parts.push(lang === 'ko' ? `방어 +${b.defPct}%` : `DEF +${b.defPct}%`);
  if (b.critPct) parts.push(lang === 'ko' ? `치명 +${b.critPct}%` : `Crit +${b.critPct}%`);
  if (b.blockPct) parts.push(lang === 'ko' ? `막기 +${b.blockPct}%` : `Block +${b.blockPct}%`);
  if (b.arPct) parts.push(lang === 'ko' ? `명중 +${b.arPct}%` : `AR +${b.arPct}%`);
  if (b.allRes) parts.push(lang === 'ko' ? `모든저항 +${b.allRes}%` : `AllRes +${b.allRes}%`);
  if (b.fireRes) parts.push(lang === 'ko' ? `화염저항 +${b.fireRes}%` : `FireRes +${b.fireRes}%`);
  if (b.coldRes) parts.push(lang === 'ko' ? `냉기저항 +${b.coldRes}%` : `ColdRes +${b.coldRes}%`);
  if (b.lightRes) parts.push(lang === 'ko' ? `번개저항 +${b.lightRes}%` : `LightRes +${b.lightRes}%`);
  if (b.poisonRes) parts.push(lang === 'ko' ? `독저항 +${b.poisonRes}%` : `PoisonRes +${b.poisonRes}%`);
  return parts.length > 0
    ? parts.join(' · ')
    : lang === 'ko'
      ? '전투 스킬 위력 강화'
      : 'Enhances combat skill power';
}

export interface DiaRecommendedBuildDef {
  early: string[];
  late?: string[];
  switchLevel?: number;
  maxTarget?: Record<string, number>;
}

/**
 * Authentic Diablo II recommended leveling builds per class:
 * Used when auto-play or 3-choice timeout selects a skill automatically.
 */
export const DIA_RECOMMENDED_LEVELING_BUILDS: Record<DiaClassId, DiaRecommendedBuildDef> = {
  sorceress: {
    // Fire Ball Sorceress
    early: [
      'sor_fire_ball',
      'sor_fire_bolt',
      'sor_fire_mastery',
      'sor_meteor',
      'sor_fire_wall',
      'sor_static_field',
      'sor_teleport',
      'sor_telekinesis',
      'sor_warmth',
    ],
  },
  paladin: {
    // Holy Fire Zealadin
    early: [
      'pal_holy_fire',
      'pal_zeal',
      'pal_resist_fire',
      'pal_sacrifice',
      'pal_might',
      'pal_holy_shield',
      'pal_charge',
      'pal_smite',
      'pal_holy_bolt',
    ],
  },
  assassin: {
    // Wake of Fire (Fire Trap) Assassin
    early: [
      'asn_wake_of_fire',
      'asn_fire_blast',
      'asn_burst_of_speed',
      'asn_wake_of_inferno',
      'asn_death_sentry',
      'asn_lightning_sentry',
      'asn_charged_bolt_sentry',
      'asn_shock_web',
      'asn_fade',
    ],
  },
  necromancer: {
    // Bone Spear Necromancer (Normal-Nightmare)
    early: [
      'nec_bone_spear',
      'nec_teeth',
      'nec_bone_wall',
      'nec_bone_prison',
      'nec_corpse_explosion',
      'nec_bone_spirit',
      'nec_bone_armor',
      'nec_amplify_damage',
      'nec_clay_golem',
    ],
  },
  amazon: {
    // Exploding Arrow Bowazon (Normal-Early Nightmare)
    early: [
      'ama_exploding_arrow',
      'ama_fire_arrow',
      'ama_magic_arrow',
      'ama_pierce',
      'ama_penetrate',
      'ama_critical_strike',
      'ama_immolation_arrow',
      'ama_multiple_shot',
      'ama_valkyrie',
    ],
  },
  druid: {
    // Fire Druid -> Wind/Elemental Druid transition at Lv.24
    switchLevel: 24,
    early: [
      'dru_fissure',
      'dru_firestorm',
      'dru_molten_boulder',
      'dru_volcano',
      'dru_oak_sage',
      'dru_arctic_blast',
      'dru_cyclone_armor',
      'dru_twister',
    ],
    late: [
      'dru_tornado',
      'dru_hurricane',
      'dru_cyclone_armor',
      'dru_twister',
      'dru_oak_sage',
      'dru_arctic_blast',
      'dru_fissure',
    ],
  },
  barbarian: {
    // Double Swing -> War Cry Singer Barb transition at Lv.30
    switchLevel: 30,
    early: [
      'bar_double_swing',
      'bar_bash',
      'bar_frenzy',
      'bar_shout',
      'bar_battle_orders',
      'bar_battle_cry',
      'bar_howl',
      'bar_taunt',
      'bar_iron_skin',
    ],
    late: [
      'bar_war_cry',
      'bar_battle_orders',
      'bar_battle_command',
      'bar_battle_cry',
      'bar_shout',
      'bar_howl',
      'bar_taunt',
      'bar_double_swing',
    ],
  },
  warlock: {
    // Fire Tree Leveling Warlock (Normal-Early Nightmare)
    early: [
      'war_apocalypse',
      'war_flame_wave',
      'war_ring_of_fire',
      'war_enhanced_entropy',
      'war_miasma_chain',
      'war_miasma_bolt',
      'war_sigil_lethargy',
      'war_sigil_death',
    ],
  },
};

function getDiaBuildSkillPriorityScore(
  classId: DiaClassId,
  skillId: string,
  effLevel: number,
  currentRank: number,
): number {
  const def = DIA_RECOMMENDED_LEVELING_BUILDS[classId];
  if (!def) return 0;
  const list =
    def.late && def.switchLevel && effLevel >= def.switchLevel ? def.late : def.early;
  const idx = list.indexOf(skillId);
  if (idx < 0) return 0;
  // Earlier entries get much higher priority; unlearned prereqs/core skills get a slight unlock boost so chains flow naturally
  const rankWeight = Math.max(2, 24 - idx * 2.2);
  const unlockBoost = currentRank === 0 ? 1.8 : 0;
  return rankWeight + unlockBoost;
}

export function pickDiaSkillChoices(
  profile: DiaRpgProfile,
  count = 3,
  options?: {
    fallbackClassId?: DiaClassId;
    effectiveLevel?: number;
    extraRanks?: Record<string, number>;
    seedSalt?: number;
  },
): DiaSkillChoiceItem[] {
  const classId = profile.classId || options?.fallbackClassId || null;
  if (!classId) return [];
  const cls = DIA_CLASS_MAP[classId];
  if (!cls) return [];

  const effLevel = Math.max(profile.level, options?.effectiveLevel || 1);
  const getRank = (id: string) =>
    (profile.skills[id] || 0) + (options?.extraRanks?.[id] || 0);

  const eligible: DiaSkillChoiceItem[] = [];
  for (const tree of cls.trees) {
    for (const skill of tree.skills) {
      const rank = getRank(skill.id);
      if (rank >= skill.maxRank) continue;
      if (effLevel < skill.reqLevel) continue;
      const prereqsMet = skill.prereqs.every((preId) => getRank(preId) >= 1);
      if (!prereqsMet) continue;
      const synTag = getSkillCardSynergyTag(profile, skill.id);
      eligible.push({
        skill,
        treeNameKo: tree.nameKo,
        treeNameEn: tree.nameEn,
        currentRank: rank,
        nextRank: rank + 1,
        effectKo: formatDiaSkillEffectSummary(skill, 'ko'),
        effectEn: formatDiaSkillEffectSummary(skill, 'en'),
        synergyPct: synTag.synergyPct,
        synergyTagKo: synTag.tagKo,
        synergyTagEn: synTag.tagEn,
      });
    }
  }

  if (eligible.length <= count) {
    return [...eligible].sort((a, b) => {
      const sa = getDiaBuildSkillPriorityScore(classId, a.skill.id, effLevel, a.currentRank);
      const sb = getDiaBuildSkillPriorityScore(classId, b.skill.id, effLevel, b.currentRank);
      return sb - sa;
    });
  }

  const scored = eligible.map((item, idx) => {
    const buildBoost = getDiaBuildSkillPriorityScore(classId, item.skill.id, effLevel, item.currentRank);
    const tierBoost = item.skill.reqLevel >= 12 ? 0.25 : 0;
    const activeBoost = item.currentRank > 0 ? 0.15 : 0.2;
    const synergyBoost = item.synergyTagEn ? 0.35 : 0;
    const jitter = Math.random() * 0.4 + ((options?.seedSalt || 0) * 0.0001 + idx * 0.00001);
    return { item, score: buildBoost + tierBoost + activeBoost + synergyBoost + jitter };
  });
  scored.sort((a, b) => b.score - a.score);

  const picked: DiaSkillChoiceItem[] = [];
  // Strictly lock index 0 to the top recommended leveling-build skill!
  if (scored.length > 0) {
    picked.push(scored[0].item);
  }
  const usedTrees = new Set<string>(picked.map((p) => p.treeNameEn));
  for (let i = 1; i < scored.length; i++) {
    if (picked.length >= count) break;
    const entry = scored[i];
    if (!usedTrees.has(entry.item.treeNameEn)) {
      picked.push(entry.item);
      usedTrees.add(entry.item.treeNameEn);
    }
  }
  for (let i = 1; i < scored.length; i++) {
    if (picked.length >= count) break;
    const entry = scored[i];
    if (!picked.some((p) => p.skill.id === entry.item.skill.id)) {
      picked.push(entry.item);
    }
  }

  return picked;
}

export function grantAndInvestDiaBuildFromTower(
  buildId: string,
  arenaLevel?: number,
): {
  preset: DiaClassBuildPreset | null;
  skill: DiaSkillDef | null;
  newRank: number;
} {
  const p = runtimeState.profile;
  const classId: DiaClassId = p.classId || 'paladin';
  if (!p.classId) {
    p.classId = classId;
  }
  if (typeof arenaLevel === 'number' && Number.isFinite(arenaLevel)) {
    const nextLevel = Math.max(1, Math.floor(arenaLevel));
    if (nextLevel !== p.level) {
      p.level = nextLevel;
    }
  }
  reconcileDiaStatPoints(p);
  reconcileDiaSkillPoints(p);

  const preset = getDiaBuildPresetById(classId, buildId);
  if (!preset) {
    return { preset: null, skill: null, newRank: 0 };
  }
  p.activeBuildId = preset.id;

  // Ensure at least 1 skill point is available for this Tower level-up pick
  if (p.unspentSkillPoints <= 0) {
    p.unspentSkillPoints = 1;
  }

  let target = pickNextSkillForBuild(p, preset);
  if (!target) {
    const fallback = pickDiaSkillChoices(p, 1, { effectiveLevel: p.level });
    target = fallback[0]?.skill || null;
  }
  if (!target) {
    syncBuildSkillBar(p, preset);
    notify();
    return { preset, skill: null, newRank: 0 };
  }

  const nextRank = Math.min(target.maxRank, (p.skills[target.id] || 0) + 1);
  p.skills[target.id] = nextRank;
  p.unspentSkillPoints = Math.max(0, p.unspentSkillPoints - 1);
  syncBuildSkillBar(p, preset);
  notify(
    runtimeState.lang === 'ko'
      ? `[${preset.nameKo}] AI 자동 습득: ${target.nameKo} Lv.${nextRank}`
      : `[${preset.nameEn}] AI learned: ${target.nameEn} Lv.${nextRank}`,
  );
  return { preset, skill: target, newRank: nextRank };
}

export function grantAndInvestDiaSkillFromTower(
  skillId: string,
  arenaLevel?: number,
): {
  skill: DiaSkillDef | null;
  newRank: number;
} {
  const p = runtimeState.profile;
  const classId: DiaClassId = p.classId || 'paladin';
  if (!p.classId) {
    p.classId = classId;
  }
  if (typeof arenaLevel === 'number' && Number.isFinite(arenaLevel)) {
    const nextLevel = Math.max(1, Math.floor(arenaLevel));
    if (nextLevel !== p.level) {
      p.level = nextLevel;
    }
  }
  reconcileDiaStatPoints(p);
  reconcileDiaSkillPoints(p);
  const skill = findSkillInClass(classId, skillId);
  if (!skill) return { skill: null, newRank: 0 };
  const cur = p.skills[skillId] || 0;
  if (cur >= skill.maxRank || p.unspentSkillPoints <= 0) {
    autoFillEmptyDiaSkillBarSlot(p, skillId);
    return { skill, newRank: cur };
  }
  p.skills[skillId] = cur + 1;
  autoFillEmptyDiaSkillBarSlot(p, skillId);
  reconcileDiaSkillPoints(p);
  notify(
    runtimeState.lang === 'ko'
      ? `[타워] ${skill.nameKo} Lv.${p.skills[skillId]} 습득!`
      : `[Tower] Learned ${skill.nameEn} Lv.${p.skills[skillId]}!`,
  );
  return { skill, newRank: p.skills[skillId] };
}

export function resetDiaRpgState(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(DIA_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  clearDiaLiveCombatBuffs();
  shapeshiftOverride = null;
  preferredShapeshiftForm = null;
  runtimeState.profile = createDefaultProfile();
  runtimeState.activeEpisode = 0;
  runtimeState.inElwinVillage = false;
  runtimeState.showEp4Modal = false;
  notify();
}

if (typeof window !== 'undefined') {
  window.addEventListener('snshero:quest-save-cleared', () => {
    resetDiaRpgState();
  });
}

/* ============================================================================
 * STEP 2 & 3 EXTENSIONS: WEAPON SWAP, DURABILITY/REPAIR, STASH, MERC, WORLD
 * ========================================================================== */

function spendDiaGold(cost: number): boolean {
  const safeCost = Math.max(0, Math.floor(cost));
  if (safeCost === 0) return true;
  if (spendEngineGoldHandler) {
    return spendEngineGoldHandler(safeCost);
  }
  if (runtimeState.liveGold < safeCost) return false;
  runtimeState.liveGold = Math.max(0, runtimeState.liveGold - safeCost);
  return true;
}

/**
 * Authentic Diablo II `W` Weapon Swap (`I` <-> `II`): swaps active weapon & offhand
 * with the secondary swap set (e.g. Call to Arms + Spirit on swap).
 */
export function swapDiaWeaponSet(): { ok: boolean; setNum: 1 | 2; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const swap = p.equipmentSwap || { weapon: null, offhand: null };
  const prevWeapon = p.equipment.weapon || null;
  const prevOffhand = p.equipment.offhand || null;

  p.equipment.weapon = swap.weapon || null;
  p.equipment.offhand = swap.offhand || null;
  p.equipmentSwap = { weapon: prevWeapon, offhand: prevOffhand };
  p.activeWeaponSet = p.activeWeaponSet === 2 ? 1 : 2;
  unequipUnmetRequirements(p);

  const setNum = p.activeWeaponSet;
  // Authentic D2R Call to Arms (`rw_cta`) Weapon Swap Warcry Oskill:
  // Swapping to a Call to Arms weapon casts Battle Command (+1 All Skills) + Battle Orders (+% Max Life/Mana) for 120s!
  const activeWpn = p.equipment.weapon;
  if (activeWpn?.runewordId === 'rw_cta') {
    const tempDerived = computeDiaDerivedStats(p);
    const boEffRank = Math.min(20, 6 + Math.max(0, tempDerived.allSkills));
    const boDurMs = 120_000;
    setDiaLiveCombatBuff('battle_command', 4, boDurMs);
    setDiaLiveCombatBuff('battle_orders', boEffRank, boDurMs);
    const boPct = getD2BattleOrdersLifeManaPct(boEffRank);
    const msgKo = `무기 스왑 (W) → [소집] 함성 발동! 전투 명령(+1 스킬) · 전투 지시(Lv.${boEffRank}, 생명력/마나 +${boPct}%, 120초)`;
    const msgEn = `Weapon Swap (W) -> [Call to Arms] Warcry! Battle Command (+1 All Skills) & Battle Orders (Lv.${boEffRank}, +${boPct}% Life/Mana, 120s)`;
    notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
    return { ok: true, setNum, msgKo, msgEn };
  }

  const msgKo = `무기 스왑 (W): ${setNum === 1 ? 'I 세트 (주무기)' : 'II 세트 (보조무기)'} 전환!`;
  const msgEn = `Weapon Swap (W): Switched to Set ${setNum === 1 ? 'I (Primary)' : 'II (Swap)'}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, setNum, msgKo, msgEn };
}

let diaDurabilityTickCounter = 0;

/**
 * Gradual Diablo II durability wear during combat (~1 durability point every 40 hits).
 * Never runs heavy UI notify on every hit; only notifies if an Ethereal item hits 0.
 */
export function wearDiaEquippedDurability(hitsCount = 1): void {
  diaDurabilityTickCounter += Math.max(1, hitsCount);
  if (diaDurabilityTickCounter < 40) return;
  diaDurabilityTickCounter = 0;

  const p = runtimeState.profile;
  const candidates: DiaEquipItem[] = [];
  for (const it of Object.values(p.equipment)) {
    if (!it || it.stats.indestructible) continue;
    if (it.durability !== undefined && it.maxDurability && it.maxDurability > 0 && it.durability > 0) {
      candidates.push(it);
    }
  }
  if (candidates.length === 0) return;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  pick.durability = Math.max(0, (pick.durability || 0) - 1);
  if (pick.durability === 0 && pick.ethereal) {
    notify(
      runtimeState.lang === 'ko'
        ? `무형(에테리얼) [${pick.nameKo}] 내구도 0 도달! 조드 룬 없이 더 이상 적용되지 않습니다.`
        : `Ethereal [${pick.nameEn}] broke (0 durability)! Cannot be repaired without a Zod rune.`,
    );
  } else {
    saveProfileToStorage(p);
  }
}

export function estimateDiaTotalRepairGold(profile: DiaRpgProfile = runtimeState.profile): number {
  let gold = 0;
  for (const it of Object.values(profile.equipment)) {
    if (!it || it.ethereal || it.stats.indestructible) continue;
    if (it.maxDurability && it.durability !== undefined && it.durability < it.maxDurability) {
      const missing = it.maxDurability - it.durability;
      const tierMult = it.tier === 'elite' ? 18 : it.tier === 'exceptional' ? 10 : 4;
      gold += missing * tierMult;
    }
  }
  return Math.max(0, gold);
}

export function repairDiaEquipmentAll(): { ok: boolean; cost: number; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const cost = estimateDiaTotalRepairGold(p);
  if (cost <= 0) {
    return {
      ok: false,
      cost: 0,
      msgKo: '수리할 내구도가 닳은 비-에테리얼 장비가 없습니다.',
      msgEn: 'No non-Ethereal equipped gear needs durability repair.',
    };
  }
  if (!spendDiaGold(cost)) {
    return {
      ok: false,
      cost,
      msgKo: `수리 골드가 부족합니다 (${cost.toLocaleString()} G 필요).`,
      msgEn: `Not enough gold to repair (${cost.toLocaleString()} G needed).`,
    };
  }
  for (const it of Object.values(p.equipment)) {
    if (!it || it.ethereal || it.stats.indestructible) continue;
    if (it.maxDurability && it.durability !== undefined) {
      it.durability = it.maxDurability;
    }
  }
  const msgKo = `장비 전체 수리 완료! (-${cost.toLocaleString()} G)`;
  const msgEn = `Repaired all non-Ethereal gear! (-${cost.toLocaleString()} G)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, cost, msgKo, msgEn };
}

/**
 * Authentic D2 Cube Repair Recipes: `Ral (r08) + Armor/Helm` OR `Ort (r09) + Weapon`.
 */
export function cubeRepairWithRune(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) {
    return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  }
  const item = p.inventory[idx];
  if (item.ethereal) {
    return {
      ok: false,
      msgKo: '무형(에테리얼) 아이템은 큐브로 수리할 수 없습니다.',
      msgEn: 'Ethereal items cannot be repaired via the Horadric Cube.',
    };
  }
  if (!item.maxDurability || (item.durability ?? item.maxDurability) >= item.maxDurability) {
    return { ok: false, msgKo: '내구도가 이미 최대입니다.', msgEn: 'Item is already at full durability.' };
  }
  const isWeapon = item.slot === 'weapon';
  const reqRuneId = isWeapon ? 'r09' : 'r08';
  const runeNameKo = isWeapon ? '오르트 룬(#9)' : '랄 룬(#8)';
  const runeNameEn = isWeapon ? 'Ort Rune (#9)' : 'Ral Rune (#8)';
  if ((p.runes[reqRuneId] || 0) < 1) {
    return {
      ok: false,
      msgKo: `${runeNameKo} 1개가 필요합니다.`,
      msgEn: `Requires 1x ${runeNameEn}.`,
    };
  }
  p.runes[reqRuneId] -= 1;
  item.durability = item.maxDurability;
  const msgKo = `[호라드림의 함] ${runeNameKo} 1개 소모 → ${item.nameKo} 내구도 100% 복구!`;
  const msgEn = `[Horadric Cube] Used 1x ${runeNameEn} -> Repaired ${item.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/* --- Equipment Stash (60 Slots) --- */

export function storeDiaItemInStash(bagIndex: number): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (bagIndex < 0 || bagIndex >= p.inventory.length) {
    return { ok: false, msgKo: '잘못된 가방 슬롯입니다.', msgEn: 'Invalid bag index.' };
  }
  const stash = (p.equipmentStash = p.equipmentStash || []);
  if (stash.length >= DIA_STASH_CAPACITY) {
    return {
      ok: false,
      msgKo: `장비 창고가 가득 찼습니다 (${DIA_STASH_CAPACITY}/${DIA_STASH_CAPACITY}).`,
      msgEn: `Equipment Stash is full (${DIA_STASH_CAPACITY}/${DIA_STASH_CAPACITY}).`,
    };
  }
  const [moved] = p.inventory.splice(bagIndex, 1);
  stash.push(moved);
  const msgKo = `[장비 창고] ${moved.nameKo} 보관 완료 (${stash.length}/${DIA_STASH_CAPACITY})`;
  const msgEn = `[Stash] Stored ${moved.nameEn} (${stash.length}/${DIA_STASH_CAPACITY})`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function takeDiaItemFromStash(stashIndex: number): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const stash = (p.equipmentStash = p.equipmentStash || []);
  if (stashIndex < 0 || stashIndex >= stash.length) {
    return { ok: false, msgKo: '잘못된 창고 슬롯입니다.', msgEn: 'Invalid stash index.' };
  }
  if (p.inventory.length >= DIA_BAG_CAPACITY) {
    return {
      ok: false,
      msgKo: `가방이 가득 찼습니다 (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY}).`,
      msgEn: `Inventory bag is full (${DIA_BAG_CAPACITY}/${DIA_BAG_CAPACITY}).`,
    };
  }
  const [moved] = stash.splice(stashIndex, 1);
  p.inventory.push(moved);
  const msgKo = `[장비 창고] ${moved.nameKo} 회수 완료`;
  const msgEn = `[Stash] Retrieved ${moved.nameEn}`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

/* --- Diablo II Mercenary System (Act 1 / 2 / 3 / 5 + 3-Slot Gear) --- */

export function hireDiaMercenary(templateId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const tpl = DIA_MERC_TEMPLATE_MAP[templateId];
  if (!tpl) return { ok: false, msgKo: '존재하지 않는 용병입니다.', msgEn: 'Unknown mercenary.' };
  const p = runtimeState.profile;
  const cost = tpl.hireGold;
  if (!spendDiaGold(cost)) {
    return {
      ok: false,
      msgKo: `고용 비용이 부족합니다 (${cost.toLocaleString()} G 필요).`,
      msgEn: `Not enough gold to hire (${cost.toLocaleString()} G needed).`,
    };
  }
  // Return previously equipped merc items to bag or stash so nothing is ever lost!
  if (p.mercenary) {
    const stash = (p.equipmentStash = p.equipmentStash || []);
    for (const eq of Object.values(p.mercenary.equipment)) {
      if (!eq) continue;
      if (p.inventory.length < DIA_BAG_CAPACITY) p.inventory.push(eq);
      else if (stash.length < DIA_STASH_CAPACITY) stash.push(eq);
    }
  }
  p.mercenary = {
    templateId: tpl.id,
    alive: true,
    equipment: { weapon: null, helm: null, armor: null },
  };
  const msgKo = `용병 고용 완료: ${tpl.nameKo} (-${cost.toLocaleString()} G)`;
  const msgEn = `Hired ${tpl.nameEn} (-${cost.toLocaleString()} G)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function reviveDiaMercenary(): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (!p.mercenary) return { ok: false, msgKo: '고용된 용병이 없습니다.', msgEn: 'No hired mercenary.' };
  if (p.mercenary.alive) return { ok: false, msgKo: '용병이 이미 생존해 있습니다.', msgEn: 'Mercenary is already alive.' };
  const cost = Math.min(50000, Math.max(500, p.level * 150));
  if (!spendDiaGold(cost)) {
    return {
      ok: false,
      msgKo: `부활 골드가 부족합니다 (${cost.toLocaleString()} G 필요).`,
      msgEn: `Need ${cost.toLocaleString()} G to revive mercenary.`,
    };
  }
  p.mercenary.alive = true;
  const msgKo = `용병 부활 완료 (-${cost.toLocaleString()} G)`;
  const msgEn = `Mercenary revived! (-${cost.toLocaleString()} G)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function equipDiaMercItem(
  bagIndex: number,
  mercSlot: DiaMercSlot,
): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (!p.mercenary) return { ok: false, msgKo: '먼저 용병을 고용해 주세요.', msgEn: 'Hire a mercenary first.' };
  const item = p.inventory[bagIndex];
  if (!item) return { ok: false, msgKo: '가방에서 장비를 찾을 수 없습니다.', msgEn: 'Item not found.' };
  if (item.slot !== mercSlot) {
    return {
      ok: false,
      msgKo: '용병 슬롯(무기/투구/갑옷)에 맞는 장비가 아닙니다.',
      msgEn: 'Item does not fit this mercenary slot (weapon/helm/armor).',
    };
  }
  const tpl = DIA_MERC_TEMPLATE_MAP[p.mercenary.templateId];
  // Act 2 Desert Merc checks: Polearm or Spear only
  if (tpl?.act === 2 && mercSlot === 'weapon' && item.subtype && !['polearm', 'spear'].includes(item.subtype)) {
    return {
      ok: false,
      msgKo: 'Act 2 사막 용병은 폴암/창(스피어) 계열 무기만 장착할 수 있습니다 (통찰·무한 등).',
      msgEn: 'Act 2 Desert Mercenary can only equip Polearms or Spears (e.g. Insight / Infinity).',
    };
  }
  if (tpl?.act === 1 && mercSlot === 'weapon' && item.subtype && item.subtype !== 'bow') {
    return {
      ok: false,
      msgKo: 'Act 1 로그 용병은 활(Bow)만 장착할 수 있습니다.',
      msgEn: 'Act 1 Rogue can only equip Bows.',
    };
  }
  if (p.level < item.reqLevel) {
    return {
      ok: false,
      msgKo: `용병 레벨 부족 (필요 Lv.${item.reqLevel})`,
      msgEn: `Mercenary level too low (Requires Lv.${item.reqLevel}).`,
    };
  }

  const prev = p.mercenary.equipment[mercSlot];
  p.inventory.splice(bagIndex, 1);
  if (prev) p.inventory.push(prev);
  p.mercenary.equipment[mercSlot] = item;
  const msgKo = `용병 장착 완료: ${item.nameKo} (에테리얼 내구도 무제한!)`;
  const msgEn = `Equipped on Mercenary: ${item.nameEn} (Ethereal items never lose durability on Mercs!)`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function unequipDiaMercItem(mercSlot: DiaMercSlot): boolean {
  const p = runtimeState.profile;
  if (!p.mercenary) return false;
  const cur = p.mercenary.equipment[mercSlot];
  if (!cur) return false;
  if (p.inventory.length >= DIA_BAG_CAPACITY) {
    notify(runtimeState.lang === 'ko' ? '가방이 가득 찼습니다.' : 'Bag is full.');
    return false;
  }
  p.mercenary.equipment[mercSlot] = null;
  p.inventory.push(cur);
  notify(runtimeState.lang === 'ko' ? `용병 장비 해제: ${cur.nameKo}` : `Unequipped Mercenary item: ${cur.nameEn}`);
  return true;
}

/* --- Gambling (Gheed / Anya) --- */

export type DiaGambleCategory = 'circlet' | 'ring' | 'amulet' | 'weapon' | 'armor' | 'gloves' | 'belt' | 'boots';

export function getDiaGambleCost(category: DiaGambleCategory, clvl: number): number {
  const lv = Math.max(1, clvl);
  if (category === 'amulet') return 3200 + lv * 120;
  if (category === 'ring') return 2600 + lv * 100;
  if (category === 'circlet') return 2800 + lv * 140;
  return 1500 + lv * 85;
}

/**
 * Authentic D2R Gambling Base Upgrade Probabilities (Normal -> Exceptional / Elite):
 * - Elite chance (%):       `max(0, 1 + floor((ilvl - eliteBase.qlvl) * 0.33))` (if `ilvl >= eliteBase.qlvl`)
 * - Exceptional chance (%): `max(0, 1 + floor((ilvl - excepBase.qlvl) * 0.90))` (if `ilvl >= excepBase.qlvl`)
 */
export function rollD2GambleBaseUpgrade(
  normalBase: (typeof DIA_D2_BASES)[number],
  ilvl: number,
  rng = Math.random,
): (typeof DIA_D2_BASES)[number] {
  if (normalBase.subtype === 'ring' || normalBase.subtype === 'amulet' || normalBase.tier !== 'normal') {
    return normalBase;
  }
  const eliteBase =
    DIA_D2_BASES.find((b) => b.subtype === normalBase.subtype && b.tier === 'elite') ||
    DIA_D2_BASES.find((b) => b.slot === normalBase.slot && b.tier === 'elite');
  const excepBase =
    DIA_D2_BASES.find((b) => b.subtype === normalBase.subtype && b.tier === 'exceptional') ||
    DIA_D2_BASES.find((b) => b.slot === normalBase.slot && b.tier === 'exceptional');

  if (eliteBase && ilvl >= eliteBase.qlvl) {
    const elitePct = Math.max(0, 1 + Math.floor((ilvl - eliteBase.qlvl) * 0.33));
    if (rng() * 100 < elitePct) return eliteBase;
  }
  if (excepBase && ilvl >= excepBase.qlvl) {
    const excepPct = Math.max(0, 1 + Math.floor((ilvl - excepBase.qlvl) * 0.9));
    if (rng() * 100 < excepPct) return excepBase;
  }
  return normalBase;
}

/**
 * Authentic Diablo II Gambling:
 * - `ilvl = clvl - 5` to `clvl + 4`
 * - Starts from Normal base and rolls authentic Exceptional/Elite upgrade formula
 * - NEVER spawns Ethereal items (`allowEthereal: false`)
 */
export function gambleDiaItem(
  category: DiaGambleCategory,
): { ok: boolean; item?: DiaEquipItem; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if (p.inventory.length >= DIA_BAG_CAPACITY) {
    return { ok: false, msgKo: '가방이 가득 찼습니다 (40/40).', msgEn: 'Inventory bag is full (40/40).' };
  }
  const cost = getDiaGambleCost(category, p.level);
  if (!spendDiaGold(cost)) {
    return {
      ok: false,
      msgKo: `도박 골드가 부족합니다 (${cost.toLocaleString()} G 필요).`,
      msgEn: `Not enough gold for gambling (${cost.toLocaleString()} G needed).`,
    };
  }
  const rolledIlvl = Math.max(1, Math.min(99, p.level - 5 + Math.floor(Math.random() * 10)));
  const normalCandidates = DIA_D2_BASES.filter((b) => {
    if (b.category !== 'equip' || b.isClassSpecific) return false;
    if (category === 'circlet') return b.subtype === 'circlet' && b.tier === 'normal';
    if (category === 'ring') return b.subtype === 'ring';
    if (category === 'amulet') return b.subtype === 'amulet';
    if (category === 'weapon') return b.slot === 'weapon' && b.tier === 'normal';
    return b.slot === category && b.tier === 'normal';
  });
  const pickedNormal =
    normalCandidates[Math.floor(Math.random() * normalCandidates.length)] || DIA_D2_BASES[0];
  const base = rollD2GambleBaseUpgrade(pickedNormal, rolledIlvl);
  const r = Math.random();
  const quality: 'unique' | 'set' | 'rare' | 'magic' =
    r < 0.02 ? 'unique' : r < 0.055 ? 'set' : r < 0.22 ? 'rare' : 'magic';
  const item = buildDiaD2EquipInstance(base, rolledIlvl, quality, { allowEthereal: false });
  p.inventory.push(item);

  const rarKo =
    item.rarity === 'unique' ? '유니크' : item.rarity === 'set' ? '세트' : item.rarity === 'rare' ? '레어' : '매직';
  const msgKo = `[기드의 도박] -${cost.toLocaleString()} G → (${rarKo}) ${item.nameKo} 획득!`;
  const msgEn = `[Gheed Gamble] -${cost.toLocaleString()} G -> Obtained (${item.rarity}) ${item.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, item, msgKo, msgEn };
}

/* --- Act Quests, Larzuk Socket, Charsi Imbue, Terror Zones & Endgame --- */

export function claimDiaQuestReward(questId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const q = DIA_ACT_QUESTS.find((x) => x.id === questId);
  if (!q) return { ok: false, msgKo: '알 수 없는 퀘스트입니다.', msgEn: 'Unknown quest.' };
  const p = runtimeState.profile;
  const maxAllowed = Math.min(3, 1 + Math.max(0, p.reincarnation || 0));
  const map = (p.questsCompleted = p.questsCompleted || {});
  const curClears = Math.max(0, Math.floor(map[q.id] || 0));
  if (curClears >= maxAllowed) {
    return {
      ok: false,
      msgKo:
        curClears >= 3
          ? '노말·악몽·지옥 모든 난이도 보상을 이미 수령했습니다.'
          : `현재 난이도(환생 ${p.reincarnation || 0}) 보상은 수령 완료입니다. 다음 난이도 해금 시 추가 수령 가능합니다.`,
      msgEn:
        curClears >= 3
          ? 'All 3 difficulty rewards already claimed.'
          : 'Reward already claimed for your current difficulty.',
    };
  }
  if (p.level < q.reqLevel) {
    return {
      ok: false,
      msgKo: `필요 레벨 Lv.${q.reqLevel} (현재 Lv.${p.level})`,
      msgEn: `Requires Lv.${q.reqLevel} (current Lv.${p.level}).`,
    };
  }
  map[q.id] = curClears + 1;
  reconcileDiaSkillPoints(p);
  reconcileDiaStatPoints(p);
  const msgKo = `[퀘스트 완료] ${q.nameKo} (${q.npcKo}): ${q.rewardKo} 영구 획득!`;
  const msgEn = `[Quest Complete] ${q.nameEn} (${q.npcEn}): Permanently gained ${q.rewardEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function useLarzukSocketQuest(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if ((p.larzukSocketsRemaining ?? 1) <= 0) {
    return {
      ok: false,
      msgKo: '남은 라주크 소켓 뚫기 횟수가 없습니다. (다음 난이도 환생 시 1회 추가)',
      msgEn: 'No Larzuk Socket Quest charges remaining (gain +1 per difficulty tier).',
    };
  }
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  const base = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  if (!base || base.maxSockets <= 0 || (item.maxSockets || 0) > 0) {
    return {
      ok: false,
      msgKo: '소켓을 뚫을 수 없는 부위이거나 이미 소켓이 있습니다.',
      msgEn: 'This item cannot receive sockets or already has sockets.',
    };
  }
  // Authentic Larzuk rules: Normal/Superior gets max sockets for ilvl; Magic gets 1 or 2; Rare/Set/Unique gets 1!
  const isNormalLike = item.rarity === 'low' || item.rarity === 'normal' || item.rarity === 'superior';
  const addedSockets = isNormalLike
    ? Math.max(1, getMaxSocketsForBaseAtIlvl(base, item.ilvl || p.level))
    : item.rarity === 'magic'
      ? Math.min(base.maxSockets, Math.random() < 0.5 ? 2 : 1)
      : 1;

  p.larzukSocketsRemaining = Math.max(0, (p.larzukSocketsRemaining ?? 1) - 1);
  p.inventory[idx] = recomputeSocketedItem({
    ...item,
    rarity: isNormalLike ? 'socketed' : item.rarity,
    maxSockets: addedSockets,
    socketed: [],
  });
  const msgKo = `[라주크 소켓 퀘스트] ${item.nameKo}에 ${addedSockets}홈 생성 완료!`;
  const msgEn = `[Larzuk Quest] Added ${addedSockets} socket(s) to ${item.nameEn}!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function useCharsiImbueQuest(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  if ((p.charsiImbueRemaining ?? 1) <= 0) {
    return {
      ok: false,
      msgKo: '남은 찰시 마법부여 횟수가 없습니다.',
      msgEn: 'No Charsi Imbue charges remaining.',
    };
  }
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  const base = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  const isNormal = item.rarity === 'low' || item.rarity === 'normal' || item.rarity === 'superior';
  if (!base || base.category !== 'equip' || !isNormal) {
    return {
      ok: false,
      msgKo: '찰시 마법부여는 일반(흰색/고급) 장비에만 사용할 수 있습니다.',
      msgEn: 'Charsi Imbue only works on Normal/White equipment.',
    };
  }
  p.charsiImbueRemaining = Math.max(0, (p.charsiImbueRemaining ?? 1) - 1);
  // Authentic D2 Imbue formula: imbue ilvl = clvl + 4
  const imbued = buildDiaD2EquipInstance(base, Math.min(99, p.level + 4), 'rare', {
    forceEthereal: item.ethereal,
  });
  p.inventory[idx] = imbued;
  const msgKo = `[찰시 마법부여] 고품격 레어 아이템 [${imbued.nameKo}] 탄생!`;
  const msgEn = `[Charsi Imbue] Forged Rare [${imbued.nameEn}]!`;
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { ok: true, msgKo, msgEn };
}

export function toggleDiaTerrorZone(): { enabled: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  p.terrorZoneEnabled = !p.terrorZoneEnabled;
  const tz = getCurrentTerrorZone();
  const msgKo = p.terrorZoneEnabled
    ? `[공포의 영역 활성화] ${tz.nameKo} (MF +${tz.bonusMf}%, 파괴참/TC87 해금)`
    : '[공포의 영역 해제] 일반 사냥터 모드로 복귀합니다.';
  const msgEn = p.terrorZoneEnabled
    ? `[Terror Zone Active] ${tz.nameEn} (+${tz.bonusMf}% MF, Sunder/TC87 Unlocked)`
    : '[Terror Zone Disabled] Returned to standard zones.';
  notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
  return { enabled: Boolean(p.terrorZoneEnabled), msgKo, msgEn };
}

export function triggerDiaEndgameEncounter(
  encounterId: 'cow_level' | 'diablo_clone' | 'uber_tristram',
): { ok: boolean; msgKo: string; msgEn: string } {
  const def = DIA_ENDGAME_ENCOUNTERS.find((e) => e.id === encounterId);
  if (!def) return { ok: false, msgKo: '알 수 없는 도전입니다.', msgEn: 'Unknown encounter.' };
  const p = runtimeState.profile;
  if (p.level < def.reqLevel) {
    return {
      ok: false,
      msgKo: `필요 레벨 Lv.${def.reqLevel} (현재 Lv.${p.level})`,
      msgEn: `Requires Lv.${def.reqLevel} (current Lv.${p.level}).`,
    };
  }
  if (def.rewardUniqueId && p.inventory.length >= DIA_BAG_CAPACITY) {
    return { ok: false, msgKo: '보상을 수령할 가방 공간이 없습니다.', msgEn: 'Inventory full.' };
  }
  if (!spendDiaGold(def.goldCost)) {
    return {
      ok: false,
      msgKo: `포탈 개방 골드가 부족합니다 (${def.goldCost.toLocaleString()} G 필요).`,
      msgEn: `Requires ${def.goldCost.toLocaleString()} G to open portal.`,
    };
  }

  if (def.id === 'cow_level') {
    const runePool = ['r18', 'r19', 'r20', 'r21', 'r22', 'r24', 'r25', 'r27'];
    const gainedKo: string[] = [];
    for (let i = 0; i < 3; i++) {
      const rid = runePool[Math.floor(Math.random() * runePool.length)];
      p.runes[rid] = (p.runes[rid] || 0) + 1;
      const rdef = DIA_D2_RUNE_MAP[rid];
      if (rdef) gainedKo.push(rdef.nameKo);
    }
    const base = DIA_D2_BASE_MAP.archon_plate || DIA_D2_BASES[0];
    if (p.inventory.length < DIA_BAG_CAPACITY) {
      const mat = buildDiaD2EquipInstance(base, Math.max(85, p.level), 'superior', {
        forceSockets: 3,
      });
      p.inventory.push(mat);
    }
    const msgKo = `[비밀의 젖소 방 소탕] ${gainedKo.join(', ')} 룬 + 3홈 재료 획득!`;
    const msgEn = `[Cow Level Cleared] Gained 3 Runes + 3os Runeword Base!`;
    notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
    return { ok: true, msgKo, msgEn };
  }

  if (def.rewardUniqueId) {
    const uDef = DIA_D2_UNIQUES.find((u) => u.id === def.rewardUniqueId);
    const base = uDef ? DIA_D2_BASE_MAP[uDef.baseId] : undefined;
    if (uDef && base) {
      const reward = buildDiaD2EquipInstance(base, 90, 'unique', { specificUnique: uDef });
      p.inventory.push(reward);
      const msgKo = `[${def.nameKo} 토벌 성공] 유니크 참 [${reward.nameKo}] 가방에 지급 완료!`;
      const msgEn = `[${def.nameEn} Vanquished] Claimed Unique Charm [${reward.nameEn}]!`;
      notify(runtimeState.lang === 'ko' ? msgKo : msgEn);
      return { ok: true, msgKo, msgEn };
    }
  }

  return { ok: false, msgKo: '보상 생성 실패', msgEn: 'Failed to grant reward.' };
}
