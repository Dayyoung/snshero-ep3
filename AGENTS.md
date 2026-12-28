# SNS히어로 에이전트 지침서 (AGENTS.md)

## 작업 시작 전 최신 소스 동기화 필수 원칙 (Always `git pull` Before Starting Work)
1. **모든 작업 착수 전 `git pull` 의무 실행**:
   - 코드 수정, 문서 편집, 빌드, 스킬 실행 등 **어떠한 작업을 시작하기 전에도 반드시 먼저 원격 저장소에서 최신 소스를 받아와(`git pull --rebase --autostash origin main` 또는 `git pull origin main`) 로컬 작업 트리를 최신 상태로 유지**한다.
   - 충돌(conflict)이 발생하면 임의로 덮어쓰지 않고 최신 원격 변경사항을 보존한 상태로 안전하게 병합·해결한 뒤 작업을 진행한다.

## Git 단일 개발 브랜치(`dev`) 및 `main` 배포 전용 필수 원칙 (Single `dev` Branch Workflow — 모든 채팅 세션 필수)
1. **모든 개발·수정은 단일 영구 개발 브랜치(`dev`)에서만 수행 (Never Edit Directly on `main`)**:
   - 코드 수정, 기능 개발, UI/UX 개선, 버그 수정, 문서 편집 등 **어떠한 파일 수정도 `main` 브랜치에서 직접 진행·커밋하는 것을 엄격히 금지**한다.
   - 매 작업마다 새 브랜치를 남발하지 않고, **단일 영구 개발 브랜치 `dev` 1개만 유지**하며 작업을 누적한다:
     ```bash
     git checkout dev || git checkout -b dev main
     ```
   - `main`에 새 원격 커밋이 있으면 `dev`에서 `git pull --rebase --autostash origin main` 또는 `git merge main`으로 동기화한 뒤 `dev`에 로컬 커밋을 누적한다.
2. **`main` 브랜치 일괄 병합 및 푸시는 배포(`@deploy-snshero` / `/git-push`) 시점에만 수행**:
   - `main` 브랜치에는 중간 작업이나 미검증 커밋을 직접 남기지 않는다. (`launchd` 자동 동기화가 `main`의 새 커밋을 감지해 자동 푸시하므로, `dev`에서 로컬 커밋을 누적해야 의도치 않은 자동 푸시를 방지할 수 있다.)
   - 테스트와 빌드가 완료되어 실제 배포할 준비가 끝난 뒤 사용자가 `@deploy-snshero` 또는 명시적 배포를 요청할 때만, `git checkout main && git merge --no-ff dev`로 한 번에 병합·커밋(자동 푸시 트리거)한 뒤 다시 `git checkout dev && git merge --ff-only main`으로 복귀한다.

## 이미지 생성 시 Google Flow + Nano Banana 3 의무 사용 원칙 (Mandatory Google Flow Nano Banana 3 Image Generation)
1. **모든 게임 이미지·스프라이트·에셋 생성은 Google Flow `Nano Banana 3` 전담**:
   - 캐릭터 8×3 스프라이트 시트, 보스·NPC·몬스터 시트, 스킬/아이템/오브젝트/타일/로고 등 **모든 게임 이미지 생성·재생성은 내장 `image-generator` 대신 반드시 Google Flow 프로젝트(`https://flow.google.com/project/cc5830fc-ffd9-4f7d-a544-47b9d4a8e5f8`)에서 `Nano Banana 3` (`2K`, 사고 수준 `높음`) 모델로 생성**한다.
   - **화풍 통일 기준**: 모든 인게임 캐릭터·보스·NPC·몬스터·오브젝트는 **젤다의 전설 계열의 아기자기한 ~2.8~3등신 미니어처 치비(Zelda-chibi) 2D RPG 화풍**(선명한 외곽선, 밝고 생동감 있는 채색, 귀여운 비율)으로 통일한다.
   - 8×3 캐릭터/보스 스프라이트 시트는 상반신 원안 초상화(`PORTRAITS`, `public/hs-assets/upper-hd/**` 또는 `public/hs-assets/bosses/cutouts/**`)를 기준 이미지로 삼아 **`8:1` 비율 3모션 스트립(walk / atk / idle, `#00FF00` 순수 크로마키 배경)**으로 생성한 뒤 `scripts/forge_zelda_8x3_sprites.py`로 크로마키 제거 및 `2048×768` (`256×256` 셀) 8×3 투명 WebP로 합성한다.
2. **상반신 초상화↔게임 캐릭터 100% 시각적 일치 원칙**:
   - 모든 보스·영웅·NPC의 인게임 스프라이트는 해당 캐릭터의 상반신 초상화(복장·색상·무기·체형·머리색·장식)와 육안으로 일치해야 하며, 공용 몹 시트 임시 대체로 인해 외형이 전혀 다르게 노출되는 경우 반드시 전용 `Nano Banana 3` 시트를 생성해 교체한다.

## 작업 착수 전 요구사항 인터뷰 원칙 (`interview-me`)
- 오타 수정, 단순 조회, 지시가 명확한 작업은 질문 없이 바로 수행한다.
- 요청에 상위 목표(Why), 대상(Who), 완료 기준(Success), 제약 조건(Constraint) 중 하나라도 빠져 있어서 방향이 달라질 수 있다면, 계획·코드 작성 전에 반드시 `interview-me` 스킬을 먼저 실행한다.
- 인터뷰로 의도가 확정되면 목표(Why)와 하지 않을 것(Out of scope)을 파일로 저장하고, 새 세션에서 깔끔하게 구현할 수 있도록 그 자리에서 턴을 멈춘다.

## 영문 버전 고려사항 및 한·영/다국어 언어팩 작업 필수 원칙 (i18n & English Mode Governance)
1. **기본 영어·한국어 이중 언어(`heroLang.ts`) 100% 의무 준수**:
   - 모든 UI 텍스트·모달·버튼·배지·알림·오류 메시지·SEO/OG 메타는 반드시 `src/i18n/heroLang.ts`(`tr(ko, en)`, `useHeroLanguage()`)를 통해 한국어(`ko`)와 영어(`en`) 모두 누락 없이 제공합니다. (`?lang=en|ko`, `localStorage['hero_language']`, 브라우저 로케일 기반 한국어 외 전 세계 기본값 `'en'` 지원)
   - 신규 화면·기능 개발 시 한국어 문자열만 하드코딩하는 것을 엄격히 금지하며, `GEMINI.md`에 명시된 12개 다국어 언어팩(`ko`, `en`/`gb`, `ja`, `zh-CN`, `zh-TW`, `de`, `es`, `fr`, `id`, `ru`, `th`, `vi`) 대상 뷰에서도 해당 언어 리소스를 누락 없이 함께 갱신합니다.
2. **텍스트 포함 시각 자료·스크린샷·로고·에셋의 언어별 분리 필수**:
   - **게임 가이드 스크린샷(`How to Play`)**: UI 문구가 포함된 실제 게임 캡처 이미지는 한국어용(`public/hs-assets/guide/guide_01..06.webp`)과 **영문 전용(`public/hs-assets/guide/guide_en_01..06.webp`)** 을 별도로 캡처·유지해 `lang === 'en'`일 때 반드시 영문 스크린샷이 표시되도록 분기합니다. (영문 화면에 한국어 UI 스크린샷 노출 절대 금지)
   - **브랜드 로고·아트워크·컷신**: `getSnsLogoUrl(lang)`, 웹소설/웹툰 회차 데이터(`kadanJourneyData.ts` ↔ `kadanJourneyEnData.ts`), 카드·영웅 번역(`i18nData.ts`) 등 모든 언어별 자산을 `lang` 상태에 맞춰 동기화합니다.
3. **한·영 양방향 E2E 검증 의무**:
   - 기능·UI 수정 후 Playwright 등 브라우저 검증 시 한국어(`ko-KR`)뿐만 아니라 **영문(`en-US` / `?lang=en`) 환경에서도 레이아웃 깨짐, 미번역 한글 잔존, 영문 전용 스크린샷/이미지 분기**를 필수로 확인합니다.

## 신규 기능 모바일 최적화 필수 원칙 (Mobile-First & Touch-Optimized Governance)
1. **모바일 뷰포트(`360px~430px` 세로 · `100dvh`) 우선 설계 & 레이아웃 침범 원천 차단**:
   - 새로 추가되거나 수정되는 모든 기능·모달·HUD·위젯은 소형 모바일 화면에서 텍스트 잘림, 요소 겹침, 가로 스크롤(`overflow-x`)이 발생하지 않도록 반응형 레이아웃(`sm:`/`lg:` 분기, `max-h-[90dvh] overflow-y-auto`)으로 설계합니다.
   - 배틀 화면에서는 3×3/전장 슬롯, 카드 핸드, [턴 종료], 카단/실리아 봇 조작부를 가리지 않도록 배치하고 상시 최소화/접기 토글을 제공합니다.
   - 프로모션/웹 뷰어 등 광고 슬롯(`#adsense-mobile-top`, 고정 `52px`) 인접 페이지에서는 메인 CTA 버튼과 광고 영역 사이에 최소 **`32px` 이상 오클릭 방지 세이프존**을 확보합니다.
