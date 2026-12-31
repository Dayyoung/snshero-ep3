#!/usr/bin/env python3
"""
SNSHero Roblox 2.5D (HD-2D) Asset Preprocessor (Phase 0 + Phase 1)
- Strictly read-only from public/ -> writes lossless PNGs to roblox/build/upload_ready/images/
- Repacks 6x3 (1536x768) class sheets -> 3 clip sheets of 768x512 (3x2 @ 256px)
- Repacks 8x3 (2048x768) mob/boss/NPC sheets -> 3 clip sheets (or idle-only for town NPCs) of 1024x512 (4x2 @ 256px)
- Packs 4x4 (512x512 @ 128px) icon atlases for Skills (16) and Items/Potions (16) via ffmpeg xstack
- Preserves existing uploaded assetIds in roblox/assets_manifest.json by SHA-256
"""
from __future__ import annotations

import hashlib
import json
import math
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PUBLIC_DIR = REPO_ROOT / "public"
OUT_IMAGES = REPO_ROOT / "roblox" / "build" / "upload_ready" / "images"
MANIFEST_PATH = REPO_ROOT / "roblox" / "assets_manifest.json"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}\n{res.stderr}")


def decode_to_png(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix.lower() == ".webp":
        run(["dwebp", str(src), "-o", str(dst)])
    elif src.suffix.lower() == ".png":
        dst.write_bytes(src.read_bytes())
    else:
        run(["ffmpeg", "-y", "-i", str(src), str(dst)])


def png_dims(path: Path) -> tuple[int, int]:
    head = path.read_bytes()[:24]
    assert head[:8] == b"\x89PNG\r\n\x1a\n", f"Not a PNG: {path}"
    return struct.unpack(">II", head[16:24])


def repack_6x3(src: Path, prefix: str, only_clips: tuple[str, ...] = ("walk", "atk", "idle")) -> list[dict]:
    clips = [("walk", 0), ("atk", 1), ("idle", 2)]
    results = []
    with tempfile.TemporaryDirectory() as td:
        full_png = Path(td) / "full.png"
        decode_to_png(src, full_png)
        w, h = png_dims(full_png)
        assert (w, h) == (1536, 768), f"Expected 1536x768 for {src}, got {w}x{h}"
        for clip_name, row in clips:
            if clip_name not in only_clips:
                continue
            out_path = OUT_IMAGES / f"{prefix}_{clip_name}.png"
            y = row * 256
            fg = (
                f"[0:v]crop=768:256:0:{y}[top];"
                f"[0:v]crop=768:256:768:{y}[bot];"
                f"[top][bot]vstack=inputs=2"
            )
            run(["ffmpeg", "-y", "-i", str(full_png), "-filter_complex", fg, "-pix_fmt", "rgba", str(out_path)])
            ow, oh = png_dims(out_path)
            assert (ow, oh) == (768, 512), f"Bad output size {ow}x{oh}"
            results.append({
                "key": f"{prefix}_{clip_name}",
                "file": str(out_path.relative_to(REPO_ROOT)),
                "source": str(src.relative_to(REPO_ROOT)),
                "width": ow, "height": oh, "cols": 3, "rows": 2, "frames": 6, "cellW": 256, "cellH": 256,
                "sha256": sha256_file(out_path),
            })
    return results


def repack_8x3(src: Path, prefix: str, only_clips: tuple[str, ...] = ("walk", "atk", "idle")) -> list[dict]:
    clips = [("walk", 0), ("atk", 1), ("idle", 2)]
    results = []
    with tempfile.TemporaryDirectory() as td:
        full_png = Path(td) / "full.png"
        decode_to_png(src, full_png)
        w, h = png_dims(full_png)
        assert (w, h) == (2048, 768), f"Expected 2048x768 for {src}, got {w}x{h}"
        for clip_name, row in clips:
            if clip_name not in only_clips:
                continue
            out_path = OUT_IMAGES / f"{prefix}_{clip_name}.png"
            y = row * 256
            fg = (
                f"[0:v]crop=1024:256:0:{y}[top];"
                f"[0:v]crop=1024:256:1024:{y}[bot];"
                f"[top][bot]vstack=inputs=2"
            )
            run(["ffmpeg", "-y", "-i", str(full_png), "-filter_complex", fg, "-pix_fmt", "rgba", str(out_path)])
            ow, oh = png_dims(out_path)
            assert (ow, oh) == (1024, 512), f"Bad output size {ow}x{oh}"
            results.append({
                "key": f"{prefix}_{clip_name}",
                "file": str(out_path.relative_to(REPO_ROOT)),
                "source": str(src.relative_to(REPO_ROOT)),
                "width": ow, "height": oh, "cols": 4, "rows": 2, "frames": 8, "cellW": 256, "cellH": 256,
                "sha256": sha256_file(out_path),
            })
    return results


def convert_single(src: Path, key: str, max_dim: int = 512) -> dict:
    out_path = OUT_IMAGES / f"{key}.png"
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td) / "raw.png"
        decode_to_png(src, tmp)
        w, h = png_dims(tmp)
        if max(w, h) > max_dim:
            run(["ffmpeg", "-y", "-i", str(tmp), "-vf", f"scale={max_dim}:{max_dim}:force_original_aspect_ratio=decrease", "-pix_fmt", "rgba", str(out_path)])
        else:
            out_path.write_bytes(tmp.read_bytes())
    ow, oh = png_dims(out_path)
    return {
        "key": key,
        "file": str(out_path.relative_to(REPO_ROOT)),
        "source": str(src.relative_to(REPO_ROOT)),
        "width": ow, "height": oh,
        "sha256": sha256_file(out_path),
    }


