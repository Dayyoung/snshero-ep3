#!/usr/bin/env python3
"""
Generates roblox/src/shared/SkillsData.luau and roblox/build/skills_export.json
directly from read-only TypeScript sources:
  - src/dia/diaSkillsData.ts (8 classes, 240 skills, synergies, passive bonuses)
  - src/dia/diaBuildPresets.ts (meta build presets per class)
Never modifies any file under src/ or public/.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_JSON = REPO_ROOT / "roblox" / "build" / "skills_export.json"
OUT_LUAU = REPO_ROOT / "roblox" / "src" / "shared" / "SkillsData.luau"

CLASS_ORDER = [
    "barbarian",
    "sorceress",
    "amazon",
    "paladin",
    "necromancer",
    "assassin",
    "druid",
    "warlock",
]

PURE_PASSIVES = {
    "ama_critical_strike", "ama_dodge", "ama_avoid", "ama_penetrate", "ama_evade", "ama_pierce",
    "asn_weapon_block", "nec_summon_resist", "bar_increased_stamina", "bar_iron_skin",
    "bar_increased_speed", "bar_natural_resistance", "sor_warmth", "dru_lycanthropy",
    "war_enhanced_entropy", "war_blood_oath",
}

CAST_DELAYS = {
    "sor_blizzard": 1.5, "sor_meteor": 1.2, "sor_frozen_orb": 0.95, "sor_hydra": 1.4, "sor_fire_wall": 1.1,
    "dru_armageddon": 2.2, "dru_volcano": 1.6, "dru_fissure": 1.3, "dru_molten_boulder": 1.2, "dru_hurricane": 2.4,
    "pal_fist_of_the_heavens": 0.85, "ama_immolation_arrow": 0.9, "ama_plague_javelin": 1.2, "ama_valkyrie": 2.0,
    "war_apocalypse": 1.8, "war_abyss": 1.5, "war_sigil_death": 1.4,
}

CLASS_WALK_SPEED = {
    "barbarian": 19.0, "sorceress": 18.5, "amazon": 20.0, "paladin": 19.0,
    "necromancer": 18.5, "assassin": 20.5, "druid": 19.0, "warlock": 18.8,
}

CLASS_BLOCK_BONUS = {
    "paladin": 30, "amazon": 25, "assassin": 25, "barbarian": 25,
    "sorceress": 20, "necromancer": 20, "druid": 20, "warlock": 20,
}

STARTER_SKILL = {
    "barbarian": "bar_bash",
    "sorceress": "sor_fire_bolt",
    "amazon": "ama_magic_arrow",
    "paladin": "pal_smite",
    "necromancer": "nec_teeth",
    "assassin": "asn_tiger_strike",
    "druid": "dru_firestorm",
    "warlock": "war_miasma_bolt",
}


def extract_ts_data() -> dict:
    js = r"""
