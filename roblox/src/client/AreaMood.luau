--!strict
-- StarterPlayerScripts/Client/AreaMood (ModuleScript)
-- Applies HD-2D front-left sun lighting & post-processing (Bloom, DoF, ColorCorrection)

local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local LookConfig = require(Shared:WaitForChild("LookConfig"))

local AreaMood = {}

local function ensureEffect(className: string, name: string): Instance
	local existing = Lighting:FindFirstChild(name)
	if existing and existing.ClassName == className then
		return existing
	end
	if existing then
		existing:Destroy()
	end
	local inst = Instance.new(className)
	inst.Name = name
	inst.Parent = Lighting
	return inst
end

function AreaMood.apply(moodName: string)
	local mood = (LookConfig :: any)[moodName] or LookConfig.ElwinGlade
	for prop, val in mood.lighting do
		pcall(function()
			(Lighting :: any)[prop] = val
		end)
	end

	local bloom = ensureEffect("BloomEffect", "LookBloom") :: BloomEffect
	bloom.Enabled = true
	for prop, val in mood.bloom do
		(bloom :: any)[prop] = val
	end

	local dof = ensureEffect("DepthOfFieldEffect", "LookDepthOfField") :: DepthOfFieldEffect
	dof.Enabled = true
	for prop, val in mood.dof do
		(dof :: any)[prop] = val
	end

	local grade = ensureEffect("ColorCorrectionEffect", "LookColorCorrection") :: ColorCorrectionEffect
	grade.Enabled = true
	for prop, val in mood.grade do
		(grade :: any)[prop] = val
	end
end

return AreaMood
