# 의도서: 『SNSHero: Kadan's Journey』 영문 극장판 풀버전 애니메이션 (EP01–EP40)

- **작성 일시:** 2026-12-03 14:11 KST
- **상태:** 사용자 확정 완료 (`interview-me`)

---

## 1. 핵심 의도 (Confirmed Statement of Intent)

- **목표 (Outcome):** 최신 영문판 40화(`/Users/dayyoung/project/snshero/output/studio_anime/snshero_ep01_en`~`snshero_ep40_en`)의 본편 컷신을 각 화 개별 오프닝/엔딩 카드 없이 극장판처럼 자연스럽게 연결한 **영문 풀버전 애니메이션(`SNSHero_Kadan_Journey_Full_Movie_EN_16x9.mp4`)** 제작 및 YouTube `@snshero` 공개 배포.
- **대상 (User):** 영문판 『SNSHero: Kadan's Journey』 전체 스토리를 한 편으로 끊김 없이 감상하려는 글로벌 시청자.
- **배경 (Why now):** EP01~EP40 전 40화 제작·업로드가 완료되어, 개별 회차를 단순 병합할 때 생기는 맥락 단절을 해소한 완성형 극장판 합본이 필요함.

---

## 2. 세부 요구사항 및 완료 기준 (Success Criteria)

1. **원본 소스 기반 극장판 재조립 (개별 오프닝/엔딩 제거):**
   - 각 에피소드의 앞쪽 `Episode N` 오프닝 타이틀 및 뒤쪽 `SNSHero` 엔딩 카드를 제거하고(또는 `clips_sync`/`project.json` 기반으로 본편 컷신만 재조립해) 한 편의 연속된 극장판처럼 연결한다.
   - 기존 구버전(`output/studio_anime/SNSHero_Full_Anime_EP01_EP40_EN_16x9.mp4`)은 절대 덮어쓰지 않고, 새 파일명(`/Users/dayyoung/project/snshero/output/studio_anime/SNSHero_Kadan_Journey_Full_Movie_EN_16x9.mp4`)으로 저장한다.
2. **인트로 시퀀스 (Intro):**
   - 프로젝트 내 자체 보유한 저작권 안전 서정 오케스트라 BGM(예: `bgm_ep01.mp3` 계열)을 사용한다.
   - 소설에 등장하는 주요 인물들이 **영문 이름 표기**와 함께 화면 교차 등장하며 인물들을 소개한다.
   - 인트로 마지막에는 **SNSHero.com 제작 및 라이선스 고지 카드**를 표시한다.
3. **맥락형 에피소드 전환 효과 (Context-Aware Transitions):**
   - **① 장소 변경 시:** 검은 배경에 해당 장소로 이동했음을 알리는 영문 장소 타이틀 간지를 삽입한 뒤 다음 에피소드를 시작한다.
   - **② 동일 장소 + 시간 경과 시:** 검은 배경에 시간 흐름을 알리는 영문 간지(`A little later...` 등)를 삽입한 뒤 이어서 진행한다.
   - **③ 동일 장소 + 연속 진행 시:** 별도 간지 없이 장면 전환 효과(크로스페이드/디졸브 등)로 자연스럽게 바로 연결한다.
   - 각 화의 `project.json` · `storyboard_ep{N}_en.json` 등의 `setting`/`location` 메타데이터를 분석해 39개 전환 지점(EP01→EP02 … EP39→EP40)의 전환 유형(장소 이동 / 시간 경과 / 동일 장소 연속)을 정확히 분류·적용한다.
4. **엔딩 시퀀스 (Ending):**
   - 프로젝트 내 자체 보유한 저작권 안전 서정 오케스트라 BGM(예: `bgm_ep40.mp3` 계열)을 사용한다.
   - 지금까지 등장한 주인공과 주변 인물들의 전 회차 하이라이트 컷신이 교차 편집되어 흐른다.
   - 엔딩 마지막에는 **SNSHero.com 제작 및 라이선스 고지 카드**를 표시한다.
5. **품질 검증 · YouTube 공개 배포 · 기록:**
   - 완성 파일(`1920x1080`, `30fps`)에 대해 `ffprobe`, `ffmpeg -v error` (`decode_errs=0`), `volumedetect` 오디오 균일도 점검, 인트로·주요 전환부·엔딩 프레임 시각 검수(`read_file`)를 통과한다.
   - `youtube-snshero-mcp`로 `@snshero` 채널에 `public` 공개 업로드(YouTube 챕터 타임스탬프 설명란 포함)하고 `https://snshero.com` 홍보 댓글을 등록한다.
   - 작업 완료 후 `/Users/dayyoung/project/snshero/WORK_LOGS.md`에 기록하고 로컬 `git commit`만 수행한다 (`git push` 절대 금지).

---

## 3. 제약 조건 (Constraints)

- 기존 구버전(`SNSHero_Full_Anime_EP01_EP40_EN_16x9.mp4`)을 덮어쓰지 않고 새 파일명으로 생성.
- 저작권 클레임 방지를 위해 **100% 프로젝트 내 오리지널 자체 BGM/에셋만 사용** (`bgm_ep01.mp3`~`bgm_ep40.mp3`, 기존 키프레임/컷아웃/초상 에셋 등).
- 오직 사용자가 `/git-push` 또는 명시적으로 푸시를 요청할 때만 원격 푸시하며, 자동 `git push` 금지.

---

## 4. 하지 않을 것 (Out of Scope)

- 다국어(한국어·일본어·중국어·스페인어 등) 풀버전 동시 제작 (이번 범위는 영문 `EN` 단독).
- `9:16` 세로 쇼츠 풀버전 제작.
- 신규 AI 이미지/동영상/외부 상용 음원 추가 생성.
- 이미 공개 완료된 EP01~EP40 개별 에피소드 및 개별 쇼츠 영상 재편집/재업로드.
