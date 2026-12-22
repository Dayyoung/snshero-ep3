import type { DiaSunderElement } from './diaItemsData';
import type { DiaClassId, DiaSkillDef } from './diaSkillsData';

export type DiaCombatElement =
  | 'physical'
  | 'fire'
  | 'cold'
  | 'lightning'
  | 'poison'
  | 'magic';

/**
 * Authentic Diablo II: Resurrected Faster Cast Rate (FCR) frame breakpoints per class.
 * Returns a cast-interval multiplier (`1.0` at 0% FCR down to ~`0.50` at peak frames)
 * so cast speed feels genuinely snappier as players cross real D2 FCR thresholds.
 */
const CLASS_FCR_BREAKPOINTS: Record<DiaClassId, Array<{ fcr: number; frames: number }>> = {
  sorceress: [
    { fcr: 0, frames: 13 },
    { fcr: 9, frames: 12 },
    { fcr: 20, frames: 11 },
    { fcr: 37, frames: 10 },
    { fcr: 63, frames: 9 },
    { fcr: 105, frames: 8 },
    { fcr: 200, frames: 7 },
  ],
  paladin: [
    { fcr: 0, frames: 15 },
    { fcr: 9, frames: 14 },
    { fcr: 18, frames: 13 },
    { fcr: 30, frames: 12 },
    { fcr: 48, frames: 11 },
    { fcr: 75, frames: 10 },
    { fcr: 125, frames: 9 },
  ],
  necromancer: [
    { fcr: 0, frames: 15 },
    { fcr: 9, frames: 14 },
    { fcr: 18, frames: 13 },
    { fcr: 30, frames: 12 },
    { fcr: 48, frames: 11 },
    { fcr: 75, frames: 10 },
    { fcr: 125, frames: 9 },
  ],
  barbarian: [
    { fcr: 0, frames: 13 },
    { fcr: 9, frames: 12 },
    { fcr: 20, frames: 11 },
    { fcr: 37, frames: 10 },
    { fcr: 63, frames: 9 },
    { fcr: 105, frames: 8 },
    { fcr: 200, frames: 7 },
  ],
  assassin: [
    { fcr: 0, frames: 16 },
    { fcr: 8, frames: 15 },
    { fcr: 16, frames: 14 },
    { fcr: 27, frames: 13 },
    { fcr: 42, frames: 12 },
    { fcr: 65, frames: 11 },
    { fcr: 102, frames: 10 },
    { fcr: 174, frames: 9 },
  ],
  amazon: [
    { fcr: 0, frames: 19 },
    { fcr: 7, frames: 18 },
    { fcr: 14, frames: 17 },
    { fcr: 22, frames: 16 },
    { fcr: 32, frames: 15 },
    { fcr: 48, frames: 14 },
    { fcr: 68, frames: 13 },
    { fcr: 99, frames: 12 },
    { fcr: 152, frames: 11 },
  ],
  druid: [
    { fcr: 0, frames: 18 },
    { fcr: 4, frames: 17 },
    { fcr: 10, frames: 16 },
    { fcr: 19, frames: 15 },
    { fcr: 30, frames: 14 },
    { fcr: 46, frames: 13 },
    { fcr: 68, frames: 12 },
    { fcr: 99, frames: 11 },
    { fcr: 163, frames: 10 },
  ],
  warlock: [
    { fcr: 0, frames: 14 },
    { fcr: 9, frames: 13 },
    { fcr: 20, frames: 12 },
    { fcr: 37, frames: 11 },
    { fcr: 63, frames: 10 },
    { fcr: 105, frames: 9 },
    { fcr: 175, frames: 8 },
  ],
};

export function getD2FcrFrames(classId: DiaClassId | null, fcrPct: number): { frames: number; baseFrames: number; nextBp: number | null } {
  const table = CLASS_FCR_BREAKPOINTS[classId || 'paladin'] || CLASS_FCR_BREAKPOINTS.paladin;
  const val = Math.max(0, Math.floor(Number(fcrPct) || 0));
  let cur = table[0];
  let nextBp: number | null = null;
  for (let i = 0; i < table.length; i++) {
    if (val >= table[i].fcr) {
      cur = table[i];
      nextBp = i + 1 < table.length ? table[i + 1].fcr : null;
    }
  }
  return { frames: cur.frames, baseFrames: table[0].frames, nextBp };
}

