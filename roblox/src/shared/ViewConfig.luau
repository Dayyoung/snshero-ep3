--!strict
-- ReplicatedStorage/Shared/ViewConfig (ModuleScript)
-- Fixed HD-2D ARPG narrow-FOV perspective camera configuration (published-safe, no beta Orthographic required)

local ViewConfig = {
	yaw = 0,          -- Fixed facing -Z
	pitch = 34,       -- Diablo / HD-2D quarter-view elevation angle (degrees)
	fieldOfView = 26, -- Narrow perspective lens for diorama miniature compression
	distance = 62,    -- Studs from focus to camera eye
	lookHeight = 2.2, -- Focus height above character feet
	focusRate = 8.5,  -- Exponential camera follow rate
	bounds = {
		minX = -22,
		maxX = 22,
		minZ = -22,
		maxZ = 22,
	},
}

return ViewConfig
