import { ALTAR_UPGRADES, createStarterWeapon, findActiveRuneword, generateEquipment, getRuneDef } from './data/items';
import { getHeroDef } from './data/heroes';
import { AltarStatKey, EquipItem, HeroId, StatKey, TowerSaveData } from './types';

export const TOWER_STORAGE_KEY = 'tower_babel_save_v1';

const DEFAULT_ALTAR_LEVELS: Record<AltarStatKey, number> = {
  vitality: 0,
  might: 0,
  haste: 0,
  precision: 0,
  ferocity: 0,
  fortitude: 0,
  swiftness: 0,
  greed: 0,
  wisdom: 0,
  fortune: 0,
};

export function createShopStock(floorRef: number, hero: HeroId): EquipItem[] {
  const lv = Math.max(1, floorRef);
  return [
    generateEquipment(lv, 'magic', 'weapon', hero),
    generateEquipment(lv, 'magic', 'armor', hero),
    generateEquipment(lv + 1, 'rare', undefined, hero),
    generateEquipment(lv + 1, Math.random() < 0.35 ? 'legendary' : 'rare', undefined, hero),
  ];
}

export function createInitialTowerSave(): TowerSaveData {
  const starterWeapon = createStarterWeapon();
  return {
    version: 1,
    selectedHero: 'warrior',
    unlockedHeroes: ['warrior'],
    highestClearedFloor: 0,
    selectedFloor: 1,
    chaosUnlocked: false,
    chaosLevel: 1,
    gold: 250,
    souls: 15,
    gemDust: 20,
    chaosCoins: 0,
    altarLevels: { ...DEFAULT_ALTAR_LEVELS },
    hearthLevels: {
      warrior: {},
      wizard: {},
      brawler: {},
      hunter: {},
    },
    equipped: {
      weapon: starterWeapon,
    },
    inventory: [],
    runes: {
      ruby: 1,
      sapphire: 1,
      topaz: 0,
      emerald: 0,
      amethyst: 0,
      diamond: 0,
      chaos: 0,
    },
    shopItems: createShopStock(2, 'warrior'),
    shopRefreshCount: 0,
    autoSalvageRarity: 'none',
    settings: {
      bgmVolume: 0.45,
      sfxVolume: 0.65,
      muted: false,
      autoAim: true,
      showDamageNumbers: true,
      screenShake: true,
      quality: 'auto',
    },
    stats: {
      totalRuns: 0,
      totalKills: 0,
      totalBossKills: 0,
      totalLegendaries: 0,
      bestFloor: 0,
    },
  };
}

