--!strict
-- StarterPlayerScripts/Client/HudController (ModuleScript)
-- Cross-platform Mobile & PC HUD:
--   * DeviceSafeInsets + UserInputService.PreferredInput (NO TouchEnabled checks!)
--   * Links Mobile Touch UIButtons directly into Server Authority InputAction via InputBinding.UIButton
--   * EN default + KO toggle, HP/MP bars, cooldown overlays, kill counter, floating damage numbers

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local I18n = require(Shared:WaitForChild("I18n"))

local CameraRig = require(script.Parent:WaitForChild("CameraRig"))
local SpriteView = require(script.Parent:WaitForChild("SpriteView"))

local HudController = {}

local player = Players.LocalPlayer
local currentLang: I18n.Lang = I18n.detectLocale(player.LocaleId)

local function makeCorner(parent: Instance, radius: UDim)
	local c = Instance.new("UICorner")
	c.CornerRadius = radius
	c.Parent = parent
end

local function makeStroke(parent: Instance, color: Color3, thickness: number)
	local s = Instance.new("UIStroke")
	s.Color = color
	s.Thickness = thickness
	s.Parent = parent
end

local function spawnDamageNumber(worldPos: Vector3, dmg: number, isCrit: boolean)
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.CanTouch = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new((math.random() - 0.5) * 1.4, 3.0, 0)
	anchor.Parent = workspace.CurrentCamera

	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor
	bb.AlwaysOnTop = true
	bb.Size = UDim2.fromOffset(110, 38)
	bb.Parent = anchor

	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1)
	lbl.BackgroundTransparency = 1
	lbl.Font = Enum.Font.GothamBlack
	lbl.TextScaled = true
	lbl.TextColor3 = if isCrit then Color3.fromRGB(255, 220, 74) else Color3.fromRGB(255, 255, 255)
	lbl.TextStrokeTransparency = 0.1
	lbl.Text = if isCrit then (tostring(dmg) .. "!") else tostring(dmg)
	lbl.Parent = bb

	local tween = TweenService:Create(anchor, TweenInfo.new(0.65, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
		Position = anchor.Position + Vector3.new(0, 2.8, 0),
	})
	tween:Play()
	task.delay(0.42, function()
		if lbl.Parent then
			TweenService:Create(lbl, TweenInfo.new(0.25), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
		end
	end)
	task.delay(0.7, function()
		anchor:Destroy()
	end)
end

-- Link touch UIButtons into Server Authority GameplayContext's InputActions (separate InputBinding with NO KeyCode!)
local function linkTouchButton(actionName: string, uiButton: GuiButton)
	task.spawn(function()
		local ctx = player:WaitForChild("GameplayContext", 15)
		if not ctx then return end
		local action = ctx:WaitForChild(actionName, 10) :: InputAction?
		if not action then return end
		local existing = action:FindFirstChild("Touch_" .. actionName)
		if existing then existing:Destroy() end
		local binding = Instance.new("InputBinding")
		binding.Name = "Touch_" .. actionName
		binding.UIButton = uiButton
		binding.Parent = action
	end)
end

function HudController.start()
	local playerGui = player:WaitForChild("PlayerGui")
	local old = playerGui:FindFirstChild("SNSHeroHUD")
	if old then old:Destroy() end

	local sg = Instance.new("ScreenGui")
	sg.Name = "SNSHeroHUD"
	sg.ResetOnSpawn = false
	sg.ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets
	sg.ClipToDeviceSafeArea = true
	sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	sg.Parent = playerGui

	-- =======================================================
	-- Top-Left: Title Badge, Barbarian HP/MP Bars, Kill Count
	-- =======================================================
	local topLeft = Instance.new("Frame")
	topLeft.Name = "StatusPanel"
	topLeft.Position = UDim2.new(0, 12, 0, 10)
	topLeft.Size = UDim2.new(0, 236, 0, 92)
	topLeft.BackgroundColor3 = Color3.fromRGB(16, 18, 24)
	topLeft.BackgroundTransparency = 0.22
	topLeft.BorderSizePixel = 0
	makeCorner(topLeft, UDim.new(0, 10))
	makeStroke(topLeft, Color3.fromRGB(214, 174, 92), 1.5)
	topLeft.Parent = sg

	local titleLbl = Instance.new("TextLabel")
	titleLbl.Position = UDim2.fromOffset(10, 6)
	titleLbl.Size = UDim2.new(1, -20, 0, 18)
	titleLbl.BackgroundTransparency = 1
	titleLbl.Font = Enum.Font.GothamBold
	titleLbl.TextSize = 13
	titleLbl.TextXAlignment = Enum.TextXAlignment.Left
	titleLbl.TextColor3 = Color3.fromRGB(246, 212, 126)
	titleLbl.Parent = topLeft

	local classAndKills = Instance.new("TextLabel")
	classAndKills.Position = UDim2.fromOffset(10, 24)
	classAndKills.Size = UDim2.new(1, -20, 0, 16)
	classAndKills.BackgroundTransparency = 1
	classAndKills.Font = Enum.Font.GothamMedium
	classAndKills.TextSize = 12
	classAndKills.TextXAlignment = Enum.TextXAlignment.Left
	classAndKills.TextColor3 = Color3.fromRGB(220, 226, 238)
	classAndKills.Parent = topLeft

	-- HP Bar
	local hpBg = Instance.new("Frame")
	hpBg.Position = UDim2.fromOffset(10, 46)
	hpBg.Size = UDim2.new(1, -20, 0, 16)
	hpBg.BackgroundColor3 = Color3.fromRGB(36, 18, 20)
	hpBg.BorderSizePixel = 0
	makeCorner(hpBg, UDim.new(0, 5))
	hpBg.Parent = topLeft

	local hpFill = Instance.new("Frame")
	hpFill.Size = UDim2.fromScale(1, 1)
	hpFill.BackgroundColor3 = Color3.fromRGB(216, 48, 56)
	hpFill.BorderSizePixel = 0
	makeCorner(hpFill, UDim.new(0, 5))
	hpFill.Parent = hpBg

	local hpText = Instance.new("TextLabel")
	hpText.Size = UDim2.fromScale(1, 1)
	hpText.BackgroundTransparency = 1
	hpText.Font = Enum.Font.GothamBold
	hpText.TextSize = 11
	hpText.TextColor3 = Color3.new(1, 1, 1)
	hpText.Parent = hpBg

	-- MP Bar
	local mpBg = Instance.new("Frame")
	mpBg.Position = UDim2.fromOffset(10, 68)
	mpBg.Size = UDim2.new(1, -20, 0, 14)
	mpBg.BackgroundColor3 = Color3.fromRGB(16, 24, 44)
	mpBg.BorderSizePixel = 0
	makeCorner(mpBg, UDim.new(0, 5))
	mpBg.Parent = topLeft

	local mpFill = Instance.new("Frame")
	mpFill.Size = UDim2.fromScale(1, 1)
	mpFill.BackgroundColor3 = Color3.fromRGB(52, 128, 236)
	mpFill.BorderSizePixel = 0
	makeCorner(mpFill, UDim.new(0, 5))
	mpFill.Parent = mpBg

	local mpText = Instance.new("TextLabel")
	mpText.Size = UDim2.fromScale(1, 1)
	mpText.BackgroundTransparency = 1
	mpText.Font = Enum.Font.GothamBold
	mpText.TextSize = 10
	mpText.TextColor3 = Color3.new(1, 1, 1)
	mpText.Parent = mpBg

	-- =======================================================
	-- Top-Right: EN / 한국어 Language Toggle Pill (min 48x36)
	-- =======================================================
	local langBtn = Instance.new("TextButton")
	langBtn.Name = "LangToggleBtn"
	langBtn.AnchorPoint = Vector2.new(1, 0)
	langBtn.Position = UDim2.new(1, -12, 0, 10)
	langBtn.Size = UDim2.fromOffset(78, 36)
	langBtn.BackgroundColor3 = Color3.fromRGB(24, 28, 38)
	langBtn.BackgroundTransparency = 0.15
	langBtn.Font = Enum.Font.GothamBold
	langBtn.TextSize = 13
	langBtn.TextColor3 = Color3.fromRGB(246, 212, 126)
	langBtn.BorderSizePixel = 0
	makeCorner(langBtn, UDim.new(0, 8))
	makeStroke(langBtn, Color3.fromRGB(214, 174, 92), 1.5)
	langBtn.Parent = sg

	-- =======================================================
	-- Bottom-Center: Control Hint Bar
	-- =======================================================
	local hintPill = Instance.new("TextLabel")
	hintPill.Name = "ControlHint"
	hintPill.AnchorPoint = Vector2.new(0.5, 1)
	hintPill.Position = UDim2.new(0.5, 0, 1, -10)
	hintPill.Size = UDim2.new(0, 340, 0, 26)
	hintPill.BackgroundColor3 = Color3.fromRGB(14, 16, 22)
	hintPill.BackgroundTransparency = 0.35
	hintPill.Font = Enum.Font.GothamMedium
	hintPill.TextSize = 12
	hintPill.TextColor3 = Color3.fromRGB(235, 240, 248)
	hintPill.TextScaled = false
	hintPill.BorderSizePixel = 0
	makeCorner(hintPill, UDim.new(0, 8))
	hintPill.Parent = sg

	-- =======================================================
	-- Bottom-Right: Action Buttons (Touch Cluster + PC Clickable Hotbar)
	-- All buttons >= 54x54px for ergonomic mobile thumb tap!
	-- =======================================================
	local actionCluster = Instance.new("Frame")
	actionCluster.Name = "ActionCluster"
	actionCluster.AnchorPoint = Vector2.new(1, 1)
	actionCluster.Position = UDim2.new(1, -16, 1, -16)
	actionCluster.Size = UDim2.fromOffset(180, 134)
	actionCluster.BackgroundTransparency = 1
	actionCluster.Parent = sg

	local function makeActionBtn(name: string, pos: UDim2, sizePx: number, bg: Color3, border: Color3, keyHint: string)
		local btn = Instance.new("TextButton")
		btn.Name = name
		btn.AnchorPoint = Vector2.new(1, 1)
		btn.Position = pos
		btn.Size = UDim2.fromOffset(sizePx, sizePx)
		btn.BackgroundColor3 = bg
		btn.BackgroundTransparency = 0.12
		btn.Font = Enum.Font.GothamBlack
		btn.TextSize = 11
		btn.TextWrapped = false
		btn.TextScaled = true
		btn.TextColor3 = Color3.new(1, 1, 1)
		local pad = Instance.new("UIPadding")
		pad.PaddingLeft = UDim.new(0, 6)
		pad.PaddingRight = UDim.new(0, 6)
		pad.PaddingBottom = UDim.new(0, 18)
		pad.PaddingTop = UDim.new(0, 6)
		pad.Parent = btn
		local tsc = Instance.new("UITextSizeConstraint")
		tsc.MaxTextSize = 13
		tsc.MinTextSize = 9
		tsc.Parent = btn
		btn.BorderSizePixel = 0
		btn.AutoButtonColor = true
		makeCorner(btn, UDim.new(1, 0))
		makeStroke(btn, border, 2.5)
		btn.Parent = actionCluster

		local cdMask = Instance.new("TextLabel")
		cdMask.Name = "CooldownMask"
		cdMask.Size = UDim2.fromScale(1, 1)
		cdMask.BackgroundColor3 = Color3.new(0, 0, 0)
		cdMask.BackgroundTransparency = 0.45
		cdMask.TextColor3 = Color3.fromRGB(255, 232, 128)
		cdMask.Font = Enum.Font.GothamBlack
		cdMask.TextSize = 16
		cdMask.Visible = false
		cdMask.Text = ""
		makeCorner(cdMask, UDim.new(1, 0))
		cdMask.Parent = btn

		local keyLbl = Instance.new("TextLabel")
		keyLbl.Name = "KeyGlyph"
		keyLbl.AnchorPoint = Vector2.new(0.5, 1)
		keyLbl.Position = UDim2.new(0.5, 0, 1, -4)
		keyLbl.Size = UDim2.new(0.9, 0, 0, 14)
		keyLbl.BackgroundTransparency = 1
		keyLbl.Font = Enum.Font.GothamBold
		keyLbl.TextSize = 10
		keyLbl.TextColor3 = Color3.fromRGB(255, 232, 168)
		keyLbl.Text = keyHint
		keyLbl.Parent = btn

		return btn, cdMask, keyLbl
	end

	local atkBtn, atkCd, atkKey = makeActionBtn(
		"AttackButton",
		UDim2.new(1, 0, 1, 0),
		72,
		Color3.fromRGB(192, 46, 46),
		Color3.fromRGB(255, 206, 108),
		"LMB / J"
	)
	local whirlBtn, whirlCd, whirlKey = makeActionBtn(
		"Skill1Button",
		UDim2.new(1, -84, 1, -6),
		58,
		Color3.fromRGB(214, 114, 34),
		Color3.fromRGB(255, 224, 124),
		"Q / 1"
	)
	local dashBtn, dashCd, dashKey = makeActionBtn(
		"DashButton",
		UDim2.new(1, -10, 1, -82),
		54,
		Color3.fromRGB(48, 126, 206),
		Color3.fromRGB(164, 220, 255),
		"SPACE"
	)

	-- Link buttons natively into Server Authority InputActions
	linkTouchButton("AttackAction", atkBtn)
	linkTouchButton("WhirlwindAction", whirlBtn)
	linkTouchButton("DashAction", dashBtn)

	-- PreferredInput adaptive prompt switching (NO TouchEnabled!)
	local function refreshInputMode()
		local pref = UserInputService.PreferredInput
		local isTouch = pref == Enum.PreferredInput.Touch
		atkKey.Visible = not isTouch
		whirlKey.Visible = not isTouch
		dashKey.Visible = not isTouch
		hintPill.Text = I18n.t(currentLang, if isTouch then "hint_touch" else "hint_pc")
		hintPill.Visible = not isTouch -- Keep bottom clean on mobile phones
	end

	local function refreshLabels()
		titleLbl.Text = I18n.t(currentLang, "game_title")
		langBtn.Text = I18n.t(currentLang, "lang_toggle")
		atkBtn.Text = I18n.t(currentLang, "skill_bash")
		whirlBtn.Text = I18n.t(currentLang, "skill_whirlwind")
		dashBtn.Text = I18n.t(currentLang, "skill_dash")
		SpriteView.setLanguage(currentLang)
		refreshInputMode()
	end

	langBtn.Activated:Connect(function()
		currentLang = if currentLang == "en" then "ko" else "en"
		refreshLabels()
	end)

	UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(refreshInputMode)
	refreshLabels()

	-- Listen for Server PostSimulation CombatEvent (floating numbers + VFX + hit shake)
	task.spawn(function()
		local remotes = ReplicatedStorage:WaitForChild("Remotes", 15)
		local combatEvent = remotes and remotes:WaitForChild("CombatEvent", 15) :: RemoteEvent?
		if combatEvent then
			combatEvent.OnClientEvent:Connect(function(payload: any)
				if type(payload) == "table" and payload.kind == "hit" and typeof(payload.pos) == "Vector3" then
					local isCrit = payload.crit == true
					spawnDamageNumber(payload.pos, payload.dmg or 0, isCrit)
					SpriteView.spawnHitVfx(payload.pos, isCrit)
					CameraRig.shake(if isCrit then 0.55 else 0.25)
				end
			end)
		end
	end)

	-- Live HUD bar & cooldown updates
	RunService.RenderStepped:Connect(function()
		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then return end

		local hp = math.floor((root:GetAttribute("Hp") :: number?) or 160)
		local maxHp = math.max(1, math.floor((root:GetAttribute("MaxHp") :: number?) or 160))
		local mp = math.floor((root:GetAttribute("Mp") :: number?) or 80)
		local maxMp = math.max(1, math.floor((root:GetAttribute("MaxMp") :: number?) or 80))
		local kills = math.floor((root:GetAttribute("Kills") :: number?) or 0)

		hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
		hpText.Text = string.format("%s %d / %d", I18n.t(currentLang, "hud_hp"), hp, maxHp)
		mpFill.Size = UDim2.fromScale(math.clamp(mp / maxMp, 0, 1), 1)
		mpText.Text = string.format("%s %d / %d", I18n.t(currentLang, "hud_mp"), mp, maxMp)
		classAndKills.Text = string.format("%s  ·  %s: %d", I18n.t(currentLang, "class_barbarian"), I18n.t(currentLang, "hud_kills"), kills)

		local now = time()
		local function updateCd(mask: TextLabel, readyAtAttr: string)
			local readyAt = (root:GetAttribute(readyAtAttr) :: number?) or 0
			local rem = readyAt - now
			if rem > 0.05 then
				mask.Visible = true
				mask.Text = string.format("%.1f", rem)
			else
				mask.Visible = false
			end
		end
		updateCd(atkCd, "AtkReadyAt")
		updateCd(whirlCd, "WhirlReadyAt")
		updateCd(dashCd, "DashReadyAt")
	end)
end

return HudController
