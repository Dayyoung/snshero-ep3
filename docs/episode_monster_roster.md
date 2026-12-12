# `/game` 세계관 통폐합 33종 로스터 및 1~40화 · 타워 · 공성 · 레이드 매핑 명세

- **작성 일시**: 2026-12-12
- **기준 의도서**: `docs/intent/zelda-sprite-overhaul.md`
- **통일 화풍**: 젤다의 전설 풍 ~2.8~3등신 치비 미니어처 (`Nano Banana 3`, `8:1`, `2K`, `2048×768` / `256×256` per cell, 8×3 = 걷기 8f · 공격 8f · 대기 8f)

---

## 1. 확정 ~33종 통합 로스터 (기완료 주역 4종 + 신규 29종)

### 0) 기완료 주역 4종 (수정·재생성 금지)
| # | ID (`_8x3.webp`) | 인게임 키 | 역할 | 원안 레퍼런스 | 상태 |
|---|---|---|---|---|---|
| 1 | `kadan` | `clotharmor`, `leatherarmor`, `mailarmor`, `platearmor`, `redarmor`, `goldenarmor`, `firefox` | 주인공 카단 | `041_Kadan.webp` | 완료 (유지) |
| 2 | `celia` | `companion_celia` | 바람의 정령사 실리아 | `062_Celia.webp` | 완료 (유지) |
| 3 | `ignis` | `companion_ignis` | 불꽃 검사 이그니스 | `011_Ignis.webp` | 완료 (유지) |
| 4 | `grimli` | `companion_grimli` | 대장장이 전사 그림리 | `074_Grimli.webp` | 완료 (유지) |

### A. 신규 전투 일반 / 정예 몬스터 (8종 — Batch 1)
| # | ID (`_8x3.webp`) | 국문 / 영문 명칭 | 역할 및 출현 권역 | 원안 레퍼런스 |
|---|---|---|---|---|
| 1 | `crimsonraider` | 붉은 유리 토벌병 / Crimson Glass Raider | 북방 설원·황실 토벌군 기본 병사 | `public/hs-assets/characters/cutouts/336_Blackwind_Axe_Raider.webp` |
| 2 | `palaceguard` | 황실 근위병 / Royal Palace Guard | 궁정·요새·성채 중갑 병사 | `public/hs-assets/characters/cutouts/043_Balian.webp` |
| 3 | `frostwolf` | 혹한의 서리늑대 / Frostbite Direwolf | 설원·북방 야생 맹수 (대타 해제) | `public/hs-assets/characters/cutouts/081_Fenrir.webp` |
| 4 | `managolem` | 비전 마나골렘 / Arcane Mana Golem | 고대 마력 동굴·유적 거석 병기 | `public/hs-assets/characters/cutouts/370_Azurecrystal_Arcane_Golem.webp` |
| 5 | `mistassassin` | 안개 암살자 / Mist Shadow Assassin | 어둠의 늪·안개 암살단·독침 정예 | `public/hs-assets/characters/cutouts/417_Nightdagger_Shadow_Assassin.webp` |
| 6 | `corsair` | 심연 해적·수적 / Abyssal Corsair | 안개 호수·바람의 섬 약탈자 | `public/hs-assets/characters/cutouts/390_Blacksea_Dread_Corsair.webp` |
| 7 | `wizard` | 흑술사·사령술사 / Dark Warlock | 붉은 안개·심연 술사 계열 | `public/hs-assets/characters/cutouts/068_Kaeltor.webp` |
| 8 | `spectre` | 심연 망령·마안 / Abyssal Spectre | 검은 늪·심연 망령·원혼 계열 | `public/hs-assets/characters/cutouts/052_Ghoul.webp` |

