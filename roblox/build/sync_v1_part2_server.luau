local ChangeHistoryService = game:GetService('ChangeHistoryService')
local ReplicatedStorage = game:GetService('ReplicatedStorage')
local ServerScriptService = game:GetService('ServerScriptService')
local StarterPlayer = game:GetService('StarterPlayer')
local StarterPlayerScripts = StarterPlayer:WaitForChild('StarterPlayerScripts')

local function getRoot(name)
	if name == 'ReplicatedStorage' then return ReplicatedStorage
	elseif name == 'ServerScriptService' then return ServerScriptService
	elseif name == 'StarterPlayerScripts' then return StarterPlayerScripts end
	error('Unknown root: ' .. name)
end

local function ensureFolder(parent, path)
	if path == '' then return parent end
	local cur = parent
	for seg in string.gmatch(path, '[^/]+') do
		local nxt = cur:FindFirstChild(seg)
		if not nxt then
			nxt = Instance.new('Folder')
			nxt.Name = seg
			nxt.Parent = cur
		end
		cur = nxt
	end
	return cur
end

local function upsert(rootName, subPath, name, className, source, runContext)
	local parent = ensureFolder(getRoot(rootName), subPath)
	local existing = parent:FindFirstChild(name)
	if existing and existing.ClassName ~= className then
		existing:Destroy()
		existing = nil
	end
	local inst = existing or Instance.new(className)
	inst.Name = name
	if runContext then inst.RunContext = runContext end
	inst.Source = source
	inst.Parent = parent
	return inst
end

upsert('ServerScriptService', '', 'ProfileStore', 'ModuleScript', [=====[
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

]=====], nil)
upsert('ServerScriptService', '', 'LeaderboardService', 'ModuleScript', [=====[
--!strict
-- ServerScriptService/LeaderboardService (ModuleScript)
-- OrderedDataStore ("SNSHero_TowerBestFloor_v1") for Roblox Friends/Global Leaderboard + leaderstats

local DataStoreService = game:GetService("DataStoreService")

local Players = game:GetService("Players")
local LeaderboardService = {}

local ods: OrderedDataStore? = nil
do
	local ok, res = pcall(function()
		return DataStoreService:GetOrderedDataStore("SNSHero_TowerBestFloor_v1")
	end)
	if ok then ods = res end
end

function LeaderboardService.setupPlayer(player: Player, level: number, towerBest: number, lucianKills: number)
	local ls = player:FindFirstChild("leaderstats")
	if not ls then
		ls = Instance.new("Folder")
		ls.Name = "leaderstats"
		ls.Parent = player
	end
	local function setInt(name: string, val: number)
		local iv = ls:FindFirstChild(name) :: IntValue?
		if not iv then
			iv = Instance.new("IntValue")
			iv.Name = name
			iv.Parent = ls
		end
		iv.Value = val
	end
	setInt("Lv", level)
	setInt("Tower", towerBest)
	setInt("Lucian", lucianKills)

	-- Register default score in OrderedDataStore (keyed User_{UserId} with RTBF userIds)
	if ods then
		local store = ods :: OrderedDataStore
		task.spawn(function()
			pcall(function()
				store:UpdateAsync("User_" .. tostring(player.UserId), function(old: any)
					local cur = tonumber(old) or 0
					return math.max(cur, towerBest), { player.UserId }
				end)
			end)
		end)
	end
end

function LeaderboardService.updateStats(player: Player, level: number, towerBest: number, lucianKills: number)
	local ls = player:FindFirstChild("leaderstats")
	if ls then
		local lv = ls:FindFirstChild("Lv") :: IntValue?
		local tw = ls:FindFirstChild("Tower") :: IntValue?
		local lu = ls:FindFirstChild("Lucian") :: IntValue?
		if lv then lv.Value = level end
		if tw then tw.Value = towerBest end
		if lu then lu.Value = lucianKills end
	end
	if ods and towerBest > 0 then
		local store = ods :: OrderedDataStore
		task.spawn(function()
			pcall(function()
				store:UpdateAsync("User_" .. tostring(player.UserId), function(old: any)
					local cur = tonumber(old) or 0
					return math.max(cur, towerBest), { player.UserId }
				end)
			end)
		end)
	end
end

function LeaderboardService.getTopRankings(): { { name: string, floor: number, level: number, userId: number } }
	local byUid: { [number]: { name: string, floor: number, level: number, userId: number } } = {}

	if ods then
		local store = ods :: OrderedDataStore
		local ok, pages = pcall(function()
			return store:GetSortedAsync(false, 10)
		end)
		if ok and pages then
			local okPage, list = pcall(function()
				return pages:GetCurrentPage()
			end)
			if okPage and type(list) == "table" then
				for _, entry in list do
					local uid = tonumber(string.match(tostring(entry.key), "User_(%d+)"))
					if uid then
						local uname = "Hero #" .. tostring(uid)
						local okN, nm = pcall(function()
							return Players:GetNameFromUserIdAsync(uid)
						end)
						if okN and type(nm) == "string" and nm ~= "" then uname = nm end
						byUid[uid] = { name = uname, floor = tonumber(entry.value) or 0, level = 1, userId = uid }
					end
				end
			end
		end
	end

	-- Merge live server players so rankings are always populated & real-time (even in Studio offline mode)
	for _, p in Players:GetPlayers() do
		local ls = p:FindFirstChild("leaderstats")
		local tw = ls and ls:FindFirstChild("Tower") :: IntValue?
		local lv = ls and ls:FindFirstChild("Lv") :: IntValue?
		local fl = if tw then tw.Value else 0
		local cur = byUid[p.UserId]
		if cur then
			cur.name = p.DisplayName
			cur.floor = math.max(cur.floor, fl)
			cur.level = if lv then lv.Value else cur.level
		else
			byUid[p.UserId] = { name = p.DisplayName, floor = fl, level = if lv then lv.Value else 1, userId = p.UserId }
		end
	end

	local out = {}
	for _, v in byUid do table.insert(out, v) end
	table.sort(out, function(a, b)
		if a.floor ~= b.floor then return a.floor > b.floor end
		return a.level > b.level
	end)
	while #out > 10 do table.remove(out) end
	return out
end

return LeaderboardService

]=====], nil)
upsert('ServerScriptService', '', 'LootService', 'ModuleScript', [=====[
--!strict
-- ServerScriptService/LootService (ModuleScript)
-- Phase 2-A: Server-Authoritative D2 Progression, 8-Class Skill Trees, 4-Skill Hotbar,
-- STR/DEX/VIT/ENE Stats, Build Presets, Compact HRP Sync (<520B), 3D Drops, Forge & Bank

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local D2Formulas = require(Shared:WaitForChild("D2Formulas"))
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LeaderboardService = require(script.Parent:WaitForChild("LeaderboardService"))
local MultiplayerService = require(script.Parent:WaitForChild("MultiplayerService"))

local LootService = {}

local MAX_INV = 40
local stateRemote: RemoteEvent
local toastRemote: RemoteEvent

local function xpForNextLevel(lv: number): number
	return math.floor(100 + (lv - 1) * 85 + (lv - 1) * (lv - 1) * 18)
end

function LootService.computeStats(prof: ProfileStore.Profile): D2Formulas.DerivedStats
	local build = ProfileStore.ensureBuild(prof, prof.activeClass)
	return D2Formulas.computeDerivedStats(
		prof.activeClass,
		prof.level,
		build.statAlloc,
		build.skills,
		prof.equipped,
		prof.altarHp,
		prof.altarAtk,
		prof.altarCrit,
		prof.storyRelics,
		prof.rebirthCount
	)
end

local function packHotbarVec(build: ProfileStore.ClassBuild, slotIdx: number, allSkills: number): Vector3
	local sid = build.hotbar[slotIdx] or ""
	local hardRank = if sid ~= "" then math.max(0, math.floor(build.skills[sid] or 0)) else 0
	local sk = if sid ~= "" then SkillsData.SKILLS[sid] else nil
	if sk and hardRank > 0 and SkillsData.isEquippable(sk) then
		local effRank = hardRank + allSkills
		local synPct = math.floor(SkillsData.getSynergyMult(sid, build.skills) * 100 + 0.5)
		return Vector3.new(sk.numId, effRank, synPct)
	end
	return Vector3.zero
end

function LootService.syncPlayer(player: Player, resetVitals: boolean?)
	local prof = ProfileStore.get(player)
	local build = ProfileStore.ensureBuild(prof, prof.activeClass)
	if not build.presetId or build.hotbar[2] == "" then
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
	end
	local stats = LootService.computeStats(prof)

	local ch = player.Character
	local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		local oldV = root:GetAttribute("V") :: Vector3?
		local oldV2 = root:GetAttribute("V2") :: Vector3?
		local oldSlot = if oldV2 then math.floor(oldV2.Z + 0.5) else 0
		local slot = if WorldConfig.isOpenSlot(oldSlot) then WorldConfig.openSlotForRebirth(prof.rebirthCount) else oldSlot
		local curHp = if resetVitals or not oldV then stats.maxHp else math.min(stats.maxHp, oldV.X)
		local curMp = if resetVitals or not oldV then stats.maxMp else math.min(stats.maxMp, oldV.Z)

		root:SetAttribute("Cls", prof.activeClass)
		root:SetAttribute("V", Vector3.new(curHp, stats.maxHp, curMp))
		root:SetAttribute("V2", Vector3.new(stats.maxMp, prof.level, slot))
		root:SetAttribute("St", Vector3.new(stats.atk, stats.def, stats.crit))
		root:SetAttribute("D2C", Vector3.new(stats.attackRating, stats.blockChance, stats.spellPowerPct))
		root:SetAttribute("D2S", Vector3.new(stats.fcrMult, stats.iasMult, stats.frwMult))
		root:SetAttribute("D2L", Vector3.new(stats.lifeLeech, stats.manaLeech, stats.crushingBlow))
		root:SetAttribute("R1", Vector3.new(stats.fireRes, stats.coldRes, stats.lightRes))
		root:SetAttribute("R2", Vector3.new(stats.poisonRes, stats.physDr, stats.allSkills))
		root:SetAttribute("HB1", packHotbarVec(build, 1, stats.allSkills))
		root:SetAttribute("HB2", packHotbarVec(build, 2, stats.allSkills))
		root:SetAttribute("HB3", packHotbarVec(build, 3, stats.allSkills))
		root:SetAttribute("HB4", packHotbarVec(build, 4, stats.allSkills))
		root:SetAttribute("PQ", Vector2.new(prof.potHp, prof.potMp))
	end
	if ch then
		ch:SetAttribute("SpriteCharacter", prof.activeClass)
	end

	LeaderboardService.updateStats(player, prof.level, prof.towerBestFloor, prof.lucianKills)

	if stateRemote then
		stateRemote:FireClient(player, {
			activeClass = prof.activeClass,
			level = prof.level,
			xp = prof.xp,
			xpNext = xpForNextLevel(prof.level),
			gold = prof.gold,
			bankGold = prof.bankGold,
			potHp = prof.potHp,
			potMp = prof.potMp,
			lucianKills = prof.lucianKills,
			towerBestFloor = prof.towerBestFloor,
			altarHp = prof.altarHp or 0,
			altarAtk = prof.altarAtk or 0,
			altarCrit = prof.altarCrit or 0,
			questStep = prof.questStep or 1,
			questKills = prof.questKills or 0,
			classPicked = prof.classPicked == true,
			tutorialStep = prof.tutorialStep or 0,
			tutorialHits = prof.tutorialHits or 0,
			storyEp = prof.storyEp or 1,
			storyCompleted = prof.storyCompleted or {},
			storyRelics = prof.storyRelics or {},
			rebirthCount = prof.rebirthCount or 0,
			coopPartyCount = math.max(1, MultiplayerService.getPartyCount(prof.rebirthCount or 0)),
			isStudio = RunService:IsStudio(),
			dataStoreOnline = ProfileStore.isDataStoreOnline(),
			build = build,
			equipped = prof.equipped,
			inventory = prof.inventory,
			stats = stats,
		})
	end
end

-- Forward declaration for automatic preset skill allocation
local applyPresetToBuild: (prof: ProfileStore.Profile, classId: string, presetId: string?) -> ()

function LootService.grantXpAndGold(player: Player, xpGain: number, goldGain: number)
	local prof = ProfileStore.get(player)
	local rbMult = 1 + (prof.rebirthCount or 0) * 0.20
	prof.xp += math.floor(xpGain * rbMult + 0.5)
	prof.gold += math.floor(goldGain * rbMult + 0.5)
	local leveled = false
	while prof.xp >= xpForNextLevel(prof.level) do
		prof.xp -= xpForNextLevel(prof.level)
		prof.level += 1
		leveled = true
	end
	if leveled then
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
	end
	ProfileStore.markDirty(player)
	LootService.syncPlayer(player, leveled)
	if leveled and toastRemote then
		toastRemote:FireClient(player, { kind = "levelup", level = prof.level })
	end
end

function LootService.advanceQuest(player: Player, trigger: "kill" | "gear" | "clear")
	local prof = ProfileStore.get(player)
	local step = prof.questStep or 1
	if step == 1 and trigger == "kill" then
		prof.questKills = (prof.questKills or 0) + 1
		if prof.questKills >= 3 then
			prof.questStep = 2
			ProfileStore.markDirty(player)
			LootService.grantXpAndGold(player, 80, 120)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "quest_clear", step = 1, gold = 120, xp = 80 })
			end
		else
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif step == 2 and trigger == "gear" then
		prof.questStep = 3
		ProfileStore.markDirty(player)
		LootService.grantXpAndGold(player, 100, 150)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "quest_clear", step = 2, gold = 150, xp = 100 })
		end
	elseif step == 3 and trigger == "clear" then
		prof.questStep = 4
		ProfileStore.markDirty(player)
		LootService.grantXpAndGold(player, 250, 300)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "quest_clear", step = 3, gold = 300, xp = 250 })
		end
	end
