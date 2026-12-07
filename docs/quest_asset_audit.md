# SNSHero 퀘스트 타워모드 배경 및 몬스터·스프라이트 리소스 전수 감사 (`quest_asset_audit.md`)

웹툰 『눈히어로 (SNSHero: 엘윈마을과 카단의 여정)』 1~40화 스토리 배경 및 적대 세력 고증에 맞추어 타워모드(아레나) 배경 타일, 몬스터 로스터, 동행·NPC 스프라이트 시트 정비 계획을 정리한 문서입니다.

---

## 1. 에피소드-아레나 배경 타일 매핑 (총 8종)

기존 타워모드는 단순 존(`village`, `forest`, `beach` 등) 매핑에 의존해 붉은 유리 궁전·지하 감옥·검은 늪지 등 실제 웹툰 에피소드 무대와 동떨어진 바닥 타일이 표시되던 문제를 해결하기 위해, 전 40화를 8개 고유 웹툰 배경 타일(`public/quest-assets/arena/floor_*.webp`)로 정밀 매핑했습니다.

| 배경 키 | 타일 파일 | 대응 에피소드 | 웹툰 무대 설명 |
|---|---|---|---|
| `snow` | `arena/floor_snow.webp` | EP 1, 2, 4, 5, 6, 7, 40 | 엘윈 마을 · 북방 설원 · 외나무다리 · 새벽 언덕 |
| `desert` | `arena/floor_desert.webp` | EP 3, 8 | 안개 절벽 · 북부 초원 황야 · 붉은 갈기 유목지 |
| `palace` *(신규)* | `arena/floor_palace.webp` | EP 9, 10, 25, 26, 27, 28, 29 | 붉은 유리 궁전 · 비취 평의회 · 해방 광장 |
| `cave` *(신규)* | `arena/floor_cave.webp` | EP 11, 23, 24 | 지하 고문실 감옥 · 사자왕의 석실 · 용의 석굴 |
| `forest` | `arena/floor_forest.webp` | EP 12, 13 | 두 무덤 사이의 봄 · 에메랄드 고목 숲 |
| `lake` *(신규)* | `arena/floor_lake.webp` | EP 14, 15, 16, 17, 18, 19, 20, 21, 22 | 안개 호수 선착장 · 바람섬 · 칠교항구 · 무인도 |
| `swamp` *(신규)* | `arena/floor_swamp.webp` | EP 30, 31, 32, 33 | 사수문 배수로 · 검은 늪지 · 붕괴하는 성채 외곽 |
| `abyss` | `arena/floor_abyss.webp` | EP 34, 35, 36, 37, 38, 39 · 무한의 탑 | 성채 첨탑 · 별빛 서고 · 파멸의 제단 · 카오스 시련 |

---

## 2. 비(非)웹툰 몬스터 제거 및 웹툰 적대 세력 로스터 정비

기존 BrowserQuest 유산 동물형 몬스터(`crab` 꽃게, `frostwolf` 여우/늑대, `rat` 쥐, `bat` 박쥐, `snake` 뱀, `goblin` 해적 고블린)를 `storyCampaign.ts` 전 40화 및 `rpgData.ts` 폴백/필드 스커미시 풀에서 완전히 제거하고, 웹툰 세계관 적대 세력으로 전면 교체했습니다.

| 제거된 비고증 몬스터 | 대체된 웹툰 적대 세력 (`MobKind`) | 적용 구역 |
|---|---|---|
| `frostwolf`, `rat` | `crimsonraider` (적색 토벌대 기수), `palaceguard` (왕궁 친위병) | 제1장 북방 설원·황야 |
| `goblin` | `crimsonraider`, `skeleton2` (저주받은 기사병), `corsair` (해적 수적단) | 제1~2장·제7장 |
| `bat`, `snake` | `managolem` (마나 골렘), `mistassassin` (안개 암살단), `spectre` (원혼) | 제3장 감옥·제6~7장 늪/암살 |
| `crab` (꽃게) | `corsair` (칠교·심연 수적단), `managolem`, `eye` (심연의 감시자) | 제3~5장 호수·해협·바람섬 |

---

## 3. 전 캐릭터 스프라이트 시트(`4×2`) 및 동행/헤르쿨 일원화 계획

- **EP 2 헤르쿨 (`hercul_spar`)**: 기존 3등신 SD(chibi) 스프라이트를 폐기하고 대화창 포트레이트(`public/quest-assets/webtoon/portraits/hercul_v2.webp`)와 동일한 **7등신 웹툰 순례자 헤르쿨 4×2 스프라이트 시트** 및 `actors/hercul_spar.webp`로 통일.
- **동행 3인방 (`companion_celia`, `companion_ignis`, `companion_grimli`)**: 8컷 전체 높이·발끝 기준선·보행 리듬이 일관된 **4×2 시트 재구축** + `engine.ts` / `arenaEngine.ts` **히스테리시스·방향 데드존·보행 유지 타이머(`240ms`)** 적용으로 추적 중 깜박임 현상 근절.
- **핵심 스토리 NPC 9종 (`aiForged: false` → `aiForged: true` 승격)**: `aleksandar`, `gawain`, `villagegirl`, `guard`, `ysela`, `beachnpc`, `king`, `sorcerer`, `agent` 전원을 순수 `#00FF00` 크로마키 4×2 다관절 애니메이션 시트로 재생성하여 `forge_webtoon_sprites.py`에서 일괄 매팅·정규화 및 `actors/*.webp` 동기화 수행.
