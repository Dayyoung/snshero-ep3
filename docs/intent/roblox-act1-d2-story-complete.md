# 의도서: SNSHero 로블록스 Act 1 완전판 (디아블로2 풀 RPG 엔진 + 체험형 스토리모드) 및 후속 확장 계획

- **확정 일시**: 2026-12-31 21:14 KST
- **선행 의도서**: `docs/intent/roblox-25d-rpg-master.md` (Phase 0~1 Act 1 프로토타입 완료, `dev` 커밋 `53d6a296`, Studio `SNS 영웅` `placeId: 88722971919906` / `universeId: 10797348592`)
- **대상 프로젝트**: `/Users/dayyoung/project/snshero` (로블록스 전용 작업 공간 `roblox/` 분리 관리; 기존 웹 소스 `src/`·`public/` 읽기 전용 참조)
- **원작 핵심 참조 파일 (읽기 전용)**:
  - 디아블로2 RPG 엔진: `src/dia/diaSkillsData.ts`, `src/dia/DiaSkillTreePanel.tsx`, `src/dia/diaD2CombatFormulas.ts`, `src/dia/diaItemsData.ts`, `src/dia/diaD2UniquesSetsRunewords.ts`, `src/dia/diaD2ConsumablesAndRunes.ts`, `src/dia/diaDropEngine.ts`, `src/dia/diaD2MercenaryAndWorld.ts`, `src/dia/diaBuildPresets.ts`
  - 8직업 2D 스프라이트: `public/dia-assets/classes/{amazon,assassin,barbarian,druid,necromancer,paladin,sorceress,warlock}_anim_6x3.webp`
  - 스토리 캠페인 & 초상화: `src/quest/storyCampaign.ts`, `src/quest/storyNarrative.ts`, `src/quest/episodeWorldSpots.ts`, `public/hs-assets/upper-hd/**`

---

## 1. 목표 (Outcome / Why)

- **Outcome**: 검증이 끝난 Act 1 HD-2D 프로토타입 위에, **① 원작(`/project/snshero`)의 디아블로2 풀 RPG 시스템 전체**와 **② 소설을 안 읽은 유저도 플레이만으로 카단의 서사를 자연스럽게 이해할 수 있는 체험형 Act 1 스토리모드(1~10화)**를 우선 완성(**Act 1 완전판 = Phase 2**)한다. 이후 검증된 풀 엔진 위에 **Act 2~4(11~40화) 및 멀티 엔드게임(월드 레이드·공성전·콜로세움)**을 순차 확장한다.
- **Why now**:
  - Act 1 HD-2D 4존 월드, Server Authority 전투, 보스·타워 협동, 5종 존 OST + 12종 SFX 오디오, RTBF DataStore 파이프라인의 프로토타입 검증이 완료되었고,
  - 원작 `src/dia/`(8직업·스킬트리·전투공식·유니크/세트/33룬·룬워드·호라드릭 큐브·용병)와 `src/quest/storyCampaign.ts`(40화 서사), 그리고 **8직업 전체 2D 스프라이트 시트**가 이미 완비되어 있다.
  - 순서 A 전략(Act 1에서 D2 풀 엔진 + 체험형 스토리 엔진을 먼저 완성)으로 기반을 확정해야 Act 2~4 및 엔드게임 확장 시 재작업 없이 콘텐츠를 일관되게 쌓아 올릴 수 있다.

---

## 2. 대상 유저 (User)

- 로블록스 플랫폼의 글로벌 **모바일(스마트폰·태블릿) 및 PC** 플레이어(**영어 기본 + 한국어 로컬라이제이션 지원**).
- 원작 소설/웹툰을 전혀 읽지 않은 신규 유저라도 게임 플레이만으로 카단의 여정(Act 1~4)을 자연스럽게 이해하고, 디아블로2 특유의 빌드 구성·파밍·룬워드 제작의 깊이를 모바일에서도 쾌적하게 즐길 수 있는 유저층.

---

## 3. 완료 기준 (Success — Act 1 완전판 / Phase 2)

### (A) 디아블로2 풀 RPG 엔진 100% 이식 (원작 데이터·공식 충실 + 모바일 친화적 UI)
1. **8직업 전체 & 3계통 스킬트리 (`Phase 2-A`)**:
   - **8직업**: 바바리안, 소서리스, 아마존, 팔라딘, 네크로맨서, 어쌔신, 드루이드, 워록 (원작 2D 스프라이트 시트 정규화·업로드 및 대기/이동/공격 스케일 일관성 보장 — 기존 카단 `barbarian` 보정 Studio 반영 포함).
   - 직업별 **3계통 스킬트리 · 스킬 포인트 · 시너지 보너스 · 빌드 프리셋** 이식.
   - **전투 핫바 4스킬 자유 장착**: 스킬트리에서 배운 액티브 스킬 중 원하는 4개를 Q/E/R/F(모바일 터치 버튼 4개)에 자유롭게 배치·교체 가능.
