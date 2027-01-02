--!strict
-- StarterPlayerScripts/SpriteView (ModuleScript)
-- Full v1.0 HD-2D Renderer:
--   * Dynamic 3-Class Swapping (Barbarian / Sorceress / Amazon) + 7 Enemies/Bosses + 5 Elwin NPCs
--   * Predicted 2D Projectiles (Fireball, Arrows, Lightning, Lucian Venom Bolts)
--   * Floor Telegraphs for Chancellor Lucian (Poison Nova ring, Crimson Execution Beam) & Artus Frost Slam
--   * Skill VFX (Whirlwind, Frost Nova, Meteor, Lightning Fury, Battle Orders, Level Up Pillar)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local I18n = require(Shared:WaitForChild("I18n"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))
local StoryData = require(Shared:WaitForChild("StoryData"))

local SpriteView = {}

type SpriteRecord = {
	model: Model,
	root: BasePart,
	spriteKey: string,
	kind: "player" | "enemy" | "npc",
	i18nKey: string?,
	gui: BillboardGui,
	label: ImageLabel,
	hpBg: Frame?,
	hpFill: Frame?,
	nameLabel: TextLabel?,
	shadowPart: Part,
	whirlPart: Part?,
	whirlLabel: ImageLabel?,
	hidingConn: RBXScriptConnection,
	animClock: number,
	lastClip: string,
	lastHitSeq: number,
	flashTimer: number,
	hitstopTimer: number,
}

local records: { [Model]: SpriteRecord } = {}
local projVisuals: { [BasePart]: BillboardGui } = {}
local currentLang: I18n.Lang = I18n.detectLocale(Players.LocalPlayer.LocaleId)

local function hidePhysicsVisual(inst: Instance)
	if inst:IsA("BasePart") or inst:IsA("Decal") then
		(inst :: BasePart | Decal).Transparency = 1
		if inst:IsA("BasePart") then inst.CastShadow = false end
	end
end

local function makeShadowPart(width: number): Part
	local p = Instance.new("Part")
	p.Name = "HD2D_Shadow"
	p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
	p.Transparency = 1
	p.Size = Vector3.new(width, 0.06, width * 0.62)

	local sg = Instance.new("SurfaceGui")
	sg.Name = "ShadowSurface"; sg.Face = Enum.NormalId.Top; sg.LightInfluence = 0
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; sg.PixelsPerStud = 32
	sg.Parent = p

	local outer = Instance.new("Frame")
	outer.Size = UDim2.fromScale(1, 1); outer.BackgroundColor3 = Color3.fromRGB(8, 12, 18); outer.BackgroundTransparency = 0.60; outer.BorderSizePixel = 0
	local c1 = Instance.new("UICorner"); c1.CornerRadius = UDim.new(1, 0); c1.Parent = outer
	outer.Parent = sg

	local inner = Instance.new("Frame")
	inner.AnchorPoint = Vector2.new(0.5, 0.5); inner.Position = UDim2.fromScale(0.5, 0.5)
	inner.Size = UDim2.fromScale(0.68, 0.68); inner.BackgroundColor3 = Color3.fromRGB(4, 6, 12); inner.BackgroundTransparency = 0.42; inner.BorderSizePixel = 0
	local c2 = Instance.new("UICorner"); c2.CornerRadius = UDim.new(1, 0); c2.Parent = inner
	inner.Parent = outer

	p.Parent = workspace.CurrentCamera
	return p
end

local function makeWhirlFloorPart(): (Part, ImageLabel)
	local p = Instance.new("Part")
	p.Name = "HD2D_WhirlVFX"
	p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
	p.Transparency = 1
	p.Size = Vector3.new(15, 0.06, 15)
	local sg = Instance.new("SurfaceGui")
	sg.Face = Enum.NormalId.Top; sg.LightInfluence = 0
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; sg.PixelsPerStud = 32
	sg.Parent = p
	local img = Instance.new("ImageLabel")
	img.Size = UDim2.fromScale(1, 1); img.AnchorPoint = Vector2.new(0.5, 0.5); img.Position = UDim2.fromScale(0.5, 0.5)
	img.BackgroundTransparency = 1; img.Visible = false
	img.Image = AssetIds.Images["vfx_bar_whirlwind"] or ""
	img.Parent = sg
	p.Parent = workspace.CurrentCamera
	return p, img
end

