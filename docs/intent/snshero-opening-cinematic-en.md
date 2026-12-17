# 의도서: SNSHero.com 영문 3D CGI 오프닝 시네마틱 제작 및 유튜브 업로드

- **작성 일시**: 2026-12-17 (KST)
- **참고 영상**: [MGD - Midnight Game Devs: AI로 게임 오프닝 시네마틱을 만들었습니다](https://www.youtube.com/watch?v=UsyXZaI9yaM)
  - 핵심 파이프라인 차용: 스토리보드 설계(약 7~10컷) → 시작·끝 키프레임 연속 연결로 구도·캐릭터 일관성 고정 → 초안 검수 및 문제 컷 재생성 → 1080p 확정 → 예고편급 OST + 컷별 효과음 믹싱

---

## 확정된 의도 (Statement of Intent)

- **목표 (Outcome)**:
  참고 영상의 오프닝 시네마틱 제작 워크플로우를 적용해, 글로벌 시청자가 `SNSHero.com`에 방문하도록 유도하는 **약 50초 분량의 영문 3D CGI 오프닝 시네마틱 영상**을 제작하고 `@snshero` 유튜브 채널(`UCA6QmKiPstbiyBUHtnSMxyA`)에 공개 업로드한다.

- **대상 (User)**:
  유튜브·외부 채널을 통해 처음 `SNSHero`를 접하는 글로벌 영어권 시청자 및 잠재 웹게임 플레이어.

- **배경 (Why now)**:
  단순 회차별 스토리 영상 외에도 채널 대표 트레일러·외부 홍보용으로 `SNSHero` 세계관(눈 덮인 엘윈 마을, 카단·실리아·영웅들의 맹세, 마법 결전)을 50초 안에 강렬하게 각인시키고 `snshero.com` 유입을 이끌어낼 오프닝 시네마틱이 필요하다.

- **완료 기준 (Success)**:
  1. **로컬 완성 MP4 & 컷신 제작 + 4대 QA 통과**
     - 기존 1~15화와 통일된 드림웍스풍 3D CGI 화풍의 **16:9 `1920×1080` `30fps` 영문 오프닝 시네마틱 MP4** (약 45~55초)
     - 본편 대사 번인 자막 없이 깔끔한 화면 유지 (필요 시 영문 `.srt` 동반 생성, 오프닝·엔딩 타이틀 카드만 허용)
     - `/quest-assets/ost/` 게임 OST(`03_kadan_starlight.mp3` 또는 `01_main_theme_mr.mp3` 등 시네마틱 적합 트랙, `bgm_volume` 밸런스 조정) + 컷별 효과음(바람·검격·마법 결계 등) 믹싱
     - 엔딩 시퀀스에 공식 `SNSHero` 로고(`public/hs-assets/brand/logo-en.webp`)와 **`Play Free Now at SNSHero.com`** 방문 유도 CTA 적용
     - `/Users/dayyoung/project/snshero/output/movie_3d/opening_cinematic_en/`에 격리 저장 및 `cutscenes/`(2K PNG + 1080p 스틸 + `webtoon_manifest.json`) 추출
     - 4대 QA 전수 통과: `ffprobe`(`1920x1080`, `30/1` fps, `h264`+`aac`), `decode_errs_lines=0`, `volumedetect`(`max_volume <= -0.5 dB`, 클리핑 없음), 추출 프레임 시각 검수
  2. **공식 로고 고클릭률 영문 썸네일 & `@snshero` 유튜브 공개 업로드 검증**
     - 공식 `SNSHero` 로고(`public/hs-assets/brand/logo-en.webp`) 포함 고클릭률 1280×720 영문 썸네일 제작·적용
     - `@snshero` 채널(`UCA6QmKiPstbiyBUHtnSMxyA`)에 `privacyStatus: "public"`, 일반 전체 시청자(`selfDeclaredMadeForKids: false` — 댓글·최종 화면 링크·채널 트레일러 활용 목적), 영문 제목·설명(`https://snshero.com` 유입 CTA 포함)·태그로 업로드
     - YouTube Data API v3 재조회 영수증(`output/movie_3d/opening_cinematic_en/youtube_upload_receipt.json`) 및 `WORK_LOGS.md` 누적 기록 · 로컬 `git commit` 완료

- **제약 조건 (Constraint)**:
  - 유료 Higgsfield 대신 기존 연동된 **Google Flow (`Nano Banana 3` 2K 16:9 + `Veo 3.1 - Lite`)** 및 게임 OST(`public/quest-assets/ost/`)를 사용한다.
  - 기존 1~15화와 동일한 3D CGI 화풍 일관성을 최우선으로 유지하며(`output/movie_3d/ep*/refs/`의 검증된 레퍼런스 재사용), 1차 시도는 기존 프롬프트 방식 그대로 유지하되 서드파티 IP 오류(`"서드 파티 콘텐츠 제공업체의 이권"` 등) 발생 시에만 3단계 우회 재시도를 적용한다.
  - 모든 산출물은 `output/movie_3d/opening_cinematic_en/`에만 저장해 기존 에피소드(`ep01_en`~`ep15_en`) 및 2D 산출물(`output/studio_anime/**`)을 절대 덮어쓰지 않는다.
  - `git push` 및 대용량 MP4/PNG 커밋을 절대 금지하며, 문서·스크립트·로그만 로컬 `git commit`한다.

- **하지 않을 것 (Out of scope)**:
  - 실제 게임플레이(인게임 UI/카드 배틀) 화면 삽입 (순수 3D CGI 시네마틱에 집중)
  - 9:16 세로 쇼츠 변환
  - `snshero.com` 웹앱/프론트엔드 소스코드 내 영상 직접 임베드
  - 한국어 버전 별도 제작 (글로벌 영문 전용)
  - 유료 Higgsfield 계정 결제 또는 MCP 연동
  - 원격 저장소 `git push`
