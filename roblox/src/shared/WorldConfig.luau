--!strict
-- ReplicatedStorage/Shared/WorldConfig (ModuleScript)
-- Unified Act 1 v1.0 World Topology:
--   1. Elwin Village (Safe Shared Hub)           X: -62..62,   Z: -48..48
--   2. Act 1 Northern Wilds (Seamless East Rd)   X: 62..224,   Z: -52..52
--   3. Red Glass Courtyard + Boss & Tower Plaza  X: 224..364,  Z: -52..52
--   4. Pooled Co-op Arenas (Zero-Latency Same-Server):
--        LucianArena_1 (0, 0, -240), LucianArena_2 (140, 0, -240)
--        TowerArena_1  (0, 0, 240),  TowerArena_2  (140, 0, 240)

local WorldConfig = {}

-- Open-World Rebirth-Tiered Co-op Slots:
--   * Arena / Tower Co-op Instances: 1..99 (Lucian 1-2, Tower 11-12)
--   * Open World by Rebirth Tier R:  100 + R (Rebirth 0 = 100, Rebirth 1 = 101, ...)
-- All players with the SAME rebirthCount share the exact same open-world slot & co-op hunt together!
WorldConfig.OPEN_SLOT_BASE = 100

function WorldConfig.openSlotForRebirth(rebirthCount: number?): number
	local rb = math.max(0, math.floor(tonumber(rebirthCount) or 0))
	return WorldConfig.OPEN_SLOT_BASE + rb
end

function WorldConfig.isOpenSlot(slot: number?): boolean
	local s = math.floor(tonumber(slot) or 0)
	return s == 0 or s >= WorldConfig.OPEN_SLOT_BASE
end

function WorldConfig.rebirthFromOpenSlot(slot: number?): number
	local s = math.floor(tonumber(slot) or 0)
	if s >= WorldConfig.OPEN_SLOT_BASE then
		return s - WorldConfig.OPEN_SLOT_BASE
	end
	return 0
end

WorldConfig.SPAWN_TOWN = Vector3.new(0, 3.2, 10)
WorldConfig.SPAWN_BOSS_PLAZA = Vector3.new(316, 3.2, 0)

WorldConfig.BOSS_STAGING_POS = Vector3.new(338, 0.4, -17)
WorldConfig.TOWER_STAGING_POS = Vector3.new(338, 0.4, 17)
WorldConfig.STAGING_RADIUS = 11.5
WorldConfig.NEARBY_TOWER_NOTIFY_RADIUS = 130

WorldConfig.ZONES = {
	{
		id = "elwin_town",
		i18nKey = "zone_elwin_town",
		mood = "ElwinTown",
		ostKey = "ost_elwin_town",
		minX = -62, maxX = 62, minZ = -48, maxZ = 48,
		camPitch = 34, camDist = 64,
		safe = true,
	},
	{
		id = "act1_wilds",
		i18nKey = "zone_act1_wilds",
		mood = "NorthernWilds",
		ostKey = "ost_northern_wilds",
		minX = 62, maxX = 224, minZ = -52, maxZ = 52,
		camPitch = 35, camDist = 66,
		safe = false,
	},
	{
		id = "redglass_court",
		i18nKey = "zone_redglass_court",
		mood = "RedGlassDungeon",
		ostKey = "ost_redglass_court",
		minX = 224, maxX = 364, minZ = -52, maxZ = 52,
		camPitch = 36, camDist = 68,
		safe = false,
	},
	{
		id = "lucian_sanctum_1",
		i18nKey = "zone_lucian_sanctum",
		mood = "LucianSanctum",
		ostKey = "ost_lucian_boss",
		minX = -42, maxX = 42, minZ = -742, maxZ = -658,
		camPitch = 38, camDist = 74,
		safe = false,
	},
	{
		id = "lucian_sanctum_2",
		i18nKey = "zone_lucian_sanctum",
		mood = "LucianSanctum",
		ostKey = "ost_lucian_boss",
		minX = 318, maxX = 402, minZ = -742, maxZ = -658,
		camPitch = 38, camDist = 74,
		safe = false,
	},
	{
		id = "tower_arena_1",
		i18nKey = "zone_abyss_tower",
		mood = "AbyssTower",
		ostKey = "ost_abyss_tower",
		minX = -42, maxX = 42, minZ = 658, maxZ = 742,
		camPitch = 38, camDist = 74,
		safe = false,
	},
	{
		id = "tower_arena_2",
		i18nKey = "zone_abyss_tower",
		mood = "AbyssTower",
		ostKey = "ost_abyss_tower",
		minX = 318, maxX = 402, minZ = 658, maxZ = 742,
		camPitch = 38, camDist = 74,
		safe = false,
	},
}