-- Spawn one-shot floor or billboard VFX
function SpriteView.spawnBillboardVfx(worldPos: Vector3, imageKey: string, sizeStuds: number, dur: number, tint: Color3?)
	local uri = AssetIds.Images[imageKey] or ""
	local anchor = Instance.new("Part")
	anchor.Anchored = true; anchor.CanCollide = false; anchor.CanQuery = false; anchor.CanTouch = false
	anchor.Transparency = 1; anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new(0, 1.8, 0.6)
	anchor.Parent = workspace.CurrentCamera

	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor; bb.AlwaysOnTop = true; bb.LightInfluence = 0
	bb.Size = UDim2.fromScale(sizeStuds, sizeStuds)
	bb.Parent = anchor

	local img = Instance.new("ImageLabel")
	img.Size = UDim2.fromScale(1, 1); img.BackgroundTransparency = 1
	img.Image = uri
	img.ImageColor3 = tint or Color3.new(1, 1, 1)
	img.Parent = bb

	task.delay(dur * 0.55, function()
		if img.Parent then TweenService:Create(img, TweenInfo.new(dur * 0.45), { ImageTransparency = 1 }):Play() end
	end)
	task.delay(dur, function() anchor:Destroy() end)
end

function SpriteView.spawnFloorRingVfx(x: number, z: number, diameter: number, imageKey: string, tint: Color3, dur: number)
	local p = Instance.new("Part")
	p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
	p.Transparency = 1; p.Size = Vector3.new(diameter, 0.08, diameter)
	p.CFrame = CFrame.new(x, 0.22, z)
	p.Parent = workspace.CurrentCamera

	local sg = Instance.new("SurfaceGui")
	sg.Face = Enum.NormalId.Top; sg.LightInfluence = 0
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud; sg.PixelsPerStud = 24
	sg.Parent = p

	local uri = AssetIds.Images[imageKey] or ""
	if uri ~= "" then
		local img = Instance.new("ImageLabel")
		img.Size = UDim2.fromScale(1, 1); img.BackgroundTransparency = 1; img.Image = uri; img.ImageColor3 = tint
		img.Parent = sg
	else
		local f = Instance.new("Frame")
		f.Size = UDim2.fromScale(1, 1); f.BackgroundColor3 = tint; f.BackgroundTransparency = 0.55; f.BorderSizePixel = 0
		local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(1, 0); c.Parent = f
		f.Parent = sg
	end
	task.delay(dur, function() p:Destroy() end)
end

function SpriteView.spawnBeamTelegraph(x: number, z: number, angle: number, len: number, dur: number)
	local p = Instance.new("Part")
	p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
	p.Material = Enum.Material.Neon
	p.Color = Color3.fromRGB(244, 63, 94)
	p.Transparency = 0.52
	p.Size = Vector3.new(len, 0.14, 6.2)
	local cx = x + math.cos(angle) * (len * 0.5)
	local cz = z + math.sin(angle) * (len * 0.5)
	p.CFrame = CFrame.new(cx, 0.25, cz) * CFrame.Angles(0, -angle, 0)
	p.Parent = workspace.CurrentCamera
	task.delay(dur - 0.12, function()
		if p.Parent then
			p.Transparency = 0.12
			p.Color = Color3.fromRGB(255, 190, 120)
		end
	end)
	task.delay(dur + 0.22, function() p:Destroy() end)
end

local ELEM_TINT: { [string]: Color3 } = {
	fire = Color3.fromRGB(255, 165, 92),
	cold = Color3.fromRGB(152, 224, 255),
	lightning = Color3.fromRGB(204, 232, 255),
	poison = Color3.fromRGB(82, 238, 138),
	magic = Color3.fromRGB(214, 174, 255),
	physical = Color3.fromRGB(255, 224, 132),
}

