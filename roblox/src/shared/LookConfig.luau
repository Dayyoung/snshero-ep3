--!strict
-- ReplicatedStorage/Shared/LookConfig (ModuleScript)
-- Calibrated HD-2D front-left sun lighting: rich contrast without washing out bright sprites/snow

local LookConfig = {
	ElwinGlade = {
		lighting = {
			ClockTime = 15.8,
			GeographicLatitude = 41.7333,
			Brightness = 1.85,
			Ambient = Color3.fromRGB(92, 98, 114),
			OutdoorAmbient = Color3.fromRGB(126, 134, 148),
			ColorShift_Top = Color3.fromRGB(255, 224, 186),
			ColorShift_Bottom = Color3.fromRGB(68, 78, 108),
			EnvironmentDiffuseScale = 0.45,
			EnvironmentSpecularScale = 0.2,
			ExposureCompensation = -0.18,
			GlobalShadows = true,
			ShadowSoftness = 0.45,
			FogColor = Color3.fromRGB(128, 144, 162),
			FogStart = 120,
			FogEnd = 360,
		},
		bloom = {
			Intensity = 0.14,
			Size = 22,
			Threshold = 1.65,
		},
		dof = {
			FocusDistance = 62,
			InFocusRadius = 24,
			NearIntensity = 0.15,
			FarIntensity = 0.25,
		},
		grade = {
			Brightness = 0.0,
			Contrast = 0.10,
			Saturation = 0.06,
			TintColor = Color3.fromRGB(255, 248, 238),
		},
	},
}

return LookConfig
