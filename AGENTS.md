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

## Roblox 이미지·동영상 업로드 커뮤니티 규정 의무 준수 원칙 (Mandatory Roblox Community Standards Compliance)
1. **Roblox 공식 커뮤니티 규정 100% 준수 필수**:
   - Roblox에 **이미지(스프라이트·초상화·아이콘·배경·썸네일·로고·UI 등) 또는 동영상(비디오 에셋·홍보 클립 등)** 을 업로드할 때는 반드시 **[Roblox 커뮤니티 규정](https://about.roblox.com/ko/community-standards)** 을 최우선으로 준수한다.
2. **업로드 절대 금지 항목 (전연령 적합 · All Ages 기준)**:
   - **성적 콘텐츠 및 노출 전면 금지**: 나체, 선정적·암시적 포즈/표현, 가슴골·코르셋·란제리·과도한 피부 노출, 상의 탈의(맨가슴) 캐릭터 일러스트·초상화 등 Roblox 자동·수동 심사에서 성적 콘텐츠로 제재될 수 있는 어떠한 이미지·동영상도 절대 업로드하지 않는다. 모든 캐릭터·NPC·보스 시각 자료는 **완전 착의된 전연령 안전(All Ages) 젤다풍 치비 화풍** 또는 이미 승인된 안전한 에셋만 사용한다.
   - **과도한 폭력·유혈(Gore)·유해 콘텐츠 금지**: 극단적 폭력, 사실적인 선혈·신체 훼손·고문, 혐오·차별 상징, 자해·약물·불법 행위 묘사가 포함된 이미지·동영상 업로드 금지.
   - **저작권·지적재산권·개인정보 침해 금지**: 제3자 상표·로고·캐릭터·음원 무단 사용 및 개인정보(실명·연락처·외부 유도 링크 등) 포함 금지.
3. **업로드 전 육안 검수 및 제재 에셋 재업로드 금지**:
   - Roblox에 이미지나 동영상을 업로드하기 직전에는 반드시 `read_file` 등으로 실제 결과물을 육안 검수하여 규정 위반 또는 자동 심사 오탐 소지가 조금이라도 있으면 즉시 업로드를 중단하고 안전한 대체 리소스로 교체한다.
   - Roblox 심사에서 경고·삭제(Moderation) 처리된 에셋은 코드·매니페스트·Studio·로컬 업로드 폴더에서 즉시 영구 제거하며 절대 재업로드하지 않는다.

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

## 중요 참고사항
- **저사양 모드(`lowSpecMode`)**: 애니메이션/효과 추가 시 `lowSpecMode`가 `true`일 때는 복잡한 애니메이션을 비활성화해야 함.
- **다국어(i18n)**: 사용자 노출 텍스트는 하드코딩하지 말고 `src/lib/i18n.ts`의 `t()` 함수를 사용. 최소한 한국어(ko)와 영어(en)를 제공.
- **시즌제 데이터**: 게임 데이터는 시즌별로 격리되어야 함. `getSeasonItem()` / `setSeasonItem()` 헬퍼 함수를 사용할 것.

## 금지 사항
- `alert()`, `confirm()`, `prompt()` 사용 금지. 대신 커스텀 팝업(`showCustomAlert`, `showCustomConfirm`) 사용.
- 외부 CDN에서 직접 스크립트 로드 금지. 모든 의존성은 `npm`으로 관리.
- `console.log` 남발 금지. 디버깅 후 불필요한 로그는 제거. (단, `testMode` 조건 내 로그는 허용)