function SpriteView.handleCombatEvent(payload: any)
	if type(payload) ~= "table" then return end
	if payload.kind == "hit" and typeof(payload.pos) == "Vector3" then
		if (payload.dmg or 0) <= 0 then return end
		local isCrit = payload.crit == true
		SpriteView.spawnBillboardVfx(payload.pos, "vfx_hit_slash_crit", if isCrit then 5.2 else 3.6, 0.24, if isCrit then Color3.fromRGB(255, 224, 96) else Color3.new(1, 1, 1))
	elseif payload.kind == "skill_vfx" and typeof(payload.pos) == "Vector3" then
		local sid = tostring(payload.skillId)
		local tpos = if typeof(payload.targetPos) == "Vector3" then payload.targetPos else payload.pos
		local sk = SkillsData.SKILLS[sid]
		local tint = if sk then (ELEM_TINT[sk.element] or Color3.new(1, 1, 1)) else Color3.new(1, 1, 1)
		local vfxKey = if sk and sk.vfxKey ~= "" then sk.vfxKey else "vfx_hit_slash_crit"
		local beh = if sk then sk.behavior else ""

		if beh == "buff_aura" then
			SpriteView.spawnFloorRingVfx(payload.pos.X, payload.pos.Z, 22, "vfx_bar_battle_orders", tint, 0.72)
		elseif beh == "nova_aoe" then
			SpriteView.spawnFloorRingVfx(payload.pos.X, payload.pos.Z, 26, vfxKey, tint, 0.56)
		elseif beh == "teleport" then
			SpriteView.spawnBillboardVfx(payload.pos, "vfx_portal_blue", 7.2, 0.42, tint)
		elseif beh == "target_aoe" then
			SpriteView.spawnFloorRingVfx(tpos.X, tpos.Z, 22, vfxKey, tint, 0.72)
			SpriteView.spawnBillboardVfx(tpos, vfxKey, 10.5, 0.60, tint)
		elseif beh == "chain_lightning" then
			SpriteView.spawnBillboardVfx(tpos, "vfx_ama_lightning_fury", 11.0, 0.48, tint)
		elseif beh == "summon_burst" then
			SpriteView.spawnFloorRingVfx(tpos.X, tpos.Z, 20, vfxKey, tint, 0.62)
			SpriteView.spawnBillboardVfx(tpos, vfxKey, 8.5, 0.52, tint)
		elseif beh == "leap_slam" then
			SpriteView.spawnFloorRingVfx(tpos.X, tpos.Z, 18, "vfx_hit_slash_crit", tint, 0.42)
		end
	elseif payload.kind == "telegraph" then
		local pat = tostring(payload.pat)
		local x = tonumber(payload.x) or 0
		local z = tonumber(payload.z) or 0
		local dur = tonumber(payload.dur) or 1.15
		if pat == "poison_nova" then
			local r = tonumber(payload.radius) or 19
			SpriteView.spawnFloorRingVfx(x, z, r * 2, "vfx_boss_poison_ring", Color3.fromRGB(52, 240, 148), dur)
		elseif pat == "frost_slam" then
			local r = tonumber(payload.radius) or 14
			SpriteView.spawnFloorRingVfx(x, z, r * 2, "vfx_sor_frost_nova", Color3.fromRGB(108, 212, 255), dur)
		elseif pat == "crimson_beam" then
			SpriteView.spawnBeamTelegraph(x, z, tonumber(payload.angle) or 0, tonumber(payload.len) or 34, dur)
		end
	end
end

local function resolveModelDisplayName(model: Model, i18nKey: string?, lang: I18n.Lang): string
	local ep = model:GetAttribute("StoryEp") :: number?
	if ep and ep > 0 then
		local spec = StoryData.getEpisode(ep)
		if spec then
			return string.format("[Act %d] %s", spec.act, if lang == "ko" then spec.bossNameKo else spec.bossNameEn)
		end
	end
	return if i18nKey then I18n.t(lang, i18nKey) else model.Name
end

