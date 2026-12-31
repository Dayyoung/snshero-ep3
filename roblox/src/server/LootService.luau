--!strict
-- ServerScriptService/LootService (ModuleScript)
-- Server-authoritative RPG Progression, 3D Personal Ground Drops, 10-Slot Equipment, Potions, Grimli Forge & Elwin Bank

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local ClassesData = require(Shared:WaitForChild("ClassesData"))
local ItemsData = require(Shared:WaitForChild("ItemsData"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LeaderboardService = require(script.Parent:WaitForChild("LeaderboardService"))

local LootService = {}

local MAX_INV = 32
local stateRemote: RemoteEvent
local toastRemote: RemoteEvent

local function xpForNextLevel(lv: number): number
	return math.floor(100 + (lv - 1) * 85 + (lv - 1) * (lv - 1) * 18)
end

function LootService.computeStats(prof: ProfileStore.Profile)
	local cls = ClassesData[prof.activeClass] or ClassesData.barbarian
	local lv = prof.level
	local maxHp = cls.baseHp + (lv - 1) * cls.hpPerLevel
	local maxMp = cls.baseMp + (lv - 1) * cls.mpPerLevel
	local atk = cls.baseAtk + (lv - 1) * cls.atkPerLevel
	local def = cls.baseDef + math.floor((lv - 1) * 1.8)
	local crit = 14

	for _, item in prof.equipped do
		local rMult = 1 + (item.reinforce or 0) * 0.15
		atk += math.floor((item.atk or 0) * rMult)
		def += math.floor((item.def or 0) * rMult)
		maxHp += (item.hp or 0)
		maxMp += (item.mp or 0)
		crit += (item.critPct or 0)
	end

	-- Permanent Starlight Altar Blessings (Celia)
	local aHp = prof.altarHp or 0
	local aAtk = prof.altarAtk or 0
	local aCrit = prof.altarCrit or 0
	if aHp > 0 then maxHp = math.floor(maxHp * (1 + aHp * 0.12)) end
	if aAtk > 0 then atk = math.floor(atk * (1 + aAtk * 0.10)) end
	crit += aCrit * 4

	return { maxHp = math.floor(maxHp), maxMp = math.floor(maxMp), atk = math.floor(atk), def = math.floor(def), crit = math.min(75, crit) }
end

function LootService.syncPlayer(player: Player, resetVitals: boolean?)
	local prof = ProfileStore.get(player)
	local stats = LootService.computeStats(prof)
	local ch = player.Character
	local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		local oldV = root:GetAttribute("V") :: Vector3?
		local oldV2 = root:GetAttribute("V2") :: Vector3?
		local slot = if oldV2 then math.floor(oldV2.Z + 0.5) else 0
		local curHp = if resetVitals or not oldV then stats.maxHp else math.min(stats.maxHp, oldV.X)
		local curMp = if resetVitals or not oldV then stats.maxMp else math.min(stats.maxMp, oldV.Z)
		root:SetAttribute("Cls", prof.activeClass)
		root:SetAttribute("V", Vector3.new(curHp, stats.maxHp, curMp))
		root:SetAttribute("V2", Vector3.new(stats.maxMp, prof.level, slot))
		root:SetAttribute("St", Vector3.new(stats.atk, stats.def, stats.crit))
		root:SetAttribute("PQ", Vector2.new(prof.potHp, prof.potMp))
	end
	if ch then
		ch:SetAttribute("SpriteCharacter", prof.activeClass)
	end

	LeaderboardService.updateStats(player, prof.level, prof.towerBestFloor, prof.lucianKills)

	if stateRemote then
		stateRemote:FireClient(player, {
			activeClass = prof.activeClass,
			level = prof.level,
			xp = prof.xp,
			xpNext = xpForNextLevel(prof.level),
			gold = prof.gold,
			bankGold = prof.bankGold,
			potHp = prof.potHp,
			potMp = prof.potMp,
			lucianKills = prof.lucianKills,
			towerBestFloor = prof.towerBestFloor,
			altarHp = prof.altarHp or 0,
			altarAtk = prof.altarAtk or 0,
			altarCrit = prof.altarCrit or 0,
			questStep = prof.questStep or 1,
			questKills = prof.questKills or 0,
			equipped = prof.equipped,
			inventory = prof.inventory,
			stats = stats,
		})
	end
end

function LootService.grantXpAndGold(player: Player, xpGain: number, goldGain: number)
	local prof = ProfileStore.get(player)
	prof.xp += xpGain
	prof.gold += goldGain
	local leveled = false
	while prof.xp >= xpForNextLevel(prof.level) do
		prof.xp -= xpForNextLevel(prof.level)
		prof.level += 1
		leveled = true
	end
	ProfileStore.markDirty(player)
	LootService.syncPlayer(player, leveled)
	if leveled and toastRemote then
		toastRemote:FireClient(player, { kind = "levelup", level = prof.level })
	end
end

function LootService.advanceQuest(player: Player, trigger: "kill" | "gear" | "clear")
	local prof = ProfileStore.get(player)
	local step = prof.questStep or 1
	if step == 1 and trigger == "kill" then
		prof.questKills = (prof.questKills or 0) + 1
		if prof.questKills >= 3 then
			prof.questStep = 2
			ProfileStore.markDirty(player)
			LootService.grantXpAndGold(player, 80, 120)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "quest_clear", step = 1, gold = 120, xp = 80 })
			end
		else
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif step == 2 and trigger == "gear" then
		prof.questStep = 3
		ProfileStore.markDirty(player)
		LootService.grantXpAndGold(player, 100, 150)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "quest_clear", step = 2, gold = 150, xp = 100 })
		end
	elseif step == 3 and trigger == "clear" then
		prof.questStep = 4
		ProfileStore.markDirty(player)
		LootService.grantXpAndGold(player, 250, 300)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "quest_clear", step = 3, gold = 300, xp = 250 })
		end
	end
