--!strict
-- ReplicatedStorage/Shared/ItemsData (ModuleScript)
-- Diablo-style 10-slot equipment, 4 rarities, potions, Grimli shop & Boss Unique drops
-- Icons map 1:1 to atlas_items_v1 (4x4 @ 128px)

export type Rarity = "normal" | "magic" | "rare" | "unique"
export type EquipSlot = "weapon" | "offhand" | "helm" | "armor" | "gloves" | "belt" | "boots" | "amulet" | "ring1" | "ring2"

export type ItemInstance = {
	uid: string,
	baseId: string,
	slot: EquipSlot,
	rarity: Rarity,
	nameEn: string,
	nameKo: string,
	atlasCol: number,
	atlasRow: number,
	ilvl: number,
	reinforce: number,
	atk: number,
	def: number,
	hp: number,
	mp: number,
	critPct: number,
	sellGold: number,
}

local ItemsData = {}

ItemsData.SLOTS = {
	"weapon", "offhand", "helm", "armor", "gloves",
	"belt", "boots", "amulet", "ring1", "ring2",
}

ItemsData.RARITY_COLOR = {
	normal = Color3.fromRGB(238, 238, 238),
	magic = Color3.fromRGB(96, 165, 250),
	rare = Color3.fromRGB(250, 204, 21),
	unique = Color3.fromRGB(245, 158, 11),
}

ItemsData.BASES = {
	{ id = "wpn_sword", slot = "weapon" :: EquipSlot, en = "Elwin Longsword", ko = "엘윈 장검", col = 0, row = 0, atk = 12, def = 0, hp = 0, mp = 0 },
	{ id = "wpn_axe", slot = "weapon" :: EquipSlot, en = "Grimli Battle Axe", ko = "그림리 전투도끼", col = 1, row = 0, atk = 15, def = 0, hp = 10, mp = 0 },
	{ id = "wpn_staff", slot = "weapon" :: EquipSlot, en = "Starlight Grimoire", ko = "별빛 비전서", col = 2, row = 0, atk = 14, def = 0, hp = 0, mp = 24 },
	{ id = "wpn_bow", slot = "weapon" :: EquipSlot, en = "Wind-Silk Warbow", ko = "바람비단 전투활", col = 3, row = 0, atk = 13, def = 0, hp = 0, mp = 10 },
	{ id = "off_shield", slot = "offhand" :: EquipSlot, en = "Silver Buckler", ko = "은빛 버클러", col = 0, row = 1, atk = 0, def = 10, hp = 25, mp = 0 },
	{ id = "helm_iron", slot = "helm" :: EquipSlot, en = "Winged Knight Helm", ko = "날개 기사 투구", col = 1, row = 1, atk = 2, def = 8, hp = 22, mp = 8 },
	{ id = "arm_leather", slot = "armor" :: EquipSlot, en = "Northern Brigandine", ko = "북방 가죽갑옷", col = 2, row = 1, atk = 0, def = 12, hp = 32, mp = 0 },
	{ id = "arm_plate", slot = "armor" :: EquipSlot, en = "Archon Plate", ko = "아콘 플레이트", col = 3, row = 1, atk = 0, def = 18, hp = 48, mp = 0 },
	{ id = "gloves", slot = "gloves" :: EquipSlot, en = "Forge Gauntlets", ko = "대장간 건틀릿", col = 1, row = 2, atk = 6, def = 5, hp = 12, mp = 0 },
	{ id = "belt", slot = "belt" :: EquipSlot, en = "Vanguard Sash", ko = "선봉대 허리띠", col = 2, row = 2, atk = 0, def = 5, hp = 26, mp = 12 },
	{ id = "boots", slot = "boots" :: EquipSlot, en = "Stride Greaves", ko = "질풍 각반", col = 3, row = 2, atk = 3, def = 6, hp = 18, mp = 6 },
	{ id = "amulet", slot = "amulet" :: EquipSlot, en = "Sunburst Amulet", ko = "태양광 아뮬렛", col = 0, row = 3, atk = 7, def = 4, hp = 20, mp = 20 },
	{ id = "ring1", slot = "ring1" :: EquipSlot, en = "Oath Sapphire Ring", ko = "서약 사파이어 반지", col = 1, row = 3, atk = 5, def = 2, hp = 14, mp = 14 },
	{ id = "ring2", slot = "ring2" :: EquipSlot, en = "Starlight Signet", ko = "성진 인장 반지", col = 1, row = 3, atk = 5, def = 3, hp = 14, mp = 14 },
}

