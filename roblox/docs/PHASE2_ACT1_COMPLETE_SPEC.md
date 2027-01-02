# SNSHero Roblox Act 1 완전판 (Phase 2) 상세 기술 스펙

- **기준 의도서**: [roblox-act1-d2-story-complete.md](../../docs/intent/roblox-act1-d2-story-complete.md)
- **대상 Roblox Place**: `SNS 영웅` (`placeId: 88722971919906`, `universeId: 10797348592`)
- **작업 브랜치 / 격리 원칙**: `dev` 브랜치 · `roblox/` 전용 (원작 `src/`·`public/` 읽기 전용 참조, 자동 `git push` 금지)
- **무과금 원칙**: Act 1 완전판까지 100% 무료 (Robux 결제·P2W 일절 없음)

---

## 1. 아키텍처 개요 및 Server Authority 1024B 속성 예산

Roblox Server Authority (`Workspace.AuthorityMode = Enum.AuthorityMode.Server`)는 복제되는 `HumanoidRootPart` 속성 크기에 **1024바이트 상한**이 있다. 따라서 대용량 상태(240종 스킬 랭크 맵, 스탯 배분, 60칸 공용 창고, 33종 룬/보석/참, 용병 장비, 1~10화 스토리 진행도)는 **서버 메모리(`ProfileStore`) + `ProfileState` RemoteEvent**로 관리하고, `HumanoidRootPart` 속성에는 60Hz 결정론적 시뮬레이션(`BindToSimulation`)에 필요한 압축 벡터만 유지한다.

### 1.1 Player `HumanoidRootPart` 압축 속성 예산 (~505B / 1024B 한도의 49%)

| 속성 키 | 타입 | 크기(약) | 포함 필드 |
|---|---|---:|---|
| `Cls` | `string` | 12B | 활성 직업 ID (`barbarian` 등 8직업) |
| `An` | `string` | 5B | 애니메이션 상태 (`idle` / `walk` / `atk` / `dead`) |
| `V` | `Vector3` | 12B | `(hp, baseMaxHp, mp)` |
| `V2` | `Vector3` | 12B | `(maxMp, level, sessionSlot)` |
| `St` | `Vector3` | 12B | `(atkPower, defense, combinedCritPct)` |
| `D2C` | `Vector3` | 12B | `(attackRating, blockChancePct, spellPowerPct)` |
| `D2S` | `Vector3` | 12B | `(fcrMult, iasMult, frwMult)` — 직업별 FCR/IAS/FRW 브레이크포인트 배율 |
| `D2L` | `Vector3` | 12B | `(lifeLeechPct, manaLeechPct, crushingBlowPct)` |
| `R1` | `Vector3` | 12B | `(fireRes, coldRes, lightRes)` (-100 ~ 95) |
| `R2` | `Vector3` | 12B | `(poisonRes, physDrPct, allSkills)` |
| `HB1..HB4` | `Vector3 × 4` | 48B | 4슬롯 핫바 `(skillNumId 1..240, effRank, synergyPct)` — 50자 문자열 제한 회피 & O(1) 60Hz 조회 |
| `F` | `Vector2` | 8B | `(facingX, facingZ)` |
| `DD` | `Vector2` | 8B | `(dashDirX, dashDirZ)` |
| `InB` | `number` | 8B | 입력 엣지 비트마스크 (`1=Dash, 2=Basic, 4=S1(Q), 8=S2(E), 16=S3(R), 32=S4(F), 64=PotHp, 128=PotMp, 256=Downed`) |
| `CD1` | `Vector3` | 12B | `(rBasic, rS1, rS2)` |
| `CD2` | `Vector3` | 12B | `(rS3, rS4, rDash)` |
| `CD3` | `Vector3` | 12B | `(rPotHp, rPotMp, invulnEnds)` |
| `CD4` | `Vector3` | 12B | `(buffEnds, boBonusPct, auraCode)` |
| `TM1` | `Vector3` | 12B | `(dashEnds, atkEnds, whirlEnds)` |
| `TM2` | `Vector3` | 12B | `(whirlTick, whirlDmg, deadUntil)` |
| `PQ` | `Vector2` | 8B | `(potHpQty, potMpQty)` |
| `PU` | `Vector2` | 8B | `(potHpUsed, potMpUsed)` |
| `VT` | `Vector3` | 12B | `(vfxTx, vfxTz, vfxSeq)` |
| `LS` | `string` | 22B | 마지막 발동 스킬 ID (클라이언트 VFX 트리거) |
| `RP` | `number` | 8B | 협동 부활 진행도 (`0..1`) |
| `LD` | `number` | 8B | 마지막 피격 시각 (`time()`) |

