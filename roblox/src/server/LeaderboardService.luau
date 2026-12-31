--!strict
-- ServerScriptService/LeaderboardService (ModuleScript)
-- OrderedDataStore ("SNSHero_TowerBestFloor_v1") for Roblox Friends/Global Leaderboard + leaderstats

local DataStoreService = game:GetService("DataStoreService")

local Players = game:GetService("Players")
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

function LeaderboardService.getTopRankings(): { { name: string, floor: number, level: number, userId: number } }
	local byUid: { [number]: { name: string, floor: number, level: number, userId: number } } = {}

	if ods then
		local store = ods :: OrderedDataStore
		local ok, pages = pcall(function()
			return store:GetSortedAsync(false, 10)
		end)
		if ok and pages then
			local okPage, list = pcall(function()
				return pages:GetCurrentPage()
			end)
			if okPage and type(list) == "table" then
				for _, entry in list do
					local uid = tonumber(string.match(tostring(entry.key), "User_(%d+)"))
					if uid then
						local uname = "Hero #" .. tostring(uid)
						local okN, nm = pcall(function()
							return Players:GetNameFromUserIdAsync(uid)
						end)
						if okN and type(nm) == "string" and nm ~= "" then uname = nm end
						byUid[uid] = { name = uname, floor = tonumber(entry.value) or 0, level = 1, userId = uid }
					end
				end
			end
		end
	end

	-- Merge live server players so rankings are always populated & real-time (even in Studio offline mode)
	for _, p in Players:GetPlayers() do
		local ls = p:FindFirstChild("leaderstats")
		local tw = ls and ls:FindFirstChild("Tower") :: IntValue?
		local lv = ls and ls:FindFirstChild("Lv") :: IntValue?
		local fl = if tw then tw.Value else 0
		local cur = byUid[p.UserId]
		if cur then
			cur.name = p.DisplayName
			cur.floor = math.max(cur.floor, fl)
			cur.level = if lv then lv.Value else cur.level
		else
			byUid[p.UserId] = { name = p.DisplayName, floor = fl, level = if lv then lv.Value else 1, userId = p.UserId }
		end
	end

	local out = {}
	for _, v in byUid do table.insert(out, v) end
	table.sort(out, function(a, b)
		if a.floor ~= b.floor then return a.floor > b.floor end
		return a.level > b.level
	end)
	while #out > 10 do table.remove(out) end
	return out
end

return LeaderboardService