ItemsData.UNIQUES = {
	{
		baseId = "wpn_sword", slot = "weapon" :: EquipSlot, col = 0, row = 0,
		en = "Lucian's Crimson Fang", ko = "루시안의 진홍 송곳니",
		atk = 44, def = 6, hp = 60, mp = 25, critPct = 14,
	},
	{
		baseId = "arm_gold", slot = "armor" :: EquipSlot, col = 0, row = 2,
		en = "Sacred Armor of Elwin", ko = "엘윈의 성광 갑주",
		atk = 10, def = 42, hp = 140, mp = 35, critPct = 6,
	},
	{
		baseId = "amulet", slot = "amulet" :: EquipSlot, col = 0, row = 3,
		en = "Aleksandar's Star Crest", ko = "알렉산다르의 별빛 문장",
		atk = 22, def = 14, hp = 85, mp = 55, critPct = 12,
	},
}

ItemsData.POTIONS = {
	hp = { id = "hp", en = "Healing Potion", ko = "치유 물약", healPct = 0.45, price = 35, col = 2, row = 3 },
	mp = { id = "mp", en = "Mana Potion", ko = "마나 물약", manaPct = 0.55, price = 35, col = 3, row = 3 },
}

local PREFIXES = {
	{ en = "Sturdy", ko = "견고한", def = 6, hp = 16 },
	{ en = "Fierce", ko = "맹렬한", atk = 8, crit = 3 },
	{ en = "Arcane", ko = "비전의", atk = 6, mp = 24 },
	{ en = "Elwin's", ko = "엘윈의", atk = 7, def = 5, hp = 24 },
	{ en = "Crimson", ko = "진홍의", atk = 11, crit = 5 },
}

local nextUid = 1

function ItemsData.rollDrop(ilvl: number, guaranteedRarity: Rarity?): ItemInstance
	nextUid += 1
	local uid = string.format("itm_%d_%d", os.time(), nextUid)
	local r = math.random()
	local rarity: Rarity = guaranteedRarity or (if r < 0.06 then "unique" elseif r < 0.24 then "rare" elseif r < 0.62 then "magic" else "normal")

	if rarity == "unique" then
		local u = ItemsData.UNIQUES[math.random(1, #ItemsData.UNIQUES)]
		local mult = 1 + math.max(0, ilvl - 5) * 0.08
		return {
			uid = uid, baseId = u.baseId, slot = u.slot, rarity = "unique",
			nameEn = u.en, nameKo = u.ko, atlasCol = u.col, atlasRow = u.row,
			ilvl = ilvl, reinforce = 0,
			atk = math.floor(u.atk * mult), def = math.floor(u.def * mult),
			hp = math.floor(u.hp * mult), mp = math.floor(u.mp * mult),
			critPct = u.critPct, sellGold = math.floor(240 + ilvl * 35),
		}
	end

	local base = ItemsData.BASES[math.random(1, #ItemsData.BASES)]
	local scale = 1 + (ilvl - 1) * 0.14
	local rarMult = if rarity == "rare" then 1.55 elseif rarity == "magic" then 1.25 else 1.0
	local pref = if rarity ~= "normal" then PREFIXES[math.random(1, #PREFIXES)] else nil

	local atk = math.floor((base.atk + (pref and pref.atk or 0)) * scale * rarMult)
	local def = math.floor((base.def + (pref and pref.def or 0)) * scale * rarMult)
	local hp = math.floor((base.hp + (pref and pref.hp or 0)) * scale * rarMult)
	local mp = math.floor((base.mp + (pref and pref.mp or 0)) * scale * rarMult)
	local crit = (pref and pref.crit or 0) + (if rarity == "rare" then 4 elseif rarity == "magic" then 2 else 0)

	return {
		uid = uid,
		baseId = base.id,
		slot = base.slot,
		rarity = rarity,
		nameEn = if pref then (pref.en .. " " .. base.en) else base.en,
		nameKo = if pref then (pref.ko .. " " .. base.ko) else base.ko,
		atlasCol = base.col,
		atlasRow = base.row,
		ilvl = ilvl,
		reinforce = 0,
		atk = atk,
		def = def,
		hp = hp,
		mp = mp,
		critPct = crit,
		sellGold = math.floor((22 + ilvl * 10) * rarMult),
	}
end

return ItemsData
