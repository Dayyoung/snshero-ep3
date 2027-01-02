# SNSHero Triple-AAA Hourly Upgrade Log

매시간 진행되는 SNSHero 트리플AAA 고도화 사이클의 누적 작업 기록입니다. 모든 작업은 단일 영구 개발 브랜치(`dev`)에 로컬 커밋되며, 사용자의 명시적 배포 승인(`@deploy-snshero`) 시 `main`으로 일괄 병합·배포합니다.

## AAA-001 — Combat Kinesthetics, Audio Foley & Visual Juice Overhaul
- **날짜**: 2026-12-28
- **브랜치**: `feat/aaa-001-combat-juice`
- **분야**: Gameplay Feel & Combat Kinesthetics / Audio-Visual Feedback (`/game`)
- **UI 클러터 준수**: 신규 버튼·모달·배지·장황한 설명 **0건** (순수 캔버스·오디오·햅틱 레벨 디에제틱 피드백)
- **접근성 준수**: `prefers-reduced-motion` 완전 존중 (카메라 흔들림·리코일·히트스톱·스프링 팝인·비네트 자동 억제)

### 주요 개선 내역
1. **오픈월드 엔진(`src/quest/engine.ts`) AAA 타격감 시스템 구축**
   - 아레나 엔진에만 존재하던 방향성 카메라 반동(`triggerFieldCamKick`), 감쇠 카메라 쉐이크(`triggerFieldShake`), 크리티컬·보스 처치 마이크로 히트스톱(`triggerFieldHitstop`)을 오픈월드 메인 루프 및 렌더러에 통합.
   - Zero-GC 상한 풀링 기반 월드 스페이스 임팩트 스파크(`fieldSparks`, 최대 64) 및 확장 충격파 링(`fieldShockwaves`, 최대 12) 추가.
   - 거대 월드 레이드 보스 타격/치명타/토벌, 플레이어 피격, PK 결투, 산타/레인보우 고블린 타격·처치, 대시(출발·도착 바람 스파크+방향 반동), 필드 스킬 시전에 즉각적인 시청각·촉각 피드백 연결.
   - 오픈월드 플로팅 대미지/골드 텍스트를 스프링 팝인 스케일 + 이즈아웃 궤적 + 치명타 굵은 외곽선 강조로 업그레이드.
   - 전투/레이드 중 체력 30% 이하일 때 화면 가장자리가 은은하게 맥동하는 저체력 위험 비네트 및 피격·치명타 엣지 글린트 추가.
2. **아레나·타워 엔진(`src/quest/arenaEngine.ts`) 전투 손맛 고도화**
   - 플로팅 대미지 숫자(`ArenaFloatingNum`)에 `maxLife` 기반 이즈아웃 상승 궤적과 스프링 오버슈트 팝인 애니메이션 적용.
   - 2.4초 연속 처치 윈도우(`killStreakCount`)를 추적해 연속 킬 시 처치 효과음 피치가 자연스럽게 상승하도록 연동(UI 배지 없음).
   - 보스·엘리트 처치 시 확장 충격파 링(보스는 골드·크림슨 이중 링)과 모바일 햅틱(`navigator.vibrate`, 180ms 스로틀) 추가, 치명타 및 플레이어 피격 햅틱 보강.
   - 전투 중 체력 28% 이하 시 디에제틱 저체력 심박 크림슨 비네트 추가.
3. **프로시저럴 오디오 엔진(`src/quest/audio.ts`) 및 타입(`src/quest/types.ts`)**
   - `playCombatFoley(kind, pitchScale)`에 클램프된 동적 피치 스케일링(`0.78~1.28`) 지원 추가 — 연속 처치 시 음정 상승, 거대 레이드 보스 타격/처치 시 중후한 저음 무게감(`0.85~0.88`) 구현.
   - `FloatingText` 인터페이스에 선택적 `isCrit?: boolean` 필드 추가.

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-002 — Living World Atmosphere, Volumetric Lighting & Zero-Emoji Visual Polish
- **일시 (KST)**: 2026-12-28 16:21
- **브랜치**: `feat/aaa-002-world-atmosphere-polish` (→ `dev` 통합)
- **분야**: Design & Polish — 비주얼·대기 연출·라이팅·Zero-Emoji 아이콘 통일 (`/game`)
- **안티-클러터 검토**: 신규 버튼·모달·배지·설명 문구 **0건**. 기존 51개 `/game` TSX 파일에 남아 있던 비일관 유니코드 기호/이모지(`★`, `✓`, `○`, `⚜`, `✦`, `☽`, `⚡`) 10건을 전부 `lucide-react` 벡터 아이콘으로 대체해 Zero-Emoji 100% 달성.
- **접근성·성능 준수**: `prefers-reduced-motion` 시 애니메이션 부유 입자·햇살·구름 그림자 자동 억제, Zero-GC 결정론적 수학 렌더링 및 아레나 `perfTier === 'low'` 자동 제외.

### 주요 개선 내역
1. **오픈월드 대기·볼류메트릭 라이팅 연출 (`src/quest/engine.ts`)**
   - 낮 시간대(`06:30~18:12`, 맑음/바람) 지형 위로 천천히 흐르는 부드러운 구름 그림자 4레이어 추가.
   - 여명(`05:36~08:36`) 및 골든아워(`16:00~19:12`)에 대각선으로 스며드는 볼류메트릭 햇살(God Rays) 3줄기 추가.
   - 낮 맑음/바람 시간대 황금빛 꽃가루 입자(18개) 및 야간(`18:48~05:30`) 에메랄드-골드 발광 반딧불이(22개, 사인파 호흡 광원) 추가.
   - 오픈월드 화면 가장자리에 시선을 영웅과 웜 파치먼트 HUD로 자연스럽게 모으는 초미세 시네마틱 깊이 비네트 추가.
2. **아레나·타워 전장 대기 깊이 강화 (`src/quest/arenaEngine.ts`)**
   - 아레나 화면 가장자리 시네마틱 깊이 프레이밍 비네트 추가.
   - `perfTier`에 따라 자동 조절되는 전장 부유 불씨/아케인 입자(High 18개, Balanced 11개, Low 자동 비활성화; 공성/무한타워/콜로세움은 따뜻한 주황·황금 불씨, 일반 전장은 파치먼트 골드 입자) 추가.
3. **Zero-Emoji 100% 완결 (`ElwinFacilityModals.tsx`, `QuestItemArt.tsx`, `QuestLibraryPage.tsx`)**
   - 세트 보너스 UI의 `★`/`✓`/`○`를 `Crown`/`Check`/`Circle` 아이콘으로 교체.
   - 신화 장비 문양(`MYTHIC_ICON_SYMBOL`: `⚜`/`✦`/`☽`/`⚡`)을 `Shield`/`Sparkles`/`Moon`/`Zap` 벡터 아이콘으로 교체.
   - 도서관 회차 완결 장식(`✦`)을 `Sparkles` 아이콘으로 교체해 전체 51개 `/game` TSX 파일 잔존 이모지·기호 0건 달성.

### 수정 파일
- `src/quest/engine.ts`
- `src/quest/arenaEngine.ts`
- `src/quest/components/ElwinFacilityModals.tsx`
- `src/quest/components/QuestItemArt.tsx`
- `src/quest/standalone/QuestLibraryPage.tsx`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)
- Zero-Emoji 전수 감사(51개 TSX): 0건 통과

## AAA-003 — Elemental Skill Synergies & Build Resonance System
- **일시 (KST)**: 2026-12-28 17:24
- **브랜치**: `feat/aaa-003-skill-synergy-progression`
- **분야**: Systems & Progression — 원소·스킬 공명 시너지 및 스마트 레벨업 빌드크래프트 (`/game`)
- **안티-클러터 검토**: 신규 모달·탭·버튼·HUD 위젯 **0건**. 기존 3카드 레벨업 선택지에 시너지 해금 가중치·배지·요약을 통합하고, 여러 카드에 동시에 `recommended`가 뜨던 중복 추천 버그를 단일 추천으로 정리. 인벤토리 스탯 카드 하단에는 공명이 활성화된 경우에만 한 줄 요약 표시.
- **데이터 호환성**: 기존 `localStorage` 세이브(`activeSkills`, `passiveSkills`)에서 실시간 파생 계산 — 마이그레이션 불필요, 100% 하위 호환.

### 주요 개선 내역
1. **6종 로어 기반 원소·스킬 공명 시너지 (`src/quest/rpgData.ts`)**
   - `QUEST_SKILL_SYNERGIES` 및 `getActiveSkillSynergies` 추가:
     - **성진 공명 (Astral Overdrive)**: 성진 수호구 선회 + 마나 순환 → 공격력 +12%, 쿨감 +10%, MP 재생 +2.5
     - **질풍 연쇄 (Tempest Barrage)**: 실리아의 질풍탄 + 신속 연격 → 공속 +0.35, 치명타 +8%, 이속 +10
     - **홍련 초신성 (Crimson Supernova)**: 타오르는 화염 고리 + 약점 간파 → 공격력 +10%, 치명타 +8%, 치명피해 +35%
     - **강철의 수호자 (Iron Juggernaut)**: 그림리의 대지 타격 + 엘윈의 활력 → 최대 HP +18%, 방어 +14, 흡혈 +3%
     - **서리 폭풍 (Glacial Surge)**: 엘윈 서리 고리 + 성진호흡 증폭 → 공격력 +15%, 방어 +8, HP 재생 +2
     - **뇌전 흡수 (Storm Siphon)**: 하늘의 연쇄 낙뢰 + 전투 흡혈 → 흡혈 +5%, 공속 +0.25, 이속 +12
   - `computeHeroTotalStats`에 `activeSynergies` 계산 및 스탯 합산 통합 (오픈월드·월드 레이드·아레나·무한타워·공성·콜로세움 전 모드 자동 적용).
2. **스마트 시너지 추천 레벨업 선택지 (`src/quest/rpgData.ts`)**
   - `pickLevelUpSkillChoices`에서 플레이어가 한쪽 스킬을 이미 보유한 경우 짝이 되는 시너지 스킬의 등장 가중치를 1.85배로 상향하고 `시너지 해금 / SYNERGY` 배지와 발동 공명명을 표시.
   - 3개 카드 중 시너지 해금 카드를 최우선으로 단 1개만 `recommended`로 강조하도록 정보 위계 정리.
3. **아레나 인게임 공명 발동 디에제틱 연출 (`src/quest/arenaEngine.ts`)**
   - `resolveLevelUpChoice`에서 새 공명이 해금되는 순간 황금 충격파 링(반경 138px), 18개 황금 스파크, `level_up` 오디오 폴리, 마일스톤 카메라 쉐이크, 모바일 햅틱(22ms), 영웅 머리 위 플로팅 콜아웃(`공명 발동: ...` / `SYNERGY: ...`) 실행.
4. **인벤토리 스탯 카드 한 줄 통합 (`src/quest/components/InventoryModal.tsx`)**
   - 활성화된 시너지가 있을 때만 장착 장비 스탯 카드 하단에 `Sparkles` 아이콘과 함께 활성 공명 목록을 한 줄로 표시(Zero-Emoji, 한·영 지원).

### 수정 파일
- `src/quest/rpgData.ts`
- `src/quest/arenaEngine.ts`
- `src/quest/components/InventoryModal.tsx`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-004 — Viral Victory Challenge Loop, Webtoon/Webnovel Deep-Link Bridge & Multilingual SEO Overhaul
- **일시 (KST)**: 2026-12-28 18:22
- **브랜치**: `dev`
- **분야**: Growth & Marketing — 바이럴 도전장 공유 루프, 웹소설·웹툰 딥링크 브릿지 및 다국어 SEO/OG 메타 고도화 (`/game`)
- **안티-클러터 검토**: 상시 HUD 버튼·플로팅 위젯·별도 공유 모달 **0건**. 승리 후 자연스러운 성취 피크 순간(아레나 전리품 요약 모달·에피소드 클리어 모달의 기존 보조 액션 행)에만 웜 파치먼트 `44×44px+` Zero-Emoji(`lucide-react` `Share2`/`Check`) 공유 버튼을 자연스럽게 녹여냈으며, 반복 사냥(앵벌 제단) 중에는 자동 숨김 처리.
- **데이터 호환성**: 기존 `localStorage` 세이브 구조 변경 없음, 100% 하위 호환.

### 주요 개선 내역
1. **바이럴 도전장 공유 & 딥링크 유입 브릿지 (`src/quest/shareBridge.ts`, `src/quest/engine.ts`, `src/quest/QuestApp.tsx`)**
   - `parseQuestDeepLink`, `stripQuestDeepLinkParams`, `buildDeepLinkEntryToast` 구현: `?ep=N&challenge=1&from_hero=...&kills=...&tower=...&utm_source=...` 파라미터를 파싱해 웹툰·웹소설·도전장 링크로 유입된 플레이어를 해당 에피소드 무대로 즉시 진입(`unlockAndPlayEpisodeFromDeepLink`)시키고, 맥락 맞춤형 한·영 환영/도전장 토스트 및 GA4 `quest_deep_link_entry` 이벤트 전송 후 일회성 쿼리 파라미터 정리.
   - `buildVictorySharePayload`, `shareQuestVictory`, `trackQuestGrowthEvent` 구현: 에피소드 클리어·무한의 탑·공성전 기록과 환생 회차(`[환생 N회차]`/`[NG+N]`)가 담긴 한·영 도전장 링크 생성, 모바일 네이티브 Web Share API → Clipboard API → 레거시 복사 폴백 및 GA4 `quest_victory_share` 트래킹 완비.
2. **승리 피크 타임 자연 공유 UX 통합 (`src/quest/components/QuestArenaOverlay.tsx`, `src/quest/components/QuestModals.tsx`)**
   - 아레나 전리품 요약 모달(`arena-loot-summary-modal`)에 `min-h-12` `[도전장 공유 / Share Run]` 버튼 추가(반복 파밍 중 자동 숨김), 탭 시 자동 귀환 카운트다운 일시정지 및 2.4초 완료 피드백 표시.
   - 스테이지 클리어 모달(`StageClearModal`) 기존 하단 보조 액션 행을 `grid-cols-3`(다시 하기 · 에피소드 · 공유)으로 정돈해 추가 레이어 없이 원탭 공유 지원.
3. **`/game` 다국어 SEO · Open Graph · JSON-LD 정합성 정비 (`game.html`)**
   - 구버전 `10곡 OST` 문구를 최신 스펙(`16곡 오리지널 OST` · `원소 스킬 시너지`)으로 동기화.
   - `hreflang`(`ko`, `en` → `https://snshero.com/en/game/`, `x-default`), `og:locale:alternate`(`en_US`), `og:image:width`/`height`/`alt`(`1280×720`), `twitter:image:alt`, `VideoGame` JSON-LD `image`·`playMode` 보강.

### 수정/생성 파일
- `src/quest/shareBridge.ts` (신규)
- `src/quest/engine.ts`
- `src/quest/QuestApp.tsx`
- `src/quest/components/QuestArenaOverlay.tsx`
- `src/quest/components/QuestModals.tsx`
- `game.html`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-005 — Boss Multi-Phase Choreography, 8-Way Afterimage Dash & Perfect-Dodge Counter
- **일시 (KST)**: 2026-12-28 19:08
- **브랜치**: `dev`
- **분야**: Gameplay & Juice — 보스 3단계 페이즈 전환 연출, 8방향 잔상 대시 및 저스트 회피 반격 시스템 (`/game`)
- **안티-클러터 검토**: 신규 HUD 버튼·모달·배지·긴 안내 텍스트 **0건**. 모든 페이즈 전환 경고, 잔상 궤적, 임박한 장판 플래시, 저스트 회피 반격 오라·별빛 카운터 탄환을 기존 아레나 캔버스와 사운드·햅틱에 다이애제틱(Diegetic)으로 통합. `prefers-reduced-motion` 및 `perfTier === 'low'` 환경 자동 대응, Zero-Emoji 준수.
- **데이터 호환성**: 기존 `localStorage` 세이브 구조 변경 없음, 100% 하위 호환.

### 주요 개선 내역
1. **보스 3단계 멀티 페이즈 전환 & 패턴 에스컬레이션 (`src/quest/arenaEngine.ts`)**
   - 보스 HP 구간에 따라 **페이즈 1(>65%) → 페이즈 2(≤65% · 광폭화) → 페이즈 3(≤30% · 최후의 발악)** 전환 구현.
   - 페이즈 전환 순간 피치 시프트된 `boss_roar` 포효음, 짧은 히트스톱(`55ms`), 카메라 쉐이크, 모바일 햅틱, 바닥 그을림 데칼, 크림슨·골드 이중 충격파 링, Zero-Emoji 한·영 플로팅 콜아웃을 동시 연출.
   - 페이즈 2에서는 공격 주기 단축(`×0.86`), 역회전 4발 고속 파편 추가 및 플레이어 이동 방향 예측 오프셋 장판 1개 추가; 페이즈 3에서는 공격 주기 추가 단축(`×0.74`), 플레이어 조준 3갈래 랜스 일제사격과 회피 경로가 읽히는 좌우 플랭킹 장판 2개 패턴으로 긴장감 강화.