export function getD2FcrCastIntervalMult(classId: DiaClassId | null, fcrPct: number): number {
  const { frames, baseFrames } = getD2FcrFrames(classId, fcrPct);
  return Math.max(0.5, Math.min(1.0, frames / Math.max(1, baseFrames)));
}

/**
 * Authentic D2 EIAS diminishing returns: EIAS = floor(120 * IAS / (120 + IAS))
 * Returns an attack-interval multiplier (1.0 at 0% IAS down to ~0.58).
 */
export function getD2IasAttackSpeedMult(iasPct: number): number {
  const ias = Math.max(0, Math.floor(Number(iasPct) || 0));
  if (ias <= 0) return 1.0;
  const eias = Math.floor((120 * ias) / (120 + ias));
  return Math.max(0.55, 1 / (1 + eias / 100));
}

/**
 * Authentic D2 Faster Run/Walk (FRW) diminishing returns:
 * Effective FRW% = floor(150 * frw / (150 + frw)), plus skill speed bonus.
 */
export function getD2FrwSpeedMult(frwPct: number): number {
  const frw = Math.max(0, Math.floor(Number(frwPct) || 0));
  if (frw <= 0) return 1.0;
  const effective = Math.floor((150 * frw) / (150 + frw));
  return Math.min(1.72, 1 + effective / 115);
}

/**
 * Authentic D2 Faster Hit Recovery (FHR) diminishing returns for hit-stun reduction.
 */
export function getD2FhrStunReduction(fhrPct: number): number {
  const fhr = Math.max(0, Math.floor(Number(fhrPct) || 0));
  if (fhr <= 0) return 0;
  const effective = Math.floor((120 * fhr) / (120 + fhr));
  return Math.min(0.65, effective / 120);
}

/**
 * Authentic Diablo II Chance to Hit (CtH) formula:
 * `CtH = 200 * (AR / (AR + DR)) * (cLvl / (cLvl + mLvl))`, clamped strictly `[5%, 95%]`.
 */
export function rollD2HitChance(
  attackRating: number,
  monsterDef: number,
  charLevel: number,
  monsterLevel: number,
): { hit: boolean; chancePct: number } {
  const ar = Math.max(25, attackRating);
  const dr = Math.max(10, monsterDef);
  const cl = Math.max(1, charLevel);
  const ml = Math.max(1, monsterLevel);
  const raw = 200 * (ar / (ar + dr)) * (cl / (cl + ml));
  const chancePct = Math.max(5, Math.min(95, Math.round(raw)));
  return {
    hit: Math.random() * 100 < chancePct,
    chancePct,
  };
}

/**
 * Authentic Diablo II: Resurrected Difficulty Life/Mana Leech penalty:
 * Normal = 100%, Nightmare = 50%, Hell/Inferno = 33%.
 */
export function getD2DifficultyLeechMult(reincarnation: number): number {
  if (reincarnation <= 0) return 1.0;
  if (reincarnation === 1) return 0.5;
  return 0.33;
}

/**
 * Authentic D2R Resistance, Immunity, Sunder Charm (`95%` break),
 * 1/5 Conviction/Lower Resist penalty vs broken immunes, and full-strength `-% Enemy Res`.
 */
