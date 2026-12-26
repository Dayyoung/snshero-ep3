# SNSHero `/game` 디아블로 2 기능·디자인 시간별 QA 누적 로그

## GAME-D2-004 (2026-12-26 11:15 KST)
- **점검 영역**: (6) 악마술사 화염 고리(`war_ring_of_fire`) 원작 대비 스킬 VFX 고도화
- **발견 이슈**: 14발 단순 화염구 방사만 존재해 360도 확장 화염 고리 시각 연출·넉백·관통 부족
- **수정 파일**:
  - `public/dia-assets/skill-vfx/vfx_war_ring_of_fire.webp` (384x384 투명 RGBA 나노바나나 VFX 스프라이트 신규 추가)
  - `src/dia/diaSkillVfxAssets.ts` (`vfx_war_ring_of_fire` 키 등록)
  - `src/dia/diaArenaSkillsBridge.ts` (`ring_nova` + `vfxKey`, 넉백·화상·관통 99 투사체 16발·화면 진동 적용)
- **커밋 해시**: `beceaf4c`

## GAME-D2-005 (2026-12-26 12:07 KST)
- **점검 영역**: (3) 아이템 등급·소켓·에테리얼 및 지면 드랍 빛기둥/이름표 + (6) 원작 대비 비주얼·Zero-Emoji UI 품질
- **브라우저/소스 확인 결과**: `https://snshero.com/game` 정상 응답 및 `arenaQuarterViewPatch.ts`·`diaDropEngine.ts` 대조 완료
- **발견 이슈**:
  1. 타워/아레나 지면 드랍 빛기둥 중간 그라데이션이 레거시 등급(`mythic` 보라, `legendary` 주황)으로 하드코딩되어 유니크·세트·고급 룬 빛기둥 색상이 원작과 불일치하며 일반/매직 드랍까지 하늘색 빛기둥을 출력
  2. `d2?.item?.ethereal` 지면 아이템 아이콘에 반투명(고스트) 처리 누락
  3. 캔버스 존 라벨 3곳(`🛡️`, `🍃`, `🔨`)에 시스템 이모지 잔존
- **수정 파일**:
  - `src/dia/arenaQuarterViewPatch.ts`
  - `docs/game-d2-hourly-qa-log.md`
- **커밋 해시**: (아래 로컬 커밋 참조)
