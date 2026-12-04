# `/quest` SNSHero 40화 스토리 액션 RPG 전환 의도서 (Statement of Intent)

## 1. 목표 결과 (Outcome)
- `/quest`(`/quest.html`)의 기존 BrowserQuest 오픈월드 모드를 완전히 교체하여, 『엘윈마을과 카단의 여정』 원작 40화 서사 기반 **8챕터 × 5스테이지(총 40화) + 프롤로그(Stage 0)** 스테이지형 2D 액션 RPG로 전환한다.

## 2. 대상 (User)
- 모바일(`360~430px`)과 데스크톱 웹에서 카단의 여정 40화를 3~5분 단판(수동 조작 및 AUTO 전투)으로 즐기는 SNSHero 한국어·영어 플레이어.

## 3. 목적 (Why)
- 단순 BrowserQuest 클론이 아닌, SNSHero 고유 IP 세계관·캐릭터·성물 수집이 살아 숨 쉬는 오리지널 액션 RPG 경험을 제공하기 위함.

## 4. 완료 기준 (Success)
1. **40화(+Stage 0) 스테이지형 캠페인 완성**
   - 8개 챕터(엘윈 설원 → 붉은 안개 절벽 → 마력 동굴 → 안개 호수 → 무인도 요새 → 그림자 궁전 → 검은 늪 → 최후의 성채) × 5화 리듬(도입 → 정예 → 중간보스 → 특수 시련 → 챕터 대보스)으로 **총 40스테이지(+Stage 0)** 플레이·클리어·재도전이 가능해야 한다.
2. **기존 2D 전투 엔진 및 양피지 UI 계승**
   - 기존 `/quest`의 2D 픽셀 전투 엔진(이동·타격감·장비 성장·전투 축복·AUTO 모드)과 `src/quest/DESIGN.md` 양피지·석조 HUD UI 체계를 기반으로 구현한다.
3. **에셋 통일성 원칙 (하이브리드 + BrowserQuest 픽셀 스타일 신규 제작)**
   - 대화·스토리·보스 컷인용 **캐릭터 상반신/전신 이미지**(`/hs-assets/upper-hd/*`, `/hs-assets/bosses/cutouts/*`, `/hs-assets/characters/cutouts/*`)를 제외한 **모든 신규 리소스(성물 아이콘 `PROP-001`~`PROP-020`, 챕터/스테이지 아이콘, 신규 보스·몬스터·프롭·배지 등)**는 기존 `/quest-assets`와 이질감 없이 어우러지도록 **BrowserQuest 픽셀 디자인 형태**로 새로 생성하여 적용한다.
4. **실시간 웹소켓 협동 전투**
   - 기존 실시간 대전에 사용 중인 `src/hearthstone/services/snsheroLiveNetwork.ts` 방식의 WebSocket(MQTT-over-WSS 브로커)을 활용하여, 같은 스테이지에 접속한 다른 사용자들이 실시간으로 전장에 함께 나타나 몬스터·보스 협동 전투에 참여할 수 있어야 한다 (단독/오프라인 시에도 솔로 플레이 100% 정상 동작).
5. **필수 스토리 NPC `!` 마커 & NPC 대화 연출**
   - 스테이지 내 필수 스토리 NPC 머리 위에 `!` 아이콘을 표시하고, 클릭/터치 시 해당 회차의 소설 스토리 대사를 현재 `/quest`의 NPC 대화(말풍선/대화 UI) 형태로 표시한다.
6. **이중 언어·저장·반응형 검증**
   - 한·영(`ko`/`en`) 100% 대응, `localStorage` 영구 저장, 모바일(`390×844`) 및 데스크톱(`1280×800`) 빌드·E2E 검증을 통과해야 한다.

## 5. 제약 조건 (Constraint)
- 기존 `/quest` 2D 픽셀 전투 엔진 및 `src/quest/DESIGN.md` 양피지·석조 HUD 디자인 토큰, 모바일 `44px+` 터치 타깃, 가로 오버플로 없음(`scrollWidth <= innerWidth`) 원칙을 준수한다.
- 실시간 협동 전투는 별도 커스텀 백엔드 서버를 새로 구축하지 않고 기존 WebSocket 전송 방식(`snsheroLiveNetwork.ts`의 MQTT-over-WSS 패턴)을 재사용하며, `/quest` 전용 토픽과 `localStorage` 키로 `/game.html`, `/stone.html`과 완전히 격리한다.
- 신규 생성 에셋(캐릭터 상반신/전신 제외)은 반드시 기존 BrowserQuest 픽셀 아트 톤·규격과 통일한다.

## 6. 하지 않을 것 (Out of scope)
- 기존 BrowserQuest 오픈월드 맵·원본 NPC·원본 업적 모드 병행 유지.
- 캐릭터 상반신/전신 일러스트를 픽셀 아트로 다시 그리는 작업(기존 고화질 컷아웃 활용).
- 별도 신규 백엔드 서버 구축 및 결제 기능 추가 (실시간 협동은 기존 웹소켓 브로커 방식만 사용).
- `/game.html`, `/stone.html` 기능·데이터 수정.
