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
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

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
					if (eroot:GetAttribute("SessionSlot") or 0) ~= slot then continue end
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

local function attach(model: Model, spriteKey: string, kind: "player" | "enemy" | "npc")
	if records[model] then return end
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
		nl.Text = if i18nKey then I18n.t(currentLang, i18nKey) else model.Name
		nl.Parent = barGui
		if kind == "npc" then
			local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0.25, 0); c.Parent = nl
		end
		nameLabel = nl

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
		if rec.nameLabel and rec.i18nKey then
			rec.nameLabel.Text = I18n.t(lang, rec.i18nKey)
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
		for part, bb in projVisuals do
			if part.Parent then
				bb.Enabled = (part:GetAttribute("Removed") ~= true)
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

			rec.gui.Enabled = not isDead
			local shadowSg = rec.shadowPart:FindFirstChild("ShadowSurface") :: SurfaceGui?
			if shadowSg then shadowSg.Enabled = not isDead end

			if rec.hpBg and rec.hpFill then
				local hp = (root:GetAttribute("Hp") :: number?) or 100
				local maxHp = math.max(1, (root:GetAttribute("MaxHp") :: number?) or 100)
				rec.hpBg.Visible = not isDead
				if rec.nameLabel then rec.nameLabel.Visible = not isDead end
				rec.hpFill.Size = UDim2.fromScale(math.clamp(hp / maxHp, 0, 1), 1)
			end
			if isDead then continue end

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
-- Phase 2-A Commercial Cross-Platform HUD (Mobile Touch + PC Keyboard/Mouse + Gamepad):
--   * CoreUISafeInsets + PreferredInput adaptive controls
--   * All 8 Classes x 3 Skill Trees (240 Skills) + Build Presets + 4-Skill Freely Equippable Hotbar (Q/E/R/F)
--   * D2 Character Stats (STR/DEX/VIT/ENE + Auto + Reset) & 4 Elemental Resistances Modal
--   * Diablo HP/MP/XP/Gold/Zone HUD + Boss HP Bar + Boss-Nearby Co-op Tower Banner + Gear/NPC Modals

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
local SkillsData = require(Shared:WaitForChild("SkillsData"))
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

