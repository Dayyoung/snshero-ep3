# Intent: `/game` 전 캐릭터·몬스터·보스·NPC 세계관 통폐합 및 젤다 풍 3등신 8×3 스프라이트 전면 리빌드

- **확정 일시**: 2026-12-12 08:18 KST
- **대상 프로젝트**: `/Users/dayyoung/project/snshero` (`/game` · `src/quest/**`)

---

## 1. 목표 (Why / Outcome / User)
- **Why now**: 카단(`kadan_8x3.webp`), 실리아(`celia_8x3.webp`), 이그니스(`ignis_8x3.webp`), 그림리(`grimli_8x3.webp`) 4인 주역에 적용한 **젤다의 전설 풍 ~2.8~3등신 치비 8×3 스프라이트**가 게임 분위기와 높은 통일감을 이루어, 기존 71종 구버전 시트(`BrowserQuest` 잔재 + 에피소드 대타)를 모두 세계관 기반 로스터로 단순화하고 동일 화풍으로 100% 통일하려 함.
- **Outcome**: `/game`(오픈월드 필드, 40화 스토리 캠페인, 타워모드, 공성전, 월드 레이드 3종)의 모든 적·보스·조연·NPC를 **총 ~33종(기완료 주역 4종 + 신규 29종)** 으로 단순화 통폐합하고, 구버전 비세계관 키(`nyan`, `octocat`, `rick`, `coder`, `scientist`, `agent`, `rat`, `crab`, `bat`, `goblin`)를 인게임에서 완전 제거·교체한다.
- **User**: `/game` 플레이어(데스크톱·모바일 한/영) 및 『눈히어로(카단의 여정)』 웹툰·웹소설 독자.

---

## 2. 확정 로스터 (~33종 체제 = 기존 4종 + 신규 29종)

### A. 전투 일반 / 정예 몬스터 (8종)
1. `crimsonraider` — 붉은 유리 토벌병 (북방 설원·황실 토벌군 기본 병사)
2. `palaceguard` — 황실 근위병 (궁정·요새 중갑병)
3. `frostwolf` — 혹한의 서리늑대 (설원·북방 야생 맹수, 기존 `crimsonraider` 대타 해제)
4. `managolem` — 비전 마나골렘 (고대 마력 동굴·유적 거석 병기)
5. `mistassassin` — 안개 암살자 / 독충 계열 정예 (어둠의 늪·안개 암살단)
6. `corsair` — 심연 해적·수적 (안개 호수·바람의 섬 약탈자)
7. `wizard` — 흑술사·사령술사 (붉은 안개·심연 술사 계열)
8. `spectre` — 심연 망령·마안 (검은 늪·심연 망령 계열)
> 공성전(`getSiegeArenaConfig`)의 기존 `skeleton`/`skeleton2`/`goblin`/`ogre` 잔재도 위 세계관 8종(및 데스나이트)으로 통폐합.

### B. 주요 보스 + 월드 레이드 (12종)
1. `boss_artus` — 토벌대장 아르투스 (붉은 망토 기사장 · EP01 등)
2. `deathknight` — 죽음기사 아르투스 (타락한 칠흑 갑옷 · EP07/21/28/35/37/39, 공성 보스)
3. `boss_gorgo` — 메두사 고르고 (뱀 머리카락 여전사 · EP05/11)
4. `boss_arachne` — 독거미 여왕 아라크네 (거미 다리·자색 맹독 여왕 · EP15/27/29)
5. `boss_belphegor` — 마신 벨페고르 (화염·파멸 대악마 · EP03/33/34)
6. `boss_leviathan` — 심연용 리바이어던 (심해 비늘 리바이아탄 · EP20)
7. `boss_morgana` — 환각마녀 모르가나 (자색 환각 마녀 · EP32)
8. `boss_gandar` — 사령술사 간다르 (백발·해골 지팡이 흑술사 · EP23/31/36)
9. `abyssal_lucian` — 심연화신 루시안 (EP38 최종 심연 보스)
10. `raid_flame_dragon` — **[월드 레이드]** 고대 화염룡 이그니온 (젤다 풍 치비 거대 보스)
11. `raid_iron_golem` — **[월드 레이드]** 강철 거대전투골렘 (젤다 풍 치비 거대 보스)
12. `raid_cyclops_giant` — **[월드 레이드]** 거대 외눈 거인 사이클롭스 (젤다 풍 치비 거대 보스)

