--!strict
-- ReplicatedStorage/Simulation (ModuleScript)
-- Single Server Authority entry point for SNSHero v1.0 Act 1

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local CONTEXT_NAME = "GameplayContext"

local GROUPS: { any } = {
	require(script.PlayerMovement),
	require(script.Combat),
	require(script.Projectiles),
	require(script.Enemies),
}

local module = {}

local function ensureInputContext(player: Player)
	local context = player:FindFirstChild(CONTEXT_NAME)
	local isNew = context == nil
	if context == nil then
		context = Instance.new("InputContext")
		context.Name = CONTEXT_NAME
	end
	assert(context ~= nil)
	for _, group in GROUPS do
		for _, spec in group.Actions or {} do
			if context:FindFirstChild(spec.Name) == nil then
				local action = Instance.new("InputAction")
				action.Name = spec.Name
				action.Type = spec.Type
				if spec.Scriptable then
					local b = Instance.new("InputBinding")
					b.Name = "ScriptableBinding"
					b.Type = Enum.InputBindingType.Scriptable
					b.Parent = action
				else
					for _, key in spec.Keys or {} do
						local binding = Instance.new("InputBinding")
						binding.Name = "Key_" .. key.Name
						binding.KeyCode = key
						binding.Parent = action
					end
				end
				action.Parent = context
			end
		end
	end
	if isNew then
		context.Parent = player
	end
end

function module.Simulate(deltaTime: number)
	for _, player in Players:GetPlayers() do
		local character = player.Character
		if character == nil then continue end
		local root = character:FindFirstChild("HumanoidRootPart") :: BasePart?
		local humanoid = character:FindFirstChildOfClass("Humanoid")
		local context = player:FindFirstChild(CONTEXT_NAME)
		if root == nil or humanoid == nil or context == nil then continue end
		if RunService:GetPredictionStatus(root) == Enum.PredictionStatus.None then continue end
		for _, group in GROUPS do
			if group.SimulatePlayer then
				group.SimulatePlayer(player, humanoid, root, context, deltaTime)
			end
		end
	end
	for _, group in GROUPS do
		if group.Simulate then
			group.Simulate(deltaTime)
		end
	end
end

function module.Start()
	for _, group in GROUPS do
		if group.Start then
			group.Start()
		end
	end
	if RunService:IsServer() then
		Players.PlayerAdded:Connect(ensureInputContext)
		for _, player in Players:GetPlayers() do
			ensureInputContext(player)
		end
	end
	RunService:BindToSimulation(module.Simulate, Enum.StepFrequency.Hz60)
end

return module
