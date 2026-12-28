# SNSHero Triple-AAA Hourly Upgrade Log

매시간 진행되는 SNSHero 트리플AAA 고도화 사이클의 누적 작업 기록입니다. 모든 작업은 기능 브랜치(`feat/aaa-*`)에 로컬 커밋되며, 사용자의 명시적 배포 승인 전까지 `main`에 병합하거나 원격 푸시하지 않습니다.

## AAA-001 — Combat Kinesthetics, Audio Foley & Visual Juice Overhaul
- **날짜**: 2026-12-28
- **브랜치**: `feat/aaa-001-combat-juice`
- **분야**: Gameplay Feel & Combat Kinesthetics / Audio-Visual Feedback (`/game`)
- **UI 클러터 준수**: 신규 버튼·모달·배지·장황한 설명 **0건** (순수 캔버스·오디오·햅틱 레벨 디에제틱 피드백)
- **접근성 준수**: `prefers-reduced-motion` 완전 존중 (카메라 흔들림·리코일·히트스톱·스프링 팝인·비네트 자동 억제)

### 주요 개선 내역
1. **오픈월드 엔진(`src/quest/engine.ts`) AAA 타격감 시스템 구축**
   - 아레나 엔진에만 존재하던 방향성 카메라 반동(`triggerFieldCamKick`), 감쇠 카메라 쉐이크(`triggerFieldShake`), 크리티컬·보스 처치 마이크로 히트스톱(`triggerFieldHitstop`)을 오픈월드 메인 루프 및 렌더러에 통합.
   - Zero-GC 상한 풀링 기반 월드 스페이스 임팩트 스파크(`fieldSparks`, 최대 64) 및 확장 충격파 링(`fieldShockwaves`, 최대 12) 추가.
   - 거대 월드 레이드 보스 타격/치명타/토벌, 플레이어 피격, PK 결투, 산타/레인보우 고블린 타격·처치, 대시(출발·도착 바람 스파크+방향 반동), 필드 스킬 시전에 즉각적인 시청각·촉각 피드백 연결.
   - 오픈월드 플로팅 대미지/골드 텍스트를 스프링 팝인 스케일 + 이즈아웃 궤적 + 치명타 굵은 외곽선 강조로 업그레이드.
   - 전투/레이드 중 체력 30% 이하일 때 화면 가장자리가 은은하게 맥동하는 저체력 위험 비네트 및 피격·치명타 엣지 글린트 추가.
2. **아레나·타워 엔진(`src/quest/arenaEngine.ts`) 전투 손맛 고도화**
   - 플로팅 대미지 숫자(`ArenaFloatingNum`)에 `maxLife` 기반 이즈아웃 상승 궤적과 스프링 오버슈트 팝인 애니메이션 적용.
   - 2.4초 연속 처치 윈도우(`killStreakCount`)를 추적해 연속 킬 시 처치 효과음 피치가 자연스럽게 상승하도록 연동(UI 배지 없음).
   - 보스·엘리트 처치 시 확장 충격파 링(보스는 골드·크림슨 이중 링)과 모바일 햅틱(`navigator.vibrate`, 180ms 스로틀) 추가, 치명타 및 플레이어 피격 햅틱 보강.
   - 전투 중 체력 28% 이하 시 디에제틱 저체력 심박 크림슨 비네트 추가.
3. **프로시저럴 오디오 엔진(`src/quest/audio.ts`) 및 타입(`src/quest/types.ts`)**
   - `playCombatFoley(kind, pitchScale)`에 클램프된 동적 피치 스케일링(`0.78~1.28`) 지원 추가 — 연속 처치 시 음정 상승, 거대 레이드 보스 타격/처치 시 중후한 저음 무게감(`0.85~0.88`) 구현.
   - `FloatingText` 인터페이스에 선택적 `isCrit?: boolean` 필드 추가.

### 검증 결과
- `npx tsc --noEmit`: 통과 (에러 0)
- `npm run build`: 통과 (`vite build` + `scripts/post-build.js` 정상 완료)