2. **8방향 방향성 대시 & 잔상 트레일 (`src/quest/arenaEngine.ts`)**
   - 기존 좌/우 1축 대시를 **키보드(WASD/방향키) → 조이스틱 → AUTO 조향 → 바라보는 방향** 우선순위의 8방향 대시(`108px`)로 고도화하고 콜로세움 원형 경기장 경계 클램핑 적용.
   - 대시 경로를 따라 최대 4단계 반투명 잔상 실루엣(최대 8개 캡, Zero-GC 인플레이스 컴팩션, `reduced-motion`/`low` 티어 자동 생략) 렌더링.
3. **저스트 회피(Perfect Dodge) & 별빛 반격 시스템 (`src/quest/arenaEngine.ts`)**
   - 대시 직후 `0.28s` 저스트 회피 판정 창 부여: 임박한 보스 장판(`life ≤ 0.55s`) 탈출, 적 투사체 스침/충돌, 근접 적 스침 시 `triggerPerfectDodge` 발동(`2.4s` 내부 쿨다운).
   - 발동 시 **패리 사운드 + 36ms 히트스톱 + 카메라 쉐이크 + 햅틱 + 대시 쿨다운 1.0s 단축 + MP 18 회복 + 3.5초 반격 공격력 +30% 버프(발밑 시안-골드 오라)**를 부여하고, 가장 가까운 보스/적을 향해 관통력 3의 고속 **별빛 반격 검기**를 자동 발사.
4. **보스 장판(`boss_telegraph`) 회피 타이밍 가독성 강화 (`src/quest/arenaEngine.ts`)**
   - 장판 테두리에 회전 4점 룬 크로스헤어(`reduced-motion` 시 정지)를 추가하고, 폭발 직전 `0.28s` 구간에 고대비 앰버-화이트 테두리 플래시를 적용해 저스트 회피 타이밍을 직관적으로 인지 가능하게 개선.

### 수정/생성 파일
- `src/quest/arenaEngine.ts`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-006 — Warm Parchment Editorial Polish, Boss Phase HP Thresholds & Cinematic Reading Rhythm
- **일시 (KST)**: 2026-12-28 20:32
- **브랜치**: `dev`
- **분야**: Design & Polish — 웜 파치먼트 에디토리얼 완성도, 보스 페이즈 HP 임계선 통일 및 시네마틱 읽기 리듬 고도화 (`/game`)
- **안티-클러터 검토**: 신규 HUD 버튼·모달·배지·설명 문구 **0건**. 보스 HP 바의 의미 없던 25/50/75% 검은 눈금 3개를 실제 AAA-005 페이즈 전환 임계점(30%·65%) 노치 2개로 대체하고, 다크 슬레이트(`#0c0e14`) 배경 및 이질적 원색 버튼을 웜 파치먼트 팔레트(`#faf7f0`, `#f5eee3`, `#241c17`, `#9c7432`, `#a12f35`, `#365f4d`)로 통일. `prefers-reduced-motion` 완전 존중, Zero-Emoji 준수.
- **데이터 호환성**: 기존 `localStorage` 세이브 구조 변경 없음, 100% 하위 호환.

### 주요 개선 내역
1. **아레나 보스 HP 바 페이즈 임계선 & 웜 파치먼트 통일 (`src/quest/components/QuestArenaOverlay.tsx`)**
   - 액트 보스 바(`arena-act-boss-hp-bar`)와 일반 보스 바(`arena-boss-hp-bar`)의 일반 4등분 눈금을 실제 보스 페이즈 전환선인 **30%(페이즈 3 · 최후의 발악) · 65%(페이즈 2 · 광폭화)** 아이보리-골드 임계 노치로 교체(임계 통과 후 자동 감광).
   - 보스 체력이 30% 이하(페이즈 3)에 진입하면 기존 보스 바 테두리에 미세한 크림슨 맥동(`quest-boss-phase3-pulse`)을 부여해 별도 배지 없이 위기감을 전달.
   - 아레나 최외곽 배경(`bg-[#0c0e14]` → `bg-[#241c17]`)과 앵벌 반복 중지 버튼(`#7f1d1d` → `#a12f35`)을 웜 파치먼트 팔레트로 통일.
2. **타이틀 화면 에디토리얼 웜 파치먼트 & Apple HIG 위계 정돈 (`src/quest/components/QuestStartScreen.tsx`)**
   - 메인 매뉴스크립트 카드에 다층 웜 섀도우, 골드 헤어라인 링, 키아트 내부 비네트 및 상단 헤더 톤 분리를 적용해 첫인상 완성도 강화.
   - 킥커(`#9c7432`)·디스플레이 헤딩(`#241c17`, `tracking-tight`)·장착 무기/방어구 슬롯 베벨·입력창 인셋 음영·CTA 버튼 위계를 정돈(`data-testid` 및 모바일 `100dvh` 레이아웃 100% 유지).
3. **스토리 시네마틱 카드 등장 연출 & 자동 닫힘 리듬 바 (`src/quest/components/StoryCinematicOverlay.tsx`)**
   - `EpisodeStoryIntroCard`, `PrologueRecapOverlay`, `BossBottomDialogueBox`에 부드러운 파치먼트 등장 애니메이션(`quest-parchment-enter`) 적용.
   - `EpisodeStoryIntroCard`(`2.8s`/`3.8s`)와 `PrologueRecapOverlay`(슬라이드별 `slideMs`) 하단 가장자리에 `2px` 웜 골드/크림슨 GPU 가속 진행 바(`quest-progress-drain`)를 추가해 버튼 추가 없이 읽기 템포를 직관적으로 인지 가능하게 개선.
4. **전역 웜 파치먼트 토큰 & 촉각 마이크로 인터랙션 (`src/quest/quest.css`)**
   - `:root`에 `--quest-gold`, `--quest-emerald`, `--quest-shadow-paper` 토큰을 완비하고 `.bq-row`, `.bq-btn-stone`, `.bq-btn-red`, `.bq-btn-emerald`, `.bq-close-btn`, `.quest-entry-utility`에 110~140ms 촉각 호버/프레스 트랜지션 적용.
   - 모든 신규 키프레임(`questParchmentEnter`, `questProgressDrain`, `questBossPhase3Pulse`) 및 버튼 트랜지션을 `@media (prefers-reduced-motion: reduce)`에 일괄 등록.

### 수정 파일
- `src/quest/quest.css`
- `src/quest/components/QuestStartScreen.tsx`
- `src/quest/components/QuestArenaOverlay.tsx`
- `src/quest/components/StoryCinematicOverlay.tsx`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-007 — Expanded Runeword Codex, Accurate Gear Power Math & Zero-Clutter Upgrade Deltas
- **일시 (KST)**: 2026-12-28 21:12
- **브랜치**: `dev`
- **분야**: Systems & Progression — 룬워드 8종 확장, 강화·룬워드 전투력 산식 정합성 수정 및 인벤토리 업그레이드 비교 델타 (`/game`)
- **안티-클러터 검토**: 신규 탭·모달·버튼·배지 **0건**. 기존 인벤토리 가방 카드의 전투력 행과 아이템 인스펙터 상단·룬 소켓 영역 내부에만 업그레이드 델타(`+N`, 에메랄드 `TrendingUp`) 및 조합 가능한 룬워드 1줄 힌트를 자연스럽게 통합. Zero-Emoji, 한·영 이중 언어 준수.
- **데이터 호환성**: 기존 `localStorage` 세이브 구조 변경 없음, 100% 하위 호환.

### 주요 개선 내역
1. **로어 기반 룬워드 4종 추가 (총 4종 → 8종 확장, `src/quest/rpgData.ts`)**
   - 7종 룬(`ember`, `frost`, `star`, `gale`, `blood`, `aegis`, `abyss`)이 모두 복수의 빌드 축에 연결되도록 4종 신규 룬워드 추가:
     - **혈염 서약 (Crimson Vow, `ember + blood`)**: 공격력 +18, 생명력 흡수 +3%, 치명타 피해 +25%
     - **성진 질풍 (Astral Zephyr, `star + gale`)**: 공격 속도 +0.25, 치명타 확률 +7%, 치명타 피해 +30%
     - **성광의 방패 (Astral Aegis, `aegis + star`)**: 방어력 +18, 최대 HP +55, 재사용 대기시간 -8%
     - **심연의 불꽃 (Abyssal Flame, `ember + abyss`)**: 공격력 +26, 치명타 확률 +5%, 매직 발견 +25%
   - 단일 진실 공급원 헬퍼 `getItemActiveRunewords`, `getCompletableRunewords` 추가 및 `computeHeroTotalStats` 연동.
2. **강화·룬워드 전투력 산식 정합성 수정 (`src/quest/rpgData.ts`, `src/quest/components/InventoryModal.tsx`)**
   - 실제 전투 스탯(`computeHeroTotalStats`)은 강화당 `+25%`(`0.25`)를 적용하는데, `computeEquipmentPower`와 인벤토리 인스펙터 표시가 구버전 `+12%`(`0.12`)로 어긋나 있던 버그를 `+25%`로 일치시킴.
   - `computeEquipmentPower`에 활성화된 룬워드 보너스 스탯까지 반영해 정렬(`정렬: 전투력순`)과 자동 최적화(`자동최적화`)의 장비 평가 정확도 향상.
3. **인벤토리 업그레이드 비교 델타 & 룬워드 조합 가이드 (`src/quest/components/InventoryModal.tsx`)**
   - 가방 아이템 카드의 기존 전투력 행에 현재 장착 부위 대비 상승폭(`+N`, `#365f4d`)을 즉시 표시해 업그레이드 장비를 한눈에 식별 가능하게 개선.
   - 아이템 인스펙터에 장착 부위 대비 전투력 증감(`+N` / `-N` / 빈 슬롯) 표시 및 활성 룬워드 효과·미완성 1소켓 장비의 룬워드 조합 힌트(보유 룬은 에메랄드 강조)를 자연스럽게 통합.

### 수정 파일
- `src/quest/rpgData.ts`
- `src/quest/components/InventoryModal.tsx`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)

## AAA-008 — Finale Victory Share, Bidirectional Story/Webtoon Clear Bridge & Zero-Emoji Multilingual SEO
- **일시 (KST)**: 2026-12-28 22:13
- **브랜치**: `dev`
- **분야**: Growth & Marketing — 40화 완결 엔딩 공유 루프, 스테이지 클리어 원작(웹소설·웹툰) 양방향 브릿지, CYOA 딥링크 연속성 및 다국어 SEO Zero-Emoji 정비 (`/game`)
- **안티-클러터 검토**: 상시 HUD 버튼·신규 모달·플로팅 위젯 **0건**. 40화 완결 환생 팝업과 에피소드 클리어 모달의 기존 하단 영역에만 `44×44px+` 웜 파치먼트 공유 CTA 및 1줄 원작 링크(`원작 웹소설 EP N · 공식 웹툰 EP N`)를 절제된 위계로 통합. Zero-Emoji 및 한·영 이중 언어 준수.
- **데이터 호환성**: 기존 `localStorage` 세이브 구조 변경 없음, 100% 하위 호환.

### 주요 개선 내역
1. **40화 완결 엔딩 도전장 공유 & CYOA 딥링크 연속성 (`src/quest/shareBridge.ts`, `src/quest/components/QuestEndingCreditsOverlay.tsx`, `src/quest/QuestApp.tsx`)**
   - `VictoryShareParams`에 `'finale_ending'` 모드를 추가해 전 40화 완결·최종 보스 루시안 토벌 시 영웅명·레벨·환생 회차가 포함된 명예의 전당 공유 카드(`?ep=40&challenge=1&utm_source=finale_share`) 생성 지원.
   - `QuestEndingCreditsOverlay`의 환생 확인 팝업에 `40화 완결 기록 공유` (`Share 40-Episode Clear`) 버튼 통합 — 클릭 시 5초 자동 환생 카운트다운을 안전하게 일시정지하고 Web Share/클립보드 폴백 및 완료 피드백 표시.
   - `parseQuestDeepLink`에 `style` (`defense` | `awakening`) 파싱을 추가해 웹소설(`/book`) CYOA 선택지 링크로 유입된 독자에게 `[수호의 결의]` / `[각성의 길]` 맞춤 환영 토스트 제공.
2. **에피소드 클리어 → 원작 웹소설·웹툰 양방향 브릿지 (`src/quest/shareBridge.ts`, `src/quest/components/QuestModals.tsx`)**
   - `buildStoryCompanionLinks(episode, lang)` 헬퍼를 추가해 한·영 언어에 맞는 캐노니컬 `/book`·`/en/book/` 및 `/webtoon`·`/en/webtoon/` UTM 링크(`?ep=N&utm_source=game_clear`) 생성.
   - `StageClearModal` 하단에 `44px` 터치 영역을 갖춘 1줄 원작 텍스트 링크(`원작 웹소설 EP N · 공식 웹툰 EP N`)를 배치하고 클릭 시 자동 진행 일시정지 및 GA4 `quest_cross_media_click` 이벤트 전송.
3. **다국어 SEO 페이지 Zero-Emoji 정비 (`scripts/generate-seo-pages.mjs`)**
   - 10개 언어(한·영·일·중간·중번·스페인·프랑스·독일·포르투갈·러시아) SEO 랜딩·에피소드 CTA에 남아 있던 `⚔️` 이모지 20건을 전량 제거해 브랜드 디자인 가이드(Zero-Emoji) 통일.

### 수정 파일
- `src/quest/shareBridge.ts`
- `src/quest/components/QuestEndingCreditsOverlay.tsx`
- `src/quest/QuestApp.tsx`
- `src/quest/components/QuestModals.tsx`
- `scripts/generate-seo-pages.mjs`
- `docs/aaa-hourly-upgrade-log.md`

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` + 190개 다국어 SEO 페이지 재생성 정상 완료)

## AAA-009
- **일시**: 2026-12-28 23:12 KST
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice)
- **핵심 테마**: 기본공격 3타 콤보 리듬·피니셔 & 디아블로급 다이에제틱 엘리트 몬스터 4종 어픽스 (`molten` / `frost` / `haste` / `vampiric`)
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 설명 0개. 3타 콤보 리듬(공격 속도 가변·음향 피치 스케일링·황금 이중 베기/3갈래 관통 탄막·미세 히트스톱·카메라 킥·넉백)과 엘리트 발밑 원소 오라 링 및 Zero-Emoji 한/영 머리 위 태그로 캔버스 안에서 직관적으로 체감되도록 구현.
- **주요 변경 파일**:
  - `src/quest/arenaEngine.ts`
    - **기본공격 3타 콤보 리듬 & 피니셔**: `primaryComboStep` 상태 도입(1타 1.0x → 2타 1.08x·쿨다운 0.94배 가속 → 3타 피니셔 1.55x·피치 1.2x). 근접 피니셔는 1.22배 광역 황금 이중 슬래시 + 0.018s 히트스톱 + 방향성 카메라 킥(3.6) + 모바일 햅틱(10ms) + 비보스 18px 넉백(콜로세움 반경 클램프) 적용. 원거리 피니셔는 중앙 3관통 황금 블레이드(1.55x) + 좌우 ±0.16rad 측면 미니볼트 2발(0.55x) + 링 이펙트 + 카메라 킥(2.4) 발사. 근접 사거리 밖에서는 콤보 단계를 소모하지 않도록 보호.
    - **엘리트 몬스터 4종 어픽스 (`molten` / `frost` / `haste` / `vampiric`)**: 엘리트 스폰 시 4종 어픽스 무작위 부여.
      - `molten` (화염/MOLTEN): 사망 시 0.68s 텔레그래프 화염 폭발 존(`boss_telegraph`, 반경 76) 생성 — AAA-005 퍼펙트 회피와 시너지.
      - `frost` (서리/FROST): 주기적(3.6s) 반경 82 서리 노바 펄스(퍼펙트 회피 가능) 및 사망 시 서리 데칼·링 발동.
      - `haste` (질풍/SWIFT): 이동속도 1.26배 가속 및 사망 시 에메랄드 파동 연출.
      - `vampiric` (흡혈/VAMPIRIC): 근접 적중 시 최대 HP 8% 회복 + 사망 시 혈흔 룬 데칼 연출.
    - **엘리트 보상 & 다이에제틱 렌더링**: 어픽스 엘리트 처치 시 골드 드랍 +25% 보너스 적용. `perfTier !== 'low'` 환경에서 발밑 원소 오라 링(`prefers-reduced-motion` 존중)과 비공성전 모드 머리 위 Zero-Emoji 한/영 태그(`화염`/`MOLTEN`, `서리`/`FROST`, `질풍`/`SWIFT`, `흡혈`/`VAMPIRIC`) 렌더링.
- **검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` + `post-build.js`), `public/version.json` 원복 완료.

