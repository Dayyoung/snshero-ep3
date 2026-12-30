--!strict
-- ReplicatedStorage/Shared/LookConfig (ModuleScript)
-- 5 Calibrated HD-2D Zone Lighting Moods (front-left sun rule, zero white blowout)

local LookConfig = {
	ElwinTown = {
		lighting = {
			ClockTime = 15.8, GeographicLatitude = 41.7333, Brightness = 1.85,
			Ambient = Color3.fromRGB(96, 102, 118), OutdoorAmbient = Color3.fromRGB(130, 138, 152),
			ColorShift_Top = Color3.fromRGB(255, 224, 186), ColorShift_Bottom = Color3.fromRGB(68, 78, 108),
			EnvironmentDiffuseScale = 0.45, EnvironmentSpecularScale = 0.20, ExposureCompensation = -0.18,
			GlobalShadows = true, ShadowSoftness = 0.45,
			FogColor = Color3.fromRGB(136, 152, 172), FogStart = 130, FogEnd = 380,
		},
		bloom = { Intensity = 0.14, Size = 22, Threshold = 1.65 },
		dof = { FocusDistance = 64, InFocusRadius = 26, NearIntensity = 0.12, FarIntensity = 0.22 },
		grade = { Brightness = 0.0, Contrast = 0.10, Saturation = 0.06, TintColor = Color3.fromRGB(255, 248, 238) },
	},
	NorthernWilds = {
		lighting = {
			ClockTime = 15.5, GeographicLatitude = 41.7333, Brightness = 1.95,
			Ambient = Color3.fromRGB(88, 98, 116), OutdoorAmbient = Color3.fromRGB(122, 138, 156),
			ColorShift_Top = Color3.fromRGB(246, 234, 214), ColorShift_Bottom = Color3.fromRGB(64, 82, 114),
			EnvironmentDiffuseScale = 0.48, EnvironmentSpecularScale = 0.20, ExposureCompensation = -0.15,
			GlobalShadows = true, ShadowSoftness = 0.45,
			FogColor = Color3.fromRGB(132, 152, 174), FogStart = 120, FogEnd = 350,
		},
		bloom = { Intensity = 0.13, Size = 20, Threshold = 1.70 },
		dof = { FocusDistance = 66, InFocusRadius = 28, NearIntensity = 0.10, FarIntensity = 0.22 },
		grade = { Brightness = 0.0, Contrast = 0.12, Saturation = 0.04, TintColor = Color3.fromRGB(248, 250, 255) },
	},
	RedGlassDungeon = {
		lighting = {
			ClockTime = 16.4, GeographicLatitude = 41.7333, Brightness = 1.45,
			Ambient = Color3.fromRGB(76, 62, 74), OutdoorAmbient = Color3.fromRGB(106, 86, 98),
			ColorShift_Top = Color3.fromRGB(255, 180, 156), ColorShift_Bottom = Color3.fromRGB(52, 34, 52),
			EnvironmentDiffuseScale = 0.38, EnvironmentSpecularScale = 0.25, ExposureCompensation = -0.22,
			GlobalShadows = true, ShadowSoftness = 0.50,
			FogColor = Color3.fromRGB(86, 56, 68), FogStart = 95, FogEnd = 290,
		},
		bloom = { Intensity = 0.18, Size = 24, Threshold = 1.50 },
		dof = { FocusDistance = 68, InFocusRadius = 28, NearIntensity = 0.10, FarIntensity = 0.24 },
		grade = { Brightness = -0.02, Contrast = 0.15, Saturation = 0.08, TintColor = Color3.fromRGB(255, 232, 224) },
	},
	LucianSanctum = {
		lighting = {
			ClockTime = 16.6, GeographicLatitude = 41.7333, Brightness = 1.35,
			Ambient = Color3.fromRGB(72, 54, 66), OutdoorAmbient = Color3.fromRGB(98, 74, 86),
			ColorShift_Top = Color3.fromRGB(255, 150, 138), ColorShift_Bottom = Color3.fromRGB(36, 52, 46),
			EnvironmentDiffuseScale = 0.35, EnvironmentSpecularScale = 0.28, ExposureCompensation = -0.20,
			GlobalShadows = true, ShadowSoftness = 0.52,
			FogColor = Color3.fromRGB(68, 36, 46), FogStart = 90, FogEnd = 260,
		},
		bloom = { Intensity = 0.22, Size = 26, Threshold = 1.40 },
		dof = { FocusDistance = 74, InFocusRadius = 32, NearIntensity = 0.08, FarIntensity = 0.20 },
		grade = { Brightness = -0.02, Contrast = 0.18, Saturation = 0.12, TintColor = Color3.fromRGB(255, 228, 224) },
	},
	AbyssTower = {
		lighting = {
			ClockTime = 16.5, GeographicLatitude = 41.7333, Brightness = 1.40,
			Ambient = Color3.fromRGB(66, 62, 98), OutdoorAmbient = Color3.fromRGB(92, 86, 134),
			ColorShift_Top = Color3.fromRGB(204, 174, 255), ColorShift_Bottom = Color3.fromRGB(36, 38, 78),
			EnvironmentDiffuseScale = 0.40, EnvironmentSpecularScale = 0.30, ExposureCompensation = -0.18,
			GlobalShadows = true, ShadowSoftness = 0.50,
			FogColor = Color3.fromRGB(58, 52, 92), FogStart = 95, FogEnd = 280,
		},
		bloom = { Intensity = 0.22, Size = 26, Threshold = 1.42 },
		dof = { FocusDistance = 74, InFocusRadius = 32, NearIntensity = 0.08, FarIntensity = 0.20 },
		grade = { Brightness = 0.0, Contrast = 0.16, Saturation = 0.12, TintColor = Color3.fromRGB(238, 232, 255) },
	},
}

return LookConfig