- **총합**: 키/타입 오버헤드 포함 약 **505 Bytes** (여유 마진 > 510 Bytes).
- **InputAction 매핑**:
  - `BasicAttack`: `LMB` / `J` / `ButtonX`
  - `Skill1` (핫바 1): `Q` / `1` / `ButtonY`
  - `Skill2` (핫바 2): `E` / `2` / `ButtonL1`
  - `Skill3` (핫바 3): `R` / `3` / `ButtonR1`
  - `Skill4` (핫바 4): `F` / `4` / `ButtonL2`
  - `DashAction`: `Space` / `LeftShift` / `ButtonB`
  - `PotionHp`: `Z` / `5` / `DPadLeft`
  - `PotionMp`: `X` / `6` / `DPadRight`

---

## 2. RTBF 준수 DataStore 스키마 (`schemaVersion = 2`)

저장 키: `SNSHero_PlayerProfile_v1` 내 `"User_" .. tostring(userId)` (2번째 반환값 `{ userId }` 메타데이터 유지로 자동 RTBF 삭제 준수). 기존 v1 프로필 로드 시 무손실 자동 마이그레이션 수행.

```lua
type ClassBuild = {
	statAlloc: { str: number, dex: number, vit: number, ene: number },
	skills: { [string]: number },      -- hard points (0..20)
	hotbar: { string },                -- length 4: [Q, E, R, F] skillIds
	activeAura: string?,               -- Paladin / passive aura slot
	presetId: string?,                 -- 선택된 빌드 프리셋 ID
}

type ProfileV2 = {
	schemaVersion: number,             -- 2 (Phase 2-A), 3 (Phase 2-B), 4 (Phase 2-C)
	activeClass: string,               -- 8직업 중 1종
	level: number,
	xp: number,
	gold: number,
	bankGold: number,
	potHp: number,
	potMp: number,
	lucianKills: number,
	towerBestFloor: number,
	altarHp: number,
	altarAtk: number,
	altarCrit: number,
	questStep: number,
	questKills: number,
	-- [Phase 2-A] 직업별 D2 스탯/스킬/핫바 독립 저장 (직업 전환 시 빌드 보존!)
	builds: { [string]: ClassBuild },
	freeResetsUsed: number,
	-- [Phase 2-B 예약]
	equipped: { [string]: ItemInstance },
	inventory: { ItemInstance },       -- 최대 40칸
	sharedStash: { ItemInstance }?,    -- 공용 창고 최대 60칸
	runes: { [string]: number }?,      -- r01..r33 스택
	gems: { [string]: number }?,       -- 35종 보석/해골 스택
	charms: { ItemInstance }?,         -- 인벤토리 패시브 참
	mercenary: { templateId: string, level: number, alive: boolean, equipped: { [string]: ItemInstance } }?,
	-- [Phase 2-C 예약]
	story: {
		currentEp: number,             -- 1..10 (11 = Act 1 완결)
		completedEps: { [number]: boolean },
		relics: { [string]: boolean },
		codexRead: { [number]: boolean },
	}?,
}
```

---

## 3. Phase 2-A 상세 스펙 — D2 코어 엔진 (8직업 · 240스킬 · 4스킬 핫바 · 스탯/전투 공식)