2. **원핸드 터치 타깃 최소 `44px × 44px` 이상 보장**:
   - 모바일에서 터치하는 모든 버튼, 탭, 카드, 닫기(`✕`)/건너뛰기(`SKIP`) 조작 요소는 최소 `44px`(주요 CTA는 `48px~52px`) 이상의 터치 영역과 충분한 여백을 준수합니다.
3. **모바일 경량 성능 & 직관적 제스처(스와이프·원탭)**:
   - 과도한 블러·무거운 이미지·과밀한 텍스트 나열을 지양하고 WebP 최적화 에셋, 아코디언/페이징 분해(Progressive Disclosure), 터치 스와이프 및 원탭 단축 액션을 우선 적용합니다.
4. **데스크톱 · 모바일 양방향 실측 E2E 검증 의무**:
   - 신규 기능 배포 전 Playwright 검증 시 데스크톱(`1280×800`)뿐 아니라 **모바일 뷰포트(예: `390×844` / `375×812`)** 에서도 터치 가능 여부, 화면 잘림 없음, 광고 오클릭 방지 간격을 반드시 확인합니다.

## YouTube 글로벌 영문 업로드 필수 원칙 (English-Only YouTube Upload Governance)
1. **유튜브(`@snshero`) 업로드 시 100% 영문(English) 의무 사용**:
   - `@snshero` 유튜브 채널에 동영상(16:9 본편) 및 쇼츠(9:16 Shorts)를 업로드할 때는 반드시 **영어 제목(English Title), 영어 설명(English Description), 영어 텍스트 전용 썸네일(English-Only Thumbnail), 영어 쇼츠 오버레이(English-Only Shorts Header/Footer)** 로 작성·제작한다 (`lang: 'en'`).
   - 사용자가 별도로 한국어 업로드를 명시적으로 요청하지 않는 한, 유튜브 제목·본문·썸네일·쇼츠 오버레이에 한글을 혼용하지 않는다.

## `/stone.html` 및 `/game.html` 이원화 아키텍처·업데이트 절대 원칙 (Dual-Track Card Game Governance)
0. **카드 총수 382장 절대 동결 원칙 (Strict 382-Card Cap Freeze Until Expansion)**:
   - 현재 구현된 **수집 가능 카드 382장**(9개 종족 × 25장 = 225장 + 중립 157장)에서 **더 이상 카드를 임의로 추가해서는 절대 안 된다 (382장 엄격 동결)**.
   - 신규 카드 추가 및 카드 풀 업데이트는 오직 **향후 사용자가 확장팩(Expansion) 추가를 명시적으로 지시할 때에만** 진행한다.
1. **`/stone.html` (`src/stone/**`, `public/stone-assets/**`) — 오리지널 하스스톤 1:1 재현 페이지**:
   - **목표**: 오리지널 하스스톤(Hearthstone)의 디자인, 사운드, 물리 타격감, UI/UX, 카드 메커니즘을 최대한 동일하게 따라하여 복원·재현하는 것이 목표인 페이지이다.
   - **장기 로드맵 및 지시 전 변경 금지 원칙**: 현재는 초기 클래식 카드 **382장**으로 동결 구현되어 있으며, 카드 추가는 향후 사용자가 확장팩 추가를 지시할 때만 진행한다 (장기 지향점: 1,000장+ 확장팩 순차 복사·구현). **사용자가 명시적으로 지시하기 전까지는 에이전트가 임의로 `/stone.html`에 카드를 추가하거나 기존 동작을 수정하지 않는다.**
   - **데이터·에셋 완전 격리**: 전용 에셋(`public/stone-assets/**`)과 전용 로컬스토리지 키(`stone_hs_*`)만 사용하여 다른 페이지와 간섭하지 않는다.
2. **`/game.html` (`src/hearthstone/**`, `public/hs-assets/**`) — `stone.html` 업데이트 추종 + 『눈히어로』 독자 IP 독립성 유지**:
   - **목표**: `/stone.html`의 전투 엔진, 카드 배치·능력치·확률 시스템, 애니메이션, 연출, 사운드 구조 등 **기술·게임성 업데이트를 최대한 따라가며 반영**하되, **『눈히어로(SNSHero: 엘윈마을과 카단의 여정)』만의 고유 세계관·캐릭터·아트워크·독자 시스템 독립성을 철저히 유지**한다. (카드 수 역시 확장팩 추가 지시 전까지 **382장**으로 엄격 동결하며 임의 추가 금지.)
   - **반영 및 독립성 수호 기준**:
     - **업데이트 동기화**: 향후 사용자의 지시로 `/stone.html`에 확장팩 카드 추가나 신규 메커니즘·연출 개선이 도입될 경우, `/game.html` 역시 그 완성도와 카드 메커니즘을 최대한 동일하게 따라간다.
     - **눈히어로 고유 정체성 유지**: 모든 카드명·종족·캐릭터 일러스트(전수 고유 눈히어로 아트)·자체 성우/BGM·『카단의 여정』 40화 스토리 보스전·여정 전용 `3장=3배` 각성 법칙·자동플레이 및 눈히어로 보급소 체계 등 눈히어로만의 독창적 IP와 차별화 규칙을 100% 독립적으로 유지한다 (블리자드 원작 이미지/명칭 혼용 금지).
     - **데이터 격리**: `/game.html` 전용 로컬스토리지 키(`hero_hs_*`)를 사용한다.

## 스프레드시트 개선 작업 진행 상태
- **현재 연동 스프레드시트 (공개 CSV)**: `https://docs.google.com/spreadsheets/d/e/2PACX-1vRF82ZJBHIhPsTzzjGm8DFutzw6PtAwqT_iyEB3MG5yKvZrEs354rKHy7YIFIO2zgqKSuRbo62uNyX_/pub?gid=0&single=true&output=csv`
- **마지막 수정 완료 항목 ID**: `[306개 확장 과제 중 162개 완료 (53.0%)] Task [001] ~ [162] 전수 구현 및 빌드 검증 완료 (SCR-01-13~15 홈 클린뷰/위젯독/소원분수, SCR-02-13~15 물리리그/양손잡이/피니셔컷인, SCR-03-13~15 배치워커/스마트렌즈/홀로그램틸트/시너지트리, SCR-04-13~15 어댑티브스트리밍/카테고리캐러셀/스마트번들독/운명선택, SCR-05-13~15 머클트리/2.5x감정사/원핸드흥정/황금블라인드박스)`
- **최종 업데이트 일시**: 2026-09-20 18:45 (KST)

