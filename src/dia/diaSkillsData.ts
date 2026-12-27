export type DiaClassId =
  | 'amazon'
  | 'assassin'
  | 'necromancer'
  | 'barbarian'
  | 'paladin'
  | 'sorceress'
  | 'druid'
  | 'warlock';

export type DiaSkillIconKind =
  | 'bow'
  | 'fire'
  | 'cold'
  | 'lightning'
  | 'poison'
  | 'spear'
  | 'passive'
  | 'claw'
  | 'shadow'
  | 'trap'
  | 'skull'
  | 'bone'
  | 'curse'
  | 'warcry'
  | 'mastery'
  | 'axe'
  | 'shield'
  | 'aura_def'
  | 'aura_off'
  | 'holy'
  | 'nature'
  | 'beast'
  | 'summon'
  | 'chaos'
  | 'eldritch'
  | 'demon';

export interface DiaSkillCombatBonus {
  atkPct?: number;
  spellPct?: number;
  hpFlat?: number;
  mpFlat?: number;
  defPct?: number;
  critPct?: number;
  blockPct?: number;
  arPct?: number;
  allRes?: number;
  fireRes?: number;
  coldRes?: number;
  lightRes?: number;
  poisonRes?: number;
}

export interface DiaSkillSynergyDef {
  skillId: string;
  pctPerRank: number;
}

export interface DiaSkillDef {
  id: string;
  nameKo: string;
  nameEn: string;
  reqLevel: 1 | 6 | 12 | 18 | 24 | 30;
  maxRank: number;
  col: 0 | 1 | 2;
  row: 0 | 1 | 2 | 3 | 4 | 5;
  prereqs: string[];
  synergies?: DiaSkillSynergyDef[];
  icon: DiaSkillIconKind;
  bonusPerRank: DiaSkillCombatBonus;
  summaryKo: string;
  summaryEn: string;
}

export interface DiaSkillTreeDef {
  id: string;
  nameKo: string;
  nameEn: string;
  accent: string;
  skills: DiaSkillDef[];
}

export interface DiaClassDef {
  id: DiaClassId;
  nameKo: string;
  nameEn: string;
  titleKo: string;
  titleEn: string;
  accent: string;
  baseStats: {
    str: number;
    dex: number;
    vit: number;
    ene: number;
  };
  baseHp: number;
  baseMp: number;
  baseStamina: number;
  hpPerVit: number;
  mpPerEne: number;
  staminaPerVit: number;
  hpPerLevel: number;
  mpPerLevel: number;
  staminaPerLevel?: number;
  trees: [DiaSkillTreeDef, DiaSkillTreeDef, DiaSkillTreeDef];
}

const TIER_ROW: Record<1 | 6 | 12 | 18 | 24 | 30, 0 | 1 | 2 | 3 | 4 | 5> = {
  1: 0,
  6: 1,
  12: 2,
  18: 3,
  24: 4,
  30: 5,
};

function sk(
  id: string,
  nameKo: string,
  nameEn: string,
  reqLevel: 1 | 6 | 12 | 18 | 24 | 30,
  col: 0 | 1 | 2,
  prereqs: string[],
  icon: DiaSkillIconKind,
  bonusPerRank: DiaSkillCombatBonus,
  summaryKo: string,
  summaryEn: string,
): DiaSkillDef {
  return {
    id,
    nameKo,
    nameEn,
    reqLevel,
    maxRank: 20,
    col,
    row: TIER_ROW[reqLevel],
    prereqs,
    icon,
    bonusPerRank,
    summaryKo,
    summaryEn,
  };
}