def pack_atlas_4x4(key: str, icon_specs: list[tuple[str, Path]], cell: int = 128) -> dict:
    """Packs up to 16 icons into a 512x512 (4x4 @ 128px) lossless RGBA PNG atlas."""
    assert len(icon_specs) == 16, f"Expected 16 icons for 4x4 atlas {key}, got {len(icon_specs)}"
    out_path = OUT_IMAGES / f"{key}.png"
    with tempfile.TemporaryDirectory() as td:
        cmd = ["ffmpeg", "-y"]
        filter_parts = []
        layout_parts = []
        slots = {}
        for idx, (icon_id, src) in enumerate(icon_specs):
            tmp = Path(td) / f"i_{idx:02d}.png"
            decode_to_png(src, tmp)
            cmd.extend(["-i", str(tmp)])
            filter_parts.append(f"[{idx}:v]scale={cell}:{cell}:flags=lanczos,format=rgba[s{idx}]")
            col = idx % 4
            row = idx // 4
            layout_parts.append(f"{col * cell}_{row * cell}")
            slots[icon_id] = {"col": col, "row": row, "x": col * cell, "y": row * cell}
        inputs_str = "".join(f"[s{i}]" for i in range(16))
        layout_str = "|".join(layout_parts)
        fg = ";".join(filter_parts) + f";{inputs_str}xstack=inputs=16:layout={layout_str}[out]"
        cmd.extend(["-filter_complex", fg, "-map", "[out]", "-pix_fmt", "rgba", str(out_path)])
        run(cmd)
    ow, oh = png_dims(out_path)
    assert (ow, oh) == (cell * 4, cell * 4)
    return {
        "key": key,
        "file": str(out_path.relative_to(REPO_ROOT)),
        "source": "atlas:4x4",
        "width": ow, "height": oh, "cols": 4, "rows": 4, "cellW": cell, "cellH": cell,
        "slots": slots,
        "sha256": sha256_file(out_path),
    }


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text())
    return {"images": {}, "models": {}, "audio": {}}


def save_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False, sort_keys=True) + "\n")


def merge_entries(manifest: dict, entries: list[dict]) -> tuple[int, int]:
    new_count = 0
    reused_count = 0
    for e in entries:
        k = e["key"]
        prev = manifest["images"].get(k, {})
        if prev.get("sha256") == e["sha256"] and prev.get("assetId"):
            e["assetId"] = prev["assetId"]
            if prev.get("moderationState"):
                e["moderationState"] = prev["moderationState"]
            reused_count += 1
        else:
            new_count += 1
        manifest["images"][k] = e
        status = f"CACHED:{e.get('assetId')}" if e.get("assetId") else "NEEDS_UPLOAD"
        print(f"  [{status:22s}] {k:28s} {e['width']}x{e['height']}")
    return new_count, reused_count