## RSI-SNSHero 바이브코딩 프롬프트 스프레드시트 진행 상태 (`/rsi-snshero`)
- **현재 연동 스프레드시트 (공개 CSV)**: `https://docs.google.com/spreadsheets/d/e/2PACX-1vRMzW-MBD2QmqWD2GZ4KVoKSzO0UdewPXt7Qvsx-z8hpjv3gnT35o4Kgkbxz6CNw4ABnioVkEywSVCv/pub?output=csv`
- **마지막 수정 완료 항목 ID**: `[RSI-001 ~ RSI-025 전수 구현 완료 (25/25개, 100.0%)]`
  - RSI-001: 첫 방문자 3초 SSR 전설 영웅 소환 및 15초 심연 보스전 '소울 버스트(Soul Burst)' 각성 모달 (`FirstVisitOverdriveModal.tsx`, `SoulBurstModal`)
  - RSI-002: 웹소설·뉴스룸 탐색 중 '필드 몬스터 조우 & 방랑 영웅 계약(WildHeroEncounterWidget)' 인카운터 및 24시간 용병 루프 (`WildCardEncounterWidget.tsx`, `WildHeroEncounterWidget`)
  - RSI-003: ?challenge= 결투장 URL 기반 무설치 즉시 대결(InstantDuelBattleModal) 및 양피지 문장(Crest) 전술 공유기 (`InstantChallengeBattleModal.tsx`, `InstantDuelBattleModal`, `challengeCanvasGenerator.ts`)
  - RSI-004: 110종 미니게임 마나/스태미나 연동 및 실시간 영웅 전술 지휘 HUD (맹공 돌격 / 결계 수호 / 비전 원소합일) (`TacticalCommandHUD.tsx`)
  - RSI-005: 모험가 길드의 매일 무료 10연속 영웅 소환 룬 의식(DailyGuildSummonModal) 및 퀘스트 완주 마이크로 퍼널 트래킹 (`DailyFreeGachaModal.tsx`, `DailyGuildSummonModal`)
  - RSI-006: 태초의 영웅 소환 시 룬 진동 촉각 피드백 및 운명의 재배열(운명의 룬 1회 리롤, FateRerollModal) (`FirstVisitOverdriveModal.tsx`, `FateRerollModal`)
  - RSI-007: 판타지 웹소설 챕터 완독 시 '고대 봉인 성물 발굴 및 에피소드 보스 레이드 진입로 해금(StoryArtifactUnsealModal)' (`SecretArtifactDecryptionModal.tsx`, `StoryArtifactUnsealModal`)
  - RSI-008: 길드 척살령/결투 패배 시 즉시 명예 회복 복수전(InstantRevengeDuelModal) 및 모험가 명예 엠블럼 공유 루프 (`InstantRevengeModal.tsx`, `InstantRevengeDuelModal`, Web Share API)
  - RSI-009: 영웅 5인 속성 공명 시너지 매트릭스(ElementalResonanceMatrix) 및 미니게임 고득점 영기(靈氣) 폭주 마력 각성 연출 (`TacticalSynergyMatrix.tsx`, `ElementalResonanceMatrix`)
  - RSI-010: 7일간의 왕국 원정 일지 출석 의식(SevenDayExpeditionModal) 및 길드 전서구(로컬 알림) 연동 (`SevenDayStreakModal.tsx`, `SevenDayExpeditionModal`, `localNotifications.ts`)
  - RSI-011: 초보 모험가 성향 맞춤형 직업군(맹렬한 기사 vs 원소 마도사 vs 은밀한 로그) 스타터 영웅 파티 3초 즉시 편성(AdventurerStarterPartyModal) (`PersonalizedStarterDeckModal.tsx`, `AdventurerStarterPartyModal`)
  - RSI-012: 영지 외곽 마물 출몰 긴급 퀘스트 기반 모험가 파티 원정 파견(GuildBountyExpeditionWidget) 및 방치형 전리품 루프 (`BreakingNewsExpeditionWidget.tsx`, `GuildBountyExpeditionWidget`)
  - RSI-013: 콜로세움 명예 투기장 결투 관전 및 승부 예측 응원 위젯(ColosseumSpectatorWidget)을 통한 관전자 유입 루프 (`SpectatorBettingWidget.tsx`, `ColosseumSpectatorWidget`)
  - RSI-014: 110종 미니게임 시련 달성 칭호 기반 영웅 고유 패시브 룬 각인 시스템(HeroRuneEngravingModal) (`TacticalPassivePerksModal.tsx`, `HeroRuneEngravingModal`, `perkSystem.ts`)
  - RSI-015: 30일 왕국 수호 영웅 배틀 패스 로드맵(KingdomHeroPassModal) 및 방랑 복귀 영웅 환영 2배 영기 부스터 연동 (`TacticalSeasonPassModal.tsx`, `KingdomHeroPassModal`, `seasonPassStore.ts`)
  - RSI-016: 제로-프릭션 모험가 면허증 자동 발급(GuestAdventurerLicenseModal) 및 3초 고속 심연 마수 약점 일격 연출 (`TacticalQuickStrikeModal.tsx`, `GuestAdventurerLicenseModal`)
  - RSI-017: 판타지 웹소설 본문 내 '고대 룬어 주석 해독기(AncientRuneAnnotation)' 및 소설 속 전설 영웅 직접 계약 연동 (`TacticalLoreAnnotation.tsx`, `AncientRuneAnnotation`, `loreRecruitmentStore.ts`)
  - RSI-018: 소설 속 명장면 재현 '전설의 라이벌 결투 챌린지(StoryRivalDuelModal)' 및 1클릭 모험가 도전장 생성기 (`StoryRivalDuelModal.tsx`, `storyDeckPresets.ts`)
  - RSI-019: 소설 속 비전 '성진호흡법(StarBreathing)' 연계 미니게임 마력 수련 및 3x3 전장 오의 개방 HUD(StarBreathingUltimateWidget) (`StarBreathingUltimateWidget.tsx`, `starBreathingStore.ts`)
  - RSI-020: 모험가 길드 의뢰 게시판(GuildBountyBoardModal) 일일 3대 의뢰 및 주간 네임드 보스 토벌 레이드 리텐션 루프 (`GuildBountyBoardModal.tsx`, `guildBountyStore.ts`)
  - RSI-021: 초회 3x3 배틀 '운명의 속성 역상성 파훼(ElementalCounterStrike)' 인터랙티브 튜토리얼 스킵 및 3초 캡처 승리 쾌감 연출 (`ElementalCounterStrikeTutorial.tsx`)
  - RSI-022: 소설 EP8 '적갈기의 기수' 연계 명마 길들이기 QTE 위젯 및 선공권 +1 영구 버프 (`CrimsonManeTamingWidget.tsx`, `mountSystemStore.ts`)
  - RSI-023: 모험가 명예의 전당 랭커 덱 1클릭 복제 시뮬레이션 및 바이럴 공유기 (`RankerDeckMirrorModal.tsx`, `rankerDeckStore.ts`)
  - RSI-024: 미니게임 보스 전리품 연계 3x3 전장 원소 폭풍(Elemental Tempest) 연쇄 스펠 위젯 (`ElementalTempestWidget.tsx`, `elementalTempestStore.ts`)
  - RSI-025: 모험가 길드 명예 칭호 계급장 승급 의식 및 주간 랭킹 정산 리텐션 퍼널 (`GuildRankPromotionModal.tsx`, `guildRankStore.ts`)
- **최종 업데이트 일시**: 2026-10-15 16:16 (KST)
- **다음 작업 안내**: 구글 스프레드시트에 신규 RSI 항목이 추가되면 RSI-026부터 즉시 순차 착수합니다.

### RSI-SNSHero 디자인 가이드 준수 및 사용자 경험(UX) 개선 절대 원칙
1. **DESIGN.md 터미널 플랫 미학 100% 준수**:
   - **서체 통일**: 모든 텍스트, 라벨, 수치, 버튼 캡션은 `font-mono`로 일관되게 렌더링 (비-모노스페이스 서체 금지).
   - **모서리 반경 2단계**: 모달/컨테이너/프레임은 반드시 `rounded-none` (0px), 버튼/인풋/배지는 최대 `rounded-sm` (4px). `rounded-lg/xl/2xl/full` 등 둥근 모서리 일체 사용 금지.
   - **단일 플랫 서피스**: 다색 그라데이션(`bg-gradient-to-...`), 네온 발광, 핑/바운스 애니메이션, 드롭 섀도우를 배제하고 웜크림(`bg-[#fdfcfc]`) 또는 잉크 다크(`bg-[#201d1d]`, `#090d16`) 단일 서피스와 1px hairline 보더(`border border-[#646262]/30`, `border-stone-800`, `border-white/10`)를 적용.
   - **표준 버튼 규격**: `button-primary` (배경 `#201d1d`, 텍스트 `#fdfcfc`, 1px hairline, 4px 모서리, 최소 높이 44px).
2. **사용자 경험(UX) 및 화면 미니멀리즘 절대 원칙 (Progressive Disclosure)**:
   - **플레이어 시야/조작부 침범 원천 차단 (Zero Intrusion)**: 플로팅 버튼이나 HUD가 배틀 보드, 3x3 슬롯, 카드 핸드, 미니게임 터치 조작부를 가로막지 않도록 라우트 격리 및 상시 `[—]` 최소화 접기 토글을 제공.
   - **연속 팝업 폭탄 방지 (스마트 디퍼링)**: 홈 화면 진입 시 여러 팝업이 연쇄적으로 연속 튀어나오지 않도록 세션/일일 우선순위 1개만 부드럽게 노출하고 나머지는 유예(defer).
   - **사용자 제어권 및 이탈 방지**: 모든 튜토리얼/모달에 최상위 레이어의 `[건너뛰기 (SKIP)]` 및 `[x]` 닫기 버튼을 상시 명확히 제공.
   - **모바일 원핸드 44px+ 터치 타깃**: 스마트폰 한 손 조작 편의를 위해 모든 터치 타깃을 최소 44px 이상으로 보장.

- **전수 일괄 완료 및 신규 항목 직행 원칙 (Complete All Remaining Tasks)**: `/gemini-ex` 또는 `/ge` 실행 시 현재 스프레드시트에 남아 있는 **모든 미완료 항목을 중간에 멈추지 않고 끝까지 전수 완료**합니다. 모든 항목 완료 후 이후 스프레드시트에 새로 추가되는 신규 항목이 발견되면, 마지막 완료 항목 바로 다음의 **신규 미작업 항목**부터 즉시 이어서 착수합니다.
- **무작업 시 침묵 원칙 (Silent if No-op)**: 크론 작업 실행 시 신규로 개선할 미작업 항목이 없으면 사용자에게 별도의 알림 메시지를 보내지 않고 조용히 대기합니다.

