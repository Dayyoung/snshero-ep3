--!strict
-- ReplicatedStorage/Simulation/Projectiles (ModuleScript)
-- Phase 2-A: Server Authority Deterministic Projectiles (Supports Spiral Blessed Hammer / Tornado + Elemental Resistance)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local D2Formulas = require(Shared:WaitForChild("D2Formulas"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local group = {}

local function getFolder(): Folder?
	return workspace:FindFirstChild("Projectiles") :: Folder?
end

function group.spawn(
	ownerId: number, team: string, projKey: string, origin: Vector3, dirXZ: Vector3,
	speed: number, dmg: number, ttl: number, splashRadius: number, freezeSec: number, sessionSlot: number,
	spinRate: number?, isHotbar: boolean?
)
	local folder = getFolder()
	if not folder then return end
	local d = Vector3.new(dirXZ.X, 0, dirXZ.Z)
	if d.Magnitude < 0.001 then d = Vector3.new(1, 0, 0) else d = d.Unit end

	local p = Instance.new("Part")
	p.Name = team .. "_" .. projKey
	p.Size = Vector3.new(1.4, 1.4, 1.4)
	p.Transparency = 1; p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
	p.CFrame = CFrame.new(origin.X, 2.8, origin.Z)
	p:SetAttribute("Tm", team)
	p:SetAttribute("PK", projKey)
	p:SetAttribute("Dir", Vector3.new(d.X, d.Z, speed))
	p:SetAttribute("Hit", Vector3.new(dmg, splashRadius, freezeSec))
	p:SetAttribute("OwnId", ownerId)
	p:SetAttribute("Own", Vector2.new(sessionSlot, time() + ttl))
	if spinRate and spinRate ~= 0 then
		p:SetAttribute("Spin", spinRate)
	end
	if isHotbar then
		p:SetAttribute("HB", true)
	end
	p:SetAttribute("Removed", false)
	p.Parent = folder
	if RunService:IsClient() then
		task.defer(function() if p.Parent then RunService:SetPredictionMode(p, Enum.PredictionMode.On) end end)
	end
end

local function damageEnemy(enemyRoot: BasePart, dmg: number, ownerId: number, freezeSec: number, isCrit: boolean, isHotbar: boolean)
	if RunService:GetPredictionStatus(enemyRoot) == Enum.PredictionStatus.None then return end
	local hp = (enemyRoot:GetAttribute("Hp") :: number?) or 0
	if hp <= 0 then return end
	enemyRoot:SetAttribute("Hp", math.max(0, hp - dmg))
	enemyRoot:SetAttribute("HitSeq", ((enemyRoot:GetAttribute("HitSeq") :: number?) or 0) + 1)
	enemyRoot:SetAttribute("LastHitDmg", dmg)
	enemyRoot:SetAttribute("LastHitCrit", isCrit)
	enemyRoot:SetAttribute("LastHitHotbar", isHotbar)
	enemyRoot:SetAttribute("LastHitAt", time())
	enemyRoot:SetAttribute("LastAttackerId", ownerId)
	if freezeSec > 0 then enemyRoot:SetAttribute("SlowUntil", time() + freezeSec) end
end

function group.Simulate(deltaTime: number)
	local folder = getFolder()
	if not folder then return end
	local now = time()
	local enemiesFolder = workspace:FindFirstChild("Enemies")

	for _, inst in folder:GetChildren() do
		if not inst:IsA("BasePart") or inst:GetAttribute("Removed") == true then continue end
		if RunService:GetPredictionStatus(inst) == Enum.PredictionStatus.None then continue end

		local own = (inst:GetAttribute("Own") :: Vector2?) or Vector2.zero
		if now >= own.Y then inst:SetAttribute("Removed", true); continue end

		local dv = (inst:GetAttribute("Dir") :: Vector3?) or Vector3.new(1, 0, 42)
		local spin = (inst:GetAttribute("Spin") :: number?) or 0
		local dx, dz, spd = dv.X, dv.Y, dv.Z
		if spin ~= 0 then
			local ang = spin * deltaTime
			local c, s = math.cos(ang), math.sin(ang)
			local ndx = dx * c - dz * s
			local ndz = dx * s + dz * c
			dx, dz = ndx, ndz
			inst:SetAttribute("Dir", Vector3.new(dx, dz, spd))
		end

		local hv = (inst:GetAttribute("Hit") :: Vector3?) or Vector3.new(20, 0, 0)
		local nextPos = inst.Position + Vector3.new(dx * spd * deltaTime, 0, dz * spd * deltaTime)
		inst.CFrame = CFrame.new(nextPos.X, 2.8, nextPos.Z)

		local team = (inst:GetAttribute("Tm") :: string?) or "player"
		local pkey = (inst:GetAttribute("PK") :: string?) or ""
		local dmg, splash, freezeSec = hv.X, hv.Y, hv.Z
		local ownerId = (inst:GetAttribute("OwnId") :: number?) or 0
		local slot = math.floor(own.X + 0.5)

		if team == "player" and enemiesFolder then
			local hitEnemy: BasePart? = nil
			for _, enemy in enemiesFolder:GetChildren() do
				local eroot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
				local eslot = (eroot:GetAttribute("SessionSlot") :: number?) or 0
				if not eroot or (eslot ~= slot and not (eroot:GetAttribute("IsDummy") == true and WorldConfig.isOpenSlot(slot))) or ((eroot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
				local hitR = if eroot:GetAttribute("IsBoss") == true then 4.6 else 3.1
				if Vector3.new(eroot.Position.X - nextPos.X, 0, eroot.Position.Z - nextPos.Z).Magnitude <= hitR then hitEnemy = eroot; break end
			end
			if hitEnemy then
				local step = math.floor(now * 60 + 0.5)
				local isCrit = Random.new(step * 1000003 + ownerId):NextNumber() < 0.22
				local finalDmg = if isCrit then math.floor(dmg * 1.65) else dmg
				local isHotbar = inst:GetAttribute("HB") == true
				if splash > 0 then
					for _, enemy in enemiesFolder:GetChildren() do
						local eroot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
						local eslot = (eroot:GetAttribute("SessionSlot") :: number?) or 0
						if not eroot or (eslot ~= slot and not (eroot:GetAttribute("IsDummy") == true and WorldConfig.isOpenSlot(slot))) then continue end
						if Vector3.new(eroot.Position.X - nextPos.X, 0, eroot.Position.Z - nextPos.Z).Magnitude <= splash then
							damageEnemy(eroot, finalDmg, ownerId, freezeSec, isCrit, isHotbar)
						end
					end
				else
					damageEnemy(hitEnemy, finalDmg, ownerId, freezeSec, isCrit, isHotbar)
				end
				inst:SetAttribute("Removed", true)
			end
		elseif team == "enemy" then
			for _, player in Players:GetPlayers() do
				local proot = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not proot or RunService:GetPredictionStatus(proot) == Enum.PredictionStatus.None then continue end
				local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
				if math.floor(pv2.Z + 0.5) ~= slot then continue end
				local pv = (proot:GetAttribute("V") :: Vector3?) or Vector3.zero
				local pcd3 = (proot:GetAttribute("CD3") :: Vector3?) or Vector3.zero
				if pv.X <= 0 or now < pcd3.Z then continue end -- invulnEnds is CD3.Z
				if Vector3.new(proot.Position.X - nextPos.X, 0, proot.Position.Z - nextPos.Z).Magnitude <= 2.8 then
					local r1 = (proot:GetAttribute("R1") :: Vector3?) or Vector3.zero
					local r2 = (proot:GetAttribute("R2") :: Vector3?) or Vector3.zero
					local mitigated: number
					if pkey == "proj_poison_cloud" then
						mitigated = D2Formulas.applyElementalRes(dmg, r2.X)
					elseif pkey == "proj_fireball" then
						mitigated = D2Formulas.applyElementalRes(dmg, r1.X)
					else
						local pst = (proot:GetAttribute("St") :: Vector3?) or Vector3.new(20, 10, 15)
						mitigated = math.max(4, math.floor(dmg * (100 / (100 + pst.Y * 1.6))))
					end
					proot:SetAttribute("V", Vector3.new(math.max(0, pv.X - mitigated), pv.Y, pv.Z))
					proot:SetAttribute("CD3", Vector3.new(pcd3.X, pcd3.Y, math.max(pcd3.Z, now + 0.25)))
					proot:SetAttribute("LD", now)
					inst:SetAttribute("Removed", true)
					break
				end
			end
		end
	end
end

function group.Start()
	if RunService:IsServer() then
		if not workspace:FindFirstChild("Projectiles") then local f = Instance.new("Folder"); f.Name = "Projectiles"; f.Parent = workspace end
		RunService.PostSimulation:Connect(function()
			local folder = getFolder()
			if not folder then return end
			for _, inst in folder:GetChildren() do if inst:GetAttribute("Removed") == true then inst:Destroy() end end
		end)
	else
		local function watch(folder: Instance)
			for _, c in folder:GetChildren() do if c:IsA("BasePart") then RunService:SetPredictionMode(c, Enum.PredictionMode.On) end end
			folder.ChildAdded:Connect(function(c) if c:IsA("BasePart") then RunService:SetPredictionMode(c, Enum.PredictionMode.On) end end)
		end
		local f = getFolder()
		if f then watch(f) else workspace.ChildAdded:Connect(function(c) if c.Name == "Projectiles" then watch(c) end end) end
	end
end

return group
