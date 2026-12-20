# 의도서: SNSHero 11화 이후(EP11+) 2D 웹툰 애니메이션 제작 및 유튜브 배포

- **확정 일시**: 2026-11-30
- **기준 시리즈**: `SNSHero: Kadan's Journey` (EP01~EP10 검증 사양 계승)
- **작업 루트**: `/Users/dayyoung/project/snshero`

## 1. 목표 (Outcome)
`SNSHero: Kadan's Journey` 2D 웹툰 애니메이션 **EP11 이후(예: EP11~EP20 등 원하는 회차 범위)**의 **본편(16:9, 1920×1080)** 및 **쇼츠(9:16, 1080×1920)** 영상을 EP01~EP10과 동일한 2D 웹툰 잉크라인 화풍·캐릭터 일관성·잔잔한 BGM·무자막 기준으로 제작한다.  
모든 컷의 시각·음성 검수를 통과한 뒤 `@snshero` 유튜브 채널(`UCA6QmKiPstbiyBUHtnSMxyA`)에 공개 업로드하고, 기존 본편/쇼츠 플레이리스트에 화수 순서대로 이어 붙인다.

## 2. 대상 (User)
- 글로벌 영어 시청자 (`@snshero` 유튜브 채널)
- 게임 유입 타깃 독자 (`https://snshero.com`)

## 3. 시점 및 배경 (Why now)
EP01~EP10 총 20편(본편 10 + 쇼츠 10)의 캐릭터 일관성 수정, 무자막 재조립, 공개 업로드 및 플레이리스트 정렬이 완료된 직후, 검증된 파이프라인과 품질 기준을 그대로 적용해 후속 화수(EP11~EP40)를 안정적으로 제작·연재하기 위한 표준 의도서.

## 4. 완료 기준 (Success)
1. **영상 생성**: 각 회차 폴더(`/Users/dayyoung/project/snshero/output/studio_anime/snshero_epXX_en/`)에 본편 `16:9` MP4(`1920×1080`, 30fps)와 쇼츠 `9:16` MP4(`1080×1920`, 30fps)가 생성된다.
2. **립싱크·발음 검수**: `verify_sync_clips.py --language en` 기준 전 컷 통과.
3. **전 컷 시각 검수 (업로드 전 필수)**: 20컷 전체 컨택트 시트(`keyframes` + 최종 렌더링 프레임)를 직접 눈으로 확인해 다음 두 항목을 100% 만족한다.
   - 모든 등장인물(특히 Silia, Kadan, Ignis, Lucian 및 신규 인물)의 **얼굴·머리색·머리길이·복장 일관성 100%** 유지 (불일치 컷은 업로드 전 반드시 재생성)
   - `cut00` 타이틀 오버레이(`ov_title.png`)를 포함한 **전 구간 자막·텍스트 오버레이 0건**
4. **오디오 검수**: 잔잔한 BGM + 선명한 영어 대사(`mean_volume` 약 `-19 dB`, `max_volume` 약 `-1 dB`).
5. **유튜브 공개 배포**:
   - `@snshero` 채널(`youtube-snshero-mcp`)에 본편·쇼츠 모두 **공개(Public)** 업로드 및 `https://snshero.com` 홍보 댓글 등록
   - 기존 플레이리스트에 화수 순차 추가(정렬 순서 확인 필수):
     - 본편 플레이리스트: `https://www.youtube.com/playlist?list=PLaC0BkxD80Nk`
     - 쇼츠 플레이리스트: `https://www.youtube.com/playlist?list=PLZY8bsYRl0sc`

## 5. 제약 조건 (Constraint)
- **산출물 저장 경로**: `/Users/dayyoung/project/snshero/output/studio_anime/snshero_epXX_en/`
- **대본·스토리보드 참조**: 기존 `/Users/dayyoung/project/snshero/output/studio_anime/epXX_en/`의 `storyboard_epXX_en.json`, `continuity_bible_epXX.json`, `SNSHero_StudioAnime_EPXX_EN.srt`를 기반으로 20컷(`cut00`~`cut19`) 각본·연출 구성.
- **캐릭터 레퍼런스 일관성 유지**:
  - 기존 등장인물은 `snshero_ep01_en`~`snshero_ep10_en`의 `refs/` 이미지(`kadan.png`, `celia.png`, `ignis.png`, `lucian.png` 등)를 그대로 복사해 사용.
  - 신규 등장인물만 동일 2D 한국 웹툰 잉크라인 화풍으로 `refs/` 레퍼런스 시트를 생성.
  - **Silia 외모 고정**: 뾰족한 엘프 귀, 긴 은발(은백색), 청록색 실크 드레스, 은색 서클릿을 모든 컷 프롬프트에 명시하고 다른 머리색/복장이 나오면 즉시 재생성.
- **무자막 정책**: `project.json`에서 `"show_subtitles": false` 설정 (`assemble_drama.py` 및 `build_shorts.py` 실행 시 `cut00` 타이틀 오버레이 포함 전 구간 무자막 유지).
- **오디오 설정 고정**: `"bgm_volume": 0.05`, `"speech_speed": 1.12`, `"language": "en"` (잔잔한 BGM + lowpass 4800Hz + sidechain ducking).
- **사용 스킬/생성 파이프라인**: `flow-drama-video` + `flow-drama-shorts` (Google Flow `Nano Banana 2.1` + `Veo 3.1 - Lite`).

## 6. 하지 않을 것 (Out of scope)
- 본편·쇼츠 영상 내 영어/한국어 하드코딩 자막 또는 `cut00` 타이틀 오버레이 삽입
- 캐릭터 일관성·무자막 시각 검수 완료 전 유튜브 선업로드
- 이미 업로드 및 정렬 완료된 `EP01~EP10` 영상 삭제 또는 재업로드
- `snshero` 웹사이트(`src/`, HTML, DB 등) 코드 수정