export const DIA_CLASSES: DiaClassDef[] = [
  {
    id: 'amazon',
    nameKo: '아마존',
    nameEn: 'Amazon',
    titleKo: '활과 투창의 여전사',
    titleEn: 'Mistress of Bow & Javelin',
    accent: '#eab308',
    baseStats: { str: 20, dex: 25, vit: 20, ene: 15 },
    baseHp: 50,
    baseMp: 15,
    baseStamina: 84,
    hpPerVit: 3,
    mpPerEne: 1.5,
    staminaPerVit: 1,
    hpPerLevel: 2,
    mpPerLevel: 1.5,
    staminaPerLevel: 1,
    trees: [
      {
        id: 'ama_bow',
        nameKo: '활과 쇠뇌',
        nameEn: 'Bow and Crossbow',
        accent: '#f59e0b',
        skills: [
          sk('ama_magic_arrow', '마법 화살', 'Magic Arrow', 1, 1, [], 'bow', { atkPct: 2.5, arPct: 3 }, '원거리 물리·마법 피해와 명중률을 높입니다.', 'Increases ranged damage and attack rating.'),
          sk('ama_fire_arrow', '화염 화살', 'Fire Arrow', 1, 2, [], 'fire', { atkPct: 2.2, spellPct: 2, fireRes: 1 }, '화염을 두른 화살로 추가 화염 피해를 입힙니다.', 'Adds fire damage to ranged attacks.'),
          sk('ama_cold_arrow', '냉기 화살', 'Cold Arrow', 6, 0, [], 'cold', { atkPct: 2.2, spellPct: 2, coldRes: 1 }, '냉기 화살로 적을 둔화시키고 피해를 높입니다.', 'Adds cold damage and slows foes.'),
          sk('ama_multiple_shot', '다발 사격', 'Multiple Shot', 6, 1, ['ama_magic_arrow'], 'bow', { atkPct: 3.2, arPct: 2 }, '부채꼴로 다수의 화살을 동시 발사합니다.', 'Fires a volley of multiple arrows.'),
          sk('ama_exploding_arrow', '폭발 화살', 'Exploding Arrow', 12, 2, ['ama_fire_arrow'], 'fire', { atkPct: 3, spellPct: 3.5 }, '명중 시 화염 폭발로 범위 피해를 입힙니다.', 'Explodes on impact for area fire damage.'),
          sk('ama_ice_arrow', '얼음 화살', 'Ice Arrow', 18, 0, ['ama_cold_arrow'], 'cold', { atkPct: 3, spellPct: 3.5, coldRes: 1 }, '대상 주변을 얼려 강력한 냉기 피해를 줍니다.', 'Freezes targets with concentrated ice damage.'),
          sk('ama_guided_arrow', '유도 화살', 'Guided Arrow', 18, 1, ['ama_multiple_shot'], 'bow', { atkPct: 4, arPct: 5 }, '적을 추적해 반드시 명중하는 화살을 쏩니다.', 'Homing arrow with high attack rating.'),
          sk('ama_strafe', '속사', 'Strafe', 24, 1, ['ama_guided_arrow'], 'bow', { atkPct: 4.5, critPct: 0.8 }, '주변 모든 적에게 초고속 연사를 퍼붓습니다.', 'Rapidly fires arrows at nearby enemies.'),
          sk('ama_immolation_arrow', '제물 화살', 'Immolation Arrow', 24, 2, ['ama_exploding_arrow'], 'fire', { atkPct: 3.5, spellPct: 4.5 }, '화염 장판을 남겨 지속 화상 피해를 입힙니다.', 'Leaves burning flames on the ground.'),
          sk('ama_freezing_arrow', '빙결 화살', 'Freezing Arrow', 30, 0, ['ama_ice_arrow'], 'cold', { atkPct: 4.2, spellPct: 5.5 }, '광역 빙결 폭발로 적 무리를 얼려버립니다.', 'Unleashes a freezing burst across enemies.'),
        ],
      },
      {
        id: 'ama_passive',
        nameKo: '지속 및 마법',
        nameEn: 'Passive and Magic',
        accent: '#d4af37',
        skills: [
          sk('ama_inner_sight', '내면의 시야', 'Inner Sight', 1, 0, [], 'passive', { arPct: 4.5 }, '적의 약점을 드러내 명중률을 크게 높입니다.', 'Illuminates foes to boost attack rating.'),
          sk('ama_critical_strike', '치명타', 'Critical Strike', 1, 2, [], 'passive', { critPct: 1.8, atkPct: 1.5 }, '치명타 확률과 물리 일격 위력을 높입니다.', 'Raises critical strike chance and attack power.'),
          sk('ama_dodge', '흘리기', 'Dodge', 6, 1, [], 'passive', { defPct: 3.5, blockPct: 1.2 }, '근접 공격을 유연하게 흘려 방어력을 높입니다.', 'Increases defense and evasion against melee.'),
          sk('ama_slow_missiles', '투사체 감속', 'Slow Missiles', 12, 0, ['ama_inner_sight'], 'passive', { defPct: 3, allRes: 1 }, '적 원거리 투사체를 늦추고 저항을 높입니다.', 'Slows enemy projectiles and grants resistance.'),
          sk('ama_avoid', '회피', 'Avoid', 12, 1, ['ama_dodge'], 'passive', { defPct: 3.5, blockPct: 1.4 }, '원거리 공격 회피율과 방어력을 높입니다.', 'Improves evasion against ranged attacks.'),
          sk('ama_penetrate', '간파', 'Penetrate', 18, 2, ['ama_critical_strike'], 'passive', { arPct: 6, atkPct: 2 }, '명중률과 공격 효율을 대폭 강화합니다.', 'Greatly increases overall attack rating.'),
          sk('ama_decoy', '미끼', 'Decoy', 24, 0, ['ama_slow_missiles'], 'passive', { hpFlat: 18, defPct: 2.5 }, '환영 미끼를 소환해 생존력과 체력을 높입니다.', 'Summons a decoy to bolster survivability.'),
          sk('ama_evade', '피하기', 'Evade', 24, 1, ['ama_avoid'], 'passive', { defPct: 4, blockPct: 1.6 }, '이동 중에도 공격을 회피하고 방어력을 높입니다.', 'Boosts defense and evasion while moving.'),
          sk('ama_valkyrie', '발키리', 'Valkyrie', 30, 0, ['ama_decoy', 'ama_evade'], 'holy', { hpFlat: 28, atkPct: 4, defPct: 4 }, '전장의 수호자 발키리의 가호로 공방이 크게 오릅니다.', 'Invokes a mighty Valkyrie to boost offense and life.'),
          sk('ama_pierce', '관통', 'Pierce', 30, 2, ['ama_penetrate'], 'bow', { atkPct: 4.5, critPct: 1.2 }, '투사체가 적을 관통해 연쇄 타격을 가합니다.', 'Allows projectiles to pierce through enemies.'),
        ],
      },
      {
        id: 'ama_javelin',
        nameKo: '창과 투창',
        nameEn: 'Javelin and Spear',
        accent: '#38bdf8',
        skills: [
          sk('ama_jab', '찌르기', 'Jab', 1, 0, [], 'spear', { atkPct: 3, arPct: 3 }, '창으로 빠르게 연속 찌르기를 가합니다.', 'Rapidly thrusts a spear or javelin.'),
          sk('ama_power_strike', '위력 일격', 'Power Strike', 6, 1, ['ama_jab'], 'lightning', { atkPct: 3, spellPct: 2.5, lightRes: 1 }, '번개 기운을 실은 강력한 근접 일격을 날립니다.', 'Imbues strikes with lightning power.'),
          sk('ama_poison_javelin', '맹독 투창', 'Poison Javelin', 6, 2, [], 'poison', { atkPct: 2.5, spellPct: 2.5, poisonRes: 1.5 }, '독안개를 남기는 맹독 투창을 던집니다.', 'Hurls a javelin trailing toxic clouds.'),
          sk('ama_impale', '꿰뚫기', 'Impale', 12, 0, ['ama_jab'], 'spear', { atkPct: 4.5, critPct: 1 }, '단일 대상에게 치명적인 관통 일격을 가합니다.', 'Delivers a heavy piercing strike.'),
          sk('ama_lightning_bolt', '번개 줄기', 'Lightning Bolt', 12, 2, ['ama_poison_javelin'], 'lightning', { atkPct: 3, spellPct: 3.5 }, '투창을 순수한 번개 줄기로 변환해 투척합니다.', 'Converts a javelin into a bolt of lightning.'),
          sk('ama_charged_strike', '전류의 일격', 'Charged Strike', 18, 1, ['ama_power_strike', 'ama_lightning_bolt'], 'lightning', { atkPct: 3.8, spellPct: 4.5 }, '명중 시 다수의 전류 탄을 방출합니다.', 'Releases charged lightning bolts on hit.'),
          sk('ama_plague_javelin', '역병 투창', 'Plague Javelin', 18, 2, ['ama_lightning_bolt'], 'poison', { atkPct: 3.2, spellPct: 4.2, poisonRes: 1.5 }, '광역 맹독 구름을 퍼뜨리는 역병 투창을 던집니다.', 'Erupts into a wide cloud of plague poison.'),
          sk('ama_fend', '난격', 'Fend', 24, 0, ['ama_impale'], 'spear', { atkPct: 5, arPct: 4 }, '주변 모든 적에게 연속 창격을 휘두릅니다.', 'Strikes all adjacent enemies in rapid succession.'),
          sk('ama_lightning_strike', '번개 일격', 'Lightning Strike', 24, 1, ['ama_charged_strike'], 'lightning', { atkPct: 4.2, spellPct: 5 }, '연쇄 번개가 튀는 창격을 가합니다.', 'Unleashes chain lightning on melee strike.'),
          sk('ama_lightning_fury', '번개의 격노', 'Lightning Fury', 30, 2, ['ama_plague_javelin'], 'lightning', { atkPct: 5.5, spellPct: 6 }, '적중 시 사방으로 번개가 분열하는 궁극 투창입니다.', 'Splits into devastating lightning bolts on impact.'),
        ],
      },
    ],
  },
  {
    id: 'assassin',
    nameKo: '암살자',
    nameEn: 'Assassin',
    titleKo: '그림자와 비술의 암살자',
    titleEn: 'Master of Shadows & Traps',
    accent: '#a855f7',
    baseStats: { str: 20, dex: 20, vit: 20, ene: 25 },
    baseHp: 50,
    baseMp: 25,
    baseStamina: 95,
    hpPerVit: 3,
    mpPerEne: 1.75,
    staminaPerVit: 1.25,
    hpPerLevel: 2,
    mpPerLevel: 1.5,
    staminaPerLevel: 1.25,
    trees: [
      {
        id: 'asn_martial',
        nameKo: '무술',
        nameEn: 'Martial Arts',
        accent: '#f43f5e',
        skills: [
          sk('asn_tiger_strike', '호랑이 일격', 'Tiger Strike', 1, 1, [], 'claw', { atkPct: 3.5, critPct: 0.8 }, '연속 충전으로 폭발적인 물리 피해를 축적합니다.', 'Charges up immense melee physical damage.'),
          sk('asn_dragon_talon', '용의 발톱', 'Dragon Talon', 1, 2, [], 'claw', { atkPct: 3, arPct: 4 }, '고속 연속 발차기로 적을 밀어냅니다.', 'Unleashes rapid kicks with high accuracy.'),
          sk('asn_fists_of_fire', '화염의 주먹', 'Fists of Fire', 6, 0, [], 'fire', { atkPct: 2.5, spellPct: 3, fireRes: 1 }, '화염 기운을 두른 권격으로 적을 불태웁니다.', 'Ignites fists for blazing martial strikes.'),
          sk('asn_dragon_claw', '용의 손톱', 'Dragon Claw', 12, 2, ['asn_dragon_talon'], 'claw', { atkPct: 3.8, arPct: 3.5 }, '양손 클로로 동시에 치명타를 가합니다.', 'Dual-claw finishing strike.'),
          sk('asn_cobra_strike', '코브라 일격', 'Cobra Strike', 12, 1, ['asn_tiger_strike'], 'poison', { atkPct: 3.2, hpFlat: 10, mpFlat: 8 }, '생명력과 마나를 흡수하는 충전 타격입니다.', 'Drains life and mana on finishing hits.'),
          sk('asn_claws_of_thunder', '천둥의 손톱', 'Claws of Thunder', 18, 0, ['asn_fists_of_fire'], 'lightning', { atkPct: 3.2, spellPct: 4, lightRes: 1 }, '전격 충격파를 일으키는 번개 무술입니다.', 'Charges claws with crackling thunder.'),
          sk('asn_dragon_tail', '용의 꼬리', 'Dragon Tail', 18, 2, ['asn_dragon_claw'], 'fire', { atkPct: 4, spellPct: 3.5 }, '폭발성 화염 발차기로 주변 적을 날립니다.', 'Explosive fire kick dealing area damage.'),
          sk('asn_blades_of_ice', '얼음의 칼날', 'Blades of Ice', 24, 0, ['asn_claws_of_thunder'], 'cold', { atkPct: 3.5, spellPct: 4.5, coldRes: 1 }, '냉기 칼날로 적들을 동결시킵니다.', 'Freezes nearby foes with icy strikes.'),
          sk('asn_dragon_flight', '용의 비상', 'Dragon Flight', 24, 2, ['asn_dragon_tail'], 'shadow', { atkPct: 4.5, arPct: 4.5 }, '적에게 순간이동해 강력한 일격을 꽂습니다.', 'Teleports to a target and delivers a kick.'),
          sk('asn_phoenix_strike', '불사조 일격', 'Phoenix Strike', 30, 1, ['asn_cobra_strike', 'asn_blades_of_ice'], 'fire', { atkPct: 4.8, spellPct: 5.8 }, '화염·번개·냉기 3원소 폭발을 일으키는 비기입니다.', 'Channels meteor, chain lightning, and chaos ice.'),
        ],
      },
      {
        id: 'asn_shadow',
        nameKo: '그림자 단련',
        nameEn: 'Shadow Disciplines',
        accent: '#a855f7',
        skills: [
          sk('asn_claw_mastery', '손톱 숙련', 'Claw Mastery', 1, 1, [], 'claw', { atkPct: 3, arPct: 4, critPct: 1.2 }, '클로 무기 공격력·명중률·치명타를 높입니다.', 'Boosts claw damage, attack rating, and crit.'),
          sk('asn_psychic_hammer', '정신의 망치', 'Psychic Hammer', 1, 2, [], 'shadow', { spellPct: 2.5, mpFlat: 8 }, '염동력 충격으로 적을 밀치고 마력을 높입니다.', 'Psychic blast that knocks back foes.'),
          sk('asn_burst_of_speed', '폭발적인 속도', 'Burst of Speed', 6, 0, ['asn_claw_mastery'], 'shadow', { atkPct: 2.5, arPct: 3.5 }, '공격 속도와 이동 속도를 비약적으로 높입니다.', 'Greatly increases attack and movement speed.'),
          sk('asn_weapon_block', '무기 막기', 'Weapon Block', 12, 1, ['asn_claw_mastery'], 'shield', { blockPct: 2.5, defPct: 3 }, '양손 무기로 적 공격을 막아낼 확률을 높입니다.', 'Grants chance to block attacks with claws.'),
          sk('asn_cloak_of_shadows', '그림자 망토', 'Cloak of Shadows', 12, 2, ['asn_psychic_hammer'], 'shadow', { defPct: 4, arPct: 3 }, '적의 시야를 가리고 아군 방어력을 높입니다.', 'Blinds enemies and boosts defense.'),
          sk('asn_fade', '흐리기', 'Fade', 18, 0, ['asn_burst_of_speed'], 'shadow', { allRes: 2.5, defPct: 3.5 }, '모든 원소 저항과 피해 감소를 크게 높입니다.', 'Greatly boosts all resistances and physical resilience.'),
          sk('asn_shadow_warrior', '그림자 전사', 'Shadow Warrior', 18, 1, ['asn_weapon_block', 'asn_cloak_of_shadows'], 'shadow', { hpFlat: 18, atkPct: 3 }, '암살자의 기술을 모방하는 그림자 분신을 부릅니다.', 'Summons a shadow clone fighting alongside you.'),
          sk('asn_mind_blast', '정신 폭발', 'Mind Blast', 24, 2, ['asn_cloak_of_shadows'], 'shadow', { spellPct: 4.2, defPct: 2.5 }, '정신 충격파로 적을 기절시키고 혼란시킵니다.', 'Stuns and converts enemies with psychic force.'),
          sk('asn_venom', '맹독', 'Venom', 30, 0, ['asn_fade'], 'poison', { atkPct: 4.5, spellPct: 4, poisonRes: 2 }, '무기에 치명적인 속효성 맹독을 바릅니다.', 'Coats weapons with lethal fast-acting poison.'),
          sk('asn_shadow_master', '그림자 달인', 'Shadow Master', 30, 1, ['asn_shadow_warrior'], 'shadow', { hpFlat: 30, atkPct: 4.5, allRes: 1.5 }, '궁극의 그림자 분신이 전장을 지배합니다.', 'Summons an elite Shadow Master ally.'),
        ],
      },
      {
        id: 'asn_traps',
        nameKo: '덫',
        nameEn: 'Traps',
        accent: '#38bdf8',
        skills: [
          sk('asn_fire_blast', '화염 작렬', 'Fire Blast', 1, 1, [], 'fire', { spellPct: 3, fireRes: 1 }, '폭발성 화염 폭탄을 투척합니다.', 'Hurls an explosive fire bomb.'),
          sk('asn_shock_web', '충격 그물', 'Shock Web', 6, 0, ['asn_fire_blast'], 'lightning', { spellPct: 3.2, lightRes: 1 }, '번개 그물을 깔아 지속 전격 피해를 줍니다.', 'Deploys a web of crackling lightning.'),
          sk('asn_blade_sentinel', '칼날 파수기', 'Blade Sentinel', 12, 2, [], 'trap', { atkPct: 3.2, critPct: 0.8 }, '회전하는 칼날 덫을 날려 적을 벱니다.', 'Launches a spinning razor blade.'),
          sk('asn_charged_bolt_sentry', '번개 줄기 파수기', 'Charged Bolt Sentry', 12, 0, ['asn_shock_web'], 'lightning', { spellPct: 3.8 }, '전류 탄을 연사하는 파수기 덫을 설치합니다.', 'Places a trap firing charged lightning bolts.'),
          sk('asn_wake_of_fire', '불의 파도', 'Wake of Fire', 12, 1, ['asn_fire_blast'], 'fire', { spellPct: 4 }, '부채꼴 화염 파동을 뿜는 덫을 설치합니다.', 'Emits waves of searing fire.'),
          sk('asn_blade_fury', '칼날 격노', 'Blade Fury', 18, 2, ['asn_blade_sentinel'], 'trap', { atkPct: 4.2, arPct: 3.5 }, '날카로운 수리검을 고속으로 연사합니다.', 'Rapidly throws deadly spinning blades.'),
          sk('asn_lightning_sentry', '번개 파수기', 'Lightning Sentry', 24, 0, ['asn_charged_bolt_sentry'], 'lightning', { spellPct: 5.2 }, '관통 번개 광선을 쏘는 핵심 파수기 덫입니다.', 'Fires piercing bolts of pure lightning.'),
          sk('asn_wake_of_inferno', '지옥의 파도', 'Wake of Inferno', 24, 1, ['asn_wake_of_fire'], 'fire', { spellPct: 5, fireRes: 1.5 }, '강력한 지옥불 화염 방사 덫을 설치합니다.', 'Projects intense streams of inferno fire.'),
          sk('asn_death_sentry', '죽음 파수기', 'Death Sentry', 30, 0, ['asn_lightning_sentry'], 'trap', { spellPct: 6, critPct: 1 }, '번개 사격과 시체 폭발을 동시에 일으킵니다.', 'Fires lightning and detonates nearby corpses.'),
          sk('asn_blade_shield', '칼날 방패', 'Blade Shield', 30, 2, ['asn_blade_fury'], 'shield', { atkPct: 4.5, defPct: 4.5 }, '주위를 회전하는 칼날 방패로 근접 적을 벱니다.', 'Surrounds you with slicing defensive blades.'),
        ],
      },
    ],
  },
  {
    id: 'necromancer',
    nameKo: '강령술사',
    nameEn: 'Necromancer',
    titleKo: '망자와 저주의 지배자',
    titleEn: 'Lord of Undeath & Curses',
    accent: '#22c55e',
    baseStats: { str: 15, dex: 25, vit: 15, ene: 25 },
    baseHp: 45,
    baseMp: 25,
    baseStamina: 79,
    hpPerVit: 2,
    mpPerEne: 2,
    staminaPerVit: 1,
    hpPerLevel: 1.5,
    mpPerLevel: 2,
    trees: [
      {
        id: 'nec_summon',
        nameKo: '소환',
        nameEn: 'Summoning',
        accent: '#10b981',
        skills: [
          sk('nec_raise_skeleton', '해골 되살리기', 'Raise Skeleton', 1, 2, [], 'skull', { atkPct: 2.8, hpFlat: 10 }, '해골 전사를 일으켜 전투력을 보강합니다.', 'Raises skeletal warriors to fight for you.'),
          sk('nec_skeleton_mastery', '해골 숙련', 'Skeleton Mastery', 1, 0, [], 'skull', { hpFlat: 14, atkPct: 2.5, defPct: 2 }, '소환된 언데드의 생명력과 공격력을 강화합니다.', 'Strengthens life and damage of undead minions.'),
          sk('nec_clay_golem', '점토 골렘', 'Clay Golem', 6, 1, [], 'summon', { hpFlat: 16, defPct: 3 }, '적을 둔화시키는 점토 골렘을 소환합니다.', 'Summons a Clay Golem that slows foes.'),
          sk('nec_golem_mastery', '골렘 숙련', 'Golem Mastery', 12, 1, ['nec_clay_golem'], 'summon', { hpFlat: 20, defPct: 3.5 }, '모든 골렘의 체력과 방어력을 높입니다.', 'Enhances all golems life and speed.'),
          sk('nec_raise_skeletal_mage', '해골 마법학자 되살리기', 'Raise Skeletal Mage', 12, 2, ['nec_raise_skeleton'], 'skull', { spellPct: 3.8, mpFlat: 10 }, '원소 마법을 쏘는 해골 마법사를 소환합니다.', 'Raises elemental skeletal mages.'),
          sk('nec_blood_golem', '피 골렘', 'Blood Golem', 18, 1, ['nec_golem_mastery'], 'summon', { hpFlat: 24, atkPct: 3 }, '생명력을 공유하며 회복하는 피 골렘을 부릅니다.', 'Summons a life-linking Blood Golem.'),
          sk('nec_summon_resist', '소환수 저항', 'Summon Resist', 24, 0, ['nec_golem_mastery'], 'passive', { allRes: 2.5, defPct: 2.5 }, '소환수와 본체의 모든 원소 저항을 높입니다.', 'Boosts elemental resistances for your army.'),
          sk('nec_iron_golem', '강철 골렘', 'Iron Golem', 24, 1, ['nec_blood_golem'], 'summon', { defPct: 5, atkPct: 3.5 }, '금속의 가시 방어를 지닌 강철 골렘을 소환합니다.', 'Forges a resilient Iron Golem with thorns.'),
          sk('nec_fire_golem', '화염 골렘', 'Fire Golem', 30, 1, ['nec_iron_golem'], 'fire', { spellPct: 5.5, fireRes: 2.5 }, '신성한 화염 오라를 두른 화염 골렘을 소환합니다.', 'Summons a blazing Fire Golem.'),
          sk('nec_revive', '되살리기', 'Revive', 30, 2, ['nec_raise_skeletal_mage', 'nec_iron_golem'], 'skull', { atkPct: 5, hpFlat: 28, spellPct: 4 }, '쓰러진 강적을 언데드 정예병으로 되살립니다.', 'Revives slain monsters to serve you.'),
        ],
      },
      {
        id: 'nec_pnb',
        nameKo: '독과 뼈',
        nameEn: 'Poison and Bone',
        accent: '#a3e635',
        skills: [
          sk('nec_teeth', '이빨', 'Teeth', 1, 1, [], 'bone', { spellPct: 2.8, mpFlat: 6 }, '다수의 뼈 이빨 투사체를 부채꼴로 발사합니다.', 'Fires a spread of piercing bone teeth.'),
          sk('nec_bone_armor', '뼈 갑옷', 'Bone Armor', 1, 2, [], 'bone', { defPct: 4, hpFlat: 15 }, '물리 피해를 흡수하는 회전 뼈 방패를 두릅니다.', 'Surrounds you with damage-absorbing bone.'),
          sk('nec_poison_dagger', '맹독 단도', 'Poison Dagger', 6, 0, [], 'poison', { atkPct: 3, spellPct: 2.8, arPct: 4 }, '단검에 치명적인 맹독을 실어 찌릅니다.', 'Coats daggers in deadly poison.'),
          sk('nec_corpse_explosion', '시체 폭발', 'Corpse Explosion', 6, 1, ['nec_teeth'], 'fire', { spellPct: 4.5, critPct: 1 }, '시체를 폭파해 광역 물리·화염 피해를 줍니다.', 'Detonates corpses for massive area damage.'),
          sk('nec_bone_wall', '뼈의 벽', 'Bone Wall', 12, 2, ['nec_bone_armor'], 'bone', { defPct: 4.2, hpFlat: 16 }, '뼈 장벽을 세워 적의 접근을 차단합니다.', 'Raises a wall of bone to block enemies.'),
          sk('nec_poison_explosion', '맹독 폭발', 'Poison Explosion', 18, 0, ['nec_poison_dagger', 'nec_corpse_explosion'], 'poison', { spellPct: 4.5, poisonRes: 2 }, '시체에서 독성 안개를 폭발시킵니다.', 'Releases a lethal toxic cloud from corpses.'),
          sk('nec_bone_spear', '뼈 창', 'Bone Spear', 18, 1, ['nec_corpse_explosion'], 'bone', { spellPct: 5, arPct: 3 }, '일직선상의 모든 적을 꿰뚫는 뼈 창을 쏩니다.', 'Launches a piercing spear of solid bone.'),
          sk('nec_bone_prison', '뼈 감옥', 'Bone Prison', 24, 2, ['nec_bone_wall', 'nec_bone_spear'], 'bone', { defPct: 4.5, hpFlat: 20 }, '적을 뼈 감옥에 가두고 방어력을 높입니다.', 'Traps enemies inside a cage of bone.'),
          sk('nec_poison_nova', '맹독 확산', 'Poison Nova', 30, 0, ['nec_poison_explosion'], 'poison', { spellPct: 6.2, poisonRes: 2 }, '사방으로 맹독 파동을 퍼뜨리는 궁극기입니다.', 'Emits an expanding ring of lethal poison.'),
          sk('nec_bone_spirit', '뼈 영혼', 'Bone Spirit', 30, 1, ['nec_bone_spear'], 'bone', { spellPct: 6.2, critPct: 1.2 }, '적을 집요하게 추적하는 마법 영혼을 날립니다.', 'Releases a homing spirit of pure magic.'),
        ],
      },
      {
        id: 'nec_curses',
        nameKo: '저주',
        nameEn: 'Curses',
        accent: '#c084fc',
        skills: [
          sk('nec_amplify_damage', '피해 증폭', 'Amplify Damage', 1, 1, [], 'curse', { atkPct: 4, spellPct: 2 }, '적의 물리 저항을 깎아 받는 피해를 폭증시킵니다.', 'Greatly amplifies physical damage dealt.'),
          sk('nec_dim_vision', '시야 흐리기', 'Dim Vision', 6, 0, [], 'curse', { defPct: 3.5, allRes: 1 }, '적의 시야를 어둡게 해 반격을 무력화합니다.', 'Blinds enemies to reduce incoming threats.'),
          sk('nec_weaken', '약화', 'Weaken', 6, 2, ['nec_amplify_damage'], 'curse', { defPct: 4, hpFlat: 10 }, '적의 공격력을 약화시켜 생존력을 높입니다.', 'Weakens enemy attack power.'),
          sk('nec_iron_maiden', '가시 철갑', 'Iron Maiden', 12, 1, ['nec_amplify_damage'], 'curse', { atkPct: 3, defPct: 3.5 }, '적이 가한 근접 피해를 되돌려줍니다.', 'Reflects melee damage back to attackers.'),
          sk('nec_terror', '공포', 'Terror', 12, 2, ['nec_weaken'], 'curse', { defPct: 3.5, mpFlat: 10 }, '적에게 공포를 심어 도주하게 만듭니다.', 'Forces enemies to flee in terror.'),
          sk('nec_confuse', '혼란', 'Confuse', 18, 0, ['nec_dim_vision'], 'curse', { defPct: 3.5, spellPct: 3 }, '적들이 서로 공격하도록 혼란에 빠뜨립니다.', 'Causes enemies to attack one another.'),
          sk('nec_life_tap', '생명력 추출', 'Life Tap', 18, 1, ['nec_iron_maiden'], 'curse', { hpFlat: 24, atkPct: 3 }, '공격 시 적의 생명력을 대량 흡수합니다.', 'Drains huge life from cursed enemies on hit.'),
          sk('nec_attract', '혼미', 'Attract', 24, 0, ['nec_confuse'], 'curse', { defPct: 4, spellPct: 3.2 }, '특정 적에게 주변 몬스터의 어그로를 집중합니다.', 'Forces foes to target one cursed enemy.'),
          sk('nec_decrepify', '노화', 'Decrepify', 24, 2, ['nec_terror'], 'curse', { atkPct: 4.2, defPct: 4.2 }, '적을 둔화·약화시키고 물리 피해를 증폭합니다.', 'Slows, weakens, and increases damage taken.'),
          sk('nec_lower_resist', '저항 감소', 'Lower Resist', 30, 1, ['nec_life_tap', 'nec_decrepify'], 'curse', { spellPct: 6.5, allRes: 1.5 }, '적의 모든 원소·독 저항을 크게 낮춥니다.', 'Reduces all enemy elemental and poison resistances.'),
        ],
      },
    ],
  },
  {
    id: 'barbarian',
    nameKo: '야만용사',
    nameEn: 'Barbarian',
    titleKo: '아리앗 산의 불굴의 전사',
    titleEn: 'Unstoppable Warrior of Arreat',
    accent: '#ef4444',
    baseStats: { str: 30, dex: 20, vit: 25, ene: 10 },
    baseHp: 55,
    baseMp: 10,
    baseStamina: 92,
    hpPerVit: 4,
    mpPerEne: 1,
    staminaPerVit: 1,
    hpPerLevel: 2,
    mpPerLevel: 1,
    trees: [
      {
        id: 'bar_warcries',
        nameKo: '함성',
        nameEn: 'Warcries',
        accent: '#f97316',
        skills: [
          sk('bar_howl', '포효', 'Howl', 1, 0, [], 'warcry', { defPct: 3, hpFlat: 10 }, '우렁찬 포효로 적들을 공포에 떨게 합니다.', 'Sends nearby foes fleeing in fear.'),
          sk('bar_find_potion', '물약 발견', 'Find Potion', 1, 2, [], 'warcry', { hpFlat: 12, mpFlat: 8 }, '전리품에서 회복 물약을 찾아 생존력을 높입니다.', 'Finds extra potions for sustained combat.'),
          sk('bar_taunt', '도발', 'Taunt', 6, 0, ['bar_howl'], 'warcry', { defPct: 3.5, atkPct: 2 }, '적을 도발해 공격력과 방어를 흔듭니다.', 'Taunts foes into reckless melee combat.'),
          sk('bar_shout', '외침', 'Shout', 6, 1, ['bar_howl'], 'warcry', { defPct: 10 }, '시전 시 방어력이 +100% (레벨당 +10%) 폭증합니다.', 'Active shout grants +100% defense (+10% per level).'),
          sk('bar_find_item', '아이템 발견', 'Find Item', 12, 2, ['bar_find_potion'], 'warcry', { critPct: 1, atkPct: 2.2 }, '쓰러진 적에게서 숨겨진 전리품을 수색합니다.', 'Uncovers extra loot from defeated foes.'),
          sk('bar_battle_cry', '전투의 함성', 'Battle Cry', 18, 0, ['bar_taunt'], 'warcry', { atkPct: 4, arPct: 4.5 }, '적의 방어력과 공격력을 크게 낮춥니다.', 'Lowers enemy defense and attack damage.'),
          sk('bar_battle_orders', '전투 지시', 'Battle Orders', 24, 1, ['bar_shout'], 'warcry', { hpFlat: 15, mpFlat: 10 }, '시전 시 최대 생명력·마나를 +35% (레벨당 +3%) 증폭합니다.', 'Active shout boosts max life and mana by +35% (+3%/lvl).'),
          sk('bar_grim_ward', '섬뜩한 수호물', 'Grim Ward', 24, 2, ['bar_find_item'], 'warcry', { atkPct: 4.2, defPct: 3 }, '공포의 토템을 세워 적의 방어를 무너뜨립니다.', 'Creates a ward that weakens and terrifies foes.'),
          sk('bar_war_cry', '전장의 함성', 'War Cry', 30, 0, ['bar_battle_cry', 'bar_battle_orders'], 'warcry', { spellPct: 5, atkPct: 4.5 }, '충격파 함성으로 주변 적을 기절시키고 타격합니다.', 'Stuns and damages surrounding enemies.'),
          sk('bar_battle_command', '전투 명령', 'Battle Command', 30, 1, ['bar_battle_orders'], 'warcry', { atkPct: 4.5, spellPct: 4.5, allRes: 1.5 }, '모든 기술의 위력을 끌어올리는 지휘 함성입니다.', 'Boosts all skills and combat effectiveness.'),
        ],
      },
      {
        id: 'bar_mastery',
        nameKo: '전투 숙련',
        nameEn: 'Combat Masteries',
        accent: '#d4af37',
        skills: [
          sk('bar_blade_mastery', '칼 숙련', 'Blade Mastery', 1, 0, [], 'mastery', { atkPct: 3.2, arPct: 3.5, critPct: 1 }, '검류 무기의 공격력·명중률·치명타를 높입니다.', 'Enhances sword damage, accuracy, and crit.'),
          sk('bar_axe_mastery', '도끼 숙련', 'Axe Mastery', 1, 1, [], 'axe', { atkPct: 3.5, arPct: 3, critPct: 1 }, '도끼류 무기의 파괴력을 극대화합니다.', 'Enhances axe damage, accuracy, and crit.'),
          sk('bar_mace_mastery', '철퇴 숙련', 'Mace Mastery', 1, 2, [], 'mastery', { atkPct: 3.4, arPct: 3, critPct: 1 }, '둔기류 무기의 타격 위력을 높입니다.', 'Enhances mace damage, accuracy, and crit.'),
          sk('bar_polearm_mastery', '미늘창 숙련', 'Polearm Mastery', 6, 0, [], 'spear', { atkPct: 3.5, arPct: 3.5, critPct: 1 }, '미늘창의 넓은 타격과 위력을 강화합니다.', 'Enhances polearm damage and reach.'),
          sk('bar_throwing_mastery', '투척 숙련', 'Throwing Mastery', 6, 1, [], 'axe', { atkPct: 3.2, arPct: 4, critPct: 1.1 }, '투척 무기의 정확도와 치명타를 높입니다.', 'Enhances throwing weapon damage and crit.'),
          sk('bar_spear_mastery', '창 숙련', 'Spear Mastery', 6, 2, [], 'spear', { atkPct: 3.5, arPct: 3.5, critPct: 1 }, '창류 무기의 관통 공격력을 높입니다.', 'Enhances spear damage, accuracy, and crit.'),
          sk('bar_increased_stamina', '지구력 증가', 'Increased Stamina', 12, 0, [], 'passive', { hpFlat: 18, defPct: 2 }, '스태미나와 최대 생명력을 영구히 높입니다.', 'Permanently increases stamina and vitality.'),
          sk('bar_iron_skin', '철갑 피부', 'Iron Skin', 18, 2, [], 'shield', { defPct: 10 }, '방어력을 영구적으로 +30% (레벨당 +10%) 증가시킵니다.', 'Permanently boosts defense by +30% (+10% per level).'),
          sk('bar_increased_speed', '속도 증가', 'Increased Speed', 24, 0, ['bar_increased_stamina'], 'passive', { arPct: 4.5, defPct: 3 }, '이동 속도와 전투 기동력을 높입니다.', 'Boosts movement speed and agility.'),
          sk('bar_natural_resistance', '타고난 저항', 'Natural Resistance', 30, 2, ['bar_iron_skin'], 'passive', { allRes: 3.5 }, '모든 원소 및 독 저항을 영구히 높입니다.', 'Grants permanent resistance to all elements.'),
        ],
      },
      {
        id: 'bar_combat',
        nameKo: '전투 기술',
        nameEn: 'Combat Skills',
        accent: '#dc2626',
        skills: [
          sk('bar_bash', '강타', 'Bash', 1, 1, [], 'axe', { atkPct: 3.5, arPct: 2.5 }, '강력한 일격으로 적을 밀어냅니다.', 'Powerful strike that knocks enemies back.'),
          sk('bar_leap', '도약', 'Leap', 6, 0, [], 'axe', { defPct: 3, atkPct: 2.5 }, '전장을 도약하며 착지 시 적을 밀칩니다.', 'Leaps across the battlefield.'),
          sk('bar_double_swing', '이중 타격', 'Double Swing', 6, 2, ['bar_bash'], 'axe', { atkPct: 3.8, arPct: 3 }, '양손 무기로 빠르게 두 번 연속 타격합니다.', 'Rapidly strikes with both weapons.'),
          sk('bar_stun', '기절', 'Stun', 12, 1, ['bar_bash'], 'axe', { atkPct: 3.8, defPct: 2.5 }, '적을 기절시키는 묵직한 타격을 가합니다.', 'Delivers a stunning blow.'),
          sk('bar_double_throw', '이중 투척', 'Double Throw', 12, 2, ['bar_double_swing'], 'axe', { atkPct: 4, arPct: 4 }, '양손 투척 무기를 동시에 던집니다.', 'Hurls two throwing weapons at once.'),
          sk('bar_leap_attack', '도약 공격', 'Leap Attack', 18, 0, ['bar_leap'], 'axe', { atkPct: 5, arPct: 4 }, '공중에서 내리찍는 파괴적인 도약 공격입니다.', 'Leaps onto a target for massive damage.'),
          sk('bar_concentrate', '집중', 'Concentrate', 18, 1, ['bar_stun'], 'axe', { atkPct: 4.8, defPct: 4 }, '방해받지 않는 집중 일격과 방어력 상승을 얻습니다.', 'Uninterruptible strike that boosts defense.'),
          sk('bar_frenzy', '광분', 'Frenzy', 24, 2, ['bar_double_throw'], 'axe', { atkPct: 5.5, critPct: 1.2 }, '적중할수록 공격과 이동 속도가 광폭해집니다.', 'Escalates attack and movement speed on hit.'),
          sk('bar_whirlwind', '소용돌이', 'Whirlwind', 30, 0, ['bar_leap_attack', 'bar_concentrate'], 'axe', { atkPct: 6.2, arPct: 4.5 }, '회오리처럼 회전하며 경로의 모든 적을 베어냅니다.', 'Spins through enemies slicing everything in path.'),
          sk('bar_berserk', '광폭화', 'Berserk', 30, 1, ['bar_concentrate'], 'axe', { atkPct: 6.8, critPct: 1.5 }, '마법 피해로 전환된 압도적 일격을 가합니다.', 'Unleashes overwhelming magic-infused melee strikes.'),
        ],
      },
    ],
  },
  {
    id: 'paladin',
    nameKo: '성기사',
    nameEn: 'Paladin',
    titleKo: '빛과 오라의 성전사',
    titleEn: 'Templar of Light & Auras',
    accent: '#facc15',
    baseStats: { str: 25, dex: 20, vit: 25, ene: 15 },
    baseHp: 55,
    baseMp: 15,
    baseStamina: 89,
    hpPerVit: 3,
    mpPerEne: 1.5,
    staminaPerVit: 1,
    hpPerLevel: 2,
    mpPerLevel: 1.5,
    staminaPerLevel: 1,
    trees: [
      {
        id: 'pal_def',
        nameKo: '방어 오라',
        nameEn: 'Defensive Auras',
        accent: '#60a5fa',
        skills: [
          sk('pal_prayer', '기도', 'Prayer', 1, 0, [], 'aura_def', { hpFlat: 16 }, '지속적으로 생명력을 치유하는 성스러운 오라입니다.', 'Aura that steadily regenerates life.'),
          sk('pal_resist_fire', '화염 저항', 'Resist Fire', 1, 2, [], 'fire', { fireRes: 4.5 }, '화염 저항력을 대폭 높이는 방어 오라입니다.', 'Greatly increases Fire Resistance.'),
          sk('pal_defiance', '인내', 'Defiance', 6, 1, [], 'shield', { defPct: 5.5 }, '자신과 아군의 방어력을 크게 강화합니다.', 'Greatly boosts defense rating.'),
          sk('pal_resist_cold', '냉기 저항', 'Resist Cold', 6, 2, [], 'cold', { coldRes: 4.5 }, '냉기 저항력을 대폭 높이는 방어 오라입니다.', 'Greatly increases Cold Resistance.'),
          sk('pal_cleansing', '정화', 'Cleansing', 12, 0, ['pal_prayer'], 'aura_def', { hpFlat: 18, poisonRes: 2.5 }, '독과 저주 지속 시간을 줄이고 생명력을 회복합니다.', 'Shortens curses/poison and restores life.'),
          sk('pal_resist_lightning', '번개 저항', 'Resist Lightning', 12, 2, [], 'lightning', { lightRes: 4.5 }, '번개 저항력을 대폭 높이는 방어 오라입니다.', 'Greatly increases Lightning Resistance.'),
          sk('pal_vigor', '원기', 'Vigor', 18, 1, ['pal_defiance', 'pal_cleansing'], 'aura_def', { hpFlat: 20, defPct: 3 }, '이동 속도와 스태미나 회복을 높입니다.', 'Boosts movement speed and stamina.'),
          sk('pal_meditation', '명상', 'Meditation', 24, 0, ['pal_cleansing'], 'aura_def', { mpFlat: 24, spellPct: 3 }, '마나 회복 속도와 최대 마나를 크게 높입니다.', 'Rapidly regenerates mana and boosts spell power.'),
          sk('pal_redemption', '속죄', 'Redemption', 30, 1, ['pal_vigor'], 'holy', { hpFlat: 28, mpFlat: 18 }, '적의 영혼을 정화해 생명력과 마나를 회복합니다.', 'Redeems fallen foes for life and mana.'),
          sk('pal_salvation', '구원', 'Salvation', 30, 2, [], 'aura_def', { allRes: 4 }, '모든 원소 저항을 폭발적으로 높이는 궁극 오라입니다.', 'Massively increases all elemental resistances.'),
        ],
      },
      {
        id: 'pal_off',
        nameKo: '공격 오라',
        nameEn: 'Offensive Auras',
        accent: '#f59e0b',
        skills: [
          sk('pal_might', '위세', 'Might', 1, 0, [], 'aura_off', { atkPct: 3.5 }, '물리 공격력을 크게 높이는 공격 오라입니다.', 'Aura that boosts physical attack power.'),
          sk('pal_holy_fire', '신성한 불꽃', 'Holy Fire', 6, 1, ['pal_might'], 'fire', { atkPct: 2.8, spellPct: 3.2 }, '주변 적을 불태우고 화염 피해를 추가합니다.', 'Scorches nearby foes and adds fire damage.'),
          sk('pal_thorns', '가시', 'Thorns', 6, 2, [], 'aura_off', { defPct: 3, atkPct: 2.5 }, '근접 공격을 가한 적에게 가시 피해를 반사합니다.', 'Reflects melee damage back to attackers.'),
          sk('pal_blessed_aim', '축복받은 조준', 'Blessed Aim', 12, 0, ['pal_might'], 'aura_off', { arPct: 6.5, critPct: 0.8 }, '명중률을 비약적으로 끌어올립니다.', 'Dramatically increases attack rating.'),
          sk('pal_concentration', '집중', 'Concentration', 18, 0, ['pal_blessed_aim'], 'aura_off', { atkPct: 5, spellPct: 3.5 }, '물리 및 축복받은 망치 위력을 극대화합니다.', 'Boosts physical and Blessed Hammer damage.'),
          sk('pal_holy_freeze', '신성한 빙결', 'Holy Freeze', 18, 1, ['pal_holy_fire'], 'cold', { atkPct: 3, spellPct: 4, defPct: 2.5 }, '주변 적을 얼려 느리게 하고 냉기 피해를 줍니다.', 'Chills and slows all nearby enemies.'),
          sk('pal_holy_shock', '신성한 충격', 'Holy Shock', 24, 1, ['pal_holy_freeze'], 'lightning', { atkPct: 3.5, spellPct: 5 }, '강력한 번개 충격을 주기적으로 방출합니다.', 'Pulses heavy lightning damage around you.'),
          sk('pal_sanctuary', '성역', 'Sanctuary', 24, 2, ['pal_thorns'], 'holy', { atkPct: 4, defPct: 3.5 }, '언데드를 밀어내고 물리 저항을 관통합니다.', 'Knocks back undead and boosts damage.'),
          sk('pal_fanaticism', '광신', 'Fanaticism', 30, 0, ['pal_concentration'], 'aura_off', { atkPct: 6.2, arPct: 5, critPct: 1.2 }, '공격력·공격속도·명중률을 모두 극대화합니다.', 'Boosts damage, attack speed, and accuracy.'),
          sk('pal_conviction', '선고', 'Conviction', 30, 2, ['pal_sanctuary'], 'aura_off', { spellPct: 6.2, arPct: 5 }, '적의 방어력과 원소 저항을 무력화합니다.', 'Crushes enemy defense and elemental resists.'),
        ],
      },
      {
        id: 'pal_combat',
        nameKo: '전투 기술',
        nameEn: 'Combat Skills',
        accent: '#facc15',
        skills: [
          sk('pal_sacrifice', '희생', 'Sacrifice', 1, 0, [], 'holy', { atkPct: 4 }, '강력한 물리 일격을 가합니다.', 'Delivers a high-damage melee strike.'),
          sk('pal_smite', '강타', 'Smite', 1, 2, [], 'shield', { atkPct: 3.2, blockPct: 1.2 }, '방패로 강타해 적을 기절시키고 반드시 명중합니다.', 'Shield bash that always hits and stuns.'),
          sk('pal_holy_bolt', '신성한 빛줄기', 'Holy Bolt', 6, 1, [], 'holy', { spellPct: 3.2, hpFlat: 10 }, '신성한 빛줄기로 언데드를 심판합니다.', 'Fires a bolt of holy light.'),
          sk('pal_zeal', '열의', 'Zeal', 12, 0, ['pal_sacrifice'], 'holy', { atkPct: 4.5, arPct: 4 }, '초고속 연속 검격으로 주변 적을 벱니다.', 'Rapidly strikes multiple nearby foes.'),
          sk('pal_charge', '돌진', 'Charge', 12, 2, ['pal_smite'], 'shield', { atkPct: 4.8, arPct: 3.5 }, '적에게 맹렬히 돌진해 큰 피해를 입힙니다.', 'Charges violently into an enemy.'),
          sk('pal_vengeance', '복수', 'Vengeance', 18, 0, ['pal_zeal'], 'holy', { atkPct: 3.8, spellPct: 4.2 }, '화염·냉기·번개 3원소를 실은 일격을 가합니다.', 'Adds fire, cold, and lightning damage to strikes.'),
          sk('pal_blessed_hammer', '축복받은 망치', 'Blessed Hammer', 18, 1, ['pal_holy_bolt'], 'holy', { spellPct: 5.5, critPct: 1 }, '나선형으로 회전하는 신성한 망치를 소환합니다.', 'Summons spiraling hammers of pure magic.'),
          sk('pal_conversion', '전향', 'Conversion', 24, 0, ['pal_vengeance'], 'holy', { defPct: 4, atkPct: 3.5 }, '적을 일시적으로 아군으로 전향시킵니다.', 'Converts enemies to fight for the Light.'),
          sk('pal_holy_shield', '신성한 방패', 'Holy Shield', 24, 2, ['pal_charge', 'pal_blessed_hammer'], 'shield', { defPct: 15, blockPct: 2 }, '시전 시 방어력 +25%(+15%/Lv)·막기 확률 +14% 대폭 증폭.', 'Grants +25% (+15%/lvl) defense and +14% block chance.'),
          sk('pal_fist_of_the_heavens', '천상의 주먹', 'Fist of the Heavens', 30, 1, ['pal_blessed_hammer', 'pal_conversion'], 'lightning', { spellPct: 6.5, lightRes: 1.5 }, '하늘에서 천벌의 번개와 빛줄기를 내립니다.', 'Calls down heavenly lightning and holy bolts.'),
        ],
      },
    ],
  },
  {
    id: 'sorceress',
    nameKo: '원소술사',
    nameEn: 'Sorceress',
    titleKo: '화염·번개·냉기의 대마법사',
    titleEn: 'Archmage of the Three Elements',
    accent: '#38bdf8',
    baseStats: { str: 10, dex: 25, vit: 10, ene: 35 },
    baseHp: 40,
    baseMp: 35,
    baseStamina: 74,
    hpPerVit: 2,
    mpPerEne: 2,
    staminaPerVit: 1,
    hpPerLevel: 1,
    mpPerLevel: 2,
    trees: [
      {
        id: 'sor_fire',
        nameKo: '화염',
        nameEn: 'Fire',
        accent: '#f97316',
        skills: [
          sk('sor_fire_bolt', '화염탄', 'Fire Bolt', 1, 1, [], 'fire', { spellPct: 3, fireRes: 1 }, '기본 화염 탄환을 날려 주문 위력을 높입니다.', 'Hurls a bolt of searing fire.'),
          sk('sor_warmth', '온기', 'Warmth', 1, 2, [], 'fire', { mpFlat: 18, spellPct: 2 }, '마나 회복과 최대 마나를 크게 높입니다.', 'Increases mana pool and regeneration.'),
          sk('sor_inferno', '지옥불', 'Inferno', 6, 0, [], 'fire', { spellPct: 3.4, fireRes: 1 }, '전방에 화염 줄기를 쏟아붓습니다.', 'Unleashes a continuous stream of fire.'),
          sk('sor_fire_ball', '화염구', 'Fire Ball', 12, 1, ['sor_fire_bolt'], 'fire', { spellPct: 4.5, critPct: 0.8 }, '폭발성 화염구로 넓은 범위를 불태웁니다.', 'Launches an explosive sphere of fire.'),
          sk('sor_blaze', '불길', 'Blaze', 12, 0, ['sor_inferno'], 'fire', { spellPct: 3.8, defPct: 2 }, '발자취마다 타오르는 불길을 남깁니다.', 'Leaves a trail of roaring flames.'),
          sk('sor_fire_wall', '화염벽', 'Fire Wall', 18, 0, ['sor_blaze'], 'fire', { spellPct: 5 }, '거대한 불의 장벽을 세워 적을 태웁니다.', 'Creates a towering wall of fire.'),
          sk('sor_enchant', '마법부여', 'Enchant', 18, 2, ['sor_warmth', 'sor_fire_ball'], 'fire', { atkPct: 4, spellPct: 3.5, arPct: 4 }, '무기에 강력한 화염 마법을 부여합니다.', 'Enchants weapons with blazing fire.'),
          sk('sor_meteor', '운석 낙하', 'Meteor', 24, 1, ['sor_fire_ball', 'sor_fire_wall'], 'fire', { spellPct: 6, critPct: 1 }, '하늘에서 거대한 운석을 떨어뜨립니다.', 'Calls down a devastating flaming meteor.'),
          sk('sor_fire_mastery', '화염 숙련', 'Fire Mastery', 30, 1, ['sor_meteor'], 'fire', { spellPct: 7, fireRes: 2 }, '모든 화염 주문의 위력을 극대화합니다.', 'Massively amplifies all Fire spells.'),
          sk('sor_hydra', '히드라', 'Hydra', 30, 2, ['sor_enchant'], 'fire', { spellPct: 6.2, mpFlat: 14 }, '화염탄을 쏘는 3두 히드라를 소환합니다.', 'Summons fire-spitting Hydra heads.'),
        ],
      },
      {
        id: 'sor_light',
        nameKo: '번개',
        nameEn: 'Lightning',
        accent: '#facc15',
        skills: [
          sk('sor_charged_bolt', '번개 줄기', 'Charged Bolt', 1, 1, [], 'lightning', { spellPct: 3, lightRes: 1 }, '다수의 전류 탄을 방출합니다.', 'Releases skittering bolts of electricity.'),
          sk('sor_static_field', '전자기장', 'Static Field', 6, 0, [], 'lightning', { spellPct: 4, critPct: 1 }, '주변 적의 생명력을 비율로 크게 깎습니다.', 'Strips enemy life with an electrical field.'),
          sk('sor_telekinesis', '염력', 'Telekinesis', 6, 2, [], 'lightning', { spellPct: 2.8, mpFlat: 12 }, '원거리에서 염동력 충격을 가합니다.', 'Strikes foes from afar with telekinesis.'),
          sk('sor_nova', '번개 파장', 'Nova', 12, 0, ['sor_static_field'], 'lightning', { spellPct: 4.8 }, '사방으로 번개 충격파를 방출합니다.', 'Emits an expanding ring of lightning.'),
          sk('sor_lightning', '번개', 'Lightning', 12, 1, ['sor_charged_bolt'], 'lightning', { spellPct: 4.8, critPct: 0.8 }, '강력한 직선 번개 광선을 쏩니다.', 'Fires a high-voltage piercing bolt.'),
          sk('sor_chain_lightning', '연쇄 번개', 'Chain Lightning', 18, 1, ['sor_lightning'], 'lightning', { spellPct: 5.5 }, '적들 사이를 연쇄 도약하는 번개를 날립니다.', 'Arcs lightning across multiple enemies.'),
          sk('sor_teleport', '순간이동', 'Teleport', 18, 2, ['sor_telekinesis'], 'lightning', { defPct: 4, mpFlat: 16 }, '원하는 위치로 즉시 공간 이동합니다.', 'Instantly teleports across the battlefield.'),
          sk('sor_thunder_storm', '뇌우', 'Thunder Storm', 24, 0, ['sor_nova', 'sor_chain_lightning'], 'lightning', { spellPct: 5.5, lightRes: 2 }, '지속적으로 낙뢰를 떨어뜨리는 뇌우를 부릅니다.', 'Calls periodic lightning strikes from above.'),
          sk('sor_energy_shield', '마력 보호막', 'Energy Shield', 24, 2, ['sor_teleport'], 'shield', { mpFlat: 28, defPct: 4.5 }, '피해 일부를 마나로 흡수하는 보호막을 펼칩니다.', 'Absorbs incoming damage using mana.'),
          sk('sor_lightning_mastery', '번개 숙련', 'Lightning Mastery', 30, 1, ['sor_chain_lightning'], 'lightning', { spellPct: 7.2, lightRes: 2 }, '모든 번개 주문의 위력을 극대화합니다.', 'Massively amplifies all Lightning spells.'),
        ],
      },
      {
        id: 'sor_cold',
        nameKo: '냉기',
        nameEn: 'Cold',
        accent: '#38bdf8',
        skills: [
          sk('sor_ice_bolt', '얼음탄', 'Ice Bolt', 1, 1, [], 'cold', { spellPct: 3, coldRes: 1 }, '적을 둔화시키는 얼음 탄환을 쏩니다.', 'Fires a chilling bolt of ice.'),
          sk('sor_frozen_armor', '얼어붙은 갑옷', 'Frozen Armor', 1, 2, [], 'cold', { defPct: 4.5, coldRes: 1.5 }, '얼음 갑옷을 둘러 방어력을 높이고 공격자를 얼립니다.', 'Boosts defense and freezes melee attackers.'),
          sk('sor_frost_nova', '서릿발', 'Frost Nova', 6, 0, [], 'cold', { spellPct: 3.5, defPct: 2 }, '주변 모든 적을 얼리는 서리 파동을 일으킵니다.', 'Chills all surrounding foes with frost.'),
          sk('sor_ice_blast', '얼음 작렬', 'Ice Blast', 6, 1, ['sor_ice_bolt'], 'cold', { spellPct: 4 }, '강력한 얼음 덩어리로 대상을 빙결시킵니다.', 'Freezes a single target with heavy ice.'),
          sk('sor_shiver_armor', '오한 갑옷', 'Shiver Armor', 12, 2, ['sor_frozen_armor'], 'cold', { defPct: 5.5, coldRes: 2 }, '강화된 서리 갑옷으로 높은 방어력을 얻습니다.', 'Superior cold armor with high defense.'),
          sk('sor_glacial_spike', '빙하 가시', 'Glacial Spike', 18, 1, ['sor_ice_blast'], 'cold', { spellPct: 5 }, '폭발하며 주변 적을 빙결시키는 빙하 가시를 쏩니다.', 'Freezes groups of enemies on impact.'),
          sk('sor_blizzard', '눈보라', 'Blizzard', 24, 0, ['sor_frost_nova', 'sor_glacial_spike'], 'cold', { spellPct: 6.2, critPct: 1 }, '전장에 거대한 눈보라를 쏟아붓습니다.', 'Summons a devastating blizzard storm.'),
          sk('sor_chilling_armor', '냉기 갑옷', 'Chilling Armor', 24, 2, ['sor_shiver_armor'], 'cold', { defPct: 6, allRes: 1.5 }, '원거리 공격에도 반격하는 최상위 냉기 갑옷입니다.', 'Boosts defense and retaliates with ice bolts.'),
          sk('sor_frozen_orb', '얼음 보주', 'Frozen Orb', 30, 0, ['sor_blizzard'], 'cold', { spellPct: 6.8, critPct: 1.2 }, '사방으로 얼음 화살을 뿌리며 전진하는 보주입니다.', 'Unleashes an orb spraying ice bolts everywhere.'),
          sk('sor_cold_mastery', '냉기 숙련', 'Cold Mastery', 30, 1, ['sor_glacial_spike'], 'cold', { spellPct: 7, coldRes: 2.5 }, '적의 냉기 저항을 꿰뚫어 냉기 피해를 극대화합니다.', 'Pierces enemy cold resistance for huge damage.'),
        ],
      },
    ],
  },
  {
    id: 'druid',
    nameKo: '드루이드',
    nameEn: 'Druid',
    titleKo: '자연·변신·정령의 수호자',
    titleEn: 'Guardian of Nature & Wilds',
    accent: '#10b981',
    baseStats: { str: 15, dex: 20, vit: 25, ene: 20 },
    baseHp: 55,
    baseMp: 20,
    baseStamina: 84,
    hpPerVit: 2,
    mpPerEne: 2,
    staminaPerVit: 1,
    hpPerLevel: 1.5,
    mpPerLevel: 2,
    trees: [
      {
        id: 'dru_elem',
        nameKo: '원소',
        nameEn: 'Elemental',
        accent: '#f97316',
        skills: [
          sk('dru_firestorm', '화염폭풍', 'Firestorm', 1, 0, [], 'fire', { spellPct: 3.2, fireRes: 1 }, '지면을 가르는 화염 갈래를 분출합니다.', 'Sends undulating waves of fire along the ground.'),
          sk('dru_molten_boulder', '바위 굴리기', 'Molten Boulder', 6, 0, ['dru_firestorm'], 'fire', { spellPct: 3.8, atkPct: 2 }, '불타는 용암 바위를 굴려 적을 밀칩니다.', 'Rolls a flaming boulder that explodes.'),
          sk('dru_arctic_blast', '극지 돌풍', 'Arctic Blast', 6, 2, [], 'cold', { spellPct: 3.4, coldRes: 1.5 }, '혹한의 냉기 돌풍을 전방에 내뿜습니다.', 'Projects a freezing jet of arctic wind.'),
          sk('dru_fissure', '균열', 'Fissure', 12, 0, ['dru_molten_boulder'], 'fire', { spellPct: 4.8 }, '대지를 갈라 용암 화염을 분출시킵니다.', 'Opens volcanic fissures beneath enemies.'),
          sk('dru_cyclone_armor', '회오리 갑옷', 'Cyclone Armor', 12, 2, ['dru_arctic_blast'], 'nature', { allRes: 3, defPct: 3 }, '원소 피해를 흡수하는 바람 갑옷을 두릅니다.', 'Absorbs fire, cold, and lightning damage.'),
          sk('dru_twister', '돌개바람', 'Twister', 18, 1, ['dru_cyclone_armor'], 'nature', { spellPct: 4.2, defPct: 2 }, '적을 기절시키는 소형 돌개바람을 날립니다.', 'Releases mini-whirlwinds that stun foes.'),
          sk('dru_volcano', '화산', 'Volcano', 18, 0, ['dru_fissure'], 'fire', { spellPct: 5.2, atkPct: 2.5 }, '적 발밑에서 화산을 분출시킵니다.', 'Erupts a molten volcano under targets.'),
          sk('dru_tornado', '회오리바람', 'Tornado', 24, 1, ['dru_twister'], 'nature', { spellPct: 6, atkPct: 3 }, '거대한 물리 회오리바람으로 적을 휩씁니다.', 'Unleashes a destructive physical tornado.'),
          sk('dru_armageddon', '아마겟돈', 'Armageddon', 30, 0, ['dru_volcano', 'dru_hurricane'], 'fire', { spellPct: 6.8, fireRes: 2 }, '주변 전역에 화염 운석 비를 내립니다.', 'Rains blazing meteors around you.'),
          sk('dru_hurricane', '허리케인', 'Hurricane', 30, 1, ['dru_tornado'], 'cold', { spellPct: 6.5, coldRes: 2 }, '주변 모든 적을 얼리고 타격하는 폭풍을 두릅니다.', 'Surrounds you with a freezing windstorm.'),
        ],
      },
      {
        id: 'dru_shape',
        nameKo: '변신',
        nameEn: 'Shape Shifting',
        accent: '#ef4444',
        skills: [
          sk('dru_werewolf', '늑대인간', 'Werewolf', 1, 0, [], 'beast', { atkPct: 3.5, arPct: 4, hpFlat: 12 }, '늑대인간 변신으로 속도와 명중을 높입니다.', 'Transforms into a swift Werewolf.'),
          sk('dru_lycanthropy', '변신술', 'Lycanthropy', 1, 1, ['dru_werewolf'], 'beast', { hpFlat: 24, defPct: 2 }, '변신 지속시간과 최대 생명력을 크게 높입니다.', 'Greatly increases life and shapeshift duration.'),
          sk('dru_werebear', '곰인간', 'Werebear', 6, 2, [], 'beast', { atkPct: 4, defPct: 4.5, hpFlat: 18 }, '곰인간 변신으로 압도적 공격력과 방어를 얻습니다.', 'Transforms into a mighty Werebear.'),
          sk('dru_feral_rage', '야성 격노', 'Feral Rage', 12, 0, ['dru_werewolf'], 'beast', { atkPct: 4.2, hpFlat: 14 }, '공격할수록 이동속도와 생명력 흡수가 오릅니다.', 'Builds speed and life steal on strikes.'),
          sk('dru_maul', '후려치기', 'Maul', 12, 2, ['dru_werebear'], 'beast', { atkPct: 4.8, defPct: 2.5 }, '연속 타격으로 기절과 물리 피해를 쌓습니다.', 'Builds heavy stunning melee damage.'),
          sk('dru_rabies', '광견병', 'Rabies', 18, 0, ['dru_feral_rage'], 'poison', { atkPct: 3.5, spellPct: 4, poisonRes: 2 }, '전염성 맹독을 물어 적 무리에 퍼뜨립니다.', 'Spreads contagious poison across enemies.'),
          sk('dru_fire_claws', '불꽃 발톱', 'Fire Claws', 18, 1, ['dru_feral_rage', 'dru_maul'], 'fire', { atkPct: 4, spellPct: 4.5, arPct: 4 }, '화염이 타오르는 발톱으로 강타합니다.', 'Ignites claws for fiery melee strikes.'),
          sk('dru_shock_wave', '충격파', 'Shock Wave', 24, 2, ['dru_maul'], 'beast', { defPct: 4.5, spellPct: 3.5 }, '전방의 적들을 길게 기절시키는 충격파를 냅니다.', 'Emits a wide stunning shockwave.'),
          sk('dru_hunger', '굶주림', 'Hunger', 24, 1, ['dru_fire_claws'], 'beast', { hpFlat: 22, mpFlat: 14, atkPct: 3 }, '적을 물어뜯어 생명력과 마나를 대량 회복합니다.', 'Bites foes to replenish life and mana.'),
          sk('dru_fury', '분노', 'Fury', 30, 0, ['dru_rabies'], 'beast', { atkPct: 6.5, arPct: 5, critPct: 1.5 }, '폭풍 같은 연속 발톱 난타로 적을 분쇄합니다.', 'Unleashes a rapid multi-hit melee frenzy.'),
        ],
      },
      {
        id: 'dru_summon',
        nameKo: '소환',
        nameEn: 'Summoning',
        accent: '#22c55e',
        skills: [
          sk('dru_raven', '큰까마귀', 'Raven', 1, 1, [], 'summon', { atkPct: 2.5, arPct: 3 }, '적의 눈을 쪼는 까마귀를 소환합니다.', 'Summons ravens that peck and blind foes.'),
          sk('dru_poison_creeper', '맹독 덩굴', 'Poison Creeper', 1, 2, [], 'poison', { spellPct: 2.8, poisonRes: 1.5 }, '지하를 기어 독을 퍼뜨리는 덩굴을 소환합니다.', 'Summons a vine spreading toxic poison.'),
          sk('dru_oak_sage', '참나무 현자', 'Oak Sage', 6, 0, [], 'nature', { hpFlat: 32 }, '파티 전체의 최대 생명력을 크게 높이는 정령입니다.', 'Spirit that greatly increases max life.'),
          sk('dru_spirit_wolf', '영혼 늑대 소환', 'Summon Spirit Wolf', 6, 1, ['dru_raven'], 'summon', { atkPct: 3, defPct: 2.5 }, '민첩한 영혼 늑대 무리를 소환합니다.', 'Summons agile spirit wolves.'),
          sk('dru_carrion_vine', '부육 덩굴', 'Carrion Vine', 12, 2, ['dru_poison_creeper'], 'nature', { hpFlat: 20, defPct: 2 }, '시체를 흡수해 생명력을 회복합니다.', 'Consumes corpses to restore your life.'),
          sk('dru_heart_of_wolverine', '울버린의 심장', 'Heart of Wolverine', 18, 0, ['dru_oak_sage'], 'nature', { atkPct: 4.5, arPct: 5 }, '공격력과 명중률을 끌어올리는 야수의 정령입니다.', 'Spirit that boosts damage and attack rating.'),
          sk('dru_dire_wolf', '광포한 늑대 소환', 'Summon Dire Wolf', 18, 1, ['dru_spirit_wolf'], 'summon', { atkPct: 4.2, hpFlat: 18 }, '강력한 광포한 늑대들을 소환합니다.', 'Summons ferocious Dire Wolves.'),
          sk('dru_solar_creeper', '태양 덩굴', 'Solar Creeper', 24, 2, ['dru_carrion_vine'], 'nature', { mpFlat: 22, spellPct: 3 }, '시체를 흡수해 마나를 회복합니다.', 'Consumes corpses to restore your mana.'),
          sk('dru_spirit_of_barbs', '가시 영혼', 'Spirit of Barbs', 30, 0, ['dru_heart_of_wolverine'], 'nature', { defPct: 4.5, atkPct: 4 }, '공격한 적에게 가시 피해를 반사하는 정령입니다.', 'Spirit that reflects melee damage back.'),
          sk('dru_grizzly', '회색곰 소환', 'Summon Grizzly', 30, 1, ['dru_dire_wolf'], 'summon', { atkPct: 5.8, hpFlat: 32, defPct: 3 }, '압도적인 힘의 거대 회색곰을 소환합니다.', 'Summons a colossal Grizzly bear ally.'),
        ],
      },
    ],
  },
  {
    id: 'warlock',
    nameKo: '악마술사',
    nameEn: 'Warlock',
    titleKo: '혼돈과 심연의 계약자 (RotW)',
    titleEn: 'Pactbinder of Chaos & Abyss (RotW)',
    accent: '#e11d48',
    // Exact D2R 3.4.95032 charstats.txt official Warlock values
    baseStats: { str: 15, dex: 20, vit: 25, ene: 20 },
    baseHp: 55,
    baseMp: 20,
    baseStamina: 86,
    hpPerVit: 3,
    mpPerEne: 2,
    staminaPerVit: 1,
    hpPerLevel: 2,
    mpPerLevel: 1.5,
    staminaPerLevel: 1,
    trees: [
      {
        id: 'war_chaos',
        nameKo: '혼돈',
        nameEn: 'Chaos',
        accent: '#f43f5e',
        skills: [
          sk('war_miasma_bolt', '독기 볼트', 'Miasma Bolt', 1, 1, [], 'chaos', { spellPct: 3.2, poisonRes: 1 }, '부식성 독기 구체로 적을 침식시킵니다.', 'Fires a bolt of corrosive miasma.'),
          sk('war_ring_of_fire', '화염 고리', 'Ring of Fire', 6, 0, [], 'fire', { spellPct: 3.6, fireRes: 1.5 }, '주변을 에워싸는 지옥 화염 고리를 펼칩니다.', 'Erupts a blazing ring of hellfire.'),
          sk('war_sigil_lethargy', '인장: 무기력', 'Sigil: Lethargy', 6, 2, [], 'chaos', { defPct: 3.5, spellPct: 2.5 }, '적의 움직임과 반격을 둔화시키는 인장을 새깁니다.', 'Brands foes with a slowing sigil.'),
          sk('war_sigil_rancor', '인장: 울분', 'Sigil: Rancor', 12, 2, ['war_sigil_lethargy'], 'chaos', { spellPct: 4.2, critPct: 1 }, '적의 증폭된 고통을 폭발시키는 인장을 새깁니다.', 'Detonates enemies with amplified malice.'),
          sk('war_miasma_chain', '독기 사슬', 'Miasma Chain', 12, 1, ['war_miasma_bolt'], 'poison', { spellPct: 4.6, poisonRes: 1.5 }, '적들을 잇는 독기 사슬로 연쇄 피해를 줍니다.', 'Chains corrosive miasma across enemies.'),
          sk('war_flame_wave', '화염 파도', 'Flame Wave', 18, 0, ['war_ring_of_fire'], 'fire', { spellPct: 5.2, fireRes: 1.5 }, '전방을 휩쓰는 혼돈의 화염 파도를 일으킵니다.', 'Sends a sweeping wave of chaos flame.'),
          sk('war_sigil_death', '인장: 죽음', 'Sigil: Death', 24, 2, ['war_sigil_rancor'], 'chaos', { spellPct: 5.5, critPct: 1.4 }, '죽음의 인장을 각인해 마무리 피해를 폭증시킵니다.', 'Marks foes for devastating execution damage.'),
          sk('war_enhanced_entropy', '향상된 엔트로피', 'Enhanced Entropy', 24, 1, ['war_miasma_chain'], 'chaos', { spellPct: 5.8, allRes: 1.5 }, '혼돈과 붕괴의 에너지로 모든 주문 위력을 높입니다.', 'Amplifies entropy and all chaos magic.'),
          sk('war_apocalypse', '종말', 'Apocalypse', 30, 0, ['war_flame_wave', 'war_enhanced_entropy'], 'fire', { spellPct: 7, critPct: 1.4 }, '전장 전체를 집어삼키는 종말의 화염 폭발을 부릅니다.', 'Unleashes an apocalyptic blast of hellfire.'),
          sk('war_abyss', '심연', 'Abyss', 30, 1, ['war_enhanced_entropy', 'war_sigil_death'], 'chaos', { spellPct: 7.2, mpFlat: 20 }, '심연의 균열을 열어 적을 끌어들이고 소멸시킵니다.', 'Opens a devouring rift into the Abyss.'),
        ],
      },
      {
        id: 'war_eldritch',
        nameKo: '엘드리치/기괴',
        nameEn: 'Eldritch',
        accent: '#a855f7',
        skills: [
          sk('war_levitation_mastery', '공중 부양 숙련', 'Levitation Mastery', 1, 0, [], 'eldritch', { atkPct: 3, spellPct: 2.5, arPct: 3 }, '염력으로 무기를 띄워 공격력과 명중을 높입니다.', 'Hones telekinetic weapon mastery.'),
          sk('war_hex_bane', '주술: 재앙', 'Hex: Bane', 1, 2, [], 'curse', { spellPct: 3, atkPct: 2 }, '적에게 재앙의 주술을 걸어 취약하게 만듭니다.', 'Hexes targets to take increased damage.'),
          sk('war_cleave', '가르기', 'Cleave', 6, 1, ['war_levitation_mastery'], 'eldritch', { atkPct: 3.8, arPct: 3 }, '기괴한 칼날 호를 그려 전방의 적을 가릅니다.', 'Sweeps an eldritch arc through foes.'),
          sk('war_echoing_strike', '메아리치는 타격', 'Echoing Strike', 12, 1, ['war_cleave'], 'eldritch', { atkPct: 4.5, spellPct: 3 }, '잔상이 메아리쳐 추가 타격을 가합니다.', 'Strikes echo with spectral follow-up blows.'),
          sk('war_hex_purge', '주술: 처단', 'Hex: Purge', 12, 2, ['war_hex_bane'], 'curse', { spellPct: 4, allRes: 1.5 }, '적의 이로운 효과를 지우고 마법 피해를 줍니다.', 'Purges enemies with punishing hex energy.'),
          sk('war_blade_warp', '칼날 이동', 'Blade Warp', 18, 0, ['war_levitation_mastery', 'war_echoing_strike'], 'eldritch', { atkPct: 4.5, defPct: 3.5 }, '칼날과 함께 공간을 베며 순간 이동합니다.', 'Warps through space along a blade slash.'),
          sk('war_psychic_ward', '정신 결계', 'Psychic Ward', 18, 2, ['war_hex_purge'], 'shield', { defPct: 5, blockPct: 2, allRes: 1.5 }, '정신력 결계로 방어와 막기 확률을 높입니다.', 'Raises a psychic barrier boosting defense and block.'),
          sk('war_eldritch_blast', '기괴한 작렬', 'Eldritch Blast', 24, 1, ['war_echoing_strike'], 'eldritch', { spellPct: 5.8, atkPct: 3.5 }, '순수한 기괴 에너지 광선을 폭발시킵니다.', 'Fires a devastating beam of eldritch force.'),
          sk('war_hex_siphon', '주술: 흡수', 'Hex: Siphon', 24, 2, ['war_psychic_ward'], 'curse', { hpFlat: 24, mpFlat: 18, spellPct: 3.5 }, '적의 생명력과 마력을 빼앗는 주술을 겁니다.', 'Siphons life and mana from hexed foes.'),
          sk('war_mirrored_blades', '거울상 칼날', 'Mirrored Blades', 30, 0, ['war_blade_warp', 'war_eldritch_blast'], 'eldritch', { atkPct: 6, spellPct: 5.5, critPct: 1.5 }, '수많은 환영 칼날을 복제해 전장을 휩씁니다.', 'Conjures mirrored blades shredding all enemies.'),
        ],
      },
      {
        id: 'war_demon',
        nameKo: '악마',
        nameEn: 'Demon',
        accent: '#dc2626',
        skills: [
          sk('war_demonic_mastery', '악마 숙련', 'Demonic Mastery', 1, 0, [], 'demon', { hpFlat: 14, atkPct: 3, spellPct: 2 }, '소환된 악마와 계약자의 전투력을 강화합니다.', 'Enhances power of bound demons and warlock.'),
          sk('war_summon_goatman', '염소인간 소환', 'Summon Goatman', 1, 1, [], 'demon', { atkPct: 3, hpFlat: 12 }, '광폭한 지옥 염소인간 전사를 소환합니다.', 'Summons a fierce Goatman bruiser.'),
          sk('war_blood_oath', '피의 맹세', 'Blood Oath', 6, 0, ['war_demonic_mastery'], 'demon', { hpFlat: 22, defPct: 3 }, '피의 계약으로 생명력과 방어력을 끌어올립니다.', 'Forges a blood pact boosting life and defense.'),
          sk('war_death_mark', '죽음의 징표', 'Death Mark', 6, 2, [], 'curse', { atkPct: 3.5, critPct: 1.1 }, '표식이 찍힌 적에게 악마들의 공격을 집중합니다.', 'Marks a target for lethal demonic focus.'),
          sk('war_summon_tainted', '오염된 자 소환', 'Summon Tainted', 12, 1, ['war_summon_goatman'], 'lightning', { spellPct: 4.2, lightRes: 1.5 }, '번개 구체를 쏘는 오염된 악마를 소환합니다.', 'Summons a Tainted demon casting lightning orbs.'),
          sk('war_blood_boil', '끓는 피', 'Blood Boil', 18, 0, ['war_blood_oath'], 'fire', { spellPct: 4.8, hpFlat: 18 }, '적의 피를 끓어오르게 해 폭발 피해를 입힙니다.', 'Boils enemy blood into a violent eruption.'),
          sk('war_summon_defiler', '파멸자 소환', 'Summon Defiler', 18, 1, ['war_summon_tainted'], 'demon', { atkPct: 4.5, spellPct: 4.5 }, '공포와 부패를 퍼뜨리는 파멸자 악마를 부릅니다.', 'Summons a terrifying Defiler demon.'),
          sk('war_engorge', '포식', 'Engorge', 24, 2, ['war_death_mark'], 'demon', { atkPct: 5, hpFlat: 24 }, '악마가 적의 정기를 포식해 공격력을 폭증시킵니다.', 'Empowers demons by devouring enemy essence.'),
          sk('war_consume', '소모', 'Consume', 30, 0, ['war_blood_boil'], 'demon', { spellPct: 6, atkPct: 5, allRes: 2 }, '소환된 악마의 힘을 흡수해 폭발적 버프를 얻습니다.', 'Consumes demonic power for a massive surge.'),
          sk('war_bind_demon', '악마 속박', 'Bind Demon', 30, 1, ['war_summon_defiler', 'war_engorge'], 'demon', { atkPct: 6, hpFlat: 34, defPct: 3.5 }, '강력한 악마를 영구 속박해 최강의 수하로 부립니다.', 'Binds a mighty demon permanently to your will.'),
        ],
      },
    ],
  },
];