### C. 스토리 조연 & 마을 NPC (9종)
1. `aleksandar` — 성기사 알렉산다르 (EP01 플레이어/영웅)
2. `hercul_spar` — 대스승 헤르쿨 (EP02/23/38/40 플레이어/스승)
3. `gawain` — 맹인 검사 가웨인 (EP03/05/33 플레이어/스승)
4. `ysela` — 이셀라 (EP11/14 스토리 조연)
5. `villagegirl` — 엘윈(카단의 어머니) & 마을 소녀 공용
6. `villager` — 엘윈 마을 주민·상인·뱃사공·길가메시(유년기/소년) 공용
7. `sorcerer` — 대현자 말퓨온 / 왕국 연금·현자 공용
8. `kaze` — 밀정/항해사 카제 (`agent`/`coder`/`rick` 대체, 모험가 정찰병)
9. `king` — 노장 레오나르 / 국왕 에올루스 / 수호기사 발리안 계열 지휘관 (`palaceguard`/`guard` 연동)

---

## 3. 기술 규격 & 성공 기준 (Success / Constraint)
- **제작 파이프라인**:
  - Google Flow `https://flow.google.com/project/cc5830fc-ffd9-4f7d-a544-47b9d4a8e5f8` (`Nano Banana 3`, `8:1`, `2K`, 사고 수준 `높음`, `x1`)
  - 각 개체마다 **걷기(8f) → 공격(8f) → 대기(8f)** 순으로 생성(걷기 시트를 기준 레퍼런스로 첨부해 24프레임 화풍/비율 일관성 유지)
  - `#00FF00` 크로마키 외곽선 플러드필 제거 + 디스필 + 미세 도트 정리 후 `public/quest-assets/snshero/hd-sprites/<id>_8x3.webp` (`2048×768`, `256×256`/셀) 내보내기
- **코드 반영 범위**:
  - `src/quest/storyCampaign.ts`: 1~40화 에피소드별 몬스터/보스/NPC를 위 33종 로스터에 맞게 리스트업 및 재매핑 (`docs/` 에피소드별 몬스터/적 매핑 리스트 문서화 포함)
  - `src/quest/rpgData.ts`: 타워모드·무한의 탑·필드 소탕전·공성전(`getSiegeArenaConfig`) 풀 갱신 및 `OFF_THEME_MOB_REPLACEMENT` 정리
  - `src/quest/openWorldData.ts`, `src/quest/elwinHubData.ts`: 비세계관 NPC(`rick`, `nyan`, `octocat`, `coder`, `scientist`, `agent`) 제거 및 신규 9종 NPC 매핑
  - `src/quest/assets.ts`, `src/quest/worldRaidBoss.ts`: 신규 `*_8x3.webp` 및 젤다 풍 레이드 보스 3종 시트 연동(기존 세이브 호환성 및 한/영 UI 유지)
- **검증 및 커밋**:
  - `npm run build` 통과 + Playwright 데스크톱(`1280×800`)·모바일(`390×844`) 실측(신규 시트 HTTP 200, 에러 0건)
  - 로컬 `git commit`까지만 수행(`git push` 금지), `WORK_LOGS.md` 누적 기록

---

## 4. 하지 않을 것 (Out of Scope)
1. 이미 완료된 주역 4인(`kadan_8x3.webp`, `celia_8x3.webp`, `ignis_8x3.webp`, `grimli_8x3.webp`) 재수정/재생성 금지.
2. UI 초상화(`upper-hd/` 컷아웃·`actor-portraits.json`), 무기/방어구/스킬 VFX 아이콘, 월드/타워 바닥 타일 교체 제외.
3. 40화 스토리 대사 개편 및 전투 데미지·스킬 밸런스 수치 개편 제외(외형/로스터 매핑 정리만 수행).
4. `/stone.html` 및 `/game.html` 하스스톤 카드 게임 영역 일체 수정 금지.
