--!strict
-- ReplicatedStorage/Simulation/Combat (ModuleScript)
-- Server Authority group: Barbarian Bash (Basic Attack) & Whirlwind (Signature AoE Spin)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local group = {}

local BASH_COOLDOWN = 0.36
local BASH_ANIM_DUR = 0.30
local BASH_RANGE = 8.2
local BASH_DMG = 28

local WHIRL_COOLDOWN = 3.2
local WHIRL_DURATION = 1.25
local WHIRL_TICK = 0.25
local WHIRL_RANGE = 9.5
local WHIRL_DMG = 20
local WHIRL_MP_COST = 18

group.Actions = {
	{
		Name = "AttackAction",
		Type = Enum.InputActionType.Bool,
		Keys = { Enum.KeyCode.MouseLeftButton, Enum.KeyCode.J, Enum.KeyCode.ButtonX },
	},
	{
		Name = "WhirlwindAction",
		Type = Enum.InputActionType.Bool,
		Keys = { Enum.KeyCode.Q, Enum.KeyCode.One, Enum.KeyCode.ButtonY },
	},
}

local function stepRandom(salt: number): Random
	local step = math.floor(time() * 60 + 0.5)
	return Random.new(step * 1000003 + salt)
end

local function getAction(context: Instance, name: string): InputAction?
	return context:FindFirstChild(name) :: InputAction?
end

local function applyDamageToEnemy(attacker: Player, attackerRoot: BasePart, enemyRoot: BasePart, baseDmg: number, isAoE: boolean)
	if RunService:GetPredictionStatus(enemyRoot) == Enum.PredictionStatus.None then
		return
	end
	local enemyHp = (enemyRoot:GetAttribute("Hp") :: number?) or 0
	if enemyHp <= 0 then
		return
	end

	local rng = stepRandom(attacker.UserId + math.floor(enemyRoot.Position.X * 13))
	local isCrit = rng:NextNumber() < 0.24
	local dmg = if isCrit then math.floor(baseDmg * 1.65) else baseDmg
	local newHp = math.max(0, enemyHp - dmg)

	enemyRoot:SetAttribute("Hp", newHp)
	local hitSeq = ((enemyRoot:GetAttribute("HitSeq") :: number?) or 0) + 1
	enemyRoot:SetAttribute("HitSeq", hitSeq)
	enemyRoot:SetAttribute("LastHitDmg", dmg)
	enemyRoot:SetAttribute("LastHitCrit", isCrit)
	enemyRoot:SetAttribute("LastHitAt", time())
	enemyRoot:SetAttribute("LastAttackerId", attacker.UserId)

	-- Short knockback impulse away from attacker
	local delta = Vector3.new(enemyRoot.Position.X - attackerRoot.Position.X, 0, enemyRoot.Position.Z - attackerRoot.Position.Z)
	if delta.Magnitude > 0.01 then
		local push = delta.Unit * (if isAoE then 14 else 22)
		enemyRoot.AssemblyLinearVelocity = Vector3.new(push.X, enemyRoot.AssemblyLinearVelocity.Y, push.Z)
	end

	-- Credit kill on server (unpredicted kill count avoids rollback double-count)
	if newHp <= 0 and RunService:IsServer() then
		local kills = ((attackerRoot:GetAttribute("Kills") :: number?) or 0) + 1
		attackerRoot:SetAttribute("Kills", kills)
	end
end

local function sweepEnemies(attacker: Player, attackerRoot: BasePart, range: number, baseDmg: number, isAoE: boolean, facingX: number)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return end
	local myPos = attackerRoot.Position
	for _, enemy in enemiesFolder:GetChildren() do
		local enemyRoot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not enemyRoot then continue end
		local diff = Vector3.new(enemyRoot.Position.X - myPos.X, 0, enemyRoot.Position.Z - myPos.Z)
		local dist = diff.Magnitude
		if dist <= range then
			if isAoE or dist <= 3.6 or (diff.X * facingX >= -1.5) then
				applyDamageToEnemy(attacker, attackerRoot, enemyRoot, baseDmg, isAoE)
			end
		end
	end
end