export const DIA_SKILL_SYNERGIES: Record<string, DiaSkillSynergyDef[]> = {
  // === AMAZON ===
  ama_magic_arrow: [{ skillId: 'ama_guided_arrow', pctPerRank: 8 }],
  ama_fire_arrow: [{ skillId: 'ama_exploding_arrow', pctPerRank: 12 }],
  ama_cold_arrow: [{ skillId: 'ama_ice_arrow', pctPerRank: 12 }],
  ama_multiple_shot: [{ skillId: 'ama_guided_arrow', pctPerRank: 8 }],
  ama_exploding_arrow: [{ skillId: 'ama_fire_arrow', pctPerRank: 12 }],
  ama_ice_arrow: [{ skillId: 'ama_cold_arrow', pctPerRank: 12 }, { skillId: 'ama_freezing_arrow', pctPerRank: 8 }],
  ama_guided_arrow: [{ skillId: 'ama_magic_arrow', pctPerRank: 8 }, { skillId: 'ama_multiple_shot', pctPerRank: 6 }],
  ama_strafe: [{ skillId: 'ama_multiple_shot', pctPerRank: 5 }, { skillId: 'ama_guided_arrow', pctPerRank: 5 }],
  ama_immolation_arrow: [{ skillId: 'ama_fire_arrow', pctPerRank: 10 }, { skillId: 'ama_exploding_arrow', pctPerRank: 10 }],
  ama_freezing_arrow: [{ skillId: 'ama_cold_arrow', pctPerRank: 12 }, { skillId: 'ama_ice_arrow', pctPerRank: 8 }],
  ama_valkyrie: [{ skillId: 'ama_decoy', pctPerRank: 12 }, { skillId: 'ama_critical_strike', pctPerRank: 6 }],
  ama_jab: [{ skillId: 'ama_power_strike', pctPerRank: 8 }],
  ama_power_strike: [{ skillId: 'ama_charged_strike', pctPerRank: 10 }, { skillId: 'ama_lightning_bolt', pctPerRank: 10 }],
  ama_poison_javelin: [{ skillId: 'ama_plague_javelin', pctPerRank: 12 }],
  ama_impale: [{ skillId: 'ama_jab', pctPerRank: 10 }],
  ama_lightning_bolt: [{ skillId: 'ama_power_strike', pctPerRank: 10 }, { skillId: 'ama_charged_strike', pctPerRank: 10 }],
  ama_charged_strike: [{ skillId: 'ama_power_strike', pctPerRank: 10 }, { skillId: 'ama_lightning_bolt', pctPerRank: 10 }, { skillId: 'ama_lightning_fury', pctPerRank: 10 }],
  ama_plague_javelin: [{ skillId: 'ama_poison_javelin', pctPerRank: 12 }],
  ama_fend: [{ skillId: 'ama_jab', pctPerRank: 10 }, { skillId: 'ama_impale', pctPerRank: 10 }],
  ama_lightning_strike: [{ skillId: 'ama_power_strike', pctPerRank: 10 }, { skillId: 'ama_charged_strike', pctPerRank: 10 }, { skillId: 'ama_lightning_fury', pctPerRank: 10 }],
  ama_lightning_fury: [{ skillId: 'ama_lightning_bolt', pctPerRank: 10 }, { skillId: 'ama_charged_strike', pctPerRank: 10 }, { skillId: 'ama_lightning_strike', pctPerRank: 10 }],

  // === ASSASSIN ===
  asn_tiger_strike: [{ skillId: 'asn_dragon_tail', pctPerRank: 8 }],
  asn_fists_of_fire: [{ skillId: 'asn_phoenix_strike', pctPerRank: 12 }],
  asn_claws_of_thunder: [{ skillId: 'asn_phoenix_strike', pctPerRank: 12 }],
  asn_blades_of_ice: [{ skillId: 'asn_phoenix_strike', pctPerRank: 12 }],
  asn_dragon_talon: [{ skillId: 'asn_tiger_strike', pctPerRank: 8 }],
  asn_dragon_claw: [{ skillId: 'asn_tiger_strike', pctPerRank: 8 }, { skillId: 'asn_claw_mastery', pctPerRank: 6 }],
  asn_dragon_tail: [{ skillId: 'asn_tiger_strike', pctPerRank: 10 }],
  asn_dragon_flight: [{ skillId: 'asn_dragon_claw', pctPerRank: 8 }],
  asn_phoenix_strike: [{ skillId: 'asn_fists_of_fire', pctPerRank: 10 }, { skillId: 'asn_claws_of_thunder', pctPerRank: 10 }, { skillId: 'asn_blades_of_ice', pctPerRank: 10 }],
  asn_fire_blast: [{ skillId: 'asn_shock_web', pctPerRank: 9 }, { skillId: 'asn_wake_of_fire', pctPerRank: 9 }, { skillId: 'asn_death_sentry', pctPerRank: 9 }],
  asn_shock_web: [{ skillId: 'asn_fire_blast', pctPerRank: 10 }, { skillId: 'asn_charged_bolt_sentry', pctPerRank: 10 }],
  asn_charged_bolt_sentry: [{ skillId: 'asn_fire_blast', pctPerRank: 9 }, { skillId: 'asn_lightning_sentry', pctPerRank: 9 }],
  asn_wake_of_fire: [{ skillId: 'asn_fire_blast', pctPerRank: 10 }, { skillId: 'asn_wake_of_inferno', pctPerRank: 10 }],
  asn_blade_fury: [{ skillId: 'asn_blade_sentinel', pctPerRank: 10 }, { skillId: 'asn_blade_shield', pctPerRank: 10 }],
  asn_lightning_sentry: [{ skillId: 'asn_shock_web', pctPerRank: 12 }, { skillId: 'asn_charged_bolt_sentry', pctPerRank: 12 }, { skillId: 'asn_death_sentry', pctPerRank: 12 }],
  asn_wake_of_inferno: [{ skillId: 'asn_fire_blast', pctPerRank: 10 }, { skillId: 'asn_wake_of_fire', pctPerRank: 10 }],
  asn_death_sentry: [{ skillId: 'asn_fire_blast', pctPerRank: 8 }, { skillId: 'asn_lightning_sentry', pctPerRank: 12 }],
  asn_shadow_master: [{ skillId: 'asn_shadow_warrior', pctPerRank: 10 }, { skillId: 'asn_fade', pctPerRank: 6 }],

  // === NECROMANCER ===
  nec_raise_skeleton: [{ skillId: 'nec_skeleton_mastery', pctPerRank: 10 }, { skillId: 'nec_summon_resist', pctPerRank: 5 }],
  nec_raise_skeletal_mage: [{ skillId: 'nec_skeleton_mastery', pctPerRank: 10 }, { skillId: 'nec_summon_resist', pctPerRank: 5 }],
  nec_clay_golem: [{ skillId: 'nec_golem_mastery', pctPerRank: 10 }, { skillId: 'nec_blood_golem', pctPerRank: 6 }],
  nec_blood_golem: [{ skillId: 'nec_golem_mastery', pctPerRank: 10 }, { skillId: 'nec_clay_golem', pctPerRank: 6 }, { skillId: 'nec_iron_golem', pctPerRank: 6 }],
  nec_iron_golem: [{ skillId: 'nec_golem_mastery', pctPerRank: 10 }, { skillId: 'nec_fire_golem', pctPerRank: 6 }],
  nec_fire_golem: [{ skillId: 'nec_golem_mastery', pctPerRank: 10 }, { skillId: 'nec_iron_golem', pctPerRank: 6 }],
  nec_revive: [{ skillId: 'nec_skeleton_mastery', pctPerRank: 10 }],
  nec_teeth: [{ skillId: 'nec_bone_wall', pctPerRank: 12 }, { skillId: 'nec_bone_spear', pctPerRank: 12 }, { skillId: 'nec_bone_spirit', pctPerRank: 12 }],
  nec_bone_armor: [{ skillId: 'nec_bone_wall', pctPerRank: 12 }, { skillId: 'nec_bone_prison', pctPerRank: 12 }],
  nec_poison_dagger: [{ skillId: 'nec_poison_explosion', pctPerRank: 14 }, { skillId: 'nec_poison_nova', pctPerRank: 14 }],
  nec_corpse_explosion: [{ skillId: 'nec_amplify_damage', pctPerRank: 6 }],
  nec_poison_explosion: [{ skillId: 'nec_poison_dagger', pctPerRank: 12 }, { skillId: 'nec_poison_nova', pctPerRank: 12 }],
  nec_bone_spear: [{ skillId: 'nec_teeth', pctPerRank: 8 }, { skillId: 'nec_bone_wall', pctPerRank: 8 }, { skillId: 'nec_bone_prison', pctPerRank: 8 }, { skillId: 'nec_bone_spirit', pctPerRank: 8 }],
  nec_poison_nova: [{ skillId: 'nec_poison_dagger', pctPerRank: 10 }, { skillId: 'nec_poison_explosion', pctPerRank: 10 }],
  nec_bone_spirit: [{ skillId: 'nec_teeth', pctPerRank: 8 }, { skillId: 'nec_bone_wall', pctPerRank: 8 }, { skillId: 'nec_bone_spear', pctPerRank: 8 }, { skillId: 'nec_bone_prison', pctPerRank: 8 }],

  // === BARBARIAN ===
  bar_bash: [{ skillId: 'bar_stun', pctPerRank: 8 }, { skillId: 'bar_concentrate', pctPerRank: 6 }],
  bar_double_swing: [{ skillId: 'bar_bash', pctPerRank: 10 }],
  bar_stun: [{ skillId: 'bar_bash', pctPerRank: 8 }, { skillId: 'bar_war_cry', pctPerRank: 6 }],
  bar_double_throw: [{ skillId: 'bar_double_swing', pctPerRank: 8 }, { skillId: 'bar_throwing_mastery', pctPerRank: 8 }],
  bar_leap_attack: [{ skillId: 'bar_leap', pctPerRank: 10 }],
  bar_concentrate: [{ skillId: 'bar_bash', pctPerRank: 8 }, { skillId: 'bar_battle_orders', pctPerRank: 10 }],
  bar_frenzy: [{ skillId: 'bar_double_swing', pctPerRank: 8 }, { skillId: 'bar_taunt', pctPerRank: 8 }, { skillId: 'bar_berserk', pctPerRank: 6 }],
  bar_whirlwind: [{ skillId: 'bar_bash', pctPerRank: 6 }, { skillId: 'bar_concentrate', pctPerRank: 6 }, { skillId: 'bar_shout', pctPerRank: 5 }],
  bar_berserk: [{ skillId: 'bar_howl', pctPerRank: 10 }, { skillId: 'bar_shout', pctPerRank: 10 }],
  bar_war_cry: [{ skillId: 'bar_howl', pctPerRank: 8 }, { skillId: 'bar_taunt', pctPerRank: 8 }, { skillId: 'bar_battle_cry', pctPerRank: 8 }],

  // === PALADIN ===
  pal_holy_fire: [{ skillId: 'pal_resist_fire', pctPerRank: 16 }, { skillId: 'pal_salvation', pctPerRank: 6 }],
  pal_holy_freeze: [{ skillId: 'pal_resist_cold', pctPerRank: 15 }, { skillId: 'pal_salvation', pctPerRank: 7 }],
  pal_holy_shock: [{ skillId: 'pal_resist_lightning', pctPerRank: 12 }, { skillId: 'pal_salvation', pctPerRank: 5 }],
  pal_cleansing: [{ skillId: 'pal_prayer', pctPerRank: 10 }],
  pal_meditation: [{ skillId: 'pal_prayer', pctPerRank: 10 }],
  pal_sacrifice: [{ skillId: 'pal_redemption', pctPerRank: 12 }],
  pal_smite: [{ skillId: 'pal_holy_shield', pctPerRank: 10 }],
  pal_holy_bolt: [{ skillId: 'pal_prayer', pctPerRank: 10 }, { skillId: 'pal_blessed_hammer', pctPerRank: 12 }, { skillId: 'pal_fist_of_the_heavens', pctPerRank: 12 }],
  pal_zeal: [{ skillId: 'pal_sacrifice', pctPerRank: 12 }],
  pal_charge: [{ skillId: 'pal_vigor', pctPerRank: 15 }, { skillId: 'pal_might', pctPerRank: 15 }],
  pal_vengeance: [{ skillId: 'pal_resist_fire', pctPerRank: 10 }, { skillId: 'pal_resist_cold', pctPerRank: 10 }, { skillId: 'pal_resist_lightning', pctPerRank: 10 }],
  pal_blessed_hammer: [{ skillId: 'pal_blessed_aim', pctPerRank: 14 }, { skillId: 'pal_vigor', pctPerRank: 14 }],
  pal_holy_shield: [{ skillId: 'pal_defiance', pctPerRank: 12 }],
  pal_fist_of_the_heavens: [{ skillId: 'pal_holy_bolt', pctPerRank: 10 }, { skillId: 'pal_holy_shock', pctPerRank: 8 }],

  // === SORCERESS ===
  sor_fire_bolt: [{ skillId: 'sor_fire_ball', pctPerRank: 14 }, { skillId: 'sor_meteor', pctPerRank: 14 }],
  sor_inferno: [{ skillId: 'sor_warmth', pctPerRank: 12 }],
  sor_fire_ball: [{ skillId: 'sor_fire_bolt', pctPerRank: 14 }, { skillId: 'sor_meteor', pctPerRank: 14 }],
  sor_blaze: [{ skillId: 'sor_warmth', pctPerRank: 8 }, { skillId: 'sor_fire_wall', pctPerRank: 6 }],
  sor_fire_wall: [{ skillId: 'sor_warmth', pctPerRank: 6 }, { skillId: 'sor_inferno', pctPerRank: 5 }],
  sor_enchant: [{ skillId: 'sor_warmth', pctPerRank: 10 }],
  sor_meteor: [{ skillId: 'sor_fire_bolt', pctPerRank: 8 }, { skillId: 'sor_fire_ball', pctPerRank: 8 }, { skillId: 'sor_inferno', pctPerRank: 5 }],
  sor_hydra: [{ skillId: 'sor_fire_bolt', pctPerRank: 8 }, { skillId: 'sor_fire_ball', pctPerRank: 8 }],
  sor_charged_bolt: [{ skillId: 'sor_lightning', pctPerRank: 8 }],
  sor_nova: [{ skillId: 'sor_static_field', pctPerRank: 8 }],
  sor_lightning: [{ skillId: 'sor_charged_bolt', pctPerRank: 8 }, { skillId: 'sor_nova', pctPerRank: 8 }, { skillId: 'sor_chain_lightning', pctPerRank: 8 }],
  sor_chain_lightning: [{ skillId: 'sor_charged_bolt', pctPerRank: 6 }, { skillId: 'sor_nova', pctPerRank: 6 }, { skillId: 'sor_lightning', pctPerRank: 6 }],
  sor_thunder_storm: [{ skillId: 'sor_static_field', pctPerRank: 7 }],
  sor_energy_shield: [{ skillId: 'sor_telekinesis', pctPerRank: 8 }],
  sor_ice_bolt: [{ skillId: 'sor_ice_blast', pctPerRank: 12 }, { skillId: 'sor_glacial_spike', pctPerRank: 12 }, { skillId: 'sor_blizzard', pctPerRank: 12 }],
  sor_frost_nova: [{ skillId: 'sor_blizzard', pctPerRank: 10 }, { skillId: 'sor_frozen_orb', pctPerRank: 10 }],
  sor_ice_blast: [{ skillId: 'sor_ice_bolt', pctPerRank: 8 }, { skillId: 'sor_glacial_spike', pctPerRank: 8 }, { skillId: 'sor_blizzard', pctPerRank: 8 }],
  sor_glacial_spike: [{ skillId: 'sor_ice_bolt', pctPerRank: 6 }, { skillId: 'sor_ice_blast', pctPerRank: 6 }, { skillId: 'sor_frozen_orb', pctPerRank: 6 }],
  sor_blizzard: [{ skillId: 'sor_ice_bolt', pctPerRank: 6 }, { skillId: 'sor_ice_blast', pctPerRank: 6 }, { skillId: 'sor_glacial_spike', pctPerRank: 6 }],
  sor_frozen_orb: [{ skillId: 'sor_ice_bolt', pctPerRank: 6 }, { skillId: 'sor_ice_blast', pctPerRank: 4 }],

  // === DRUID ===
  dru_firestorm: [{ skillId: 'dru_molten_boulder', pctPerRank: 14 }, { skillId: 'dru_fissure', pctPerRank: 14 }],
  dru_molten_boulder: [{ skillId: 'dru_firestorm', pctPerRank: 10 }, { skillId: 'dru_volcano', pctPerRank: 10 }],
  dru_arctic_blast: [{ skillId: 'dru_cyclone_armor', pctPerRank: 12 }, { skillId: 'dru_hurricane', pctPerRank: 12 }],
  dru_fissure: [{ skillId: 'dru_firestorm', pctPerRank: 12 }, { skillId: 'dru_volcano', pctPerRank: 12 }],
  dru_cyclone_armor: [{ skillId: 'dru_twister', pctPerRank: 10 }, { skillId: 'dru_tornado', pctPerRank: 10 }, { skillId: 'dru_hurricane', pctPerRank: 10 }],
  dru_twister: [{ skillId: 'dru_tornado', pctPerRank: 10 }, { skillId: 'dru_hurricane', pctPerRank: 10 }],
  dru_volcano: [{ skillId: 'dru_molten_boulder', pctPerRank: 12 }, { skillId: 'dru_fissure', pctPerRank: 12 }],
  dru_tornado: [{ skillId: 'dru_cyclone_armor', pctPerRank: 9 }, { skillId: 'dru_twister', pctPerRank: 9 }, { skillId: 'dru_hurricane', pctPerRank: 9 }],
  dru_armageddon: [{ skillId: 'dru_fissure', pctPerRank: 10 }, { skillId: 'dru_molten_boulder', pctPerRank: 10 }, { skillId: 'dru_volcano', pctPerRank: 10 }],
  dru_hurricane: [{ skillId: 'dru_cyclone_armor', pctPerRank: 9 }, { skillId: 'dru_twister', pctPerRank: 9 }, { skillId: 'dru_tornado', pctPerRank: 9 }],
  dru_feral_rage: [{ skillId: 'dru_werewolf', pctPerRank: 8 }, { skillId: 'dru_lycanthropy', pctPerRank: 8 }],
  dru_maul: [{ skillId: 'dru_werebear', pctPerRank: 10 }, { skillId: 'dru_lycanthropy', pctPerRank: 8 }],
  dru_rabies: [{ skillId: 'dru_poison_creeper', pctPerRank: 15 }],
  dru_fire_claws: [{ skillId: 'dru_firestorm', pctPerRank: 12 }, { skillId: 'dru_fissure', pctPerRank: 12 }],
  dru_shock_wave: [{ skillId: 'dru_maul', pctPerRank: 10 }, { skillId: 'dru_werebear', pctPerRank: 8 }],
  dru_fury: [{ skillId: 'dru_feral_rage', pctPerRank: 10 }, { skillId: 'dru_werewolf', pctPerRank: 8 }],
  dru_spirit_wolf: [{ skillId: 'dru_raven', pctPerRank: 8 }, { skillId: 'dru_dire_wolf', pctPerRank: 8 }, { skillId: 'dru_grizzly', pctPerRank: 8 }],
  dru_dire_wolf: [{ skillId: 'dru_spirit_wolf', pctPerRank: 10 }, { skillId: 'dru_grizzly', pctPerRank: 10 }],
  dru_grizzly: [{ skillId: 'dru_spirit_wolf', pctPerRank: 10 }, { skillId: 'dru_dire_wolf', pctPerRank: 10 }],

  // === WARLOCK ===
  war_miasma_bolt: [{ skillId: 'war_miasma_chain', pctPerRank: 12 }, { skillId: 'war_abyss', pctPerRank: 10 }],
  war_ring_of_fire: [{ skillId: 'war_flame_wave', pctPerRank: 12 }, { skillId: 'war_apocalypse', pctPerRank: 10 }],
  war_miasma_chain: [{ skillId: 'war_miasma_bolt', pctPerRank: 12 }, { skillId: 'war_abyss', pctPerRank: 10 }],
  war_flame_wave: [{ skillId: 'war_ring_of_fire', pctPerRank: 12 }, { skillId: 'war_apocalypse', pctPerRank: 10 }],
  war_apocalypse: [{ skillId: 'war_ring_of_fire', pctPerRank: 10 }, { skillId: 'war_flame_wave', pctPerRank: 10 }],
  war_abyss: [{ skillId: 'war_miasma_bolt', pctPerRank: 10 }, { skillId: 'war_miasma_chain', pctPerRank: 10 }, { skillId: 'war_sigil_death', pctPerRank: 8 }],
  war_cleave: [{ skillId: 'war_levitation_mastery', pctPerRank: 10 }, { skillId: 'war_echoing_strike', pctPerRank: 10 }],
  war_echoing_strike: [{ skillId: 'war_cleave', pctPerRank: 12 }, { skillId: 'war_mirrored_blades', pctPerRank: 10 }],
  war_blade_warp: [{ skillId: 'war_echoing_strike', pctPerRank: 10 }, { skillId: 'war_levitation_mastery', pctPerRank: 8 }],
  war_eldritch_blast: [{ skillId: 'war_echoing_strike', pctPerRank: 10 }, { skillId: 'war_hex_bane', pctPerRank: 10 }],
  war_mirrored_blades: [{ skillId: 'war_echoing_strike', pctPerRank: 12 }, { skillId: 'war_blade_warp', pctPerRank: 10 }],
  war_summon_goatman: [{ skillId: 'war_demonic_mastery', pctPerRank: 10 }, { skillId: 'war_blood_oath', pctPerRank: 8 }],
  war_summon_tainted: [{ skillId: 'war_demonic_mastery', pctPerRank: 10 }, { skillId: 'war_summon_goatman', pctPerRank: 8 }],
  war_blood_boil: [{ skillId: 'war_blood_oath', pctPerRank: 12 }, { skillId: 'war_consume', pctPerRank: 10 }],
  war_summon_defiler: [{ skillId: 'war_demonic_mastery', pctPerRank: 10 }, { skillId: 'war_summon_tainted', pctPerRank: 8 }],
  war_bind_demon: [{ skillId: 'war_demonic_mastery', pctPerRank: 12 }, { skillId: 'war_engorge', pctPerRank: 10 }],
};