## AAA-010
- **일시**: 2026-12-29 00:31 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 8종 바이옴 볼류메트릭 대기 라이팅·동적 보스 페이즈 컬러 그레이딩·60fps 비네팅 캐싱 & 월드/마을 Zero-Emoji 디자인 통일
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 설명 0개. 매 프레임 반복 할당되던 정적 비네팅 그라디언트를 오프스크린 캔버스에 캐싱해 60fps 성능을 높이고, 바이옴 정체성과 보스 페이즈 압박감을 UI 추가 없이 전장 대기·라이팅 자체로 전달. 오픈월드·마을 관리·리워드 광고 UI에 남아 있던 유니코드 이모지 16건을 전량 제거해 Zero-Emoji 디자인 통일.
- **수정 파일**:
  - `src/quest/arenaEngine.ts`
    - **정적 뎁스 비네팅 캐싱 (`ensureDepthVigCache`)**: 매 프레임 `createRadialGradient`를 생성하던 전장 뎁스 프레이밍을 리사이즈 시점에만 1회 렌더링하는 오프스크린 캔버스 캐시로 전환해 프레임 드랍 방지.
    - **8종 바이옴 볼류메트릭 라이팅 & 대기 입자 (`getArenaAtmosphereBiome`)**: 모드(`colosseum`, `whimsydale`, `siege`, `infinite_tower`)와 에피소드 Act 1~5(`forest`, `desert`, `crypt`, `hellfire`, `frost`)에 따라 방향성 광선·림 라이트 및 Zero-GC 삼각함수 기반 입자(햇빛 먼지, 프리즘 스타더스트, 바람 불티, 화산재, 대각선 눈송이, 유령 위습, 사막 모래바람, 숲 꽃가루) 분화. `perfTier`별 입자 수 조절 및 `prefers-reduced-motion` 완전 준수.
    - **동적 보스 페이즈 컬러 그레이딩 (`activeBossPhase`, `bossAtmoIntensity`)**: 생존 보스 페이즈(1→2→3)에 따라 대기 강도를 `dt * 2.6`으로 부드럽게 보간하고, Phase 2~3 진입 시 호박색→심홍색 림 비네팅 및 `perfTier === 'high'` 대각선 열풍·재 스트릭 연출 추가.
  - `src/quest/openWorldData.ts`: 시간대(`getTimeOfDayLighting`) 및 날씨(`getWeatherMeta`)에 남아 있던 유니코드 이모지 8건을 시맨틱 키(`sunrise`, `sun`, `sunset`, `moon`, `rain`, `wind`, `snow`, `clear`)로 교체.
  - `src/quest/townManagement.ts`: 4개 마을 구역 이모지(`🏛️`, `⛏️`, `🌾`, `⛵`)를 시맨틱 키(`hall`, `mine`, `farm`, `trade`)로 교체하고 보상 수령·무역선 귀환 토스트의 이모지를 제거(`[구역명]` 포맷 통일).
  - `src/quest/services/h5RewardedAds.ts`: 리워드 광고 닫기 버튼의 `✕` 기호를 제거해 깔끔한 한/영 텍스트(`광고 닫기` / `Close Ad`)로 정비.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` + `post-build.js`), `public/version.json` 원복 완료.

## AAA-011
- **일시**: 2026-12-29 01:33 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 전 액티브 8종·패시브 7종 완전 공명(Synergy) 확장 + 2단계 초월 공명(Awakened Resonance 1.5x) 성장 곡선 & 레벨업 빌드 추천 정교화
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 설명 0개. 기존 레벨업 선택지 카드의 배지(`초월 공명` / `AWAKEN`)와 1줄 설명 및 기존 다이에제틱 캔버스 공명 연출 내부에만 자연스럽게 통합. 기존 `localStorage` 세이브 구조 100% 하위 호환.
- **수정 파일**:
  - `src/quest/rpgData.ts`
    - **Tier 3 액티브 스킬 공명 2종 추가 (총 6종 → 8종 완전 매트릭스)**: 기존 시너지가 없던 `skill_star_beam`·`skill_ignis_meteor` 및 패시브 `pas_swiftness`를 연결해 모든 액티브(8종)·패시브(7종)가 빌드에 참여하도록 확장:
      - `syn_solar_comet` (유성 광선 / Solar Comet, `skill_star_beam` + `pas_swiftness`): 공격력 +14% · 이속 +16 · 쿨감 +10% · 치명피해 +30%
      - `syn_cataclysm_nova` (종말의 운석 / Cataclysm Nova, `skill_ignis_meteor` + `pas_atk_surge`): 공격력 +18% · 치명타 +10% · 매직 발견 +20%
    - **2단계 초월 공명 (`isSynergyAwakened`, 액티브 Lv.3 + 패시브 Lv.2)**: 기본 공명(Lv.1+1) 이후 핵심 빌드에 집중 투자하면 초월 공명이 활성화되어 `computeHeroTotalStats`에서 플랫 보너스 및 곱연산 증폭량을 **1.5배**로 강화.
    - **레벨업 선택지 생성기 정교화 (`pickLevelUpSkillChoices`)**: 비추이적 `.sort()` 랜덤 셔플 버그를 사전 계산 가중치 키(`score = Math.random() * priority`)로 수정하고, 초월 공명 직전 선택지에 최우선 가중치(`2.15`)와 `초월 공명`/`AWAKEN` 안내를 부여.
  - `src/quest/arenaEngine.ts`
    - **초월 공명 발동 연출**: `resolveLevelUpChoice`에서 신규 초월 공명 달성 시 이중 충격파 링(황금/주황), 24개 파티클, 카메라 쉐이크(5.5), 햅틱(28ms), `초월 공명: [이름] (1.5x)` / `AWAKENED: [Name] (1.5x)` 플로팅 연출 발동.
    - **초월 각성(`bonus:atk`) 보상 정합성 수정**: 설명(`전투 공격력 +8%`)과 달리 18초 임시 버프만 주던 문제를 `runBonusAtkStacks` 런 영구 누적 곱연산(`refreshCachedStats`)으로 수정.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` + `post-build.js`), `public/version.json` 원복 완료.

## AAA-012
- **일시**: 2026-12-29 02:13 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 콜로세움 연승·막(Act) 완주 바이럴 도전장 공유 루프 & 막 요약 원작 웹툰/웹소설 크로스미디어 브릿지
- **안티-클러터 설계 원칙 준수**: 신규 모달·배너·HUD 버튼 0개. 콜로세움 공유 버튼은 기존 연승 요약 카드 하단 내부에 기록 보유 유저(`bestKillStreak > 0 || totalAiKills > 0`)에게만 조건부 노출하고, 막(Act) 공유·원작 링크는 기존 막 요약 모달의 하단 컨트롤 바와 레터박스 헤더 안에 44px 터치 타깃·웜 파치먼트 톤·Zero-Emoji로 자연스럽게 통합.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - `VictoryShareParams`와 `QuestDeepLinkIntent`에 `act_clear` 모드 및 `streak`, `actNumber` 파라미터(`streak`, `act` 쿼리 키) 확장.
    - `buildDeepLinkEntryToast`에 콜로세움 연승 도전장 및 ACT 클리어 도전장 진입 전용 한/영 토스트 추가.
    - `buildVictorySharePayload`에 `colosseum`(`utm_source=colosseum_share`) 및 `act_clear`(`utm_source=act_clear_share`) 전용 고전환 한/영 공유 문구·URL 빌더 추가.
  - `src/quest/components/ColosseumModal.tsx`
    - 기존 `colosseum-streak-summary` 배너 하단에 조건부 `콜로세움 N연승 도전장 공유` (`min-h-[44px]`, Web Share API + 클립보드 폴백, GA4 `quest_victory_share` 이벤트 연동) 버튼 추가.
  - `src/quest/components/ActSummaryTransitionModal.tsx`
    - 기존 레터박스 요약 헤더 우측에 현재 에피소드의 원작 웹툰·웹소설로 바로 이동하는 크로스미디어 링크(`buildStoryCompanionLinks`, GA4 `quest_cross_media_click` 추적) 통합.
    - 기존 하단 액션 바에 `ACT N 공유` (`min-h-[44px]`, `mode: 'act_clear'`) 버튼 추가.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` + `post-build.js`), `public/version.json` 원복 완료.

## AAA-013
- **일시**: 2026-12-29 03:15 KST
- **작업 브랜치**: `dev`
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice) + 사용자 요청 반영(빌드 버전 표시)
- **핵심 테마**: 영웅별 고유 원소 대시-스트라이크(Hero-Unique Elemental Dash-Strike) 전투 메커니즘 & 마지막 빌드일시(KST 년월일시 `vYYYY.MM.DD.HH`) 자동 버전 표시
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지 0개. 기존 대시(Spacebar/대시 버튼)에 영웅별 전투 공격 효과를 다이에제틱 VFX·히트스톱·카메라 킥·햅틱으로 녹여냈으며, 버전 라벨은 기존 로딩 카드 하단, 타이틀 헤더, 햄버거 메뉴 상단 행 내부에 웜 파치먼트 모노스페이스 소형 라벨로만 깔끔하게 통합.
- **수정 파일**:
  - `src/quest/arenaEngine.ts`
    - **영웅별 고유 대시-스트라이크 (`triggerDash`)**:
      - **카단(`kadan`, 기본)**: 이지스 차지 — 대시 이동 선분 경로(`mob.radius + 36`)의 적을 1.15배 공격력으로 관통 베기 + 비보스 16px 밀어내기(콜로세움 반경 클램프) + 황금 슬래시 VFX.
      - **실리아(`celia`)**: 질풍 백스텝 일제사격 — 출발 지점에서 가장 가까운 적을 향해 2관통 바람 화살 2발(0.78배 공격력, `±0.14rad`) 자동 발사.
      - **그림리(`grimli`)**: 아이언퀘이크 슬램 — 착지 지점에 반경 80 충격파(1.25배 공격력) + 화염 데칼·파티클.
      - **이그니스(`ignis`)**: 블레이징 웨이크 — 대시 중간 지점에 화염 크레이터(`meteor_crater`, 반경 66, 1.35s) 생성 + 1.15배 피해 및 2.5초 화상 부여.
      - 적중 시 `slash` 피치 1.16 음향 + `0.016s` 미세 히트스톱 + 방향성 카메라 킥(2.8) + 모바일 햅틱(12ms) 발동.
  - `vite.config.ts`, `src/vite-env.d.ts`: 빌드 시점 KST 기준 `vYYYY.MM.DD.HH` 자동 생성(`__BUILD_VERSION__` define + HTML `%BUILD_VERSION%` 치환 플러그인 `build-version-html-plugin`).
  - `game.html`: 초기 부트 로딩 카드(`#quest-boot-card`) 하단에 `#quest-boot-version`으로 마지막 빌드 버전 즉시 표시.
  - `src/quest/components/QuestStartScreen.tsx`: 타이틀 진입 화면 상단 헤더에 `data-testid="quest-start-version"` 버전 라벨 표시.
  - `src/quest/QuestApp.tsx`: 햄버거 메뉴(`#quest-game-menu`) 상단 헤더 `메뉴` / `Menu` 옆에 `data-testid="quest-menu-version"` 버전 라벨 표시.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` + `post-build.js`), `dist/game.html`에 `v2026.12.29.03` 정상 주입 확인, `public/version.json` 원복 완료.

## AAA-014
- **일시**: 2026-12-29 04:22 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 웜 파치먼트 전역 모달 입체감·촉각 인터랙션 통일 + 전투 HUD 액체 오브 피격/소모 잔상 트레일·일반 스킬 핫바 리플/글린트·모바일 조이스틱 팔레트 통합
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 설명 0개. 기존 전투 HUD 오브·스킬 슬롯·경험치 바, 공용 모달 패널(`QuestOverlayPanel`), 궁극기 배너, 모바일 조이스틱 내부의 시각 완성도와 촉각 피드백만 정교하게 끌어올렸으며 `prefers-reduced-motion` 및 Zero-Emoji 원칙을 100% 준수.
- **수정 파일**:
  - `src/quest/components/QuestBottomHud.tsx`
    - **HP·MP 크리스탈 오브 지연 잔상 트레일**: 피격(HP 감소) 및 마나 소모(MP 감소) 시 실제 액체 수위는 즉시 내려가고 140ms 뒤 웜 골드/아이스 시안 잔상 레이어가 `500ms ease-out`으로 부드럽게 따라 내려오도록 구현해 전투 타격·소모 가독성 강화.
    - **저체력 오브 심박 링(`quest-orb-low-hp-ring`)**: 체력 30% 이하 시 루비 오브 테두리 자체에도 은은한 크림슨 심박 발광 적용.
    - **일반 `/game` 스킬 슬롯 시전 리플 & 쿨다운 완료 글린트**: 기존 Dia 모드 전용이던 황금 시전 리플(`quest-skill-cast-ripple`)과 재사용 대기 완료 스페큘러 글린트(`quest-skill-ready-gleam`)를 일반 `/game` 스킬 핫바에도 zero-idle-RAF 방식으로 동일 적용.
    - **10분할 EXP 바 경험치 획득 글린트(`quest-exp-gain-glint`)**: 경험치 상승·레벨업 시 460ms 황금빛 스윕 연출 추가.
  - `src/quest/components/QuestOverlayPanel.tsx`
    - `/game` 전역 20여 개 모달이 공유하는 `overlaySurface`에 웜 파치먼트 다층 음영·인셋 하이라이트·`quest-parchment-enter` 등장 애니메이션 적용.
    - `overlayControl` / `overlayPrimary` / `overlaySecondary` / `overlaySelected`에 150ms 호버·프레스(`active:scale-[0.985]`) 촉각 트랜지션 추가(`motion-reduce` 자동 억제).
  - `src/quest/components/QuestUltimateFxOverlay.tsx`
    - 매 시전마다 재주입되던 인라인 `<style>` 태그를 제거해 `quest.css`로 일원화하고, 웜 파치먼트 음영 및 영웅 원소 색상 `2px` 하단 진행 바(`quest-progress-drain`, `1500ms`) 추가.
  - `src/quest/components/QuestTopLeftHudCard.tsx`
    - 모바일 캐릭터 상세 팝오버 백드롭에 `backdrop-blur-[2px]`, 팝오버 본체에 `quest-parchment-enter` 모션 적용.
  - `src/quest/components/FloatingJoystick.tsx`
    - 다크 옵시디언(`#120e0a`) 조이스틱 베이스를 웜 파치먼트 잉크(`#241c17/58`)·포지드 브래스(`#f4d483`, `#9c7432`, `#704c24`, `#faf7f0`) 팔레트로 통일.
  - `src/quest/quest.css`
    - `questUltToastIn`, `questOrbLowHpRing`, `questExpGainGlint` 키프레임 추가 및 `@media (prefers-reduced-motion: reduce)` 일괄 등록.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 36.69s + `post-build.js`), `public/version.json` 원복 완료.

## AAA-015
- **일시**: 2026-12-29 05:32 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 로어 기반 4대 장비 세트(2/3세트 누적 보너스), 연대기 도감 발견 영구 마일스톤(4단계 계정 스탯) & 엘윈 상점 전 8부위·확정 희귀+ 스마트 진열 고도화
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·탭·배지 0개. 기존 인벤토리 장착 스탯 카드 하단(활성 세트/도감 1줄 요약)과 아이템 상세 인스펙터 내부(소속 세트 진행도 `n/3` 및 2·3세트 활성 상태)에만 웜 파치먼트 톤·Zero-Emoji(`Layers`, `BookOpen` Lucide 아이콘)·한/영 이중 언어로 통합. 기존 `localStorage` 세이브(`discoveredItemIds`, `equipped`)에서 즉시 파생 계산되어 마이그레이션 없이 100% 하위 호환.
- **수정 파일**:
  - `src/quest/rpgData.ts`
    - **로어 기반 4대 장비 세트 (`QUEST_EQUIP_SETS`, `getItemEquipSet`, `getActiveEquipSets`)**: 기존 20종 `EQUIP_BASE_TEMPLATES` 전부를 4개 로어 세트로 매핑하고 동일 부위 중복 카운트를 방지해 2세트/3세트 누적 효과를 `computeHeroTotalStats`에 통합(오픈월드·아레나·무한타워·공성·콜로세움 전 모드 자동 적용):
      - **성진 수호단 (Starlight Vanguard)**: 2세트 공격력 +10% · 쿨감 +6% / 3세트 치명타 +10% · 흡혈 +3% · 최대 HP +90
      - **백은 성기사단 (Silver Paladin Order)**: 2세트 방어력 +18 · 최대 HP +14% / 3세트 공격력 +12% · 방어력 +24 · HP 재생 +3.5
      - **홍련의 심연 (Crimson Abyss)**: 2세트 치명피해 +35% · 최대 MP +35 / 3세트 공격력 +16% · 치명타 +8% · MP 재생 +3
      - **엘윈 질풍단 (Elwin Gale Striders)**: 2세트 공속 +0.20 · 이동속도 +16 / 3세트 치명타 +8% · 골드 +20% · 매직 발견 +20%
    - **연대기 도감 영구 마일스톤 (`CHRONICLE_DISCOVERY_MILESTONES`, `getDiscoveryMilestoneSummary`)**: 기존 `collectDiscoveredItemIds`로 수집되는 장비·룬·유물 발견 수에 따라 4단계(5 / 12 / 20 / 28종) 계정 영구 보너스(골드·매직 발견·공격력·최대 HP·치명타·경험치·치명피해·쿨감)를 `computeHeroTotalStats`에 자동 합산.
    - **스마트 상점 진열 고도화 (`generateShopStock`)**: 기존 상점에서 누락되었던 `helmet`·`gloves`를 포함해 전 8부위가 순환 등장하도록 확장하고, 스테이지 비례 MF 스케일링 및 최소 1개 희귀(Rare) 이상 확정(고스테이지 전설 확률 최대 24% 스케일링) 적용.
  - `src/quest/components/InventoryModal.tsx`
    - `syntheticSave`에 `discoveredItemIds: hud.discoveredItemIds`를 연결해 인벤토리 프리뷰 스탯과 실전 전투 스탯 100% 일치.
    - 장착 장비 스탯 카드 하단에 활성 세트 요약(`inv-active-sets-row`) 및 달성 도감 마일스톤(`inv-discovery-row`)을 조건부 1줄 표시.
    - 아이템 인스펙터 하단에 해당 장비의 세트 구성 현황(`inspector-equip-set`, `n/3` 및 2/3세트 활성 에메랄드 강조) 통합.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 38.25s + `post-build.js`), `public/version.json` 원복 완료.