function group.SimulatePlayer(player: Player, _humanoid: Humanoid, root: BasePart, context: Instance, _deltaTime: number)
	local hp = (root:GetAttribute("Hp") :: number?) or 160
	if hp <= 0 then return end

	local now = time()
	local facingX = (root:GetAttribute("FacingX") :: number?) or 1
	local mp = (root:GetAttribute("Mp") :: number?) or 80

	-- 1) Basic Attack (Bash)
	local atkAction = getAction(context, "AttackAction")
	local atkHeld = atkAction ~= nil and atkAction:GetState() == true
	local atkWasHeld = root:GetAttribute("AtkWasHeld") == true
	local atkReadyAt = (root:GetAttribute("AtkReadyAt") :: number?) or 0
	local atkEndsAt = (root:GetAttribute("AtkEndsAt") :: number?) or 0
	local atkSeq = (root:GetAttribute("AtkSeq") :: number?) or 0

	if atkHeld and not atkWasHeld and now >= atkReadyAt then
		atkReadyAt = now + BASH_COOLDOWN
		atkEndsAt = now + BASH_ANIM_DUR
		atkSeq += 1
		sweepEnemies(player, root, BASH_RANGE, BASH_DMG, false, facingX)
	end

	-- 2) Signature Skill: Whirlwind
	local whirlAction = getAction(context, "WhirlwindAction")
	local whirlHeld = whirlAction ~= nil and whirlAction:GetState() == true
	local whirlWasHeld = root:GetAttribute("WhirlWasHeld") == true
	local whirlReadyAt = (root:GetAttribute("WhirlReadyAt") :: number?) or 0
	local whirlEndsAt = (root:GetAttribute("WhirlEndsAt") :: number?) or 0
	local whirlTickAt = (root:GetAttribute("WhirlTickAt") :: number?) or 0

	if whirlHeld and not whirlWasHeld and now >= whirlReadyAt and mp >= WHIRL_MP_COST then
		mp -= WHIRL_MP_COST
		whirlReadyAt = now + WHIRL_COOLDOWN
		whirlEndsAt = now + WHIRL_DURATION
		whirlTickAt = now
		atkSeq += 1
	end

	if now < whirlEndsAt and now >= whirlTickAt then
		whirlTickAt = now + WHIRL_TICK
		sweepEnemies(player, root, WHIRL_RANGE, WHIRL_DMG, true, facingX)
	end

	root:SetAttribute("Mp", mp)
	root:SetAttribute("AtkWasHeld", atkHeld)
	root:SetAttribute("AtkReadyAt", atkReadyAt)
	root:SetAttribute("AtkEndsAt", atkEndsAt)
	root:SetAttribute("AtkSeq", atkSeq)
	root:SetAttribute("WhirlWasHeld", whirlHeld)
	root:SetAttribute("WhirlReadyAt", whirlReadyAt)
	root:SetAttribute("WhirlEndsAt", whirlEndsAt)
	root:SetAttribute("WhirlTickAt", whirlTickAt)
end

-- Server PostSimulation: broadcast damage popups via RemoteEvent (outside simulation!)
function group.Start()
	if not RunService:IsServer() then return end

	local remotes = ReplicatedStorage:FindFirstChild("Remotes")
	if not remotes then
		remotes = Instance.new("Folder")
		remotes.Name = "Remotes"
		remotes.Parent = ReplicatedStorage
	end
	local combatEvent = remotes:FindFirstChild("CombatEvent") :: RemoteEvent?
	if not combatEvent then
		combatEvent = Instance.new("RemoteEvent")
		combatEvent.Name = "CombatEvent"
		combatEvent.Parent = remotes
	end

	local lastHitSeq: { [Instance]: number } = {}
	RunService.PostSimulation:Connect(function()
		local enemiesFolder = workspace:FindFirstChild("Enemies")
		if not enemiesFolder then return end
		for _, enemy in enemiesFolder:GetChildren() do
			local root = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not root then continue end
			local seq = (root:GetAttribute("HitSeq") :: number?) or 0
			if seq > (lastHitSeq[root] or 0) then
				lastHitSeq[root] = seq
				combatEvent:FireAllClients({
					kind = "hit",
					pos = root.Position,
					dmg = (root:GetAttribute("LastHitDmg") :: number?) or 0,
					crit = root:GetAttribute("LastHitCrit") == true,
					killed = ((root:GetAttribute("Hp") :: number?) or 0) <= 0,
				})
			end
		end
	end)
end

return group
