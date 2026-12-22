import {
  DIA_CLASS_MAP,
  findSkillInClass,
  type DiaClassId,
  type DiaSkillDef,
} from './diaSkillsData';
import {
  DIA_D2_BASES,
  DIA_D2_BASE_MAP,
  createStarterEquipmentAndBag,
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
  getSocketStatsForTargetSlot,
  recomputeSocketedItem,
} from './diaD2UniquesSetsRunewords';
import {
  buildDiaD2EquipInstance,
  rollD2MonsterDrops,
  wrapEquipToDropPayload,
  type DiaDropPayload,
} from './diaDropEngine';

export const DIA_STORAGE_KEY = 'dia_rpg_profile_v1';
export const DIA_BAG_CAPACITY = 40;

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

export interface DiaRpgProfile {
  version: 1;
  nickname: string;
  classId: DiaClassId | null;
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
  // Authentic Diablo II Expansion Stashes & Belt
  runes: Record<string, number>;
  gems: Record<string, number>;
  potions: Record<string, number>;
  belt: [string, string, string, string];
  playersCount: number; // /players 1 .. 8
  potionBuffs: DiaPotionBuffState;
  dropStats: DiaDropLifetimeStats;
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
  cbPct: number;
  dsPct: number;
  drPct: number;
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

export function getDiaSkillPointBudget(level: number): number {
  return Math.max(1, Math.floor(Number(level) || 1));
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
  const budget = getDiaSkillPointBudget(p.level);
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
  const statBudget = Math.max(0, (lv - 1) * 5);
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
  };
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
          .filter(Boolean) as DiaEquipItem[]).slice(0, DIA_BAG_CAPACITY)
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
    };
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
  for (const bagItem of profile.inventory) {
    if (bagItem.itemCategory !== 'charm') continue;
    if (lv < bagItem.reqLevel) continue;
    if (bagItem.uniqueId) {
      if (activeUniqueCharmIds.has(bagItem.uniqueId)) continue;
      activeUniqueCharmIds.add(bagItem.uniqueId);
    }
    totalGearStats = mergeDiaStats(totalGearStats, bagItem.stats);
    activeCharmsCount += 1;
  }

  const st = totalGearStats as DiaEquipItem['stats'];
  const allSkills = st.allSkills || 0;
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
  const edPct = st.edPct || 0;
  const edefPct = st.edefPct || 0;

  // Base resistances start with Reincarnation (Normal/Nightmare/Hell/Inferno) penalty + gear/charm/set resists
  let fireRes = diff.resPenalty + (st.allRes || 0) + (st.fireRes || 0);
  let coldRes = diff.resPenalty + (st.allRes || 0) + (st.coldRes || 0);
  let lightRes = diff.resPenalty + (st.allRes || 0) + (st.lightRes || 0);
  let poisonRes = diff.resPenalty + (st.allRes || 0) + (st.poisonRes || 0);

  // 4. Max Resistance Caps (base 75%, boosted by runes/uniques & potions up to Diablo II 95% hard cap)
  let maxFireCap = Math.min(95, 75 + ((st as any).maxFireRes || 0));
  let maxColdCap = Math.min(95, 75 + ((st as any).maxColdRes || 0));
  let maxLightCap = Math.min(95, 75 + ((st as any).maxLightRes || 0));
  let maxPoisonCap = Math.min(95, 75 + ((st as any).maxPoisonRes || 0));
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
      skillDefPct += (b.defPct || 0) * rank;
      skillCritPct += (b.critPct || 0) * rank;
      skillBlockPct += (b.blockPct || 0) * rank;
      skillArPct += (b.arPct || 0) * rank;
      const allR = (b.allRes || 0) * rank;
      fireRes += allR + (b.fireRes || 0) * rank;
      coldRes += allR + (b.coldRes || 0) * rank;
      lightRes += allR + (b.lightRes || 0) * rank;
      poisonRes += allR + (b.poisonRes || 0) * rank;
    }
  }

  const str = cls.baseStats.str + profile.investedStats.str + gearStr;
  const dex = cls.baseStats.dex + profile.investedStats.dex + gearDex;
  const vit = cls.baseStats.vit + profile.investedStats.vit + gearVit;
  const ene = cls.baseStats.ene + profile.investedStats.ene + gearEne;

  // Authentic D2R: Vitality / Energy do NOT grant free elemental resistances
  const statVitResBonus = 0;
  const statEneResBonus = 0;

  const baseMelee = 12 + str * 1.15 + gearAtk + (lv - 1) * 2;
  const meleeAtk = Math.round(baseMelee * (1 + (skillAtkPct + edPct * 0.45) / 100));

  const baseRanged = 10 + dex * 1.1 + gearRangedAtk + Math.round(gearAtk * 0.45) + (lv - 1) * 1.8;
  const rangedAtk = Math.round(baseRanged * (1 + (skillAtkPct + edPct * 0.45) / 100));

  const spellPowerPct = Math.round(ene * 1.25 + gearSpellPct + skillSpellPct + (st.fcrPct || 0) * 0.35);

  // Authentic D2R Attack Rating & Defense base formulas
  const baseAr = Math.max(15, dex * 5 - 35 + gearAr);
  const attackRating = Math.round(baseAr * (1 + skillArPct / 100));

  const baseDef = Math.floor(dex / 4) + gearDef;
  const defense = Math.round(baseDef * (1 + (skillDefPct + edefPct * 0.35) / 100));

  // Exact D2R Chance to Block formula: floor((TotalBlocking * (Dex - 15)) / (clvl * 2)), capped at 75%
  const hasOffhand = Boolean(profile.equipment.offhand);
  const rawBlock =
    hasOffhand && gearBlock + skillBlockPct > 0
      ? Math.floor(((gearBlock + skillBlockPct) * Math.max(0, dex - 15)) / Math.max(1, lv * 2))
      : 0;
  const blockChance = Math.min(75, Math.max(0, rawBlock));

  // Exact D2R Level-Up HP & Mana formulas (without arbitrary *4 / *3 inflation)
  const maxHp = Math.max(
    40,
    Math.round(
      cls.baseHp + (vit - cls.baseStats.vit) * cls.hpPerVit + (lv - 1) * cls.hpPerLevel + gearHp + skillHpFlat,
    ),
  );
  const stamina = Math.round(cls.baseStamina + (vit - cls.baseStats.vit) * cls.staminaPerVit + (lv - 1) * 1);
  const maxMp = Math.max(
    10,
    Math.round(
      cls.baseMp + (ene - cls.baseStats.ene) * cls.mpPerEne + (lv - 1) * cls.mpPerLevel + gearMp + skillMpFlat,
    ),
  );

  const dsBonus = (st.dsPct || 0) * 0.45;
  const critChance = Math.min(85, Math.round((5 + dex * 0.12 + gearCrit + skillCritPct + dsBonus) * 10) / 10);

  const clampRes = (v: number, cap = 75) => Math.max(-100, Math.min(cap, Math.round(v)));

  // Live combat bridge deltas (applied cleanly to BrowserQuestEngine in /dia)
  const offensivePeak =
    Math.max(meleeAtk, rangedAtk) +
    Math.round(spellPowerPct * 0.38) +
    Math.round((st.iasPct || 0) * 0.35 + (st.cbPct || 0) * 0.5);
  const engineAtkBonus = Math.max(0, Math.round((offensivePeak - 30) * 0.55));
  const engineHpBonus = Math.max(0, Math.round((maxHp - 55) * 0.85));
  const engineMpBonus = Math.max(0, Math.round((maxMp - 20) * 0.9));
  const engineDefBonus = Math.max(0, Math.round(defense * 0.45 + (st.drPct || 0) * 2));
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
    magicFind: Math.max(0, Math.round(st.mfPct || 0)),
    goldFind: Math.max(0, Math.round(st.gfPct || 0)),
    iasPct: Math.max(0, Math.round(st.iasPct || 0)),
    fcrPct: Math.max(0, Math.round(st.fcrPct || 0)),
    frwPct: Math.max(0, Math.round(st.frwPct || 0)),
    fhrPct: Math.max(0, Math.round(st.fhrPct || 0)),
    lifeStealPct: Math.max(0, Math.round(st.lifeStealPct || 0)),
    manaStealPct: Math.max(0, Math.round(st.manaStealPct || 0)),
    cbPct: Math.max(0, Math.round(st.cbPct || 0)),
    dsPct: Math.max(0, Math.round(st.dsPct || 0)),
    drPct: Math.min(50, Math.max(0, Math.round(st.drPct || 0))),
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
      ? `/players ${clamped} 적용 — 몬스터 NoDrop 확률이 디아블로 2 공식대로 감소합니다.`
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

