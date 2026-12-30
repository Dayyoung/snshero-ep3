--!strict
-- StarterPlayerScripts/AudioController (ModuleScript)
-- Uses modern Roblox Audio API (AudioPlayer + Wire + AudioDeviceOutput / AudioEmitter)

local SoundService = game:GetService("SoundService")

local AudioController = {}

local bgmPlayer: AudioPlayer? = nil
local currentTrackUri = ""

function AudioController.start()
	pcall(function()
		SoundService.DefaultListenerLocation = Enum.ListenerLocation.Character
	end)
	local ok = pcall(function()
		local folder = Instance.new("Folder")
		folder.Name = "SNSHeroAudioAPI"
		folder.Parent = SoundService

		local player = Instance.new("AudioPlayer")
		player.Name = "ZoneBGM"
		player.Looping = true
		player.Volume = 0.35
		player.Parent = folder

		local output = Instance.new("AudioDeviceOutput")
		output.Name = "MainOutput"
		output.Parent = folder

		local wire = Instance.new("Wire")
		wire.SourceInstance = player
		wire.TargetInstance = output
		wire.Parent = folder

		bgmPlayer = player
	end)
	if not ok then
		warn("[AudioController] Audio API init skipped")
	end
end

function AudioController.setZoneTrack(assetUri: string)
	if assetUri == "" or assetUri == currentTrackUri or not bgmPlayer then return end
	currentTrackUri = assetUri
	pcall(function()
		local p = bgmPlayer :: AudioPlayer
		p.Asset = assetUri
		p:Play()
	end)
end

return AudioController
