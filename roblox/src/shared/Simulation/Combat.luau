--!strict
-- ReplicatedStorage/Simulation/Combat (ModuleScript)
-- Compact Server Authority HRP attributes (<400B total)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ClassesData = require(Shared:WaitForChild("ClassesData"))
local Projectiles = require(script.Parent:WaitForChild("Projectiles"))

local group = {}

group.Actions = {
	{ Name = "BasicAttack", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.MouseLeftButton, Enum.KeyCode.J, Enum.KeyCode.ButtonX } },
	{ Name = "Skill1", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.Q, Enum.KeyCode.One, Enum.KeyCode.ButtonY } },
	{ Name = "Skill2", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.E, Enum.KeyCode.Two, Enum.KeyCode.ButtonL1 } },
	{ Name = "Skill3", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.R, Enum.KeyCode.Three, Enum.KeyCode.ButtonR1 } },
	{ Name = "PotionHp", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.Z, Enum.KeyCode.Four, Enum.KeyCode.DPadLeft } },
	{ Name = "PotionMp", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.X, Enum.KeyCode.Five, Enum.KeyCode.DPadRight } },
}

local function stepRandom(salt: number): Random
	local step = math.floor(time() * 60 + 0.5)
	return Random.new(step * 1000003 + salt)
end

local function getAction(context: Instance, name: string): InputAction?
	return context:FindFirstChild(name) :: InputAction?
end

local function setBit(mask: number, bit: number, on: boolean): number
	return if on then bit32.bor(mask, bit) else bit32.band(mask, bit32.bnot(bit))
end

local function resolveAimDir(root: BasePart, context: Instance): Vector3
	local aimAct = getAction(context, "AimDir")
	if aimAct then
		local raw = aimAct:GetState()
		if typeof(raw) == "Vector2" then
			local m = raw.Magnitude
			if m == m and m > 0.1 and m < 10 then
				local u = raw.Unit
				return Vector3.new(u.X, 0, u.Y)
			end
		end
	end
	local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)
	local v = Vector3.new(f.X, 0, f.Y)
	return if v.Magnitude > 0.05 then v.Unit else Vector3.new(1, 0, 0)
end

local function hitEnemy(attacker: Player, attackerRoot: BasePart, enemyRoot: BasePart, baseDmg: number, knockback: number, slowSec: number)
	if RunService:GetPredictionStatus(enemyRoot) == Enum.PredictionStatus.None then return end
	local hp = (enemyRoot:GetAttribute("Hp") :: number?) or 0
	if hp <= 0 then return end
	local st = (attackerRoot:GetAttribute("St") :: Vector3?) or Vector3.new(26, 12, 15)
	local critChance = math.clamp(st.Z / 100, 0.05, 0.75)
	local isCrit = stepRandom(attacker.UserId + math.floor(enemyRoot.Position.X * 19)):NextNumber() < critChance
	local dmg = math.max(1, if isCrit then math.floor(baseDmg * 1.65) else math.floor(baseDmg))

	enemyRoot:SetAttribute("Hp", math.max(0, hp - dmg))
	enemyRoot:SetAttribute("HitSeq", ((enemyRoot:GetAttribute("HitSeq") :: number?) or 0) + 1)
	enemyRoot:SetAttribute("LastHitDmg", dmg)
	enemyRoot:SetAttribute("LastHitCrit", isCrit)
	enemyRoot:SetAttribute("LastHitAt", time())
	enemyRoot:SetAttribute("LastAttackerId", attacker.UserId)
	if slowSec > 0 then enemyRoot:SetAttribute("SlowUntil", time() + slowSec) end
	if knockback > 0 and enemyRoot:GetAttribute("IsBoss") ~= true then
		local delta = Vector3.new(enemyRoot.Position.X - attackerRoot.Position.X, 0, enemyRoot.Position.Z - attackerRoot.Position.Z)
		if delta.Magnitude > 0.01 then
			local push = delta.Unit * knockback
			enemyRoot.AssemblyLinearVelocity = Vector3.new(push.X, enemyRoot.AssemblyLinearVelocity.Y, push.Z)
		end
	end
end

