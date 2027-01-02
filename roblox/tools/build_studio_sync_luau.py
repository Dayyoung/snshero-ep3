#!/usr/bin/env python3
"""
Reads roblox/src/**/*.luau and outputs a single idempotent Edit-mode Luau installer script
that syncs every script into Roblox Studio DataModel + builds the Phase 0 HD-2D Elwin Glade base terrain.
"""
from __future__ import annotations

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SRC = REPO_ROOT / "roblox" / "src"
OUT_SYNC = REPO_ROOT / "roblox" / "build" / "sync_phase0.luau"


def lua_long_str(text: str) -> str:
    eq = "====="
    while f"]{eq}]" in text or f"[{eq}[" in text:
        eq += "="
    return f"[{eq}[\n{text}\n]{eq}]"


def main() -> None:
    files = [
        ("ReplicatedStorage", "Shared", "AssetIds", "ModuleScript", SRC / "shared/AssetIds.luau", None),
        ("ReplicatedStorage", "Shared", "I18n", "ModuleScript", SRC / "shared/I18n.luau", None),
        ("ReplicatedStorage", "Shared", "ViewConfig", "ModuleScript", SRC / "shared/ViewConfig.luau", None),
        ("ReplicatedStorage", "Shared", "LookConfig", "ModuleScript", SRC / "shared/LookConfig.luau", None),
        ("ReplicatedStorage", "", "Simulation", "ModuleScript", SRC / "shared/Simulation/init.luau", None),
        ("ReplicatedStorage", "Simulation", "PlayerMovement", "ModuleScript", SRC / "shared/Simulation/PlayerMovement.luau", None),
        ("ReplicatedStorage", "Simulation", "Combat", "ModuleScript", SRC / "shared/Simulation/Combat.luau", None),
        ("ReplicatedStorage", "Simulation", "Enemies", "ModuleScript", SRC / "shared/Simulation/Enemies.luau", None),
        ("ServerScriptService", "", "Main", "Script", SRC / "server/Main.server.luau", None),
        ("StarterPlayerScripts", "", "AreaMood", "ModuleScript", SRC / "client/AreaMood.luau", None),
        ("StarterPlayerScripts", "", "CameraRig", "ModuleScript", SRC / "client/CameraRig.luau", None),
        ("StarterPlayerScripts", "", "SpriteView", "ModuleScript", SRC / "client/SpriteView.luau", None),
        ("StarterPlayerScripts", "", "HudController", "ModuleScript", SRC / "client/HudController.luau", None),
        ("StarterPlayerScripts", "", "Main", "LocalScript", SRC / "client/Main.client.luau", None),
    ]

    lines = [
        "local ChangeHistoryService = game:GetService('ChangeHistoryService')",
        "local ReplicatedStorage = game:GetService('ReplicatedStorage')",
        "local ServerScriptService = game:GetService('ServerScriptService')",
        "local StarterPlayer = game:GetService('StarterPlayer')",
        "local StarterPlayerScripts = StarterPlayer:WaitForChild('StarterPlayerScripts')",
        "local Lighting = game:GetService('Lighting')",
        "",
        "local function getRoot(name)",
        "	if name == 'ReplicatedStorage' then return ReplicatedStorage",
        "	elseif name == 'ServerScriptService' then return ServerScriptService",
        "	elseif name == 'StarterPlayerScripts' then return StarterPlayerScripts",
        "	end",
        "	error('Unknown root: ' .. name)",
        "end",
        "",
        "local function ensureFolder(parent, path)",
        "	if path == '' then return parent end",
        "	local cur = parent",
        "	for seg in string.gmatch(path, '[^/]+') do",
        "		local nxt = cur:FindFirstChild(seg)",
        "		if not nxt then",
        "			nxt = Instance.new('Folder')",
        "			nxt.Name = seg",
        "			nxt.Parent = cur",
        "		end",
        "		cur = nxt",
        "	end",
        "	return cur",
        "end",
        "",
        "local function upsertScript(rootName, subPath, name, className, source, runContext)",
        "	local parent = ensureFolder(getRoot(rootName), subPath)",
        "	local existing = parent:FindFirstChild(name)",
        "	if existing and existing.ClassName ~= className then",
        "		existing:Destroy()",
        "		existing = nil",
        "	end",
        "	local inst = existing or Instance.new(className)",
        "	inst.Name = name",
        "	if runContext then inst.RunContext = runContext end",
        "	inst.Source = source",
        "	inst.Parent = parent",
        "	return inst",
        "end",
        "",
    ]

    for root_name, sub_path, name, cls, path, _ in files:
        code = path.read_text()
        lines.append(
            f"upsertScript({root_name!r}, {sub_path!r}, {name!r}, {cls!r}, {lua_long_str(code)}, nil)"
        )

    # Create Simulation Server & Client RunContext wrapper Scripts
    lines.extend([
        "upsertScript('ReplicatedStorage', 'Simulation', 'Client', 'Script', 'require(script.Parent).Start()', Enum.RunContext.Client)",
        "upsertScript('ReplicatedStorage', 'Simulation', 'Server', 'Script', 'require(script.Parent).Start()', Enum.RunContext.Server)",
        "",
        "-- Build stylized Phase 0 HD-2D Elwin Sanctuary Glade environment (idempotent)",
        "local oldBase = workspace:FindFirstChild('Baseplate')",
        "if oldBase then oldBase:Destroy() end",
        "local oldEnv = workspace:FindFirstChild('Phase0Environment')",
        "if oldEnv then oldEnv:Destroy() end",
        "",
        "local env = Instance.new('Folder')",
        "env.Name = 'Phase0Environment'",
        "",
        "local function makePart(name, size, pos, color, mat)",
        "	local p = Instance.new('Part')",
        "	p.Name = name",
        "	p.Anchored = true",
        "	p.TopSurface = Enum.SurfaceType.Smooth",
        "	p.BottomSurface = Enum.SurfaceType.Smooth",
        "	p.Size = size",
        "	p.Position = pos",
        "	p.Color = color",
        "	p.Material = mat or Enum.Material.SmoothPlastic",
        "	p.Parent = env",
        "	return p",
        "end",
        "",
        "-- Main Elwin meadow glade floor (64x64)",
        "local ground = makePart('GladeGround', Vector3.new(72, 2, 72), Vector3.new(0, -1, 0), Color3.fromRGB(92, 146, 76), Enum.Material.Grass)",
        "-- Outer snow-meadow framing skirt",
        "makePart('OuterSkirt', Vector3.new(220, 2, 220), Vector3.new(0, -1.4, 0), Color3.fromRGB(72, 114, 68), Enum.Material.Grass)",
        "-- Central Elwin cobblestone plaza",
        "local plaza = makePart('CobblePlaza', Vector3.new(26, 0.2, 20), Vector3.new(0, 0.05, 2), Color3.fromRGB(168, 162, 150), Enum.Material.Cobblestone)",
        "-- Decorative stone paths (N/S & E/W)",
        "makePart('PathNorth', Vector3.new(8, 0.16, 26), Vector3.new(0, 0.04, -15), Color3.fromRGB(160, 152, 138), Enum.Material.Cobblestone)",
        "makePart('PathEast', Vector3.new(24, 0.16, 7), Vector3.new(18, 0.04, -4), Color3.fromRGB(160, 152, 138), Enum.Material.Cobblestone)",
        "-- Elevated Northern Terrace backdrop & stone stairs (Elwin Hub signature 2-tier silhouette!)",
        "makePart('NorthTerrace', Vector3.new(72, 6, 18), Vector3.new(0, 3, -34), Color3.fromRGB(102, 154, 86), Enum.Material.Grass)",
        "makePart('TerraceWallL', Vector3.new(30, 5.8, 2.5), Vector3.new(-21, 2.9, -25.2), Color3.fromRGB(122, 118, 114), Enum.Material.Cobblestone)",
        "makePart('TerraceWallR', Vector3.new(30, 5.8, 2.5), Vector3.new(21, 2.9, -25.2), Color3.fromRGB(122, 118, 114), Enum.Material.Cobblestone)",
        "for i = 1, 6 do",
        "	makePart('NorthStair_' .. i, Vector3.new(12, 0.9, 1.6), Vector3.new(0, (i - 0.5) * 0.95, -21.0 - i * 1.1), Color3.fromRGB(154, 148, 138), Enum.Material.Slate)",
        "end",
        "-- Glowing Sanctuary Waypoint Pedestal (center of plaza)",
        "local wpBase = makePart('WaypointBase', Vector3.new(6.4, 0.4, 6.4), Vector3.new(-8, 0.25, 4), Color3.fromRGB(128, 132, 142), Enum.Material.Slate)",
        "wpBase.Shape = Enum.PartType.Cylinder",
        "wpBase.Orientation = Vector3.new(0, 0, 90)",
        "wpBase.Size = Vector3.new(0.4, 6.4, 6.4)",
        "local wpRune = makePart('WaypointRune', Vector3.new(0.44, 4.4, 4.4), Vector3.new(-8, 0.28, 4), Color3.fromRGB(82, 206, 255), Enum.Material.Neon)",
        "wpRune.Shape = Enum.PartType.Cylinder",
        "wpRune.Orientation = Vector3.new(0, 0, 90)",
        "local wpLight = Instance.new('PointLight')",
        "wpLight.Color = Color3.fromRGB(110, 215, 255)",
        "wpLight.Brightness = 1.6",
        "wpLight.Range = 18",
        "wpLight.Parent = wpRune",
        "",
        "env.Parent = workspace",
        "",
        "-- Reposition SpawnLocation cleanly onto central plaza",
        "local sp = workspace:FindFirstChildOfClass('SpawnLocation')",
        "if not sp then",
        "	sp = Instance.new('SpawnLocation')",
        "	sp.Parent = workspace",
        "end",
        "sp.Anchored = true",
        "sp.CanCollide = false",
        "sp.Transparency = 1",
        "sp.Duration = 0",
        "sp.Size = Vector3.new(6, 1, 6)",
        "sp.Position = Vector3.new(-2, 0.6, 8)",
        "for _, d in sp:GetChildren() do if d:IsA('Decal') then d:Destroy() end end",
        "",
        "-- Apply Edit-time lighting preview matching LookConfig.ElwinGlade",
        "local LookConfig = require(ReplicatedStorage.Shared.LookConfig)",
        "for prop, val in LookConfig.ElwinGlade.lighting do pcall(function() Lighting[prop] = val end) end",
        "",
        "ChangeHistoryService:SetWaypoint('SNSHero Phase 0 scripts & Elwin Glade terrain synced')",
        "return { ok = true, scriptsSynced = " + str(len(files) + 2) + " }",
    ])

    OUT_SYNC.parent.mkdir(parents=True, exist_ok=True)
    OUT_SYNC.write_text("\n".join(lines))
    print(f"Wrote {OUT_SYNC.relative_to(REPO_ROOT)} ({len(OUT_SYNC.read_text())} bytes)")


if __name__ == "__main__":
    main()
