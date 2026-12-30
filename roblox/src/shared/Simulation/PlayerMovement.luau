--!strict
-- ReplicatedStorage/Simulation/PlayerMovement (ModuleScript)
-- Server Authority group: 2.5D movement facing, walk/idle state, and Barbarian Dash (i-frames)

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local group = {}

local WALK_SPEED = 18
local DASH_SPEED = 48
local DASH_DURATION = 0.20
local DASH_COOLDOWN = 1.25
local ARENA_LIMIT = 27.5

group.Actions = {
	{
		Name = "DashAction",
		Type = Enum.InputActionType.Bool,
		Keys = { Enum.KeyCode.Space, Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonB },
	},
}

local function getAction(context: Instance, name: string): InputAction?
	return context:FindFirstChild(name) :: InputAction?
end

function group.SimulatePlayer(player: Player, humanoid: Humanoid, root: BasePart, context: Instance, deltaTime: number)
	local now = time()

	-- Initialize player vital attributes once inside simulation with deterministic defaults
	local maxHp = (root:GetAttribute("MaxHp") :: number?) or 160
	local hp = (root:GetAttribute("Hp") :: number?) or maxHp
	local maxMp = (root:GetAttribute("MaxMp") :: number?) or 80
	local mp = (root:GetAttribute("Mp") :: number?) or maxMp
	local facingX = (root:GetAttribute("FacingX") :: number?) or 1
	local facingZ = (root:GetAttribute("FacingZ") :: number?) or 0

	-- Passive mana regeneration (6 MP/s)
	if hp > 0 and mp < maxMp then
		mp = math.min(maxMp, mp + 6 * deltaTime)
	end

	-- Keep dead player immobilized until respawn
	local deadUntil = (root:GetAttribute("DeadUntil") :: number?) or 0
	if hp <= 0 then
		if deadUntil <= 0 then
			deadUntil = now + 2.5
		end
		if now >= deadUntil then
			hp = maxHp
			mp = maxMp
			deadUntil = 0
			root.CFrame = CFrame.new(0, 4, 8)
			root.AssemblyLinearVelocity = Vector3.zero
		else
			humanoid.WalkSpeed = 0
			root:SetAttribute("Hp", hp)
			root:SetAttribute("Mp", mp)
			root:SetAttribute("DeadUntil", deadUntil)
			root:SetAttribute("AnimState", "idle")
			return
		end
	end

	local moveDir = humanoid.MoveDirection
	local horizMove = Vector3.new(moveDir.X, 0, moveDir.Z)
	local moving = horizMove.Magnitude > 0.1
	if moving then
		local u = horizMove.Unit
		if math.abs(u.X) > 0.12 then
			facingX = if u.X >= 0 then 1 else -1
		end
		facingZ = u.Z
	end

	-- Dash mechanic (edge triggered)
	local dashAction = getAction(context, "DashAction")
	local held = dashAction ~= nil and dashAction:GetState() == true
	local wasHeld = root:GetAttribute("DashWasHeld") == true
	local dashReadyAt = (root:GetAttribute("DashReadyAt") :: number?) or 0
	local dashEndsAt = (root:GetAttribute("DashEndsAt") :: number?) or 0
	local invulnEndsAt = (root:GetAttribute("InvulnEndsAt") :: number?) or 0

	if held and not wasHeld and now >= dashReadyAt then
		dashEndsAt = now + DASH_DURATION
		dashReadyAt = now + DASH_COOLDOWN
		invulnEndsAt = now + DASH_DURATION + 0.08
		local dashVec = if moving then horizMove.Unit else Vector3.new(facingX, 0, facingZ)
		if dashVec.Magnitude < 0.01 then
			dashVec = Vector3.new(facingX, 0, 0)
		else
			dashVec = dashVec.Unit
		end
		root:SetAttribute("DashDirX", dashVec.X)
		root:SetAttribute("DashDirZ", dashVec.Z)
	end

	local dashing = now < dashEndsAt
	local whirlEndsAt = (root:GetAttribute("WhirlEndsAt") :: number?) or 0
	local atkEndsAt = (root:GetAttribute("AtkEndsAt") :: number?) or 0

	if dashing then
		local dx = (root:GetAttribute("DashDirX") :: number?) or facingX
		local dz = (root:GetAttribute("DashDirZ") :: number?) or 0
		humanoid.WalkSpeed = DASH_SPEED
		root.AssemblyLinearVelocity = Vector3.new(dx * DASH_SPEED, root.AssemblyLinearVelocity.Y, dz * DASH_SPEED)
	elseif now < whirlEndsAt then
		humanoid.WalkSpeed = WALK_SPEED * 0.88
	else
		humanoid.WalkSpeed = WALK_SPEED
	end

	-- Clamp position softly inside Phase 0 glade bounds
	local pos = root.Position
	if math.abs(pos.X) > ARENA_LIMIT or math.abs(pos.Z) > ARENA_LIMIT then
		local cx = math.clamp(pos.X, -ARENA_LIMIT, ARENA_LIMIT)
		local cz = math.clamp(pos.Z, -ARENA_LIMIT, ARENA_LIMIT)
		root.CFrame = CFrame.new(cx, math.max(pos.Y, 3), cz)
	end

	-- Animation state for SpriteView renderer
	local animState = "idle"
	if now < whirlEndsAt or now < atkEndsAt then
		animState = "atk"
	elseif moving or dashing then
		animState = "walk"
	end

	root:SetAttribute("ClassId", "barbarian")
	root:SetAttribute("MaxHp", maxHp)
	root:SetAttribute("Hp", hp)
	root:SetAttribute("MaxMp", maxMp)
	root:SetAttribute("Mp", mp)
	root:SetAttribute("FacingX", facingX)
	root:SetAttribute("FacingZ", facingZ)
	root:SetAttribute("DashWasHeld", held)
	root:SetAttribute("DashReadyAt", dashReadyAt)
	root:SetAttribute("DashEndsAt", dashEndsAt)
	root:SetAttribute("InvulnEndsAt", invulnEndsAt)
	root:SetAttribute("DeadUntil", deadUntil)
	root:SetAttribute("AnimState", animState)
end

function group.Start()
	if RunService:IsServer() then
		RunService.PostSimulation:Connect(function()
			for _, player in Players:GetPlayers() do
				local ch = player.Character
				local root = ch and ch:FindFirstChild("HumanoidRootPart")
				local hum = ch and ch:FindFirstChildOfClass("Humanoid")
				if root and hum then
					local hp = root:GetAttribute("Hp")
					local maxHp = root:GetAttribute("MaxHp")
					if type(maxHp) == "number" and hum.MaxHealth ~= maxHp then
						hum.MaxHealth = maxHp
					end
					if type(hp) == "number" and math.abs(hum.Health - hp) > 0.01 then
						hum.Health = math.clamp(hp, 1, hum.MaxHealth)
					end
				end
			end
		end)
	end
end

return group