2. **D2 스탯 & 전투 공식 (`Phase 2-A`)**:
   - 레벨업 시 **힘(STR) / 민첩(DEX) / 체력(VIT) / 에너지(ENE)** 스탯 포인트 배분(무료/골드 스탯·스킬 리셋 포함).
   - **4대 속성 저항(화염/냉기/번개/독)**, 명중/회피/방어/블록, FCR(시전 속도)/IAS(공격 속도), 생명·마나 흡혈(Leech), 강타(Crushing Blow)/치명타 등 `diaD2CombatFormulas.ts` 핵심 공식 서버 권위 반영.
3. **D2 풀 아이템·제작·용병 시스템 (`Phase 2-B`)**:
   - **아이템 등급 전체**: 일반(Normal) / 매직(Magic) / 레어(Rare) / **유니크(Unique)** / **세트(Set, 세트 개수 보너스)** / **소켓(Socketed)** 장비.
   - **33종 룬 & 룬워드**, 보석(Gem)·주얼(Jewel)·참(Charm, 인벤토리 소지 패시브 보너스).
   - **호라드릭 큐브(Horadric Cube)** 원탭 조합 레시피(룬 업그레이드, 소켓 부여, 리롤, 포션 합성 등).
   - **NPC 도박(Gambling)**, **공용 창고(Shared Stash — 캐릭터/직업 간 아이템 공유)**, **Act 1 용병(Mercenary)** 고용·자동 전투 AI·용병 장비 장착 및 부활.
   - **모바일 친화적 UX**: PC 테트리스 격자 대신 카테고리/탭형 슬롯 리스트 인벤토리 + 원탭 소켓 삽입/큐브 조합/장비 비교 팝업.

### (B) 체험형 Act 1 스토리모드 (1~10화) (`Phase 2-C`)
1. **비독자 친화적 HD-2D 스토리텔링**:
   - 주요 인물 상반신 초상화(`PORTRAITS`)가 표시되는 **2~3줄 짧은 EN/KO RPG 대화창** (긴 텍스트 나열 금지).
   - 퀘스트 목표 지점 **길 안내 화살표/월드 마커** 및 진행 단계 자동 저장.
   - 필드·보스전 진입 시 핵심 서사 포인트를 전달하는 **인게임 연출 이벤트/보스 대사 컷신**.
   - 모든 대화/연출은 언제든 `SKIP` 가능하며, 완료한 1~10화 핵심 줄거리를 언제든 다시 볼 수 있는 **스토리 도감(Story Codex)** 제공.
2. **Act 1 서사 완결성**:
   - 소설을 읽지 않은 플레이어가 Act 1(1~10화)을 완료하면 **엘윈 마을 집결 → 북방 설원 위기 → 붉은 유리 궁정 잠입 → 재상 루시안의 음모와 격파**까지의 핵심 서사를 자연스럽게 이해할 수 있어야 함.

### (C) 기술·품질 검증 및 Studio 반영
- PC(`1280×800`) + 모바일 Device Simulator(`Samsung Galaxy A06`, `iPhone 17 Pro`, `CoreUISafeInsets`) + 한/영 양방향 실시간 Playtest 통과 및 콘솔 에러 `0건`.
- **Server Authority 1024-byte HRP 속성 한도 엄수** (스킬트리·저항·룬워드·참·용병 등 대용량 상태는 서버 메모리 + `ProfileState` 리모트 동기화로 관리하고, HRP 속성은 전투 시뮬레이션 필수 압축 벡터만 유지).
- Roblox Studio(`SNS 영웅`, `placeId: 88722971919906`) 클라우드 저장 완료 및 `dev` 브랜치 로컬 커밋.

---

## 4. 제약 조건 (Constraint)

1. **기존 웹 프로젝트 완전 보호 & Git 규칙**:
   - 기존 웹 게임 소스(`src/`, `public/`, `game.html` 등)는 읽기 전용 참조만 하며 절대 수정하지 않는다.
   - 모든 로블록스 설계서·Luau 스크립트·에셋·Blender 파일은 `roblox/` 폴더와 `dev` 브랜치에만 격리 관리하며, 자동 `git push`는 금지한다.
