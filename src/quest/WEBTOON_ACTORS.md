# Quest Webtoon Actors

`public/quest-assets/webtoon/actors/{id}.webp` contains one still for each of the 50 actor keys in `src/quest/assets.ts`'s `CORE_SPRITES`, excluding the seven weapon layers. The `SOURCE` map in `scripts/quest_webtoon_actors.py` records the exact checked-in file used for every ID. Official sources are `public/hs-assets/{characters,bosses}/cutouts/`; none of the legacy pixel sheets are inputs.

## Renderer Contract

- Load `/quest-assets/webtoon/actors/${id}.webp` by the existing actor ID. These are single RGBA images, not sheets or directional poses. Use smooth canvas scaling and preserve the aspect ratio. The longest edge is at most 320 px with a 2 px transparent border; image size is not gameplay size.
- Start with a bottom-center draw pivot (`width / 2`, `height - 2` in source pixels); tune per actor for off-center feet or raised/floating effects. `scarecrow`, `crimsonraider`, and `abyssal_lucian` are official waist-up cutouts; their lower edge is the crop, not feet.
- Kadan's sword and shield are part of the official image. Do not draw a second weapon layer over it. No WebP was added for `sword1`, `sword2`, `axe`, `morningstar`, `bluesword`, `redsword`, or `goldensword`; their existing assets and IDs are unchanged.

## Campaign Portrait Overrides

`/quest-assets/webtoon/actor-portraits.json` is a flat JSON object from the exact, case-sensitive `npcPortrait` or `bossPortrait` URL to an actor ID. For example, `/hs-assets/upper-hd/061_Lucian.webp` maps to `portrait_lucian`. Resolve the value through the same `/quest-assets/webtoon/actors/{id}.webp` path. Use it only for the named campaign actor, not for other enemies with the same base sprite, and keep the base actor when there is no mapping or the image fails to load. The mapped ID changes art only, not the size category, hitbox, or stage data.

The 32 entries reuse 20 base actors and add 12 `portrait_*` stills. For `upper-hd` URLs, the URL is the lookup key only: the generator uses the official same-name transparent actor cutout rather than the upper-body dialogue image. Inputs without usable alpha are rejected, not automatically matted. Karg, Zephyr, Malakai, Balthazar, and Morgana are waist-up in the available official boss cutouts.

- **Episode 22:** Commander Volkan references `boss_krakenlord.webp`. The URL is deliberately omitted so Kraken Lord art does not replace Volkan.
- **Episodes 11 and 14:** `107_Ysela.webp` is byte-identical to `107_Alexsta.webp`. The exact campaign URL maps to the existing `ysela` actor made from `034_Ysela.webp` instead.
- **Shared forms:** Leonar, Aeolus, Hercul, and Balthazar reuse one likeness across NPC and boss appearances. Malfuon's Astral Projection uses Malfuon's likeness. Obsidian Colossus and Adamantium Guardian share the official Colossus cutout. Gandar uses his official archer likeness, not a separate necromancer or warlock costume. Other titles such as Phantom Knight Artus likewise do not imply a new costume.

## Source Choices

| Actor IDs | Source and fidelity |
| --- | --- |
| `clotharmor`, `coder` | Kadan's official cutout (base armor and Instructor Kadan); `coder` also represents other tacticians in the campaign. |
| `leatherarmor`, `mailarmor`, `platearmor`, `redarmor`, `goldenarmor`, `firefox` | Color variants of the official Kadan pose, applied to the outfit only. They are not separate canonical armor models; the pose, face, sash, scarf, sword and shield are retained. |
| `companion_celia`, `companion_ignis`, `companion_grimli`, `ysela`, `hercul_spar` | Direct cutouts for Celia, Ignis, Grimli, Ysela, and Hercul. |
| `scarecrow`, `deathknight`, `abyssal_lucian` | Direct cutouts of Scarecrow Bot, Artus and Abyss Avatar Lucian. |
| `crab`, `frostwolf`, `snake` | Official species matches: Coral Reef Giant Crab, Snowpack Alpha Whitewolf, and Jadevenom Emperor Cobra. |
| `goblin`, `skeleton`, `skeleton2`, `ogre`, `wizard`, `spectre` | Official archetype substitutes: greenskin admiral for scout goblin, skull-faced Shadow Ghoul for Fallen Guard, Skull for Bone Knight, Stitched Colossus for brute/ogre, Dark Cultist for warlock, and Pale Manawraith for wraith. |
| `boss`, `crimsonraider`, `managolem`, `mistassassin`, `corsair`, `palaceguard`, `swampcolossus` | Official stand-ins for shared encounter keys: Colossus, Captain Bolton, Azurecrystal Arcane Golem, Medusa Gorgo, Pirate Boss Aqualord, Ironwall Shieldbearer, and Blackmarsh Bog Behemoth. A shared key does not resolve every episode boss identity. |
| `guard`, `king`, `villagegirl`, `villager`, `priest`, `sorcerer`, `agent`, `beachnpc`, `forestnpc`, `desertnpc` | Official story identities chosen for shared NPC keys: Balian, Aeolus, Elwin, Gilgamesh, Hercul, Malfuon, Kaze, Sylphid, Gawain, and Kaze respectively. Individual episode dialogue/portraits may identify a different character for the same key. |
| `scientist`, `rick`, `octocat`, `lavanpc` | Official role-based substitutes: Twinflask Alchemist, Flamelute Wandering Bard, Starveil Secretkeeper, and Hephas. |
| `rat`, `bat`, `eye`, `nyan` | Original hand-authored vector art for Snow Rat, Cavern Bat, Abyss Eye, and Spirit Cat. No matching official cutout was found. SVG sources are in `scripts/quest_actor_originals/`; no image generation model was used. |

## Regeneration and QA

Run from the repo root with Pillow (tested with 11.3.0) built with WebP support and CairoSVG (2.9.0, requires Cairo):

```sh
python3 scripts/quest_webtoon_actors.py
python3 scripts/quest_webtoon_actors.py --check --montage /tmp/quest-webtoon-actors.png
```

The generator verifies roster coverage, audited campaign name/URL references, real source alpha, trimmed output bounds, and transparent, translucent and opaque output pixels. `--check` compares the shipped WebPs and manifest against the current generator and sources; byte-for-byte image comparison depends on the rasterizer and WebP encoder versions. The montage composites the results over alternating dark and light backgrounds for visual checks of silhouettes, matte edges and baked backgrounds.