### 3.1 8직업 2D 스프라이트 정규화 및 업로드 목록

원작 `public/dia-assets/classes/<cls>_anim_6x3.webp` (`1536×768`, 6×3 @ 256×256)을 읽기 전용으로 디코드해 3개 클립 시트(`768×512`, 3×2 @ 256×256)로 분할한다. 전체 8직업의 알파 바운딩 박스 실측(`bot=244`) 기반으로 `walk`/`atk`/`idle` 간 시각 스케일 편차 보정값을 자동 산출한다.

| 직업 ID | EN / KO | 상태 | 클립 시트 키 (3종) | 실측 높이(walk/atk/idle) | 정규화 보정 |
|---|---|---|---|---|---|
| `barbarian` | Barbarian / 바바리안 | 업로드 완료 + `53d6a296` Studio 동기화 | `cls_barbarian_{walk,atk,idle}` | 222 / 223 / 227 | `walk: scale=1.16, yOffsetDelta=0.45` |
| `sorceress` | Sorceress / 소서리스 | 업로드 완료 | `cls_sorceress_{walk,atk,idle}` | 204 / 210 / 203 | 기본 `scale=1.0` |
| `amazon` | Amazon / 아마존 | 업로드 완료 | `cls_amazon_{walk,atk,idle}` | 217 / 220 / 216 | 기본 `scale=1.0` |
| `paladin` | Paladin / 성기사 | **Phase 2-A 신규 업로드 (3)** | `cls_paladin_{walk,atk,idle}` | 202 / 208 / 200 | 기본 `scale=1.0` |
| `necromancer` | Necromancer / 강령술사 | **Phase 2-A 신규 업로드 (3)** | `cls_necromancer_{walk,atk,idle}` | 206 / 204 / 204 | 기본 `scale=1.0` |
| `assassin` | Assassin / 암살자 | **Phase 2-A 신규 업로드 (3)** | `cls_assassin_{walk,atk,idle}` | 225 / 208 / 223 | `atk: scale=1.07, yOffsetDelta=0.20` |
| `druid` | Druid / 드루이드 | **Phase 2-A 신규 업로드 (3)** | `cls_druid_{walk,atk,idle}` | 221 / 213 / 219 | 기본 `scale=1.0` |
| `warlock` | Warlock / 악마술사 | **Phase 2-A 신규 업로드 (3)** | `cls_warlock_{walk,atk,idle}` | 211 / 211 / 212 | 기본 `scale=1.0` |

**신규 스킬 아이콘 아틀라스 (8종 업로드 = 240종 스킬 100% 커버)**:
- 각 직업별 30개 스킬 아이콘(`public/dia-assets/skill-icons/<skillId>.png`)을 **직업별 6×5 아틀라스 (`768×640` @ 128×128)** 로 패킹 (`atlas_sk_barbarian`, `atlas_sk_sorceress`, `atlas_sk_amazon`, `atlas_sk_paladin`, `atlas_sk_necromancer`, `atlas_sk_assassin`, `atlas_sk_druid`, `atlas_sk_warlock`).
- `1024×1024` 이하 해상도로 다운스케일 손실 0%.

**신규 투사체 & VFX (11종 업로드)**:
- 투사체(6): `proj_blessed_hammer`, `proj_holy_bolt`, `proj_bone_spear`, `proj_shuriken`, `proj_tornado`, `proj_miasma_orb`
- VFX(5): `vfx_pal_foh_burst`, `vfx_nec_poison_nova`, `vfx_asn_phoenix_burst`, `vfx_dru_hurricane`, `vfx_war_apocalypse`

