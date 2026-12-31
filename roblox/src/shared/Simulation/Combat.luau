--!strict
-- ReplicatedStorage/Simulation/Combat (ModuleScript)
-- Phase 2-A: Server Authority 8-Class 240-Skill Combat Engine + 4-Skill Free Hotbar (Q/E/R/F) + D2 Formulas
-- Strict <520B HRP Attribute Budget:
--   V(hp,baseMaxHp,mp), V2(maxMp,lv,slot), St(atk,def,crit),
--   D2C(ar,block,spellPct), D2S(fcrM,iasM,frwM), D2L(ll,ml,cb),
--   R1(fRes,cRes,lRes), R2(pRes,physDr,allSk), HB("id:r:syn|..."),
--   CD1(rBasic,rS1,rS2), CD2(rS3,rS4,rDash), CD3(rPotHp,rPotMp,invuln), CD4(buffEnds,boPct,buffAtkPct)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ClassesData = require(Shared:WaitForChild("ClassesData"))
local D2Formulas = require(Shared:WaitForChild("D2Formulas"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))
local Projectiles = require(script.Parent:WaitForChild("Projectiles"))

local group = {}

group.Actions = {
	{ Name = "BasicAttack", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.MouseLeftButton, Enum.KeyCode.J, Enum.KeyCode.ButtonX } },
	{ Name = "Skill1", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.Q, Enum.KeyCode.One, Enum.KeyCode.ButtonY } },
	{ Name = "Skill2", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.E, Enum.KeyCode.Two, Enum.KeyCode.ButtonL1 } },
	{ Name = "Skill3", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.R, Enum.KeyCode.Three, Enum.KeyCode.ButtonR1 } },
	{ Name = "Skill4", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.F, Enum.KeyCode.Four, Enum.KeyCode.ButtonL2 } },
	{ Name = "PotionHp", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.Z, Enum.KeyCode.Five, Enum.KeyCode.DPadLeft } },
	{ Name = "PotionMp", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.X, Enum.KeyCode.Six, Enum.KeyCode.DPadRight } },
}

local HB_ATTRS = { "HB1", "HB2", "HB3", "HB4" }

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