WorldConfig.LUCIAN_ARENAS = {
	{ slot = 1, center = Vector3.new(0, 0, -700), playerSpawn = Vector3.new(0, 3.2, -676), bossSpawn = Vector3.new(0, 3.5, -714) },
	{ slot = 2, center = Vector3.new(360, 0, -700), playerSpawn = Vector3.new(360, 3.2, -676), bossSpawn = Vector3.new(360, 3.5, -714) },
}

WorldConfig.TOWER_ARENAS = {
	{ slot = 1, center = Vector3.new(0, 0, 700), playerSpawn = Vector3.new(0, 3.2, 720) },
	{ slot = 2, center = Vector3.new(360, 0, 700), playerSpawn = Vector3.new(360, 3.2, 720) },
}

WorldConfig.NPCS = {
	{ id = "gawain", action = "armory", i18nKey = "npc_gawain", spriteKey = "npc_gawain", pos = Vector3.new(-22, 3.0, -14) },
	{ id = "grimli", action = "shop", i18nKey = "npc_grimli", spriteKey = "npc_grimli", pos = Vector3.new(-21, 3.0, 14) },
	{ id = "elwin", action = "bank", i18nKey = "npc_elwin", spriteKey = "npc_elwin", pos = Vector3.new(22, 3.0, -14) },
	{ id = "balian", action = "tavern", i18nKey = "npc_balian", spriteKey = "npc_balian", pos = Vector3.new(21, 3.0, 14) },
	{ id = "malfuon", action = "warp_plaza", i18nKey = "npc_malfuon", spriteKey = "npc_malfuon", pos = Vector3.new(12, 3.0, -20) },
	{ id = "celia", action = "altar", i18nKey = "npc_celia", spriteKey = "npc_celia", pos = Vector3.new(-10, 3.0, -20) },
}

WorldConfig.FIELD_SPAWNS = {
	-- Northern Wilds Pocket 1: Frostwolves (Lv 1-2)
	{ name = "Wild_Wolf_1", sprite = "frostwolf", i18nKey = "mob_frostwolf", lv = 1, hp = 120, dmg = 10, xp = 32, gold = 16, pos = Vector3.new(98, 3.2, -16) },
	{ name = "Wild_Wolf_2", sprite = "frostwolf", i18nKey = "mob_frostwolf", lv = 2, hp = 145, dmg = 12, xp = 38, gold = 20, pos = Vector3.new(116, 3.2, 14) },
	{ name = "Wild_Wolf_3", sprite = "frostwolf", i18nKey = "mob_frostwolf", lv = 2, hp = 145, dmg = 12, xp = 38, gold = 20, pos = Vector3.new(132, 3.2, -8) },
	-- Northern Wilds Pocket 2: Crimson Raiders (Lv 3-4)
	{ name = "Wild_Raider_1", sprite = "crimsonraider", i18nKey = "mob_crimsonraider", lv = 3, hp = 210, dmg = 16, xp = 54, gold = 30, pos = Vector3.new(164, 3.2, -18) },
	{ name = "Wild_Raider_2", sprite = "crimsonraider", i18nKey = "mob_crimsonraider", lv = 4, hp = 240, dmg = 18, xp = 62, gold = 36, pos = Vector3.new(186, 3.2, 12) },
	{ name = "Wild_Raider_3", sprite = "crimsonraider", i18nKey = "mob_crimsonraider", lv = 4, hp = 240, dmg = 18, xp = 62, gold = 36, pos = Vector3.new(202, 3.2, -10) },
	-- Red Glass Approach: Lancers, Guards, Necrotic Vipers (Lv 5-7)
	{ name = "Court_Lancer_1", sprite = "redglass_lancer", i18nKey = "mob_redglass_lancer", lv = 5, hp = 310, dmg = 22, xp = 85, gold = 48, pos = Vector3.new(248, 3.2, -18) },
	{ name = "Court_Viper_1", sprite = "necrotic_viper", i18nKey = "mob_necrotic_viper", lv = 6, hp = 290, dmg = 25, xp = 92, gold = 52, pos = Vector3.new(266, 3.2, 18) },
	{ name = "Court_Guard_1", sprite = "palaceguard", i18nKey = "mob_palaceguard", lv = 7, hp = 420, dmg = 28, xp = 120, gold = 68, pos = Vector3.new(288, 3.2, -6) },
}

function WorldConfig.getZoneAt(pos: Vector3)
	for _, z in WorldConfig.ZONES do
		if pos.X >= z.minX and pos.X <= z.maxX and pos.Z >= z.minZ and pos.Z <= z.maxZ then
			return z
		end
	end
	return WorldConfig.ZONES[1]
end

return WorldConfig
