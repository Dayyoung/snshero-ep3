--!strict
-- ReplicatedStorage/Simulation/PlayerMovement (ModuleScript)
-- Phase 2-A: Server Authority Movement with D2 FRW Breakpoint & Battle Orders MaxHP/MaxMP Scaling
-- Compact HRP layout synchronized with Combat.luau:
--   CD2.Z = rDash, CD3.Z = invulnEnds, CD4 = (buffEnds, boBonusPct, buffAtkPct),
--   D2S.Z = frwMult, InB bit 1 = Dash, bit 256 = Downed

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ClassesData = require(Shared:WaitForChild("ClassesData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local group = {}

local DASH_SPEED = 50
local DASH_DURATION = 0.20
local DASH_COOLDOWN = 1.25
local REVIVE_RADIUS = 6.5
local REVIVE_RATE = 0.42

group.Actions = {
	{ Name = "DashAction", Type = Enum.InputActionType.Bool, Keys = { Enum.KeyCode.Space, Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonB } },
	{ Name = "AimDir", Type = Enum.InputActionType.Direction2D, Scriptable = true },
}

local function getAction(context: Instance, name: string): InputAction?
	return context:FindFirstChild(name) :: InputAction?
end

local function setBit(mask: number, bit: number, on: boolean): number
	return if on then bit32.bor(mask, bit) else bit32.band(mask, bit32.bnot(bit))
end

local function clampToZone(pos: Vector3, sessionSlot: number): (number, number)
	if sessionSlot == 1 then return math.clamp(pos.X, -38, 38), math.clamp(pos.Z, -738, -662)
	elseif sessionSlot == 2 then return math.clamp(pos.X, 322, 398), math.clamp(pos.Z, -738, -662)
	elseif sessionSlot == 11 then return math.clamp(pos.X, -38, 38), math.clamp(pos.Z, 662, 738)
	elseif sessionSlot == 12 then return math.clamp(pos.X, 322, 398), math.clamp(pos.Z, 662, 738) end
	return math.clamp(pos.X, -58, 360), math.clamp(pos.Z, -46, 46)
end

function group.SimulatePlayer(player: Player, humanoid: Humanoid, root: BasePart, context: Instance, deltaTime: number)
	local now = time()
	local classId = (root:GetAttribute("Cls") :: string?) or "barbarian"
	local cls = ClassesData[classId] or ClassesData.barbarian

	local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(cls.baseHp, cls.baseHp, cls.baseMp)
	local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(cls.baseMp, 1, 0)
	local d2s = (root:GetAttribute("D2S") :: Vector3?) or Vector3.new(1, 1, 1)
	local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)
	local dd = (root:GetAttribute("DD") :: Vector2?) or Vector2.new(1, 0)
	local inB = (root:GetAttribute("InB") :: number?) or 0
	local cd2 = (root:GetAttribute("CD2") :: Vector3?) or Vector3.zero
	local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero
	local cd4 = (root:GetAttribute("CD4") :: Vector3?) or Vector3.zero
	local tm1 = (root:GetAttribute("TM1") :: Vector3?) or Vector3.zero
	local tm2 = (root:GetAttribute("TM2") :: Vector3?) or Vector3.zero

	local hp, baseMaxHp, mp = v.X, math.max(1, v.Y), v.Z
	local baseMaxMp, sessionSlot = math.max(1, v2.X), math.floor(v2.Z + 0.5)
	local boMult = if now < cd4.X and cd4.Y > 0 then (1 + cd4.Y / 100) else 1.0
	local effectiveMaxHp = math.floor(baseMaxHp * boMult)
	local effectiveMaxMp = math.floor(baseMaxMp * boMult)
	local facingX, facingZ = f.X, f.Y

	local inTown = sessionSlot == 0 and root.Position.X < 62
	if hp > 0 then
		if inTown then
			hp = math.min(effectiveMaxHp, hp + effectiveMaxHp * 0.16 * deltaTime)
			mp = math.min(effectiveMaxMp, mp + effectiveMaxMp * 0.25 * deltaTime)
		else
			mp = math.min(effectiveMaxMp, mp + (5 + effectiveMaxMp * 0.04) * deltaTime)
		end
	end

	local downed = bit32.band(inB, 256) ~= 0
	local reviveProg = (root:GetAttribute("RP") :: number?) or 0
	local deadUntil = tm2.Z
	local invulnEndsAt = cd3.Z

	if hp <= 0 then
		if sessionSlot > 0 then
			downed = true
			humanoid.WalkSpeed = 0
			local beingRevived = false
			for _, other in Players:GetPlayers() do
				if other == player then continue end
				local oroot = other.Character and other.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not oroot then continue end
				local ov = (oroot:GetAttribute("V") :: Vector3?) or Vector3.zero
				local ov2 = (oroot:GetAttribute("V2") :: Vector3?) or Vector3.zero
				if math.floor(ov2.Z + 0.5) == sessionSlot and ov.X > 0 and (oroot.Position - root.Position).Magnitude <= REVIVE_RADIUS then
					beingRevived = true
					break
				end
			end
			if beingRevived then
				reviveProg += REVIVE_RATE * deltaTime
				if reviveProg >= 1.0 then
					hp = math.floor(effectiveMaxHp * 0.55)
					mp = math.floor(effectiveMaxMp * 0.55)
					downed = false
					reviveProg = 0
					invulnEndsAt = now + 2.0
				end
			else
				reviveProg = math.max(0, reviveProg - 0.15 * deltaTime)
			end
			root:SetAttribute("V", Vector3.new(hp, baseMaxHp, mp))
			root:SetAttribute("CD3", Vector3.new(cd3.X, cd3.Y, invulnEndsAt))
			root:SetAttribute("InB", setBit(inB, 256, downed))
			root:SetAttribute("RP", reviveProg)
			root:SetAttribute("An", if downed then "dead" else "idle")
			return
		else
			if deadUntil <= 0 then deadUntil = now + 2.5 end
			if now >= deadUntil then
				hp = effectiveMaxHp; mp = effectiveMaxMp; deadUntil = 0; downed = false
				root.CFrame = CFrame.new(WorldConfig.SPAWN_TOWN)
				root.AssemblyLinearVelocity = Vector3.zero
			else
				humanoid.WalkSpeed = 0
				root:SetAttribute("V", Vector3.new(0, baseMaxHp, mp))
				root:SetAttribute("TM2", Vector3.new(tm2.X, tm2.Y, deadUntil))
				root:SetAttribute("InB", setBit(inB, 256, true))
				root:SetAttribute("An", "dead")
				return
			end
		end
	else
		downed = false; reviveProg = 0; deadUntil = 0
	end

	local moveDir = humanoid.MoveDirection
	local horizMove = Vector3.new(moveDir.X, 0, moveDir.Z)
	local moving = horizMove.Magnitude > 0.1
	if moving then
		local u = horizMove.Unit
		if math.abs(u.X) > 0.12 then facingX = if u.X >= 0 then 1 else -1 end
		facingZ = u.Z
	end

	local dashAction = getAction(context, "DashAction")
	local held = dashAction ~= nil and dashAction:GetState() == true
	local wasHeld = bit32.band(inB, 1) ~= 0
	local dashReadyAt = cd2.Z
	local dashEndsAt = tm1.X

	if held and not wasHeld and now >= dashReadyAt then
		dashEndsAt = now + DASH_DURATION
		dashReadyAt = now + DASH_COOLDOWN
		invulnEndsAt = math.max(invulnEndsAt, now + DASH_DURATION + 0.10)
		local dashVec = if moving then horizMove.Unit else Vector3.new(facingX, 0, facingZ)
		if dashVec.Magnitude < 0.01 then dashVec = Vector3.new(facingX, 0, 0) else dashVec = dashVec.Unit end
		dd = Vector2.new(dashVec.X, dashVec.Z)
	end

	local dashing = now < dashEndsAt
	local atkEndsAt = tm1.Y
	local whirlEndsAt = tm1.Z
	local frwMult = math.clamp(d2s.Z, 0.8, 1.72)

	if dashing then
		humanoid.WalkSpeed = DASH_SPEED
		root.AssemblyLinearVelocity = Vector3.new(dd.X * DASH_SPEED, root.AssemblyLinearVelocity.Y, dd.Y * DASH_SPEED)
	elseif now < whirlEndsAt then
		humanoid.WalkSpeed = cls.walkSpeed * frwMult * 0.90
	else
		humanoid.WalkSpeed = cls.walkSpeed * frwMult
	end

	local pos = root.Position
	local cx, cz = clampToZone(pos, sessionSlot)
	if math.abs(cx - pos.X) > 0.05 or math.abs(cz - pos.Z) > 0.05 then
		root.CFrame = CFrame.new(cx, math.max(pos.Y, 2.5), cz)
	end

	local animState = "idle"
	if now < whirlEndsAt or now < atkEndsAt then animState = "atk"
	elseif moving or dashing then animState = "walk" end

	inB = setBit(setBit(inB, 1, held), 256, downed)
	root:SetAttribute("V", Vector3.new(math.min(hp, effectiveMaxHp), baseMaxHp, math.min(mp, effectiveMaxMp)))
	root:SetAttribute("F", Vector2.new(facingX, facingZ))
	root:SetAttribute("DD", dd)
	root:SetAttribute("InB", inB)
	root:SetAttribute("CD2", Vector3.new(cd2.X, cd2.Y, dashReadyAt))
	root:SetAttribute("CD3", Vector3.new(cd3.X, cd3.Y, invulnEndsAt))
	root:SetAttribute("TM1", Vector3.new(dashEndsAt, atkEndsAt, whirlEndsAt))
	root:SetAttribute("TM2", Vector3.new(tm2.X, tm2.Y, deadUntil))
	root:SetAttribute("RP", reviveProg)
	root:SetAttribute("An", animState)
end

function group.Start()
	if RunService:IsServer() then
		RunService.PostSimulation:Connect(function()
			for _, player in Players:GetPlayers() do
				local ch = player.Character
				local root = ch and ch:FindFirstChild("HumanoidRootPart")
				local hum = ch and ch:FindFirstChildOfClass("Humanoid")
				if root and hum then
					local v = root:GetAttribute("V") :: Vector3?
					if v then
						local mhp = math.max(1, v.Y)
						if hum.MaxHealth ~= mhp then hum.MaxHealth = mhp end
						hum.Health = math.clamp(v.X, 1, hum.MaxHealth)
					end
				end
			end
		end)
	end
end

return group
