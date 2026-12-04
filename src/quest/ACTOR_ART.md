# Quest actor art

From the repository root, run `python3 scripts/quest_actor_art.py` (Pillow required) to regenerate the 57 actor and weapon PNGs in `public/quest-assets/snshero/sprites/`. Use `python3 scripts/quest_actor_art.py --check` to compare the shipped pixels and validate the loader keys, dimensions, row indexes, animation lengths, and offsets against the checked-in bundle. The full asset generator calls the same renderer.

## Visual references

The sheets are original pixel drawings, not resized portraits. The paths below are relative to `public/hs-assets/`. The anime character-sheet directory was not available in this checkout, so the drawings reference repo art instead. `storyCampaign.ts` supplied the character-to-actor associations and `gameData.ts` supplied roles for generic actors.

| Actors | Repo reference and cues carried over |
| --- | --- |
| Kadan (seven armor tiers and `coder`/Instructor Kadan) | `characters/cutouts/041_Kadan.webp`: spiky brown hair, trailing red scarf, and slate tunic. Upgrades keep the silhouette. |
| Celia, Ignis, Grimli | `characters/cutouts/{062_Celia,011_Ignis,074_Grimli}.webp`: teal hair and staff, orange hair and flame blade, orange beard and broad smith's hammer. `ogre` also draws on Grimli for his sparring encounter. |
| Elwin, Balian, Kaze, Malfuon | `characters/cutouts/{042_Elwin,043_Balian,044_Kaze,066_Malfuon}.webp`: blue hood and cream dress, silver armor and shield, indigo ponytail, olive hood and staff. |
| Gawain, Hercul | `upper-hd/045_Gawain.webp` and `upper-hd/049_Hercul.webp`: pale blindfold and dark sleeveless clothes, earth-toned pilgrim layers and gold accents. |
| Stage-specific Ysela and Hercul | `characters/cutouts/034_Ysela.webp` (Kadan's Journey) supplied Ysela's silver hair and cream robe. `characters/cutouts/049_Hercul.webp` supplied the sparring boss's layered armor, dark beard, and gold gauntlets. |
| Scarecrow Bot, Artus, Abyss Avatar Lucian | `bosses/cutouts/scarecrow_robot.webp`, `characters/cutouts/060_Death_Knight_Artus.webp`, and `bosses/cutouts/boss_abyss_lucian.webp`: straw brim and cyan chest lamp, dark horned plate, curled violet horns and spiked shoulders. |
| Shared boss archetypes | `bosses/cutouts/boss_{bolton,zephyr,krakenlord,morgana}.webp`: crimson/gold plate, pale hair and green layers, blue-and-brass cannon, and pale branching crown, respectively. Arcane and swamp constructs draw on the segmented silhouette of `upper-hd/040_Colossus.webp`, with distinct cores and surfaces. |

## Compatibility and gaps

- All 1,490 active cells follow the shipped frame sizes, offsets, row order, and lengths. Left still mirrors the right-facing row. Kadan's separate weapon sheets and armor use the same hand anchor per cell. NPCs retain their four existing rows.
- Ysela (episodes 11 and 14) and Hercul's episode 40 spar use visual-only stage overrides. Other encounters still share their existing archetype sheets; portraits, dialogue, and combat data are unchanged.
- Generic beasts and background NPCs without a matched portrait have original role-based designs. Alternate story sheets, item icons, portraits, and VFX are unchanged.
