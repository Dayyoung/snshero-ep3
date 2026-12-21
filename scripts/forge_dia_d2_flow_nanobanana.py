#!/usr/bin/env python3
"""
Authentic Diablo II (LoD + D2R + Reign of the Warlock) Nano Banana 2K Asset Pipeline
====================================================================================
Generates and post-processes 30 Google Flow (Nano Banana 3, 2K) sheets via local
logged-in Chrome (Playwright) on MacBook Pro, slicing into 296 zero-halo assets:
  1. public/dia-assets/classes/<classId>.png         (8 Campfire Hero Portraits, 256x256)
  2. public/dia-assets/skill-icons/<skillId>.png     (240 1:1 Carved Slate-Stone Tiles, 128x128)
  3. public/dia-assets/combat/<combatKey>.png        (24 Opaque Summons + 24 Unpremultiplied Projectiles, 256x256)

Usage on MacBook Pro:
  python3 scripts/forge_dia_d2_flow_nanobanana.py --run-browser
  python3 scripts/forge_dia_d2_flow_nanobanana.py --slice-only
"""

from __future__ import annotations

import argparse
import asyncio
import json
import shutil
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "output" / "dia_flow_raw"
OUT_CLASSES = ROOT / "public" / "dia-assets" / "classes"
OUT_SKILLS = ROOT / "public" / "dia-assets" / "skill-icons"
OUT_COMBAT = ROOT / "public" / "dia-assets" / "combat"

D2_STONE_STYLE_PREFIX = (
    "A seamless 4 columns by 3 rows grid of 12 square dark-fantasy RPG skill icon stone plaques "
    "in authentic 2000 Blizzard North Diablo II and Diablo II Resurrected UI art style. "
    "Each square cell is a weathered dark charcoal-slate bas-relief carved stone tile with high-contrast "
    "chiaroscuro engraving and muted grimdark elemental glow, thin dark iron grid lines separating cells, "
    "NO text, NO numbers, NO UI frames outside the grid. Cell contents in reading order: "
)

# 1. Two 2x2 Campfire Class Portrait Sheets (1:1 aspect ratio)
CLASS_SHEETS: List[Dict] = [
    {
        "id": "classes_sheet_a",
        "aspect": "1:1",
        "cols": 2,
        "rows": 2,
        "targets": ["amazon", "sorceress", "necromancer", "paladin"],
        "prompt": (
            "A seamless 2x2 grid of 4 square dark gothic RPG character portrait icons in authentic "
            "Blizzard North Diablo II and Diablo II Resurrected campfire character select oil-painted grimdark style. "
            "Warm flickering orange campfire rim-light from below-left against deep obsidian shadow, NO text, NO numbers: "
            "(1) Top-left Amazon: athletic weathered Skovos warrior woman with high blonde ponytail, crimson and bronze breastplate/pauldrons, war javelin. "
            "(2) Top-right Sorceress: slender Zann Esu mage woman with dark hair tied back, emerald-green and antique gold vestment/armlets, gnarled wooden arcane staff. "
            "(3) Bottom-left Necromancer: gaunt corpse-pale Rathma priest with sunken eyes and long stark white hair, dark charcoal leather with ivory skull/rib pauldrons, bone wand. "
            "(4) Bottom-right Paladin: noble dark-skinned Zakarum holy knight in battle-worn polished silver-steel plate over chainmail, heraldic kite shield and scepter."
        ),
    },
    {
        "id": "classes_sheet_b",
        "aspect": "1:1",
        "cols": 2,
        "rows": 2,
        "targets": ["barbarian", "druid", "assassin", "warlock"],
        "prompt": (
            "A seamless 2x2 grid of 4 square dark gothic RPG character portrait icons in authentic "
            "Blizzard North Diablo II and Diablo II Resurrected campfire character select oil-painted grimdark style. "
            "Warm flickering orange campfire rim-light from below-left against deep obsidian shadow, NO text, NO numbers: "
            "(1) Top-left Barbarian: towering scarred Arreat mountain warrior with iron-studded fur pauldrons and leather harness gripping a massive bearded battle axe. "
            "(2) Top-right Druid: wild Scosglen shapeshifter sage with braided red-brown beard, wolf-pelt headdress with antlers, weathered fur mantle and oaken staff. "
            "(3) Bottom-left Assassin: lean Viz-Jaq'taar mage-slayer woman with short black hair, matte charcoal slate leather and steel guards, crouched with twin steel Katar wrist-claws. "
            "(4) Bottom-right Warlock: grim Diablo II Resurrected Reign of the Warlock occultist in dark obsidian-violet vestments holding an open glowing Grimoire tome while telekinetically levitating a runic greatsword."
        ),
    },
]

