import { ALTAR_UPGRADES, RUNEWORD_SETS, findActiveRuneword, getAltarUpgradeCost } from './data/items';
import { computeHeroStats } from './storage';
import { AltarStatKey, EquipItem, EquipSlot, ItemRarity, RuneId, TowerSaveData } from './types';

export interface AutoUpgradeReport {
  equippedCount: number;
  salvagedCount: number;
  goldFromSalvage: number;
  dustFromSalvage: number;
  enhancedCount: number;
  runesSocketed: number;
  runewordsActivated: string[];
  altarUpgrades: number;
  powerBefore: number;
  powerAfter: number;
}

const RARITY_MULT_SCORE: Record<ItemRarity, number> = {
  common: 1.0,
  magic: 1.28,
  rare: 1.65,
  legendary: 2.25,
};

const SLOT_PRIORITY: EquipSlot[] = ['weapon', 'armor', 'helmet', 'offhand', 'ring', 'amulet', 'gloves', 'boots'];

const SINGLE_RUNE_PRIORITY: RuneId[] = ['chaos', 'ruby', 'topaz', 'sapphire', 'emerald', 'diamond', 'amethyst'];

const ALTAR_PRIORITY: AltarStatKey[] = [
  'might',
  'vitality',
  'haste',
  'precision',
  'ferocity',
  'fortitude',
  'wisdom',
  'greed',
  'fortune',
  'swiftness',
];

export function scoreEquipment(item: EquipItem): number {
  const baseLv = Math.pow(1.135, Math.max(0, item.level - 1));
  const enh = Math.pow(1.14, item.enhanceLevel || 0);
  const rwBonus = findActiveRuneword(item.socketedRunes || []) ? 85 : 0;
  const legBonus = item.legendaryPower ? 60 : 0;
  return 100 * RARITY_MULT_SCORE[item.rarity] * baseLv * enh + item.sockets * 12 + rwBonus + legBonus;
}

/**
 * Automates camp progression at the end of a battle stage in AUTO mode:
 * 1) Equip strictly stronger items per slot
 * 2) Salvage obsolete Common/Magic (& clearly outclassed non-2-socket Rare) items for Gold/Dust
 * 3) Complete 2-Rune Runeword sets and fill remaining sockets
 * 4) Enhance equipped gear (prioritizing Weapon -> Armor -> Helmet -> others)
 * 5) Upgrade Altar of Babel permanent blessings with earned Gold
 */
