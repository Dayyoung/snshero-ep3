--!strict
-- StarterPlayerScripts/Client/SpriteView (ModuleScript)
-- Dual-path HD-2D Sprite Renderer:
--   * Probes Early Access AnimationPlayer once at startup (telemetry, matching Roblox 2.5D Demo)
--   * Renders every player & enemy using universal cross-platform BillboardGui flipbooks (<=1024px lossless PNGs)
--   * Supports seamless negative-X mirroring, ground contact shadow, hit flash, enemy HP bar, and Whirlwind/Crit VFX

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local I18n = require(Shared:WaitForChild("I18n"))

local SpriteView = {}

type SpriteRecord = {
	model: Model,
	root: BasePart,
	spriteKey: string,
	isEnemy: boolean,
	gui: BillboardGui,
	label: ImageLabel,
	fallbackFrame: Frame,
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
local currentLang: I18n.Lang = I18n.detectLocale(Players.LocalPlayer.LocaleId)

-- Probe AnimationPlayer Early Access capability (exact pattern from Roblox official 2.5d-demo)
local function probeAnimationPlayer(): boolean
	local ok, err = pcall(function()
		local probe = Instance.new("AnimationPlayer")
		probe:SetParameter("Clip", "")
		probe:Destroy()
	end)
	print("[SNSHero Phase0] AnimationPlayer Early Access probe:", ok, ok and "AVAILABLE" or tostring(err))
	return ok
end

local function hidePhysicsVisual(inst: Instance)
	if inst:IsA("BasePart") or inst:IsA("Decal") then
		(inst :: BasePart | Decal).Transparency = 1
		if inst:IsA("BasePart") then
			inst.CastShadow = false
		end
	end
end

local function makeShadowPart(width: number): Part
	local p = Instance.new("Part")
	p.Name = "HD2D_Shadow"
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Transparency = 1
	p.Size = Vector3.new(width, 0.06, width * 0.62)

	-- Zero-latency soft layered oval ground contact shadow (no CDN Decal lag)
	local sg = Instance.new("SurfaceGui")
	sg.Name = "ShadowSurface"
	sg.Face = Enum.NormalId.Top
	sg.AlwaysOnTop = false
	sg.LightInfluence = 0
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	sg.PixelsPerStud = 32
	sg.Parent = p

	local outer = Instance.new("Frame")
	outer.Name = "OuterShadow"
	outer.Size = UDim2.fromScale(1, 1)
	outer.BackgroundColor3 = Color3.fromRGB(8, 12, 18)
	outer.BackgroundTransparency = 0.62
	outer.BorderSizePixel = 0
	local c1 = Instance.new("UICorner")
	c1.CornerRadius = UDim.new(1, 0)
	c1.Parent = outer
	outer.Parent = sg

	local inner = Instance.new("Frame")
	inner.Name = "InnerShadow"
	inner.AnchorPoint = Vector2.new(0.5, 0.5)
	inner.Position = UDim2.fromScale(0.5, 0.5)
	inner.Size = UDim2.fromScale(0.68, 0.68)
	inner.BackgroundColor3 = Color3.fromRGB(4, 6, 12)
	inner.BackgroundTransparency = 0.45
	inner.BorderSizePixel = 0
	local c2 = Instance.new("UICorner")
	c2.CornerRadius = UDim.new(1, 0)
	c2.Parent = inner
	inner.Parent = outer

	p.Parent = workspace.CurrentCamera
	return p
end

local function makeWhirlFloorPart(): (Part, ImageLabel)
	local p = Instance.new("Part")
	p.Name = "HD2D_WhirlwindVFX"
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Transparency = 1
	p.Size = Vector3.new(14, 0.06, 14)

	local sg = Instance.new("SurfaceGui")
	sg.Face = Enum.NormalId.Top
	sg.LightInfluence = 0
	sg.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	sg.PixelsPerStud = 32
	sg.Parent = p

	local img = Instance.new("ImageLabel")
	img.Size = UDim2.fromScale(1, 1)
	img.AnchorPoint = Vector2.new(0.5, 0.5)
	img.Position = UDim2.fromScale(0.5, 0.5)
	img.BackgroundTransparency = 1
	img.Visible = false
	local uri = AssetIds.Images["vfx_bar_whirlwind"] or ""
	img.Image = uri
	img.Parent = sg

	p.Parent = workspace.CurrentCamera
	return p, img
end

function SpriteView.spawnHitVfx(worldPos: Vector3, isCrit: boolean)
	local uri = AssetIds.Images["vfx_hit_slash_crit"] or ""
	local anchor = Instance.new("Part")
	anchor.Name = "HD2D_HitVFX"
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.CanTouch = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new(0, 1.4, 0.8)
	anchor.Parent = workspace.CurrentCamera

	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor
	bb.AlwaysOnTop = true
	bb.LightInfluence = 0
	bb.Size = UDim2.fromScale(if isCrit then 5.2 else 3.6, if isCrit then 5.2 else 3.6)
	bb.Parent = anchor

	local img = Instance.new("ImageLabel")
	img.Size = UDim2.fromScale(1, 1)
	img.BackgroundTransparency = 1
	img.Image = uri
	img.ImageColor3 = if isCrit then Color3.fromRGB(255, 224, 96) else Color3.fromRGB(255, 255, 255)
	if uri == "" then
		img.BackgroundTransparency = 0.2
		img.BackgroundColor3 = if isCrit then Color3.fromRGB(255, 200, 64) else Color3.fromRGB(255, 110, 90)
	end
	img.Parent = bb

	task.delay(0.22, function()
		anchor:Destroy()
	end)
end

local function attach(model: Model, spriteKey: string, isEnemy: boolean)
	if records[model] then return end
	local spec = (AssetIds.Sprites :: any)[spriteKey]
	if not spec then return end

	local root = model:WaitForChild("HumanoidRootPart", 8) :: BasePart?
	if not root or records[model] then return end

	for _, d in model:GetDescendants() do
		hidePhysicsVisual(d)
	end
	local hidingConn = model.DescendantAdded:Connect(hidePhysicsVisual)

	local bb = Instance.new("BillboardGui")
	bb.Name = "HD2D_SpriteGui"
	bb.Adornee = root
	bb.AlwaysOnTop = false
	bb.LightInfluence = 0.22
	bb.Brightness = 1.08
	bb.MaxDistance = 180
	bb.Size = UDim2.fromScale(spec.studWidth, spec.studHeight)
	bb.StudsOffsetWorldSpace = Vector3.new(0, spec.yOffset or 0.4, 0)
	bb.Parent = root

	local img = Instance.new("ImageLabel")
	img.Name = "SpriteImage"
	img.Size = UDim2.fromScale(1, 1)
	img.BackgroundTransparency = 1
	img.ScaleType = Enum.ScaleType.Stretch
	img.ResampleMode = Enum.ResamplerMode.Default
	img.Parent = bb

	local fallback = Instance.new("Frame")
	fallback.Name = "FallbackPlaceholder"
	fallback.Size = UDim2.fromScale(0.65, 0.8)
	fallback.Position = UDim2.fromScale(0.175, 0.1)
	fallback.BackgroundColor3 = if isEnemy then Color3.fromRGB(84, 168, 224) else Color3.fromRGB(210, 72, 62)
	fallback.BorderSizePixel = 0
	fallback.Visible = false
	local fc = Instance.new("UICorner")
	fc.CornerRadius = UDim.new(0.16, 0)
	fc.Parent = fallback
	local ft = Instance.new("TextLabel")
	ft.Size = UDim2.fromScale(1, 1)
	ft.BackgroundTransparency = 1
	ft.TextColor3 = Color3.new(1, 1, 1)
	ft.TextScaled = true
	ft.Font = Enum.Font.GothamBold
	ft.Text = string.upper(spriteKey)
	ft.Parent = fallback
	fallback.Parent = bb

	local hpBg: Frame? = nil
	local hpFill: Frame? = nil
	local nameLabel: TextLabel? = nil
	if isEnemy then
		local barGui = Instance.new("BillboardGui")
		barGui.Name = "EnemyHpBar"
		barGui.Adornee = root
		barGui.AlwaysOnTop = true
		barGui.Size = UDim2.fromOffset(118, 30)
		barGui.StudsOffsetWorldSpace = Vector3.new(0, (spec.yOffset or 0.5) + spec.studHeight * 0.58, 0)
		barGui.Parent = root

		local nl = Instance.new("TextLabel")
		nl.Size = UDim2.new(1, 0, 0, 14)
		nl.BackgroundTransparency = 1
		nl.Font = Enum.Font.GothamBold
		nl.TextSize = 12
		nl.TextColor3 = Color3.fromRGB(240, 248, 255)
		nl.TextStrokeTransparency = 0.2
		nl.Text = I18n.t(currentLang, "mob_frostwolf")
		nl.Parent = barGui
		nameLabel = nl

		local bg = Instance.new("Frame")
		bg.Position = UDim2.fromOffset(4, 16)
		bg.Size = UDim2.new(1, -8, 0, 10)
		bg.BackgroundColor3 = Color3.fromRGB(22, 24, 30)
		bg.BorderSizePixel = 0
		local bc = Instance.new("UICorner")
		bc.CornerRadius = UDim.new(0, 4)
		bc.Parent = bg
		local stroke = Instance.new("UIStroke")
		stroke.Color = Color3.fromRGB(160, 210, 245)
		stroke.Thickness = 1
		stroke.Parent = bg
		bg.Parent = barGui
		hpBg = bg

		local fill = Instance.new("Frame")
		fill.Size = UDim2.fromScale(1, 1)
		fill.BackgroundColor3 = Color3.fromRGB(226, 62, 74)
		fill.BorderSizePixel = 0
		local fillC = Instance.new("UICorner")
		fillC.CornerRadius = UDim.new(0, 4)
		fillC.Parent = fill
		fill.Parent = bg
		hpFill = fill
	end

	local shadowPart = makeShadowPart(spec.shadowWidth)
	local whirlPart: Part? = nil
	local whirlLabel: ImageLabel? = nil
	if not isEnemy then
		whirlPart, whirlLabel = makeWhirlFloorPart()
	end

	records[model] = {
		model = model,
		root = root,
		spriteKey = spriteKey,
		isEnemy = isEnemy,
		gui = bb,
		label = img,
		fallbackFrame = fallback,
		hpBg = hpBg,
		hpFill = hpFill,
		nameLabel = nameLabel,
		shadowPart = shadowPart,
		whirlPart = whirlPart,
		whirlLabel = whirlLabel,
		hidingConn = hidingConn,
		animClock = 0,
		lastClip = "idle",
		lastHitSeq = (root:GetAttribute("HitSeq") :: number?) or 0,
		flashTimer = 0,
		hitstopTimer = 0,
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

function SpriteView.setLanguage(lang: I18n.Lang)
	currentLang = lang
	for _, rec in records do
		if rec.nameLabel then
			rec.nameLabel.Text = I18n.t(lang, "mob_frostwolf")
		end
	end
end

function SpriteView.start()
	probeAnimationPlayer()

	-- Track players
	local function trackPlayer(player: Player)
		player.CharacterAdded:Connect(function(ch)
			task.spawn(attach, ch, "barbarian", false)
		end)
		if player.Character then
			task.spawn(attach, player.Character, "barbarian", false)
		end
	end
	Players.PlayerAdded:Connect(trackPlayer)
	for _, p in Players:GetPlayers() do
		trackPlayer(p)
	end

	-- Track enemies
	local function watchEnemies(folder: Instance)
		for _, enemy in folder:GetChildren() do
			if enemy:IsA("Model") then
				local key = (enemy:GetAttribute("SpriteCharacter") :: string?) or "frostwolf"
				task.spawn(attach, enemy, key, true)
			end
		end
		folder.ChildAdded:Connect(function(enemy)
			if enemy:IsA("Model") then
				local key = (enemy:GetAttribute("SpriteCharacter") :: string?) or "frostwolf"
				task.spawn(attach, enemy, key, true)
			end
		end)
	end
	local existingEnemies = workspace:FindFirstChild("Enemies")
	if existingEnemies then
		watchEnemies(existingEnemies)
	else
		workspace.ChildAdded:Connect(function(c)
			if c.Name == "Enemies" then
				watchEnemies(c)
			end
		end)
	end

	-- Per-frame flipbook stepping, mirroring, shadows, hit flash & whirlwind floor VFX
	local rayParams = RaycastParams.new()
	rayParams.FilterType = Enum.RaycastFilterType.Include

	RunService.RenderStepped:Connect(function(dt: number)
		local now = time()
		local envFolder = workspace:FindFirstChild("Phase0Environment")
		if envFolder then
			rayParams.FilterDescendantsInstances = { envFolder }
		else
			local bp = workspace:FindFirstChild("Baseplate")
			rayParams.FilterDescendantsInstances = if bp then { bp } else {}
		end

		for _, rec in records do
			local root = rec.root
			if not root.Parent then continue end

			local animState = (root:GetAttribute("AnimState") :: string?) or "idle"
			local facingX = (root:GetAttribute("FacingX") :: number?) or 1
			local isDead = animState == "dead"

			-- Hide sprite cleanly while dead/respawning
			rec.gui.Enabled = not isDead
			rec.shadowPart.Transparency = 1
			local shadowSg = rec.shadowPart:FindFirstChild("ShadowSurface") :: SurfaceGui?
			if shadowSg then
				shadowSg.Enabled = not isDead
			end

			if rec.hpBg and rec.hpFill then
				local hp = (root:GetAttribute("Hp") :: number?) or 140
				local maxHp = math.max(1, (root:GetAttribute("MaxHp") :: number?) or 140)
				rec.hpBg.Visible = not isDead
				if rec.nameLabel then rec.nameLabel.Visible = not isDead end
				rec.hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
			end

			if isDead then
				continue
			end

			-- Detect hit flash / hitstop
			local hitSeq = (root:GetAttribute("HitSeq") :: number?) or 0
			if hitSeq > rec.lastHitSeq then
				rec.lastHitSeq = hitSeq
				rec.flashTimer = 0.14
				rec.hitstopTimer = 0.045
			end
			if rec.flashTimer > 0 then
				rec.flashTimer = math.max(0, rec.flashTimer - dt)
			end
			if rec.hitstopTimer > 0 then
				rec.hitstopTimer = math.max(0, rec.hitstopTimer - dt)
			end

			local clipName = if animState == "atk" then "atk" elseif animState == "walk" then "walk" else "idle"
			if clipName ~= rec.lastClip then
				rec.lastClip = clipName
				rec.animClock = 0
			elseif rec.hitstopTimer <= 0 then
				rec.animClock += dt
			end

			local spec = (AssetIds.Sprites :: any)[rec.spriteKey]
			local clip = spec.clips[clipName] or spec.clips.idle
			local uri = AssetIds.Images[clip.imageKey] or ""

			if uri ~= "" then
				rec.fallbackFrame.Visible = false
				rec.label.Visible = true
				if rec.label.Image ~= uri then
					rec.label.Image = uri
				end
				local frameIdx = math.floor(rec.animClock * clip.fps) % clip.frames
				local col = frameIdx % clip.cols
				local row = math.floor(frameIdx / clip.cols)
				if facingX < 0 then
					-- Negative ImageRectSize.X flips sprite cleanly without duplicate mirrored textures
					rec.label.ImageRectOffset = Vector2.new((col + 1) * clip.cellW, row * clip.cellH)
					rec.label.ImageRectSize = Vector2.new(-clip.cellW, clip.cellH)
				else
					rec.label.ImageRectOffset = Vector2.new(col * clip.cellW, row * clip.cellH)
					rec.label.ImageRectSize = Vector2.new(clip.cellW, clip.cellH)
				end
				if rec.flashTimer > 0 then
					rec.label.ImageColor3 = Color3.fromRGB(255, 165, 155)
				else
					rec.label.ImageColor3 = Color3.new(1, 1, 1)
				end
			else
				rec.label.Visible = false
				rec.fallbackFrame.Visible = true
			end

			-- Ground contact shadow raycast
			local footY = root.Position.Y - (root.Size.Y * 0.5)
			local rayRes = workspace:Raycast(root.Position + Vector3.new(0, 1, 0), Vector3.new(0, -14, 0), rayParams)
			local groundY = if rayRes then rayRes.Position.Y + 0.05 else math.max(0.05, footY)
			rec.shadowPart.CFrame = CFrame.new(root.Position.X, groundY, root.Position.Z)

			-- Barbarian Whirlwind floor VFX
			if rec.whirlPart and rec.whirlLabel then
				local whirlEndsAt = (root:GetAttribute("WhirlEndsAt") :: number?) or 0
				local active = now < whirlEndsAt
				rec.whirlLabel.Visible = active
				if active then
					rec.whirlPart.CFrame = CFrame.new(root.Position.X, groundY + 0.08, root.Position.Z)
					rec.whirlLabel.Rotation = (now * 540) % 360
				end
			end
		end
	end)
end

return SpriteView