end

function LootService.spawnPersonalDrop(owner: Player, worldPos: Vector3, item: ItemsData.ItemInstance)
	local folder = workspace:FindFirstChild("LootDrops")
	if not folder then
		folder = Instance.new("Folder")
		folder.Name = "LootDrops"
		folder.Parent = workspace
	end

	local rarColor = ItemsData.RARITY_COLOR[item.rarity] or Color3.new(1, 1, 1)
	local container = Instance.new("Model")
	container.Name = "Drop_" .. item.uid
	container:SetAttribute("OwnerId", owner.UserId)

	local prefabs = game:GetService("ServerStorage"):FindFirstChild("Prefabs")
	local pouchPrefab = prefabs and prefabs:FindFirstChild("loot_drop_pouch")
	local anchor: BasePart
	if pouchPrefab then
		local clone = pouchPrefab:Clone()
		for _, d in clone:GetDescendants() do
			if d:IsA("BasePart") then
				d.Anchored = true
				d.CanCollide = false
			end
		end
		clone:PivotTo(CFrame.new(worldPos.X, 1.2, worldPos.Z))
		clone.Parent = container
		anchor = clone:FindFirstChildWhichIsA("BasePart", true) :: BasePart
	else
		local p = Instance.new("Part")
		p.Name = "Pouch"
		p.Anchored = true
		p.CanCollide = false
		p.Shape = Enum.PartType.Ball
		p.Size = Vector3.new(2.0, 2.0, 2.0)
		p.Color = Color3.fromRGB(142, 92, 48)
		p.Material = Enum.Material.SmoothPlastic
		p.Position = Vector3.new(worldPos.X, 1.1, worldPos.Z)
		p.Parent = container
		anchor = p
	end

	local beam = Instance.new("Part")
	beam.Name = "RarityBeam"
	beam.Anchored = true
	beam.CanCollide = false
	beam.CanQuery = false
	beam.CastShadow = false
	beam.Material = Enum.Material.Neon
	beam.Color = rarColor
	beam.Transparency = if item.rarity == "normal" then 0.72 else 0.42
	beam.Size = Vector3.new(if item.rarity == "unique" then 1.0 else 0.55, if item.rarity == "unique" then 16 else 9, if item.rarity == "unique" then 1.0 else 0.55)
	beam.Position = Vector3.new(worldPos.X, beam.Size.Y * 0.5, worldPos.Z)
	beam.Parent = container

	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor
	bb.AlwaysOnTop = true
	bb.Size = UDim2.fromOffset(170, 26)
	bb.StudsOffsetWorldSpace = Vector3.new(0, 3.0, 0)
	bb.Parent = anchor

	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1)
	lbl.BackgroundColor3 = Color3.fromRGB(14, 16, 22)
	lbl.BackgroundTransparency = 0.25
	lbl.Font = Enum.Font.GothamBold
	lbl.TextSize = 12
	lbl.TextColor3 = rarColor
	lbl.Text = item.nameEn
	lbl.Parent = bb
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0, 6); c.Parent = lbl

	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Pick Up"
	prompt.ObjectText = item.nameEn
	prompt.MaxActivationDistance = 12
	prompt.HoldDuration = 0
	prompt.RequiresLineOfSight = false
	prompt.Parent = anchor

	local picked = false
	local function pickup(who: Player)
		if picked then return end
		if who.UserId ~= owner.UserId then return end
		picked = true
		local prof = ProfileStore.get(who)
		if #prof.inventory < MAX_INV then
			table.insert(prof.inventory, item)
			ProfileStore.markDirty(who)
			LootService.syncPlayer(who, false)
			if toastRemote then
				toastRemote:FireClient(who, { kind = "loot", item = item })
			end
		else
			prof.gold += item.sellGold
			ProfileStore.markDirty(who)
			LootService.syncPlayer(who, false)
		end
		container:Destroy()
	end

	prompt.Triggered:Connect(pickup)
	container.Parent = folder
	task.delay(45, function()
		if container.Parent then container:Destroy() end
	end)
end

-- Recursively invest prerequisites up to Rank 1 for preset application
local function investWithPrereqs(build: ProfileStore.ClassBuild, skillId: string, level: number, ptsLeft: number): number
	local sk = SkillsData.SKILLS[skillId]
	if not sk or level < sk.reqLevel or ptsLeft <= 0 then return ptsLeft end
	for _, req in sk.prereqs do
		if (build.skills[req] or 0) < 1 then
			ptsLeft = investWithPrereqs(build, req, level, ptsLeft)
			if (build.skills[req] or 0) < 1 then return ptsLeft end
		end
	end
	if ptsLeft > 0 and (build.skills[skillId] or 0) < sk.maxRank then
		build.skills[skillId] = (build.skills[skillId] or 0) + 1
		ptsLeft -= 1
	end
	return ptsLeft
end

-- Automatically allocates skills & fills all 4 hotbar slots [Q/E/R/F] from a chosen Build Preset
applyPresetToBuild = function(prof: ProfileStore.Profile, classId: string, presetId: string?)
	local cls = SkillsData.CLASSES[classId]
	if not cls then return end
	local chosen: SkillsData.PresetDef? = nil
	if presetId and presetId ~= "" then
		for _, pr in cls.presets do
			if pr.id == presetId then chosen = pr; break end
		end
	end
	if not chosen then
		chosen = cls.presets[1]
	end
	if not chosen then return end

	local build = ProfileStore.ensureBuild(prof, classId)
	build.skills = {}
	build.presetId = chosen.id

	-- 1) Immediately unlock the preset's 4 signature skills at Lv.1 and assign them to Q/E/R/F hotbar
	build.hotbar = { "", "", "", "" }
	local used: { [string]: boolean } = {}
	local hIdx = 1
	for _, sid in chosen.skillBar do
		local sk = SkillsData.SKILLS[sid]
		if hIdx <= 4 and sk and SkillsData.isEquippable(sk) and not used[sid] then
			build.skills[sid] = 1
			build.hotbar[hIdx] = sid
			used[sid] = true
			hIdx += 1
		end
	end
	-- Fill any remaining empty slot with class starter / active skills so all 4 buttons are always ready
	if hIdx <= 4 then
		for _, tree in cls.trees do
			for _, sid in tree.skillIds do
				local sk = SkillsData.SKILLS[sid]
				if hIdx <= 4 and sk and SkillsData.isEquippable(sk) and not used[sid] then
					build.skills[sid] = 1
					build.hotbar[hIdx] = sid
					used[sid] = true
					hIdx += 1
				end
			end
		end
	end

	-- 2) Invest remaining level-earned skill points automatically following the preset's priority plan
	local ptsLeft = math.max(0, D2Formulas.getTotalSkillPoints(prof.level))
	for _, step in chosen.plan do
		if ptsLeft <= 0 then break end
		local sk = SkillsData.SKILLS[step.id]
		if not sk then continue end
		local target = math.min(sk.maxRank, step.rank)
		while ptsLeft > 0 and (build.skills[step.id] or 0) < target do
			build.skills[step.id] = (build.skills[step.id] or 0) + 1
			ptsLeft -= 1
		end
	end
	-- Pour any leftover points into the preset's main signature skill (slot 1)
	if ptsLeft > 0 and build.hotbar[1] ~= "" then
		local mainSk = SkillsData.SKILLS[build.hotbar[1]]
		if mainSk then
			build.skills[mainSk.id] = math.min(mainSk.maxRank, (build.skills[mainSk.id] or 1) + ptsLeft)
		end
	end
end

