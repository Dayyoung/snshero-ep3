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

---

## DIA-002 ~ DIA-004 (영역 3·4 반영, 영역 2 보류) — 2026-12-22 (KST)

### 1. 디아블로 2 원작 연구 요약
- **영역 3 (D2R 2.6 룬어 & 소켓·룬어 조합 규칙)**:
  - D2R 2.6에서 추가된 3홈 클로 핵심 룬어 **모자이크(Mosaic: Mal+Gul+Amn)** 와 3홈 투구 저항 특화 룬어 **난로(Hearth: Shael+Io+Thul)** · **대지(Ground: Shael+Io+Ort)** 를 반영해 43종 정통 룬어 도감을 완성.
  - 원작 D2에서 가장 흔한 실수인 **매직·레어·세트·유니크 장비에 룬을 넣어 룬어가 발동하지 않는 함정**을 방지하고, 회색 소켓 베이스에 룬을 삽입할 때 현재 순서와 일치하는 룬어 후보 및 다음에 넣을 룬을 실시간 안내.
- **영역 4 (`/players 1~8` NoDrop 구간표 & 실패한 유니크/세트 & 루트 필터)**:
  - 솔로 파밍 시 `effectiveN = floor(1 + (players - 1) / 2)` 공식에 따라 **홀수 `/players 1·3·5·7`** 에서만 `NoDrop` 확률이 계단식으로 감소하며, 짝수(`/p2·4·6·8`)는 하위 홀수와 동일한 `NoDrop`을 가짐.
  - 유니크/세트 굴림이 실패한 경우 내구도 3배 레어(`failed_unique`) 또는 내구도 2배 매직(`failed_set`)으로 생성되는 원작 메커니즘을 아이템 인스펙터 배지로 가시화.
- **영역 2 (보류 안내)**: `diaArenaSkillsBridge.ts`, `quarterViewPatch.ts`, `arenaQuarterViewPatch.ts`, `diaEngineBridge.ts`에 사용자의 진행 중인 미커밋 수정이 존재하므로, 보호 원칙에 따라 해당 파일은 수정·스테이징하지 않고 보류함.

### 2. SNSHero `/dia` 적용 내용
- **`src/dia/diaD2UniquesSetsRunewords.ts`**:
  - D2R 2.6 신규 룬어 3종(`rw_hearth` 난로, `rw_ground` 대지, `rw_mosaic` 모자이크) 추가(총 43종).
  - `getRunewordSocketHints(item)` 추가: 비회색(매직/레어/세트/유니크) 또는 보석·주얼 혼입 시 명확한 경고 사유를 반환하고, 회색 소켓 베이스에는 정확한 홈 수·장비 유형·현재 삽입 룬 접두사가 일치하는 후보 룬어와 `nextRuneId`를 반환.
- **`src/dia/diaDropEngine.ts`**:
  - `computePlayersNoDropBreakdown(archetype)` 추가: `/players 1..8` 각 단계의 `effectiveN`, `noDropPct`, `dropPct`, 홀수 브레이크포인트(`P1·P3·P5·P7`) 여부를 계산.
  - `DiaLootFilterMode` (`all | magic_plus | elite_only`) 및 `passesDiaLootFilter(drop, mode)` 추가.
- **`src/dia/DiaCharacterAndInventory.tsx`**:
  - 선택 아이템 인스펙터에 `실패한 유니크 (내구도 3배 레어)` / `실패한 세트 (내구도 2배 매직)` 배지 표시.
  - 소켓 섹션에 룬어 불가 경고 배너, 일치 후보 룬어(진행도·다음 룬 강조) 칩, 보유 룬 드로어 내 추천 `다음` 룬 하이라이트 반영.
  - 호라드림 함·도감 탭의 실시간 드랍 확률 계산표 하단에 클릭 전환 가능한 `/players 1~8` 일반몹 NoDrop 구간표(`P1*·P3*·P5*·P7*`) 추가.

### 3. 검증 결과
- `npx tsc --noEmit`: 통과 (오류 0건)
- `/dia-assets/` 경로 무결성 점검: 정적 참조 99건 정상 존재, `/assets/dia/` 오참조 0건
- `npx vite build --outDir /tmp/snshero-dia-dist`: 통과 (`dia-LGnd8RsP-v2.js` 169.59 kB, `QuestApp-BU9pU_aq-v2.js` 959.60 kB 정상 번들링; 기존 `dist/` 권한 잠금 파일 보호를 위해 임시 경로 빌드 검증)

### 4. 수정 파일
- `src/dia/diaD2UniquesSetsRunewords.ts`
- `src/dia/diaDropEngine.ts`
- `src/dia/DiaCharacterAndInventory.tsx`
- `docs/dia-hourly-refinement-log.md`

