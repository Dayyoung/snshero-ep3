--!strict
-- ServerScriptService/LootService (ModuleScript)
-- Phase 2-A: Server-Authoritative D2 Progression, 8-Class Skill Trees, 4-Skill Hotbar,
-- STR/DEX/VIT/ENE Stats, Build Presets, Compact HRP Sync (<520B), 3D Drops, Forge & Bank

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local D2Formulas = require(Shared:WaitForChild("D2Formulas"))
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local ProfileStore = require(script.Parent:WaitForChild("ProfileStore"))
local LeaderboardService = require(script.Parent:WaitForChild("LeaderboardService"))
local MultiplayerService = require(script.Parent:WaitForChild("MultiplayerService"))

local LootService = {}

local MAX_INV = 40
local stateRemote: RemoteEvent
local toastRemote: RemoteEvent

local function xpForNextLevel(lv: number): number
	return math.floor(100 + (lv - 1) * 85 + (lv - 1) * (lv - 1) * 18)
end

function LootService.computeStats(prof: ProfileStore.Profile): D2Formulas.DerivedStats
	local build = ProfileStore.ensureBuild(prof, prof.activeClass)
	return D2Formulas.computeDerivedStats(
		prof.activeClass,
		prof.level,
		build.statAlloc,
		build.skills,
		prof.equipped,
		prof.altarHp,
		prof.altarAtk,
		prof.altarCrit,
		prof.storyRelics,
		prof.rebirthCount
	)
end

local function packHotbarVec(build: ProfileStore.ClassBuild, slotIdx: number, allSkills: number): Vector3
	local sid = build.hotbar[slotIdx] or ""
	local hardRank = if sid ~= "" then math.max(0, math.floor(build.skills[sid] or 0)) else 0
	local sk = if sid ~= "" then SkillsData.SKILLS[sid] else nil
	if sk and hardRank > 0 and SkillsData.isEquippable(sk) then
		local effRank = hardRank + allSkills
		local synPct = math.floor(SkillsData.getSynergyMult(sid, build.skills) * 100 + 0.5)
		return Vector3.new(sk.numId, effRank, synPct)
	end
	return Vector3.zero
end

function LootService.syncPlayer(player: Player, resetVitals: boolean?)
	local prof = ProfileStore.get(player)
	local build = ProfileStore.ensureBuild(prof, prof.activeClass)
	if not build.presetId or build.hotbar[2] == "" then
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
	end
	local stats = LootService.computeStats(prof)

	local ch = player.Character
	local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		local oldV = root:GetAttribute("V") :: Vector3?
		local oldV2 = root:GetAttribute("V2") :: Vector3?
		local oldSlot = if oldV2 then math.floor(oldV2.Z + 0.5) else 0
		local slot = if WorldConfig.isOpenSlot(oldSlot) then WorldConfig.openSlotForRebirth(prof.rebirthCount) else oldSlot
		local curHp = if resetVitals or not oldV then stats.maxHp else math.min(stats.maxHp, oldV.X)
		local curMp = if resetVitals or not oldV then stats.maxMp else math.min(stats.maxMp, oldV.Z)

		root:SetAttribute("Cls", prof.activeClass)
		root:SetAttribute("V", Vector3.new(curHp, stats.maxHp, curMp))
		root:SetAttribute("V2", Vector3.new(stats.maxMp, prof.level, slot))
		root:SetAttribute("St", Vector3.new(stats.atk, stats.def, stats.crit))
		root:SetAttribute("D2C", Vector3.new(stats.attackRating, stats.blockChance, stats.spellPowerPct))
		root:SetAttribute("D2S", Vector3.new(stats.fcrMult, stats.iasMult, stats.frwMult))
		root:SetAttribute("D2L", Vector3.new(stats.lifeLeech, stats.manaLeech, stats.crushingBlow))
		root:SetAttribute("R1", Vector3.new(stats.fireRes, stats.coldRes, stats.lightRes))
		root:SetAttribute("R2", Vector3.new(stats.poisonRes, stats.physDr, stats.allSkills))
		root:SetAttribute("HB1", packHotbarVec(build, 1, stats.allSkills))
		root:SetAttribute("HB2", packHotbarVec(build, 2, stats.allSkills))
		root:SetAttribute("HB3", packHotbarVec(build, 3, stats.allSkills))
		root:SetAttribute("HB4", packHotbarVec(build, 4, stats.allSkills))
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
			classPicked = prof.classPicked == true,
			tutorialStep = prof.tutorialStep or 0,
			tutorialHits = prof.tutorialHits or 0,
			storyEp = prof.storyEp or 1,
			storyCompleted = prof.storyCompleted or {},
			storyRelics = prof.storyRelics or {},
			rebirthCount = prof.rebirthCount or 0,
			coopPartyCount = math.max(1, MultiplayerService.getPartyCount(prof.rebirthCount or 0)),
			isStudio = RunService:IsStudio(),
			dataStoreOnline = ProfileStore.isDataStoreOnline(),
			build = build,
			equipped = prof.equipped,
			inventory = prof.inventory,
			stats = stats,
		})
	end