for (const cls of DIA_CLASSES) {
  for (const tree of cls.trees) {
    for (const skill of tree.skills) {
      const syn = DIA_SKILL_SYNERGIES[skill.id];
      if (syn && syn.length > 0) {
        skill.synergies = syn;
      }
    }
  }
}

export const DIA_CLASS_MAP: Record<DiaClassId, DiaClassDef> = DIA_CLASSES.reduce(
  (acc, cls) => {
    acc[cls.id] = cls;
    return acc;
  },
  {} as Record<DiaClassId, DiaClassDef>,
);

export function findSkillInClass(classId: DiaClassId, skillId: string): DiaSkillDef | undefined {
  const cls = DIA_CLASS_MAP[classId];
  if (!cls) return undefined;
  for (const tree of cls.trees) {
    const found = tree.skills.find((s) => s.id === skillId);
    if (found) return found;
  }
  return undefined;
}

export const DIA_MOVEMENT_SKILL_IDS = [
  'sor_teleport',
  'war_blade_warp',
  'asn_dragon_flight',
  'pal_charge',
  'bar_leap_attack',
  'bar_leap',
] as const;

export type DiaMovementSkillId = (typeof DIA_MOVEMENT_SKILL_IDS)[number];

export interface DiaActiveMovementSkill {
  skill: DiaSkillDef;
  rank: number;
  effRank: number;
  cooldownSec: number;
  fromEnigma: boolean;
}

