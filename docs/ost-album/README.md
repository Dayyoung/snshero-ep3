# SNSHero Original Game Soundtrack (10-Track Instrumental Album)

- **제작·출시 일시**: 2026-12-07 (KST)
- **오디오 경로**: `public/quest-assets/ost/` (총 10곡, 48kHz Stereo MP3 128kbps, `-15 LUFS` 음량 정규화)
- **앨범 커버 & 유튜브 썸네일**:
  - 커버 아트 (`1920×1080`): `docs/ost-album/covers/01_cover.jpg` ~ `10_cover.jpg`
  - 유튜브 썸네일 (`1280×720`): `docs/ost-album/thumbnails/01_thumb.jpg` ~ `10_thumb.jpg`
  - 제작 스크립트: [build_ost_youtube_assets.py](file:///Users/dayyoung/project/snshero/scripts/build_ost_youtube_assets.py)
- **YouTube 공식 OST 플레이리스트 (`@snshero` 채널 메인 홈 탭 노출)**:
  - **플레이리스트**: `눈히어로 SNSHero 공식 OST 앨범 (Official Original Soundtrack · 전 10곡)` (공개 · Track 01→10 순차 정렬)
  - **YouTube Playlist URL**: https://www.youtube.com/playlist?list=PLfSr_CChNqK4
  - **업로드 기록**: [youtube_uploaded.json](file:///Users/dayyoung/project/snshero/docs/ost-album/youtube_uploaded.json) · [youtube_metadata.json](file:///Users/dayyoung/project/snshero/docs/ost-album/youtube_metadata.json)

| Track | 파일명 | 곡명 (KO / EN) | 담당 캐릭터 · 용도 | 생성 방식 | 길이 | YouTube 링크 |
|---|---|---|---|---|---|---|
| 01 | `01_main_theme_mr.mp3` | Catchy Vibe (MR) | 타이틀 · 메인 오프닝 테마 | Google Flow Music Split Stems (Instrumental) | 2:57 | https://youtu.be/d4Tdu2lpYQo |
| 02 | `02_ending_theme_mr.mp3` | 별빛 아래 새벽 / Dawn of Peace (MR) | EP 40 완결 엔딩 크레딧 | Google Flow Music Split Stems (Instrumental) | 3:00 | https://youtu.be/U4NQM6KoMxc |
| 03 | `03_kadan_starlight.mp3` | 별빛의 서약 / Starlight Vow | 주인공 카단 · 해안/전장 BGM | Google Flow Music (Instrumental) | 2:58 | https://youtu.be/II5bCye1XVs |
| 04 | `04_silia_gale.mp3` | 바람의 소녀 / Breeze of Silia | 주인공 실리아 · 에메랄드 숲 BGM | Google Flow Music (Instrumental) | 2:55 | https://youtu.be/IqGrnGxoF3w |
| 05 | `05_ignis_white_flame.mp3` | 백색 화염의 춤 / Dance of White Flame | 동료 이그니스 · 사막/황야 BGM | Google Flow Music (Instrumental) | 2:59 | https://youtu.be/uTJ4RjCso0k |
| 06 | `06_kaze_elwin_village.mp3` | 엘윈 마을의 화롯가 / Elwin Village Hearth | 스승 카제 · 엘윈 마을/시설 BGM | Google Flow Music (Instrumental) | 3:01 | https://youtu.be/6Yil6mXhitg |
| 07 | `07_hercul_iron_vanguard.mp3` | 강철 선봉대장 / Iron Vanguard | 악당 헤르쿨 · 초반 보스전 (EP 1~9) | Google Flow Music (Instrumental) | 2:57 | https://youtu.be/38htGhpgSHo |
| 08 | `08_balian_crimson_order.mp3` | 진홍 기사단의 음모 / Crimson Order | 악당 발리안 · 동굴/중반 보스 (EP 10~21) | Google Flow Music (Instrumental) | 2:57 | https://youtu.be/50GEWTlUl7c |
| 09 | `09_leonar_sky_grandmaster.mp3` | 천공의 대사제 / Sky Grandmaster | 악당 레오나르 · 궁전/후반 보스 (EP 22~34) | Google Flow Music (Instrumental) | 2:59 | https://youtu.be/0K03Tm-HF14 |
| 10 | `10_abyss_lucian_finale.mp3` | 심연의 결전 / Abyssal Finale | 최종보스 심연 루시안 · EP 35~40/무한의 탑 | Google Flow Music (Instrumental) | 2:57 | https://youtu.be/jvHNTjaMnvc |

## 인게임 청취 방법
1. `/quest.html` 접속 → 우측 상단 메뉴(☰) → **`OST 앨범 감상 (10곡)`** 클릭 ([OstAlbumModal.tsx](file:///Users/dayyoung/project/snshero/src/quest/components/OstAlbumModal.tsx))
2. 각 존·보스전·타이틀·엔딩 크레딧에서 [audio.ts](file:///Users/dayyoung/project/snshero/src/quest/audio.ts)를 통해 자동 재생