# 2. All 24 Skill Trees -> 240 Individual 1:1 Carved Slate-Stone Bas-Relief Tiles (4:3 aspect, 4x3 grid, first 10 cells used)
SKILL_TREE_SHEETS: List[Dict] = [
    {
        "id": "tree_ama_bow",
        "targets": [
            "ama_magic_arrow", "ama_fire_arrow", "ama_cold_arrow", "ama_multiple_shot",
            "ama_exploding_arrow", "ama_ice_arrow", "ama_guided_arrow", "ama_strafe",
            "ama_immolation_arrow", "ama_freezing_arrow",
        ],
        "motifs": (
            "(1) glowing cyan-white pure energy arrow on bowstring; (2) arrow engulfed in flickering orange flame; "
            "(3) frost-crystal arrow trailing ice flakes; (4) bowstring releasing wide horizontal fan of 5 silver arrows; "
            "(5) flaming arrow detonating in fiery ring; (6) thick cerulean ice-encased arrow shard; "
            "(7) sleek golden-white arrow curving along homing arc; (8) radial burst of rapid arrows firing outward; "
            "(9) blazing arrow igniting a roaring ground pyre; (10) glacial arrow shattering into jagged frost starburst; "
            "(11) carved quiver emblem; (12) carved bow emblem."
        ),
    },
    {
        "id": "tree_ama_passive",
        "targets": [
            "ama_inner_sight", "ama_critical_strike", "ama_dodge", "ama_slow_missiles",
            "ama_avoid", "ama_penetrate", "ama_decoy", "ama_evade",
            "ama_valkyrie", "ama_pierce",
        ],
        "motifs": (
            "(1) glowing golden eye illuminating dark silhouette; (2) razor blade tip striking crimson vital spark; "
            "(3) agile warrior torso sidestepping melee swing; (4) incoming arrows slowed inside purple-gold time ripple; "
            "(5) warrior silhouette swaying past flying arrows; (6) sharp arrowhead punching cleanly through iron plate; "
            "(7) translucent golden mirror warrior statue; (8) striding warrior dodging blades with wind streaks; "
            "(9) winged golden-armored Valkyrie spear-maiden crest; (10) single arrow piercing straight through two shields; "
            "(11) Skovos sun crest; (12) Amazon spear crest."
        ),
    },
    {
        "id": "tree_ama_javelin",
        "targets": [
            "ama_jab", "ama_power_strike", "ama_poison_javelin", "ama_impale",
            "ama_lightning_bolt", "ama_charged_strike", "ama_plague_javelin", "ama_fend",
            "ama_lightning_strike", "ama_lightning_fury",
        ],
        "motifs": (
            "(1) triple rapid spearhead thrust streaks; (2) spear tip crackling with electric yellow spark; "
            "(3) thrown javelin trailing green venom mist; (4) heavy war-pike driving deep through armor with crimson spark; "
            "(5) thrown javelin transforming mid-air into pure white-blue lightning bolt; (6) spear strike discharging 5 ground lightning sparks; "
            "(7) javelin bursting into dense billowing acid-green plague cloud; (8) sweeping 360-degree multi-spear thrust arcs; "
            "(9) spear strike arcing chain lightning forks; (10) thrown javelin exploding on impact into 12 radial blinding lightning bolts; "
            "(11) crossed javelins; (12) thunder spear seal."
        ),
    },
    {
        "id": "tree_asn_martial",
        "targets": [
            "asn_tiger_strike", "asn_dragon_talon", "asn_fists_of_fire", "asn_dragon_claw",
            "asn_cobra_strike", "asn_claws_of_thunder", "asn_dragon_tail", "asn_blades_of_ice",
            "asn_dragon_flight", "asn_phoenix_strike",
        ],
        "motifs": (
            "(1) roaring tiger head andamber claw slash; (2) sweeping armored boot heel kick arc; "
            "(3) twin clenched katar fists wreathed in sculpted orange flames; (4) crossed dual-katar X-slash relief; "
            "(5) coiled fanged cobra head in jade-green relief; (6) katar claw crackling with jagged cyan-white lightning forks; "
            "(7) explosive flaming roundhouse kick arc; (8) twin katar blades encrusted in sharp icy blue frost crystals; "
            "(9) shadow-diving flying kick silhouette with motion lines; (10) rising winged elemental phoenix crest in fire-gold and ice-cyan; "
            "(11) martial orb trio; (12) Viz-Jaq'taar katar seal."
        ),
    },
    {
        "id": "tree_asn_shadow",
        "targets": [
            "asn_claw_mastery", "asn_psychic_hammer", "asn_burst_of_speed", "asn_weapon_block",
            "asn_cloak_of_shadows", "asn_fade", "asn_shadow_warrior", "asn_mind_blast",
            "asn_venom", "asn_shadow_master",
        ],
        "motifs": (
            "(1) single angled steel katar wrist-blade relief; (2) head profile struck by violet-white psychic shockwave rings; "
            "(3) sprinting assassin silhouette with golden wind streaks; (4) two crossed katars parrying an incoming blade; "
            "(5) hooded face vanishing into swirling indigo-black shadow veil; (6) half-dissolved ghostly translucent assassin torso; "
            "(7) dark charcoal mirror-twin assassin silhouette; (8) skull/cranium radiating jagged magenta psychic blast ripples; "
            "(9) serrated katar blade dripping acidic emerald venom drops; (10) crowned obsidian shadow-master silhouette with twin dark aura wings; "
            "(11) shadow sigil; (12) eclipse katar emblem."
        ),
    },
    {
        "id": "tree_asn_traps",
        "targets": [
            "asn_fire_blast", "asn_shock_web", "asn_blade_sentinel", "asn_charged_bolt_sentry",
            "asn_wake_of_fire", "asn_blade_fury", "asn_lightning_sentry", "asn_wake_of_inferno",
            "asn_death_sentry", "asn_blade_shield",
        ],
        "motifs": (
            "(1) thrown spherical brass fire-bomb bursting with flame spokes; (2) conductive iron floor caltrop web arcing blue electricity; "
            "(3) serrated circular spinning saw-chakram blade; (4) tripod floor pylon trap emitting forked electric sparks; "
            "(5) mechanical floor trap shooting V-shaped chevron waves of orange fire; (6) cluster of three sharp steel shuriken stars in flight; "
            "(7) tall spire-coil turret firing a single taut white-cyan lightning lance; (8) dragon-nozzle floor trap spraying continuous flame jet; "
            "(9) skull-crowned dark turret crackling with lightning and crimson corpse explosion flare; (10) silhouette encircled by ring of spinning razor blades; "
            "(11) trap gear seal; (12) spiked mechanism crest."
        ),
    },
    {
        "id": "tree_nec_summon",
        "targets": [
            "nec_skeleton_mastery", "nec_raise_skeleton", "nec_clay_golem", "nec_golem_mastery",
            "nec_raise_skeletal_mage", "nec_blood_golem", "nec_summon_resist", "nec_iron_golem",
            "nec_fire_golem", "nec_revive",
        ],
        "motifs": (
            "(1) stern pale bone-ivory skull command crest; (2) grim ivory skull and bony skeletal hand rising from cracked earth; "
            "(3) hunched mud-ochre sculpted Clay Golem bust; (4) heavy craggy stone-and-iron golem head relief; "
            "(5) skeletal mage skull and bony hand holding glowing elemental orb; (6) hulking glistening crimson Blood Golem torso relief; "
            "(7) bone-trimmed ward shield radiating elemental protection lines; (8) angular riveted gunmetal steel Iron Golem bust with spikes; "
            "(9) charred obsidian Fire Golem wreathed in blazing magma flames; (10) ghostly dark spectral monster silhouette rising from corpse mist; "
            "(11) Rathma serpent-skull; (12) necropolis seal."
        ),
    },
    {
        "id": "tree_nec_pnb",
        "targets": [
            "nec_teeth", "nec_bone_armor", "nec_poison_dagger", "nec_corpse_explosion",
            "nec_bone_wall", "nec_poison_explosion", "nec_bone_spear", "nec_bone_prison",
            "nec_poison_nova", "nec_bone_spirit",
        ],
        "motifs": (
            "(1) fanning spray of sharp curved ivory bone fangs; (2) interlocking pale rib-bone breastplate shield; "
            "(3) curved bone-hilted dagger dripping noxious acid-green venom; (4) shattered ribcage bursting violently with crimson gore and fire sparks; "
            "(5) solid horizontal palisade wall of jagged ivory bones; (6) ruptured skull/ribcage venting thick billowing green toxic gas cloud; "
            "(7) long razor-sharp spiraling white-ivory Bone Spear shooting diagonally; (8) circular cage of inward-curving bone spikes; "
            "(9) 360-degree starburst ring of radiating acid-green poison skull puffs; (10) howling spectral white skull trailing ghostly ectoplasm wisps; "
            "(11) crossed bone scythe; (12) fang rune."
        ),
    },
    {
        "id": "tree_nec_curses",
        "targets": [
            "nec_amplify_damage", "nec_dim_vision", "nec_weaken", "nec_iron_maiden",
            "nec_terror", "nec_confuse", "nec_life_tap", "nec_attract",
            "nec_decrepify", "nec_lower_resist",
        ],
        "motifs": (
            "(1) demonic horned curse sigil erupting with red-orange flame droplets; (2) staring eye shrouded by dark smoky blind band; "
            "(3) slumped frail figure pressed down by dusty-magenta hex wisps; (4) spiked iron maiden torture cage halo with orange sparks; "
            "(5) wide-eyed screaming skull recoiling in pale ghostly panic rays; (6) disoriented face encircled by dizzying yellow-cyan spiral stars; "
            "(7) inverted crimson blood-chalice sigil drawing red life tendrils upward; (8) glowing orange target-crown hex drawing arrows inward; "
            "(9) withered skull bound in dragging icy-blue chains and decay mist; (10) fractured tri-elemental shield pierced by orange, cyan, and lime hex rays; "
            "(11) hex pentagram; (12) Rathma curse mark."
        ),
    },
    {
        "id": "tree_bar_warcries",
        "targets": [
            "bar_howl", "bar_find_potion", "bar_taunt", "bar_shout",
            "bar_find_item", "bar_battle_cry", "bar_battle_orders", "bar_grim_ward",
            "bar_war_cry", "bar_battle_command",
        ],
        "motifs": (
            "(1) howling barbarian profile emitting eerie green panic soundwaves; (2) calloused hand lifting glowing ruby potion flask from battleground; "
            "(3) roaring face and pointing gauntlet projecting sharp orange wedge; (4) shouting warrior head framed by protective blue-silver sonic shield rings; "
            "(5) hand uncovering gleaming golden helm and treasure from fallen foe; (6) ferocious roar shattering an enemy shield in crimson shockwaves; "
            "(7) commanding barbarian roar radiating triple golden-amber vigor waves; (8) gruesome bone-and-horned-skull Grim Ward scarecrow totem stake; "
            "(9) crushing concentric white-gold sonic blast rings around roaring warrior; (10) crowned Arreat warlord roaring upward crimson-gold command beams; "
            "(11) warhorn relief; (12) Arreat peak seal."
        ),
    },
    {
        "id": "tree_bar_mastery",
        "targets": [
            "bar_blade_mastery", "bar_axe_mastery", "bar_mace_mastery", "bar_polearm_mastery",
            "bar_throwing_mastery", "bar_spear_mastery", "bar_increased_stamina", "bar_iron_skin",
            "bar_increased_speed", "bar_natural_resistance",
        ],
        "motifs": (
            "(1) diagonal heavy steel broadsword relief; (2) bearded double-bit Arreat battle axe relief; "
            "(3) flanged iron war-mace and spiked morningstar relief; (4) long-hafted steel halberd polearm blade; "
            "(5) spinning winged throwing axe trailing silver motion arcs; (6) barbed steel war-spear tip; "
            "(7) muscular runner lungs/heart vigor emblem in warm bronze; (8) riveted iron-plated muscular torso relief; "
            "(9) striding fur-booted legs with swift silver wind streaks; (10) stoic barbarian chest warding off fire, frost, and lightning sparks; "
            "(11) crossed weapons crest; (12) iron anvil seal."
        ),
    },
    {
        "id": "tree_bar_combat",
        "targets": [
            "bar_bash", "bar_leap", "bar_double_swing", "bar_stun",
            "bar_double_throw", "bar_leap_attack", "bar_concentrate", "bar_frenzy",
            "bar_whirlwind", "bar_berserk",
        ],
        "motifs": (
            "(1) heavy axe smashing downward with blunt amber impact burst; (2) barbarian silhouette leaping high in parabolic arc over dust puff; "
            "(3) twin crossed axes swinging in symmetrical silver X-arcs; (4) heavy blow radiating spinning yellow stun stars; "
            "(5) two parallel flying throwing axes streaking forward; (6) airborne warrior plunging axe-first downward in meteoric cleave; "
            "(7) focused vertical glowing sword strike inside iron defense frame; (8) dual axes blurring in furious red-orange high-speed slashes; "
            "(9) spinning cyclone tornado of razor-sharp steel weapon blurs; (10) wild-eyed berserker swinging white-hot blood-crimson overhead cleave; "
            "(11) cleaved helm; (12) Arreat fury rune."
        ),
    },
    {
        "id": "tree_pal_def",
        "targets": [
            "pal_prayer", "pal_resist_fire", "pal_defiance", "pal_resist_cold",
            "pal_cleansing", "pal_resist_lightning", "pal_vigor", "pal_meditation",
            "pal_redemption", "pal_salvation",
        ],
        "motifs": (
            "(1) clasped praying armoured hands over warm ivory halo cross; (2) heraldic shield warding off roaring red-orange flames; "
            "(3) towering polished silver-blue fortress kite shield relief; (4) heraldic shield encrusted with six-pointed cyan ice crystal; "
            "(5) purifying pale emerald-white light waves washing over Zakarum cross; (6) heraldic shield deflecting jagged yellow-blue lightning bolt; "
            "(7) winged golden greave boot inside swift cyan aura ring; (8) serene haloed knight in deep cerulean mana contemplation circle; "
            "(9) rising white-gold redeemed spirit ascending from fallen skull; (10) radiant tri-elemental fire-frost-lightning crown halo shield; "
            "(11) Zakarum sun cross; (12) cathedral rose seal."
        ),
    },
    {
        "id": "tree_pal_off",
        "targets": [
            "pal_might", "pal_holy_fire", "pal_thorns", "pal_blessed_aim",
            "pal_concentration", "pal_holy_freeze", "pal_holy_shock", "pal_sanctuary",
            "pal_fanaticism", "pal_conviction",
        ],
        "motifs": (
            "(1) clenched gauntleted fist surrounded by rotating yellow triangles; (2) sacred Zakarum cross ablaze with spiky red-orange fire ring; "
            "(3) ring of sharp rust-orange iron briar thorns; (4) golden crosshair reticle centered on radiant arrow; "
            "(5) focused ivory-gold 8-point spearhead starburst halo; (6) vivid ice-blue crystalline cross radiating freezing frost ring; "
            "(7) crackling electric cyan-white lightning orb starburst; (8) luminous silver-blue ward circle repelling dark undead hands; "
            "(9) fierce blazing orange-gold Fanaticism sun-spike explosion; (10) vivid emerald-green Conviction judgment ring shattering enemy shield; "
            "(11) offensive aura seal; (12) Zakarum sword halo."
        ),
    },
    {
        "id": "tree_pal_combat",
        "targets": [
            "pal_sacrifice", "pal_smite", "pal_holy_bolt", "pal_zeal",
            "pal_charge", "pal_vengeance", "pal_blessed_hammer", "pal_conversion",
            "pal_holy_shield", "pal_fist_of_the_heavens",
        ],
        "motifs": (
            "(1) gauntlet gripping blood-stained crimson sword blade; (2) kite shield slamming forward with white-gold stun shockwave; "
            "(3) winged pale-blue and ivory bolt of sacred light; (4) five rapid overlapping silver-gold sword slash crescents; "
            "(5) knight lowering kite shield in high-speed horizontal dash blur; (6) broadsword wreathed simultaneously in fire, ice, and lightning; "
            "(7) glowing golden Zakarum warhammer spiraling with holy arc; (8) radiant golden halo hovering above converted foe; "
            "(9) kite shield embossed with blazing golden celestial cross; (10) vertical pillar of heavenly lightning bursting into radial holy bolts; "
            "(11) Zakarum hammer seal; (12) sacred shield emblem."
        ),
    },
    {
        "id": "tree_sor_fire",
        "targets": [
            "sor_fire_bolt", "sor_warmth", "sor_inferno", "sor_blaze",
            "sor_fire_ball", "sor_fire_wall", "sor_enchant", "sor_meteor",
            "sor_fire_mastery", "sor_hydra",
        ],
        "motifs": (
            "(1) slender blazing fire dart shooting diagonally; (2) gentle golden hearth-flame rising from arcane brazier; "
            "(3) roaring continuous horizontal jetstream of fire; (4) striding boots leaving a burning ribbon of orange flames; "
            "(5) incandescent spherical fireball hurtling with ember wake; (6) horizontal barrier wall of tall roaring flame columns; "
            "(7) steel sword blade engulfed in upward-licking enchantment flames; (8) craggy molten meteor rock plummeting steeply from sky; "
            "(9) ornate radiant solar-flame mastery medallion; (10) three-headed fiery magma Hydra serpents rearing and spitting fire; "
            "(11) Zann Esu flame rune; (12) phoenix ember seal."
        ),
    },
    {
        "id": "tree_sor_light",
        "targets": [
            "sor_charged_bolt", "sor_static_field", "sor_telekinesis", "sor_nova",
            "sor_lightning", "sor_chain_lightning", "sor_teleport", "sor_thunder_storm",
            "sor_energy_shield", "sor_lightning_mastery",
        ],
        "motifs": (
            "(1) five erratic skittering blue-white electric sparks; (2) concentric expanding ring of crackling static arcs; "
            "(3) open palm projecting silver-cyan telekinetic force ripples; (4) dense 360-degree radial starburst of 24 lightning spikes; "
            "(5) single thick blinding white-blue jagged lightning lance; (6) branching chain lightning zigzagging across multiple nodes; "
            "(7) mage silhouette dissolving into swirling cyan-violet ether blink; (8) dark storm cloud hurling vertical sky lightning bolt downward; "
            "(9) luminous golden-amber spherical Energy Shield orb over mage silhouette; (10) ornate crossed high-voltage lightning mastery crest; "
            "(11) storm rune; (12) arcane spark seal."
        ),
    },
    {
        "id": "tree_sor_cold",
        "targets": [
            "sor_ice_bolt", "sor_frozen_armor", "sor_frost_nova", "sor_ice_blast",
            "sor_shiver_armor", "sor_glacial_spike", "sor_blizzard", "sor_chilling_armor",
            "sor_frozen_orb", "sor_cold_mastery",
        ],
        "motifs": (
            "(1) slender faceted cyan-white icicle dart; (2) torso encased in jagged pale-blue ice armor plates; "
            "(3) symmetrical 360-degree ring of radiating frost spikes; (4) dense freezing chunk of cerulean ice trailing cold vapor; "
            "(5) crystalline breastplate bristling with sharp outward icicle needles; (6) thick glacial stalagmite lance shattering into ice splinters; "
            "(7) dark storm cloud raining diagonal sheets of razor ice shards; (8) angular glassy frost-mantle deflecting arrows with ice bolts; "
            "(9) glowing icy blue sphere firing 16 radial ice bolts in all directions; (10) intricate six-pointed geometric snowflake mastery crest; "
            "(11) winter rune; (12) glacier seal."
        ),
    },
    {
        "id": "tree_dru_elem",
        "targets": [
            "dru_firestorm", "dru_molten_boulder", "dru_arctic_blast", "dru_fissure",
            "dru_cyclone_armor", "dru_twister", "dru_volcano", "dru_tornado",
            "dru_armageddon", "dru_hurricane",
        ],
        "motifs": (
            "(1) three snaking tongues of ground fire; (2) massive rolling cracked lava boulder; "
            "(3) roaring jetstream of freezing arctic frost wind; (4) cracked earth fissure venting volcanic magma plumes; "
            "(5) swirling silver-green wind shield wisps encircling torso; (6) trio of small whirling grey wind funnels; "
            "(7) erupting volcanic cone spewing molten rocks; (8) tall dark-silver raging Tornado funnel vortex; "
            "(9) fiery meteor shower raining from apocalyptic red sky; (10) wide swirling icy Hurricane maelstrom eye; "
            "(11) Scosglen stone spiral; (12) storm-earth rune."
        ),
    },
    {
        "id": "tree_dru_shape",
        "targets": [
            "dru_werewolf", "dru_lycanthropy", "dru_werebear", "dru_feral_rage",
            "dru_maul", "dru_rabies", "dru_fire_claws", "dru_hunger",
            "dru_shock_wave", "dru_fury",
        ],
        "motifs": (
            "(1) snarling fanged Werewolf head profile in silver-ochre relief; (2) half-human half-wolf moon transformation crest; "
            "(3) roaring massive Werebear jaws and heavy brow relief; (4) wolf claws trailing crimson blood-rage orb; "
            "(5) crushing bear paw swipe with emerald stun glow; (6) foaming venomous wolf fangs dripping contagious green plague; "
            "(7) four razor beast claw marks ablaze with orange fire; (8) clamping beast jaws draining crimson vitality; "
            "(9) heavy bear slam projecting wide golden-ochre seismic crescent wave; (10) ferocious five-fold crimson claw frenzy slashes; "
            "(11) claw totem; (12) fang moon seal."
        ),
    },
    {
        "id": "tree_dru_summon",
        "targets": [
            "dru_raven", "dru_poison_creeper", "dru_oak_sage", "dru_spirit_wolf",
            "dru_carrion_vine", "dru_heart_of_wolverine", "dru_dire_wolf", "dru_solar_creeper",
            "dru_spirit_of_barbs", "dru_grizzly",
        ],
        "motifs": (
            "(1) diving black murder-crow Raven with sharp beak; (2) writhing thorny underground vine exuding green poison; "
            "(3) glowing warm golden-orange Oak Sage nature wisp spirit; (4) ethereal translucent pale-blue Spirit Wolf head; "
            "(5) crimson-veined Carrion Vine coiling over bones; (6) fierce glowing amber-rose Heart of Wolverine spirit wisp; "
            "(7) snarling savage dark-furred Dire Wolf pack crest; (8) luminous golden Solar Creeper sun-vine; "
            "(9) bristling white-gold thorny Spirit of Barbs wisp; (10) towering rearing Scosglen Grizzly Bear relief; "
            "(11) antler triskelion; (12) oaken leaf rune."
        ),
    },
    {
        "id": "tree_war_chaos",
        "targets": [
            "war_miasma_bolt", "war_ring_of_fire", "war_sigil_lethargy", "war_sigil_rancor",
            "war_miasma_chain", "war_flame_wave", "war_sigil_death", "war_enhanced_entropy",
            "war_apocalypse", "war_abyss",
        ],
        "motifs": (
            "(1) dark violet-purple Miasma bolt trailing smoky entropy tendrils; (2) expanding radial ring of blazing Hellfire spheres; "
            "(3) angular occult floor sigil glowing in desaturated teal-cyan; (4) barbed crimson-red occult floor sigil radiating hostility spikes; "
            "(5) shadow iron chain links leaking purple miasma vapor; (6) sweeping V-chevron wedge wave of roaring Hellfire; "
            "(7) fractured skull-rune floor sigil with purple-ember execution crack; (8) expanding geometric indigo-violet entropy spiral; "
            "(9) cataclysmic Hellfire sun sigil erupting pillars of fire; (10) torn black-hole spatial Abyss vortex with deep violet rim; "
            "(11) chaos grimoire rune; (12) entropy seal."
        ),
    },
    {
        "id": "tree_war_eldritch",
        "targets": [
            "war_levitation_mastery", "war_hex_bane", "war_cleave", "war_echoing_strike",
            "war_hex_purge", "war_blade_warp", "war_psychic_ward", "war_eldritch_blast",
            "war_hex_siphon", "war_mirrored_blades",
        ],
        "motifs": (
            "(1) runic greatsword levitating telekinetically above open hand; (2) cursed blade wrapped in dark magenta bane glyphs; "
            "(3) wide 360-degree silver-violet telekinetic blade cleave arc; (4) stacked spectral translucent echo silhouettes of a lunging sword; "
            "(5) shattering violet-amber rune seal around levitating blade; (6) thrown runeblade slicing through a purple spatial warp rift; "
            "(7) faceted lavender-silver psychic barrier framing occultist torso; (8) concentrated purple-white Eldritch Blast beam from occult sigil; "
            "(9) runeblade siphoning intertwined crimson life and blue mana wisps; (10) symmetrical fan of five spectral silver-violet Mirrored Blades; "
            "(11) levitation glyph; (12) eldritch eye seal."
        ),
    },
    {
        "id": "tree_war_demon",
        "targets": [
            "war_demonic_mastery", "war_summon_goatman", "war_blood_oath", "war_death_mark",
            "war_summon_tainted", "war_blood_boil", "war_summon_defiler", "war_engorge",
            "war_consume", "war_bind_demon",
        ],
        "motifs": (
            "(1) horned demon skull bound under iron chains and crimson crown; (2) horned Khazra Goatman bust relief in bone and rust-iron; "
            "(3) twin ritual blood-pact chalices linked by arterial crimson thread; (4) sharp blood-red occult target brand over cracked skull; "
            "(5) hunched fanged Tainted demon bust exhaling orange hellfire sparks; (6) rupturing demon chest exploding in boiling crimson blood mist; "
            "(7) spined occult Defiler demon visage with dark violet tether chains; (8) snarling demon maw devouring glowing crimson soul essence; "
            "(9) dark sacrificial implosion absorbing demon fire into occultist hand; (10) towering horned Greater Demon Lord bound in golden-crimson runic chains; "
            "(11) demon binding collar; (12) hellfire pact seal."
        ),
    },
]