local function sweepAoE(attacker: Player, attackerRoot: BasePart, center: Vector3, range: number, baseDmg: number, knockback: number, slowSec: number, maxTargets: number?)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return end
	local v2 = (attackerRoot:GetAttribute("V2") :: Vector3?) or Vector3.zero
	local slot = math.floor(v2.Z + 0.5)
	local count = 0
	for _, enemy in enemiesFolder:GetChildren() do
		local eroot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not eroot then continue end
		if (eroot:GetAttribute("SessionSlot") or 0) ~= slot then continue end
		if ((eroot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
		local d = Vector3.new(eroot.Position.X - center.X, 0, eroot.Position.Z - center.Z).Magnitude
		if d <= range then
			hitEnemy(attacker, attackerRoot, eroot, baseDmg, knockback, slowSec)
			count += 1
			if maxTargets and count >= maxTargets then break end
		end
	end
end

function group.SimulatePlayer(player: Player, _humanoid: Humanoid, root: BasePart, context: Instance, _deltaTime: number)
	local now = time()
	local classId = (root:GetAttribute("Cls") :: string?) or "barbarian"
	local cls = ClassesData[classId] or ClassesData.barbarian

	local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(cls.baseHp, cls.baseHp, cls.baseMp)
	local hp, maxHp, mp = v.X, math.max(1, v.Y), v.Z
	if hp <= 0 then return end

	local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(cls.baseMp, 1, 0)
	local maxMp, slot = math.max(1, v2.X), math.floor(v2.Z + 0.5)
	local st = (root:GetAttribute("St") :: Vector3?) or Vector3.new(cls.baseAtk, cls.baseDef, 15)
	local inB = (root:GetAttribute("InB") :: number?) or 0
	local cd1 = (root:GetAttribute("CD1") :: Vector3?) or Vector3.zero
	local cd2 = (root:GetAttribute("CD2") :: Vector3?) or Vector3.zero
	local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero
	local tm1 = (root:GetAttribute("TM1") :: Vector3?) or Vector3.zero
	local tm2 = (root:GetAttribute("TM2") :: Vector3?) or Vector3.zero
	local pq = (root:GetAttribute("PQ") :: Vector2?) or Vector2.zero
	local pu = (root:GetAttribute("PU") :: Vector2?) or Vector2.zero
	local vt = (root:GetAttribute("VT") :: Vector3?) or Vector3.zero
	local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)

	local buffMult = if now < cd3.Z then 1.25 else 1.0
	local atkPower = st.X * buffMult
	local aimDir = resolveAimDir(root, context)

	local rBasic, rS1, rS2 = cd1.X, cd1.Y, cd1.Z
	local rS3, rDash, rPotHp = cd2.X, cd2.Y, cd2.Z
	local rPotMp, invulnEnds, buffEnds = cd3.X, cd3.Y, cd3.Z
	local dashEnds, atkEnds, whirlEnds = tm1.X, tm1.Y, tm1.Z
	local whirlTick, whirlDmg, deadUntil = tm2.X, tm2.Y, tm2.Z
	local vfxTx, vfxTz, vfxSeq = vt.X, vt.Y, vt.Z
	local lastSkillId = (root:GetAttribute("LS") :: string?) or ""
	local facingX = f.X

	local function fireSkill(skill: ClassesData.SkillSpec)
		local dmg = atkPower * skill.dmgMult
		if math.abs(aimDir.X) > 0.15 then facingX = if aimDir.X >= 0 then 1 else -1 end
		vfxSeq += 1
		lastSkillId = skill.id
		if skill.kind == "melee" then
			sweepAoE(player, root, root.Position + aimDir * 3.0, skill.range * 0.72, dmg, 18, 0, nil)
		elseif skill.kind == "whirlwind" then
			whirlEnds = now + 1.25; whirlTick = now; whirlDmg = dmg
		elseif skill.kind == "leap" then
			local dest = root.Position + aimDir * 11.5
			root.CFrame = CFrame.new(dest.X, root.Position.Y, dest.Z)
			invulnEnds = now + 0.35
			sweepAoE(player, root, dest, 10.5, dmg, 24, 0, nil)
		elseif skill.kind == "buff_party" then
			for _, ally in Players:GetPlayers() do
				local aroot = ally.Character and ally.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if aroot and RunService:GetPredictionStatus(aroot) ~= Enum.PredictionStatus.None then
					local av2 = (aroot:GetAttribute("V2") :: Vector3?) or Vector3.zero
					if math.floor(av2.Z + 0.5) == slot and (aroot.Position - root.Position).Magnitude <= skill.range then
						local acd3 = (aroot:GetAttribute("CD3") :: Vector3?) or Vector3.zero
						local av = (aroot:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
						aroot:SetAttribute("CD3", Vector3.new(acd3.X, acd3.Y, now + 16.0))
						aroot:SetAttribute("V", Vector3.new(math.min(math.floor(av.Y * 1.3), av.X + math.floor(av.Y * 0.22)), av.Y, av.Z))
						if aroot == root then
							buffEnds = now + 16.0
							hp = math.min(math.floor(maxHp * 1.3), hp + math.floor(maxHp * 0.22))
						end
					end
				end
			end
		elseif skill.kind == "proj" then
			local isCold = skill.id == "ama_freezing_arrow"
			local isFire = skill.id == "sor_fire_ball"
			Projectiles.spawn(player.UserId, "player", skill.projKey or "proj_fireball", root.Position + aimDir * 2.2, aimDir, 52, dmg, 0.75, if isFire or isCold then 6.5 else 0, if isCold then 3.0 else 0, slot)
		elseif skill.kind == "multishot" then
			for _, deg in { -18, 0, 18 } do
				local rad = math.rad(deg)
				local rx = aimDir.X * math.cos(rad) - aimDir.Z * math.sin(rad)
				local rz = aimDir.X * math.sin(rad) + aimDir.Z * math.cos(rad)
				Projectiles.spawn(player.UserId, "player", skill.projKey or "proj_arrow", root.Position + Vector3.new(rx, 0, rz) * 2.0, Vector3.new(rx, 0, rz), 56, dmg, 0.65, 0, 0, slot)
			end
		elseif skill.kind == "nova_frost" then
			sweepAoE(player, root, root.Position, skill.range, dmg, 12, 3.5, nil)
		elseif skill.kind == "teleport" then
			local dest = root.Position + aimDir * skill.range
			root.CFrame = CFrame.new(dest.X, root.Position.Y, dest.Z)
			invulnEnds = now + 0.30
		elseif skill.kind == "meteor" then
			local impact = root.Position + aimDir * 13.5
			vfxTx = impact.X; vfxTz = impact.Z
			sweepAoE(player, root, impact, 11.5, dmg, 20, 0, nil)
		elseif skill.kind == "chain_lightning" then
			local center = root.Position + aimDir * 12.0
			vfxTx = center.X; vfxTz = center.Z
			Projectiles.spawn(player.UserId, "player", "proj_lightning_bolt", root.Position + aimDir * 2.0, aimDir, 62, dmg * 0.6, 0.55, 8.0, 0, slot)
			sweepAoE(player, root, center, 13.5, dmg, 8, 0, 5)
		end
	end

	local function trySlot(actName: string, spec: ClassesData.SkillSpec, bit: number, readyAt: number): number
		local act = getAction(context, actName)
		local held = act ~= nil and act:GetState() == true
		local was = bit32.band(inB, bit) ~= 0
		if held and not was and now >= readyAt and mp >= spec.mpCost then
			mp -= spec.mpCost
			readyAt = now + spec.cooldown
			atkEnds = math.max(atkEnds, now + 0.30)
			fireSkill(spec)
		end
		inB = setBit(inB, bit, held)
		return readyAt
	end

	rBasic = trySlot("BasicAttack", cls.skills.basic, 2, rBasic)
	rS1 = trySlot("Skill1", cls.skills.s1, 4, rS1)
	rS2 = trySlot("Skill2", cls.skills.s2, 8, rS2)
	rS3 = trySlot("Skill3", cls.skills.s3, 16, rS3)

	if now < whirlEnds and now >= whirlTick then
		whirlTick = now + 0.25
		sweepAoE(player, root, root.Position, 9.8, if whirlDmg > 0 then whirlDmg else atkPower * 0.78, 12, 0, nil)
	end

	-- HP & MP Potions
	local potHpQty, potMpQty = pq.X, pq.Y
	local potHpUsed, potMpUsed = pu.X, pu.Y
	local hpPotAct = getAction(context, "PotionHp")
	local hpPotHeld = hpPotAct ~= nil and hpPotAct:GetState() == true
	if hpPotHeld and bit32.band(inB, 32) == 0 and potHpQty > 0 and now >= rPotHp and hp < maxHp then
		hp = math.min(maxHp, hp + math.floor(maxHp * 0.45))
		potHpQty -= 1; rPotHp = now + 1.5; potHpUsed += 1
	end
	inB = setBit(inB, 32, hpPotHeld)

	local mpPotAct = getAction(context, "PotionMp")
	local mpPotHeld = mpPotAct ~= nil and mpPotAct:GetState() == true
	if mpPotHeld and bit32.band(inB, 64) == 0 and potMpQty > 0 and now >= rPotMp and mp < maxMp then
		mp = math.min(maxMp, mp + math.floor(maxMp * 0.55))
		potMpQty -= 1; rPotMp = now + 1.5; potMpUsed += 1
	end
	inB = setBit(inB, 64, mpPotHeld)

	root:SetAttribute("V", Vector3.new(hp, maxHp, mp))
	root:SetAttribute("F", Vector2.new(facingX, f.Y))
	root:SetAttribute("InB", inB)
	root:SetAttribute("CD1", Vector3.new(rBasic, rS1, rS2))
	root:SetAttribute("CD2", Vector3.new(rS3, rDash, rPotHp))
	root:SetAttribute("CD3", Vector3.new(rPotMp, invulnEnds, buffEnds))
	root:SetAttribute("TM1", Vector3.new(dashEnds, atkEnds, whirlEnds))
	root:SetAttribute("TM2", Vector3.new(whirlTick, whirlDmg, deadUntil))
	root:SetAttribute("PQ", Vector2.new(potHpQty, potMpQty))
	root:SetAttribute("PU", Vector2.new(potHpUsed, potMpUsed))
	root:SetAttribute("VT", Vector3.new(vfxTx, vfxTz, vfxSeq))
	if lastSkillId ~= "" then root:SetAttribute("LS", lastSkillId) end
end

function group.Start()
	if not RunService:IsServer() then return end
	local remotes = ReplicatedStorage:FindFirstChild("Remotes") or Instance.new("Folder", ReplicatedStorage); remotes.Name = "Remotes"
	local combatEvent = (remotes:FindFirstChild("CombatEvent") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent; combatEvent.Name = "CombatEvent"
	local serverBus = ReplicatedStorage:FindFirstChild("ServerBus") or Instance.new("Folder", ReplicatedStorage); serverBus.Name = "ServerBus"
	local killBus = (serverBus:FindFirstChild("EnemyKilled") or Instance.new("BindableEvent", serverBus)) :: BindableEvent; killBus.Name = "EnemyKilled"

	local lastEnemyHit: { [Instance]: number } = {}
	local lastEnemyDead: { [Instance]: boolean } = {}
	local lastPlayerVfx: { [Instance]: number } = {}
	local lastBossTel: { [Instance]: number } = {}

	RunService.PostSimulation:Connect(function()
		local enemiesFolder = workspace:FindFirstChild("Enemies")
		if enemiesFolder then
			for _, enemy in enemiesFolder:GetChildren() do
				local eroot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not eroot then continue end
				local seq = (eroot:GetAttribute("HitSeq") :: number?) or 0
				if seq > (lastEnemyHit[eroot] or 0) then
					lastEnemyHit[eroot] = seq
					combatEvent:FireAllClients({
						kind = "hit", pos = eroot.Position,
						dmg = (eroot:GetAttribute("LastHitDmg") :: number?) or 0,
						crit = eroot:GetAttribute("LastHitCrit") == true,
					})
				end
				local hp = (eroot:GetAttribute("Hp") :: number?) or 0
				local wasDead = lastEnemyDead[eroot] == true
				if hp <= 0 and not wasDead then lastEnemyDead[eroot] = true; killBus:Fire(enemy, eroot)
				elseif hp > 0 and wasDead then lastEnemyDead[eroot] = false end

				local telT = eroot:GetAttribute("TelT") :: Vector3?
				if telT and telT.Y > (lastBossTel[eroot] or 0) then
					lastBossTel[eroot] = telT.Y
					local telP = (eroot:GetAttribute("TelP") :: Vector3?) or Vector3.zero
					combatEvent:FireAllClients({
						kind = "telegraph",
						pat = eroot:GetAttribute("TelKind"),
						x = telP.X, z = telP.Y,
						radius = telP.Z, angle = telP.Z, len = 34, dur = 1.15,
					})
				end
			end
		end

		for _, player in Players:GetPlayers() do
			local proot = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local vt = proot:GetAttribute("VT") :: Vector3?
			if vt and vt.Z > (lastPlayerVfx[proot] or 0) then
				lastPlayerVfx[proot] = vt.Z
				combatEvent:FireAllClients({
					kind = "skill_vfx",
					skillId = proot:GetAttribute("LS"),
					pos = proot.Position,
					targetPos = Vector3.new(vt.X, proot.Position.Y, vt.Y),
				})
			end
		end
	end)
end

return group