## AAA-016
- **일시**: 2026-12-29 06:21 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 타이틀 화면 딥링크 맞춤 진입 전환(Personalization), 엘윈 대도서관(웹소설·웹툰 40권) → `/game` 양방향 에피소드 플레이 브릿지 & 볼륨 원탭 공유, `/game` SEO·OG 메타 최신화
- **안티-클러터 설계 원칙 준수**: 타이틀 화면에 신규 배너·모달·버튼 0개(기존 부제목과 기본 CTA 버튼 문구만 딥링크 맥락에 맞게 개인화). 엘윈 대도서관에는 독서 완결 빈 페이지(`— 제N권 완결 —` / `— 회차 끝 —`) 내부의 웜 파치먼트 게임 진입 CTA 1개와 독서 헤더의 `44px` 공유 버튼 1개만 절제 배치. Zero-Emoji(`Share2`, `Check`, `Swords` Lucide 아이콘) 및 한/영 이중 언어, `localStorage` 100% 하위 호환 준수.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - `buildDeepLinkCtaLabel(intent, lang)`: 도전장(`challenge`, `colosseum` 연승, `act`, `tower`), 웹툰, 웹소설, 에피소드 딥링크별 1줄 고전환 한/영 CTA 문구 생성.
    - `buildLibraryToGameUrl(episode, shelfKind, lang)`: 엘윈 대도서관에서 해당 화수 `/game` 무대로 즉시 이동하는 UTM 링크(`/game?ep=N&lang=ko&utm_source=library_novel|library_webtoon` 및 `/en/game/...`) 생성.
    - `shareLibraryVolume({ episode, shelfKind, title, lang })`: 대도서관 특정 권(`/quest-library.html?shelf=...&ep=N&lang=...&utm_source=library_share`) 원탭 공유(Web Share API → Clipboard API → 레거시 복사 폴백 및 GA4 `quest_library_share` 이벤트 전송).
  - `src/quest/components/QuestStartScreen.tsx`
    - `parseQuestDeepLink(window.location.search)` 연동 및 딥링크 유입 시 1회성 GA4 `quest_title_deeplink_impression` 이벤트 기록.
    - 기존 부제목 슬롯(`data-testid="quest-start-subtitle"`)과 메인 플레이 CTA(`data-testid="quest-play-btn"`)를 유입 맥락에 맞춰 개인화해 추가 UI 없이 도전장·원작 독자 랜딩 전환율 향상.
  - `src/quest/standalone/QuestLibraryPage.tsx`
    - 웹소설·웹툰 독서 완결 페이지(`— 제N권 완결 —` / `— 회차 끝 —`)에 `EP N 무대 바로 플레이` / `Play EP N in Game` (`data-testid="library-play-episode-cta"`, `min-h-[44px]`, 페이지 줌 버블링 차단, GA4 `quest_library_to_game` 추적) 버튼 통합.
    - 독서 모드(`stage === 'reading'`) 상단 `FacilityHeader`에 볼륨 공유 버튼(`data-testid="library-share-btn"`, `Share2`/`Check` 2.5초 피드백) 통합.
  - `game.html`
    - `description`, `og:description`, `twitter:description`, `VideoGame` JSON-LD 설명에 최신 핵심 스펙(4종 전설 세트 장비·8종 룬워드·40화 오픈월드·원소 스킬 시너지·16곡 OST) 반영.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 39.50s + `post-build.js`), `public/version.json` 원복 완료.

## AAA-017
- **일시**: 2026-12-29 07:24 KST
- **작업 브랜치**: `dev`
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice)
- **핵심 테마**: 보스 무력화(Stagger & Guard-Break) 전투 메커니즘 + 연속 처치 성진 피버(Starlight Fever Overdrive) 다이에제틱 전투 가속 시스템
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 패널 0개. 보스 무력화 게이지와 잔여 그로기 시간은 보스 발밑 단조 브래스·아이보리 원호 아크와 머리 위 회전 스턴 성광으로, 성진 피버 지속 시간은 영웅 발밑 골드 아우라 원호로 100% 캔버스 다이에제틱 렌더링 처리(`prefers-reduced-motion` 및 `perfTier === 'low'` 자동 대응, Zero-Emoji·한/영 이중 언어·`localStorage` 100% 하위 호환).
- **수정 파일**:
  - `src/quest/arenaEngine.ts`
    - **보스 무력화(Stagger & Guard-Break)**: 모든 아레나·타워·액트 보스에 무력화 게이지(`maxStagger`: 일반 140 / 액트 보스 180, 회복 시 1.35배 점진 상승) 추가. 3타 콤보 피니셔(`+22`), 영웅별 대시-스트라이크(`+16~26`), 저스트 회피 별빛 반격 검기(`+42`), 치명타(`×1.4`) 등 고숙련 행동으로 게이지를 채우면 3.2초 무력화(이동·공격 정지, 반경 220px 내 보스 위험 장판 즉시 캔슬, 받는 피해 **+45% 취약**, 70ms 히트스톱·카메라 쉐이크 7.2·모바일 햅틱 32ms·이중 충격파 링·24개 파편 스파크·한/영 콜아웃) 발동.
    - **연속 처치 성진 피버(Starlight Fever Overdrive)**: 기존 효과음 피치에만 쓰이던 연속 처치 윈도우(`killStreakCount`)를 6연킬 도달 시 6.5초 성진 피버(처치당 +1.1초 연장, 최대 8초, 종료 후 10초 쿨다운)로 승격. 피버 중 이동속도 `+14%`, 공격속도 `+18%`, 치명타 확률 `+12%`, 처치 추가 골드 보너스 적용 및 발밑 골드 원호 게이지·이중 파동·사운드·햅틱 연출 연동.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 59.02s + `post-build.js`), `public/version.json` 원복 완료.

## AAA-018
- **일시**: 2026-12-29 08:30 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 쿼터뷰 3D 수면 햇살 반짝임·골든아워 볼류메트릭 햇살(God Rays) 대기 라이팅 + 엔딩 크레딧 자막 대비 버그 수정·전환 배너 웜 파치먼트 통일 및 로딩 화면 단계 피드백·44px 터치 타깃 고도화
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 영역 0개. 기존 쿼터뷰 캔버스 라이팅 파이프라인, 엔딩 크레딧·전투 전환 오버레이, 로딩 화면의 기존 `<label>` 슬롯 내부만 정제·대체했으며 `prefers-reduced-motion`, `perfTier === 'low'`, Zero-Emoji, 한/영 이중 언어, 최소 `44×44px` 터치 타깃 및 `localStorage` 하위 호환을 100% 준수.
- **수정 파일**:
  - `src/dia/quarterViewPatch.ts`
    - **수면 햇살 스페큘러 반짝임**: 주간(`06:20~18:48`) 가시 수면 셀(`cachedWaterCells`)을 최대 26개 샘플링해 호수·바다 위로 일렁이는 황금빛/아이보리 햇살 반짝임을 `lighter` 블렌딩으로 제로-할당 60fps 렌더링(`perfTier === 'low'`·`prefers-reduced-motion` 자동 억제).
    - **새벽·골든아워 볼류메트릭 대각선 햇살(God Rays)**: 고정된 우측 상단 태양 위치에 맞춰 새벽(`05:30~08:36`) 및 노을(`15:48~19:12`) 맑음/바람 날씨에 2~3줄기 대각선 황금빛 광선을 부드럽게 투사.
  - `src/quest/components/QuestEndingCreditsOverlay.tsx`
    - 웜 파치먼트 자막 박스(`bg-[#f5eee3]`) 위에 흰색/연회색(`text-white`, `text-slate-300`, `text-amber-400`)이 겹쳐 가독성이 무너지던 치명적 대비 버그를 웜 잉크(`#241c17`, `#574b42`, `#9c7432`)로 교정.
    - 외부 시네마 백드롭·슬라이드 카운터·건너뛰기 버튼을 차가운 남색(`#060812`)에서 웜 세피아/파치먼트(`#1a1410`, `#faf7f0`, `#9c7432`) 팔레트로 통일.
  - `src/quest/components/WhirlwindTransitionOverlay.tsx`
    - 전투 전환 배너의 다크 네이비(`#0b101d`) 박스를 웜 파치먼트 + 브래스 테두리(`#faf7f0`, `#9c7432`, `#241c17`)로 통일.
  - `src/quest/QuestApp.tsx`
    - 로딩 화면 기존 `<label>` 슬롯에 진행률(`35% / 70% / 95%`)별 한/영 단계 안내 문구 적용, 진행 바 상단 하이라이트 라인 추가, 새로고침 버튼 터치 영역 `min-h-10` → `min-h-11`(`44px`) 상향.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 46.32s + `post-build.js`), `public/version.json` 원복 완료.

## AAA-019
- **일시**: 2026-12-29 09:16 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 전 8부위 장비 강화 공명 마일스톤(4단계), 세트·룬워드·신화 인식형 스마트 자동 장비 최적화 & 룬워드 자동 각성, 일괄 분해 보너스 룬 환원 순환 루프
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·탭·배지 0개. 기존 인벤토리 장착 스탯 카드 하단(`inv-enhance-resonance-row`, 기존 `Hammer` Lucide 아이콘·Zero-Emoji·한/영 이중 언어)에 단조 공명 1줄 요약만 조건부 통합. 기존 `localStorage` 세이브(`equipped`, `runes`)에서 즉시 파생 계산되어 마이그레이션 없이 100% 하위 호환.
- **수정 파일**:
  - `src/quest/rpgData.ts`
    - **장비 강화 공명 마일스톤 (`ENHANCE_RESONANCE_TIERS`, `getEnhanceResonanceSummary`)**: 장착한 8부위 강화 합계(`+10 / +25 / +45 / +70`)에 따라 4단계 영구 공명 보너스(공격력 `+6%~+30%`, 방어력 `+8~+48`, 최대 HP `+50~+360`, 치명타 `+5%~+14%`, 치명피해 `+25%~+45%`, 흡혈 `+3%`, 쿨감 `+6%`)를 `computeHeroTotalStats`에 자동 합산(전 모드 적용).
    - **일괄 분해 룬 환원 보너스 (`bulkDismantleEquipment`)**: 희귀(Rare) 2개당 1개, 마법(Magic) 4개당 1개의 결정론적 보너스 룬을 추가 지급해 파밍 → 분해 → 룬워드/강화 순환 루프 완성.
  - `src/quest/engine.ts`
    - **세트·룬워드·신화 인식형 스마트 자동 장착 (`scoreEquipItem`, `optimizeInventoryEquipment`)**: 활성 룬워드(`+260`), 신화 특수효과(`+420`), 로어 장비 2/3세트 완성 시너지(`+180/+320`)를 점수에 반영해 자동 최적화 시 완성된 룬워드·신화 장비가 파괴되지 않고 세트 효과가 자연스럽게 완성되도록 개선.
    - **룬워드 자동 각성 소켓팅**: 빈 소켓 자동 장착 시 `getCompletableRunewords`로 보유 룬으로 완성 가능한 2·3룬 룬워드를 우선 각성하고 보라색 플로팅 콜아웃(`룬워드 각성 · ...`) 표시.
    - **분해 룬 자동 지급 (`bulkDismantle`)**: 분해로 얻은 보너스 룬을 `save.runes`에 즉시 반영하고 획득 토스트 안내.
  - `src/quest/components/InventoryModal.tsx`
    - 장착 스탯 카드 하단에 `inv-enhance-resonance-row` 1줄 요약(현재 단조 공명 등급·총 강화 `+N`·다음 공명 목표치) 조건부 통합.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 47.35s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-020
- **일시**: 2026-12-29 10:25 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 영웅 빌드 카드 PNG 원탭 공유(`1200×630` 웜 파치먼트 오프스크린 캔버스) + 바이럴 도전장·웹소설·웹툰 딥링크 유입 일일 환영 보급품 보상 루프 + 영문 `/en/game/` OG·Twitter·locale SEO 정합성 완결
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 기존 인벤토리 모달 헤더의 우측 컨트롤 그룹(`장비/가방` · `룬 · 룬워드`) 옆에 `min-h-[44px]` `빌드 공유`/`Share` 버튼(`Share2`/`Check`, Zero-Emoji, 한/영 이중 언어) 1개만 통합. 딥링크 보급품은 별도 모달 없이 기존 진입 토스트에 간결하게 병합하고 독립 일일 `localStorage` 키로 세이브 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - **영웅 빌드 카드 PNG 생성 및 네이티브 공유 (`renderHeroBuildShareCardBlob`, `buildHeroBuildSharePayload`, `shareHeroBuild`)**: 웜 파치먼트(`#faf7f0`/`#f5eee3`)·단조 브래스(`#9c7432`)·크림슨(`#a12f35`)·잉크(`#241c17`) 팔레트로 영웅명·클래스·레벨·환생·에피소드·전투력·핵심 스탯(ATK/DEF/HP/CRIT)·단조 공명·활성 세트·룬워드를 담은 `1200×630` PNG를 즉석 렌더링하고, 모바일 Web Share File API(`files: [pngFile]`) → 텍스트+URL 공유 → 클립보드 복사 순으로 자동 폴백(`quest_build_share` GA4 추적).
    - **빌드 도전장 딥링크 파라미터 확장**: `parseQuestDeepLink`와 `buildDeepLinkEntryToast`에 `cls`/`lv`/`pwr` 파싱·한/영 도전장 안내 문구 추가.
  - `src/quest/components/InventoryModal.tsx`
    - 인벤토리 헤더 우측 탭 그룹에 `inv-share-build-btn`(`min-h-[44px]`) 통합, 클릭 시 현재 장착 빌드·전투력·단조 공명·세트·룬워드를 집계해 원탭 공유 및 2.5초 `공유됨`/`복사됨` 상태 피드백 표시.
  - `src/quest/engine.ts` & `src/quest/QuestApp.tsx`
    - **바이럴 딥링크 유입 환영 보급품 (`grantDeepLinkWelcomeSupply`)**: 도전장(`+500G · 포션 +3`) 또는 웹소설·웹툰(`+350G · 포션 +2`) 링크로 `/game`에 유입된 플레이어에게 1일 1회(`snshero_quest_deeplink_supply_day`) 즉시 보급품을 지급하고 진입 토스트와 GA4 `quest_deep_link_entry(supply_granted)`로 연동.
  - `scripts/generate-seo-pages.mjs`
    - `/en/game/index.html` 빌드 시 한국어로 남아 있던 `<html lang="ko">`, `og:locale`, `og:url`, `og:site_name`, `og:title`, `og:description`, `og:image`(`openworld_en.webp`), `twitter:*` 태그와 구버전 `10-track OST` 문구를 100% 최신 영문 메타(40-episode, 4 Legendary Sets, 8 Runewords, Forge Resonance, Boss Stagger, 16-track OST)로 교정.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 1m + `post-build.js`), `dist/en/game/index.html` 영문 OG/Twitter/locale 정합성 검증 및 `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-021
- **일시**: 2026-12-29 11:25 KST
- **작업 브랜치**: `dev`
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice)
- **핵심 테마**: 오픈월드 3D 쿼터뷰 전투 타격감 풀 파이프라인 통합(카메라 쉐이크·방향 반동 킥·등각 충격파·속도선 스파크·크리티컬/피격 비네트) + 필드 대시 잔상·대시 강타(Dash-Strike) + 월드 레이드 3타 강타 피니셔(3-Hit Finisher)
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 패널 0개. 모든 타격감 연출(잔상·충격파·스파크·카메라 반동·화면 가장자리 비네트·한/영 플로팅 콜아웃)은 100% 캔버스 다이에제틱 파이프라인으로 처리하며 `prefers-reduced-motion`, `perfTier === 'low'`, Zero-Emoji, `localStorage` 100% 하위 호환 준수.
- **수정 파일**:
  - `src/dia/quarterViewPatch.ts`
    - **쿼터뷰 카메라 쉐이크 & 방향 반동 킥 (`makeProjection`)**: 그동안 2D 모드에만 머물러 있던 `fieldShakeTime`/`fieldShakeIntensity`/`fieldCamKickX`/`fieldCamKickY`를 쿼터뷰 카메라 투영 중심에 직접 연결해 모든 타격·스킬·대시·보스 강타에 물리적 카메라 무게감 부여(`reducedMotion` 자동 존중).
    - **쿼터뷰 등각 전투 VFX 풀 패스**: `fieldDashGhosts`(3단 대시 잔상 실루엣), `fieldShockwaves`(등각 지면 타원 이중 충격파 링), `fieldSparks`(속도 벡터 방향 발광 스파크 궤적), `fieldCritFlash`/`fieldDamageFlash`(골드·크림슨 화면 가장자리 비네트)를 쿼터뷰 캔버스에 제로-할당 통합 렌더링(`perfTier === 'low'` 자동 경량화).
  - `src/quest/engine.ts`
    - **필드 대시 잔상 & 대시 강타 (`triggerDash`, `fieldDashGhosts`)**: 필드 대시 이동 경로에 3단 잔상을 생성하고, 월드 레이드 보스(`4.2`타일) 또는 무지개 고블린(`3.4`타일) 근접 돌파 시 자동 **대시 강타 (`DASH STRIKE!`)** 발동(`enigma_dash_1s` 착용 시 확정 치명타, 28ms 히트스톱·이중 충격파·스파크·모바일 햅틱 12ms).
    - **월드 레이드 3타 강타 피니셔 (`performPlayerAttackOnWorldRaid`)**: 2.8초 내 연속 공격 시 3타마다 피해 **1.38배**·치명타 확률 **+18%** 피니셔(`3타 강타!` / `FINISHER!`)와 32ms 히트스톱·골드/크림슨 이중 충격파·카메라 킥·햅틱 14ms 발동.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 47.31s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-022
- **일시**: 2026-12-29 12:12 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 쿼터뷰 야간 달빛 수면 반짝임·황혼/야간 반딧불 대기 연출 + 오프-팔레트 UI(오토 잠금 배지·성역 모달 백드롭) 웜 파치먼트 통일 및 Apple HIG 44px 터치 타깃 보정
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·텍스트 패널 0개. 기존 쿼터뷰 수면·야간 라이팅 파이프라인과 기존 UI 컨트롤의 팔레트·터치 타깃만 정제·대체했으며 `prefers-reduced-motion`, `perfTier === 'low'`, Zero-Emoji, 한/영 이중 언어, `localStorage` 100% 하위 호환 준수.
- **수정 파일**:
  - `src/dia/quarterViewPatch.ts`
    - **야간 달빛 수면 반짝임**: 주간 전용이던 수면 스페큘러 글린트를 황혼·야간(`18:48~06:12`)까지 확장해 호수·바다 위로 은청색 달빛(`#dbeafe`/`#e0e7ff`)이 은은하게 일렁이도록 제로-할당 렌더링(`perfTier === 'low'`·`reducedMotion` 자동 억제).
    - **황혼·야간 반딧불 대기 연출**: 야외 필드 황혼·야간(`18:12~05:48`, 비 날씨 제외)에 14마리의 황금빛 반딧불이 부드럽게 부유·명멸하는 이중 글로우 패스 추가.
  - `src/quest/components/QuestAiAutoButton.tsx`
    - EP 1 튜토리얼 강제 AUTO 잠금 배지의 다크 네이비(`#0b172a` / `sky-200`)를 웜 잉크·단조 브래스(`#241c17` / `#f4d483`) 팔레트로 통일.
  - `src/dia/DiaCharacterAndInventory.tsx`
    - 일괄 처분 보호 체크박스 터치 영역을 `min-w-[36px]` → `min-w-[44px]`(`44×44px` Apple HIG 기준)로 상향하고 호버 색상을 웜 잉크(`hover:bg-[#241c17]/5`)로 통일.
  - `src/dia/DiaRpgOverlay.tsx`
    - 성역 확인 모달 백드롭을 차가운 `bg-black/60`에서 웜 세피아 잉크(`bg-[#241c17]/55`)로 통일.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 45.44s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-023