end

-- Forward declaration for automatic preset skill allocation
local applyPresetToBuild: (prof: ProfileStore.Profile, classId: string, presetId: string?) -> ()

function LootService.grantXpAndGold(player: Player, xpGain: number, goldGain: number)
	local prof = ProfileStore.get(player)
	local rbMult = 1 + (prof.rebirthCount or 0) * 0.20
	prof.xp += math.floor(xpGain * rbMult + 0.5)
	prof.gold += math.floor(goldGain * rbMult + 0.5)
	local leveled = false
	while prof.xp >= xpForNextLevel(prof.level) do
		prof.xp -= xpForNextLevel(prof.level)
		prof.level += 1
		leveled = true
	end
	if leveled then
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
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
			prof.gold += item.sellGold
			ProfileStore.markDirty(who)
			LootService.syncPlayer(who, false)
		end
		container:Destroy()
	end

	prompt.Triggered:Connect(pickup)
	container.Parent = folder
	task.delay(45, function()
		if container.Parent then container:Destroy() end
	end)
end

-- Recursively invest prerequisites up to Rank 1 for preset application
local function investWithPrereqs(build: ProfileStore.ClassBuild, skillId: string, level: number, ptsLeft: number): number
	local sk = SkillsData.SKILLS[skillId]
	if not sk or level < sk.reqLevel or ptsLeft <= 0 then return ptsLeft end
	for _, req in sk.prereqs do
		if (build.skills[req] or 0) < 1 then
			ptsLeft = investWithPrereqs(build, req, level, ptsLeft)
			if (build.skills[req] or 0) < 1 then return ptsLeft end
		end
	end
	if ptsLeft > 0 and (build.skills[skillId] or 0) < sk.maxRank then
		build.skills[skillId] = (build.skills[skillId] or 0) + 1
		ptsLeft -= 1
	end
	return ptsLeft
end

-- Automatically allocates skills & fills all 4 hotbar slots [Q/E/R/F] from a chosen Build Preset
applyPresetToBuild = function(prof: ProfileStore.Profile, classId: string, presetId: string?)
	local cls = SkillsData.CLASSES[classId]
	if not cls then return end
	local chosen: SkillsData.PresetDef? = nil
	if presetId and presetId ~= "" then
		for _, pr in cls.presets do
			if pr.id == presetId then chosen = pr; break end
		end
	end
	if not chosen then
		chosen = cls.presets[1]
	end
	if not chosen then return end

	local build = ProfileStore.ensureBuild(prof, classId)
	build.skills = {}
	build.presetId = chosen.id

	-- 1) Immediately unlock the preset's 4 signature skills at Lv.1 and assign them to Q/E/R/F hotbar
	build.hotbar = { "", "", "", "" }
	local used: { [string]: boolean } = {}
	local hIdx = 1
	for _, sid in chosen.skillBar do
		local sk = SkillsData.SKILLS[sid]
		if hIdx <= 4 and sk and SkillsData.isEquippable(sk) and not used[sid] then
			build.skills[sid] = 1
			build.hotbar[hIdx] = sid
			used[sid] = true
			hIdx += 1
		end
	end
	-- Fill any remaining empty slot with class starter / active skills so all 4 buttons are always ready
	if hIdx <= 4 then
		for _, tree in cls.trees do
			for _, sid in tree.skillIds do
				local sk = SkillsData.SKILLS[sid]
				if hIdx <= 4 and sk and SkillsData.isEquippable(sk) and not used[sid] then
					build.skills[sid] = 1
					build.hotbar[hIdx] = sid
					used[sid] = true
					hIdx += 1
				end
			end
		end
	end

	-- 2) Invest remaining level-earned skill points automatically following the preset's priority plan
	local ptsLeft = math.max(0, D2Formulas.getTotalSkillPoints(prof.level))
	for _, step in chosen.plan do
		if ptsLeft <= 0 then break end
		local sk = SkillsData.SKILLS[step.id]
		if not sk then continue end
		local target = math.min(sk.maxRank, step.rank)
		while ptsLeft > 0 and (build.skills[step.id] or 0) < target do
			build.skills[step.id] = (build.skills[step.id] or 0) + 1
			ptsLeft -= 1
		end
	end
	-- Pour any leftover points into the preset's main signature skill (slot 1)
	if ptsLeft > 0 and build.hotbar[1] ~= "" then
		local mainSk = SkillsData.SKILLS[build.hotbar[1]]
		if mainSk then
			build.skills[mainSk.id] = math.min(mainSk.maxRank, (build.skills[mainSk.id] or 1) + ptsLeft)
		end
	end
