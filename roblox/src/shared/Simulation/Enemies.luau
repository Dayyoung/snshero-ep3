--!strict
-- ReplicatedStorage/Simulation/Enemies (ModuleScript)
-- Phase 2-A: Server Authority Monsters + Bosses with D2 Defense Hit Chance, Shield Block & 4 Elemental Resistances

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local D2Formulas = require(Shared:WaitForChild("D2Formulas"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))
local Projectiles = require(script.Parent:WaitForChild("Projectiles"))

local group = {}

local function dist2D(ax: number, az: number, bx: number, bz: number): number
	local dx = ax - bx
	local dz = az - bz
	return math.sqrt(dx * dx + dz * dz)
end

local function distPointToSegment2D(px: number, pz: number, x1: number, z1: number, x2: number, z2: number): number
	local dx = x2 - x1
	local dz = z2 - z1
	local lenSq = dx * dx + dz * dz
	if lenSq <= 0.0001 then return dist2D(px, pz, x1, z1) end
	local t = math.clamp(((px - x1) * dx + (pz - z1) * dz) / lenSq, 0, 1)
	return dist2D(px, pz, x1 + dx * t, z1 + dz * t)
end

local function stepRandom(salt: number): Random
	local step = math.floor(time() * 60 + 0.5)
	return Random.new(step * 1000003 + salt)
end

local function damagePlayer(proot: BasePart, rawDmg: number, now: number, element: string, mlvl: number, isBoss: boolean)
	if RunService:GetPredictionStatus(proot) == Enum.PredictionStatus.None then return end
	local pcd3 = (proot:GetAttribute("CD3") :: Vector3?) or Vector3.zero
	if now < pcd3.Z then return end -- invulnEnds is CD3.Z
	local pv = (proot:GetAttribute("V") :: Vector3?) or Vector3.zero
	if pv.X <= 0 then return end

	local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.new(60, 1, 0)
	local pst = (proot:GetAttribute("St") :: Vector3?) or Vector3.new(20, 10, 15)
	local d2c = (proot:GetAttribute("D2C") :: Vector3?) or Vector3.new(100, 0, 0)
	local r1 = (proot:GetAttribute("R1") :: Vector3?) or Vector3.zero
	local r2 = (proot:GetAttribute("R2") :: Vector3?) or Vector3.zero

	local clvl = math.max(1, math.floor(pv2.Y + 0.5))
	local rng = stepRandom(math.floor(proot.Position.X * 17 + proot.Position.Z * 31) + mlvl)

	local dmg = rawDmg
	if element == "physical" then
		-- D2 Enemy Hit Chance vs Player Defense
		local isRunning = (proot:GetAttribute("An") :: string?) == "walk"
		local mAr = D2Formulas.computeMonsterAr(mlvl, isBoss)
		local enemyCth = D2Formulas.computeEnemyHitChance(mAr, pst.Y, mlvl, clvl, isRunning)
		if rng:NextNumber() * 100 > enemyCth then
			return -- Evaded by defense!
		end
		-- D2 Shield Block Check
		local blockPct = d2c.Y
		if blockPct > 0 and rng:NextNumber() * 100 < blockPct then
			proot:SetAttribute("Blk", ((proot:GetAttribute("Blk") :: number?) or 0) + 1)
			return
		end
		-- Defense softening + Physical DR%
		local drPct = math.clamp(r2.Y, 0, 50)
		dmg = math.max(3, math.floor(rawDmg * (100 / (100 + pst.Y * 1.4)) * (1 - drPct / 100)))
	elseif element == "fire" then
		dmg = D2Formulas.applyElementalRes(rawDmg, r1.X)
	elseif element == "cold" then
		dmg = D2Formulas.applyElementalRes(rawDmg, r1.Y)
	elseif element == "lightning" then
		dmg = D2Formulas.applyElementalRes(rawDmg, r1.Z)
	elseif element == "poison" then
		dmg = D2Formulas.applyElementalRes(rawDmg, r2.X)
	else
		dmg = math.max(3, math.floor(rawDmg))
	end

	proot:SetAttribute("V", Vector3.new(math.max(0, pv.X - dmg), pv.Y, pv.Z))
	proot:SetAttribute("LD", now)
end