/**
 * Returns the cooldown in seconds for a learned D2 movement skill used via the Dash slot.
 */
export function computeDiaMovementSkillCooldownSec(
  skillId: DiaMovementSkillId | string,
  effRank: number,
  hasEnigmaTeleport = false,
): number {
  const r = Math.max(1, effRank);
  if (skillId === 'sor_teleport' && hasEnigmaTeleport) {
    return 0.6;
  }
  switch (skillId) {
    case 'sor_teleport':
      return Number(Math.max(0.55, 1.35 - Math.min(0.7, r * 0.04)).toFixed(2));
    case 'war_blade_warp':
      return Number(Math.max(0.7, 1.5 - Math.min(0.65, r * 0.04)).toFixed(2));
    case 'asn_dragon_flight':
      return Number(Math.max(0.85, 1.8 - Math.min(0.75, r * 0.045)).toFixed(2));
    case 'pal_charge':
      return Number(Math.max(0.75, 1.6 - Math.min(0.65, r * 0.04)).toFixed(2));
    case 'bar_leap_attack':
      return Number(Math.max(0.95, 1.9 - Math.min(0.75, r * 0.045)).toFixed(2));
    case 'bar_leap':
      return Number(Math.max(0.85, 1.75 - Math.min(0.7, r * 0.04)).toFixed(2));
    default:
      return 1.6;
  }
}

