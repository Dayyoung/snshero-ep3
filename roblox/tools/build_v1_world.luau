--!strict
-- Edit-mode World Builder for SNSHero v1.0 Act 1:
-- Expects repaired Blender 3D Prefabs in ServerStorage.Prefabs:
--   prop_pine_tree_snow, prop_moss_boulder, prop_war_brazier,
--   bldg_elwin_cottage, bldg_portal_arch, bldg_tower_obelisk,
--   env_redglass_throne, loot_chest_gold, loot_drop_pouch
-- Builds:
--   1. Elwin Village Hub (X: -62..62, Z: -48..48) — 2-tier terrace, brook+bridge, 4 colored facilities, return portal
--   2. Act 1 Northern Wilds (X: 62..224, Z: -52..52) — winding cobble road, pine forest clearings, war braziers
--   3. Red Glass Courtyard & Boss/Tower Plaza (X: 224..364, Z: -52..52) — Boss Gate Ring (NE) + Tower Obelisk Ring (SE)
--   4. Pooled Isolated Arenas: LucianArena_1/2 (Z=-240) + TowerArena_1/2 (Z=+240)

local ChangeHistoryService = game:GetService("ChangeHistoryService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local AssetIds = require(Shared:WaitForChild("AssetIds"))

local prefabs = ServerStorage:WaitForChild("Prefabs")

-- Clean old Phase 0 or prior v1 world folder
for _, oldName in { "Phase0Environment", "Baseplate", "SNSHeroWorld" } do
	local o = workspace:FindFirstChild(oldName)
	if o then o:Destroy() end
end

local world = Instance.new("Folder")
world.Name = "SNSHeroWorld"

local function makePart(parent: Instance, name: string, size: Vector3, pos: Vector3, color: Color3, mat: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Size = size
	p.Position = pos
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Parent = parent
	return p
end

local function addTileTex(part: Part, imageKey: string, studsPerTile: number, transparency: number?)
	local uri = AssetIds.Images[imageKey] or ""
	if uri == "" then return end
	local t = Instance.new("Texture")
	t.Face = Enum.NormalId.Top
	t.Texture = uri
	t.StudsPerTileU = studsPerTile
	t.StudsPerTileV = studsPerTile
	t.Transparency = transparency or 0.12
	t.Parent = part
end

local function worldBounds(model: Model): (Vector3, Vector3)
	local minV = Vector3.new(math.huge, math.huge, math.huge)
	local maxV = Vector3.new(-math.huge, -math.huge, -math.huge)
	for _, p in model:GetDescendants() do
		if p:IsA("BasePart") then
			local h = p.Size / 2
			for _, c in {
				Vector3.new(h.X, h.Y, h.Z), Vector3.new(-h.X, h.Y, h.Z),
				Vector3.new(h.X, -h.Y, h.Z), Vector3.new(h.X, h.Y, -h.Z),
				Vector3.new(-h.X, -h.Y, h.Z), Vector3.new(-h.X, h.Y, -h.Z),
				Vector3.new(h.X, -h.Y, -h.Z), Vector3.new(-h.X, -h.Y, -h.Z),
			} do
				local wp = p.CFrame:PointToWorldSpace(c)
				minV = Vector3.new(math.min(minV.X, wp.X), math.min(minV.Y, wp.Y), math.min(minV.Z, wp.Z))
				maxV = Vector3.new(math.max(maxV.X, wp.X), math.max(maxV.Y, wp.Y), math.max(maxV.Z, wp.Z))
			end
		end
	end
	return minV, maxV
end

local function placePrefab(parent: Instance, prefabName: string, instName: string, x: number, groundY: number, z: number, yawDeg: number?, scaleMult: number?, roofTint: Color3?): Model?
	local src = prefabs:FindFirstChild(prefabName)
	if not src or not src:IsA("Model") then return nil end
	local m = src:Clone()
	m.Name = instName
	if scaleMult and math.abs(scaleMult - 1) > 0.01 then
		m:ScaleTo(m:GetScale() * scaleMult)
	end
	if yawDeg and yawDeg ~= 0 then
		m:PivotTo(m:GetPivot() * CFrame.Angles(0, math.rad(yawDeg), 0))
	end
	if roofTint then
		for _, d in m:GetDescendants() do
			if d:IsA("MeshPart") and string.find(string.lower(d.Name), "roof", 1, true) then
				d.Color = roofTint
			end
		end
	end
	local minV, maxV = worldBounds(m)
	local centre = (minV + maxV) * 0.5
	local halfH = (maxV.Y - minV.Y) * 0.5
	m:PivotTo(m:GetPivot() + (Vector3.new(x, groundY + halfH, z) - centre))
	m.Parent = parent
	return m
end

local function makeStagingPad(parent: Instance, name: string, pos: Vector3, ringColor: Color3, titleText: string, subText: string)
	local base = makePart(parent, name .. "_Pad", Vector3.new(0.35, 22, 22), pos, Color3.fromRGB(48, 44, 58), Enum.Material.Slate)
	base.Shape = Enum.PartType.Cylinder
	base.Orientation = Vector3.new(0, 0, 90)
	local glow = makePart(parent, name .. "_Glow", Vector3.new(0.40, 17, 17), pos + Vector3.new(0, 0.04, 0), ringColor, Enum.Material.Neon)
	glow.Shape = Enum.PartType.Cylinder
	glow.Orientation = Vector3.new(0, 0, 90)
	glow.Transparency = 0.35
	local pl = Instance.new("PointLight")
	pl.Color = ringColor; pl.Brightness = 1.4; pl.Range = 24; pl.Parent = glow

	local signPart = makePart(parent, name .. "_SignAnchor", Vector3.new(1, 1, 1), pos + Vector3.new(0, 7.5, -5), ringColor)
	signPart.Transparency = 1; signPart.CanCollide = false
	local bb = Instance.new("BillboardGui")
	bb.Adornee = signPart; bb.AlwaysOnTop = false; bb.LightInfluence = 0; bb.Size = UDim2.fromScale(15, 3.2); bb.MaxDistance = 160; bb.Parent = signPart
	local bg = Instance.new("Frame")
	bg.Size = UDim2.fromScale(1, 1); bg.BackgroundColor3 = Color3.fromRGB(16, 14, 24); bg.BackgroundTransparency = 0.14; bg.BorderSizePixel = 0; bg.Parent = bb
	local c = Instance.new("UICorner"); c.CornerRadius = UDim.new(0.22, 0); c.Parent = bg
	local s = Instance.new("UIStroke"); s.Color = ringColor; s.Thickness = 2; s.Parent = bg
	local t1 = Instance.new("TextLabel")
	t1.Position = UDim2.fromScale(0.04, 0.08); t1.Size = UDim2.fromScale(0.92, 0.44); t1.BackgroundTransparency = 1
	t1.Font = Enum.Font.GothamBlack; t1.TextScaled = true; t1.TextColor3 = Color3.fromRGB(255, 232, 138); t1.Text = titleText; t1.Parent = bg
	local t2 = Instance.new("TextLabel")
	t2.Position = UDim2.fromScale(0.04, 0.54); t2.Size = UDim2.fromScale(0.92, 0.38); t2.BackgroundTransparency = 1
	t2.Font = Enum.Font.GothamBold; t2.TextScaled = true; t2.TextColor3 = Color3.fromRGB(224, 230, 244); t2.Text = subText; t2.Parent = bg
end

-- =========================================================================
-- ZONE 1: ELWIN VILLAGE HUB (X: -64..64, Z: -50..50)
-- =========================================================================
local town = Instance.new("Folder"); town.Name = "ElwinTown"; town.Parent = world
local townGround = makePart(town, "TownGround", Vector3.new(132, 2, 110), Vector3.new(0, -1, 0), Color3.fromRGB(88, 140, 72), Enum.Material.Grass)
addTileTex(townGround, "tile_meadow_grass", 12, 0.15)

-- Central Cobblestone Courtyard & Village Avenues
local plaza = makePart(town, "TownPlaza", Vector3.new(34, 0.22, 28), Vector3.new(0, 0.05, 2), Color3.fromRGB(118, 114, 108), Enum.Material.Cobblestone)
addTileTex(plaza, "tile_village_cobble", 10, 0.22)
makePart(town, "TownRoadEast", Vector3.new(46, 0.18, 10), Vector3.new(40, 0.04, 0), Color3.fromRGB(116, 110, 102), Enum.Material.Cobblestone)
makePart(town, "TownRoadNorth", Vector3.new(10, 0.18, 22), Vector3.new(0, 0.04, -18), Color3.fromRGB(116, 110, 102), Enum.Material.Cobblestone)

-- Northern 2-Tier Terrace + Stone Steps
local terrace = makePart(town, "NorthTerrace", Vector3.new(132, 6, 22), Vector3.new(0, 3, -44), Color3.fromRGB(96, 148, 80), Enum.Material.Grass)
addTileTex(terrace, "tile_meadow_grass", 12, 0.15)
makePart(town, "TerraceWallL", Vector3.new(58, 5.8, 2.5), Vector3.new(-36, 2.9, -33.2), Color3.fromRGB(112, 108, 104), Enum.Material.Cobblestone)
makePart(town, "TerraceWallR", Vector3.new(58, 5.8, 2.5), Vector3.new(36, 2.9, -33.2), Color3.fromRGB(112, 108, 104), Enum.Material.Cobblestone)
for i = 1, 6 do
	makePart(town, "TownStair_" .. i, Vector3.new(14, 0.9, 1.6), Vector3.new(0, (i - 0.5) * 0.95, -28.0 - i * 1.05), Color3.fromRGB(134, 128, 120), Enum.Material.Slate)
end

-- Elwin Village Southern Brook & Wooden Bridge
local brook = makePart(town, "ElwinBrook", Vector3.new(9, 0.16, 36), Vector3.new(-14, 0.02, 32), Color3.fromRGB(48, 146, 206), Enum.Material.Glass)
brook.Transparency = 0.28
makePart(town, "WoodenBridge", Vector3.new(13, 0.5, 9), Vector3.new(-14, 0.35, 22), Color3.fromRGB(122, 78, 46), Enum.Material.WoodPlanks)

-- 4 Iconic Elwin Facility Cottages (distinct roof colors matching facility roles, angled slightly toward plaza!)
placePrefab(town, "bldg_elwin_cottage", "Facility_Armory", -32, 0, -24,  12, 1.0, Color3.fromRGB(196, 128, 36))  -- Armory (Gold)
placePrefab(town, "bldg_elwin_cottage", "Facility_Forge",  -34, 0,  20,  15, 1.0, Color3.fromRGB(178, 48, 46))   -- Forge (Crimson)
placePrefab(town, "bldg_elwin_cottage", "Facility_Bank",    32, 0, -24, -12, 1.0, Color3.fromRGB(52, 108, 186))  -- Bank (Royal Blue)
placePrefab(town, "bldg_elwin_cottage", "Facility_Tavern",  34, 0,  20, -28, 1.0, Color3.fromRGB(48, 144, 88))   -- Tavern (Emerald)

-- Central Return Portal Arch + Starlight Altar + Forge Anvil + Street Lanterns + Signpost + Braziers
placePrefab(town, "bldg_portal_arch", "ElwinReturnPortal", 0, 0, -14, 0, 0.92)
placePrefab(town, "prop_starlight_altar", "ElwinStarlightAltar", -14, 0, -24, 15, 0.95)
placePrefab(town, "prop_forge_anvil", "GrimliForgeAnvil", -26, 0, 18, 22, 1.0)
placePrefab(town, "prop_signpost", "ElwinEastSignpost", 52, 0, -7, -18, 1.0)
for idx, pt in { {-18, -4}, {18, -4}, {-18, 18}, {18, 18}, {36, -7}, {36, 7} } do
	placePrefab(town, "prop_street_lantern", "TownLantern_" .. idx, pt[1], 0, pt[2], 0, 1.0)
end
placePrefab(town, "prop_war_brazier", "TownBrazier_NW", -13, 0, -10, 0, 0.95)
placePrefab(town, "prop_war_brazier", "TownBrazier_NE",  13, 0, -10, 0, 0.95)
placePrefab(town, "prop_war_brazier", "TownBrazier_SW", -14, 0,  14, 0, 0.90)
placePrefab(town, "prop_war_brazier", "TownBrazier_SE",  14, 0,  14, 0, 0.90)

for idx, pt in { {-52, -26}, {-52, 6}, {-48, 34}, {52, -26}, {52, 28}, {-22, -44}, {22, -44}, {0, -46} } do
	local gy = if pt[2] < -33 then 6 else 0
	placePrefab(town, "prop_pine_tree_snow", "TownPine_" .. idx, pt[1], gy, pt[2], idx * 23, 1.0 + (idx % 3) * 0.08)
end
placePrefab(town, "prop_moss_boulder", "TownRock_1", -44, 0, -6, 20, 0.95)
placePrefab(town, "prop_moss_boulder", "TownRock_2",  46, 0, 10, -35, 1.05)

-- =========================================================================
-- ZONE 2: ACT 1 NORTHERN WILDS (X: 64..224, Z: -52..52)
-- =========================================================================
local wilds = Instance.new("Folder"); wilds.Name = "NorthernWilds"; wilds.Parent = world
local wildGround = makePart(wilds, "WildsGround", Vector3.new(164, 2, 114), Vector3.new(144, -1, 0), Color3.fromRGB(78, 128, 72), Enum.Material.Grass)
addTileTex(wildGround, "tile_meadow_grass", 14, 0.20)
makePart(wilds, "WildsRoad", Vector3.new(164, 0.16, 11), Vector3.new(144, 0.04, 0), Color3.fromRGB(112, 104, 92), Enum.Material.Cobblestone)

for idx, pt in { {78,-36},{102,-38},{138,-36},{178,-38},{210,-35},{82,36},{124,38},{166,36},{206,36} } do
	placePrefab(wilds, "prop_pine_tree_snow", "WildPine_" .. idx, pt[1], 0, pt[2], idx * 31, 1.05 + (idx % 2) * 0.12)
end
for idx, pt in { {90,-18},{142,22},{174,-22},{200,24} } do
	placePrefab(wilds, "prop_moss_boulder", "WildRock_" .. idx, pt[1], 0, pt[2], idx * 45, 1.0)
end
placePrefab(wilds, "prop_signpost", "WildsRoadSignpost", 144, 0, -8, -10, 1.0)
placePrefab(wilds, "prop_street_lantern", "WildsRoadLantern_1", 108, 0, -7, 0, 1.0)
placePrefab(wilds, "prop_street_lantern", "WildsRoadLantern_2", 180, 0, -7, 0, 1.0)
placePrefab(wilds, "prop_war_brazier", "WildsCampBrazier_1", 144, 0, -10, 0, 0.95)
placePrefab(wilds, "prop_war_brazier", "WildsCampBrazier_2", 214, 0, -10, 0, 0.95)
placePrefab(wilds, "prop_war_brazier", "WildsCampBrazier_3", 214, 0,  10, 0, 0.95)

-- =========================================================================
-- ZONE 3: RED GLASS COURTYARD + BOSS & BOSS-NEARBY TOWER PLAZA (X: 224..366)
-- =========================================================================
local court = Instance.new("Folder"); court.Name = "RedGlassCourt"; court.Parent = world
local courtGround = makePart(court, "CourtGround", Vector3.new(144, 2, 114), Vector3.new(296, -1, 0), Color3.fromRGB(72, 54, 62), Enum.Material.Slate)
addTileTex(courtGround, "tile_red_palace", 12, 0.15)
local stagingFloor = makePart(court, "BossTowerPlaza", Vector3.new(54, 0.22, 76), Vector3.new(336, 0.05, 0), Color3.fromRGB(86, 68, 78), Enum.Material.Cobblestone)
addTileTex(stagingFloor, "tile_starlight_shrine", 12, 0.28)

-- Crimson Boss Gate (North-East of Plaza: Chancellor Lucian 1-4P Co-op!)
local bossGate = placePrefab(court, "bldg_portal_arch", "BossGateArch", 338, 0, -30, 0, 1.25)
if bossGate then
	for _, d in bossGate:GetDescendants() do
		if d:IsA("BasePart") and string.find(string.lower(d.Name), "rune", 1, true) then
			d.Color = Color3.fromRGB(244, 63, 94)
		elseif d:IsA("PointLight") then
			d.Color = Color3.fromRGB(244, 63, 94)
		end
	end
end
makeStagingPad(court, "LucianBossPad", Vector3.new(338, 0.22, -17), Color3.fromRGB(244, 63, 94), "ACT I BOSS · CHANCELLOR LUCIAN", "Lv.5+ · Step on Ring (1–4P Co-op)")

-- ★ BOSS-NEARBY CO-OP INFINITE TOWER OBELISK (flanking East of Purple Ring so camera sightline is 100% open!)
placePrefab(court, "bldg_tower_obelisk", "AbyssTowerObelisk", 354, 0, 17, -20, 1.12)
makeStagingPad(court, "TowerCoopPad", Vector3.new(338, 0.22, 17), Color3.fromRGB(168, 85, 247), "INFINITE TOWER CO-OP", "Lv.1+ · Nearby Allies Auto-Notified!")

-- Framing Gothic Red Glass Pillars, War Braziers & Rocks in Red Glass Plaza
for idx, pt in { {232,-20},{232,20},{312,-34},{312,34},{360,-34},{360,34} } do
	placePrefab(court, "env_redglass_pillar", "CourtPillar_" .. idx, pt[1], 0, pt[2], 0, 1.0)
end
for idx, pt in { {236,-14},{236,14},{296,-14},{296,14},{322,-26},{354,-26},{322,26},{354,26} } do
	placePrefab(court, "prop_war_brazier", "CourtBrazier_" .. idx, pt[1], 0, pt[2], 0, 1.0)
end
placePrefab(court, "prop_moss_boulder", "CourtRock_1", 260, 0, -36, 15, 1.15)
placePrefab(court, "prop_moss_boulder", "CourtRock_2", 282, 0,  36, -40, 1.15)

-- =========================================================================
-- ZONE 4: POOLED ISOLATED CO-OP ARENAS (Zero-Teleport-Latency!)
-- =========================================================================
local arenas = Instance.new("Folder"); arenas.Name = "CoopArenas"; arenas.Parent = world

-- 4A: 2 Pooled Chancellor Lucian Boss Sanctums (Z = -700, fully hidden past horizon fog)
for idx, cx in { 0, 360 } do
	local f = Instance.new("Folder"); f.Name = "LucianArena_" .. idx; f.Parent = arenas
	local floor = makePart(f, "SanctumFloor", Vector3.new(84, 2, 84), Vector3.new(cx, -1, -700), Color3.fromRGB(66, 42, 50), Enum.Material.Slate)
	addTileTex(floor, "tile_red_palace", 10, 0.12)
	-- Back Gothic wall, Crimson Throne & Flanking Red Glass Pillars
	makePart(f, "SanctumBackWall", Vector3.new(84, 14, 3), Vector3.new(cx, 7, -741), Color3.fromRGB(54, 32, 42), Enum.Material.Cobblestone)
	placePrefab(f, "env_redglass_throne", "LucianThrone", cx, 0, -728, 0, 1.25)
	placePrefab(f, "env_redglass_pillar", "SanctumPillar_L", cx - 22, 0, -732, 0, 1.05)
	placePrefab(f, "env_redglass_pillar", "SanctumPillar_R", cx + 22, 0, -732, 0, 1.05)
	for bi, bp in { {-24,-724},{24,-724},{-28,-680},{28,-680} } do
		placePrefab(f, "prop_war_brazier", "ArenaBrazier_" .. bi, cx + bp[1], 0, bp[2], 0, 1.15)
	end
end

-- 4B: 2 Pooled Infinite Tower Starlight Arenas (Z = +700, fully hidden past horizon fog)
for idx, cx in { 0, 360 } do
	local f = Instance.new("Folder"); f.Name = "TowerArena_" .. idx; f.Parent = arenas
	local floor = makePart(f, "TowerFloor", Vector3.new(84, 2, 84), Vector3.new(cx, -1, 700), Color3.fromRGB(48, 46, 76), Enum.Material.Slate)
	addTileTex(floor, "tile_starlight_shrine", 10, 0.10)
	placePrefab(f, "bldg_tower_obelisk", "ArenaObelisk_L", cx - 32, 0, 668, 25, 0.85)
	placePrefab(f, "bldg_tower_obelisk", "ArenaObelisk_R", cx + 32, 0, 668, -25, 0.85)
	for bi, bp in { {-22,676},{22,676},{-24,724},{24,724} } do
		placePrefab(f, "prop_war_brazier", "TowerBrazier_" .. bi, cx + bp[1], 0, bp[2], 0, 1.05)
	end
end

world.Parent = workspace

-- Position SpawnLocation cleanly in Elwin Village Hub
local sp = workspace:FindFirstChildOfClass("SpawnLocation") or Instance.new("SpawnLocation", workspace)
sp.Anchored = true; sp.CanCollide = false; sp.Transparency = 1; sp.Duration = 0
sp.Size = Vector3.new(8, 1, 8); sp.Position = Vector3.new(0, 0.6, 10)
for _, d in sp:GetChildren() do if d:IsA("Decal") then d:Destroy() end end

ChangeHistoryService:SetWaypoint("SNSHero v1.0 4-Zone HD-2D World & Pooled Co-op Arenas Built")
return { ok = true, zones = 4, arenas = 4 }