- **일시**: 2026-12-29 13:34 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 전설·신화 장비 드롭 천장(Bad-Luck Protection) 엔진 + 엘윈 성진의 제단 4단계 성소 헌신(Sanctuary Devotion) 영구 계정 시너지
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 드롭 천장은 독립 `localStorage` 키(`snshero_quest_loot_pity_v1`)로 기존 세이브 스키마를 건드리지 않고 모든 자연 장비 드롭에 무음 적용되며, 성소 헌신 진행도는 기존 제단 상단 안내 박스 내부에 1줄 요약(`altar-devotion-summary`, Zero-Emoji, 한/영 이중 언어)으로만 통합.
- **수정 파일**:
  - `src/quest/rpgData.ts`
    - **전설·신화 장비 드롭 천장 (`rollEquipmentDrop`, `snshero_quest_loot_pity_v1`)**: 일반 드롭(+1)과 보스 드롭(+3)을 누적해 16회 초과 시 전설 소프트 천장(26회 확정 전설), 85회 초과 시 신화 소프트 천장(130회 확정 신화)을 적용하고 획득 시 자동 초기화해 파밍 보상 체감을 근본적으로 개선.
    - **엘윈 제단 성소 헌신 4단계 시너지 (`ALTAR_DEVOTION_TIERS`, `getAltarDevotionSummary`, `computeHeroTotalStats`)**: 제단 총합 레벨(`10 / 24 / 42 / 60`) 달성 시 공격력 `+5%~+28%`, 방어력 `+5%~+24%`, 골드/경험치 획득 `+8%~+38%`, 매직파인드 `+5%~+24%` 영구 계정 보너스를 기존 `save.altarLevels`에서 자동 계산·적용.
  - `src/quest/components/ElwinFacilityModals.tsx`
    - 제단 탭 상단 기존 안내 박스 하단에 `altar-devotion-summary` 1줄 요약(현재 성소 헌신 단계·총 제단 레벨·보너스·다음 목표 단계) 통합.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 47.73s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-024
- **일시**: 2026-12-29 14:33 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 전 모드 승리·도전장 PNG 카드 원탭 네이티브 공유(`1200×630` 웜 파치먼트 오프스크린 캔버스) + 5개 단독 `/game/*` 시설 페이지(극장·대도서관·슬롯·라스트워·슬라임 경주) SEO·OG·Twitter·JSON-LD·GA4 및 웜 파치먼트 초기 부트 패리티 완결
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 기존 4개 승리·기록 공유 진입점(`QuestArenaOverlay`, `QuestEndingCreditsOverlay`, `ActSummaryTransitionModal`, `ColosseumModal`)이 공통 호출하는 `shareQuestVictory` 내부를 업그레이드해 UI 변경 없이 즉시 고전환 PNG 카드 공유를 지원. 5개 단독 시설 HTML도 초기 다크 화면 깜빡임(FOUC)을 웜 파치먼트(`#faf7f0`/`#241c17`)로 제거하고 Zero-Emoji·한/영 이중 언어·`localStorage` 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - **전 모드 승리·도전장 PNG 카드 생성기 (`renderVictoryShareCardBlob`)**: 6개 모드(`finale_ending`, `infinite_tower`, `colosseum`, `act_clear`, `siege`, `episode`/`stage_clear`)별로 모드 전용 컬러 악센트·도장 기록 박스·3열 기록 카드(도전자·무대·토벌/달성 기록)·도전장 배너·`snshero.com/game` 브랜딩을 담은 `1200×630` 웜 파치먼트 PNG 카드를 즉석 렌더링(Zero-Emoji, 한/영 이중 언어).
    - **승리 공유 Web Share File API 고도화 (`shareQuestVictory`)**: `navigator.canShare({ files: [pngFile] })` 지원 시 PNG 이미지 카드를 네이티브 공유 시트에 첨부(`method: 'web_share_image'` GA4 추적)하고, 미지원 환경에서는 텍스트 Web Share → 클립보드 복사 → 레거시 복사 순으로 안전하게 폴백.
    - **도서관 공유 링크 정규화 (`shareLibraryVolume`)**: 기존 `/quest-library.html` 대신 정규 캐노니컬 경로 `/game/library`로 공유 URL 통일.
  - `quest-cinema.html`, `quest-library.html`, `quest-slot.html`, `quest-lastwar.html`, `quest-slime-race.html`
    - 누락되어 있던 `canonical`, `robots`, `theme-color(#faf7f0)`, Open Graph(`og:type`, `og:site_name`, `og:url`, `og:title`, `og:description`, `og:image`), Twitter Card(`summary_large_image`), JSON-LD(`VideoGame`/`WebApplication` + `isPartOf: https://snshero.com/game`), 로컬호스트 가드 GA4(`G-MT60DTV1KJ` / `AW-980426001`), 크롤링용 `<noscript>` 요약 및 `/game` CTA 링크 일괄 완비.
    - 각 시설 전용 고해상도 키아트 OG 이미지(`bg_elwin_cinema.webp`, `bg_elwin_grand_library.webp`, `bg_elwin_arcade_tavern.webp`, `bg_lastwar_bridge.webp`, `bg_slime_stadium.webp`) 연결 및 초기 부트 셸 배경을 다크 톤에서 웜 파치먼트(`#faf7f0`/`#241c17`)로 통일해 마운트 직전 다크 FOUC 제거.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 43.98s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-025
- **일시**: 2026-12-29 15:24 KST
- **작업 브랜치**: `dev`
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice)
- **핵심 테마**: 4대 원소 반응 연쇄 폭발(열충격 파쇄·초전도 방어파괴·과부하 폭발·성광 공명) + 6종 절차적 속성·가드브레이크 WebAudio Foley 신디사이저 + 다이이제틱 속성 상태이상 링
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·튜토리얼 팝업 0개. 모든 원소 표식과 연쇄 폭발은 전투 캔버스 내부(발밑 다이이제틱 원소 링, 이중 충격파, 속성 스파크, 한/영 플로팅 콜아웃)와 절차적 WebAudio·카메라 펀치·미세 히트스톱·모바일 햅틱으로만 전달. Zero-GC 전용 쿼리 버퍼(`reactionQueryBuf`)로 기존 공간 해시 버퍼(`queryBuf`) 충돌을 방지하고, `perfTier === 'low'` 및 `prefers-reduced-motion`을 준수하며 `localStorage` 세이브 스키마 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/audio.ts`
    - `CombatFoleyKind`에 6종 절차적 WebAudio 효과음(`skill_flame`, `skill_frost`, `skill_lightning`, `skill_astral`, `stagger_break`, `elem_reaction`) 추가. 귀 피로 방지를 위한 벨벳 로우패스/밴드패스 필터링, 종류별 쿨다운, 폴리포니 덕킹 적용.
  - `src/quest/arenaEngine.ts`
    - **4대 원소 반응 엔진 (`applyElementalEffect`)**: 화염(`flame_meteor`, `ember_wave`, 이그니스 대시)·빙결(`frost_nova`)·번개(`thunder_chain`)·성광(`star_beam`, `orbit_blades`, 카단 대시) 스킬과 투사체가 적에게 속성 표식을 부여하고, 교차 적중 시 4가지 전술 원소 반응 발동:
      1. **열충격 파쇄 (`THERMAL SHATTER`)**: 화염↔빙결 교차 시 이중 충격파 AOE 폭발 + 보스 스태거 대량 누적(`+28`) + 히트스톱·카메라 펀치.
      2. **초전도 (`SUPERCONDUCT`)**: 번개↔빙결 교차 시 전기-빙결 AOE + 4.5초간 방어파괴(`defShredUntil`, 받는 피해 `+25%`) 적용.
      3. **과부하 폭발 (`OVERLOAD`)**: 번개↔화염 교차 시 고화력 폭발 + 일반 몹 방사형 넉백(콜로세움 반경 클램핑) + 보스 스태거(`+32`).
      4. **성광 공명 (`ASTRAL RESONANCE`)**: 성광 스킬이 속성 표식 적 적중 시 추가 성광 폭발 + 대시 쿨타임 `0.45s` 즉시 환급 + 피버 타이머 `+0.6s` 연장.
    - **스킬·가드브레이크 오디오 및 타격감 고도화**: 전 액티브 스킬 시전에 속성별 절차적 오디오(`skill_flame`/`skill_frost`/`skill_lightning`/`skill_astral`) 및 카메라 반동 연동, 보스 무력화(Guard Break) 효과음을 전용 `stagger_break`로 교체.
    - **다이이제틱 속성 표식 링**: 화상(`#fb923c`), 빙결(`#38bdf8`), 감전(`#60a5fa`), 방어파괴 점선(`#c084fc`) 링을 적 발밑에 경량 렌더링(`perfTier !== 'low'`).
  - `src/quest/engine.ts`
    - 오픈월드 필드 스킬 시전(`castFieldSkill`)도 기존 공용 `slash` 대신 스킬 패턴·속성에 맞는 절차적 속성 오디오(`skill_flame`, `skill_frost`, `skill_lightning`, `skill_astral`, `slash`)를 재생하도록 통일.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 47.35s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-026
- **일시**: 2026-12-29 16:28 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 쿼터뷰 3D 야간 월광 볼류메트릭 광선(Lunar Moonbeams)·날씨·새벽 대기 안개 베일(Atmospheric Horizon Mist) + `/game` 전 모달·전투 HUD 잔여 오프팔레트(`bg-black`·`slate`·`navy`) 웜 파치먼트 완전 통일
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 대기 라이팅(야간 월광 광선·비/눈/새벽 수평선 안개 베일)은 `!isLowPerf` 및 `prefers-reduced-motion`을 준수해 기존 3D 쿼터뷰 렌더 파이프라인 안에 자연스럽게 통합했으며, 잔여 블랙·네이비·슬레이트 UI 색상을 전부 웜 파치먼트 에스프레소·골드(`#241c17`, `#9c7432`, `#faf7f0`, `#f4d483`)로 치환(Replace & Refine). Zero-Emoji 전수 확인(0건), 한/영 이중 언어, `localStorage` 100% 하위 호환 유지.
- **수정 파일**:
  - `src/dia/quarterViewPatch.ts`
    - **야간 월광 볼류메트릭 광선 (`clockHour >= 20.0 || clockHour <= 5.0`)**: 맑은/바람 야간 시간대에 사선형 은청색 월광 광선(`rgba(196,222,255)` / `rgba(147,197,253)`)을 부드러운 호흡 스웨이와 함께 합성(저사양·모션 감소 자동 대응).
    - **대기 수평선 안개 베일 (Atmospheric Horizon Mist)**: 비(서늘한 슬레이트 실버), 눈(맑은 설원 프로스트), 이른 새벽(`5.0–7.6시`, 따뜻한 애프리콧 골드) 조건에서 상단 26% 뷰포트에 부드러운 원근 대기 안개 그라데이션을 추가해 2.5D 깊이감 강화.
  - `src/quest/components/QuestModals.tsx`
    - 선택지 모달(`quest-choice-modal`)과 승리 모달(`quest-victory-modal`)의 `bg-black/65·70` 백드롭을 웜 에스프레소 백드롭(`bg-[#241c17]/60·62 backdrop-blur-[2px]`)으로 통일하고, 월드맵 SVG 마커 외곽선(`#0f172a`)을 `#241c17`·`#faf7f0`으로 정돈.
  - `src/quest/components/QuestBottomHud.tsx`
    - 대시 쿨타임 원형 스윕 및 MP 액체 오브 내부·텍스트 그림자의 오프팔레트 네이비(`rgba(15,32,72)`/`rgba(15,34,74)`)를 웜 에스프레소(`rgba(36,28,23)`)로 통일.
  - `src/quest/components/ScarecrowTutorialOverlay.tsx`, `src/quest/components/ElwinKingsmarchModal.tsx`, `src/quest/components/QuestItemArt.tsx`, `src/quest/quest.css`
    - 튜토리얼 폴백 백드롭(`bg-black/72`), 영지 헤더 배지(`bg-black/30`), 장비 강화 수치 배지(`bg-black/85`), `.quest-zelda-a-btn` 하단 음영(`rgba(15,23,42,0.65)`)을 모두 웜 파치먼트 에스프레소·골드 팔레트로 마감.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 1m 35s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-027