## 프로젝트 개요
- **이름**: SNS히어로 (SNSHero Revolution)
- **유형**: AI 기반 원클릭 웹 카드 배틀 게임
- **스택**: React 19 + Vite 6 + TypeScript 5.8 + Tailwind CSS 4.1
- **데이터 저장소**: 100% 로컬스토리지 (LocalStorage) 기반 영구 저장

## 게임 데이터 로컬스토리지 완전 기반 원칙
- **단일 진실 공급원 (Single Source of Truth)**: 인벤토리(카드 획득/보유/수량), 덱 구성, SNS 재화(구매/획득), 유저 전적 및 스탯, 아이템, 강화 레벨, 컴패니언 육성, 시즌 진행도 등 **모든 변경/수정/삭제/추가되는 게임 데이터는 오직 로컬스토리지(`localStorage`)를 기반으로 영구 보존**됩니다.
- **데이터 무결성 및 리셋 방지**: 원격 인증 상태 변경, 오프라인 전환, 페이지 새로고침 등에 의해 로컬스토리지에 저장된 카드/재화 데이터가 기본값으로 초기화되거나 유실되는 일이 절대 없어야 합니다.
- **즉시 동기화**: 상점 뽑기(단일팩, 10연차, 연속뽑기 등), 보상 수령, 덱 편집, 레벨업 등의 이벤트 발생 즉시 로컬스토리지에 동기적으로 기록합니다.

## 작업 완료 후 기록 원칙
- 작업이 완료되면 `WORK_LOGS.md` 파일에 실행 일시, 작업 내역 및 검증 결과를 누적 기록합니다. (구글 폼 제출 보고는 수행하지 않습니다.)

## 등록된 커스텀 스킬 및 명령어
- **`/gemini-ex` (단축어: `/ge`)**: 공개 구글 스프레드시트 CSV(`2PACX-1vRF82ZJBHIhPsTzzjGm8DFutzw6PtAwqT_iyEB3MG5yKvZrEs354rKHy7YIFIO2zgqKSuRbo62uNyX_`)의 미작업 항목을 확인하고 소스코드에 반영 및 완료하는 스킬
- **`/ge`**: `/gemini-ex`의 축약어/단축 명령어로 동일한 작업 수행
- **`/report-ex`**: 구글 스프레드시트 (`1nX6BFBJR4fTrv3PMqG8UamwSbqY2tJt_VvJoGAPItu8`)의 작업대기 항목들을 확인하여 작업하고 `WORK_LOGS.md`에 기록하는 스킬
- **`/imp-mission`**: 3D 복셀 미션 게임들을 엄격한 기준으로 심사하여 모바일 적합도/재미/보상이 미달되는 게임을 즉시 폐기하고, 배틀/아케이드/퍼즐/캐주얼 등 다양한 장르의 고품질 신규 게임으로 새로 개발·대체하는 스킬 (매 10분 주기 수행)
- **`/rsi`**: snshero.com 모바일 게임의 기획/디자인/개발을 전면 검토하고 12대 핵심 화면을 1회 1화면씩 순차 개선하며, 엑셀 대신 `docs/screen_audits/`에 신규 md 분석 문서를 생성하고 코드 구현/빌드를 자동 수행하는 스킬 (매 1시간 주기 수행)
- **`/git-push`**: 모든 작업은 새 작업 브랜치에서 로컬 커밋(`git commit`)만 수행하며, 오직 사용자가 `/git-push`를 호출하거나 명시적으로 푸시를 요청할 때만(현재 작업 브랜치가 `main`이 아니면 `main`에 병합한 뒤) 원격 저장소(`origin main`)로 푸시하는 스킬
- **`/git-push-pre`**: 운영 저장소(`origin`)는 건드리지 않고 현재 로컬 커밋을 전용 프리뷰 저장소(`preview`, `Dayyoung/snshero-preview`)로 푸시하여 `https://dayyoung.github.io/snshero-preview/game.html`에서 외부(PC/모바일) 사전 확인이 가능하도록 배포하는 스킬
- **`/git-merge-pre`**: 프리뷰 저장소(`preview/main`, `Dayyoung/snshero-preview`)에서 검증 완료된 소스를 메인 운영 저장소(`origin/main`, `Dayyoung/snshero-ep3`)로 병합 및 푸시하여 운영(`snshero.com`)에 반영하는 스킬
- **`/start-server`**: 포트 3000에서 최신 프로덕션 정적 번들을 초고속으로 서빙(`vite preview`)하고, 소스 변경 시 백그라운드에서 실시간 자동 빌드 갱신(`watch-build`)을 수행하는 고속 프리뷰 및 라이브 워처 가동 스킬
- **`/update-stone`**: `game.html`(`src/hearthstone/**`)의 최신 기술·엔진·성능·UI/UX 업데이트를 `stone.html`(`src/stone/**`)에 선택적으로 동기화하는 스킬. 원본 하스스톤 고유 리소스(`public/stone-assets/**`)·기능·단독 업데이트 가능 구조(`stone_hs_*`)를 100% 유지하며, 블리자드 IP 라이선스 보호를 위해 결제 기능은 절대 추가하지 않고 무료로 유지함.
- **`/script-anime`**: `/script-anime 1회`와 같이 호출하면 해당 회차의 영문 소설과 7등신 캐릭터 컷아웃(`public/anime-character-sheets/cutouts/XXX_Name.png`), 배경장소 시트(`LOC-001`~`LOC-020`), 소품 시트(`PROP-001`~`PROP-020`)를 결합하여 6초 동영상 생성용 컷신 프롬프트 리스트(회차 전체 스토리 요약 + 배경 묘사 + 7등신 캐릭터 컷아웃 첨부 + 소품 및 소품 소지자 + 6초 이내 요약 대사 또는 전원 침묵 지침 + 글자 포함 금지 지침)를 생성하는 스킬
- **`/cutscene-anime`**: `/cutscene-anime 1화`와 같이 호출하면 해당 회차의 `/script-anime` 스크립트를 확인(없으면 자동 생성)한 뒤, Google Flow 프로젝트(`72ee6e60-2819-43a6-bb8c-700a7d599bdf`)에서 배경장소 시트·7등신 `cutouts` 캐릭터 시트·소품 시트를 첨부하여 **나노바나나 2.1 가로(16:9)** 이미지 기준으로 해당 회차의 모든 컷신을 생성하는 스킬
- **`/cutscene-anime-short`**: `/cutscene-anime-short 1화`와 같이 호출하면 동일하게 배경장소 시트·7등신 `cutouts` 캐릭터 시트·소품 시트를 첨부하여 **나노바나나 2.1 세로(9:16 숏폼)** 이미지 기준으로 해당 회차의 모든 컷신을 생성하는 스킬
- **`/video-anime`**: `/video-anime 1화`와 같이 호출하면 해당 회차의 `/script-anime` 스크립트 및 `/cutscene-anime` 컷신을 확인(없으면 자동 생성)한 뒤, Google Flow 프로젝트(`72ee6e60-2819-43a6-bb8c-700a7d599bdf`)에서 배경장소 시트·7등신 `cutouts` 캐릭터 시트·소품 시트를 첨부하여 **Veo 3.1 Lite 가로(16:9) 6초 동영상**을 전수 생성하고 1개의 통합 동영상으로 병합해 유튜브 업로드 준비를 완료하는 스킬
- **`/video-anime-short`**: `/video-anime-short 1화`와 같이 호출하면 동일하게 배경장소 시트·7등신 `cutouts` 캐릭터 시트·소품 시트를 첨부하여 **Veo 3.1 Lite 세로(9:16 숏폼) 6초 동영상**을 전수 생성하고 1개의 통합 세로 동영상으로 병합해 유튜브 업로드 준비를 완료하는 스킬
- **`/checkIssue`**: SNSHero 이슈문서(`1fdGot6Com2_2k0_rSphIjFCKbCHgiV9ehuzoCjUsDL4`, `'게임 이슈 관리 로그'`)를 `gsheets` CLI로 조회해 미해결 이슈를 소스코드에 구현·수정하고, 실제 빌드 및 E2E 테스트 통과 후 **로컬 커밋(`git commit`) 및 시트 최신화까지 수행하고 원격 푸시(`git push`)는 사용자 수동 확인을 위해 보류·대기**하는 스킬
- **`/checkMarket`**: SNSHero 마케팅문서(`1bpYZA4x0n35jfVgch_lQV2F2y_gQ_0l4a74qgOXwKEU`, `'마케팅 분석 로그'`)를 `gsheets` CLI로 조회해 미완료 항목 중 코드·저장소에서 적용 가능한 항목을 수정하고, 실제 빌드 및 테스트 통과 후 **로컬 커밋(`git commit`) 및 시트 최신화까지 수행하고 원격 푸시(`git push`)는 사용자 수동 확인을 위해 보류·대기**하는 스킬
- **`/checkBug`**: SNSHero 개발문서(`1wiklEr79bqts1CZdI-lyVP9CmQ8L7JSMZXGWqBU5ZbU`, `'개발개선점 분석 로그'`)를 `gsheets` CLI로 조회해 미해결 결함·개발 개선 항목을 소스코드에 패치하고, 실제 빌드 및 E2E 테스트 통과 후 **로컬 커밋(`git commit`) 및 시트 최신화까지 수행하고 원격 푸시(`git push`)는 사용자 수동 확인을 위해 보류·대기**하는 스킬
- **`/checkAll`**: 위 3대 문서(`이슈문서 · 개발문서 · 마케팅문서`)를 한 번에 조회해 모든 미해결 항목을 일괄 구현·수정하고, 통합 빌드·E2E 검증 통과 후 **로컬 커밋(`git commit` · 푸시 대기) 및 3개 시트 상태 최신화·작업 보고까지 일괄 수행**하는 통합 스킬 (`git push` 자동 실행 금지)
- **`/showIssue`**: SNSHero 이슈문서(`1fdGot6Com2_2k0_rSphIjFCKbCHgiV9ehuzoCjUsDL4`) Google Sheets 페이지를 브라우저 창에 즉시 열어 표시하고 현황을 요약하는 스킬
- **`/showMarket`**: SNSHero 마케팅문서(`1bpYZA4x0n35jfVgch_lQV2F2y_gQ_0l4a74qgOXwKEU`) Google Sheets 페이지를 브라우저 창에 즉시 열어 표시하고 현황을 요약하는 스킬
- **`/showBug`**: SNSHero 개발문서(`1wiklEr79bqts1CZdI-lyVP9CmQ8L7JSMZXGWqBU5ZbU`) Google Sheets 페이지를 브라우저 창에 즉시 열어 표시하고 현황을 요약하는 스킬