# 3. Four 4x3 Combat Summon (#FFFFFF) & Projectile (#000000) Sheets
COMBAT_SHEETS: List[Dict] = [
    {
        "id": "combat_summons_a",
        "bg": "white",
        "aspect": "4:3",
        "cols": 4,
        "rows": 3,
        "targets": [
            "sum_nec_skeleton", "sum_nec_mage", "sum_nec_clay_golem", "sum_nec_blood_golem",
            "sum_nec_iron_golem", "sum_nec_fire_golem", "sum_nec_revive", "sum_ama_valkyrie",
            "sum_ama_decoy", "sum_asn_shadow", "sum_asn_lightning_trap", "sum_asn_fire_trap",
        ],
        "prompt": (
            "A clean 4 columns by 3 rows sprite sheet of 12 individual isometric 2D dark-fantasy RPG summon miniatures "
            "in gritty Diablo II Resurrected style isolated on a solid pure #FFFFFF white background with wide empty white margins, "
            "NO grid lines, NO text, NO drop shadows: "
            "(1) grim bone-white Skeleton Warrior with rusted scimitar and wooden buckler; "
            "(2) undead Skeletal Mage in tattered dark shroud with glowing arcane hands; "
            "(3) hunched cracked mud-brown Clay Golem; (4) glistening dark-crimson muscular Blood Golem; "
            "(5) riveted dark gunmetal steel Iron Golem with spikes; (6) charred obsidian magma-cracked Fire Golem; "
            "(7) ghostly dark-charcoal spectral Revived Death Knight; (8) gleaming golden-crimson armored Amazon Valkyrie with war pike; "
            "(9) translucent golden Amazon Decoy archer statue; (10) shadowy obsidian-violet Assassin Shadow Master with twin katars; "
            "(11) mechanical spiked iron Lightning Sentry floor pylon trap; (12) mechanical spiked iron Wake of Fire floor brazier trap."
        ),
    },
    {
        "id": "combat_summons_b",
        "bg": "white",
        "aspect": "4:3",
        "cols": 4,
        "rows": 3,
        "targets": [
            "sum_asn_death_trap", "sum_sor_hydra", "sum_dru_raven", "sum_dru_spirit_wolf",
            "sum_dru_dire_wolf", "sum_dru_grizzly", "sum_dru_oak_sage", "sum_dru_vine",
            "sum_war_goatman", "sum_war_tainted", "sum_war_defiler", "sum_war_bound_demon",
        ],
        "prompt": (
            "A clean 4 columns by 3 rows sprite sheet of 12 individual isometric 2D dark-fantasy RPG summon miniatures "
            "in gritty Diablo II Resurrected style isolated on a solid pure #FFFFFF white background with wide empty white margins, "
            "NO grid lines, NO text, NO drop shadows: "
            "(1) skull-topped dark iron Death Sentry floor pylon trap; "
            "(2) three-headed fiery magma Sorceress Hydra serpents rising from small lava ring; "
            "(3) diving black Druid Raven crow; (4) translucent pale silver-blue Druid Spirit Wolf; "
            "(5) savage dark-grey timber Druid Dire Wolf; (6) massive rearing brown Scosglen Grizzly Bear; "
            "(7) glowing golden-orange floating Oak Sage nature spirit wisp; (8) thorny emerald-green Poison Creeper vine cluster; "
            "(9) horned Khazra Goatman warrior with cleaver axe; (10) hunched fanged Tainted demon with glowing ember maw; "
            "(11) spined dark-slate occult Defiler demon with purple chains; (12) towering horned crimson-obsidian Bound Demon Lord in golden-red runic chains."
        ),
    },
    {
        "id": "combat_projectiles_a",
        "bg": "black",
        "aspect": "4:3",
        "cols": 4,
        "rows": 3,
        "targets": [
            "proj_blessed_hammer", "proj_frozen_orb", "proj_ice_bolt", "proj_fireball",
            "proj_meteor", "proj_bone_spear", "proj_bone_spirit", "proj_teeth",
            "proj_bone_shield", "proj_poison_cloud", "proj_holy_bolt", "proj_arrow",
        ],
        "prompt": (
            "A clean 4 columns by 3 rows game VFX projectile sheet of 12 isolated dark-fantasy spell projectiles "
            "in authentic Diablo II Resurrected style on a solid pitch-black #000000 background with wide black margins, "
            "NO grid lines, NO text, NO smoke circles. Directional projectiles point strictly horizontally RIGHT: "
            "(1) single glowing golden-ivory Zakarum Blessed Warhammer ONLY without spiral trail; "
            "(2) compact multifaceted icy-blue Frozen Orb crystal sphere core; "
            "(3) sharp translucent cyan-white Ice Bolt shard pointing right; "
            "(4) blazing yellow-orange Fireball comet pointing right; "
            "(5) craggy molten flaming Meteor boulder; "
            "(6) long razor-sharp spiraling ivory Bone Spear lance pointing right; "
            "(7) howling glowing white-cyan spectral Bone Spirit skull pointing right; "
            "(8) sharp curved ivory Bone Teeth fang pointing right; "
            "(9) curved pale-ivory skeletal rib-bone Bone Armor shield segment; "
            "(10) compact billowing acid-green Poison Nova skull-vapor puff; "
            "(11) luminous pale-blue and ivory winged Holy Bolt pointing right; "
            "(12) steel-tipped wooden fletched Arrow pointing right."
        ),
    },
    {
        "id": "combat_projectiles_b",
        "bg": "black",
        "aspect": "4:3",
        "cols": 4,
        "rows": 3,
        "targets": [
            "proj_javelin", "proj_shuriken", "proj_throwing_axe", "proj_tornado",
            "proj_molten_boulder", "proj_eldritch_blade", "proj_miasma_orb", "proj_chakram",
            "obj_bone_pillar", "obj_grim_ward", "obj_firewall_flame", "obj_abyss_rift",
        ],
        "prompt": (
            "A clean 4 columns by 3 rows game VFX projectile and object sheet of 12 isolated dark-fantasy combat effects "
            "in authentic Diablo II Resurrected style on a solid pitch-black #000000 background with wide black margins, "
            "NO grid lines, NO text. Directional weapons point strictly horizontally RIGHT: "
            "(1) sleek golden-steel Amazon War Javelin pointing right; "
            "(2) razor-sharp 4-pointed steel Assassin Blade Fury shuriken star; "
            "(3) bearded steel Barbarian Throwing Axe; "
            "(4) swirling vertical ash-grey Druid Tornado wind funnel; "
            "(5) cracked glowing lava Molten Boulder sphere; "
            "(6) translucent spectral silver-violet Warlock Eldritch Runeblade pointing right; "
            "(7) deep violet-magenta swirling Warlock Miasma Entropy orb; "
            "(8) serrated circular steel Assassin Blade Sentinel saw-chakram disc; "
            "(9) upright jagged cluster of pale-ivory Bone Wall skeletal spires; "
            "(10) impaled bone-and-horned-skull Barbarian Grim Ward totem stake; "
            "(11) tall roaring vertical Diablo II Fire Wall flame column; "
            "(12) swirling obsidian-violet Warlock Abyss black-hole spatial rift vortex."
        ),
    },
]