- **일시**: 2026-12-29 17:28 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 무한의 탑 5단계 승천 마일스톤(Infinite Tower Ascension) + 엘윈 영지 4단계 왕국 번영 오라(Kingsmarch Prosperity) 영구 계정 전투 시너지 통합
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 기존 세이브(`highestInfiniteFloor`, `snshero_quest_kingsmarch_v1`)에서 즉시 파생 계산되어 마이그레이션 없이 100% 하위 호환되며, 무한의 탑 진입 카드 하단(`tower-ascension-summary`)과 영지 경영소 헤더 하단(`kingsmarch-prosperity-summary`)에 1줄 웜 파치먼트 요약(Zero-Emoji, 한/영 이중 언어)으로만 자연스럽게 통합. 영지 번영 조회는 메모리 캐시(`getCachedTownProsperitySummary`, `saveTownState` 시 자동 갱신)로 프레임당 파싱 비용 0 유지.
- **수정 파일**:
  - `src/quest/townManagement.ts`
    - **엘윈 영지 4단계 왕국 번영 오라 (`KINGSMARCH_PROSPERITY_TIERS`, `getTownProsperitySummary`, `getCachedTownProsperitySummary`)**: 4개 구역(회관·광산·농장·무역) 총합 레벨(`8 / 16 / 26 / 36`) 달성 시 영웅 공격력 `+4%~+20%`, 최대 체력 `+5%~+22%`, 골드 획득 `+10%~+40%`, 경험치 획득 `+8%~+32%` 영구 계정 오라 부여해 마을 경영 루프를 RPG 전투 성장과 직결.
  - `src/quest/rpgData.ts`
    - **무한의 탑 5단계 승천 마일스톤 (`TOWER_ASCENSION_TIERS`, `getTowerAscensionSummary`)**: 최고 정복 층수(`5F / 15F / 30F / 50F / 100F`) 달성 시 영구 공격력 `+5%~+30%`, 최대 체력 `+5%~+28%`, 치명타 확률 `+2%~+10%`, 매직파인드 `+8%~+40%` 보너스 부여.
    - `ComputedHeroStats` 및 `computeHeroTotalStats(save)`에 `towerAscension`·`townProsperity` 영구 시너지 합산 파이프라인 통합.
  - `src/quest/components/ElwinFacilityModals.tsx`
    - 무한의 탑 최고 층수 행 하단에 `tower-ascension-summary` 1줄 요약 통합(현재 단계·효과·다음 목표 층수).
  - `src/quest/components/ElwinKingsmarchModal.tsx`
    - 영지 경영소 헤더 부제 하단에 `kingsmarch-prosperity-summary` 1줄 요약 통합(현재 번영 단계·총 구역 레벨·전투/골드/경험치 오라·다음 목표).
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 58.40s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-028
- **일시**: 2026-12-29 18:15 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 무한의 탑 정복 PNG 도전장 원탭 공유 + 엘윈 3D 극장판(YouTube)·공식 OST(16곡) 크로스미디어 바이럴 공유 & 딥링크 유입 보급품 전환 퍼널 완결
- **안티-클러터 설계 원칙 준수**: 신규 모달·배너·HUD 버튼·팝업 0개. 무한의 탑 공유 버튼은 기존 최고 층수 행 우측에 기록 보유 유저(`highestInfiniteFloor > 0`)에게만 조건부 배치하고, 극장·OST 공유 버튼도 기존 헤더·음량 컨트롤 바 내부에 `min-h-[44px]` 웜 파치먼트 버튼(`Share2`/`Check`, Zero-Emoji, 한/영 이중 언어) 1개씩만 자연스럽게 통합. 기존 `localStorage` 세이브 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - `QuestDeepLinkKind`에 `'cinema' | 'ost'` 추가 및 `parseQuestDeepLink`·`buildDeepLinkEntryToast`·`buildDeepLinkCtaLabel`에 극장(`utm_source=elwin_cinema`)·OST(`utm_source=ost_album`) 딥링크 개인화 문구·타이틀 CTA 통합.
    - `shareCinemaScreening`(`/game/cinema?lang=...&utm_source=elwin_cinema`) 및 `shareOstAlbumTrack`(`/game?ep=1&utm_source=ost_album`) 원탭 공유 헬퍼(Web Share API → 클립보드 → 레거시 복사 폴백 + GA4 `quest_cinema_share`/`quest_ost_share` 추적) 추가.
  - `src/quest/engine.ts`
    - `grantDeepLinkWelcomeSupply`가 `'cinema'`·`'ost'` 딥링크 유입 유저에게도 일일 환영 보급품(골드·포션)을 자동 지급하도록 확장.
  - `src/quest/components/ElwinFacilityModals.tsx`
    - 무한의 탑 최고 정복 층수 행 우측에 `infinite-tower-share-btn`(`min-h-[44px]`) 통합, 원탭으로 `1200×630` 웜 파치먼트 PNG 정복 도전장(`shareQuestVictory`) 공유 지원.
  - `src/quest/components/ElwinCinema3DModal.tsx`
    - 극장 헤더 우측에 `cinema-share-btn`(`min-h-[44px]`) 통합 및 20석 좌석 선택 시 `quest_cinema_seat_enter` GA4 이벤트 추적 연동.
  - `src/quest/components/OstAlbumModal.tsx`
    - OST 모달 음량 바 우측에 `ost-share-btn`(`min-h-[44px]`) 통합, 현재 재생 중인 트랙명(또는 전체 16곡 앨범)과 `/game` 딥링크 원탭 공유 지원.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 46.88s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-029
- **일시**: 2026-12-29 19:22 KST
- **작업 브랜치**: `dev`
- **선정 축**: (1) 전투 타격감·액션·게임플레이 깊이 (Gameplay & Juice)
- **핵심 테마**: 오픈월드 거대 월드 레이드 보스 2페이즈 광폭화(Enrage) · 대시 저스트 회피 성광 반격(Perfect Dodge Counter) · 보스 무력화(Guard-Break Stagger) 전투 심화
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 광폭화 페이즈 전환, 저스트 회피 반격, 무력화(Guard Break)는 모두 기존 오픈월드 캔버스 충격파·스파크·카메라 쉐이크·미세 히트스톱·절차적 WebAudio(`boss_roar`/`parry`/`stagger_break`/`skill_flame`)·모바일 햅틱·한/영 플로팅 콜아웃으로만 전달. 기존 `localStorage` 세이브 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/engine.ts`
    - **2페이즈 광폭화 (`<50% HP`)**: 보스 체력 50% 이하 도달 시 `boss_roar`·이중 크림슨/골드 충격파·카메라 쉐이크·스파크·`광폭화! 2페이즈`/`ENRAGED! PHASE 2` 콜아웃과 함께 이동 속도(`1.45→1.8`), 광역 강타(`5.6s→4.2s`), 베기(`2.2s→1.75s`) 템포 가속 및 광역 폭발에 전용 오디오(`skill_flame`/`stagger_break`)·이중 충격파·진동 연동.
    - **월드 레이드 저스트 회피 반격 (`triggerRaidPerfectDodge`)**: 필드 대시(`fieldPerfectDodgeUntil` 460ms 창)로 보스 광역 강타나 베기를 회피 시 피해 무효화 + `parry` 오디오·히트스톱(`0.036s`)·황금 충격파 + 즉시 **성광 카운터 강타**(확정 치명타 + 스태거 `+28`, 코옵 브로드캐스트) + 4.5초 반격 강화(`+40%` 레이드 피해) + 대시 쿨타임 `1.2s` 환급.
    - **월드 레이드 보스 무력화 (`stagger / maxStagger = 100`)**: 기본 타격(`+8`), 필드 스킬(`+18`), 대시 강타(`+24`), 저스트 회피 반격(`+28`)으로 스태거가 누적되어 100 도달 시 시전 중인 광역 강타 즉시 캔슬 + 3.6초 기절·받는 피해 `+35%` + `stagger_break` 오디오·`0.06s` 히트스톱·`6.2` 쉐이크·이중 황금/아이보리 충격파 연출.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 49.15s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-030
- **일시**: 2026-12-29 20:20 KST
- **작업 브랜치**: `dev`
- **선정 축**: (2) 비주얼·UI/UX·아트 완성도 (Design & Polish)
- **핵심 테마**: 3D 쿼터뷰 월드 레이드 보스 디제틱 전투 시인성 고도화 — 2페이즈 광폭화 크림슨 바닥 오라·발밑 스태거/무력화 아이소메트릭 아크·기절 헤일로·저스트 회피 임박 텔레그래프 펄스·보스 HP바 50% 페이즈 노치
- **안티-클러터 설계 원칙 준수**: 신규 HUD 패널·버튼·배지·설명 문구 0개. 광폭화 상태, 스태거 누적/무력화 잔여 시간, 저스트 회피 직전 타이밍, 50% 페이즈 경계를 모두 3D 필드 월드 레이드 보스 발밑·텔레그래프 테두리·기존 머리 위 보스 HP바 내부의 디제틱 비주얼(Zero-Emoji, 웜 파치먼트 `#faf7f0`/`#c8a66a`/`#241c17` 톤)로만 표현. `perfTier === 'low'` 및 `prefers-reduced-motion` 분기 준수, `localStorage` 100% 하위 호환 유지.
- **수정 파일**:
  - `src/dia/quarterViewPatch.ts`
    - **보스 HP바 50% 페이즈 경계 노치 (`drawNameplateAndHp`)**: 선택적 `phaseThreshold` 매개변수를 추가해 월드 레이드 보스 머리 위 HP바를 웜 파치먼트 금테(`#c8a66a`)·에스프레소 바탕(`#241c17`)·50% 광폭화 경계선(`#faf7f0`)으로 고도화하고, 50% 이하 진입 시 크림슨-오렌지 그라데이션 및 네임플레이트 크림슨 악센트(`#fca5a5`/`#ef4444`)로 자동 전환.
    - **2페이즈 광폭화 크림슨 바닥 오라 & 가속 봉인진**: `raid.enraged` 활성화 시(`perfTier !== 'low'`) 보스 발밑에 2:1 아이소메트릭 크림슨-앰버 방사형 열기 오라를 렌더링하고 바닥 위협 봉인진 회전 속도(`0.0008→0.0016`)와 스케일을 가속.
    - **발밑 아이소메트릭 스태거 / 무력화(Guard-Break) 아크 & 기절 헤일로**: `raid.stagger / raid.maxStagger` 누적 시 발밑 에스프레소 트랙 위에 황금색(`#f59e0b`→75%+ `#fde047`) 아크를 표시하고, 무력화(`staggerBrokenUntil > now`) 발동 시 3.6초 잔여 카운트다운 아이보리-골드 아크 + 보스 자세 감쇠 + 머리 위 3성광 회전 기절 헤일로 연출.
    - **광폭화 텔레그래프 타이밍 동기화 & 저스트 회피 임박 펄스**: 광폭화 시 단축된 시전 시간(`1300ms` vs `1500ms`)을 텔레그래프 진행률에 정확히 반영하고, 폭발 직전 구간(`progress >= 0.72`)에서 텔레그래프 외곽선을 `#fef08a`/`#faf7f0` 고대비 펄스로 강조해 대시 저스트 회피 시인성 극대화.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 49.10s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-031
- **일시**: 2026-12-29 21:29 KST
- **작업 브랜치**: `dev`
- **선정 축**: (3) 기획·성장·콘텐츠 루프 (Systems & Progression)
- **핵심 테마**: 월드 레이드 슬레이어 마스터리 4단계(World Raid Slayer Mastery) + 콜로세움 검투사 프레스티지 4단계(Colosseum Gladiator Prestige) 영구 계정 시너지 통합
- **안티-클러터 설계 원칙 준수**: 신규 HUD 버튼·모달·배지·팝업 0개. 기존 콜로세움 연승 요약 카드(`colosseum-streak-summary`) 내부에만 1줄 웜 파치먼트 프레스티지 요약(`colosseum-prestige-strip`, Zero-Emoji, 한/영 이중 언어)을 통합했으며, 월드 레이드 슬레이어 승급은 토벌 순간 기존 토스트·레이드 채팅으로만 축하 안내. 기존 `localStorage` 세이브(`worldRaidKills` optional 기본값 `0`, 콜로세움 기존 누적 승수/최고 연승 소급 적용) 100% 하위 호환 유지 및 메모리 캐시(`getCachedColosseumPrestigeSummary`)로 프레임당 파싱 비용 0 유지.
- **수정 파일**:
  - `src/quest/colosseumStore.ts`
    - **콜로세움 검투사 프레스티지 4단계 (`COLOSSEUM_PRESTIGE_TIERS`, `getColosseumPrestigeSummary`, `getCachedColosseumPrestigeSummary`)**: 누적 승리(`totalAiKills + pvpWins`) 또는 최고 연승(`bestKillStreak`) 기준으로 4단계(강철 도전자 1승/1연승 → 선혈의 결투가 5승/3연승 → 투기장 챔피언 12승/6연승 → 불멸의 검투왕 25승/10연승) 영구 계정 보너스(공격력 `+4%~+20%`, 치명타 확률 `+2%~+10%`, 골드 획득 `+4%~+22%`) 부여 및 `saveColosseumState` 시 메모리 캐시 자동 갱신.
  - `src/quest/types.ts`, `src/quest/storage.ts`
    - `QuestSaveData`에 선택적 누적 토벌 카운트 `worldRaidKills?: number` 추가 및 `createDefaultSave`·`loadQuestSave` 하위 호환 정수 보정.
  - `src/quest/rpgData.ts`
    - **월드 레이드 슬레이어 마스터리 4단계 (`RAID_SLAYER_TIERS`, `getRaidSlayerSummary`)**: 월드 레이드 보스 누적 토벌 수(1 / 3 / 7 / 15회)에 따라 4단계(레이드 입문자 → 거신 사냥꾼 → 성광의 정복자 → 신화 학살자) 영구 계정 보너스(공격력 `+5%~+24%`, 최대 HP `+5%~+22%`, 매직파인드 `+8%~+40%`, 골드 획득 `+5%~+25%`) 부여.
    - `ComputedHeroStats` 및 `computeHeroTotalStats(save)`에 `raidSlayer`·`colosseumPrestige` 영구 시너지 합산 파이프라인 통합(전 모드 자동 반영).
  - `src/quest/engine.ts`
    - `handleWorldRaidDefeated`에서 플레이어 기여 토벌 시 `save.worldRaidKills` 누적 및 신규 슬레이어 등급 해금 시 한/영 Zero-Emoji 승급 토스트·레이드 채팅 안내 연동.
  - `src/quest/components/ColosseumModal.tsx`
    - 기존 `colosseum-streak-summary` 내부에 1줄 `colosseum-prestige-strip` 통합(현재 프레스티지 등급·영구 보너스·다음 승급 조건) 및 `finishVictory`에서 등급 승급 시 한/영 축하 피드백 표시.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 43.29s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-032
- **일시**: 2026-12-29 22:26 KST
- **작업 브랜치**: `dev`
- **선정 축**: (4) 마케팅·바이럴·유입 전환 (Growth & Marketing)
- **핵심 테마**: 실시간 협동 친구 초대 딥링크 루프(`?invite=1&utm_source=coop_invite`) + 단독 시설(`/game/*`) 원탭 바이럴 공유 헤더 + 영웅 빌드 `1200×630` PNG 카드 엔드게임 계정 마스터리 행 통합
- **안티-클러터 설계 원칙 준수**: 상시 HUD 버튼·신규 모달·팝업·배너 0개. 친구 초대 버튼은 기존 실시간 접속 모험가 모달(`OnlinePlayersModal`) 상단 안내 행 우측에만 `min-h-[44px]` 웜 파치먼트 버튼으로 배치했고, 단독 시설 공유 버튼은 공용 `FacilityHeader`에 통합하되 `QuestLibraryPage` 독서 모드(`stage === 'reading'`)에서는 `showShare={false}`로 중복 공유 버튼을 방지. 빌드 카드 마스터리는 기존 `1200×630` PNG 캔버스 시너지 박스 4번째 행에 자연스럽게 통합. Zero-Emoji(`Share2`/`Check`), 한/영 이중 언어, `localStorage` 100% 하위 호환 유지.
- **수정 파일**:
  - `src/quest/shareBridge.ts`
    - `QuestDeepLinkKind`에 `'coop_invite'` 추가, `TRANSIENT_DEEP_LINK_KEYS`에 `'invite'` 추가, `parseQuestDeepLink`·`buildDeepLinkEntryToast`·`buildDeepLinkCtaLabel`에 친구 초대 전용 한/영 토스트·타이틀 CTA 통합.
    - `shareCoopInvite({ heroName, episode, lang })`(`?ep=N&invite=1&from_hero=...&utm_source=coop_invite`, GA4 `quest_coop_invite_share`) 및 `shareStandaloneFacility({ slug, title, detail, lang })`(`/game/<slug>?lang=...&utm_source=facility_<slug>`, GA4 `quest_facility_share`) 원탭 공유 헬퍼 추가.
    - `HeroBuildShareParams`에 `masteryLabels?: string[]` 추가 및 `buildHeroBuildSharePayload`·`renderHeroBuildShareCardBlob`(`1200×630` PNG) 시너지 패널 4번째 행(`계정 마스터리` / `MASTERY`) 렌더링 추가.
  - `src/quest/engine.ts`
    - `grantDeepLinkWelcomeSupply`에 `'coop_invite'` 지원 추가(친구 초대 유입 시 도전장과 동일한 일일 환영 보급품 `+500G · 포션 +3` 지급).
  - `src/quest/components/OnlinePlayersModal.tsx`, `src/quest/QuestApp.tsx`
    - `OnlinePlayersModal`에 `heroName`·`currentStage` props 및 `data-testid="quest-online-invite-btn"` 원탭 친구 초대 버튼(Web Share API → 클립보드 폴백, 2.5초 완료 피드백) 통합.
  - `src/quest/standalone/FacilityShell.tsx`, `src/quest/standalone/QuestLibraryPage.tsx`
    - 공용 `FacilityHeader`에 `showShare = true` prop 및 `data-testid="standalone-share-btn"` 원탭 공유 버튼 통합, `QuestLibraryPage`에는 `showShare={stage !== 'reading'}` 적용해 독서 모드 볼륨 공유 버튼과 중복 방지.
  - `src/quest/components/InventoryModal.tsx`
    - `inv-share-build-btn` 빌드 공유 시 해금된 4대 계정 마스터리(`towerAscension`, `raidSlayer`, `colosseumPrestige`, `townProsperity`) 활성 티어 라벨을 집계해 `shareHeroBuild`에 전달.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 45.49s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-033