2. **Act 1 완전판까지 100% 무료 (무과금·비-P2W)**:
   - Robux 결제, GamePass, Developer Products, P2W 요소를 넣지 않고 게임 완성도와 리텐션 검증에 집중한다. (선택적 비-P2W 코스메틱/창고 확장은 후속 Phase 5 검토)
3. **Roblox 최신 공식 API 및 플랫폼 정책 준수**:
   - Server Authority, Input Action System, 최신 Audio API(`AudioPlayer`+`Wire`), RTBF 준수 `DataStore`(`User_{UserId}` + `{UserId}` 메타데이터) 표준을 준수한다.
   - 외부 `snshero.com` 직접 링크 및 외부 계정 연동을 금지한다.
4. **모바일 우선 UI & HD-2D 비주얼 일관성**:
   - PC 테트리스 격자 인벤토리·10키 단축바를 억지로 복제하지 않고 모바일 원핸드/터치에 최적화된 탭/리스트/4스킬 핫바 UI를 유지한다.
   - 캐릭터·몬스터·보스·용병은 기존 SNSHero 2D 스프라이트, 3D 환경/소품은 Blender + Roblox Studio HD-2D 화풍을 유지한다.

---

## 5. 하지 않을 것 (Out of scope)

### 이번 Act 1 완전판(Phase 2) 구현 제외 — 후속 로드맵(Phase 3~5)으로 배치
- **Act 2 ~ Act 4 (11~40화) 지역·보스·스토리**: 심연용 리바이어던(Act 2), 반역 맹장 바르가스트(Act 3), 심연화신 루시안(Act 4) 및 각 Act 전용 필드/던전.
- **대규모 멀티 엔드게임 확장**: 월드 레이드 보스, 월드 공성전, 엘윈 콜로세움 PvP.
- **선택적 비-P2W 수익화**: 코스메틱 스킨, 추가 창고 탭 등.

### 영구 제외 (로블록스 컨버전 범위 밖)
- **웹 원작 마을 경영 시스템**(`townManagement.ts`) 및 **110종 웹 미니게임**(`src/quest/standalone/`).
- **AI TTS 음성 더빙** 및 게임 내 **대용량 웹툰 이미지 슬라이드쇼 삽입** (로딩·모더레이션 부담 및 액션 템포 저하 방지).
- **PC 디아블로2 테트리스 격자 인벤토리** 및 **8~10개 동시 단축키 강제 UI**.
- **캐릭터·몬스터·용병의 풀 3D 블렌더 모델링·리깅** (HD-2D 2D 스프라이트 원칙 유지).
- **웹 `snshero.com` 계정/세이브 연동**, **기존 웹 소스코드 수정**, **자동 원격 `git push`**.

---

## 6. 전체 향후 마일스톤 로드맵

| 단계 | 마일스톤 | 핵심 범위 |
|---|---|---|
| **Phase 2-A** | **D2 코어 엔진 (8직업 · 스킬트리 · 스탯/전투공식)** | 나머지 5직업 2D 스프라이트 정규화·업로드 + 카단 스케일 보정 Studio 반영 + 8직업 3계통 스킬트리/시너지 + 4스킬 자유 장착 핫바 + STR/DEX/VIT/ENE 스탯 & D2 전투/저항 공식 |
| **Phase 2-B** | **D2 풀 아이템 · 제작 · 용병** | 유니크/세트/소켓/33룬·룬워드/보석/참 + 호라드릭 큐브 원탭 조합 + NPC 도박 + 공용 창고 + Act 1 용병 고용/AI/장비 |
| **Phase 2-C** | **체험형 Act 1 스토리모드 (1~10화)** | 상반신 초상화 RPG 대화창(EN/KO) + 길 안내 마커 + 필드/보스 인게임 연출 컷신 + SKIP & 스토리 도감 → **Act 1 완전판 완성 및 Studio 검증/저장** |
| **Phase 3** | **Act 2 ~ Act 3 확장 (11~30화)** | 심연용 리바이어던(Act 2) & 반역 맹장 바르가스트(Act 3) 3D 지역/보스/스토리 캠페인/전용 드랍 테이블 (필요 시 `TeleportService` 멀티-플레이스 분리 검토) |
| **Phase 4** | **Act 4 완결 (31~40화)** | 심연화신 루시안(Act 4) 최종장 지역/보스/엔딩 서사 & 악몽/지옥(Nightmare/Hell) 난이도 |
| **Phase 5** | **멀티 엔드게임 & 라이브 운영** | 월드 레이드 보스, 월드 공성전, 엘윈 콜로세움 PvP, 시즌 랭킹 및 비-P2W 코스메틱/창고 확장 |
