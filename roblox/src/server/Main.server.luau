--!strict
-- ServerScriptService/Main (Script)
-- Bootstraps Phase 0 HD-2D Tech Spike: Player collision/no-jump, Lighting mood, and Northern Frostwolf spawner.

local PhysicsService = game:GetService("PhysicsService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPlayer = game:GetService("StarterPlayer")

local PLAYER_GROUP = "SNSHeroPlayers"
local ENEMY_GROUP = "SNSHeroEnemies"

-- 1. Register collision groups (players don't bump each other; enemies don't push players off paths)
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

-- 2. Configure 2.5D character footing (no jump -> hides default touch jump button & keeps 2.5D elevation clean)
StarterPlayer.CharacterUseJumpPower = true
StarterPlayer.CharacterJumpPower = 0
StarterPlayer.CharacterJumpHeight = 0
StarterPlayer.CharacterMaxSlopeAngle = 42

local function setupPlayerCharacter(character: Model)
	local function tagPart(inst: Instance)
		if inst:IsA("BasePart") then
			inst.CollisionGroup = PLAYER_GROUP
		end
	end
	character.DescendantAdded:Connect(tagPart)
	for _, d in character:GetDescendants() do
		tagPart(d)
	end
	local hum = character:WaitForChild("Humanoid", 10) :: Humanoid?
	if hum then
		hum.UseJumpPower = true
		hum.JumpPower = 0
		hum.JumpHeight = 0
		hum.MaxSlopeAngle = 42
		hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	end
	character:SetAttribute("SpriteCharacter", "barbarian")
end

local function onPlayerAdded(player: Player)
	player.CharacterAdded:Connect(setupPlayerCharacter)
	if player.Character then
		task.spawn(setupPlayerCharacter, player.Character)
	end
end

Players.PlayerAdded:Connect(onPlayerAdded)
for _, p in Players:GetPlayers() do
	onPlayerAdded(p)
end

-- 3. Spawn Phase 0 Frostwolf enemy inside workspace.Enemies
local enemiesFolder = workspace:FindFirstChild("Enemies")
if not enemiesFolder then
	enemiesFolder = Instance.new("Folder")
	enemiesFolder.Name = "Enemies"
	enemiesFolder.Parent = workspace
end

local function spawnFrostwolf(name: string, pos: Vector3)
	if enemiesFolder:FindFirstChild(name) then
		return
	end
	local model = Instance.new("Model")
	model.Name = name
	model:SetAttribute("SpriteCharacter", "frostwolf")

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(3.2, 3.6, 3.2)
	root.Position = pos
	root.Transparency = 1
	root.Anchored = false
	root.CanCollide = true
	root.CastShadow = false
	root.CollisionGroup = ENEMY_GROUP
	root.CustomPhysicalProperties = PhysicalProperties.new(1.0, 0.05, 0.0, 1.0, 1.0)
	root:SetAttribute("MaxHp", 140)
	root:SetAttribute("Hp", 140)
	root:SetAttribute("SpawnX", pos.X)
	root:SetAttribute("SpawnZ", pos.Z)
	root:SetAttribute("FacingX", -1)
	root:SetAttribute("AnimState", "idle")
	root:SetAttribute("HitSeq", 0)
	root.Parent = model

	-- Keep upright at all times under AssemblyLinearVelocity movement & knockback
	local att = Instance.new("Attachment")
	att.Name = "UprightAttachment"
	att.Parent = root

	local align = Instance.new("AlignOrientation")
	align.Mode = Enum.OrientationAlignmentMode.OneAttachment
	align.Attachment0 = att
	align.CFrame = CFrame.identity
	align.RigidityEnabled = true
	align.Parent = root

	model.PrimaryPart = root
	model.Parent = enemiesFolder
end

spawnFrostwolf("Frostwolf_1", Vector3.new(10, 3.2, -6))

-- Ensure Remotes folder exists early
if not ReplicatedStorage:FindFirstChild("Remotes") then
	local r = Instance.new("Folder")
	r.Name = "Remotes"
	r.Parent = ReplicatedStorage
end

print("[SNSHero Phase0 Server] Ready — Barbarian vs Northern Frostwolf (Server Authority)")
