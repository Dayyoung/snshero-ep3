#!/usr/bin/env python3
"""
Builds chunked Edit-mode Luau sync scripts from roblox/src/**/*.luau for SNSHero v1.0 Act 1:
  - roblox/build/sync_v1_part1_shared_sim.luau  (ReplicatedStorage.Shared + ReplicatedStorage.Simulation)
  - roblox/build/sync_v1_part2_server.luau      (ServerScriptService)
  - roblox/build/sync_v1_part3_client.luau      (StarterPlayerScripts)
"""
from __future__ import annotations

from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
SRC = REPO_ROOT / "roblox" / "src"
BUILD = REPO_ROOT / "roblox" / "build"


def lua_long_str(text: str) -> str:
    eq = "====="
    while f"]{eq}]" in text or f"[{eq}[" in text:
        eq += "="
    return f"[{eq}[\n{text}\n]{eq}]"


HEADER = """local ChangeHistoryService = game:GetService('ChangeHistoryService')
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
"""


def emit_chunk(out_name: str, items: list[tuple[str, str, str, str, Path]], extras: list[str], waypoint: str) -> None:
    lines = [HEADER]
    for root_name, sub_path, name, cls, path in items:
        lines.append(f"upsert({root_name!r}, {sub_path!r}, {name!r}, {cls!r}, {lua_long_str(path.read_text())}, nil)")
    lines.extend(extras)
    lines.append(f"ChangeHistoryService:SetWaypoint({waypoint!r})")
    lines.append(f"return {{ ok = true, chunk = {out_name!r}, count = {len(items)} }}")
    out_path = BUILD / out_name
    out_path.write_text("\n".join(lines))
    print(f"Wrote {out_path.relative_to(REPO_ROOT)} ({len(out_path.read_text())} bytes)")


def main() -> None:
    BUILD.mkdir(parents=True, exist_ok=True)
    part0 = [
        ("ReplicatedStorage", "Shared", "SkillsData", "ModuleScript", SRC / "shared/SkillsData.luau"),
    ]
    emit_chunk("sync_v2_part0_skills.luau", part0, [], "SNSHero Phase 2-A SkillsData (240 skills) synced")

    part1 = [
        ("ReplicatedStorage", "Shared", "AssetIds", "ModuleScript", SRC / "shared/AssetIds.luau"),
        ("ReplicatedStorage", "Shared", "I18n", "ModuleScript", SRC / "shared/I18n.luau"),
        ("ReplicatedStorage", "Shared", "StoryData", "ModuleScript", SRC / "shared/StoryData.luau"),
        ("ReplicatedStorage", "Shared", "D2Formulas", "ModuleScript", SRC / "shared/D2Formulas.luau"),
        ("ReplicatedStorage", "Shared", "ClassesData", "ModuleScript", SRC / "shared/ClassesData.luau"),
        ("ReplicatedStorage", "Shared", "ItemsData", "ModuleScript", SRC / "shared/ItemsData.luau"),
        ("ReplicatedStorage", "Shared", "WorldConfig", "ModuleScript", SRC / "shared/WorldConfig.luau"),
        ("ReplicatedStorage", "Shared", "LookConfig", "ModuleScript", SRC / "shared/LookConfig.luau"),
        ("ReplicatedStorage", "", "Simulation", "ModuleScript", SRC / "shared/Simulation/init.luau"),
        ("ReplicatedStorage", "Simulation", "PlayerMovement", "ModuleScript", SRC / "shared/Simulation/PlayerMovement.luau"),
        ("ReplicatedStorage", "Simulation", "Projectiles", "ModuleScript", SRC / "shared/Simulation/Projectiles.luau"),
        ("ReplicatedStorage", "Simulation", "Combat", "ModuleScript", SRC / "shared/Simulation/Combat.luau"),
        ("ReplicatedStorage", "Simulation", "Enemies", "ModuleScript", SRC / "shared/Simulation/Enemies.luau"),
    ]
    emit_chunk(
        "sync_v1_part1_shared_sim.luau",
        part1,
        [
            "upsert('ReplicatedStorage', 'Simulation', 'Client', 'Script', 'require(script.Parent).Start()', Enum.RunContext.Client)",
            "upsert('ReplicatedStorage', 'Simulation', 'Server', 'Script', 'require(script.Parent).Start()', Enum.RunContext.Server)",
        ],
        "SNSHero v1.0 Shared & Simulation synced",
    )

    part2 = [
        ("ServerScriptService", "", "ProfileStore", "ModuleScript", SRC / "server/ProfileStore.luau"),
        ("ServerScriptService", "", "LeaderboardService", "ModuleScript", SRC / "server/LeaderboardService.luau"),
        ("ServerScriptService", "", "LootService", "ModuleScript", SRC / "server/LootService.luau"),
        ("ServerScriptService", "", "MultiplayerService", "ModuleScript", SRC / "server/MultiplayerService.luau"),
        ("ServerScriptService", "", "CoopDirector", "ModuleScript", SRC / "server/CoopDirector.luau"),
        ("ServerScriptService", "", "StoryService", "ModuleScript", SRC / "server/StoryService.luau"),
        ("ServerScriptService", "", "Main", "Script", SRC / "server/Main.server.luau"),
    ]
    emit_chunk("sync_v1_part2_server.luau", part2, [], "SNSHero v1.0 Server services synced")

    part3 = [
        ("StarterPlayerScripts", "", "AreaMood", "ModuleScript", SRC / "client/AreaMood.luau"),
        ("StarterPlayerScripts", "", "CameraRig", "ModuleScript", SRC / "client/CameraRig.luau"),
        ("StarterPlayerScripts", "", "AimDriver", "ModuleScript", SRC / "client/AimDriver.luau"),
        ("StarterPlayerScripts", "", "AudioController", "ModuleScript", SRC / "client/AudioController.luau"),
        ("StarterPlayerScripts", "", "SpriteView", "ModuleScript", SRC / "client/SpriteView.luau"),
        ("StarterPlayerScripts", "", "HudController", "ModuleScript", SRC / "client/HudController.luau"),
        ("StarterPlayerScripts", "", "Main", "LocalScript", SRC / "client/Main.client.luau"),
    ]
    emit_chunk("sync_v1_part3_client.luau", part3, [], "SNSHero v1.0 Client scripts synced")


if __name__ == "__main__":
    main()