end

-- Spawns a 3D personal glowing loot pouch with rarity pillar & ProximityPrompt in workspace.LootDrops
function LootService.spawnPersonalDrop(owner: Player, worldPos: Vector3, item: ItemsData.ItemInstance)
	local folder = workspace:FindFirstChild("LootDrops")
	if not folder then
		folder = Instance.new("Folder")
		folder.Name = "LootDrops"
		folder.Parent = workspace
	end

	local rarColor = ItemsData.RARITY_COLOR[item.rarity] or Color3.new(1, 1, 1)
	local container = Instance.new("Model")
	container.Name = "Drop_" .. item.uid
	container:SetAttribute("OwnerId", owner.UserId)

	-- Clone Blender 3D Loot Pouch prefab if available, else clean glowing pouch proxy
	local prefabs = game:GetService("ServerStorage"):FindFirstChild("Prefabs")
	local pouchPrefab = prefabs and prefabs:FindFirstChild("loot_drop_pouch")
	local anchor: BasePart
	if pouchPrefab then
		local clone = pouchPrefab:Clone()
		for _, d in clone:GetDescendants() do
			if d:IsA("BasePart") then
				d.Anchored = true
				d.CanCollide = false
			end
		end
		clone:PivotTo(CFrame.new(worldPos.X, 1.2, worldPos.Z))
		clone.Parent = container
		anchor = clone:FindFirstChildWhichIsA("BasePart", true) :: BasePart
	else
		local p = Instance.new("Part")
		p.Name = "Pouch"
		p.Anchored = true
		p.CanCollide = false
		p.Shape = Enum.PartType.Ball
		p.Size = Vector3.new(2.0, 2.0, 2.0)
		p.Color = Color3.fromRGB(142, 92, 48)
		p.Material = Enum.Material.SmoothPlastic
		p.Position = Vector3.new(worldPos.X, 1.1, worldPos.Z)
		p.Parent = container
		anchor = p
	end

	-- Diablo rarity vertical light beam
	local beam = Instance.new("Part")
	beam.Name = "RarityBeam"
	beam.Anchored = true
	beam.CanCollide = false
	beam.CanQuery = false
	beam.CastShadow = false
	beam.Material = Enum.Material.Neon
	beam.Color = rarColor
	beam.Transparency = if item.rarity == "normal" then 0.72 else 0.42
	beam.Size = Vector3.new(if item.rarity == "unique" then 1.0 else 0.55, if item.rarity == "unique" then 16 else 9, if item.rarity == "unique" then 1.0 else 0.55)
	beam.Position = Vector3.new(worldPos.X, beam.Size.Y * 0.5, worldPos.Z)
	beam.Parent = container

	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor
	bb.AlwaysOnTop = true
	bb.Size = UDim2.fromOffset(170, 26)
	bb.StudsOffsetWorldSpace = Vector3.new(0, 3.0, 0)
	bb.Parent = anchor

	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1)
	lbl.BackgroundColor3 = Color3.fromRGB(14, 16, 22)
	lbl.BackgroundTransparency = 0.25
	lbl.Font = Enum.Font.GothamBold
	lbl.TextSize = 12
	lbl.TextColor3 = rarColor
	lbl.Text = item.nameEn
	lbl.Parent = bb
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0, 6); c.Parent = lbl

	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Pick Up"
	prompt.ObjectText = item.nameEn
	prompt.MaxActivationDistance = 12
	prompt.HoldDuration = 0
	prompt.RequiresLineOfSight = false
	prompt.Parent = anchor

	local picked = false
	local function pickup(who: Player)
		if picked then return end
		if who.UserId ~= owner.UserId then return end
		picked = true
		local prof = ProfileStore.get(who)
		if #prof.inventory < MAX_INV then
			table.insert(prof.inventory, item)
			ProfileStore.markDirty(who)
			LootService.syncPlayer(who, false)
			if toastRemote then
				toastRemote:FireClient(who, { kind = "loot", item = item })
			end
		else
			-- Auto-sell if inventory full so player never loses value
			prof.gold += item.sellGold
			ProfileStore.markDirty(who)
			LootService.syncPlayer(who, false)
		end
		container:Destroy()
	end

	prompt.Triggered:Connect(pickup)
	container.Parent = folder

	-- Auto-expire unclaimed ground drop after 45s
	task.delay(45, function()
		if container.Parent then container:Destroy() end
	end)
