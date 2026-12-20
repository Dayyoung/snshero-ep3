# 의도서: SNSHero 주제곡 풀버전 뮤직비디오 (Google Flow)

- **작성일:** 2026-11-30
- **상태:** 확정 (Confirmed)

## 1. 목표 (Why)
기존 AI로 제작한 SNSHero 주제곡 뮤직비디오는 영상미는 좋으나 여가수 입모양이 노래와 어긋나 어색하고, SNSHero 세계관 캐릭터들이 백댄서로 함께 등장하는 콘셉트가 빠져 있다. 이를 해결하여 실사 여가수(메인 댄서)와 SNSHero 원본 캐릭터(백댄서)가 네온 무대에서 함께 어우러지는 완성도 높은 풀버전 공식 홍보 뮤직비디오를 제작한다.

## 2. 최종 산출물 (Outcome)
- 기존 완곡 음원 `SNSHero - Catchy Vibe.mp3` (2분 57초 / 177.19초)에 맞춘 풀버전 뮤직비디오 **2종**:
  1. **16:9 가로형 마스터 MV** (유튜브 등 가로 채널 공개용)
  2. **9:16 세로형 풀버전 MV** (쇼츠/릴스/모바일 세로 채널 공개용, 16:9 마스터에서 추가 Flow 크레딧 소모 없이 리프레이밍 변환)

## 3. 대상 및 용도 (User)
- SNSHero 주제곡 홍보를 위해 유튜브 등 가로/세로 플랫폼에 공개할 시청자 및 팬

## 4. 완료 기준 (Success)
- 2분 57초 전 구간이 Google Flow로 새로 생성한 클립들로 구성되며, 일관된 네온 미래도시 무대 톤앤매너를 유지한다.
- 입이 크게 보이는 정면 클로즈업 립싱크 샷 비중을 최소화하고, 메인 댄스·군무·백댄서 컷 전환·역동적 카메라 무빙 위주로 연출해 입모양 어색함이 느껴지지 않는다.
- 기존 MP3 완곡의 비트·구간(도입/절/후렴/브릿지/아웃트로)과 리듬감 있게 싱크된다.
- 실사 여가수와 원본 화풍의 SNSHero 캐릭터들이 자연스럽게 어우러진 하이브리드 비주얼을 구현한다.

## 5. 제약 조건 (Constraint)
- **영상 생성 도구:** 이미 로그인된 Google Flow (`https://flow.google.com/`) 활용 (`flow-drama-video`, `flow-drama-shorts` 워크플로우 참고)
- **음원:** 기존 `SNSHero - Catchy Vibe.mp3` 그대로 사용
- **캐릭터 구성:** `theme_song_characters/`의 원본 캐릭터 화풍 유지, 14명 전원을 억지로 출연시키지 않고 무대와 잘 어울리는 주요 캐릭터 위주로 백댄서 구성
- **크레딧 효율:** 16:9 마스터를 Flow로 제작하고, 9:16 세로형은 추가 Flow 생성 없이 리프레이밍/스마트 크롭으로 변환

## 6. 하지 않을 것 (Out of scope)
- 별도 립싱크 AI 후처리 (Wav2Lip, MuseTalk, LatentSync 등)
- 기존 `SNSHero - Catchy Vibe.mp4` 영상 컷 재활용
- 캐릭터 실사화(코스프레/리얼 인물 변환)
- 14명 캐릭터 전원 강제 출연
- 신규 음원 제작 또는 편곡
- 가사 자막 오버레이

## 7. 참고 에셋 경로
- **작업 기준 폴더:** `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/`
- **음원:** `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/SNSHero - Catchy Vibe.mp3`
- **여가수 레퍼런스:**
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/여가수_SNSHero_얼굴.png`
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/여가수_SNSHero_전신.png`
- **캐릭터 레퍼런스:**
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/README.md`
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/SNSHero_14_Characters_Sheet.png`
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/cutouts/` (전신 투명 배경 14종)
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/upper-hd/` (상반신 고해상도 9종)
  - `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/busts/` (흉상 14종)
