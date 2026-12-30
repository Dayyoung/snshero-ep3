--!strict
-- ReplicatedStorage/Simulation/Enemies (ModuleScript)
-- Server Authority group: Northern Frostwolf chase, telegraph attack, death & respawn loop

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local group = {}

local AGGRO_RANGE = 26
local ATTACK_RANGE = 4.8
local CHASE_SPEED = 10.5
local ATTACK_COOLDOWN = 1.45
local ATTACK_ANIM_DUR = 0.48
local ENEMY_DMG = 14
local RESPAWN_TIME = 3.5

function group.Simulate(_deltaTime: number)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return end
	local now = time()

	for _, enemy in enemiesFolder:GetChildren() do
		local root = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then continue end
		if RunService:GetPredictionStatus(root) == Enum.PredictionStatus.None then continue end

		local maxHp = (root:GetAttribute("MaxHp") :: number?) or 140
		local hp = (root:GetAttribute("Hp") :: number?) or maxHp
		local deadUntil = (root:GetAttribute("DeadUntil") :: number?) or 0
		local spawnX = (root:GetAttribute("SpawnX") :: number?) or root.Position.X
		local spawnZ = (root:GetAttribute("SpawnZ") :: number?) or root.Position.Z
		local facingX = (root:GetAttribute("FacingX") :: number?) or -1
		local atkReadyAt = (root:GetAttribute("AtkReadyAt") :: number?) or 0
		local atkEndsAt = (root:GetAttribute("AtkEndsAt") :: number?) or 0

		-- Death & respawn timer
		if hp <= 0 then
			if deadUntil <= 0 then
				deadUntil = now + RESPAWN_TIME
			end
			if now >= deadUntil then
				hp = maxHp
				deadUntil = 0
				root.CFrame = CFrame.new(spawnX, 3.5, spawnZ)
				root.AssemblyLinearVelocity = Vector3.zero
				root:SetAttribute("AnimState", "idle")
			else
				root.AssemblyLinearVelocity = Vector3.new(0, root.AssemblyLinearVelocity.Y, 0)
				root:SetAttribute("Hp", 0)
				root:SetAttribute("DeadUntil", deadUntil)
				root:SetAttribute("AnimState", "dead")
				continue
			end
		end

		-- Find closest living player within aggro range
		local targetRoot: BasePart? = nil
		local bestDist = AGGRO_RANGE
		for _, player in Players:GetPlayers() do
			local ch = player.Character
			local pRoot = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not pRoot then continue end
			local pHp = (pRoot:GetAttribute("Hp") :: number?) or 160
			if pHp <= 0 then continue end
			local d = Vector3.new(pRoot.Position.X - root.Position.X, 0, pRoot.Position.Z - root.Position.Z).Magnitude
			if d < bestDist then
				bestDist = d
				targetRoot = pRoot
			end
		end

		local animState = "idle"
		local vx, vz = 0, 0
		if targetRoot then
			local diff = Vector3.new(targetRoot.Position.X - root.Position.X, 0, targetRoot.Position.Z - root.Position.Z)
			if math.abs(diff.X) > 0.25 then
				facingX = if diff.X >= 0 then 1 else -1
			end
			if bestDist > ATTACK_RANGE then
				local dir = diff.Unit
				vx = dir.X * CHASE_SPEED
				vz = dir.Z * CHASE_SPEED
				animState = "walk"
			elseif now >= atkReadyAt then
				atkReadyAt = now + ATTACK_COOLDOWN
				atkEndsAt = now + ATTACK_ANIM_DUR
				animState = "atk"
				-- Apply damage if player is predicted/authoritative and not i-framed
				local invuln = (targetRoot:GetAttribute("InvulnEndsAt") :: number?) or 0
				if now >= invuln and RunService:GetPredictionStatus(targetRoot) ~= Enum.PredictionStatus.None then
					local pHp = (targetRoot:GetAttribute("Hp") :: number?) or 160
					targetRoot:SetAttribute("Hp", math.max(0, pHp - ENEMY_DMG))
					targetRoot:SetAttribute("LastDamagedAt", now)
				end
			end
		end

		if now < atkEndsAt then
			animState = "atk"
			vx, vz = 0, 0
		end

		-- Don't overwrite recent knockback velocity within 0.14s of being hit
		local lastHitAt = (root:GetAttribute("LastHitAt") :: number?) or 0
		if now - lastHitAt > 0.14 then
			root.AssemblyLinearVelocity = Vector3.new(vx, root.AssemblyLinearVelocity.Y, vz)
		end

		root:SetAttribute("MaxHp", maxHp)
		root:SetAttribute("Hp", hp)
		root:SetAttribute("DeadUntil", deadUntil)
		root:SetAttribute("SpawnX", spawnX)
		root:SetAttribute("SpawnZ", spawnZ)
		root:SetAttribute("FacingX", facingX)
		root:SetAttribute("AtkReadyAt", atkReadyAt)
		root:SetAttribute("AtkEndsAt", atkEndsAt)
		root:SetAttribute("AnimState", animState)
	end
end

function group.Start()
	-- On client, force prediction ON for nearby enemies so melee hits feel 0ms responsive
	if RunService:IsClient() then
		local function watchEnemies(folder: Instance)
			local function enablePred(enemy: Instance)
				local root = enemy:WaitForChild("HumanoidRootPart", 5)
				if root then
					RunService:SetPredictionMode(root, Enum.PredictionMode.On)
				end
			end
			for _, child in folder:GetChildren() do
				task.spawn(enablePred, child)
			end
			folder.ChildAdded:Connect(enablePred)
		end
		local existing = workspace:FindFirstChild("Enemies")
		if existing then
			watchEnemies(existing)
		else
			workspace.ChildAdded:Connect(function(c)
				if c.Name == "Enemies" then
					watchEnemies(c)
				end
			end)
		end
	end
end

return group
