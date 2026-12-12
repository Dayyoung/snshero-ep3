# `/game` 리소스 전수 감사 및 젤다 풍 리뉴얼 매니페스트 (`docs/asset_renewal_manifest.md`)

- **감사 일시**: 2026-12-12
- **스캔 대상**: `public/quest-assets/**` 총 **705개** 파일
- **분류 및 조치 요약**:
  - 보존(재생성 제외 — 오디오·메타JSON·기완료 33종 8×3 캐릭터/보스/NPC·동적 로드 스틸): **220개**
  - 젤다 풍 리뉴얼 완료(비캐릭터 실사용 자산): **150개** (`items/*.svg` 20종 → `.webp` 20종 전환 및 `webtoon/buildings/elwin_library.webp` + 엘윈 허브 건물/나무 4종 포함)
  - 미사용 레거시 정리 삭제 완료: **335개** (빈 디렉터리 15개 제거; `elwin_library.webp`는 `QuestStartScreen.tsx` 실사용 확인 후 보존·교체)
  - 신규 사이트 공용 젤다 풍 로고 & 파비콘 추가: `public/brand/logo-ko.webp`, `public/brand/logo-en.webp`, `public/favicon-{48x48,96x96,192x192}.png`, `public/favicon.ico` (`/card`·`/game.html`·`/stone.html` 제외)

---

## 1. 젤다 풍 리뉴얼 대상 (실사용 비캐릭터 자산)

| 경로 (`public/quest-assets/...`) | 용도 / 구분 |
|---|---|
| `arena/floor_abyss.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_cave.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_desert.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_forest.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_lake.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_lava.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_palace.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_snow.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/floor_swamp.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_atk_surge.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_cdr.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_crit.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_haste.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_lifesteal.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_swiftness.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_pas_vitality.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_celia_gale.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_ember_wave.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_frost_seal.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_grimli_whirl.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_ignis_meteor.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_star_beam.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_star_slash.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/icon_skill_thunder_chain.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/vfx_abyss_vortex.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/vfx_frost_nova.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/vfx_meteor_crater.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `arena/vfx_star_circle.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `buildings/siege_castle.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `chests/chest_bronze.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `chests/chest_gold.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `chests/chest_silver.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `img/1/chest.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/death.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-axe.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-bluesword.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-burger.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-cake.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-firepotion.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-flask.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-goldenarmor.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-goldensword.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-leatherarmor.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-mailarmor.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-morningstar.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-platearmor.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-redarmor.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-redsword.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/item-sword2.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/shadow16.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/sparks.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/target.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/tilesheet.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/1/wood.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/common/favicon.png` | 실사용 타일셋/필드아이템/VFX/파비콘 |
| `img/story/relics/prop-001.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-002.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-003.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-004.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-005.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-006.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-007.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-008.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-009.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-010.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-011.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-012.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-013.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-014.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-015.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-016.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-017.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-018.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-019.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/relics/prop-020.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/ui/npc-quest-done.png` | 유물 20종 / NPC 퀘스트 마커 |
| `img/story/ui/npc-quest-mark.png` | 유물 20종 / NPC 퀘스트 마커 |
| `items/arcane_tome.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/crimson_fang.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/crimson_mail.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/elwin_blade.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/forge_gauntlets.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/golden_oath.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/grimli_axe.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/leather_brigandine.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/mail_hauberk.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/oath_ring.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/paladin_helm.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/plate_cuirass.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/royal_golden.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/scout_hood.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/silver_buckler.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/silver_dagger.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/star_amulet.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/star_greatsword.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/stride_boots.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `items/wind_gloves.svg` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_barrel.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_bg_highway.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_boss_titan.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_crate_weapon.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_soldier_blue.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_soldier_celia.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/lastwar/lw_zombie.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/slime_abyss.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/slime_blaze.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/slime_frost.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/slime_gale.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/slime_iron.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/track_glacier.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/track_meadow.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slime/track_volcano.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/slot_bg.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_celia.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_grimli.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_ignis.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_kadan.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_potion.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_ruby.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_scatter.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_sword.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `minigames/slot/sym_wild.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `palace/red_palace_facade.png` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `snshero/items/item-firefox.png` | 실사용 특수 아이템/포털 VFX |
| `vehicles/carriage.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vehicles/cliff_launch.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vehicles/harbor_dock.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vehicles/horse.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vehicles/paraglider.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vehicles/ship.webp` | 아레나/건물/상자/탈것/장비/미니게임 비캐릭터 자산 |
| `vendor/pixelfx/celia_gust.png` | 전투 스킬 PixelFX 시트 |
| `vendor/pixelfx/grimli_axe.png` | 전투 스킬 PixelFX 시트 |
| `vendor/pixelfx/ignis_flame.png` | 전투 스킬 PixelFX 시트 |
| `vendor/pixelfx/kadan_slash.png` | 전투 스킬 PixelFX 시트 |
| `webtoon/badges/type-boss.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/badges/type-elite.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/badges/type-intro.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/badges/type-midboss.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/badges/type-trial.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-1.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-2.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-3.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-4.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-5.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-6.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-7.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/chapters/ch-8.webp` | 챕터/스테이지 배지 아이콘 |
| `webtoon/vfx/d2_portal_blue.webp` | 실사용 특수 아이템/포털 VFX |
| `webtoon/vfx/d2_portal_red.webp` | 실사용 특수 아이템/포털 VFX |