/**
 * Resolves the highest-priority learned movement skill for the current Diablo II character
 * (or Enigma Runeword +1 Teleport if no class movement skill is learned yet).
 */
export function getActiveDiaMovementSkill(
  profile: { classId: DiaClassId | null; skills: Record<string, number> } | null | undefined,
  derived?: { allSkills?: number; teleport?: boolean } | null,
): DiaActiveMovementSkill | null {
  if (!profile) return null;
  const allSkills = derived?.allSkills || 0;
  const hasEnigma = Boolean(derived?.teleport);
  if (profile.classId) {
    for (const skillId of DIA_MOVEMENT_SKILL_IDS) {
      const rawRank = profile.skills?.[skillId] || 0;
      if (rawRank > 0) {
        const sk = findSkillInClass(profile.classId, skillId);
        if (sk) {
          const effRank = rawRank + allSkills;
          return {
            skill: sk,
            rank: rawRank,
            effRank,
            cooldownSec: computeDiaMovementSkillCooldownSec(skillId, effRank, hasEnigma),
            fromEnigma: false,
          };
        }
      }
    }
  }
  if (hasEnigma) {
    const tpSkill = findSkillInClass('sorceress', 'sor_teleport');
    if (tpSkill) {
      const effRank = Math.max(1, 1 + allSkills);
      return {
        skill: tpSkill,
        rank: 1,
        effRank,
        cooldownSec: 0.6,
        fromEnigma: true,
      };
    }
  }
  return null;
}
