import {
  DIA_CLASS_MAP,
  findSkillInClass,
  type DiaClassId,
  type DiaSkillDef,
} from './diaSkillsData';
import {
  DIA_D2_BASE_MAP,
  createStarterEquipmentAndBag,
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
  unspentSkillPoints: number;
  unspentStatPoints: number;
  investedStats: DiaCoreStats;
  skills: Record<string, number>;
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

export interface DiaRuntimeUiState {
  profile: DiaRpgProfile;
  derived: DiaDerivedStats;
  buildSummary: DiaBuildSummary;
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

function createDefaultProfile(): DiaRpgProfile {
  const { equipment, inventory } = createStarterEquipmentAndBag();
  return {
    version: 1,
    nickname: '',
    classId: null,
    ep4SetupCompleted: false,
    level: 1,
    unspentSkillPoints: 0,
    unspentStatPoints: 0,
    investedStats: { str: 0, dex: 0, vit: 0, ene: 0 },
    skills: {},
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

    return {
      version: 1,
      nickname: typeof parsed.nickname === 'string' ? parsed.nickname.slice(0, 16) : '',
      classId: parsed.classId && DIA_CLASS_MAP[parsed.classId] ? parsed.classId : null,
      ep4SetupCompleted: Boolean(parsed.ep4SetupCompleted),
      level: Math.max(1, Number(parsed.level) || 1),
      unspentSkillPoints: Math.max(0, Number(parsed.unspentSkillPoints) || 0),
      unspentStatPoints: Math.max(0, Number(parsed.unspentStatPoints) || 0),
      investedStats: {
        str: Math.max(0, Number(parsed.investedStats?.str) || 0),
        dex: Math.max(0, Number(parsed.investedStats?.dex) || 0),
        vit: Math.max(0, Number(parsed.investedStats?.vit) || 0),
        ene: Math.max(0, Number(parsed.investedStats?.ene) || 0),
      },
      skills: parsed.skills && typeof parsed.skills === 'object' ? { ...parsed.skills } : {},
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

export function computeDiaDerivedStats(profile: DiaRpgProfile): DiaDerivedStats {
  const cls = DIA_CLASS_MAP[profile.classId || 'paladin'];
  const lv = Math.max(1, profile.level || 1);
  const now = Date.now();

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

  let fireRes = (st.allRes || 0) + (st.fireRes || 0);
  let coldRes = (st.allRes || 0) + (st.coldRes || 0);
  let lightRes = (st.allRes || 0) + (st.lightRes || 0);
  let poisonRes = (st.allRes || 0) + (st.poisonRes || 0);

  // 4. Active Utility Potion Buffs (Thawing +50 Cold Res, Antidote +50 Poison Res)
  let maxColdCap = 75;
  let maxPoisonCap = 75;
  if ((profile.potionBuffs?.thawingUntil || 0) > now) {
    coldRes += 50;
    maxColdCap = 85;
  }
  if ((profile.potionBuffs?.antidoteUntil || 0) > now) {
    poisonRes += 50;
    maxPoisonCap = 85;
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

  const baseMelee = 12 + str * 1.15 + gearAtk + (lv - 1) * 2;
  const meleeAtk = Math.round(baseMelee * (1 + (skillAtkPct + edPct * 0.45) / 100));

  const baseRanged = 10 + dex * 1.1 + gearRangedAtk + Math.round(gearAtk * 0.45) + (lv - 1) * 1.8;
  const rangedAtk = Math.round(baseRanged * (1 + (skillAtkPct + edPct * 0.45) / 100));

  const spellPowerPct = Math.round(ene * 1.25 + gearSpellPct + skillSpellPct + (st.fcrPct || 0) * 0.35);

  const baseAr = 45 + dex * 5 + gearAr + (lv - 1) * 12;
  const attackRating = Math.round(baseAr * (1 + skillArPct / 100));

  const baseDef = Math.floor(dex * 0.6) + gearDef + (lv - 1) * 3;
  const defense = Math.round(baseDef * (1 + (skillDefPct + edefPct * 0.35) / 100));

  const hasOffhand = Boolean(profile.equipment.offhand);
  const rawBlock = (hasOffhand ? 10 : 0) + gearBlock + Math.floor(dex * 0.22) + skillBlockPct;
  const blockChance = Math.min(75, Math.max(0, Math.round(rawBlock)));

  const maxHp = Math.max(
    40,
    Math.round(
      cls.baseHp + (vit - cls.baseStats.vit) * cls.hpPerVit + (lv - 1) * cls.hpPerLevel * 4 + gearHp + skillHpFlat,
    ),
  );
  const stamina = Math.round(cls.baseStamina + (vit - cls.baseStats.vit) * cls.staminaPerVit + (lv - 1) * 2);
  const maxMp = Math.max(
    15,
    Math.round(
      cls.baseMp + (ene - cls.baseStats.ene) * cls.mpPerEne + (lv - 1) * cls.mpPerLevel * 3 + gearMp + skillMpFlat,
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
    fireRes: clampRes(fireRes, 80),
    coldRes: clampRes(coldRes, maxColdCap),
    lightRes: clampRes(lightRes, 80),
    poisonRes: clampRes(poisonRes, maxPoisonCap),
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

let runtimeState: DiaRuntimeUiState = (() => {
  const profile = loadProfileFromStorage();
  return {
    profile,
    derived: computeDiaDerivedStats(profile),
    buildSummary: computeDiaBuildSummary(profile),
    showEp4Modal: false,
    activeEpisode: 1,
    inElwinVillage: false,
    lang: 'ko',
    started: false,
    liveGold: 0,
    announcement: '',
  };
})();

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

export function syncDiaEngineContext(ctx: {
  episode?: number;
  level?: number;
  inElwinVillage?: boolean;
  lang?: 'ko' | 'en';
  started?: boolean;
  gold?: number;
}): void {
  let changed = false;
  const p = runtimeState.profile;

  if (typeof ctx.level === 'number' && ctx.level > p.level) {
    const gained = ctx.level - p.level;
    p.level = ctx.level;
    p.unspentSkillPoints += gained;
    p.unspentStatPoints += gained * 5;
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

export function completeEp4Setup(nickname: string, classId: DiaClassId): void {
  const cleanName = nickname.trim().slice(0, 16) || (runtimeState.lang === 'ko' ? '카단' : 'Kadan');
  const p = runtimeState.profile;
  const wasFirstSetup = !p.ep4SetupCompleted;
  p.nickname = cleanName;
  if (p.classId && p.classId !== classId) {
    const spent = Object.values(p.skills).reduce((s, r) => s + r, 0);
    p.skills = {};
    p.unspentSkillPoints += spent;
  }
  p.classId = classId;
  p.ep4SetupCompleted = true;
  if (wasFirstSetup && p.unspentSkillPoints < 1 && Object.keys(p.skills).length === 0) {
    p.unspentSkillPoints = Math.max(1, p.level);
  }
  runtimeState.showEp4Modal = false;
  const cls = DIA_CLASS_MAP[classId];
  notify(
    runtimeState.lang === 'ko'
      ? `${cleanName} (${cls.nameKo}) 선택 완료! 시작 스킬 포인트가 지급되었습니다.`
      : `${cleanName} (${cls.nameEn}) selected! Starting skill point granted.`,
  );
}

export function investDiaSkill(skillId: string, amount = 1): boolean {
  const p = runtimeState.profile;
  if (!p.classId) return false;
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
  p.unspentSkillPoints -= maxSpend;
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
    if (derived.str < it.reqStr || derived.dex < it.reqDex || p.level < it.reqLevel) {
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
  p.unspentStatPoints += statRefund;
  p.unspentSkillPoints += skillRefund;
  if (p.unspentSkillPoints < 1) {
    p.unspentSkillPoints = Math.max(1, p.level);
  }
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
      eligible.push({
        skill,
        treeNameKo: tree.nameKo,
        treeNameEn: tree.nameEn,
        currentRank: rank,
        nextRank: rank + 1,
        effectKo: formatDiaSkillEffectSummary(skill, 'ko'),
        effectEn: formatDiaSkillEffectSummary(skill, 'en'),
      });
    }
  }

  if (eligible.length <= count) return eligible;

  const scored = eligible.map((item, idx) => {
    const tierBoost = item.skill.reqLevel >= 12 ? 0.25 : 0;
    const activeBoost = item.currentRank > 0 ? 0.15 : 0.2;
    const jitter = Math.random() + ((options?.seedSalt || 0) * 0.0001 + idx * 0.00001);
    return { item, score: tierBoost + activeBoost + jitter };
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

export function grantAndInvestDiaSkillFromTower(skillId: string): {
  skill: DiaSkillDef | null;
  newRank: number;
} {
  const p = runtimeState.profile;
  const classId: DiaClassId = p.classId || 'paladin';
  if (!p.classId) {
    p.classId = classId;
  }
  const skill = findSkillInClass(classId, skillId);
  if (!skill) return { skill: null, newRank: 0 };
  const cur = p.skills[skillId] || 0;
  if (cur >= skill.maxRank) return { skill, newRank: cur };
  p.skills[skillId] = cur + 1;
  notify(
    runtimeState.lang === 'ko'
      ? `[타워] ${skill.nameKo} Lv.${p.skills[skillId]} 습득!`
      : `[Tower] Learned ${skill.nameEn} Lv.${p.skills[skillId]}!`,
  );
  return { skill, newRank: p.skills[skillId] };
}