def build_phase1() -> None:
    OUT_IMAGES.mkdir(parents=True, exist_ok=True)
    manifest = load_manifest()
    entries: list[dict] = []

    # 1. Playable Classes (3 total: Barbarian cached + Sorceress + Amazon)
    entries.extend(repack_6x3(PUBLIC_DIR / "dia-assets/classes/barbarian_anim_6x3.webp", "cls_barbarian"))
    entries.extend(repack_6x3(PUBLIC_DIR / "dia-assets/classes/sorceress_anim_6x3.webp", "cls_sorceress"))
    entries.extend(repack_6x3(PUBLIC_DIR / "dia-assets/classes/amazon_anim_6x3.webp", "cls_amazon"))

    # 2. Act 1 Monsters & Bosses (8x3 -> 1024x512 per clip)
    mobs = [
        ("mob_frostwolf", "quest-assets/snshero/hd-sprites/frostwolf_8x3.webp"),
        ("mob_crimsonraider", "quest-assets/snshero/hd-sprites/crimsonraider_8x3.webp"),
        ("mob_redglass_lancer", "quest-assets/snshero/hd-sprites/redglass_lancer_8x3.webp"),
        ("mob_palaceguard", "quest-assets/snshero/hd-sprites/palaceguard_8x3.webp"),
        ("mob_necrotic_viper", "quest-assets/snshero/hd-sprites/necrotic_viper_8x3.webp"),
        ("boss_artus", "quest-assets/snshero/hd-sprites/deathknight_8x3.webp"),
        ("boss_lucian", "quest-assets/snshero/hd-sprites/chancellor_lucian_8x3.webp"),
    ]
    for pref, rel in mobs:
        entries.extend(repack_8x3(PUBLIC_DIR / rel, pref))

    # 3. Elwin Town NPCs (idle clip only = 1024x512 4x2 @ 256px)
    npcs = [
        ("npc_gawain", "quest-assets/snshero/hd-sprites/gawain_8x3.webp"),
        ("npc_grimli", "quest-assets/snshero/hd-sprites/grimli_8x3.webp"),
        ("npc_elwin", "quest-assets/snshero/hd-sprites/villagegirl_8x3.webp"),
        ("npc_balian", "quest-assets/snshero/hd-sprites/npc_balian_8x3.webp"),
        ("npc_malfuon", "quest-assets/snshero/hd-sprites/sorcerer_8x3.webp"),
    ]
    for pref, rel in npcs:
        entries.extend(repack_8x3(PUBLIC_DIR / rel, pref, only_clips=("idle",)))

    # 4. Combat Projectiles & VFX (single PNGs <= 512px)
    singles = [
        ("proj_fireball", "dia-assets/combat/proj_fireball.png"),
        ("proj_frozen_orb", "dia-assets/combat/proj_frozen_orb.png"),
        ("proj_arrow", "dia-assets/combat/proj_arrow.png"),
        ("proj_ice_arrow", "dia-assets/combat/proj_ice_arrow.png"),
        ("proj_lightning_bolt", "dia-assets/combat/proj_lightning_bolt.png"),
        ("proj_poison_cloud", "dia-assets/combat/proj_poison_cloud.png"),
        ("vfx_bar_whirlwind", "dia-assets/skill-vfx/vfx_bar_whirlwind.webp"),
        ("vfx_bar_battle_orders", "dia-assets/skill-vfx/vfx_bar_battle_orders.webp"),
        ("vfx_sor_frost_nova", "dia-assets/skill-vfx/vfx_sor_frost_nova.webp"),
        ("vfx_sor_meteor_flame", "dia-assets/skill-vfx/vfx_sor_meteor_flame.webp"),
        ("vfx_ama_lightning_fury", "dia-assets/skill-vfx/vfx_ama_lightning_fury.webp"),
        ("vfx_hit_slash_crit", "dia-assets/ui-vfx/vfx_hit_slash_crit.webp"),
        ("vfx_boss_poison_ring", "dia-assets/ui-vfx/vfx_boss_poison_ring.webp"),
        ("vfx_boss_telegraph_sigil", "dia-assets/ui-vfx/vfx_boss_telegraph_sigil.webp"),
        ("vfx_fire_beam", "dia-assets/ui-vfx/vfx_fire_beam.webp"),
        ("vfx_portal_blue", "dia-assets/ui-vfx/vfx_portal_blue.webp"),
        ("vfx_portal_red", "dia-assets/ui-vfx/vfx_portal_red.webp"),
        ("vfx_levelup_pillar", "dia-assets/ui-vfx/vfx_levelup_pillar.webp"),
        ("tile_meadow_grass", "dia-assets/world/tiles/meadow_grass.webp"),
        ("tile_village_cobble", "dia-assets/world/tiles/village_cobble.webp"),
        ("tile_red_palace", "quest-assets/arena/ep_tiles/ep_tile_red_palace.webp"),
        ("tile_starlight_shrine", "quest-assets/arena/ep_tiles/ep_tile_starlight_shrine.webp"),
    ]
    for key, rel in singles:
        p = PUBLIC_DIR / rel
        if p.exists():
            entries.append(convert_single(p, key, max_dim=512))
        else:
            print(f"  [WARN] Missing source: {rel}")

    # 5. Packed 4x4 Icon Atlases (512x512 @ 128px -> 32 icons in just 2 uploads!)
    skill_icons = [
        ("bar_bash", PUBLIC_DIR / "dia-assets/skill-icons/bar_bash.png"),
        ("bar_whirlwind", PUBLIC_DIR / "dia-assets/skill-icons/bar_whirlwind.png"),
        ("bar_leap_attack", PUBLIC_DIR / "dia-assets/skill-icons/bar_leap_attack.png"),
        ("bar_battle_orders", PUBLIC_DIR / "dia-assets/skill-icons/bar_battle_orders.png"),
        ("sor_fire_ball", PUBLIC_DIR / "dia-assets/skill-icons/sor_fire_ball.png"),
        ("sor_frost_nova", PUBLIC_DIR / "dia-assets/skill-icons/sor_frost_nova.png"),
        ("sor_teleport", PUBLIC_DIR / "dia-assets/skill-icons/sor_teleport.png"),
        ("sor_meteor", PUBLIC_DIR / "dia-assets/skill-icons/sor_meteor.png"),
        ("ama_magic_arrow", PUBLIC_DIR / "dia-assets/skill-icons/ama_magic_arrow.png"),
        ("ama_multiple_shot", PUBLIC_DIR / "dia-assets/skill-icons/ama_multiple_shot.png"),
        ("ama_freezing_arrow", PUBLIC_DIR / "dia-assets/skill-icons/ama_freezing_arrow.png"),
        ("ama_lightning_fury", PUBLIC_DIR / "dia-assets/skill-icons/ama_lightning_fury.png"),
        ("ui_dash", PUBLIC_DIR / "dia-assets/ui-vfx/icon_dash_evade.webp"),
        ("pot_hp", PUBLIC_DIR / "dia-assets/items/pot_heal_3.png"),
        ("pot_mp", PUBLIC_DIR / "dia-assets/items/pot_mana_3.png"),
        ("pot_rejuv", PUBLIC_DIR / "dia-assets/items/pot_rejuv_2.png"),
    ]
    entries.append(pack_atlas_4x4("atlas_skills_v1", skill_icons, 128))

    item_icons = [
        ("wpn_sword", PUBLIC_DIR / "quest-assets/items/elwin_blade.webp"),
        ("wpn_axe", PUBLIC_DIR / "quest-assets/items/grimli_axe.webp"),
        ("wpn_staff", PUBLIC_DIR / "quest-assets/items/arcane_tome.webp"),
        ("wpn_bow", PUBLIC_DIR / "dia-assets/items/wpn_bow.png"),
        ("off_shield", PUBLIC_DIR / "quest-assets/items/silver_buckler.webp"),
        ("helm_iron", PUBLIC_DIR / "quest-assets/items/paladin_helm.webp"),
        ("arm_leather", PUBLIC_DIR / "dia-assets/items/arm_quilted.png"),
        ("arm_plate", PUBLIC_DIR / "dia-assets/items/arm_archon_plate.png"),
        ("arm_gold", PUBLIC_DIR / "dia-assets/items/arm_sacred_gold.png"),
        ("gloves", PUBLIC_DIR / "quest-assets/items/forge_gauntlets.webp"),
        ("belt", PUBLIC_DIR / "dia-assets/items/blt_sash.png"),
        ("boots", PUBLIC_DIR / "dia-assets/items/bts_greaves.png"),
        ("amulet", PUBLIC_DIR / "dia-assets/items/amulet_sun.png"),
        ("ring", PUBLIC_DIR / "quest-assets/items/oath_ring.webp"),
        ("pot_heal", PUBLIC_DIR / "dia-assets/items/pot_heal_4.png"),
        ("pot_mana", PUBLIC_DIR / "dia-assets/items/pot_mana_4.png"),
    ]
    entries.append(pack_atlas_4x4("atlas_items_v1", item_icons, 128))

    new_cnt, cached_cnt = merge_entries(manifest, entries)
    save_manifest(manifest)
    print(f"\nPhase 1 2D Summary: {len(entries)} total ({cached_cnt} cached, {new_cnt} new ready for upload)")


