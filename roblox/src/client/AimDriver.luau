--!strict
-- StarterPlayerScripts/AimDriver (ModuleScript)
-- Feeds Server Authority GameplayContext.AimDir (Scriptable Direction2D binding)
-- Pure Luau math.sqrt (no math.hypot) & compact HRP attributes

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local WorldConfig = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("WorldConfig"))

local AimDriver = {}

function AimDriver.start()
	local player = Players.LocalPlayer
	local binding: InputBinding? = nil

	task.spawn(function()
		local ctx = player:WaitForChild("GameplayContext", 20)
		local act = ctx and ctx:WaitForChild("AimDir", 10)
		local b = act and act:WaitForChild("ScriptableBinding", 10)
		if b and b:IsA("InputBinding") then
			binding = b
		end
	end)

	RunService.RenderStepped:Connect(function()
		if not binding then return end
		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then return end

		local pref = UserInputService.PreferredInput
		local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)
		local aimVec = f

		if pref == Enum.PreferredInput.KeyboardAndMouse then
			local cam = workspace.CurrentCamera
			if cam then
				local mouseLoc = UserInputService:GetMouseLocation()
				local ray = cam:ViewportPointToRay(mouseLoc.X, mouseLoc.Y)
				if math.abs(ray.Direction.Y) > 0.001 then
					local t = (root.Position.Y - ray.Origin.Y) / ray.Direction.Y
					if t > 0 and t < 400 then
						local hit = ray.Origin + ray.Direction * t
						local dx = hit.X - root.Position.X
						local dz = hit.Z - root.Position.Z
						local m = math.sqrt(dx * dx + dz * dz)
						if m > 0.25 then
							aimVec = Vector2.new(dx / m, dz / m)
						end
					end
				end
			end
		else
			local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.zero
			local slot = math.floor(v2.Z + 0.5)
			local enemies = workspace:FindFirstChild("Enemies")
			local bestDist = 32
			if enemies then
				for _, em in enemies:GetChildren() do
					local eroot = em:FindFirstChild("HumanoidRootPart") :: BasePart?
					if not eroot then continue end
					local eslot = (eroot:GetAttribute("SessionSlot") or 0)
					if eslot ~= slot and not (eroot:GetAttribute("IsDummy") == true and WorldConfig.isOpenSlot(slot)) then continue end
					if ((eroot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
					local dx = eroot.Position.X - root.Position.X
					local dz = eroot.Position.Z - root.Position.Z
					local d = math.sqrt(dx * dx + dz * dz)
					if d > 0.2 and d < bestDist then
						bestDist = d
						aimVec = Vector2.new(dx / d, dz / d)
					end
				end
			end
		end

		if aimVec.Magnitude > 0.01 then
			aimVec = aimVec.Unit
			pcall(function()
				(binding :: any):Fire(aimVec)
			end)
		end
	end)
end

return AimDriver