### B. 신규 주요 보스 9종 + 월드 레이드 3종 (12종 — Batch 2)
| # | ID (`_8x3.webp`) | 국문 / 영문 명칭 | 출현 에피소드 / 콘텐츠 | 원안 레퍼런스 |
|---|---|---|---|---|
| 1 | `boss_artus` | 토벌대장 아르투스 / Vanguard Commander Artus | EP01 보스 (인간 붉은 망토 시절) | 붉은 망토 황실 기사장 컨셉 신규 |
| 2 | `deathknight` | 죽음기사 아르투스 / Death Knight Artus | EP07, EP21, EP28, EP35, EP37, EP39 · 공성 보스 | `public/hs-assets/characters/cutouts/060_Death_Knight_Artus.webp` |
| 3 | `boss_gorgo` | 메두사 고르고 / Medusa Gorgo | EP05, EP11 | `public/hs-assets/characters/cutouts/089_Medusa_Gorgo.webp` |
| 4 | `boss_arachne` | 독거미 여왕 아라크네 / Venom Queen Arachne | EP15, EP27, EP29 | `public/hs-assets/characters/cutouts/054_Arachne.webp` |
| 5 | `boss_belphegor` | 마신 벨페고르 / Demon Lord Belphegor | EP03, EP33, EP34 | `public/hs-assets/characters/cutouts/013_Belphegor.webp` |
| 6 | `boss_leviathan` | 심연용 리바이어던 / Abyssal Dragon Leviathan | EP20 | `public/hs-assets/characters/cutouts/006_Leviathan.webp` |
| 7 | `boss_morgana` | 환각마녀 모르가나 / Illusion Witch Morgana | EP32 | `public/hs-assets/bosses/cutouts/boss_morgana.webp` |
| 8 | `boss_gandar` | 사령술사 간다르 / Necromancer Gandar | EP23, EP31, EP36 · 무한의 탑 NPC | `public/hs-assets/characters/cutouts/069_Gandar.webp` |
| 9 | `abyssal_lucian` | 심연화신 루시안 / Abyssal Avatar Lucian | EP38 최종 보스 · 무한의 탑 | `public/hs-assets/bosses/cutouts/boss_abyss_lucian.webp` |
| 10 | `raid_flame_dragon` | **[월드 레이드]** 고대 화염룡 이그니온 | 붉은 사막 월드 레이드 (10분 순환) | 젤다 풍 치비 거대 화염룡 신규 |
| 11 | `raid_iron_golem` | **[월드 레이드]** 강철 거대전투골렘 | 태양철문 평원 월드 레이드 (10분 순환) | `public/hs-assets/characters/cutouts/040_Colossus.webp` |
| 12 | `raid_cyclops_giant` | **[월드 레이드]** 거대 외눈 거인 사이클롭스 | 에메랄드 숲 월드 레이드 (10분 순환) | 젤다 풍 치비 외눈 거인 신규 |

### C. 신규 스토리 조연 & 마을 NPC (9종 — Batch 3)
| # | ID (`_8x3.webp`) | 국문 / 영문 명칭 | 담당 역할 | 원안 레퍼런스 |
|---|---|---|---|---|
| 1 | `aleksandar` | 성기사 알렉산다르 / Paladin Aleksandar | EP01 플레이어 · 랭킹전 NPC | `public/hs-assets/characters/cutouts/050_Aleksandar.webp` |
| 2 | `hercul_spar` | 대스승 헤르쿨 / Grandmaster Hercul | EP02 플레이어 · EP23/38/40 NPC & EP40 보스 | `public/hs-assets/characters/cutouts/049_Hercul.webp` |
| 3 | `gawain` | 맹인 검사 가웨인 / Blind Swordsman Gawain | EP03 플레이어 · EP03/05/33/필드 NPC | `public/hs-assets/characters/cutouts/045_Gawain.webp` |
| 4 | `ysela` | 이셀라 / Ysela | EP11/14 조연 · 주점 의뢰 NPC | `public/hs-assets/characters/cutouts/034_Ysela.webp` |
| 5 | `villagegirl` | 엘윈 & 마을 소녀 / Elwin & Village Maiden | EP01/32 엘윈 · 티타니아/실리아/엘리아나 공용 | `public/hs-assets/characters/cutouts/042_Elwin.webp` |
| 6 | `villager` | 마을 주민·길가메시 / Villager & Young Gilgamesh | EP04/27/35 길가메시 · 상인/뱃사공/보급관 공용 | `public/hs-assets/characters/cutouts/047_Gilgamesh.webp` |
| 7 | `sorcerer` | 대현자 말퓨온 / Archmage Malfuon | EP06/24/34/36 말퓨온 · 실피드/현자 공용 | `public/hs-assets/characters/cutouts/066_Malfuon.webp` |
| 8 | `kaze` | 밀정·항해사 카제 / Scout & Navigator Kaze | EP08/10/17/25/30/31 카제 · 마부/정찰병 공용 (`agent`/`coder`/`rick` 대체) | `public/hs-assets/characters/cutouts/044_Kaze.webp` |
| 9 | `king` | 노장 레오나르 · 에올루스 · 발리안 / Commander & King | EP07/12/13/15/19/28/37 지휘관·국왕·근위대장 공용 | `public/hs-assets/characters/cutouts/086_Leonar.webp` |

