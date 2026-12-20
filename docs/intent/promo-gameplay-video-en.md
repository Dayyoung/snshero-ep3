# Intent: SNSHero 영문 인게임 프로모션 동영상 (16:9 본편 + 9:16 쇼츠)

- **확정일:** 2026-12-10
- **상태:** Confirmed

## 목표 (Outcome / Why)
홈페이지 프로모션(`src/promo/PromoApp.tsx`)의 정적 스크린샷 대신 실제 움직이는 영문 인게임 플레이 녹화 영상(`?lang=en`) 위에 기존 카단·실리아 상반신 에셋(투명 PNG + 모션)과 영문 말풍선을 합성하고, `SNSHero - Catchy Vibe.mp3`를 낮은 볼륨의 BGM으로 깐 영문 프로모션 영상 2종(16:9 본편 + 9:16 쇼츠)을 제작해 SNSHero 유튜브 채널에 업로드한다.

## 대상 (Who)
SNSHero 유튜브 채널의 글로벌(영어권) 시청자 및 신규 게임 유입 유저.

## 배경 (Why now)
홈페이지 프로모션의 정적 캡처만으로는 오픈월드·전투·탈것·카드배틀 등 실제 인게임의 생동감을 전달하기 어려워, 살아 움직이는 플레이 영상으로 게임의 전체 매력을 소개하고자 함.

## 완료 기준 (Success)
1. **16:9 가로 본편 (70~90초):** 홈페이지 프로모션 11개 기능 전체의 실제 영문 인게임 플레이 녹화 + 카단·실리아 상반신 모션 & 영문 말풍선 + 낮은 볼륨의 `Catchy Vibe` BGM + 전용 썸네일 생성.
   - 11개 기능 목록:
     1. Open World
     2. 3-Zone Base Village
     3. Tower Mode / Story Bosses
     4. Real-Time Party Hunting & PvP
     5. 40-EP Story
     6. 4 Mounts
     7. Sea Fishing
     8. Giant World Boss Raids
     9. Siege War
     10. Arcade & Mini-Games
     11. Strategy Card Battles
2. **9:16 세로 쇼츠 (50~58초):** 핵심 5~6개 기능(Open World, Tower Boss Fight, Mounts & Sea Fishing, World Boss & Siege War, Card Battles & Mini-Games) 압축 하이라이트 영상 생성.
3. 두 영상 모두 **SNSHero 유튜브 채널에 전체 공개(`public`)로 업로드 완료** (영문 제목·설명·해시태그·썸네일 적용).

## 제약 조건 (Constraint)
- 별도 AI 영상 생성(Google Flow 등) 없이 기존 카단·실리아 상반신 에셋(투명 배경 PNG) + 로컬 브라우저 실제 영문 인게임 녹화(`?lang=en`) + 로컬 렌더링(HyperFrames / FFmpeg)으로 제작.
- BGM: `/Users/dayyoung/project/snshero/output/studio_anime/theme_song_characters/SNSHero - Catchy Vibe.mp3` 사용, 과하지 않게 낮은 볼륨으로 재생.
- 모든 화면 녹화·말풍선·자막·메타데이터는 100% 영문 기준.

## 하지 않을 것 (Out of scope)
- 한국어 버전 영상 제작
- 영어 음성 나레이션(TTS) 및 AI 립싱크/신규 AI 동영상 생성
- 홈페이지(`src/promo/PromoApp.tsx`) 코드 수정 또는 영상 임베드 작업

## 주요 참조 경로
- 프로모션 기능 정의: `src/promo/PromoApp.tsx`
- BGM: `output/studio_anime/theme_song_characters/SNSHero - Catchy Vibe.mp3`
- 캐릭터 에셋 후보: `public/hs-assets/upper-hd/`, `public/hs-assets/kadan-bot/`, `public/hs-assets/silia-bot/`, `public/anime-character-sheets/cutouts/`