### 3.2 8직업 3계통 스킬트리 (240종) & 시너지 규칙
- **데이터 모듈**: `ReplicatedStorage/Shared/SkillsData.luau` (원작 `diaSkillsData.ts` + `diaBuildPresets.ts`에서 자동 생성 또는 1:1 이식)
  - 8직업 × 3계통 × 10스킬 = **240개 스킬** (`id`, `nameEn`, `nameKo`, `treeIdx`, `reqLevel`, `col`, `kind`, `element`, `prereqs`, `synergies`, `bonusPerRank`, `castDelay`, `atlasCol`, `atlasRow`, `behavior`).
  - 직업별 핵심 **빌드 프리셋** (각 직업 3~4개 대표 빌드 — 총 28개 원탭 추천 프리셋; 프리셋 적용 시 보유 포인트 범위 내 자동 배분 + 4스킬 핫바 자동 장착).
- **스킬 포인트 & 선행/레벨 규칙**:
  - 포인트 총량: `level + 1` (Lv1 시작 시 기본 액티브 1스킬 Rank 1 + 여유 포인트 1 지급으로 즉시 트리 체험 가능).
  - 투자 조건: `player.level >= skill.reqLevel`, 모든 `prereqs` 랭크 ≥ 1, 현재 `hardRank < 20`.
  - **시너지 공식 (원작 D2 충실)**: `synergyMult = min(3.5, 1 + Σ(min(20, hardRank[synId]) * pctPerRank) / 100)` (`+All Skills`는 시너지 계산 제외).
  - **스킬 위력 배율**: `rankMult = 1 + (effRank - 1) * 0.24 + (reqLevel / 30) * 0.65`, 최종 피해 `basePower * rankMult * synergyMult`.
- **전투 스킬 동작 아키타입 (`behavior`)** — 240종 액티브/소환/오라 스킬을 12종 서버 권위 전투 아키타입으로 매핑해 모든 배운 액티브 스킬이 실제로 발동 가능:
  1. `melee_cleave` (근접 전방 베기/타격 — Bash, Zeal, Smite, Tiger Strike, Fury, Cleave 등)
  2. `whirlwind` (지속 회전 다단히트 — Whirlwind, Hurricane, Blade Shield 등)
  3. `leap_slam` (도약/돌진 충격파 — Leap, Leap Attack, Charge, Dragon Flight)
  4. `teleport` (순간이동 — Teleport, Blade Warp)
  5. `proj_single` (단일/스플래시 투사체 — Fire Ball, Bone Spear, Holy Bolt, Ice Blast, Miasma Bolt 등)
  6. `proj_multi` (다발 부채꼴 — Multiple Shot, Strafe, Teeth, Charged Bolt, Flame Wave, Blade Fury)
  7. `proj_spiral` (회전 궤도 — Blessed Hammer, Tornado, Frozen Orb)
  8. `nova_aoe` (자기 중심 광역 — Frost Nova, Nova, Poison Nova, War Cry, Shock Wave, Ring of Fire)
  9. `target_aoe` (조준 지점 낙하/폭발 — Meteor, Blizzard, Fissure, Corpse Explosion, Fist of the Heavens, Apocalypse, Abyss)
  10. `chain_lightning` (연쇄/관통 번개 — Lightning Fury, Chain Lightning, Lightning Sentry, Miasma Chain)
  11. `buff_aura` (자신/파티 버프·오라 — Battle Orders, Shout, Holy Shield, Fanaticism, Fade, Burst of Speed, Cyclone Armor, Bone Armor, Energy Shield, Werewolf/Werebear)
  12. `summon_burst` (소환수/덫/저주 전술 발동 — Raise Skeleton, Golem, Valkyrie, Lightning Sentry, Hydra, Grizzly, Summon Goatman, Amplify Damage, Lower Resist, Decrepify 등: 전술 타격 + 지속 오라/디버프 버스트)

