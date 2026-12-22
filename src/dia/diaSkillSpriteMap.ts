import { DIA_CLASS_MAP, type DiaClassId } from './diaSkillsData';

/* ============================================================================
 * Authentic Diablo II 3-Tier Asset Architecture (Zero Conflation / Zero Sharing)
 * 1. Class Portraits (8):  /dia-assets/classes/<classId>.png
 * 2. Skill Stone Tiles (240, 1:1 per skillId): /dia-assets/skill-icons/<skillId>.png
 * 3. Combat VFX & Summon Sprites (48 alpha-matted): /dia-assets/combat/<combatKey>.png
 * ========================================================================== */

export const ALL_DIA_CLASS_IDS: DiaClassId[] = [
  'amazon',
  'assassin',
  'necromancer',
  'barbarian',
  'paladin',
  'sorceress',
  'druid',
  'warlock',
];

export type DiaCombatSpriteKey =
  // 24 Opaque Isometric Dark-Fantasy Summons & Turrets
  | 'sum_nec_skeleton'
  | 'sum_nec_mage'
  | 'sum_nec_clay_golem'
  | 'sum_nec_blood_golem'
  | 'sum_nec_iron_golem'
  | 'sum_nec_fire_golem'
  | 'sum_nec_revive'
  | 'sum_ama_valkyrie'
  | 'sum_ama_decoy'
  | 'sum_asn_shadow'
  | 'sum_asn_lightning_trap'
  | 'sum_asn_fire_trap'
  | 'sum_asn_death_trap'
  | 'sum_sor_hydra'
  | 'sum_dru_raven'
  | 'sum_dru_spirit_wolf'
  | 'sum_dru_dire_wolf'
  | 'sum_dru_grizzly'
  | 'sum_dru_oak_sage'
  | 'sum_dru_vine'
  | 'sum_war_goatman'
  | 'sum_war_tainted'
  | 'sum_war_defiler'
  | 'sum_war_bound_demon'
  // 24 Pure Alpha-Unpremultiplied Projectiles & Battlefield Objects (Zero Black Halo)
  | 'proj_blessed_hammer'
  | 'proj_frozen_orb'
  | 'proj_ice_bolt'
  | 'proj_fireball'
  | 'proj_meteor'
  | 'proj_bone_spear'
  | 'proj_bone_spirit'
  | 'proj_teeth'
  | 'proj_bone_shield'
  | 'proj_poison_cloud'
  | 'proj_holy_bolt'
  | 'proj_arrow'
  | 'proj_fire_arrow'
  | 'proj_ice_arrow'
  | 'proj_magic_arrow'
  | 'proj_lightning_bolt'
  | 'proj_poison_javelin'
  | 'proj_javelin'
  | 'proj_shuriken'
  | 'proj_throwing_axe'
  | 'proj_tornado'
  | 'proj_molten_boulder'
  | 'proj_eldritch_blade'
  | 'proj_miasma_orb'
  | 'proj_chakram'
  | 'obj_bone_pillar'
  | 'obj_grim_ward'
  | 'obj_firewall_flame'
  | 'obj_abyss_rift'
  // 2 Druid Shapeshift Hero Transformation Sprites
  | 'hero_dru_werewolf'
  | 'hero_dru_werebear';

export const ALL_DIA_COMBAT_SPRITE_KEYS: DiaCombatSpriteKey[] = [
  'sum_nec_skeleton',
  'sum_nec_mage',
  'sum_nec_clay_golem',
  'sum_nec_blood_golem',
  'sum_nec_iron_golem',
  'sum_nec_fire_golem',
  'sum_nec_revive',
  'sum_ama_valkyrie',
  'sum_ama_decoy',
  'sum_asn_shadow',
  'sum_asn_lightning_trap',
  'sum_asn_fire_trap',
  'sum_asn_death_trap',
  'sum_sor_hydra',
  'sum_dru_raven',
  'sum_dru_spirit_wolf',
  'sum_dru_dire_wolf',
  'sum_dru_grizzly',
  'sum_dru_oak_sage',
  'sum_dru_vine',
  'sum_war_goatman',
  'sum_war_tainted',
  'sum_war_defiler',
  'sum_war_bound_demon',
  'proj_blessed_hammer',
  'proj_frozen_orb',
  'proj_ice_bolt',
  'proj_fireball',
  'proj_meteor',
  'proj_bone_spear',
  'proj_bone_spirit',
  'proj_teeth',
  'proj_bone_shield',
  'proj_poison_cloud',
  'proj_holy_bolt',
  'proj_arrow',
  'proj_fire_arrow',
  'proj_ice_arrow',
  'proj_magic_arrow',
  'proj_lightning_bolt',
  'proj_poison_javelin',
  'proj_javelin',
  'proj_shuriken',
  'proj_throwing_axe',
  'proj_tornado',
  'proj_molten_boulder',
  'proj_eldritch_blade',
  'proj_miasma_orb',
  'proj_chakram',
  'obj_bone_pillar',
  'obj_grim_ward',
  'obj_firewall_flame',
  'obj_abyss_rift',
  'hero_dru_werewolf',
  'hero_dru_werebear',
];