-- Returns (hpLeechGain, mpLeechGain)
local function hitEnemy(
	attacker: Player,
	attackerRoot: BasePart,
	enemyRoot: BasePart,
	baseDmg: number,
	knockback: number,
	slowSec: number,
	isPhysical: boolean,
	isRanged: boolean,
	isHotbar: boolean
): (number, number)
	if RunService:GetPredictionStatus(enemyRoot) == Enum.PredictionStatus.None then return 0, 0 end
	local hp = (enemyRoot:GetAttribute("Hp") :: number?) or 0
	if hp <= 0 then return 0, 0 end

	local v2 = (attackerRoot:GetAttribute("V2") :: Vector3?) or Vector3.new(60, 1, 0)
	local st = (attackerRoot:GetAttribute("St") :: Vector3?) or Vector3.new(26, 12, 15)
	local d2c = (attackerRoot:GetAttribute("D2C") :: Vector3?) or Vector3.new(120, 0, 20)
	local d2l = (attackerRoot:GetAttribute("D2L") :: Vector3?) or Vector3.zero

	local clvl = math.max(1, math.floor(v2.Y + 0.5))
	local mlvl = math.max(1, (enemyRoot:GetAttribute("EnemyLevel") :: number?) or 1)
	local isBoss = enemyRoot:GetAttribute("IsBoss") == true
	local isDummy = enemyRoot:GetAttribute("IsDummy") == true
	local rng = stepRandom(attacker.UserId + math.floor(enemyRoot.Position.X * 19 + enemyRoot.Position.Z * 7))

	-- D2 Physical Attack Rating vs Monster Defense Hit Check (spells & training dummy always hit)
	if isPhysical and not isDummy then
		local mDef = D2Formulas.computeMonsterDef(mlvl, isBoss)
		local cth = D2Formulas.computeHitChance(d2c.X, mDef, clvl, mlvl)
		if rng:NextNumber() * 100 > cth then
			-- Miss feedback (0 dmg)
			enemyRoot:SetAttribute("HitSeq", ((enemyRoot:GetAttribute("HitSeq") :: number?) or 0) + 1)
			enemyRoot:SetAttribute("LastHitDmg", 0)
			enemyRoot:SetAttribute("LastHitCrit", false)
			enemyRoot:SetAttribute("LastHitHotbar", isHotbar)
			enemyRoot:SetAttribute("LastHitAt", time())
			return 0, 0
		end
	end

	-- Critical Strike + Deadly Strike (already combined in St.Z)
	local critChance = math.clamp(st.Z / 100, 0.05, 0.95)
	local isCrit = rng:NextNumber() < critChance
	local dmg = math.max(1, if isCrit then math.floor(baseDmg * 1.75) else math.floor(baseDmg))

	-- D2 Crushing Blow (physical / melee / ranged)
	local cbPct = d2l.Z
	if isPhysical and not isDummy and cbPct > 0 and rng:NextNumber() * 100 < cbPct then
		local cbDmg = D2Formulas.computeCrushingBlowDmg(hp, isBoss, isRanged)
		dmg += cbDmg
		isCrit = true
	end

	enemyRoot:SetAttribute("Hp", math.max(0, hp - dmg))
	enemyRoot:SetAttribute("HitSeq", ((enemyRoot:GetAttribute("HitSeq") :: number?) or 0) + 1)
	enemyRoot:SetAttribute("LastHitDmg", dmg)
	enemyRoot:SetAttribute("LastHitCrit", isCrit)
	enemyRoot:SetAttribute("LastHitHotbar", isHotbar)
	enemyRoot:SetAttribute("LastHitAt", time())
	enemyRoot:SetAttribute("LastAttackerId", attacker.UserId)
	if slowSec > 0 then enemyRoot:SetAttribute("SlowUntil", time() + slowSec) end
	if knockback > 0 and not isBoss and not isDummy then
		local delta = Vector3.new(enemyRoot.Position.X - attackerRoot.Position.X, 0, enemyRoot.Position.Z - attackerRoot.Position.Z)
		if delta.Magnitude > 0.01 then
			local push = delta.Unit * knockback
			enemyRoot.AssemblyLinearVelocity = Vector3.new(push.X, enemyRoot.AssemblyLinearVelocity.Y, push.Z)
		end
	end

	-- D2 Life & Mana Leech (Normal difficulty 100% effectiveness on physical hits)
	if isPhysical then
		local llGain = if d2l.X > 0 then math.floor(dmg * d2l.X / 100) else 0
		local mlGain = if d2l.Y > 0 then math.floor(dmg * d2l.Y / 100) else 0
		return llGain, mlGain
	end
	return 0, 0
end