### 3.3 D2 스탯(STR/DEX/VIT/ENE) & 전투/저항 공식 (`D2Formulas.luau`)
원작 `src/dia/diaD2CombatFormulas.ts`의 핵심 공식을 `ReplicatedStorage/Shared/D2Formulas.luau`로 1:1 이식:
- **스탯 포인트**: `(level - 1) * 5 + 5` (Lv1 시작 시 여유 스탯 5 지급, 레벨업당 +5). 무료 리셋(Lv ≤ 10) / 100G 유료 리셋(Lv > 10) 제공.
- **파생 스탯**:
  - `MaxHP = round((baseHp + invVit*hpPerVit + (lv-1)*hpPerLv + gearHp + skillHp) * boMult + gearVit*hpPerVit)` (별빛 제단 보너스 곱연산 적용)
  - `MaxMP = round((baseMp + invEne*mpPerEne + (lv-1)*mpPerLv + gearMp + skillMp) * boMult + gearEne*mpPerEne)`
  - `AttackRating = round(max(15, dex*5 - 35 + gearAr) * (1 + skillArPct/100))`
  - `Defense = round((floor(dex/4) + gearDef) * (1 + skillDefPct/100))`
  - `BlockChance = clamp(floor(((gearBlock + classBlock + skillBlock) * max(0, dex-15)) / max(1, lv*2)), 0, 75)`
  - `WeaponStatED`: 근접 `STR*1.0%`, 원거리 `DEX*1.0%`, 주문력 `ENE*1.25% + skillSpellPct + fcr*0.35%`
  - `CritChance`: `baseCrit = clamp(5 + dex*0.12 + gearCrit + skillCrit, 0, 85)`, `combined = min(95, baseCrit + (100-baseCrit)*ds/100)`
- **명중/회피/블록 & 4속성 저항**:
  - `HitChance = clamp(round(200 * (AR/(AR+mDef)) * (cLvl/(cLvl+mLvl))), 5, 95)` (스펠은 100% 명중)
  - `EnemyHitChance = clamp(round(200 * (mAR/(mAR+pDef)) * (mLvl/(mLvl+cLvl))), 5, 95)` + `BlockChance` 판정(성공 시 피해 0 + 블록 텍스트!)
  - `4속성 저항 (Fire/Cold/Lightning/Poison)`: 상한 기본 `75%` (최대 `95%`), 하한 `-100%`. 루시안 독성 노바·맹독탄은 `poison`, 진홍 광선·화염은 `fire`, 아르투스 서리 강타는 `cold` 저항 적용!
  - **FCR / IAS / FRW 브레이크포인트**: 직업별 프레임 테이블로 시전 쿨다운·공격 속도·이동 속도 보정.
  - **생명/마나 흡혈(Leech) & 강타(Crushing Blow)**: 물리 적중 시 HP/MP 흡혈 즉시 반영, Crushing Blow 발동 시 현재 HP의 `25%`(일반) / `12.5%`(보스) 추가 피해(원거리 1/2).

### 3.4 모바일 친화적 UI 와이어프레임 (Phase 2-A)

```
┌──────────────────────────────────────────────────────────────────────┐
│ [StatusPanel: 직업·Lv·HP/MP/XP/Gold]          [Stats][Skills][Gear][Town][KR] │
│ [Act 1 Quest Pill]        [Boss HP / Co-op Lobby]                    │
│                                                                      │
│                         HD-2D Isometric World                        │
│                                                                      │
│  (Touch Joystick)                                  [R(S3)] [F(S4)]   │
│                                         [MP]  [E(S2)]                │
│                                         [HP][Dash][Q(S1)]  [ATK]     │
└──────────────────────────────────────────────────────────────────────┘
```

- **TopRightBar (모바일 안전 영역 내 44px 높이)**: `Stats(+N배지)` · `Skills(+N배지)` · `Gear` · `Town` · `EN/KR`
- **Character Stats 모달**:
  - 상단 요약: `STR / DEX / VIT / ENE` + `[+1]` `[+5]` 원탭 버튼 + `[Auto]` 추천 배분 + `[Reset]` (Lv≤10 무료 / 100G)
  - 하단 파생 스탯 그리드: `ATK / Spell% / AR / DEF / Block% / Crit% / FCR / IAS / FRW / Leech / CB%` + **4속성 저항 바**(`Fire / Cold / Light / Poison`)
