import {
  DIA_D2_BASE_MAP,
  mergeDiaStats,
  type DiaBaseSubtype,
  type DiaEquipItem,
  type DiaItemStats,
  type DiaSocketEntry,
} from './diaItemsData';
import { DIA_D2_GEM_MAP, DIA_D2_RUNE_MAP } from './diaD2ConsumablesAndRunes';

/* ============================================================================
 * 1. 66 AUTHENTIC DIABLO II: RESURRECTED UNIQUE ITEMS (Gear + Jewels + Charms)
 * ========================================================================== */

export interface DiaD2UniqueDef {
  id: string;
  baseId: string;
  nameKo: string;
  nameEn: string;
  qlvl: number;
  reqLevel: number;
  rarityWeight: number; // Relative weight when multiple uniques share a baseId (e.g. Ring, Sacred Armor)
  iconUrl?: string;
  maxSockets?: number;
  indestructible?: boolean;
  forceEthereal?: boolean;
  stats: DiaItemStats;
}

export const DIA_D2_UNIQUES: DiaD2UniqueDef[] = [
  // --- HELMS & CIRCLETS ---
  {
    id: 'u_harlequin_crest',
    baseId: 'shako',
    nameKo: '할리퀸 관모',
    nameEn: 'Harlequin Crest',
    qlvl: 69,
    reqLevel: 62,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_shako.png',
    stats: { allSkills: 2, def: 141, hp: 110, mp: 110, str: 2, dex: 2, vit: 2, ene: 2, drPct: 10, mfPct: 50 },
  },
  {
    id: 'u_griffons_eye',
    baseId: 'diadem',
    nameKo: '그리폰의 눈',
    nameEn: "Griffon's Eye",
    qlvl: 84,
    reqLevel: 76,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_diadem.png',
    stats: { allSkills: 1, fcrPct: 25, spellPct: 20, enemyLightRes: 18, def: 220, lightRes: 15 },
  },
  {
    id: 'u_crown_of_ages',
    baseId: 'corona',
    nameKo: '시대의 왕관',
    nameEn: 'Crown of Ages',
    qlvl: 86,
    reqLevel: 82,
    rarityWeight: 1,
    maxSockets: 2,
    indestructible: true,
    iconUrl: '/dia-assets/items/hlm_great_helm.png',
    stats: { allSkills: 1, def: 380, fhrPct: 30, allRes: 28, drPct: 15, indestructible: true },
  },
  {
    id: 'u_andariels_visage',
    baseId: 'bone_visage',
    nameKo: '안다리엘의 두개골',
    nameEn: "Andariel's Visage",
    qlvl: 85,
    reqLevel: 83,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_bone_visage.png',
    stats: { allSkills: 2, iasPct: 20, lifeStealPct: 10, str: 28, def: 340, fireRes: -30, poisonRes: 70 },
  },
  {
    id: 'u_kiras_guardian',
    baseId: 'tiara',
    nameKo: '키라의 수호자',
    nameEn: "Kira's Guardian",
    qlvl: 85,
    reqLevel: 77,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_diadem.png',
    stats: { def: 150, fhrPct: 20, allRes: 68, cannotBeFrozen: true },
  },
  {
    id: 'u_tarnhelm',
    baseId: 'skull_cap',
    nameKo: '탄헬름',
    nameEn: 'Tarnhelm',
    qlvl: 20,
    reqLevel: 15,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_shako.png',
    stats: { allSkills: 1, def: 11, mfPct: 45, gfPct: 75 },
  },

  // --- BODY ARMORS ---
  {
    id: 'u_vipermagi',
    baseId: 'serpentskin_armor',
    nameKo: '독사마술사의 가죽',
    nameEn: 'Skin of the Vipermagi',
    qlvl: 37,
    reqLevel: 29,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/arm_vipermagi.png',
    stats: { allSkills: 1, fcrPct: 30, edefPct: 120, def: 279, allRes: 34 },
  },
  {
    id: 'u_tyraels_might',
    baseId: 'sacred_armor',
    nameKo: '티리엘의 권능',
    nameEn: "Tyrael's Might",
    qlvl: 87,
    reqLevel: 84,
    rarityWeight: 1, // 1:8 rarity vs Templar's Might!
    indestructible: true,
    iconUrl: '/dia-assets/items/arm_sacred_gold.png',
    stats: { edefPct: 150, def: 1450, frwPct: 20, str: 30, allRes: 30, reqPct: -100, cannotBeFrozen: true, indestructible: true },
  },
  {
    id: 'u_templars_might',
    baseId: 'sacred_armor',
    nameKo: '성전사의 권능',
    nameEn: "Templar's Might",
    qlvl: 82,
    reqLevel: 74,
    rarityWeight: 8,
    iconUrl: '/dia-assets/items/arm_sacred_gold.png',
    stats: { allSkills: 2, edefPct: 210, def: 1780, fhrPct: 20, str: 15, vit: 15, hp: 50 },
  },
  {
    id: 'u_ormus_robes',
    baseId: 'dusk_shroud',
    nameKo: '오르무스의 장포',
    nameEn: "Ormus' Robes",
    qlvl: 83,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/arm_vipermagi.png',
    stats: { fcrPct: 20, spellPct: 45, def: 465, mp: 45 },
  },
  {
    id: 'u_arkaines_valor',
    baseId: 'archon_plate',
    nameKo: '아케인의 용맹',
    nameEn: "Arkaine's Valor",
    qlvl: 85,
    reqLevel: 85,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/arm_archon_plate.png',
    stats: { allSkills: 2, edefPct: 175, def: 1380, fhrPct: 30, vit: 40, drPct: 8 },
  },
  {
    id: 'u_twitchthroe',
    baseId: 'quilted_armor',
    nameKo: '트위치쓰로',
    nameEn: 'Twitchthroe',
    qlvl: 22,
    reqLevel: 16,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/arm_quilted.png',
    stats: { iasPct: 20, fhrPct: 20, blockPct: 25, def: 58, str: 10, dex: 10 },
  },

  // --- OFF-HAND SHIELDS & HEADS ---
  {
    id: 'u_stormshield',
    baseId: 'monarch',
    nameKo: '폭풍막이',
    nameEn: 'Stormshield',
    qlvl: 77,
    reqLevel: 73,
    rarityWeight: 1,
    indestructible: true,
    iconUrl: '/dia-assets/items/off_monarch.png',
    stats: { def: 460, blockPct: 35, str: 30, coldRes: 60, lightRes: 25, drPct: 35, indestructible: true },
  },
  {
    id: 'u_herald_of_zakarum',
    baseId: 'gilded_shield',
    nameKo: '자카룸의 전령',
    nameEn: 'Herald of Zakarum',
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/off_paladin_shield.png',
    stats: { allSkills: 2, edefPct: 190, def: 485, blockPct: 30, str: 20, vit: 20, allRes: 50, ar: 80 },
  },
  {
    id: 'u_homunculus',
    baseId: 'hierophant_trophy',
    nameKo: '호문쿨루스',
    nameEn: 'Homunculus',
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/off_shrunken_head.png',
    stats: { allSkills: 2, spellPct: 24, edefPct: 185, def: 205, blockPct: 40, ene: 20, mp: 45, allRes: 40 },
  },
  {
    id: 'u_lidless_wall',
    baseId: 'grim_shield',
    nameKo: '눈꺼풀 없는 벽',
    nameEn: 'Lidless Wall',
    qlvl: 49,
    reqLevel: 41,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/off_monarch.png',
    stats: { allSkills: 1, fcrPct: 20, edefPct: 110, def: 315, ene: 10, mp: 55, maek: 5 },
  },
  {
    id: 'u_mosers_circle',
    baseId: 'kite_shield',
    nameKo: '모저의 축복받은 고리',
    nameEn: "Moser's Blessed Circle",
    qlvl: 39,
    reqLevel: 31,
    rarityWeight: 1,
    maxSockets: 2,
    iconUrl: '/dia-assets/items/off_monarch.png',
    stats: { edefPct: 200, def: 168, blockPct: 25, allRes: 25 },
  },

  // --- WEAPONS ---
  {
    id: 'u_the_oculus',
    baseId: 'swirling_crystal',
    nameKo: '망울',
    nameEn: 'The Oculus',
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_orb.png',
    stats: { allSkills: 3, fcrPct: 30, spellPct: 38, def: 40, vit: 20, ene: 20, allRes: 20, mfPct: 50 },
  },
  {
    id: 'u_deaths_fathom',
    baseId: 'dimensional_shard',
    nameKo: '죽음의 깊이',
    nameEn: "Death's Fathom",
    qlvl: 81,
    reqLevel: 73,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_orb.png',
    stats: { allSkills: 3, fcrPct: 20, spellPct: 68, lightRes: 35, fireRes: 35 },
  },
  {
    id: 'u_titans_revenge',
    baseId: 'ceremonial_javelin',
    nameKo: '거인의 복수',
    nameEn: "Titan's Revenge",
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_jav_spear.png',
    stats: { allSkills: 2, edPct: 195, atk: 72, rangedAtk: 96, frwPct: 30, lifeStealPct: 8, str: 20, dex: 20 },
  },
  {
    id: 'u_thunderstroke',
    baseId: 'matriarchal_javelin',
    nameKo: '천둥일격',
    nameEn: 'Thunderstroke',
    qlvl: 77,
    reqLevel: 69,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_jav_spear.png',
    stats: { allSkills: 2, iasPct: 15, edPct: 190, atk: 88, rangedAtk: 118, spellPct: 22 },
  },
  {
    id: 'u_windforce',
    baseId: 'hydra_bow',
    nameKo: '바람살',
    nameEn: 'Windforce',
    qlvl: 80,
    reqLevel: 73,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_bow.png',
    stats: { edPct: 250, iasPct: 20, atk: 65, rangedAtk: 185, manaStealPct: 8, str: 10, dex: 5 },
  },
  {
    id: 'u_azurewrath',
    baseId: 'phase_blade',
    nameKo: '푸른서슬',
    nameEn: 'Azurewrath',
    qlvl: 87,
    reqLevel: 85,
    rarityWeight: 1,
    indestructible: true,
    iconUrl: '/dia-assets/items/wpn_phase_blade.png',
    stats: { allSkills: 1, iasPct: 30, edPct: 260, atk: 145, str: 10, dex: 10, vit: 10, ene: 10, indestructible: true },
  },
  {
    id: 'u_lightsabre',
    baseId: 'phase_blade',
    nameKo: '마법사의 진노',
    nameEn: 'Lightsabre',
    qlvl: 66,
    reqLevel: 58,
    rarityWeight: 5,
    indestructible: true,
    iconUrl: '/dia-assets/items/wpn_phase_blade.png',
    stats: { iasPct: 20, edPct: 190, atk: 108, manaStealPct: 7, ar: 150, lightRes: 25, indestructible: true },
  },
  {
    id: 'u_the_grandfather',
    baseId: 'colossus_blade',
    nameKo: '한아비',
    nameEn: 'The Grandfather',
    qlvl: 85,
    reqLevel: 81,
    rarityWeight: 1,
    indestructible: true,
    iconUrl: '/dia-assets/items/wpn_colossus_blade.png',
    stats: { edPct: 235, atk: 195, ar: 220, hp: 80, str: 20, dex: 20, vit: 20, ene: 20, indestructible: true },
  },
  {
    id: 'u_deaths_web',
    baseId: 'unearthed_wand',
    nameKo: '죽음의 거미줄',
    nameEn: "Death's Web",
    qlvl: 74,
    reqLevel: 66,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_wand.png',
    stats: { allSkills: 2, spellPct: 65, enemyPoisonRes: 45, hp: 24, mp: 24 },
  },
  {
    id: 'u_wizardspike',
    baseId: 'bone_knife',
    nameKo: '마법사의 쐐기검',
    nameEn: 'Wizardspike',
    qlvl: 69,
    reqLevel: 61,
    rarityWeight: 1,
    indestructible: true,
    iconUrl: '/dia-assets/items/wpn_dagger.png',
    stats: { fcrPct: 50, mp: 140, allRes: 75, indestructible: true },
  },
  {
    id: 'u_gull',
    baseId: 'dagger',
    nameKo: '갈매기',
    nameEn: 'Gull',
    qlvl: 6,
    reqLevel: 4,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_dagger.png',
    stats: { atk: 12, rangedAtk: 12, mp: -5, mfPct: 100 },
  },
  {
    id: 'u_ribcracker',
    baseId: 'battle_staff',
    nameKo: '늑골절단기',
    nameEn: 'Ribcracker',
    qlvl: 39,
    reqLevel: 31,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_staff.png',
    stats: { iasPct: 50, fhrPct: 50, edPct: 280, atk: 112, cbPct: 50, def: 100, dex: 15 },
  },
  {
    id: 'u_reapers_toll',
    baseId: 'thresher',
    nameKo: '사신의 종소리',
    nameEn: "The Reaper's Toll",
    qlvl: 83,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_polearm.png',
    stats: { edPct: 230, atk: 162, dsPct: 33, lifeStealPct: 14, ar: 180, reqPct: -25 },
  },
  {
    id: 'u_schaefers_hammer',
    baseId: 'scourge',
    nameKo: '셰이퍼의 망치',
    nameEn: "Schaefer's Hammer",
    qlvl: 83,
    reqLevel: 79,
    rarityWeight: 1,
    indestructible: true,
    iconUrl: '/dia-assets/items/wpn_mace_flail.png',
    stats: { iasPct: 20, edPct: 130, atk: 165, ar: 360, hp: 50, lightRes: 75, indestructible: true },
  },

  // --- GLOVES ---
  {
    id: 'u_magefist',
    baseId: 'leather_gloves',
    nameKo: '마수',
    nameEn: 'Magefist',
    qlvl: 31,
    reqLevel: 23,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/glv_leather.png',
    stats: { allSkills: 1, fcrPct: 20, spellPct: 18, def: 25, mp: 20 },
  },
  {
    id: 'u_chance_guards',
    baseId: 'heavy_gloves',
    nameKo: '행운의 장갑',
    nameEn: 'Chance Guards',
    qlvl: 20,
    reqLevel: 15,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/glv_leather.png',
    stats: { ar: 25, def: 27, mfPct: 40, gfPct: 200 },
  },
  {
    id: 'u_frostburn',
    baseId: 'gauntlets',
    nameKo: '서리불꽃',
    nameEn: 'Frostburn',
    qlvl: 39,
    reqLevel: 29,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/glv_gauntlets.png',
    stats: { def: 48, mp: 95, edPct: 5 },
  },
  {
    id: 'u_draculs_grasp',
    baseId: 'vampirebone_gloves',
    nameKo: '드라쿨의 손아귀',
    nameEn: "Dracul's Grasp",
    qlvl: 84,
    reqLevel: 76,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/glv_gauntlets.png',
    stats: { lifeStealPct: 10, owPct: 25, str: 15, def: 138, hp: 30, laek: 10 },
  },
  {
    id: 'u_steelrend',
    baseId: 'bramble_mitts',
    nameKo: '강철찢개',
    nameEn: 'Steelrend',
    qlvl: 78,
    reqLevel: 70,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/glv_gauntlets.png',
    stats: { edPct: 55, cbPct: 10, str: 18, def: 245 },
  },

  // --- BELTS ---
  {
    id: 'u_arachnid_mesh',
    baseId: 'spiderweb_sash',
    nameKo: '거미 그물띠',
    nameEn: 'Arachnid Mesh',
    qlvl: 87,
    reqLevel: 80,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/blt_arachnid.png',
    stats: { allSkills: 1, fcrPct: 20, edefPct: 110, def: 132, mp: 35 },
  },
  {
    id: 'u_verdungos',
    baseId: 'mithril_coil',
    nameKo: '베르둔고의 튼튼한 노끈',
    nameEn: "Verdungo's Hearty Cord",
    qlvl: 71,
    reqLevel: 63,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/blt_arachnid.png',
    stats: { fhrPct: 10, edefPct: 120, def: 145, vit: 38, hp: 40, drPct: 15 },
  },
  {
    id: 'u_thundergods_vigor',
    baseId: 'war_belt',
    nameKo: '천둥신의 힘',
    nameEn: "Thundergod's Vigor",
    qlvl: 55,
    reqLevel: 47,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/blt_sash.png',
    stats: { edefPct: 190, def: 152, str: 20, vit: 20, lightRes: 25, atk: 25 },
  },
  {
    id: 'u_goldwrap',
    baseId: 'plated_belt',
    nameKo: '금박 허리띠',
    nameEn: 'Goldwrap',
    qlvl: 36,
    reqLevel: 27,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/blt_sash.png',
    stats: { iasPct: 10, def: 35, mfPct: 30, gfPct: 75 },
  },
  {
    id: 'u_lenymo',
    baseId: 'sash',
    nameKo: '레니모',
    nameEn: 'Lenymo',
    qlvl: 10,
    reqLevel: 7,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/blt_sash.png',
    stats: { def: 5, mp: 15, allRes: 5 },
  },

  // --- BOOTS ---
  {
    id: 'u_war_traveler',
    baseId: 'battle_boots',
    nameKo: '전쟁 여행자',
    nameEn: 'War Traveler',
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/bts_greaves.png',
    stats: { frwPct: 25, atk: 20, rangedAtk: 20, def: 132, str: 10, vit: 10, mfPct: 48 },
  },
  {
    id: 'u_gore_rider',
    baseId: 'war_boots',
    nameKo: '선혈 기수',
    nameEn: 'Gore Rider',
    qlvl: 55,
    reqLevel: 47,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/bts_greaves.png',
    stats: { frwPct: 30, cbPct: 15, dsPct: 15, owPct: 10, def: 154, reqPct: -25 },
  },
  {
    id: 'u_sandstorm_trek',
    baseId: 'scarabshell_boots',
    nameKo: '모래폭풍 여로',
    nameEn: 'Sandstorm Trek',
    qlvl: 72,
    reqLevel: 64,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/bts_boots.png',
    stats: { frwPct: 20, fhrPct: 20, def: 168, str: 14, vit: 14, poisonRes: 62 },
  },
  {
    id: 'u_hotspur',
    baseId: 'boots',
    nameKo: '뜨거운 박차',
    nameEn: 'Hotspur',
    qlvl: 7,
    reqLevel: 5,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/bts_boots.png',
    stats: { def: 10, hp: 15, fireRes: 45 },
  },
  {
    id: 'u_shadow_dancer',
    baseId: 'myrmidon_greaves',
    nameKo: '그림자 춤꾼',
    nameEn: 'Shadow Dancer',
    qlvl: 79,
    reqLevel: 71,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/bts_greaves.png',
    stats: { allSkills: 2, frwPct: 30, fhrPct: 30, dex: 22, def: 138, reqPct: -20 },
  },

  // --- AMULETS (Exact UniqueItems.txt Rarity Weights!) ---
  {
    id: 'u_maras_kaleidoscope',
    baseId: 'amulet',
    nameKo: '마라의 만화경',
    nameEn: "Mara's Kaleidoscope",
    qlvl: 80,
    reqLevel: 67,
    rarityWeight: 5,
    iconUrl: '/dia-assets/items/amulet_kaleidoscope.png',
    stats: { allSkills: 2, str: 5, dex: 5, vit: 5, ene: 5, allRes: 28 },
  },
  {
    id: 'u_highlords_wrath',
    baseId: 'amulet',
    nameKo: '대군주의 진노',
    nameEn: "Highlord's Wrath",
    qlvl: 73,
    reqLevel: 65,
    rarityWeight: 5,
    iconUrl: '/dia-assets/items/amulet_sun.png',
    stats: { allSkills: 1, iasPct: 20, dsPct: 28, critPct: 14, lightRes: 35 },
  },
  {
    id: 'u_cats_eye',
    baseId: 'amulet',
    nameKo: '고양이 눈',
    nameEn: "The Cat's Eye",
    qlvl: 58,
    reqLevel: 50,
    rarityWeight: 5,
    iconUrl: '/dia-assets/items/amulet_sun.png',
    stats: { frwPct: 30, iasPct: 20, dex: 25, def: 100 },
  },
  {
    id: 'u_metalgrid',
    baseId: 'amulet',
    nameKo: '금속격자',
    nameEn: 'Metalgrid',
    qlvl: 85,
    reqLevel: 81,
    rarityWeight: 2,
    iconUrl: '/dia-assets/items/amulet_pentagram.png',
    stats: { ar: 430, def: 330, allRes: 32 },
  },
  {
    id: 'u_eye_of_etlich',
    baseId: 'amulet',
    nameKo: '에틀리치의 눈',
    nameEn: 'The Eye of Etlich',
    qlvl: 20,
    reqLevel: 15,
    rarityWeight: 5,
    iconUrl: '/dia-assets/items/amulet_pentagram.png',
    stats: { allSkills: 1, lifeStealPct: 6, def: 28, atk: 5 },
  },

  // --- RINGS (Exact 59-Weight Shared Pool from UniqueItems.txt!) ---
  {
    id: 'u_nagelring',
    baseId: 'ring',
    nameKo: '나겔링',
    nameEn: 'Nagelring',
    qlvl: 10,
    reqLevel: 7,
    rarityWeight: 15, // 15/59 = 25.4%
    iconUrl: '/dia-assets/items/ring_gold.png',
    stats: { ar: 68, mfPct: 28 },
  },
  {
    id: 'u_manald_heal',
    baseId: 'ring',
    nameKo: '마날드 치유 반지',
    nameEn: 'Manald Heal',
    qlvl: 20,
    reqLevel: 15,
    rarityWeight: 15, // 15/59 = 25.4%
    iconUrl: '/dia-assets/items/ring_gold.png',
    stats: { manaStealPct: 7, hp: 20, mp: 25 },
  },
  {
    id: 'u_dwarf_star',
    baseId: 'ring',
    nameKo: '왜성',
    nameEn: 'Dwarf Star',
    qlvl: 53,
    reqLevel: 45,
    rarityWeight: 10, // 10/59 = 16.9%
    iconUrl: '/dia-assets/items/ring_obsidian.png',
    stats: { hp: 40, fireRes: 15, gfPct: 100, drPct: 4 },
  },
  {
    id: 'u_raven_frost',
    baseId: 'ring',
    nameKo: '칠흑 서리',
    nameEn: 'Raven Frost',
    qlvl: 53,
    reqLevel: 45,
    rarityWeight: 10, // 10/59 = 16.9%
    iconUrl: '/dia-assets/items/ring_sapphire.png',
    stats: { ar: 220, dex: 19, mp: 40, coldRes: 20, cannotBeFrozen: true },
  },
  {
    id: 'u_carrion_wind',
    baseId: 'ring',
    nameKo: '부패의 바람',
    nameEn: 'Carrion Wind',
    qlvl: 68,
    reqLevel: 60,
    rarityWeight: 3,
    iconUrl: '/dia-assets/items/ring_obsidian.png',
    stats: { lifeStealPct: 8, def: 130, poisonRes: 55 },
  },
  {
    id: 'u_natures_peace',
    baseId: 'ring',
    nameKo: '자연의 평화',
    nameEn: "Nature's Peace",
    qlvl: 77,
    reqLevel: 69,
    rarityWeight: 3,
    iconUrl: '/dia-assets/items/ring_sapphire.png',
    stats: { poisonRes: 28, drPct: 5, hp: 25 },
  },
  {
    id: 'u_stone_of_jordan',
    baseId: 'ring',
    nameKo: '요르단의 반지',
    nameEn: 'The Stone of Jordan',
    qlvl: 39,
    reqLevel: 29,
    rarityWeight: 1, // 1/59 = 1.69%
    iconUrl: '/dia-assets/items/ring_sapphire.png',
    stats: { allSkills: 1, mp: 85, spellPct: 16 },
  },
  {
    id: 'u_bul_kathos_ring',
    baseId: 'ring',
    nameKo: '불카토스의 결혼 반지',
    nameEn: "Bul-Kathos' Wedding Band",
    qlvl: 66,
    reqLevel: 58,
    rarityWeight: 1, // 1/59 = 1.69%
    iconUrl: '/dia-assets/items/ring_gold.png',
    stats: { allSkills: 1, lifeStealPct: 5, hp: 45 },
  },
  {
    id: 'u_wisp_projector',
    baseId: 'ring',
    nameKo: '도깨비불 투사기',
    nameEn: 'Wisp Projector',
    qlvl: 84,
    reqLevel: 76,
    rarityWeight: 1, // 1/59 = 1.69%
    iconUrl: '/dia-assets/items/ring_sapphire.png',
    stats: { lightRes: 20, mfPct: 18, spellPct: 12 },
  },

  // --- UNIQUE JEWEL (RAINBOW FACET) ---
  {
    id: 'u_rainbow_facet',
    baseId: 'jewel',
    nameKo: '무지개 자락',
    nameEn: 'Rainbow Facet',
    qlvl: 85,
    reqLevel: 49,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/jewel_facet.png',
    stats: { spellPct: 10, atk: 12, critPct: 5, allRes: 5, enemyFireRes: 5, enemyColdRes: 5, enemyLightRes: 5, enemyPoisonRes: 5 },
  },
  // --- CLASS-SPECIFIC ICONIC UNIQUES (Barbarian / Druid / Assassin / Necro / Paladin) ---
  {
    id: 'u_arreats_face',
    baseId: 'slayer_guard',
    nameKo: '아리앗의 얼굴',
    nameEn: "Arreat's Face",
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_great_helm.png',
    stats: { allSkills: 2, def: 320, fhrPct: 30, lifeStealPct: 6, str: 20, dex: 20, allRes: 30, atk: 45 },
  },
  {
    id: 'u_jalals_mane',
    baseId: 'totemic_mask',
    nameKo: '잘랄의 갈기',
    nameEn: "Jalal's Mane",
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_bone_visage.png',
    stats: { allSkills: 2, def: 265, fhrPct: 30, str: 20, ene: 20, allRes: 30, spellPct: 18, maek: 5 },
  },
  {
    id: 'u_ravenlore',
    baseId: 'earth_spirit',
    nameKo: '까마귀 전승',
    nameEn: 'Ravenlore',
    qlvl: 82,
    reqLevel: 74,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/hlm_bone_visage.png',
    stats: { allSkills: 3, ene: 25, allRes: 22, spellPct: 24, enemyFireRes: 15, def: 340 },
  },
  {
    id: 'u_bartucs_cut_throat',
    baseId: 'greater_talons',
    nameKo: '바르툭의 목따개',
    nameEn: "Bartuc's Cut-Throat",
    qlvl: 50,
    reqLevel: 42,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/wpn_claw.png',
    stats: { allSkills: 2, edPct: 180, fhrPct: 30, str: 20, dex: 20, lifeStealPct: 8, atk: 90 },
  },
  {
    id: 'u_darkforce_spawn',
    baseId: 'bloodlord_skull',
    nameKo: '다크포스 스폰',
    nameEn: 'Darkforce Spawn',
    qlvl: 72,
    reqLevel: 64,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/off_shrunken_head.png',
    stats: { allSkills: 2, fcrPct: 30, edefPct: 160, def: 380, mp: 85, spellPct: 22 },
  },
  {
    id: 'u_heavenly_garb',
    baseId: 'breast_plate',
    nameKo: '천상의 의복',
    nameEn: 'Heavenly Garb',
    qlvl: 39,
    reqLevel: 29,
    rarityWeight: 2,
    iconUrl: '/dia-assets/items/arm_archon_plate.png',
    stats: { def: 216, ene: 15, allRes: 10, mp: 35, spellPct: 15 },
  },

  // --- UNIQUE CHARMS (GHEED'S, ANNIHILUS, HELLFIRE TORCH, 6 SUNDER CHARMS) ---
  {
    id: 'u_gheeds_fortune',
    baseId: 'grand_charm',
    nameKo: '기드의 행운',
    nameEn: "Gheed's Fortune",
    qlvl: 70,
    reqLevel: 62,
    rarityWeight: 4,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { mfPct: 38, gfPct: 140 },
  },
  {
    id: 'u_annihilus',
    baseId: 'small_charm',
    nameKo: '애니힐러스',
    nameEn: 'Annihilus',
    qlvl: 110,
    reqLevel: 70,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_annihilus.png',
    stats: { allSkills: 1, str: 18, dex: 18, vit: 18, ene: 18, allRes: 18 },
  },
  {
    id: 'u_hellfire_torch',
    baseId: 'large_charm',
    nameKo: '지옥불 횃불',
    nameEn: 'Hellfire Torch',
    qlvl: 110,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_torch.png',
    stats: { allSkills: 3, str: 18, dex: 18, vit: 18, ene: 18, allRes: 18 },
  },
  {
    id: 'u_sunder_fire',
    baseId: 'grand_charm',
    nameKo: '화염의 균열 (파괴참)',
    nameEn: 'Flame Rift (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { spellPct: 24, fireRes: -70, sunderElement: 'fire' },
  },
  {
    id: 'u_sunder_cold',
    baseId: 'grand_charm',
    nameKo: '추위의 파열 (파괴참)',
    nameEn: 'Cold Rupture (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { spellPct: 24, coldRes: -70, sunderElement: 'cold' },
  },
  {
    id: 'u_sunder_lightning',
    baseId: 'grand_charm',
    nameKo: '하늘의 틈새 (파괴참)',
    nameEn: 'Crack of the Heavens (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { spellPct: 24, lightRes: -70, sunderElement: 'lightning' },
  },
  {
    id: 'u_sunder_poison',
    baseId: 'grand_charm',
    nameKo: '부패의 균열 (파괴참)',
    nameEn: 'Rotting Fissure (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { spellPct: 24, poisonRes: -70, sunderElement: 'poison' },
  },
  {
    id: 'u_sunder_physical',
    baseId: 'grand_charm',
    nameKo: '뼈의 파괴 (파괴참)',
    nameEn: 'Bone Break (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { edPct: 35, drPct: -10, sunderElement: 'physical' },
  },
  {
    id: 'u_sunder_magic',
    baseId: 'grand_charm',
    nameKo: '검은 틈 (파괴참)',
    nameEn: 'Black Cleft (Sunder)',
    qlvl: 75,
    reqLevel: 75,
    rarityWeight: 1,
    iconUrl: '/dia-assets/items/charm_grand.png',
    stats: { spellPct: 22, allRes: -15, sunderElement: 'magic' },
  },
];

