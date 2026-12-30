--!strict
-- ReplicatedStorage/Shared/ClassesData (ModuleScript)
-- v1.0 3 Playable Classes: Barbarian (Melee), Sorceress (Magic), Amazon (Ranged)
-- Skills map 1:1 to SNSHero diaSkillsData.ts and atlas_skills_v1 (4x4 @ 128px)

export type SkillSpec = {
	id: string,
	slot: "basic" | "s1" | "s2" | "s3",
	i18nKey: string,
	atlasCol: number,
	atlasRow: number,
	cooldown: number,
	mpCost: number,
	dmgMult: number,
	range: number,
	kind: "melee" | "whirlwind" | "leap" | "buff_party" | "proj" | "multishot" | "nova_frost" | "teleport" | "meteor" | "chain_lightning",
	projKey: string?,
	vfxKey: string?,
}

export type ClassSpec = {
	id: string,
	i18nKey: string,
	descKey: string,
	spriteKey: string,
	accent: Color3,
	baseHp: number,
	baseMp: number,
	hpPerLevel: number,
	mpPerLevel: number,
	baseAtk: number,
	atkPerLevel: number,
	baseDef: number,
	walkSpeed: number,
	skills: { basic: SkillSpec, s1: SkillSpec, s2: SkillSpec, s3: SkillSpec },
}

local ClassesData: { [string]: ClassSpec } = {
	barbarian = {
		id = "barbarian",
		i18nKey = "cls_barbarian",
		descKey = "cls_barbarian_desc",
		spriteKey = "barbarian",
		accent = Color3.fromRGB(220, 68, 56),
		baseHp = 190,
		baseMp = 70,
		hpPerLevel = 28,
		mpPerLevel = 6,
		baseAtk = 26,
		atkPerLevel = 5,
		baseDef = 16,
		walkSpeed = 19,
		skills = {
			basic = { id = "bar_bash", slot = "basic", i18nKey = "sk_bar_bash", atlasCol = 0, atlasRow = 0, cooldown = 0.36, mpCost = 0, dmgMult = 1.0, range = 8.4, kind = "melee", vfxKey = "vfx_hit_slash_crit" },
			s1 = { id = "bar_whirlwind", slot = "s1", i18nKey = "sk_bar_whirlwind", atlasCol = 1, atlasRow = 0, cooldown = 3.2, mpCost = 16, dmgMult = 0.78, range = 9.8, kind = "whirlwind", vfxKey = "vfx_bar_whirlwind" },
			s2 = { id = "bar_leap_attack", slot = "s2", i18nKey = "sk_bar_leap_attack", atlasCol = 2, atlasRow = 0, cooldown = 4.5, mpCost = 18, dmgMult = 2.1, range = 14.0, kind = "leap", vfxKey = "vfx_hit_slash_crit" },
			s3 = { id = "bar_battle_orders", slot = "s3", i18nKey = "sk_bar_battle_orders", atlasCol = 3, atlasRow = 0, cooldown = 14.0, mpCost = 22, dmgMult = 0, range = 28.0, kind = "buff_party", vfxKey = "vfx_bar_battle_orders" },
		},
	},
	sorceress = {
		id = "sorceress",
		i18nKey = "cls_sorceress",
		descKey = "cls_sorceress_desc",
		spriteKey = "sorceress",
		accent = Color3.fromRGB(96, 152, 248),
		baseHp = 135,
		baseMp = 140,
		hpPerLevel = 16,
		mpPerLevel = 16,
		baseAtk = 30,
		atkPerLevel = 6,
		baseDef = 9,
		walkSpeed = 18.5,
		skills = {
			basic = { id = "sor_fire_ball", slot = "basic", i18nKey = "sk_sor_fire_ball", atlasCol = 0, atlasRow = 1, cooldown = 0.42, mpCost = 4, dmgMult = 1.05, range = 30.0, kind = "proj", projKey = "proj_fireball", vfxKey = "vfx_hit_slash_crit" },
			s1 = { id = "sor_frost_nova", slot = "s1", i18nKey = "sk_sor_frost_nova", atlasCol = 1, atlasRow = 1, cooldown = 3.8, mpCost = 20, dmgMult = 1.45, range = 13.5, kind = "nova_frost", vfxKey = "vfx_sor_frost_nova" },
			s2 = { id = "sor_teleport", slot = "s2", i18nKey = "sk_sor_teleport", atlasCol = 2, atlasRow = 1, cooldown = 2.6, mpCost = 14, dmgMult = 0, range = 18.0, kind = "teleport", vfxKey = "vfx_portal_blue" },
			s3 = { id = "sor_meteor", slot = "s3", i18nKey = "sk_sor_meteor", atlasCol = 3, atlasRow = 1, cooldown = 6.5, mpCost = 34, dmgMult = 2.9, range = 24.0, kind = "meteor", vfxKey = "vfx_sor_meteor_flame" },
		},
	},
	amazon = {
		id = "amazon",
		i18nKey = "cls_amazon",
		descKey = "cls_amazon_desc",
		spriteKey = "amazon",
		accent = Color3.fromRGB(234, 179, 8),
		baseHp = 160,
		baseMp = 95,
		hpPerLevel = 22,
		mpPerLevel = 10,
		baseAtk = 28,
		atkPerLevel = 5.5,
		baseDef = 12,
		walkSpeed = 20,
		skills = {
			basic = { id = "ama_magic_arrow", slot = "basic", i18nKey = "sk_ama_magic_arrow", atlasCol = 0, atlasRow = 2, cooldown = 0.34, mpCost = 0, dmgMult = 0.96, range = 32.0, kind = "proj", projKey = "proj_arrow", vfxKey = "vfx_hit_slash_crit" },
			s1 = { id = "ama_multiple_shot", slot = "s1", i18nKey = "sk_ama_multiple_shot", atlasCol = 1, atlasRow = 2, cooldown = 2.4, mpCost = 14, dmgMult = 0.95, range = 30.0, kind = "multishot", projKey = "proj_arrow", vfxKey = "vfx_hit_slash_crit" },
			s2 = { id = "ama_freezing_arrow", slot = "s2", i18nKey = "sk_ama_freezing_arrow", atlasCol = 2, atlasRow = 2, cooldown = 4.0, mpCost = 20, dmgMult = 1.85, range = 30.0, kind = "proj", projKey = "proj_ice_arrow", vfxKey = "vfx_sor_frost_nova" },
			s3 = { id = "ama_lightning_fury", slot = "s3", i18nKey = "sk_ama_lightning_fury", atlasCol = 3, atlasRow = 2, cooldown = 5.5, mpCost = 26, dmgMult = 2.35, range = 28.0, kind = "chain_lightning", projKey = "proj_lightning_bolt", vfxKey = "vfx_ama_lightning_fury" },
		},
	},
}

return ClassesData