export function loadTowerSave(): TowerSaveData {
  try {
    const raw = localStorage.getItem(TOWER_STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialTowerSave();
      saveTowerData(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<TowerSaveData>;
    const base = createInitialTowerSave();
    return {
      ...base,
      ...parsed,
      altarLevels: { ...base.altarLevels, ...(parsed.altarLevels || {}) },
      hearthLevels: {
        warrior: { ...(parsed.hearthLevels?.warrior || {}) },
        wizard: { ...(parsed.hearthLevels?.wizard || {}) },
        brawler: { ...(parsed.hearthLevels?.brawler || {}) },
        hunter: { ...(parsed.hearthLevels?.hunter || {}) },
      },
      runes: { ...base.runes, ...(parsed.runes || {}) },
      settings: { ...base.settings, ...(parsed.settings || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      equipped: parsed.equipped || base.equipped,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      shopItems: Array.isArray(parsed.shopItems) && parsed.shopItems.length > 0 ? parsed.shopItems : base.shopItems,
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0 ? parsed.unlockedHeroes : ['warrior'],
    };
  } catch {
    return createInitialTowerSave();
  }
}

export function saveTowerData(data: TowerSaveData): void {
  try {
    localStorage.setItem(TOWER_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ComputedHeroStats {
  maxHp: number;
  maxMp: number;
  attackPower: number;
  attackSpeedPct: number;
  critChance: number;
  critDamage: number;
  moveSpeed: number;
  armor: number;
  hpRegen: number;
  mpRegen: number;
  goldGain: number;
  expGain: number;
  magicFind: number;
  pickupRange: number;
  cooldownReduction: number;
  lifesteal: number;
  str: number;
  dex: number;
  int: number;
  vit: number;
  combatPower: number;
  skillDamageBonus: number;
  extraPierce: number;
  activeRunewords: string[];
  legendaryEffects: Set<string>;
}

export function computeHeroStats(save: TowerSaveData, passives: Record<string, number> = {}): ComputedHeroStats {
  const hero = getHeroDef(save.selectedHero);
  const acc: Record<StatKey, number> = {
    maxHp: hero.baseStats.maxHp,
    maxMp: hero.baseStats.maxMp,
    attackPower: hero.baseStats.attackPower,
    attackSpeed: (hero.baseStats.attackSpeed - 1) * 100,
    critChance: hero.baseStats.critChance,
    critDamage: hero.baseStats.critDamage,
    moveSpeed: 0, // percent bonus
    armor: hero.baseStats.armor,
    hpRegen: hero.baseStats.hpRegen,
    mpRegen: hero.baseStats.mpRegen,
    goldGain: 0,
    expGain: 0,
    magicFind: 0,
    pickupRange: 0,
    cooldownReduction: 0,
    lifesteal: 0,
    str: hero.baseStats.str,
    dex: hero.baseStats.dex,
    int: hero.baseStats.int,
    vit: hero.baseStats.vit,
  };

  // 1. Altar upgrades
  for (const upg of ALTAR_UPGRADES) {
    const lv = save.altarLevels[upg.id] || 0;
    if (lv > 0) {
      acc[upg.stat] += upg.perLevel * lv;
    }
  }

  // 2. Soul Hearth upgrades
  const heroHearth = save.hearthLevels[save.selectedHero] || {};
  for (const node of hero.hearthNodes) {
    const lv = heroHearth[node.id] || 0;
    if (lv > 0) {
      acc[node.stat] += node.valuePerLevel * lv;
    }
  }

  // 3. Equipment + Enhancement + Socketed Runes + 2-Rune Runeword Sets (RuneSetList_v1.4)
  const legendaryEffects = new Set<string>();
  const activeRunewords: string[] = [];
  let skillDamageBonus = 0;
  let extraPierce = 0;
  let rwAttackPowerPct = 0;
  let rwMaxHpPct = 0;
  let rwArmorPct = 0;

  const equippedList = Object.values(save.equipped).filter(Boolean) as EquipItem[];
  for (const item of equippedList) {
    const enhLv = item.enhanceLevel || 0;
    const enhMult = Math.pow(1.14, enhLv);
    const affixEnhMult = 1 + enhLv * 0.06;
    acc[item.baseStat.stat] += item.baseStat.isPercent
      ? item.baseStat.value * (1 + enhLv * 0.05)
      : item.baseStat.value * enhMult;
    for (const af of item.affixes) {
      acc[af.stat] += af.isPercent ? af.value : af.value * affixEnhMult;
    }
    for (const runeId of item.socketedRunes || []) {
      const r = getRuneDef(runeId);
      acc[r.stat] += r.value;
    }
    const rw = findActiveRuneword(item.socketedRunes || []);
    if (rw) {
      activeRunewords.push(rw.id);
      if (rw.bonuses.skillDamagePct) skillDamageBonus += rw.bonuses.skillDamagePct;
      if (rw.bonuses.extraPierce) extraPierce += rw.bonuses.extraPierce;
      if (rw.bonuses.cooldownReduction) acc.cooldownReduction += rw.bonuses.cooldownReduction;
      if (rw.bonuses.attackSpeed) acc.attackSpeed += rw.bonuses.attackSpeed;
      if (rw.bonuses.critDamage) acc.critDamage += rw.bonuses.critDamage;
      if (rw.bonuses.lifesteal) acc.lifesteal += rw.bonuses.lifesteal;
      if (rw.bonuses.maxHpPct) rwMaxHpPct += rw.bonuses.maxHpPct;
      if (rw.bonuses.armorPct) rwArmorPct += rw.bonuses.armorPct;
      if (rw.bonuses.critChance) acc.critChance += rw.bonuses.critChance;
      if (rw.bonuses.attackPowerPct) rwAttackPowerPct += rw.bonuses.attackPowerPct;
      if (rw.bonuses.moveSpeed) acc.moveSpeed += rw.bonuses.moveSpeed;
    }
    if (item.legendaryPower) {
      legendaryEffects.add(item.legendaryPower.effectKey);
    }
  }

  // 4. In-run passive skills (handled dynamically in BattleEngine, or passed in)
  void passives;

  // Apply Main Stat, Vitality, Altar %-amplification & Runeword multipliers
  const mainStatVal = acc[hero.mainStat];
  const vitBonusHp = (acc.vit - hero.baseStats.vit) * 8;
  const altarHpMult = 1 + (save.altarLevels.vitality || 0) * 0.04 + rwMaxHpPct / 100;
  const altarAtkMult = 1 + (save.altarLevels.might || 0) * 0.04 + rwAttackPowerPct / 100;
  const maxHp = Math.round((acc.maxHp + vitBonusHp) * altarHpMult);
  const maxMp = Math.round(acc.maxMp + (acc.int - hero.baseStats.int) * 3);
  const attackPower = Math.round(acc.attackPower * (1 + mainStatVal * 0.012) * altarAtkMult);
  const moveSpeed = Math.round(hero.baseStats.moveSpeed * (1 + acc.moveSpeed / 100));
  const critChance = Math.min(90, Number(acc.critChance.toFixed(1)));
  const critDamage = Math.round(acc.critDamage);
  const cooldownReduction = Math.min(60, Number(acc.cooldownReduction.toFixed(1)));
  const armor = Math.round(acc.armor * (1 + rwArmorPct / 100));

  const combatPower = Math.round(
    attackPower *
      (1 + acc.attackSpeed / 100) *
      (1 + skillDamageBonus / 140) *
      (1 + (critChance / 100) * ((critDamage - 100) / 100)) *
      3.2 +
      maxHp * 0.35 +
      armor * 2.5 +
      legendaryEffects.size * 180 +
      activeRunewords.length * 320,
  );

  return {
    maxHp,
    maxMp,
    attackPower,
    attackSpeedPct: Math.round(acc.attackSpeed),
    critChance,
    critDamage,
    moveSpeed,
    armor,
    hpRegen: Number(acc.hpRegen.toFixed(1)),
    mpRegen: Number(acc.mpRegen.toFixed(1)),
    goldGain: Math.round(acc.goldGain),
    expGain: Math.round(acc.expGain),
    magicFind: Math.round(acc.magicFind),
    pickupRange: Math.round(92 * (1 + acc.pickupRange / 100)),
    cooldownReduction,
    lifesteal: Number(acc.lifesteal.toFixed(1)),
    str: Math.round(acc.str),
    dex: Math.round(acc.dex),
    int: Math.round(acc.int),
    vit: Math.round(acc.vit),
    combatPower,
    skillDamageBonus,
    extraPierce,
    activeRunewords,
    legendaryEffects,
  };
}
