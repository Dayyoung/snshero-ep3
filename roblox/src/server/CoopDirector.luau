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