import { DIA_CLASSES } from './src/dia/diaSkillsData.ts';
import { DIA_CLASS_BUILD_PRESETS } from './src/dia/diaBuildPresets.ts';
console.log(JSON.stringify({ classes: DIA_CLASSES, presets: DIA_CLASS_BUILD_PRESETS }));
"""
    bundled = subprocess.run(
        ["npx", "--no-install", "esbuild", "--bundle", "--platform=node", "--format=esm"],
        input=js,
        cwd=str(REPO_ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    executed = subprocess.run(
        ["node", "--input-type=module", "-e", bundled.stdout],
        cwd=str(REPO_ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        check=True,
    )
    return json.loads(executed.stdout)


def hex_to_rgb(hex_str: str) -> tuple[int, int, int]:
    h = hex_str.strip().lstrip("#")
    if len(h) != 6:
        return (220, 180, 96)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def infer_element(sk: dict) -> str:
    icon = sk["icon"]
    sid = sk["id"]
    if icon == "fire":
        return "fire"
    if icon == "cold":
        return "cold"
    if icon == "lightning":
        return "lightning"
    if icon == "poison":
        return "poison"
    if icon in ("chaos", "eldritch", "holy") or "magic" in sid or sid in (
        "pal_blessed_hammer", "nec_teeth", "nec_bone_spear", "nec_bone_spirit",
        "war_abyss", "war_miasma_bolt", "war_miasma_chain", "war_sigil_lethargy",
    ):
        return "magic"
    return "physical"


def infer_kind(sk: dict) -> str:
    sid = sk["id"]
    icon = sk["icon"]
    if sid.endswith("_mastery") or sid in PURE_PASSIVES or icon in ("passive", "mastery"):
        return "passive"
    if icon in ("aura_def", "aura_off"):
        return "aura"
    if icon in ("summon", "trap", "demon") and any(
        k in sid for k in ("summon", "skeleton", "golem", "revive", "valkyrie", "decoy", "shadow_", "sentry", "wake_of_", "hydra", "raven", "wolf", "grizzly", "sage", "wolverine", "barbs", "vine", "creeper", "bind_demon")
    ):
        return "summon"
    return "active"


def infer_behavior_and_fx(sk: dict, kind: str, elem: str) -> tuple[str, str, str]:
    sid = sk["id"]
    icon = sk["icon"]
    # Explicit iconic mappings first
    if sid in ("sor_teleport", "war_blade_warp"):
        return ("teleport", "", "vfx_portal_blue")
    if sid in ("bar_leap", "bar_leap_attack", "pal_charge", "asn_dragon_flight"):
        return ("leap_slam", "", "vfx_hit_slash_crit")
    if sid in ("bar_whirlwind", "dru_hurricane", "asn_blade_shield"):
        vfx = "vfx_dru_hurricane" if sid == "dru_hurricane" else "vfx_bar_whirlwind"
        return ("whirlwind", "", vfx)
    if sid in ("pal_blessed_hammer", "dru_tornado", "dru_twister", "sor_frozen_orb"):
        proj = "proj_blessed_hammer" if sid == "pal_blessed_hammer" else ("proj_frozen_orb" if sid == "sor_frozen_orb" else "proj_tornado")
        return ("proj_spiral", proj, "vfx_hit_slash_crit")
    if sid in ("ama_lightning_fury", "sor_chain_lightning", "sor_lightning", "war_miasma_chain", "ama_lightning_strike"):
        proj = "proj_miasma_orb" if sid == "war_miasma_chain" else "proj_lightning_bolt"
        return ("chain_lightning", proj, "vfx_ama_lightning_fury")
    if sid in ("ama_multiple_shot", "ama_strafe", "nec_teeth", "sor_charged_bolt", "war_flame_wave", "asn_blade_fury", "bar_double_throw", "war_mirrored_blades"):
        proj = "proj_arrow" if sid.startswith("ama_") else ("proj_shuriken" if sid.startswith("asn_") else ("proj_fireball" if elem == "fire" else ("proj_lightning_bolt" if elem == "lightning" else "proj_bone_spear")))
        return ("proj_multi", proj, "vfx_hit_slash_crit")
    if sid in ("sor_frost_nova", "sor_nova", "nec_poison_nova", "bar_war_cry", "dru_shock_wave", "war_ring_of_fire", "sor_static_field", "asn_mind_blast", "asn_phoenix_strike", "bar_howl", "bar_battle_cry"):
        vfx = "vfx_nec_poison_nova" if elem == "poison" else ("vfx_sor_frost_nova" if elem == "cold" else ("vfx_asn_phoenix_burst" if sid == "asn_phoenix_strike" else "vfx_bar_battle_orders"))
        return ("nova_aoe", "", vfx)
    if sid in ("sor_meteor", "sor_blizzard", "sor_fire_wall", "sor_thunder_storm", "dru_fissure", "dru_volcano", "dru_armageddon", "pal_fist_of_the_heavens", "nec_corpse_explosion", "nec_poison_explosion", "war_apocalypse", "war_abyss", "war_sigil_death", "war_blood_boil", "asn_fire_blast", "asn_shock_web"):
        vfx = "vfx_pal_foh_burst" if sid == "pal_fist_of_the_heavens" else ("vfx_war_apocalypse" if sid.startswith("war_") else ("vfx_sor_frost_nova" if elem == "cold" else "vfx_sor_meteor_flame"))
        return ("target_aoe", "", vfx)
    if kind == "aura" or sid in (
        "bar_battle_orders", "bar_shout", "bar_battle_command", "pal_holy_shield",
        "sor_frozen_armor", "sor_shiver_armor", "sor_chilling_armor", "sor_energy_shield", "sor_enchant",
        "nec_bone_armor", "asn_burst_of_speed", "asn_fade", "asn_venom", "asn_cloak_of_shadows",
        "dru_cyclone_armor", "dru_werewolf", "dru_werebear", "war_psychic_ward", "war_hex_siphon",
        "ama_inner_sight", "ama_slow_missiles", "bar_find_potion", "bar_find_item", "bar_grim_ward", "bar_taunt",
    ):
        return ("buff_aura", "", "vfx_bar_battle_orders")
    if kind == "summon" or icon == "curse" or sid in ("war_hex_bane", "war_hex_purge", "war_sigil_lethargy", "war_sigil_rancor", "war_death_mark", "war_engorge", "war_consume", "nec_bone_wall", "nec_bone_prison"):
        vfx = "vfx_nec_poison_nova" if elem == "poison" else ("vfx_pal_foh_burst" if elem == "magic" else "vfx_bar_battle_orders")
        return ("summon_burst", "", vfx)

    # Projectile classes / ranged skills
    if icon in ("bow", "fire", "cold", "lightning", "poison", "bone", "chaos", "eldritch", "holy") or sid in (
        "ama_poison_javelin", "ama_plague_javelin", "ama_lightning_bolt", "pal_holy_bolt",
        "asn_psychic_hammer", "asn_blade_sentinel", "dru_firestorm", "dru_molten_boulder", "dru_arctic_blast",
    ):
        if sid.startswith("ama_") and icon == "bow":
            proj = "proj_ice_arrow" if elem == "cold" else "proj_arrow"
        elif sid == "pal_holy_bolt":
            proj = "proj_holy_bolt"
        elif sid.startswith("nec_") and elem == "magic":
            proj = "proj_bone_spear"
        elif sid.startswith("war_"):
            proj = "proj_miasma_orb" if elem in ("magic", "poison") else "proj_fireball"
        elif sid.startswith("asn_"):
            proj = "proj_shuriken"
        elif elem == "cold":
            proj = "proj_frozen_orb"
        elif elem == "lightning":
            proj = "proj_lightning_bolt"
        elif elem == "poison":
            proj = "proj_poison_cloud"
        else:
            proj = "proj_fireball"
        return ("proj_single", proj, "vfx_hit_slash_crit")

    return ("melee_cleave", "", "vfx_hit_slash_crit")


def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ")


def main() -> None:
    data = extract_ts_data()
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(data, ensure_ascii=False, indent=2))

    classes_by_id = {c["id"]: c for c in data["classes"]}
    presets_by_cls = data["presets"]

    lines: list[str] = [
        "--!strict",
        "-- ReplicatedStorage/Shared/SkillsData (ModuleScript)",
        "-- AUTO-GENERATED by roblox/tools/generate_skills_luau.py from src/dia/diaSkillsData.ts & diaBuildPresets.ts",
        "-- 8 Classes x 3 Trees x 10 Skills = 240 Authentic Diablo II Skills + Build Presets",
        "",
        "export type SkillKind = \"active\" | \"passive\" | \"aura\" | \"summon\"",
        "export type SkillElement = \"physical\" | \"fire\" | \"cold\" | \"lightning\" | \"poison\" | \"magic\"",
        "export type SkillBehavior =",
        "\t\"melee_cleave\" | \"whirlwind\" | \"leap_slam\" | \"teleport\" |",
        "\t\"proj_single\" | \"proj_multi\" | \"proj_spiral\" | \"nova_aoe\" |",
        "\t\"target_aoe\" | \"chain_lightning\" | \"buff_aura\" | \"summon_burst\"",
        "",
        "export type SynergyDef = { id: string, pct: number }",
        "export type SkillBonus = {",
        "\tatkPct: number?, spellPct: number?, hpFlat: number?, mpFlat: number?,",
        "\tdefPct: number?, critPct: number?, blockPct: number?, arPct: number?,",
        "\tallRes: number?, fireRes: number?, coldRes: number?, lightRes: number?, poisonRes: number?,",
        "}",
        "export type SkillDef = {",
        "\tid: string, numId: number, classId: string, treeIdx: number,",
        "\tatlasKey: string, atlasCol: number, atlasRow: number,",
        "\tnameEn: string, nameKo: string, reqLevel: number, maxRank: number,",
        "\tkind: SkillKind, element: SkillElement, behavior: SkillBehavior,",
        "\tprojKey: string, vfxKey: string, castDelay: number,",
        "\tmpZero: boolean, mpPerRank: number, mpBase: number,",
        "\tprereqs: { string }, synergies: { SynergyDef }, bonus: SkillBonus,",
        "}",
        "export type TreeDef = { id: string, nameEn: string, nameKo: string, accent: Color3, skillIds: { string } }",
        "export type PresetDef = { id: string, nameEn: string, nameKo: string, tagEn: string, tagKo: string, skillBar: { string }, plan: { { id: string, rank: number } } }",
        "export type ClassDef = {",
        "\tid: string, nameEn: string, nameKo: string, titleEn: string, titleKo: string,",
        "\taccent: Color3, spriteKey: string, atlasKey: string, starterSkillId: string,",
        "\tbaseStr: number, baseDex: number, baseVit: number, baseEne: number,",
        "\tbaseHp: number, baseMp: number, hpPerVit: number, mpPerEne: number,",
        "\thpPerLevel: number, mpPerLevel: number, walkSpeed: number, classBlockBonus: number,",
        "\ttrees: { TreeDef }, presets: { PresetDef },",
        "}",
        "",
        "local SkillsData = {}",
        "",
        "SkillsData.CLASS_ORDER = { " + ", ".join(f'"{c}"' for c in CLASS_ORDER) + " }",
        "",
        "SkillsData.CLASSES = {} :: { [string]: ClassDef }",
        "SkillsData.SKILLS = {} :: { [string]: SkillDef }",
        "SkillsData.BY_INDEX = {} :: { [number]: SkillDef }",
        "",
    ]

    # Emit CLASSES table
    for cid in CLASS_ORDER:
        c = classes_by_id[cid]
        r, g, b = hex_to_rgb(c["accent"])
        bs = c["baseStats"]
        lines.append(f'SkillsData.CLASSES["{cid}"] = {{')
        lines.append(
            f'\tid = "{cid}", nameEn = "{esc(c["nameEn"])}", nameKo = "{esc(c["nameKo"])}", '
            f'titleEn = "{esc(c["titleEn"])}", titleKo = "{esc(c["titleKo"])}",'
        )
        lines.append(
            f'\taccent = Color3.fromRGB({r}, {g}, {b}), spriteKey = "{cid}", atlasKey = "atlas_sk_{cid}", '
            f'starterSkillId = "{STARTER_SKILL[cid]}",'
        )
        lines.append(
            f'\tbaseStr = {bs["str"]}, baseDex = {bs["dex"]}, baseVit = {bs["vit"]}, baseEne = {bs["ene"]},'
        )
        lines.append(
            f'\tbaseHp = {c["baseHp"]}, baseMp = {c["baseMp"]}, hpPerVit = {c["hpPerVit"]}, mpPerEne = {c["mpPerEne"]}, '
            f'hpPerLevel = {c["hpPerLevel"]}, mpPerLevel = {c["mpPerLevel"]}, '
            f'walkSpeed = {CLASS_WALK_SPEED[cid]}, classBlockBonus = {CLASS_BLOCK_BONUS[cid]},'
        )
        lines.append("\ttrees = {")
        for t in c["trees"]:
            tr, tg, tb = hex_to_rgb(t["accent"])
            sids = ", ".join(f'"{s["id"]}"' for s in t["skills"])
            lines.append(
                f'\t\t{{ id = "{t["id"]}", nameEn = "{esc(t["nameEn"])}", nameKo = "{esc(t["nameKo"])}", '
                f'accent = Color3.fromRGB({tr}, {tg}, {tb}), skillIds = {{ {sids} }} }},'
            )
        lines.append("\t},")
        lines.append("\tpresets = {")
        for pr in presets_by_cls.get(cid, [])[:4]:
            bar = ", ".join(f'"{s}"' for s in pr["skillBar"])
            plan = ", ".join(f'{{ id = "{p["skillId"]}", rank = {p["targetRank"]} }}' for p in pr["plan"])
            lines.append(
                f'\t\t{{ id = "{pr["id"]}", nameEn = "{esc(pr["nameEn"])}", nameKo = "{esc(pr["nameKo"])}", '
                f'tagEn = "{esc(pr["tagEn"])}", tagKo = "{esc(pr["tagKo"])}", '
                f'skillBar = {{ {bar} }}, plan = {{ {plan} }} }},'
            )
        lines.append("\t},")
        lines.append("}")
        lines.append("")

    # Emit ALL 240 SKILLS in compact form and hydrate defaults at load time
    lines.append("local RAW_SKILLS: { any } = {")
    skill_count = 0
    for cid in CLASS_ORDER:
        c = classes_by_id[cid]
        idx = 0
        for tree_idx, t in enumerate(c["trees"], start=1):
            for sk in t["skills"]:
                sid = sk["id"]
                kind = infer_kind(sk)
                elem = infer_element(sk)
                behavior, proj_key, vfx_key = infer_behavior_and_fx(sk, kind, elem)
                col = idx % 6
                row = idx // 6
                idx += 1
                skill_count += 1

                req_lv = int(sk["reqLevel"])
                cast_delay = float(CAST_DELAYS.get(sid, 0.0))
                mp_zero = (kind in ("passive", "aura")) or (sid in ("pal_smite", "bar_bash"))
                mp_base = 0 if mp_zero else max(2, round(2 + (req_lv / 30.0) * 14.0))
                mp_per = 0.0 if mp_zero else (0.9 if sk["icon"] in ("fire", "cold", "lightning", "chaos", "eldritch") else 0.45)

                extras: list[str] = []
                if proj_key:
                    extras.append(f'pk="{proj_key}"')
                if vfx_key and vfx_key != "vfx_hit_slash_crit":
                    extras.append(f'vk="{vfx_key}"')
                if cast_delay > 0:
                    extras.append(f"cd={cast_delay}")
                if mp_zero:
                    extras.append("mz=true")
                else:
                    extras.append(f"mb={mp_base}")
                    if mp_per != 0.45:
                        extras.append(f"mp={mp_per}")
                prereqs = sk.get("prereqs", [])
                if prereqs:
                    extras.append("pr={" + ",".join(f'"{p}"' for p in prereqs) + "}")
                syns = sk.get("synergies", [])
                if syns:
                    extras.append("sy={" + ",".join(f'{{"{sy["skillId"]}",{sy["pctPerRank"]}}}' for sy in syns) + "}")
                b_parts = [f"{k}={v}" for k, v in sk.get("bonusPerRank", {}).items()]
                if b_parts:
                    extras.append("bn={" + ",".join(b_parts) + "}")
                ext_str = ("," + ",".join(extras)) if extras else ""

                lines.append(
                    f'\t{{"{sid}","{cid}",{tree_idx},{col},{row},"{esc(sk["nameEn"])}","{esc(sk["nameKo"])}",{req_lv},"{kind}","{elem}","{behavior}"{ext_str}}},'
                )
    lines.extend([
        "}",
        "for idx, r in RAW_SKILLS do",
        "\tlocal syns: { SynergyDef } = {}",
        "\tif r.sy then for _, s in r.sy do table.insert(syns, { id = s[1], pct = s[2] }) end end",
        "\tlocal def: SkillDef = {",
        '\t\tid = r[1], numId = idx, classId = r[2], treeIdx = r[3], atlasKey = "atlas_sk_" .. r[2], atlasCol = r[4], atlasRow = r[5],',
        "\t\tnameEn = r[6], nameKo = r[7], reqLevel = r[8], maxRank = 20,",
        "\t\tkind = r[9], element = r[10], behavior = r[11],",
        '\t\tprojKey = r.pk or "", vfxKey = r.vk or "vfx_hit_slash_crit", castDelay = r.cd or 0,',
        "\t\tmpZero = r.mz == true, mpBase = r.mb or 0, mpPerRank = r.mp or (if r.mz then 0 else 0.45),",
        "\t\tprereqs = r.pr or {}, synergies = syns, bonus = r.bn or {},",
        "\t}",
        "\tSkillsData.SKILLS[r[1]] = def",
        "\tSkillsData.BY_INDEX[idx] = def",
        "end",
    ])

    lines.extend([
        "",
        "function SkillsData.isEquippable(sk: SkillDef): boolean",
        '\treturn sk.kind ~= "passive"',
        "end",
        "",
        "function SkillsData.getMpCost(sk: SkillDef, rank: number): number",
        "\tif sk.mpZero then return 0 end",
        '\tif sk.id == "bar_double_swing" then return math.max(0, 2 - math.floor((math.max(1, rank) - 1) / 4)) end',
        '\tif sk.id == "bar_frenzy" then return 3 end',
        '\tif sk.id == "bar_concentrate" or sk.id == "bar_stun" then return 2 end',
        "\tlocal r = math.max(1, rank)",
        "\treturn math.max(2, math.floor(sk.mpBase + (r - 1) * sk.mpPerRank + 0.5))",
        "end",
        "",
        "function SkillsData.getCooldown(sk: SkillDef, rank: number, fcrMult: number, iasMult: number): number",
        "\tlocal r = math.max(1, rank)",
        '\tif sk.id == "sor_teleport" then return math.max(0.55, 1.35 - math.min(0.7, r * 0.04)) * fcrMult end',
        '\tif sk.id == "war_blade_warp" then return math.max(0.70, 1.50 - math.min(0.65, r * 0.04)) * fcrMult end',
        '\tif sk.id == "pal_charge" then return math.max(0.75, 1.60 - math.min(0.65, r * 0.04)) end',
        '\tif sk.id == "asn_dragon_flight" then return math.max(0.85, 1.80 - math.min(0.75, r * 0.045)) end',
        '\tif sk.id == "bar_leap_attack" or sk.id == "bar_leap" then return math.max(0.90, 1.85 - math.min(0.70, r * 0.04)) end',
        "\tif sk.castDelay > 0 then",
        "\t\treturn math.max(0.45, sk.castDelay * (0.65 + 0.35 * fcrMult))",
        "\tend",
        '\tif sk.behavior == "whirlwind" then return 2.4 * iasMult end',
        '\tif sk.behavior == "buff_aura" then return 4.0 end',
        '\tif sk.behavior == "summon_burst" then return 3.2 * fcrMult end',
        '\tif sk.behavior == "nova_aoe" or sk.behavior == "chain_lightning" then return math.max(0.45, 1.35 * fcrMult) end',
        '\tif sk.behavior == "melee_cleave" then return math.max(0.28, 0.44 * iasMult) end',
        "\treturn math.max(0.32, 0.55 * fcrMult)",
        "end",
        "",
        "function SkillsData.getSynergyMult(skillId: string, hardRanks: { [string]: number }): number",
        "\tlocal sk = SkillsData.SKILLS[skillId]",
        "\tif not sk then return 1.0 end",
        "\tlocal totalPct = 0",
        "\tfor _, syn in sk.synergies do",
        "\t\tlocal hr = math.min(20, math.max(0, hardRanks[syn.id] or 0))",
        "\t\ttotalPct += hr * syn.pct",
        "\tend",
        "\treturn math.min(3.5, 1 + totalPct / 100)",
        "end",
        "",
        "function SkillsData.canInvest(skillId: string, level: number, hardRanks: { [string]: number }): boolean",
        "\tlocal sk = SkillsData.SKILLS[skillId]",
        "\tif not sk then return false end",
        "\tif level < sk.reqLevel then return false end",
        "\tif (hardRanks[skillId] or 0) >= sk.maxRank then return false end",
        "\tfor _, req in sk.prereqs do",
        "\t\tif (hardRanks[req] or 0) < 1 then return false end",
        "\tend",
        "\treturn true",
        "end",
        "",
        "return SkillsData",
        "",
    ])

    OUT_LUAU.write_text("\n".join(lines))
    print(f"Generated {OUT_LUAU.relative_to(REPO_ROOT)} ({skill_count} skills, {len(OUT_LUAU.read_text())} bytes)")


if __name__ == "__main__":
    main()