## 110개 미션 게임 AI 카드 배틀 전면 통일 & 주사위/랜덤플레이 연동 완료
- **AI 카드 대결 통일**: 110개 미션 게임을 각 카드 전담 AI 카드게임 플레이로 100% 통일, 상대 AI 덱은 해당 카드 5장 동일 덱으로 자동 편성.
- **승리 보상**: 미보유 카드는 상점 획득 확률로 획득(`addCard`), 보유 카드는 45% 확률로 잠재력 강화(`addCard` 재료 추가 + `hero_card_enhancements` Lv+1).
- **소유 식별**: 보유 카드는 선명한 초록색 테두리(`border-emerald-500`) 및 `[보유: N장]` 뱃지 표시, 미보유 카드는 `[도전 목표]` 표시.
- **주사위 & 랜덤 플레이**: 110개 Poki 게임 풀은 주사위 롤러 및 홈 화면 신규 "랜덤 플레이" 버튼(`Dices` 아이콘)으로 연동.
- **현재 심사 정책**: 3D 복셀 게임(78종)의 비율을 줄이고, 모바일 적합도/조작성/재미/보상 미달 시 즉시 폐기 ➔ 배틀/아케이드/퍼즐/캐주얼 신규 게임 개발 대체
- **반드시 실제 개발 & 완료 원칙**: 폐기된 복셀 게임 슬롯에 **반드시 실제 플레이 가능한 고품질 신규 게임 코드를 즉시 100% 새로 개발하여 컴포넌트, `PlayGameView.tsx` 메뉴 메타데이터(제목/가이드/카테고리/보상명/검색 키워드)까지 완벽하게 연동하고 완료**합니다.
- **모바일 네이티브 퓨어 터치 절대 원칙**: 가상 조이스틱(Virtual Joystick), D-Pad, 복잡한 가상 방향키를 **완전히 배제**하고, 스마트폰 화면을 직접 터치/스와이프/드래그/탭하는 **100% 모바일 친화적 터치 제스처**로만 조작되도록 개발합니다.
- **마지막 심사 복셀 게임**: `VoxelZombieSurvivalGame.tsx` 및 110개 전체 미션 게임 ➔ 글로벌 Poki Top 110 전면 교체 완료!
- **Poki 110선 전면 전환 누적 건수**: 110건 / 110건 (100.0% 전수 전환 완료 달성!)
- **110개 전체 미션 게임 100% 순수 2D Canvas 전환 완료**: 110개 미션 게임 전수에서 Three.js 3D WebGL 의존성을 100% 완전 제거하고 HTML5 2D Canvas 및 모바일 퓨어 제스처 조작(터치/드래그/탭/스와이프/햅틱 진동)으로 전환 완료!
- **가상 키보드/D-패드/3D WebGL 100% 완전 퇴출 및 모바일 퓨어 제스처 전환 완료**: 스와이프, 터치, 드래그 등 스마트폰 최적화 퓨어 제스처 조작 및 `100dvh` 전체화면 무결점 100% 통일 완료!
- **표준 SNS 보상 및 로컬스토리지 영구 보존 완료**: `standardizedRewardGateway.ts` 및 `VictoryRewardModal` 기반 공정 보상 지급 및 `localStorage` 무결점 영구 보존 완료!
- **목표**: 110개 전체 미션 게임 2D 모드 전환 및 모바일 터치 최적화 100% 전수 완수!


## 모바일 전체화면 무결점 및 100% 터치 편의성 절대 원칙 (전체 게임 필수 적용)
1. **모바일 전체화면 왜곡/깨짐 0% 원칙**:
   - 모든 게임 컴포넌트의 루트 컨테이너는 반드시 `fixed inset-0 w-full h-[100dvh] overflow-hidden select-none touch-none`를 적용하여 모바일 브라우저의 주소창/바운스 스크롤을 원천 차단합니다.
   - Three.js 캔버스 뷰포트는 `absolute inset-0 w-full h-full`로 배치합니다.
   - `ResizeObserver`와 `orientationchange` 리스너를 필수로 등록하여 스마트폰 화면 회전 및 브라우저 주소창 변화 시 카메라 종횡비(`camera.aspect = w / h`)와 `renderer.setSize(w, h, false)`를 실시간 오차 없이 자동 동기화합니다.
2. **100% 모바일 퓨어 터치 편의성 표준**:
   - 가상 D-패드나 복잡한 가상 방향키를 절대 사용하지 않습니다.
   - 360° 이동/탐색 게임: 터치 지점에 부드럽게 나타나는 **다이나믹 플로팅 가상 조이스틱 (Floating Touch Joystick Ring & Knob)** 시각 피드백을 기본 제공합니다.
   - 러너/오비 게임: 좌측 영역 터치 슬라이드 조향 + 우측 대형 점프/부스트 버튼 (64px~80px 이상) 또는 원터치 제스처를 제공합니다.
   - 주요 액션 버튼(점프, 페인트, 정지, 공격 등)은 엄지손가락 터치에 최적화된 64px 이상의 명확한 터치 타깃과 햅틱(`navigator.vibrate`) 피드백을 제공합니다.
3. **카메라 시점 기준 조작 방향(좌우/상하) 100% 일치 절대 원칙**:
   - Three.js 카메라는 기본 정면이 `-Z`이므로, 카메라가 `+Z`를 바라볼 경우 화면 기준 오른쪽은 `-X`, 화면 기준 왼쪽은 `+X`입니다.
   - 플레이어 키보드(A/D/방향키) 및 가상 조이스틱의 좌우 조향은 **반드시 사용자가 바라보는 화면 기준(Screen-relative)**으로 오른쪽 입력 시 화면 오른쪽으로, 왼쪽 입력 시 화면 왼쪽으로 이동하도록 일관되게 정렬합니다.
   - FPS/TPS 시점에서는 카메라의 전방(`Forward = (-sin, -cos)`) 및 우측(`Right = (cos, -sin)`) 벡터와 완벽하게 일치시켜 대각선/좌우 역전 현상을 원천 방지합니다.
4. **시작 지점 안전 안착 절대 원칙 (러너/오비 게임 필수)**:
   - 게임 시작 직후 플레이어가 발판 틈새로 낙하하여 허무하게 끝나는 일이 없도록, 모든 러너/오비 게임은 시작 지점에 **최소 15m 이상의 안전 광폭 스타트 플랫폼**을 배치하고 초기 플레이어 위치를 발판 중앙에 안전하게 안착시킵니다.

