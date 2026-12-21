# SNSHero `/dia` 시간별 디아블로 2 원작 연구·고도화 로그

매시간 디아블로 2 원작(LoD / D2R)의 핵심 재미와 메커니즘을 연구한 뒤, SNSHero 고유 스타일(석판·양피지/크림슨·2:1 쿼터뷰·모바일 `100dvh` UX·Zero-Emoji·`/dia-assets/`)에 맞게 재해석하여 순차 적용한 누적 기록입니다.

---

## DIA-001 — 2026-12-22 (KST) · 영역 1: 8직업 클래스·스킬트리 240개 석판 UI·모바일 100dvh UX

### 1. 디아블로 2 원작 연구 요약
- **하드 포인트(Hard Points) vs 소프트 포인트(Soft Points, `+All Skills`) 구분**: 원작 D2에서는 직접 투자한 기본 랭크(최대 20)가 선행 스킬 조건과 시너지를 결정하고, 장비·부적·세트로 얻는 `+모든 스킬` 보너스는 1포인트 이상 투자된 스킬에 하늘색(Blue) 유효 랭크로 합산 표시됩니다.
- **선행/후행 스킬 의존성 체인 & 현재/다음 랭크 비교**: D2 스킬 툴팁은 현재 레벨 효과와 다음 레벨 효과를 나란히 보여 주어 1포인트 투자의 체감 가치를 즉각 판단하게 하며, 선행 스킬이 잠겨 있을 때 어떤 스킬을 먼저 올려야 하는지 직관적으로 연결합니다.
- **고레벨 일괄 투자 UX**: D2R에서는 `Shift+클릭` 등으로 반복 클릭 피로를 줄여 빌드 전환과 전직 후 재분배를 쾌적하게 만듭니다.

### 2. SNSHero `/dia` 적용 내용
- **`src/dia/diaRpgState.ts`**: `investDiaSkill(skillId, amount = 1)`에 하위 호환되는 다중 투자 파라미터 추가(최대 랭크 및 잔여 스킬 포인트 범위 내 원자적 투자).
- **`src/dia/DiaSkillTreePanel.tsx`**:
  - 장비 `+All Skills`(`derived.allSkills`)가 적용된 투자 스킬의 석판 랭크 플레이트를 D2 정통 하늘색 유효 랭크(`data-boosted="true"`)로 표시하고, 상단 요약 바 및 하단 인스펙터에 `유효 N (기본 H/20 + 장비 +M)` 상세 내역을 출력.
  - 스킬 선택 시 연결된 선행 스킬(`data-relation="prereq"`), 후행 해금 스킬(`data-relation="unlocks"`), 연결 SVG 화살표를 강조 표시하고, 인스펙터 내 선행/연계 해금 칩 클릭 시 해당 스킬(모바일에서는 해당 트리 탭까지)로 즉시 점프 이동.
  - 하단 인스펙터에 **현재 랭크 vs 다음 랭크** 보너스 비교 표시, `+1` / `+5` 일괄 투자 버튼 및 데스크톱 `Shift+클릭` 빠른 투자 지원, 모바일 `env(safe-area-inset-bottom)` 패딩 보강.
- **`src/dia/DiaRpgOverlay.tsx`**: 전체 스킬트리 모달과 모바일 시트 스킬트리 탭 양쪽의 `<DiaSkillTreePanel>`에 `allSkills={state.derived.allSkills}` 전달.
- **`src/dia/diaRpg.css`**: `.dia-rank-plate[data-boosted="true"]` 블루 소프트 랭크 스타일과 `.dia-marble-btn[data-relation="prereq" | "unlocks"]` 의존성 하이라이트 스타일 추가(`prefers-reduced-motion` 호환).

### 3. 검증 결과
- `npx tsc --noEmit`: 통과 (오류 0건)
- `/dia-assets/` 경로 무결성 점검: 정적 참조 102건 정상 존재, `/assets/dia/` 오참조 0건
- `npm run build`: 통과 (`dist/assets/dia-*.js` 및 `post-build` 정상 완료)

### 4. 수정 파일
- `src/dia/diaRpgState.ts`
- `src/dia/DiaSkillTreePanel.tsx`
- `src/dia/DiaRpgOverlay.tsx`
- `src/dia/diaRpg.css`
- `docs/dia-hourly-refinement-log.md`