---

## 2. 1~40화 에피소드별 몬스터 · 보스 · NPC 매핑 표 (Before → After)

| EP | 화수 제목 (요약) | NPC (`npcSprite`) | 보스 (`bossMob` / Override) | 일반몹 (`gruntMob`) | 정예몹 (`eliteMob`) | 플레이어 변신 |
|---|---|---|---|---|---|---|
| EP01 | 아버지의 결전 | `villagegirl` → `villagegirl` (엘윈) | `crimsonraider` → **`boss_artus`** (토벌대장 아르투스) | `crimsonraider` | `palaceguard` | `aleksandar` |
| EP02 | 영혼의 단련 | `priest` (`hercul_spar`) → **`hercul_spar`** (순례자 헤르쿨) | `ogre` → `palaceguard` (**`companion_grimli`** 대장장이 그림리) | `crimsonraider` | `skeleton` → **`frostwolf`** | `hercul_spar` |
| EP03 | 바람의 수련 | `forestnpc` (`gawain`) → **`gawain`** (맹인 검사 가웨인) | `wizard` → **`boss_belphegor`** (결정술사 벨페고르) | `crimsonraider` | `skeleton` → **`frostwolf`** | `gawain` |
| EP04 | 성진의 각성 | `villager` → `villager` (소년 길가메시) | `crimsonraider` (추격대장 카르그) | `crimsonraider` | `palaceguard` | 카단 |
| EP05 | 여신의 시험 | `forestnpc` (`gawain`) → **`gawain`** (맹인 검사 가웨인) | `mistassassin` → **`boss_gorgo`** (메두사 고르고) | `mistassassin` | `spectre` | 카단 |
| EP06 | 과거와의 조우 | `sorcerer` → `sorcerer` (대현자 말퓨온) | `wizard` (성진의 환영) | `managolem` | `eye` → **`spectre`** | 카단 |
| EP07 | 황실의 추격 | `guard` → **`king`** (북방 수호병 발리안) | `deathknight` (죽음기사 아르투스) | `crimsonraider` | `skeleton2` → **`palaceguard`** | 카단 |
| EP08 | 적갈기의 기수 | `desertnpc` → **`kaze`** (마부 카제) | `crimsonraider` (약탈대장 볼튼) | `crimsonraider` | `ogre` → **`palaceguard`** | 카단 |
| EP09 | 불꽃과의 만남 | `villagegirl` → **`companion_celia`** (정령사 셀리아) | `palaceguard` (**`companion_ignis`** 귀공자 이그니스) | `palaceguard` | `crimsonraider` | 카단 |
| EP10 | 붉은 궁정 침투 | `agent` → **`kaze`** (밀정 카제) | `palaceguard` (친위대장 발타자르) | `crimsonraider` | `palaceguard` | 카단 |
| EP11 | 어둠의 미궁 | `villagegirl` (`ysela`) → **`ysela`** (이셀라) | `mistassassin` → **`boss_gorgo`** (감옥장 고르고) | `managolem` | `mistassassin` | 카단 |
| EP12 | 진정한 전사 | `guard` → **`king`** (발리안) | `managolem` (공성거신 아이언포지) | `managolem` | `ogre` → **`palaceguard`** | 카단 |
| EP13 | 운명의 교차로 | `king` → `king` (노장 레오나르) | `skeleton2` → `palaceguard` (**`king`** 노장 레오나르 시험) | `palaceguard` | `managolem` | 카단 |
| EP14 | 폭풍의 바다 | `villager` (`ysela`) → **`ysela`** (이셀라) | `corsair` (수적두목 아쿠아로드) | `corsair` | `skeleton2` → **`managolem`** | 카단 |
| EP15 | 심연의 속삭임 | `king` → `king` (노장 레오나르) | `mistassassin` → **`boss_arachne`** (독거미 아라크네) | `mistassassin` | `corsair` | 카단 |
| EP16 | 대장장이의 맹세 | `guard` → **`companion_ignis`** (형제 이그니스) | `corsair` (포위함대장 볼칸) | `corsair` | `palaceguard` | 카단 |
| EP17 | 붉은 하늘의 비밀 | `beachnpc` → **`kaze`** (항해사 카제) | `corsair` (대장로 제피르) | `corsair` | `managolem` | 카단 |
| EP18 | 깨어난 유산 | `beachnpc` → **`sorcerer`** (실피드 여왕) | `managolem` (흑요석 거신) | `managolem` | `eye` → **`wizard`** | 카단 |
| EP19 | 왕좌의 무게 | `king` → `king` (에올루스 국왕) | `palaceguard` (**`king`** 천공의 국왕 에올루스) | `corsair` | `managolem` | 카단 |
| EP20 | 새로운 여명 | `beachnpc` → **`sorcerer`** (실피드 여왕) | `swampcolossus` → **`boss_leviathan`** (심연용 리바이어던) | `corsair` | `eye` → **`managolem`** | 카단 |
| EP21 | 동토의 부름 | `guard` → **`companion_ignis`** (이그니스) | `deathknight` (철갑섭정 아르투스) | `crimsonraider` | `corsair` | 카단 |
| EP22 | 마력의 근원 | `coder` → **`companion_grimli`** (기술자 그림리) | `ogre` → **`palaceguard`** (요새사령관 볼칸) | `corsair` | `skeleton2` → **`managolem`** | 카단 |
| EP23 | 얼어붙은 진실 | `priest` (`hercul_spar`) → **`hercul_spar`** (순례자 헤르쿨) | `wizard` → **`boss_gandar`** (사령술사 간다르) | `skeleton` → **`frostwolf`** | `skeleton2` → **`spectre`** | 카단 |
| EP24 | 황금의 시험 | `sorcerer` → `sorcerer` (대현자 말퓨온) | `managolem` (아다만티움 수호거신) | `managolem` | `ogre` → **`palaceguard`** | 카단 |
| EP25 | 그림자와의 동행 | `agent` → **`kaze`** (첩보원 카제) | `palaceguard` (대심판관 말라카이) | `crimsonraider` | `palaceguard` | 카단 |
| EP26 | 균열의 서막 | `lavanpc` → **`companion_ignis`** (이그니스) | `ogre` → **`palaceguard`** (수문장 발타자르) | `palaceguard` | `deathknight` | 카단 |
| EP27 | 거울의 성채 | `lavanpc` → **`villager`** (길가메시) | `mistassassin` → **`boss_arachne`** (암살단장 아라크네) | `mistassassin` | `palaceguard` | 카단 |
| EP28 | 결전의 전야 | `guard` → **`king`** (장군 발타자르) | `deathknight` (죽음기사 아르투스) | `palaceguard` | `deathknight` | 카단 |
| EP29 | 하나되는 빛 | `beachnpc` → **`sorcerer`** (바람의 여왕 실피드) | `mistassassin` → **`boss_arachne`** (맹독여왕 아라크네) | `mistassassin` | `palaceguard` | 카단 |
| EP30 | 붉은 태양 아래 | `lavanpc` → **`kaze`** (밀정 카제) | `corsair` (타락수문장 아쿠아로드) | `corsair` | `palaceguard` | 카단 |
| EP31 | 운명의 대결 | `agent` → **`kaze`** (카제) | `wizard` → **`boss_gandar`** (도박사 간다르) | `spectre` | `palaceguard` | 카단 |
| EP32 | 심연의 끝 | `forestnpc` → **`villagegirl`** (엘윈 환영) | `mistassassin` → **`boss_morgana`** (환각마녀 모르가나) | `spectre` | `wizard` | 카단 |
| EP33 | 희생의 대가 | `forestnpc` (`gawain`) → **`gawain`** (맹인 스승 가웨인) | `swampcolossus` → **`boss_belphegor`** (거신마인 벨페고르) | `swampcolossus` → **`wizard`** | `ogre` → **`spectre`** | 카단 |
| EP34 | 어둠을 뚫는 검 | `priest` → **`sorcerer`** (대현자 말퓨온) | `swampcolossus` → **`boss_belphegor`** (파멸마인 벨페고르) | `eye` → **`wizard`** | `spectre` | 카단 |
| EP35 | 성진의 정점 | `forestnpc` → **`villager`** (길가메시) | `deathknight` (숙적 데스나이트 아르투스) | `spectre` | `deathknight` | 카단 |
| EP36 | 천공의 성전 | `sorcerer` → `sorcerer` (기록자 말퓨온) | `wizard` → **`boss_gandar`** (고위흑술사 간다르) | `palaceguard` | `eye` → **`wizard`** | 카단 |
| EP37 | 마지막 수호자 | `guard` → **`king`** (장군 발타자르) | `deathknight` (최후 수호자 아르투스) | `palaceguard` | `deathknight` | 카단 |
| EP38 | 신화의 탄생 | `priest` (`hercul_spar`) → **`hercul_spar`** (순례자 헤르쿨) | `abyssal_lucian` (심연화신 루시안) | `palaceguard` | `deathknight` | 카단 |
| EP39 | 새로운 여정의 시작 | `lavanpc` → **`companion_ignis`** (형제 이그니스 영혼) | `deathknight` (망령 기사 아르투스) | `spectre` | `palaceguard` | 카단 |
| EP40 | 영원한 영웅 | `priest` (`hercul_spar`) → **`hercul_spar`** (성기사 헤르쿨) | `palaceguard` (`hercul_spar` 대스승 헤르쿨 수련전) | `managolem` | `palaceguard` | 카단 |

