--!strict
-- StarterPlayerScripts/Client/CameraRig (ModuleScript)
-- Fixed HD-2D narrow-FOV perspective camera with smooth focus tracking, bounds clamp & combat shake

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ViewConfig = require(Shared:WaitForChild("ViewConfig"))

local CameraRig = {}

local BIND_NAME = "SNSHero_HD2DCamera"
local focusPos: Vector3? = nil
local shakeAmount = 0
local shakePhase = 0

function CameraRig.shake(amount: number)
	shakeAmount = math.max(shakeAmount, amount)
end

local function computeBackVector(yawDeg: number, pitchDeg: number): Vector3
	local yaw = math.rad(yawDeg)
	local pitch = math.rad(pitchDeg)
	return Vector3.new(
		math.sin(yaw) * math.cos(pitch),
		math.sin(pitch),
		math.cos(yaw) * math.cos(pitch)
	)
end

function CameraRig.start()
	local player = Players.LocalPlayer
	local backVec = computeBackVector(ViewConfig.yaw, ViewConfig.pitch)

	RunService:BindToRenderStep(BIND_NAME, Enum.RenderPriority.Camera.Value + 1, function(dt: number)
		local camera = workspace.CurrentCamera
		if not camera then return end

		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			local target = Vector3.new(
				math.clamp(root.Position.X, ViewConfig.bounds.minX, ViewConfig.bounds.maxX),
				ViewConfig.lookHeight,
				math.clamp(root.Position.Z, ViewConfig.bounds.minZ, ViewConfig.bounds.maxZ)
			)
			if focusPos then
				focusPos = focusPos:Lerp(target, 1 - math.exp(-ViewConfig.focusRate * dt))
			else
				focusPos = target
			end
		end

		local lookAt = focusPos or Vector3.new(0, ViewConfig.lookHeight, 0)
		local shakeOffset = Vector3.zero
		if shakeAmount > 0.01 then
			shakePhase += dt * 55
			shakeOffset = Vector3.new(math.sin(shakePhase) * shakeAmount, math.cos(shakePhase * 1.3) * shakeAmount * 0.6, 0)
			shakeAmount = math.max(0, shakeAmount - dt * 5.5)
		end

		camera.CameraType = Enum.CameraType.Scriptable
		camera.FieldOfView = ViewConfig.fieldOfView
		local eye = lookAt + backVec * ViewConfig.distance + shakeOffset
		camera.CFrame = CFrame.lookAt(eye, lookAt + shakeOffset * 0.4)
		camera.Focus = CFrame.new(lookAt)

		local dof = Lighting:FindFirstChild("LookDepthOfField") :: DepthOfFieldEffect?
		if dof then
			dof.FocusDistance = ViewConfig.distance
		end
	end)
end

return CameraRig