## 코딩 스타일 및 규칙
- **TypeScript**: `strict` 모드 준수. `any` 타입 지양. 필요시 `unknown` 후 타입 가드 사용.
- **스타일링**: Tailwind CSS 유틸리티 클래스만 사용. 직접 CSS 파일 수정 금지 (`src/index.css` 제외).
- **컴포넌트**: 함수형 컴포넌트 + Hooks만 사용. React Class 컴포넌트 작성 금지.
- **아이콘**: `lucide-react` 사용. SVG 하드코딩 지양.

## 상태 관리 규칙
- **App.tsx 과중 방지**: App.tsx는 이미 2000+ 라인이므로, 새로운 전역 상태는 반드시 **Context API** 또는 별도의 커스텀 훅으로 분리할 것.
- **localStorage 네이밍**: 모든 키는 `hero_xxx` 형식으로 작성. 시즌 데이터는 `hero_xxx_{season}` 형식 사용.

## 파일 구조 및 네이밍
- **Views**: 페이지 단위 컴포넌트는 `src/views/ViewName.tsx`에 배치.
- **Components**: 재사용 가능한 UI는 `src/components/ComponentName.tsx`에 배치.
- **Types**: 공통 타입은 `src/types.ts`에 정의. View/Component 전용 타입은 해당 파일 내 `interface`로 정의 가능.

## AI Studio 및 웹 샌드박스 환경 import-analysis 오류 방지 절대 원칙 (Fail-Safe Import & No SPOF)
- **배경 및 문제점**:
  - Google AI Studio, StackBlitz, CodeSandbox 등 웹 기반 샌드박스 환경에서는 파일 동기화 지연, 디렉토리 인덱스(`index.ts`) 자동 해석 미지원, 또는 가상 파일시스템 경로 탐색 이슈로 인해 `[plugin:vite:import-analysis] Failed to resolve import "./lib/xxx" from "src/App.tsx". Does the file exist?`와 같은 치명적 번들링 에러가 발생할 수 있습니다.
- **필수 준수 규칙**:
  1. **디렉토리 직접 import 금지 (Always Single-File Entrypoint)**:
     - `import ... from './lib/webMcp'`와 같이 폴더 경로만으로 import하지 마십시오.
     - 반드시 `src/lib/webMcp.ts`와 같이 루트에 명시적인 단일 진입점 파일을 두고 import하거나, `from './lib/webMcp/index'`처럼 명확한 파일 경로를 지정해야 합니다.
  2. **App.tsx 정적/동적 import 단일 장애점(SPOF) 원천 차단 (Glob 로더 필수)**:
     - `App.tsx`는 애플리케이션의 최상위 진입점이므로, 신규 뷰나 컴포넌트를 추가할 때 `import('./...')` 고정 경로 문자열을 직접 쓰면 Vite의 `import-analysis` AST 분석 단계에서 파일 누락 시 전체 앱이 다운(Fatal Error)됩니다.
     - 신규 뷰는 반드시 `safeLazy(loadViewSafely('ViewName'), 'ViewName')`를 사용하십시오 (`import.meta.glob('./views/*.tsx')` 기반).
     - 신규 컴포넌트는 반드시 `safeLazy(loadComponentSafely('ComponentName'), 'ComponentName')`를 사용하십시오 (`import.meta.glob('./components/*.tsx')` 기반).
     - 라이브러리 비동기 로딩 시에도 `lazyWebMcpGlob` 등 `import.meta.glob`을 통하여 파일 부재 시에도 번들러 에러 없이 안전하게 건너뛰도록(Graceful Degradation) 구성하십시오.
  3. **내장 기능 Fail-Safe Fallback 보장**:
     - 외부 도구나 보조 기능(WebMCP, GEO 메타데이터 등)은 모듈이 로드되지 않더라도 앱의 메인 배틀/홈/덱 기능이 100% 정상 작동하도록 try-catch 또는 no-op 더미 함수로 우아한 성능 저하를 구현하십시오.

## 작업 전/후 체크리스트
- [ ] `npm run lint` (tsc --noEmit) 통과 여부 확인
- [ ] `DESIGN.md` 디자인 가이드 준수 여부 (Monospace 서체, 웜크림/잉크 테마, 플랫 디자인, 1px 헤어라인, 4px/0px 반경, 44px+ 터치 타깃)
- [ ] 기존 코드 스타일(인덴트, 따옴표 등) 준수
- [ ] 새로운 localStorage 키 추가 시 `AGENTS.md`에 문서화

## 중요 참고사항
- **저사양 모드(`lowSpecMode`)**: 애니메이션/효과 추가 시 `lowSpecMode`가 `true`일 때는 복잡한 애니메이션을 비활성화해야 함.
- **다국어(i18n)**: 사용자 노출 텍스트는 하드코딩하지 말고 `src/lib/i18n.ts`의 `t()` 함수를 사용. 최소한 한국어(ko)와 영어(en)를 제공.
- **시즌제 데이터**: 게임 데이터는 시즌별로 격리되어야 함. `getSeasonItem()` / `setSeasonItem()` 헬퍼 함수를 사용할 것.

## 금지 사항
- `alert()`, `confirm()`, `prompt()` 사용 금지. 대신 커스텀 팝업(`showCustomAlert`, `showCustomConfirm`) 사용.
- 외부 CDN에서 직접 스크립트 로드 금지. 모든 의존성은 `npm`으로 관리.
- `console.log` 남발 금지. 디버깅 후 불필요한 로그는 제거. (단, `testMode` 조건 내 로그는 허용)

