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
