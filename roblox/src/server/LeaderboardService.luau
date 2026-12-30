--!strict
-- ServerScriptService/LeaderboardService (ModuleScript)
-- OrderedDataStore ("SNSHero_TowerBestFloor_v1") for Roblox Friends/Global Leaderboard + leaderstats

local DataStoreService = game:GetService("DataStoreService")

local LeaderboardService = {}

local ods: OrderedDataStore? = nil
do
	local ok, res = pcall(function()
		return DataStoreService:GetOrderedDataStore("SNSHero_TowerBestFloor_v1")
	end)
	if ok then ods = res end
end

function LeaderboardService.setupPlayer(player: Player, level: number, towerBest: number, lucianKills: number)
	local ls = player:FindFirstChild("leaderstats")
	if not ls then
		ls = Instance.new("Folder")
		ls.Name = "leaderstats"
		ls.Parent = player
	end
	local function setInt(name: string, val: number)
		local iv = ls:FindFirstChild(name) :: IntValue?
		if not iv then
			iv = Instance.new("IntValue")
			iv.Name = name
			iv.Parent = ls
		end
		iv.Value = val
	end
	setInt("Lv", level)
	setInt("Tower", towerBest)
	setInt("Lucian", lucianKills)

	-- Register default score in OrderedDataStore (keyed User_{UserId} with RTBF userIds)
	if ods then
		local store = ods :: OrderedDataStore
		task.spawn(function()
			pcall(function()
				store:UpdateAsync("User_" .. tostring(player.UserId), function(old: any)
					local cur = tonumber(old) or 0
					return math.max(cur, towerBest), { player.UserId }
				end)
			end)
		end)
	end
end

function LeaderboardService.updateStats(player: Player, level: number, towerBest: number, lucianKills: number)
	local ls = player:FindFirstChild("leaderstats")
	if ls then
		local lv = ls:FindFirstChild("Lv") :: IntValue?
		local tw = ls:FindFirstChild("Tower") :: IntValue?
		local lu = ls:FindFirstChild("Lucian") :: IntValue?
		if lv then lv.Value = level end
		if tw then tw.Value = towerBest end
		if lu then lu.Value = lucianKills end
	end
	if ods and towerBest > 0 then
		local store = ods :: OrderedDataStore
		task.spawn(function()
			pcall(function()
				store:UpdateAsync("User_" .. tostring(player.UserId), function(old: any)
					local cur = tonumber(old) or 0
					return math.max(cur, towerBest), { player.UserId }
				end)
			end)
		end)
	end
end

return LeaderboardService