/* ============================================================================
 * 2. 13 MULTI-PIECE AUTHENTIC DIABLO II: RESURRECTED SETS (2pc/3pc/4pc/Full)
 * ========================================================================== */

export interface DiaD2SetPieceDef {
  pieceId: string;
  setId: string;
  baseId: string;
  nameKo: string;
  nameEn: string;
  qlvl: number;
  reqLevel: number;
  maxSockets?: number;
  iconUrl?: string;
  stats: DiaItemStats;
}

export interface DiaD2SetDef {
  id: string;
  nameKo: string;
  nameEn: string;
  pieces: DiaD2SetPieceDef[];
  partialBonuses: Array<{ minPieces: number; labelKo: string; labelEn: string; stats: DiaItemStats }>;
  fullBonus: { labelKo: string; labelEn: string; stats: DiaItemStats };
}

export const DIA_D2_SETS: DiaD2SetDef[] = [
  {
    id: 'set_sigon',
    nameKo: '시곤의 온전한 강철',
    nameEn: "Sigon's Complete Steel",
    pieces: [
      { pieceId: 'sigon_helm', setId: 'set_sigon', baseId: 'great_helm', nameKo: '시곤의 챙', nameEn: "Sigon's Visor", qlvl: 9, reqLevel: 6, stats: { def: 60, mp: 30, ar: 60 } },
      { pieceId: 'sigon_armor', setId: 'set_sigon', baseId: 'gothic_plate', nameKo: '시곤의 보금자리', nameEn: "Sigon's Shelter", qlvl: 9, reqLevel: 6, stats: { def: 170, lightRes: 30 } },
      { pieceId: 'sigon_shield', setId: 'set_sigon', baseId: 'large_shield', nameKo: '시곤의 보호구', nameEn: "Sigon's Guard", qlvl: 9, reqLevel: 6, stats: { allSkills: 1, def: 24, blockPct: 20 } },
      { pieceId: 'sigon_gloves', setId: 'set_sigon', baseId: 'gauntlets', nameKo: '시곤의 전투 장갑', nameEn: "Sigon's Gage", qlvl: 9, reqLevel: 6, stats: { str: 10, ar: 20, def: 15, iasPct: 15 } },
      { pieceId: 'sigon_belt', setId: 'set_sigon', baseId: 'plated_belt', nameKo: '시곤의 띠', nameEn: "Sigon's Wrap", qlvl: 9, reqLevel: 6, stats: { hp: 20, fireRes: 20, def: 32 } },
      { pieceId: 'sigon_boots', setId: 'set_sigon', baseId: 'greaves', nameKo: '시곤의 나막신', nameEn: "Sigon's Sabot", qlvl: 9, reqLevel: 6, stats: { frwPct: 20, coldRes: 40, def: 16, mfPct: 25 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 생명력 흡수 +10% · 공속 +15%', labelEn: '2pc: +10% Life Steal · +15% IAS', stats: { lifeStealPct: 10, iasPct: 15 } },
      { minPieces: 3, labelKo: '3세트: 방어력 +100 · 매찬 +50%', labelEn: '3pc: +100 Defense · +50% MF', stats: { def: 100, mfPct: 50 } },
    ],
    fullBonus: { labelKo: '완성 세트: 화염 저항 +12% · 생명력 +40 · 방어력 +120 · 마나 +20', labelEn: 'Full Set: +12% Fire Res · +40 HP · +120 DEF · +20 MP', stats: { fireRes: 12, hp: 40, def: 120, mp: 20 } },
  },
  {
    id: 'set_angelic',
    nameKo: '천사의 의복',
    nameEn: 'Angelic Raiment',
    pieces: [
      { pieceId: 'angelic_weapon', setId: 'set_angelic', baseId: 'short_sword', nameKo: '천사의 낫', nameEn: 'Angelic Sickle', qlvl: 17, reqLevel: 12, stats: { atk: 18, ar: 75, iasPct: 20 } },
      { pieceId: 'angelic_armor', setId: 'set_angelic', baseId: 'breast_plate', nameKo: '천사의 외투', nameEn: 'Angelic Mantle', qlvl: 17, reqLevel: 12, stats: { def: 118, fireRes: 25 } },
      { pieceId: 'angelic_ring', setId: 'set_angelic', baseId: 'ring', nameKo: '천사의 후광', nameEn: 'Angelic Halo', qlvl: 17, reqLevel: 12, stats: { hp: 20, ar: 180 } },
      { pieceId: 'angelic_amulet', setId: 'set_angelic', baseId: 'amulet', nameKo: '천사의 날개', nameEn: 'Angelic Wings', qlvl: 17, reqLevel: 12, stats: { hp: 75, allSkills: 1 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 민첩 +10 · 명중률 +240', labelEn: '2pc: +10 DEX · +240 AR', stats: { dex: 10, ar: 240 } },
      { minPieces: 3, labelKo: '3세트: 최대 마나 +50 · 매찬 +50%', labelEn: '3pc: +50 MP · +50% MF', stats: { mp: 50, mfPct: 50 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 저항 +25% · 막기 확률 +20% · 생명력 +40', labelEn: 'Full Set: +25% All Res · +20% Block · +40 HP', stats: { allRes: 25, blockPct: 20, hp: 40 } },
  },
  {
    id: 'set_cathan',
    nameKo: '카탄의 덫',
    nameEn: "Cathan's Traps",
    pieces: [
      { pieceId: 'cathan_staff', setId: 'set_cathan', baseId: 'battle_staff', nameKo: '카탄의 지배', nameEn: "Cathan's Rule", qlvl: 15, reqLevel: 11, stats: { allSkills: 1, spellPct: 24, atk: 16 } },
      { pieceId: 'cathan_armor', setId: 'set_cathan', baseId: 'breast_plate', nameKo: '카탄의 사슬갑옷', nameEn: "Cathan's Mesh", qlvl: 15, reqLevel: 11, stats: { def: 90, reqPct: -50 } },
      { pieceId: 'cathan_helm', setId: 'set_cathan', baseId: 'cap', nameKo: '카탄의 얼굴', nameEn: "Cathan's Visage", qlvl: 15, reqLevel: 11, stats: { mp: 20, coldRes: 25, def: 28 } },
      { pieceId: 'cathan_amulet', setId: 'set_cathan', baseId: 'amulet', nameKo: '카탄의 인장', nameEn: "Cathan's Sigil", qlvl: 15, reqLevel: 11, stats: { fhrPct: 10, lightRes: 25 } },
      { pieceId: 'cathan_ring', setId: 'set_cathan', baseId: 'ring', nameKo: '카탄의 문장', nameEn: "Cathan's Seal", qlvl: 15, reqLevel: 11, stats: { lifeStealPct: 6, str: 10 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 화염 주문 위력 +15% · 시전 속도 +10%', labelEn: '2pc: +15% Spell Power · +10% FCR', stats: { spellPct: 15, fcrPct: 10 } },
      { minPieces: 3, labelKo: '3세트: 번개 저항 +25% · 마나 +35', labelEn: '3pc: +25% Light Res · +35 MP', stats: { lightRes: 25, mp: 35 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 저항 +25% · 달리기 +20% · 명중률 +60', labelEn: 'Full Set: +25% All Res · +20% FRW · +60 AR', stats: { allRes: 25, frwPct: 20, ar: 60 } },
  },
  {
    id: 'set_isenhart',
    nameKo: '아이젠하트의 무기고',
    nameEn: "Isenhart's Armory",
    pieces: [
      { pieceId: 'isenhart_sword', setId: 'set_isenhart', baseId: 'broad_sword', nameKo: '아이젠하트의 빛줄기', nameEn: "Isenhart's Lightbrand", qlvl: 11, reqLevel: 8, stats: { iasPct: 20, atk: 22 } },
      { pieceId: 'isenhart_helm', setId: 'set_isenhart', baseId: 'great_helm', nameKo: '아이젠하트의 뿔투구', nameEn: "Isenhart's Horns", qlvl: 11, reqLevel: 8, stats: { dex: 6, def: 38, allRes: 8 } },
      { pieceId: 'isenhart_armor', setId: 'set_isenhart', baseId: 'breast_plate', nameKo: '아이젠하트의 갑주', nameEn: "Isenhart's Case", qlvl: 11, reqLevel: 8, stats: { def: 112 } },
      { pieceId: 'isenhart_shield', setId: 'set_isenhart', baseId: 'kite_shield', nameKo: '아이젠하트의 방패', nameEn: "Isenhart's Parry", qlvl: 11, reqLevel: 8, stats: { def: 64, blockPct: 20 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 힘 +10 · 민첩 +10', labelEn: '2pc: +10 STR · +10 DEX', stats: { str: 10, dex: 10 } },
      { minPieces: 3, labelKo: '3세트: 명중률 +120 · 모든 저항 +10%', labelEn: '3pc: +120 AR · +10% All Res', stats: { ar: 120, allRes: 10 } },
    ],
    fullBonus: { labelKo: '완성 세트: 생명력 흡수 +5% · 막기 확률 +30% · 달리기 +20%', labelEn: 'Full Set: +5% Life Steal · +30% Block · +20% FRW', stats: { lifeStealPct: 5, blockPct: 30, frwPct: 20 } },
  },
  {
    id: 'set_deaths',
    nameKo: '죽음의 위장',
    nameEn: "Death's Disguise",
    pieces: [
      { pieceId: 'deaths_sword', setId: 'set_deaths', baseId: 'crystal_sword', nameKo: '죽음의 손길', nameEn: "Death's Touch", qlvl: 8, reqLevel: 6, stats: { edPct: 25, atk: 24, lifeStealPct: 4 } },
      { pieceId: 'deaths_gloves', setId: 'set_deaths', baseId: 'leather_gloves', nameKo: '죽음의 손', nameEn: "Death's Hand", qlvl: 8, reqLevel: 6, stats: { poisonRes: 50, iasPct: 15, def: 12 } },
      { pieceId: 'deaths_belt', setId: 'set_deaths', baseId: 'sash', nameKo: '죽음의 경계', nameEn: "Death's Guard", qlvl: 8, reqLevel: 6, stats: { def: 22, cannotBeFrozen: true } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 공격 속도 +30% · 모든 저항 +15%', labelEn: '2pc: +30% IAS · +15% All Res', stats: { iasPct: 30, allRes: 15 } },
    ],
    fullBonus: { labelKo: '완성 세트: 생명력 흡수 +8% · 명중률 +140 · 모든 저항 +25%', labelEn: 'Full Set: +8% Life Steal · +140 AR · +25% All Res', stats: { lifeStealPct: 8, ar: 140, allRes: 25 } },
  },
  {
    id: 'set_orphan',
    nameKo: '고아의 부름',
    nameEn: "Orphan's Call",
    pieces: [
      { pieceId: 'orphan_helm', setId: 'set_orphan', baseId: 'great_helm', nameKo: '길리엄의 얼굴', nameEn: "Guillaume's Face", qlvl: 41, reqLevel: 34, stats: { fhrPct: 30, cbPct: 35, dsPct: 15, str: 15, def: 217 } },
      { pieceId: 'orphan_gloves', setId: 'set_orphan', baseId: 'bramble_mitts', nameKo: '안수 (고무장갑)', nameEn: 'Laying of Hands', qlvl: 39, reqLevel: 63, stats: { iasPct: 20, edPct: 50, fireRes: 50, def: 85 } },
      { pieceId: 'orphan_shield', setId: 'set_orphan', baseId: 'grim_shield', nameKo: '위트스탄의 보호구', nameEn: "Whitstan's Guard", qlvl: 41, reqLevel: 29, stats: { blockPct: 40, def: 154 } },
      { pieceId: 'orphan_belt', setId: 'set_orphan', baseId: 'war_belt', nameKo: '마그누스의 가죽', nameEn: "Magnus' Skin", qlvl: 41, reqLevel: 37, stats: { ar: 100, fireRes: 15, def: 118 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 생명력 +35 · 방어력 +80', labelEn: '2pc: +35 HP · +80 DEF', stats: { hp: 35, def: 80 } },
      { minPieces: 3, labelKo: '3세트: 힘 +20 · 민첩 +10', labelEn: '3pc: +20 STR · +10 DEX', stats: { str: 20, dex: 10 } },
    ],
    fullBonus: { labelKo: '완성 세트: 생명력 +85 · 모든 저항 +15% · 매찬 +80%', labelEn: 'Full Set: +85 HP · +15% All Res · +80% MF', stats: { hp: 85, allRes: 15, mfPct: 80 } },
  },
  {
    id: 'set_tal_rasha',
    nameKo: '탈 라샤의 수의',
    nameEn: "Tal Rasha's Wrappings",
    pieces: [
      { pieceId: 'tal_orb', setId: 'set_tal_rasha', baseId: 'swirling_crystal', nameKo: '탈 라샤의 잠들지 않는 눈', nameEn: "Tal Rasha's Lidless Eye", qlvl: 26, reqLevel: 65, stats: { fcrPct: 20, spellPct: 38, hp: 57, mp: 77, ene: 10 } },
      { pieceId: 'tal_helm', setId: 'set_tal_rasha', baseId: 'death_mask', nameKo: '탈 라샤의 호라드림 관모', nameEn: "Tal Rasha's Horadric Crest", qlvl: 26, reqLevel: 66, stats: { lifeStealPct: 10, manaStealPct: 10, def: 125, hp: 60, mp: 30, allRes: 15 } },
      { pieceId: 'tal_armor', setId: 'set_tal_rasha', baseId: 'archon_plate', nameKo: '탈 라샤의 보호', nameEn: "Tal Rasha's Guardianship", qlvl: 26, reqLevel: 71, iconUrl: '/dia-assets/items/arm_vipermagi.png', stats: { def: 910, coldRes: 40, lightRes: 40, fireRes: 40, mfPct: 88, reqPct: -60 } },
      { pieceId: 'tal_belt', setId: 'set_tal_rasha', baseId: 'spiderweb_sash', nameKo: '탈 라샤의 고운 띠', nameEn: "Tal Rasha's Fine-Spun Cloth", qlvl: 26, reqLevel: 53, stats: { dex: 20, mp: 30, def: 98, mfPct: 15 } },
      { pieceId: 'tal_amulet', setId: 'set_tal_rasha', baseId: 'amulet', nameKo: '탈 라샤의 판결', nameEn: "Tal Rasha's Adjudication", qlvl: 26, reqLevel: 67, iconUrl: '/dia-assets/items/amulet_kaleidoscope.png', stats: { allSkills: 2, hp: 50, mp: 42, lightRes: 33 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 시전 속도 +10% · 생명력 회복', labelEn: '2pc: +10% FCR · Life Regen', stats: { fcrPct: 10, hp: 25 } },
      { minPieces: 3, labelKo: '3세트: 매직 아이템 발견 확률 +65% · 시전 속도 +10%', labelEn: '3pc: +65% MF · +10% FCR', stats: { mfPct: 65, fcrPct: 10 } },
      { minPieces: 4, labelKo: '4세트: 타격 회복 속도 +25% · 주문 위력 +25%', labelEn: '4pc: +25% FHR · +25% Spell Power', stats: { fhrPct: 25, spellPct: 25 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 모든 저항 +50% · 생명력 +150 · 방어력 +150 (황금 오라)', labelEn: 'Full Set: +3 All Skills · +50% All Res · +150 HP · +150 DEF', stats: { allSkills: 3, allRes: 50, hp: 150, def: 150 } },
  },
  {
    id: 'set_ik',
    nameKo: '불멸왕',
    nameEn: 'Immortal King',
    pieces: [
      { pieceId: 'ik_helm', setId: 'set_ik', baseId: 'great_helm', nameKo: '불멸왕의 의지', nameEn: "Immortal King's Will", qlvl: 37, reqLevel: 47, maxSockets: 2, stats: { def: 170, mfPct: 37, gfPct: 37 } },
      { pieceId: 'ik_weapon', setId: 'set_ik', baseId: 'thunder_maul', nameKo: '불멸왕의 파석추', nameEn: "Immortal King's Stone Crusher", qlvl: 37, reqLevel: 76, maxSockets: 2, indestructible: true, stats: { iasPct: 40, edPct: 200, atk: 155, cbPct: 38, indestructible: true } } as any,
      { pieceId: 'ik_armor', setId: 'set_ik', baseId: 'sacred_armor', nameKo: '불멸왕의 영혼 우리', nameEn: "Immortal King's Soul Cage", qlvl: 37, reqLevel: 76, stats: { allSkills: 2, def: 1001, poisonRes: 50, fhrPct: 25 } },
      { pieceId: 'ik_belt', setId: 'set_ik', baseId: 'war_belt', nameKo: '불멸왕의 장식띠', nameEn: "Immortal King's Detail", qlvl: 37, reqLevel: 29, stats: { str: 25, fireRes: 28, lightRes: 31, def: 89 } },
      { pieceId: 'ik_gloves', setId: 'set_ik', baseId: 'heavy_bracers', nameKo: '불멸왕의 대장간', nameEn: "Immortal King's Forge", qlvl: 37, reqLevel: 30, stats: { str: 20, dex: 20, def: 112 } },
      { pieceId: 'ik_boots', setId: 'set_ik', baseId: 'war_boots', nameKo: '불멸왕의 기둥', nameEn: "Immortal King's Pillar", qlvl: 37, reqLevel: 31, stats: { frwPct: 40, ar: 110, hp: 44, def: 124 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 명중률 +125 · 공격 속도 +25%', labelEn: '2pc: +125 AR · +25% IAS', stats: { ar: 125, iasPct: 25 } },
      { minPieces: 3, labelKo: '3세트: 생명력 흡수 +10% · 마나 흡수 +10%', labelEn: '3pc: +10% Dual Leech', stats: { lifeStealPct: 10, manaStealPct: 10 } },
      { minPieces: 4, labelKo: '4세트: 물리 피해 감소 +20% · 원소 공격력 +65', labelEn: '4pc: +20% DR · +65 Elemental ATK', stats: { drPct: 20, atk: 65 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 생명력 +150 · 모든 저항 +50% (불멸왕 황금 오라)', labelEn: 'Full Set: +3 All Skills · +150 HP · +50% All Res', stats: { allSkills: 3, hp: 150, allRes: 50 } },
  },
  {
    id: 'set_trang_oul',
    nameKo: '트랑울의 화신',
    nameEn: "Trang-Oul's Avatar",
    pieces: [
      { pieceId: 'trang_helm', setId: 'set_trang_oul', baseId: 'bone_visage', nameKo: '트랑울의 허울', nameEn: "Trang-Oul's Guise", qlvl: 32, reqLevel: 65, stats: { fhrPct: 25, def: 235, mp: 150 } },
      { pieceId: 'trang_armor', setId: 'set_trang_oul', baseId: 'archon_plate', nameKo: '트랑울의 비늘', nameEn: "Trang-Oul's Scales", qlvl: 32, reqLevel: 49, stats: { allSkills: 2, frwPct: 40, def: 857, poisonRes: 40, reqPct: -40 } },
      { pieceId: 'trang_shield', setId: 'set_trang_oul', baseId: 'hierophant_trophy', nameKo: '트랑울의 날개', nameEn: "Trang-Oul's Wing", qlvl: 32, reqLevel: 54, stats: { allSkills: 2, blockPct: 30, str: 25, dex: 15, fireRes: 42, poisonRes: 40, def: 185 } },
      { pieceId: 'trang_gloves', setId: 'set_trang_oul', baseId: 'heavy_bracers', nameKo: '트랑울의 발톱', nameEn: "Trang-Oul's Claws", qlvl: 32, reqLevel: 45, stats: { fcrPct: 20, spellPct: 25, coldRes: 30, def: 74 } },
      { pieceId: 'trang_belt', setId: 'set_trang_oul', baseId: 'mithril_coil', nameKo: '트랑울의 노끈', nameEn: "Trang-Oul's Girth", qlvl: 32, reqLevel: 47, stats: { hp: 66, mp: 40, def: 152, cannotBeFrozen: true } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 마나 재생 · 시전 속도 +15%', labelEn: '2pc: Mana Regen · +15% FCR', stats: { fcrPct: 15, mp: 45 } },
      { minPieces: 3, labelKo: '3세트: 독/원소 주문 위력 +25% · 화염 저항 +25%', labelEn: '3pc: +25% Spell Power · +25% Fire Res', stats: { spellPct: 25, fireRes: 25 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 생명력 흡수 +20% · 모든 저항 +50% · 방어력 +200', labelEn: 'Full Set: +3 All Skills · +20% Life Steal · +50% All Res · +200 DEF', stats: { allSkills: 3, lifeStealPct: 20, allRes: 50, def: 200 } },
  },
  {
    id: 'set_mavina',
    nameKo: '마비나의 전투 찬가',
    nameEn: "M'avina's Battle Hymn",
    pieces: [
      { pieceId: 'mav_helm', setId: 'set_mavina', baseId: 'diadem', nameKo: '마비나의 진실의 눈', nameEn: "M'avina's True Sight", qlvl: 21, reqLevel: 59, stats: { iasPct: 30, def: 210, mp: 25 } },
      { pieceId: 'mav_bow', setId: 'set_mavina', baseId: 'grand_matron_bow', nameKo: '마비나의 활', nameEn: "M'avina's Caster", qlvl: 21, reqLevel: 70, stats: { iasPct: 40, edPct: 188, atk: 58, rangedAtk: 155, ar: 50 } },
      { pieceId: 'mav_armor', setId: 'set_mavina', baseId: 'archon_plate', nameKo: '마비나의 포옹', nameEn: "M'avina's Embrace", qlvl: 21, reqLevel: 70, stats: { allSkills: 2, def: 840, reqPct: -30 } },
      { pieceId: 'mav_gloves', setId: 'set_mavina', baseId: 'gauntlets', nameKo: '마비나의 냉기 손길', nameEn: "M'avina's Icy Clutch", qlvl: 21, reqLevel: 32, stats: { str: 10, dex: 15, atk: 18, rangedAtk: 18, def: 94 } },
      { pieceId: 'mav_belt', setId: 'set_mavina', baseId: 'spiderweb_sash', nameKo: '마비나의 신조', nameEn: "M'avina's Tenet", qlvl: 21, reqLevel: 45, stats: { frwPct: 20, manaStealPct: 5, def: 86 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 힘 +20 · 민첩 +30', labelEn: '2pc: +20 STR · +30 DEX', stats: { str: 20, dex: 30 } },
      { minPieces: 3, labelKo: '3세트: 타격 회복 속도 +30% · 원거리 공격력 +45', labelEn: '3pc: +30% FHR · +45 Ranged ATK', stats: { fhrPct: 30, rangedAtk: 45 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 모든 저항 +50% · 방어력 +100 · 매찬 +100%', labelEn: 'Full Set: +3 All Skills · +50% All Res · +100 DEF · +100% MF', stats: { allSkills: 3, allRes: 50, def: 100, mfPct: 100 } },
  },
  {
    id: 'set_natalya',
    nameKo: '나탈랴의 증오',
    nameEn: "Natalya's Odium",
    pieces: [
      { pieceId: 'nat_helm', setId: 'set_natalya', baseId: 'bone_visage', nameKo: '나탈랴의 토템', nameEn: "Natalya's Totem", qlvl: 22, reqLevel: 59, stats: { def: 265, str: 18, dex: 25, allRes: 18 } },
      { pieceId: 'nat_claw', setId: 'set_natalya', baseId: 'runic_talons', nameKo: '나탈랴의 표식', nameEn: "Natalya's Mark", qlvl: 22, reqLevel: 79, stats: { iasPct: 40, edPct: 200, atk: 120, rangedAtk: 110, ar: 200 } },
      { pieceId: 'nat_armor', setId: 'set_natalya', baseId: 'dusk_shroud', nameKo: '나탈랴의 그림자', nameEn: "Natalya's Shadow", qlvl: 22, reqLevel: 73, maxSockets: 3, stats: { allSkills: 2, def: 680, hp: 75, poisonRes: 25 } },
      { pieceId: 'nat_boots', setId: 'set_natalya', baseId: 'scarabshell_boots', nameKo: '나탈랴의 영혼', nameEn: "Natalya's Soul", qlvl: 22, reqLevel: 25, stats: { frwPct: 40, def: 145, coldRes: 22, lightRes: 22 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 마법 피해 감소 · 치명타 +12%', labelEn: '2pc: +12% Crit', stats: { critPct: 12, drPct: 8 } },
      { minPieces: 3, labelKo: '3세트: 방어력 +200 · 생명력/마나 흡수 +7%', labelEn: '3pc: +200 DEF · +7% Dual Leech', stats: { def: 200, lifeStealPct: 7, manaStealPct: 7 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 모든 저항 +50% · 물리 피해 감소 +30%', labelEn: 'Full Set: +3 All Skills · +50% All Res · +30% DR', stats: { allSkills: 3, allRes: 50, drPct: 30 } },
  },
  {
    id: 'set_aldur',
    nameKo: '알두르의 감시탑',
    nameEn: "Aldur's Watchtower",
    pieces: [
      { pieceId: 'aldur_helm', setId: 'set_aldur', baseId: 'death_mask', nameKo: '알두르의 냉정한 눈길', nameEn: "Aldur's Stony Gaze", qlvl: 29, reqLevel: 36, maxSockets: 2, stats: { fhrPct: 25, coldRes: 45, def: 168 } },
      { pieceId: 'aldur_weapon', setId: 'set_aldur', baseId: 'knout', nameKo: '알두르의 운율', nameEn: "Aldur's Rhythm", qlvl: 29, reqLevel: 42, maxSockets: 3, stats: { iasPct: 30, atk: 78, lifeStealPct: 10, manaStealPct: 5 } },
      { pieceId: 'aldur_armor', setId: 'set_aldur', baseId: 'dusk_shroud', nameKo: '알두르의 기만', nameEn: "Aldur's Deception", qlvl: 29, reqLevel: 76, stats: { allSkills: 1, str: 20, dex: 15, lightRes: 45, def: 825 } },
      { pieceId: 'aldur_boots', setId: 'set_aldur', baseId: 'battle_boots', nameKo: '알두르의 진보', nameEn: "Aldur's Advance", qlvl: 29, reqLevel: 45, stats: { frwPct: 40, hp: 50, fireRes: 48, def: 46 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 명중률 보너스 +150 · 활력 +15', labelEn: '2pc: +150 AR · +15 VIT', stats: { ar: 150, vit: 15 } },
      { minPieces: 3, labelKo: '3세트: 매찬 +50% · 마력 +15 · 민첩 +15', labelEn: '3pc: +50% MF · +15 ENE · +15 DEX', stats: { mfPct: 50, ene: 15, dex: 15 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 피해 +350% · 마나 +150 · 모든 저항 +50%', labelEn: 'Full Set: +3 All Skills · +120% ED · +150 MP · +50% All Res', stats: { allSkills: 3, edPct: 120, mp: 150, allRes: 50 } },
  },
  {
    id: 'set_griswold',
    nameKo: '그리스월드의 유산',
    nameEn: "Griswold's Legacy",
    pieces: [
      { pieceId: 'gris_helm', setId: 'set_griswold', baseId: 'corona', nameKo: '그리스월드의 용맹', nameEn: "Griswold's Valor", qlvl: 44, reqLevel: 69, maxSockets: 2, stats: { def: 275, allRes: 5, mfPct: 28, reqPct: -40 } },
      { pieceId: 'gris_weapon', setId: 'set_griswold', baseId: 'caduceus', nameKo: '그리스월드의 구원', nameEn: "Griswold's Redemption", qlvl: 44, reqLevel: 66, maxSockets: 4, stats: { iasPct: 40, edPct: 225, atk: 125, reqPct: -20 } },
      { pieceId: 'gris_armor', setId: 'set_griswold', baseId: 'archon_plate', nameKo: '그리스월드의 심장', nameEn: "Griswold's Heart", qlvl: 44, reqLevel: 45, maxSockets: 3, stats: { allSkills: 2, def: 940, str: 20, reqPct: -40 } },
      { pieceId: 'gris_shield', setId: 'set_griswold', baseId: 'vortex_shield', nameKo: '그리스월드의 명예', nameEn: "Griswold's Honor", qlvl: 44, reqLevel: 68, maxSockets: 3, stats: { blockPct: 40, def: 315, allRes: 45 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 힘 +20 · 공격력 +25', labelEn: '2pc: +20 STR · +25 ATK', stats: { str: 20, atk: 25 } },
      { minPieces: 3, labelKo: '3세트: 민첩 +30 · 생명력 +150', labelEn: '3pc: +30 DEX · +150 HP', stats: { dex: 30, hp: 150 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +3 · 모든 저항 +50% · 명중률 +200 · 타격 회복 +30%', labelEn: 'Full Set: +3 All Skills · +50% All Res · +200 AR · +30% FHR', stats: { allSkills: 3, allRes: 50, ar: 200, fhrPct: 30 } },
  },
  {
    id: 'set_cow_king',
    nameKo: '카우 킹의 가죽',
    nameEn: "Cow King's Leathers",
    pieces: [
      { pieceId: 'cow_horns', setId: 'set_cow_king', baseId: 'skull_cap', nameKo: '카우 킹의 뿔', nameEn: "Cow King's Horns", qlvl: 20, reqLevel: 25, stats: { def: 128, drPct: 10 } },
      { pieceId: 'cow_hide', setId: 'set_cow_king', baseId: 'quilted_armor', nameKo: '카우 킹의 가죽', nameEn: "Cow King's Hide", qlvl: 20, reqLevel: 18, stats: { def: 165, hp: 30, allRes: 18 } },
      { pieceId: 'cow_hooves', setId: 'set_cow_king', baseId: 'boots', nameKo: '카우 킹의 발굽', nameEn: "Cow King's Hooves", qlvl: 25, reqLevel: 13, stats: { frwPct: 30, dex: 20, mfPct: 25, atk: 15 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 독 저항 +25% · 마법 발견 +20%', labelEn: '2pc: +25% Poison Res · +20% MF', stats: { poisonRes: 25, mfPct: 20 } },
    ],
    fullBonus: { labelKo: '완성 세트: 공속 +30% · 골드 +100% · 마법 발견 +25% · 힘 +20', labelEn: 'Full Set: +30% IAS · +100% GF · +25% MF · +20 STR', stats: { iasPct: 30, gfPct: 100, mfPct: 25, str: 20 } },
  },
  {
    id: 'set_disciples',
    nameKo: '제자 세트',
    nameEn: 'The Disciple',
    pieces: [
      { pieceId: 'disc_gloves', setId: 'set_disciples', baseId: 'bramble_mitts', nameKo: '안수 (Laying of Hands)', nameEn: 'Laying of Hands', qlvl: 39, reqLevel: 63, stats: { iasPct: 20, edPct: 140, fireRes: 50, def: 85 } },
      { pieceId: 'disc_belt', setId: 'set_disciples', baseId: 'mithril_coil', nameKo: '크레덴둠', nameEn: 'Credendum', qlvl: 39, reqLevel: 65, stats: { str: 10, dex: 10, allRes: 15, def: 112 } },
      { pieceId: 'disc_boots', setId: 'set_disciples', baseId: 'battle_boots', nameKo: '죽음의 통행', nameEn: 'Rite of Passage', qlvl: 39, reqLevel: 29, stats: { frwPct: 30, hp: 25, def: 58 } },
      { pieceId: 'disc_amulet', setId: 'set_disciples', baseId: 'amulet', nameKo: '구슬 텔링', nameEn: 'Telling of Beads', qlvl: 39, reqLevel: 30, stats: { allSkills: 1, coldRes: 18, poisonRes: 35 } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 방어력 +150', labelEn: '2pc: +150 Defense', stats: { def: 150 } },
      { minPieces: 3, labelKo: '3세트: 독 저항 +50%', labelEn: '3pc: +50% Poison Res', stats: { poisonRes: 50 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +2 · 모든 저항 +50% · 힘 +10 · 마나 +100', labelEn: 'Full Set: +2 All Skills · +50% All Res · +10 STR · +100 MP', stats: { allSkills: 2, allRes: 50, str: 10, mp: 100 } },
  },
  {
    id: 'set_naj',
    nameKo: '나즈의 고대 흔적',
    nameEn: "Naj's Ancient Vestige",
    pieces: [
      { pieceId: 'naj_circlet', setId: 'set_naj', baseId: 'circlet', nameKo: '나즈의 서클릿', nameEn: "Naj's Circlet", qlvl: 43, reqLevel: 28, stats: { def: 105, str: 15, spellPct: 20 } },
      { pieceId: 'naj_armor', setId: 'set_naj', baseId: 'dusk_shroud', nameKo: '나즈의 라이트 플레이트', nameEn: "Naj's Light Plate", qlvl: 43, reqLevel: 71, stats: { allSkills: 1, def: 780, hp: 65, allRes: 25 } },
      { pieceId: 'naj_staff', setId: 'set_naj', baseId: 'archon_staff', nameKo: '나즈의 수수께끼 지팡이', nameEn: "Naj's Puzzler", qlvl: 43, reqLevel: 78, stats: { allSkills: 1, fcrPct: 30, ene: 35, mp: 70, teleport: true } },
    ],
    partialBonuses: [
      { minPieces: 2, labelKo: '2세트: 생명력 +100 · 방어력 +175', labelEn: '2pc: +100 HP · +175 DEF', stats: { hp: 100, def: 175 } },
    ],
    fullBonus: { labelKo: '완성 세트: 모든 기술 +1 · 모든 저항 +50% · 힘 +20 · 마나 +100', labelEn: 'Full Set: +1 All Skills · +50% All Res · +20 STR · +100 MP', stats: { allSkills: 1, allRes: 50, str: 20, mp: 100 } },
  },
];

export const DIA_D2_SET_MAP: Record<string, DiaD2SetDef> = Object.fromEntries(
  DIA_D2_SETS.map((s) => [s.id, s]),
);

export const ALL_DIA_SET_PIECES: DiaD2SetPieceDef[] = DIA_D2_SETS.flatMap((s) => s.pieces);

/* ============================================================================
 * 3. 40 AUTHENTIC DIABLO II: RESURRECTED RUNEWORDS + EXACT ACTIVATION ENGINE
 * ========================================================================== */

export interface DiaD2RunewordDef {
  id: string;
  nameKo: string;
  nameEn: string;
  runes: string[]; // Exact ordered rune IDs e.g. ['r31', 'r06', 'r30'] for Jah-Ith-Ber (Enigma)
  allowedSubtypes: DiaBaseSubtype[];
  reqLevel: number;
  bonusStats: DiaItemStats; // Added ON TOP OF the individual socketed rune stats!
  highlightKo: string;
  highlightEn: string;
}

const ALL_MELEE_SUBTYPES: DiaBaseSubtype[] = [
  'sword',
  'axe',
  'mace',
  'dagger',
  'polearm',
  'spear',
  'staff',
  'wand',
  'scepter',
  'claw',
];
const ALL_WEAPON_SUBTYPES: DiaBaseSubtype[] = [...ALL_MELEE_SUBTYPES, 'bow', 'orb'];
const ALL_SHIELD_SUBTYPES: DiaBaseSubtype[] = ['shield', 'paladin_shield', 'necro_head'];
const ALL_HELM_SUBTYPES: DiaBaseSubtype[] = ['helm', 'circlet', 'barb_helm', 'druid_pelt'];

export const DIA_D2_RUNEWORDS: DiaD2RunewordDef[] = [
  {
    id: 'rw_stealth',
    nameKo: '잠행',
    nameEn: 'Stealth',
    runes: ['r07', 'r05'], // Tal + Eth
    allowedSubtypes: ['armor'],
    reqLevel: 17,
    bonusStats: { frwPct: 25, fcrPct: 25, fhrPct: 25, dex: 6 },
    highlightKo: '달리기 +25% · 시전 속도 +25% · 타격 회복 +25% · 독 저항 +30%',
    highlightEn: '+25% FRW · +25% FCR · +25% FHR · Poison Res +30%',
  },
  {
    id: 'rw_leaf',
    nameKo: '잎새',
    nameEn: 'Leaf',
    runes: ['r03', 'r08'], // Tir + Ral
    allowedSubtypes: ['staff'],
    reqLevel: 19,
    bonusStats: { allSkills: 3, spellPct: 36, coldRes: 33, def: 40, maek: 2 },
    highlightKo: '화염 기술 +3 · 주문 위력 +36% · 냉기 저항 +33%',
    highlightEn: '+3 Fire Skills · +36% Spell Power · Cold Res +33%',
  },
  {
    id: 'rw_steel',
    nameKo: '강철',
    nameEn: 'Steel',
    runes: ['r03', 'r01'], // Tir + El
    allowedSubtypes: ['sword', 'axe', 'mace'],
    reqLevel: 13,
    bonusStats: { iasPct: 25, edPct: 20, owPct: 50, atk: 6, maek: 2 },
    highlightKo: '공속 +25% · 상처 악화 50% · 명중률 +50',
    highlightEn: '+25% IAS · 50% Open Wounds · +50 Attack Rating',
  },
  {
    id: 'rw_nadir',
    nameKo: '구렁텅이',
    nameEn: 'Nadir',
    runes: ['r04', 'r03'], // Nef + Tir
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 13,
    bonusStats: { edefPct: 50, def: 10, str: 5, maek: 2 },
    highlightKo: '방어력 +50% · 힘 +5 · 적 처치 시 마나',
    highlightEn: '+50% Enhanced Def · +5 STR · +2 Mana after Kill',
  },
  {
    id: 'rw_malice',
    nameKo: '원한',
    nameEn: 'Malice',
    runes: ['r06', 'r01', 'r05'], // Ith + El + Eth
    allowedSubtypes: ALL_MELEE_SUBTYPES,
    reqLevel: 15,
    bonusStats: { edPct: 33, owPct: 100, ar: 50 },
    highlightKo: '상처 악화 100% · 피해 +33%',
    highlightEn: '100% Open Wounds · +33% Enhanced Damage',
  },
  {
    id: 'rw_zephyr',
    nameKo: '서풍',
    nameEn: 'Zephyr',
    runes: ['r09', 'r05'], // Ort + Eth
    allowedSubtypes: ['bow'],
    reqLevel: 21,
    bonusStats: { frwPct: 25, iasPct: 25, edPct: 33, ar: 66, def: 25 },
    highlightKo: '달리기 +25% · 공속 +25% · 피해 +33%',
    highlightEn: '+25% FRW · +25% IAS · +33% Enhanced Damage',
  },
  {
    id: 'rw_lore',
    nameKo: '학식',
    nameEn: 'Lore',
    runes: ['r09', 'r12'], // Ort + Sol
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 27,
    bonusStats: { allSkills: 1, ene: 10, mp: 20 },
    highlightKo: '모든 기술 +1 · 마력 +10 · 번개 저항 +30%',
    highlightEn: '+1 All Skills · +10 Energy · Lightning Res +30%',
  },
  {
    id: 'rw_ancients_pledge',
    nameKo: '고대인의 서약',
    nameEn: "Ancient's Pledge",
    runes: ['r08', 'r09', 'r07'], // Ral + Ort + Tal
    allowedSubtypes: ['shield', 'paladin_shield'],
    reqLevel: 21,
    bonusStats: { edefPct: 50, coldRes: 43, fireRes: 13, lightRes: 13, poisonRes: 13 },
    highlightKo: '냉기 저항 +43% · 화염/번개/독 저항 +48%',
    highlightEn: 'Cold Res +43% · Fire/Light/Poison Res +48%',
  },
  {
    id: 'rw_rhyme',
    nameKo: '각운',
    nameEn: 'Rhyme',
    runes: ['r13', 'r05'], // Shael + Eth
    allowedSubtypes: ALL_SHIELD_SUBTYPES,
    reqLevel: 29,
    bonusStats: { blockPct: 20, allRes: 25, mfPct: 25, gfPct: 50, cannotBeFrozen: true },
    highlightKo: '빙결되지 않음 · 모든 저항 +25% · 매찬 +25%',
    highlightEn: 'Cannot Be Frozen · All Res +25% · +25% MF',
  },
  {
    id: 'rw_edge',
    nameKo: '모서리',
    nameEn: 'Edge',
    runes: ['r03', 'r07', 'r11'], // Tir + Tal + Amn
    allowedSubtypes: ['bow'],
    reqLevel: 25,
    bonusStats: { iasPct: 35, edPct: 120, str: 8, dex: 8, vit: 8, ene: 8 },
    highlightKo: '공속 +35% · 악마/언데드 대량 피해 · 상점 할인',
    highlightEn: '+35% IAS · Massive Demon/Undead Dmg · Vendor Discount',
  },
  {
    id: 'rw_spirit_weapon',
    nameKo: '영혼',
    nameEn: 'Spirit',
    runes: ['r07', 'r10', 'r09', 'r11'], // Tal + Thul + Ort + Amn
    allowedSubtypes: ['sword'],
    reqLevel: 25,
    bonusStats: { allSkills: 2, fcrPct: 33, fhrPct: 55, vit: 22, mp: 105 },
    highlightKo: '모든 기술 +2 · 시전 속도 +33% · 타격 회복 +55% · 마나 +105',
    highlightEn: '+2 All Skills · +33% FCR · +55% FHR · +105 Mana',
  },
  {
    id: 'rw_spirit_shield',
    nameKo: '영혼',
    nameEn: 'Spirit',
    runes: ['r07', 'r10', 'r09', 'r11'], // Tal + Thul + Ort + Amn
    allowedSubtypes: ['shield', 'paladin_shield'],
    reqLevel: 25,
    bonusStats: { allSkills: 2, fcrPct: 35, fhrPct: 55, vit: 22, mp: 108 },
    highlightKo: '모든 기술 +2 · 시전 속도 +35% · 냉/번/독 저항 +35%',
    highlightEn: '+2 All Skills · +35% FCR · Cold/Light/Poison Res +35%',
  },
  {
    id: 'rw_insight',
    nameKo: '통찰',
    nameEn: 'Insight',
    runes: ['r08', 'r03', 'r07', 'r12'], // Ral + Tir + Tal + Sol
    allowedSubtypes: ['polearm', 'staff', 'bow'],
    reqLevel: 27,
    bonusStats: { fcrPct: 35, edPct: 245, ar: 200, critPct: 18, str: 5, dex: 5, vit: 5, ene: 5, mfPct: 23, meditationAura: true },
    highlightKo: '명상 오라 (마나 대폭 재생) · 피해 +245% · 치명타 +18%',
    highlightEn: 'Meditation Aura (Massive Mana Regen) · +245% ED · +18% Crit',
  },
  {
    id: 'rw_smoke',
    nameKo: '연기',
    nameEn: 'Smoke',
    runes: ['r04', 'r17'], // Nef + Lum
    allowedSubtypes: ['armor'],
    reqLevel: 37,
    bonusStats: { fhrPct: 20, edefPct: 75, allRes: 50 },
    highlightKo: '모든 저항 +50% · 방어력 +75% · 타격 회복 +20%',
    highlightEn: 'All Res +50% · +75% Enhanced Def · +20% FHR',
  },
  {
    id: 'rw_hustle_weapon',
    nameKo: '투지',
    nameEn: 'Hustle',
    runes: ['r13', 'r18', 'r02'], // Shael + Ko + Eld
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 39,
    bonusStats: { iasPct: 30, edPct: 195, frwPct: 15 },
    highlightKo: '광신 오라 · 공속 +50% · 피해 +195%',
    highlightEn: 'Fanaticism Aura · +50% IAS · +195% Enhanced Dmg',
  },
  {
    id: 'rw_hustle_armor',
    nameKo: '투지',
    nameEn: 'Hustle',
    runes: ['r13', 'r18', 'r02'], // Shael + Ko + Eld
    allowedSubtypes: ['armor'],
    reqLevel: 39,
    bonusStats: { frwPct: 65, iasPct: 40, allRes: 10 },
    highlightKo: '달리기 +65% · 공속 +40% · 모든 저항 +10%',
    highlightEn: '+65% FRW · +40% IAS · All Res +10%',
  },
  {
    id: 'rw_bulwark',
    nameKo: '방벽',
    nameEn: 'Bulwark',
    runes: ['r13', 'r16', 'r12'], // Shael + Io + Sol
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 35,
    bonusStats: { edefPct: 95, lifeStealPct: 6, hp: 35, drPct: 13 },
    highlightKo: '물리 피해 감소 +17% · 생명력 흡수 6% · 활력 +10',
    highlightEn: '17% Phys DR · 6% Life Leech · +10 Vitality',
  },
  {
    id: 'rw_cure',
    nameKo: '치료',
    nameEn: 'Cure',
    runes: ['r13', 'r16', 'r07'], // Shael + Io + Tal
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 35,
    bonusStats: { edefPct: 95, hp: 30, poisonRes: 25 },
    highlightKo: '정화 오라 · 독 저항 +55% · 타격 회복 +20%',
    highlightEn: 'Cleansing Aura · Poison Res +55% · +20% FHR',
  },
  {
    id: 'rw_hearth',
    nameKo: '난로',
    nameEn: 'Hearth',
    runes: ['r13', 'r16', 'r10'], // Shael + Io + Thul
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 35,
    bonusStats: { edefPct: 85, hp: 25, coldRes: 10, cannotBeFrozen: true },
    highlightKo: '빙결되지 않음 · 냉기 저항 +40% · 타격 회복 +20% · 활력 +10',
    highlightEn: 'Cannot Be Frozen · Cold Res +40% · +20% FHR · +10 VIT',
  },
  {
    id: 'rw_ground',
    nameKo: '대지',
    nameEn: 'Ground',
    runes: ['r13', 'r16', 'r09'], // Shael + Io + Ort
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 35,
    bonusStats: { edefPct: 85, hp: 25, lightRes: 25 },
    highlightKo: '번개 저항 +55% · 타격 회복 +20% · 활력 +10 · 방어력 +85%',
    highlightEn: 'Lightning Res +55% · +20% FHR · +10 VIT · +85% Def',
  },
  {
    id: 'rw_mosaic',
    nameKo: '모자이크',
    nameEn: 'Mosaic',
    runes: ['r23', 'r25', 'r11'], // Mal + Gul + Amn
    allowedSubtypes: ['claw'],
    reqLevel: 53,
    bonusStats: { allSkills: 2, iasPct: 20, edPct: 225, spellPct: 24, lifeStealPct: 7 },
    highlightKo: '무술 충전 50% 비소모(쌍수 100%) · 공속 +20% · 피해 +225% · 모든 기술 +2',
    highlightEn: '50% No Charge Consume (Dual 100%) · +20% IAS · +225% ED · +2 Skills',
  },
  {
    id: 'rw_white',
    nameKo: '순백',
    nameEn: 'White',
    runes: ['r14', 'r16'], // Dol + Io
    allowedSubtypes: ['wand'],
    reqLevel: 35,
    bonusStats: { allSkills: 3, fcrPct: 20, spellPct: 42, mp: 13 },
    highlightKo: '독과 뼈 기술 +3 · 시전 속도 +20% · 주문 위력 +42%',
    highlightEn: '+3 Poison & Bone · +20% FCR · +42% Spell Power',
  },
  {
    id: 'rw_black',
    nameKo: '어둠',
    nameEn: 'Black',
    runes: ['r10', 'r16', 'r04'], // Thul + Io + Nef
    allowedSubtypes: ['mace'],
    reqLevel: 35,
    bonusStats: { iasPct: 15, edPct: 120, cbPct: 40, ar: 200 },
    highlightKo: '강타 확률 40% · 피해 +120% · 공속 +15%',
    highlightEn: '40% Crushing Blow · +120% ED · +15% IAS',
  },
  {
    id: 'rw_honor',
    nameKo: '명예',
    nameEn: 'Honor',
    runes: ['r11', 'r01', 'r06', 'r03', 'r12'], // Amn + El + Ith + Tir + Sol
    allowedSubtypes: ALL_MELEE_SUBTYPES,
    reqLevel: 27,
    bonusStats: { allSkills: 1, edPct: 160, dsPct: 25, ar: 200, str: 10 },
    highlightKo: '모든 기술 +1 · 피해 +160% · 치명적 공격 +25% · 피흡 7%',
    highlightEn: '+1 All Skills · +160% ED · 25% Deadly Strike · 7% LL',
  },
  {
    id: 'rw_memory',
    nameKo: '기억',
    nameEn: 'Memory',
    runes: ['r17', 'r16', 'r12', 'r05'], // Lum + Io + Sol + Eth
    allowedSubtypes: ['staff'],
    reqLevel: 37,
    bonusStats: { allSkills: 3, fcrPct: 33, spellPct: 45, mp: 60, edefPct: 50 },
    highlightKo: '원소술사 기술 +3 · 시전 속도 +33% · 마력 보호막 강화',
    highlightEn: '+3 Sorceress Skills · +33% FCR · Energy Shield Boost',
  },
  {
    id: 'rw_treachery',
    nameKo: '배신',
    nameEn: 'Treachery',
    runes: ['r13', 'r10', 'r20'], // Shael + Thul + Lem
    allowedSubtypes: ['armor'],
    reqLevel: 43,
    bonusStats: { allSkills: 2, iasPct: 45, drPct: 15, allRes: 30 },
    highlightKo: '공속 +45% · 흐리기 발동(저항 +30%/피해감소 15%)',
    highlightEn: '+45% IAS · Procs Fade (All Res +30% / 15% Phys DR)',
  },
  {
    id: 'rw_lawbringer',
    nameKo: '집행자',
    nameEn: 'Lawbringer',
    runes: ['r11', 'r20', 'r18'], // Amn + Lem + Ko
    allowedSubtypes: ['sword', 'mace', 'scepter'],
    reqLevel: 43,
    bonusStats: { atk: 75, def: 220, lifeStealPct: 4, critPct: 10 },
    highlightKo: '성역 오라 & 노화 발동 · 원소 피해 +75',
    highlightEn: 'Sanctuary Aura & Decrepify Proc · +75 Elem Dmg',
  },
  {
    id: 'rw_crescent_moon',
    nameKo: '초승달',
    nameEn: 'Crescent Moon',
    runes: ['r13', 'r22', 'r03'], // Shael + Um + Tir
    allowedSubtypes: ['axe', 'sword', 'polearm'],
    reqLevel: 47,
    bonusStats: { edPct: 210, spellPct: 35, atk: 40 },
    highlightKo: '적 번개 저항 -35% · 전자기장 발동 · 공속 +20%',
    highlightEn: '-35% Enemy Light Res · Static Field Proc · +20% IAS',
  },
  {
    id: 'rw_obedience',
    nameKo: '순종',
    nameEn: 'Obedience',
    runes: ['r15', 'r18', 'r10', 'r05', 'r19'], // Hel + Ko + Thul + Eth + Fal
    allowedSubtypes: ['polearm', 'spear'],
    reqLevel: 41,
    bonusStats: { fhrPct: 40, edPct: 370, cbPct: 40, def: 250, allRes: 26 },
    highlightKo: '피해 +370% · 강타 40% · 모든 저항 +26%',
    highlightEn: '+370% ED · 40% Crushing Blow · All Res +26%',
  },
  {
    id: 'rw_duress',
    nameKo: '협박',
    nameEn: 'Duress',
    runes: ['r13', 'r22', 'r10'], // Shael + Um + Thul
    allowedSubtypes: ['armor'],
    reqLevel: 47,
    bonusStats: { fhrPct: 20, edPct: 18, cbPct: 15, owPct: 33, edefPct: 180 },
    highlightKo: '강타 15% · 상처 악화 33% · 방어력 +180% · 모든 저항 +15%',
    highlightEn: '15% CB · 33% Open Wounds · +180% Def · All Res +15%',
  },
  {
    id: 'rw_sanctuary',
    nameKo: '성역',
    nameEn: 'Sanctuary',
    runes: ['r18', 'r18', 'r23'], // Ko + Ko + Mal
    allowedSubtypes: ['shield', 'paladin_shield'],
    reqLevel: 49,
    bonusStats: { fhrPct: 20, blockPct: 20, edefPct: 150, allRes: 62 },
    highlightKo: '모든 저항 +62% · 민첩 +20 · 막기 확률 +20%',
    highlightEn: 'All Res +62% · +20 DEX · +20% Block Chance',
  },
  {
    id: 'rw_splendor',
    nameKo: '광채',
    nameEn: 'Splendor',
    runes: ['r05', 'r17'], // Eth + Lum
    allowedSubtypes: ALL_SHIELD_SUBTYPES,
    reqLevel: 37,
    bonusStats: { allSkills: 1, fcrPct: 10, blockPct: 20, edefPct: 85, mfPct: 20, gfPct: 50 },
    highlightKo: '모든 기술 +1 · 시전 속도 +10% · 매찬 +20%',
    highlightEn: '+1 All Skills · +10% FCR · +20% MF',
  },
  {
    id: 'rw_hoto',
    nameKo: '참나무의 심장',
    nameEn: 'Heart of the Oak',
    runes: ['r18', 'r26', 'r21', 'r10'], // Ko + Vex + Pul + Thul
    allowedSubtypes: ['mace', 'staff'],
    reqLevel: 55,
    bonusStats: { allSkills: 3, fcrPct: 40, spellPct: 35, mp: 45, allRes: 38 },
    highlightKo: '모든 기술 +3 · 시전 속도 +40% · 모든 저항 +38%',
    highlightEn: '+3 All Skills · +40% FCR · All Res +38%',
  },
  {
    id: 'rw_cta',
    nameKo: '소집',
    nameEn: 'Call to Arms',
    runes: ['r11', 'r08', 'r23', 'r24', 'r27'], // Amn + Ral + Mal + Ist + Ohm
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 57,
    bonusStats: { allSkills: 2, iasPct: 40, edPct: 235, hp: 145, mp: 85 },
    highlightKo: '전투 지시/전투 명령(생명력·마나 대폭 증가) · 모든 기술 +2',
    highlightEn: 'Battle Orders / Command (Huge HP & Mana) · +2 Skills',
  },
  {
    id: 'rw_grief',
    nameKo: '슬픔',
    nameEn: 'Grief',
    runes: ['r05', 'r03', 'r28', 'r23', 'r08'], // Eth + Tir + Lo + Mal + Ral
    allowedSubtypes: ['sword', 'axe'],
    reqLevel: 59,
    bonusStats: { iasPct: 38, atk: 390, lifeStealPct: 4, ar: 200, laek: 12, enemyPoisonRes: 22 },
    highlightKo: '고정 물리 피해 +390 · 공속 +38% · 치명적 공격 +20% · 적 독 저항 -22%',
    highlightEn: '+390 Flat Dmg · +38% IAS · 20% Deadly Strike · -22% Enemy Psn Res',
  },
  {
    id: 'rw_fortitude_weapon',
    nameKo: '인내',
    nameEn: 'Fortitude',
    runes: ['r01', 'r12', 'r14', 'r28'], // El + Sol + Dol + Lo
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 59,
    bonusStats: { fcrPct: 25, edPct: 300, edefPct: 200, hp: 95, allRes: 28 },
    highlightKo: '피해 +300% · 치명적 공격 +20% · 모든 저항 +28%',
    highlightEn: '+300% ED · 20% Deadly Strike · All Res +28%',
  },
  {
    id: 'rw_fortitude_armor',
    nameKo: '인내',
    nameEn: 'Fortitude',
    runes: ['r01', 'r12', 'r14', 'r28'], // El + Sol + Dol + Lo
    allowedSubtypes: ['armor'],
    reqLevel: 59,
    bonusStats: { fcrPct: 25, edPct: 300, edefPct: 200, hp: 105, allRes: 28 },
    highlightKo: '피해 +300% · 방어력 +200% · 생명력 +105 · 모든 저항 +28%',
    highlightEn: '+300% ED · +200% Def · +105 Life · All Res +28%',
  },
  {
    id: 'rw_enigma',
    nameKo: '수수께끼',
    nameEn: 'Enigma',
    runes: ['r31', 'r06', 'r30'], // Jah + Ith + Ber
    allowedSubtypes: ['armor'],
    reqLevel: 65,
    bonusStats: { allSkills: 2, frwPct: 45, def: 765, str: 58, mfPct: 75, teleport: true, laek: 14 },
    highlightKo: '순간이동 +1 · 모든 기술 +2 · 달리기 +45% · 힘 +58 · 처생 +14 · 매찬 +75%',
    highlightEn: '+1 Teleport · +2 Skills · +45% FRW · +58 STR · +14 LAEK · +75% MF',
  },
  {
    id: 'rw_chains_of_honor',
    nameKo: '명예의 굴레',
    nameEn: 'Chains of Honor',
    runes: ['r14', 'r22', 'r30', 'r24'], // Dol + Um + Ber + Ist
    allowedSubtypes: ['armor'],
    reqLevel: 63,
    bonusStats: { allSkills: 2, edPct: 90, lifeStealPct: 8, edefPct: 70, str: 20, allRes: 50 },
    highlightKo: '모든 기술 +2 · 모든 저항 +65% · 생명력 흡수 8% · 물리감소 8%',
    highlightEn: '+2 All Skills · All Res +65% · 8% Life Leech · 8% Phys DR',
  },
  {
    id: 'rw_infinity',
    nameKo: '무한',
    nameEn: 'Infinity',
    runes: ['r30', 'r23', 'r30', 'r24'], // Ber + Mal + Ber + Ist
    allowedSubtypes: ['polearm', 'spear'],
    reqLevel: 63,
    bonusStats: { frwPct: 35, edPct: 305, spellPct: 50, enemyLightRes: 50, vit: 35, convictionAura: true },
    highlightKo: 'Lv.12 선고 오라(적 저항 대폭 하락) · 강타 40% · 피해 +305%',
    highlightEn: 'Lv.12 Conviction Aura (-Enemy Res) · 40% CB · +305% ED',
  },
  {
    id: 'rw_exile',
    nameKo: '추방',
    nameEn: 'Exile',
    runes: ['r26', 'r27', 'r24', 'r14'], // Vex + Ohm + Ist + Dol
    allowedSubtypes: ['paladin_shield'],
    reqLevel: 57,
    bonusStats: { blockPct: 30, edefPct: 245, lifeStealPct: 12, indestructible: true },
    highlightKo: '인내 오라 · 생명력 추출 · 내구도 자동 회복 · 방어력 +245%',
    highlightEn: 'Defiance Aura · Life Tap · Self-Repair · +245% Def',
  },
  {
    id: 'rw_faith',
    nameKo: '신념',
    nameEn: 'Faith',
    runes: ['r27', 'r31', 'r20', 'r02'], // Ohm + Jah + Lem + Eld
    allowedSubtypes: ['bow'],
    reqLevel: 65,
    bonusStats: { allSkills: 2, edPct: 280, iasPct: 35, ar: 300, allRes: 15 },
    highlightKo: 'Lv.15 광신 오라 · 피해 +330% · 모든 기술 +2 · 모든 저항 +15%',
    highlightEn: 'Lv.15 Fanaticism Aura · +330% ED · +2 Skills · All Res +15%',
  },
  {
    id: 'rw_botd',
    nameKo: '죽어가는 자의 숨결',
    nameEn: 'Breath of the Dying',
    runes: ['r26', 'r15', 'r01', 'r02', 'r33', 'r05'], // Vex + Hel + El + Eld + Zod + Eth
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 69,
    bonusStats: { iasPct: 60, edPct: 385, lifeStealPct: 14, str: 30, dex: 30, vit: 30, ene: 30 },
    highlightKo: '파괴 불가 · 공속 +60% · 피해 +385% · 모든 능력치 +30 · 듀얼 흡수',
    highlightEn: 'Indestructible · +60% IAS · +385% ED · +30 All Stats · Dual Leech',
  },
  // --- ADDITIONAL CLASSIC LoD & D2R RUNEWORDS ---
  {
    id: 'rw_strength',
    nameKo: '힘',
    nameEn: 'Strength',
    runes: ['r11', 'r03'], // Amn + Tir
    allowedSubtypes: ALL_MELEE_SUBTYPES,
    reqLevel: 25,
    bonusStats: { edPct: 35, cbPct: 25, str: 20, vit: 10, lifeStealPct: 7 },
    highlightKo: '강타 25% · 힘 +20 · 활력 +10 · 생명력 흡수 7%',
    highlightEn: '25% Crushing Blow · +20 STR · +10 VIT · 7% Life Leech',
  },
  {
    id: 'rw_kings_grace',
    nameKo: '왕의 은총',
    nameEn: "King's Grace",
    runes: ['r11', 'r08', 'r10'], // Amn + Ral + Thul
    allowedSubtypes: ['sword', 'scepter'],
    reqLevel: 25,
    bonusStats: { edPct: 100, ar: 150, lifeStealPct: 7, atk: 12 },
    highlightKo: '피해 +100% · 악마/언데드 추가 피해 · 명중률 +150',
    highlightEn: '+100% ED · Bonus Demon/Undead Dmg · +150 Attack Rating',
  },
  {
    id: 'rw_radiance',
    nameKo: '광휘',
    nameEn: 'Radiance',
    runes: ['r04', 'r12', 'r06'], // Nef + Sol + Ith
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 27,
    bonusStats: { edefPct: 75, ene: 10, vit: 10, mp: 33, drPct: 4 },
    highlightKo: '방어력 +75% · 마력 +10 · 활력 +10 · 마나 +33',
    highlightEn: '+75% Def · +10 Energy · +10 VIT · +33 Mana',
  },
  {
    id: 'rw_temper',
    nameKo: '담금질',
    nameEn: 'Temper',
    runes: ['r13', 'r16', 'r08'], // Shael + Io + Ral
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 35,
    bonusStats: { edefPct: 95, fhrPct: 20, vit: 10, hp: 35, fireRes: 25 },
    highlightKo: '화염 흡수 & 저항 +55% · 타격 회복 +20% · 활력 +10',
    highlightEn: 'Fire Absorb & Res +55% · +20% FHR · +10 VIT',
  },
  {
    id: 'rw_wisdom',
    nameKo: '지혜',
    nameEn: 'Wisdom',
    runes: ['r21', 'r06', 'r02'], // Pul + Ith + Eld
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 45,
    bonusStats: { ar: 180, ene: 10, manaStealPct: 6, cannotBeFrozen: true, edefPct: 30 },
    highlightKo: '관통 공격 +33% · 빙결되지 않음 · 마나 흡수 6%',
    highlightEn: '33% Piercing Attack · Cannot Be Frozen · 6% Mana Leech',
  },
  {
    id: 'rw_flickering_flame',
    nameKo: '꺼져가는 불길',
    nameEn: 'Flickering Flame',
    runes: ['r04', 'r21', 'r26'], // Nef + Pul + Vex
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 55,
    bonusStats: { allSkills: 3, spellPct: 35, enemyFireRes: 15, edefPct: 30, mp: 65, fireRes: 10 },
    highlightKo: '화염 기술 +3 · 화염 저항 오라 · 적 화염 저항 -15%',
    highlightEn: '+3 Fire Skills · Resist Fire Aura · -15% Enemy Fire Res',
  },
  {
    id: 'rw_metamorphosis',
    nameKo: '탈태',
    nameEn: 'Metamorphosis',
    runes: ['r16', 'r32', 'r19'], // Io + Cham + Fal
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 67,
    bonusStats: { allSkills: 2, edefPct: 75, str: 10, vit: 10, cbPct: 25, drPct: 12, cannotBeFrozen: true },
    highlightKo: '변신 기술 +5 · 강타 25% · 빙결되지 않음 · 물리 피해 감소 12%',
    highlightEn: '+5 Shape Shifting · 25% CB · Cannot Be Frozen · 12% Phys DR',
  },
  {
    id: 'rw_lionheart',
    nameKo: '사자심장',
    nameEn: 'Lionheart',
    runes: ['r15', 'r17', 'r19'], // Hel + Lum + Fal
    allowedSubtypes: ['armor'],
    reqLevel: 41,
    bonusStats: { edPct: 20, str: 25, dex: 15, vit: 20, hp: 50, allRes: 30, reqPct: -15 },
    highlightKo: '힘 +25 · 활력 +20 · 민첩 +15 · 모든 저항 +30%',
    highlightEn: '+25 STR · +20 VIT · +15 DEX · All Res +30%',
  },
  {
    id: 'rw_peace',
    nameKo: '평화',
    nameEn: 'Peace',
    runes: ['r13', 'r10', 'r11'], // Shael + Thul + Amn
    allowedSubtypes: ['armor'],
    reqLevel: 29,
    bonusStats: { allSkills: 2, fhrPct: 20, critPct: 12, coldRes: 30 },
    highlightKo: '아마존 기술 +2 · 치명적 공격 발동 · 타격 회복 +20%',
    highlightEn: '+2 Amazon Skills · Critical Strike Proc · +20% FHR',
  },
  {
    id: 'rw_myth',
    nameKo: '신화',
    nameEn: 'Myth',
    runes: ['r15', 'r11', 'r04'], // Hel + Amn + Nef
    allowedSubtypes: ['armor'],
    reqLevel: 25,
    bonusStats: { allSkills: 2, def: 45, reqPct: -15 },
    highlightKo: '야만용사 기술 +2 · 타격 시 울부짖음 발동',
    highlightEn: '+2 Barbarian Skills · Procs Taunt / Howl on Hit',
  },
  {
    id: 'rw_rain',
    nameKo: '비',
    nameEn: 'Rain',
    runes: ['r09', 'r23', 'r06'], // Ort + Mal + Ith
    allowedSubtypes: ['armor'],
    reqLevel: 49,
    bonusStats: { allSkills: 2, mp: 125, lightRes: 30 },
    highlightKo: '드루이드 기술 +2 · 마나 +125 · 회오리 갑옷 발동',
    highlightEn: '+2 Druid Skills · +125 Mana · Procs Cyclone Armor',
  },
  {
    id: 'rw_bone',
    nameKo: '뼈',
    nameEn: 'Bone',
    runes: ['r12', 'r22', 'r22'], // Sol + Um + Um
    allowedSubtypes: ['armor'],
    reqLevel: 47,
    bonusStats: { allSkills: 2, mp: 120, allRes: 30, drPct: 7 },
    highlightKo: '강령술사 기술 +2 · 모든 저항 +30% · 뼈 갑옷 발동',
    highlightEn: '+2 Necromancer Skills · All Res +30% · Procs Bone Armor',
  },
  {
    id: 'rw_enlightenment',
    nameKo: '깨달음',
    nameEn: 'Enlightenment',
    runes: ['r21', 'r08', 'r12'], // Pul + Ral + Sol
    allowedSubtypes: ['armor'],
    reqLevel: 45,
    bonusStats: { allSkills: 2, spellPct: 24, edefPct: 30, fireRes: 30 },
    highlightKo: '원소술사 기술 +2 · 온기 +1 · 주문 위력 +24%',
    highlightEn: '+2 Sorceress Skills · +1 Warmth · +24% Spell Power',
  },
  {
    id: 'rw_principle',
    nameKo: '원칙',
    nameEn: 'Principle',
    runes: ['r08', 'r25', 'r02'], // Ral + Gul + Eld
    allowedSubtypes: ['armor'],
    reqLevel: 53,
    bonusStats: { allSkills: 2, hp: 125, fireRes: 30 },
    highlightKo: '성기사 기술 +2 · 생명력 +125 · 신성한 빛줄기 발동',
    highlightEn: '+2 Paladin Skills · +125 Life · Procs Holy Bolt',
  },
  {
    id: 'rw_prudence',
    nameKo: '신중',
    nameEn: 'Prudence',
    runes: ['r23', 'r03'], // Mal + Tir
    allowedSubtypes: ['armor'],
    reqLevel: 49,
    bonusStats: { fhrPct: 25, edefPct: 160, allRes: 30, drPct: 10 },
    highlightKo: '방어력 +160% · 모든 저항 +30% · 내구도 자동 회복',
    highlightEn: '+160% Def · All Res +30% · Self-Repair',
  },
  {
    id: 'rw_gloom',
    nameKo: '어스름',
    nameEn: 'Gloom',
    runes: ['r19', 'r22', 'r21'], // Fal + Um + Pul
    allowedSubtypes: ['armor'],
    reqLevel: 47,
    bonusStats: { fhrPct: 10, edefPct: 230, str: 10, allRes: 45 },
    highlightKo: '방어력 +230% · 모든 저항 +45% · 피격 시 흐린 시야',
    highlightEn: '+230% Def · All Res +45% · Procs Dim Vision on Struck',
  },
  {
    id: 'rw_stone',
    nameKo: '돌',
    nameEn: 'Stone',
    runes: ['r13', 'r22', 'r21', 'r17'], // Shael + Um + Pul + Lum
    allowedSubtypes: ['armor'],
    reqLevel: 47,
    bonusStats: { fhrPct: 60, edefPct: 270, str: 16, vit: 16, ene: 10, allRes: 15 },
    highlightKo: '타격 회복 +60% · 방어력 +270% · 클레이 골렘 충전',
    highlightEn: '+60% FHR · +270% Def · Clay Golem Charges',
  },
  {
    id: 'rw_melody',
    nameKo: '선율',
    nameEn: 'Melody',
    runes: ['r13', 'r18', 'r04'], // Shael + Ko + Nef
    allowedSubtypes: ['bow'],
    reqLevel: 39,
    bonusStats: { allSkills: 3, iasPct: 20, edPct: 50, dex: 10 },
    highlightKo: '활과 쇠뇌 기술 +3 · 공속 +20% · 피해 +50%',
    highlightEn: '+3 Bow & Crossbow · +20% IAS · +50% ED',
  },
  {
    id: 'rw_harmony',
    nameKo: '조화',
    nameEn: 'Harmony',
    runes: ['r03', 'r06', 'r12', 'r18'], // Tir + Ith + Sol + Ko
    allowedSubtypes: ['bow'],
    reqLevel: 39,
    bonusStats: { edPct: 245, frwPct: 36, atk: 55, dex: 10 },
    highlightKo: '원기 오라 (이동속도 +36%) · 피해 +245% · 원소 피해 추가',
    highlightEn: 'Vigor Aura (+36% FRW) · +245% ED · Bonus Elem Dmg',
  },
  {
    id: 'rw_mist',
    nameKo: '안개',
    nameEn: 'Mist',
    runes: ['r32', 'r13', 'r25', 'r10', 'r06'], // Cham + Shael + Gul + Thul + Ith
    allowedSubtypes: ['bow'],
    reqLevel: 67,
    bonusStats: { allSkills: 3, iasPct: 20, edPct: 355, critPct: 14, vit: 24, allRes: 40 },
    highlightKo: '집중 오라 · 모든 기술 +3 · 관통 100% · 모든 저항 +40%',
    highlightEn: 'Concentration Aura · +3 Skills · 100% Pierce · All Res +40%',
  },
  {
    id: 'rw_ice',
    nameKo: '얼음',
    nameEn: 'Ice',
    runes: ['r11', 'r13', 'r31', 'r28'], // Amn + Shael + Jah + Lo
    allowedSubtypes: ['bow'],
    reqLevel: 65,
    bonusStats: { iasPct: 20, edPct: 195, spellPct: 30, lifeStealPct: 7, dsPct: 20 },
    highlightKo: '신성한 빙결 오라 · 냉기 기술 피해 +30% · 서리 회오리 발동',
    highlightEn: 'Holy Freeze Aura · +30% Cold Skill Dmg · Procs Frost Nova',
  },
  {
    id: 'rw_wrath',
    nameKo: '진노',
    nameEn: 'Wrath',
    runes: ['r21', 'r17', 'r30', 'r23'], // Pul + Lum + Ber + Mal
    allowedSubtypes: ['bow'],
    reqLevel: 63,
    bonusStats: { edPct: 300, cbPct: 20, ene: 10, cannotBeFrozen: true },
    highlightKo: '노화 저주 발동 · 악마/언데드 대량 피해 · 강타 20%',
    highlightEn: 'Procs Decrepify · Huge Demon/Undead Dmg · 20% CB',
  },
  {
    id: 'rw_brand',
    nameKo: '낙인',
    nameEn: 'Brand',
    runes: ['r31', 'r28', 'r23', 'r25'], // Jah + Lo + Mal + Gul
    allowedSubtypes: ['bow'],
    reqLevel: 65,
    bonusStats: { edPct: 310, dsPct: 20, ar: 250 },
    highlightKo: '타격 시 뼈 창 발동 · 피해 증폭 발동 · 피해 +310%',
    highlightEn: 'Procs Bone Spear & Amplify Dmg · +310% ED',
  },
  {
    id: 'rw_passion',
    nameKo: '열정',
    nameEn: 'Passion',
    runes: ['r14', 'r09', 'r02', 'r20'], // Dol + Ort + Eld + Lem
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 43,
    bonusStats: { iasPct: 25, edPct: 195, ar: 120, gfPct: 75 },
    highlightKo: '열의 +1 · 광폭화 +1 · 공속 +25% · 피해 +195%',
    highlightEn: '+1 Zeal · +1 Berserk · +25% IAS · +195% ED',
  },
  {
    id: 'rw_oath',
    nameKo: '서약',
    nameEn: 'Oath',
    runes: ['r13', 'r21', 'r23', 'r17'], // Shael + Pul + Mal + Lum
    allowedSubtypes: ['sword', 'axe', 'mace'],
    reqLevel: 49,
    bonusStats: { iasPct: 50, edPct: 295, ene: 10, indestructible: true },
    highlightKo: '파괴 불가 · 공속 +50% · 피해 +295% · 뼈 영혼 발동',
    highlightEn: 'Indestructible · +50% IAS · +295% ED · Procs Bone Spirit',
  },
  {
    id: 'rw_voice_of_reason',
    nameKo: '이성의 목소리',
    nameEn: 'Voice of Reason',
    runes: ['r20', 'r18', 'r01', 'r02'], // Lem + Ko + El + Eld
    allowedSubtypes: ['sword', 'mace'],
    reqLevel: 43,
    bonusStats: { edPct: 240, spellPct: 24, dex: 10, cannotBeFrozen: true },
    highlightKo: '얼음 보주 & 얼음 작렬 발동 · 적 냉기 저항 -24% · 빙결 방지',
    highlightEn: 'Procs Frozen Orb & Ice Blast · -24% Enemy Cold Res · CBF',
  },
  {
    id: 'rw_rift',
    nameKo: '균열',
    nameEn: 'Rift',
    runes: ['r15', 'r18', 'r20', 'r25'], // Hel + Ko + Lem + Gul
    allowedSubtypes: ['polearm', 'scepter'],
    reqLevel: 53,
    bonusStats: { spellPct: 35, str: 8, dex: 18, vit: 8, ene: 8, reqPct: -20 },
    highlightKo: '타격 시 Lv.21 얼음 보주 발동 · 모든 능력치 +8 · 원소 피해',
    highlightEn: 'Procs Lv.21 Frozen Orb on Attack · +8 All Stats · Elem Dmg',
  },
  {
    id: 'rw_unbending_will',
    nameKo: '불굴의 의지',
    nameEn: 'Unbending Will',
    runes: ['r19', 'r16', 'r06', 'r02', 'r01', 'r15'], // Fal + Io + Ith + Eld + El + Hel
    allowedSubtypes: ['sword'],
    reqLevel: 41,
    bonusStats: { allSkills: 2, iasPct: 30, edPct: 335, lifeStealPct: 9, str: 10, vit: 10, drPct: 8 },
    highlightKo: '전투 기술 +3 · 공속 +30% · 피해 +335% · 생명력 흡수 9%',
    highlightEn: '+3 Combat Skills · +30% IAS · +335% ED · 9% Life Leech',
  },
  {
    id: 'rw_obsession',
    nameKo: '집착',
    nameEn: 'Obsession',
    runes: ['r33', 'r24', 'r20', 'r17', 'r16', 'r04'], // Zod + Ist + Lem + Lum + Io + Nef
    allowedSubtypes: ['staff'],
    reqLevel: 69,
    bonusStats: { allSkills: 4, fcrPct: 65, fhrPct: 60, hp: 160, allRes: 65, mfPct: 30, indestructible: true },
    highlightKo: '모든 기술 +4 · 시전 속도 +65% · 모든 저항 +65% · 파괴 불가',
    highlightEn: '+4 All Skills · +65% FCR · All Res +65% · Indestructible',
  },
  {
    id: 'rw_chaos',
    nameKo: '혼돈',
    nameEn: 'Chaos',
    runes: ['r19', 'r27', 'r22'], // Fal + Ohm + Um
    allowedSubtypes: ['claw'],
    reqLevel: 57,
    bonusStats: { iasPct: 35, edPct: 315, str: 10, atk: 55 },
    highlightKo: '소용돌이 +1 · 공속 +35% · 피해 +315% · 상처 악화 25%',
    highlightEn: '+1 Whirlwind · +35% IAS · +315% ED · 25% Open Wounds',
  },
  {
    id: 'rw_beast',
    nameKo: '야수',
    nameEn: 'Beast',
    runes: ['r30', 'r03', 'r22', 'r23', 'r17'], // Ber + Tir + Um + Mal + Lum
    allowedSubtypes: ['axe', 'scepter', 'mace'],
    reqLevel: 63,
    bonusStats: { iasPct: 40, edPct: 265, cbPct: 20, owPct: 25, str: 35, ene: 10 },
    highlightKo: 'Lv.9 광신 오라 · 곰 변신 +3 · 강타 20% · 힘 +35',
    highlightEn: 'Lv.9 Fanaticism Aura · +3 Werebear · 20% CB · +35 STR',
  },
  {
    id: 'rw_doom',
    nameKo: '파멸',
    nameEn: 'Doom',
    runes: ['r15', 'r27', 'r22', 'r28', 'r32'], // Hel + Ohm + Um + Lo + Cham
    allowedSubtypes: ['axe', 'polearm', 'mace'],
    reqLevel: 67,
    bonusStats: { allSkills: 2, iasPct: 45, edPct: 355, spellPct: 50, enemyColdRes: 50, dsPct: 20, owPct: 25 },
    highlightKo: 'Lv.12 신성한 빙결 오라 · 모든 기술 +2 · 적 냉기 저항 -50%',
    highlightEn: 'Lv.12 Holy Freeze Aura · +2 All Skills · -50% Enemy Cold Res',
  },
  {
    id: 'rw_death',
    nameKo: '죽음',
    nameEn: 'Death',
    runes: ['r15', 'r01', 'r26', 'r09', 'r25'], // Hel + El + Vex + Ort + Gul
    allowedSubtypes: ['sword', 'axe'],
    reqLevel: 55,
    bonusStats: { edPct: 350, cbPct: 50, dsPct: 45, indestructible: true },
    highlightKo: '파괴 불가 · 강타 50% · 치명적 공격 +45% · 피해 +350%',
    highlightEn: 'Indestructible · 50% CB · 45% Deadly Strike · +350% ED',
  },
  {
    id: 'rw_dream_helm',
    nameKo: '꿈',
    nameEn: 'Dream',
    runes: ['r16', 'r31', 'r21'], // Io + Jah + Pul
    allowedSubtypes: ALL_HELM_SUBTYPES,
    reqLevel: 65,
    bonusStats: { fhrPct: 25, edefPct: 30, def: 185, vit: 10, allRes: 18, mfPct: 22 },
    highlightKo: 'Lv.15 신성한 충격 오라 · 혼란 시전 · 모든 저항 +18%',
    highlightEn: 'Lv.15 Holy Shock Aura · Procs Confuse · All Res +18%',
  },
  {
    id: 'rw_dream_shield',
    nameKo: '꿈',
    nameEn: 'Dream',
    runes: ['r16', 'r31', 'r21'], // Io + Jah + Pul
    allowedSubtypes: ALL_SHIELD_SUBTYPES,
    reqLevel: 65,
    bonusStats: { fhrPct: 25, edefPct: 30, def: 185, vit: 10, allRes: 18, mfPct: 22 },
    highlightKo: 'Lv.15 신성한 충격 오라 · 타격 회복 +25% · 모든 저항 +18%',
    highlightEn: 'Lv.15 Holy Shock Aura · +25% FHR · All Res +18%',
  },
  {
    id: 'rw_phoenix_weapon',
    nameKo: '불사조',
    nameEn: 'Phoenix',
    runes: ['r26', 'r26', 'r28', 'r31'], // Vex + Vex + Lo + Jah
    allowedSubtypes: ALL_WEAPON_SUBTYPES,
    reqLevel: 65,
    bonusStats: { edPct: 380, spellPct: 35, dsPct: 20, manaStealPct: 14 },
    highlightKo: 'Lv.13 속죄 오라 · 피해 +380% · 적 화염 저항 -28%',
    highlightEn: 'Lv.13 Redemption Aura · +380% ED · -28% Enemy Fire Res',
  },
  {
    id: 'rw_phoenix_shield',
    nameKo: '불사조',
    nameEn: 'Phoenix',
    runes: ['r26', 'r26', 'r28', 'r31'], // Vex + Vex + Lo + Jah
    allowedSubtypes: ALL_SHIELD_SUBTYPES,
    reqLevel: 65,
    bonusStats: { edPct: 380, edefPct: 120, hp: 50, fireRes: 10 },
    highlightKo: 'Lv.13 속죄 오라 · 피해 +380% · 최대 화염/번개 저항 상한',
    highlightEn: 'Lv.13 Redemption Aura · +380% ED · +Max Fire/Light Res',
  },
  {
    id: 'rw_pride',
    nameKo: '자긍심',
    nameEn: 'Pride',
    runes: ['r32', 'r29', 'r16', 'r28'], // Cham + Sur + Io + Lo
    allowedSubtypes: ['polearm', 'spear'],
    reqLevel: 67,
    bonusStats: { ar: 280, edPct: 285, vit: 10, dsPct: 20, gfPct: 120 },
    highlightKo: 'Lv.18 집중 오라 · 명중률 +280% · 치명적 공격 +20%',
    highlightEn: 'Lv.18 Concentration Aura · +280% AR · 20% Deadly Strike',
  },
  {
    id: 'rw_last_wish',
    nameKo: '마지막 소원',
    nameEn: 'Last Wish',
    runes: ['r31', 'r23', 'r31', 'r29', 'r31', 'r30'], // Jah + Mal + Jah + Sur + Jah + Ber
    allowedSubtypes: ['sword', 'axe', 'mace'],
    reqLevel: 65,
    bonusStats: { edPct: 360, cbPct: 65, mfPct: 45 },
    highlightKo: 'Lv.17 위세 오라 · 생명력 추출 & 흐리기 발동 · 강타 65%',
    highlightEn: 'Lv.17 Might Aura · Procs Life Tap & Fade · 65% CB',
  },
  {
    id: 'rw_destruction',
    nameKo: '파괴',
    nameEn: 'Destruction',
    runes: ['r26', 'r28', 'r30', 'r31', 'r18'], // Vex + Lo + Ber + Jah + Ko
    allowedSubtypes: ['polearm', 'sword'],
    reqLevel: 65,
    bonusStats: { edPct: 350, cbPct: 20, dsPct: 20, dex: 10, atk: 140 },
    highlightKo: '유성우·화산·회오리 연속 발동 · 피해 +350% · 강타 20%',
    highlightEn: 'Procs Meteor / Volcano / Twister · +350% ED · 20% CB',
  },
];

export const DIA_D2_RUNEWORD_MAP: Record<string, DiaD2RunewordDef> = Object.fromEntries(
  DIA_D2_RUNEWORDS.map((rw) => [rw.id, rw]),
);

/**
 * Checks whether an item's socketed entries satisfy an authentic Diablo II Runeword:
 * 1. Must be a grey non-magic base (`rarity === 'socketed'` or `'runeword'`).
 * 2. `maxSockets` must EQUAL `rw.runes.length` (e.g. 3 runes inside a 4-socket armor does NOT activate Enigma!).
 * 3. Every socket entry must be `kind === 'rune'` in exact sequence.
 * 4. `item.subtype` must be in `rw.allowedSubtypes`.
 */
export function matchActiveRuneword(item: DiaEquipItem): DiaD2RunewordDef | null {
  if (item.rarity !== 'socketed' && item.rarity !== 'runeword') return null;
  const maxS = item.maxSockets || 0;
  const entries = item.socketed || [];
  if (maxS <= 0 || entries.length !== maxS) return null;
  if (!entries.every((e) => e.kind === 'rune')) return null;

  const subtype = item.subtype || (item.baseId ? DIA_D2_BASE_MAP[item.baseId]?.subtype : undefined);
  if (!subtype) return null;

  const seq = entries.map((e) => e.refId);
  for (const rw of DIA_D2_RUNEWORDS) {
    if (rw.runes.length !== maxS) continue;
    if (!rw.allowedSubtypes.includes(subtype)) continue;
    let match = true;
    for (let i = 0; i < maxS; i++) {
      if (rw.runes[i] !== seq[i]) {
        match = false;
        break;
      }
    }
    if (match) return rw;
  }
  return null;
}

export interface DiaRunewordSocketMatch {
  rw: DiaD2RunewordDef;
  progress: number;
  total: number;
  nextRuneId: string | null;
}

export interface DiaRunewordSocketHintResult {
  eligible: boolean;
  blockedReasonKo?: string;
  blockedReasonEn?: string;
  matches: DiaRunewordSocketMatch[];
}

/**
 * Inspects a socketed item to guide authentic Diablo II Runeword crafting:
 * - Warns explicitly when attempting to socket runes into Magic/Rare/Set/Unique items (classic D2 trap)
 * - Warns if a Gem or Jewel has already broken the runeword sequence
 * - For grey socketed bases, lists all matching Runewords whose exact socket count, subtype, and
 *   already-inserted rune prefix match, identifying the exact next rune required.
 */
export function getRunewordSocketHints(item: DiaEquipItem): DiaRunewordSocketHintResult {
  const maxS = item.maxSockets || 0;
  if (maxS <= 0 || item.rarity === 'runeword') {
    return { eligible: false, matches: [] };
  }
  if (item.rarity !== 'socketed') {
    return {
      eligible: false,
      blockedReasonKo:
        '매직·레어·세트·유니크 장비에는 룬어가 발동하지 않습니다 (회색 소켓 베이스만 가능 · 보석/주얼/단일 룬 효과만 적용).',
      blockedReasonEn:
        'Runewords do NOT activate in Magic, Rare, Set, or Unique gear (grey socketed bases only; individual rune/gem stats still apply).',
      matches: [],
    };
  }
  const entries = item.socketed || [];
  if (!entries.every((e) => e.kind === 'rune')) {
    return {
      eligible: false,
      blockedReasonKo:
        '보석 또는 주얼이 장착되어 룬어 조합이 중단되었습니다 (헬 룬 #15로 소켓 초기화 가능).',
      blockedReasonEn:
        'A gem or jewel is socketed, blocking Runeword activation (use Hel #15 to unsocket).',
      matches: [],
    };
  }
  const subtype = item.subtype || (item.baseId ? DIA_D2_BASE_MAP[item.baseId]?.subtype : undefined);
  if (!subtype) return { eligible: true, matches: [] };

  const seq = entries.map((e) => e.refId);
  const matches: DiaRunewordSocketMatch[] = [];
  for (const rw of DIA_D2_RUNEWORDS) {
    if (rw.runes.length !== maxS) continue;
    if (!rw.allowedSubtypes.includes(subtype)) continue;
    let prefixOk = true;
    for (let i = 0; i < seq.length; i++) {
      if (rw.runes[i] !== seq[i]) {
        prefixOk = false;
        break;
      }
    }
    if (!prefixOk) continue;
    matches.push({
      rw,
      progress: seq.length,
      total: rw.runes.length,
      nextRuneId: seq.length < rw.runes.length ? rw.runes[seq.length] : null,
    });
  }
  matches.sort((a, b) => a.rw.reqLevel - b.rw.reqLevel);
  return { eligible: true, matches };
}

/**
 * Computes the slot-appropriate socket stats for a Gem or Rune when inserted into `item.slot`.
 * Authentic D2 rule: Weapons get Weapon bonus, Shields/Heads get Shield bonus, Helms & Armors get Armor/Helm bonus!
 */
export function getSocketStatsForTargetSlot(
  slot: DiaEquipItem['slot'],
  kind: 'rune' | 'gem',
  refId: string,
): { entry: DiaSocketEntry; reqLevel: number } | null {
  if (kind === 'rune') {
    const r = DIA_D2_RUNE_MAP[refId];
    if (!r) return null;
    const appliedStats =
      slot === 'weapon' ? r.weaponStats : slot === 'offhand' ? r.shieldStats : r.armorHelmStats;
    return {
      reqLevel: r.reqLevel,
      entry: {
        kind: 'rune',
        refId: r.id,
        codeLabel: r.key,
        nameKo: r.nameKo,
        nameEn: r.nameEn,
        iconUrl: r.iconUrl,
        appliedStats: { ...appliedStats },
      },
    };
  }
  const g = DIA_D2_GEM_MAP[refId];
  if (!g) return null;
  const appliedStats =
    slot === 'weapon' ? g.weaponStats : slot === 'offhand' ? g.shieldStats : g.armorHelmStats;
  return {
    reqLevel: g.reqLevel,
    entry: {
      kind: 'gem',
      refId: g.id,
      codeLabel: g.nameEn.slice(0, 3),
      nameKo: g.nameKo,
      nameEn: g.nameEn,
      iconUrl: g.iconUrl,
      appliedStats: { ...appliedStats },
    },
  };
}

/**
 * Recomputes `item.stats`, `item.rarity`, `item.nameKo/En`, `item.runewordId`, `item.reqLevel`,
 * `item.reqStr`, and `item.reqDex` whenever sockets are modified or unsocketed with Hel Rune!
 */
export function recomputeSocketedItem(item: DiaEquipItem): DiaEquipItem {
  const baseDef = item.baseId ? DIA_D2_BASE_MAP[item.baseId] : undefined;
  const cleanBaseStats: DiaItemStats = item.baseStats ? { ...item.baseStats } : { ...item.stats };
  const socketed = item.socketed ? [...item.socketed] : [];

  let combined = { ...cleanBaseStats };
  let maxSocketReqLv = baseDef?.reqLevel || 1;
  for (const s of socketed) {
    combined = mergeDiaStats(combined, s.appliedStats);
    if (s.kind === 'rune') {
      maxSocketReqLv = Math.max(maxSocketReqLv, DIA_D2_RUNE_MAP[s.refId]?.reqLevel || 0);
    } else if (s.kind === 'gem') {
      maxSocketReqLv = Math.max(maxSocketReqLv, DIA_D2_GEM_MAP[s.refId]?.reqLevel || 0);
    }
  }

  let nextRarity = item.rarity;
  let nextNameKo = item.nameKo;
  let nextNameEn = item.nameEn;
  let runewordId: string | undefined;
  let runewordFormula: string | undefined;

  // Reset from prior runeword back to grey socketed before checking active runeword
  if (nextRarity === 'runeword') {
    nextRarity = 'socketed';
    const os = item.maxSockets || 0;
    const ethPrefixKo = item.ethereal ? '무형(에테리얼) ' : '';
    const ethPrefixEn = item.ethereal ? 'Ethereal ' : '';
    nextNameKo = `${ethPrefixKo}홈 있는 ${item.baseTypeKo} (${os}홈)`;
    nextNameEn = `${ethPrefixEn}Socketed ${item.baseTypeEn} (${os}os)`;
  }

  const candidate: DiaEquipItem = {
    ...item,
    rarity: nextRarity,
    socketed,
    baseStats: cleanBaseStats,
  };

  const rw = matchActiveRuneword(candidate);
  if (rw) {
    nextRarity = 'runeword';
    runewordId = rw.id;
    runewordFormula = `'${rw.runes.map((rid) => DIA_D2_RUNE_MAP[rid]?.key || rid).join('')}'`;
    combined = mergeDiaStats(combined, rw.bonusStats);
    maxSocketReqLv = Math.max(maxSocketReqLv, rw.reqLevel);
    nextNameKo = `${rw.nameKo} (${item.baseTypeKo})`;
    nextNameEn = `${rw.nameEn} (${item.baseTypeEn})`;
  } else if (socketed.length > 0 && socketed.every((e) => e.kind === 'rune')) {
    runewordFormula = `'${socketed.map((e) => e.codeLabel).join('')}'`;
  }

  // Authentic D2R requirement order: apply Ethereal (-10 STR / -10 DEX) first, then multiply by (1 + reqPct/100) (e.g. Hel Rune -20% / -15%).
  const rawStr = item.baseReqStr !== undefined ? item.baseReqStr : baseDef?.reqStr ?? item.reqStr;
  const rawDex = item.baseReqDex !== undefined ? item.baseReqDex : baseDef?.reqDex ?? item.reqDex;
  const reqMult = Math.max(0, 1 + (combined.reqPct || 0) / 100);
  const ethDiscount = item.ethereal ? 10 : 0;
  const finalStr = rawStr > 0 ? Math.max(0, Math.floor(Math.max(0, rawStr - ethDiscount) * reqMult)) : 0;
  const finalDex = rawDex > 0 ? Math.max(0, Math.floor(Math.max(0, rawDex - ethDiscount) * reqMult)) : 0;
  const intrinsicReqLv =
    item.uniqueId || item.setId || item.rarity === 'magic' || item.rarity === 'rare' || item.rarity === 'crafted'
      ? item.reqLevel
      : baseDef?.reqLevel || item.reqLevel;

  // Authentic D2R Armor Enhanced Defense (`+% EDef`) rule:
  // Any armor/helm/shield/gloves/belt/boots with +% EDef ALWAYS uses `(maxac + 1)` as base defense (never random min..max)!
  if (item.slot !== 'weapon' && baseDef?.baseDef && (combined.edefPct || 0) > 0) {
    const ethMult = item.ethereal ? 1.5 : 1.0;
    const maxPlusOne = Math.floor((baseDef.baseDef[1] + 1) * ethMult);
    const scaledDef = Math.floor(maxPlusOne * (1 + (combined.edefPct || 0) / 100));
    // Preserve any flat +def bonus from sockets/uniques on top of base roll
    const flatExtra = Math.max(0, (combined.def || 0) - (cleanBaseStats.def || 0));
    combined = {
      ...combined,
      def: Math.max(combined.def || 0, scaledDef + flatExtra),
    };
  }

  // Compute authentic D2R weapon min-max damage & WSM (e.g. Crystal Sword 5-15, WSM 0; Phase Blade 31-35, WSM -30)
  let dmgMin = item.dmgMin;
  let dmgMax = item.dmgMax;
  let weaponSpeed = item.weaponSpeed ?? baseDef?.weaponSpeed;
  if (item.slot === 'weapon' && baseDef?.baseAtk) {
    const ethMult = item.ethereal ? 1.5 : 1.0;
    const edMult = 1 + Math.max(0, combined.edPct || 0) / 100;
    const baseMin = Math.floor(baseDef.baseAtk[0] * ethMult);
    const baseMax = Math.floor(baseDef.baseAtk[1] * ethMult);
    const baseAvg = Math.floor(((baseDef.baseAtk[0] + baseDef.baseAtk[1]) / 2) * ethMult);
    const flatBonus = Math.max(0, (combined.atk || 0) - baseAvg);
    dmgMin = Math.max(1, Math.floor(baseMin * edMult) + flatBonus);
    dmgMax = Math.max(dmgMin, Math.floor(baseMax * edMult) + flatBonus);
    weaponSpeed = baseDef.weaponSpeed ?? 0;
  }

  return {
    ...item,
    rarity: nextRarity,
    nameKo: nextNameKo,
    nameEn: nextNameEn,
    reqLevel: Math.max(1, intrinsicReqLv, maxSocketReqLv),
    reqStr: finalStr,
    reqDex: finalDex,
    baseReqStr: rawStr,
    baseReqDex: rawDex,
    dmgMin,
    dmgMax,
    weaponSpeed,
    socketed,
    baseStats: cleanBaseStats,
    stats: combined,
    runewordId,
    runewordFormula,
  };
}