local function spawnFloatingText(worldPos: Vector3, text: string, color: Color3)
	local anchor = Instance.new("Part")
	anchor.Anchored = true; anchor.CanCollide = false; anchor.CanQuery = false; anchor.CanTouch = false
	anchor.Transparency = 1; anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Position = worldPos + Vector3.new((math.random() - 0.5) * 1.6, 3.2, 0)
	anchor.Parent = workspace.CurrentCamera
	local bb = Instance.new("BillboardGui")
	bb.Adornee = anchor; bb.AlwaysOnTop = true; bb.Size = UDim2.fromOffset(120, 36); bb.Parent = anchor
	local lbl = Instance.new("TextLabel")
	lbl.Size = UDim2.fromScale(1, 1); lbl.BackgroundTransparency = 1
	lbl.Font = Enum.Font.GothamBlack; lbl.TextScaled = true
	lbl.TextColor3 = color; lbl.TextStrokeTransparency = 0.1; lbl.Text = text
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
	topLeft.Size = UDim2.fromOffset(204, 96)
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

	local hpFill, hpTxt = makeBar(34, 15, Color3.fromRGB(38, 16, 18), Color3.fromRGB(216, 46, 56))
	local mpFill, mpTxt = makeBar(52, 13, Color3.fromRGB(14, 24, 46), Color3.fromRGB(52, 128, 236))
	local xpFill, xpTxt = makeBar(68, 9, Color3.fromRGB(26, 22, 36), Color3.fromRGB(178, 118, 242))

	local goldLbl = Instance.new("TextLabel")
	goldLbl.Position = UDim2.fromOffset(8, 80); goldLbl.Size = UDim2.new(1, -16, 0, 13)
	goldLbl.BackgroundTransparency = 1; goldLbl.Font = Enum.Font.GothamBold; goldLbl.TextSize = 10
	goldLbl.TextXAlignment = Enum.TextXAlignment.Left; goldLbl.TextColor3 = Color3.fromRGB(252, 212, 88)
	goldLbl.Parent = topLeft

	local questPill = Instance.new("Frame")
	questPill.Name = "QuestTracker"; questPill.Position = UDim2.new(0, 8, 0, 106)
	questPill.Size = UDim2.fromOffset(204, 34)
	questPill.BackgroundColor3 = Color3.fromRGB(20, 22, 34); questPill.BackgroundTransparency = 0.22; questPill.BorderSizePixel = 0
	makeCorner(questPill, UDim.new(0, 8)); makeStroke(questPill, Color3.fromRGB(120, 196, 255), 1.3)
	questPill.Parent = sg

	local qHdrLbl = Instance.new("TextLabel")
	qHdrLbl.Position = UDim2.fromOffset(8, 2); qHdrLbl.Size = UDim2.new(1, -16, 0, 12)
	qHdrLbl.BackgroundTransparency = 1; qHdrLbl.Font = Enum.Font.GothamBlack; qHdrLbl.TextSize = 9
	qHdrLbl.TextXAlignment = Enum.TextXAlignment.Left; qHdrLbl.TextColor3 = Color3.fromRGB(142, 220, 255)
	qHdrLbl.Parent = questPill

	local qDescLbl = Instance.new("TextLabel")
	qDescLbl.Position = UDim2.fromOffset(8, 15); qDescLbl.Size = UDim2.new(1, -16, 0, 16)
	qDescLbl.BackgroundTransparency = 1; qDescLbl.Font = Enum.Font.GothamBold; qDescLbl.TextSize = 10
	qDescLbl.TextXAlignment = Enum.TextXAlignment.Left; qDescLbl.TextColor3 = Color3.fromRGB(244, 246, 252)
	qDescLbl.TextTruncate = Enum.TextTruncate.AtEnd; qDescLbl.Parent = questPill

	-- Downed / Revive Progress Bar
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
	-- 2. TOP-RIGHT UTILITY BAR (Stats, Skills, Gear, Town, Lang)
	-- ===========================================================
	local topRight = Instance.new("Frame")
	topRight.Name = "TopRightBar"; topRight.AnchorPoint = Vector2.new(1, 0)
	topRight.Position = UDim2.new(1, -8, 0, 6); topRight.Size = UDim2.fromOffset(304, 44)
	topRight.BackgroundTransparency = 1; topRight.Parent = sg
	local trLayout = Instance.new("UIListLayout"); trLayout.FillDirection = Enum.FillDirection.Horizontal; trLayout.HorizontalAlignment = Enum.HorizontalAlignment.Right; trLayout.SortOrder = Enum.SortOrder.LayoutOrder; trLayout.Padding = UDim.new(0, 4); trLayout.Parent = topRight

	local function makeTopBtn(name: string, order: number, w: number, bgCol: Color3, borderCol: Color3?)
		local b = Instance.new("TextButton")
		b.Name = name; b.LayoutOrder = order; b.Size = UDim2.fromOffset(w, 44)
		b.BackgroundColor3 = bgCol; b.BackgroundTransparency = 0.14; b.BorderSizePixel = 0
		b.Font = Enum.Font.GothamBold; b.TextSize = 11; b.TextColor3 = Color3.fromRGB(248, 226, 160)
		makeCorner(b, UDim.new(0, 8)); makeStroke(b, borderCol or Color3.fromRGB(214, 174, 92), 1.4)
		b.Parent = topRight
		return b
	end

	local function addBadge(btn: TextButton, bgCol: Color3): TextLabel
		local badge = Instance.new("TextLabel")
		badge.Name = "Badge"; badge.AnchorPoint = Vector2.new(1, 0); badge.Position = UDim2.new(1, 4, 0, -4)
		badge.Size = UDim2.fromOffset(22, 16); badge.BackgroundColor3 = bgCol; badge.BorderSizePixel = 0
		badge.Font = Enum.Font.GothamBlack; badge.TextSize = 9; badge.TextColor3 = Color3.new(1, 1, 1)
		badge.Visible = false; makeCorner(badge, UDim.new(1, 0)); badge.Parent = btn
		return badge
	end

	local statsBtn = makeTopBtn("StatsBtn", 1, 58, Color3.fromRGB(44, 28, 24), Color3.fromRGB(245, 158, 11))
	local statsBadge = addBadge(statsBtn, Color3.fromRGB(234, 88, 12))
	local skillsBtn = makeTopBtn("SkillsBtn", 2, 58, Color3.fromRGB(22, 34, 54), Color3.fromRGB(96, 165, 250))
	local skillsBadge = addBadge(skillsBtn, Color3.fromRGB(37, 99, 235))
	local bagBtn = makeTopBtn("BagBtn", 3, 56, Color3.fromRGB(36, 28, 22))
	local townBtn = makeTopBtn("TownBtn", 4, 54, Color3.fromRGB(24, 36, 48))
	local langBtn = makeTopBtn("LangBtn", 5, 48, Color3.fromRGB(24, 28, 38))

	-- ===========================================================
	-- 3. TOP-CENTER BANNERS (Boss HP Bar, Co-op Lobby, Nearby Tower Recruit, Toast)
	-- ===========================================================
	local bossBar = Instance.new("Frame")
	bossBar.Name = "BossHpPanel"; bossBar.AnchorPoint = Vector2.new(0.5, 0)
	bossBar.Position = UDim2.new(0.5, 0, 0, 6); bossBar.Size = UDim2.fromOffset(230, 44)
	bossBar.BackgroundColor3 = Color3.fromRGB(24, 12, 16); bossBar.BackgroundTransparency = 0.12; bossBar.BorderSizePixel = 0
	bossBar.Visible = false; makeCorner(bossBar, UDim.new(0, 10)); makeStroke(bossBar, Color3.fromRGB(244, 63, 94), 2); bossBar.Parent = sg

	local bossNameLbl = Instance.new("TextLabel")
	bossNameLbl.Position = UDim2.fromOffset(10, 4); bossNameLbl.Size = UDim2.new(1, -20, 0, 17)
	bossNameLbl.BackgroundTransparency = 1; bossNameLbl.Font = Enum.Font.GothamBlack; bossNameLbl.TextSize = 12
	bossNameLbl.TextColor3 = Color3.fromRGB(255, 218, 128); bossNameLbl.Parent = bossBar

	local bossHpBg = Instance.new("Frame")
	bossHpBg.Position = UDim2.fromOffset(10, 24); bossHpBg.Size = UDim2.new(1, -20, 0, 14)
	bossHpBg.BackgroundColor3 = Color3.fromRGB(40, 12, 18); bossHpBg.BorderSizePixel = 0; makeCorner(bossHpBg, UDim.new(0, 5)); bossHpBg.Parent = bossBar
	local bossHpFill = Instance.new("Frame")
	bossHpFill.Size = UDim2.fromScale(1, 1); bossHpFill.BackgroundColor3 = Color3.fromRGB(224, 36, 72); bossHpFill.BorderSizePixel = 0; makeCorner(bossHpFill, UDim.new(0, 5)); bossHpFill.Parent = bossHpBg
	local bossHpTxt = Instance.new("TextLabel")
	bossHpTxt.Size = UDim2.fromScale(1, 1); bossHpTxt.BackgroundTransparency = 1; bossHpTxt.Font = Enum.Font.GothamBold; bossHpTxt.TextSize = 10; bossHpTxt.TextColor3 = Color3.new(1, 1, 1); bossHpTxt.Parent = bossHpBg

	local nearbyBanner = Instance.new("Frame")
	nearbyBanner.Name = "NearbyTowerBanner"; nearbyBanner.AnchorPoint = Vector2.new(0.5, 0)
	nearbyBanner.Position = UDim2.new(0.5, 0, 0, 56); nearbyBanner.Size = UDim2.fromOffset(320, 50)
	nearbyBanner.BackgroundColor3 = Color3.fromRGB(30, 18, 52); nearbyBanner.BackgroundTransparency = 0.08; nearbyBanner.BorderSizePixel = 0
	nearbyBanner.Visible = false; makeCorner(nearbyBanner, UDim.new(0, 10)); makeStroke(nearbyBanner, Color3.fromRGB(192, 132, 252), 2); nearbyBanner.Parent = sg

	local nearbyTxt = Instance.new("TextLabel")
	nearbyTxt.Position = UDim2.fromOffset(10, 6); nearbyTxt.Size = UDim2.new(1, -108, 1, -12)
	nearbyTxt.BackgroundTransparency = 1; nearbyTxt.Font = Enum.Font.GothamBold; nearbyTxt.TextSize = 11; nearbyTxt.TextWrapped = true
	nearbyTxt.TextXAlignment = Enum.TextXAlignment.Left; nearbyTxt.TextColor3 = Color3.fromRGB(240, 224, 255); nearbyTxt.Parent = nearbyBanner

	local nearbyJoinBtn = Instance.new("TextButton")
	nearbyJoinBtn.AnchorPoint = Vector2.new(1, 0.5); nearbyJoinBtn.Position = UDim2.new(1, -8, 0.5, 0); nearbyJoinBtn.Size = UDim2.fromOffset(90, 36)
	nearbyJoinBtn.BackgroundColor3 = Color3.fromRGB(147, 51, 234); nearbyJoinBtn.BorderSizePixel = 0
	nearbyJoinBtn.Font = Enum.Font.GothamBlack; nearbyJoinBtn.TextSize = 12; nearbyJoinBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nearbyJoinBtn, UDim.new(0, 8)); nearbyJoinBtn.Parent = nearbyBanner

	local lobbyCard = Instance.new("Frame")
	lobbyCard.Name = "CoopLobbyCard"; lobbyCard.AnchorPoint = Vector2.new(0.5, 0)
	lobbyCard.Position = UDim2.new(0.5, 0, 0, 56); lobbyCard.Size = UDim2.fromOffset(300, 72)
	lobbyCard.BackgroundColor3 = Color3.fromRGB(18, 22, 34); lobbyCard.BackgroundTransparency = 0.08; lobbyCard.BorderSizePixel = 0
	lobbyCard.Visible = false; makeCorner(lobbyCard, UDim.new(0, 10)); makeStroke(lobbyCard, Color3.fromRGB(250, 204, 21), 2); lobbyCard.Parent = sg

	local lobbyTxt = Instance.new("TextLabel")
	lobbyTxt.Position = UDim2.fromOffset(10, 6); lobbyTxt.Size = UDim2.new(1, -20, 0, 22)
	lobbyTxt.BackgroundTransparency = 1; lobbyTxt.Font = Enum.Font.GothamBlack; lobbyTxt.TextSize = 12
	lobbyTxt.TextColor3 = Color3.fromRGB(255, 232, 138); lobbyTxt.Parent = lobbyCard

	local startNowBtn = Instance.new("TextButton")
	startNowBtn.Position = UDim2.fromOffset(10, 32); startNowBtn.Size = UDim2.fromOffset(134, 32)
	startNowBtn.BackgroundColor3 = Color3.fromRGB(22, 163, 74); startNowBtn.BorderSizePixel = 0
	startNowBtn.Font = Enum.Font.GothamBlack; startNowBtn.TextSize = 12; startNowBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(startNowBtn, UDim.new(0, 7)); startNowBtn.Parent = lobbyCard

	local leaveLobBtn = Instance.new("TextButton")
	leaveLobBtn.Position = UDim2.fromOffset(156, 32); leaveLobBtn.Size = UDim2.fromOffset(134, 32)
	leaveLobBtn.BackgroundColor3 = Color3.fromRGB(120, 38, 44); leaveLobBtn.BorderSizePixel = 0
	leaveLobBtn.Font = Enum.Font.GothamBold; leaveLobBtn.TextSize = 12; leaveLobBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(leaveLobBtn, UDim.new(0, 7)); leaveLobBtn.Parent = lobbyCard

	local interCard = Instance.new("Frame")
	interCard.Name = "TowerIntermission"; interCard.AnchorPoint = Vector2.new(0.5, 0.5)
	interCard.Position = UDim2.new(0.5, 0, 0.42, 0); interCard.Size = UDim2.fromOffset(316, 108)
	interCard.BackgroundColor3 = Color3.fromRGB(22, 16, 40); interCard.BackgroundTransparency = 0.06; interCard.BorderSizePixel = 0
	interCard.Visible = false; makeCorner(interCard, UDim.new(0, 12)); makeStroke(interCard, Color3.fromRGB(192, 132, 252), 2); interCard.Parent = sg

	local interTitle = Instance.new("TextLabel")
	interTitle.Position = UDim2.fromOffset(10, 8); interTitle.Size = UDim2.new(1, -20, 0, 26)
	interTitle.BackgroundTransparency = 1; interTitle.Font = Enum.Font.GothamBlack; interTitle.TextSize = 15
	interTitle.TextColor3 = Color3.fromRGB(250, 224, 120); interTitle.Parent = interCard

	local nextFloorBtn = Instance.new("TextButton")
	nextFloorBtn.Position = UDim2.fromOffset(12, 46); nextFloorBtn.Size = UDim2.fromOffset(144, 48)
	nextFloorBtn.BackgroundColor3 = Color3.fromRGB(126, 34, 206); nextFloorBtn.BorderSizePixel = 0
	nextFloorBtn.Font = Enum.Font.GothamBold; nextFloorBtn.TextSize = 11; nextFloorBtn.TextWrapped = true; nextFloorBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(nextFloorBtn, UDim.new(0, 8)); nextFloorBtn.Parent = interCard

	local extractBtn = Instance.new("TextButton")
	extractBtn.Position = UDim2.fromOffset(162, 46); extractBtn.Size = UDim2.fromOffset(142, 48)
	extractBtn.BackgroundColor3 = Color3.fromRGB(48, 84, 62); extractBtn.BorderSizePixel = 0
	extractBtn.Font = Enum.Font.GothamBold; extractBtn.TextSize = 11; extractBtn.TextWrapped = true; extractBtn.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(extractBtn, UDim.new(0, 8)); extractBtn.Parent = interCard

	local toastLbl = Instance.new("TextLabel")
	toastLbl.Name = "ToastBanner"; toastLbl.AnchorPoint = Vector2.new(0.5, 0)
	toastLbl.Position = UDim2.new(0.5, 0, 0, 120); toastLbl.Size = UDim2.fromOffset(330, 32)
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
	-- 4. BOTTOM-RIGHT ACTION CLUSTER (Basic + 4-Skill Hotbar Q/E/R/F + Dash + Potions)
	-- ===========================================================
	local cluster = Instance.new("Frame")
	cluster.Name = "ActionCluster"; cluster.AnchorPoint = Vector2.new(1, 1)
	cluster.Position = UDim2.new(1, -10, 1, -10); cluster.Size = UDim2.fromOffset(262, 162)
	cluster.BackgroundTransparency = 1; cluster.Parent = sg

	local function makeSkillBtn(name: string, pos: UDim2, sz: number, borderCol: Color3, keyStr: string)
		local btn = Instance.new("TextButton")
		btn.Name = name; btn.AnchorPoint = Vector2.new(1, 1); btn.Position = pos; btn.Size = UDim2.fromOffset(sz, sz)
		btn.BackgroundColor3 = Color3.fromRGB(20, 22, 28); btn.Text = ""; btn.BorderSizePixel = 0
		makeCorner(btn, UDim.new(1, 0)); makeStroke(btn, borderCol, 2.2); btn.Parent = cluster

		local icon = Instance.new("ImageLabel")
		icon.Name = "Icon"; icon.AnchorPoint = Vector2.new(0.5, 0.5); icon.Position = UDim2.fromScale(0.5, 0.5)
		icon.Size = UDim2.fromScale(0.84, 0.84); icon.BackgroundTransparency = 1; makeCorner(icon, UDim.new(1, 0)); icon.Parent = btn

		local cd = Instance.new("TextLabel")
		cd.Name = "Cd"; cd.Size = UDim2.fromScale(1, 1); cd.BackgroundColor3 = Color3.new(0, 0, 0); cd.BackgroundTransparency = 0.42
		cd.Font = Enum.Font.GothamBlack; cd.TextSize = 14; cd.TextColor3 = Color3.fromRGB(255, 232, 128); cd.Visible = false
		makeCorner(cd, UDim.new(1, 0)); cd.Parent = btn

		local keyLbl = Instance.new("TextLabel")
		keyLbl.Name = "Key"; keyLbl.AnchorPoint = Vector2.new(0.5, 1); keyLbl.Position = UDim2.new(0.5, 0, 1, 2)
		keyLbl.Size = UDim2.fromOffset(sz + 6, 14); keyLbl.BackgroundColor3 = Color3.fromRGB(14, 16, 22); keyLbl.BackgroundTransparency = 0.22
		keyLbl.Font = Enum.Font.GothamBold; keyLbl.TextSize = 9; keyLbl.TextColor3 = Color3.fromRGB(255, 232, 164)
		keyLbl.Text = keyStr; makeCorner(keyLbl, UDim.new(0, 4)); keyLbl.Parent = btn

		return btn, icon, cd, keyLbl
	end

	-- Ergonomic mobile thumb arc: Basic (64px) + 4-Skill Hotbar (50px each: Q, E, R, F) + Dash (46px) + HP/MP (44px)
	local bBasic, iBasic, cdBasic, kBasic = makeSkillBtn("BasicBtn", UDim2.new(1, 0, 1, 0), 64, Color3.fromRGB(244, 180, 72), "LMB")
	local bS1, iS1, cdS1, kS1 = makeSkillBtn("S1Btn", UDim2.new(1, -72, 1, -2), 50, Color3.fromRGB(238, 120, 48), "Q")
	local bS2, iS2, cdS2, kS2 = makeSkillBtn("S2Btn", UDim2.new(1, -68, 1, -60), 50, Color3.fromRGB(82, 178, 255), "E")
	local bS3, iS3, cdS3, kS3 = makeSkillBtn("S3Btn", UDim2.new(1, -12, 1, -74), 50, Color3.fromRGB(218, 92, 248), "R")
	local bS4, iS4, cdS4, kS4 = makeSkillBtn("S4Btn", UDim2.new(1, -124, 1, -56), 50, Color3.fromRGB(74, 222, 128), "F")
	local bDash, iDash, cdDash, kDash = makeSkillBtn("DashBtn", UDim2.new(1, -130, 1, -2), 46, Color3.fromRGB(120, 210, 255), "SPC")
	local bPotHp, iPotHp, cdPotHp, kPotHp = makeSkillBtn("PotHpBtn", UDim2.new(1, -184, 1, -4), 44, Color3.fromRGB(224, 58, 68), "Z")
	local bPotMp, iPotMp, cdPotMp, kPotMp = makeSkillBtn("PotMpBtn", UDim2.new(1, -184, 1, -54), 44, Color3.fromRGB(64, 138, 244), "X")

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
	-- 5. SHARED MODAL SHELL (Stats / Skills / Gear / 8-Class Armory / NPCs)
	-- ===========================================================
	local modal = Instance.new("Frame")
	modal.Name = "GameModal"; modal.AnchorPoint = Vector2.new(0.5, 0.5)
	modal.Position = UDim2.new(0.5, 0, 0.5, 0); modal.Size = UDim2.new(0.84, 0, 0.84, 0)
	modal.BackgroundColor3 = Color3.fromRGB(18, 20, 28); modal.BackgroundTransparency = 0.04; modal.BorderSizePixel = 0
	modal.Visible = false; makeCorner(modal, UDim.new(0, 14)); makeStroke(modal, Color3.fromRGB(214, 174, 92), 2); modal.Parent = sg
	local msc = Instance.new("UISizeConstraint"); msc.MaxSize = Vector2.new(580, 420); msc.MinSize = Vector2.new(310, 240); msc.Parent = modal

	local modalTitle = Instance.new("TextLabel")
	modalTitle.Position = UDim2.fromOffset(14, 10); modalTitle.Size = UDim2.new(1, -86, 0, 24)
	modalTitle.BackgroundTransparency = 1; modalTitle.Font = Enum.Font.GothamBlack; modalTitle.TextSize = 15
	modalTitle.TextXAlignment = Enum.TextXAlignment.Left; modalTitle.TextColor3 = Color3.fromRGB(250, 218, 120); modalTitle.Parent = modal

	local modalClose = Instance.new("TextButton")
	modalClose.AnchorPoint = Vector2.new(1, 0); modalClose.Position = UDim2.new(1, -10, 0, 8); modalClose.Size = UDim2.fromOffset(64, 30)
	modalClose.BackgroundColor3 = Color3.fromRGB(130, 38, 44); modalClose.BorderSizePixel = 0
	modalClose.Font = Enum.Font.GothamBold; modalClose.TextSize = 12; modalClose.TextColor3 = Color3.new(1, 1, 1)
	makeCorner(modalClose, UDim.new(0, 7)); modalClose.Parent = modal
	modalClose.Activated:Connect(function() modal.Visible = false end)

	local modalBody = Instance.new("ScrollingFrame")
	modalBody.Position = UDim2.fromOffset(12, 42); modalBody.Size = UDim2.new(1, -24, 1, -50)
	modalBody.BackgroundTransparency = 1; modalBody.BorderSizePixel = 0; modalBody.AutomaticCanvasSize = Enum.AutomaticSize.Y
	modalBody.CanvasSize = UDim2.fromOffset(0, 0); modalBody.ScrollBarThickness = 6; modalBody.Parent = modal
	local mbList = Instance.new("UIListLayout"); mbList.Padding = UDim.new(0, 6); mbList.SortOrder = Enum.SortOrder.LayoutOrder; mbList.Parent = modalBody

	local activeModalMode = ""
	local skillTabIdx = 1 -- 1..3 = Tree 1..3, 4 = Presets
	local selectedHotbarSlot = 1 -- 1..4 (Q, E, R, F)
	local HOTBAR_KEY_NAMES = { "Q", "E", "R", "F" }
	local leaderboardEntries: { any } = {}
	local rowOrder = 0

	local function clearBody()
		rowOrder = 0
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
		borderCol: Color3?,
		btn2Label: string?,
		btn2Col: Color3?,
		onClick2: (() -> ())?
	)
		local row = Instance.new("Frame")
		row.LayoutOrder = nextOrder()
		row.Size = UDim2.new(1, -8, 0, 54); row.BackgroundColor3 = Color3.fromRGB(28, 32, 44); row.BorderSizePixel = 0
		makeCorner(row, UDim.new(0, 8)); makeStroke(row, borderCol or Color3.fromRGB(80, 90, 114), 1.3); row.Parent = modalBody

		local xOff = 10
		if atlasKey and iconCol ~= nil and iconRow ~= nil then
			local ic = Instance.new("ImageLabel")
			ic.Position = UDim2.fromOffset(6, 5); ic.Size = UDim2.fromOffset(44, 44); ic.BackgroundTransparency = 1
			makeCorner(ic, UDim.new(0, 6))
			setAtlasIcon(ic, atlasKey, iconCol, iconRow); ic.Parent = row
			xOff = 56
		end

		local hasTwoBtns = (btn2Label ~= nil and onClick2 ~= nil)
		local rightPad = if hasTwoBtns then 148 else (if btnLabel then 94 else 12)

		local t1 = Instance.new("TextLabel")
		t1.Position = UDim2.fromOffset(xOff, 5); t1.Size = UDim2.new(1, -(xOff + rightPad), 0, 20)
		t1.BackgroundTransparency = 1; t1.Font = Enum.Font.GothamBold; t1.TextSize = 12; t1.TextXAlignment = Enum.TextXAlignment.Left
		t1.TextColor3 = borderCol or Color3.new(1, 1, 1); t1.Text = title; t1.TextTruncate = Enum.TextTruncate.AtEnd; t1.Parent = row

		local t2 = Instance.new("TextLabel")
		t2.Position = UDim2.fromOffset(xOff, 25); t2.Size = UDim2.new(1, -(xOff + rightPad), 0, 24)
		t2.BackgroundTransparency = 1; t2.Font = Enum.Font.GothamMedium; t2.TextSize = 10; t2.TextXAlignment = Enum.TextXAlignment.Left
		t2.TextColor3 = Color3.fromRGB(190, 202, 222); t2.TextWrapped = true; t2.Text = subtitle; t2.Parent = row

		if btnLabel and onClick then
			local bw = if hasTwoBtns then 66 else 82
			local b = Instance.new("TextButton")
			b.AnchorPoint = Vector2.new(1, 0.5); b.Position = UDim2.new(1, -6, 0.5, 0); b.Size = UDim2.fromOffset(bw, 38)
			b.BackgroundColor3 = btnCol or Color3.fromRGB(52, 118, 210); b.BorderSizePixel = 0
			b.Font = Enum.Font.GothamBold; b.TextSize = 11; b.TextColor3 = Color3.new(1, 1, 1); b.Text = btnLabel
			makeCorner(b, UDim.new(0, 7)); b.Parent = row
			b.Activated:Connect(onClick)
		end

		if hasTwoBtns and btn2Label and onClick2 then
			local b2 = Instance.new("TextButton")
			b2.AnchorPoint = Vector2.new(1, 0.5); b2.Position = UDim2.new(1, -78, 0.5, 0); b2.Size = UDim2.fromOffset(62, 38)
			b2.BackgroundColor3 = btn2Col or Color3.fromRGB(160, 74, 42); b2.BorderSizePixel = 0
			b2.Font = Enum.Font.GothamBold; b2.TextSize = 11; b2.TextColor3 = Color3.new(1, 1, 1); b2.Text = btn2Label
			makeCorner(b2, UDim.new(0, 7)); b2.Parent = row
			b2.Activated:Connect(onClick2)
		end
	end

	local function addHorizontalStrip(height: number, buttons: { { text: string, active: boolean, col: Color3, onClick: () -> () } })
		local strip = Instance.new("Frame")
		strip.LayoutOrder = nextOrder()
		strip.Size = UDim2.new(1, -8, 0, height); strip.BackgroundTransparency = 1; strip.Parent = modalBody
		local gl = Instance.new("UIGridLayout")
		gl.CellPadding = UDim2.fromOffset(5, 0)
		local n = math.max(1, #buttons)
		gl.CellSize = UDim2.new(1 / n, -5, 1, 0)
		gl.SortOrder = Enum.SortOrder.LayoutOrder
		gl.Parent = strip
		for i, spec in buttons do
			local b = Instance.new("TextButton")
			b.LayoutOrder = i
			b.BackgroundColor3 = if spec.active then spec.col else Color3.fromRGB(32, 36, 50)
			b.BorderSizePixel = 0; b.Font = Enum.Font.GothamBold; b.TextSize = 11
			b.TextColor3 = if spec.active then Color3.new(1, 1, 1) else Color3.fromRGB(196, 208, 228)
			b.Text = spec.text; b.TextTruncate = Enum.TextTruncate.AtEnd
			makeCorner(b, UDim.new(0, 7))
			makeStroke(b, if spec.active then Color3.fromRGB(255, 228, 128) else Color3.fromRGB(72, 82, 108), if spec.active then 2 else 1)
			b.Parent = strip
			b.Activated:Connect(spec.onClick)
		end
	end

	local function renderModal()
		if not modal.Visible or not profileState then return end
		clearBody()
		modalClose.Text = I18n.t(currentLang, "lbl_close")

		local clsId = profileState.activeClass or "barbarian"
		local clsDef = SkillsData.CLASSES[clsId] or SkillsData.CLASSES.barbarian
		local st = profileState.stats or {}
		local build = profileState.build or { statAlloc = { str = 0, dex = 0, vit = 0, ene = 0 }, skills = {}, hotbar = { "", "", "", "" } }

		if activeModalMode == "stats" then
			modalTitle.Text = string.format("%s · %s Lv.%d", I18n.t(currentLang, "hdr_stats_modal"), I18n.t(currentLang, "cls_" .. clsId), profileState.level or 1)
			local ptsLeft = st.statPointsLeft or 0
			local resetLbl = if (profileState.level or 1) <= 10 then I18n.t(currentLang, "lbl_reset_free") else I18n.t(currentLang, "lbl_reset_gold")

			addModalRow(
				string.format("%s: %d  (%s / %s / %s / %s)", I18n.t(currentLang, "lbl_stat_pts"), ptsLeft, I18n.t(currentLang, "lbl_str"), I18n.t(currentLang, "lbl_dex"), I18n.t(currentLang, "lbl_vit"), I18n.t(currentLang, "lbl_ene")),
				string.format("HP %d · MP %d · ATK %d · Spell +%d%%", st.maxHp or 0, st.maxMp or 0, st.atk or 0, st.spellPowerPct or 0),
				I18n.t(currentLang, "lbl_auto_stat"), if ptsLeft > 0 then Color3.fromRGB(34, 158, 92) else Color3.fromRGB(58, 66, 82),
				function() if ptsLeft > 0 then actionRemote:FireServer({ action = "auto_alloc_stats" }) end end,
				nil, nil, nil, Color3.fromRGB(250, 204, 21),
				resetLbl, Color3.fromRGB(160, 56, 56),
				function() actionRemote:FireServer({ action = "reset_build" }) end
			)

			local alloc = build.statAlloc or {}
			local statSpecs = {
				{ key = "str", i18n = "lbl_str", total = st.str or 0, inv = alloc.str or 0, desc = "Melee Weapon ED% & Heavy Gear", descKo = "근접 무기 피해% 증가", col = Color3.fromRGB(239, 68, 68) },
				{ key = "dex", i18n = "lbl_dex", total = st.dex or 0, inv = alloc.dex or 0, desc = "Attack Rating, Block%, Crit%, Bow ED%", descKo = "명중률(AR)·방패 막기%·치명타·활 피해", col = Color3.fromRGB(34, 197, 94) },
				{ key = "vit", i18n = "lbl_vit", total = st.vit or 0, inv = alloc.vit or 0, desc = string.format("Max HP (+%.0f HP/pt)", clsDef.hpPerVit * 2), descKo = string.format("최대 생명력 (+%.0f HP/pt)", clsDef.hpPerVit * 2), col = Color3.fromRGB(245, 158, 11) },
				{ key = "ene", i18n = "lbl_ene", total = st.ene or 0, inv = alloc.ene or 0, desc = string.format("Max MP (+%.0f MP/pt) & Spell +1.25%%", clsDef.mpPerEne * 2), descKo = string.format("최대 마나 (+%.0f MP/pt) · 주문력 +1.25%%", clsDef.mpPerEne * 2), col = Color3.fromRGB(59, 130, 246) },
			}
			for _, sp in statSpecs do
				addModalRow(
					string.format("%s: %d  (+%d)", I18n.t(currentLang, sp.i18n), sp.total, sp.inv),
					if currentLang == "ko" then sp.descKo else sp.desc,
					"+1", if ptsLeft > 0 then sp.col else Color3.fromRGB(58, 66, 82),
					function() if ptsLeft > 0 then actionRemote:FireServer({ action = "alloc_stat", stat = sp.key, amount = 1 }) end end,
					nil, nil, nil, sp.col,
					"+5", if ptsLeft >= 5 then Color3.fromRGB(180, 110, 32) else Color3.fromRGB(58, 66, 82),
					function() if ptsLeft > 0 then actionRemote:FireServer({ action = "alloc_stat", stat = sp.key, amount = 5 }) end end
				)
			end

			addModalRow(
				string.format("AR %d · DEF %d · Block %d%% · Crit %d%%", st.attackRating or 0, st.def or 0, st.blockChance or 0, st.crit or 0),
				string.format("FCR %d%% · IAS %d%% · FRW %d%% · LL %d%% · ML %d%% · CB %d%%", st.fcrPct or 0, st.iasPct or 0, st.frwPct or 0, st.lifeLeech or 0, st.manaLeech or 0, st.crushingBlow or 0),
				nil, nil, nil, nil, nil, nil, Color3.fromRGB(148, 163, 184)
			)

			addModalRow(
				string.format("%s %d%% · %s %d%% · %s %d%% · %s %d%%",
					I18n.t(currentLang, "lbl_res_fire"), st.fireRes or 0,
					I18n.t(currentLang, "lbl_res_cold"), st.coldRes or 0,
					I18n.t(currentLang, "lbl_res_light"), st.lightRes or 0,
					I18n.t(currentLang, "lbl_res_poison"), st.poisonRes or 0
				),
				string.format("Phys DR %d%% · +All Skills +%d (Max Elemental Res 75%%)", st.physDr or 0, st.allSkills or 0),
				nil, nil, nil, nil, nil, nil, Color3.fromRGB(56, 189, 248)
			)

		elseif activeModalMode == "skills" then
			local skPtsLeft = st.skillPointsLeft or 0
			modalTitle.Text = string.format("%s · %s: %d", I18n.t(currentLang, "hdr_skills_modal"), I18n.t(currentLang, "lbl_skill_pts"), skPtsLeft)

			-- 1. 3 Skill Trees + Presets Tab Strip
			local tabBtns = {}
			for i, tree in clsDef.trees do
				local tName = if currentLang == "ko" then tree.nameKo else tree.nameEn
				table.insert(tabBtns, {
					text = tName,
					active = (skillTabIdx == i),
					col = tree.accent,
					onClick = function() skillTabIdx = i; renderModal() end,
				})
			end
			table.insert(tabBtns, {
				text = I18n.t(currentLang, "lbl_presets"),
				active = (skillTabIdx == 4),
				col = Color3.fromRGB(147, 51, 234),
				onClick = function() skillTabIdx = 4; renderModal() end,
			})
			addHorizontalStrip(36, tabBtns)

			-- 2. 4-Skill Hotbar Target Selector Strip ([Q] [E] [R] [F])
			local hb = build.hotbar or { "", "", "", "" }
			local hbBtns = {}
			for i = 1, 4 do
				local sid = hb[i] or ""
				local sk = if sid ~= "" then SkillsData.SKILLS[sid] else nil
				local sName = if sk then (if currentLang == "ko" then sk.nameKo else sk.nameEn) else "---"
				table.insert(hbBtns, {
					text = string.format("[%s] %s", HOTBAR_KEY_NAMES[i], sName),
					active = (selectedHotbarSlot == i),
					col = Color3.fromRGB(202, 138, 4),
					onClick = function() selectedHotbarSlot = i; renderModal() end,
				})
			end
			addHorizontalStrip(34, hbBtns)

			local hardSkills = build.skills or {}
			if skillTabIdx == 4 then
				-- Build Presets Tab
				local resetLbl = if (profileState.level or 1) <= 10 then I18n.t(currentLang, "lbl_reset_free") else I18n.t(currentLang, "lbl_reset_gold")
				addModalRow(
					I18n.t(currentLang, "lbl_presets") .. " · " .. I18n.t(currentLang, "cls_" .. clsId),
					I18n.t(currentLang, "lbl_hotbar_sel"),
					resetLbl, Color3.fromRGB(160, 56, 56),
					function() actionRemote:FireServer({ action = "reset_build" }) end,
					nil, nil, nil, Color3.fromRGB(192, 132, 252)
				)
				for _, pr in clsDef.presets do
					local pName = if currentLang == "ko" then pr.nameKo else pr.nameEn
					local pTag = if currentLang == "ko" then pr.tagKo else pr.tagEn
					local iconSk = SkillsData.SKILLS[pr.skillBar[1]] or SkillsData.SKILLS[clsDef.starterSkillId]
					addModalRow(
						pName,
						pTag,
						I18n.t(currentLang, "lbl_apply"), Color3.fromRGB(126, 34, 206),
						function() actionRemote:FireServer({ action = "apply_preset", presetId = pr.id }) end,
						iconSk.atlasKey, iconSk.atlasCol, iconSk.atlasRow, clsDef.accent
					)
				end
			else
				-- Tree 1 / 2 / 3 Skill List (10 skills)
				local tree = clsDef.trees[skillTabIdx] or clsDef.trees[1]
				local playerLv = profileState.level or 1
				for _, sid in tree.skillIds do
					local sk = SkillsData.SKILLS[sid]
					if not sk then continue end
					local hr = hardSkills[sid] or 0
					local canUp = skPtsLeft > 0 and SkillsData.canInvest(sid, playerLv, hardSkills)
					local synMult = SkillsData.getSynergyMult(sid, hardSkills)
					local synPct = math.floor((synMult - 1) * 100 + 0.5)
					local skName = if currentLang == "ko" then sk.nameKo else sk.nameEn
					local reqTxt = string.format("%s%d", I18n.t(currentLang, "lbl_req_lv"), sk.reqLevel)
					local kindTxt = if sk.kind == "passive" then I18n.t(currentLang, "lbl_passive") else string.upper(sk.element)
					local synTxt = if synPct > 0 then string.format(" · %s +%d%%", I18n.t(currentLang, "lbl_synergy"), synPct) else ""
					local sub = string.format("%s · %s · MP %d%s", reqTxt, kindTxt, SkillsData.getMpCost(sk, math.max(1, hr)), synTxt)

					local canEquip = hr >= 1 and SkillsData.isEquippable(sk)
					local equipLbl: string? = if canEquip then (I18n.t(currentLang, "lbl_equip_slot") .. " " .. HOTBAR_KEY_NAMES[selectedHotbarSlot]) else nil
					local equipFn: (() -> ())? = if canEquip then function()
						actionRemote:FireServer({ action = "equip_hotbar", slot = selectedHotbarSlot, skillId = sid })
					end else nil

					addModalRow(
						string.format("%s  (Lv.%d/%d)", skName, hr, sk.maxRank),
						sub,
						I18n.t(currentLang, "lbl_learn"),
						if canUp then Color3.fromRGB(34, 158, 92) else Color3.fromRGB(54, 62, 78),
						function() if canUp then actionRemote:FireServer({ action = "invest_skill", skillId = sid }) end end,
						sk.atlasKey, sk.atlasCol, sk.atlasRow,
						if hr > 0 then tree.accent else Color3.fromRGB(76, 86, 108),
						equipLbl, Color3.fromRGB(202, 138, 4), equipFn
					)
				end
			end

		elseif activeModalMode == "bag" then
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
				if AudioController.isBgmEnabled() then Color3.fromRGB(46, 114, 88) else Color3.fromRGB(84, 62, 68),
				function() AudioController.toggleBgm(); renderModal() end
			)
			for _, slot in ItemsData.SLOTS do
				local eq = profileState.equipped and profileState.equipped[slot]
				if eq then
					local nm = (if currentLang == "ko" then eq.nameKo else eq.nameEn) .. (if (eq.reinforce or 0) > 0 then (" +" .. tostring(eq.reinforce)) else "")
					addModalRow(
						"[" .. I18n.t(currentLang, "slot_" .. slot) .. "] " .. nm,
						string.format("ATK+%d DEF+%d HP+%d MP+%d", eq.atk or 0, eq.def or 0, eq.hp or 0, eq.mp or 0),
						I18n.t(currentLang, "lbl_active"), Color3.fromRGB(48, 72, 54), function() end,
						"atlas_items_v1", eq.atlasCol, eq.atlasRow, ItemsData.RARITY_COLOR[eq.rarity]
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
					"atlas_items_v1", item.atlasCol, item.atlasRow, ItemsData.RARITY_COLOR[item.rarity],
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
					function() if not maxed then actionRemote:FireServer({ action = "upgrade_altar", stat = sp.stat }) end end,
					nil, nil, nil, sp.col
				)
			end
		elseif activeModalMode == "armory" then
			-- ALL 8 DIABLO II CLASSES!
			modalTitle.Text = I18n.t(currentLang, "npc_gawain") .. " (8 Classes)"
			for _, cid in SkillsData.CLASS_ORDER do
				local c = SkillsData.CLASSES[cid]
				local isCur = (clsId == cid)
				local starterSk = SkillsData.SKILLS[c.starterSkillId]
				addModalRow(
					I18n.t(currentLang, "cls_" .. cid),
					I18n.t(currentLang, "cls_" .. cid .. "_desc"),
					if isCur then I18n.t(currentLang, "lbl_active") else I18n.t(currentLang, "lbl_switch_class"),
					if isCur then Color3.fromRGB(58, 66, 82) else c.accent,
					function()
						if not isCur then
							skillTabIdx = 1
							actionRemote:FireServer({ action = "switch_class", classId = cid })
						end
					end,
					starterSk.atlasKey, starterSk.atlasCol, starterSk.atlasRow, c.accent
				)
			end
		elseif activeModalMode == "shop" then
			modalTitle.Text = I18n.t(currentLang, "npc_grimli")
			addModalRow(I18n.t(currentLang, "pot_hp") .. " (35G)", "Restores 45% HP", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(200, 48, 56), function() actionRemote:FireServer({ action = "buy_potion", kind = "hp" }) end, "atlas_items_v1", 2, 3)
			addModalRow(I18n.t(currentLang, "pot_mp") .. " (35G)", "Restores 55% MP", I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(48, 118, 224), function() actionRemote:FireServer({ action = "buy_potion", kind = "mp" }) end, "atlas_items_v1", 3, 3)
			local wpn = profileState.equipped and profileState.equipped.weapon
			local rlv = (wpn and wpn.reinforce) or 0
			local rcost = 80 + rlv * 65
			addModalRow(I18n.t(currentLang, "lbl_reinforce") .. string.format(" (+%d -> +%d)", rlv, rlv + 1), string.format("Cost: %d Gold", rcost), I18n.t(currentLang, "lbl_buy"), Color3.fromRGB(214, 132, 28), function() actionRemote:FireServer({ action = "reinforce_weapon" }) end, "atlas_items_v1", 1, 0)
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

	-- Top bar button connections
	local function toggleModal(mode: string)
		if modal.Visible and activeModalMode == mode then
			modal.Visible = false
		else
			activeModalMode = mode
			modal.Visible = true
			renderModal()
		end
	end
	statsBtn.Activated:Connect(function() toggleModal("stats") end)
	skillsBtn.Activated:Connect(function() toggleModal("skills") end)
	bagBtn.Activated:Connect(function() toggleModal("bag") end)
	townBtn.Activated:Connect(function() coopRemote:FireServer({ action = "warp_town" }) end)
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
		statsBtn.Text = I18n.t(currentLang, "btn_stats")
		skillsBtn.Text = I18n.t(currentLang, "btn_skills")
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
		refreshHotbarIcons()
		local s = st.stats or {}
		local sp = s.statPointsLeft or 0
		local skp = s.skillPointsLeft or 0
		statsBadge.Visible = sp > 0
		statsBadge.Text = "+" .. tostring(sp)
		skillsBadge.Visible = skp > 0
		skillsBadge.Text = "+" .. tostring(skp)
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
			showToast(I18n.t(currentLang, "toast_levelup") .. " Lv." .. tostring(payload.level) .. " (+5 Stat, +1 Skill)")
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
		elseif payload.kind == "hotbar_ok" then
			AudioController.playSfx("sfx_npc", 0.42)
			showToast(I18n.t(currentLang, "toast_hotbar_ok"))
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

	-- Live RenderStepped HUD update
	RunService.RenderStepped:Connect(function()
		local nowClk = os.clock()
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

		local foundBoss: BasePart? = nil
		local foundBossModel: Model? = nil
		local enemies = workspace:FindFirstChild("Enemies")
		if enemies and slot > 0 then
			for _, em in enemies:GetChildren() do
				local er = em:FindFirstChild("HumanoidRootPart") :: BasePart?
				if er and er:GetAttribute("IsBoss") == true and (er:GetAttribute("SessionSlot") or 0) == slot and ((er:GetAttribute("Hp") :: number?) or 0) > 0 then
					foundBoss = er; foundBossModel = em :: Model; break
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