---

## 3. 타워모드 · 공성전 · 월드 레이드 · 마을 · 오픈월드 매핑

### 1) 공성전 (`getSiegeArenaConfig`) & `OFF_THEME_MOB_REPLACEMENT` (`src/quest/rpgData.ts`)
- **공성전 일반/정예 몹 풀 (`mobPool`)**:
  - 기존: `['skeleton', 'skeleton2', 'goblin', 'ogre', 'spectre', 'deathknight']`
  - 변경: `['crimsonraider', 'palaceguard', 'managolem', 'mistassassin', 'wizard', 'spectre', 'deathknight']`
- **공성전 보스 (`bossSpriteId`)**: `deathknight` (`deathknight_8x3.webp`)
- **`OFF_THEME_MOB_REPLACEMENT`**:
  - `frostwolf: 'crimsonraider'` 대타 매핑 **삭제** (`frostwolf` 고유 8×3 시트 직접 사용).
  - 구버전 잔재 키(`rat`, `crab`, `bat`, `goblin`, `snake`, `skeleton`, `skeleton2`, `ogre`, `eye`, `swampcolossus`, `boss`)는 세계관 8종 및 `abyssal_lucian`으로 치환.

### 2) 월드 레이드 보스 3종 (`src/quest/worldRaidBoss.ts`, `src/quest/engine.ts`)
- `flame_dragon` → `raid_flame_dragon_8x3.webp` (`sheets.get('raid_flame_dragon')`, 256×256 셀 8×3 애니메이션) + `public/quest-assets/raid-bosses/flame_dragon_idle.webp`
- `iron_golem` → `raid_iron_golem_8x3.webp` (`sheets.get('raid_iron_golem')`) + `public/quest-assets/raid-bosses/iron_golem_idle.webp`
- `cyclops_giant` → `raid_cyclops_giant_8x3.webp` (`sheets.get('raid_cyclops_giant')`) + `public/quest-assets/raid-bosses/cyclops_giant_idle.webp`

