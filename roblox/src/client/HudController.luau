--!strict
-- StarterPlayerScripts/HudController (ModuleScript)
-- SNSHero v1.0 Commercial Cross-Platform HUD (Mobile Touch + PC Keyboard/Mouse + Gamepad):
--   * DeviceSafeInsets + PreferredInput adaptive controls
--   * 3-Class dynamic skill icons sliced from atlas_skills_v1 (512x512 4x4 @ 128px)
--   * Diablo HP/MP/XP/Gold/Zone HUD + Boss HP Bar + Boss-Nearby Co-op Tower Recruitment Banner
--   * Full Gear/Inventory Modal (10 Slots + atlas_items_v1), NPC Modals (Gawain/Grimli/Elwin/Balian/Malfuon), Tower Intermission

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local ClassesData = require(Shared:WaitForChild("ClassesData"))
local I18n = require(Shared:WaitForChild("I18n"))
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))

local AudioController = require(script.Parent:WaitForChild("AudioController"))
local CameraRig = require(script.Parent:WaitForChild("CameraRig"))
local SpriteView = require(script.Parent:WaitForChild("SpriteView"))

local HudController = {}

local player = Players.LocalPlayer
local currentLang: I18n.Lang = I18n.detectLocale(player.LocaleId)
local profileState: any = nil

local function makeCorner(p: Instance, r: UDim)
	local c = Instance.new("UICorner"); c.CornerRadius = r; c.Parent = p
end
local function makeStroke(p: Instance, col: Color3, thick: number)
	local s = Instance.new("UIStroke"); s.Color = col; s.Thickness = thick; s.Parent = p
end
local function setAtlasIcon(img: ImageLabel, atlasKey: string, col: number, row: number)
	img.Image = AssetIds.Images[atlasKey] or ""
	img.ImageRectSize = Vector2.new(128, 128)
	img.ImageRectOffset = Vector2.new(col * 128, row * 128)
end