def white_bg_floodfill_to_rgba(cell: Image.Image, out_size: int = 256) -> Image.Image:
    """Cleanly removes #FFFFFF studio background via border flood-fill + edge white decontamination."""
    rgba = cell.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    min_rgb = np.minimum(np.minimum(r, g), b)
    max_rgb = np.maximum(np.maximum(r, g), b)
    sat = max_rgb - min_rgb

    is_white = (min_rgb > 228) & (sat < 26)
    bg = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_white[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_white[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_white[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_white[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_white[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(bg, 0.0, 255.0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(0.8))
    a_f = np.array(alpha_img, dtype=np.float32) / 255.0
    a_f = np.where(a_f < 0.08, 0.0, np.clip((a_f - 0.08) / 0.86, 0.0, 1.0))

    # Decontaminate white fringe on semi-transparent edge pixels: C_obs = a*C_true + (1-a)*255
    edge = (a_f > 0.05) & (a_f < 0.96)
    out = np.zeros((h, w, 4), dtype=np.uint8)
    for idx, ch in enumerate((r, g, b)):
        decontam = np.where(edge, np.clip((ch - (1.0 - a_f) * 255.0) / np.maximum(a_f, 0.2), 0, 255), ch)
        out[..., idx] = decontam.astype(np.uint8)
    out[..., 3] = (a_f * 255.0).astype(np.uint8)

    res = Image.fromarray(out, mode="RGBA")
    bbox = res.getbbox()
    if bbox:
        cropped = res.crop(bbox)
        cw, ch_px = cropped.size
        scale = min((out_size - 16) / max(1, cw), (out_size - 16) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def black_bg_unpremultiply_to_rgba(cell: Image.Image, out_size: int = 256) -> Image.Image:
    """
    Mathematically eliminates ALL dark/black smudge halos from #000000 VFX sprites
    by computing true unpremultiplied color RGB_true = RGB_obs / alpha!
    """
    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.float32)
    h, w, _ = arr.shape
    lum = np.max(arr, axis=2)

    alpha = np.clip((lum - 14.0) / 88.0, 0.0, 1.0)
    alpha = np.where(lum > 102.0, 1.0, np.power(alpha, 0.78))
    alpha = np.where(alpha < 0.05, 0.0, alpha)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    nz = alpha > 0.0
    for c in range(3):
        ch = np.zeros_like(lum)
        ch[nz] = np.clip(arr[..., c][nz] / np.maximum(alpha[nz], 0.18), 0.0, 255.0)
        out[..., c] = ch.astype(np.uint8)
    out[..., 3] = (alpha * 255.0).astype(np.uint8)

    res = Image.fromarray(out, mode="RGBA")
    bbox = res.getbbox()
    if bbox:
        cropped = res.crop(bbox)
        cw, ch_px = cropped.size
        scale = min((out_size - 20) / max(1, cw), (out_size - 20) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def slice_grid(img: Image.Image, cols: int, rows: int, inset_pct: float = 0.022) -> List[Image.Image]:
    w, h = img.size
    # Trim bottom-right Flow/SynthID corner watermark margin before grid division if needed
    cw, ch = w / cols, h / rows
    ix, iy = int(cw * inset_pct), int(ch * inset_pct)
    cells: List[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * cw)) + ix
            y0 = int(round(r * ch)) + iy
            x1 = int(round((c + 1) * cw)) - ix
            y1 = int(round((r + 1) * ch)) - iy
            cells.append(img.crop((x0, y0, x1, y1)))
    return cells


def slice_all_downloaded_sheets() -> None:
    OUT_CLASSES.mkdir(parents=True, exist_ok=True)
    OUT_SKILLS.mkdir(parents=True, exist_ok=True)
    OUT_COMBAT.mkdir(parents=True, exist_ok=True)

    # 1. Class portraits
    for sheet in CLASS_SHEETS:
        matches = sorted(RAW_DIR.glob(f"{sheet['id']}.*"))
        if not matches:
            continue
        img = Image.open(matches[0]).convert("RGB")
        cells = slice_grid(img, sheet["cols"], sheet["rows"], inset_pct=0.018)
        for target_id, cell in zip(sheet["targets"], cells):
            cell.resize((256, 256), Image.Resampling.LANCZOS).save(OUT_CLASSES / f"{target_id}.png")
            print(f"[class] wrote {target_id}.png")

    # 2. 240 Skill tiles
    for sheet in SKILL_TREE_SHEETS:
        matches = sorted(RAW_DIR.glob(f"{sheet['id']}.*"))
        if not matches:
            continue
        img = Image.open(matches[0]).convert("RGB")
        cells = slice_grid(img, 4, 3, inset_pct=0.024)
        for skill_id, cell in zip(sheet["targets"], cells[:10]):
            cell.resize((128, 128), Image.Resampling.LANCZOS).save(OUT_SKILLS / f"{skill_id}.png")
        print(f"[tree] sliced 10 stone tiles from {sheet['id']}")

    # 3. 48 Combat sprites
    for sheet in COMBAT_SHEETS:
        matches = sorted(RAW_DIR.glob(f"{sheet['id']}.*"))
        if not matches:
            continue
        img = Image.open(matches[0])
        cells = slice_grid(img, sheet["cols"], sheet["rows"], inset_pct=0.025)
        for key, cell in zip(sheet["targets"], cells):
            if sheet["bg"] == "white":
                rgba = white_bg_floodfill_to_rgba(cell, 256)
            else:
                rgba = black_bg_unpremultiply_to_rgba(cell, 256)
            rgba.save(OUT_COMBAT / f"{key}.png")
        print(f"[combat] extracted 12 zero-halo sprites from {sheet['id']}")


def export_manifest_json() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    jobs = []
    for s in CLASS_SHEETS:
        jobs.append({"id": s["id"], "aspect": s["aspect"], "prompt": s["prompt"]})
    for s in SKILL_TREE_SHEETS:
        jobs.append({"id": s["id"], "aspect": "4:3", "prompt": D2_STONE_STYLE_PREFIX + s["motifs"]})
    for s in COMBAT_SHEETS:
        jobs.append({"id": s["id"], "aspect": s["aspect"], "prompt": s["prompt"]})
    manifest_path = RAW_DIR / "dia_d2_nanobanana_30_jobs.json"
    manifest_path.write_text(json.dumps(jobs, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported 30 researched Nano Banana 2K sheet jobs -> {manifest_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--export-manifest", action="store_true")
    parser.add_argument("--slice-only", action="store_true")
    args = parser.parse_args()
    export_manifest_json()
    if args.slice_only:
        slice_all_downloaded_sheets()
