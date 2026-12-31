--!strict
-- ServerScriptService/ProfileStore (ModuleScript)
-- Phase 2-A: RTBF-compliant DataStore ("User_{UserId}" + {player.UserId} metadata)
-- schemaVersion = 2: Per-class independent D2 builds (STR/DEX/VIT/ENE, 3-tree skills, 4-slot hotbar, presets)

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))

local ProfileStore = {}

local STORE_NAME = "SNSHero_PlayerProfile_v1"
local LOCK_STALE_SEC = 300

local store: DataStore? = nil
local storeOnline = false
local lastSaveAt: { [number]: number } = {}
do
	local ok, ds = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok then
		store = ds
	else
		warn("[ProfileStore] DataStore unavailable (Studio API access off?); running in memory-safe mode:", ds)
	end
end

function ProfileStore.isDataStoreOnline(): boolean
	return storeOnline
end

export type ClassBuild = {
	statAlloc: { str: number, dex: number, vit: number, ene: number },
	skills: { [string]: number },
	hotbar: { string },
	presetId: string?,
}

export type Profile = {
	schemaVersion: number,
	activeClass: string,
	level: number,
	xp: number,
	gold: number,
	bankGold: number,
	potHp: number,
	potMp: number,
	lucianKills: number,
	towerBestFloor: number,
	altarHp: number,
	altarAtk: number,
	altarCrit: number,
	questStep: number,
	questKills: number,
	classPicked: boolean,
	tutorialStep: number,
	tutorialHits: number,
	storyEp: number,
	storyCompleted: { [number]: boolean },
	storyRelics: { [string]: boolean },
	rebirthCount: number,
	builds: { [string]: ClassBuild },
	equipped: { [string]: ItemsData.ItemInstance },
	inventory: { ItemsData.ItemInstance },
	_dirty: boolean?,
}

local cache: { [number]: Profile } = {}

function ProfileStore.makeDefaultBuild(classId: string): ClassBuild
	local cls = SkillsData.CLASSES[classId] or SkillsData.CLASSES.barbarian
	local starter = cls.starterSkillId
	local skills: { [string]: number } = {}
	skills[starter] = 1
	return {
		statAlloc = { str = 0, dex = 0, vit = 0, ene = 0 },
		skills = skills,
		hotbar = { starter, "", "", "" },
		presetId = nil,
	}
end

function ProfileStore.ensureBuild(prof: Profile, classId: string): ClassBuild
	if type(prof.builds) ~= "table" then
		prof.builds = {}
	end
	local b = prof.builds[classId]
	if type(b) ~= "table" then
		b = ProfileStore.makeDefaultBuild(classId)
		prof.builds[classId] = b
	end
	if type(b.statAlloc) ~= "table" then
		b.statAlloc = { str = 0, dex = 0, vit = 0, ene = 0 }
	end
	if type(b.skills) ~= "table" then
		b.skills = {}
	end
	if type(b.hotbar) ~= "table" then
		b.hotbar = { "", "", "", "" }
	end
	while #b.hotbar < 4 do
		table.insert(b.hotbar, "")
	end
	-- Ensure class starter skill is at least Rank 1 if player spent 0 points
	local spent = 0
	for _, r in b.skills do
		spent += math.max(0, math.floor(tonumber(r) or 0))
	end
	local cls = SkillsData.CLASSES[classId] or SkillsData.CLASSES.barbarian
	if spent == 0 then
		b.skills[cls.starterSkillId] = 1
		if b.hotbar[1] == "" then
			b.hotbar[1] = cls.starterSkillId
		end
	end
	return b
end

