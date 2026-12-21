import { DIA_CLASS_MAP, type DiaClassId } from './diaSkillsData';

export type DiaSkillSpriteKey =
  | 'nec_summon_skeleton'
  | 'nec_summon_mage'
  | 'nec_summon_golem'
  | 'nec_bone_spear'
  | 'nec_bone_spirit'
  | 'nec_poison_curse'
  | 'ama_bow_arrow'
  | 'ama_valkyrie'
  | 'ama_javelin_fury'
  | 'asn_martial_claw'
  | 'asn_shadow_clone'
  | 'asn_lightning_sentry'
  | 'bar_warcry_shock'
  | 'bar_mastery_blade'
  | 'bar_whirlwind_axe'
  | 'pal_holy_aura'
  | 'pal_blessed_hammer'
  | 'pal_fist_heavens'
  | 'sor_fire_meteor'
  | 'sor_hydra_summon'
  | 'sor_chain_lightning'
  | 'sor_frozen_orb'
  | 'dru_tornado_volcano'
  | 'dru_werebeast_claw'
  | 'dru_summon_wolf_bear'
  | 'war_chaos_abyss'
  | 'war_eldritch_blades'
  | 'war_summon_demon';

export const ALL_DIA_SKILL_SPRITE_KEYS: DiaSkillSpriteKey[] = [
  'nec_summon_skeleton',
  'nec_summon_mage',
  'nec_summon_golem',
  'nec_bone_spear',
  'nec_bone_spirit',
  'nec_poison_curse',
  'ama_bow_arrow',
  'ama_valkyrie',
  'ama_javelin_fury',
  'asn_martial_claw',
  'asn_shadow_clone',
  'asn_lightning_sentry',
  'bar_warcry_shock',
  'bar_mastery_blade',
  'bar_whirlwind_axe',
  'pal_holy_aura',
  'pal_blessed_hammer',
  'pal_fist_heavens',
  'sor_fire_meteor',
  'sor_hydra_summon',
  'sor_chain_lightning',
  'sor_frozen_orb',
  'dru_tornado_volcano',
  'dru_werebeast_claw',
  'dru_summon_wolf_bear',
  'war_chaos_abyss',
  'war_eldritch_blades',
  'war_summon_demon',
];

const SKILL_EXACT_SPRITE: Record<string, DiaSkillSpriteKey> = {
  // Necromancer Summon
  nec_raise_skeleton: 'nec_summon_skeleton',
  nec_skeleton_mastery: 'nec_summon_skeleton',
  nec_revive: 'nec_summon_skeleton',
  nec_raise_skeletal_mage: 'nec_summon_mage',
  nec_clay_golem: 'nec_summon_golem',
  nec_golem_mastery: 'nec_summon_golem',
  nec_blood_golem: 'nec_summon_golem',
  nec_summon_resist: 'nec_summon_golem',
  nec_iron_golem: 'nec_summon_golem',
  nec_fire_golem: 'nec_summon_golem',
  // Necromancer Poison & Bone
  nec_teeth: 'nec_bone_spear',
  nec_bone_spear: 'nec_bone_spear',
  nec_bone_wall: 'nec_bone_spear',
  nec_bone_prison: 'nec_bone_spear',
  nec_bone_spirit: 'nec_bone_spirit',
  nec_bone_armor: 'nec_bone_spirit',
  nec_corpse_explosion: 'nec_bone_spirit',
  nec_poison_dagger: 'nec_poison_curse',
  nec_poison_explosion: 'nec_poison_curse',
  nec_poison_nova: 'nec_poison_curse',
  // Amazon specific
  ama_pierce: 'ama_bow_arrow',
  // Paladin specific
  pal_blessed_hammer: 'pal_blessed_hammer',
  pal_holy_bolt: 'pal_blessed_hammer',
  pal_zeal: 'pal_blessed_hammer',
  pal_sacrifice: 'pal_blessed_hammer',
  pal_smite: 'pal_blessed_hammer',
  pal_charge: 'pal_blessed_hammer',
  pal_holy_shield: 'pal_blessed_hammer',
  pal_fist_of_the_heavens: 'pal_fist_heavens',
  pal_vengeance: 'pal_fist_heavens',
  pal_conversion: 'pal_fist_heavens',
  pal_holy_shock: 'pal_fist_heavens',
  pal_conviction: 'pal_fist_heavens',
  // Sorceress specific
  sor_hydra: 'sor_hydra_summon',
};