end

function LootService.handleAction(player: Player, req: any)
	if type(req) ~= "table" then return end
	local prof = ProfileStore.get(player)
	local act = req.action

	if act == "switch_class" then
		local cid = tostring(req.classId)
		if ClassesData[cid] then
			prof.activeClass = cid
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, true)
		end
	elseif act == "equip" then
		local uid = tostring(req.uid)
		for idx, item in prof.inventory do
			if item.uid == uid then
				local prev = prof.equipped[item.slot]
				prof.equipped[item.slot] = item
				table.remove(prof.inventory, idx)
				if prev then table.insert(prof.inventory, prev) end
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, false)
				LootService.advanceQuest(player, "gear")
				break
			end
		end
	elseif act == "sell" then
		local uid = tostring(req.uid)
		for idx, item in prof.inventory do
			if item.uid == uid then
				local earned = item.sellGold or 10
				prof.gold += earned
				table.remove(prof.inventory, idx)
				ProfileStore.markDirty(player)
				LootService.syncPlayer(player, false)
				if toastRemote then
					toastRemote:FireClient(player, { kind = "sold", gold = earned })
				end
				break
			end
		end
	elseif act == "buy_potion" then
		local kind = tostring(req.kind)
		local spec = (ItemsData.POTIONS :: any)[kind]
		if spec and prof.gold >= spec.price then
			prof.gold -= spec.price
			if kind == "hp" then prof.potHp += 1 else prof.potMp += 1 end
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "reinforce_weapon" then
		local wpn = prof.equipped["weapon"]
		if not wpn then return end
		local cost = 80 + (wpn.reinforce or 0) * 65
		if prof.gold >= cost and (wpn.reinforce or 0) < 10 then
			prof.gold -= cost
			wpn.reinforce = (wpn.reinforce or 0) + 1
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "reinforced", level = wpn.reinforce })
			end
			LootService.advanceQuest(player, "gear")
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "upgrade_altar" then
		local stat = tostring(req.stat)
		local field = if stat == "hp" then "altarHp" elseif stat == "atk" then "altarAtk" elseif stat == "crit" then "altarCrit" else nil
		if not field then return end
		local curLv = ((prof :: any)[field] :: number?) or 0
		if curLv >= 5 then return end
		local cost = 60 + curLv * 50
		if prof.gold >= cost then
			prof.gold -= cost
			local profAny: any = prof
			profAny[field] = curLv + 1
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
			if toastRemote then
				toastRemote:FireClient(player, { kind = "altar", stat = stat, level = curLv + 1 })
			end
			LootService.advanceQuest(player, "gear")
		elseif toastRemote then
			toastRemote:FireClient(player, { kind = "no_gold" })
		end
	elseif act == "get_leaderboard" then
		if toastRemote then
			toastRemote:FireClient(player, { kind = "leaderboard_data", entries = LeaderboardService.getTopRankings() })
		end
	elseif act == "bank_deposit" then
		if prof.gold > 0 then
			prof.bankGold += prof.gold
			prof.gold = 0
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "bank_withdraw" then
		if prof.bankGold > 0 then
			prof.gold += prof.bankGold
			prof.bankGold = 0
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "tavern_rest" then
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "rested" })
		end
	elseif act == "request_state" then
		LootService.syncPlayer(player, false)
	end