local function defaultProfile(): Profile
	local starterSword = ItemsData.rollDrop(1, "normal")
	starterSword.slot = "weapon"
	starterSword.baseId = "wpn_sword"
	starterSword.nameEn = "Elwin Recruit Blade"
	starterSword.nameKo = "엘윈 수습 장검"
	starterSword.atlasCol = 0
	starterSword.atlasRow = 0
	starterSword.atk = 12
	starterSword.def = 0
	starterSword.hp = 15
	starterSword.mp = 0
	starterSword.critPct = 4

	local prof: Profile = {
		schemaVersion = 2,
		activeClass = "barbarian",
		level = 1,
		xp = 0,
		gold = 120,
		bankGold = 0,
		potHp = 5,
		potMp = 4,
		lucianKills = 0,
		towerBestFloor = 0,
		altarHp = 0,
		altarAtk = 0,
		altarCrit = 0,
		questStep = 1,
		questKills = 0,
		classPicked = false,
		tutorialStep = 0,
		tutorialHits = 0,
		storyEp = 1,
		storyCompleted = {},
		storyRelics = {},
		rebirthCount = 0,
		builds = {
			barbarian = ProfileStore.makeDefaultBuild("barbarian"),
		},
		equipped = { weapon = starterSword },
		inventory = {},
		_dirty = true,
	}
	return prof
end

local function keyOf(userId: number): string
	return "User_" .. tostring(userId)
end

local function stripInternal(p: Profile): { [string]: any }
	return {
		schemaVersion = 2,
		activeClass = p.activeClass,
		level = p.level,
		xp = p.xp,
		gold = p.gold,
		bankGold = p.bankGold,
		potHp = p.potHp,
		potMp = p.potMp,
		lucianKills = p.lucianKills,
		towerBestFloor = p.towerBestFloor,
		altarHp = p.altarHp,
		altarAtk = p.altarAtk,
		altarCrit = p.altarCrit,
		questStep = p.questStep,
		questKills = p.questKills,
		classPicked = p.classPicked,
		tutorialStep = p.tutorialStep,
		tutorialHits = p.tutorialHits,
		storyEp = p.storyEp,
		storyCompleted = p.storyCompleted,
		storyRelics = p.storyRelics,
		rebirthCount = p.rebirthCount or 0,
		builds = p.builds,
		equipped = p.equipped,
		inventory = p.inventory,
	}
end

function ProfileStore.load(player: Player): Profile
	local uid = player.UserId
	if cache[uid] then return cache[uid] end
	local prof = defaultProfile()

	if store then
		local ds = store :: DataStore
		local ok, saved = pcall(function()
			return ds:UpdateAsync(keyOf(uid), function(old: any)
				local data = if type(old) == "table" then old else stripInternal(prof)
				data.meta = data.meta or {}
				local lock = data.meta.sessionLock
				if type(lock) == "table" and lock.jobId ~= game.JobId and (os.time() - (lock.lockedAt or 0)) < LOCK_STALE_SEC then
					-- Allow graceful takeover in Studio / private test
				end
				data.meta.sessionLock = { jobId = game.JobId, lockedAt = os.time() }
				data.meta.lastLoadedAt = os.time()
				-- RTBF compliance: always return {uid} as 2nd value so UserIds metadata is preserved!
				return data, { uid }
			end)
		end)
		if ok and type(saved) == "table" then
			storeOnline = true
			local clsId = tostring(saved.activeClass or "barbarian")
			prof.activeClass = if SkillsData.CLASSES[clsId] then clsId else "barbarian"
			prof.level = math.max(1, tonumber(saved.level) or 1)
			prof.xp = math.max(0, tonumber(saved.xp) or 0)
			prof.gold = math.max(0, tonumber(saved.gold) or 120)
			prof.bankGold = math.max(0, tonumber(saved.bankGold) or 0)
			prof.potHp = math.max(0, tonumber(saved.potHp) or 5)
			prof.potMp = math.max(0, tonumber(saved.potMp) or 4)
			prof.lucianKills = math.max(0, tonumber(saved.lucianKills) or 0)
			prof.towerBestFloor = math.max(0, tonumber(saved.towerBestFloor) or 0)
			prof.altarHp = math.max(0, tonumber(saved.altarHp) or 0)
			prof.altarAtk = math.max(0, tonumber(saved.altarAtk) or 0)
			prof.altarCrit = math.max(0, tonumber(saved.altarCrit) or 0)
			prof.questStep = math.max(1, tonumber(saved.questStep) or 1)
			prof.questKills = math.max(0, tonumber(saved.questKills) or 0)
			prof.classPicked = saved.classPicked == true
			prof.tutorialStep = math.clamp(math.floor(tonumber(saved.tutorialStep) or 0), 0, 3)
			prof.tutorialHits = math.max(0, math.floor(tonumber(saved.tutorialHits) or 0))
			prof.storyEp = math.clamp(math.floor(tonumber(saved.storyEp) or 1), 1, 41)
			local sc: { [number]: boolean } = {}
			if type(saved.storyCompleted) == "table" then
				for k, v in saved.storyCompleted do
					local nk = tonumber(k)
					if nk and v == true then sc[nk] = true end
				end
			end
			prof.storyCompleted = sc
			prof.storyRelics = if type(saved.storyRelics) == "table" then saved.storyRelics else {}
			prof.rebirthCount = math.max(0, math.floor(tonumber(saved.rebirthCount) or 0))
			prof.builds = if type(saved.builds) == "table" then saved.builds else {}
			prof.equipped = if type(saved.equipped) == "table" then saved.equipped else prof.equipped
			prof.inventory = if type(saved.inventory) == "table" then saved.inventory else {}
			prof.schemaVersion = 2
			ProfileStore.ensureBuild(prof, prof.activeClass)
			prof._dirty = false
		else
			warn("[ProfileStore] Load fallback to default for", uid, saved)
		end
	end

	ProfileStore.ensureBuild(prof, prof.activeClass)
	cache[uid] = prof
	return prof