def pack_atlas_grid(key: str, icon_specs: list[tuple[str, Path]], cols: int, rows: int, cell: int = 128) -> dict:
    """Packs cols*rows icons into a (cols*cell)x(rows*cell) lossless RGBA PNG atlas."""
    total = cols * rows
    assert len(icon_specs) == total, f"Expected {total} icons for {cols}x{rows} atlas {key}, got {len(icon_specs)}"
    out_path = OUT_IMAGES / f"{key}.png"
    with tempfile.TemporaryDirectory() as td:
        cmd = ["ffmpeg", "-y"]
        filter_parts = []
        layout_parts = []
        slots = {}
        for idx, (icon_id, src) in enumerate(icon_specs):
            tmp = Path(td) / f"i_{idx:02d}.png"
            decode_to_png(src, tmp)
            cmd.extend(["-i", str(tmp)])
            filter_parts.append(f"[{idx}:v]scale={cell}:{cell}:flags=lanczos,format=rgba[s{idx}]")
            col = idx % cols
            row = idx // cols
            layout_parts.append(f"{col * cell}_{row * cell}")
            slots[icon_id] = {"col": col, "row": row, "x": col * cell, "y": row * cell}
        inputs_str = "".join(f"[s{i}]" for i in range(total))
        layout_str = "|".join(layout_parts)
        fg = ";".join(filter_parts) + f";{inputs_str}xstack=inputs={total}:layout={layout_str}[out]"
        cmd.extend(["-filter_complex", fg, "-map", "[out]", "-pix_fmt", "rgba", str(out_path)])
        run(cmd)
    ow, oh = png_dims(out_path)
    assert (ow, oh) == (cols * cell, rows * cell)
    return {
        "key": key,
        "file": str(out_path.relative_to(REPO_ROOT)),
        "source": f"atlas:{cols}x{rows}",
        "width": ow, "height": oh, "cols": cols, "rows": rows, "cellW": cell, "cellH": cell,
        "slots": slots,
        "sha256": sha256_file(out_path),
    }