function LootService.handleAction(player: Player, req: any)
	if type(req) ~= "table" then return end
	local prof = ProfileStore.get(player)
	local act = req.action

	if act == "switch_class" then
		local cid = tostring(req.classId)
		if SkillsData.CLASSES[cid] then
			prof.activeClass = cid
			local build = ProfileStore.ensureBuild(prof, cid)
			if not build.presetId or build.hotbar[2] == "" then
				applyPresetToBuild(prof, cid, build.presetId)
			end
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, true)
		end
	elseif act == "alloc_stat" then
		local statKey = tostring(req.stat)
		if statKey ~= "str" and statKey ~= "dex" and statKey ~= "vit" and statKey ~= "ene" then return end
		local amt = math.clamp(math.floor(tonumber(req.amount) or 1), 1, 25)
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		local add = math.min(amt, stats.statPointsLeft)
		if add > 0 then
			local allocAny: any = build.statAlloc
			allocAny[statKey] = (allocAny[statKey] or 0) + add
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "auto_alloc_stats" then
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		local rem = stats.statPointsLeft
		if rem <= 0 then return end
		local wStr, wDex, wVit, wEne = D2Formulas.getAutoStatWeights(prof.activeClass, build.skills)
		local aStr = math.floor(rem * wStr)
		local aDex = math.floor(rem * wDex)
		local aEne = math.floor(rem * wEne)
		local aVit = rem - aStr - aDex - aEne
		build.statAlloc.str += aStr
		build.statAlloc.dex += aDex
		build.statAlloc.vit += aVit
		build.statAlloc.ene += aEne
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
	elseif act == "invest_skill" then
		local sid = tostring(req.skillId)
		local sk = SkillsData.SKILLS[sid]
		if not sk or sk.classId ~= prof.activeClass then return end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		if stats.skillPointsLeft <= 0 then return end
		if not SkillsData.canInvest(sid, prof.level, build.skills) then return end
		build.skills[sid] = (build.skills[sid] or 0) + 1
		-- Auto-fill first empty hotbar slot when learning a new equippable skill!
		if build.skills[sid] == 1 and SkillsData.isEquippable(sk) then
			local already = false
			for i = 1, 4 do if build.hotbar[i] == sid then already = true; break end end
			if not already then
				for i = 1, 4 do
					if build.hotbar[i] == "" then
						build.hotbar[i] = sid
						break
					end
				end
			end
		end
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
	elseif act == "equip_hotbar" then
		local slotIdx = math.floor(tonumber(req.slot) or 0)
		local sid = tostring(req.skillId or "")
		if slotIdx < 1 or slotIdx > 4 then return end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		if sid == "" then
			build.hotbar[slotIdx] = ""
		else
			local sk = SkillsData.SKILLS[sid]
			if not sk or sk.classId ~= prof.activeClass or not SkillsData.isEquippable(sk) then return end
			if (build.skills[sid] or 0) < 1 then return end
			-- Avoid duplicates by swapping if skill is already in another slot
			for i = 1, 4 do
				if i ~= slotIdx and build.hotbar[i] == sid then
					build.hotbar[i] = build.hotbar[slotIdx]
				end
			end
			build.hotbar[slotIdx] = sid
		end
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "hotbar_ok" })
		end
	elseif act == "apply_preset" then
		local presetId = tostring(req.presetId)
		local cls = SkillsData.CLASSES[prof.activeClass]
		if not cls then return end
		applyPresetToBuild(prof, prof.activeClass, presetId)
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "preset_ok" })
		end
	elseif act == "reset_build" then
		local cost = if prof.level <= 10 then 0 else 100
		if prof.gold < cost then
			if toastRemote then toastRemote:FireClient(player, { kind = "no_gold" }) end
			return
		end
		prof.gold -= cost
		prof.builds[prof.activeClass] = ProfileStore.makeDefaultBuild(prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, nil)
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "reset_ok" })
		end
	elseif act == "equip" then
		local uid = tostring(req.uid)
		for idx, item in prof.inventory do
			if item.uid == uid then
				local prev = prof.equipped[item.slot]
				prof.equipped[item.slot] = item
				table.remove(prof.inventory, idx)
				if prev then table.insert(prof.inventory, prev) end
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, false)
				LootService.advanceQuest(player, "gear")
				break
			end
		end
	elseif act == "sell" then
		local uid = tostring(req.uid)
		for idx, item in prof.inventory do
			if item.uid == uid then
				local earned = item.sellGold or 10
				prof.gold += earned
				table.remove(prof.inventory, idx)
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, false)
				if toastRemote then
					toastRemote:FireClient(player, { kind = "sold", gold = earned })
				end
				break
			end
		end
	elseif act == "buy_potion" then
		local kind = tostring(req.kind)
		local spec = (ItemsData.POTIONS :: any)[kind]
		if spec and prof.gold >= spec.price then
			prof.gold -= spec.price
			if kind == "hp" then prof.potHp += 1 else prof.potMp += 1 end
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "reinforce_weapon" then
		local wpn = prof.equipped["weapon"]
		if not wpn then return end
		local cost = 80 + (wpn.reinforce or 0) * 65
		if prof.gold >= cost and (wpn.reinforce or 0) < 10 then
			prof.gold -= cost
			wpn.reinforce = (wpn.reinforce or 0) + 1
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "reinforced", level = wpn.reinforce })
			end
			LootService.advanceQuest(player, "gear")
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "upgrade_altar" then
		local stat = tostring(req.stat)
		local field = if stat == "hp" then "altarHp" elseif stat == "atk" then "altarAtk" elseif stat == "crit" then "altarCrit" else nil
		if not field then return end
		local curLv = ((prof :: any)[field] :: number?) or 0
		if curLv >= 5 then return end
		local cost = 60 + curLv * 50
		if prof.gold >= cost then
			prof.gold -= cost
			local profAny: any = prof
			profAny[field] = curLv + 1
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "altar", stat = stat, level = curLv + 1 })
			end
			LootService.advanceQuest(player, "gear")
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "get_leaderboard" then
		if toastRemote then
			toastRemote:FireClient(player, { kind = "leaderboard_data", entries = LeaderboardService.getTopRankings() })
		end
	elseif act == "bank_deposit" then
		if prof.gold > 0 then
			prof.bankGold += prof.gold
			prof.gold = 0
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "bank_withdraw" then
		if prof.bankGold > 0 then
			prof.gold += prof.bankGold
			prof.bankGold = 0
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "tavern_rest" then
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "rested" })
		end
	elseif act == "request_state" then
		LootService.syncPlayer(player, false)
	elseif act == "studio_boost_lv" and RunService:IsStudio() then
		prof.level = math.min(30, (prof.level or 1) + 5)
		prof.gold = (prof.gold or 0) + 500
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "levelup", level = prof.level })
		end
	elseif act == "studio_next_ep" and RunService:IsStudio() then
		prof.classPicked = true
		prof.tutorialStep = 3
		if (prof.storyEp or 1) <= 40 then
			prof.storyCompleted[prof.storyEp] = true
			prof.storyEp = math.min(41, (prof.storyEp or 1) + 1)
		else
			prof.storyEp = 1
		end
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, false)
	elseif act == "studio_jump_act" and RunService:IsStudio() then
		prof.classPicked = true
		prof.tutorialStep = 3
		local cur = prof.storyEp or 1
		if cur < 11 then
			for i = 1, 10 do prof.storyCompleted[i] = true end
			prof.storyEp = 11
			prof.level = math.max(prof.level, 10)
		elseif cur < 21 then
			for i = 1, 20 do prof.storyCompleted[i] = true end
			prof.storyEp = 21
			prof.level = math.max(prof.level, 20)
		elseif cur < 31 then
			for i = 1, 30 do prof.storyCompleted[i] = true end
			prof.storyEp = 31
			prof.level = math.max(prof.level, 30)
		else
			for i = 1, 40 do prof.storyCompleted[i] = true end
			prof.storyEp = 41
			prof.level = math.max(prof.level, 40)
			local storyEv = ReplicatedStorage:FindFirstChild("Remotes") and ReplicatedStorage.Remotes:FindFirstChild("StoryEvent") :: RemoteEvent?
			if storyEv then
				storyEv:FireClient(player, { kind = "ending_credits" })
			end
		end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, true)
	elseif act == "studio_force_save" and RunService:IsStudio() then
		ProfileStore.markDirty(player)
		ProfileStore.save(player, false)
		LootService.syncPlayer(player, false)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "saved_ok", online = ProfileStore.isDataStoreOnline() })
		end
	elseif act == "studio_sim_party" and RunService:IsStudio() then
		MultiplayerService.cycleStudioExtraParty(player)
		LootService.syncPlayer(player, false)
	end
end