local function spawnDamageNumber(worldPos: Vector3, dmg: number, isCrit: boolean)
	local anchor = Instance.new("Part")
	anchor.Anchored = true; anchor.CanCollide = false; anchor.CanQuery = false; anchor.CanTouch = false
	anchor.Transparency = 1; anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new((math.random() - 0.5) * 1.6, 3.2, 0)
	anchor.Parent = workspace.CurrentCamera
	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor; bb.AlwaysOnTop = true; bb.Size = UDim2.fromOffset(115, 36); bb.Parent = anchor
	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1); lbl.BackgroundTransparency = 1
	lbl.Font = Enum.Font.GothamBlack; lbl.TextScaled = true
	lbl.TextColor3 = if isCrit then Color3.fromRGB(255, 220, 72) else Color3.new(1, 1, 1)
	lbl.TextStrokeTransparency = 0.1
	lbl.Text = if isCrit then (tostring(dmg) .. "!") else tostring(dmg)
	lbl.Parent = bb
	TweenService:Create(anchor, TweenInfo.new(0.65, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Position = anchor.Position + Vector3.new(0, 2.8, 0) }):Play()
	task.delay(0.42, function()
		if lbl.Parent then TweenService:Create(lbl, TweenInfo.new(0.24), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play() end
	end)
	task.delay(0.70, function() anchor:Destroy() end)
end

local function linkTouchButton(actionName: string, uiButton: GuiButton)
	task.spawn(function()
		local ctx = player:WaitForChild("GameplayContext", 20)
		local action = ctx and ctx:WaitForChild(actionName, 10) :: InputAction?
		if not action then return end
		local old = action:FindFirstChild("Touch_" .. actionName)
		if old then old:Destroy() end
		local binding = Instance.new("InputBinding")
		binding.Name = "Touch_" .. actionName
		binding.UIButton = uiButton
		binding.Parent = action
	end)
end

function HudController.start()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local actionRemote = remotes:WaitForChild("PlayerAction") :: RemoteEvent
	local coopRemote = remotes:WaitForChild("CoopEvent") :: RemoteEvent
	local combatRemote = remotes:WaitForChild("CombatEvent") :: RemoteEvent
	local stateRemote = remotes:WaitForChild("ProfileState") :: RemoteEvent
	local toastRemote = remotes:WaitForChild("GameToast") :: RemoteEvent
	local npcRemote = remotes:WaitForChild("NpcInteract") :: RemoteEvent

	local playerGui = player:WaitForChild("PlayerGui")
	local old = playerGui:FindFirstChild("SNSHeroHUD")
	if old then old:Destroy() end

	local sg = Instance.new("ScreenGui")
	sg.Name = "SNSHeroHUD"; sg.ResetOnSpawn = false
	sg.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets; sg.ClipToDeviceSafeArea = true
	sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	sg.Parent = playerGui

	-- ===========================================================
	-- 1. TOP-LEFT STATUS PANEL (Class, Level, HP, MP, XP, Gold, Zone)
	-- ===========================================================
	local topLeft = Instance.new("Frame")
	topLeft.Name = "StatusPanel"; topLeft.Position = UDim2.new(0, 8, 0, 6)
	topLeft.Size = UDim2.fromOffset(212, 98)
	topLeft.BackgroundColor3 = Color3.fromRGB(16, 18, 25); topLeft.BackgroundTransparency = 0.20; topLeft.BorderSizePixel = 0
	makeCorner(topLeft, UDim.new(0, 10)); makeStroke(topLeft, Color3.fromRGB(214, 174, 92), 1.5)
	topLeft.Parent = sg

	local hdrLbl = Instance.new("TextLabel")
	hdrLbl.Position = UDim2.fromOffset(8, 4); hdrLbl.Size = UDim2.new(1, -16, 0, 15)
	hdrLbl.BackgroundTransparency = 1; hdrLbl.Font = Enum.Font.GothamBold; hdrLbl.TextSize = 11
	hdrLbl.TextXAlignment = Enum.TextXAlignment.Left; hdrLbl.TextColor3 = Color3.fromRGB(246, 214, 128)
	hdrLbl.Parent = topLeft

	local zoneLbl = Instance.new("TextLabel")
	zoneLbl.Position = UDim2.fromOffset(8, 19); zoneLbl.Size = UDim2.new(1, -16, 0, 13)
	zoneLbl.BackgroundTransparency = 1; zoneLbl.Font = Enum.Font.GothamMedium; zoneLbl.TextSize = 10
	zoneLbl.TextXAlignment = Enum.TextXAlignment.Left; zoneLbl.TextColor3 = Color3.fromRGB(178, 214, 248)
	zoneLbl.Parent = topLeft

	local function makeBar(y: number, h: number, bgCol: Color3, fillCol: Color3)
		local bg = Instance.new("Frame")
		bg.Position = UDim2.fromOffset(8, y); bg.Size = UDim2.new(1, -16, 0, h)
		bg.BackgroundColor3 = bgCol; bg.BorderSizePixel = 0; makeCorner(bg, UDim.new(0, 5)); bg.Parent = topLeft
		local fill = Instance.new("Frame")
		fill.Size = UDim2.fromScale(1, 1); fill.BackgroundColor3 = fillCol; fill.BorderSizePixel = 0; makeCorner(fill, UDim.new(0, 5)); fill.Parent = bg
		local txt = Instance.new("TextLabel")
		txt.Size = UDim2.fromScale(1, 1); txt.BackgroundTransparency = 1; txt.Font = Enum.Font.GothamBold; txt.TextSize = 10; txt.TextColor3 = Color3.new(1, 1, 1); txt.Parent = bg
		return fill, txt
	end

	local hpFill, hpTxt = makeBar(35, 15, Color3.fromRGB(38, 16, 18), Color3.fromRGB(216, 46, 56))
	local mpFill, mpTxt = makeBar(53, 13, Color3.fromRGB(14, 24, 46), Color3.fromRGB(52, 128, 236))
	local xpFill, xpTxt = makeBar(69, 9, Color3.fromRGB(26, 22, 36), Color3.fromRGB(178, 118, 242))

	local goldLbl = Instance.new("TextLabel")
	goldLbl.Position = UDim2.fromOffset(8, 81); goldLbl.Size = UDim2.new(1, -16, 0, 13)
	goldLbl.BackgroundTransparency = 1; goldLbl.Font = Enum.Font.GothamBold; goldLbl.TextSize = 10
	goldLbl.TextXAlignment = Enum.TextXAlignment.Left; goldLbl.TextColor3 = Color3.fromRGB(252, 212, 88)
	goldLbl.Parent = topLeft

	-- Compact Act 1 Quest Objective Tracker Pill (cleanly positioned below StatusPanel, zero overlap on mobile)
	local questPill = Instance.new("Frame")
	questPill.Name = "QuestTracker"; questPill.Position = UDim2.new(0, 8, 0, 108)
	questPill.Size = UDim2.fromOffset(212, 36)
	questPill.BackgroundColor3 = Color3.fromRGB(20, 22, 34); questPill.BackgroundTransparency = 0.22; questPill.BorderSizePixel = 0
	makeCorner(questPill, UDim.new(0, 8)); makeStroke(questPill, Color3.fromRGB(120, 196, 255), 1.3)
	questPill.Parent = sg

	local qHdrLbl = Instance.new("TextLabel")
	qHdrLbl.Position = UDim2.fromOffset(8, 3); qHdrLbl.Size = UDim2.new(1, -16, 0, 12)
	qHdrLbl.BackgroundTransparency = 1; qHdrLbl.Font = Enum.Font.GothamBlack; qHdrLbl.TextSize = 9
	qHdrLbl.TextXAlignment = Enum.TextXAlignment.Left; qHdrLbl.TextColor3 = Color3.fromRGB(142, 220, 255)
	qHdrLbl.Parent = questPill

	local qDescLbl = Instance.new("TextLabel")
	qDescLbl.Position = UDim2.fromOffset(8, 16); qDescLbl.Size = UDim2.new(1, -16, 0, 16)
	qDescLbl.BackgroundTransparency = 1; qDescLbl.Font = Enum.Font.GothamBold; qDescLbl.TextSize = 10
	qDescLbl.TextXAlignment = Enum.TextXAlignment.Left; qDescLbl.TextColor3 = Color3.fromRGB(244, 246, 252)
	qDescLbl.TextTruncate = Enum.TextTruncate.AtEnd
	qDescLbl.Parent = questPill

	-- Downed / Revive Progress Bar (visible when downed or being revived by co-op ally)
	local reviveCard = Instance.new("Frame")
	reviveCard.Name = "ReviveGauge"; reviveCard.AnchorPoint = Vector2.new(0.5, 1)
	reviveCard.Position = UDim2.new(0.5, 0, 1, -18); reviveCard.Size = UDim2.fromOffset(240, 42)
	reviveCard.BackgroundColor3 = Color3.fromRGB(28, 14, 22); reviveCard.BackgroundTransparency = 0.12; reviveCard.BorderSizePixel = 0
	reviveCard.Visible = false; makeCorner(reviveCard, UDim.new(0, 10)); makeStroke(reviveCard, Color3.fromRGB(248, 113, 113), 1.8)
	reviveCard.Parent = sg

	local reviveLbl = Instance.new("TextLabel")
	reviveLbl.Position = UDim2.fromOffset(8, 3); reviveLbl.Size = UDim2.new(1, -16, 0, 16)
	reviveLbl.BackgroundTransparency = 1; reviveLbl.Font = Enum.Font.GothamBold; reviveLbl.TextSize = 10
	reviveLbl.TextColor3 = Color3.fromRGB(254, 202, 202); reviveLbl.Parent = reviveCard

	local reviveBg = Instance.new("Frame")
	reviveBg.Position = UDim2.fromOffset(8, 22); reviveBg.Size = UDim2.new(1, -16, 0, 12)
	reviveBg.BackgroundColor3 = Color3.fromRGB(48, 20, 28); reviveBg.BorderSizePixel = 0; makeCorner(reviveBg, UDim.new(0, 5)); reviveBg.Parent = reviveCard
	local reviveFill = Instance.new("Frame")
	reviveFill.Size = UDim2.fromScale(0, 1); reviveFill.BackgroundColor3 = Color3.fromRGB(74, 222, 128); reviveFill.BorderSizePixel = 0; makeCorner(reviveFill, UDim.new(0, 5)); reviveFill.Parent = reviveBg

	-- ===========================================================
	-- 2. TOP-RIGHT UTILITY BUTTONS (Gear, Town Warp, Language EN/KR)
	-- ===========================================================
	local topRight = Instance.new("Frame")
	topRight.Name = "TopRightBar"; topRight.AnchorPoint = Vector2.new(1, 0)
	topRight.Position = UDim2.new(1, -8, 0, 6); topRight.Size = UDim2.fromOffset(204, 44)
	topRight.BackgroundTransparency = 1; topRight.Parent = sg
	local trLayout = Instance.new("UIListLayout"); trLayout.FillDirection = Enum.FillDirection.Horizontal; trLayout.HorizontalAlignment = Enum.HorizontalAlignment.Right; trLayout.SortOrder = Enum.SortOrder.LayoutOrder; trLayout.Padding = UDim.new(0, 5); trLayout.Parent = topRight

	local function makeTopBtn(name: string, order: number, w: number, bgCol: Color3)
		local b = Instance.new("TextButton")
		b.Name = name; b.LayoutOrder = order; b.Size = UDim2.fromOffset(w, 44)
		b.BackgroundColor3 = bgCol; b.BackgroundTransparency = 0.14; b.BorderSizePixel = 0
		b.Font = Enum.Font.GothamBold; b.TextSize = 11; b.TextColor3 = Color3.fromRGB(248, 226, 160)
		makeCorner(b, UDim.new(0, 8)); makeStroke(b, Color3.fromRGB(214, 174, 92), 1.4)
		b.Parent = topRight
		return b
	end

	local bagBtn = makeTopBtn("BagBtn", 1, 68, Color3.fromRGB(36, 28, 22))
	local townBtn = makeTopBtn("TownBtn", 2, 66, Color3.fromRGB(24, 36, 48))
	local langBtn = makeTopBtn("LangBtn", 3, 58, Color3.fromRGB(24, 28, 38))

	-- ===========================================================
	-- 3. TOP-CENTER BANNERS (Boss HP Bar, Co-op Lobby, Nearby Tower Recruit, Toast)
	-- ===========================================================
	local bossBar = Instance.new("Frame")
	bossBar.Name = "BossHpPanel"; bossBar.AnchorPoint = Vector2.new(0.5, 0)
	bossBar.Position = UDim2.new(0.5, 0, 0, 6); bossBar.Size = UDim2.fromOffset(244, 46)
	bossBar.BackgroundColor3 = Color3.fromRGB(24, 12, 16); bossBar.BackgroundTransparency = 0.12; bossBar.BorderSizePixel = 0
	bossBar.Visible = false; makeCorner(bossBar, UDim.new(0, 10)); makeStroke(bossBar, Color3.fromRGB(244, 63, 94), 2); bossBar.Parent = sg

	local bossNameLbl = Instance.new("TextLabel")
	bossNameLbl.Position = UDim2.fromOffset(10, 4); bossNameLbl.Size = UDim2.new(1, -20, 0, 18)
	bossNameLbl.BackgroundTransparency = 1; bossNameLbl.Font = Enum.Font.GothamBlack; bossNameLbl.TextSize = 13
	bossNameLbl.TextColor3 = Color3.fromRGB(255, 218, 128); bossNameLbl.Parent = bossBar

	local bossHpBg = Instance.new("Frame")
	bossHpBg.Position = UDim2.fromOffset(10, 26); bossHpBg.Size = UDim2.new(1, -20, 0, 14)
	bossHpBg.BackgroundColor3 = Color3.fromRGB(40, 12, 18); bossHpBg.BorderSizePixel = 0; makeCorner(bossHpBg, UDim.new(0, 5)); bossHpBg.Parent = bossBar
	local bossHpFill = Instance.new("Frame")
	bossHpFill.Size = UDim2.fromScale(1, 1); bossHpFill.BackgroundColor3 = Color3.fromRGB(224, 36, 72); bossHpFill.BorderSizePixel = 0; makeCorner(bossHpFill, UDim.new(0, 5)); bossHpFill.Parent = bossHpBg
	local bossHpTxt = Instance.new("TextLabel")
	bossHpTxt.Size = UDim2.fromScale(1, 1); bossHpTxt.BackgroundTransparency = 1; bossHpTxt.Font = Enum.Font.GothamBold; bossHpTxt.TextSize = 10; bossHpTxt.TextColor3 = Color3.new(1, 1, 1); bossHpTxt.Parent = bossHpBg

	-- Boss-Nearby Tower Co-op Recruitment Callout Banner (1-Tap JOIN!)
	local nearbyBanner = Instance.new("Frame")
	nearbyBanner.Name = "NearbyTowerBanner"; nearbyBanner.AnchorPoint = Vector2.new(0.5, 0)
	nearbyBanner.Position = UDim2.new(0.5, 0, 0, 58); nearbyBanner.Size = UDim2.fromOffset(330, 52)
	nearbyBanner.BackgroundColor3 = Color3.fromRGB(30, 18, 52); nearbyBanner.BackgroundTransparency = 0.08; nearbyBanner.BorderSizePixel = 0
	nearbyBanner.Visible = false; makeCorner(nearbyBanner, UDim.new(0, 10)); makeStroke(nearbyBanner, Color3.fromRGB(192, 132, 252), 2); nearbyBanner.Parent = sg

	local nearbyTxt = Instance.new("TextLabel")
	nearbyTxt.Position = UDim2.fromOffset(10, 6); nearbyTxt.Size = UDim2.new(1, -110, 1, -12)
	nearbyTxt.BackgroundTransparency = 1; nearbyTxt.Font = Enum.Font.GothamBold; nearbyTxt.TextSize = 11; nearbyTxt.TextWrapped = true
	nearbyTxt.TextXAlignment = Enum.TextXAlignment.Left; nearbyTxt.TextColor3 = Color3.fromRGB(240, 224, 255); nearbyTxt.Parent = nearbyBanner

	local nearbyJoinBtn = Instance.new("TextButton")
	nearbyJoinBtn.AnchorPoint = Vector2.new(1, 0.5); nearbyJoinBtn.Position = UDim2.new(1, -8, 0.5, 0); nearbyJoinBtn.Size = UDim2.fromOffset(92, 36)
	nearbyJoinBtn.BackgroundColor3 = Color3.fromRGB(147, 51, 234); nearbyJoinBtn.BorderSizePixel = 0
	nearbyJoinBtn.Font = Enum.Font.GothamBlack; nearbyJoinBtn.TextSize = 12; nearbyJoinBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nearbyJoinBtn, UDim.new(0, 8)); nearbyJoinBtn.Parent = nearbyBanner

	-- Co-op Staging Card (when player is standing inside Boss or Tower staging ring)
	local lobbyCard = Instance.new("Frame")
	lobbyCard.Name = "CoopLobbyCard"; lobbyCard.AnchorPoint = Vector2.new(0.5, 0)
	lobbyCard.Position = UDim2.new(0.5, 0, 0, 58); lobbyCard.Size = UDim2.fromOffset(310, 74)
	lobbyCard.BackgroundColor3 = Color3.fromRGB(18, 22, 34); lobbyCard.BackgroundTransparency = 0.08; lobbyCard.BorderSizePixel = 0
	lobbyCard.Visible = false; makeCorner(lobbyCard, UDim.new(0, 10)); makeStroke(lobbyCard, Color3.fromRGB(250, 204, 21), 2); lobbyCard.Parent = sg

	local lobbyTxt = Instance.new("TextLabel")
	lobbyTxt.Position = UDim2.fromOffset(10, 6); lobbyTxt.Size = UDim2.new(1, -20, 0, 24)
	lobbyTxt.BackgroundTransparency = 1; lobbyTxt.Font = Enum.Font.GothamBlack; lobbyTxt.TextSize = 12
	lobbyTxt.TextColor3 = Color3.fromRGB(255, 232, 138); lobbyTxt.Parent = lobbyCard

	local startNowBtn = Instance.new("TextButton")
	startNowBtn.Position = UDim2.fromOffset(12, 34); startNowBtn.Size = UDim2.fromOffset(136, 32)
	startNowBtn.BackgroundColor3 = Color3.fromRGB(22, 163, 74); startNowBtn.BorderSizePixel = 0
	startNowBtn.Font = Enum.Font.GothamBlack; startNowBtn.TextSize = 12; startNowBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(startNowBtn, UDim.new(0, 7)); startNowBtn.Parent = lobbyCard

	local leaveLobBtn = Instance.new("TextButton")
	leaveLobBtn.Position = UDim2.fromOffset(162, 34); leaveLobBtn.Size = UDim2.fromOffset(136, 32)
	leaveLobBtn.BackgroundColor3 = Color3.fromRGB(120, 38, 44); leaveLobBtn.BorderSizePixel = 0
	leaveLobBtn.Font = Enum.Font.GothamBold; leaveLobBtn.TextSize = 12; leaveLobBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(leaveLobBtn, UDim.new(0, 7)); leaveLobBtn.Parent = lobbyCard

	-- Tower Intermission Card ([Next Floor] vs [Extract])
	local interCard = Instance.new("Frame")
	interCard.Name = "TowerIntermission"; interCard.AnchorPoint = Vector2.new(0.5, 0.5)
	interCard.Position = UDim2.new(0.5, 0, 0.42, 0); interCard.Size = UDim2.fromOffset(320, 108)
	interCard.BackgroundColor3 = Color3.fromRGB(22, 16, 40); interCard.BackgroundTransparency = 0.06; interCard.BorderSizePixel = 0
	interCard.Visible = false; makeCorner(interCard, UDim.new(0, 12)); makeStroke(interCard, Color3.fromRGB(192, 132, 252), 2); interCard.Parent = sg

	local interTitle = Instance.new("TextLabel")
	interTitle.Position = UDim2.fromOffset(10, 8); interTitle.Size = UDim2.new(1, -20, 0, 26)
	interTitle.BackgroundTransparency = 1; interTitle.Font = Enum.Font.GothamBlack; interTitle.TextSize = 15
	interTitle.TextColor3 = Color3.fromRGB(250, 224, 120); interTitle.Parent = interCard

	local nextFloorBtn = Instance.new("TextButton")
	nextFloorBtn.Position = UDim2.fromOffset(12, 46); nextFloorBtn.Size = UDim2.fromOffset(146, 48)
	nextFloorBtn.BackgroundColor3 = Color3.fromRGB(126, 34, 206); nextFloorBtn.BorderSizePixel = 0
	nextFloorBtn.Font = Enum.Font.GothamBold; nextFloorBtn.TextSize = 11; nextFloorBtn.TextWrapped = true; nextFloorBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nextFloorBtn, UDim.new(0, 8)); nextFloorBtn.Parent = interCard

	local extractBtn = Instance.new("TextButton")
	extractBtn.Position = UDim2.fromOffset(164, 46); extractBtn.Size = UDim2.fromOffset(144, 48)
	extractBtn.BackgroundColor3 = Color3.fromRGB(48, 84, 62); extractBtn.BorderSizePixel = 0
	extractBtn.Font = Enum.Font.GothamBold; extractBtn.TextSize = 11; extractBtn.TextWrapped = true; extractBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(extractBtn, UDim.new(0, 8)); extractBtn.Parent = interCard

	-- Toast banner
	local toastLbl = Instance.new("TextLabel")
	toastLbl.Name = "ToastBanner"; toastLbl.AnchorPoint = Vector2.new(0.5, 0)
	toastLbl.Position = UDim2.new(0.5, 0, 0, 124); toastLbl.Size = UDim2.fromOffset(330, 32)
	toastLbl.BackgroundColor3 = Color3.fromRGB(20, 22, 30); toastLbl.BackgroundTransparency = 0.12; toastLbl.BorderSizePixel = 0
	toastLbl.Font = Enum.Font.GothamBold; toastLbl.TextSize = 12; toastLbl.TextColor3 = Color3.fromRGB(255, 228, 128)
	toastLbl.Visible = false; makeCorner(toastLbl, UDim.new(0, 8)); makeStroke(toastLbl, Color3.fromRGB(214, 174, 92), 1.2); toastLbl.Parent = sg

	local toastSeq = 0
	local function showToast(msg: string)
		toastSeq += 1
		local my = toastSeq
		toastLbl.Text = msg
		toastLbl.Visible = true
		task.delay(3.2, function()
			if toastSeq == my then toastLbl.Visible = false end
		end)
	end

	-- ===========================================================
	-- 4. BOTTOM-RIGHT ACTION CLUSTER (Touch UIButton + PC Hotbar)
	-- ===========================================================
	local cluster = Instance.new("Frame")
	cluster.Name = "ActionCluster"; cluster.AnchorPoint = Vector2.new(1, 1)
	cluster.Position = UDim2.new(1, -12, 1, -12); cluster.Size = UDim2.fromOffset(244, 152)
	cluster.BackgroundTransparency = 1; cluster.Parent = sg

	local function makeSkillBtn(name: string, pos: UDim2, sz: number, borderCol: Color3, keyStr: string)
		local btn = Instance.new("TextButton")
		btn.Name = name; btn.AnchorPoint = Vector2.new(1, 1); btn.Position = pos; btn.Size = UDim2.fromOffset(sz, sz)
		btn.BackgroundColor3 = Color3.fromRGB(20, 22, 28); btn.Text = ""; btn.BorderSizePixel = 0
		makeCorner(btn, UDim.new(1, 0)); makeStroke(btn, borderCol, 2.5); btn.Parent = cluster

		local icon = Instance.new("ImageLabel")
		icon.Name = "Icon"; icon.AnchorPoint = Vector2.new(0.5, 0.5); icon.Position = UDim2.fromScale(0.5, 0.5)
		icon.Size = UDim2.fromScale(0.84, 0.84); icon.BackgroundTransparency = 1; makeCorner(icon, UDim.new(1, 0)); icon.Parent = btn

		local cd = Instance.new("TextLabel")
		cd.Name = "Cd"; cd.Size = UDim2.fromScale(1, 1); cd.BackgroundColor3 = Color3.new(0, 0, 0); cd.BackgroundTransparency = 0.42
		cd.Font = Enum.Font.GothamBlack; cd.TextSize = 15; cd.TextColor3 = Color3.fromRGB(255, 232, 128); cd.Visible = false
		makeCorner(cd, UDim.new(1, 0)); cd.Parent = btn

		local keyLbl = Instance.new("TextLabel")
		keyLbl.Name = "Key"; keyLbl.AnchorPoint = Vector2.new(0.5, 1); keyLbl.Position = UDim2.new(0.5, 0, 1, 2)
		keyLbl.Size = UDim2.fromOffset(sz + 8, 14); keyLbl.BackgroundColor3 = Color3.fromRGB(14, 16, 22); keyLbl.BackgroundTransparency = 0.25
		keyLbl.Font = Enum.Font.GothamBold; keyLbl.TextSize = 10; keyLbl.TextColor3 = Color3.fromRGB(255, 232, 164)
		keyLbl.Text = keyStr; makeCorner(keyLbl, UDim.new(0, 4)); keyLbl.Parent = btn

		return btn, icon, cd, keyLbl
	end

	local bBasic, iBasic, cdBasic, kBasic = makeSkillBtn("BasicBtn", UDim2.new(1, 0, 1, 0), 68, Color3.fromRGB(244, 180, 72), "LMB")
	local bS1, iS1, cdS1, kS1 = makeSkillBtn("S1Btn", UDim2.new(1, -78, 1, -2), 54, Color3.fromRGB(238, 120, 48), "Q")
	local bS2, iS2, cdS2, kS2 = makeSkillBtn("S2Btn", UDim2.new(1, -68, 1, -66), 54, Color3.fromRGB(82, 178, 255), "E")
	local bS3, iS3, cdS3, kS3 = makeSkillBtn("S3Btn", UDim2.new(1, -6, 1, -80), 54, Color3.fromRGB(218, 92, 248), "R")
	local bDash, iDash, cdDash, kDash = makeSkillBtn("DashBtn", UDim2.new(1, -142, 1, -6), 48, Color3.fromRGB(120, 210, 255), "SPC")
	local bPotHp, iPotHp, cdPotHp, kPotHp = makeSkillBtn("PotHpBtn", UDim2.new(1, -196, 1, -6), 44, Color3.fromRGB(224, 58, 68), "Z")
	local bPotMp, iPotMp, cdPotMp, kPotMp = makeSkillBtn("PotMpBtn", UDim2.new(1, -196, 1, -56), 44, Color3.fromRGB(64, 138, 244), "X")

	setAtlasIcon(iDash, "atlas_skills_v1", 0, 3)
	setAtlasIcon(iPotHp, "atlas_skills_v1", 1, 3)
	setAtlasIcon(iPotMp, "atlas_skills_v1", 2, 3)

	-- Bind every button natively into Server Authority InputAction
	linkTouchButton("BasicAttack", bBasic)
	linkTouchButton("Skill1", bS1)
	linkTouchButton("Skill2", bS2)
	linkTouchButton("Skill3", bS3)
	linkTouchButton("DashAction", bDash)
	linkTouchButton("PotionHp", bPotHp)
	linkTouchButton("PotionMp", bPotMp)

	-- ===========================================================
	-- 5. SHARED MODAL SHELL (Gear/Bag + NPC Armory/Forge/Bank/Tavern/Warp)
	-- ===========================================================
	local modal = Instance.new("Frame")
	modal.Name = "GameModal"; modal.AnchorPoint = Vector2.new(0.5, 0.5)
	modal.Position = UDim2.new(0.5, 0, 0.5, 0); modal.Size = UDim2.new(0.76, 0, 0.78, 0)
	modal.BackgroundColor3 = Color3.fromRGB(18, 20, 28); modal.BackgroundTransparency = 0.05; modal.BorderSizePixel = 0
	modal.Visible = false; makeCorner(modal, UDim.new(0, 14)); makeStroke(modal, Color3.fromRGB(214, 174, 92), 2); modal.Parent = sg
	local msc = Instance.new("UISizeConstraint"); msc.MaxSize = Vector2.new(540, 380); msc.MinSize = Vector2.new(300, 240); msc.Parent = modal

	local modalTitle = Instance.new("TextLabel")
	modalTitle.Position = UDim2.fromOffset(14, 10); modalTitle.Size = UDim2.new(1, -80, 0, 26)
	modalTitle.BackgroundTransparency = 1; modalTitle.Font = Enum.Font.GothamBlack; modalTitle.TextSize = 15
	modalTitle.TextXAlignment = Enum.TextXAlignment.Left; modalTitle.TextColor3 = Color3.fromRGB(250, 218, 120); modalTitle.Parent = modal

	local modalClose = Instance.new("TextButton")
	modalClose.AnchorPoint = Vector2.new(1, 0); modalClose.Position = UDim2.new(1, -10, 0, 8); modalClose.Size = UDim2.fromOffset(62, 30)
	modalClose.BackgroundColor3 = Color3.fromRGB(130, 38, 44); modalClose.BorderSizePixel = 0
	modalClose.Font = Enum.Font.GothamBold; modalClose.TextSize = 12; modalClose.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(modalClose, UDim.new(0, 7)); modalClose.Parent = modal
	modalClose.Activated:Connect(function() modal.Visible = false end)

	local modalBody = Instance.new("ScrollingFrame")
	modalBody.Position = UDim2.fromOffset(12, 44); modalBody.Size = UDim2.new(1, -24, 1, -54)
	modalBody.BackgroundTransparency = 1; modalBody.BorderSizePixel = 0; modalBody.AutomaticCanvasSize = Enum.AutomaticSize.Y
	modalBody.CanvasSize = UDim2.fromOffset(0, 0); modalBody.ScrollBarThickness = 6; modalBody.Parent = modal
	local mbList = Instance.new("UIListLayout"); mbList.Padding = UDim.new(0, 8); mbList.Parent = modalBody

	local activeModalMode = ""
	local leaderboardEntries: { any } = {}
	local function clearBody()
		for _, c in modalBody:GetChildren() do
			if not c:IsA("UIListLayout") then c:Destroy() end
		end
	end

	local function addModalRow(title: string, subtitle: string, btnLabel: string?, btnCol: Color3?, onClick: (() -> ())?, iconCol: number?, iconRow: number?, borderCol: Color3?, btn2Label: string?, btn2Col: Color3?, onClick2: (() -> ())?)
		local row = Instance.new("Frame")
		row.Size = UDim2.new(1, -8, 0, 54); row.BackgroundColor3 = Color3.fromRGB(28, 32, 44); row.BorderSizePixel = 0
		makeCorner(row, UDim.new(0, 8)); makeStroke(row, borderCol or Color3.fromRGB(80, 90, 114), 1.3); row.Parent = modalBody

		local xOff = 10
		if iconCol ~= nil and iconRow ~= nil then
			local ic = Instance.new("ImageLabel")
			ic.Position = UDim2.fromOffset(6, 5); ic.Size = UDim2.fromOffset(44, 44); ic.BackgroundTransparency = 1
			setAtlasIcon(ic, "atlas_items_v1", iconCol, iconRow); ic.Parent = row
			xOff = 58
		end

		local hasTwoBtns = (btn2Label ~= nil and onClick2 ~= nil)
		local rightPad = if hasTwoBtns then 154 else 102

		local t1 = Instance.new("TextLabel")
		t1.Position = UDim2.fromOffset(xOff, 6); t1.Size = UDim2.new(1, -(xOff + rightPad), 0, 20)
		t1.BackgroundTransparency = 1; t1.Font = Enum.Font.GothamBold; t1.TextSize = 13; t1.TextXAlignment = Enum.TextXAlignment.Left
		t1.TextColor3 = borderCol or Color3.new(1, 1, 1); t1.Text = title; t1.TextTruncate = Enum.TextTruncate.AtEnd; t1.Parent = row

		local t2 = Instance.new("TextLabel")
		t2.Position = UDim2.fromOffset(xOff, 26); t2.Size = UDim2.new(1, -(xOff + rightPad), 0, 22)
		t2.BackgroundTransparency = 1; t2.Font = Enum.Font.GothamMedium; t2.TextSize = 11; t2.TextXAlignment = Enum.TextXAlignment.Left
		t2.TextColor3 = Color3.fromRGB(190, 202, 222); t2.TextWrapped = true; t2.Text = subtitle; t2.Parent = row

		if btnLabel and onClick then
			local bw = if hasTwoBtns then 68 else 88
			local b = Instance.new("TextButton")
			b.AnchorPoint = Vector2.new(1, 0.5); b.Position = UDim2.new(1, -8, 0.5, 0); b.Size = UDim2.fromOffset(bw, 38)
			b.BackgroundColor3 = btnCol or Color3.fromRGB(52, 118, 210); b.BorderSizePixel = 0
			b.Font = Enum.Font.GothamBold; b.TextSize = 12; b.TextColor3 = Color3.new(1, 1, 1); b.Text = btnLabel
			makeCorner(b, UDim.new(0, 7)); b.Parent = row
			b.Activated:Connect(onClick)
		end

		if hasTwoBtns and btn2Label and onClick2 then
			local b2 = Instance.new("TextButton")
			b2.AnchorPoint = Vector2.new(1, 0.5); b2.Position = UDim2.new(1, -82, 0.5, 0); b2.Size = UDim2.fromOffset(64, 38)
			b2.BackgroundColor3 = btn2Col or Color3.fromRGB(160, 74, 42); b2.BorderSizePixel = 0
			b2.Font = Enum.Font.GothamBold; b2.TextSize = 11; b2.TextColor3 = Color3.new(1, 1, 1); b2.Text = btn2Label
			makeCorner(b2, UDim.new(0, 7)); b2.Parent = row
			b2.Activated:Connect(onClick2)
		end
	end

	local function renderModal()
		if not modal.Visible or not profileState then return end
		clearBody()
		modalClose.Text = I18n.t(currentLang, "lbl_close")

		if activeModalMode == "bag" then
			modalTitle.Text = I18n.t(currentLang, "btn_bag")
			local st = profileState.stats or {}
			addModalRow(
				string.format("ATK %d · DEF %d · CRIT %d%%", st.atk or 0, st.def or 0, st.crit or 0),
				string.format("MaxHP %d · MaxMP %d · %s: %d · %s: F%d", st.maxHp or 0, st.maxMp or 0, I18n.t(currentLang, "lbl_gold"), profileState.gold or 0, I18n.t(currentLang, "lbl_best_tower"), profileState.towerBestFloor or 0),
				I18n.t(currentLang, "lbl_rank"), Color3.fromRGB(126, 58, 214),
				function()
					activeModalMode = "leaderboard"
					actionRemote:FireServer({ action = "get_leaderboard" })
					renderModal()
				end,
				nil, nil, Color3.fromRGB(246, 212, 120),
				if AudioController.isBgmEnabled() then I18n.t(currentLang, "lbl_bgm_on") else I18n.t(currentLang, "lbl_bgm_off"),
				if AudioController.isBgmEnabled() then Color3.fromRGB(46, 114, 88) else Color3.fromRGB(84, 62, 68),
				function()
					AudioController.toggleBgm()
					renderModal()
				end
			)
			for _, slot in ItemsData.SLOTS do
				local eq = profileState.equipped and profileState.equipped[slot]
				if eq then
					local nm = (if currentLang == "ko" then eq.nameKo else eq.nameEn) .. (if (eq.reinforce or 0) > 0 then (" +" .. tostring(eq.reinforce)) else "")
					addModalRow(
						"[" .. I18n.t(currentLang, "slot_" .. slot) .. "] " .. nm,
						string.format("ATK+%d DEF+%d HP+%d MP+%d", eq.atk or 0, eq.def or 0, eq.hp or 0, eq.mp or 0),
						I18n.t(currentLang, "lbl_active"), Color3.fromRGB(48, 72, 54), function() end,
						eq.atlasCol, eq.atlasRow, ItemsData.RARITY_COLOR[eq.rarity]
					)
				end
			end
			for _, item in profileState.inventory or {} do
				local nm = if currentLang == "ko" then item.nameKo else item.nameEn
				addModalRow(
					nm,
					string.format("[%s] ATK+%d DEF+%d HP+%d (%dG)", I18n.t(currentLang, "slot_" .. item.slot), item.atk or 0, item.def or 0, item.hp or 0, item.sellGold or 0),
					I18n.t(currentLang, "lbl_equip"), Color3.fromRGB(42, 132, 82),
					function() actionRemote:FireServer({ action = "equip", uid = item.uid }) end,
					item.atlasCol, item.atlasRow, ItemsData.RARITY_COLOR[item.rarity],
					I18n.t(currentLang, "lbl_sell"), Color3.fromRGB(178, 86, 38),
					function() actionRemote:FireServer({ action = "sell", uid = item.uid }) end
				)
			end
		elseif activeModalMode == "leaderboard" then
			modalTitle.Text = I18n.t(currentLang, "lbl_leaderboard")
			addModalRow(
				I18n.t(currentLang, "btn_bag"),
				I18n.t(currentLang, "lbl_best_tower") .. ": F" .. tostring(profileState.towerBestFloor or 0),
				"← " .. I18n.t(currentLang, "btn_bag"), Color3.fromRGB(64, 78, 108),
				function()
					activeModalMode = "bag"
					renderModal()
				end,
				nil, nil, Color3.fromRGB(192, 132, 252)
			)
			for idx, entry in leaderboardEntries do
				local medal = if idx == 1 then "#1 ★ " elseif idx == 2 then "#2 ★ " elseif idx == 3 then "#3 ★ " else ("#" .. tostring(idx) .. " ")
				addModalRow(
					medal .. tostring(entry.name or "Hero"),
					string.format("%s: F%d  ·  Lv.%d", I18n.t(currentLang, "lbl_best_tower"), entry.floor or 0, entry.level or 1),
					nil, nil, nil, nil, nil,
					if idx == 1 then Color3.fromRGB(250, 204, 21) else Color3.fromRGB(128, 148, 192)
				)
			end
		elseif activeModalMode == "altar" then
			modalTitle.Text = I18n.t(currentLang, "npc_celia")
			local specs = {
				{ stat = "hp", field = "altarHp", key = "altar_hp", col = Color3.fromRGB(216, 68, 82) },
				{ stat = "atk", field = "altarAtk", key = "altar_atk", col = Color3.fromRGB(244, 158, 48) },
				{ stat = "crit", field = "altarCrit", key = "altar_crit", col = Color3.fromRGB(88, 204, 255) },
			}
			for _, sp in specs do
				local lv = profileState[sp.field] or 0
				local cost = 60 + lv * 50
				local maxed = lv >= 5
				addModalRow(
					string.format("%s (Lv.%d/5)", I18n.t(currentLang, sp.key), lv),
					if maxed then I18n.t(currentLang, "lbl_maxed") else string.format("Cost: %d %s · %s", cost, I18n.t(currentLang, "lbl_gold"), I18n.t(currentLang, "lbl_free_tag")),
					if maxed then I18n.t(currentLang, "lbl_maxed") else I18n.t(currentLang, "lbl_bless"),
					if maxed then Color3.fromRGB(58, 66, 82) else sp.col,
					function()
						if not maxed then
							actionRemote:FireServer({ action = "upgrade_altar", stat = sp.stat })
						end
					end,
					nil, nil, sp.col
				)
			end
		elseif activeModalMode == "armory" then
			modalTitle.Text = I18n.t(currentLang, "npc_gawain")
			for _, cid in { "barbarian", "sorceress", "amazon" } do
				local cls = ClassesData[cid]
				local isCur = profileState.activeClass == cid
				addModalRow(
					I18n.t(currentLang, cls.i18nKey),
					I18n.t(currentLang, cls.descKey),
					if isCur then I18n.t(currentLang, "lbl_active") else I18n.t(currentLang, "lbl_switch_class"),
					if isCur then Color3.fromRGB(58, 66, 82) else cls.accent,
					function() actionRemote:FireServer({ action = "switch_class", classId = cid }) end,
					nil, nil, cls.accent
				)
			end
		elseif activeModalMode == "shop" then
			modalTitle.Text = I18n.t(currentLang, "npc_grimli")
			addModalRow(I18n.t(currentLang, "pot_hp") .. " (35G)", "Restores 45% HP", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(200, 48, 56), function() actionRemote:FireServer({ action = "buy_potion", kind = "hp" }) end, 2, 3)
			addModalRow(I18n.t(currentLang, "pot_mp") .. " (35G)", "Restores 55% MP", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(48, 118, 224), function() actionRemote:FireServer({ action = "buy_potion", kind = "mp" }) end, 3, 3)
			local wpn = profileState.equipped and profileState.equipped.weapon
			local rlv = (wpn and wpn.reinforce) or 0
			local rcost = 80 + rlv * 65
			addModalRow(I18n.t(currentLang, "lbl_reinforce") .. string.format(" (+%d -> +%d)", rlv, rlv + 1), string.format("Cost: %d Gold", rcost), I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(214, 132, 28), function() actionRemote:FireServer({ action = "reinforce_weapon" }) end, 1, 0)
		elseif activeModalMode == "bank" then
			modalTitle.Text = I18n.t(currentLang, "npc_elwin")
			addModalRow(I18n.t(currentLang, "lbl_gold") .. ": " .. tostring(profileState.gold or 0), I18n.t(currentLang, "lbl_bank_gold") .. ": " .. tostring(profileState.bankGold or 0), I18n.t(currentLang, "lbl_deposit"), Color3.fromRGB(204, 152, 28), function() actionRemote:FireServer({ action = "bank_deposit" }) end)
			addModalRow(I18n.t(currentLang, "lbl_bank_gold") .. ": " .. tostring(profileState.bankGold or 0), "Safe Gold Vault", I18n.t(currentLang, "lbl_withdraw"), Color3.fromRGB(56, 128, 204), function() actionRemote:FireServer({ action = "bank_withdraw" }) end)
		elseif activeModalMode == "tavern" then
			modalTitle.Text = I18n.t(currentLang, "npc_balian")
			addModalRow(I18n.t(currentLang, "lbl_rest"), I18n.t(currentLang, "lbl_free_tag"), "OK", Color3.fromRGB(34, 158, 92), function()
				actionRemote:FireServer({ action = "tavern_rest" })
				modal.Visible = false
			end)
		elseif activeModalMode == "warp_plaza" then
			modalTitle.Text = I18n.t(currentLang, "npc_malfuon")
			addModalRow(I18n.t(currentLang, "prompt_warp_boss"), I18n.t(currentLang, "boss_pad_title") .. " + " .. I18n.t(currentLang, "tower_pad_title"), "WARP", Color3.fromRGB(147, 51, 234), function()
				coopRemote:FireServer({ action = "warp_plaza" })
				modal.Visible = false
			end)
		end
	end

	-- Button Connections
	bagBtn.Activated:Connect(function()
		activeModalMode = "bag"
		modal.Visible = not modal.Visible
		renderModal()
	end)
	townBtn.Activated:Connect(function()
		coopRemote:FireServer({ action = "warp_town" })
	end)
	nearbyJoinBtn.Activated:Connect(function()
		nearbyBanner.Visible = false
		coopRemote:FireServer({ action = "join_nearby_tower" })
	end)
	startNowBtn.Activated:Connect(function()
		coopRemote:FireServer({ action = "start_now" })
	end)
	leaveLobBtn.Activated:Connect(function()
		lobbyCard.Visible = false
		coopRemote:FireServer({ action = "leave_lobby" })
	end)
	nextFloorBtn.Activated:Connect(function()
		interCard.Visible = false
		coopRemote:FireServer({ action = "tower_vote_next" })
	end)
	extractBtn.Activated:Connect(function()
		interCard.Visible = false
		coopRemote:FireServer({ action = "tower_vote_extract" })
	end)

	local function refreshInputMode()
		local isTouch = UserInputService.PreferredInput == Enum.PreferredInput.Touch
		for _, k in { kBasic, kS1, kS2, kS3, kDash } do k.Visible = not isTouch end
	end

	local function refreshSkillIcons(classId: string)
		local cls = ClassesData[classId] or ClassesData.barbarian
		setAtlasIcon(iBasic, "atlas_skills_v1", cls.skills.basic.atlasCol, cls.skills.basic.atlasRow)
		setAtlasIcon(iS1, "atlas_skills_v1", cls.skills.s1.atlasCol, cls.skills.s1.atlasRow)
		setAtlasIcon(iS2, "atlas_skills_v1", cls.skills.s2.atlasCol, cls.skills.s2.atlasRow)
		setAtlasIcon(iS3, "atlas_skills_v1", cls.skills.s3.atlasCol, cls.skills.s3.atlasRow)
	end

	local function refreshLabels()
		bagBtn.Text = I18n.t(currentLang, "btn_bag")
		townBtn.Text = I18n.t(currentLang, "btn_town")
		langBtn.Text = I18n.t(currentLang, "lang_toggle")
		nearbyJoinBtn.Text = I18n.t(currentLang, "coop_join_btn")
		startNowBtn.Text = I18n.t(currentLang, "coop_ready_btn")
		leaveLobBtn.Text = I18n.t(currentLang, "coop_leave_btn")
		nextFloorBtn.Text = I18n.t(currentLang, "tower_next_btn")
		extractBtn.Text = I18n.t(currentLang, "tower_extract_btn")
		SpriteView.setLanguage(currentLang)
		refreshInputMode()
		renderModal()
	end

	langBtn.Activated:Connect(function()
		currentLang = if currentLang == "en" then "ko" else "en"
		refreshLabels()
	end)
	UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(refreshInputMode)

	-- Remote Handlers
	stateRemote.OnClientEvent:Connect(function(st: any)
		profileState = st
		refreshSkillIcons(st.activeClass or "barbarian")
		renderModal()
	end)
	npcRemote.OnClientEvent:Connect(function(payload: any)
		if type(payload) == "table" and payload.action then
			AudioController.playSfx("sfx_npc", 0.48)
			activeModalMode = tostring(payload.action)
			modal.Visible = true
			renderModal()
		end
	end)
	toastRemote.OnClientEvent:Connect(function(payload: any)
		if type(payload) ~= "table" then return end
		if payload.kind == "levelup" then
			AudioController.playSfx("sfx_levelup", 0.60)
			showToast(I18n.t(currentLang, "toast_levelup") .. " Lv." .. tostring(payload.level))
			local r = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
			if r then SpriteView.spawnBillboardVfx(r.Position, "vfx_levelup_pillar", 10, 1.0, Color3.fromRGB(255, 224, 108)) end
		elseif payload.kind == "loot" and payload.item then
			AudioController.playSfx("sfx_loot", 0.52)
			local nm = if currentLang == "ko" then payload.item.nameKo else payload.item.nameEn
			showToast(I18n.t(currentLang, "toast_loot") .. " " .. nm)
		elseif payload.kind == "rested" then
			AudioController.playSfx("sfx_heal", 0.55)
			showToast(I18n.t(currentLang, "toast_rested"))
		elseif payload.kind == "reinforced" then
			AudioController.playSfx("sfx_levelup", 0.52)
			showToast(I18n.t(currentLang, "toast_reinforced") .. " (+" .. tostring(payload.level) .. ")")
		elseif payload.kind == "altar" then
			AudioController.playSfx("sfx_heal", 0.58)
			showToast(I18n.t(currentLang, "toast_altar") .. " (Lv." .. tostring(payload.level) .. ")")
		elseif payload.kind == "sold" then
			AudioController.playSfx("sfx_loot", 0.45)
			showToast(I18n.t(currentLang, "toast_sold") .. " +" .. tostring(payload.gold) .. "G")
		elseif payload.kind == "quest_clear" then
			AudioController.playSfx("sfx_levelup", 0.60)
			showToast(string.format("%s (+%dG, +%dXP)", I18n.t(currentLang, "toast_quest_clear"), payload.gold or 0, payload.xp or 0))
		elseif payload.kind == "leaderboard_data" and type(payload.entries) == "table" then
			leaderboardEntries = payload.entries
			if modal.Visible and activeModalMode == "leaderboard" then
				renderModal()
			end
		elseif payload.kind == "no_gold" then
			showToast(I18n.t(currentLang, "toast_no_gold"))
		end
	end)

	local nearbyHideAt = 0
	local lobbyHideAt = 0
	coopRemote.OnClientEvent:Connect(function(payload: any)
		if type(payload) ~= "table" then return end
		local k = payload.kind
		if k == "camera_snap" then
			AudioController.playSfx("sfx_teleport", 0.48)
			CameraRig.snap()
			lobbyCard.Visible = false
			nearbyBanner.Visible = false
		elseif k == "sfx" and type(payload.key) == "string" then
			AudioController.playSfx(payload.key, 0.56)
		elseif k == "lobby_status" then
			local modeTitle = if payload.mode == "lucian" then I18n.t(currentLang, "boss_lucian") else I18n.t(currentLang, "tower_pad_title")
			lobbyTxt.Text = string.format("%s  (%d/%d)  ·  %ds", modeTitle, payload.count or 1, payload.max or 4, payload.rem or 0)
			lobbyCard.Visible = true
			lobbyHideAt = os.clock() + 1.8
		elseif k == "nearby_tower_recruit" then
			nearbyTxt.Text = string.format("%s (%d/4 · %ds)\n%s", tostring(payload.leader or "Hero"), payload.count or 1, payload.rem or 0, I18n.t(currentLang, "coop_nearby_banner"))
			nearbyBanner.Visible = true
			nearbyHideAt = os.clock() + 2.0
		elseif k == "boss_intro" then
			showToast(I18n.t(currentLang, "boss_lucian_quote"))
		elseif k == "boss_victory" then
			AudioController.playSfx("sfx_levelup", 0.62)
			showToast(I18n.t(currentLang, "boss_victory"))
		elseif k == "tower_floor" then
			interCard.Visible = false
			showToast(I18n.t(currentLang, "tower_floor_hdr") .. " " .. tostring(payload.floor))
		elseif k == "tower_intermission" then
			AudioController.playSfx("sfx_levelup", 0.56)
			interTitle.Text = string.format("%s %d — %s", I18n.t(currentLang, "tower_floor_hdr"), payload.floor or 1, I18n.t(currentLang, "tower_clear_title"))
			interCard.Visible = true
		elseif k == "session_end" then
			interCard.Visible = false
			if payload.reason == "defeat" then
				AudioController.playSfx("sfx_death", 0.56)
				showToast(I18n.t(currentLang, "boss_defeat"))
			end
		end
	end)

	local hitSfxFlip = false
	combatRemote.OnClientEvent:Connect(function(payload: any)
		SpriteView.handleCombatEvent(payload)
		if type(payload) == "table" and payload.kind == "hit" and typeof(payload.pos) == "Vector3" then
			local isCrit = payload.crit == true
			spawnDamageNumber(payload.pos, payload.dmg or 0, isCrit)
			CameraRig.shake(if isCrit then 0.50 else 0.20)
			hitSfxFlip = not hitSfxFlip
			AudioController.playSfx(if hitSfxFlip then "sfx_hit1" else "sfx_hit2", if isCrit then 0.58 else 0.44)
		end
	end)

	refreshLabels()
	actionRemote:FireServer({ action = "request_state" })

	-- Live RenderStepped HUD update
	local lastShownClass = ""
	RunService.RenderStepped:Connect(function()
		local nowClk = os.clock()
		if nearbyBanner.Visible and nowClk > nearbyHideAt then nearbyBanner.Visible = false end
		if lobbyCard.Visible and nowClk > lobbyHideAt then lobbyCard.Visible = false end

		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then return end

		local clsId = (root:GetAttribute("Cls") :: string?) or "barbarian"
		if clsId ~= lastShownClass then
			lastShownClass = clsId
			refreshSkillIcons(clsId)
		end

		local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
		local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(80, 1, 0)
		local pq = (root:GetAttribute("PQ") :: Vector2?) or Vector2.zero
		local cd1 = (root:GetAttribute("CD1") :: Vector3?) or Vector3.zero
		local cd2 = (root:GetAttribute("CD2") :: Vector3?) or Vector3.zero
		local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero

		local hp = math.floor(v.X)
		local maxHp = math.max(1, math.floor(v.Y))
		local mp = math.floor(v.Z)
		local maxMp = math.max(1, math.floor(v2.X))
		local lv = math.max(1, math.floor(v2.Y + 0.5))
		local slot = math.floor(v2.Z + 0.5)

		hdrLbl.Text = string.format("%s  ·  Lv.%d", I18n.t(currentLang, "cls_" .. clsId), lv)
		local z = WorldConfig.getZoneAt(root.Position)
		zoneLbl.Text = I18n.t(currentLang, z.i18nKey)

		hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
		hpTxt.Text = string.format("HP %d / %d", hp, maxHp)
		mpFill.Size = UDim2.fromScale(math.clamp(mp / maxMp, 0, 1), 1)
		mpTxt.Text = string.format("MP %d / %d", mp, maxMp)

		if profileState then
			local xpn = math.max(1, profileState.xpNext or 100)
			xpFill.Size = UDim2.fromScale(math.clamp((profileState.xp or 0) / xpn, 0, 1), 1)
			xpTxt.Text = string.format("XP %d / %d", profileState.xp or 0, xpn)
			goldLbl.Text = string.format("%s: %d  ·  %s: F%d", I18n.t(currentLang, "lbl_gold"), profileState.gold or 0, I18n.t(currentLang, "lbl_best_tower"), profileState.towerBestFloor or 0)

			local qStep = profileState.questStep or 1
			qHdrLbl.Text = I18n.t(currentLang, "q_title") .. string.format(" (%d/3)", math.min(3, qStep))
			if qStep == 1 then
				qDescLbl.Text = string.format("%s (%d/3)", I18n.t(currentLang, "q_step1"), math.min(3, profileState.questKills or 0))
			elseif qStep == 2 then
				qDescLbl.Text = I18n.t(currentLang, "q_step2")
			elseif qStep == 3 then
				qDescLbl.Text = I18n.t(currentLang, "q_step3")
			else
				qHdrLbl.Text = I18n.t(currentLang, "q_title") .. " ✓"
				qDescLbl.Text = I18n.t(currentLang, "q_done")
			end
		end

		-- Downed / Revive Progress Gauge
		local rp = (root:GetAttribute("RP") :: number?) or 0
		if hp <= 0 or rp > 0.01 then
			reviveCard.Visible = true
			local pct = math.clamp(rp / 2.2, 0, 1)
			reviveFill.Size = UDim2.fromScale(pct, 1)
			reviveLbl.Text = if rp > 0.05 then string.format("%s (%d%%)", I18n.t(currentLang, "coop_reviving"), math.floor(pct * 100)) else I18n.t(currentLang, "coop_downed")
		else
			reviveCard.Visible = false
		end

		-- Potion counts on buttons
		kPotHp.Text = "x" .. tostring(math.floor(pq.X + 0.5))
		kPotMp.Text = "x" .. tostring(math.floor(pq.Y + 0.5))
		kPotHp.Visible = true; kPotMp.Visible = true

		-- Skill Cooldowns
		local now = time()
		local function updCd(lbl: TextLabel, readyAt: number)
			local rem = readyAt - now
			if rem > 0.05 then lbl.Visible = true; lbl.Text = string.format("%.1f", rem) else lbl.Visible = false end
		end
		updCd(cdBasic, cd1.X)
		updCd(cdS1, cd1.Y)
		updCd(cdS2, cd1.Z)
		updCd(cdS3, cd2.X)
		updCd(cdDash, cd2.Y)
		updCd(cdPotHp, cd2.Z)
		updCd(cdPotMp, cd3.X)

		-- Boss HP Bar when a Boss is active in player's SessionSlot
		local foundBoss: BasePart? = nil
		local foundBossModel: Model? = nil
		local enemies = workspace:FindFirstChild("Enemies")
		if enemies and slot > 0 then
			for _, em in enemies:GetChildren() do
				local er = em:FindFirstChild("HumanoidRootPart") :: BasePart?
				if er and er:GetAttribute("IsBoss") == true and (er:GetAttribute("SessionSlot") or 0) == slot and ((er:GetAttribute("Hp") :: number?) or 0) > 0 then
					foundBoss = er
					foundBossModel = em :: Model
					break
				end
			end
		end
		if foundBoss and foundBossModel then
			bossBar.Visible = true
			local ik = foundBossModel:GetAttribute("I18nKey") :: string?
			bossNameLbl.Text = if ik then I18n.t(currentLang, ik) else foundBossModel.Name
			local bhp = math.floor((foundBoss:GetAttribute("Hp") :: number?) or 0)
			local bmhp = math.max(1, math.floor((foundBoss:GetAttribute("MaxHp") :: number?) or 1))
			bossHpFill.Size = UDim2.fromScale(math.clamp(bhp / bmhp, 0, 1), 1)
			bossHpTxt.Text = string.format("%d / %d", bhp, bmhp)
		else
			bossBar.Visible = false
		end
	end)
end

return HudController
