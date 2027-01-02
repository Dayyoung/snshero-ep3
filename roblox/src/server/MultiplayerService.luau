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