function LootService.start()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	stateRemote = (remotes:FindFirstChild("ProfileState") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	stateRemote.Name = "ProfileState"
	toastRemote = (remotes:FindFirstChild("GameToast") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	toastRemote.Name = "GameToast"
	local actionRemote = (remotes:FindFirstChild("PlayerAction") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	actionRemote.Name = "PlayerAction"
	actionRemote.OnServerEvent:Connect(function(p, req) LootService.handleAction(p, req) end)

	local lastHpUsed: { [number]: number } = {}
	local lastMpUsed: { [number]: number } = {}
	RunService.PostSimulation:Connect(function()
		for _, p in Players:GetPlayers() do
			local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
			if not root then continue end
			local pu = root:GetAttribute("PU") :: Vector2?
			local pq = root:GetAttribute("PQ") :: Vector2?
			if not pu or not pq then continue end
			local changed = false
			if pu.X > (lastHpUsed[p.UserId] or 0) then
				lastHpUsed[p.UserId] = pu.X
				ProfileStore.get(p).potHp = math.max(0, math.floor(pq.X + 0.5))
				changed = true
			end
			if pu.Y > (lastMpUsed[p.UserId] or 0) then
				lastMpUsed[p.UserId] = pu.Y
				ProfileStore.get(p).potMp = math.max(0, math.floor(pq.Y + 0.5))
				changed = true
			end
			if changed then
				ProfileStore.markDirty(p)
				LootService.syncPlayer(p, false)
			end
		end
	end)

	local bus = ReplicatedStorage:WaitForChild("ServerBus")
	local killBus = bus:WaitForChild("EnemyKilled") :: BindableEvent
	killBus.Event:Connect(function(enemy: Model, eroot: BasePart)
		local slot = (eroot:GetAttribute("SessionSlot") :: number?) or WorldConfig.OPEN_SLOT_BASE
		local isOpen = WorldConfig.isOpenSlot(slot)
		local xp = (eroot:GetAttribute("RewardXp") :: number?) or 35
		local gold = (eroot:GetAttribute("RewardGold") :: number?) or 18
		local lv = (eroot:GetAttribute("EnemyLevel") :: number?) or 1
		local isBoss = eroot:GetAttribute("IsBoss") == true
		local partyMult = if isOpen then math.max(1, MultiplayerService.getPartyCount(WorldConfig.rebirthFromOpenSlot(slot))) else 1
		local coopXpBonus = 1 + math.min(0.50, (partyMult - 1) * 0.10)

		for _, p in Players:GetPlayers() do
			local proot = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			local pslot = math.floor(pv2.Z + 0.5)
			local eligible = (not isOpen and pslot == slot) or (isOpen and pslot == slot and (proot.Position - eroot.Position).Magnitude <= 95)
			if eligible then
				LootService.grantXpAndGold(p, math.floor(xp * coopXpBonus + 0.5), gold)
				if isOpen then
					LootService.advanceQuest(p, "kill")
				end
				local dropChance = if isBoss then 1.0 else 0.42
				if math.random() <= dropChance then
					local guar: ItemsData.Rarity? = if isBoss then (if math.random() < 0.45 then "unique" else "rare") else nil
					local item = ItemsData.rollDrop(lv + (if isBoss then 2 else 0), guar)
					local offset = Vector3.new((math.random() - 0.5) * 6, 0, (math.random() - 0.5) * 6)
					LootService.spawnPersonalDrop(p, eroot.Position + offset, item)
				end
			end
		end
	end)
end

return LootService

]=====], nil)
upsert('ServerScriptService', '', 'MultiplayerService', 'ModuleScript', [=====[
--!strict
-- ServerScriptService/MultiplayerService (ModuleScript)
-- Rebirth-Tiered Multiplayer Co-op Hunting Director:
--   1. Groups all players with the SAME rebirthCount into the same Open-World SessionSlot (100 + rebirthCount).
--   2. Dynamically scales Field Monster COUNT by participating players N (N mobs per spawn point, up to 6x cap).
--   3. Dynamically scales Open-World Story Boss MAX HP by participating players N (preserves HP% when allies join/leave).
--   4. Broadcasts live same-tier co-op party count & ally coordinates for HUD & World Map pins.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))

local MultiplayerService = {}

local MAX_MOB_MULT = 6
local spawnEnemyFn: ((string, string, string, Vector3, number, number, number, number, number, number, boolean, string?, boolean) -> Model)? = nil
local coopRemote: RemoteEvent? = nil
local toastRemote: RemoteEvent? = nil

-- Track spawned field mobs per rebirth tier: tierMobs[rb][spawnIdx][copyIdx] = Model
local tierMobs: { [number]: { [number]: { [number]: Model } } } = {}
local activeTiers: { [number]: number } = {} -- rb -> last known effective party count

-- Studio-only simulated co-op extra party members (always 0 in live servers!)
local studioExtraParty = 0

local function getPlayerSlot(player: Player): number
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then return WorldConfig.OPEN_SLOT_BASE end
	local v2 = root:GetAttribute("V2") :: Vector3?
	return if v2 then math.floor(v2.Z + 0.5) else WorldConfig.OPEN_SLOT_BASE
end

function MultiplayerService.getTierPlayers(rebirthCount: number, openWorldOnly: boolean?): { Player }
	local list = {}
	for _, p in Players:GetPlayers() do
		local prof = ProfileStore.get(p)
		if (prof.rebirthCount or 0) == rebirthCount then
			if not openWorldOnly or WorldConfig.isOpenSlot(getPlayerSlot(p)) then
				table.insert(list, p)
			end
		end
	end
	return list
end

function MultiplayerService.getPartyCount(rebirthCount: number): number
	local realCount = #MultiplayerService.getTierPlayers(rebirthCount, true)
	if realCount == 0 then
		-- Check if any player of this rebirth tier exists at all (e.g., temporarily in arena)
		local anyCount = #MultiplayerService.getTierPlayers(rebirthCount, false)
		if anyCount == 0 then return 0 end
		realCount = anyCount
	end
	local bonus = if RunService:IsStudio() then studioExtraParty else 0
	return math.max(1, realCount + bonus)
end

function MultiplayerService.getMobMultiplier(partyCount: number): number
	return math.clamp(math.max(1, partyCount), 1, MAX_MOB_MULT)
end

function MultiplayerService.getBossHpMultiplier(partyCount: number): number
	return math.max(1, partyCount)
end

function MultiplayerService.scaleBossRoot(bossModel: Model, partyCount: number)
	local root = bossModel:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then return end
	local mult = MultiplayerService.getBossHpMultiplier(partyCount)
	local baseMax = (root:GetAttribute("BaseMaxHp") :: number?) or (root:GetAttribute("MaxHp") :: number?) or 200
	if root:GetAttribute("BaseMaxHp") == nil then
		root:SetAttribute("BaseMaxHp", baseMax)
	end

	local oldMax = math.max(1, (root:GetAttribute("MaxHp") :: number?) or baseMax)
	local curHp = (root:GetAttribute("Hp") :: number?) or oldMax
	local newMax = math.max(1, math.floor(baseMax * mult + 0.5))

	if root:GetAttribute("PartyScale") ~= mult or oldMax ~= newMax then
		root:SetAttribute("MaxHp", newMax)
		if curHp > 0 then
			local ratio = math.clamp(curHp / oldMax, 0, 1)
			root:SetAttribute("Hp", math.max(1, math.ceil(newMax * ratio)))
		end
		root:SetAttribute("PartyScale", mult)
		bossModel:SetAttribute("PartyScale", mult)
	end
end

local function computeFormationOffset(copyIdx: number, totalCopies: number): Vector3
	if copyIdx <= 1 or totalCopies <= 1 then
		return Vector3.zero
	end
	local ringIdx = copyIdx - 1
	local ringTotal = totalCopies - 1
	local ang = (ringIdx / ringTotal) * math.pi * 2 + 0.45
	local radius = if ringTotal >= 4 then 9.5 else 7.2
	return Vector3.new(math.cos(ang) * radius, 0, math.sin(ang) * radius)
end

local function cleanupTierMobs(rb: number)
	local bySpawn = tierMobs[rb]
	if not bySpawn then return end
	for _, copies in bySpawn do
		for _, m in copies do
			if m and m.Parent then m:Destroy() end
		end
	end
	tierMobs[rb] = nil
end

local function syncTierFieldMobs(rb: number, partyCount: number)
	if not spawnEnemyFn then return end
	if partyCount <= 0 then
		cleanupTierMobs(rb)
		return
	end

	local mobMult = MultiplayerService.getMobMultiplier(partyCount)
	local openSlot = WorldConfig.openSlotForRebirth(rb)
	local rbHpMult = 1 + rb * 0.35
	local rbDmgMult = 1 + rb * 0.20

	local bySpawn = tierMobs[rb]
	if not bySpawn then
		bySpawn = {}
		tierMobs[rb] = bySpawn
	end

	for spIdx, sp in WorldConfig.FIELD_SPAWNS do
		local copies = bySpawn[spIdx]
		if not copies then
			copies = {}
			bySpawn[spIdx] = copies
		end

		-- Spawn up to mobMult copies for this spawn point
		for copyIdx = 1, mobMult do
			local existing = copies[copyIdx]
			if not existing or not existing.Parent then
				local offset = computeFormationOffset(copyIdx, mobMult)
				local spawnPos = sp.pos + offset
				local mobName = string.format("R%d_%s_%d", rb, sp.name, copyIdx)
				local m = spawnEnemyFn(
					mobName,
					sp.sprite,
					sp.i18nKey,
					spawnPos,
					sp.lv + rb * 4,
					math.floor(sp.hp * rbHpMult),
					math.floor(sp.dmg * rbDmgMult),
					math.floor(sp.xp * rbHpMult),
					math.floor(sp.gold * rbHpMult),
					openSlot,
					false,
					nil,
					false
				)
				m:SetAttribute("RebirthTier", rb)
				copies[copyIdx] = m
			end
		end

		-- Despawn surplus copies when players leave or change rebirth tier
		for copyIdx = mobMult + 1, MAX_MOB_MULT do
			local extra = copies[copyIdx]
			if extra then
				if extra.Parent then extra:Destroy() end
				copies[copyIdx] = nil
			end
		end
	end
end

local function syncTierBosses(rb: number, partyCount: number)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return end
	local openSlot = WorldConfig.openSlotForRebirth(rb)
	for _, m in enemiesFolder:GetChildren() do
		if not m:IsA("Model") then continue end
		local root = m:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then continue end
		if root:GetAttribute("IsBoss") == true and (root:GetAttribute("SessionSlot") or 0) == openSlot then
			MultiplayerService.scaleBossRoot(m, math.max(1, partyCount))
		end
	end
end

local function broadcastTierStatus(rb: number, partyCount: number)
	if not coopRemote then return end
	local members = MultiplayerService.getTierPlayers(rb, false)
	if #members == 0 then return end

	local mobMult = MultiplayerService.getMobMultiplier(partyCount)
	local bossMult = MultiplayerService.getBossHpMultiplier(partyCount)

	for _, p in members do
		local allies = {}
		for _, other in members do
			if other == p then continue end
			local oroot = other.Character and other.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if oroot then
				local ov2 = (oroot:GetAttribute("V2") :: Vector3?) or Vector3.zero
				if WorldConfig.isOpenSlot(math.floor(ov2.Z + 0.5)) then
					table.insert(allies, {
						name = other.DisplayName,
						x = math.floor(oroot.Position.X + 0.5),
						z = math.floor(oroot.Position.Z + 0.5),
						cls = (oroot:GetAttribute("Cls") :: string?) or "barbarian",
					})
				end
			end
		end

		coopRemote:FireClient(p, {
			kind = "coop_tier_status",
			rebirth = rb,
			partyCount = partyCount,
			mobMult = mobMult,
			bossHpMult = bossMult,
			allies = allies,
		})
	end
end

function MultiplayerService.refreshAll()
	-- Discover all active rebirth tiers across current players
	local seenTiers: { [number]: boolean } = {}
	for _, p in Players:GetPlayers() do
		local prof = ProfileStore.get(p)
		local rb = prof.rebirthCount or 0
		seenTiers[rb] = true
		-- Ensure open-world players stay pinned to their exact rebirth tier slot
		local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(80, prof.level or 1, WorldConfig.openSlotForRebirth(rb))
			local curSlot = math.floor(v2.Z + 0.5)
			local targetSlot = WorldConfig.openSlotForRebirth(rb)
			if WorldConfig.isOpenSlot(curSlot) and curSlot ~= targetSlot then
				root:SetAttribute("V2", Vector3.new(v2.X, v2.Y, targetSlot))
			end
		end
	end

	-- Clean up tiers that no longer have any players
	for rb in activeTiers do
		if not seenTiers[rb] then
			cleanupTierMobs(rb)
			activeTiers[rb] = nil
		end
	end

	-- Sync active tiers
	for rb in seenTiers do
		local cnt = MultiplayerService.getPartyCount(rb)
		activeTiers[rb] = cnt
		syncTierFieldMobs(rb, cnt)
		syncTierBosses(rb, cnt)
		broadcastTierStatus(rb, cnt)
	end
end

function MultiplayerService.cycleStudioExtraParty(player: Player): number
	if not RunService:IsStudio() then return 0 end
	studioExtraParty = (studioExtraParty + 1) % 4 -- 0 -> 1 -> 2 -> 3 -> 0 (1P -> 2P -> 3P -> 4P -> 1P)
	MultiplayerService.refreshAll()
	local prof = ProfileStore.get(player)
	local cnt = MultiplayerService.getPartyCount(prof.rebirthCount or 0)
	if toastRemote then
		toastRemote:FireClient(player, {
			kind = "coop_scale",
			partyCount = cnt,
			mobMult = MultiplayerService.getMobMultiplier(cnt),
			bossHpMult = MultiplayerService.getBossHpMultiplier(cnt),
		})
	end
	return cnt
end

function MultiplayerService.start(spawnEnemyCallback: any)
	spawnEnemyFn = spawnEnemyCallback

	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	coopRemote = (remotes:FindFirstChild("CoopEvent") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	(coopRemote :: RemoteEvent).Name = "CoopEvent"
	toastRemote = (remotes:FindFirstChild("GameToast") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	(toastRemote :: RemoteEvent).Name = "GameToast"

	MultiplayerService.refreshAll()

	Players.PlayerAdded:Connect(function()
		task.delay(0.5, MultiplayerService.refreshAll)
	end)
	Players.PlayerRemoving:Connect(function()
		task.delay(0.3, MultiplayerService.refreshAll)
	end)

	-- Periodic 1.2s heartbeat to keep mob counts, boss HP scaling, and ally map pins fresh
	task.spawn(function()
		while true do
			task.wait(1.2)
			MultiplayerService.refreshAll()
		end
	end)
end

return MultiplayerService

]=====], nil)
upsert('ServerScriptService', '', 'CoopDirector', 'ModuleScript', [=====[
--!strict
-- ServerScriptService/CoopDirector (ModuleScript)
-- Manages:
--   1. Act 1 Boss Co-op Staging (Chancellor Lucian) with PartyId support & 1-4P HP scaling
--   2. Boss-Nearby Co-op Infinite Tower Staging Pad + Live Nearby Join Callout Banner (<=130 studs)
--   3. Pooled Same-Server Arenas (Zero-Teleport-Latency), Escalating Tower Waves + Floor 5/10 Bosses + Reward Chests

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SocialService = game:GetService("SocialService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LootService = require(script.Parent:WaitForChild("LootService"))
local LeaderboardService = require(script.Parent:WaitForChild("LeaderboardService"))
local MultiplayerService = require(script.Parent:WaitForChild("MultiplayerService"))

local CoopDirector = {}

local coopRemote: RemoteEvent
local spawnEnemyFn: (string, string, string, Vector3, number, number, number, number, number, number, boolean, string?, boolean) -> Model

type Lobby = {
	mode: "lucian" | "tower",
	rebirth: number,
	members: { Player },
	expiresAt: number,
	pos: Vector3,
}

type ActiveSession = {
	slot: number,
	mode: "lucian" | "tower",
	rebirth: number,
	center: Vector3,
	members: { Player },
	floor: number,
	intermissionUntil: number,
	votesNext: { [number]: boolean },
	votesExtract: { [number]: boolean },
	aliveEnemies: { Model },
	chest: Model?,
	ending: boolean?,
	ended: boolean,
}

local lobbies: { [string]: Lobby } = {}

local function getOrCreateLobby(mode: "lucian" | "tower", rebirth: number): Lobby
	local key = string.format("%s_R%d", mode, rebirth)
	local lob = lobbies[key]
	if not lob then
		lob = {
			mode = mode,
			rebirth = rebirth,
			members = {},
			expiresAt = 0,
			pos = if mode == "lucian" then WorldConfig.BOSS_STAGING_POS else WorldConfig.TOWER_STAGING_POS,
		}
		lobbies[key] = lob
	end
	return lob
end

local sessions: { [number]: ActiveSession } = {}

-- Boss HP scales directly with participating players N (1P = 1x, 2P = 2x, 3P = 3x, 4P = 4x)
local function scaleMult(partySize: number): number
	return math.max(1, partySize)
end

local function isInList(list: { Player }, p: Player): boolean
	for _, m in list do if m == p then return true end end
	return false
end

local function removeFromLobbies(player: Player)
	for _, lob in lobbies do
		for i = #lob.members, 1, -1 do
			if lob.members[i] == player then table.remove(lob.members, i) end
		end
		if #lob.members == 0 then lob.expiresAt = 0 end
	end
end

local function getSlot(root: BasePart): number
	local v2 = root:GetAttribute("V2") :: Vector3?
	return if v2 then math.floor(v2.Z + 0.5) else 0
end

local function warpPlayer(player: Player, dest: Vector3, slot: number)
	local actualSlot = if slot == 0 then WorldConfig.openSlotForRebirth(ProfileStore.get(player).rebirthCount) else slot
	local ch = player.Character
	local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(80, 1, actualSlot)
		local inB = (root:GetAttribute("InB") :: number?) or 0
		root:SetAttribute("V2", Vector3.new(v2.X, v2.Y, actualSlot))
		root:SetAttribute("InB", bit32.band(inB, bit32.bnot(256)))
		root:SetAttribute("RP", 0)
		root.CFrame = CFrame.new(dest + Vector3.new((math.random() - 0.5) * 4, 0, (math.random() - 0.5) * 4))
		root.AssemblyLinearVelocity = Vector3.zero
		if WorldConfig.isOpenSlot(actualSlot) then
			local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
			if v.X <= 0 then
				root:SetAttribute("V", Vector3.new(math.floor(v.Y * 0.7), v.Y, v.Z))
			end
		end
	end
	coopRemote:FireClient(player, { kind = "camera_snap" })
	task.defer(MultiplayerService.refreshAll)
end

local function spawnRewardChest(sess: ActiveSession, rarity: ItemsData.Rarity)
	if sess.chest and sess.chest.Parent then sess.chest:Destroy() end
	local prefabs = game:GetService("ServerStorage"):FindFirstChild("Prefabs")
	local chestPrefab = prefabs and prefabs:FindFirstChild("loot_chest_gold")
	local m: Model
	local anchor: BasePart
	if chestPrefab then
		m = chestPrefab:Clone()
		for _, d in m:GetDescendants() do
			if d:IsA("BasePart") then d.Anchored = true; d.CanCollide = false end
		end
		m:PivotTo(CFrame.new(sess.center.X, 1.8, sess.center.Z))
		anchor = m:FindFirstChildWhichIsA("BasePart", true) :: BasePart
	else
		m = Instance.new("Model")
		local p = Instance.new("Part")
		p.Anchored = true; p.CanCollide = false
		p.Size = Vector3.new(4.4, 3.0, 3.0)
		p.Color = Color3.fromRGB(230, 180, 44)
		p.Material = Enum.Material.Metal
		p.Position = Vector3.new(sess.center.X, 1.5, sess.center.Z)
		p.Parent = m
		anchor = p
	end
	m.Name = "RewardChest_" .. tostring(sess.slot)

	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Open Reward Chest"
	prompt.ObjectText = if sess.mode == "lucian" then "Lucian's Vault Chest" else ("Tower Floor " .. tostring(sess.floor) .. " Chest")
	prompt.MaxActivationDistance = 16
	prompt.HoldDuration = 0
	prompt.RequiresLineOfSight = false
	prompt.Parent = anchor

	local claimed: { [number]: boolean } = {}
	prompt.Triggered:Connect(function(who: Player)
		if claimed[who.UserId] then return end
		claimed[who.UserId] = true
		local ilvl = if sess.mode == "lucian" then 8 else (3 + sess.floor * 2)
		local item = ItemsData.rollDrop(ilvl, rarity)
		LootService.spawnPersonalDrop(who, sess.center + Vector3.new((math.random() - 0.5) * 6, 0, 5), item)
		LootService.grantXpAndGold(who, 120 + ilvl * 25, 90 + ilvl * 20)
		coopRemote:FireClient(who, { kind = "sfx", key = "sfx_chest" })
	end)

	m.Parent = workspace
	sess.chest = m
end

local function clearSessionEnemies(sess: ActiveSession)
	for _, em in sess.aliveEnemies do
		if em and em.Parent then em:Destroy() end
	end
	table.clear(sess.aliveEnemies)
	if sess.chest and sess.chest.Parent then
		sess.chest:Destroy()
		sess.chest = nil
	end
end

local function endSession(sess: ActiveSession, reason: string)
	if sess.ended then return end
	sess.ended = true
	clearSessionEnemies(sess)
	for _, p in sess.members do
		if p.Parent then
			coopRemote:FireClient(p, { kind = "session_end", mode = sess.mode, reason = reason, floor = sess.floor })
			warpPlayer(p, WorldConfig.SPAWN_BOSS_PLAZA, 0)
		end
	end
	sessions[sess.slot] = nil
end

local function spawnTowerFloor(sess: ActiveSession)
	clearSessionEnemies(sess)
	local f = sess.floor
	local partySize = math.max(1, #sess.members)
	local rbMult = 1 + (sess.rebirth or 0) * 0.35
	local floorMult = 1 + (f - 1) * 0.24
	local isBossFloor = (f % 5 == 0)

	for _, p in sess.members do
		if p.Parent then
			coopRemote:FireClient(p, {
				kind = "tower_floor",
				floor = f,
				isBoss = isBossFloor,
				partySize = partySize,
			})
		end
	end

	if isBossFloor then
		local isLucian = (f % 10 == 0)
		local bossSprite = if isLucian then "boss_lucian" else "boss_artus"
		local bossI18n = if isLucian then "boss_lucian" else "boss_artus"
		local bossKind = if isLucian then "lucian" else "artus"
		local baseHp = math.floor((if isLucian then 900 else 650) * rbMult * floorMult)
		local hp = math.floor(baseHp * scaleMult(partySize))
		local dmg = math.floor((if isLucian then 30 else 24) * (1 + (f - 1) * 0.08) * (1 + (sess.rebirth or 0) * 0.20))
		local m = spawnEnemyFn(
			"TowerBoss_" .. tostring(sess.slot) .. "_F" .. tostring(f),
			bossSprite, bossI18n,
			sess.center + Vector3.new(0, 3.5, -14),
			f + 4 + (sess.rebirth or 0) * 4, hp, dmg, math.floor((240 + f * 35) * rbMult), math.floor((160 + f * 25) * rbMult),
			sess.slot, true, bossKind, true
		)
		m:SetAttribute("PartyScale", partySize)
		local er = m:FindFirstChild("HumanoidRootPart")
		if er then er:SetAttribute("BaseMaxHp", baseHp); er:SetAttribute("PartyScale", partySize) end
		table.insert(sess.aliveEnemies, m)
	else
		local pool = {
			{ sprite = "frostwolf", i18n = "mob_frostwolf", hp = 120, dmg = 12 },
			{ sprite = "crimsonraider", i18n = "mob_crimsonraider", hp = 155, dmg = 15 },
			{ sprite = "redglass_lancer", i18n = "mob_redglass_lancer", hp = 185, dmg = 18 },
			{ sprite = "necrotic_viper", i18n = "mob_necrotic_viper", hp = 165, dmg = 20 },
			{ sprite = "palaceguard", i18n = "mob_palaceguard", hp = 215, dmg = 21 },
		}
		-- Monster COUNT scales proportionally with participating players N (capped at 12 per wave for smooth FPS)
		local floorScale = if f == 1 then 0.68 else 1.0
		local baseCount = if f == 1 then 2 else math.min(5, 2 + math.floor((f + 1) / 2))
		local count = math.min(12, baseCount * partySize)
		for i = 1, count do
			local pick = pool[((f + i - 2) % #pool) + 1]
			local ang = (i / count) * math.pi * 2
			local rad = if count > 6 then 19 else 15
			local pos = sess.center + Vector3.new(math.cos(ang) * rad, 3.2, math.sin(ang) * (rad - 2) - 4)
			local m = spawnEnemyFn(
				string.format("TowerMob_%d_F%d_%d", sess.slot, f, i),
				pick.sprite, pick.i18n, pos,
				math.max(1, f) + (sess.rebirth or 0) * 4,
				math.floor(pick.hp * rbMult * floorMult * floorScale),
				math.floor(pick.dmg * (1 + (f - 1) * 0.06) * (1 + (sess.rebirth or 0) * 0.20) * floorScale),
				math.floor((48 + f * 12) * rbMult), math.floor((28 + f * 8) * rbMult),
				sess.slot, false, nil, true
			)
			table.insert(sess.aliveEnemies, m)
		end
	end
end

local function launchLobby(lob: Lobby)
	local members = {}
	for _, p in lob.members do
		if p.Parent and p.Character then table.insert(members, p) end
	end
	table.clear(lob.members)
	lob.expiresAt = 0
	if #members == 0 then return end

	if lob.mode == "lucian" then
		local chosenArena = nil
		for _, a in WorldConfig.LUCIAN_ARENAS do
			if not sessions[a.slot] then chosenArena = a; break end
		end
		if not chosenArena then return end
		local rb = lob.rebirth or 0
		local rbMult = 1 + rb * 0.35
		local sess: ActiveSession = {
			slot = chosenArena.slot,
			mode = "lucian",
			rebirth = rb,
			center = chosenArena.center,
			members = members,
			floor = 1,
			intermissionUntil = 0,
			votesNext = {},
			votesExtract = {},
			aliveEnemies = {},
			chest = nil,
			ended = false,
		}
		sessions[sess.slot] = sess
		for _, p in members do
			warpPlayer(p, chosenArena.playerSpawn, sess.slot)
			coopRemote:FireClient(p, { kind = "boss_intro", partySize = #members })
		end
		local baseHp = math.floor(960 * rbMult)
		local boss = spawnEnemyFn(
			"ChancellorLucian_" .. tostring(sess.slot),
			"boss_lucian", "boss_lucian", chosenArena.bossSpawn,
			8 + rb * 4, math.floor(baseHp * scaleMult(#members)), math.floor(28 * (1 + rb * 0.20) * (1 + (#members - 1) * 0.05)),
			math.floor(360 * rbMult), math.floor(260 * rbMult), sess.slot, true, "lucian", true
		)
		boss:SetAttribute("PartyScale", #members)
		local br = boss:FindFirstChild("HumanoidRootPart")
		if br then br:SetAttribute("BaseMaxHp", baseHp); br:SetAttribute("PartyScale", #members) end
		table.insert(sess.aliveEnemies, boss)
	else
		local chosenArena = nil
		for _, a in WorldConfig.TOWER_ARENAS do
			local slotId = 10 + a.slot
			if not sessions[slotId] then chosenArena = { slot = slotId, center = a.center, playerSpawn = a.playerSpawn }; break end
		end
		if not chosenArena then return end
		local sess: ActiveSession = {
			slot = chosenArena.slot,
			mode = "tower",
			rebirth = lob.rebirth or 0,
			center = chosenArena.center,
			members = members,
			floor = 1,
			intermissionUntil = 0,
			votesNext = {},
			votesExtract = {},
			aliveEnemies = {},
			chest = nil,
			ended = false,
		}
		sessions[sess.slot] = sess
		for _, p in members do
			warpPlayer(p, chosenArena.playerSpawn, sess.slot)
		end
		spawnTowerFloor(sess)
	end
end

local function joinLobby(mode: "lucian" | "tower", player: Player, pullParty: boolean)
	local ch = player.Character
	local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root or not WorldConfig.isOpenSlot(getSlot(root)) then return end
	local rb = ProfileStore.get(player).rebirthCount or 0
	local lob = getOrCreateLobby(mode, rb)
	if isInList(lob.members, player) or #lob.members >= 4 then return end
	removeFromLobbies(player)

	table.insert(lob.members, player)
	if #lob.members == 1 then
		lob.expiresAt = os.clock() + (if mode == "tower" then 14 else 10)
	end

	-- Roblox Party API: pull party members of the SAME rebirth tier in this server!
	if pullParty and player.PartyId ~= "" then
		local ok, partyMembers = pcall(function()
			return SocialService:GetPlayersByPartyId(player.PartyId)
		end)
		if ok and type(partyMembers) == "table" then
			for _, pm in partyMembers do
				if pm ~= player and #lob.members < 4 and not isInList(lob.members, pm) and (ProfileStore.get(pm).rebirthCount or 0) == rb then
					local pr = pm.Character and pm.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
					if pr and WorldConfig.isOpenSlot(getSlot(pr)) then
						table.insert(lob.members, pm)
						pr.CFrame = CFrame.new(lob.pos + Vector3.new(2, 3, 2))
					end
				end
			end
		end
	end

	if #lob.members >= 4 then
		lob.expiresAt = math.min(lob.expiresAt, os.clock() + 3)
	end
end

function CoopDirector.start(spawnEnemyCallback: any)
	spawnEnemyFn = spawnEnemyCallback

	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	coopRemote = (remotes:FindFirstChild("CoopEvent") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	coopRemote.Name = "CoopEvent"

	coopRemote.OnServerEvent:Connect(function(player: Player, req: any)
		if type(req) ~= "table" then return end
		local act = req.action
		if act == "join_nearby_tower" then
			-- Warp nearby same-rebirth-tier player cleanly onto Tower Staging Ring & join!
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root and WorldConfig.isOpenSlot(getSlot(root)) then
				root.CFrame = CFrame.new(WorldConfig.TOWER_STAGING_POS + Vector3.new(0, 3.0, 2))
				joinLobby("tower", player, true)
			end
		elseif act == "start_now" then
			for _, lob in lobbies do
				if isInList(lob.members, player) then
					launchLobby(lob)
					break
				end
			end
		elseif act == "leave_lobby" then
			removeFromLobbies(player)
		elseif act == "warp_plaza" or act == "warp_boss_plaza" then
			removeFromLobbies(player)
			warpPlayer(player, WorldConfig.SPAWN_BOSS_PLAZA, 0)
		elseif act == "warp_wilds" then
			removeFromLobbies(player)
			warpPlayer(player, Vector3.new(74, 3.2, 0), 0)
		elseif act == "warp_court" then
			removeFromLobbies(player)
			warpPlayer(player, Vector3.new(230, 3.2, 0), 0)
		elseif act == "warp_town" then
			removeFromLobbies(player)
			-- Remove from active session if inside one
			for _, sess in sessions do
				for i = #sess.members, 1, -1 do
					if sess.members[i] == player then table.remove(sess.members, i) end
				end
				if #sess.members == 0 then endSession(sess, "left") end
			end
			warpPlayer(player, WorldConfig.SPAWN_TOWN, 0)
		elseif act == "tower_vote_next" or act == "tower_vote_extract" then
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			local slot = if root then getSlot(root) else 0
			local sess = sessions[slot]
			if sess and sess.intermissionUntil > 0 then
				if act == "tower_vote_next" then
					sess.votesNext[player.UserId] = true
				else
					sess.votesExtract[player.UserId] = true
				end
			end
		end
	end)

	Players.PlayerRemoving:Connect(function(p)
		removeFromLobbies(p)
		for _, sess in sessions do
			for i = #sess.members, 1, -1 do
				if sess.members[i] == p then table.remove(sess.members, i) end
			end
			if #sess.members == 0 then endSession(sess, "empty") end
		end
	end)

	-- 0.5s Coop Loop: proximity ring staging + nearby Tower recruitment banner + session clear/defeat progression
	task.spawn(function()
		while true do
			task.wait(0.5)
			local nowClk = os.clock()

			-- 1. Check proximity standing on Boss Gate Ring & Tower Obelisk Ring
			for _, p in Players:GetPlayers() do
				local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not root or not WorldConfig.isOpenSlot(getSlot(root)) then continue end
				local dBoss = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(WorldConfig.BOSS_STAGING_POS.X, 0, WorldConfig.BOSS_STAGING_POS.Z)).Magnitude
				local dTower = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(WorldConfig.TOWER_STAGING_POS.X, 0, WorldConfig.TOWER_STAGING_POS.Z)).Magnitude
				if dBoss <= WorldConfig.STAGING_RADIUS then
					joinLobby("lucian", p, true)
				elseif dTower <= WorldConfig.STAGING_RADIUS then
					joinLobby("tower", p, true)
				else
					-- Auto-leave if player walked far away (>24 studs)
					for _, lob in lobbies do
						if isInList(lob.members, p) then
							local d = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(lob.pos.X, 0, lob.pos.Z)).Magnitude
							if d > 24 then removeFromLobbies(p) end
						end
					end
				end
			end

			-- 2. Update lobbies & broadcast Boss-Nearby Tower Join Banner (SAME rebirth tier only!)
			for _, lob in lobbies do
				if #lob.members > 0 then
					local rem = math.max(0, math.ceil(lob.expiresAt - nowClk))
					local names = {}
					for _, m in lob.members do table.insert(names, m.DisplayName) end
					for _, m in lob.members do
						coopRemote:FireClient(m, { kind = "lobby_status", mode = lob.mode, count = #lob.members, max = 4, rem = rem, names = names, rebirth = lob.rebirth })
					end
					if lob.mode == "tower" and #lob.members < 4 then
						for _, p in Players:GetPlayers() do
							if isInList(lob.members, p) then continue end
							if (ProfileStore.get(p).rebirthCount or 0) ~= lob.rebirth then continue end
							local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
							if not root or not WorldConfig.isOpenSlot(getSlot(root)) then continue end
							local dist = (root.Position - WorldConfig.TOWER_STAGING_POS).Magnitude
							if dist <= WorldConfig.NEARBY_TOWER_NOTIFY_RADIUS then
								coopRemote:FireClient(p, {
									kind = "nearby_tower_recruit",
									leader = lob.members[1].DisplayName,
									count = #lob.members,
									rem = rem,
								})
							end
						end
					end
					if nowClk >= lob.expiresAt then
						launchLobby(lob)
					end
				end
			end

			-- 3. Check active Boss & Tower sessions
			for _, sess in sessions do
				if sess.ended or sess.ending then continue end

				-- Check if all players downed
				local anyAlive = false
				for _, p in sess.members do
					local r = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
					local v = r and (r:GetAttribute("V") :: Vector3?)
					if v and v.X > 0 then
						anyAlive = true
						break
					end
				end
				if not anyAlive then
					sess.ending = true
					task.delay(2.0, function() endSession(sess, "defeat") end)
					continue
				end

				-- Check if all session enemies defeated
				local living = 0
				for _, em in sess.aliveEnemies do
					local er = em and em.Parent and em:FindFirstChild("HumanoidRootPart")
					if er and ((er:GetAttribute("Hp") :: number?) or 0) > 0 then
						living += 1
					end
				end

				if living == 0 and sess.intermissionUntil == 0 then
					if sess.mode == "lucian" then
						-- Victory over Act 1 Boss Chancellor Lucian!
						spawnRewardChest(sess, "unique")
						for _, p in sess.members do
							local prof = ProfileStore.get(p)
							prof.lucianKills += 1
							ProfileStore.markDirty(p)
							LootService.syncPlayer(p, false)
							LootService.advanceQuest(p, "clear")
							coopRemote:FireClient(p, { kind = "boss_victory" })
						end
						sess.intermissionUntil = nowClk + 12
					else
						-- Tower Floor Cleared!
						if sess.floor % 5 == 0 then
							spawnRewardChest(sess, "rare")
						end
						for _, p in sess.members do
							local prof = ProfileStore.get(p)
							if sess.floor > prof.towerBestFloor then
								prof.towerBestFloor = sess.floor
								ProfileStore.markDirty(p)
								LeaderboardService.updateStats(p, prof.level, prof.towerBestFloor, prof.lucianKills)
								LootService.syncPlayer(p, false)
							end
							LootService.advanceQuest(p, "clear")
							coopRemote:FireClient(p, { kind = "tower_intermission", floor = sess.floor, rem = 7 })
						end
						sess.votesNext = {}
						sess.votesExtract = {}
						sess.intermissionUntil = nowClk + 7
					end
				elseif sess.intermissionUntil > 0 then
					if sess.mode == "lucian" then
						if nowClk >= sess.intermissionUntil then
							endSession(sess, "victory")
						end
					else
						-- Check votes or timeout
						local extractCnt = 0
						local nextCnt = 0
						for _ in sess.votesExtract do extractCnt += 1 end
						for _ in sess.votesNext do nextCnt += 1 end
						if extractCnt >= #sess.members then
							endSession(sess, "extracted")
						elseif nextCnt >= #sess.members or nowClk >= sess.intermissionUntil then
							sess.floor += 1
							sess.intermissionUntil = 0
							-- Heal party 50% HP/MP between floors
							for _, p in sess.members do
								local r = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
								if r then
									local v = (r:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
									local v2 = (r:GetAttribute("V2") :: Vector3?) or Vector3.new(80, 1, 0)
									r:SetAttribute("V", Vector3.new(
										math.min(v.Y, v.X + math.floor(v.Y * 0.5)),
										v.Y,
										math.min(v2.X, v.Z + math.floor(v2.X * 0.5))
									))
								end
							end
							spawnTowerFloor(sess)
						end
					end
				end
			end
		end
	end)
end

return CoopDirector

]=====], nil)
upsert('ServerScriptService', '', 'StoryService', 'ModuleScript', [=====[
--!strict
-- ServerScriptService/StoryService (ModuleScript)
-- Phase 2-C+:
--   1. Elwin Village 3D Training Scarecrow (Combat Tutorial: Basic Attack 3x -> Skill Q -> Act 1 EP 1)
--   2. Full Act 1 ~ Act 4 Story Mode (EP 1~40) with World Story Mid-Boss Spawns & Back-and-Forth Dialogue Triggers
--   3. Permanent Story Relics, 4-Act Codex Replay, Ending Credits (EP 40) & Reincarnation (환생 -> Act 1)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local StoryData = require(Shared:WaitForChild("StoryData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LootService = require(script.Parent:WaitForChild("LootService"))
local MultiplayerService = require(script.Parent:WaitForChild("MultiplayerService"))

local StoryService = {}

local storyRemote: RemoteEvent
local spawnEnemyFn: (string, string, string, Vector3, number, number, number, number, number, number, boolean, string?, boolean) -> Model
local activeStoryBosses: { [string]: Model } = {} -- key = "rb_ep"
local dialogueShownForEp: { [number]: number } = {} -- userId -> ep already greeted

local function bossKey(rb: number, ep: number): string
	return string.format("%d_%d", rb, ep)
end

local function buildScarecrowModel(pos: Vector3): Model
	local enemiesFolder = workspace:WaitForChild("Enemies")
	local old = enemiesFolder:FindFirstChild("TrainingScarecrow")
	if old then old:Destroy() end

	local m = Instance.new("Model")
	m.Name = "TrainingScarecrow"
	m:SetAttribute("IsDummy", true)
	m:SetAttribute("I18nKey", "npc_scarecrow")

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(3.2, 4.4, 3.2)
	root.Position = pos
	root.Anchored = true
	root.CanCollide = true
	root.Transparency = 1
	root:SetAttribute("IsDummy", true)
	root:SetAttribute("MaxHp", 9999)
	root:SetAttribute("Hp", 9999)
	root:SetAttribute("BaseDmg", 0)
	root:SetAttribute("EnemyLevel", 1)
	root:SetAttribute("SessionSlot", 0)
	root:SetAttribute("IsBoss", false)
	root:SetAttribute("NoRespawn", true)
	root:SetAttribute("SpawnX", pos.X)
	root:SetAttribute("SpawnZ", pos.Z)
	root:SetAttribute("FacingX", -1)
	root:SetAttribute("AnimState", "idle")
	root:SetAttribute("HitSeq", 0)
	root.Parent = m

	local function part(name: string, sz: Vector3, offset: Vector3, col: Color3, mat: Enum.Material, shape: Enum.PartType?)
		local p = Instance.new("Part")
		p.Name = name; p.Size = sz; p.Position = pos + offset
		p.Color = col; p.Material = mat; p.Anchored = true; p.CanCollide = false; p.CastShadow = true
		if shape then p.Shape = shape end
		p.Parent = m
		return p
	end

	part("Post", Vector3.new(0.7, 5.4, 0.7), Vector3.new(0, 0.1, 0), Color3.fromRGB(110, 74, 42), Enum.Material.Wood)
	part("Arms", Vector3.new(4.4, 0.6, 0.6), Vector3.new(0, 1.2, 0), Color3.fromRGB(118, 80, 46), Enum.Material.Wood)
	part("Torso", Vector3.new(2.2, 2.5, 1.6), Vector3.new(0, 0.8, 0), Color3.fromRGB(214, 178, 98), Enum.Material.Fabric)
	part("TargetRing", Vector3.new(1.5, 1.5, 1.72), Vector3.new(0, 0.9, 0), Color3.fromRGB(224, 52, 56), Enum.Material.SmoothPlastic)
	part("TargetCore", Vector3.new(0.7, 0.7, 1.80), Vector3.new(0, 0.9, 0), Color3.fromRGB(255, 236, 128), Enum.Material.Neon)
	part("Head", Vector3.new(1.5, 1.5, 1.5), Vector3.new(0, 2.7, 0), Color3.fromRGB(228, 198, 128), Enum.Material.Fabric, Enum.PartType.Ball)
	part("HatBrim", Vector3.new(2.8, 0.25, 2.8), Vector3.new(0, 3.45, 0), Color3.fromRGB(182, 134, 52), Enum.Material.WoodPlanks)
	part("HatTop", Vector3.new(1.4, 0.8, 1.4), Vector3.new(0, 3.9, 0), Color3.fromRGB(168, 118, 44), Enum.Material.WoodPlanks)

	local ring = part("TutRing", Vector3.new(7.4, 0.12, 7.4), Vector3.new(0, -2.95, 0), Color3.fromRGB(250, 204, 21), Enum.Material.Neon, Enum.PartType.Cylinder)
	ring.CFrame = CFrame.new(pos.X, 0.18, pos.Z) * CFrame.Angles(0, 0, math.rad(90))
	ring.Transparency = 0.55

	local bb = Instance.new("BillboardGui")
	bb.Name = "DummyPlate"; bb.Adornee = root; bb.AlwaysOnTop = false; bb.MaxDistance = 160
	bb.Size = UDim2.fromScale(6.4, 1.05); bb.StudsOffsetWorldSpace = Vector3.new(0, 4.9, 0); bb.Parent = root
	local nl = Instance.new("TextLabel")
	nl.Size = UDim2.fromScale(1, 1); nl.BackgroundColor3 = Color3.fromRGB(24, 18, 12); nl.BackgroundTransparency = 0.2
	nl.Font = Enum.Font.GothamBlack; nl.TextScaled = true; nl.TextColor3 = Color3.fromRGB(255, 224, 102)
	nl.Text = "Training Scarecrow / 훈련용 허수아비"
	nl.Parent = bb
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0.25, 0); c.Parent = nl

	m.PrimaryPart = root
	m.Parent = enemiesFolder
	return m
end

local function ensureEpisodeBossSpawned(ep: number, rebirthCount: number?)
	local spec = StoryData.getEpisode(ep)
	if not spec then return end
	local rb = math.max(0, math.floor(rebirthCount or 0))
	local key = bossKey(rb, ep)
	local partyCount = math.max(1, MultiplayerService.getPartyCount(rb))

	local existing = activeStoryBosses[key]
	if existing and existing.Parent then
		local r = existing:FindFirstChild("HumanoidRootPart")
		if r and ((r:GetAttribute("Hp") :: number?) or 0) > 0 then
			MultiplayerService.scaleBossRoot(existing, partyCount)
			return
		end
		existing:Destroy()
		activeStoryBosses[key] = nil
	end

	local rbMult = 1 + rb * 0.35
	local actSpec = StoryData.getAct(spec.act)
	local openSlot = WorldConfig.openSlotForRebirth(rb)
	local baseMaxHp = math.floor(spec.bossHp * rbMult)

	local name = string.format("StoryBoss_R%d_EP%02d", rb, ep)
	local m = spawnEnemyFn(
		name, spec.bossSprite, "story_ep_" .. tostring(ep),
		spec.bossPos, spec.bossLv + rb * 4,
		baseMaxHp,
		math.floor(spec.bossDmg * (1 + rb * 0.20)),
		math.floor(spec.rewardXp * rbMult),
		math.floor(spec.rewardGold * rbMult),
		openSlot, true, spec.bossKind, true
	)
	m:SetAttribute("StoryEp", ep)
	m:SetAttribute("StoryAct", spec.act)
	m:SetAttribute("RebirthTier", rb)
	m:SetAttribute("StoryBossEn", string.format("[Act %d] %s", spec.act, spec.bossNameEn))
	m:SetAttribute("StoryBossKo", string.format("[Act %d] %s", spec.act, spec.bossNameKo))
	local root = m:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		root:SetAttribute("StoryEp", ep)
		root:SetAttribute("BaseMaxHp", baseMaxHp)
		MultiplayerService.scaleBossRoot(m, partyCount)
		local ring = Instance.new("Part")
		ring.Name = "StoryBossRing"; ring.Anchored = true; ring.CanCollide = false; ring.CanQuery = false; ring.CastShadow = false
		ring.Shape = Enum.PartType.Cylinder; ring.Material = Enum.Material.Neon; ring.Color = actSpec.accent; ring.Transparency = 0.42
		ring.Size = Vector3.new(0.14, 11, 11)
		ring.CFrame = CFrame.new(spec.bossPos.X, 0.22, spec.bossPos.Z) * CFrame.Angles(0, 0, math.rad(90))
		ring.Parent = m
	end
	activeStoryBosses[key] = m
end

local function grantDialogueInvuln(player: Player, sec: number)
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root then return end
	local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero
	root:SetAttribute("CD3", Vector3.new(cd3.X, cd3.Y, if sec > 0 then (time() + sec) else 0))
end

function StoryService.onPlayerReady(player: Player)
	local prof = ProfileStore.get(player)
	if prof.storyEp <= StoryData.MAX_EPISODE then
		ensureEpisodeBossSpawned(prof.storyEp, prof.rebirthCount)
	end
end

function StoryService.start(spawnEnemyCallback: any)
	spawnEnemyFn = spawnEnemyCallback

	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	storyRemote = (remotes:FindFirstChild("StoryEvent") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	storyRemote.Name = "StoryEvent"

	buildScarecrowModel(StoryData.SCARECROW_POS)
	ensureEpisodeBossSpawned(1, 0)

	storyRemote.OnServerEvent:Connect(function(player: Player, req: any)
		if type(req) ~= "table" then return end
		local prof = ProfileStore.get(player)
		local act = req.action

		if act == "pick_initial_class" then
			local cid = tostring(req.classId or "barbarian")
			prof.classPicked = true
			LootService.handleAction(player, { action = "switch_class", classId = cid })
			if prof.tutorialStep == 0 then
				prof.tutorialStep = 1
				prof.tutorialHits = 0
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, true)
				storyRemote:FireClient(player, {
					kind = "dialogue",
					phase = "tutorial_start",
					ep = 0,
					lines = StoryData.TUTORIAL_START_LINES,
				})
			else
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, true)
			end
		elseif act == "skip_tutorial" then
			if prof.tutorialStep < 3 then
				prof.classPicked = true
				prof.tutorialStep = 3
				ProfileStore.markDirty(player)
				ensureEpisodeBossSpawned(prof.storyEp, prof.rebirthCount)
				LootService.syncPlayer(player, false)
			end
		elseif act == "dialogue_done" then
			grantDialogueInvuln(player, 0.35)
		elseif act == "replay_codex" then
			local ep = math.floor(tonumber(req.ep) or 1)
			local spec = StoryData.getEpisode(ep)
			if spec then
				local combined = {}
				for _, l in spec.introLines do table.insert(combined, l) end
				for _, l in spec.outroLines do table.insert(combined, l) end
				storyRemote:FireClient(player, {
					kind = "dialogue",
					phase = "codex",
					ep = ep,
					lines = combined,
				})
			end
		elseif act == "reincarnate" then
			-- Reincarnation (환생): requires Act 4 EP 40 cleared (or Studio dev test)
			if (prof.storyEp or 1) <= StoryData.MAX_EPISODE and not RunService:IsStudio() then
				return
			end
			prof.rebirthCount = (prof.rebirthCount or 0) + 1
			prof.level = 1
			prof.xp = 0
			prof.storyEp = 1
			prof.storyCompleted = {}
			prof.questStep = 1
			prof.questKills = 0
			prof.classPicked = true
			prof.tutorialStep = 3
			dialogueShownForEp[player.UserId] = nil

			-- Keep current class & build preset, reset stat allocation cleanly for Lv.1 NG+
			local prevPreset = prof.builds[prof.activeClass] and prof.builds[prof.activeClass].presetId
			prof.builds[prof.activeClass] = ProfileStore.makeDefaultBuild(prof.activeClass)
			if prevPreset then
				prof.builds[prof.activeClass].presetId = prevPreset
			end

			-- Warp back to Elwin Village Hub & switch into the NEW rebirth tier co-op slot!
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if root then
				local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(60, 1, WorldConfig.openSlotForRebirth(prof.rebirthCount))
				root:SetAttribute("V2", Vector3.new(v2.X, 1, WorldConfig.openSlotForRebirth(prof.rebirthCount)))
				root.CFrame = CFrame.new(WorldConfig.SPAWN_TOWN)
			end
			MultiplayerService.refreshAll()
			ensureEpisodeBossSpawned(1, prof.rebirthCount)

			ProfileStore.markDirty(player)
			task.spawn(ProfileStore.save, player, false)
			LootService.syncPlayer(player, true)
			storyRemote:FireClient(player, {
				kind = "reborn",
				rebirthCount = prof.rebirthCount,
			})
		end
	end)

	-- Training Scarecrow hits -> Tutorial Step 1 (3 Basic Hits) -> Step 2 (1 Skill Hit) -> Act 1 EP 1
	local bus = ReplicatedStorage:WaitForChild("ServerBus")
	local dummyBus = (bus:FindFirstChild("DummyHit") or Instance.new("BindableEvent", bus)) :: BindableEvent
	dummyBus.Name = "DummyHit"
	dummyBus.Event:Connect(function(attacker: Player, isHotbarSkill: boolean)
		local prof = ProfileStore.get(attacker)
		if prof.tutorialStep == 1 then
			prof.tutorialHits = (prof.tutorialHits or 0) + 1
			if prof.tutorialHits >= 3 then
				prof.tutorialStep = 2
				ProfileStore.markDirty(attacker)
				LootService.syncPlayer(attacker, false)
				storyRemote:FireClient(attacker, { kind = "tut_step", step = 2 })
			else
				ProfileStore.markDirty(attacker)
				LootService.syncPlayer(attacker, false)
			end
		elseif prof.tutorialStep == 2 and isHotbarSkill then
			prof.tutorialStep = 3
			ProfileStore.markDirty(attacker)
			ensureEpisodeBossSpawned(prof.storyEp, prof.rebirthCount)
			LootService.grantXpAndGold(attacker, 90, 100)
			storyRemote:FireClient(attacker, {
				kind = "dialogue",
				phase = "tutorial_done",
				ep = 0,
				lines = StoryData.TUTORIAL_DONE_LINES,
			})
		end
	end)

	-- Story Mid-Boss kills -> Co-op credit for ALL same-rebirth-tier allies nearby!
	local killBus = bus:WaitForChild("EnemyKilled") :: BindableEvent
	killBus.Event:Connect(function(enemy: Model, eroot: BasePart)
		local ep = (eroot:GetAttribute("StoryEp") :: number?) or 0
		if ep <= 0 then return end
		local spec = StoryData.getEpisode(ep)
		if not spec then return end
		local bossSlot = (eroot:GetAttribute("SessionSlot") :: number?) or WorldConfig.OPEN_SLOT_BASE
		local rb = WorldConfig.rebirthFromOpenSlot(bossSlot)
		local key = bossKey(rb, ep)

		task.delay(3.0, function()
			if enemy and enemy.Parent then enemy:Destroy() end
			if activeStoryBosses[key] == enemy then activeStoryBosses[key] = nil end
			for _, pl in Players:GetPlayers() do
				local pr = ProfileStore.get(pl)
				if (pr.rebirthCount or 0) == rb and pr.storyEp == ep then
					ensureEpisodeBossSpawned(ep, rb)
					break
				end
			end
		end)

		for _, p in Players:GetPlayers() do
			local proot = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			if math.floor(pv2.Z + 0.5) ~= bossSlot then continue end
			if (proot.Position - eroot.Position).Magnitude > 95 then continue end
			local prof = ProfileStore.get(p)
			if (prof.rebirthCount or 0) == rb and prof.storyEp == ep then
				prof.storyCompleted[ep] = true
				if spec.relic then
					prof.storyRelics[spec.relic.id] = true
				end
				prof.storyEp = math.min(StoryData.MAX_EPISODE + 1, ep + 1)
				dialogueShownForEp[p.UserId] = nil
				ProfileStore.markDirty(p)
				task.spawn(ProfileStore.save, p, false)

				local clearedAct = if (ep % 10 == 0) then spec.act else nil
				local isGameComplete = (ep >= StoryData.MAX_EPISODE)
				if prof.storyEp <= StoryData.MAX_EPISODE then
					ensureEpisodeBossSpawned(prof.storyEp, rb)
					if clearedAct and clearedAct < 4 then
						proot.CFrame = CFrame.new(WorldConfig.SPAWN_TOWN)
					end
				end

				LootService.syncPlayer(p, true)
				storyRemote:FireClient(p, {
					kind = "dialogue",
					phase = "outro",
					ep = ep,
					lines = spec.outroLines,
					relic = spec.relic,
					actCleared = clearedAct,
					triggerEnding = isGameComplete,
				})
			end
		end
	end)

	-- Proximity watcher: approach active Story Mid-Boss in your rebirth tier (<=24 studs) -> Back-and-Forth Dialogue!
	task.spawn(function()
		while true do
			task.wait(0.4)
			for _, p in Players:GetPlayers() do
				local prof = ProfileStore.get(p)
				local ep = prof.storyEp or 1
				local rb = prof.rebirthCount or 0
				if ep < 1 or ep > StoryData.MAX_EPISODE then continue end
				if (prof.tutorialStep or 0) < 3 then continue end
				ensureEpisodeBossSpawned(ep, rb)

				local boss = activeStoryBosses[bossKey(rb, ep)]
				local broot = boss and boss:FindFirstChild("HumanoidRootPart") :: BasePart?
				local proot = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not broot or not proot then continue end
				local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
				if not WorldConfig.isOpenSlot(math.floor(pv2.Z + 0.5)) then continue end
				if ((broot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end

				local dist = (Vector3.new(proot.Position.X, 0, proot.Position.Z) - Vector3.new(broot.Position.X, 0, broot.Position.Z)).Magnitude
				if dist <= 24 and dialogueShownForEp[p.UserId] ~= ep then
					dialogueShownForEp[p.UserId] = ep
					local spec = StoryData.getEpisode(ep)
					if spec then
						grantDialogueInvuln(p, 20)
						storyRemote:FireClient(p, {
							kind = "dialogue",
							phase = "intro",
							ep = ep,
							lines = spec.introLines,
						})
					end
				end
			end
		end
	end)

	Players.PlayerRemoving:Connect(function(p)
		dialogueShownForEp[p.UserId] = nil
	end)
end

return StoryService

]=====], nil)
upsert('ServerScriptService', '', 'Main', 'Script', [=====[
--!strict
-- ServerScriptService/Main (Script)
-- SNSHero v1.0 Act 1 Master Server Bootstrap:
--   * CollisionGroups & No-Jump 2.5D Footing
--   * ProfileStore (User_{UserId}) + LeaderboardService + LootService + CoopDirector
--   * Elwin Village 5 NPCs + Open-World Act 1 Field/Courtyard Mobs + Warp Portals

local PhysicsService = game:GetService("PhysicsService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPlayer = game:GetService("StarterPlayer")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LeaderboardService = require(script.Parent:WaitForChild("LeaderboardService"))
local LootService = require(script.Parent:WaitForChild("LootService"))
local MultiplayerService = require(script.Parent:WaitForChild("MultiplayerService"))
local CoopDirector = require(script.Parent:WaitForChild("CoopDirector"))
local StoryService = require(script.Parent:WaitForChild("StoryService"))

local PLAYER_GROUP = "SNSHeroPlayers"
local ENEMY_GROUP = "SNSHeroEnemies"

local function ensureGroup(name: string)
	if not PhysicsService:IsCollisionGroupRegistered(name) then
		PhysicsService:RegisterCollisionGroup(name)
	end
end
ensureGroup(PLAYER_GROUP)
ensureGroup(ENEMY_GROUP)
PhysicsService:CollisionGroupSetCollidable(PLAYER_GROUP, PLAYER_GROUP, false)
PhysicsService:CollisionGroupSetCollidable(PLAYER_GROUP, ENEMY_GROUP, false)
PhysicsService:CollisionGroupSetCollidable(ENEMY_GROUP, ENEMY_GROUP, false)

StarterPlayer.CharacterUseJumpPower = true
StarterPlayer.CharacterJumpPower = 0
StarterPlayer.CharacterJumpHeight = 0
StarterPlayer.CharacterMaxSlopeAngle = 42

-- Ensure core folders exist
local function ensureFolder(parent: Instance, name: string): Folder
	local f = parent:FindFirstChild(name) :: Folder?
	if not f then
		f = Instance.new("Folder")
		f.Name = name
		f.Parent = parent
	end
	return f
end

local remotes = ensureFolder(ReplicatedStorage, "Remotes")
local npcEvent = (remotes:FindFirstChild("NpcInteract") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
npcEvent.Name = "NpcInteract"
local enemiesFolder = ensureFolder(workspace, "Enemies")
local npcsFolder = ensureFolder(workspace, "NPCs")

-- Shared Enemy Spawner (Open World + Boss Arena + Tower Waves)
local function spawnEnemy(
	name: string,
	spriteKey: string,
	i18nKey: string,
	pos: Vector3,
	level: number,
	maxHp: number,
	baseDmg: number,
	rewardXp: number,
	rewardGold: number,
	sessionSlot: number,
	isBoss: boolean,
	bossKind: string?,
	noRespawn: boolean
): Model
	local existing = enemiesFolder:FindFirstChild(name)
	if existing then existing:Destroy() end

	local model = Instance.new("Model")
	model.Name = name
	model:SetAttribute("SpriteCharacter", spriteKey)
	model:SetAttribute("I18nKey", i18nKey)

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = if isBoss then Vector3.new(4.6, 5.2, 4.6) else Vector3.new(3.2, 3.6, 3.2)
	root.Position = pos
	root.Transparency = 1
	root.Anchored = false
	root.CanCollide = true
	root.CastShadow = false
	root.CollisionGroup = ENEMY_GROUP
	root.CustomPhysicalProperties = PhysicalProperties.new(1.0, 0.05, 0.0, 1.0, 1.0)
	root:SetAttribute("MaxHp", maxHp)
	root:SetAttribute("Hp", maxHp)
	root:SetAttribute("BaseDmg", baseDmg)
	root:SetAttribute("EnemyLevel", level)
	root:SetAttribute("RewardXp", rewardXp)
	root:SetAttribute("RewardGold", rewardGold)
	root:SetAttribute("SessionSlot", sessionSlot)
	root:SetAttribute("IsBoss", isBoss)
	if bossKind then root:SetAttribute("BossKind", bossKind) end
	root:SetAttribute("NoRespawn", noRespawn)
	root:SetAttribute("SpawnX", pos.X)
	root:SetAttribute("SpawnZ", pos.Z)
	root:SetAttribute("FacingX", -1)
	root:SetAttribute("AnimState", "idle")
	root:SetAttribute("HitSeq", 0)
	root.Parent = model

	local att = Instance.new("Attachment")
	att.Parent = root
	local align = Instance.new("AlignOrientation")
	align.Mode = Enum.OrientationAlignmentMode.OneAttachment
	align.Attachment0 = att
	align.CFrame = CFrame.identity
	align.RigidityEnabled = true
	align.Parent = root

	model.PrimaryPart = root
	model.Parent = enemiesFolder
	return model
end

-- Spawn Elwin Village 5 Interactive NPCs
for _, spec in WorldConfig.NPCS do
	local old = npcsFolder:FindFirstChild(spec.id)
	if old then old:Destroy() end
	local m = Instance.new("Model")
	m.Name = spec.id
	m:SetAttribute("SpriteCharacter", spec.spriteKey)
	m:SetAttribute("I18nKey", spec.i18nKey)
	m:SetAttribute("IsNpc", true)

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Anchored = true
	root.CanCollide = false
	root.Transparency = 1
	root.Size = Vector3.new(3.2, 4.0, 3.2)
	root.Position = spec.pos
	root:SetAttribute("FacingX", 1)
	root:SetAttribute("AnimState", "idle")
	root.Parent = m

	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Talk"
	prompt.ObjectText = spec.id
	prompt.MaxActivationDistance = 12
	prompt.HoldDuration = 0
	prompt.RequiresLineOfSight = false
	prompt.Parent = root

	prompt.Triggered:Connect(function(player: Player)
		npcEvent:FireClient(player, { npcId = spec.id, action = spec.action, i18nKey = spec.i18nKey })
	end)

	m.PrimaryPart = root
	m.Parent = npcsFolder
end

-- Open-world Act 1-4 Field Monsters are dynamically spawned per Rebirth Tier & Party Size by MultiplayerService!

-- Player Lifecycle
local function setupCharacter(player: Player, character: Model)
	local function tagPart(inst: Instance)
		if inst:IsA("BasePart") then inst.CollisionGroup = PLAYER_GROUP end
	end
	character.DescendantAdded:Connect(tagPart)
	for _, d in character:GetDescendants() do tagPart(d) end

	local hum = character:WaitForChild("Humanoid", 10) :: Humanoid?
	if hum then
		hum.UseJumpPower = true
		hum.JumpPower = 0
		hum.JumpHeight = 0
		hum.MaxSlopeAngle = 42
		hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	end
	local root = character:WaitForChild("HumanoidRootPart", 10) :: BasePart?
	if root then
		root.CFrame = CFrame.new(WorldConfig.SPAWN_TOWN)
	end
	LootService.syncPlayer(player, true)
end

local function onPlayerAdded(player: Player)
	local prof = ProfileStore.load(player)
	LeaderboardService.setupPlayer(player, prof.level, prof.towerBestFloor, prof.lucianKills)
	player.CharacterAdded:Connect(function(ch) setupCharacter(player, ch) end)
	if player.Character then task.spawn(setupCharacter, player, player.Character) end
	StoryService.onPlayerReady(player)
end

Players.PlayerAdded:Connect(onPlayerAdded)
for _, p in Players:GetPlayers() do onPlayerAdded(p) end
Players.PlayerRemoving:Connect(function(p) ProfileStore.save(p, true) end)

-- Start authoritative services
LootService.start()
MultiplayerService.start(spawnEnemy)
CoopDirector.start(spawnEnemy)
StoryService.start(spawnEnemy)

print("[SNSHero v2.1 Server] Rebirth-Tiered Co-op Multiplayer + Title + 8-Class D2 + Act 1-4 + Ending & Reincarnation READY!")

]=====], nil)
ChangeHistoryService:SetWaypoint('SNSHero v1.0 Server services synced')
return { ok = true, chunk = 'sync_v1_part2_server.luau', count = 7 }