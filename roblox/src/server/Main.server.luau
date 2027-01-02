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
