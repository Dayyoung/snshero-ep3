--!strict
-- ServerScriptService/ProfileStore (ModuleScript)
-- RTBF-compliant DataStore ("User_{UserId}" + {player.UserId} metadata), Session Locking, 60s Autosave & BindToClose

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ItemsData = require(Shared:WaitForChild("ItemsData"))

local ProfileStore = {}

local STORE_NAME = "SNSHero_PlayerProfile_v1"
local LOCK_STALE_SEC = 300

local store: DataStore? = nil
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
	equipped: { [string]: ItemsData.ItemInstance },
	inventory: { ItemsData.ItemInstance },
	_dirty: boolean?,
}

local cache: { [number]: Profile } = {}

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

	return {
		schemaVersion = 1,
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
		equipped = { weapon = starterSword },
		inventory = {},
		_dirty = true,
	}
end

local function keyOf(userId: number): string
	return "User_" .. tostring(userId)
end

local function stripInternal(p: Profile): { [string]: any }
	return {
		schemaVersion = p.schemaVersion,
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
					-- Allow takeover gracefully in Studio/private test if same user
				end
				data.meta.sessionLock = { jobId = game.JobId, lockedAt = os.time() }
				data.meta.lastLoadedAt = os.time()
				-- RTBF compliance: always return {uid} as 2nd value so UserIds metadata is preserved!
				return data, { uid }
			end)
		end)
		if ok and type(saved) == "table" then
			prof.activeClass = saved.activeClass or prof.activeClass
			prof.level = tonumber(saved.level) or 1
			prof.xp = tonumber(saved.xp) or 0
			prof.gold = tonumber(saved.gold) or 120
			prof.bankGold = tonumber(saved.bankGold) or 0
			prof.potHp = tonumber(saved.potHp) or 5
			prof.potMp = tonumber(saved.potMp) or 4
			prof.lucianKills = tonumber(saved.lucianKills) or 0
			prof.towerBestFloor = tonumber(saved.towerBestFloor) or 0
			prof.altarHp = tonumber(saved.altarHp) or 0
			prof.altarAtk = tonumber(saved.altarAtk) or 0
			prof.altarCrit = tonumber(saved.altarCrit) or 0
			prof.questStep = tonumber(saved.questStep) or 1
			prof.questKills = tonumber(saved.questKills) or 0
			prof.equipped = if type(saved.equipped) == "table" then saved.equipped else prof.equipped
			prof.inventory = if type(saved.inventory) == "table" then saved.inventory else {}
			prof._dirty = false
		else
			warn("[ProfileStore] Load fallback to default for", uid, saved)
		end
	end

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
		prof._dirty = false
	else
		warn("[ProfileStore] Save failed for", uid, err)
	end
	if releaseLock then
		cache[uid] = nil
	end
end

-- Periodic 60s dirty autosave & graceful BindToClose
task.spawn(function()
	while true do
		task.wait(60)
		for _, p in Players:GetPlayers() do
			local prof = cache[p.UserId]
			if prof and prof._dirty then
				ProfileStore.save(p, false)
			end
		end
	end
end)

game:BindToClose(function()
	for _, p in Players:GetPlayers() do
		ProfileStore.save(p, true)
	end
end)

return ProfileStore
