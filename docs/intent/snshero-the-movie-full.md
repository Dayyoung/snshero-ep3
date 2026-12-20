# 의도 확정서: 『SNSHero: The Movie』 풀버전 장편 영화 제작 및 유튜브 업로드

- **작성일**: 2026-12-16
- **작업 디렉토리**: `/Users/dayyoung/project/snshero`
- **전용 출력 디렉토리**: `/Users/dayyoung/project/snshero/output/movie_3d/the_movie_en/`

## 1. Confirmed Statement of Intent (확정된 의도)
- **Outcome (목표 산출물)**: `EP01~EP40` 3D CGI 에피소드를 개별 회차 오프닝·엔딩 카드 없이 하나로 결합하고, **① 주요 인물 영문 소개 인트로(OST + 인물 교차 + `SNSHero.com` 제작·라이선스 표기)**, **② 원작 흐름 기반 3단 에피소드 전환(장소 이동 검은 간지 / 동일 장소·연속 시간 장면전환 / 동일 장소·시간 경과 시간 간지)**, **③ 주인공·주변인물 컷신 회상 엔딩(OST + 컷신 교차 + `SNSHero.com` 제작·라이선스 표기)**을 갖춘 풀버전 극장판 장편 영화(`SNSHero: The Movie`, 1920x1080 30fps 무자막 클린 MP4 + 통합 영문 `.srt`)를 제작해 `@snshero` 유튜브에 업로드한다.
- **User (대상 시청자)**: 일반 YouTube(`madeForKids: false`)의 글로벌 영어권 판타지 애니메이션·게임 시청자 (검색·추천·댓글 활성화).
- **Why now (지금 하는 이유)**: 40화 전편 3D 영화 및 재생목록(`PLbYpxr8w4nVM`) 완결 직후, 개별 에피소드 단편으로는 놓치기 쉬운 전체 서사·인물 맥락을 한 편의 완결된 극장판 영화로 묶어 시청 완주율과 검색 유입을 극대화하기 위해.
- **Success (완료 기준)**:
  1. `output/movie_3d/the_movie_en/` 전용 폴더에 1920x1080 30fps h264+aac 풀버전 MP4(`ffprobe`, 디코드 에러 0, `volumedetect`, 인트로·전환 간지·엔딩 검증 프레임 육안 확인)와 타임스탬프가 정확히 동기화된 통합 영문 `.srt` 생성.
  2. `@snshero`(`UCA6QmKiPstbiyBUHtnSMxyA`) 유튜브에 공개(`public`, `madeForKids: false`)로 본편 MP4 + `SNSHero` 로고(`public/hs-assets/brand/logo-en.webp`) 포함 풀무비 썸네일 + 통합 영문 `.srt` CC 자막 + 챕터 타임스탬프 설명 업로드 완료(API 일일 할당량 초과 시 인증된 YouTube Studio 웹 세션으로 업로드).
  3. `WORK_LOGS.md` 누적 기록 및 `WORK_LOGS.md`만 로컬 커밋(`git push` 미실행).
- **Constraint (제약 조건)**:
  - 추가 Google Flow AI 영상/이미지 생성 크레딧 `0` (기존 2K 캐릭터 레퍼런스·키프레임·컷신·`public/quest-assets/ost/` 게임 OST 100% 재활용).
  - 기존 `output/movie_3d/ep01_en/` ~ `ep40_en/` 및 `output/studio_anime/**` 절대 덮어쓰기 금지.
  - 대용량 MP4/PNG 커밋 금지 및 원격 자동 `git push` 절대 금지.
- **Out of scope (하지 않을 것)**:
  - 신규 Veo/Nano Banana AI 컷 생성.
  - 한국어 더빙·한국어 자막 제작.
  - 40화 본편 영상 재촬영/대사 수정.
  - YouTube Kids(`madeForKids: true`) 설정.
  - 원격 `git push`.

## 2. 세부 구성 사양
1. **개별 회차 오프닝·엔딩 카드 제거**:
   - `ep01_en`~`ep40_en`의 `project.json`·`sync_meta.json` 및 `clips_sync/sync00~19.mp4` 타임라인을 분석해 각 화의 `Episode N` 오프닝 카드와 `Episode N Complete` 엔딩 오버레이를 제외하고 본편 컷만 무자막 클린 스트림으로 추출·결합한다. (통합 영문 `.srt` 역시 인트로·전환 간지·트리밍 오프셋을 정확히 누적 반영해 재계산한다.)
2. **인트로 (주요 인물 영문 소개, `01_main_theme_mr.mp3` 등 OST 활용)**:
   - 기존 `output/movie_3d/ep*/refs/characters/*.png` 2K 캐릭터 레퍼런스·키프레임과 영문 이름·역할 타이포그래피를 Ken Burns 모션 및 크로스 디졸브로 교차 연출한다.
   - 마지막 인트로 카드로 **`Presented & Produced by SNSHero.com (https://snshero.com) — Original Story & Characters Licensed by SNSHero.com`** 제작·라이선스 고지를 명시한다.
3. **에피소드 전환 3대 규칙 (`EP01 → EP02 → ... → EP40`)**:
   - 원작 `public/novel-assets/episode_01.md`~`episode_40.md` 및 각 회차 `project.json`의 배경 장소·시간 경과를 대조해 전 39개 전환점(`i -> i+1`)을 아래 3가지로 분류한다:
     - **장소 이동 발생 시**: 검은 배경 + 화이트 세리프/산세리프 타이포그래피로 해당 이동 장소명 타이틀 간지(예: `Elwin Village`, `Sevenbridge Harbor`, `Lighthaven`, `Whisperwind Isle`, `Altar of Ruin` 등) 삽입 후 페이드 인.
     - **동일 장소 · 연속 시간**: 간지 없이 자연스러운 장면 전환 효과(디졸브/크로스페이드 등)로 즉시 연결.
     - **동일 장소 · 시간 경과**: 검은 배경 + **`"A short while later..."`** (또는 경과 시간에 맞는 `"Hours later..."`, `"The next morning..."` 등) 시간 간지 삽입 후 연결.
4. **엔딩 (컷신 회상 & 라이선스 표기, `02_ending_theme_mr.mp3` OST 활용)**:
   - 40화 종료 직후 주인공 카단·실리아 및 여정에 등장했던 주요 주변 인물들의 기존 2K 컷신/키프레임(`cutscenes/`, `keyframes/`)을 아름다운 OST와 함께 크로스 디졸브로 교차 회상시킨다.
   - 마지막 엔딩 카드로 **`SNSHero.com — Produced & All Rights / Characters Licensed by https://snshero.com`** 제작·라이선스 주장을 명확히 표기하고 페이드 아웃으로 완결한다.