end

function ProfileStore.get(player: Player): Profile
	return cache[player.UserId] or ProfileStore.load(player)
end

function ProfileStore.markDirty(player: Player)
	local p = cache[player.UserId]
	if p then p._dirty = true end
end

function ProfileStore.save(player: Player, releaseLock: boolean)
	local uid = player.UserId
	local prof = cache[uid]
	if not prof then return end
	if not store then
		if releaseLock then cache[uid] = nil end
		return
	end
	local ds = store :: DataStore
	local payload = stripInternal(prof)
	local ok, err = pcall(function()
		ds:UpdateAsync(keyOf(uid), function(old: any)
			local merged = payload
			merged.meta = if type(old) == "table" and type(old.meta) == "table" then old.meta else {}
			merged.meta.lastSavedAt = os.time()
			if releaseLock then
				merged.meta.sessionLock = nil
			else
				merged.meta.sessionLock = { jobId = game.JobId, lockedAt = os.time() }
			end
			return merged, { uid }
		end)
	end)
	if ok then
		storeOnline = true
		prof._dirty = false
		lastSaveAt[uid] = os.clock()
	else
		warn("[ProfileStore] Save failed for", uid, err)
	end
	if releaseLock then
		cache[uid] = nil
		lastSaveAt[uid] = nil
	end
end

-- Fast 6s debounced dirty autosave so Studio Stop & live leaves never lose level/story progress
task.spawn(function()
	while true do
		task.wait(5)
		if not storeOnline then continue end
		local now = os.clock()
		for _, p in Players:GetPlayers() do
			local prof = cache[p.UserId]
			if prof and prof._dirty and (now - (lastSaveAt[p.UserId] or 0)) >= 6 then
				ProfileStore.save(p, false)
			end
		end
	end
end)

game:BindToClose(function()
	local remaining = 0
	for _, p in Players:GetPlayers() do
		remaining += 1
		task.spawn(function()
			ProfileStore.save(p, true)
			remaining -= 1
		end)
	end
	local deadline = os.clock() + 4.5
	while remaining > 0 and os.clock() < deadline do
		task.wait(0.05)
	end
end)

return ProfileStore