- **Skill Tree & 4-Hotbar 모달**:
  - 상단: 3계통 탭(`[Tree 1] [Tree 2] [Tree 3]`) + `[Presets]` 빌드 프리셋 원탭 적용 탭 + 잔여 포인트 표시
  - 중단: 현재 4스킬 핫바 프리뷰 (`[Q] [E] [R] [F]`) — 탭하여 장착 슬롯 선택
  - 하단 스크롤 리스트(모바일 터치 ≥48px 행): 스킬 아이콘(128px 아틀라스 슬라이스) + 이름 + `Lv.X/20` + 시너지 보너스% + `[+1]` 버튼 + 액티브 스킬일 경우 `[Q/E/R/F 장착]` 원탭 버튼

---

## 4. Phase 2-B 상세 스펙 (후속 마일스톤 — D2 풀 아이템·제작·용병)

- **아이템 등급 확장**: `normal`, `superior`, `socketed`, `magic`, `rare`, `crafted`, `set`(세트 개수 보너스: Sigon's, Angelic, Cathan's, Tal Rasha's 등), `unique`(Act 1 중심 20+ 핵심 유니크), `runeword`.
- **33종 룬(`r01` El .. `r33` Zod) & Act 1 핵심 룬워드**: Steel, Stealth, Leaf, Malice, Ancient's Pledge, Spirit, Lore, Insight, Rhyme, Strength, Enigma 등 + 35종 보석/해골 + 인벤토리 패시브 참(Small/Large/Grand + Unique Charm).
- **호라드릭 큐브(Horadric Cube) 모달**: 모바일 원탭 레시피 탭 — 룬 업그레이드(3개/2개), 보석 업그레이드(3개), 소켓 부여, 소켓 비우기(Hel), 포션 합성(활력 물약), 매직 리롤(완벽 보석 3개), 오렌지 크래프팅.
- **NPC 도박(Gambling — Balian/Grimli 탭)**: 골드로 미확인 장비 도박 (Unique 2% / Set 3.5% / Rare 16.5% / Magic 78%).
- **공용 창고(Shared Stash — Elwin 금고 확장)**: 60칸 캐릭터/직업 간 아이템·룬·보석 공유.
- **Act 1 용병(Rogue Scout — Fire Arrow + Inner Sight)**: 고용(1200G), 부활(`lv*150G`), 전용 3슬롯(활/투구/갑옷), Server Authority 자동 추종 및 사격 AI.

---

## 5. Phase 2-C 상세 스펙 (후속 마일스톤 — 체험형 Act 1 스토리모드 1~10화)

- **대상 회차**: 원작 `storyCampaign.ts` Act 1 **1화~10화** (`눈보라 아래 두 서약` → `일곱 추적자의 맹세` → `안개 절벽의 피` → `황야에서 자란 아이` → `폭우 속의 유령` → `별을 호흡하는 법` → `배신자들의 천막` → `붉은 갈기의 기수` → `거지 옷의 바람` → `불꽃 궁정의 포로`).
- **비독자 친화적 연출**:
  - 주요 인물 상반신 초상화(`public/hs-assets/upper-hd/` 10종 업로드: Kadan, Aleksandar, Elwin, Gawain, Grimli, Malfuon, Celia, Fenrir, Artus, Lucian)를 표시하는 **2~3줄 짧은 EN/KO RPG 대화창** + 상시 `SKIP` 버튼.
  - 3D 월드 길 안내 빔/바닥 화살표 마커(`Beam` + 목표 NPC/존 거리 표시).
  - 보스전 진입 인게임 대사 컷신 + 클리어 시 영구 **스토리 유물(Relic)** 지급 (`Silver Dagger +3 ATK`, `Bronze Bell +15 HP` 등).
  - 완료한 회차의 핵심 줄거리를 언제든 재열람할 수 있는 **스토리 도감(Story Codex)** 탭.