export function resolveD2ElementalResistance(
  rawMobRes: number,
  element: DiaCombatElement,
  opts: {
    sunderElements?: DiaSunderElement[];
    hasConvictionAura?: boolean;
    hasLowerResist?: boolean;
    hasAmplifyDamage?: boolean;
    hasDecrepify?: boolean;
    enemyPiercePct?: number;
  },
): { effectiveRes: number; multiplier: number; immune: boolean; sundered: boolean } {
  let effRes = rawMobRes;
  let sundered = false;

  // 1. Sunder Charm breaks >= 100% immunities down to exactly 95%
  if (effRes >= 100) {
    const sunderKey = element as DiaSunderElement;
    if (opts.sunderElements && opts.sunderElements.includes(sunderKey)) {
      effRes = 95;
      sundered = true;
    } else if (
      element === 'physical' &&
      (opts.hasAmplifyDamage || opts.hasDecrepify)
    ) {
      // Amplify Damage (-100% phys res) & Decrepify (-50%) work at 1/5 efficiency to break physical immunity!
      const breakAmt = opts.hasAmplifyDamage ? 20 : 10;
      effRes = effRes - breakAmt;
      if (effRes < 100) sundered = true;
    } else if (
      (element === 'fire' || element === 'cold' || element === 'lightning' || element === 'poison') &&
      (opts.hasConvictionAura || opts.hasLowerResist)
    ) {
      // In D2, Conviction (-85% fire/cold/light) and Lower Resist (-55%) can break low immunities at 1/5 effectiveness
      let conv = opts.hasConvictionAura && element !== 'poison' ? 85 : 0;
      let lr = opts.hasLowerResist ? 55 : 0;
      if (effRes >= 100) {
        conv = Math.floor(conv / 5);
        lr = Math.floor(lr / 5);
      }
      effRes -= conv + lr;
      if (effRes >= 100) {
        return { effectiveRes: effRes, multiplier: 0, immune: true, sundered: false };
      }
      sundered = true;
    } else {
      return { effectiveRes: effRes, multiplier: 0, immune: true, sundered: false };
    }
  }

  // If still >= 100% after break check, truly immune!
  if (effRes >= 100) {
    return { effectiveRes: effRes, multiplier: 0, immune: true, sundered: false };
  }

  // 2. Apply Conviction & Lower Resist (if not already applied above, note sundered applies 1/5 penalty!)
  if (element === 'fire' || element === 'cold' || element === 'lightning') {
    if (opts.hasConvictionAura) {
      effRes -= sundered ? 17 : 85;
    }
    if (opts.hasLowerResist) {
      effRes -= sundered ? 11 : 55;
    }
  } else if (element === 'poison') {
    if (opts.hasLowerResist) {
      effRes -= sundered ? 11 : 55;
    }
  } else if (element === 'physical') {
    if (opts.hasAmplifyDamage) effRes -= sundered ? 20 : 100;
    else if (opts.hasDecrepify) effRes -= sundered ? 10 : 50;
  }

  // 3. Apply `-% Enemy Resistance` from gear (Rainbow Facets, Griffon's, Infinity, Death's Web) at FULL strength!
  effRes -= Math.max(0, opts.enemyPiercePct || 0);

  // D2 hard floor is -100% (2.0x damage)
  const clamped = Math.max(-100, Math.min(99, Math.round(effRes)));
  return {
    effectiveRes: clamped,
    multiplier: Math.max(0.01, 1 - clamped / 100),
    immune: false,
    sundered,
  };
}

/**
 * Generates D2-style monster resistances by difficulty (Reincarnation 0=Norm, 1=NM, 2+=Hell).
 * Hell Elite & Boss monsters roll 1 authentic elemental/physical immunity (105%~115%).
 */