## 매 30분 주기 미션 게임 테스트/개선 및 작업 종료 기록 정책
- **매 30분 주기 크론 작업(`*/30 * * * *`)**: 매시 정각(:00) 및 30분(:30)마다 미션게임(카드러시, 카드하이스트, 카드탭, 카드슬롯, 카드소서리, 카드플립, 카드슬라이드, 카드점퍼 등)을 순차적으로 선택하여 집중 테스트 및 개선을 수행합니다.
- **미니게임 점검 및 개선 기준**:
  1. **모바일 원핸드 플레이**: 상하스크롤 없이 한손으로 100% 간단하게 플레이 가능한지 (`100dvh`, overflow 방지, 모바일 가상 D-패드/터치 버튼 제공).
  2. **난이도 및 재미**: 난이도 곡선이 적절하고 직관적인 재미와 성취감이 제공되는지.
  3. **보상 형평성**: 타 게임 대비 합리적이고 균형 잡힌 SNS 포인트 보상 구조 (10~60 SNS 수준)를 갖추었는지.
  4. **모바일 UI 무결성**: 모바일 화면에서 모든 UI가 잘림 없이 표시되고 터치 영역이 44px 이상으로 쾌적하게 동작하는지.
  5. **디자인 가이드 준수**: [DESIGN.md](file:///Users/dayyoung/project/snshero/DESIGN.md) 기준 준수 여부 (Monospace 서체, 웜크림/잉크 팔레트, 그림자/그라데이션 지양, 1px hairline 보더, 인터랙티브 4px/컨테이너 0px 모서리 반경, 대괄호/ASCII 마커 활용).
- **Git 커밋 및 푸시 정책**: 파일이 변경될 때마다 로컬 Git 커밋(`git commit`)만 즉시 수행합니다. **원격 저장소 푸시(`git push`)는 절대 자동으로 실행하지 않습니다.** 오직 사용자가 `/git-push` 명령을 입력하거나 명시적으로 푸시를 요청할 때만 `git push`를 실행합니다.
- 커밋 메시지는 변경 사항을 명확하게 설명해야 합니다.
- 작업 완료 후 `WORK_LOGS.md` 파일에 실행 일시, 작업 내역 및 검증 결과를 누적 기록하고 대화창에 보고합니다.

## 디자인 지침 및 화면 미니멀리즘 원칙 (Progressive Disclosure)
- UI의 일관성과 사용자 경험을 최우선으로 고려합니다.
- **첫 화면 단순화 및 버튼 과밀 해소 절대 원칙 (Minimal First View)**:
  - 기능이 지속적으로 추가됨에 따라 첫 화면에 무수한 버튼이 난립하는 버튼 과밀(Button Clutter) 현상을 원천 차단합니다.
  - **첫 화면은 3~4개의 핵심 상위 카테고리만 심플하게 표시**합니다 (예: `[🎮 게임 아레나]`, `[📚 미디어 라운지]`, `[💼 마켓/경제]`).
  - 세부 기능 및 하위 옵션들은 **상위/하위 메뉴 구조, 아코디언 메뉴, 또는 팝업(모달 허브)**으로 정돈하여 2단계로 짜임새 있게 진입하도록 구성합니다.
  - `/rsi` 및 `/ge` 스킬 수행 시 새로운 기능/버튼을 추가할 때 첫 화면에 직접 평면 나열하지 않고, 반드시 해당 화면의 상위 카테고리 팝업 또는 아코디언 하위 메뉴 안에 깔끔하게 통합합니다.
- 프로젝트의 모든 화면 및 컴포넌트는 프로젝트 루트의 [DESIGN.md](file:///Users/dayyoung/project/snshero/DESIGN.md) (OpenCode.ai 모노스페이스 디자인 가이드: https://getdesign.md/opencode.ai/design-md)를 전적으로 준수해야 합니다.
  - **서체**: 모든 텍스트 역할에 Monospace 글꼴(JetBrains Mono, Courier New 등)을 100% 사용합니다.
  - **색상**: 웜 크림(Warm Cream) `#fdfcfc`를 기본 배경색(canvas)으로 삼고, 거의 검은색에 가까운 잉크색(Ink) `#201d1d`를 기본 글자색 및 주조색으로 사용합니다.
  - **스타일**: 그림자(shadow)와 그라데이션(gradient)을 배제한 플랫(flat) 디자인을 유지합니다. 구분선은 1px solid hairline (`rgba(15,0,0,0.12)`)을 사용합니다.
  - **모서리 반경**: 버튼, 입력창 등 인터랙티브 요소는 4px 반경(`rounded-sm`), 주요 섹션 및 컨테이너는 0px 반경(`rounded-none`)을 적용합니다.
  - **아이콘**: 일반 아이콘 대신 대괄호와 ASCII 마커(`[+]`, `[-]`, `[x]`, `+`, `−`)를 가급적 사용합니다.

## 다국어 지원 (i18n)
- 신규 텍스트 추가 또는 기존 텍스트 수정 시, 한국어(`ko`)와 기본 영어(`en`) 2개 언어팩만 우선 업데이트합니다.
- 나머지 언어/locale(`gb`, `ja`, `zh-CN`, `zh-TW`, `de`, `es`, `fr`, `id`, `ru`, `th`, `vi`)은 기본 영어팩(`en`)으로 fallback 표시되게 유지합니다.
- 정식 출시 단계에서 전체 언어팩 번역을 확장할 예정이므로, 현재 개발 단계에서는 전체 언어팩 일괄 갱신을 요구하지 않습니다.
- 번역 키 구조는 나중에 전체 언어팩 확장이 쉽도록 검색 가능하고 일관된 이름으로 작성합니다.

## 사용되는 LocalStorage 키 목록
- `hero_current_season`: 현재 활성 시즌 식별자 (기본값: 'season1')
- `hero_tutorial_context_{season}`: 홈 외 화면별 성장형 튜토리얼 진행 상태 저장 (완료 화면, 다시 보지 않기, 나중에 다시 보기 만료 시각)
- `hero_prediction_bets_{season}`: 예측시장(PredictionMarket) 뷰의 유저 스포츠 경기 베팅 내역 목록 데이터 (배팅 금액, 예측 결과 및 시뮬레이션 상태 저장)
- `hero_snshero_app_state_v1`: `app/` 하위 SNSHero 소셜 서비스 데모 상태 저장 (세션, 사용자, 게시물, 스토리, 좋아요, 저장, 댓글, 팔로우, DM, 알림, 언어/테마 설정)
- `hero_story_progress_{season}`: 홈 화면 시즌 스토리 진행도 저장 (완료한 에피소드 수, 0 이상의 정수)
- `hero_novel_prompt_mode_{season}`: 웹소설 회차 공통 프롬프트 모드 온/오프 설정
- `hero_webtoon_progress_{season}`: 웹툰 읽기 진행도 저장 (완료한 웹툰 에피소드 ID 배열 및 읽기 완료 시간)
- `hero_season_hub_{season}`: 시즌 허브 상태 저장 (수령한 보상 티어, 완료 미션 ID, 시즌 포인트, 관심 캐릭터 목록)
- `hero_season_missions_{season}`: 시즌 미션 상태 저장 (데일리/위클리/시즌 미션 진행도, 완료/수령 상태, 리셋 날짜)
- `hero_fan_event_votes_{season}`: 팬 이벤트 투표 상태 저장 (이벤트 ID별 선택한 옵션)
- `hero_sns_challenge_submissions_{season}`: 외부 SNS 챌린지 제출 상태 저장 (챌린지 ID별 제출 링크, 스크린샷 URL, 검토 상태)
- `hero_user_name`: 사용자 프로필 닉네임
- `hero_user_avatar`: 사용자 프로필 아바타
- `hero_user_guild_level`: 사용자 길드 레벨
- `hero_admin_authenticated`: 관리자 인증 상태 ('true' / null)
- `hero_game_logs`: 게임 로그 기록 (최근 전투 로그 배열)
- `hero_running_session_data`: 달리기 게임 세션 상태
- `hero_boss_active_state`: 보스 레이드 활성 상태
- `hero_boss_cooldowns`: 보스 레이드 쿨다운 시간
- `hero_defense_active_state`: 디펜스 게임 활성 상태
- `hero_dungeon_active_state`: 던전 활성 상태
- `hero_mode_play_data`: 모드별 플레이 데이터
- `hero_auto_battle_setting`: 자동 전투 설정 (true/false)
- `hero_auto_battle_speed`: 자동/전투 배속 설정 ('1x' / '2x' / '3x')
- `hero_match_history`: 매치 히스토리 (최근 전투 기록 배열)
- `hero_community_pvp_post_id`: 커뮤니티 PVP 포스트 ID
- `hero_pvp_battle_result`: PVP 전투 결과
- `hero_ranking_lang_filter`: 랭킹 언어 필터 설정
- `hero_push_token`: 푸시 알림 토큰
- `hero_boast_last_time`: 마지막 덱 자랑 시간 (timestamp)
- `hero_last_diligence_time`: 마지막 부지런의 나무 보상 수령 시간 (timestamp)
- `hero_steps_claimed_date`: 걸음 수 보상 수령 날짜
- `hero_today_claimed_steps`: 오늘 수령한 걸음 수 보상
- `hero_current_steps`: 현재 걸음 수
- `hero_sns_history`: SNS 포인트 변동 내역
- `hero_goods_pending_payment`: 굿즈 결제 대기 상태
- `hero_goods_pending_order`: 굿즈 주문 대기 상태
- `hero_goods_orders`: 굿즈 주문 내역
- `hero_refund_requests`: 달러 결제 굿즈 환불 신청 접수 상태 저장
- `hero_card_marketplace_state_{season}`: 카드 P2P 거래소 로컬 MVP 상태 저장 (판매 목록, 구매 요청, 에스크로/취소 로그, 카운터)
- `hero_market_first_trade_reward`: 첫 P2P 거래 웰컴 보너스 (+50 SNS) 수령 여부 저장
- `hero_stock_first_trade_reward`: 첫 주식 매수 거래 웰컴 캐시백 (+30 SNS) 수령 여부 저장
- `hero_gacha_pity_{season}`: 카드팩 천장 진행도 저장 (시즌/팩별 현재 횟수, 마지막 보장 시각)
- `hero_daily_free_summon_{todayDateKey}`: 당일 상점 1회 무료 브론즈 팩 소환 수령 여부 저장
- `hero_starter_pack_purchased_{season}`: 초심자 1회 한정 스타터 번들 팩 구매 여부 저장
- `hero_hero_growth_{season}`: 마이덱 다마고치형 히어로 돌봄 상태 저장 (카드별 포만감, 기분, 훈련, 휴식력, 친밀도, 마지막 상호작용, 유대 보상/기념 배지 상태)
- `hero_monster_pet_{season}`: 대표 카드별 몬스터 애완동료 설정 저장 (대표 카드 ID별 연결된 몬스터/드래곤 카드 ID 매핑)
- `hero_simulation_index`: 시뮬레이션 테스트 인덱스
- `hero_playground_deck`: 플레이그라운드 덱 저장
- `hero_cardsorcery_highscore`: 카드 소서리 최고 점수
- `hero_qr_reward_last_claim`: QR 보상 마지막 수령 시간
- `hero_ar_reward_last_claim`: AR 보상 마지막 수령 시간
- `hero_custom_card_image`: 커스텀 카드 이미지 데이터 (사용자 업로드 커스텀 이미지)
- `hero_card_skin_theme`: 기본 카드 비주얼 테마 설정 (`default` / `original_mecha`)
- `hero_card_skins_{season}`: 카드 스킨 상태 저장 (보유 스킨 키 목록, 카드별 적용 스킨 맵)
- `hero_guild_raid_{guildId}_{season}`: 길드 레이드 상태 저장 (보스 HP, 누적 데미지, 기여도, 보상 수령 상태)
- `hero_friends`: 친구 목록 저장 (친구 UID, 이름, 대전 횟수, 마지막 대전 시간)
- `hero_friend_battle_requests`: 친구 대전 요청/수락/완료 상태 저장
- `hero_web3_referrer`: 웹3 랜딩 페이지 유입 추적용 UTM/referrer 저장 키
- `hero_referral_code`: 친구 초대 화면의 내 리퍼럴 코드 저장
- `hero_referral_source`: 친구 초대 링크 유입 시 저장되는 referrer 코드
- `hero_referral_status`: 친구 초대 현황 mock 요약/목록 저장
- `hero_referral_pending_rewards`: 튜토리얼 완료 후 서버 검증 대기 중인 리퍼럴 보상 큐 저장
- `hero_kadan_rpg_progress_{season}`: 카단 & 아케인 에코즈 `/main` RPG 진행도 저장 (현재 챕터/지역, 완료 이벤트, 전투/상자/보상 상태, 마지막 위치, 환생 레벨)
- `hero_kadan_rpg_auto_mode_{season}`: 카단 RPG 자동 진행/자동전투 토글 상태 저장
- `hero_daily_missions_history`: 일일 미션 보상 완료 및 수령 히스토리 목록 저장 (획득 보상, 날짜, 시간)
- `hero_movie_progress_{season}`: 영화(Movie) 뷰 시청 진행도 저장 (현재 선택된 에피소드 번호)
- `hero_movie_claimed_episodes_{season}`: 영화(Movie) 회차별 시청 보상 수령 상태 저장
- `hero_movie_released_count_{season}`: 유튜브 플레이리스트 동적 파싱으로 확인된 공개 영화 회차 개수 저장
- `hero_app_version`: 클라이언트가 현재 인식 중인 최신 앱 버전 번호 (버전 불일치 시 캐시 초기화 트리거)
- `hero_build_version`: 빌드 타임스탬프 저장 키
- `hero_last_version_check`: 마지막 버전 확인 타임스탬프 (ms)
- `hero_boot_gate_shown`: 세션 내 시스템 시작 게이트/버전 동기화 화면 노출 여부
- `hero_tower_trials_floor_v1`: 시련의 탑 50층 무한 등반 최고 달성 층수 및 보상 상태 저장
- `hero_expedition_state_v1`: 8시간 오프라인 원정대 순찰 파티 및 수령 대기 데이터
- `hero_beastarium_pet_v1`: 비스티아리움 도감 수집 및 활성 동행 펫 상태
- `hero_tactician_aura_skin_v1`: 전술가 마스터리 레벨, 경험치 및 활성 전장 아우라 테마 설정
- `hero_battle_gambit_config_v1`: 자동 전투 AI 전술 지침 슬롯, 활성 스탠스 및 N/R 자동분해 설정 저장
- `hero_mastery_record_v1`: 개별 영웅별 승리 횟수, 총 출전 횟수, 골든 스킨 및 사령관 보이스 해금 상태 저장
- `hero_secret_stamps_v1`: 8종 비밀 업적 스탬프 달성 기록 저장
- `hero_secret_stamps_claimed`: 비밀 업적 보상 수령 여부 매핑 저장
- `hero_last_ai_battle_summary`: 직전 AI 전투 상세 사후 분석 데이터 (총 가한/받은 데미지, 카드별 기여도/MVP, 전술 보너스, 보상) 저장
- `hero_scroll_state_{season}_{tab}_ep{ep}`: 웹툰/웹소설 뷰어 회차별 마지막 스크롤 위치 및 진행률(%) 저장
- `hero_max_read_pct_{season}_ep{ep}`: 웹툰/웹소설 회차별 최대 도달 완독률(%) 저장
- `hero_token_economy_{season}`: 토큰 바이백 및 50회 소환 천장(Pity) 상태 저장 (50연차 확정 카운트, 누적 소각 SNS, 주간 상금 풀, 총 거래액/수수료)
- `hero_token_reward_pool_v1`: 마켓 거래 수수료 50% 환급 캐시백 금고 및 일일 활동 통합 SNS 마일리지 풀 상태 저장
- `hero_token_economy_state_v1`: 마켓 거래 수수료 50% 환원 풀 및 실시간 AP 자연 회복 상태 저장
- `hero_stamina_pacing_v1`: 전 플랫폼 AP 페이싱 상태 및 친구 하트 선물 일일 충전 기록 저장
- `hero_deck_upgrade_dismissed_{season}`: 마이덱 덱 최적화 추천 팝업 '카드 변경 시까지 다시 보지 않기' 상태 핑거프린트 저장
- `hero_pinned_signature_card_{season}`: 프로필 대표 시그니처 카드 핀 저장
- `hero_pinned_honor_badges_{season}`: 프로필 시즌 명예 배지 3개 핀 목록 저장
- `hero_first_win_claimed_{date}`: 랭크 대전 일일 첫 승 보너스(2x SNS & 골드팩) 수령 여부 저장
- `hero_guild_weekly_contribution`: 길드 주간 기여도 누적 점수 저장
- `hero_guild_contribution_claimed_tiers`: 길드 5단계 기여도 마일스톤 보상 수령 완료 티어 목록 저장
- `hero_rivalry_{friendUid}`: 친구 1:1 라이벌 상대 전적 히스토리(W/L/D) 저장
- `hero_element_essences`: 카드 분해 시 환급되는 4원소(화/수/지/풍) 에센스 보유량 저장
- `hero_afk_harvest_last_time`: 로비 24시간 오프라인 순찰 수확 상자 마지막 수령 타임스탬프 (ms)
- `hero_win_streak`: 랭킹/AI 전투 연속 승리 횟수 (연승 질주 불꽃 뱃지 연동)
- `hero_card_affection_{season}`: 카드별 다마고치 애정도, 일일 쓰다듬기 횟수 및 친밀도 MAX 플립 방어(+5%) 해금 상태 저장
- `hero_deck_preset_name_{num}_{season}`: 덱 프리셋 커스텀 명칭 (1, 2, 3)
- `hero_deck_preset_icon_{num}_{season}`: 덱 프리셋 커스텀 아이콘 (1, 2, 3)
- `hero_weekly_milestone_chest_{dateKey}`: 주간 마일스톤 골드 미믹 보물상자 개봉 수령 여부 저장
- `hero_comeback_claimed_{season}`: 3일 이상 미접속 복귀 유저 7일 연속 소급 보상 수령 상태 저장
- `hero_growth_pass_{season}`: 7일 영웅 성장 배틀패스 일차별 미션 완료 및 보상 수령 상태 저장
- `hero_winstreak_jackpot_count`: 배틀 아레나 연승 잭팟 룰렛 누적 횟수 저장
- `hero_winstreak_shield_tickets`: 배틀 아레나 연승 방어 쉴드 티켓 보유량 저장
- `hero_deck_power_claimed_{season}`: 마이덱 총 전투력 마일스톤 보상 수령 완료 티어 목록 저장
- `hero_flash_sale_seen_{dateKey}`: 상점 15분 한정 플래시 세일 일일 팝업 노출 여부 저장
- `hero_golden_deal_pass_active`: 마켓플레이스 골든 딜 알림 패스 활성화 상태 저장
- `hero_stock_tpsl_orders_{season}`: 가상 주식 거래소 1-Tap 익절/손절(TP/SL) 자동 감시 예약 설정 저장
- `hero_double_dividend_active`: 주식 거래소 주간 배당 2배 부스터(7일권) 활성화 상태 저장
- `hero_shareholder_votes_{season}`: 주주총회 안건별 찬반 투표 기록 및 보너스 수령 상태 저장
- `hero_pwa_install_reward_claimed`: PWA 앱 설치(홈 화면 추가) 보너스(+100 SNS) 수령 여부 저장
- `hero_push_notification_reward_claimed`: 웹푸시 알림 등록 보너스(+100 SNS) 수령 여부 저장
- `hero_pwa_event_modal_dismissed_at`: PWA/알림 이벤트 모달 24시간 오늘 하루 보지 않기 타임스탬프 저장
- `hero_story_consecutive_losses`: 스토리모드 연속 패배 횟수 추적 (연패 교착상태 감지용)
- `hero_story_deadlock_rescue_count`: 스토리모드 연패 교착상태 구제(상점 소환 & 마이덱 최적화) 누적 횟수
- `hero_story_just_optimized`: 상점 소환 및 마이덱 카드 최적화 직후 스토리모드 복귀 시 대사 생략 및 즉시 전투 돌입 플래그
- `hero_story_auto_loop_return`: 상점 소환 및 마이덱 카드 최적화 완료 후 복귀할 스토리모드 뷰(`main` 또는 `play_story`) 저장
- `hero_auto_optimize_deck`: 마이덱 진입 시 보유 카드 전체 기준 최강 5장 자동 카드 최적화 실행 플래그