local function sweepAoE(
	attacker: Player,
	attackerRoot: BasePart,
	center: Vector3,
	range: number,
	baseDmg: number,
	knockback: number,
	slowSec: number,
	maxTargets: number?,
	isPhysical: boolean,
	isRanged: boolean,
	isHotbar: boolean
): (number, number)
	local enemiesFolder = workspace:FindFirstChild("Enemies")
	if not enemiesFolder then return 0, 0 end
	local v2 = (attackerRoot:GetAttribute("V2") :: Vector3?) or Vector3.zero
	local slot = math.floor(v2.Z + 0.5)
	local count = 0
	local totalLl, totalMl = 0, 0
	for _, enemy in enemiesFolder:GetChildren() do
		local eroot = enemy:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not eroot then continue end
		local eslot = (eroot:GetAttribute("SessionSlot") :: number?) or 0
		if eslot ~= slot and not (eroot:GetAttribute("IsDummy") == true and WorldConfig.isOpenSlot(slot)) then continue end
		if ((eroot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
		local d = Vector3.new(eroot.Position.X - center.X, 0, eroot.Position.Z - center.Z).Magnitude
		if d <= range then
			local ll, ml = hitEnemy(attacker, attackerRoot, eroot, baseDmg, knockback, slowSec, isPhysical, isRanged, isHotbar)
			totalLl += ll
			totalMl += ml
			count += 1
			if maxTargets and count >= maxTargets then break end
		end
	end
	return totalLl, totalMl
end

function group.SimulatePlayer(player: Player, _humanoid: Humanoid, root: BasePart, context: Instance, _deltaTime: number)
	local now = time()
	local classId = (root:GetAttribute("Cls") :: string?) or "barbarian"
	local cls = ClassesData[classId] or ClassesData.barbarian

	local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(cls.baseHp, cls.baseHp, cls.baseMp)
	local hp, baseMaxHp, mp = v.X, math.max(1, v.Y), v.Z
	if hp <= 0 then return end

	local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(cls.baseMp, 1, 0)
	local baseMaxMp, slot = math.max(1, v2.X), math.floor(v2.Z + 0.5)
	local st = (root:GetAttribute("St") :: Vector3?) or Vector3.new(cls.baseAtk, cls.baseDef, 15)
	local d2c = (root:GetAttribute("D2C") :: Vector3?) or Vector3.new(120, 0, 20)
	local d2s = (root:GetAttribute("D2S") :: Vector3?) or Vector3.new(1, 1, 1)
	local inB = (root:GetAttribute("InB") :: number?) or 0
	local cd1 = (root:GetAttribute("CD1") :: Vector3?) or Vector3.zero
	local cd2 = (root:GetAttribute("CD2") :: Vector3?) or Vector3.zero
	local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero
	local cd4 = (root:GetAttribute("CD4") :: Vector3?) or Vector3.zero
	local tm1 = (root:GetAttribute("TM1") :: Vector3?) or Vector3.zero
	local tm2 = (root:GetAttribute("TM2") :: Vector3?) or Vector3.zero
	local pq = (root:GetAttribute("PQ") :: Vector2?) or Vector2.zero
	local pu = (root:GetAttribute("PU") :: Vector2?) or Vector2.zero
	local vt = (root:GetAttribute("VT") :: Vector3?) or Vector3.zero
	local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)

	local buffActive = now < cd4.X
	local boMult = if buffActive and cd4.Y > 0 then (1 + cd4.Y / 100) else 1.0
	local effectiveMaxHp = math.floor(baseMaxHp * boMult)
	local effectiveMaxMp = math.floor(baseMaxMp * boMult)
	local buffAtkMult = if buffActive then (1 + math.max(20, cd4.Z) / 100) else 1.0

	local atkPower = st.X * buffAtkMult
	local spellMult = 1 + math.max(0, d2c.Z) / 100
	local fcrMult, iasMult = math.clamp(d2s.X, 0.5, 1.0), math.clamp(d2s.Y, 0.45, 1.32)
	local aimDir = resolveAimDir(root, context)

	local rBasic, rS1, rS2 = cd1.X, cd1.Y, cd1.Z
	local rS3, rS4, rDash = cd2.X, cd2.Y, cd2.Z
	local rPotHp, rPotMp, invulnEnds = cd3.X, cd3.Y, cd3.Z
	local buffEnds, boPct, buffAtkPct = cd4.X, cd4.Y, cd4.Z
	local dashEnds, atkEnds, whirlEnds = tm1.X, tm1.Y, tm1.Z
	local whirlTick, whirlDmg, deadUntil = tm2.X, tm2.Y, tm2.Z
	local vfxTx, vfxTz, vfxSeq = vt.X, vt.Y, vt.Z
	local lastSkillId = (root:GetAttribute("LS") :: string?) or ""
	local facingX = f.X

	local function fireD2Skill(sk: SkillsData.SkillDef, effRank: number, synMult: number, isHotbar: boolean)
		local r = math.max(1, effRank)
		local isPhys = (sk.element == "physical")
		local rankMult = 1 + (r - 1) * 0.24 + (sk.reqLevel / 30) * 0.65
		local baseScale = if isPhys then atkPower else (atkPower * (0.75 + 0.55 * spellMult))
		local dmg = math.max(10, math.floor(baseScale * 1.12 * rankMult * synMult + 0.5))
		local coldSlow = if sk.element == "cold" then 3.2 elseif sk.element == "poison" then 1.5 else 0

		if math.abs(aimDir.X) > 0.15 then facingX = if aimDir.X >= 0 then 1 else -1 end
		vfxSeq += 1
		lastSkillId = sk.id

		local beh = sk.behavior
		if beh == "melee_cleave" then
			local ll, ml = sweepAoE(player, root, root.Position + aimDir * 3.2, 7.6, dmg, 16, coldSlow, nil, isPhys, false, isHotbar)
			hp = math.min(effectiveMaxHp, hp + ll)
			mp = math.min(effectiveMaxMp, mp + ml)
		elseif beh == "whirlwind" then
			whirlEnds = now + 1.35
			whirlTick = now
			whirlDmg = math.max(10, math.floor(dmg * 0.62))
		elseif beh == "leap_slam" then
			local dest = root.Position + aimDir * 12.5
			root.CFrame = CFrame.new(dest.X, root.Position.Y, dest.Z)
			invulnEnds = math.max(invulnEnds, now + 0.35)
			vfxTx = dest.X; vfxTz = dest.Z
			local ll, ml = sweepAoE(player, root, dest, 10.5, math.floor(dmg * 1.35), 22, coldSlow, nil, isPhys, false, isHotbar)
			hp = math.min(effectiveMaxHp, hp + ll)
			mp = math.min(effectiveMaxMp, mp + ml)
		elseif beh == "teleport" then
			local dest = root.Position + aimDir * 19.0
			root.CFrame = CFrame.new(dest.X, root.Position.Y, dest.Z)
			invulnEnds = math.max(invulnEnds, now + 0.30)
			vfxTx = dest.X; vfxTz = dest.Z
		elseif beh == "proj_single" then
			local pkey = if sk.projKey ~= "" then sk.projKey else "proj_fireball"
			local splash = if sk.element ~= "physical" then 6.2 else 0
			Projectiles.spawn(player.UserId, "player", pkey, root.Position + aimDir * 2.2, aimDir, 54, dmg, 0.78, splash, coldSlow, slot, 0, isHotbar)
		elseif beh == "proj_multi" then
			local pkey = if sk.projKey ~= "" then sk.projKey else "proj_arrow"
			local count = math.min(5, 3 + math.floor((r - 1) / 4))
			local half = (count - 1) * 0.5
			for i = 0, count - 1 do
				local deg = (i - half) * 14
				local rad = math.rad(deg)
				local rx = aimDir.X * math.cos(rad) - aimDir.Z * math.sin(rad)
				local rz = aimDir.X * math.sin(rad) + aimDir.Z * math.cos(rad)
				Projectiles.spawn(player.UserId, "player", pkey, root.Position + Vector3.new(rx, 0, rz) * 2.0, Vector3.new(rx, 0, rz), 56, math.floor(dmg * 0.72), 0.68, 0, coldSlow, slot, 0, isHotbar)
			end
		elseif beh == "proj_spiral" then
			local pkey = if sk.projKey ~= "" then sk.projKey else "proj_blessed_hammer"
			-- Authentic spiraling Blessed Hammer / Tornado / Frozen Orb!
			local spinRate = if sk.id == "pal_blessed_hammer" then 5.2 elseif sk.id == "sor_frozen_orb" then 2.4 else 3.2
			Projectiles.spawn(player.UserId, "player", pkey, root.Position + aimDir * 2.2, aimDir, 38, math.floor(dmg * 1.15), 1.35, 5.2, coldSlow, slot, spinRate, isHotbar)
			if sk.id == "sor_frozen_orb" then
				for _, deg in { -45, 45 } do
					local rad = math.rad(deg)
					local rx = aimDir.X * math.cos(rad) - aimDir.Z * math.sin(rad)
					local rz = aimDir.X * math.sin(rad) + aimDir.Z * math.cos(rad)
					Projectiles.spawn(player.UserId, "player", "proj_ice_arrow", root.Position + Vector3.new(rx, 0, rz) * 2.0, Vector3.new(rx, 0, rz), 50, math.floor(dmg * 0.65), 0.65, 4.0, 3.2, slot, 0, isHotbar)
				end
			end
		elseif beh == "nova_aoe" then
			vfxTx = root.Position.X; vfxTz = root.Position.Z
			local ll, ml = sweepAoE(player, root, root.Position, 14.5, math.floor(dmg * 1.15), 14, math.max(coldSlow, if sk.id == "bar_war_cry" or sk.id == "dru_shock_wave" then 2.2 else 0), nil, isPhys, false, isHotbar)
			hp = math.min(effectiveMaxHp, hp + ll)
			mp = math.min(effectiveMaxMp, mp + ml)
		elseif beh == "target_aoe" then
			local impact = root.Position + aimDir * 13.5
			vfxTx = impact.X; vfxTz = impact.Z
			sweepAoE(player, root, impact, 12.0, math.floor(dmg * 1.65), 18, coldSlow, nil, false, true, isHotbar)
		elseif beh == "chain_lightning" then
			local center = root.Position + aimDir * 12.5
			vfxTx = center.X; vfxTz = center.Z
			local pkey = if sk.projKey ~= "" then sk.projKey else "proj_lightning_bolt"
			Projectiles.spawn(player.UserId, "player", pkey, root.Position + aimDir * 2.0, aimDir, 62, math.floor(dmg * 0.65), 0.55, 8.0, 0, slot, 0, isHotbar)
			sweepAoE(player, root, center, 14.0, math.floor(dmg * 1.30), 8, 0, 6, false, true, isHotbar)
		elseif beh == "buff_aura" then
			local boVal = if sk.id == "bar_battle_orders" then (35 + (r - 1) * 3) else math.min(45, 18 + (r - 1) * 2)
			local atkVal = math.min(55, 22 + (r - 1) * 3)
			local dur = 18.0 + math.min(12.0, r * 0.8)
			vfxTx = root.Position.X; vfxTz = root.Position.Z
			for _, ally in Players:GetPlayers() do
				local aroot = ally.Character and ally.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if aroot and RunService:GetPredictionStatus(aroot) ~= Enum.PredictionStatus.None then
					local av2 = (aroot:GetAttribute("V2") :: Vector3?) or Vector3.zero
					if math.floor(av2.Z + 0.5) == slot and (aroot.Position - root.Position).Magnitude <= 28 then
						local av = (aroot:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
						local newMax = math.floor(av.Y * (1 + boVal / 100))
						aroot:SetAttribute("CD4", Vector3.new(now + dur, boVal, atkVal))
						aroot:SetAttribute("V", Vector3.new(math.min(newMax, av.X + math.floor(av.Y * 0.20)), av.Y, av.Z))
						if aroot == root then
							buffEnds = now + dur; boPct = boVal; buffAtkPct = atkVal
							effectiveMaxHp = newMax
							hp = math.min(effectiveMaxHp, hp + math.floor(baseMaxHp * 0.20))
						end
					end
				end
			end
		elseif beh == "summon_burst" then
			-- Tactical Summon/Trap/Curse Burst: radial strike + debuff slow + brief personal shield buff
			local center = root.Position + aimDir * 10.0
			vfxTx = center.X; vfxTz = center.Z
			sweepAoE(player, root, center, 13.0, math.floor(dmg * 1.40), 12, 3.0, 8, false, true, isHotbar)
			buffEnds = math.max(buffEnds, now + 8.0)
			buffAtkPct = math.max(buffAtkPct, 18 + r)
		end
	end

	-- Basic Attack (LMB / J / Touch Main Button): 0-MP class starter strike scaled by IAS/FCR
	local basicAct = getAction(context, "BasicAttack")
	local basicHeld = basicAct ~= nil and basicAct:GetState() == true
	if basicHeld and bit32.band(inB, 2) == 0 and now >= rBasic then
		local starter = SkillsData.SKILLS[cls.starterSkillId] or SkillsData.SKILLS.bar_bash
		rBasic = now + math.max(0.28, 0.40 * iasMult)
		atkEnds = math.max(atkEnds, now + 0.28)
		fireD2Skill(starter, 1, 1.0, false)
	end
	inB = setBit(inB, 2, basicHeld)

	-- 4-Skill Freely Equippable Hotbar (Q/E/R/F) via compact Vector3 HB1..HB4 (numId, effRank, synPct)
	local function tryHotbarSlot(actName: string, slotIdx: number, bit: number, readyAt: number): number
		local act = getAction(context, actName)
		local held = act ~= nil and act:GetState() == true
		local was = bit32.band(inB, bit) ~= 0
		if held and not was and now >= readyAt then
			local hv = (root:GetAttribute(HB_ATTRS[slotIdx]) :: Vector3?) or Vector3.zero
			local numId = math.floor(hv.X + 0.5)
			local effRank = math.floor(hv.Y + 0.5)
			local synMult = math.max(100, hv.Z) / 100
			local sk = if numId > 0 and effRank > 0 then SkillsData.BY_INDEX[numId] else nil
			if sk and SkillsData.isEquippable(sk) then
				local mpCost = SkillsData.getMpCost(sk, effRank)
				if mp >= mpCost then
					mp -= mpCost
					readyAt = now + SkillsData.getCooldown(sk, effRank, fcrMult, iasMult)
					atkEnds = math.max(atkEnds, now + 0.30)
					fireD2Skill(sk, effRank, synMult, true)
				end
			end
		end
		inB = setBit(inB, bit, held)
		return readyAt
	end

	rS1 = tryHotbarSlot("Skill1", 1, 4, rS1)
	rS2 = tryHotbarSlot("Skill2", 2, 8, rS2)
	rS3 = tryHotbarSlot("Skill3", 3, 16, rS3)
	rS4 = tryHotbarSlot("Skill4", 4, 32, rS4)

	-- Active Whirlwind / Hurricane / Blade Shield continuous tick
	if now < whirlEnds and now >= whirlTick then
		whirlTick = now + math.max(0.18, 0.25 * iasMult)
		local ll, ml = sweepAoE(player, root, root.Position, 10.0, if whirlDmg > 0 then whirlDmg else atkPower * 0.78, 12, 0, nil, true, false, true)
		hp = math.min(effectiveMaxHp, hp + ll)
		mp = math.min(effectiveMaxMp, mp + ml)
	end

	-- HP & MP Potions
	local potHpQty, potMpQty = pq.X, pq.Y
	local potHpUsed, potMpUsed = pu.X, pu.Y
	local hpPotAct = getAction(context, "PotionHp")
	local hpPotHeld = hpPotAct ~= nil and hpPotAct:GetState() == true
	if hpPotHeld and bit32.band(inB, 64) == 0 and potHpQty > 0 and now >= rPotHp and hp < effectiveMaxHp then
		hp = math.min(effectiveMaxHp, hp + math.floor(effectiveMaxHp * 0.45))
		potHpQty -= 1; rPotHp = now + 1.5; potHpUsed += 1
	end
	inB = setBit(inB, 64, hpPotHeld)

	local mpPotAct = getAction(context, "PotionMp")
	local mpPotHeld = mpPotAct ~= nil and mpPotAct:GetState() == true
	if mpPotHeld and bit32.band(inB, 128) == 0 and potMpQty > 0 and now >= rPotMp and mp < effectiveMaxMp then
		mp = math.min(effectiveMaxMp, mp + math.floor(effectiveMaxMp * 0.55))
		potMpQty -= 1; rPotMp = now + 1.5; potMpUsed += 1
	end
	inB = setBit(inB, 128, mpPotHeld)

	root:SetAttribute("V", Vector3.new(hp, baseMaxHp, mp))
	root:SetAttribute("F", Vector2.new(facingX, f.Y))
	root:SetAttribute("InB", inB)
	root:SetAttribute("CD1", Vector3.new(rBasic, rS1, rS2))
	root:SetAttribute("CD2", Vector3.new(rS3, rS4, rDash))
	root:SetAttribute("CD3", Vector3.new(rPotHp, rPotMp, invulnEnds))
	root:SetAttribute("CD4", Vector3.new(buffEnds, boPct, buffAtkPct))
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
	local dummyBus = (serverBus:FindFirstChild("DummyHit") or Instance.new("BindableEvent", serverBus)) :: BindableEvent; dummyBus.Name = "DummyHit"

	local lastEnemyHit: { [Instance]: number } = {}
	local lastEnemyDead: { [Instance]: boolean } = {}
	local lastPlayerVfx: { [Instance]: number } = {}
	local lastPlayerBlk: { [Instance]: number } = {}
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
					if eroot:GetAttribute("IsDummy") == true then
						local atkUid = (eroot:GetAttribute("LastAttackerId") :: number?) or 0
						local atkPlr = if atkUid ~= 0 then Players:GetPlayerByUserId(atkUid) else nil
						if atkPlr then
							dummyBus:Fire(atkPlr, eroot:GetAttribute("LastHitHotbar") == true)
						end
					end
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
			local blk = (proot:GetAttribute("Blk") :: number?) or 0
			if blk > (lastPlayerBlk[proot] or 0) then
				lastPlayerBlk[proot] = blk
				combatEvent:FireAllClients({ kind = "block", pos = proot.Position })
			end
		end
	end)
end

return group