// Build exact set of all 240 valid skill IDs from DIA_CLASS_MAP
const VALID_SKILL_IDS = new Set<string>();
for (const cls of Object.values(DIA_CLASS_MAP)) {
  for (const tree of cls.trees) {
    for (const sk of tree.skills) {
      VALID_SKILL_IDS.add(sk.id);
    }
  }
}

export const ALL_DIA_SKILL_IDS: string[] = Array.from(VALID_SKILL_IDS);

/**
 * Returns the 3-head-tall Zelda-chibi Kadan master full-body portrait URL for one of the 8 classes.
 */
export function getDiaClassPortraitUrl(classId: DiaClassId): string {
  return `/dia-assets/classes/${classId}_master.webp`;
}

export const DIA_CLASS_ANIM_META = {
  cols: 6,
  rows: 3,
  frameW: 256,
  frameH: 256,
  walkRow: 0,
  actionRow: 1,
  idleRow: 2,
  walkFrames: 6,
  actionFrames: 6,
  idleFrames: 6,
} as const;

/**
 * Returns the 6x3 dependent animation sprite sheet URL (Walk / Signature Action / Idle)
 * derived 1:1 from each class's 3-head-tall Zelda-chibi Kadan master portrait.
 */
export function getDiaClassAnimSheetUrl(classId: DiaClassId): string {
  return `/dia-assets/classes/${classId}_anim_6x3.webp?v=2`;
}

/**
 * Returns the dedicated 1:1 Diablo II carved slate-stone bas-relief skill tile URL
 * for any of the 240 skills (zero sharing across skills).
 */
export function getDiaSkillIconUrl(skillId: string): string {
  const cleanId = VALID_SKILL_IDS.has(skillId) ? skillId : 'pal_blessed_hammer';
  return `/dia-assets/skill-icons/${cleanId}.png`;
}

/**
 * Backwards-compatible aliases for UI callers expecting skill icon URLs.
 */
export function getDiaSkillSpriteUrl(_classId: DiaClassId, skillId: string): string {
  return getDiaSkillIconUrl(skillId);
}

export function getDiaSkillSpriteUrlBySkillId(
  skillId: string,
  _fallbackClassId: DiaClassId = 'paladin',
): string {
  return getDiaSkillIconUrl(skillId);
}

export const DIA_SUMMON_SHEET_FRAME_COUNT = 4;

export function isDiaSummonSpriteKey(key: DiaCombatSpriteKey): boolean {
  return key.startsWith('sum_') || key === 'hero_dru_werewolf' || key === 'hero_dru_werebear';
}

export const ALL_DIA_SUMMON_SPRITE_KEYS: DiaCombatSpriteKey[] = ALL_DIA_COMBAT_SPRITE_KEYS.filter(
  (k) => isDiaSummonSpriteKey(k),
);

/**
 * Returns the dedicated alpha-matted isometric combat sprite URL (summon, turret, projectile, or field object).
 */
export function getDiaCombatSpriteUrl(key: DiaCombatSpriteKey): string {
  return `/dia-assets/combat/${key}.png`;
}

/**
 * Returns the dedicated 4-frame horizontal animation sprite sheet URL (Idle / WalkA / WalkB / Attack)
 * for all 24 Diablo II summons and sentry turrets across every class.
 */
export function getDiaSummonSheetUrl(key: DiaCombatSpriteKey): string {
  return `/dia-assets/summon-sheets/${key}.png`;
}
