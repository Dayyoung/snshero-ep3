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