const TREE_DEFAULT_SPRITE: Record<string, DiaSkillSpriteKey> = {
  ama_bow: 'ama_bow_arrow',
  ama_passive: 'ama_valkyrie',
  ama_javelin: 'ama_javelin_fury',
  asn_martial: 'asn_martial_claw',
  asn_shadow: 'asn_shadow_clone',
  asn_traps: 'asn_lightning_sentry',
  nec_summon: 'nec_summon_skeleton',
  nec_pnb: 'nec_bone_spear',
  nec_curses: 'nec_poison_curse',
  bar_warcries: 'bar_warcry_shock',
  bar_mastery: 'bar_mastery_blade',
  bar_combat: 'bar_whirlwind_axe',
  pal_def: 'pal_holy_aura',
  pal_off: 'pal_holy_aura',
  pal_combat: 'pal_blessed_hammer',
  sor_fire: 'sor_fire_meteor',
  sor_light: 'sor_chain_lightning',
  sor_cold: 'sor_frozen_orb',
  dru_elem: 'dru_tornado_volcano',
  dru_shape: 'dru_werebeast_claw',
  dru_summon: 'dru_summon_wolf_bear',
  war_chaos: 'war_chaos_abyss',
  war_eldritch: 'war_eldritch_blades',
  war_demon: 'war_summon_demon',
};

const CLASS_FALLBACK_SPRITE: Record<DiaClassId, DiaSkillSpriteKey> = {
  amazon: 'ama_bow_arrow',
  assassin: 'asn_martial_claw',
  necromancer: 'nec_bone_spear',
  barbarian: 'bar_whirlwind_axe',
  paladin: 'pal_blessed_hammer',
  sorceress: 'sor_fire_meteor',
  druid: 'dru_tornado_volcano',
  warlock: 'war_chaos_abyss',
};

const SKILL_TO_TREE_CACHE: Record<string, string> = {};
for (const cls of Object.values(DIA_CLASS_MAP)) {
  for (const tree of cls.trees) {
    for (const sk of tree.skills) {
      SKILL_TO_TREE_CACHE[sk.id] = tree.id;
    }
  }
}

export function getDiaSkillSpriteKey(classId: DiaClassId, skillId: string): DiaSkillSpriteKey {
  if (SKILL_EXACT_SPRITE[skillId]) return SKILL_EXACT_SPRITE[skillId];
  const treeId = SKILL_TO_TREE_CACHE[skillId];
  if (treeId && TREE_DEFAULT_SPRITE[treeId]) return TREE_DEFAULT_SPRITE[treeId];
  return CLASS_FALLBACK_SPRITE[classId] || 'pal_blessed_hammer';
}

export function getDiaSkillSpriteUrl(classId: DiaClassId, skillId: string): string {
  return `/assets/dia/skills/${getDiaSkillSpriteKey(classId, skillId)}.png`;
}

export function getDiaSkillSpriteUrlBySkillId(skillId: string, fallbackClassId: DiaClassId = 'paladin'): string {
  if (SKILL_EXACT_SPRITE[skillId]) {
    return `/assets/dia/skills/${SKILL_EXACT_SPRITE[skillId]}.png`;
  }
  const treeId = SKILL_TO_TREE_CACHE[skillId];
  if (treeId && TREE_DEFAULT_SPRITE[treeId]) {
    return `/assets/dia/skills/${TREE_DEFAULT_SPRITE[treeId]}.png`;
  }
  return `/assets/dia/skills/${CLASS_FALLBACK_SPRITE[fallbackClassId]}.png`;
}