end

function LootService.start()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	stateRemote = (remotes:FindFirstChild("ProfileState") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	stateRemote.Name = "ProfileState"
	toastRemote = (remotes:FindFirstChild("GameToast") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	toastRemote.Name = "GameToast"
	local actionRemote = (remotes:FindFirstChild("PlayerAction") or Instance.new("RemoteEvent", remotes)) :: RemoteEvent
	actionRemote.Name = "PlayerAction"
	actionRemote.OnServerEvent:Connect(function(p, req) LootService.handleAction(p, req) end)

	-- Sync potion consumptions made inside Server Authority simulation back to ProfileStore
	local lastHpUsed: { [number]: number } = {}
	local lastMpUsed: { [number]: number } = {}
	RunService.PostSimulation:Connect(function()
		for _, p in Players:GetPlayers() do
			local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
			if not root then continue end
			local pu = root:GetAttribute("PU") :: Vector2?
			local pq = root:GetAttribute("PQ") :: Vector2?
			if not pu or not pq then continue end
			local changed = false
			if pu.X > (lastHpUsed[p.UserId] or 0) then
				lastHpUsed[p.UserId] = pu.X
				ProfileStore.get(p).potHp = math.max(0, math.floor(pq.X + 0.5))
				changed = true
			end
			if pu.Y > (lastMpUsed[p.UserId] or 0) then
				lastMpUsed[p.UserId] = pu.Y
				ProfileStore.get(p).potMp = math.max(0, math.floor(pq.Y + 0.5))
				changed = true
			end
			if changed then
				ProfileStore.markDirty(p)
				LootService.syncPlayer(p, false)
			end
		end
	end)

	-- Grant XP/Gold & roll personal 3D drop when open-world or instanced enemies die
	local bus = ReplicatedStorage:WaitForChild("ServerBus")
	local killBus = bus:WaitForChild("EnemyKilled") :: BindableEvent
	killBus.Event:Connect(function(enemy: Model, eroot: BasePart)
		local slot = (eroot:GetAttribute("SessionSlot") :: number?) or 0
		local xp = (eroot:GetAttribute("RewardXp") :: number?) or 35
		local gold = (eroot:GetAttribute("RewardGold") :: number?) or 18
		local lv = (eroot:GetAttribute("EnemyLevel") :: number?) or 1
		local isBoss = eroot:GetAttribute("IsBoss") == true

		-- Reward everyone in same instance slot, or killer + nearby open-world allies within 36 studs
		for _, p in Players:GetPlayers() do
			local proot = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			local pslot = math.floor(pv2.Z + 0.5)
			local eligible = (slot > 0 and pslot == slot) or (slot == 0 and pslot == 0 and (proot.Position - eroot.Position).Magnitude <= 40)
			if eligible then
				LootService.grantXpAndGold(p, xp, gold)
				if slot == 0 then
					LootService.advanceQuest(p, "kill")
				end
				local dropChance = if isBoss then 1.0 else 0.42
				if math.random() <= dropChance then
					local guar: ItemsData.Rarity? = if isBoss then (if math.random() < 0.45 then "unique" else "rare") else nil
					local item = ItemsData.rollDrop(lv + (if isBoss then 2 else 0), guar)
					local offset = Vector3.new((math.random() - 0.5) * 6, 0, (math.random() - 0.5) * 6)
					LootService.spawnPersonalDrop(p, eroot.Position + offset, item)
				end
			end
		end
	end)
end

return LootService
