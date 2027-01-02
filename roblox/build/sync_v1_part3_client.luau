local ChangeHistoryService = game:GetService('ChangeHistoryService')
local ReplicatedStorage = game:GetService('ReplicatedStorage')
local ServerScriptService = game:GetService('ServerScriptService')
local StarterPlayer = game:GetService('StarterPlayer')
local StarterPlayerScripts = StarterPlayer:WaitForChild('StarterPlayerScripts')

local function getRoot(name)
	if name == 'ReplicatedStorage' then return ReplicatedStorage
	elseif name == 'ServerScriptService' then return ServerScriptService
	elseif name == 'StarterPlayerScripts' then return StarterPlayerScripts end
	error('Unknown root: ' .. name)
end

local function ensureFolder(parent, path)
	if path == '' then return parent end
	local cur = parent
	for seg in string.gmatch(path, '[^/]+') do
		local nxt = cur:FindFirstChild(seg)
		if not nxt then
			nxt = Instance.new('Folder')
			nxt.Name = seg
			nxt.Parent = cur
		end
		cur = nxt
	end
	return cur
end

local function upsert(rootName, subPath, name, className, source, runContext)
	local parent = ensureFolder(getRoot(rootName), subPath)
	local existing = parent:FindFirstChild(name)
	if existing and existing.ClassName ~= className then
		existing:Destroy()
		existing = nil
	end
	local inst = existing or Instance.new(className)
	inst.Name = name
	if runContext then inst.RunContext = runContext end
	inst.Source = source
	inst.Parent = parent
	return inst
end