export function runAutoCampUpgrades(save: TowerSaveData): { nextSave: TowerSaveData; report: AutoUpgradeReport } {
  const powerBefore = computeHeroStats(save).combatPower;

  const nextEquipped: Partial<Record<EquipSlot, EquipItem>> = {};
  for (const [k, v] of Object.entries(save.equipped)) {
    if (v) nextEquipped[k as EquipSlot] = { ...v, socketedRunes: [...(v.socketedRunes || [])] };
  }
  let nextInventory: EquipItem[] = save.inventory.map((it) => ({
    ...it,
    socketedRunes: [...(it.socketedRunes || [])],
  }));
  const nextRunes: Record<RuneId, number> = { ...save.runes };
  const nextAltar: Record<AltarStatKey, number> = { ...save.altarLevels };
  let gold = save.gold;
  let gemDust = save.gemDust;

  let equippedCount = 0;
  let salvagedCount = 0;
  let goldFromSalvage = 0;
  let dustFromSalvage = 0;
  let enhancedCount = 0;
  let runesSocketed = 0;
  const runewordsActivated: string[] = [];
  let altarUpgrades = 0;

  // 1. Smart auto-equip best items from inventory
  let swapped = true;
  while (swapped) {
    swapped = false;
    for (let i = 0; i < nextInventory.length; i++) {
      const candidate = nextInventory[i];
      const current = nextEquipped[candidate.slot];
      const curScore = current ? scoreEquipment(current) : 0;
      if (scoreEquipment(candidate) > curScore + 0.5) {
        nextInventory.splice(i, 1);
        if (current) nextInventory.push(current);
        nextEquipped[candidate.slot] = candidate;
        equippedCount += 1;
        swapped = true;
        break;
      }
    }
  }

  // 2. Auto-salvage obsolete low-tier gear (keep all Legendaries and strong/2-socket Rares)
  const keptInventory: EquipItem[] = [];
  for (const item of nextInventory) {
    const equippedSame = nextEquipped[item.slot];
    const eqScore = equippedSame ? scoreEquipment(equippedSame) : 0;
    const itemScore = scoreEquipment(item);
    const shouldSalvage =
      item.rarity === 'common' ||
      item.rarity === 'magic' ||
      (item.rarity === 'rare' && equippedSame !== undefined && itemScore < eqScore * 0.7 && item.sockets < 2);

    if (shouldSalvage) {
      const dustGain = item.rarity === 'rare' ? 5 : item.rarity === 'magic' ? 2 : 1;
      gold += item.sellValue;
      gemDust += dustGain;
      goldFromSalvage += item.sellValue;
      dustFromSalvage += dustGain;
      salvagedCount += 1;
    } else {
      keptInventory.push(item);
    }
  }
  nextInventory = keptInventory;

  // 3. Socket Runes & Complete 2-Rune Runeword Sets on equipped items
  for (const slot of SLOT_PRIORITY) {
    const item = nextEquipped[slot];
    if (!item || item.socketedRunes.length >= item.sockets) continue;

    // Step 3a: If 1 rune already socketed and 1 slot empty, try finishing a Runeword pair
    if (item.sockets - item.socketedRunes.length === 1 && item.socketedRunes.length === 1) {
      const existing = item.socketedRunes[0];
      for (const rw of RUNEWORD_SETS) {
        const partner = rw.runes[0] === existing ? rw.runes[1] : rw.runes[1] === existing ? rw.runes[0] : null;
        if (partner && (nextRunes[partner] || 0) > 0) {
          nextRunes[partner] -= 1;
          item.socketedRunes.push(partner);
          runesSocketed += 1;
          runewordsActivated.push(rw.id);
          break;
        }
      }
    }

    // Step 3b: If 2 empty sockets, prioritize inserting a complete Runeword pair
    if (item.sockets - item.socketedRunes.length >= 2) {
      for (const rw of RUNEWORD_SETS) {
        const [rA, rB] = rw.runes;
        const hasBoth = rA === rB ? (nextRunes[rA] || 0) >= 2 : (nextRunes[rA] || 0) >= 1 && (nextRunes[rB] || 0) >= 1;
        if (hasBoth) {
          nextRunes[rA] -= 1;
          nextRunes[rB] -= 1;
          item.socketedRunes.push(rA, rB);
          runesSocketed += 2;
          runewordsActivated.push(rw.id);
          break;
        }
      }
    }

    // Step 3c: Fill any leftover empty socket with highest-value owned rune
    while (item.socketedRunes.length < item.sockets) {
      const pick = SINGLE_RUNE_PRIORITY.find((r) => (nextRunes[r] || 0) > 0);
      if (!pick) break;
      nextRunes[pick] -= 1;
      item.socketedRunes.push(pick);
      runesSocketed += 1;
      const completed = findActiveRuneword(item.socketedRunes);
      if (completed && !runewordsActivated.includes(completed.id)) {
        runewordsActivated.push(completed.id);
      }
    }
  }

  // 4. Blacksmith auto-enhance equipped gear (prioritizing weapon/armor/helmet & lower enhance levels)
  for (let pass = 0; pass < 20; pass++) {
    let bestTarget: EquipItem | null = null;
    let bestWeight = Infinity;

    for (let idx = 0; idx < SLOT_PRIORITY.length; idx++) {
      const slot = SLOT_PRIORITY[idx];
      const item = nextEquipped[slot];
      if (!item || item.enhanceLevel >= 10) continue;
      const goldCost = Math.round(90 * Math.pow(1.42, item.enhanceLevel));
      const dustCost = 2 + item.enhanceLevel * 2;
      if (gold < goldCost || gemDust < dustCost) continue;
      const weight = item.enhanceLevel * 10 + idx;
      if (weight < bestWeight) {
        bestWeight = weight;
        bestTarget = item;
      }
    }

    if (!bestTarget) break;
    const goldCost = Math.round(90 * Math.pow(1.42, bestTarget.enhanceLevel));
    const dustCost = 2 + bestTarget.enhanceLevel * 2;
    gold -= goldCost;
    gemDust -= dustCost;
    bestTarget.enhanceLevel += 1;
    enhancedCount += 1;
  }

  // 5. Altar of Babel auto-upgrade using remaining gold
  for (let step = 0; step < 25; step++) {
    let chosenId: AltarStatKey | null = null;
    let chosenCost = Infinity;
    let bestScore = Infinity;

    for (let pIdx = 0; pIdx < ALTAR_PRIORITY.length; pIdx++) {
      const id = ALTAR_PRIORITY[pIdx];
      const def = ALTAR_UPGRADES.find((a) => a.id === id);
      if (!def) continue;
      const curLv = nextAltar[id] || 0;
      if (curLv >= def.maxLevel) continue;
      const cost = getAltarUpgradeCost(def, curLv);
      if (gold < cost) continue;
      // Favor top combat stats while keeping upgrade levels balanced
      const score = cost * (1 + pIdx * 0.14);
      if (score < bestScore) {
        bestScore = score;
        chosenId = id;
        chosenCost = cost;
      }
    }

    if (!chosenId) break;
    gold -= chosenCost;
    nextAltar[chosenId] = (nextAltar[chosenId] || 0) + 1;
    altarUpgrades += 1;
  }

  const nextSave: TowerSaveData = {
    ...save,
    gold,
    gemDust,
    equipped: nextEquipped,
    inventory: nextInventory,
    runes: nextRunes,
    altarLevels: nextAltar,
  };

  const powerAfter = computeHeroStats(nextSave).combatPower;

  return {
    nextSave,
    report: {
      equippedCount,
      salvagedCount,
      goldFromSalvage,
      dustFromSalvage,
      enhancedCount,
      runesSocketed,
      runewordsActivated,
      altarUpgrades,
      powerBefore,
      powerAfter,
    },
  };
}