- **실행 일시**: 2026-12-29 23:30 KST
- **선정 영역**: 영역 (1) 전투 타격감·액션·게임플레이 깊이 (4대 영웅 궁극기 원소 반응·무력화 통합, 엘윈 콜로세움 1v1 검투사 가드 브레이크 결투, 공성전 포격 저스트 회피·전장 물리 연동)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·장문 텍스트 0건. 순수 캔버스 전투 엔진·절차적 WebAudio 폴레이·모바일 햅틱·다이제틱 피드백만 고도화(`prefers-reduced-motion` 및 `perfTier === 'low'` 호환, `localStorage` 100% 하위 호환).
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **4대 영웅 궁극기 AAA 타격감·원소 반응·무력화 통합 (`applySlotOutcome`, `ultMeteors`, `meteor_burn`)**:
      - 카단(`kadan_ice`): `skill_frost` 폴레이, `0.036s` 히트스톱, `20ms` 햅틱, 서리 바닥 데칼, 이중 충격파 링, 스태거 `32` 및 `'frost'` 원소 반응 연동.
      - 실리아(`silia_wind`): `skill_astral` 폴레이, `0.032s` 히트스톱, `16ms` 햅틱, 이중 에메랄드 링, 스태거 `24` 및 `'astral'` 방어력 감소·원소 반응 연동.
      - 이그니스(`ignis_flame`, `ultMeteors`, `meteor_burn`): 시전 및 운석 착탄 `skill_flame` 폴레이, `0.036s` 히트스톱, `22ms` 햅틱, 이중 점화 링·착탄 화염 링, 운석 착탄 스태거 `26` 및 착탄·화염 분화구 틱 `'flame'` 원소 반응 연동.
      - 그림리(`grimli_whirl`): `stagger_break` 폴레이, `0.048s` 히트스톱, `28ms` 햅틱, 지진 바닥 데칼, 이중 지진 링, 최고 스태거 `44` 및 `'frost'` 둔화 원소 반응 연동.
    - **엘윈 콜로세움 1v1 검투사 가드 브레이크 & 예고 강타 결투 (`spawnColosseumGladiator`, `update`, `damageMob`, `handleMobKilled`, `render`)**:
      - AI 검투사에게 무력화 게이지(`maxStagger: 95 + tier * 12`, 브레이크 지속 `2.6s`, `+45%` 추가 피해, 다이제틱 발밑 스태거 아크·머리 위 기절 별)를 부여해 보스급 결투 호흡 구현.
      - `3.2초` 주기의 예고 광역 강타(`boss_telegraph`, 반경 `76`, 예고 `1.15s`, 저스트 회피 대응)를 추가하고, 검투사 격파 시 `level_up` 폴레이·`0.045s` 히트스톱·`22ms` 햅틱·이중 황금/에메랄드 승리 링 연출 적용.
    - **공성전 포격(Cannonball) 타격감·저스트 회피·전장 물리 연동 (`updateSiegeBattlefieldFx`)**:
      - 포탄 착탄 시 `skill_flame` 폴레이, `scorch` 바닥 데칼, `14ms` 햅틱 추가.
      - 폭발 반경(`1.1x`) 내 저스트 회피(`perfectDodgeWindow`) 성공 시 카운터 버프 발동, 반경 내 비보스 공성 몬스터에게 범위 폭발 피해(`attackPower * 0.55`)와 방사형 넉백(`24px`)·스태거(`10`) 적용.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 45.60s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-034
- **실행 일시**: 2026-12-30 00:31 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (2) 비주얼·UI/UX·아트 완성도 (그랜드 콜로세움 이중 황동 링·화로 라이팅, 공성전 성채 마당 볼류메트릭 화로·왕실 깃발, 웜 파치먼트 입체감·포커스 링·숫자 정렬 고도화)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·장문 텍스트 0건. 콜로세움·공성전 모드에서 이질적이던 무한 격자 룬 앵커를 제거(Replace & Refine)하고 전장 고유 건축 디테일로 대체, `prefers-reduced-motion`·`perfTier === 'low'` 및 `localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **그랜드 콜로세움 투기장 라이팅·건축 디테일 (`render`)**: 단선 호박색 원 테두리를 이중 황동/금박 링(`COLOSSEUM_ARENA_RADIUS` + 내곽 상감 링), 8방위 나침반 눈금, 중앙 결투 메달리온, 그리고 외곽 8개 전장 화로(Zero-GC 캐시 앰버 글로우 스탬프·단철 화로대·흔들리는 불꽃)로 고도화.
    - **전장 모드별 바닥 노이즈 정리 & 보스 원점 크레스트 (`render`)**: 콜로세움·공성전 모드에서는 이질적인 무한 격자 룬 앵커를 숨기고, `infinite_tower`·`episode` 모드에는 `(0, 0)` 원점의 보스 소환 메달리온 크레스트를 추가해 공간 기준점 강화.
    - **공성전 성채 마당 볼류메트릭 화로 & 왕실 깃발 (`drawSiegeCourtyardBackground`)**: 8개 성채 화로에 Zero-GC 캐시 불빛 글로우(`r = 76 * flicker`)와 단철·황동 화로대를 적용하고, 북/남 성벽에 바람에 나부끼는 왕실 진홍·금박 깃발 4기를 배치(`isReducedMotion()` 시 정적 유지).
  - `src/quest/quest.css`
    - **웜 파치먼트 입체감·가독성·Apple HIG 포커스 링**: `.bq-parchment-sheet`, `.bq-scroll-body`, `.bq-stone-hud`에 상단 음각 하이라이트(`inset 0 1px 0 rgba(255, 252, 244, 0.72)`)와 따뜻한 세피아 깊이 그림자를 적용하고, `.bq-stone-slot`에 `font-variant-numeric: tabular-nums`를 추가해 실시간 수치 흔들림 제거. `.bq-btn-*` 및 `.bq-row*` 인터랙티브 요소에 황동 골드 `:focus-visible` 아웃라인 통일.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 45.10s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-035
- **실행 일시**: 2026-12-30 01:28 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (3) 기획·성장·콘텐츠 루프 (월드 공성전 정복자 영구 마스터리 & 40화 연대기 캠페인 4막 마스터리 계정 시너지 통합)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·장문 텍스트 0건. 공성전 헤더 기존 상태 라인과 인벤토리 빌드 공유 카드의 기존 마스터리 집계 흐름에 자연 통합, Zero-Emoji·`ko`/`en` 이중 언어·기존 `localStorage`(`snshero_world_siege_state_v1`, `clearedStages`) 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/worldSiege.ts`
    - 기존 영속 필드 `totalVictories` 기반 **월드 공성전 정복자 마스터리 4티어(`SIEGE_CONQUEROR_TIERS`: 1/3/7/15승)** 추가(`ATK +5%~+20%`, `DEF +6%~+24%`, `Gold +6%~+24%`, `MagicFind +5%~+20%`).
    - `getSiegeConquerorSummary` 및 `getCachedSiegeConquerorSummary` 구현(`saveSiegePersistentState` 시 자동 캐시 갱신).
  - `src/quest/rpgData.ts`
    - `clearedStages` 기반 **40화 연대기 캠페인 4막 마스터리(`CAMPAIGN_MASTERY_TIERS`: 10/20/30/40화 클리어)** 추가(1막 정복자~4막 연대기 군주, `ATK +6%~+26%`, `HP +6%~+26%`, `EXP +8%~+30%`, `CDR +2%~+8%`).
    - `ComputedHeroStats` 및 `computeHeroTotalStats`에 `siegeConqueror`와 `campaignMastery` 영구 스탯 배율·보너스 통합.
  - `src/quest/components/InventoryModal.tsx`
    - 빌드 공유 카드(`shareHeroBuild`)의 `masteryLabels`에 공성전 정복자 및 캠페인 4막 마스터리 활성 티어 자동 반영.
  - `src/quest/components/QuestSiegeOverlay.tsx`
    - 공성전 상단 상태 텍스트에 활성 정복자 마스터리 티어 또는 다음 해금 목표(`정복 마스터리 N/M`)를 인라인으로 표시해 20분 임시 버프 외 영구 성장 동기를 즉시 제공.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 46.95s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-036
- **실행 일시**: 2026-12-30 02:08 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (4) 마케팅·바이럴·유입 전환 (월드 공성전 함락 피크 모멘트 도전장 공유 루프, 공성전 딥링크·UTM 어트리뷰션 및 `game.html` SEO/OG/JSON-LD `featureList` 최신화)
- **안티-클러터 준수**: 상시 HUD 버튼·배지·팝업 추가 0건. 오직 공성전 함락 승리 결과 화면(`phase === 'victory'`)에만 최소 `44px` 원탭 공유 버튼을 배치했고, `game.html` 메타·구조화 데이터만 보강해 화면 시각 노이즈 0건 유지. Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/shareBridge.ts`
    - `buildVictorySharePayload`의 `mode === 'siege'` 분기에 `mode=siege`·`streak`(누적 정복 횟수)·전용 `utm_source=siege_share` 파라미터와 한·영 정복 횟수 포함 카피 추가.
    - `buildDeepLinkEntryToast`·`buildDeepLinkCtaLabel`에 `intent.mode === 'siege'` 전용 환영 토스트 및 도전장 수락 CTA 추가.
  - `src/quest/components/QuestSiegeOverlay.tsx`
    - 공성전 함락 승리 오버레이(`phase === 'victory'`)에 `data-testid="siege-share-victory-btn"` 원탭 도전장 공유 버튼(1200×630 PNG 카드 + 딥링크 공유, 2.4초 완료 피드백) 통합.
  - `game.html`
    - `meta[name="description"]`, `og:description`, `twitter:description` 및 `VideoGame` JSON-LD `featureList`에 40화 오픈월드·4원소 반응·매시 30분 월드 공성전·엘윈 콜로세움·무한의 탑·6대 계정 마스터리·16곡 OST를 반영해 검색·SNS·AI 발견성 강화.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 48.10s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-037
- **실행 일시**: 2026-12-30 03:05 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (1) 전투 타격감·액션·게임플레이 깊이 (중앙 성채 3중 성벽 공성전 인스턴스 3타 파쇄 콤보, 절차적 WebAudio 폴레이, 히트스톱, 모바일 햅틱, 플로팅 전투 텍스트 및 성벽 붕괴 물리 연출)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·장문 텍스트 0건. 공성전 캔버스 내부 다이제틱 피드백(플로팅 데미지·파쇄 콜아웃·이중 충격파·성벽 붕괴 파편·오디오·햅틱)만 고도화, Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/components/QuestSiegeOverlay.tsx`
    - **절차적 WebAudio 폴레이 & 모바일 햅틱 연동 (`QuestAudioManager`, `pulseHaptic`)**: 일반 베기(`slash`), 치명타/파쇄 일격(`crit` + 8~14ms), 수비군 처치(`kill` + 10ms), 성벽 붕괴(`stagger_break` + 32ms), 무한 물약(`heal` + `skill_flame` + 18ms), 최종 함락 승리(`achievement` + `level_up` + `[24, 40, 36]ms`) 사운드·진동 전면 통합.
    - **3타 파쇄 콤보(Siege Breaker) & 치명타·히트스톱 (`triggerPlayerAttack`, `tick`)**: `1.6초` 콤보 윈도우 내 3번째 공격마다 `1.65배` 파쇄 일격(광역 `104px`, 이중 주황/황금 링, `0.045s` 히트스톱, `파쇄 일격!`/`BREAKER!` 콜아웃) 발동, 일반 타격 `22%` 치명타(`1.55배`, `0.022s` 마이크로 히트스톱) 및 캔버스 아웃라인 플로팅 전투 수치(`SiegeFloatText`) 추가.
    - **성벽 붕괴 통합 물리 연출 (`handleWallBreach`)**: 플레이어·아군 성벽 파괴를 단일 핸들러로 통합해 `0.075s` 히트스톱, `15px` 쉐이크, 이중 붕괴 충격파(`165px`/`115px`), `28개` 석재·불티 파편, 해당 성벽 잔존 수비군 일괄 격파, 한·영 붕괴 배너 연출 적용.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 46.16s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-038
- **실행 일시**: 2026-12-30 04:06 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (2) 비주얼·UI/UX·아트 완성도 (중앙 성채 공성전 캔버스 중세 성채 석조 바닥·왕실 진격로·성벽 균열/폐허·6개 성벽 화로·접지 그림자·다이제틱 3타 콤보 핍·불화살 궤적·전장 비네팅 아트 고도화)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·장문 텍스트 0건. 기존 평면 회색 사각형·단색 원형 프리미티브를 웜 파치먼트·황동·석조 중세 아트로 전면 교체(Replace & Refine), `prefers-reduced-motion` 준수, Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/components/QuestSiegeOverlay.tsx`
    - **중세 석조 마당 & 왕실 진격로**: 따뜻한 암갈색 그라데이션 석조 마당, 엇갈린 판석 줄눈, 중앙 황동·금박 테두리 진격로 및 가장자리 대기 비네팅 구현.
    - **요새 석조 성벽 & 단계별 파괴 균열·폐허·성벽 화로**: 각 성벽에 입체 베벨 석조 그라데이션, 황동 리벳 성가퀴(Merlons), 철제 보강 성문 아치, HP `72%`/`35%` 미만 시 불타는 균열, 파괴 후 무너진 석재 잔해, 상·하단 6개 성벽 화로 불빛(Reduced-Motion 대응), 황동 테두리 HP 바 적용.
    - **접지 그림자·다이제틱 3타 파쇄 콤보 핍·불화살 궤적**: 모든 아군·수비군·플레이어 발밑에 타원형 접지 그림자와 외곽선 네임플레이트를 추가하고, 플레이어 발밑 3타 콤보 핍(2타 후 주황 파쇄 준비 발광)과 수비군 불화살 모션 트레일을 구현.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 53.96s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-039
- **실행 일시**: 2026-12-30 07:17 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (3) 기획·성장·콘텐츠 루프 (룬워드 조합표 8종→12종 아키타입 확장 & 다중 룬워드 공명 3티어 성장 시스템 통합)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·탭·배지 0건. 기존 인벤토리 룬워드 조합표 헤더 우측에 공명 진행도·활성 티어만 간결하게 통합하고 빌드 공유 카드 `masteryLabels`에 자동 반영, Zero-Emoji·`ko`/`en` 이중 언어·기존 `localStorage` 장비/룬 데이터 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/rpgData.ts`
    - **`QUEST_RUNEWORDS` 8종→12종 확장**: 기존 미활용 2룬 조합을 살려 4개 신규 빌드 아키타입 룬워드 추가 — `빙혈 서약`(Frost+Blood: 쿨감·흡혈·HP), `태양성채`(Aegis+Ember: 공·방·HP), `심연의 돌풍`(Gale+Abyss: 치피·이속·MF·골드), `성좌의 서리`(Frost+Star: 쿨감·치명타·MP재생).
    - **다중 룬워드 공명 3티어(`RUNEWORD_RESONANCE_TIERS`, `getRunewordResonanceSummary`)**: 장착 장비 내 활성 룬워드 `2 / 4 / 6개` 달성 시 `룬 각인 공명`~`성진 룬워드 군주` 영구 배율(`ATK +8%~+25%`, `HP +6%~+20%`, `CDR +3%~+10%`, `MF +10%~+35%`)을 `ComputedHeroStats` 및 `computeHeroTotalStats`에 통합.
  - `src/quest/components/InventoryModal.tsx`
    - 룬워드 조합표 헤더를 동적 레시피 수(`12종`) + 다중 룬워드 공명 상태/목표(`룬 공명 N/2` 또는 활성 티어명) 표시로 정돈하고, 빌드 공유 카드(`shareHeroBuild`)에 룬워드 공명 티어 자동 포함.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 33.73s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-040