local function attach(model: Model, spriteKey: string, kind: "player" | "enemy" | "npc")
	if records[model] then return end
	if model:GetAttribute("IsDummy") == true then return end
	local spec = (AssetIds.Sprites :: any)[spriteKey] or AssetIds.Sprites.barbarian
	local root = model:WaitForChild("HumanoidRootPart", 8) :: BasePart?
	if not root or records[model] then return end

	for _, d in model:GetDescendants() do hidePhysicsVisual(d) end
	local hidingConn = model.DescendantAdded:Connect(hidePhysicsVisual)

	local bb = Instance.new("BillboardGui")
	bb.Name = "HD2D_SpriteGui"; bb.Adornee = root; bb.AlwaysOnTop = false
	bb.LightInfluence = 0.22; bb.Brightness = 1.08; bb.MaxDistance = 210
	bb.Size = UDim2.fromScale(spec.studWidth, spec.studHeight)
	bb.StudsOffsetWorldSpace = Vector3.new(0, spec.yOffset or 0.4, 0)
	bb.Parent = root

	local img = Instance.new("ImageLabel")
	img.Name = "SpriteImage"; img.Size = UDim2.fromScale(1, 1)
	img.BackgroundTransparency = 1; img.ScaleType = Enum.ScaleType.Stretch
	img.Parent = bb

	local hpBg: Frame? = nil
	local hpFill: Frame? = nil
	local nameLabel: TextLabel? = nil
	local i18nKey = model:GetAttribute("I18nKey") :: string?

	if kind == "enemy" or kind == "npc" then
		local barGui = Instance.new("BillboardGui")
		barGui.Name = "OverheadPlate"; barGui.Adornee = root; barGui.AlwaysOnTop = false; barGui.LightInfluence = 0; barGui.MaxDistance = 180
		barGui.Size = if kind == "npc" then UDim2.fromScale(5.4, 0.85) else UDim2.fromScale(4.8, 1.15)
		barGui.StudsOffsetWorldSpace = Vector3.new(0, (spec.yOffset or 0.6) + spec.studHeight * 0.44, 0)
		barGui.Parent = root

		local nl = Instance.new("TextLabel")
		nl.Size = if kind == "npc" then UDim2.fromScale(1, 1) else UDim2.fromScale(1, 0.56)
		nl.BackgroundTransparency = if kind == "npc" then 0.25 else 1
		nl.BackgroundColor3 = Color3.fromRGB(16, 18, 26)
		nl.Font = Enum.Font.GothamBold; nl.TextScaled = true
		nl.TextColor3 = if kind == "npc" then Color3.fromRGB(250, 218, 120) else Color3.fromRGB(244, 248, 255)
		nl.TextStrokeTransparency = 0.2
		nl.Text = resolveModelDisplayName(model, i18nKey, currentLang)
		nl.Parent = barGui
		if kind == "npc" then
			local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0.25, 0); c.Parent = nl
		end
		nameLabel = nl
		if kind == "enemy" then
			local function refreshBossName()
				if nl.Parent then
					nl.Text = resolveModelDisplayName(model, i18nKey, currentLang)
				end
			end
			model:GetAttributeChangedSignal("StoryEp"):Connect(refreshBossName)
		end

		if kind == "enemy" then
			local bg = Instance.new("Frame")
			bg.Position = UDim2.fromScale(0.06, 0.62); bg.Size = UDim2.fromScale(0.88, 0.34)
			bg.BackgroundColor3 = Color3.fromRGB(22, 24, 30); bg.BorderSizePixel = 0
			local bc = Instance.new("UICorner"); bc.CornerRadius = UDim.new(0.4, 0); bc.Parent = bg
			local stroke = Instance.new("UIStroke"); stroke.Color = Color3.fromRGB(180, 195, 220); stroke.Thickness = 1; stroke.Parent = bg
			bg.Parent = barGui
			hpBg = bg

			local fill = Instance.new("Frame")
			fill.Size = UDim2.fromScale(1, 1); fill.BackgroundColor3 = Color3.fromRGB(226, 62, 74); fill.BorderSizePixel = 0
			local fc = Instance.new("UICorner"); fc.CornerRadius = UDim.new(0.4, 0); fc.Parent = fill
			fill.Parent = bg
			hpFill = fill
		end
	end

	local shadowPart = makeShadowPart(spec.shadowWidth)
	local whirlPart: Part? = nil
	local whirlLabel: ImageLabel? = nil
	if kind == "player" then whirlPart, whirlLabel = makeWhirlFloorPart() end

	records[model] = {
		model = model, root = root, spriteKey = spriteKey, kind = kind, i18nKey = i18nKey,
		gui = bb, label = img, hpBg = hpBg, hpFill = hpFill, nameLabel = nameLabel,
		shadowPart = shadowPart, whirlPart = whirlPart, whirlLabel = whirlLabel,
		hidingConn = hidingConn, animClock = 0, lastClip = "idle",
		lastHitSeq = (root:GetAttribute("HitSeq") :: number?) or 0, flashTimer = 0, hitstopTimer = 0,
	}

	model.AncestryChanged:Connect(function(_, parent)
		if parent == nil then
			local rec = records[model]
			if rec then
				rec.hidingConn:Disconnect()
				rec.shadowPart:Destroy()
				if rec.whirlPart then rec.whirlPart:Destroy() end
				records[model] = nil
			end
		end
	end)
end