export function rollD2MonsterResistances(
  reincarnation: number,
  isElite: boolean,
  isBoss: boolean,
  seed: number,
): Record<DiaCombatElement, number> {
  const r = Math.max(0, Math.floor(reincarnation || 0));
  const s = Math.abs(Math.floor(seed || 1));
  if (r === 0) {
    // Normal: 0% ~ 15%
    return {
      physical: 0,
      fire: (s % 4) * 5,
      cold: ((s >> 2) % 4) * 5,
      lightning: ((s >> 4) % 4) * 5,
      poison: ((s >> 6) % 4) * 5,
      magic: 0,
    };
  }
  if (r === 1) {
    // Nightmare: 15% ~ 45%
    return {
      physical: isBoss ? 20 : 10,
      fire: 15 + ((s % 7) * 5),
      cold: 15 + (((s >> 3) % 7) * 5),
      lightning: 15 + (((s >> 6) % 7) * 5),
      poison: 15 + (((s >> 9) % 7) * 5),
      magic: 10,
    };
  }
  // Hell / Inferno (r >= 2): 35% ~ 55% baseline + 1 authentic immunity on elites/bosses!
  const res: Record<DiaCombatElement, number> = {
    physical: isBoss ? 35 : 20,
    fire: 35 + ((s % 5) * 5),
    cold: 35 + (((s >> 2) % 5) * 5),
    lightning: 35 + (((s >> 4) % 5) * 5),
    poison: 35 + (((s >> 6) % 5) * 5),
    magic: 25,
  };
  if (isElite || isBoss) {
    const elements: DiaCombatElement[] = ['fire', 'cold', 'lightning', 'poison', 'physical'];
    const immuneElem = elements[s % elements.length];
    res[immuneElem] = immuneElem === 'physical' ? 100 : 105 + ((s % 3) * 5);
  }
  return res;
}

/**
 * Infers primary combat element from a D2 skill definition.
 */
export function inferDiaSkillElement(skill: DiaSkillDef): DiaCombatElement {
  if (skill.icon === 'fire') return 'fire';
  if (skill.icon === 'cold') return 'cold';
  if (skill.icon === 'lightning') return 'lightning';
  if (skill.icon === 'poison') return 'poison';
  if (
    skill.icon === 'chaos' ||
    skill.icon === 'eldritch' ||
    skill.icon === 'holy' ||
    skill.id.includes('magic') ||
    skill.id === 'pal_blessed_hammer' ||
    skill.id === 'nec_teeth' ||
    skill.id === 'nec_bone_spear' ||
    skill.id === 'nec_bone_spirit' ||
    skill.id === 'war_abyss' ||
    skill.id === 'war_miasma' ||
    skill.id === 'war_sigil_lethargy'
  ) {
    return 'magic';
  }
  return 'physical';
}

/**
 * Authentic D2 mana cost progression per skill tier and rank.
 */
export function getD2SkillManaCost(skill: DiaSkillDef, rank: number): number {
  const id = skill.id;
  // Passive / aura / basic free skills cost 0 MP
  if (
    id.endsWith('_mastery') ||
    skill.icon === 'aura_def' ||
    skill.icon === 'aura_off' ||
    skill.icon === 'passive' ||
    skill.icon === 'mastery' ||
    id === 'pal_smite' ||
    id === 'bar_bash'
  ) {
    return 0;
  }
  // Curses / Summons / High-tier spells
  const baseCost = Math.max(2, Math.round(2 + (skill.reqLevel / 30) * 14));
  const perRank = skill.icon === 'fire' || skill.icon === 'cold' || skill.icon === 'lightning' || skill.icon === 'chaos' || skill.icon === 'eldritch' ? 0.9 : 0.45;
  return Math.max(2, Math.round(baseCost + Math.max(0, rank - 1) * perRank));
}

/**
 * Authentic D2 Cast Delays (in seconds, tuned for snappy mobile ARPG pacing while honoring cooldown identities).
 */
const SKILL_CAST_DELAY_SEC: Record<string, number> = {
  sor_blizzard: 1.5,
  sor_meteor: 1.2,
  sor_frozen_orb: 0.95,
  sor_hydra: 1.4,
  sor_firewall: 1.1,
  dru_armageddon: 2.2,
  dru_volcano: 1.6,
  dru_fissure: 1.3,
  dru_molten_boulder: 1.2,
  dru_hurricane: 2.4,
  pal_fist_of_the_heavens: 0.85,
  ama_immolation_arrow: 0.9,
  ama_plague_javelin: 1.2,
  ama_valkyrie: 2.0,
  war_apocalypse: 1.8,
  war_abyss: 1.5,
  war_sigil_death: 1.4,
};

export function getD2SkillCastDelaySec(skillId: string): number {
  return SKILL_CAST_DELAY_SEC[skillId] || 0;
}
