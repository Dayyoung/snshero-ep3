--!strict
-- StarterPlayerScripts/Main (LocalScript)
-- Bootstraps Phase 0 HD-2D Client: AreaMood, CameraRig, SpriteView, and Cross-Platform HUD

local AreaMood = require(script.Parent:WaitForChild("AreaMood"))
local CameraRig = require(script.Parent:WaitForChild("CameraRig"))
local SpriteView = require(script.Parent:WaitForChild("SpriteView"))
local HudController = require(script.Parent:WaitForChild("HudController"))

AreaMood.apply("ElwinGlade")
CameraRig.start()
SpriteView.start()
HudController.start()

print("[SNSHero Phase0 Client] HD-2D Camera, SpriteView & HUD started.")