local function runBossPatterns(root: BasePart, targetRoot: BasePart, slot: number, bossKind: string, baseDmg: number, mlvl: number, now: number)
	local telT = (root:GetAttribute("TelT") :: Vector3?) or Vector3.zero
	local telP = (root:GetAttribute("TelP") :: Vector3?) or Vector3.zero
	local telActive = telT.X > 0

	if telActive and now >= telT.X then
		local pat = (root:GetAttribute("TelKind") :: string?) or "poison_nova"
		local tx, tz, param = telP.X, telP.Y, telP.Z
		for _, player in Players:GetPlayers() do
			local proot = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			if math.floor(pv2.Z + 0.5) ~= slot then continue end
			if pat == "poison_nova" then
				if dist2D(proot.Position.X, proot.Position.Z, tx, tz) <= param then
					damagePlayer(proot, baseDmg * 1.45, now, "poison", mlvl, true)
				end
			elseif pat == "frost_slam" then
				if dist2D(proot.Position.X, proot.Position.Z, tx, tz) <= param then
					damagePlayer(proot, baseDmg * 1.45, now, "cold", mlvl, true)
				end
			elseif pat == "crimson_beam" then
				local x2 = tx + math.cos(param) * 34
				local z2 = tz + math.sin(param) * 34
				if distPointToSegment2D(proot.Position.X, proot.Position.Z, tx, tz, x2, z2) <= 3.6 then
					damagePlayer(proot, baseDmg * 1.75, now, "fire", mlvl, true)
				end
			end
		end
		root:SetAttribute("TelT", Vector3.new(0, telT.Y, telT.Z))
		root:SetAttribute("AtkEndsAt", now + 0.45)
		return
	end

	if telActive or now < telT.Z then return end

	local hp = (root:GetAttribute("Hp") :: number?) or 100
	local maxHp = math.max(1, (root:GetAttribute("MaxHp") :: number?) or 100)
	local cd = if (hp / maxHp) < 0.5 then 2.8 else 3.6
	local patSeq = ((root:GetAttribute("PatSeq") :: number?) or 0) + 1
	root:SetAttribute("PatSeq", patSeq)

	local diff = Vector3.new(targetRoot.Position.X - root.Position.X, 0, targetRoot.Position.Z - root.Position.Z)
	local aimAngle = math.atan2(diff.Z, diff.X)

	if bossKind == "lucian" then
		local idx = (patSeq - 1) % 3
		if idx == 0 then
			root:SetAttribute("TelKind", "poison_nova")
			root:SetAttribute("TelP", Vector3.new(root.Position.X, root.Position.Z, 19))
			root:SetAttribute("TelT", Vector3.new(now + 1.15, telT.Y + 1, now + cd))
		elseif idx == 1 then
			for _, deg in { -44, -22, 0, 22, 44 } do
				local a = aimAngle + math.rad(deg)
				local dir = Vector3.new(math.cos(a), 0, math.sin(a))
				Projectiles.spawn(0, "enemy", "proj_poison_cloud", root.Position + dir * 2.5, dir, 30, baseDmg * 1.1, 1.3, 0, 0, slot, 0)
			end
			root:SetAttribute("TelT", Vector3.new(0, telT.Y, now + cd))
			root:SetAttribute("AtkEndsAt", now + 0.55)
		else
			root:SetAttribute("TelKind", "crimson_beam")
			root:SetAttribute("TelP", Vector3.new(root.Position.X, root.Position.Z, aimAngle))
			root:SetAttribute("TelT", Vector3.new(now + 1.20, telT.Y + 1, now + cd))
		end
	else
		root:SetAttribute("TelKind", "frost_slam")
		root:SetAttribute("TelP", Vector3.new(root.Position.X, root.Position.Z, 14))
		root:SetAttribute("TelT", Vector3.new(now + 1.05, telT.Y + 1, now + cd))
	end
end