local function attachProjectile(part: BasePart)
	if projVisuals[part] then return end
	local pkey = (part:GetAttribute("PK") :: string?) or "proj_fireball"
	local uri = AssetIds.Images[pkey] or ""
	local bb = Instance.new("BillboardGui")
	bb.Name = "ProjVisual"; bb.Adornee = part; bb.AlwaysOnTop = false; bb.LightInfluence = 0
	bb.Size = UDim2.fromScale(3.4, 3.4)
	bb.Parent = part

	local img = Instance.new("ImageLabel")
	img.Size = UDim2.fromScale(1, 1); img.BackgroundTransparency = 1; img.Image = uri
	if uri == "" then
		img.BackgroundTransparency = 0; img.BackgroundColor3 = Color3.fromRGB(255, 160, 50)
		local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(1, 0); c.Parent = img
	end
	img.Parent = bb
	projVisuals[part] = bb
	part.AncestryChanged:Connect(function(_, parent)
		if parent == nil then projVisuals[part] = nil end
	end)
end

function SpriteView.setLanguage(lang: I18n.Lang)
	currentLang = lang
	for _, rec in records do
		if rec.nameLabel then
			rec.nameLabel.Text = resolveModelDisplayName(rec.model, rec.i18nKey, lang)
		end
	end
end