def build_phase2a() -> None:
    """Prepares Phase 2-A assets: 5 remaining classes (15 clips), 8 per-class 6x5 skill atlases, 11 new proj/VFX."""
    OUT_IMAGES.mkdir(parents=True, exist_ok=True)
    manifest = load_manifest()
    entries: list[dict] = []

    # 1. Remaining 5 playable classes (6x3 -> 3 clips of 768x512 @ 256px)
    for cls in ("paladin", "necromancer", "assassin", "druid", "warlock"):
        entries.extend(repack_6x3(PUBLIC_DIR / f"dia-assets/classes/{cls}_anim_6x3.webp", f"cls_{cls}"))

    # 2. 8 per-class 6x5 skill icon atlases (768x640 @ 128px = 240 skills total!)
    skills_export = REPO_ROOT / "roblox" / "build" / "skills_export.json"
    assert skills_export.exists(), "Run roblox/tools/generate_skills_luau.py first!"
    data = json.loads(skills_export.read_text())
    classes_by_id = {c["id"]: c for c in data["classes"]}
    for cid in ("barbarian", "sorceress", "amazon", "paladin", "necromancer", "assassin", "druid", "warlock"):
        c = classes_by_id[cid]
        specs: list[tuple[str, Path]] = []
        for t in c["trees"]:
            for sk in t["skills"]:
                sid = sk["id"]
                p = PUBLIC_DIR / f"dia-assets/skill-icons/{sid}.png"
                assert p.exists(), f"Missing skill icon: {p}"
                specs.append((sid, p))
        entries.append(pack_atlas_grid(f"atlas_sk_{cid}", specs, 6, 5, 128))

    # 3. 11 new class projectile & VFX textures
    singles = [
        ("proj_blessed_hammer", "dia-assets/combat/proj_blessed_hammer.png"),
        ("proj_holy_bolt", "dia-assets/combat/proj_holy_bolt.png"),
        ("proj_bone_spear", "dia-assets/combat/proj_bone_spear.png"),
        ("proj_shuriken", "dia-assets/combat/proj_shuriken.png"),
        ("proj_tornado", "dia-assets/combat/proj_tornado.png"),
        ("proj_miasma_orb", "dia-assets/combat/proj_miasma_orb.png"),
        ("vfx_pal_foh_burst", "dia-assets/skill-vfx/vfx_pal_foh_burst.webp"),
        ("vfx_nec_poison_nova", "dia-assets/skill-vfx/vfx_nec_poison_nova.webp"),
        ("vfx_asn_phoenix_burst", "dia-assets/skill-vfx/vfx_asn_phoenix_burst.webp"),
        ("vfx_dru_hurricane", "dia-assets/skill-vfx/vfx_dru_hurricane.webp"),
        ("vfx_war_apocalypse", "dia-assets/skill-vfx/vfx_war_apocalypse.webp"),
    ]
    for key, rel in singles:
        p = PUBLIC_DIR / rel
        assert p.exists(), f"Missing asset: {p}"
        entries.append(convert_single(p, key, max_dim=512))

    new_cnt, cached_cnt = merge_entries(manifest, entries)
    save_manifest(manifest)
    print(f"\nPhase 2-A 2D Summary: {len(entries)} total ({cached_cnt} cached, {new_cnt} new ready for upload)")


