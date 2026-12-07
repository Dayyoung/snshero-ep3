# SNSHero Original Game Soundtrack (10-Track Instrumental Album)

- **제작 일시**: 2026-12-07 (KST)
- **오디오 경로**: `public/quest-assets/ost/` (총 10곡, 48kHz Stereo MP3 128kbps, `-15 LUFS` 음량 정규화)
- **배포/업로드 정책**: 게임(`/quest`) 전면 BGM 적용 및 로컬 앨범 사전 검토 전용 (**YouTube 업로드 미실행**)

| Track | 파일명 | 곡명 (KO / EN) | 담당 캐릭터 · 용도 | 생성 방식 | 길이 |
|---|---|---|---|---|---|
| 01 | `01_main_theme_mr.mp3` | Catchy Vibe (MR) | 타이틀 · 메인 오프닝 테마 | Google Flow Music Split Stems (Instrumental) | 2:57 |
| 02 | `02_ending_theme_mr.mp3` | 별빛 아래 새벽 / Dawn of Peace (MR) | EP 40 완결 엔딩 크레딧 | Google Flow Music Split Stems (Instrumental) | 3:00 |
| 03 | `03_kadan_starlight.mp3` | 별빛의 서약 / Starlight Vow | 주인공 카단 · 해안/전장 BGM | Google Flow Music (Instrumental) | 2:58 |
| 04 | `04_silia_gale.mp3` | 바람의 소녀 / Breeze of Silia | 주인공 실리아 · 에메랄드 숲 BGM | Google Flow Music (Instrumental) | 2:55 |
| 05 | `05_ignis_white_flame.mp3` | 백색 화염의 춤 / Dance of White Flame | 동료 이그니스 · 사막/황야 BGM | Google Flow Music (Instrumental) | 2:59 |
| 06 | `06_kaze_elwin_village.mp3` | 엘윈 마을의 화롯가 / Elwin Village Hearth | 스승 카제 · 엘윈 마을/시설 BGM | Google Flow Music (Instrumental) | 3:01 |
| 07 | `07_hercul_iron_vanguard.mp3` | 강철 선봉대장 / Iron Vanguard | 악당 헤르쿨 · 초반 보스전 (EP 1~9) | Google Flow Music (Instrumental) | 2:57 |
| 08 | `08_balian_crimson_order.mp3` | 진홍 기사단의 음모 / Crimson Order | 악당 발리안 · 동굴/중반 보스 (EP 10~21) | Google Flow Music (Instrumental) | 2:57 |
| 09 | `09_leonar_sky_grandmaster.mp3` | 천공의 대사제 / Sky Grandmaster | 악당 레오나르 · 궁전/후반 보스 (EP 22~34) | Google Flow Music (Instrumental) | 2:59 |
| 10 | `10_abyss_lucian_finale.mp3` | 심연의 결전 / Abyssal Finale | 최종보스 심연 루시안 · EP 35~40/무한의 탑 | Google Flow Music (Instrumental) | 2:57 |

## 인게임 청취 방법
1. `/quest.html` 접속 → 우측 상단 메뉴(☰) → **`OST 앨범 감상 (10곡)`** 클릭 ([OstAlbumModal.tsx](file:///Users/dayyoung/project/snshero/src/quest/components/OstAlbumModal.tsx))
2. 각 존·보스전·타이틀·엔딩 크레딧에서 [audio.ts](file:///Users/dayyoung/project/snshero/src/quest/audio.ts)를 통해 자동 재생