upsert('StarterPlayerScripts', '', 'AreaMood', 'ModuleScript', [=====[
--!strict
-- StarterPlayerScripts/AreaMood (ModuleScript)
-- Smoothly switches between the 5 HD-2D zone lighting moods as the player explores Elwin -> Wilds -> Red Glass -> Boss/Tower

local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local LookConfig = require(Shared:WaitForChild("LookConfig"))

local AreaMood = {}
local currentMood = ""

local function ensureEffect(className: string, name: string): Instance
	local existing = Lighting:FindFirstChild(name)
	if existing and existing.ClassName == className then return existing end
	if existing then existing:Destroy() end
	local inst = Instance.new(className)
	inst.Name = name
	inst.Parent = Lighting
	return inst
end

function AreaMood.apply(moodName: string)
	if moodName == currentMood then return end
	currentMood = moodName
	local mood = (LookConfig :: any)[moodName] or LookConfig.ElwinTown
	for prop, val in mood.lighting do
		pcall(function() (Lighting :: any)[prop] = val end)
	end

	local bloom = ensureEffect("BloomEffect", "LookBloom") :: BloomEffect
	bloom.Enabled = true
	for prop, val in mood.bloom do (bloom :: any)[prop] = val end

	local dof = ensureEffect("DepthOfFieldEffect", "LookDepthOfField") :: DepthOfFieldEffect
	dof.Enabled = true
	for prop, val in mood.dof do (dof :: any)[prop] = val end

	local grade = ensureEffect("ColorCorrectionEffect", "LookColorCorrection") :: ColorCorrectionEffect
	grade.Enabled = true
	for prop, val in mood.grade do (grade :: any)[prop] = val end
end

return AreaMood

]=====], nil)
upsert('StarterPlayerScripts', '', 'CameraRig', 'ModuleScript', [=====[
--!strict
-- StarterPlayerScripts/CameraRig (ModuleScript)
-- Zone-aware HD-2D Narrow-FOV Perspective Camera + AreaMood trigger + Warp Snap + Combat Shake

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local WorldConfig = require(Shared:WaitForChild("WorldConfig"))
local AreaMood = require(script.Parent:WaitForChild("AreaMood"))
local AudioController = require(script.Parent:WaitForChild("AudioController"))

local CameraRig = {}

local BIND_NAME = "SNSHero_HD2DCamera"
local focusPos: Vector3? = nil
local curPitch = 34
local curDist = 64
local snapping = false
local shakeAmount = 0
local shakePhase = 0
local activeZoneId = "elwin_town"

function CameraRig.snap()
	snapping = true
end

function CameraRig.shake(amount: number)
	shakeAmount = math.max(shakeAmount, amount)
end

function CameraRig.getActiveZoneId(): string
	return activeZoneId
end

local function computeBackVector(pitchDeg: number): Vector3
	local pitch = math.rad(pitchDeg)
	return Vector3.new(0, math.sin(pitch), math.cos(pitch))
end

function CameraRig.start()
	local player = Players.LocalPlayer

	RunService:BindToRenderStep(BIND_NAME, Enum.RenderPriority.Camera.Value + 1, function(dt: number)
		local camera = workspace.CurrentCamera
		if not camera then return end

		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			local zone = WorldConfig.getZoneAt(root.Position)
			activeZoneId = zone.id
			AreaMood.apply(zone.mood)
			if zone.ostKey and AssetIds.Audio and AssetIds.Audio[zone.ostKey] then
				AudioController.setZoneTrack(AssetIds.Audio[zone.ostKey])
			end

			local targetPitch = zone.camPitch or 34
			local targetDist = zone.camDist or 64
			if snapping then
				curPitch = targetPitch
				curDist = targetDist
			else
				local alpha = 1 - math.exp(-4.5 * dt)
				curPitch += (targetPitch - curPitch) * alpha
				curDist += (targetDist - curDist) * alpha
			end

			local target = Vector3.new(root.Position.X, 2.2, root.Position.Z)
			if snapping or not focusPos or (focusPos - target).Magnitude > 45 then
				snapping = false
				focusPos = target
			else
				focusPos = focusPos:Lerp(target, 1 - math.exp(-8.5 * dt))
			end
		end

		local lookAt = focusPos or Vector3.new(0, 2.2, 8)
		local shakeOffset = Vector3.zero
		if shakeAmount > 0.01 then
			shakePhase += dt * 55
			shakeOffset = Vector3.new(math.sin(shakePhase) * shakeAmount, math.cos(shakePhase * 1.3) * shakeAmount * 0.6, 0)
			shakeAmount = math.max(0, shakeAmount - dt * 5.5)
		end

		camera.CameraType = Enum.CameraType.Scriptable
		camera.FieldOfView = 26
		local back = computeBackVector(curPitch)
		local eye = lookAt + back * curDist + shakeOffset
		camera.CFrame = CFrame.lookAt(eye, lookAt + shakeOffset * 0.35)
		camera.Focus = CFrame.new(lookAt)

		local dof = Lighting:FindFirstChild("LookDepthOfField") :: DepthOfFieldEffect?
		if dof then dof.FocusDistance = curDist end
	end)
end

return CameraRig

]=====], nil)
upsert('StarterPlayerScripts', '', 'AimDriver', 'ModuleScript', [=====[
--!strict
-- StarterPlayerScripts/AimDriver (ModuleScript)
-- Feeds Server Authority GameplayContext.AimDir (Scriptable Direction2D binding)
-- Pure Luau math.sqrt (no math.hypot) & compact HRP attributes

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local WorldConfig = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("WorldConfig"))

local AimDriver = {}

function AimDriver.start()
	local player = Players.LocalPlayer
	local binding: InputBinding? = nil

	task.spawn(function()
		local ctx = player:WaitForChild("GameplayContext", 20)
		local act = ctx and ctx:WaitForChild("AimDir", 10)
		local b = act and act:WaitForChild("ScriptableBinding", 10)
		if b and b:IsA("InputBinding") then
			binding = b
		end
	end)

	RunService.RenderStepped:Connect(function()
		if not binding then return end
		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then return end

		local pref = UserInputService.PreferredInput
		local f = (root:GetAttribute("F") :: Vector2?) or Vector2.new(1, 0)
		local aimVec = f

		if pref == Enum.PreferredInput.KeyboardAndMouse then
			local cam = workspace.CurrentCamera
			if cam then
				local mouseLoc = UserInputService:GetMouseLocation()
				local ray = cam:ViewportPointToRay(mouseLoc.X, mouseLoc.Y)
				if math.abs(ray.Direction.Y) > 0.001 then
					local t = (root.Position.Y - ray.Origin.Y) / ray.Direction.Y
					if t > 0 and t < 400 then
						local hit = ray.Origin + ray.Direction * t
						local dx = hit.X - root.Position.X
						local dz = hit.Z - root.Position.Z
						local m = math.sqrt(dx * dx + dz * dz)
						if m > 0.25 then
							aimVec = Vector2.new(dx / m, dz / m)
						end
					end
				end
			end
		else
			local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.zero
			local slot = math.floor(v2.Z + 0.5)
			local enemies = workspace:FindFirstChild("Enemies")
			local bestDist = 32
			if enemies then
				for _, em in enemies:GetChildren() do
					local eroot = em:FindFirstChild("HumanoidRootPart") :: BasePart?
					if not eroot then continue end
					local eslot = (eroot:GetAttribute("SessionSlot") or 0)
					if eslot ~= slot and not (eroot:GetAttribute("IsDummy") == true and WorldConfig.isOpenSlot(slot)) then continue end
					if ((eroot:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
					local dx = eroot.Position.X - root.Position.X
					local dz = eroot.Position.Z - root.Position.Z
					local d = math.sqrt(dx * dx + dz * dz)
					if d > 0.2 and d < bestDist then
						bestDist = d
						aimVec = Vector2.new(dx / d, dz / d)
					end
				end
			end
		end

		if aimVec.Magnitude > 0.01 then
			aimVec = aimVec.Unit
			pcall(function()
				(binding :: any):Fire(aimVec)
			end)
		end
	end)
end

return AimDriver

]=====], nil)
upsert('StarterPlayerScripts', '', 'AudioController', 'ModuleScript', [=====[
--!strict
-- StarterPlayerScripts/AudioController (ModuleScript)
-- Modern Roblox Audio API (AudioPlayer + Wire + AudioDeviceOutput) for Zone BGM + 6-Channel Polyphonic SFX

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))

local AudioController = {}

local BGM_VOL = 0.28
local SFX_POOL_SIZE = 6

local bgmPlayer: AudioPlayer? = nil
local sfxPool: { AudioPlayer } = {}
local sfxCursor = 1
local currentTrackUri = ""
local bgmEnabled = true
local trackSeq = 0

function AudioController.start()
	pcall(function()
		SoundService.DefaultListenerLocation = Enum.ListenerLocation.Character
	end)
	local ok = pcall(function()
		local old = SoundService:FindFirstChild("SNSHeroAudioAPI")
		if old then old:Destroy() end

		local folder = Instance.new("Folder")
		folder.Name = "SNSHeroAudioAPI"
		folder.Parent = SoundService

		local output = Instance.new("AudioDeviceOutput")
		output.Name = "MainOutput"
		output.Parent = folder

		local bgm = Instance.new("AudioPlayer")
		bgm.Name = "ZoneBGM"
		bgm.Looping = true
		bgm.Volume = BGM_VOL
		bgm.Parent = folder

		local bgmWire = Instance.new("Wire")
		bgmWire.SourceInstance = bgm
		bgmWire.TargetInstance = output
		bgmWire.Parent = folder
		bgmPlayer = bgm

		table.clear(sfxPool)
		for i = 1, SFX_POOL_SIZE do
			local sp = Instance.new("AudioPlayer")
			sp.Name = "SfxSlot_" .. tostring(i)
			sp.Looping = false
			sp.Volume = 0.55
			sp.Parent = folder

			local sw = Instance.new("Wire")
			sw.SourceInstance = sp
			sw.TargetInstance = output
			sw.Parent = folder
			table.insert(sfxPool, sp)
		end
	end)
	if not ok then
		warn("[AudioController] Audio API init skipped")
	end
end

function AudioController.isBgmEnabled(): boolean
	return bgmEnabled
end

function AudioController.toggleBgm(): boolean
	bgmEnabled = not bgmEnabled
	if bgmPlayer then
		local p = bgmPlayer :: AudioPlayer
		pcall(function()
			TweenService:Create(p, TweenInfo.new(0.25), { Volume = if bgmEnabled then BGM_VOL else 0 }):Play()
		end)
	end
	return bgmEnabled
end

function AudioController.setZoneTrack(assetUri: string)
	if assetUri == "" or assetUri == currentTrackUri or not bgmPlayer then return end
	currentTrackUri = assetUri
	trackSeq += 1
	local mySeq = trackSeq
	local p = bgmPlayer :: AudioPlayer

	task.spawn(function()
		pcall(function()
			if p.IsPlaying then
				local fadeOut = TweenService:Create(p, TweenInfo.new(0.35), { Volume = 0 })
				fadeOut:Play()
				task.wait(0.36)
			end
			if trackSeq ~= mySeq then return end
			p.Asset = assetUri
			p.TimePosition = 0
			p.Volume = 0
			p:Play()
			if bgmEnabled then
				TweenService:Create(p, TweenInfo.new(0.55), { Volume = BGM_VOL }):Play()
			end
		end)
	end)
end

function AudioController.playSfx(sfxKey: string, volume: number?)
	if #sfxPool == 0 then return end
	local uri = AssetIds.Audio and AssetIds.Audio[sfxKey]
	if not uri or uri == "" then return end
	local slot = sfxPool[sfxCursor]
	sfxCursor = (sfxCursor % #sfxPool) + 1
	pcall(function()
		slot.Asset = uri
		slot.Volume = volume or 0.52
		slot.TimePosition = 0
		slot:Play()
	end)
end

return AudioController

]=====], nil)
upsert('StarterPlayerScripts', '', 'SpriteView', 'ModuleScript', [=====[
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

]=====], nil)
upsert('StarterPlayerScripts', '', 'HudController', 'ModuleScript', [=====[
--!strict
-- StarterPlayerScripts/HudController (ModuleScript)
-- Phase 2-A + 2-C Commercial Cross-Platform HUD:
--   * High-Contrast Readable Typography across all menus, HUD panels & modals
--   * First-Spawn & Anytime 8-Class Selection Modal with HD 256x256 Class Portraits
--   * One-Click Build Preset Modal ONLY (auto-allocates skills & populates [Q/E/R/F] hotbar)
--   * Elwin Village Training Scarecrow Tutorial Tracker + 3D Golden Guide Beam
--   * Interactive Act 1 Mid-Boss Back-and-Forth RPG Portrait Dialogue Box + Story Codex (EP 1-10)

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))
local I18n = require(Shared:WaitForChild("I18n"))
local ItemsData = require(Shared:WaitForChild("ItemsData"))
local SkillsData = require(Shared:WaitForChild("SkillsData"))
local StoryData = require(Shared:WaitForChild("StoryData"))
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
	local s = Instance.new("UIStroke"); s.Color = col; s.Thickness = thick; s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border; s.Parent = p
end
local SPEAKER_CHIBI_SPRITE: { [string]: string } = {
	kadan = "barbarian",
	gawain = "npc_gawain",
	grimli = "npc_grimli",
	malfuon = "npc_malfuon",
	celia = "npc_celia",
	aleksandar = "paladin",
	elwin = "npc_elwin",
	hercul = "npc_balian",
	fenrir = "frostwolf",
	artus = "boss_artus",
	belphegor = "warlock",
	gorgo = "necrotic_viper",
	bargast = "crimsonraider",
	ignis = "sorceress",
	lucian = "boss_lucian",
	sylva = "amazon",
}

local function setSpeakerPortrait(img: ImageLabel, speaker: string)
	local sk = SPEAKER_CHIBI_SPRITE[speaker] or "barbarian"
	local spec = (AssetIds.Sprites :: any)[sk] or AssetIds.Sprites.barbarian
	local clip = spec and spec.clips and spec.clips.idle
	if clip then
		img.Image = AssetIds.Images[clip.imageKey] or ""
		img.ImageRectSize = Vector2.new(clip.cellW or 256, clip.cellH or 256)
		img.ImageRectOffset = Vector2.zero
	else
		img.Image = ""
	end
end

local function setAtlasIcon(img: ImageLabel, atlasKey: string, col: number, row: number, cellPx: number?)
	local px = cellPx or 128
	img.Image = AssetIds.Images[atlasKey] or ""
	img.ImageRectSize = Vector2.new(px, px)
	img.ImageRectOffset = Vector2.new(col * px, row * px)
end

local function spawnFloatingText(worldPos: Vector3, text: string, color: Color3)
	local anchor = Instance.new("Part")
	anchor.Anchored = true; anchor.CanCollide = false; anchor.CanQuery = false; anchor.CanTouch = false
	anchor.Transparency = 1; anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new((math.random() - 0.5) * 1.6, 3.2, 0)
	anchor.Parent = workspace.CurrentCamera
	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor; bb.AlwaysOnTop = true; bb.Size = UDim2.fromOffset(124, 38); bb.Parent = anchor
	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1); lbl.BackgroundTransparency = 1
	lbl.Font = Enum.Font.GothamBlack; lbl.TextScaled = true
	lbl.TextColor3 = color; lbl.TextStrokeTransparency = 0.08; lbl.Text = text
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
	local storyRemote = remotes:WaitForChild("StoryEvent") :: RemoteEvent

	local playerGui = player:WaitForChild("PlayerGui")
	local old = playerGui:FindFirstChild("SNSHeroHUD")
	if old then old:Destroy() end

	local sg = Instance.new("ScreenGui")
	sg.Name = "SNSHeroHUD"; sg.ResetOnSpawn = false; sg.DisplayOrder = 5
	sg.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets; sg.ClipToDeviceSafeArea = true
	sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	sg.Parent = playerGui

	-- Fullscreen Edge-to-Edge Overlay Gui for Starlight Title Screen & Ending Credits
	local oldTitle = playerGui:FindFirstChild("SNSHeroTitleOverlay")
	if oldTitle then oldTitle:Destroy() end
	local titleSg = Instance.new("ScreenGui")
	titleSg.Name = "SNSHeroTitleOverlay"; titleSg.ResetOnSpawn = false; titleSg.DisplayOrder = 20
	titleSg.IgnoreGuiInset = true; titleSg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	titleSg.Parent = playerGui

	-- ===========================================================
	-- T1. STARLIGHT TITLE SCREEN (Logo / Twinkling Starlight BG / Start Game / Settings)
	-- ===========================================================
	local titleRoot = Instance.new("Frame")
	titleRoot.Name = "TitleScreen"; titleRoot.Size = UDim2.fromScale(1, 1)
	titleRoot.BackgroundColor3 = Color3.fromRGB(7, 10, 22); titleRoot.BorderSizePixel = 0
	titleRoot.Visible = true; titleRoot.Parent = titleSg

	local titleBgImg = Instance.new("ImageLabel")
	titleBgImg.Name = "StarlightKeyArt"; titleBgImg.Size = UDim2.fromScale(1, 1)
	titleBgImg.BackgroundTransparency = 1; titleBgImg.ScaleType = Enum.ScaleType.Crop
	titleBgImg.Image = AssetIds.Images["title_bg_starlight"] or ""
	titleBgImg.ImageTransparency = 0.24; titleBgImg.ZIndex = 1; titleBgImg.Parent = titleRoot

	local titleScrim = Instance.new("Frame")
	titleScrim.Size = UDim2.fromScale(1, 1); titleScrim.BackgroundColor3 = Color3.fromRGB(8, 12, 28)
	titleScrim.BackgroundTransparency = 0.36; titleScrim.BorderSizePixel = 0; titleScrim.ZIndex = 2; titleScrim.Parent = titleRoot
	local scrimGrad = Instance.new("UIGradient")
	scrimGrad.Rotation = 90
	scrimGrad.Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0, Color3.fromRGB(8, 12, 32)),
		ColorSequenceKeypoint.new(0.5, Color3.fromRGB(14, 18, 42)),
		ColorSequenceKeypoint.new(1, Color3.fromRGB(5, 8, 18)),
	})
	scrimGrad.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 0.28),
		NumberSequenceKeypoint.new(0.5, 0.45),
		NumberSequenceKeypoint.new(1, 0.14),
	})
	scrimGrad.Parent = titleScrim

	-- Animated Twinkling Starfield (44 Stars)
	local titleStars: { { frame: Frame, baseY: number, speed: number, phase: number } } = {}
	do
		local rng = Random.new(20261231)
		for i = 1, 44 do
			local sz = rng:NextInteger(2, 6)
			local s = Instance.new("Frame")
			s.Name = "Star_" .. tostring(i)
			s.Size = UDim2.fromOffset(sz, sz)
			s.Position = UDim2.fromScale(rng:NextNumber(0.02, 0.98), rng:NextNumber(0.02, 0.96))
			s.BackgroundColor3 = if (i % 4 == 0) then Color3.fromRGB(255, 232, 148) elseif (i % 3 == 0) then Color3.fromRGB(168, 224, 255) else Color3.fromRGB(255, 255, 255)
			s.BorderSizePixel = 0; s.ZIndex = 3
			makeCorner(s, UDim.new(1, 0)); s.Parent = titleRoot
			table.insert(titleStars, { frame = s, baseY = s.Position.Y.Scale, speed = rng:NextNumber(1.4, 3.8), phase = rng:NextNumber(0, 6.28) })
		end
	end

	-- Official SNSHero Game Logo (KO/EN reactive + gentle float)
	local titleLogo = Instance.new("ImageLabel")
	titleLogo.Name = "GameLogo"; titleLogo.AnchorPoint = Vector2.new(0.5, 0.5)
	titleLogo.Position = UDim2.new(0.5, 0, 0.30, 0); titleLogo.Size = UDim2.new(0.56, 0, 0.30, 0)
	titleLogo.BackgroundTransparency = 1; titleLogo.ScaleType = Enum.ScaleType.Fit; titleLogo.ZIndex = 5
	titleLogo.Parent = titleRoot
	local logoSc = Instance.new("UISizeConstraint"); logoSc.MaxSize = Vector2.new(520, 210); logoSc.MinSize = Vector2.new(240, 100); logoSc.Parent = titleLogo

	local titleSub = Instance.new("TextLabel")
	titleSub.Name = "TitleSubtitle"; titleSub.AnchorPoint = Vector2.new(0.5, 0.5)
	titleSub.Position = UDim2.new(0.5, 0, 0.50, 0); titleSub.Size = UDim2.fromOffset(420, 32)
	titleSub.BackgroundColor3 = Color3.fromRGB(18, 24, 44); titleSub.BackgroundTransparency = 0.25; titleSub.BorderSizePixel = 0
	titleSub.Font = Enum.Font.GothamBlack; titleSub.TextSize = 15; titleSub.TextColor3 = Color3.fromRGB(255, 232, 142)
	titleSub.TextStrokeTransparency = 0.35; titleSub.ZIndex = 5
	makeCorner(titleSub, UDim.new(1, 0)); makeStroke(titleSub, Color3.fromRGB(234, 192, 96), 1.4); titleSub.Parent = titleRoot

	local titleRebirthPill = Instance.new("TextLabel")
	titleRebirthPill.Name = "TitleRebirthBadge"; titleRebirthPill.AnchorPoint = Vector2.new(0.5, 0.5)
	titleRebirthPill.Position = UDim2.new(0.5, 0, 0.57, 0); titleRebirthPill.Size = UDim2.fromOffset(260, 26)
	titleRebirthPill.BackgroundColor3 = Color3.fromRGB(92, 34, 152); titleRebirthPill.BackgroundTransparency = 0.14; titleRebirthPill.BorderSizePixel = 0
	titleRebirthPill.Font = Enum.Font.GothamBlack; titleRebirthPill.TextSize = 13; titleRebirthPill.TextColor3 = Color3.fromRGB(255, 236, 158)
	titleRebirthPill.Visible = false; titleRebirthPill.ZIndex = 5
	makeCorner(titleRebirthPill, UDim.new(1, 0)); makeStroke(titleRebirthPill, Color3.fromRGB(216, 180, 254), 1.4); titleRebirthPill.Parent = titleRoot

	local titleStartBtn = Instance.new("TextButton")
	titleStartBtn.Name = "StartGameBtn"; titleStartBtn.AnchorPoint = Vector2.new(0.5, 0.5)
	titleStartBtn.Position = UDim2.new(0.5, 0, 0.69, 0); titleStartBtn.Size = UDim2.fromOffset(286, 56)
	titleStartBtn.BackgroundColor3 = Color3.fromRGB(202, 138, 12); titleStartBtn.BorderSizePixel = 0; titleStartBtn.ZIndex = 6
	titleStartBtn.Font = Enum.Font.GothamBlack; titleStartBtn.TextSize = 20; titleStartBtn.TextColor3 = Color3.new(1, 1, 1)
	titleStartBtn.TextStrokeTransparency = 0.4
	makeCorner(titleStartBtn, UDim.new(0, 12)); makeStroke(titleStartBtn, Color3.fromRGB(255, 240, 168), 2.4); titleStartBtn.Parent = titleRoot

	local titleSettingsBtn = Instance.new("TextButton")
	titleSettingsBtn.Name = "TitleSettingsBtn"; titleSettingsBtn.AnchorPoint = Vector2.new(0.5, 0.5)
	titleSettingsBtn.Position = UDim2.new(0.5, 0, 0.81, 0); titleSettingsBtn.Size = UDim2.fromOffset(286, 48)
	titleSettingsBtn.BackgroundColor3 = Color3.fromRGB(24, 32, 52); titleSettingsBtn.BackgroundTransparency = 0.08; titleSettingsBtn.BorderSizePixel = 0; titleSettingsBtn.ZIndex = 6
	titleSettingsBtn.Font = Enum.Font.GothamBlack; titleSettingsBtn.TextSize = 16; titleSettingsBtn.TextColor3 = Color3.fromRGB(244, 248, 255)
	titleSettingsBtn.TextStrokeTransparency = 0.5
	makeCorner(titleSettingsBtn, UDim.new(0, 12)); makeStroke(titleSettingsBtn, Color3.fromRGB(156, 184, 232), 1.8); titleSettingsBtn.Parent = titleRoot

	-- Inline Settings Overlay Card inside Title Screen
	local titleSetCard = Instance.new("Frame")
	titleSetCard.Name = "TitleSettingsCard"; titleSetCard.AnchorPoint = Vector2.new(0.5, 0.5)
	titleSetCard.Position = UDim2.new(0.5, 0, 0.54, 0); titleSetCard.Size = UDim2.fromOffset(390, 260)
	titleSetCard.BackgroundColor3 = Color3.fromRGB(14, 18, 30); titleSetCard.BackgroundTransparency = 0.02; titleSetCard.BorderSizePixel = 0
	titleSetCard.Visible = false; titleSetCard.ZIndex = 12
	makeCorner(titleSetCard, UDim.new(0, 14)); makeStroke(titleSetCard, Color3.fromRGB(234, 192, 96), 2.2); titleSetCard.Parent = titleRoot

	local tsHdr = Instance.new("TextLabel")
	tsHdr.Position = UDim2.fromOffset(18, 14); tsHdr.Size = UDim2.new(1, -36, 0, 30)
	tsHdr.BackgroundTransparency = 1; tsHdr.Font = Enum.Font.GothamBlack; tsHdr.TextSize = 19; tsHdr.TextColor3 = Color3.fromRGB(255, 232, 148)
	tsHdr.TextXAlignment = Enum.TextXAlignment.Left; tsHdr.ZIndex = 13; tsHdr.Parent = titleSetCard

	local tsLangBtn = Instance.new("TextButton")
	tsLangBtn.Position = UDim2.fromOffset(18, 58); tsLangBtn.Size = UDim2.new(1, -36, 0, 46)
	tsLangBtn.BackgroundColor3 = Color3.fromRGB(36, 48, 74); tsLangBtn.BorderSizePixel = 0; tsLangBtn.ZIndex = 13
	tsLangBtn.Font = Enum.Font.GothamBlack; tsLangBtn.TextSize = 15; tsLangBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(tsLangBtn, UDim.new(0, 9)); makeStroke(tsLangBtn, Color3.fromRGB(120, 176, 255), 1.5); tsLangBtn.Parent = titleSetCard

	local tsBgmBtn = Instance.new("TextButton")
	tsBgmBtn.Position = UDim2.fromOffset(18, 114); tsBgmBtn.Size = UDim2.new(1, -36, 0, 46)
	tsBgmBtn.BackgroundColor3 = Color3.fromRGB(32, 64, 54); tsBgmBtn.BorderSizePixel = 0; tsBgmBtn.ZIndex = 13
	tsBgmBtn.Font = Enum.Font.GothamBlack; tsBgmBtn.TextSize = 15; tsBgmBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(tsBgmBtn, UDim.new(0, 9)); makeStroke(tsBgmBtn, Color3.fromRGB(74, 222, 128), 1.5); tsBgmBtn.Parent = titleSetCard

	local tsBackBtn = Instance.new("TextButton")
	tsBackBtn.Position = UDim2.fromOffset(18, 196); tsBackBtn.Size = UDim2.new(1, -36, 0, 46)
	tsBackBtn.BackgroundColor3 = Color3.fromRGB(168, 48, 54); tsBackBtn.BorderSizePixel = 0; tsBackBtn.ZIndex = 13
	tsBackBtn.Font = Enum.Font.GothamBlack; tsBackBtn.TextSize = 15; tsBackBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(tsBackBtn, UDim.new(0, 9)); tsBackBtn.Parent = titleSetCard
	tsBackBtn.Activated:Connect(function() titleSetCard.Visible = false end)

	-- ===========================================================
	-- T2. STARLIGHT ENDING CREDITS & REINCARNATION OVERLAY (Act 4 EP 40 Complete!)
	-- ===========================================================
	local endingRoot = Instance.new("Frame")
	endingRoot.Name = "EndingCredits"; endingRoot.Size = UDim2.fromScale(1, 1)
	endingRoot.BackgroundColor3 = Color3.fromRGB(6, 9, 20); endingRoot.BorderSizePixel = 0
	endingRoot.Visible = false; endingRoot.ZIndex = 30; endingRoot.Parent = titleSg

	local endBg = Instance.new("ImageLabel")
	endBg.Size = UDim2.fromScale(1, 1); endBg.BackgroundTransparency = 1; endBg.ScaleType = Enum.ScaleType.Crop
	endBg.Image = AssetIds.Images["title_bg_starlight"] or ""; endBg.ImageTransparency = 0.45; endBg.ZIndex = 31; endBg.Parent = endingRoot

	local endHdr = Instance.new("TextLabel")
	endHdr.AnchorPoint = Vector2.new(0.5, 0); endHdr.Position = UDim2.new(0.5, 0, 0, 26); endHdr.Size = UDim2.new(0.9, 0, 0, 38)
	endHdr.BackgroundTransparency = 1; endHdr.Font = Enum.Font.GothamBlack; endHdr.TextSize = 24
	endHdr.TextColor3 = Color3.fromRGB(255, 232, 138); endHdr.TextStrokeTransparency = 0.25; endHdr.ZIndex = 33; endHdr.Parent = endingRoot

	local endScroll = Instance.new("ScrollingFrame")
	endScroll.Name = "CreditsScroll"; endScroll.AnchorPoint = Vector2.new(0.5, 0)
	endScroll.Position = UDim2.new(0.5, 0, 0, 74); endScroll.Size = UDim2.new(0.84, 0, 1, -204)
	endScroll.BackgroundColor3 = Color3.fromRGB(12, 16, 28); endScroll.BackgroundTransparency = 0.24; endScroll.BorderSizePixel = 0
	endScroll.AutomaticCanvasSize = Enum.AutomaticSize.Y; endScroll.CanvasSize = UDim2.fromOffset(0, 0); endScroll.ScrollBarThickness = 6; endScroll.ZIndex = 32
	makeCorner(endScroll, UDim.new(0, 14)); makeStroke(endScroll, Color3.fromRGB(214, 174, 92), 1.8); endScroll.Parent = endingRoot
	local endList = Instance.new("UIListLayout"); endList.Padding = UDim.new(0, 12); endList.HorizontalAlignment = Enum.HorizontalAlignment.Center; endList.SortOrder = Enum.SortOrder.LayoutOrder; endList.Parent = endScroll
	local endPad = Instance.new("UIPadding"); endPad.PaddingTop = UDim.new(0, 18); endPad.PaddingBottom = UDim.new(0, 24); endPad.Parent = endScroll

	local endPerkLbl = Instance.new("TextLabel")
	endPerkLbl.AnchorPoint = Vector2.new(0.5, 1); endPerkLbl.Position = UDim2.new(0.5, 0, 1, -82); endPerkLbl.Size = UDim2.new(0.9, 0, 0, 26)
	endPerkLbl.BackgroundTransparency = 1; endPerkLbl.Font = Enum.Font.GothamBlack; endPerkLbl.TextSize = 14
	endPerkLbl.TextColor3 = Color3.fromRGB(168, 244, 212); endPerkLbl.TextStrokeTransparency = 0.3; endPerkLbl.ZIndex = 33; endPerkLbl.Parent = endingRoot

	local endRebirthBtn = Instance.new("TextButton")
	endRebirthBtn.Name = "ReincarnateBtn"; endRebirthBtn.AnchorPoint = Vector2.new(0.5, 1)
	endRebirthBtn.Position = UDim2.new(0.5, 0, 1, -20); endRebirthBtn.Size = UDim2.fromOffset(360, 54)
	endRebirthBtn.BackgroundColor3 = Color3.fromRGB(147, 51, 234); endRebirthBtn.BorderSizePixel = 0; endRebirthBtn.ZIndex = 34
	endRebirthBtn.Font = Enum.Font.GothamBlack; endRebirthBtn.TextSize = 17; endRebirthBtn.TextColor3 = Color3.new(1, 1, 1)
	endRebirthBtn.TextStrokeTransparency = 0.35
	makeCorner(endRebirthBtn, UDim.new(0, 12)); makeStroke(endRebirthBtn, Color3.fromRGB(255, 232, 142), 2.4); endRebirthBtn.Parent = endingRoot

	local function openEndingCredits()
		for _, c in endScroll:GetChildren() do
			if not c:IsA("UIListLayout") and not c:IsA("UIPadding") then c:Destroy() end
		end
		endHdr.Text = I18n.t(currentLang, "hdr_ending")
		endPerkLbl.Text = I18n.t(currentLang, "lbl_reincarnate_perk")
		endRebirthBtn.Text = I18n.t(currentLang, "lbl_reincarnate_btn")

		local ord = 0
		local function addCreditBlock(role: string, name: string, accent: Color3?)
			ord += 1
			local card = Instance.new("Frame")
			card.LayoutOrder = ord; card.Size = UDim2.new(0.92, 0, 0, 62)
			card.BackgroundColor3 = Color3.fromRGB(20, 26, 44); card.BackgroundTransparency = 0.15; card.BorderSizePixel = 0; card.ZIndex = 33
			makeCorner(card, UDim.new(0, 10)); makeStroke(card, accent or Color3.fromRGB(168, 188, 232), 1.4); card.Parent = endScroll
			local r = Instance.new("TextLabel")
			r.Position = UDim2.fromOffset(12, 6); r.Size = UDim2.new(1, -24, 0, 20); r.BackgroundTransparency = 1
			r.Font = Enum.Font.GothamBlack; r.TextSize = 13; r.TextColor3 = accent or Color3.fromRGB(255, 224, 128); r.Text = role; r.ZIndex = 34; r.Parent = card
			local n = Instance.new("TextLabel")
			n.Position = UDim2.fromOffset(12, 28); n.Size = UDim2.new(1, -24, 0, 28); n.BackgroundTransparency = 1
			n.Font = Enum.Font.GothamBold; n.TextSize = 15; n.TextColor3 = Color3.fromRGB(252, 253, 255); n.TextWrapped = true; n.Text = name; n.ZIndex = 34; n.Parent = card
		end

		if profileState then
			local relCnt = 0
			for _, v in profileState.storyRelics or {} do if v then relCnt += 1 end end
			local clsName = I18n.t(currentLang, "cls_" .. tostring(profileState.activeClass or "barbarian"))
			addCreditBlock(
				if currentLang == "ko" then "★ 영웅의 완결 기록" else "★ HERO HALL OF FAME",
				string.format("%s · Lv.%d · %s %d · %s F%d · %s ★%d",
					clsName, profileState.level or 1,
					if currentLang == "ko" then "유물" else "Relics", relCnt,
					if currentLang == "ko" then "무한의 탑" else "Tower", profileState.towerBestFloor or 0,
					I18n.t(currentLang, "lbl_rebirth_badge"), profileState.rebirthCount or 0
				),
				Color3.fromRGB(250, 204, 21)
			)
		end

		for _, cr in StoryData.ENDING_CREDITS do
			addCreditBlock(
				if currentLang == "ko" then cr.roleKo else cr.roleEn,
				if currentLang == "ko" then cr.nameKo else cr.nameEn,
				Color3.fromRGB(168, 132, 252)
			)
		end

		endScroll.CanvasPosition = Vector2.zero
		endingRoot.Visible = true
		AudioController.playSfx("sfx_levelup", 0.65)
	end

	endRebirthBtn.Activated:Connect(function()
		endingRoot.Visible = false
		storyRemote:FireServer({ action = "reincarnate" })
	end)

	-- ===========================================================
	-- 0. 3D GOLDEN WORLD GUIDE BEAM (Scarecrow Tutorial -> Act 1 Story Bosses)
	-- ===========================================================
	local function makeGuideAnchor(name: string): (Part, Attachment)
		local p = Instance.new("Part")
		p.Name = name; p.Anchored = true; p.CanCollide = false; p.CanQuery = false; p.CanTouch = false; p.CastShadow = false
		p.Transparency = 1; p.Size = Vector3.new(0.2, 0.2, 0.2)
		p.Parent = workspace.CurrentCamera
		local a = Instance.new("Attachment")
		a.Parent = p
		return p, a
	end
	local guideStartPart, guideStartAtt = makeGuideAnchor("SNSHero_GuideStart")
	local guideEndPart, guideEndAtt = makeGuideAnchor("SNSHero_GuideEnd")
	local guideBeam = Instance.new("Beam")
	guideBeam.Name = "SNSHero_GuideBeam"
	guideBeam.Attachment0 = guideStartAtt
	guideBeam.Attachment1 = guideEndAtt
	guideBeam.Width0 = 0.75
	guideBeam.Width1 = 1.45
	guideBeam.FaceCamera = true
	guideBeam.LightEmission = 1
	guideBeam.Color = ColorSequence.new(Color3.fromRGB(255, 224, 96), Color3.fromRGB(250, 176, 32))
	guideBeam.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 0.45),
		NumberSequenceKeypoint.new(0.5, 0.15),
		NumberSequenceKeypoint.new(1, 0.55),
	})
	guideBeam.Enabled = false
	guideBeam.Parent = guideStartPart

	-- ===========================================================
	-- 1. TOP-LEFT STATUS PANEL + CLICKABLE CLASS SWITCH + STORY/TUTORIAL TRACKER
	-- ===========================================================
	local topLeft = Instance.new("Frame")
	topLeft.Name = "StatusPanel"; topLeft.Position = UDim2.new(0, 8, 0, 6)
	topLeft.Size = UDim2.fromOffset(224, 108)
	topLeft.BackgroundColor3 = Color3.fromRGB(14, 17, 25); topLeft.BackgroundTransparency = 0.10; topLeft.BorderSizePixel = 0
	makeCorner(topLeft, UDim.new(0, 10)); makeStroke(topLeft, Color3.fromRGB(224, 184, 96), 1.6)
	topLeft.Parent = sg

	local hdrLbl = Instance.new("TextLabel")
	hdrLbl.Position = UDim2.fromOffset(10, 5); hdrLbl.Size = UDim2.new(1, -82, 0, 20)
	hdrLbl.BackgroundTransparency = 1; hdrLbl.Font = Enum.Font.GothamBlack; hdrLbl.TextSize = 13
	hdrLbl.TextXAlignment = Enum.TextXAlignment.Left; hdrLbl.TextColor3 = Color3.fromRGB(255, 232, 148)
	hdrLbl.TextStrokeTransparency = 0.45; hdrLbl.TextTruncate = Enum.TextTruncate.AtEnd
	hdrLbl.Parent = topLeft

	local classSwitchBtn = Instance.new("TextButton")
	classSwitchBtn.Name = "ClassSwitchBtn"
	classSwitchBtn.AnchorPoint = Vector2.new(1, 0); classSwitchBtn.Position = UDim2.new(1, -6, 0, 4)
	classSwitchBtn.Size = UDim2.fromOffset(66, 24)
	classSwitchBtn.BackgroundColor3 = Color3.fromRGB(178, 114, 24); classSwitchBtn.BorderSizePixel = 0
	classSwitchBtn.Font = Enum.Font.GothamBlack; classSwitchBtn.TextSize = 11; classSwitchBtn.TextColor3 = Color3.new(1, 1, 1)
	classSwitchBtn.TextStrokeTransparency = 0.5
	makeCorner(classSwitchBtn, UDim.new(0, 6)); makeStroke(classSwitchBtn, Color3.fromRGB(255, 224, 128), 1.2)
	classSwitchBtn.Parent = topLeft

	local zoneLbl = Instance.new("TextLabel")
	zoneLbl.Position = UDim2.fromOffset(10, 26); zoneLbl.Size = UDim2.new(1, -20, 0, 14)
	zoneLbl.BackgroundTransparency = 1; zoneLbl.Font = Enum.Font.GothamBold; zoneLbl.TextSize = 11
	zoneLbl.TextXAlignment = Enum.TextXAlignment.Left; zoneLbl.TextColor3 = Color3.fromRGB(186, 224, 255)
	zoneLbl.TextStrokeTransparency = 0.55; zoneLbl.TextTruncate = Enum.TextTruncate.AtEnd
	zoneLbl.Parent = topLeft

	local function makeBar(y: number, h: number, bgCol: Color3, fillCol: Color3)
		local bg = Instance.new("Frame")
		bg.Position = UDim2.fromOffset(10, y); bg.Size = UDim2.new(1, -20, 0, h)
		bg.BackgroundColor3 = bgCol; bg.BorderSizePixel = 0; makeCorner(bg, UDim.new(0, 5)); bg.Parent = topLeft
		local fill = Instance.new("Frame")
		fill.Size = UDim2.fromScale(1, 1); fill.BackgroundColor3 = fillCol; fill.BorderSizePixel = 0; makeCorner(fill, UDim.new(0, 5)); fill.Parent = bg
		local txt = Instance.new("TextLabel")
		txt.Size = UDim2.fromScale(1, 1); txt.BackgroundTransparency = 1; txt.Font = Enum.Font.GothamBlack; txt.TextSize = 11
		txt.TextColor3 = Color3.new(1, 1, 1); txt.TextStrokeTransparency = 0.35; txt.Parent = bg
		return fill, txt
	end

	local hpFill, hpTxt = makeBar(43, 17, Color3.fromRGB(40, 14, 18), Color3.fromRGB(220, 44, 56))
	local mpFill, mpTxt = makeBar(63, 15, Color3.fromRGB(14, 24, 48), Color3.fromRGB(48, 128, 242))
	local xpFill, xpTxt = makeBar(81, 10, Color3.fromRGB(28, 22, 40), Color3.fromRGB(178, 118, 248))
	xpTxt.TextSize = 9

	local goldLbl = Instance.new("TextLabel")
	goldLbl.Position = UDim2.fromOffset(10, 92); goldLbl.Size = UDim2.new(1, -20, 0, 14)
	goldLbl.BackgroundTransparency = 1; goldLbl.Font = Enum.Font.GothamBlack; goldLbl.TextSize = 11
	goldLbl.TextXAlignment = Enum.TextXAlignment.Left; goldLbl.TextColor3 = Color3.fromRGB(255, 222, 102)
	goldLbl.TextStrokeTransparency = 0.5
	goldLbl.Parent = topLeft

	-- Story / Tutorial Objective Tracker Pill (clickable!)
	local questPill = Instance.new("TextButton")
	questPill.Name = "QuestTracker"; questPill.Position = UDim2.new(0, 8, 0, 118)
	questPill.Size = UDim2.fromOffset(224, 46); questPill.Text = ""
	questPill.BackgroundColor3 = Color3.fromRGB(18, 22, 36); questPill.BackgroundTransparency = 0.10; questPill.BorderSizePixel = 0
	makeCorner(questPill, UDim.new(0, 9)); makeStroke(questPill, Color3.fromRGB(250, 204, 21), 1.6)
	questPill.Parent = sg

	local qHdrLbl = Instance.new("TextLabel")
	qHdrLbl.Position = UDim2.fromOffset(10, 4); qHdrLbl.Size = UDim2.new(1, -76, 0, 16)
	qHdrLbl.BackgroundTransparency = 1; qHdrLbl.Font = Enum.Font.GothamBlack; qHdrLbl.TextSize = 11
	qHdrLbl.TextXAlignment = Enum.TextXAlignment.Left; qHdrLbl.TextColor3 = Color3.fromRGB(255, 224, 112)
	qHdrLbl.TextStrokeTransparency = 0.45; qHdrLbl.TextTruncate = Enum.TextTruncate.AtEnd
	qHdrLbl.Parent = questPill

	local qDescLbl = Instance.new("TextLabel")
	qDescLbl.Position = UDim2.fromOffset(10, 22); qDescLbl.Size = UDim2.new(1, -20, 0, 18)
	qDescLbl.BackgroundTransparency = 1; qDescLbl.Font = Enum.Font.GothamBold; qDescLbl.TextSize = 12
	qDescLbl.TextXAlignment = Enum.TextXAlignment.Left; qDescLbl.TextColor3 = Color3.fromRGB(250, 252, 255)
	qDescLbl.TextStrokeTransparency = 0.45; qDescLbl.TextTruncate = Enum.TextTruncate.AtEnd
	qDescLbl.Parent = questPill

	local tutSkipBtn = Instance.new("TextButton")
	tutSkipBtn.Name = "TutSkipBtn"
	tutSkipBtn.AnchorPoint = Vector2.new(1, 0); tutSkipBtn.Position = UDim2.new(1, -6, 0, 4)
	tutSkipBtn.Size = UDim2.fromOffset(58, 22)
	tutSkipBtn.BackgroundColor3 = Color3.fromRGB(68, 76, 96); tutSkipBtn.BorderSizePixel = 0
	tutSkipBtn.Font = Enum.Font.GothamBold; tutSkipBtn.TextSize = 10; tutSkipBtn.TextColor3 = Color3.fromRGB(240, 244, 252)
	tutSkipBtn.Visible = false
	makeCorner(tutSkipBtn, UDim.new(0, 5)); tutSkipBtn.Parent = questPill
	tutSkipBtn.Activated:Connect(function()
		storyRemote:FireServer({ action = "skip_tutorial" })
	end)

	-- Rebirth-Tiered Co-op Multiplayer Status Pill (shows same-tier party count + Mob/Boss scaling)
	local coopTierPill = Instance.new("Frame")
	coopTierPill.Name = "CoopTierPill"; coopTierPill.Position = UDim2.new(0, 8, 0, 169)
	coopTierPill.Size = UDim2.fromOffset(224, 24)
	coopTierPill.BackgroundColor3 = Color3.fromRGB(16, 26, 38); coopTierPill.BackgroundTransparency = 0.08; coopTierPill.BorderSizePixel = 0
	makeCorner(coopTierPill, UDim.new(0, 7))
	local coopTierStroke = Instance.new("UIStroke")
	coopTierStroke.Color = Color3.fromRGB(56, 189, 248); coopTierStroke.Thickness = 1.4; coopTierStroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	coopTierStroke.Parent = coopTierPill
	coopTierPill.Parent = sg

	local coopTierLbl = Instance.new("TextLabel")
	coopTierLbl.Name = "CoopTierLbl"; coopTierLbl.Position = UDim2.fromOffset(8, 0); coopTierLbl.Size = UDim2.new(1, -16, 1, 0)
	coopTierLbl.BackgroundTransparency = 1; coopTierLbl.Font = Enum.Font.GothamBlack; coopTierLbl.TextSize = 11
	coopTierLbl.TextXAlignment = Enum.TextXAlignment.Left; coopTierLbl.TextColor3 = Color3.fromRGB(165, 243, 252)
	coopTierLbl.TextStrokeTransparency = 0.45; coopTierLbl.TextTruncate = Enum.TextTruncate.AtEnd
	coopTierLbl.Text = "★0 · 1P"
	coopTierLbl.Parent = coopTierPill

	local coopTierState: { rebirth: number, partyCount: number, mobMult: number, bossHpMult: number, allies: { any } } = {
		rebirth = 0, partyCount = 1, mobMult = 1, bossHpMult = 1, allies = {},
	}

	-- Downed / Revive Progress Bar
	local reviveCard = Instance.new("Frame")
	reviveCard.Name = "ReviveGauge"; reviveCard.AnchorPoint = Vector2.new(0.5, 1)
	reviveCard.Position = UDim2.new(0.5, 0, 1, -18); reviveCard.Size = UDim2.fromOffset(250, 46)
	reviveCard.BackgroundColor3 = Color3.fromRGB(28, 14, 22); reviveCard.BackgroundTransparency = 0.08; reviveCard.BorderSizePixel = 0
	reviveCard.Visible = false; makeCorner(reviveCard, UDim.new(0, 10)); makeStroke(reviveCard, Color3.fromRGB(248, 113, 113), 2)
	reviveCard.Parent = sg

	local reviveLbl = Instance.new("TextLabel")
	reviveLbl.Position = UDim2.fromOffset(8, 4); reviveLbl.Size = UDim2.new(1, -16, 0, 18)
	reviveLbl.BackgroundTransparency = 1; reviveLbl.Font = Enum.Font.GothamBlack; reviveLbl.TextSize = 12
	reviveLbl.TextColor3 = Color3.fromRGB(255, 224, 224); reviveLbl.Parent = reviveCard

	local reviveBg = Instance.new("Frame")
	reviveBg.Position = UDim2.fromOffset(8, 26); reviveBg.Size = UDim2.new(1, -16, 0, 12)
	reviveBg.BackgroundColor3 = Color3.fromRGB(48, 20, 28); reviveBg.BorderSizePixel = 0; makeCorner(reviveBg, UDim.new(0, 5)); reviveBg.Parent = reviveCard
	local reviveFill = Instance.new("Frame")
	reviveFill.Size = UDim2.fromScale(0, 1); reviveFill.BackgroundColor3 = Color3.fromRGB(74, 222, 128); reviveFill.BorderSizePixel = 0; makeCorner(reviveFill, UDim.new(0, 5)); reviveFill.Parent = reviveBg

	-- ===========================================================
	-- 2. TOP-RIGHT UTILITY BAR (Stats, Build, Map, Gear, Town, Lang) — High-Contrast Crisp Text
	-- ===========================================================
	local topRight = Instance.new("Frame")
	topRight.Name = "TopRightBar"; topRight.AnchorPoint = Vector2.new(1, 0)
	topRight.Position = UDim2.new(1, -8, 0, 6); topRight.Size = UDim2.fromOffset(362, 44)
	topRight.BackgroundTransparency = 1; topRight.Parent = sg
	local trLayout = Instance.new("UIListLayout"); trLayout.FillDirection = Enum.FillDirection.Horizontal; trLayout.HorizontalAlignment = Enum.HorizontalAlignment.Right; trLayout.SortOrder = Enum.SortOrder.LayoutOrder; trLayout.Padding = UDim.new(0, 4); trLayout.Parent = topRight

	local function makeTopBtn(name: string, order: number, w: number, bgCol: Color3, borderCol: Color3?)
		local b = Instance.new("TextButton")
		b.Name = name; b.LayoutOrder = order; b.Size = UDim2.fromOffset(w, 44)
		b.BackgroundColor3 = bgCol; b.BackgroundTransparency = 0.06; b.BorderSizePixel = 0
		b.Font = Enum.Font.GothamBlack; b.TextSize = 13; b.TextColor3 = Color3.fromRGB(255, 248, 220)
		b.TextStrokeTransparency = 0.55
		makeCorner(b, UDim.new(0, 9)); makeStroke(b, borderCol or Color3.fromRGB(228, 188, 102), 1.6)
		b.Parent = topRight
		return b
	end

	local function addBadge(btn: TextButton, bgCol: Color3): TextLabel
		local badge = Instance.new("TextLabel")
		badge.Name = "Badge"; badge.AnchorPoint = Vector2.new(1, 0); badge.Position = UDim2.new(1, 4, 0, -5)
		badge.Size = UDim2.fromOffset(24, 18); badge.BackgroundColor3 = bgCol; badge.BorderSizePixel = 0
		badge.Font = Enum.Font.GothamBlack; badge.TextSize = 10; badge.TextColor3 = Color3.new(1, 1, 1)
		badge.Visible = false; makeCorner(badge, UDim.new(1, 0)); makeStroke(badge, Color3.new(1, 1, 1), 1); badge.Parent = btn
		return badge
	end

	local statsBtn = makeTopBtn("StatsBtn", 1, 56, Color3.fromRGB(54, 32, 24), Color3.fromRGB(245, 168, 36))
	local statsBadge = addBadge(statsBtn, Color3.fromRGB(234, 88, 12))
	local skillsBtn = makeTopBtn("SkillsBtn", 2, 56, Color3.fromRGB(52, 28, 82), Color3.fromRGB(192, 132, 252))
	local mapBtn = makeTopBtn("MapBtn", 3, 54, Color3.fromRGB(22, 58, 52), Color3.fromRGB(52, 211, 153))
	local bagBtn = makeTopBtn("BagBtn", 4, 62, Color3.fromRGB(40, 32, 24), Color3.fromRGB(228, 188, 102))
	local townBtn = makeTopBtn("TownBtn", 5, 56, Color3.fromRGB(24, 42, 60), Color3.fromRGB(112, 196, 255))
	local langBtn = makeTopBtn("LangBtn", 6, 48, Color3.fromRGB(28, 34, 48), Color3.fromRGB(180, 196, 224))

	-- ===========================================================
	-- 3. TOP-CENTER BANNERS (Boss HP Bar, Co-op Lobby, Nearby Tower, Toast)
	-- ===========================================================
	local bossBar = Instance.new("Frame")
	bossBar.Name = "BossHpPanel"; bossBar.AnchorPoint = Vector2.new(0.5, 0)
	bossBar.Position = UDim2.new(0.5, 0, 0, 62); bossBar.Size = UDim2.fromOffset(346, 48)
	bossBar.BackgroundColor3 = Color3.fromRGB(24, 12, 16); bossBar.BackgroundTransparency = 0.08; bossBar.BorderSizePixel = 0
	bossBar.Visible = false; makeCorner(bossBar, UDim.new(0, 10)); makeStroke(bossBar, Color3.fromRGB(244, 63, 94), 2); bossBar.Parent = sg

	local bossNameLbl = Instance.new("TextLabel")
	bossNameLbl.Position = UDim2.fromOffset(10, 4); bossNameLbl.Size = UDim2.new(1, -20, 0, 19)
	bossNameLbl.BackgroundTransparency = 1; bossNameLbl.Font = Enum.Font.GothamBlack; bossNameLbl.TextSize = 13
	bossNameLbl.TextColor3 = Color3.fromRGB(255, 226, 138); bossNameLbl.TextStrokeTransparency = 0.4; bossNameLbl.TextTruncate = Enum.TextTruncate.AtEnd; bossNameLbl.Parent = bossBar

	local bossHpBg = Instance.new("Frame")
	bossHpBg.Position = UDim2.fromOffset(10, 26); bossHpBg.Size = UDim2.new(1, -20, 0, 16)
	bossHpBg.BackgroundColor3 = Color3.fromRGB(40, 12, 18); bossHpBg.BorderSizePixel = 0; makeCorner(bossHpBg, UDim.new(0, 5)); bossHpBg.Parent = bossBar
	local bossHpFill = Instance.new("Frame")
	bossHpFill.Size = UDim2.fromScale(1, 1); bossHpFill.BackgroundColor3 = Color3.fromRGB(224, 36, 72); bossHpFill.BorderSizePixel = 0; makeCorner(bossHpFill, UDim.new(0, 5)); bossHpFill.Parent = bossHpBg
	local bossHpTxt = Instance.new("TextLabel")
	bossHpTxt.Size = UDim2.fromScale(1, 1); bossHpTxt.BackgroundTransparency = 1; bossHpTxt.Font = Enum.Font.GothamBlack; bossHpTxt.TextSize = 11; bossHpTxt.TextColor3 = Color3.new(1, 1, 1); bossHpTxt.TextStrokeTransparency = 0.35; bossHpTxt.Parent = bossHpBg

	local nearbyBanner = Instance.new("Frame")
	nearbyBanner.Name = "NearbyTowerBanner"; nearbyBanner.AnchorPoint = Vector2.new(0.5, 0)
	nearbyBanner.Position = UDim2.new(0.5, 0, 0, 58); nearbyBanner.Size = UDim2.fromOffset(336, 54)
	nearbyBanner.BackgroundColor3 = Color3.fromRGB(30, 18, 52); nearbyBanner.BackgroundTransparency = 0.06; nearbyBanner.BorderSizePixel = 0
	nearbyBanner.Visible = false; makeCorner(nearbyBanner, UDim.new(0, 10)); makeStroke(nearbyBanner, Color3.fromRGB(192, 132, 252), 2); nearbyBanner.Parent = sg

	local nearbyTxt = Instance.new("TextLabel")
	nearbyTxt.Position = UDim2.fromOffset(10, 6); nearbyTxt.Size = UDim2.new(1, -112, 1, -12)
	nearbyTxt.BackgroundTransparency = 1; nearbyTxt.Font = Enum.Font.GothamBold; nearbyTxt.TextSize = 12; nearbyTxt.TextWrapped = true
	nearbyTxt.TextXAlignment = Enum.TextXAlignment.Left; nearbyTxt.TextColor3 = Color3.fromRGB(246, 236, 255); nearbyTxt.Parent = nearbyBanner

	local nearbyJoinBtn = Instance.new("TextButton")
	nearbyJoinBtn.AnchorPoint = Vector2.new(1, 0.5); nearbyJoinBtn.Position = UDim2.new(1, -8, 0.5, 0); nearbyJoinBtn.Size = UDim2.fromOffset(94, 40)
	nearbyJoinBtn.BackgroundColor3 = Color3.fromRGB(147, 51, 234); nearbyJoinBtn.BorderSizePixel = 0
	nearbyJoinBtn.Font = Enum.Font.GothamBlack; nearbyJoinBtn.TextSize = 13; nearbyJoinBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nearbyJoinBtn, UDim.new(0, 8)); nearbyJoinBtn.Parent = nearbyBanner

	local lobbyCard = Instance.new("Frame")
	lobbyCard.Name = "CoopLobbyCard"; lobbyCard.AnchorPoint = Vector2.new(0.5, 0)
	lobbyCard.Position = UDim2.new(0.5, 0, 0, 58); lobbyCard.Size = UDim2.fromOffset(312, 78)
	lobbyCard.BackgroundColor3 = Color3.fromRGB(18, 22, 34); lobbyCard.BackgroundTransparency = 0.06; lobbyCard.BorderSizePixel = 0
	lobbyCard.Visible = false; makeCorner(lobbyCard, UDim.new(0, 10)); makeStroke(lobbyCard, Color3.fromRGB(250, 204, 21), 2); lobbyCard.Parent = sg

	local lobbyTxt = Instance.new("TextLabel")
	lobbyTxt.Position = UDim2.fromOffset(10, 6); lobbyTxt.Size = UDim2.new(1, -20, 0, 24)
	lobbyTxt.BackgroundTransparency = 1; lobbyTxt.Font = Enum.Font.GothamBlack; lobbyTxt.TextSize = 13
	lobbyTxt.TextColor3 = Color3.fromRGB(255, 236, 148); lobbyTxt.Parent = lobbyCard

	local startNowBtn = Instance.new("TextButton")
	startNowBtn.Position = UDim2.fromOffset(10, 34); startNowBtn.Size = UDim2.fromOffset(140, 36)
	startNowBtn.BackgroundColor3 = Color3.fromRGB(22, 163, 74); startNowBtn.BorderSizePixel = 0
	startNowBtn.Font = Enum.Font.GothamBlack; startNowBtn.TextSize = 13; startNowBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(startNowBtn, UDim.new(0, 7)); startNowBtn.Parent = lobbyCard

	local leaveLobBtn = Instance.new("TextButton")
	leaveLobBtn.Position = UDim2.fromOffset(162, 34); leaveLobBtn.Size = UDim2.fromOffset(140, 36)
	leaveLobBtn.BackgroundColor3 = Color3.fromRGB(134, 42, 48); leaveLobBtn.BorderSizePixel = 0
	leaveLobBtn.Font = Enum.Font.GothamBlack; leaveLobBtn.TextSize = 13; leaveLobBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(leaveLobBtn, UDim.new(0, 7)); leaveLobBtn.Parent = lobbyCard

	local interCard = Instance.new("Frame")
	interCard.Name = "TowerIntermission"; interCard.AnchorPoint = Vector2.new(0.5, 0.5)
	interCard.Position = UDim2.new(0.5, 0, 0.42, 0); interCard.Size = UDim2.fromOffset(336, 114)
	interCard.BackgroundColor3 = Color3.fromRGB(22, 16, 40); interCard.BackgroundTransparency = 0.04; interCard.BorderSizePixel = 0
	interCard.Visible = false; makeCorner(interCard, UDim.new(0, 12)); makeStroke(interCard, Color3.fromRGB(192, 132, 252), 2); interCard.Parent = sg

	local interTitle = Instance.new("TextLabel")
	interTitle.Position = UDim2.fromOffset(10, 10); interTitle.Size = UDim2.new(1, -20, 0, 28)
	interTitle.BackgroundTransparency = 1; interTitle.Font = Enum.Font.GothamBlack; interTitle.TextSize = 16
	interTitle.TextColor3 = Color3.fromRGB(255, 232, 132); interTitle.Parent = interCard

	local nextFloorBtn = Instance.new("TextButton")
	nextFloorBtn.Position = UDim2.fromOffset(12, 50); nextFloorBtn.Size = UDim2.fromOffset(152, 50)
	nextFloorBtn.BackgroundColor3 = Color3.fromRGB(126, 34, 206); nextFloorBtn.BorderSizePixel = 0
	nextFloorBtn.Font = Enum.Font.GothamBlack; nextFloorBtn.TextSize = 12; nextFloorBtn.TextWrapped = true; nextFloorBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nextFloorBtn, UDim.new(0, 8)); nextFloorBtn.Parent = interCard

	local extractBtn = Instance.new("TextButton")
	extractBtn.Position = UDim2.fromOffset(172, 50); extractBtn.Size = UDim2.fromOffset(152, 50)
	extractBtn.BackgroundColor3 = Color3.fromRGB(48, 102, 72); extractBtn.BorderSizePixel = 0
	extractBtn.Font = Enum.Font.GothamBlack; extractBtn.TextSize = 12; extractBtn.TextWrapped = true; extractBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(extractBtn, UDim.new(0, 8)); extractBtn.Parent = interCard

	local toastLbl = Instance.new("TextLabel")
	toastLbl.Name = "ToastBanner"; toastLbl.AnchorPoint = Vector2.new(0.5, 0)
	toastLbl.Position = UDim2.new(0.5, 0, 0, 62); toastLbl.Size = UDim2.fromOffset(380, 38)
	toastLbl.BackgroundColor3 = Color3.fromRGB(16, 20, 32); toastLbl.BackgroundTransparency = 0.06; toastLbl.BorderSizePixel = 0
	toastLbl.Font = Enum.Font.GothamBlack; toastLbl.TextSize = 14; toastLbl.TextColor3 = Color3.fromRGB(255, 234, 138)
	toastLbl.TextStrokeTransparency = 0.45
	toastLbl.Visible = false; makeCorner(toastLbl, UDim.new(0, 9)); makeStroke(toastLbl, Color3.fromRGB(234, 192, 96), 1.6); toastLbl.Parent = sg

	local toastSeq = 0
	local function showToast(msg: string)
		toastSeq += 1
		local my = toastSeq
		toastLbl.Text = msg
		toastLbl.Visible = true
		task.delay(3.4, function()
			if toastSeq == my then toastLbl.Visible = false end
		end)
	end

	-- ===========================================================
	-- 4. BOTTOM-RIGHT ACTION CLUSTER (Basic + 4 Auto-Filled Skills Q/E/R/F + Dash + Potions)
	-- ===========================================================
	local cluster = Instance.new("Frame")
	cluster.Name = "ActionCluster"; cluster.AnchorPoint = Vector2.new(1, 1)
	cluster.Position = UDim2.new(1, -10, 1, -10); cluster.Size = UDim2.fromOffset(266, 166)
	cluster.BackgroundTransparency = 1; cluster.Parent = sg

	local function makeSkillBtn(name: string, pos: UDim2, sz: number, borderCol: Color3, keyStr: string)
		local btn = Instance.new("TextButton")
		btn.Name = name; btn.AnchorPoint = Vector2.new(1, 1); btn.Position = pos; btn.Size = UDim2.fromOffset(sz, sz)
		btn.BackgroundColor3 = Color3.fromRGB(18, 20, 28); btn.Text = ""; btn.BorderSizePixel = 0
		makeCorner(btn, UDim.new(1, 0)); makeStroke(btn, borderCol, 2.4); btn.Parent = cluster

		local icon = Instance.new("ImageLabel")
		icon.Name = "Icon"; icon.AnchorPoint = Vector2.new(0.5, 0.5); icon.Position = UDim2.fromScale(0.5, 0.5)
		icon.Size = UDim2.fromScale(0.84, 0.84); icon.BackgroundTransparency = 1; makeCorner(icon, UDim.new(1, 0)); icon.Parent = btn

		local cd = Instance.new("TextLabel")
		cd.Name = "Cd"; cd.Size = UDim2.fromScale(1, 1); cd.BackgroundColor3 = Color3.new(0, 0, 0); cd.BackgroundTransparency = 0.42
		cd.Font = Enum.Font.GothamBlack; cd.TextSize = 15; cd.TextColor3 = Color3.fromRGB(255, 236, 138); cd.Visible = false
		makeCorner(cd, UDim.new(1, 0)); cd.Parent = btn

		local keyLbl = Instance.new("TextLabel")
		keyLbl.Name = "Key"; keyLbl.AnchorPoint = Vector2.new(0.5, 1); keyLbl.Position = UDim2.new(0.5, 0, 1, 3)
		keyLbl.Size = UDim2.fromOffset(sz + 8, 16); keyLbl.BackgroundColor3 = Color3.fromRGB(12, 15, 22); keyLbl.BackgroundTransparency = 0.14
		keyLbl.Font = Enum.Font.GothamBlack; keyLbl.TextSize = 10; keyLbl.TextColor3 = Color3.fromRGB(255, 238, 178)
		keyLbl.Text = keyStr; makeCorner(keyLbl, UDim.new(0, 5)); keyLbl.Parent = btn

		return btn, icon, cd, keyLbl
	end

	local bBasic, iBasic, cdBasic, kBasic = makeSkillBtn("BasicBtn", UDim2.new(1, 0, 1, 0), 64, Color3.fromRGB(244, 180, 72), "LMB")
	local bS1, iS1, cdS1, kS1 = makeSkillBtn("S1Btn", UDim2.new(1, -72, 1, -2), 52, Color3.fromRGB(238, 120, 48), "Q")
	local bS2, iS2, cdS2, kS2 = makeSkillBtn("S2Btn", UDim2.new(1, -68, 1, -62), 52, Color3.fromRGB(82, 178, 255), "E")
	local bS3, iS3, cdS3, kS3 = makeSkillBtn("S3Btn", UDim2.new(1, -12, 1, -76), 52, Color3.fromRGB(218, 92, 248), "R")
	local bS4, iS4, cdS4, kS4 = makeSkillBtn("S4Btn", UDim2.new(1, -126, 1, -58), 52, Color3.fromRGB(74, 222, 128), "F")
	local bDash, iDash, cdDash, kDash = makeSkillBtn("DashBtn", UDim2.new(1, -132, 1, -2), 46, Color3.fromRGB(120, 210, 255), "SPC")
	local bPotHp, iPotHp, cdPotHp, kPotHp = makeSkillBtn("PotHpBtn", UDim2.new(1, -186, 1, -4), 44, Color3.fromRGB(224, 58, 68), "Z")
	local bPotMp, iPotMp, cdPotMp, kPotMp = makeSkillBtn("PotMpBtn", UDim2.new(1, -186, 1, -54), 44, Color3.fromRGB(64, 138, 244), "X")

	setAtlasIcon(iDash, "atlas_skills_v1", 0, 3)
	setAtlasIcon(iPotHp, "atlas_skills_v1", 1, 3)
	setAtlasIcon(iPotMp, "atlas_skills_v1", 2, 3)

	linkTouchButton("BasicAttack", bBasic)
	linkTouchButton("Skill1", bS1)
	linkTouchButton("Skill2", bS2)
	linkTouchButton("Skill3", bS3)
	linkTouchButton("Skill4", bS4)
	linkTouchButton("DashAction", bDash)
	linkTouchButton("PotionHp", bPotHp)
	linkTouchButton("PotionMp", bPotMp)

	-- ===========================================================
	-- 5. RPG PORTRAIT DIALOGUE BOX (Back-and-Forth Mid-Boss & Gawain Conversations)
	-- ===========================================================
	local dlgBox = Instance.new("TextButton")
	dlgBox.Name = "DialogueBox"; dlgBox.Text = ""; dlgBox.AutoButtonColor = false
	dlgBox.AnchorPoint = Vector2.new(0.5, 1); dlgBox.Position = UDim2.new(0.5, 0, 1, -14)
	dlgBox.Size = UDim2.new(0.84, 0, 0, 138); dlgBox.ZIndex = 20
	dlgBox.BackgroundColor3 = Color3.fromRGB(14, 17, 26); dlgBox.BackgroundTransparency = 0.03; dlgBox.BorderSizePixel = 0
	dlgBox.Visible = false; makeCorner(dlgBox, UDim.new(0, 14)); makeStroke(dlgBox, Color3.fromRGB(244, 198, 92), 2.4)
	dlgBox.Parent = sg
	local dsc = Instance.new("UISizeConstraint"); dsc.MaxSize = Vector2.new(640, 146); dsc.MinSize = Vector2.new(320, 126); dsc.Parent = dlgBox

	local dlgPortraitFrame = Instance.new("Frame")
	dlgPortraitFrame.Name = "PortraitFrame"; dlgPortraitFrame.Size = UDim2.fromOffset(102, 102)
	dlgPortraitFrame.Position = UDim2.fromOffset(14, 18)
	dlgPortraitFrame.BackgroundColor3 = Color3.fromRGB(26, 30, 44); dlgPortraitFrame.BorderSizePixel = 0; dlgPortraitFrame.ZIndex = 21
	makeCorner(dlgPortraitFrame, UDim.new(0, 10)); makeStroke(dlgPortraitFrame, Color3.fromRGB(250, 204, 21), 2.2)
	dlgPortraitFrame.Parent = dlgBox

	local dlgPortraitImg = Instance.new("ImageLabel")
	dlgPortraitImg.Size = UDim2.fromScale(1, 1); dlgPortraitImg.BackgroundTransparency = 1; dlgPortraitImg.ZIndex = 22
	makeCorner(dlgPortraitImg, UDim.new(0, 10)); dlgPortraitImg.Parent = dlgPortraitFrame

	local dlgSpeakerPill = Instance.new("TextLabel")
	dlgSpeakerPill.Name = "SpeakerName"; dlgSpeakerPill.Position = UDim2.fromOffset(130, 12); dlgSpeakerPill.Size = UDim2.new(1, -240, 0, 26)
	dlgSpeakerPill.BackgroundTransparency = 1; dlgSpeakerPill.Font = Enum.Font.GothamBlack; dlgSpeakerPill.TextSize = 16
	dlgSpeakerPill.TextXAlignment = Enum.TextXAlignment.Left; dlgSpeakerPill.TextColor3 = Color3.fromRGB(255, 224, 112)
	dlgSpeakerPill.TextStrokeTransparency = 0.4; dlgSpeakerPill.ZIndex = 22; dlgSpeakerPill.Parent = dlgBox

	local dlgBody = Instance.new("TextLabel")
	dlgBody.Name = "DialogueText"; dlgBody.Position = UDim2.fromOffset(130, 40); dlgBody.Size = UDim2.new(1, -148, 0, 54)
	dlgBody.BackgroundTransparency = 1; dlgBody.Font = Enum.Font.GothamBold; dlgBody.TextSize = 15; dlgBody.LineHeight = 1.18
	dlgBody.TextXAlignment = Enum.TextXAlignment.Left; dlgBody.TextYAlignment = Enum.TextYAlignment.Top
	dlgBody.TextColor3 = Color3.fromRGB(252, 253, 255); dlgBody.TextWrapped = true; dlgBody.ZIndex = 22; dlgBody.Parent = dlgBox

	local dlgSkipBtn = Instance.new("TextButton")
	dlgSkipBtn.Name = "SkipBtn"; dlgSkipBtn.AnchorPoint = Vector2.new(1, 1); dlgSkipBtn.Position = UDim2.new(1, -124, 1, -10)
	dlgSkipBtn.Size = UDim2.fromOffset(90, 34); dlgSkipBtn.ZIndex = 23
	dlgSkipBtn.BackgroundColor3 = Color3.fromRGB(64, 72, 92); dlgSkipBtn.BorderSizePixel = 0
	dlgSkipBtn.Font = Enum.Font.GothamBold; dlgSkipBtn.TextSize = 13; dlgSkipBtn.TextColor3 = Color3.fromRGB(240, 244, 252)
	makeCorner(dlgSkipBtn, UDim.new(0, 8)); dlgSkipBtn.Parent = dlgBox

	local dlgNextBtn = Instance.new("TextButton")
	dlgNextBtn.Name = "NextBtn"; dlgNextBtn.AnchorPoint = Vector2.new(1, 1); dlgNextBtn.Position = UDim2.new(1, -14, 1, -10)
	dlgNextBtn.Size = UDim2.fromOffset(102, 34); dlgNextBtn.ZIndex = 23
	dlgNextBtn.BackgroundColor3 = Color3.fromRGB(202, 138, 4); dlgNextBtn.BorderSizePixel = 0
	dlgNextBtn.Font = Enum.Font.GothamBlack; dlgNextBtn.TextSize = 14; dlgNextBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(dlgNextBtn, UDim.new(0, 8)); makeStroke(dlgNextBtn, Color3.fromRGB(255, 236, 160), 1.2); dlgNextBtn.Parent = dlgBox

	local dlgQueue: { StoryData.DialogueLine } = {}
	local dlgIdx = 0
	local dlgPendingRelic: StoryData.RelicSpec? = nil
	local dlgPendingEnding = false
	local dlgPendingActClear: number? = nil

	local function renderDialogueLine()
		local line = dlgQueue[dlgIdx]
		if not line then
			dlgBox.Visible = false
			storyRemote:FireServer({ action = "dialogue_done" })
			if dlgPendingRelic then
				local rName = if currentLang == "ko" then dlgPendingRelic.nameKo else dlgPendingRelic.nameEn
				showToast(I18n.t(currentLang, "lbl_relic_got") .. " " .. rName)
				AudioController.playSfx("sfx_levelup", 0.58)
				dlgPendingRelic = nil
			end
			if dlgPendingActClear and dlgPendingActClear < 4 then
				showToast(string.format("★ ACT %d %s", dlgPendingActClear, I18n.t(currentLang, "lbl_act_clear")))
				dlgPendingActClear = nil
			end
			if dlgPendingEnding then
				dlgPendingEnding = false
				task.delay(0.4, openEndingCredits)
			end
			return
		end
		dlgBox.Visible = true
		setSpeakerPortrait(dlgPortraitImg, line.speaker)

		local isRight = (line.side == "right")
		if isRight then
			dlgPortraitFrame.Position = UDim2.new(1, -116, 0, 18)
			dlgSpeakerPill.Position = UDim2.fromOffset(16, 12)
			dlgSpeakerPill.Size = UDim2.new(1, -148, 0, 26)
			dlgSpeakerPill.TextXAlignment = Enum.TextXAlignment.Left
			dlgSpeakerPill.TextColor3 = Color3.fromRGB(255, 134, 142)
			dlgBody.Position = UDim2.fromOffset(16, 40)
			dlgBody.Size = UDim2.new(1, -148, 0, 54)
			dlgSkipBtn.Position = UDim2.new(1, -242, 1, -10)
			dlgNextBtn.Position = UDim2.new(1, -132, 1, -10)
		else
			dlgPortraitFrame.Position = UDim2.fromOffset(14, 18)
			dlgSpeakerPill.Position = UDim2.fromOffset(130, 12)
			dlgSpeakerPill.Size = UDim2.new(1, -148, 0, 26)
			dlgSpeakerPill.TextXAlignment = Enum.TextXAlignment.Left
			dlgSpeakerPill.TextColor3 = Color3.fromRGB(255, 224, 112)
			dlgBody.Position = UDim2.fromOffset(130, 40)
			dlgBody.Size = UDim2.new(1, -148, 0, 54)
			dlgSkipBtn.Position = UDim2.new(1, -124, 1, -10)
			dlgNextBtn.Position = UDim2.new(1, -14, 1, -10)
		end

		local spName = if currentLang == "ko" then line.nameKo else line.nameEn
		dlgSpeakerPill.Text = string.format("%s  (%d/%d)", spName, dlgIdx, #dlgQueue)
		dlgBody.Text = if currentLang == "ko" then line.ko else line.en
		dlgSkipBtn.Text = I18n.t(currentLang, "lbl_skip")
		dlgNextBtn.Text = I18n.t(currentLang, "lbl_next")
	end

	local function openDialogue(lines: { StoryData.DialogueLine }, relic: StoryData.RelicSpec?, actCleared: number?, triggerEnding: boolean?)
		if type(lines) ~= "table" or #lines == 0 then return end
		dlgQueue = lines
		dlgIdx = 1
		dlgPendingRelic = relic
		dlgPendingActClear = actCleared
		dlgPendingEnding = triggerEnding == true
		AudioController.playSfx("sfx_npc", 0.50)
		renderDialogueLine()
	end

	local function advanceDialogue()
		if not dlgBox.Visible then return end
		dlgIdx += 1
		renderDialogueLine()
	end

	dlgNextBtn.Activated:Connect(advanceDialogue)
	dlgBox.Activated:Connect(advanceDialogue)
	dlgSkipBtn.Activated:Connect(function()
		dlgIdx = #dlgQueue + 1
		renderDialogueLine()
	end)

	-- ===========================================================
	-- 6. HIGH-CONTRAST SHARED MODAL SHELL (Class Select / Build Presets / Stats / Gear / Codex / NPCs)
	-- ===========================================================
	local modal = Instance.new("Frame")
	modal.Name = "GameModal"; modal.AnchorPoint = Vector2.new(0.5, 0.5)
	modal.Position = UDim2.new(0.5, 0, 0.5, 0); modal.Size = UDim2.new(0.88, 0, 0.86, 0)
	modal.BackgroundColor3 = Color3.fromRGB(13, 16, 24); modal.BackgroundTransparency = 0.02; modal.BorderSizePixel = 0
	modal.Visible = false; modal.ZIndex = 10
	makeCorner(modal, UDim.new(0, 14)); makeStroke(modal, Color3.fromRGB(232, 190, 98), 2.2); modal.Parent = sg
	local msc = Instance.new("UISizeConstraint"); msc.MaxSize = Vector2.new(680, 480); msc.MinSize = Vector2.new(330, 260); msc.Parent = modal

	local modalHdr = Instance.new("Frame")
	modalHdr.Name = "HeaderBar"; modalHdr.Size = UDim2.new(1, 0, 0, 48)
	modalHdr.BackgroundColor3 = Color3.fromRGB(22, 27, 42); modalHdr.BorderSizePixel = 0; modalHdr.ZIndex = 11
	makeCorner(modalHdr, UDim.new(0, 14)); modalHdr.Parent = modal

	local modalTitle = Instance.new("TextLabel")
	modalTitle.Position = UDim2.fromOffset(16, 8); modalTitle.Size = UDim2.new(1, -110, 0, 32)
	modalTitle.BackgroundTransparency = 1; modalTitle.Font = Enum.Font.GothamBlack; modalTitle.TextSize = 18
	modalTitle.TextXAlignment = Enum.TextXAlignment.Left; modalTitle.TextColor3 = Color3.fromRGB(255, 236, 162)
	modalTitle.TextStrokeTransparency = 0.45; modalTitle.TextTruncate = Enum.TextTruncate.AtEnd; modalTitle.ZIndex = 12; modalTitle.Parent = modalHdr

	local modalClose = Instance.new("TextButton")
	modalClose.AnchorPoint = Vector2.new(1, 0.5); modalClose.Position = UDim2.new(1, -10, 0.5, 0); modalClose.Size = UDim2.fromOffset(80, 34)
	modalClose.BackgroundColor3 = Color3.fromRGB(158, 42, 48); modalClose.BorderSizePixel = 0; modalClose.ZIndex = 12
	modalClose.Font = Enum.Font.GothamBlack; modalClose.TextSize = 14; modalClose.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(modalClose, UDim.new(0, 8)); modalClose.Parent = modalHdr
	modalClose.Activated:Connect(function() modal.Visible = false end)

	local modalBody = Instance.new("ScrollingFrame")
	modalBody.Position = UDim2.fromOffset(14, 56); modalBody.Size = UDim2.new(1, -28, 1, -66)
	modalBody.BackgroundTransparency = 1; modalBody.BorderSizePixel = 0; modalBody.AutomaticCanvasSize = Enum.AutomaticSize.Y
	modalBody.CanvasSize = UDim2.fromOffset(0, 0); modalBody.ScrollBarThickness = 7; modalBody.ZIndex = 11; modalBody.Parent = modal
	local mbList = Instance.new("UIListLayout"); mbList.Padding = UDim.new(0, 8); mbList.SortOrder = Enum.SortOrder.LayoutOrder; mbList.Parent = modalBody

	local activeModalMode = ""
	local codexActTab = 1
	local HOTBAR_KEY_NAMES = { "Q", "E", "R", "F" }
	local leaderboardEntries: { any } = {}
	local mapPlayerMarker: Frame? = nil
	local mapInfoLbl: TextLabel? = nil
	local rowOrder = 0

	local function clearBody()
		rowOrder = 0
		mapPlayerMarker = nil
		mapInfoLbl = nil
		for _, c in modalBody:GetChildren() do
			if not c:IsA("UIListLayout") then c:Destroy() end
		end
	end

	local function nextOrder(): number
		rowOrder += 1
		return rowOrder
	end

	local function addModalRow(
		title: string,
		subtitle: string,
		btnLabel: string?,
		btnCol: Color3?,
		onClick: (() -> ())?,
		atlasKey: string?,
		iconCol: number?,
		iconRow: number?,
		accentCol: Color3?,
		btn2Label: string?,
		btn2Col: Color3?,
		onClick2: (() -> ())?,
		rowHeight: number?,
		iconCellPx: number?
	)
		local h = rowHeight or 72
		local acc = accentCol or Color3.fromRGB(108, 128, 168)
		local row = Instance.new("Frame")
		row.LayoutOrder = nextOrder(); row.ZIndex = 12
		row.Size = UDim2.new(1, -10, 0, h); row.BackgroundColor3 = Color3.fromRGB(26, 32, 46); row.BorderSizePixel = 0
		makeCorner(row, UDim.new(0, 10)); makeStroke(row, acc, 1.6); row.Parent = modalBody

		-- Left solid color accent stripe for clear visual hierarchy
		local stripe = Instance.new("Frame")
		stripe.Size = UDim2.new(0, 5, 1, -12); stripe.Position = UDim2.fromOffset(5, 6)
		stripe.BackgroundColor3 = acc; stripe.BorderSizePixel = 0; stripe.ZIndex = 13
		makeCorner(stripe, UDim.new(1, 0)); stripe.Parent = row

		local xOff = 18
		if atlasKey and iconCol ~= nil and iconRow ~= nil then
			local icSz = math.min(58, h - 14)
			local ic = Instance.new("ImageLabel")
			ic.Position = UDim2.fromOffset(16, math.floor((h - icSz) / 2)); ic.Size = UDim2.fromOffset(icSz, icSz)
			ic.BackgroundColor3 = Color3.fromRGB(16, 20, 30); ic.ZIndex = 13
			makeCorner(ic, UDim.new(0, 8)); makeStroke(ic, acc, 1.2)
			if string.sub(atlasKey, 1, 8) == "speaker:" then
				setSpeakerPortrait(ic, string.sub(atlasKey, 9))
			else
				setAtlasIcon(ic, atlasKey, iconCol, iconRow, iconCellPx)
			end
			ic.Parent = row
			xOff = 24 + icSz
		end

		local hasTwoBtns = (btn2Label ~= nil and onClick2 ~= nil)
		local rightPad = if hasTwoBtns then 186 else (if btnLabel then 108 else 14)

		local t1 = Instance.new("TextLabel")
		t1.Position = UDim2.fromOffset(xOff, 7); t1.Size = UDim2.new(1, -(xOff + rightPad), 0, 22)
		t1.BackgroundTransparency = 1; t1.Font = Enum.Font.GothamBlack; t1.TextSize = 15
		t1.TextXAlignment = Enum.TextXAlignment.Left; t1.TextColor3 = Color3.fromRGB(252, 253, 255)
		t1.TextStrokeTransparency = 0.55; t1.Text = title; t1.TextTruncate = Enum.TextTruncate.AtEnd; t1.ZIndex = 13; t1.Parent = row

		local t2 = Instance.new("TextLabel")
		t2.Position = UDim2.fromOffset(xOff, 30); t2.Size = UDim2.new(1, -(xOff + rightPad), 1, -34)
		t2.BackgroundTransparency = 1; t2.Font = Enum.Font.GothamMedium; t2.TextSize = 13; t2.LineHeight = 1.15
		t2.TextXAlignment = Enum.TextXAlignment.Left; t2.TextYAlignment = Enum.TextYAlignment.Top
		t2.TextColor3 = Color3.fromRGB(218, 228, 244); t2.TextWrapped = true; t2.Text = subtitle; t2.ZIndex = 13; t2.Parent = row

		if btnLabel and onClick then
			local bw = if hasTwoBtns then 82 else 92
			local b = Instance.new("TextButton")
			b.AnchorPoint = Vector2.new(1, 0.5); b.Position = UDim2.new(1, -8, 0.5, 0); b.Size = UDim2.fromOffset(bw, 44)
			b.BackgroundColor3 = btnCol or Color3.fromRGB(52, 118, 210); b.BorderSizePixel = 0; b.ZIndex = 13
			b.Font = Enum.Font.GothamBlack; b.TextSize = 13; b.TextColor3 = Color3.new(1, 1, 1); b.Text = btnLabel
			b.TextStrokeTransparency = 0.55
			makeCorner(b, UDim.new(0, 8)); b.Parent = row
			b.Activated:Connect(onClick)
		end

		if hasTwoBtns and btn2Label and onClick2 then
			local b2 = Instance.new("TextButton")
			b2.AnchorPoint = Vector2.new(1, 0.5); b2.Position = UDim2.new(1, -96, 0.5, 0); b2.Size = UDim2.fromOffset(80, 44)
			b2.BackgroundColor3 = btn2Col or Color3.fromRGB(168, 76, 42); b2.BorderSizePixel = 0; b2.ZIndex = 13
			b2.Font = Enum.Font.GothamBlack; b2.TextSize = 13; b2.TextColor3 = Color3.new(1, 1, 1); b2.Text = btn2Label
			b2.TextStrokeTransparency = 0.55
			makeCorner(b2, UDim.new(0, 8)); b2.Parent = row
			b2.Activated:Connect(onClick2)
		end
	end

	local refreshLabels: () -> ()

	local function renderModal()
		if not modal.Visible or not profileState then return end
		clearBody()
		modalClose.Text = I18n.t(currentLang, "lbl_close")

		local clsId = profileState.activeClass or "barbarian"
		local clsDef = SkillsData.CLASSES[clsId] or SkillsData.CLASSES.barbarian
		local st = profileState.stats or {}
		local build = profileState.build or { statAlloc = { str = 0, dex = 0, vit = 0, ene = 0 }, skills = {}, hotbar = { "", "", "", "" } }

		if activeModalMode == "class_select" or activeModalMode == "armory" then
			-- 8-CLASS HD PORTRAIT SELECTION GRID (First-Spawn + Anytime Class Switch!)
			local isInitial = not (profileState.classPicked == true)
			modalTitle.Text = I18n.t(currentLang, "hdr_class_select")
			modalClose.Visible = not isInitial

			local gridFrame = Instance.new("Frame")
			gridFrame.LayoutOrder = nextOrder(); gridFrame.Size = UDim2.new(1, -10, 0, 0)
			gridFrame.AutomaticSize = Enum.AutomaticSize.Y; gridFrame.BackgroundTransparency = 1; gridFrame.ZIndex = 12
			gridFrame.Parent = modalBody
			local gl = Instance.new("UIGridLayout")
			gl.CellPadding = UDim2.fromOffset(10, 10)
			gl.CellSize = UDim2.new(0.5, -5, 0, 108)
			gl.SortOrder = Enum.SortOrder.LayoutOrder
			gl.Parent = gridFrame

			for idx, cid in SkillsData.CLASS_ORDER do
				local c = SkillsData.CLASSES[cid]
				local isCur = (clsId == cid) and not isInitial
				local pSpec = StoryData.CLASS_PORTRAITS[cid] or { col = 0, row = 0 }

				local card = Instance.new("Frame")
				card.LayoutOrder = idx; card.BackgroundColor3 = if isCur then Color3.fromRGB(34, 46, 62) else Color3.fromRGB(24, 30, 44)
				card.BorderSizePixel = 0; card.ZIndex = 13
				makeCorner(card, UDim.new(0, 10)); makeStroke(card, if isCur then Color3.fromRGB(255, 224, 112) else c.accent, if isCur then 2.4 else 1.6)
				card.Parent = gridFrame

				local pImg = Instance.new("ImageLabel")
				pImg.Position = UDim2.fromOffset(8, 12); pImg.Size = UDim2.fromOffset(82, 82)
				pImg.BackgroundColor3 = Color3.fromRGB(16, 18, 28); pImg.ZIndex = 14
				makeCorner(pImg, UDim.new(0, 8)); makeStroke(pImg, c.accent, 1.6)
				setAtlasIcon(pImg, "atlas_classes_v2", pSpec.col, pSpec.row, 256)
				pImg.Parent = card

				local nm = Instance.new("TextLabel")
				nm.Position = UDim2.fromOffset(98, 8); nm.Size = UDim2.new(1, -106, 0, 22)
				nm.BackgroundTransparency = 1; nm.Font = Enum.Font.GothamBlack; nm.TextSize = 16
				nm.TextXAlignment = Enum.TextXAlignment.Left; nm.TextColor3 = Color3.fromRGB(255, 250, 232)
				nm.Text = I18n.t(currentLang, "cls_" .. cid); nm.ZIndex = 14; nm.Parent = card

				local desc = Instance.new("TextLabel")
				desc.Position = UDim2.fromOffset(98, 31); desc.Size = UDim2.new(1, -106, 0, 36)
				desc.BackgroundTransparency = 1; desc.Font = Enum.Font.GothamMedium; desc.TextSize = 12
				desc.TextXAlignment = Enum.TextXAlignment.Left; desc.TextYAlignment = Enum.TextYAlignment.Top
				desc.TextColor3 = Color3.fromRGB(216, 226, 244); desc.TextWrapped = true
				desc.Text = I18n.t(currentLang, "cls_" .. cid .. "_desc"); desc.ZIndex = 14; desc.Parent = card

				local pickBtn = Instance.new("TextButton")
				pickBtn.AnchorPoint = Vector2.new(1, 1); pickBtn.Position = UDim2.new(1, -8, 1, -8)
				pickBtn.Size = UDim2.fromOffset(88, 32); pickBtn.BorderSizePixel = 0; pickBtn.ZIndex = 15
				pickBtn.BackgroundColor3 = if isCur then Color3.fromRGB(46, 114, 72) else c.accent
				pickBtn.Font = Enum.Font.GothamBlack; pickBtn.TextSize = 13; pickBtn.TextColor3 = Color3.new(1, 1, 1)
				pickBtn.TextStrokeTransparency = 0.5
				pickBtn.Text = if isCur then I18n.t(currentLang, "lbl_active") else I18n.t(currentLang, "lbl_start_class")
				makeCorner(pickBtn, UDim.new(0, 7)); pickBtn.Parent = card

				pickBtn.Activated:Connect(function()
					AudioController.playSfx("sfx_levelup", 0.50)
					if isInitial then
						storyRemote:FireServer({ action = "pick_initial_class", classId = cid })
					else
						actionRemote:FireServer({ action = "switch_class", classId = cid })
					end
					modal.Visible = false
				end)
			end

		elseif activeModalMode == "skills" then
			-- BUILD PRESETS ONLY (1-Click Auto Skill Allocation + Auto Q/E/R/F Hotbar!)
			modalClose.Visible = true
			modalTitle.Text = string.format("%s · %s", I18n.t(currentLang, "hdr_skills_modal"), I18n.t(currentLang, "cls_" .. clsId))

			-- Top Banner: Current Auto-Allocated [Q/E/R/F] Hotbar Preview
			local hbCard = Instance.new("Frame")
			hbCard.LayoutOrder = nextOrder(); hbCard.Size = UDim2.new(1, -10, 0, 74)
			hbCard.BackgroundColor3 = Color3.fromRGB(22, 28, 44); hbCard.BorderSizePixel = 0; hbCard.ZIndex = 12
			makeCorner(hbCard, UDim.new(0, 10)); makeStroke(hbCard, Color3.fromRGB(250, 204, 21), 1.6); hbCard.Parent = modalBody

			local hbTitle = Instance.new("TextLabel")
			hbTitle.Position = UDim2.fromOffset(12, 5); hbTitle.Size = UDim2.new(1, -24, 0, 18)
			hbTitle.BackgroundTransparency = 1; hbTitle.Font = Enum.Font.GothamBlack; hbTitle.TextSize = 13
			hbTitle.TextXAlignment = Enum.TextXAlignment.Left; hbTitle.TextColor3 = Color3.fromRGB(255, 226, 128)
			hbTitle.Text = I18n.t(currentLang, "lbl_build_auto_hint"); hbTitle.ZIndex = 13; hbTitle.Parent = hbCard

			local hbStrip = Instance.new("Frame")
			hbStrip.Position = UDim2.fromOffset(10, 26); hbStrip.Size = UDim2.new(1, -20, 0, 42)
			hbStrip.BackgroundTransparency = 1; hbStrip.ZIndex = 13; hbStrip.Parent = hbCard
			local hgl = Instance.new("UIGridLayout"); hgl.CellPadding = UDim2.fromOffset(6, 0); hgl.CellSize = UDim2.new(0.25, -5, 1, 0); hgl.SortOrder = Enum.SortOrder.LayoutOrder; hgl.Parent = hbStrip

			local hb = build.hotbar or { "", "", "", "" }
			local hardSkills = build.skills or {}
			for i = 1, 4 do
				local sid = hb[i] or ""
				local sk = if sid ~= "" then SkillsData.SKILLS[sid] else nil
				local pill = Instance.new("Frame")
				pill.LayoutOrder = i; pill.BackgroundColor3 = Color3.fromRGB(32, 40, 60); pill.BorderSizePixel = 0; pill.ZIndex = 14
				makeCorner(pill, UDim.new(0, 7)); makeStroke(pill, Color3.fromRGB(112, 148, 212), 1.2); pill.Parent = hbStrip
				if sk then
					local ic = Instance.new("ImageLabel")
					ic.Position = UDim2.fromOffset(4, 4); ic.Size = UDim2.fromOffset(34, 34); ic.BackgroundTransparency = 1; ic.ZIndex = 15
					makeCorner(ic, UDim.new(0, 6)); setAtlasIcon(ic, sk.atlasKey, sk.atlasCol, sk.atlasRow); ic.Parent = pill
				end
				local sl = Instance.new("TextLabel")
				sl.Position = UDim2.fromOffset(42, 3); sl.Size = UDim2.new(1, -46, 1, -6)
				sl.BackgroundTransparency = 1; sl.Font = Enum.Font.GothamBlack; sl.TextSize = 11; sl.TextWrapped = true
				sl.TextXAlignment = Enum.TextXAlignment.Left; sl.TextColor3 = Color3.fromRGB(252, 253, 255); sl.ZIndex = 15
				local sName = if sk then (if currentLang == "ko" then sk.nameKo else sk.nameEn) else "---"
				local lv = if sk then math.max(1, hardSkills[sid] or 1) else 0
				sl.Text = string.format("[%s] %s\nLv.%d", HOTBAR_KEY_NAMES[i], sName, lv)
				sl.Parent = pill
			end

			-- 4 Class Build Presets ONLY
			for _, pr in clsDef.presets do
				local isCurPreset = (build.presetId == pr.id)
				local pName = if currentLang == "ko" then pr.nameKo else pr.nameEn
				local pTag = if currentLang == "ko" then pr.tagKo else pr.tagEn
				local skNames: { string } = {}
				for idx, sid in pr.skillBar do
					if idx > 4 then break end
					local s = SkillsData.SKILLS[sid]
					if s then
						table.insert(skNames, string.format("[%s]%s", HOTBAR_KEY_NAMES[idx], if currentLang == "ko" then s.nameKo else s.nameEn))
					end
				end
				local iconSk = SkillsData.SKILLS[pr.skillBar[1]] or SkillsData.SKILLS[clsDef.starterSkillId]
				local fullSub = pTag .. "\n" .. table.concat(skNames, " · ")

				addModalRow(
					(if isCurPreset then "★ " else "") .. pName,
					fullSub,
					if isCurPreset then I18n.t(currentLang, "lbl_active") else I18n.t(currentLang, "lbl_apply"),
					if isCurPreset then Color3.fromRGB(40, 128, 76) else Color3.fromRGB(136, 46, 218),
					function()
						actionRemote:FireServer({ action = "apply_preset", presetId = pr.id })
					end,
					iconSk.atlasKey, iconSk.atlasCol, iconSk.atlasRow,
					if isCurPreset then Color3.fromRGB(250, 204, 21) else clsDef.accent,
					nil, nil, nil, 88
				)
			end

		elseif activeModalMode == "stats" then
			modalClose.Visible = true
			modalTitle.Text = string.format("%s · %s Lv.%d", I18n.t(currentLang, "hdr_stats_modal"), I18n.t(currentLang, "cls_" .. clsId), profileState.level or 1)
			local ptsLeft = st.statPointsLeft or 0
			local resetLbl = if (profileState.level or 1) <= 10 then I18n.t(currentLang, "lbl_reset_free") else I18n.t(currentLang, "lbl_reset_gold")

			addModalRow(
				string.format("%s: %d  (ATK %d · Spell +%d%%)", I18n.t(currentLang, "lbl_stat_pts"), ptsLeft, st.atk or 0, st.spellPowerPct or 0),
				string.format("HP %d · MP %d · AR %d · DEF %d · Crit %d%%", st.maxHp or 0, st.maxMp or 0, st.attackRating or 0, st.def or 0, st.crit or 0),
				I18n.t(currentLang, "lbl_auto_stat"), if ptsLeft > 0 then Color3.fromRGB(34, 158, 92) else Color3.fromRGB(64, 72, 90),
				function() if ptsLeft > 0 then actionRemote:FireServer({ action = "auto_alloc_stats" }) end end,
				nil, nil, nil, Color3.fromRGB(250, 204, 21),
				resetLbl, Color3.fromRGB(164, 54, 56),
				function() actionRemote:FireServer({ action = "reset_build" }) end
			)

			local alloc = build.statAlloc or {}
			local statSpecs = {
				{ key = "str", i18n = "lbl_str", total = st.str or 0, inv = alloc.str or 0, desc = "Melee Weapon Damage% & Heavy Gear", descKo = "근접 무기 피해% 증가", col = Color3.fromRGB(239, 68, 68) },
				{ key = "dex", i18n = "lbl_dex", total = st.dex or 0, inv = alloc.dex or 0, desc = "Attack Rating, Block%, Crit%, Bow Damage", descKo = "명중률(AR)·방패 막기%·치명타·활 피해", col = Color3.fromRGB(34, 197, 94) },
				{ key = "vit", i18n = "lbl_vit", total = st.vit or 0, inv = alloc.vit or 0, desc = string.format("Max HP (+%.0f HP per point)", clsDef.hpPerVit * 2), descKo = string.format("최대 생명력 (포인트당 +%.0f HP)", clsDef.hpPerVit * 2), col = Color3.fromRGB(245, 158, 11) },
				{ key = "ene", i18n = "lbl_ene", total = st.ene or 0, inv = alloc.ene or 0, desc = string.format("Max MP (+%.0f MP/pt) & Spell +1.25%%", clsDef.mpPerEne * 2), descKo = string.format("최대 마나 (+%.0f MP/pt) · 주문력 +1.25%%", clsDef.mpPerEne * 2), col = Color3.fromRGB(59, 130, 246) },
			}
			for _, sp in statSpecs do
				addModalRow(
					string.format("%s: %d  (+%d)", I18n.t(currentLang, sp.i18n), sp.total, sp.inv),
					if currentLang == "ko" then sp.descKo else sp.desc,
					"+1", if ptsLeft > 0 then sp.col else Color3.fromRGB(64, 72, 90),
					function() if ptsLeft > 0 then actionRemote:FireServer({ action = "alloc_stat", stat = sp.key, amount = 1 }) end end,
					nil, nil, nil, sp.col,
					"+5", if ptsLeft >= 5 then Color3.fromRGB(196, 120, 28) else Color3.fromRGB(64, 72, 90),
					function() if ptsLeft > 0 then actionRemote:FireServer({ action = "alloc_stat", stat = sp.key, amount = 5 }) end end
				)
			end

			addModalRow(
				string.format("%s %d%% · %s %d%% · %s %d%% · %s %d%%",
					I18n.t(currentLang, "lbl_res_fire"), st.fireRes or 0,
					I18n.t(currentLang, "lbl_res_cold"), st.coldRes or 0,
					I18n.t(currentLang, "lbl_res_light"), st.lightRes or 0,
					I18n.t(currentLang, "lbl_res_poison"), st.poisonRes or 0
				),
				string.format("FCR %d%% · IAS %d%% · FRW %d%% · Block %d%% · LL %d%% · CB %d%%", st.fcrPct or 0, st.iasPct or 0, st.frwPct or 0, st.blockChance or 0, st.lifeLeech or 0, st.crushingBlow or 0),
				nil, nil, nil, nil, nil, nil, Color3.fromRGB(56, 189, 248)
			)

			if profileState.isStudio == true then
				local dsOn = profileState.dataStoreOnline == true
				addModalRow(
					I18n.t(currentLang, "lbl_studio_tools"),
					if dsOn then I18n.t(currentLang, "lbl_ds_on_hint") else I18n.t(currentLang, "lbl_ds_off_hint"),
					I18n.t(currentLang, "lbl_studio_lv5"), Color3.fromRGB(34, 158, 92),
					function() actionRemote:FireServer({ action = "studio_boost_lv" }) end,
					nil, nil, nil, if dsOn then Color3.fromRGB(52, 211, 153) else Color3.fromRGB(245, 158, 11),
					I18n.t(currentLang, "lbl_studio_save"), Color3.fromRGB(52, 118, 210),
					function() actionRemote:FireServer({ action = "studio_force_save" }) end,
					84
				)
			end

		elseif activeModalMode == "map" then
			-- ACT I ~ IV INTERACTIVE WORLD MAP (Adapts to Current Act, Shows Live Position, 10 Act Bosses & Fast Travel!)
			modalClose.Visible = true
			local curEp = math.clamp(profileState.storyEp or 1, 1, StoryData.MAX_EPISODE)
			local curAct = StoryData.getActOfEpisode(curEp)
			local actSpec = StoryData.getAct(curAct)
			modalTitle.Text = string.format("%s · %s", if currentLang == "ko" then actSpec.nameKo else actSpec.nameEn, I18n.t(currentLang, "btn_map"))

			local MIN_X, MAX_X = -62, 366
			local MIN_Z, MAX_Z = -52, 52
			local function worldToMap(wx: number, wz: number): (number, number)
				local ux = math.clamp((wx - MIN_X) / (MAX_X - MIN_X), 0.02, 0.98)
				local uz = math.clamp((wz - MIN_Z) / (MAX_Z - MIN_Z), 0.06, 0.94)
				return ux, uz
			end

			local mapCanvas = Instance.new("Frame")
			mapCanvas.LayoutOrder = nextOrder(); mapCanvas.Size = UDim2.new(1, -10, 0, 212)
			mapCanvas.BackgroundColor3 = Color3.fromRGB(16, 20, 32); mapCanvas.BorderSizePixel = 0; mapCanvas.ZIndex = 12
			mapCanvas.ClipsDescendants = true
			makeCorner(mapCanvas, UDim.new(0, 12)); makeStroke(mapCanvas, actSpec.accent, 2.2)
			mapCanvas.Parent = modalBody

			-- 3 Colored Region Zones tailored to Current Act
			local function addZoneBand(x1: number, x2: number, col: Color3, label: string)
				local u1 = (x1 - MIN_X) / (MAX_X - MIN_X)
				local u2 = (x2 - MIN_X) / (MAX_X - MIN_X)
				local f = Instance.new("Frame")
				f.Position = UDim2.fromScale(u1, 0); f.Size = UDim2.fromScale(u2 - u1, 1)
				f.BackgroundColor3 = col; f.BackgroundTransparency = 0.65; f.BorderSizePixel = 0; f.ZIndex = 13
				f.Parent = mapCanvas
				local div = Instance.new("Frame")
				div.Size = UDim2.new(0, 1, 1, 0); div.Position = UDim2.new(1, 0, 0, 0)
				div.BackgroundColor3 = Color3.fromRGB(200, 216, 240); div.BackgroundTransparency = 0.65; div.BorderSizePixel = 0; div.ZIndex = 14
				div.Parent = f
				local lbl = Instance.new("TextLabel")
				lbl.Position = UDim2.fromOffset(6, 5); lbl.Size = UDim2.new(1, -10, 0, 20)
				lbl.BackgroundTransparency = 1; lbl.Font = Enum.Font.GothamBlack; lbl.TextSize = 12
				lbl.TextXAlignment = Enum.TextXAlignment.Left; lbl.TextColor3 = Color3.fromRGB(250, 252, 255)
				lbl.TextStrokeTransparency = 0.4; lbl.Text = label; lbl.ZIndex = 15; lbl.Parent = f
			end

			addZoneBand(-62, 62, Color3.fromRGB(38, 128, 86), if currentLang == "ko" then actSpec.zone1Ko else actSpec.zone1En)
			addZoneBand(62, 224, Color3.fromRGB(42, 102, 178), (if currentLang == "ko" then actSpec.zone2Ko else actSpec.zone2En) .. " (" .. actSpec.lvRange .. ")")
			addZoneBand(224, 366, Color3.fromRGB(152, 42, 74), if currentLang == "ko" then actSpec.zone3Ko else actSpec.zone3En)

			-- East-West Main Road line
			local road = Instance.new("Frame")
			road.AnchorPoint = Vector2.new(0, 0.5); road.Position = UDim2.fromScale(0.03, 0.50)
			road.Size = UDim2.new(0.94, 0, 0, 6); road.BackgroundColor3 = Color3.fromRGB(196, 174, 134)
			road.BackgroundTransparency = 0.42; road.BorderSizePixel = 0; road.ZIndex = 14
			makeCorner(road, UDim.new(1, 0)); road.Parent = mapCanvas

			local function addPin(wx: number, wz: number, text: string, bgCol: Color3, sz: number, zIdx: number)
				local ux, uz = worldToMap(wx, wz)
				local pin = Instance.new("Frame")
				pin.AnchorPoint = Vector2.new(0.5, 0.5); pin.Position = UDim2.fromScale(ux, uz)
				pin.Size = UDim2.fromOffset(sz, sz); pin.BackgroundColor3 = bgCol; pin.BorderSizePixel = 0; pin.ZIndex = zIdx
				makeCorner(pin, UDim.new(1, 0)); makeStroke(pin, Color3.new(1, 1, 1), 1.4)
				pin.Parent = mapCanvas
				local pl = Instance.new("TextLabel")
				pl.AnchorPoint = Vector2.new(0.5, 0); pl.Position = UDim2.new(0.5, 0, 1, 1)
				pl.Size = UDim2.fromOffset(82, 15); pl.BackgroundTransparency = 1
				pl.Font = Enum.Font.GothamBlack; pl.TextSize = 10; pl.TextColor3 = Color3.fromRGB(252, 253, 255)
				pl.TextStrokeTransparency = 0.25; pl.Text = text; pl.ZIndex = zIdx + 1; pl.Parent = pin
				return pin
			end

			addPin(StoryData.SCARECROW_POS.X, StoryData.SCARECROW_POS.Z, if currentLang == "ko" then "허수아비" else "Scarecrow", Color3.fromRGB(245, 180, 42), 11, 15)
			addPin(WorldConfig.BOSS_STAGING_POS.X, WorldConfig.BOSS_STAGING_POS.Z, if currentLang == "ko" then "보스 협동" else "Co-op Boss", Color3.fromRGB(239, 68, 68), 14, 16)
			addPin(WorldConfig.TOWER_STAGING_POS.X, WorldConfig.TOWER_STAGING_POS.Z, if currentLang == "ko" then "무한의 탑" else "Tower", Color3.fromRGB(168, 85, 247), 14, 16)

			-- Show Current Act's 10 Story Mid-Boss Pins
			local completed = profileState.storyCompleted or {}
			for epNum = actSpec.epStart, actSpec.epEnd do
				local ep = StoryData.getEpisode(epNum)
				if not ep then continue end
				local isDone = completed[ep.ep] == true or completed[tostring(ep.ep)] == true
				local isCur = ((profileState.storyEp or 1) == ep.ep)
				local col = if isCur then Color3.fromRGB(250, 204, 21) elseif isDone then Color3.fromRGB(52, 211, 153) else Color3.fromRGB(96, 108, 132)
				local label = if isCur then ("★" .. tostring(ep.ep) .. (if currentLang == "ko" then "화" else "EP")) elseif isDone then ("✓" .. tostring(ep.ep)) else tostring(ep.ep)
				addPin(ep.bossPos.X, ep.bossPos.Z, label, col, if isCur then 16 else 10, if isCur then 18 else 15)
			end

			-- Same-Rebirth-Tier Multiplayer Ally Pins on World Map
			for _, ally in coopTierState.allies do
				addPin(tonumber(ally.x) or 0, tonumber(ally.z) or 0, "● " .. tostring(ally.name or I18n.t(currentLang, "lbl_ally_pin")), Color3.fromRGB(74, 222, 128), 13, 19)
			end

			local pMarker = Instance.new("Frame")
			pMarker.Name = "PlayerDot"; pMarker.AnchorPoint = Vector2.new(0.5, 0.5); pMarker.Position = UDim2.fromScale(0.15, 0.5)
			pMarker.Size = UDim2.fromOffset(18, 18); pMarker.BackgroundColor3 = Color3.fromRGB(34, 238, 255); pMarker.BorderSizePixel = 0; pMarker.ZIndex = 20
			makeCorner(pMarker, UDim.new(1, 0)); makeStroke(pMarker, Color3.fromRGB(255, 255, 255), 2.6)
			pMarker.Parent = mapCanvas
			local pLbl = Instance.new("TextLabel")
			pLbl.AnchorPoint = Vector2.new(0.5, 1); pLbl.Position = UDim2.new(0.5, 0, 0, -2)
			pLbl.Size = UDim2.fromOffset(64, 18); pLbl.BackgroundColor3 = Color3.fromRGB(12, 16, 28); pLbl.BackgroundTransparency = 0.15
			pLbl.Font = Enum.Font.GothamBlack; pLbl.TextSize = 11; pLbl.TextColor3 = Color3.fromRGB(96, 245, 255)
			pLbl.Text = "● " .. I18n.t(currentLang, "lbl_you_are_here"); pLbl.ZIndex = 21
			makeCorner(pLbl, UDim.new(0, 5)); pLbl.Parent = pMarker
			mapPlayerMarker = pMarker

			local infoBar = Instance.new("TextLabel")
			infoBar.LayoutOrder = nextOrder(); infoBar.Size = UDim2.new(1, -10, 0, 34)
			infoBar.BackgroundColor3 = Color3.fromRGB(24, 30, 44); infoBar.BorderSizePixel = 0; infoBar.ZIndex = 12
			infoBar.Font = Enum.Font.GothamBlack; infoBar.TextSize = 13; infoBar.TextColor3 = Color3.fromRGB(252, 253, 255)
			infoBar.Text = "..."; makeCorner(infoBar, UDim.new(0, 8)); makeStroke(infoBar, Color3.fromRGB(96, 180, 255), 1.4)
			infoBar.Parent = modalBody
			mapInfoLbl = infoBar

			local wpStrip = Instance.new("Frame")
			wpStrip.LayoutOrder = nextOrder(); wpStrip.Size = UDim2.new(1, -10, 0, 46); wpStrip.BackgroundTransparency = 1; wpStrip.ZIndex = 12
			wpStrip.Parent = modalBody
			local wgl = Instance.new("UIGridLayout"); wgl.CellPadding = UDim2.fromOffset(6, 0); wgl.CellSize = UDim2.new(0.25, -5, 1, 0); wgl.SortOrder = Enum.SortOrder.LayoutOrder; wgl.Parent = wpStrip

			local waypoints = {
				{ label = if currentLang == "ko" then actSpec.zone1Ko else actSpec.zone1En, act = "warp_town", col = Color3.fromRGB(36, 134, 86) },
				{ label = if currentLang == "ko" then actSpec.zone2Ko else actSpec.zone2En, act = "warp_wilds", col = Color3.fromRGB(42, 108, 192) },
				{ label = if currentLang == "ko" then actSpec.zone3Ko else actSpec.zone3En, act = "warp_court", col = Color3.fromRGB(168, 48, 76) },
				{ label = I18n.t(currentLang, "wp_plaza"), act = "warp_plaza", col = Color3.fromRGB(126, 42, 206) },
			}
			for i, wp in waypoints do
				local wb = Instance.new("TextButton")
				wb.LayoutOrder = i; wb.BackgroundColor3 = wp.col; wb.BorderSizePixel = 0; wb.ZIndex = 13
				wb.Font = Enum.Font.GothamBlack; wb.TextSize = 12; wb.TextColor3 = Color3.new(1, 1, 1)
				wb.TextStrokeTransparency = 0.45; wb.Text = "> " .. wp.label
				makeCorner(wb, UDim.new(0, 8)); makeStroke(wb, Color3.fromRGB(255, 236, 168), 1.2); wb.Parent = wpStrip
				wb.Activated:Connect(function()
					coopRemote:FireServer({ action = wp.act })
					modal.Visible = false
				end)
			end

			-- Studio Quick-Test Helper (Only shown inside Roblox Studio!)
			if profileState.isStudio == true then
				local dsOn = profileState.dataStoreOnline == true
				addModalRow(
					I18n.t(currentLang, "lbl_studio_tools"),
					if dsOn then I18n.t(currentLang, "lbl_ds_on_hint") else I18n.t(currentLang, "lbl_ds_off_hint"),
					I18n.t(currentLang, "lbl_studio_party"), Color3.fromRGB(14, 165, 233),
					function() actionRemote:FireServer({ action = "studio_sim_party" }) end,
					nil, nil, nil, if dsOn then Color3.fromRGB(52, 211, 153) else Color3.fromRGB(245, 158, 11),
					I18n.t(currentLang, "lbl_studio_act"), Color3.fromRGB(147, 51, 234),
					function() actionRemote:FireServer({ action = "studio_jump_act" }) end,
					84
				)
			end

		elseif activeModalMode == "codex" then
			modalClose.Visible = true
			modalTitle.Text = string.format("ACT %d · %s", codexActTab, I18n.t(currentLang, "hdr_codex"))
			-- 4-Act Tab Selector Strip (Act 1 / Act 2 / Act 3 / Act 4)
			local actStrip = Instance.new("Frame")
			actStrip.LayoutOrder = nextOrder(); actStrip.Size = UDim2.new(1, -10, 0, 38); actStrip.BackgroundTransparency = 1; actStrip.ZIndex = 12
			actStrip.Parent = modalBody
			local agl = Instance.new("UIGridLayout"); agl.CellPadding = UDim2.fromOffset(6, 0); agl.CellSize = UDim2.new(0.25, -5, 1, 0); agl.SortOrder = Enum.SortOrder.LayoutOrder; agl.Parent = actStrip
			for a = 1, 4 do
				local as = StoryData.getAct(a)
				local ab = Instance.new("TextButton")
				ab.LayoutOrder = a; ab.BorderSizePixel = 0; ab.ZIndex = 13
				ab.BackgroundColor3 = if codexActTab == a then as.accent else Color3.fromRGB(30, 36, 52)
				ab.Font = Enum.Font.GothamBlack; ab.TextSize = 13
				ab.TextColor3 = if codexActTab == a then Color3.new(1, 1, 1) else Color3.fromRGB(204, 216, 236)
				ab.Text = string.format("ACT %d (%d–%d)", a, as.epStart, as.epEnd)
				makeCorner(ab, UDim.new(0, 8)); makeStroke(ab, if codexActTab == a then Color3.fromRGB(255, 236, 160) else Color3.fromRGB(76, 88, 118), if codexActTab == a then 2 else 1)
				ab.Parent = actStrip
				ab.Activated:Connect(function() codexActTab = a; renderModal() end)
			end

			local curEp = profileState.storyEp or 1
			local completed = profileState.storyCompleted or {}
			local selAct = StoryData.getAct(codexActTab)
			for epNum = selAct.epStart, selAct.epEnd do
				local ep = StoryData.getEpisode(epNum)
				if not ep then continue end
				local isDone = completed[ep.ep] == true or completed[tostring(ep.ep)] == true
				local isCur = (curEp == ep.ep)
				local unlocked = isDone or isCur or (curEp > ep.ep)
				local prefix = if isDone then (if currentLang == "ko" then "[완료] " else "[DONE] ") elseif isCur then "★ " else (if currentLang == "ko" then "[잠금] " else "[LOCK] ")
				local title = prefix .. (if currentLang == "ko" then ep.titleKo else ep.titleEn)
				local relTxt = if ep.relic then (" · [" .. (if currentLang == "ko" then ep.relic.nameKo else ep.relic.nameEn) .. "]") else ""
				local sub = (if currentLang == "ko" then ep.summaryKo else ep.summaryEn) .. relTxt
				local spk = ep.introLines[1].speaker
				addModalRow(
					title,
					sub,
					if unlocked then I18n.t(currentLang, "lbl_replay") else nil,
					Color3.fromRGB(184, 124, 24),
					if unlocked then function()
						modal.Visible = false
						storyRemote:FireServer({ action = "replay_codex", ep = ep.ep })
					end else nil,
					"speaker:" .. spk, 0, 0,
					if isDone then Color3.fromRGB(52, 211, 153) elseif isCur then Color3.fromRGB(250, 204, 21) else Color3.fromRGB(84, 94, 118),
					nil, nil, nil, 86, 256
				)
			end

		elseif activeModalMode == "settings" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "hdr_settings")
			addModalRow(
				I18n.t(currentLang, "lbl_language"),
				if currentLang == "ko" then "현재: 한국어 (Korean)" else "Current: English",
				I18n.t(currentLang, "lang_toggle"), Color3.fromRGB(52, 118, 210),
				function()
					currentLang = if currentLang == "en" then "ko" else "en"
					refreshLabels()
				end,
				nil, nil, nil, Color3.fromRGB(96, 165, 250)
			)
			addModalRow(
				I18n.t(currentLang, "lbl_music"),
				if AudioController.isBgmEnabled() then "ON" else "OFF",
				if AudioController.isBgmEnabled() then I18n.t(currentLang, "lbl_bgm_on") else I18n.t(currentLang, "lbl_bgm_off"),
				if AudioController.isBgmEnabled() then Color3.fromRGB(40, 134, 84) else Color3.fromRGB(110, 62, 68),
				function() AudioController.toggleBgm(); renderModal() end,
				nil, nil, nil, Color3.fromRGB(52, 211, 153)
			)
			addModalRow(
				I18n.t(currentLang, "lbl_return_title"),
				I18n.t(currentLang, "title_sub"),
				"OK", Color3.fromRGB(178, 114, 24),
				function()
					modal.Visible = false
					titleRoot.Visible = true
				end,
				nil, nil, nil, Color3.fromRGB(250, 204, 21)
			)

		elseif activeModalMode == "bag" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "btn_bag")
			addModalRow(
				string.format("ATK %d · DEF %d · CRIT %d%% · AR %d", st.atk or 0, st.def or 0, st.crit or 0, st.attackRating or 0),
				string.format("MaxHP %d · MaxMP %d · %s: %d · %s: F%d", st.maxHp or 0, st.maxMp or 0, I18n.t(currentLang, "lbl_gold"), profileState.gold or 0, I18n.t(currentLang, "lbl_best_tower"), profileState.towerBestFloor or 0),
				I18n.t(currentLang, "lbl_rank"), Color3.fromRGB(126, 58, 214),
				function()
					activeModalMode = "leaderboard"
					actionRemote:FireServer({ action = "get_leaderboard" })
					renderModal()
				end,
				nil, nil, nil, Color3.fromRGB(246, 212, 120),
				if AudioController.isBgmEnabled() then I18n.t(currentLang, "lbl_bgm_on") else I18n.t(currentLang, "lbl_bgm_off"),
				if AudioController.isBgmEnabled() then Color3.fromRGB(46, 128, 88) else Color3.fromRGB(94, 68, 74),
				function() AudioController.toggleBgm(); renderModal() end
			)
			for _, slot in ItemsData.SLOTS do
				local eq = profileState.equipped and profileState.equipped[slot]
				if eq then
					local nm = (if currentLang == "ko" then eq.nameKo else eq.nameEn) .. (if (eq.reinforce or 0) > 0 then (" +" .. tostring(eq.reinforce)) else "")
					addModalRow(
						"[" .. I18n.t(currentLang, "slot_" .. slot) .. "] " .. nm,
						string.format("ATK+%d · DEF+%d · HP+%d · MP+%d", eq.atk or 0, eq.def or 0, eq.hp or 0, eq.mp or 0),
						I18n.t(currentLang, "lbl_active"), Color3.fromRGB(46, 92, 64), function() end,
						"atlas_items_v1", eq.atlasCol, eq.atlasRow, ItemsData.RARITY_COLOR[eq.rarity]
					)
				end
			end
			for _, item in profileState.inventory or {} do
				local nm = if currentLang == "ko" then item.nameKo else item.nameEn
				addModalRow(
					nm,
					string.format("[%s] ATK+%d · DEF+%d · HP+%d (%dG)", I18n.t(currentLang, "slot_" .. item.slot), item.atk or 0, item.def or 0, item.hp or 0, item.sellGold or 0),
					I18n.t(currentLang, "lbl_equip"), Color3.fromRGB(36, 146, 86),
					function() actionRemote:FireServer({ action = "equip", uid = item.uid }) end,
					"atlas_items_v1", item.atlasCol, item.atlasRow, ItemsData.RARITY_COLOR[item.rarity],
					I18n.t(currentLang, "lbl_sell"), Color3.fromRGB(186, 88, 36),
					function() actionRemote:FireServer({ action = "sell", uid = item.uid }) end
				)
			end
		elseif activeModalMode == "leaderboard" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "lbl_leaderboard")
			addModalRow(
				I18n.t(currentLang, "btn_bag"),
				I18n.t(currentLang, "lbl_best_tower") .. ": F" .. tostring(profileState.towerBestFloor or 0),
				"← " .. I18n.t(currentLang, "btn_bag"), Color3.fromRGB(64, 82, 118),
				function() activeModalMode = "bag"; renderModal() end,
				nil, nil, nil, Color3.fromRGB(192, 132, 252)
			)
			for idx, entry in leaderboardEntries do
				local medal = if idx == 1 then "#1 ★ " elseif idx == 2 then "#2 ★ " elseif idx == 3 then "#3 ★ " else ("#" .. tostring(idx) .. " ")
				addModalRow(
					medal .. tostring(entry.name or "Hero"),
					string.format("%s: F%d  ·  Lv.%d", I18n.t(currentLang, "lbl_best_tower"), entry.floor or 0, entry.level or 1),
					nil, nil, nil, nil, nil, nil,
					if idx == 1 then Color3.fromRGB(250, 204, 21) else Color3.fromRGB(128, 148, 192)
				)
			end
		elseif activeModalMode == "altar" then
			modalClose.Visible = true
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
					if maxed then Color3.fromRGB(64, 72, 90) else sp.col,
					function() if not maxed then actionRemote:FireServer({ action = "upgrade_altar", stat = sp.stat }) end end,
					nil, nil, nil, sp.col
				)
			end
		elseif activeModalMode == "shop" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "npc_grimli")
			addModalRow(I18n.t(currentLang, "pot_hp") .. " (35G)", "HP 45% 즉시 회복", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(206, 48, 56), function() actionRemote:FireServer({ action = "buy_potion", kind = "hp" }) end, "atlas_items_v1", 2, 3, Color3.fromRGB(224, 68, 76))
			addModalRow(I18n.t(currentLang, "pot_mp") .. " (35G)", "MP 55% 즉시 회복", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(48, 122, 232), function() actionRemote:FireServer({ action = "buy_potion", kind = "mp" }) end, "atlas_items_v1", 3, 3, Color3.fromRGB(72, 148, 248))
			local wpn = profileState.equipped and profileState.equipped.weapon
			local rlv = (wpn and wpn.reinforce) or 0
			local rcost = 80 + rlv * 65
			addModalRow(I18n.t(currentLang, "lbl_reinforce") .. string.format(" (+%d → +%d)", rlv, rlv + 1), string.format("Cost: %d Gold", rcost), I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(214, 132, 28), function() actionRemote:FireServer({ action = "reinforce_weapon" }) end, "atlas_items_v1", 1, 0, Color3.fromRGB(250, 204, 21))
		elseif activeModalMode == "bank" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "npc_elwin")
			addModalRow(I18n.t(currentLang, "lbl_gold") .. ": " .. tostring(profileState.gold or 0), I18n.t(currentLang, "lbl_bank_gold") .. ": " .. tostring(profileState.bankGold or 0), I18n.t(currentLang, "lbl_deposit"), Color3.fromRGB(204, 152, 28), function() actionRemote:FireServer({ action = "bank_deposit" }) end, nil, nil, nil, Color3.fromRGB(250, 204, 21))
			addModalRow(I18n.t(currentLang, "lbl_bank_gold") .. ": " .. tostring(profileState.bankGold or 0), "Safe Gold Vault", I18n.t(currentLang, "lbl_withdraw"), Color3.fromRGB(56, 128, 204), function() actionRemote:FireServer({ action = "bank_withdraw" }) end, nil, nil, nil, Color3.fromRGB(96, 165, 250))
		elseif activeModalMode == "tavern" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "npc_balian")
			addModalRow(I18n.t(currentLang, "lbl_rest"), I18n.t(currentLang, "lbl_free_tag"), "OK", Color3.fromRGB(34, 158, 92), function()
				actionRemote:FireServer({ action = "tavern_rest" })
				modal.Visible = false
			end, nil, nil, nil, Color3.fromRGB(52, 211, 153))
		elseif activeModalMode == "warp_plaza" then
			modalClose.Visible = true
			modalTitle.Text = I18n.t(currentLang, "npc_malfuon")
			addModalRow(I18n.t(currentLang, "prompt_warp_boss"), I18n.t(currentLang, "tower_pad_sub"), "GO", Color3.fromRGB(147, 51, 234), function()
				coopRemote:FireServer({ action = "warp_boss_plaza" })
				modal.Visible = false
			end, nil, nil, nil, Color3.fromRGB(192, 132, 252))
		end
	end

	local function toggleModal(mode: string)
		if modal.Visible and activeModalMode == mode then
			modal.Visible = false
		else
			activeModalMode = mode
			modal.Visible = true
			renderModal()
		end
	end

	classSwitchBtn.Activated:Connect(function() toggleModal("class_select") end)
	questPill.Activated:Connect(function()
		if not profileState then return end
		if (profileState.storyEp or 1) > StoryData.MAX_EPISODE then
			openEndingCredits()
		elseif (profileState.tutorialStep or 0) >= 3 then
			codexActTab = StoryData.getActOfEpisode(profileState.storyEp or 1)
			toggleModal("codex")
		end
	end)
	statsBtn.Activated:Connect(function() toggleModal("stats") end)
	skillsBtn.Activated:Connect(function() toggleModal("skills") end)
	mapBtn.Activated:Connect(function() toggleModal("map") end)
	bagBtn.Activated:Connect(function() toggleModal("bag") end)
	townBtn.Activated:Connect(function() coopRemote:FireServer({ action = "warp_town" }) end)

	-- Title Screen Buttons
	titleStartBtn.Activated:Connect(function()
		AudioController.playSfx("sfx_levelup", 0.52)
		titleSetCard.Visible = false
		titleRoot.Visible = false
		if profileState and not (profileState.classPicked == true) then
			activeModalMode = "class_select"
			modal.Visible = true
			renderModal()
		end
	end)
	titleSettingsBtn.Activated:Connect(function()
		AudioController.playSfx("sfx_npc", 0.45)
		titleSetCard.Visible = not titleSetCard.Visible
	end)
	tsBgmBtn.Activated:Connect(function()
		AudioController.toggleBgm()
		tsBgmBtn.Text = string.format("%s: %s", I18n.t(currentLang, "lbl_music"), if AudioController.isBgmEnabled() then "ON" else "OFF")
	end)

	-- Keyboard shortcut [M] toggles Act 1 World Map
	UserInputService.InputBegan:Connect(function(input: InputObject, gameProcessed: boolean)
		if gameProcessed then return end
		if input.KeyCode == Enum.KeyCode.M then
			toggleModal("map")
		end
	end)
	nearbyJoinBtn.Activated:Connect(function() nearbyBanner.Visible = false; coopRemote:FireServer({ action = "join_nearby_tower" }) end)
	startNowBtn.Activated:Connect(function() coopRemote:FireServer({ action = "start_now" }) end)
	leaveLobBtn.Activated:Connect(function() lobbyCard.Visible = false; coopRemote:FireServer({ action = "leave_lobby" }) end)
	nextFloorBtn.Activated:Connect(function() interCard.Visible = false; coopRemote:FireServer({ action = "tower_vote_next" }) end)
	extractBtn.Activated:Connect(function() interCard.Visible = false; coopRemote:FireServer({ action = "tower_vote_extract" }) end)

	local function refreshInputMode()
		local isTouch = UserInputService.PreferredInput == Enum.PreferredInput.Touch
		for _, k in { kBasic, kS1, kS2, kS3, kS4, kDash } do k.Visible = not isTouch end
	end

	local function refreshHotbarIcons()
		local clsId = (profileState and profileState.activeClass) or "barbarian"
		local clsDef = SkillsData.CLASSES[clsId] or SkillsData.CLASSES.barbarian
		local starter = SkillsData.SKILLS[clsDef.starterSkillId] or SkillsData.SKILLS.bar_bash
		setAtlasIcon(iBasic, starter.atlasKey, starter.atlasCol, starter.atlasRow)

		local hb = (profileState and profileState.build and profileState.build.hotbar) or { clsDef.starterSkillId, "", "", "" }
		local slotImgs = { iS1, iS2, iS3, iS4 }
		local slotBtns = { bS1, bS2, bS3, bS4 }
		for i = 1, 4 do
			local sid = hb[i] or ""
			local sk = if sid ~= "" then SkillsData.SKILLS[sid] else nil
			if sk then
				setAtlasIcon(slotImgs[i], sk.atlasKey, sk.atlasCol, sk.atlasRow)
				slotImgs[i].ImageTransparency = 0
				slotBtns[i].BackgroundTransparency = 0
			else
				slotImgs[i].Image = ""
				slotImgs[i].ImageTransparency = 1
				slotBtns[i].BackgroundTransparency = 0.45
			end
		end
	end

	local function refreshLabels()
		titleLogo.Image = AssetIds.Images[if currentLang == "ko" then "title_logo_ko" else "title_logo_en"] or ""
		titleSub.Text = I18n.t(currentLang, "title_sub")
		local hasProgress = profileState and ((profileState.classPicked == true) or ((profileState.storyEp or 1) > 1))
		titleStartBtn.Text = if hasProgress then I18n.t(currentLang, "title_continue") else I18n.t(currentLang, "title_start")
		titleSettingsBtn.Text = I18n.t(currentLang, "title_settings")
		tsHdr.Text = I18n.t(currentLang, "hdr_settings")
		tsLangBtn.Text = string.format("%s: %s", I18n.t(currentLang, "lbl_language"), if currentLang == "ko" then "한국어 (클릭하여 EN 전환)" else "English (Click for 한국어)")
		tsBgmBtn.Text = string.format("%s: %s", I18n.t(currentLang, "lbl_music"), if AudioController.isBgmEnabled() then "ON" else "OFF")
		tsBackBtn.Text = I18n.t(currentLang, "title_back")

		classSwitchBtn.Text = I18n.t(currentLang, "btn_class")
		tutSkipBtn.Text = I18n.t(currentLang, "lbl_skip_tut")
		statsBtn.Text = I18n.t(currentLang, "btn_stats")
		skillsBtn.Text = I18n.t(currentLang, "btn_skills")
		mapBtn.Text = I18n.t(currentLang, "btn_map")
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
		if dlgBox.Visible then renderDialogueLine() end
	end

	tsLangBtn.Activated:Connect(function()
		currentLang = if currentLang == "en" then "ko" else "en"
		refreshLabels()
	end)
	langBtn.Activated:Connect(function()
		toggleModal("settings")
	end)
	UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(refreshInputMode)

	-- Remote Handlers
	stateRemote.OnClientEvent:Connect(function(st: any)
		profileState = st
		refreshHotbarIcons()
		local s = st.stats or {}
		local sp = s.statPointsLeft or 0
		statsBadge.Visible = sp > 0
		statsBadge.Text = "+" .. tostring(sp)
		local rb = st.rebirthCount or 0
		if rb > 0 then
			titleRebirthPill.Visible = true
			titleRebirthPill.Text = string.format("★ %s %d회차 (+%d%% ATK/HP)", I18n.t(currentLang, "lbl_rebirth_badge"), rb, rb * 15)
		else
			titleRebirthPill.Visible = false
		end
		refreshLabels()
	end)

	storyRemote.OnClientEvent:Connect(function(payload: any)
		if type(payload) ~= "table" then return end
		if payload.kind == "open_class_select" and not titleRoot.Visible then
			activeModalMode = "class_select"
			modal.Visible = true
			renderModal()
		elseif payload.kind == "dialogue" and type(payload.lines) == "table" then
			openDialogue(payload.lines, payload.relic, payload.actCleared, payload.triggerEnding)
		elseif payload.kind == "ending_credits" then
			modal.Visible = false
			openEndingCredits()
		elseif payload.kind == "reborn" then
			endingRoot.Visible = false
			modal.Visible = false
			AudioController.playSfx("sfx_levelup", 0.65)
			local rb = tonumber(payload.rebirthCount) or 1
			showToast(string.format("★ %s %d! %s", I18n.t(currentLang, "lbl_rebirth_badge"), rb, I18n.t(currentLang, "toast_reborn")))
		elseif payload.kind == "tut_step" and payload.step == 2 then
			AudioController.playSfx("sfx_levelup", 0.50)
			showToast(I18n.t(currentLang, "tut_step2"))
		end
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
			showToast(I18n.t(currentLang, "toast_levelup") .. " Lv." .. tostring(payload.level) .. " (+5 Stat)")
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
		elseif payload.kind == "reset_ok" then
			AudioController.playSfx("sfx_heal", 0.55)
			showToast(I18n.t(currentLang, "toast_reset_ok"))
		elseif payload.kind == "preset_ok" then
			AudioController.playSfx("sfx_levelup", 0.55)
			showToast(I18n.t(currentLang, "toast_preset_ok"))
		elseif payload.kind == "saved_ok" then
			showToast(if payload.online == true then I18n.t(currentLang, "toast_saved_on") else I18n.t(currentLang, "toast_saved_off"))
		elseif payload.kind == "coop_scale" then
			AudioController.playSfx("sfx_levelup", 0.50)
			showToast(string.format(I18n.t(currentLang, "toast_coop_scale"), payload.partyCount or 1, payload.mobMult or 1, payload.bossHpMult or 1))
		elseif payload.kind == "leaderboard_data" and type(payload.entries) == "table" then
			leaderboardEntries = payload.entries
			if modal.Visible and activeModalMode == "leaderboard" then renderModal() end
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
			CameraRig.snap(); lobbyCard.Visible = false; nearbyBanner.Visible = false
		elseif k == "sfx" and type(payload.key) == "string" then
			AudioController.playSfx(payload.key, 0.56)
		elseif k == "lobby_status" then
			local modeTitle = if payload.mode == "lucian" then I18n.t(currentLang, "boss_lucian") else I18n.t(currentLang, "tower_pad_title")
			lobbyTxt.Text = string.format("%s  (%d/%d)  ·  %ds", modeTitle, payload.count or 1, payload.max or 4, payload.rem or 0)
			lobbyCard.Visible = true; lobbyHideAt = os.clock() + 1.8
		elseif k == "nearby_tower_recruit" then
			nearbyTxt.Text = string.format("%s (%d/4 · %ds)\n%s", tostring(payload.leader or "Hero"), payload.count or 1, payload.rem or 0, I18n.t(currentLang, "coop_nearby_banner"))
			nearbyBanner.Visible = true; nearbyHideAt = os.clock() + 2.0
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
		elseif k == "coop_tier_status" then
			coopTierState = {
				rebirth = tonumber(payload.rebirth) or 0,
				partyCount = math.max(1, tonumber(payload.partyCount) or 1),
				mobMult = math.max(1, tonumber(payload.mobMult) or 1),
				bossHpMult = math.max(1, tonumber(payload.bossHpMult) or 1),
				allies = if type(payload.allies) == "table" then payload.allies else {},
			}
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
		if type(payload) ~= "table" then return end
		if payload.kind == "hit" and typeof(payload.pos) == "Vector3" then
			local dmg = tonumber(payload.dmg) or 0
			if dmg <= 0 then
				spawnFloatingText(payload.pos, I18n.t(currentLang, "lbl_miss"), Color3.fromRGB(180, 190, 206))
			else
				local isCrit = payload.crit == true
				spawnFloatingText(payload.pos, if isCrit then (tostring(dmg) .. "!") else tostring(dmg), if isCrit then Color3.fromRGB(255, 220, 72) else Color3.new(1, 1, 1))
				CameraRig.shake(if isCrit then 0.50 else 0.20)
				hitSfxFlip = not hitSfxFlip
				AudioController.playSfx(if hitSfxFlip then "sfx_hit1" else "sfx_hit2", if isCrit then 0.58 else 0.44)
			end
		elseif payload.kind == "block" and typeof(payload.pos) == "Vector3" then
			spawnFloatingText(payload.pos, I18n.t(currentLang, "lbl_blocked"), Color3.fromRGB(96, 196, 255))
		end
	end)

	refreshLabels()
	refreshHotbarIcons()
	actionRemote:FireServer({ action = "request_state" })

	-- Live RenderStepped HUD + Starlight Title Animation + 3D Guide Beam Update
	RunService.RenderStepped:Connect(function()
		local nowClk = os.clock()
		if titleRoot.Visible then
			titleLogo.Position = UDim2.new(0.5, 0, 0.30 + math.sin(nowClk * 1.6) * 0.012, 0)
			for _, st in titleStars do
				st.frame.BackgroundTransparency = 0.25 + 0.65 * (0.5 + 0.5 * math.sin(nowClk * st.speed + st.phase))
			end
		end
		if nearbyBanner.Visible and nowClk > nearbyHideAt then nearbyBanner.Visible = false end
		if lobbyCard.Visible and nowClk > lobbyHideAt then lobbyCard.Visible = false end

		local ch = player.Character
		local root = ch and ch:FindFirstChild("HumanoidRootPart") :: BasePart?
		if not root then return end

		local clsId = (root:GetAttribute("Cls") :: string?) or "barbarian"
		local v = (root:GetAttribute("V") :: Vector3?) or Vector3.new(160, 160, 80)
		local v2 = (root:GetAttribute("V2") :: Vector3?) or Vector3.new(80, 1, 0)
		local pq = (root:GetAttribute("PQ") :: Vector2?) or Vector2.zero
		local cd1 = (root:GetAttribute("CD1") :: Vector3?) or Vector3.zero
		local cd2 = (root:GetAttribute("CD2") :: Vector3?) or Vector3.zero
		local cd3 = (root:GetAttribute("CD3") :: Vector3?) or Vector3.zero
		local cd4 = (root:GetAttribute("CD4") :: Vector3?) or Vector3.zero

		local now = time()
		local boMult = if now < cd4.X and cd4.Y > 0 then (1 + cd4.Y / 100) else 1.0
		local hp = math.floor(v.X)
		local maxHp = math.max(1, math.floor(v.Y * boMult))
		local mp = math.floor(v.Z)
		local maxMp = math.max(1, math.floor(v2.X * boMult))
		local lv = math.max(1, math.floor(v2.Y + 0.5))
		local slot = math.floor(v2.Z + 0.5)

		local rb = (profileState and profileState.rebirthCount) or 0
		local rbTag = if rb > 0 then string.format(" ★%d", rb) else ""
		hdrLbl.Text = string.format("%s · Lv.%d%s", I18n.t(currentLang, "cls_" .. clsId), lv, rbTag)
		local z = WorldConfig.getZoneAt(root.Position)
		local curActNum = if profileState then StoryData.getActOfEpisode(profileState.storyEp or 1) else 1
		zoneLbl.Text = string.format("ACT %d · %s", curActNum, I18n.t(currentLang, z.i18nKey))

		hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
		hpTxt.Text = string.format("HP %d / %d", hp, maxHp)
		mpFill.Size = UDim2.fromScale(math.clamp(mp / maxMp, 0, 1), 1)
		mpTxt.Text = string.format("MP %d / %d", mp, maxMp)

		-- Story / Tutorial Tracker + 3D Golden Guide Beam
		local guideTarget: Vector3? = nil
		if profileState then
			local xpn = math.max(1, profileState.xpNext or 100)
			xpFill.Size = UDim2.fromScale(math.clamp((profileState.xp or 0) / xpn, 0, 1), 1)
			xpTxt.Text = string.format("XP %d / %d", profileState.xp or 0, xpn)
			goldLbl.Text = string.format("%s: %dG  ·  %s: F%d", I18n.t(currentLang, "lbl_gold"), profileState.gold or 0, I18n.t(currentLang, "lbl_best_tower"), profileState.towerBestFloor or 0)

			local isOpenSlot = WorldConfig.isOpenSlot(slot)
			local rb = if profileState then (profileState.rebirthCount or 0) else coopTierState.rebirth
			local pCnt = math.max(1, coopTierState.partyCount or (profileState and profileState.coopPartyCount) or 1)
			local mMult = math.max(1, coopTierState.mobMult or math.min(6, pCnt))
			local bMult = math.max(1, coopTierState.bossHpMult or pCnt)
			if pCnt >= 2 then
				coopTierStroke.Color = Color3.fromRGB(52, 211, 153)
				coopTierLbl.TextColor3 = Color3.fromRGB(167, 243, 208)
				coopTierLbl.Text = string.format("★%d · %s %d%s (%s)", rb, I18n.t(currentLang, "lbl_coop_party"), pCnt, if currentLang == "ko" then "인" else "P", string.format(I18n.t(currentLang, "lbl_coop_scale_fmt"), mMult, bMult))
			else
				coopTierStroke.Color = Color3.fromRGB(56, 189, 248)
				coopTierLbl.TextColor3 = Color3.fromRGB(186, 230, 253)
				coopTierLbl.Text = string.format("%s ★%d", I18n.t(currentLang, "lbl_coop_solo"), rb)
			end

			local tStep = profileState.tutorialStep or 0
			local sEp = profileState.storyEp or 1
			if tStep < 3 then
				tutSkipBtn.Visible = true
				qHdrLbl.Text = I18n.t(currentLang, "tut_title")
				if tStep <= 1 then
					qDescLbl.Text = string.format("%s (%d/3)", I18n.t(currentLang, "tut_step1"), math.min(3, profileState.tutorialHits or 0))
				else
					qDescLbl.Text = I18n.t(currentLang, "tut_step2")
				end
				if isOpenSlot then guideTarget = StoryData.SCARECROW_POS end
			elseif sEp <= StoryData.MAX_EPISODE then
				tutSkipBtn.Visible = false
				local epSpec = StoryData.getEpisode(sEp)
				if epSpec then
					qHdrLbl.Text = string.format("[Act %d] %s", epSpec.act, if currentLang == "ko" then epSpec.titleKo else epSpec.titleEn)
					local bName = if currentLang == "ko" then epSpec.bossNameKo else epSpec.bossNameEn
					local dist = math.floor((Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(epSpec.bossPos.X, 0, epSpec.bossPos.Z)).Magnitude)
					qDescLbl.Text = string.format("> %s (%dm)", bName, dist)
					if isOpenSlot then guideTarget = epSpec.bossPos end
				end
			else
				tutSkipBtn.Visible = false
				qHdrLbl.Text = I18n.t(currentLang, "hdr_ending") .. " ★"
				qDescLbl.Text = I18n.t(currentLang, "lbl_act1_complete")
			end
		end

		local isOpenNow = WorldConfig.isOpenSlot(slot)
		if guideTarget and isOpenNow then
			local d = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(guideTarget.X, 0, guideTarget.Z)).Magnitude
			if d > 5.5 then
				guideStartPart.Position = Vector3.new(root.Position.X, 1.3, root.Position.Z)
				guideEndPart.Position = Vector3.new(guideTarget.X, 1.8, guideTarget.Z)
				guideBeam.Enabled = true
			else
				guideBeam.Enabled = false
			end
		else
			guideBeam.Enabled = false
		end

		-- Live World Map Player Position Marker update
		if modal.Visible and activeModalMode == "map" and mapPlayerMarker then
			if isOpenNow then
				local ux = math.clamp((root.Position.X - (-62)) / (366 - (-62)), 0.02, 0.98)
				local uz = math.clamp((root.Position.Z - (-52)) / (52 - (-52)), 0.06, 0.94)
				mapPlayerMarker.Position = UDim2.fromScale(ux, uz)
			else
				mapPlayerMarker.Position = UDim2.fromScale(0.92, if slot >= 10 then 0.68 else 0.32)
			end
			if mapInfoLbl then
				local goalStr = if guideTarget and isOpenNow
					then string.format(" · %s (%dm)", qDescLbl.Text, math.floor((Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(guideTarget.X, 0, guideTarget.Z)).Magnitude))
					else ""
				mapInfoLbl.Text = string.format("%s  (X:%d, Z:%d)%s", I18n.t(currentLang, z.i18nKey), math.floor(root.Position.X), math.floor(root.Position.Z), goalStr)
			end
		end

		local rp = (root:GetAttribute("RP") :: number?) or 0
		if hp <= 0 or rp > 0.01 then
			reviveCard.Visible = true
			local pct = math.clamp(rp, 0, 1)
			reviveFill.Size = UDim2.fromScale(pct, 1)
			reviveLbl.Text = if rp > 0.05 then string.format("%s (%d%%)", I18n.t(currentLang, "coop_reviving"), math.floor(pct * 100)) else I18n.t(currentLang, "coop_downed")
		else
			reviveCard.Visible = false
		end

		kPotHp.Text = "x" .. tostring(math.floor(pq.X + 0.5))
		kPotMp.Text = "x" .. tostring(math.floor(pq.Y + 0.5))
		kPotHp.Visible = true; kPotMp.Visible = true

		local function updCd(lbl: TextLabel, readyAt: number)
			local rem = readyAt - now
			if rem > 0.05 then lbl.Visible = true; lbl.Text = string.format("%.1f", rem) else lbl.Visible = false end
		end
		updCd(cdBasic, cd1.X)
		updCd(cdS1, cd1.Y)
		updCd(cdS2, cd1.Z)
		updCd(cdS3, cd2.X)
		updCd(cdS4, cd2.Y)
		updCd(cdDash, cd2.Z)
		updCd(cdPotHp, cd3.X)
		updCd(cdPotMp, cd3.Y)

		-- Boss HP Bar (Instanced Boss OR nearby Same-Rebirth-Tier Open-World Story Mid-Boss!)
		local foundBoss: BasePart? = nil
		local foundBossModel: Model? = nil
		local enemies = workspace:FindFirstChild("Enemies")
		if enemies then
			for _, em in enemies:GetChildren() do
				local er = em:FindFirstChild("HumanoidRootPart") :: BasePart?
				if not er or er:GetAttribute("IsBoss") ~= true or ((er:GetAttribute("Hp") :: number?) or 0) <= 0 then continue end
				local eslot = (er:GetAttribute("SessionSlot") :: number?) or 0
				if eslot ~= slot then continue end
				if not isOpenNow then
					foundBoss = er; foundBossModel = em :: Model; break
				else
					local d = (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(er.Position.X, 0, er.Position.Z)).Magnitude
					if d <= 36 then
						foundBoss = er; foundBossModel = em :: Model; break
					end
				end
			end
		end
		if foundBoss and foundBossModel then
			bossBar.Visible = true
			local baseName: string
			local bEp = (foundBossModel:GetAttribute("StoryEp") :: number?) or (foundBoss:GetAttribute("StoryEp") :: number?)
			local bSpec = if bEp and bEp > 0 then StoryData.getEpisode(bEp) else nil
			if bSpec then
				baseName = string.format("[Act %d] %s", bSpec.act, if currentLang == "ko" then bSpec.bossNameKo else bSpec.bossNameEn)
			else
				local ik = foundBossModel:GetAttribute("I18nKey") :: string?
				baseName = if ik then I18n.t(currentLang, ik) else foundBossModel.Name
			end
			local pScale = math.max(1, math.floor((foundBoss:GetAttribute("PartyScale") :: number?) or 1))
			if pScale >= 2 then
				bossNameLbl.Text = string.format("%s · %s %d%s (HP×%d)", baseName, I18n.t(currentLang, "lbl_coop_party"), pScale, if currentLang == "ko" then "인" else "P", pScale)
			else
				bossNameLbl.Text = baseName
			end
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

]=====], nil)
upsert('StarterPlayerScripts', '', 'Main', 'LocalScript', [=====[
--!strict
-- StarterPlayerScripts/Main (LocalScript)
-- SNSHero v1.0 Act 1 Client Bootstrap

local AreaMood = require(script.Parent:WaitForChild("AreaMood"))
local CameraRig = require(script.Parent:WaitForChild("CameraRig"))
local AimDriver = require(script.Parent:WaitForChild("AimDriver"))
local AudioController = require(script.Parent:WaitForChild("AudioController"))
local SpriteView = require(script.Parent:WaitForChild("SpriteView"))
local HudController = require(script.Parent:WaitForChild("HudController"))

AreaMood.apply("ElwinTown")
AudioController.start()
CameraRig.start()
AimDriver.start()
SpriteView.start()
HudController.start()

print("[SNSHero v1.0 Client] HD-2D Engine, 3-Class HUD, Auto-Aim & Co-op UI READY!")

]=====], nil)
ChangeHistoryService:SetWaypoint('SNSHero v1.0 Client scripts synced')
return { ok = true, chunk = 'sync_v1_part3_client.luau', count = 7 }