def build_phase2c() -> None:
    """Prepares Phase 2-C Story Portraits (4x4 @ 256px) and 8-Class Portraits (4x2 @ 256px)."""
    OUT_IMAGES.mkdir(parents=True, exist_ok=True)
    manifest = load_manifest()
    entries: list[dict] = []

    # 1. 8-Class Portrait Atlas (4x2 @ 256px = 1024x512)
    class_portraits = [
        ("barbarian", PUBLIC_DIR / "dia-assets/classes/barbarian.png"),
        ("sorceress", PUBLIC_DIR / "dia-assets/classes/sorceress.png"),
        ("amazon", PUBLIC_DIR / "dia-assets/classes/amazon.png"),
        ("paladin", PUBLIC_DIR / "dia-assets/classes/paladin.png"),
        ("necromancer", PUBLIC_DIR / "dia-assets/classes/necromancer.png"),
        ("assassin", PUBLIC_DIR / "dia-assets/classes/assassin.png"),
        ("druid", PUBLIC_DIR / "dia-assets/classes/druid.png"),
        ("warlock", PUBLIC_DIR / "dia-assets/classes/warlock.png"),
    ]
    entries.append(pack_atlas_grid("atlas_classes_v2", class_portraits, 4, 2, 256))

    # 2. Act 1 Story Portrait Atlas (4x4 @ 256px = 1024x1024)
    story_portraits = [
        ("kadan", PUBLIC_DIR / "hs-assets/upper-hd/041_Kadan.webp"),
        ("gawain", PUBLIC_DIR / "hs-assets/upper-hd/045_Gawain.webp"),
        ("grimli", PUBLIC_DIR / "hs-assets/upper-hd/074_Grimli.webp"),
        ("malfuon", PUBLIC_DIR / "hs-assets/upper-hd/066_Malfuon.webp"),
        ("celia", PUBLIC_DIR / "hs-assets/upper-hd/062_Celia.webp"),
        ("aleksandar", PUBLIC_DIR / "hs-assets/upper-hd/050_Aleksandar.webp"),
        ("elwin", PUBLIC_DIR / "hs-assets/characters/cutouts/042_Elwin.webp"),
        ("hercul", PUBLIC_DIR / "hs-assets/upper-hd/049_Hercul.webp"),
        ("fenrir", PUBLIC_DIR / "hs-assets/upper-hd/081_Fenrir.webp"),
        ("artus", PUBLIC_DIR / "hs-assets/upper-hd/060_Death_Knight_Artus.webp"),
        ("belphegor", PUBLIC_DIR / "hs-assets/upper-hd/013_Belphegor.webp"),
        ("gorgo", PUBLIC_DIR / "hs-assets/upper-hd/089_Medusa_Gorgo.webp"),
        ("bargast", PUBLIC_DIR / "hs-assets/bosses/cutouts/boss_bargast.webp"),
        ("ignis", PUBLIC_DIR / "hs-assets/upper-hd/011_Ignis.webp"),
        ("lucian", PUBLIC_DIR / "hs-assets/upper-hd/061_Lucian.webp"),
        ("raider", PUBLIC_DIR / "hs-assets/upper-hd/069_Gandar.webp"),
    ]
    entries.append(pack_atlas_grid("atlas_portraits_act1", story_portraits, 4, 4, 256))

    new_cnt, cached_cnt = merge_entries(manifest, entries)
    save_manifest(manifest)
    print(f"\nPhase 2-C Portraits Summary: {len(entries)} total ({cached_cnt} cached, {new_cnt} new ready for upload)")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "phase1"
    if mode == "phase1":
        build_phase1()
    elif mode == "phase2a":
        build_phase2a()
    elif mode == "phase2c":
        build_phase2c()
    else:
        raise SystemExit(f"Unknown mode: {mode}")