end

function LootService.handleAction(player: Player, req: any)
	if type(req) ~= "table" then return end
	local prof = ProfileStore.get(player)
	local act = req.action

	if act == "switch_class" then
		local cid = tostring(req.classId)
		if SkillsData.CLASSES[cid] then
			prof.activeClass = cid
			local build = ProfileStore.ensureBuild(prof, cid)
			if not build.presetId or build.hotbar[2] == "" then
				applyPresetToBuild(prof, cid, build.presetId)
			end
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, true)
		end
	elseif act == "alloc_stat" then
		local statKey = tostring(req.stat)
		if statKey ~= "str" and statKey ~= "dex" and statKey ~= "vit" and statKey ~= "ene" then return end
		local amt = math.clamp(math.floor(tonumber(req.amount) or 1), 1, 25)
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		local add = math.min(amt, stats.statPointsLeft)
		if add > 0 then
			local allocAny: any = build.statAlloc
			allocAny[statKey] = (allocAny[statKey] or 0) + add
			ProfileStore.markDirty(player)
			LootService.syncPlayer(player, false)
		end
	elseif act == "auto_alloc_stats" then
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		local rem = stats.statPointsLeft
		if rem <= 0 then return end
		local wStr, wDex, wVit, wEne = D2Formulas.getAutoStatWeights(prof.activeClass, build.skills)
		local aStr = math.floor(rem * wStr)
		local aDex = math.floor(rem * wDex)
		local aEne = math.floor(rem * wEne)
		local aVit = rem - aStr - aDex - aEne
		build.statAlloc.str += aStr
		build.statAlloc.dex += aDex
		build.statAlloc.vit += aVit
		build.statAlloc.ene += aEne
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
	elseif act == "invest_skill" then
		local sid = tostring(req.skillId)
		local sk = SkillsData.SKILLS[sid]
		if not sk or sk.classId ~= prof.activeClass then return end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		local stats = LootService.computeStats(prof)
		if stats.skillPointsLeft <= 0 then return end
		if not SkillsData.canInvest(sid, prof.level, build.skills) then return end
		build.skills[sid] = (build.skills[sid] or 0) + 1
		-- Auto-fill first empty hotbar slot when learning a new equippable skill!
		if build.skills[sid] == 1 and SkillsData.isEquippable(sk) then
			local already = false
			for i = 1, 4 do if build.hotbar[i] == sid then already = true; break end end
			if not already then
				for i = 1, 4 do
					if build.hotbar[i] == "" then
						build.hotbar[i] = sid
						break
					end
				end
			end
		end
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
	elseif act == "equip_hotbar" then
		local slotIdx = math.floor(tonumber(req.slot) or 0)
		local sid = tostring(req.skillId or "")
		if slotIdx < 1 or slotIdx > 4 then return end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		if sid == "" then
			build.hotbar[slotIdx] = ""
		else
			local sk = SkillsData.SKILLS[sid]
			if not sk or sk.classId ~= prof.activeClass or not SkillsData.isEquippable(sk) then return end
			if (build.skills[sid] or 0) < 1 then return end
			-- Avoid duplicates by swapping if skill is already in another slot
			for i = 1, 4 do
				if i ~= slotIdx and build.hotbar[i] == sid then
					build.hotbar[i] = build.hotbar[slotIdx]
				end
			end
			build.hotbar[slotIdx] = sid
		end
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, false)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "hotbar_ok" })
		end
	elseif act == "apply_preset" then
		local presetId = tostring(req.presetId)
		local cls = SkillsData.CLASSES[prof.activeClass]
		if not cls then return end
		applyPresetToBuild(prof, prof.activeClass, presetId)
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "preset_ok" })
		end
	elseif act == "reset_build" then
		local cost = if prof.level <= 10 then 0 else 100
		if prof.gold < cost then
			if toastRemote then toastRemote:FireClient(player, { kind = "no_gold" }) end
			return
		end
		prof.gold -= cost
		prof.builds[prof.activeClass] = ProfileStore.makeDefaultBuild(prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, nil)
		ProfileStore.markDirty(player)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "reset_ok" })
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
	elseif act == "studio_boost_lv" and RunService:IsStudio() then
		prof.level = math.min(30, (prof.level or 1) + 5)
		prof.gold = (prof.gold or 0) + 500
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, true)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "levelup", level = prof.level })
		end
	elseif act == "studio_next_ep" and RunService:IsStudio() then
		prof.classPicked = true
		prof.tutorialStep = 3
		if (prof.storyEp or 1) <= 40 then
			prof.storyCompleted[prof.storyEp] = true
			prof.storyEp = math.min(41, (prof.storyEp or 1) + 1)
		else
			prof.storyEp = 1
		end
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, false)
	elseif act == "studio_jump_act" and RunService:IsStudio() then
		prof.classPicked = true
		prof.tutorialStep = 3
		local cur = prof.storyEp or 1
		if cur < 11 then
			for i = 1, 10 do prof.storyCompleted[i] = true end
			prof.storyEp = 11
			prof.level = math.max(prof.level, 10)
		elseif cur < 21 then
			for i = 1, 20 do prof.storyCompleted[i] = true end
			prof.storyEp = 21
			prof.level = math.max(prof.level, 20)
		elseif cur < 31 then
			for i = 1, 30 do prof.storyCompleted[i] = true end
			prof.storyEp = 31
			prof.level = math.max(prof.level, 30)
		else
			for i = 1, 40 do prof.storyCompleted[i] = true end
			prof.storyEp = 41
			prof.level = math.max(prof.level, 40)
			local storyEv = ReplicatedStorage:FindFirstChild("Remotes") and ReplicatedStorage.Remotes:FindFirstChild("StoryEvent") :: RemoteEvent?
			if storyEv then
				storyEv:FireClient(player, { kind = "ending_credits" })
			end
		end
		local build = ProfileStore.ensureBuild(prof, prof.activeClass)
		applyPresetToBuild(prof, prof.activeClass, build.presetId)
		ProfileStore.markDirty(player)
		task.spawn(ProfileStore.save, player, false)
		LootService.syncPlayer(player, true)
	elseif act == "studio_force_save" and RunService:IsStudio() then
		ProfileStore.markDirty(player)
		ProfileStore.save(player, false)
		LootService.syncPlayer(player, false)
		if toastRemote then
			toastRemote:FireClient(player, { kind = "saved_ok", online = ProfileStore.isDataStoreOnline() })
		end
	elseif act == "studio_sim_party" and RunService:IsStudio() then
		MultiplayerService.cycleStudioExtraParty(player)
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

	local bus = ReplicatedStorage:WaitForChild("ServerBus")
	local killBus = bus:WaitForChild("EnemyKilled") :: BindableEvent
	killBus.Event:Connect(function(enemy: Model, eroot: BasePart)
		local slot = (eroot:GetAttribute("SessionSlot") :: number?) or WorldConfig.OPEN_SLOT_BASE
		local isOpen = WorldConfig.isOpenSlot(slot)
		local xp = (eroot:GetAttribute("RewardXp") :: number?) or 35
		local gold = (eroot:GetAttribute("RewardGold") :: number?) or 18
		local lv = (eroot:GetAttribute("EnemyLevel") :: number?) or 1
		local isBoss = eroot:GetAttribute("IsBoss") == true
		local partyMult = if isOpen then math.max(1, MultiplayerService.getPartyCount(WorldConfig.rebirthFromOpenSlot(slot))) else 1
		local coopXpBonus = 1 + math.min(0.50, (partyMult - 1) * 0.10)

		for _, p in Players:GetPlayers() do
			local proot = p.Character and p.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not proot then continue end
			local pv2 = (proot:GetAttribute("V2") :: Vector3?) or Vector3.zero
			local pslot = math.floor(pv2.Z + 0.5)
			local eligible = (not isOpen and pslot == slot) or (isOpen and pslot == slot and (proot.Position - eroot.Position).Magnitude <= 95)
			if eligible then
				LootService.grantXpAndGold(p, math.floor(xp * coopXpBonus + 0.5), gold)
				if isOpen then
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
