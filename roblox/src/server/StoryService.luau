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