function group.Simulate(_deltaTime: number)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return end
	local now = time()

	for _, enemy in enemiesFolder:GetChildren() do
		local root = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root or RunService:GetPredictionStatus(root) == Enum.PredictionStatus.None then continue end

		-- Elwin Village Training Scarecrow: indestructible, stationary dummy for tutorial
		if root:GetAttribute("IsDummy") == true then
			if ((root:GetAttribute("Hp") :: number?) or 0) < 5000 then
				root:SetAttribute("Hp", 9999)
			end
			root:SetAttribute("AnimState", "idle")
			continue
		end

		local slot = (root:GetAttribute("SessionSlot") :: number?) or 0
		local maxHp = (root:GetAttribute("MaxHp") :: number?) or 140
		local hp = (root:GetAttribute("Hp") :: number?) or maxHp
		local baseDmg = (root:GetAttribute("BaseDmg") :: number?) or 14
		local mlvl = (root:GetAttribute("EnemyLevel") :: number?) or 1
		local isBoss = root:GetAttribute("IsBoss") == true
		local noRespawn = root:GetAttribute("NoRespawn") == true
		local deadUntil = (root:GetAttribute("DeadUntil") :: number?) or 0
		local spawnX = (root:GetAttribute("SpawnX") :: number?) or root.Position.X
		local spawnZ = (root:GetAttribute("SpawnZ") :: number?) or root.Position.Z
		local facingX = (root:GetAttribute("FacingX") :: number?) or -1
		local atkReadyAt = (root:GetAttribute("AtkReadyAt") :: number?) or 0
		local atkEndsAt = (root:GetAttribute("AtkEndsAt") :: number?) or 0

		if hp <= 0 then
			if noRespawn then root.AssemblyLinearVelocity = Vector3.zero; root:SetAttribute("AnimState", "dead"); continue end
			if deadUntil <= 0 then deadUntil = now + 5.5 end
			if now >= deadUntil then
				hp = maxHp; deadUntil = 0; root.CFrame = CFrame.new(spawnX, 3.2, spawnZ); root.AssemblyLinearVelocity = Vector3.zero; root:SetAttribute("AnimState", "idle")
			else
				root.AssemblyLinearVelocity = Vector3.new(0, root.AssemblyLinearVelocity.Y, 0)
				root:SetAttribute("Hp", 0); root:SetAttribute("DeadUntil", deadUntil); root:SetAttribute("AnimState", "dead"); continue
			end
		end

		local isOpen = WorldConfig.isOpenSlot(slot)
		local aggroRange = if not isOpen then 90 else 28
		local atkRange = if isBoss then 6.4 else 4.8
		local targetRoot: BasePart? = nil
		local bestDist = aggroRange

		local storyEp = (root:GetAttribute("StoryEp") :: number?) or 0
		for _, player in Players:GetPlayers() do
			local proot = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			if math.floor(pv2.Z + 0.5) ~= slot then continue end
			local pv = (proot:GetAttribute("V") :: Vector3?) or Vector3.zero
			if pv.X <= 0 then continue end
			if isOpen and proot.Position.X < 62 then continue end
			-- Story Mid-Bosses hold off attacking while the player is reading their intro dialogue (CD3.Z invuln)
			if storyEp > 0 then
				local pcd3 = (proot:GetAttribute("CD3") :: Vector3?) or Vector3.zero
				if now < pcd3.Z then continue end
			end
			local d = Vector3.new(proot.Position.X - root.Position.X, 0, proot.Position.Z - root.Position.Z).Magnitude
			if d < bestDist then bestDist = d; targetRoot = proot end
		end

		local animState = "idle"; local vx, vz = 0, 0
		local slowed = now < ((root:GetAttribute("SlowUntil") :: number?) or 0)
		local moveSpeed = (if isBoss then 10.5 else 11.2) * (if slowed then 0.55 else 1.0)

		if targetRoot then
			local diff = Vector3.new(targetRoot.Position.X - root.Position.X, 0, targetRoot.Position.Z - root.Position.Z)
			if math.abs(diff.X) > 0.25 then facingX = if diff.X >= 0 then 1 else -1 end
			if isBoss then
				runBossPatterns(root, targetRoot, slot, (root:GetAttribute("BossKind") :: string?) or "lucian", baseDmg, mlvl, now)
			end
			local telT = (root:GetAttribute("TelT") :: Vector3?) or Vector3.zero
			if telT.X > 0 then
				animState = "atk"; vx, vz = 0, 0
			elseif bestDist > atkRange then
				local dir = diff.Unit; vx = dir.X * moveSpeed; vz = dir.Z * moveSpeed; animState = "walk"
			elseif now >= atkReadyAt then
				atkReadyAt = now + 1.45; atkEndsAt = now + 0.48; animState = "atk"
				damagePlayer(targetRoot, baseDmg, now, "physical", mlvl, isBoss)
			end
		elseif isOpen then
			local homeDiff = Vector3.new(spawnX - root.Position.X, 0, spawnZ - root.Position.Z)
			if homeDiff.Magnitude > 5 then
				local dir = homeDiff.Unit; vx = dir.X * 9.0; vz = dir.Z * 9.0
				facingX = if dir.X >= 0 then 1 else -1; animState = "walk"
			end
		end

		if now < atkEndsAt then animState = "atk"; vx, vz = 0, 0 end
		if now - ((root:GetAttribute("LastHitAt") :: number?) or 0) > 0.14 then
			root.AssemblyLinearVelocity = Vector3.new(vx, root.AssemblyLinearVelocity.Y, vz)
		end

		root:SetAttribute("Hp", hp); root:SetAttribute("DeadUntil", deadUntil); root:SetAttribute("FacingX", facingX)
		root:SetAttribute("AtkReadyAt", atkReadyAt); root:SetAttribute("AtkEndsAt", atkEndsAt); root:SetAttribute("AnimState", animState)
	end
end

function group.Start()
	if RunService:IsClient() then
		local function watchEnemies(folder: Instance)
			local function enablePred(enemy: Instance)
				local root = enemy:WaitForChild("HumanoidRootPart", 5)
				if root then RunService:SetPredictionMode(root, Enum.PredictionMode.On) end
			end
			for _, child in folder:GetChildren() do task.spawn(enablePred, child) end
			folder.ChildAdded:Connect(enablePred)
		end
		local existing = workspace:FindFirstChild("Enemies")
		if existing then watchEnemies(existing) else workspace.ChildAdded:Connect(function(c) if c.Name == "Enemies" then watchEnemies(c) end end) end
	end
end

return group
