--!strict
-- StarterPlayerScripts/CameraRig (ModuleScript)
-- Zone-aware HD-2D Narrow-FOV Perspective Camera + AreaMood trigger + Warp Snap + Combat Shake

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))
local AreaMood = require(script.Parent:WaitForChild("AreaMood"))
local AudioController = require(script.Parent:WaitForChild("AudioController"))

local CameraRig = {}

local BIND_NAME = "SNSHero_HD2DCamera"
local focusPos: Vector3? = nil
local curPitch = 34
local curDist = 64
local snapping = false
local shakeAmount = 0
local shakePhase = 0
local activeZoneId = "elwin_town"

function CameraRig.snap()
	snapping = true
end

function CameraRig.shake(amount: number)
	shakeAmount = math.max(shakeAmount, amount)
end

function CameraRig.getActiveZoneId(): string
	return activeZoneId
end

local function computeBackVector(pitchDeg: number): Vector3
	local pitch = math.rad(pitchDeg)
	return Vector3.new(0, math.sin(pitch), math.cos(pitch))
end

function CameraRig.start()
	local player = Players.LocalPlayer

	RunService:BindToRenderStep(BIND_NAME, Enum.RenderPriority.Camera.Value + 1, function(dt: number)
		local camera = workspace.CurrentCamera
		if not camera then return end

		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			local zone = WorldConfig.getZoneAt(root.Position)
			activeZoneId = zone.id
			AreaMood.apply(zone.mood)
			if zone.ostKey and AssetIds.Audio and AssetIds.Audio[zone.ostKey] then
				AudioController.setZoneTrack(AssetIds.Audio[zone.ostKey])
			end

			local targetPitch = zone.camPitch or 34
			local targetDist = zone.camDist or 64
			if snapping then
				curPitch = targetPitch
				curDist = targetDist
			else
				local alpha = 1 - math.exp(-4.5 * dt)
				curPitch += (targetPitch - curPitch) * alpha
				curDist += (targetDist - curDist) * alpha
			end

			local target = Vector3.new(root.Position.X, 2.2, root.Position.Z)
			if snapping or not focusPos or (focusPos - target).Magnitude > 45 then
				snapping = false
				focusPos = target
			else
				focusPos = focusPos:Lerp(target, 1 - math.exp(-8.5 * dt))
			end
		end

		local lookAt = focusPos or Vector3.new(0, 2.2, 8)
		local shakeOffset = Vector3.zero
		if shakeAmount > 0.01 then
			shakePhase += dt * 55
			shakeOffset = Vector3.new(math.sin(shakePhase) * shakeAmount, math.cos(shakePhase * 1.3) * shakeAmount * 0.6, 0)
			shakeAmount = math.max(0, shakeAmount - dt * 5.5)
		end

		camera.CameraType = Enum.CameraType.Scriptable
		camera.FieldOfView = 26
		local back = computeBackVector(curPitch)
		local eye = lookAt + back * curDist + shakeOffset
		camera.CFrame = CFrame.lookAt(eye, lookAt + shakeOffset * 0.35)
		camera.Focus = CFrame.new(lookAt)

		local dof = Lighting:FindFirstChild("LookDepthOfField") :: DepthOfFieldEffect?
		if dof then dof.FocusDistance = curDist end
	end)
end

return CameraRig