function SpriteView.start()
	local function trackPlayer(player: Player)
		player.CharacterAdded:Connect(function(ch)
			local sk = (ch:GetAttribute("SpriteCharacter") :: string?) or "barbarian"
			task.spawn(attach, ch, sk, "player")
		end)
		if player.Character then
			local sk = (player.Character:GetAttribute("SpriteCharacter") :: string?) or "barbarian"
			task.spawn(attach, player.Character, sk, "player")
		end
	end
	Players.PlayerAdded:Connect(trackPlayer)
	for _, p in Players:GetPlayers() do trackPlayer(p) end

	local function watchModels(folderName: string, kind: "enemy" | "npc")
		local function hook(folder: Instance)
			for _, m in folder:GetChildren() do
				if m:IsA("Model") then
					task.spawn(attach, m, (m:GetAttribute("SpriteCharacter") :: string?) or "frostwolf", kind)
				end
			end
			folder.ChildAdded:Connect(function(m)
				if m:IsA("Model") then
					task.spawn(attach, m, (m:GetAttribute("SpriteCharacter") :: string?) or "frostwolf", kind)
				end
			end)
		end
		local f = workspace:FindFirstChild(folderName)
		if f then hook(f) else
			workspace.ChildAdded:Connect(function(c) if c.Name == folderName then hook(c) end end)
		end
	end

	watchModels("Enemies", "enemy")
	watchModels("NPCs", "npc")

	local function watchProjectiles(folder: Instance)
		for _, p in folder:GetChildren() do if p:IsA("BasePart") then attachProjectile(p) end end
		folder.ChildAdded:Connect(function(p) if p:IsA("BasePart") then attachProjectile(p) end end)
	end
	local pf = workspace:FindFirstChild("Projectiles")
	if pf then watchProjectiles(pf) else
		workspace.ChildAdded:Connect(function(c) if c.Name == "Projectiles" then watchProjectiles(c) end end)
	end

	RunService.RenderStepped:Connect(function(dt: number)
		local now = time()
		local lp = Players.LocalPlayer
		local lroot = lp and lp.Character and lp.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
		local lv2 = lroot and (lroot:GetAttribute("V2") :: Vector3?)
		local mySlot = if lv2 then math.floor(lv2.Z + 0.5) else 100

		for part, bb in projVisuals do
			if part.Parent then
				local pown = part:GetAttribute("Own") :: Vector2?
				local pslot = if pown then math.floor(pown.X + 0.5) else mySlot
				bb.Enabled = (part:GetAttribute("Removed") ~= true) and (pslot == mySlot)
			end
		end
		for _, rec in records do
			local root = rec.root
			if not root.Parent then continue end

			-- Hot-swap player sprite seamlessly on Gawain class switch!
			if rec.kind == "player" then
				local liveCls = (root:GetAttribute("Cls") :: string?) or rec.spriteKey
				if liveCls ~= rec.spriteKey and (AssetIds.Sprites :: any)[liveCls] then
					rec.spriteKey = liveCls
					rec.animClock = 0
				end
			end

			local animState = if rec.kind == "player"
				then ((root:GetAttribute("An") :: string?) or "idle")
				else ((root:GetAttribute("AnimState") :: string?) or "idle")
			local facingX = if rec.kind == "player"
				then (((root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)).X)
				else ((root:GetAttribute("FacingX") :: number?) or 1)
			local isDead = animState == "dead"

			-- Hide enemies belonging to OTHER rebirth tiers / arena instances!
			local hiddenByTier = false
			if rec.kind == "enemy" and root:GetAttribute("IsDummy") ~= true then
				local eslot = (root:GetAttribute("SessionSlot") :: number?) or 100
				if eslot ~= mySlot then
					hiddenByTier = true
				end
			end

			local showRec = (not isDead) and (not hiddenByTier)
			rec.gui.Enabled = showRec
			local shadowSg = rec.shadowPart:FindFirstChild("ShadowSurface") :: SurfaceGui?
			if shadowSg then shadowSg.Enabled = showRec end

			if rec.hpBg and rec.hpFill then
				local hp = (root:GetAttribute("Hp") :: number?) or 100
				local maxHp = math.max(1, (root:GetAttribute("MaxHp") :: number?) or 100)
				rec.hpBg.Visible = showRec
				if rec.nameLabel then rec.nameLabel.Visible = showRec end
				rec.hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
			end
			if not showRec then continue end

			local hitSeq = (root:GetAttribute("HitSeq") :: number?) or 0
			if hitSeq > rec.lastHitSeq then
				rec.lastHitSeq = hitSeq
				rec.flashTimer = 0.14
				rec.hitstopTimer = 0.04
			end
			if rec.flashTimer > 0 then rec.flashTimer = math.max(0, rec.flashTimer - dt) end
			if rec.hitstopTimer > 0 then rec.hitstopTimer = math.max(0, rec.hitstopTimer - dt) end

			local clipName = if animState == "atk" then "atk" elseif animState == "walk" then "walk" else "idle"
			if clipName ~= rec.lastClip then
				rec.lastClip = clipName
				rec.animClock = 0
			elseif rec.hitstopTimer <= 0 then
				rec.animClock += dt
			end

			local spec = (AssetIds.Sprites :: any)[rec.spriteKey] or AssetIds.Sprites.barbarian
			local clip = spec.clips[clipName] or spec.clips.idle
			local clipScale = (clip.scale :: number?) or 1
			local targetW = spec.studWidth * clipScale
			local targetH = spec.studHeight * clipScale
			local targetY = (spec.yOffset or 0.4) + ((clip.yOffsetDelta :: number?) or 0)
			if math.abs(rec.gui.Size.X.Scale - targetW) > 0.005 or math.abs(rec.gui.Size.Y.Scale - targetH) > 0.005 then
				rec.gui.Size = UDim2.fromScale(targetW, targetH)
			end
			if math.abs(rec.gui.StudsOffsetWorldSpace.Y - targetY) > 0.005 then
				rec.gui.StudsOffsetWorldSpace = Vector3.new(0, targetY, 0)
			end
			local uri = AssetIds.Images[clip.imageKey] or ""
			if uri ~= "" then
				if rec.label.Image ~= uri then rec.label.Image = uri end
				local frameIdx = math.floor(rec.animClock * clip.fps) % clip.frames
				local col = frameIdx % clip.cols
				local row = math.floor(frameIdx / clip.cols)
				if facingX < 0 then
					rec.label.ImageRectOffset = Vector2.new((col + 1) * clip.cellW, row * clip.cellH)
					rec.label.ImageRectSize = Vector2.new(-clip.cellW, clip.cellH)
				else
					rec.label.ImageRectOffset = Vector2.new(col * clip.cellW, row * clip.cellH)
					rec.label.ImageRectSize = Vector2.new(clip.cellW, clip.cellH)
				end
			end

			local slowed = now < ((root:GetAttribute("SlowUntil") :: number?) or 0)
			if rec.flashTimer > 0 then
				rec.label.ImageColor3 = Color3.fromRGB(255, 165, 155)
			elseif slowed then
				rec.label.ImageColor3 = Color3.fromRGB(142, 206, 255)
			else
				rec.label.ImageColor3 = Color3.new(1, 1, 1)
			end

			rec.shadowPart.CFrame = CFrame.new(root.Position.X, 0.14, root.Position.Z)

			if rec.whirlPart and rec.whirlLabel then
				local tm1 = (root:GetAttribute("TM1") :: Vector3?) or Vector3.zero
				local active = now < tm1.Z
				rec.whirlLabel.Visible = active
				if active then
					rec.whirlPart.CFrame = CFrame.new(root.Position.X, 0.24, root.Position.Z)
					rec.whirlLabel.Rotation = (now * 540) % 360
				end
			end
		end
	end)
end

return SpriteView