export function completeEp4Setup(nickname: string, classId: DiaClassId): void {
  const cleanName = nickname.trim().slice(0, 16) || (runtimeState.lang === 'ko' ? '카단' : 'Kadan');
  const p = runtimeState.profile;
  p.nickname = cleanName;
  if (p.classId && p.classId !== classId) {
    p.skills = {};
    p.skillBar = [null, null, null, null];
  }
  p.classId = classId;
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
  const weights: Record<keyof DiaCoreStats, number> =
    cid === 'sorceress' || cid === 'necromancer' || cid === 'warlock'
      ? { vit: 0.55, ene: 0.3, str: 0.15, dex: 0 }
      : cid === 'amazon' || cid === 'assassin'
        ? { vit: 0.45, dex: 0.35, str: 0.2, ene: 0 }
        : { vit: 0.5, str: 0.35, dex: 0.15, ene: 0 };

  let rem = total;
  const addVit = Math.min(rem, Math.max(1, Math.round(total * weights.vit)));
  rem -= addVit;
  const addMain = Math.min(rem, Math.round(total * (weights.ene || weights.dex || weights.str)));
  rem -= addMain;
  const addStr = weights.ene > 0 || weights.dex > 0 ? rem : 0;
  const leftover = weights.ene > 0 || weights.dex > 0 ? 0 : rem;

  p.investedStats.vit += addVit + leftover;
  if (weights.ene > 0) {
    p.investedStats.ene += addMain;
    p.investedStats.str += addStr;
  } else if (weights.dex > 0 && (cid === 'amazon' || cid === 'assassin')) {
    p.investedStats.dex += addMain;
    p.investedStats.str += addStr;
  } else {
    p.investedStats.str += addMain;
    p.investedStats.dex += addStr;
  }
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

  const prev = p.equipment[targetSlot];
  p.inventory.splice(idx, 1);
  if (prev) {
    p.inventory.push(prev);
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

export function collectDiaDropPayload(payload: DiaDropPayload, silent = false): boolean {
  const p = runtimeState.profile;
  p.dropStats.totalDrops = (p.dropStats.totalDrops || 0) + 1;

  if (payload.kind === 'rune' && payload.runeId) {
    p.runes[payload.runeId] = (p.runes[payload.runeId] || 0) + 1;
    p.dropStats.runesFound = (p.dropStats.runesFound || 0) + 1;
    if (!silent) {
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
    if (payload.item.rarity === 'unique') {
      p.dropStats.uniquesFound = (p.dropStats.uniquesFound || 0) + 1;
    } else if (payload.item.rarity === 'set') {
      p.dropStats.setsFound = (p.dropStats.setsFound || 0) + 1;
    }
    if (!silent) {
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
 * Authentic D2 Horadric Cube Normal Base Socketing Recipe:
 * `Normal (Non-Superior, 0-Socket) Weapon/Armor/Helm/Shield + 1 Tal (r07) + 1 Amn (r11) + 1 Any Perfect Gem`
 * Rolls uniform `1..6`, clamped to `base.maxSockets`!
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
  if (!base || base.maxSockets <= 0 || (item.maxSockets || 0) > 0) {
    return {
      ok: false,
      msgKo: '이 베이스 아이템은 소켓을 뚫을 수 없거나 이미 소켓이 있습니다.',
      msgEn: 'This base type cannot hold sockets or is already socketed.',
    };
  }
  const perfGem = DIA_D2_GEMS.find((g) => g.grade === 5 && (p.gems[g.id] || 0) >= 1);
  if ((p.runes.r07 || 0) < 1 || (p.runes.r11 || 0) < 1 || !perfGem) {
    return {
      ok: false,
      msgKo: '탈 룬(#7) 1개 + 앰 룬(#11) 1개 + 최상급 보석 1개가 필요합니다.',
      msgEn: 'Requires 1 Tal Rune (#7) + 1 Amn Rune (#11) + 1 Perfect Gem.',
    };
  }

  p.runes.r07 -= 1;
  p.runes.r11 -= 1;
  p.gems[perfGem.id] -= 1;

  const roll1to6 = 1 + Math.floor(Math.random() * 6);
  const finalSockets = Math.min(base.maxSockets, roll1to6);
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

  const msgKo = `[호라드림의 함] 1~6 주사위(${roll1to6}) → ${socketedItem.nameKo} 소켓 생성 완료!`;
  const msgEn = `[Horadric Cube] Rolled ${roll1to6}/6 -> Created ${socketedItem.nameEn}!`;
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
 * Authentic D2 Horadric Cube Tier Upgrade (Normal -> Exceptional, Exceptional -> Elite)
 * for Rare & Unique Weapons/Armor/Helms/Shields.
 */
export function cubeUpgradeEquipTier(bagItemId: string): { ok: boolean; msgKo: string; msgEn: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((x) => x.id === bagItemId);
  if (idx < 0) return { ok: false, msgKo: '가방에서 아이템을 찾을 수 없습니다.', msgEn: 'Item not found in bag.' };
  const item = p.inventory[idx];
  if (item.rarity !== 'rare' && item.rarity !== 'unique') {
    return {
      ok: false,
      msgKo: '등급 업그레이드는 [레어] 또는 [유니크] 장비만 가능합니다.',
      msgEn: 'Tier upgrading only works on Rare or Unique gear.',
    };
  }
  const curBase = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  if (!curBase || curBase.tier === 'elite' || curBase.category !== 'equip') {
    return {
      ok: false,
      msgKo: '이미 엘리트 등급이거나 업그레이드할 수 없는 슬롯입니다.',
      msgEn: 'Already Elite tier or non-upgradeable item.',
    };
  }
  const nextTier = curBase.tier === 'normal' ? 'exceptional' : 'elite';
  const nextBase =
    DIA_D2_BASES.find((b) => b.subtype === curBase.subtype && b.tier === nextTier) ||
    DIA_D2_BASES.find((b) => b.slot === curBase.slot && b.tier === nextTier);
  if (!nextBase) {
    return { ok: false, msgKo: '상위 등급 베이스를 찾을 수 없습니다.', msgEn: 'No higher-tier base available.' };
  }

  const isWeapon = item.slot === 'weapon';
  // Normal->Exceptional: Weapon (Tal r07 + Shael r13 + P.Diamond) / Armor (Ral r08 + Sol r12 + P.Emerald)
  // Exceptional->Elite: Weapon (Lum r17 + Pul r21 + P.Emerald) / Armor (Ko r18 + Lem r20 + P.Diamond)
  const reqRune1 = curBase.tier === 'normal' ? (isWeapon ? 'r07' : 'r08') : isWeapon ? 'r17' : 'r18';
  const reqRune2 = curBase.tier === 'normal' ? (isWeapon ? 'r13' : 'r12') : isWeapon ? 'r21' : 'r20';
  const reqGem =
    curBase.tier === 'normal'
      ? isWeapon
        ? 'gem_diamond_5'
        : 'gem_emerald_5'
      : isWeapon
        ? 'gem_emerald_5'
        : 'gem_diamond_5';

  const r1Def = DIA_D2_RUNE_MAP[reqRune1];
  const r2Def = DIA_D2_RUNE_MAP[reqRune2];
  const gDef = DIA_D2_GEM_MAP[reqGem];
  if ((p.runes[reqRune1] || 0) < 1 || (p.runes[reqRune2] || 0) < 1 || (p.gems[reqGem] || 0) < 1) {
    return {
      ok: false,
      msgKo: `필요 재료: ${r1Def.nameKo} + ${r2Def.nameKo} + ${gDef.nameKo}`,
      msgEn: `Requires: ${r1Def.nameEn} + ${r2Def.nameEn} + ${gDef.nameEn}`,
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
      fixedStats: DiaEquipItem['stats'];
      reqLevel: number;
    }
  > = {
    blood_gloves: {
      runeId: 'r04',
      gemId: 'gem_ruby_5',
      baseId: 'vampirebone_gloves',
      nameKo: '피의 장갑 (크래프트)',
      nameEn: 'Blood Vampirebone Gloves',
      fixedStats: { cbPct: 10, lifeStealPct: 3, hp: 20, iasPct: 20, str: 10 },
      reqLevel: 49,
    },
    caster_amulet: {
      runeId: 'r08',
      gemId: 'gem_amethyst_5',
      baseId: 'amulet',
      nameKo: '시전자의 목걸이 (크래프트)',
      nameEn: 'Caster Craft Amulet',
      fixedStats: { allSkills: 2, fcrPct: 18, mp: 35, ene: 12, allRes: 14 },
      reqLevel: 55,
    },
    blood_ring: {
      runeId: 'r12',
      gemId: 'gem_ruby_5',
      baseId: 'ring',
      nameKo: '피의 반지 (크래프트)',
      nameEn: 'Blood Craft Ring',
      fixedStats: { lifeStealPct: 4, str: 15, hp: 38, allRes: 10, ar: 80 },
      reqLevel: 48,
    },
    hitpower_gloves: {
      runeId: 'r09',
      gemId: 'gem_sapphire_5',
      baseId: 'heavy_bracers',
      nameKo: '타격강화 장갑 (크래프트)',
      nameEn: 'Hit Power Craft Gloves',
      fixedStats: { iasPct: 20, fhrPct: 10, atk: 18, dex: 12, coldRes: 22 },
      reqLevel: 42,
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
  const magicRoll = buildDiaD2EquipInstance(base, Math.max(60, p.level), 'rare');
  const merged = mergeDiaStats(cfg.fixedStats, magicRoll.stats);
  const crafted: DiaEquipItem = {
    ...magicRoll,
    id: `dia-craft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    rarity: 'crafted',
    nameKo: cfg.nameKo,
    nameEn: cfg.nameEn,
    reqLevel: Math.max(cfg.reqLevel, Math.min(82, magicRoll.reqLevel)),
    baseStats: merged,
    stats: merged,
  };
  p.inventory.push(crafted);
  const msgKo = `[호라드림의 함] 주황색 제작 아이템 [${crafted.nameKo}] 연성 완료!`;
  const msgEn = `[Horadric Cube] Crafted orange [${crafted.nameEn}]!`;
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
  const critChance = Math.min(0.45, runtimeState.derived.vit * 0.004);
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

  const hpFlat = (def.hpRestoreFlat || 0) * doubleCrit;
  const mpFlat = (def.mpRestoreFlat || 0) * doubleCrit;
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

export function respecClassAndFullReset(newClassId: DiaClassId): void {
  const p = runtimeState.profile;
  const statRefund =
    p.investedStats.str + p.investedStats.dex + p.investedStats.vit + p.investedStats.ene;
  const skillRefund = Object.values(p.skills).reduce((sum, r) => sum + (r || 0), 0);

  p.classId = newClassId;
  p.ep4SetupCompleted = true;
  p.investedStats = { str: 0, dex: 0, vit: 0, ene: 0 };
  p.skills = {};
  p.skillBar = [null, null, null, null];
  shapeshiftOverride = null;
  preferredShapeshiftForm = null;
  p.unspentStatPoints += statRefund;
  reconcileDiaSkillPoints(p);
  const unequippedCount = unequipUnmetRequirements(p);
  const cls = DIA_CLASS_MAP[newClassId];
  notify(
    runtimeState.lang === 'ko'
      ? `전직 완료: ${cls.nameKo}! 스킬 ${skillRefund}점·스탯 ${statRefund}점 전액 환급 (레벨·골드·장비·룬·보석 100% 보존)${unequippedCount > 0 ? ` · 요구치 미달 장비 ${unequippedCount}개 가방 이동` : ''}`
      : `Class changed to ${cls.nameEn}! Refunded ${skillRefund} skill & ${statRefund} stat pts (all items/runes/gems preserved).`,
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

  if (eligible.length <= count) return eligible;

  const scored = eligible.map((item, idx) => {
    const tierBoost = item.skill.reqLevel >= 12 ? 0.25 : 0;
    const activeBoost = item.currentRank > 0 ? 0.15 : 0.2;
    const synergyBoost = item.synergyTagEn ? 0.35 : 0;
    const jitter = Math.random() + ((options?.seedSalt || 0) * 0.0001 + idx * 0.00001);
    return { item, score: tierBoost + activeBoost + synergyBoost + jitter };
  });
  scored.sort((a, b) => b.score - a.score);

  const picked: DiaSkillChoiceItem[] = [];
  const usedTrees = new Set<string>();
  for (const entry of scored) {
    if (picked.length >= count) break;
    if (!usedTrees.has(entry.item.treeNameEn)) {
      picked.push(entry.item);
      usedTrees.add(entry.item.treeNameEn);
    }
  }
  for (const entry of scored) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.skill.id === entry.item.skill.id)) {
      picked.push(entry.item);
    }
  }

  return picked;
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
    return { skill, newRank: cur };
  }
  p.skills[skillId] = cur + 1;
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