### 3) 엘윈 기지마을 & 주점/도서관 (`src/quest/elwinHubData.ts`)
- `bank` (엘윈): `villagegirl`
- `armory` (가웨인): `forestnpc` → `gawain`
- `altar` (티타니아): `portrait_titania` → `villagegirl`
- `shop` (아이언포지): `portrait_ironforge` → `companion_grimli`
- `supply_shop` (보급관 세라): `villager`
- `tavern` (발리안): `guard` → `king`
- `infinite_tower` (간다르): `portrait_gandar` → `boss_gandar`
- `ranking_tower` (아이올로스): `king`
- `arcade` (실리아): `villagegirl` → `companion_celia`
- `mailbox` (카제): `forestnpc` → `kaze`
- `library` (사서 아리아): `portrait_titania` → `villagegirl`
- `cinema` (영사기사 맥스): `king`
- `concert_hall` (음유시인): `rick` → `villager`
- `lib_novel` (아리아) / `lib_webtoon` (엘리아나): `villagegirl`
- `tavern_gamble` (워커) / `tavern_gold` (길가메시): `villager`
- `tavern_pack` (아일라): `portrait_aila` → `ysela`

### 4) 오픈월드 상주 NPC (`src/quest/openWorldData.ts`)
- `amb-elwin-elder` (엘윈 마을 수호 대장): `villager`
- `amb-harbor-master` (설원 남항 항해사 마린): `beachnpc` → `kaze`
- `amb-cliff-ranger` (안개절벽 풍향 감시자): `forestnpc` → `kaze`
- `amb-ironforge-smith` (대장장이 아이언포지): `guard` → `companion_grimli`
- `amb-crimson-stable` (적갈기 마구간 지기): `desertnpc` → `villager`
- `amb-mistlake-ferryman` (안개호수 뱃사공 로빈): `beachnpc` → `villager`
- `amb-sevenbridge-captain` (칠교항구 제독 레오나르): `king`
- `amb-emerald-scholar` (에메랄드 숲 현자 실피드): `sorcerer`
- `amb-sungate-sentinel` (태양철문 수비대장 이그니스): `lavanpc` → `companion_ignis`
- `amb-blackmarsh-scout` (유사강 정찰병 워커): `forestnpc` → `kaze`
- `amb-citadel-knight` (안개회랑 성기사 가웨인): `guard` → `gawain`
- `amb-dawn-eliana` (새벽의 성녀 엘리아나): `villagegirl`

### 5) 제거 대상 구버전 비세계관 키 (인게임 배치·로스터 완전 제거)
- NPC: `nyan`, `octocat`, `rick`, `coder`, `scientist`, `agent`, `beachnpc`, `forestnpc`, `desertnpc`, `lavanpc`, `priest`, `guard`
- 몬스터: `rat`, `crab`, `bat`, `goblin`, `skeleton`, `skeleton2`, `ogre`, `snake`, `eye`, `swampcolossus`
- (기존 저장 데이터 및 타입 호환성을 위해 `types.ts` 유니온 타입 및 `assets.ts` 폴백 키 매핑만 유지하고, 모든 데이터 테이블/스폰/에피소드/상점/NPC 목록에서는 100% 제거)