---

## 2. 보존 대상 (캐릭터 8×3 / 오디오 / 메타 JSON)

| 경로 (`public/quest-assets/...`) | 사유 |
|---|---|
| `LICENSE.txt` | 라이선스 문서 |
| `audio/sounds/achievement.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/chat.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/chest.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/death.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/firefox.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/heal.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/hit1.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/hit2.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/hurt.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/kill1.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/kill2.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/loot.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/noloot.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/npc-end.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/npc.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/revive.mp3` | 인게임 SFX 오디오 (보존) |
| `audio/sounds/teleport.mp3` | 인게임 SFX 오디오 (보존) |
| `maps/snshero_world.json` | 오픈월드 마스터 맵 JSON |
| `ost/01_main_theme_mr.mp3` | OST BGM 오디오 (보존) |
| `ost/02_ending_theme_mr.mp3` | OST BGM 오디오 (보존) |
| `ost/03_kadan_starlight.mp3` | OST BGM 오디오 (보존) |
| `ost/04_silia_gale.mp3` | OST BGM 오디오 (보존) |
| `ost/05_ignis_white_flame.mp3` | OST BGM 오디오 (보존) |
| `ost/06_kaze_elwin_village.mp3` | OST BGM 오디오 (보존) |
| `ost/07_hercul_iron_vanguard.mp3` | OST BGM 오디오 (보존) |
| `ost/08_balian_crimson_order.mp3` | OST BGM 오디오 (보존) |
| `ost/09_leonar_sky_grandmaster.mp3` | OST BGM 오디오 (보존) |
| `ost/10_abyss_lucian_finale.mp3` | OST BGM 오디오 (보존) |
| `raid-bosses/cyclops_giant_attack.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/cyclops_giant_idle.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/cyclops_giant_move.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/flame_dragon_attack.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/flame_dragon_idle.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/flame_dragon_move.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/iron_golem_attack.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/iron_golem_idle.webp` | 월드 레이드 보스 시트 (보존) |
| `raid-bosses/iron_golem_move.webp` | 월드 레이드 보스 시트 (보존) |
| `snshero/hd-sprites/abyssal_lucian_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/aleksandar_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_arachne_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_artus_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_belphegor_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_gandar_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_gorgo_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_leviathan_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/boss_morgana_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/celia_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/corsair_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/crimsonraider_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/deathknight_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/frostwolf_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/gawain_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/grimli_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/hercul_spar_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/ignis_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/kadan_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/kaze_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/king_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/managolem_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/mistassassin_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/palaceguard_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/raid_cyclops_giant_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/raid_flame_dragon_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/raid_iron_golem_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/sorcerer_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/spectre_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/villagegirl_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/villager_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/wizard_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `snshero/hd-sprites/ysela_8x3.webp` | 기완료 33종 젤다 풍 치비 8x3 시트 (보존) |
| `sprites/sprites_bundle.json` | 런타임 메타데이터 JSON (보존) |
| `vendor/pixelfx/pixelfx_meta.json` | 런타임 메타데이터 JSON (보존) |
| `webtoon/actor-portraits.json` | 런타임 메타데이터 JSON (보존) |
| `webtoon/actors/abyssal_lucian.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/agent.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/aleksandar.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/bat.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/beachnpc.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/boss.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/clotharmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/coder.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/companion_celia.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/companion_grimli.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/companion_ignis.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/corsair.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/crab.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/crimsonraider.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/deathknight.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/desertnpc.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/eye.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/firefox.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/forestnpc.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/frostwolf.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/gawain.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/goblin.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/goldenarmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/guard.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/hercul_spar.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/king.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/lavanpc.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/leatherarmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/mailarmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/managolem.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/mistassassin.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/nyan.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/octocat.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/ogre.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/palaceguard.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/platearmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_aila.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_arachne.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_balthazar.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_belphegor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_eliana.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_fenrir.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_gandar.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_ironforge.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_karg.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_leonar.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_leviathan.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_lucian.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_malakai.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_morgana.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_pegasus.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_rondol.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_titania.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_walker.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/portrait_zephyr.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/priest.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/rat.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/redarmor.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/rick.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/scarecrow.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/scientist.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/skeleton.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/skeleton2.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/snake.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/sorcerer.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/spectre.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/swampcolossus.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/villagegirl.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/villager.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/wizard.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/actors/ysela.webp` | loadQuestAssets() 동적 로딩 actor 스틸 (보존) |
| `webtoon/portraits/balian_v2.webp` | 컷아웃 포트레이트 (보존) |
| `webtoon/portraits/hercul_v2.webp` | 컷아웃 포트레이트 (보존) |
| `webtoon/portraits/lucian_v2.webp` | 컷아웃 포트레이트 (보존) |
| `webtoon/sheets-meta.json` | 런타임 메타데이터 JSON (보존) |
| `webtoon/sheets/abyssal_lucian.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/agent.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/aleksandar.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/bat.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/beachnpc.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/boss.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/clotharmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/coder.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/companion_celia.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/companion_grimli.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/companion_ignis.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/corsair.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/crab.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/crimsonraider.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/deathknight.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/desertnpc.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/eye.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/firefox.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/forestnpc.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/frostwolf.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/gawain.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/goblin.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/goldenarmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/guard.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/hercul_spar.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/king.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/lavanpc.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/leatherarmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/mailarmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/managolem.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/mistassassin.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/nyan.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/octocat.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/ogre.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/palaceguard.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/platearmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_aila.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_arachne.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_balthazar.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_belphegor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_eliana.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_fenrir.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_gandar.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_ironforge.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_karg.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_leonar.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_leviathan.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_lucian.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_malakai.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_morgana.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_pegasus.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_rondol.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_titania.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_walker.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/portrait_zephyr.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/priest.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/rat.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/redarmor.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/rick.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/scarecrow.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/scientist.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/skeleton.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/skeleton2.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/snake.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/sorcerer.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/spectre.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/swampcolossus.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/villagegirl.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/villager.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/wizard.webp` | sheets-meta.json 폴백 시트 (보존) |
| `webtoon/sheets/ysela.webp` | sheets-meta.json 폴백 시트 (보존) |

---

## 3. 미사용 레거시 (정리 삭제 목록)

| 경로 (`public/quest-assets/...`) | 정리 사유 |
|---|---|
| `audio/sounds/npctalk.mp3` | 미사용 SFX 오디오 |
| `img/1/achievements.png` | 미사용 레거시 에셋 |
| `img/1/agent.png` | 미사용 레거시 에셋 |
| `img/1/axe.png` | 미사용 레거시 에셋 |
| `img/1/barsheet.png` | 미사용 레거시 에셋 |
| `img/1/bat.png` | 미사용 레거시 에셋 |
| `img/1/beachnpc.png` | 미사용 레거시 에셋 |
| `img/1/bluesword.png` | 미사용 레거시 에셋 |
| `img/1/border.png` | 미사용 레거시 에셋 |
| `img/1/boss.png` | 미사용 레거시 에셋 |
| `img/1/clotharmor.png` | 미사용 레거시 에셋 |
| `img/1/coder.png` | 미사용 레거시 에셋 |
| `img/1/crab.png` | 미사용 레거시 에셋 |
| `img/1/deathknight.png` | 미사용 레거시 에셋 |
| `img/1/desertnpc.png` | 미사용 레거시 에셋 |
| `img/1/eye.png` | 미사용 레거시 에셋 |
| `img/1/firefox.png` | 미사용 레거시 에셋 |
| `img/1/forestnpc.png` | 미사용 레거시 에셋 |
| `img/1/goblin.png` | 미사용 레거시 에셋 |
| `img/1/goldenarmor.png` | 미사용 레거시 에셋 |
| `img/1/goldensword.png` | 미사용 레거시 에셋 |
| `img/1/guard.png` | 미사용 레거시 에셋 |
| `img/1/hand.png` | 미사용 레거시 에셋 |
| `img/1/item-clotharmor.png` | 미사용 레거시 에셋 |
| `img/1/item-sword1.png` | 미사용 레거시 에셋 |
| `img/1/king.png` | 미사용 레거시 에셋 |
| `img/1/lavanpc.png` | 미사용 레거시 에셋 |
| `img/1/leatherarmor.png` | 미사용 레거시 에셋 |
| `img/1/loot.png` | 미사용 레거시 에셋 |
| `img/1/mailarmor.png` | 미사용 레거시 에셋 |
| `img/1/morningstar.png` | 미사용 레거시 에셋 |
| `img/1/nyan.png` | 미사용 레거시 에셋 |
| `img/1/octocat.png` | 미사용 레거시 에셋 |
| `img/1/ogre.png` | 미사용 레거시 에셋 |
| `img/1/platearmor.png` | 미사용 레거시 에셋 |
| `img/1/priest.png` | 미사용 레거시 에셋 |
| `img/1/rat.png` | 미사용 레거시 에셋 |
| `img/1/redarmor.png` | 미사용 레거시 에셋 |
| `img/1/redsword.png` | 미사용 레거시 에셋 |
| `img/1/rick.png` | 미사용 레거시 에셋 |
| `img/1/scientist.png` | 미사용 레거시 에셋 |
| `img/1/skeleton.png` | 미사용 레거시 에셋 |
| `img/1/skeleton2.png` | 미사용 레거시 에셋 |
| `img/1/snake.png` | 미사용 레거시 에셋 |
| `img/1/sorcerer.png` | 미사용 레거시 에셋 |
| `img/1/spectre.png` | 미사용 레거시 에셋 |
| `img/1/spritesheet.png` | 미사용 레거시 에셋 |
| `img/1/sword.png` | 미사용 레거시 에셋 |
| `img/1/sword1.png` | 미사용 레거시 에셋 |
| `img/1/sword2.png` | 미사용 레거시 에셋 |
| `img/1/talk.png` | 미사용 레거시 에셋 |
| `img/1/villagegirl.png` | 미사용 레거시 에셋 |
| `img/1/villager.png` | 미사용 레거시 에셋 |
| `img/1/wizard.png` | 미사용 레거시 에셋 |
| `img/1/wood2.png` | 미사용 레거시 에셋 |
| `img/1/wood3.png` | 미사용 레거시 에셋 |
| `img/story/badges/type-boss.png` | 미사용 레거시 에셋 |
| `img/story/badges/type-elite.png` | 미사용 레거시 에셋 |
| `img/story/badges/type-intro.png` | 미사용 레거시 에셋 |
| `img/story/badges/type-midboss.png` | 미사용 레거시 에셋 |
| `img/story/badges/type-trial.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-0.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-1.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-2.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-3.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-4.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-5.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-6.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-7.png` | 미사용 레거시 에셋 |
| `img/story/chapters/ch-8.png` | 미사용 레거시 에셋 |
| `img/story/mobs/abyssal_lucian.png` | 미사용 레거시 에셋 |
| `img/story/mobs/corsair.png` | 미사용 레거시 에셋 |
| `img/story/mobs/crimsonraider.png` | 미사용 레거시 에셋 |
| `img/story/mobs/frostwolf.png` | 미사용 레거시 에셋 |
| `img/story/mobs/managolem.png` | 미사용 레거시 에셋 |
| `img/story/mobs/mistassassin.png` | 미사용 레거시 에셋 |
| `img/story/mobs/palaceguard.png` | 미사용 레거시 에셋 |
| `img/story/mobs/scarecrow.png` | 미사용 레거시 에셋 |
| `img/story/mobs/swampcolossus.png` | 미사용 레거시 에셋 |
| `maps/world_client.json` | 미사용 구버전 맵 JSON |
| `maps/world_server.json` | 미사용 구버전 맵 JSON |
| `snshero/buildings/ch0_barn.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch0_cabin.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch0_cottage.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch1_inn.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch1_shrine.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch1_smithy.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch2_keep.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch2_tower.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch3_grotto.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch3_hall.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch4_ferry.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch4_isle.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch4_lakehut.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch5_castellum.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch5_fort.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch6_court.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch6_palace.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch7_marshhut.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch7_temple.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch8_citadel.png` | 미사용 레거시 에셋 |
| `snshero/buildings/ch8_portal.png` | 미사용 레거시 에셋 |
| `snshero/buildings_meta.json` | 미사용 레거시 에셋 |
| `snshero/hd-sprites/celia_4x2.png` | 미참조 hd-sprite 시트 |
| `snshero/hd-sprites/grimli_4x2.png` | 미참조 hd-sprite 시트 |
| `snshero/hd-sprites/ignis_4x2.png` | 미참조 hd-sprite 시트 |
| `snshero/hd-sprites/kadan_4x2.png` | 미참조 hd-sprite 시트 |
| `snshero/items/item-axe.png` | 미사용 레거시 에셋 |
| `snshero/items/item-bluesword.png` | 미사용 레거시 에셋 |
| `snshero/items/item-burger.png` | 미사용 레거시 에셋 |
| `snshero/items/item-cake.png` | 미사용 레거시 에셋 |
| `snshero/items/item-clotharmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-firepotion.png` | 미사용 레거시 에셋 |
| `snshero/items/item-flask.png` | 미사용 레거시 에셋 |
| `snshero/items/item-goldenarmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-goldensword.png` | 미사용 레거시 에셋 |
| `snshero/items/item-leatherarmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-mailarmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-morningstar.png` | 미사용 레거시 에셋 |
| `snshero/items/item-platearmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-redarmor.png` | 미사용 레거시 에셋 |
| `snshero/items/item-redsword.png` | 미사용 레거시 에셋 |
| `snshero/items/item-sword1.png` | 미사용 레거시 에셋 |
| `snshero/items/item-sword2.png` | 미사용 레거시 에셋 |
| `snshero/pixelfx_meta.json` | 미사용 레거시 에셋 |
| `snshero/props/birch.png` | 미사용 레거시 에셋 |
| `snshero/props/palm_tree.png` | 미사용 레거시 에셋 |
| `snshero/props/petals.png` | 미사용 레거시 에셋 |
| `snshero/props/pine.png` | 미사용 레거시 에셋 |
| `snshero/props/snowy_pine1.png` | 미사용 레거시 에셋 |
| `snshero/props/snowy_pine2.png` | 미사용 레거시 에셋 |
| `snshero/props/street_lamp.png` | 미사용 레거시 에셋 |
| `snshero/props/willow.png` | 미사용 레거시 에셋 |
| `snshero/props/windmill.png` | 미사용 레거시 에셋 |
| `snshero/snshero_world.json` | 미사용 레거시 에셋 |
| `snshero/sprites/abyssal_lucian.png` | 미사용 레거시 에셋 |
| `snshero/sprites/agent.png` | 미사용 레거시 에셋 |
| `snshero/sprites/axe.png` | 미사용 레거시 에셋 |
| `snshero/sprites/bat.png` | 미사용 레거시 에셋 |
| `snshero/sprites/beachnpc.png` | 미사용 레거시 에셋 |
| `snshero/sprites/bluesword.png` | 미사용 레거시 에셋 |
| `snshero/sprites/boss.png` | 미사용 레거시 에셋 |
| `snshero/sprites/clotharmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/coder.png` | 미사용 레거시 에셋 |
| `snshero/sprites/companion_celia.png` | 미사용 레거시 에셋 |
| `snshero/sprites/companion_grimli.png` | 미사용 레거시 에셋 |
| `snshero/sprites/companion_ignis.png` | 미사용 레거시 에셋 |
| `snshero/sprites/corsair.png` | 미사용 레거시 에셋 |
| `snshero/sprites/crab.png` | 미사용 레거시 에셋 |
| `snshero/sprites/crimsonraider.png` | 미사용 레거시 에셋 |
| `snshero/sprites/deathknight.png` | 미사용 레거시 에셋 |
| `snshero/sprites/desertnpc.png` | 미사용 레거시 에셋 |
| `snshero/sprites/eye.png` | 미사용 레거시 에셋 |
| `snshero/sprites/firefox.png` | 미사용 레거시 에셋 |
| `snshero/sprites/forestnpc.png` | 미사용 레거시 에셋 |
| `snshero/sprites/frostwolf.png` | 미사용 레거시 에셋 |
| `snshero/sprites/goblin.png` | 미사용 레거시 에셋 |
| `snshero/sprites/goldenarmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/goldensword.png` | 미사용 레거시 에셋 |
| `snshero/sprites/guard.png` | 미사용 레거시 에셋 |
| `snshero/sprites/hercul_spar.png` | 미사용 레거시 에셋 |
| `snshero/sprites/king.png` | 미사용 레거시 에셋 |
| `snshero/sprites/lavanpc.png` | 미사용 레거시 에셋 |
| `snshero/sprites/leatherarmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/mailarmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/managolem.png` | 미사용 레거시 에셋 |
| `snshero/sprites/mistassassin.png` | 미사용 레거시 에셋 |
| `snshero/sprites/morningstar.png` | 미사용 레거시 에셋 |
| `snshero/sprites/nyan.png` | 미사용 레거시 에셋 |
| `snshero/sprites/octocat.png` | 미사용 레거시 에셋 |
| `snshero/sprites/ogre.png` | 미사용 레거시 에셋 |
| `snshero/sprites/palaceguard.png` | 미사용 레거시 에셋 |
| `snshero/sprites/platearmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/priest.png` | 미사용 레거시 에셋 |
| `snshero/sprites/rat.png` | 미사용 레거시 에셋 |
| `snshero/sprites/redarmor.png` | 미사용 레거시 에셋 |
| `snshero/sprites/redsword.png` | 미사용 레거시 에셋 |
| `snshero/sprites/rick.png` | 미사용 레거시 에셋 |
| `snshero/sprites/scarecrow.png` | 미사용 레거시 에셋 |
| `snshero/sprites/scientist.png` | 미사용 레거시 에셋 |
| `snshero/sprites/skeleton.png` | 미사용 레거시 에셋 |
| `snshero/sprites/skeleton2.png` | 미사용 레거시 에셋 |
| `snshero/sprites/snake.png` | 미사용 레거시 에셋 |
| `snshero/sprites/sorcerer.png` | 미사용 레거시 에셋 |
| `snshero/sprites/spectre.png` | 미사용 레거시 에셋 |
| `snshero/sprites/swampcolossus.png` | 미사용 레거시 에셋 |
| `snshero/sprites/sword1.png` | 미사용 레거시 에셋 |
| `snshero/sprites/sword2.png` | 미사용 레거시 에셋 |
| `snshero/sprites/villagegirl.png` | 미사용 레거시 에셋 |
| `snshero/sprites/villager.png` | 미사용 레거시 에셋 |
| `snshero/sprites/wizard.png` | 미사용 레거시 에셋 |
| `snshero/sprites/ysela.png` | 미사용 레거시 에셋 |
| `snshero/sprites_bundle.json` | 미사용 레거시 에셋 |
| `snshero/tileset_manifest.json` | 미사용 레거시 에셋 |
| `snshero/tilesheet.png` | 미사용 레거시 에셋 |
| `snshero/ui/wood_plank.png` | 미사용 레거시 에셋 |
| `snshero/vfx/celia_gust.png` | 미사용 레거시 에셋 |
| `snshero/vfx/chest.png` | 미사용 레거시 에셋 |
| `snshero/vfx/death.png` | 미사용 레거시 에셋 |
| `snshero/vfx/grimli_axe.png` | 미사용 레거시 에셋 |
| `snshero/vfx/ignis_flame.png` | 미사용 레거시 에셋 |
| `snshero/vfx/kadan_slash.png` | 미사용 레거시 에셋 |
| `snshero/vfx/npc-quest-done.png` | 미사용 레거시 에셋 |
| `snshero/vfx/npc-quest-mark.png` | 미사용 레거시 에셋 |
| `snshero/vfx/shadow16.png` | 미사용 레거시 에셋 |
| `snshero/vfx/sparks.png` | 미사용 레거시 에셋 |
| `snshero/vfx/target.png` | 미사용 레거시 에셋 |
| `vendor/buildings/buildings_meta.json` | 미사용 레거시 에셋 |
| `vendor/buildings/ch0_barn.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch0_cabin.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch0_cottage.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch1_inn.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch1_shrine.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch1_smithy.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch2_keep.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch2_tower.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch3_grotto.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch3_hall.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch4_ferry.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch4_isle.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch4_lakehut.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch5_castellum.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch5_fort.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch6_court.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch6_palace.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch7_marshhut.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch7_temple.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch8_citadel.png` | 미사용 레거시 에셋 |
| `vendor/buildings/ch8_portal.png` | 미사용 레거시 에셋 |
| `vendor/cordon/birch.png` | 미사용 레거시 에셋 |
| `vendor/cordon/palm_tree.png` | 미사용 레거시 에셋 |
| `vendor/cordon/petals.png` | 미사용 레거시 에셋 |
| `vendor/cordon/pine.png` | 미사용 레거시 에셋 |
| `vendor/cordon/snowy_pine1.png` | 미사용 레거시 에셋 |
| `vendor/cordon/snowy_pine2.png` | 미사용 레거시 에셋 |
| `vendor/cordon/street_lamp.png` | 미사용 레거시 에셋 |
| `vendor/cordon/willow.png` | 미사용 레거시 에셋 |
| `vendor/cordon/windmill.png` | 미사용 레거시 에셋 |
| `vendor/spritecook/spell_axe.png` | 미사용 레거시 에셋 |
| `vendor/spritecook/spell_flame.png` | 미사용 레거시 에셋 |
| `vendor/spritecook/spell_gust.png` | 미사용 레거시 에셋 |
| `vendor/spritecook/spell_slash.png` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch0_barn.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch0_cabin.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch0_cottage.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch1_inn.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch1_shrine.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch1_smithy.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch2_keep.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch2_tower.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch3_grotto.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch3_hall.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch4_ferry.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch4_isle.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch4_lakehut.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch5_castellum.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch5_fort.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch6_court.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch6_palace.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch7_marshhut.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch7_temple.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch8_citadel.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/ch8_portal.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_altar.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_arcade.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_armory.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_bank.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_cinema.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_concert.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_library.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_mailbox.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_ranking.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_smithy.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_tavern.webp` | 미사용 레거시 에셋 |
| `webtoon/buildings/elwin_tower.webp` | 미사용 레거시 에셋 |
| `webtoon/chapters/ch-0.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-axe.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-bluesword.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-burger.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-cake.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-clotharmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-firefox.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-firepotion.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-flask.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-goldenarmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-goldensword.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-leatherarmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-mailarmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-morningstar.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-platearmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-redarmor.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-redsword.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-sword1.webp` | 미사용 레거시 에셋 |
| `webtoon/items/item-sword2.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-001.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-002.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-003.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-004.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-005.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-006.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-007.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-008.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-009.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-010.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-011.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-012.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-013.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-014.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-015.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-016.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-017.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-018.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-019.webp` | 미사용 레거시 에셋 |
| `webtoon/items/prop-020.webp` | 미사용 레거시 에셋 |
| `webtoon/props/birch.webp` | 미사용 레거시 에셋 |
| `webtoon/props/palm_tree.webp` | 미사용 레거시 에셋 |
| `webtoon/props/petals.webp` | 미사용 레거시 에셋 |
| `webtoon/props/pine.webp` | 미사용 레거시 에셋 |
| `webtoon/props/snowy_pine1.webp` | 미사용 레거시 에셋 |
| `webtoon/props/snowy_pine2.webp` | 미사용 레거시 에셋 |
| `webtoon/props/street_lamp.webp` | 미사용 레거시 에셋 |
| `webtoon/props/willow.webp` | 미사용 레거시 에셋 |
| `webtoon/props/windmill.webp` | 미사용 레거시 에셋 |
| `webtoon/tilesheet.webp` | 미사용 레거시 에셋 |
| `webtoon/ui/title-backdrop.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/celia_gust.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/chest.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/death.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/grimli_axe.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/ignis_flame.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/kadan_slash.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/npc-quest-done.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/npc-quest-mark.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/shadow16.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/sparks.webp` | 미사용 레거시 에셋 |
| `webtoon/vfx/target.webp` | 미사용 레거시 에셋 |
