import {
  DIA_CLASS_MAP,
  findSkillInClass,
  type DiaClassId,
  type DiaSkillDef,
} from './diaSkillsData';
import {
  createStarterEquipmentAndBag,
  generateDiaDropItem,
  type DiaEquipItem,
  type DiaEquipSlot,
} from './diaItemsData';

export const DIA_STORAGE_KEY = 'dia_rpg_profile_v1';
export const DIA_BAG_CAPACITY = 24;

export interface DiaCoreStats {
  str: number;
  dex: number;
  vit: number;
  ene: number;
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
  };
}

function loadProfileFromStorage(): DiaRpgProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(DIA_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<DiaRpgProfile>;
    const base = createDefaultProfile();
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
      equipment:
        parsed.equipment && typeof parsed.equipment === 'object'
          ? { ...base.equipment, ...parsed.equipment }
          : base.equipment,
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory.slice(0, DIA_BAG_CAPACITY) : base.inventory,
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

  let gearStr = 0;
  let gearDex = 0;
  let gearVit = 0;
  let gearEne = 0;
  let gearAtk = 0;
  let gearRangedAtk = 0;
  let gearSpellPct = 0;
  let gearDef = 0;
  let gearBlock = 0;
  let gearAr = 0;
  let gearHp = 0;
  let gearMp = 0;
  let gearCrit = 0;
  let fireRes = 0;
  let coldRes = 0;
  let lightRes = 0;
  let poisonRes = 0;

  for (const item of Object.values(profile.equipment)) {
    if (!item) continue;
    const st = item.stats;
    gearStr += st.str || 0;
    gearDex += st.dex || 0;
    gearVit += st.vit || 0;
    gearEne += st.ene || 0;
    gearAtk += st.atk || 0;
    gearRangedAtk += st.rangedAtk || 0;
    gearSpellPct += st.spellPct || 0;
    gearDef += st.def || 0;
    gearBlock += st.blockPct || 0;
    gearAr += st.ar || 0;
    gearHp += st.hp || 0;
    gearMp += st.mp || 0;
    gearCrit += st.critPct || 0;
    const allR = st.allRes || 0;
    fireRes += allR + (st.fireRes || 0);
    coldRes += allR + (st.coldRes || 0);
    lightRes += allR + (st.lightRes || 0);
    poisonRes += allR + (st.poisonRes || 0);
  }

  let skillAtkPct = 0;
  let skillSpellPct = 0;
  let skillHpFlat = 0;
  let skillMpFlat = 0;
  let skillDefPct = 0;
  let skillCritPct = 0;
  let skillBlockPct = 0;
  let skillArPct = 0;

  if (profile.classId) {
    for (const [skillId, rank] of Object.entries(profile.skills)) {
      if (!rank || rank <= 0) continue;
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
  const meleeAtk = Math.round(baseMelee * (1 + skillAtkPct / 100));

  const baseRanged = 10 + dex * 1.1 + gearRangedAtk + Math.round(gearAtk * 0.45) + (lv - 1) * 1.8;
  const rangedAtk = Math.round(baseRanged * (1 + skillAtkPct / 100));

  const spellPowerPct = Math.round(ene * 1.25 + gearSpellPct + skillSpellPct);

  const baseAr = 45 + dex * 5 + gearAr + (lv - 1) * 12;
  const attackRating = Math.round(baseAr * (1 + skillArPct / 100));

  const baseDef = Math.floor(dex * 0.6) + gearDef + (lv - 1) * 3;
  const defense = Math.round(baseDef * (1 + skillDefPct / 100));

  const hasOffhand = Boolean(profile.equipment.offhand);
  const rawBlock = (hasOffhand ? 10 : 0) + gearBlock + Math.floor(dex * 0.22) + skillBlockPct;
  const blockChance = Math.min(75, Math.max(0, Math.round(rawBlock)));

  const maxHp = Math.round(
    cls.baseHp + (vit - cls.baseStats.vit) * cls.hpPerVit + (lv - 1) * cls.hpPerLevel * 4 + gearHp + skillHpFlat,
  );
  const stamina = Math.round(cls.baseStamina + (vit - cls.baseStats.vit) * cls.staminaPerVit + (lv - 1) * 2);
  const maxMp = Math.round(
    cls.baseMp + (ene - cls.baseStats.ene) * cls.mpPerEne + (lv - 1) * cls.mpPerLevel * 3 + gearMp + skillMpFlat,
  );

  const critChance = Math.min(75, Math.round((5 + dex * 0.12 + gearCrit + skillCritPct) * 10) / 10);

  const clampRes = (v: number) => Math.max(-50, Math.min(75, Math.round(v)));

  // Live combat bridge deltas (applied cleanly to BrowserQuestEngine in /dia)
  const offensivePeak = Math.max(meleeAtk, rangedAtk) + Math.round(spellPowerPct * 0.35);
  const engineAtkBonus = Math.max(0, Math.round((offensivePeak - 30) * 0.55));
  const engineHpBonus = Math.max(0, Math.round((maxHp - 55) * 0.85));
  const engineMpBonus = Math.max(0, Math.round((maxMp - 20) * 0.9));
  const engineDefBonus = Math.max(0, Math.round(defense * 0.5));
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
    fireRes: clampRes(fireRes),
    coldRes: clampRes(coldRes),
    lightRes: clampRes(lightRes),
    poisonRes: clampRes(poisonRes),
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

  // Trigger Episode 4 Nickname & 8-Class Selection Modal upon entering Episode 4 (Kadan entry)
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
    // Refund any old class skills if switching during setup
    const spent = Object.values(p.skills).reduce((s, r) => s + r, 0);
    p.skills = {};
    p.unspentSkillPoints += spent;
  }
  p.classId = classId;
  p.ep4SetupCompleted = true;
  if (wasFirstSetup && p.unspentSkillPoints < 1 && Object.keys(p.skills).length === 0) {
    // Starting +1 skill point so the player can pick a Lv.1 skill immediately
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

export function investDiaSkill(skillId: string): boolean {
  const p = runtimeState.profile;
  if (!p.classId) return false;
  const skill = findSkillInClass(p.classId, skillId);
  if (!skill) return false;
  const check = canUnlockOrUpgradeSkill(p, skill);
  if (!check.canInvest) return false;
  p.skills[skillId] = (p.skills[skillId] || 0) + 1;
  p.unspentSkillPoints -= 1;
  notify(
    runtimeState.lang === 'ko'
      ? `${skill.nameKo} 랭크 ${p.skills[skillId]} 달성`
      : `${skill.nameEn} Rank ${p.skills[skillId]}`,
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

export function equipDiaItem(
  itemId: string,
  overrideSlot?: DiaEquipSlot,
): { ok: boolean; errorKo?: string; errorEn?: string } {
  const p = runtimeState.profile;
  const idx = p.inventory.findIndex((it) => it.id === itemId);
  if (idx < 0) return { ok: false };
  const item = p.inventory[idx];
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

export function addDiaLootToBag(level: number, preferredSlot?: DiaEquipSlot): DiaEquipItem | null {
  const p = runtimeState.profile;
  if (p.inventory.length >= DIA_BAG_CAPACITY) return null;
  const item = generateDiaDropItem(level, preferredSlot);
  p.inventory.push(item);
  notify(
    runtimeState.lang === 'ko'
      ? `전리품 획득: ${item.nameKo}`
      : `Loot acquired: ${item.nameEn}`,
  );
  return item;
}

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
  // Ensure at least 1 starting skill point exists
  if (p.unspentSkillPoints < 1) {
    p.unspentSkillPoints = Math.max(1, p.level);
  }
  const unequippedCount = unequipUnmetRequirements(p);
  const cls = DIA_CLASS_MAP[newClassId];
  notify(
    runtimeState.lang === 'ko'
      ? `전직 완료: ${cls.nameKo}! 스킬 ${skillRefund}점·스탯 ${statRefund}점 전액 환급 (레벨·골드·장비·진행도 100% 보존)${unequippedCount > 0 ? ` · 요구치 미달 장비 ${unequippedCount}개 가방 이동` : ''}`
      : `Class changed to ${cls.nameEn}! Refunded ${skillRefund} skill & ${statRefund} stat pts (level/gold/gear/progress preserved).`,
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