- **실행 일시**: 2026-12-30 08:06 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (4) 마케팅·바이럴·유입 전환 (영문 `/en/game/` JSON-LD `VideoGame`·`FAQPage`·`<noscript>` 완전 영문화, 한·영 12종 룬워드·다중 룬워드 공명 메타 동기화, PWA 매니페스트 설명 최신화·웹소설 바로가기 추가 및 SEO 페이지 잔여 이모지 제거)
- **안티-클러터 준수**: 인게임 HUD·버튼·모달·배지 변경 0건. 검색엔진·AI 크롤러·SNS 공유 프리뷰·PWA 홈 화면 바로가기 메타데이터만 정교하게 고도화해 게임 화면 시각 노이즈 0건 유지, Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `scripts/generate-seo-pages.mjs`
    - `/en/game/index.html` 생성 시 `game.html`에서 그대로 복사되던 한국어 `<script type="application/ld+json">` (`VideoGame` + `FAQPage`)와 `<noscript>` 블록을 100% 최신 영문 구조화 데이터(`4-way Elemental Reactions`, `hourly :30 World Siege`, `Elwin Colosseum`, `12 Runewords & Multi-Runeword Resonance`, `6 Account Masteries`, `16-Track Original OST`, `priceCurrency: 'USD'`) 및 영문 `<noscript>` 크롤러 요약으로 완전 로컬라이즈.
    - `enGameDesc`의 구버전 `8 Runewords` 표기를 최신 기능 스펙으로 동기화.
    - 생성되는 위키·SEO 랜딩 HTML의 언어 전환 버튼(`🌐`) 및 공식 웹소설 CTA(`📖`) 잔여 이모지 제거(Zero-Emoji 통일).
  - `game.html`
    - 한국어 `VideoGame` JSON-LD `featureList`의 `8종 룬워드`를 `12종 룬워드 및 다중 룬워드 공명`으로 최신화.
  - `public/game-manifest.json`
    - PWA `description`을 최신 핵심 콘텐츠(40화 오픈월드·4원소 반응·매시 30분 월드 공성전·엘윈 콜로세움·12종 룬워드·16곡 OST)로 최신화하고, 4번째 PWA 홈 화면 바로가기(`40화 공식 웹소설`, `/book?utm_source=pwa_shortcut`)를 추가해 소설-웹툰-게임 크로스미디어 재방문 전환 강화.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 40.71s + `post-build.js` 190개 다국어 SEO 페이지 재생성), `dist/en/game/index.html` 영문 JSON-LD·`<noscript>` 주입 검증 및 `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-041
- **실행 일시**: 2026-12-30 09:24 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (1) 전투 타격감·액션·게임플레이 깊이 (동료 원소 협공 & 피니셔·무력화 연계 어시스트, 퍼펙트 회피 적 탄환 반사(Deflect), 저체력 적 처형 피니셔(Execution Finisher))
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·텍스트 패널 0건. 모든 전투 피드백을 캔버스 내 교차 참격 VFX, 반사 파동, 전투 폴리(Foley), 짧은 히트스톱·햅틱, 간결한 한/영 전투 콜아웃(`탄환 반사!` / `DEFLECT!`, `처형!` / `EXECUTE!`, `마무리 일격!` / `EXECUTE +35%!`)으로만 표현. Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **퍼펙트 회피 적 탄환 반사(Projectile Deflection)**: 퍼펙트 회피 윈도우(`perfectDodgeWindow > 0`) 중 적 투사체와 접촉 시 단순 소멸 대신 아군 관통 성진 블레이드(`fromEnemy = false`, 속도 1.9배 역반사, 피해 2배/최소 ATK 1.65배, `pierce: 2`, `staggerPower: 36`, `element: 'astral'`, `canExecute: true`)로 반사하며 시안 링 VFX + `탄환 반사!` / `DEFLECT!` 콜아웃 출력.
    - **저체력 처형 피니셔(`canExecute` & `damageMob`)**: 3타 콤보 피니셔(근접·원거리), 4영웅 대시 스트라이크(실리아 역회피 연사·그림리 강타·이그니스 화염 궤적·카단 돌진), 반사 탄환에 `canExecute: true` 부여. 일반/비무력화 대상 HP 22% 이하 또는 타격 후 12% 미만 잔여 시 즉결 처형(교차 크림슨-골드 참격 VFX, 히트스톱·햅틱, 소량 보너스 골드, `처형!` / `EXECUTE!`), 보스·콜로세움 정예 HP 15% 이하 시 +35% 마무리 증폭(`마무리 일격!` / `EXECUTE +35%!`).
    - **동료 원소 시너지 & 연계 협공 어시스트(`updateCompanions`, `triggerCompanionFollowUpAssist`)**: 실리아(번개 `lightning`·무력화 14), 이그니스(화염 `flame`·무력화 16), 그림리(서리 `frost`·무력화 22·비보스 18px 넉백·황금 충격파 링)로 동료 공격이 4원소 반응 및 보스 그로기 루프에 직접 기여하도록 고도화. 플레이어 3타 피니셔 또는 보스/정예 무력화(Guard-Break) 발생 시 파티 동료(독립 공성 AI 제외)의 스킬 쿨타임을 `0.85초` 즉시 단축해 협공 리듬 강화.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 1m 49s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-042
- **실행 일시**: 2026-12-30 10:35 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (2) 비주얼·UI/UX·아트 완성도 (던전·무한의 탑 성소 문장 및 4개 화로 라이팅, 다이제틱 처형 임계 마크·잔상 HP바, 영웅 3타 콤보 핍·동료 원소 문장, Zero-GC 글로우 스탬프 60fps 최적화)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배지·텍스트 패널 0건. 처형 가능 상태·3타 피니셔 준비·동료 협공 준비를 모두 캔버스 다이제틱 기호와 기존 보스 HP바 15% 눈금으로만 시각화해 화면 밀도를 유지. `prefers-reduced-motion`·`perfTier === 'low'` 대응, Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **던전·무한의 탑 성소 아키텍처 & 4개 화로 라이팅**: `(0, 0)` 원점 문장을 8방향 나침반 눈금이 새겨진 이중 황동/크림슨 성소 문장과 대각선 4개 성소 화로(Zero-GC 캐시 불빛 글로우·석재 받침대·보스 출현 시 크림슨 의식화 전환)로 격상.
    - **Zero-GC 60fps 글로우 최적화**: 몹 화상(`burnTimer`)·냉기(`chillUntil`) 및 플레이어 발밑 오라의 매 프레임 `ctx.createRadialGradient` 동적 생성을 캐시된 `getGlowStamp`로 전면 교체해 대규모 웨이브 GC 스터터 제거.
    - **다이제틱 처형 임계 마크 & 잔상 HP바(`displayHp`)**: 일반/정예 몹 HP바를 웜 파치먼트 잉크 프레임(`#241c17`·`#9c7432`)·황금 잔상 감쇠 바(`#f4d483`)·처형 임계 눈금(`22%` / `15%`)으로 리파인하고, 처형 구간 진입 시 머리 위 크림슨-골드 다이아몬드 마크 및 발밑 점선 링을 표시.
    - **영웅 3타 콤보 핍 & 동료 원소 문장**: 영웅 발밑에 3타 콤보 진행도를 보여주는 다이아몬드 핍 3개(3타 처형 피니셔 준비 시 황금 점등)를 추가하고, 파티 동료(실리아·이그니스·그림리) 발밑에 원소 문장 링 및 협공 준비(`cdTimer <= 0.18`) 황금 플레어를 추가.
  - `src/quest/components/QuestArenaOverlay.tsx`
    - 액트 보스 및 일반 보스 HP바 기존 페이즈 눈금(`30%`·`65%`) 옆에 **15% 처형(+35%) 임계 눈금**을 추가해 보스 마무리 구간을 직관적으로 인지 가능하도록 통합.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 1m 34s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-043
- **실행 일시**: 2027-01-02 11:38 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (3) 기획·성장·콘텐츠 루프 (4대 장비 세트 4세트 종결 캡스톤 확장, 스킬 각성 시너지 8종→12종 교차 빌드 확장, 계정 영구 환생 초월 마스터리 4티어 통합)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·탭 0건. 4세트 캡스톤은 기존 인벤토리 세트 검사기(`X/4`)에 자동 반영하고, 환생 초월 마스터리는 환생 진행 모달의 기존 요약 표와 인벤토리 마스터리 스트립(`reincarnation > 0` 시에만 노출)에 자연스럽게 통합. Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/rpgData.ts`
    - **4대 장비 세트 4세트 종결 캡스톤(`QUEST_EQUIP_SETS`)**: `QuestEquipSetTier.pieces`를 `2 | 3 | 4`로 확장하고 4개 세트 모두에 4세트 캡스톤 효과 추가 — 성진 수호단(ATK +18%·쿨감 +10%·치명피해 +40%), 백은 성기사단(HP +22%·방어 +40·흡혈 +4%), 홍련의 심연(ATK +22%·치명타 +12%·치명피해 +55%), 엘윈 질풍단(공속 +0.35·이속 +22·골드/매직 발견 +30%).
    - **스킬 각성 시너지 8종→12종 확장(`QUEST_SKILL_SYNERGIES`)**: 교차 아키타입 보조 시너지 4종(`성진 결투가`, `질풍의 사냥꾼`, `빙결 요새`, `뇌전 과부하`)을 추가해 레벨업 드래프트 빌드 선택지 다변화.
    - **환생 초월 마스터리 4티어(`REINCARNATION_MASTERY_TIERS`, `getReincarnationMasterySummary`)**: NG+1(`성진의 귀환자`)·NG+3(`윤회의 검성`)·NG+5(`영겁의 수호자`)·NG+10(`신화의 초월자`) 4단계 영구 마스터리를 추가하고 `computeHeroTotalStats`에 완전 통합.
  - `src/quest/components/InventoryModal.tsx`
    - 장비 세트 검사기 분모를 고정 `/3`에서 세트 최대 티어(`/4`) 동적 표기로 개선하고, `reincarnation > 0` 플레이어의 인벤토리 마스터리 요약 줄에 현재 환생 마스터리 칭호 및 다음 환생 목표를 표시.
  - `src/quest/components/QuestEndingCreditsOverlay.tsx`
    - 환생 안내 모달의 구형 계승 수치(`+6 ATK, +25 HP`)를 실제 스탯 공식(`+10 ATK, +45 HP`)과 동기화하고, 다음 환생 회차에 활성화되는 **환생 초월 마스터리 칭호·효과** 미리보기 행을 통합.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 39.08s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-044
- **실행 일시**: 2027-01-02 12:07 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (4) 마케팅·바이럴·유입 전환 (빌드 도전장 공유 카드 치명타율 100배 표기 버그 수정 및 4세트·12종 스킬 시너지·환생 초월 칭호 통합, 제40화 엔딩 공유 환생 칭호 연동, 한·영 `/game`·`/en/game/` SEO·JSON-LD·`<noscript>` 최신화)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·배너 0건. 기존 인벤토리 빌드 공유 버튼과 제40화 엔딩 공유 버튼의 출력 품질(치명타율 정확도·시너지·환생 칭호)과 검색·소셜 메타데이터만 고도화. Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/components/InventoryModal.tsx`
    - **바이럴 빌드 카드 치명타율 100배 표기 버그 수정**: 이미 백분율 정수인 `totalStats.critChance`에 `* 100`을 중복 곱해 `1200%`로 표기되던 결함을 `Math.round(totalStats.critChance || 0)`로 바로잡음.
    - 빌드 공유 시 활성화된 **12종 스킬 각성 시너지(`activeSynergyLabels`)**와 **환생 초월 마스터리 칭호(`reincarnationMastery.activeTier`)**를 최우선 하이라이트로 전달.
  - `src/quest/shareBridge.ts`
    - `HeroBuildShareParams`에 `activeSynergyLabels?: string[]`를 추가하고, 1200×630 빌드 도전장 PNG 카드의 세트 행을 `세트·시너지 / SETS & SYN`으로 확장해 4세트 캡스톤과 각성 스킬 시너지를 함께 노출.
    - `VictoryShareParams`에 `prestigeTitle?: string`을 추가해 제40화 완결·환생 공유 문구에 해금된 환생 초월 칭호가 자동 포함되도록 개선.
  - `src/quest/components/QuestEndingCreditsOverlay.tsx`
    - 제40화 엔딩 공유(`handleShareFinale`) 시 다음 환생 회차에 해금되는 환생 초월 마스터리 칭호(`getReincarnationMasterySummary`)를 자동 주입.
  - `game.html` & `scripts/generate-seo-pages.mjs`
    - 한국어 `/game` 및 영문 `/en/game/`의 `<meta name="description">`, JSON-LD `VideoGame.featureList`·`description`, `<noscript>` 본문을 최신 코어 피처(4원소 반응·탄환 반사·처형 피니셔, 4세트 캡스톤·12종 스킬 시너지·12종 룬워드·4티어 환생 초월 마스터리)와 1:1 동기화.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 33.04s + `post-build.js` 190개 다국어 SEO 페이지 생성), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-045
- **실행 일시**: 2027-01-02 13:20 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (1) 전투 타격감·액션·게임플레이 깊이 (액티브 스킬 연계 마검 연격(Spellblade Weave), 오버킬 연쇄 폭발(Overkill Chain Detonation), 성진 피버 종결 슈퍼노바 폭발(Fever Supernova Climax))
- **안티-클러터 준수**: 신규 HUD 버튼·게이지·모달 0건. 모든 연쇄 전투 메커니즘을 캔버스 충격파 링·스파크·지면 그을음·플로팅 콜아웃(`마검 연격!`, `오버킬 폭발!`, `성진 피버 폭발!`)·절차적 폴레이·모바일 햅틱으로만 다이제틱하게 전달. 전용 `overkillQueryBuf` 분리로 중첩 쿼리 안전성 확보, Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **마검 연격(`spellbladeTimer`, `spellbladeColor`)**: 액티브 스킬 시전 시 2.4초간 다음 기본 공격(원거리 투사체·근접 베기 양쪽 모두)을 스킬 원소 색상의 강화 공격으로 승격 — 피해 `+28%`, 보스 무력화 `+10`, 원거리 관통 `+1`/근접 사거리 `+14%`, 충격파 링·스파크·콜아웃 연출.
    - **오버킬 연쇄 폭발(`overkillQueryBuf`, `lastOverkillBlastAt`)**: 처형 피니셔·치명타·피버 상태에서 비보스 몬스터를 초과 피해로 처치 시(350ms 쿨다운, 재귀 방지 `allowOverkill=false`) 반경 `88px` 주변 적에게 처치 타격의 `35%`(최대 `1.8×` ATK) 광역 폭발·넉백·그을음·크림슨-골드 충격파·햅틱(`10ms`) 발동.
    - **성진 피버 종결 폭발(`triggerFeverSupernova`)**: 성진 피버 종료 순간 반경 `178px` 범위에 `2.4×` ATK(처형 가능·보스 무력화 `+18`) 슈퍼노바 충격파와 `0.045s` 히트스톱·카메라 쉐이크(`5.4`)·모바일 햅틱(`24ms`)·이중 황금/에메랄드 링을 방출해 피버에 확실한 클라이맥스를 부여.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 33.52s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-046
- **실행 일시**: 2027-01-02 14:21 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (2) 비주얼·UI/UX·아트 완성도 (다이제틱 마검 연격 회전 원소 문장 & 성진 피버 폭발 예고 링, 오픈월드 256×256 Zero-GC 비네팅 캐시 및 엘윈 마을·선술집 60fps 조명 최적화)
- **안티-클러터 준수**: 신규 HUD 버튼·게이지·모달 0건. AAA-045의 마검 연격·피버 폭발 타이밍을 영웅 발밑 캔버스 다이제틱 링만으로 시각화해 화면 밀도를 유지했으며, `prefers-reduced-motion`·`perfTier === 'low'`·Zero-Emoji·`ko`/`en`·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/arenaEngine.ts`
    - **다이제틱 마검 연격 회전 원소 문장(`spellbladeTimer > 0`)**: 액티브 스킬 시전 후 다음 기본 공격이 강화된 상태임을 영웅 발밑의 스킬 원소 색상 이중 회전 아크(반경 `33px`) 및 Zero-GC 글로우 스탬프로 직관적으로 표시.
    - **성진 피버 슈퍼노바 폭발 예고 펄스**: 피버 종료 1.25초 전부터 카운트다운 링이 크림슨-골드 펄스로 전환되며 외곽 확장 예고 링이 나타나 178px 종결 폭발 타이밍을 자연스럽게 인지 가능.
  - `src/quest/engine.ts`
    - **오픈월드 Zero-GC 비네팅 캐시(`getFieldVignetteStamp`)**: 매 프레임 60~240회 동적 할당되던 풀스크린 `createRadialGradient`(시네마틱 깊이·저체력·피격·치명타 비네팅)를 사전 베이킹된 `256×256` 오프스크린 캔버스 3종(`fieldDepthVigCanvas`·`fieldDangerVigCanvas`·`fieldGoldVigCanvas`) + `globalAlpha` 합성으로 전면 교체(`destroy()` 해제 포함).
    - **엘윈 마을·선술집 조명 Zero-GC 최적화**: 선술집 벽난로·촛불 및 엘윈 기지마을 가로등의 매 프레임 `createRadialGradient` 생성을 캐시된 `getCachedRadialStamp('warm')` + `reducedMotion` 대응으로 교체해 60fps 안정성 향상.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 32.75s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.

## AAA-047
- **실행 일시**: 2027-01-02 15:11 KST
- **작업 브랜치**: `dev`
- **선정 영역**: 영역 (3) 기획·성장·콘텐츠 루프 (4인 영웅 결속 마스터리 4티어 & 비출전 영웅 특성 20% 패시브 공명 시스템 통합)
- **안티-클러터 준수**: 신규 HUD 버튼·모달·탭 0건. 기존 영웅 전당 카드 부제에 각 영웅의 누적 특성 레벨을 통합하고, 특성 강화 섹션 상단에 웜 파치먼트 결속 요약 바 1줄과 인벤토리 마스터리 요약 줄(해금 시에만 노출)만 추가. Zero-Emoji·`ko`/`en` 이중 언어·`localStorage` 100% 하위 호환.
- **핵심 변경 파일 및 내용**:
  - `src/quest/rpgData.ts`
    - **비출전 영웅 특성 20% 패시브 공명(`computeHeroTotalStats`)**: 기존에는 출전 중인 단일 영웅의 직업 특성만 적용되던 구조를 개선해, 비출전 3인 영웅에게 투자한 특성 수치의 20%가 자동으로 출전 영웅에게 공명되도록 변경.
    - **4인 영웅 결속 마스터리 4티어(`HERO_FELLOWSHIP_TIERS`, `getHeroFellowshipSummary`)**: 4인 영웅 전체 특성 총합 레벨(5 / 15 / 30 / 50, 또는 4인 모두 육성 시 40)에 따라 `엘윈 결속 I`·`성진 기사단 II`·`4인 영웅 서약 III`·`전설의 원정대 IV`(최대 ATK +30%·HP +26%·치명타 +12%·치명피해 +30%·쿨감 +10%·MF +25%) 계정 영구 마스터리를 부여하고 `ComputedHeroStats`에 통합.
  - `src/quest/components/ElwinFacilityModals.tsx`
    - 영웅 선택 카드 하단에 각 영웅의 누적 특성 레벨(`특성 Lv.X` / `Traits Lv.X`)을 표기하고, 특성 강화 영역 상단에 4인 결속 현재 티어·육성 영웅 수(`X/4`)·20% 공명 안내·다음 목표를 한눈에 보여주는 요약 바를 통합.
  - `src/quest/components/InventoryModal.tsx`
    - 인벤토리 마스터리 요약 스트립에 4인 영웅 결속 티어를 연동(해금 시 노출)하고, 빌드 도전장 공유 카드 `masteryLabels`에도 자동 포함.
- **빌드 검증 결과**: `npx tsc --noEmit` 통과(에러 0건), `npm run build` 성공(`vite build` 32.97s + `post-build.js`), `public/version.json`·`public/sitemap.xml` 원복 완료.
