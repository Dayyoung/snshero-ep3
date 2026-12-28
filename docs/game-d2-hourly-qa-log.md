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
- **커밋 해시**: `5640380d`

## GAME-D2-006 (2026-12-26 12:17 KST)
- **점검 영역**: (4) 물약 벨트·단축키·타입 무결성 + (6) 악마술사 화염 파동(`war_flame_wave`) 나노바나나 VFX 고도화
- **발견 이슈**:
  1. `diaEngineBridge.ts:672`에서 `W` 키(WASD 위쪽 이동)를 캡처 단계에서 무기 스왑(`swapDiaWeaponSet`)이 가로채고 `e.repeat` 가드가 누락됨
  2. `diaRpgState.ts:1595` 반환 타입 `DiaClassDef` 미임포트(`TS2552`)
  3. `diaArenaSkillsBridge.ts`의 `war_flame_wave`가 `vfxKey` 없이 `chevron_wave`를 호출해 드루이드 충격파(`vfx_dru_shockwave`) 스프라이트가 오적용됨
- **수정 파일**:
  - `public/dia-assets/skill-vfx/vfx_war_flame_wave.webp` (384x384 투명 RGBA 나노바나나 VFX 신규 추가)
  - `src/dia/diaEngineBridge.ts` (`!e.repeat` 추가, 무기 스왑 단축키 `X`로 분리)
  - `src/dia/diaRpgState.ts` (`type DiaClassDef` import 추가)
  - `src/dia/diaSkillVfxAssets.ts` (`vfx_war_flame_wave` 키 등록)
  - `src/dia/diaArenaSkillsBridge.ts` (`war_flame_wave`에 `vfxKey: 'vfx_war_flame_wave'`·화염 파편 연동)
  - `docs/game-d2-hourly-qa-log.md`
- **커밋 해시**: (로컬 커밋 반영)

## GAME-D2-008 (2026-12-26 13:45 KST)
- **점검 영역**: (2)·(6) 전 8직업 핵심 스킬 나노바나나(Nano Banana) 전용 VFX 스프라이트 일괄 고도화
- **개선 내역 (8직업 × 1종, 384×384 투명 RGBA WebP)**:
  1. **악마술사(Warlock)** `war_apocalypse` → `vfx_war_apocalypse.webp` (기존 `vfx_sor_meteor_flame` 공유 대체, 시전/폭발 2곳 적용)
  2. **원소술사(Sorceress)** `sor_blizzard` → `vfx_sor_blizzard.webp` (기존 `vfx_sor_frost_nova` 공유 대체)
  3. **강령술사(Necromancer)** `nec_poison_nova` / `nec_poison_explosion` → `vfx_nec_poison_nova.webp` (기존 `vfx_nec_corpse_blast` 공유 대체)
  4. **성기사(Paladin)** `pal_fist_of_the_heavens` → `vfx_pal_foh_burst.webp` (`sky_bolt` 렌더러에 2:1 쿼터뷰 가산합성 폭발 추가)
  5. **야만용사(Barbarian)** `bar_whirlwind` → `vfx_bar_whirlwind.webp` (`whirlwind_spin` 렌더러 전용 회전 검기·스파크 적용)
  6. **아마존(Amazon)** `ama_plague_javelin` → `vfx_ama_plague_nova.webp` (기존 `vfx_nec_corpse_blast` 공유 대체)
  7. **암살자(Assassin)** `asn_wake_of_fire` → `vfx_asn_wake_of_fire.webp` (`chevron_wave` V자 화염 파도 덫 전용 스프라이트 적용)
  8. **드루이드(Druid)** `dru_fissure` / `dru_volcano` → `vfx_dru_fissure.webp` (시전 효과 및 지면 용암 균열 언더레이 추가)
- **검증 결과**:
  - `npx tsc --noEmit` (`src/dia/`): 오류 0건
  - `npx vite build --outDir /tmp/snshero_dist` + `rsync` `dist/` 동기화 완료 (`DiaRpgOverlay-DxbPkH1K-v2.js` 내 8개 키 및 `dist/dia-assets/skill-vfx/` 8개 WebP 확인)
- **수정 파일**:
  - `public/dia-assets/skill-vfx/vfx_war_apocalypse.webp`
  - `public/dia-assets/skill-vfx/vfx_sor_blizzard.webp`
  - `public/dia-assets/skill-vfx/vfx_nec_poison_nova.webp`
  - `public/dia-assets/skill-vfx/vfx_pal_foh_burst.webp`
  - `public/dia-assets/skill-vfx/vfx_bar_whirlwind.webp`
  - `public/dia-assets/skill-vfx/vfx_ama_plague_nova.webp`
  - `public/dia-assets/skill-vfx/vfx_asn_wake_of_fire.webp`
  - `public/dia-assets/skill-vfx/vfx_dru_fissure.webp`
  - `src/dia/diaSkillVfxAssets.ts`
  - `src/dia/diaArenaSkillsBridge.ts`
  - `docs/game-d2-hourly-qa-log.md`

## GAME-D2-013 (2026-12-26 18:08 KST)
- **점검 영역**: (2)·(6) 드루이드 돌개바람(`dru_tornado` / `dru_twister`) 및 전 클래스 갑옷·보호막 5종(`dru_cyclone_armor`, `sor_frozen/shiver/chilling_armor`, `nec_bone_armor`, `sor_energy_shield`) 나노바나나 VFX 고도화
- **발견 원인**:
  1. 갑옷 스킬들이 아레나(`orbitals`) 및 월드맵(`orbitSpec`)에서 `proj_tornado`(옆으로 누운 회오리 3개)·`proj_ice_bolt`(얼음 화살 4개)·`proj_bone_shield`를 단순 궤도 회전시켜 어색하게 렌더링됨
  2. 원소술사 마력 보호막(`sor_energy_shield`)이 머리 위 노란 원 1개로만 표시됨
  3. 드루이드 돌개바람/회오리가 기존 저해상도 `proj_tornado` 스프라이트로 출력됨
- **개선 내역 (384×384 투명 RGBA WebP 5종 신규 추가 및 아레나·월드맵 동시 연동)**:
  1. **드루이드 회오리 갑옷** `dru_cyclone_armor` → `vfx_dru_cyclone_armor.webp` (2:1 쿼터뷰 폭풍·나뭇잎 보호막 링, 시전 폭발 포함)
  2. **드루이드 돌개바람·회오리** `dru_tornado` / `dru_twister` → `vfx_dru_tornado.webp` (지면 그림자·직립 흔들림 깔때기 연출, 크기 88/58 상향)
  3. **원소술사 냉기·오한·서리 갑옷** `sor_frozen/shiver/chilling_armor` → `vfx_sor_ice_armor.webp` (빙결 결정·서리 룬 보호막 링)
  4. **강령술사 뼈 갑옷** `nec_bone_armor` → `vfx_nec_bone_armor.webp` (갈비뼈 방패·해골 회전 보호막 링)
  5. **원소술사 마력 보호막** `sor_energy_shield` → `vfx_sor_energy_shield.webp` (황금·보라 비전 룬 보호막 링 + 상단 마력 오브)
- **검증 결과**: `npx tsc --noEmit` (`src/dia/`) 오류 0건, Vite 빌드(`DiaRpgOverlay-BAC-rs55-v2.js`) 및 `dist/`·`dist/game/index.html` 동기화 완료
- **수정 파일**:
  - `public/dia-assets/skill-vfx/vfx_dru_tornado.webp`
  - `public/dia-assets/skill-vfx/vfx_dru_cyclone_armor.webp`
  - `public/dia-assets/skill-vfx/vfx_sor_ice_armor.webp`
  - `public/dia-assets/skill-vfx/vfx_nec_bone_armor.webp`
  - `public/dia-assets/skill-vfx/vfx_sor_energy_shield.webp`
  - `src/dia/diaSkillVfxAssets.ts`
  - `src/dia/diaArenaSkillsBridge.ts`
  - `docs/game-d2-hourly-qa-log.md`

## GAME-D2-017 (2026-12-26 20:28 KST)
- **점검 영역**: (5)·(6) 누적 점검 패치(`GAME-D2-009`, `012`, `014`, `015`, `016`) 로컬 일괄 반영·커밋 및 `origin/main` 푸시
- **적용 내역**:
  1. `game.html`: 전역 `canvas { image-rendering: auto; }` 전환(고해상도 나노바나나 VFX 계단현상 제거), 다크 고딕 부팅 스플래시(`#0c0907`), `100vh` 폴백, `?lang=en` 시 `html[lang]`·`document.title` 갱신, `unhandledrejection` 감지 및 캐시 초기화 리로드(`__QUEST_HARD_RELOAD__`) 추가
  2. `public/game-manifest.json`: `background_color`/`theme_color` 다크 통일(`#0c0907`) 및 `shortcuts[].name` 이모지 3종 제거(Zero-Emoji)
  3. `public/sw.js`: 캐시 버전 `v33-20261226-d2vfx` 상향 및 `/dia-assets/skill-vfx/` Stale-While-Revalidate 전략 추가
- **수정 파일**:
  - `game.html`
  - `public/game-manifest.json`
  - `public/sw.js`
  - `docs/game-d2-hourly-qa-log.md`

## GAME-D2-018 (2026-12-26 20:53 KST)
- **점검 영역**: (2)·(6) 갑옷·보호막 5종(`dru_cyclone_armor`, `sor_frozen/shiver/chilling_armor`, `nec_bone_armor`, `sor_energy_shield`) 레이어 후면 이동 및 이펙트 강도 축소
- **수정 내역**:
  1. 아레나에서 카단 스프라이트 위에 그려지던 갑옷·보호막 5종을 캐릭터 직전 발밑 오라 패스(`renderDiaArenaPlayerUnderfootAura`)로 이동해 카단이 항상 앞에 선명하게 보이도록 변경
  2. 아레나 크기(`104~114` → `rx * 1.46~1.54`, 약 `67~71`)·투명도(`0.86~0.95` → `0.44~0.54`), 월드맵 크기(`56~58` → `40~42`)·투명도(`0.82~0.94` → `0.42~0.50`) 및 시전 폭발 반경/지속시간 축소
- **수정 파일**:
  - `src/dia/diaArenaSkillsBridge.ts`
  - `docs/game-d2-hourly-qa-log.md`

### GAME-D2-020 (2026-12-26 21:20 KST) — 원형 확산 스킬 및 지면 장판 경계원(`stroke`) 전면 제거
- **점검 영역**: (2) 디아블로 2 전투 스킬 이펙트·2:1 쿼터뷰 렌더링 / (6) 원작 대비 스킬 VFX 비주얼 완성도
- **사용자 피드백**: 원형으로 퍼져나가는 스킬들(노바·화염 고리·종말·함성·저주·성스러운 파동·그림자 장막·시체 폭발·지면 장판 등)에 벡터 경계원(`ctx.ellipse/arc` + `stroke()`)이 겹쳐 표시되어 촌스러움.
- **수정 내역**:
  1. `src/dia/diaArenaSkillsBridge.ts`:
     - **원형 확산 스킬 9종 경계원 제거**: `warcry_wave`(3중 원형 테두리 제거), `heal_pulse`(2중 원형 테두리 및 단색 타원 제거), `curse_burst`(외곽 원형 테두리·단색 타원·벡터 육망성 제거), `holy_wave`(외곽 원형 테두리 제거), `shadow_veil`(2중 원형 테두리 및 단색 타원 제거), `lightning_nova`(외곽 원형 테두리 제거, 번개 줄기 유지), `frost_nova`(외곽 원형 테두리 제거, 얼음 파편 유지), `corpse_gore`(외곽 테두리 제거 + 부드러운 붉은 방사형 안개), `else`(`ring_nova` 기본 분기: 맹독 확산·종말·화염 고리·역병 투창 등 외곽 원형 테두리 완전 제거).
     - **지면 장판 4종 경계원 제거**: `meteor_target`/`apocalypse`(부드러운 화염 방사형 열기 그라데이션으로 교체), `grim_ward`(부드러운 영혼 녹색 방사형 글로우로 교체), `sigil_*`/`blizzard`(외곽 원형 테두리 및 벡터 선 제거, 나노바나나 스프라이트 비중 상향).
     - **파티클 `shape === 'ring'`**: 작은 원형 테두리 대신 부드러운 방사형 입자 글로우(`createRadialGradient`)로 교체.
     - 스프라이트 미로드 시 폴백도 단단한 경계선 대신 부드러운 방사형 그라데이션으로 통일.
  2. `src/dia/arenaQuarterViewPatch.ts`:
     - 보스 원형 광역 패턴(`poison_nova`, `firestorm_ring`)의 2중 원형 `stroke()` 테두리를 부드러운 방사형 안개 파동(`createRadialGradient`)으로 교체.
- **검증 및 빌드**:
  - `npx tsc --noEmit` (`src/dia/` 0 errors)
  - `npx vite build --outDir /tmp/snshero_dist` 성공 (`DiaRpgOverlay-DiHIeHuK-v2.js`) 및 `dist/`·`dist/game/index.html` 동기화 완료.

### GAME-D2-021 ~ GAME-D2-027 통합 반영 (2026-12-27 05:05 KST) — 지면 드랍·한글 IME 단축키·오라/저주/오비탈 VFX·인벤토리 장비 비교 (한/영 대응)
- **점검 및 반영 영역**: (1) 단축키 IME 호환 / (2) 오라·저주·오비탈 VFX / (3) 지면 빛기둥·소켓·무형 이름표 / (4) 인벤토리 장비 스탯 비교
- **수정 파일 및 내역 (EN/KO 동시 지원)**:
  1. `src/dia/diaDropEngine.ts` (`GAME-D2-021`): 지면 이름표에 소켓 수(`[N]`)·에테리얼(`(무형)`/`(Eth)`) 표기 추가 및 일반 소켓/무형 룬어 베이스에 원작 디아2 회색(`#9ca3af`) 이름표 색상 적용.
  2. `src/dia/arenaQuarterViewPatch.ts` (`GAME-D2-021`, `GAME-D2-023`): 아레나 지면 드랍 빛기둥 하단 이중 원형 `stroke()`를 부드러운 방사형 글로우로 교체하고, 카단 발밑 상시 노란 선택 원형 실선도 은은한 방사형 글로우로 완화.
  3. `src/quest/arenaEngine.ts` (`GAME-D2-023`): 몬스터 화상/빙결 발밑 원형 실선 및 플레이어 발밑 노란 원형 실선을 부드러운 화염/냉기/황금 방사형 글로우로 교체.
  4. `src/dia/diaEngineBridge.ts` & `src/dia/DiaRpgOverlay.tsx` (`GAME-D2-022`): `C`/`I`/`T`/`X`/`1~4` 단축키를 물리 키(`e.code`: `KeyC`/`KeyI`/`KeyT`/`KeyX`/`Digit1~4`) 기준으로 확장해 한/영 입력기 상태와 무관하게 동작하도록 수정하고, 모달(`[role="dialog"][aria-modal="true"]`) 열림 시 물약 벨트·무기 스왑 오작동 차단.
  5. `src/dia/diaArenaSkillsBridge.ts` (`GAME-D2-023`, `GAME-D2-024`, `GAME-D2-025`):
     - 성기사 오라(`pal_fanaticism`, `pal_conviction`, `pal_holy_freeze`, 기본 오라) 및 야만용사 함성 버프 외곽 원형 `stroke()`를 방사형 바닥 발광으로 교체.
     - 강령술사·악마술사 머리 위 저주(`nec_life_tap`, `nec_dim_vision`, `war_death_mark` 등)를 3구 혈기 궤도·암흑 일식·회전 룬 스파이크 연출로 고도화.
     - 축복받은 망치·원소 오브 오비탈 스킬에 3단 회전 잔상(Afterimage) 및 가산 발광(`lighter`) 후광 추가.
  6. `src/dia/DiaCharacterAndInventory.tsx` (`GAME-D2-027`): 가방 장비 선택 시 현재 착용 슬롯 대비 핵심 스탯 증감(`공격력`/`ATK`, `방어력`/`DEF`, `생명력`/`HP`, `모든 저항`/`AllRes`, `매찬`/`MF`) 비교 배지 표시.
- **검증 및 빌드**:
  - `npx tsc --noEmit` (`src/dia/`, `src/quest/` 오류 0건)
  - `npx vite build --outDir /tmp/snshero_dist` 성공 (`DiaRpgOverlay-DdekNxov-v2.js`) 및 `dist/`·`dist/game/index.html` 동기화 완료.

---

### 회차 `GAME-D2-028` (2026-12-27 05:29 KST)
- **점검 대상**: 런타임 핫픽스(`midCol`), 타입 오류(`maxSockets`), 연속 사망 성진의 제단 세트 효과 자동 구매, 타워 모드 카단 무기 노란 원 제거 및 트레이서 스타일 대시 잔상 연출
- **발견 이슈 및 개선 내용**:
  1. **런타임 `ReferenceError: midCol is not defined` 핫픽스 (`src/dia/arenaQuarterViewPatch.ts`)**: `render()` 내부의 `midCol` 오타를 `midGlow`로 수정하여 아레나/타워 렌더링 크래시 해결.
  2. **TypeScript 속성 오류 수정 (`src/dia/diaDropEngine.ts`)**: `wrapEquipToDropPayload`의 `item.sockets`를 `item.maxSockets`로 정정(`TS2339` 해소).
  3. **연속 사망 시 성진의 제단 세트 효과(영구 각인) 자동 구매 (`src/quest/engine.ts`)**: `buyAltarSetPieceOnceForAutoRecovery()` 추가 및 `handleAutoDeathRespawn()`, `autoEquipAndUpgradeAtHub()`, `activateElwinFacility('altar')`, `openFacility('altar')` 연동. 금고(`bankGold`) 자동 인출·동기화 및 한/영(`ko`/`en`) 플로팅 텍스트·토스트 안내 지원.
  4. **타워 모드 카단 무기 노란 동그라미 제거 (`src/dia/diaArenaSkillsBridge.ts`)**: `renderDiaEntities()`에서 무기/손 위치에 그려지던 `hasHolyShield` 노란 원형 테두리(`ctx.arc` + `ctx.stroke`) 제거.
  5. **타워 모드 트레이서 스타일 대시 잔상 연출 (`src/dia/arenaQuarterViewPatch.ts`)**: 대시 시 6단계 시차 페이드 잔상(`__diaDashGhosts`, 수평 모션 스트레치 + 시안 홀로그램 오라 + 가산 블렌딩 잔상)과 3중 시공간 에너지 리본·도착점 크로노 플래시·크로노 스파크 입자 연출 추가.
- **수정 파일**:
  - `src/dia/arenaQuarterViewPatch.ts`
  - `src/dia/diaDropEngine.ts`
  - `src/dia/diaArenaSkillsBridge.ts`
  - `src/quest/engine.ts`
  - `docs/game-d2-hourly-qa-log.md`
- **검증**: `npx tsc --noEmit`(수정 파일 0 에러), `vite build` 및 `dist/` 동기화 완료.

---

### 회차 `GAME-D2-029 ~ GAME-D2-040` (2026-12-27 16:59 KST 통합 반영)
- **점검 대상**: 필드 모드 카단·실리아 정지 숨쉬기 모션 + 라이브 브라우저 점검(`GAME-D2-029`·`030`) 발견 UI·VFX 결함 일괄 수정
- **수정 내역**:
  1. **필드 모드 카단·실리아 정지 숨쉬기 동작 (`src/quest/engine.ts`)**: 정지(`idle`) 상태의 카단·실리아(및 파티 동료)에 발바닥 기준 사인파 호흡 스케일·리프트(`breathScaleY`, `breathScaleX`, `breathLiftY`)와 캐릭터별 위상차를 적용. 스프라이트 시트·단일 이미지·실내 허브 렌더러 모두 반영.
  2. **스킬트리 연결선–텍스트 관통 겹침 해소 및 아이콘 지연 개선 (`src/dia/DiaSkillTreePanel.tsx`)**: 스킬명 라벨에 `relative z-10 rounded-sm bg-[#faf7f0]/95 px-1` 배경 배지와 `title` 툴팁을 적용해 SVG 화살표가 글자를 관통하지 않도록 개선, 아이콘에 `loading="eager"` 적용.
  3. **스킬트리 단축키 `K` 보조 지원 (`src/dia/DiaRpgOverlay.tsx`)**: 기존 `T` 외에 `K` 키로도 스킬트리 모달을 여닫을 수 있도록 추가.
  4. **인벤토리 장착 장비명 잘림·허리띠 단축키 안내 개선 (`src/dia/DiaCharacterAndInventory.tsx`)**: 10슬롯 장착 장비명을 2줄 표시(`line-clamp-2`) + 전체 이름 `title` 툴팁으로 개선, 4슬롯 허리띠 안내 문구를 실제 조작(`클릭 또는 Q/E 즉시 사용` / `Click or Q/E Quick Use`)과 일치시키고 아이콘에 `loading="eager"` 적용.
  5. **원소술사 `얼음 작렬` 빙결 결정 VFX 보강 (`src/dia/diaArenaSkillsBridge.ts`)**: `proj_ice_bolt` 투사체에 가산 블렌딩 빙결 결정(Ice Shard) + 냉기 코어 글로우 레이어 추가.
  6. **하단 HUD `DASH` 버튼 쿨타임 진행률 수치 오버레이 (`src/quest/components/QuestBottomHud.tsx`)**: 대시 쿨타임 중 남은 비율(`%`)을 버튼 중앙에 직관적으로 표시.
- **수정 파일**:
  - `src/quest/engine.ts`
  - `src/dia/DiaSkillTreePanel.tsx`
  - `src/dia/DiaRpgOverlay.tsx`
  - `src/dia/DiaCharacterAndInventory.tsx`
  - `src/dia/diaArenaSkillsBridge.ts`
  - `src/quest/components/QuestBottomHud.tsx`
  - `docs/game-d2-hourly-qa-log.md`


---

### 회차 `GAME-MOB-R1` (2026-12-27 21:53 KST) — 모바일 첫 진입 팝업·Act 배너·튜토리얼·상단 HUD 상용 폴리싱 (Round 1)
- **점검 대상**: 모바일(`390×844` · `375×812`) 및 데스크톱(`1280×800`) 한·영(`?lang=ko`, `?lang=en`) 실플레이 첫 진입·이벤트 팝업·튜토리얼·필드/아레나 HUD
- **발견 및 수정 내역**:
  1. **이벤트·패치노트 모달(`src/quest/components/SantaGoblinEventModal.tsx`)**: 우상단 `1/2` 카운터가 `X` 닫기 버튼과 겹치던 결함(`pr-16`), 좌우 `<`/`>` 화살표가 모바일 본문 텍스트를 가리던 결함(하단 페이지네이션 바 `44×44px` 버튼으로 이동), 탭 버튼 `32px → 44px` 확장, 시스템 이모지(`🎅`/`🌈`) → Lucide 아이콘 교체.
  2. **Act 타이틀 배너(`src/quest/components/ActSummaryTransitionModal.tsx`, `src/quest/QuestApp.tsx`)**: 아레나·튜토리얼·대화창·이벤트 팝업 중 겹쳐 뜨던 현상 차단 및 시네마틱 다크 리본 스크림 적용으로 밝은 초원/설원 위 가독성 확보.
  3. **허수아비 튜토리얼(`src/quest/components/ScarecrowTutorialOverlay.tsx`, `src/quest/QuestApp.tsx`)**: 고정 `388px` 높이의 빈 여백 제거(`h-auto min-h-[212px]`), 모바일 터치 친화 문구 정비, 필드 `AUTO`·`기지귀환` z-index `z-[60] → z-20` 통일로 튜토리얼 카드 뒤 버튼 돌출/겹침(`overlaps=2 → 0`) 해결.
  4. **상단·하단 HUD 모바일 최적화(`QuestTopLeftHudCard.tsx`, `QuestArenaOverlay.tsx`, `QuestBottomHud.tsx`, `QuestApp.tsx`, `DiaRpgOverlay.tsx`)**:
     - 모바일 상단 카드 3줄(`108px`) → 2줄(`~64px`) 압축 및 `[0환생]`/`[NG+0]` 중복 표기 제거.
     - 필드 상단 날씨/시간/공성/레이드/메뉴 내 시스템 이모지 전량 Lucide 아이콘으로 교체(Zero-Emoji), 햄버거 닫기 버튼 `32×32 → 44×44`, 모바일 메뉴 단축키 문자 → 화살표(`›`) 전환.
     - 하단 HUD에 iOS 세이프 에어리어(`env(safe-area-inset-bottom)`) 적용.
  5. **전역 타입 무결성 해소(`QuestModals.tsx`, `types.ts`)**: 연대기 룬 방어구 스탯 오타(`r.armorStats → r.armorHelmStats`)·핀치 줌 타입·`NpcSpriteOverrideKind` 누락 4종 보완으로 `npx tsc --noEmit` 오류 **0건** 달성.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) · `1280×800` (KO) 실플레이 스크린샷 및 DOM 점검 통과 (`consoleErrors=0`, `smallTargetCount=0`, `docOverflowX=false`).


---

### 회차 `GAME-MOB-R2` (2026-12-27 22:13 KST) — Google Flow `Nano Banana 3 (2K, 높음)` HUD·픽업·오라·타격·보스 UI 16종 제작 및 적용 (Round 2)
- **생성 에셋 (Google Flow 프로젝트 `cc5830fc-ffd9-4f7d-a544-47b9d4a8e5f8`, `Nano Banana 3` · `2K` · 사고 수준 `높음`)**:
  - `public/dia-assets/ui-vfx/` 16종 제로-헤일로 투명 WebP (`scripts/forge_dia_ui_vfx_nanobanana.py` 후처리 및 다크·크림 듀얼 컨택트 시트 육안 검수 완료):
    - HUD/아이콘: `icon_dash_evade.webp`, `icon_hp_elixir.webp`, `icon_mp_elixir.webp`, `vfx_portal_blue.webp`, `vfx_portal_red.webp`
    - 전투 픽업·타격·연출: `vfx_xp_orb.webp`, `vfx_gold_coins.webp`, `vfx_hit_slash_crit.webp`, `vfx_hit_spark.webp`, `vfx_levelup_pillar.webp`, `vfx_boss_telegraph_sigil.webp`, `vfx_companion_aura.webp`
    - UI 엠블럼(Round 4/5 연계): `ui_atlas_compass.webp`, `ui_boss_skull_crest.webp`, `ui_victory_crest.webp`, `vfx_waypoint_circle.webp`
- **적용 및 개선 내역**:
  1. `src/dia/diaUiVfxAssets.ts`: 16종 온디맨드 로더 신설.
  2. `src/quest/components/QuestBottomHud.tsx`: 기본 `DASH` 슬롯에 디아2 스타일 돌판 스킬 아이콘(`icon_dash_evade.webp`) 적용, HP/MP 오브 상단 저해상도 픽셀 물약 아이콘을 2K 루비/사파이어 엘릭서(`icon_hp_elixir.webp`, `icon_mp_elixir.webp`)로 교체.
  3. `src/quest/QuestApp.tsx`: 우측 중앙 기지귀환·전장복귀 포털 버튼에 2K 포털 소용돌이(`vfx_portal_blue/red.webp`) 적용, Act 배너 노출 시 하단 보스 대사창 중첩 차단.
  4. `src/dia/arenaQuarterViewPatch.ts` & `src/quest/arenaEngine.ts` & `src/dia/quarterViewPatch.ts`:
     - 동료(그림리 등) 발밑의 거친 노란 원형 `stroke()` 및 보스 점선 타원·화상/빙결 실선 타원 전면 제거 → `vfx_companion_aura.webp` 및 부드러운 방사형 글로우·`vfx_boss_telegraph_sigil.webp`로 교체.
     - 아레나 지면 평면 파란 원/노란 점 → 2K 소울 경험치 오브(`vfx_xp_orb.webp`), 골드 더미(`vfx_gold_coins.webp`), 루비 엘릭서(`icon_hp_elixir.webp`) 교체.
     - 타격 시 `vfx_hit_slash_crit.webp`·`vfx_hit_spark.webp` 연출 및 레벨업 시 1.25초 천상 빛기둥(`vfx_levelup_pillar.webp`) 추가.
     - 모바일 `390px` 양옆 화면 밖으로 잘리던 필드·아레나 드랍 아이템 이름표 X좌표 뷰포트 클램핑 적용.
  5. `src/quest/components/QuestArenaOverlay.tsx`: Act 보스 HP 바·등장 배너에 `ui_boss_skull_crest.webp`, 승리 전리품 모달에 `ui_victory_crest.webp` 적용, `🔥` 이모지→`Flame` 아이콘 교체, 보스 팝업 닫기·반복 중지 버튼 `44×44px` 확장.
  6. `public/sw.js`: 캐시 버전 `v35-20261227-mobile-polish` 상향 및 `/dia-assets/ui-vfx/` SWR 추가.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) · `1280×800` (KO) 실플레이 스크린샷 검증 통과 (`errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R3` (2026-12-27 22:20 KST) — 모닥불 8직업 선택·인벤토리·캐릭터 스탯·스킬트리·전직 제단 모바일 상용 전면 개편 (Round 3)
- **점검 및 개선 대상**: `390×844` · `375×812` 모바일 및 `1280×800` 데스크톱 한·영(`ko`/`en`) 핵심 5대 RPG 모달
- **주요 수정 내역**:
  1. **모닥불 8직업 선택(`src/dia/DiaClassSelectStage.tsx`, `src/dia/DiaRpgOverlay.tsx`)**:
     - 모바일 캔버스에서 `야만용사`/`원소술사`·`Necromancer`/`Barbarian`/`Sorceress` 라벨이 겹치고 카단 검 뒤에 가리던 결함 해소 및 발밑 갈색 `ctx.stroke()` 원형 실선 제거(부드러운 방사형 발광으로 교체).
     - 디오라마 하단에 초상화+직업명이 포함된 **4×2 터치 친화형 8직업 빠른 선택 그리드(`min-h-[48px]`)** 신설, 하단 요약 트리 목록 잘림(`truncate`) 제거.
  2. **인벤토리·장비·보석/룬·물약(`src/dia/DiaCharacterAndInventory.tsx`)**:
     - 모바일 3탭 잘림(`장비 (223/...`, `Gems & Ru...`, `Potions (...`) 전면 해소(모바일 축약/데스크톱 전체 반응형 표기).
     - 구 단축키 오표기 `스왑 I (W)` → `스왑 I` (데스크톱 `(X)`) 정정, 스왑·수리·최적 자동장착·자동최적화 체크박스·물약 상점 이동 버튼·허리띠 슬롯·룬/보석 `3→1`·보석 필터·물약 카드 액션 및 벨트 1~4 버튼 전량 `44×44px` 이상 확장(소형 터치 타깃 37건 → **0건**).
     - 영문 모드(`?lang=en`) 룬/보석 설명에 한글이 노출되던 누락을 `formatD2StatLines(..., 'en')`으로 100% 영문화 및 2줄 가독성 개선.
     - 모바일 아이템 상세 팝업의 분리된 상단 헤더와 내부 카드 테두리를 단일 통일 패널로 정비.
  3. **캐릭터 스탯 & 전직 제단(`DiaCharacterAndInventory.tsx`, `DiaRpgOverlay.tsx`)**:
     - 스탯 `+1`/`+5` 버튼 `32×32 → 44×44px` 확장, 전직 제단 우상단 `X` 닫기 버튼이 모바일에서 `25×40px`로 찌그러지던 결함(`shrink-0 h-11 w-11`) 해결, 모달 백드롭 명암(`bg-[#241c17]/72`) 보강.
  4. **스킬트리(`src/dia/DiaSkillTreePanel.tsx`)**:
     - 영문 모드(`?lang=en`) 트리 헤더에 한글 부제목(`방어 오라`)이 노출되던 결함 수정(`10 Skills · Lv.1–30`), 모바일 3트리 탭(`Defensive A...`) 2줄 표시 전환, 스킬 노드명(`Resist Lig...`) 2줄 줄바꿈 적용, 슬롯 배정 버튼 `44×44px` 확장.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) · `375×812` (KO) · `1280×800` (KO) 전 모달 8종 실측 통과 (`smallCount=0`, `ovfX=false`, `errors=0`).


---

### 회차 `GAME-MOB-R4` (2026-12-27 22:35 KST) — 전체 세계 지도 카토그래퍼 아틀라스·원탭 빠른 이동 도크·모바일 조이스틱/튜토리얼/초상화 프레임 완성 (Round 4)
- **점검 및 개선 대상**: `390×844` · `375×812` 모바일(KO/EN) 및 `1280×800` 데스크톱 전체 세계 지도, 터치 조이스틱, 허수아비 튜토리얼, NPC 초상화 메달리온
- **주요 수정 내역**:
  1. **전체 세계 지도 카토그래퍼 아틀라스 (`src/quest/engine.ts`)**:
     - 단색 바다 배경에 방사형 심해 비네트 및 고풍스러운 위도·경도 항해 격자 오버레이 추가.
     - Nano Banana 3 2K 황동 나침반(`ui_atlas_compass.webp`)을 우하단 아틀라스 장식으로 배치.
     - 11대 원작 거점 라벨을 2D 바운딩박스 충돌 회피·뷰포트 클램핑·플레이어/퀘스트 마커 회피 기능이 포함된 카토그래퍼 필(Pill)로 전면 교체하고 모바일 축약 규칙 적용(`Mist Cliff`, `Dragon's Horn` 등 겹침·잘림 0건).
     - `travelToLandmark(landmarkId)` 빠른 이동 API 추가 및 `🎅`/`🎄`/`🌈` 필드·선술집·포탈 이모지 잔존분 일괄 제거.
  2. **모바일 원탭 빠른 지역 이동 도크 (`src/quest/QuestApp.tsx`)**:
     - 전체 지도 하단에 11개 원작 지역을 EP 배지와 함께 가로 스크롤로 1탭 즉시 텔레포트할 수 있는 `44px+` 높이·`env(safe-area-inset-bottom)` 대응 빠른 이동 아틀라스 바 신설.
  3. **조이스틱·튜토리얼·초상화 메달리온 (`FloatingJoystick.tsx`, `ScarecrowTutorialOverlay.tsx`, `quest.css`, `quarterViewPatch.ts`, `elwinHubData.ts`)**:
     - 터치 조이스틱을 다크 글래스 + 4방위 핍 + 방사형 골드 썸스틱으로 리디자인.
     - 허수아비 튜토리얼 `여기를 확인!` 배지 좌우 클램핑 및 상단 카드 배치 시 하단(`▲`) 자동 반전 처리(카드·배지 겹침 0건).
     - NPC/보스 대사창 초상화 프레임(`.bq-npc-bust-frame`)을 앤티크 골드 트림 다크 방사형 메달리온으로 업그레이드.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) · `375×812` (KO) · `1280×800` (KO) 전 구간 실측 통과 (`barVisible=true`, `dockVisible=true`, `regionBtnCount=11`, `smallButtons=[]`, `docOverflowX=false`, `404=0`, 원탭 `Mist Cliff` 이동 확인).


---

### 회차 `GAME-MOB-R5` (2026-12-27 22:57 KST) — Nano Banana 3 (2K) 누락 보스 초상화 6종·보스 룬 인장/광선/패배 문장 6종 제작 및 전투 타격감·404 0건 달성 (Round 5)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`)**:
  - **Sheet #3** (`Dark_fantasy_RPG_boss_portraits_53baab3b.jpg`, 3×2 `#00FF00` 크로마키) → `scripts/forge_dia_boss_portraits_and_vfx_r5.py`로 `public/quest-assets/portraits/*.webp` 6종(`512×512`) 추출 (다크/크림 이중 배경 검수 통과):
    - `boss_bogart.webp` (EP 31 고블린 왕 보가트), `boss_lilith.webp` (EP 32 나인섀도우 몽마 릴리스), `boss_barto.webp` (EP 25 철견대장 바르토), `boss_bonedragon.webp` (EP 33 고대 본드래곤), `boss_karnak.webp` (EP 37 혈기사 카르낙), `boss_redhorse_assassin.webp` (EP 4 황실 적마 암살대장 — 기존 아르투스 오매칭 교체).
  - **Sheet #4** (`Game_VFX_sprite_sheet_grid_ef383f09.jpg`, 3×2 `#000000` 블랙) → `public/dia-assets/ui-vfx/*.webp` 6종 추출:
    - `vfx_act_boss_seal.webp`, `vfx_boss_frost_seal.webp`, `vfx_boss_poison_ring.webp`, `vfx_lightning_beam.webp`, `vfx_fire_beam.webp`, `ui_defeat_crest.webp`.
- **주요 수정 내역**:
  1. **전 에피소드·콜로세움 보스 초상화 404 전면 해소 (`src/quest/storyCampaign.ts`, `src/quest/colosseumStore.ts`)**: 기존 404 상태였던 5대 보스 초상화 + 콜로세움 3종 초상화 경로 오류 + EP 4 초상화↔스프라이트 불일치 전량 해결.
  2. **Act 보스 바닥 인장 & 9대 보스 패턴 비주얼 상용화 (`src/dia/arenaQuarterViewPatch.ts`, `src/dia/diaUiVfxAssets.ts`)**:
     - Act 보스 발밑의 거친 핑크 실선·주황 점선 벡터 원 전면 제거 → `vfx_act_boss_seal.webp` / `vfx_boss_frost_seal.webp` 회전 룬 인장 + 방사형 광채로 교체.
     - `line_beam`, `cross_beam`, `red_lightning_hose`, `blink_strike`, `frost_charge`, `poison_nova`, `firestorm_ring`, `skull_orb`의 평면 사각형 `strokeRect`/점선 벡터를 2K 번개 광선(`vfx_lightning_beam`)·화염 브레스(`vfx_fire_beam`)·서리 인장·맹독 링 VFX로 전면 교체.
  3. **모바일 전투 가독성 & 햅틱 (`src/dia/arenaQuarterViewPatch.ts`, `src/quest/arenaEngine.ts`)**: 모바일(`w < 540`) 대미지 숫자 0.84배 정밀 스케일 + 동시 다단히트 X/Y 지터 분산 및 크리티컬 시 경량 모바일 진동(`navigator.vibrate(10)`, 180ms 쓰로틀) 추가.
  4. **사망/부활 모달·엘윈 포털 웨이포인트·잔존 이모지 제거 (`src/quest/QuestApp.tsx`, `src/quest/engine.ts`, `src/dia/diaEngineBridge.ts`, `src/dia/diaBossPatternsPatch.ts`, `public/sw.js`)**:
     - 사망 모달 상단에 `ui_defeat_crest.webp` 패배 문장 적용 및 `🎬`/`✨` 이모지 제거.
     - `drawDiabloPortal()` 하단에 `vfx_waypoint_circle.webp` 석조 웨이포인트 발판 추가.
     - `diaEngineBridge.ts` 선술집 `🎄` 및 월드 레이드 `🌀`/`🔥`/`✚` 이모지 제거, `public/sw.js` `v36-20261227-r5-boss-art` 캐시 갱신 및 `/quest-assets/portraits/` SWR 추가.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` 실플레이 검증 통과 (`ALL 12 LOADED OK`, `errors=0`, `404=0`, EP 4 적마 암살대장 초상화↔스프라이트 100% 일치, EP 31 보가트·Act 4 심연화신 루시안·사망 모달 실측 확인).


---

### 회차 `GAME-MOB-R6` (2026-12-27 23:10 KST) — 전 8직업 라이브 실플레이 검수 & Nano Banana 3 (2K) 투사체·화염 노바·저주 시질 VFX 전면 교체 (Round 6)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`)**:
  - **Sheet #5** (`Game_VFX_sprite_sheet_grid_6dcc3a90.jpg`, 3×2 `#000000` 블랙) → `public/dia-assets/ui-vfx/*.webp` 6종 추출 및 검수 완료:
    - `vfx_proj_arrow.webp` (에메랄드 바람 영혼 화살), `vfx_proj_flame.webp` (이그니스 화염구 혜성), `vfx_proj_lance.webp` (성진 서리 창 볼트), `vfx_proj_abyss_orb.webp` (심연 보스 혼돈 오브), `vfx_flame_nova_ring.webp` (태양 화염 룬 노바 링), `vfx_curse_sigil.webp` (네크로맨서/흑마법사 머리 위 저주 룬 시질).
- **주요 수정 내역**:
  1. **전 8직업/동료/보스 평면 벡터 투사체 전면 폐기 (`src/dia/arenaQuarterViewPatch.ts`, `src/dia/diaUiVfxAssets.ts`)**:
     - 기존 삼각형(`ARROW_PTS`), 마름모(`FLAME_OUTER_PTS`), 평면 창(`LANCE_PTS`), 분홍 육각형(`boss_shard`) 폴리곤을 모두 2K Nano Banana 3 광원 투사체 4종으로 전면 교체.
  2. **이그니스 8각형 벡터 링 & 드래곤 실드 점선 원 제거 (`src/dia/arenaQuarterViewPatch.ts`)**:
     - 매 전투마다 노출되던 이그니스 발밑의 거친 노란·흰색 8각형 분할선(`traceRegularPoly(8)`) → `vfx_flame_nova_ring.webp` / `vfx_boss_frost_seal.webp` / `vfx_boss_poison_ring.webp`로 교체.
     - `dragon_shield` 점선 원(`setLineDash`) → 방사형 방벽 + 회전 `vfx_boss_frost_seal.webp`로 교체.
  3. **네크로맨서·악마술사 저주 머리 위 붉은 점 제거 (`src/dia/diaArenaSkillsBridge.ts`)**:
     - `drawCurseOverhead()`의 평면 붉은 점 5개/막대 사슬을 호버링 `vfx_curse_sigil.webp` · `vfx_boss_frost_seal.webp` · `vfx_boss_poison_ring.webp`로 업그레이드.
  4. **Service Worker 캐시 갱신 (`public/sw.js`)**: `v37-20261227-r6-combat-vfx` 반영.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` 전 8직업(`amazon`, `assassin`, `necromancer`, `barbarian`, `paladin`, `sorceress`, `druid`, `warlock`) 라이브 전투 스크린샷 전수 검증 통과 (`ovfX=false`, `brokenImgs=[]`, `404=0`).


---

### 회차 `GAME-MOB-R7` (2026-12-27 23:27 KST) — 전 보조 모달·엘윈 시설·성배 연대기·채팅·OST·메일함·콜로세움 모바일 상용 마감 (Round 7)
- **점검 및 개선 대상**: `390×844` 모바일 한·영(`ko`/`en`) 성배 연대기(도감), OST 앨범, 실시간 채팅, 엘윈 메일함, 앵벌재단, 보물상자 개봉 연출, 콜로세움 투기장, 엘윈 은행·제단·선술집·연주장·보급소 전 모달
- **주요 수정 내역**:
  1. **성배 연대기 영문 모드 한글 누출 100% 제거 (`src/quest/components/QuestModals.tsx`)**:
     - `formatDiaStatLine()`에 모든 D2 확장 옵션(`fireRes/coldRes/lightRes/poisonRes`, `edefPct`, `lifeStealPct/manaStealPct`, `cbPct/dsPct/owPct/drPct`, `laek/maek`, `fhrPct`, `cannotBeFrozen`, `indestructible`, `enemy*Res` 등)을 한·영 완비.
     - 영문 모드(`?lang=en`) 룬워드 설명이 `rw.highlightKo`로 폴백되던 누출 제거 (`koLeak` 10건 → **0건**).
  2. **실시간 전체창 채팅 모바일 터치·세이프존 완성 (`src/quest/components/LiveChatPanel.tsx`)**:
     - 채널 필터 탭 3종 높이 `38px → 44px` 확장 (`smallCount: 3 → 0`), 모바일 상단 헤더 축약(`실시간 채팅`/`Live Chat`), 하단 입력창 `env(safe-area-inset-bottom)` 적용.
  3. **OST 앨범·보물상자 개봉·앵벌재단 모바일 가독성 (`OstAlbumModal.tsx`, `QuestChestOpeningStage.tsx`, `FarmAltarModal.tsx`)**:
     - OST 트랙명 `truncate` → `line-clamp-2` 2줄 표시 및 하단 안내문 축약으로 말줄임 잘림 제거.
     - 보물상자 개봉 안내 문구를 모바일 터치형(`보물상자를 터치해 개봉하세요!` / `Tap the chest to open!`)으로 분기.
     - 앵벌재단 영문 고정 부제(`NoDrop 0% · Guaranteed D2 Loot`) 한국어 현지화.
  4. **엘윈 메일함 내부 개발 용어 전량 제거 (`ElwinMailboxModal.tsx`)**:
     - 플레이어 화면에 노출되던 `/admin` · `구글 시트 웹훅` 문구 전량을 상용 RPG 길드 우편함 문구로 전면 교체 (`adminLeak=false`).
  5. **콜로세움 배너 클램핑 & Act 배너 중첩 완전 차단 (`arenaQuarterViewPatch.ts`, `arenaEngine.ts`, `rpgData.ts`, `QuestApp.tsx`)**:
     - 콜로세움 제목·등장 알림 `⚔️` 이모지 제거, 모바일(`w < 540`) 플로팅 전투 공지를 좌우 `AUTO`/`필살기` 버튼 사이 안전 폭(`w - 132`)으로 자동 피팅 및 X 클램핑.
     - `ActFloralTitleBanner`가 엘윈 시설 모달(`pendingFacilityModal`, `farmAltarManualOpen`) 및 실내(선술집·도서관) 위에 겹쳐 뜨지 않도록 조건 보강.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) 전 모달 재검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `adminLeak=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R8` (2026-12-27 23:58 KST) — Google Flow Nano Banana 3 (2K) 누락 5대 보스 8×3 스프라이트 시트 전량 제작·연동 및 정적 에셋 404 0건 달성 (Round 8)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, 각 보스 초상화 레퍼런스 1:1 첨부)**:
  - **Sheet #6~#10** (`Goblin_King_sprite_sheet_animation_1560bedb.jpg`, `Witch_sprite_sheet_walking_anima…_fc4f09eb.jpg`, `RPG_character_sprite_sheet_gener…_34944f61.jpg`, `Skeleton_dragon_sprite_sheet_05f6775f.jpg`, `Blood_Knight_sprite_sheet_animation_e242dac1.jpg`) → `scripts/forge_zelda_8x3_sprites.py` + 내부 크로마 포켓 정리 패스로 `2048×768` (`256×256` 셀, walk/atk/idle 24프레임) 투명 WebP 5종 생성:
    - `public/quest-assets/snshero/hd-sprites/boss_bogart_8x3.webp` (EP 31 고블린 왕 보가트 — Row 3 좌우 대칭 정렬 포함)
    - `public/quest-assets/snshero/hd-sprites/boss_lilith_8x3.webp` (EP 32 나인섀도우 몽마 릴리스)
    - `public/quest-assets/snshero/hd-sprites/boss_barto_8x3.webp` (EP 24 철견대장 바르토)
    - `public/quest-assets/snshero/hd-sprites/boss_bonedragon_8x3.webp` (EP 33 고대 본드래곤)
    - `public/quest-assets/snshero/hd-sprites/boss_karnak_8x3.webp` (EP 37 혈기사 카르낙)
- **주요 수정 내역**:
  1. `src/quest/assets.ts`에서 기존 HTTP 404 상태였던 5대 보스 8×3 스프라이트 전량 복원 → **`src/quest/**` + `src/dia/**` 전체 정적 에셋 누락(404) 13건 → 0건(100% 무결성)** 달성 및 상반신 초상화↔인게임 캐릭터 100% 시각적 일치 확보.
  2. `public/sw.js`: 캐시 버전 `v38-20261227-r8-boss-sprites` 상향.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, 정적 에셋 전수 감사 `missing=0`, Playwright `390×844` 5대 보스 `2048×768` 로드 및 EP 25/31/32/33/37 라이브 전투 검증 통과 (`errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R9` (2026-12-28 00:08 KST) — 부트 스플래시·보급소/마을 서비스·주얼 소켓·공성/엔딩/낚시 모바일 터치 마감 & EP 8/21 보스 초상화 일치화 (Round 9)
- **점검 및 개선 대상**: 첫 진입 부트 스플래시(`game.html`), 마을 서비스 패널(`DiaTownServicesPanel`), 가방 주얼 소켓 버튼(`DiaCharacterAndInventory`), 공성전 오버레이(`QuestSiegeOverlay`), 선상 낚시(`BoatFishingModal`), 엔딩·환생 모달(`QuestEndingCreditsOverlay`), EP 8/21 보스 초상화(`storyCampaign.ts`)
- **주요 수정 내역**:
  1. **부트 스플래시 상용 RPG 퀄리티 업그레이드 & `?lang=ko` 언어 우선순위 버그 수정 (`game.html`)**:
     - 초기 `#quest-boot-card`에 Nano Banana 3 황금 월계수 쌍검 문장(`ui_victory_crest.webp`, 58×58)과 다크 옵시디언·브론즈 그라데이션 카드 및 크림슨-골드 쉬머 로딩 바 적용.
     - 브라우저 로케일이 `en-US`일 때 `?lang=ko` 쿼리가 무시되어 영문 타이틀이 출력되던 버그를 `isKoParam` 우선 판별로 수정.
  2. **모바일 터치 타깃 44px+ 전수 확장 (`DiaTownServicesPanel.tsx`, `DiaCharacterAndInventory.tsx`)**:
     - 용병/도박/마을 서비스 버튼 6종(`34~40px`) 및 가방 내 주얼 소켓 장착 버튼(`py-1`)을 `min-h-[44px]`로 확장.
  3. **공성전·선상 낚시·엔딩/환생 모바일 최적화 (`QuestSiegeOverlay.tsx`, `BoatFishingModal.tsx`, `QuestEndingCreditsOverlay.tsx`)**:
     - `QuestSiegeOverlay` 우상단 닫기 버튼(`-top-3.5 -right-3.5`)의 `390px` 화면 이탈 방지(`top-2.5 right-2.5` + `pr-12`), 모바일 터치 안내 vs 데스크톱 `WASD/Space/Q` 분기, 승패 아이콘 Nano Banana 3 문장(`ui_victory_crest.webp` / `ui_defeat_crest.webp`) 교체 및 미사용 Lucide 임포트 제거.
     - `BoatFishingModal` 모바일 뷰에서 데스크톱 `(SPACE)` 안내 숨김(`hidden sm:inline`).
     - `QuestEndingCreditsOverlay` 환생 모달에 `ui_victory_crest.webp` 문장 추가 및 `375px` 대응 `flex-wrap` 적용.
  4. **보스 초상화↔캐릭터 정합성 강화 (`src/quest/storyCampaign.ts`)**:
     - EP 8(`장터의 약탈 두목`) → `PORTRAITS.redhorseAssassin`, EP 21(`붉은 늑대 기사단 감찰대장`) → `PORTRAITS.bolton`으로 정합 매칭(아르투스 오매칭 제거).
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` & `1280×800` (KO/EN) 부트 스플래시(`boot_ko` 한글/`boot_en` 영문 + `crestLoaded:true`), 보급소, 보석·룬 보관함, 데스크톱 필드 실검증 통과 (`ovfX=false`, `small=[]`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R10` (2026-12-28 00:22 KST) — 오픈월드 엘윈 기지마을 16개 건물 즉시 로드·바위/나무 관통 제거·전 12종 NPC 좌표 정상화·오프스크린 이름표/말풍선 모바일 클램핑 & 필드 보스 2K VFX 업그레이드 (Round 10)
- **점검 및 발견 핵심 결함**:
  1. `engine.ts`에서 `ensureLandmarkAssetsLoaded()`가 `if (reg.id !== 0)` 가드에 막혀 첫 진입 지역(엘윈 마을)의 Nano Banana 3 건물 16종(`선술집`, `콜로세움`, `앵벌재단`, `대장간`, `오락실`, `보상메일함` 등)이 빈 잔디 위 이름표로만 노출됨.
  2. `openWorldData.ts`의 전 12종 `WORLD_AMBIENT_NPCS`가 구 맵 좌표(`y: 156`, `175` 등)를 유지해 12/12 전원이 대륙 경계 밖으로 밀려 바위·강가에 파묻힘 (`outOfBounds=12`).
  3. `quarterViewPatch.ts`의 `drawNameplateAndHp`가 화면 밖 건물/NPC 이름표까지 우측 여백에 강제 클램핑해 `선술집/앵벌재단/오락실/전직 제단` 라벨이 겹쳐 쌓임.
  4. `quarterViewPatch.ts` 건물 클러스터 제외 조건이 `4×4` 이상만 막아 1~3타일 바위·나무가 `앵벌재단` 등 건물 정면을 관통했고, `class_sanctuary` 클릭 타일(`165.5..172.5`)과 마을 `xmasSpots`(`134.8, 184.8`)도 구 좌표로 남아 있었음.
  5. 모바일(`390×844`) 캔버스 NPC 말풍선이 1줄 무줄바꿈으로 렌더링되어 화면 우측 바깥으로 잘림.
- **주요 수정 내역**:
  1. **엘윈 기지마을 16개 건물 즉시 프리로드 & 바위/나무 관통 원천 차단 (`engine.ts`, `quarterViewPatch.ts`)**:
     - `reg.id !== 0` 조건 제거 및 `quarterViewPatch` 허브 렌더링 시 `ensureLandmarkAssetsLoaded` 자동 보강으로 프레임 1부터 16개 2K 건물 즉시 노출.
     - 모든 `hubFacilities`(`class_sanctuary` 포함) 풋프린트와 겹치는 1~3타일 바위·나무 클러스터 전량 제거.
  2. **오픈월드 전 7개 지역 12종 환경 NPC & 축제 트리 좌표 전수 정상화 (`openWorldData.ts`, `quarterViewPatch.ts`)**:
     - `snshero_world.json` 충돌/수역/건물 검증을 거쳐 전 12종 NPC(`엘윈 마을 수호 대장`, `대장장이 그림리`, `항해사 마린` 등)를 각 지역 개방 광장/대장간/선착장 앞 안전 타일로 재배치 (`ok=32, outOfBounds=0`).
     - 마을 크리스마스 트리 4곳을 `hubSpawn` 기준 광장으로 동적 정렬하고 `class_sanctuary` 클릭 히트박스를 동적 좌표로 교정.
  3. **오프스크린 이름표 컬링 & 모바일 2줄 말풍선 자동 줄바꿈 (`quarterViewPatch.ts`)**:
     - 화면 밖 건물·NPC 이름표 즉시 컬링으로 우측 가장자리 라벨 겹침 0건 달성.
     - 캔버스 말풍선을 모바일 `AUTO`/`기지귀환` 사이 안전 중앙 폭(`sidePad=72`) 내 최대 2줄 자동 줄바꿈·양피지 프레임으로 리디자인.
  4. **필드·월드 레이드 보스 & 전직 제단 2K VFX 업그레이드 + 데스크톱 광고 버튼 이모지·빌드 헤더 마감 (`quarterViewPatch.ts`, `QuestAdSenseShell.tsx`, `DiaRpgOverlay.tsx`)**:
     - `class_sanctuary` 평면 녹색 타원 → 회전 `vfx_waypoint_circle.webp`, 월드 레이드 보스 붉은 위협 링 & 광역 텔레그래프 → `vfx_act_boss_seal.webp` / `vfx_curse_sigil.webp` / `vfx_fire_beam.webp` 2K 아트 연동.
     - 데스크톱 좌우 `✨광고제거` 이모지 제거 및 빌드 선택 모달 모바일 고아 단어 줄바꿈 해소.
- **검증**: `openWorldData` 경계 감사 `ok=32, oob=0`, `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` & `1280×800` (KO/EN) 엘윈 광장·대장간·전직 제단·기지마을·안개절벽 실검증 통과 (`ovfX=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R11` (2026-12-28 00:34 KST) — 빌드 선택 영문 한글 누출·29px 닫기 수정, 375px 튜토리얼 겹침 해소, 선술집 NPC 트리 가림 해결, 산타 페이지네이션 44px+ & 전 UI Zero-Emoji 마감 (Round 11)
- **점검 및 발견 결함 (`375×812` & `390×844`, KO/EN 라이브 감사)**:
  1. `DiaRpgOverlay.tsx` 빌드 선택 모달에서 영문(`?lang=en`) 진입 시 `preset.nameKo` 7종(`해머딘`, `피스트딘`, `홀파딘` 등)이 부제로 누출되고, 우상단 `Close (Esc)` 버튼이 `shrink-0` 누락으로 `29×44px`로 찌그러짐.
  2. `ScarecrowTutorialOverlay.tsx` 소형 `375×812` 영문 모드에서 튜토리얼 카드가 중앙 `AUTO` 스포트라이트 상단을 약 45px 가림.
  3. `quarterViewPatch.ts` 선술집 실내 크리스마스 트리(`12.0, 6.2`)가 여관주 발리안(`12, 4`)을 정면으로 가림.
  4. `SantaGoblinEventModal.tsx` 슬라이드 도트 터치 폭 `28px` → `44px` 미달.
  5. 모바일 상단 광고 스트립(`✨AD제거`), 비밀의 무지개 동산 헤더(`🌈`), 보스 패턴 알림(`☠️🔥⚡💀❄️🌀`), 아레나 궁극기/콜아웃(`🛡️🍃☄️🔨⚔️👑🔥💀`), 콜로세움 모달, 레이드/잠금 토스트(`🔒⚔️`) 등 잔존 시스템 이모지 다수 발견.
- **주요 수정 내역**:
  1. `src/dia/DiaRpgOverlay.tsx`: 빌드 선택 헤더에 `min-w-0 flex-1` + 닫기 버튼 `shrink-0` 적용(`29×44 → 44×44`), 영문 모드 `preset.nameKo` 부제 제거(`koLeak: 7 → 0`).
  2. `src/quest/components/ScarecrowTutorialOverlay.tsx`: 중앙 타깃(`rect.top < 440`) 스포트라이트 시 카드 위치를 `top-[12px]`로 자동 상향해 `375×812` 영문에서도 `AUTO` 완전 노출 확보.
  3. `src/dia/quarterViewPatch.ts`: 선술집 대형 크리스마스 트리를 `(8.6, 3.6)` 좌측 벽난로 코너로 이동해 여관주 발리안·실리아·그림리 100% 시야 확보 + 무지개 동산 포탈 `🌈` 제거.
  4. `src/quest/components/SantaGoblinEventModal.tsx`: 슬라이드 인디케이터 `min-w-[28px] → min-w-[44px]` 확장 (`santaSmall: []`).
  5. **전 Active UI Zero-Emoji 마감 (`QuestAdSenseShell.tsx`, `rpgData.ts`, `diaBossPatternsPatch.ts`, `arenaEngine.ts`, `ColosseumModal.tsx`, `engine.ts`)**: 모바일 상단 광고 버튼·무지개 동산·보스 패턴·아레나 콜아웃·콜로세움·레이드 토스트 잔존 시스템 이모지 전량 제거.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812` & `390×844` (KO/EN) 튜토리얼·빌드 선택·산타 모달·선술집·월드 레이드·무지개 동산·낚시·오락실·NPC 대화 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `hasRainbow=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R12` (2026-12-28 00:46 KST) — 세계 지도→실내(선술집/도서관/허브) 축소 고정 버그 수정, Act 배너 세계 지도 가림 차단, 오델로 4영웅 그리드·무지개 동산 헤더 & 전 코드베이스 `<44px` 버튼 0건 달성 (Round 12)
- **점검 및 발견 결함 (`390×844` KO/EN 특수 모달 전수 감사)**:
  1. 세계 지도(`worldMapOverview`)가 열린 상태에서 선술집·도서관·엘윈 기지마을로 진입 시 `worldMapOverview=true`와 `0.15x` 축소 줌이 해제되지 않아 실내 화면이 검은 배경 위 30px 점으로 축소되는 치명 UX 결함 발견.
  2. `ActFloralTitleBanner`가 전체 세계 지도 아틀라스 화면 위에도 중첩 노출됨.
  3. `CharacterOthelloModal`의 `내 캐릭터 돌` 가로 스크롤 줄에서 4번째 영웅(`그림리`/`Grimli`)이 우측 화면 밖으로 완전히 잘려 보이지 않음.
  4. `비밀의 무지개 동산 (Whimsydale)` 한글 헤더가 `390px`에서 `(Whims...`으로 말줄임 잘림.
  5. 전 `src/quest/components/*.tsx`·`src/dia/*.tsx` 버튼 전수 스캔 결과 잔여 `<44px` 버튼 4개(`QuestModals` 지도 줌 3종 `36×36`, `DiaCharacterAndInventory` 직업 선택 `36px`) 발견.
- **주요 수정 내역**:
  1. `src/quest/engine.ts`: `enterElwinHub()`, `enterTavernInterior()`, `enterLibraryInterior()` 진입 시 `worldMapOverview` 활성 상태이면 즉시 `exitWorldMapOverview()` 호출해 정상 줌 복원.
  2. `src/quest/QuestApp.tsx`: `ActFloralTitleBanner` 노출 조건에 `!hud?.worldMapOverview` 추가.
  3. `src/quest/components/CharacterOthelloModal.tsx`: 4영웅 선택부를 `grid-cols-4` 4열 그리드(`min-h-[44px]`)로 재구성해 `375~390px`에서 카단·실리아·이그니스·그림리 전원 무스크롤 노출 및 오델로 보드 여백 최적화.
  4. `src/quest/rpgData.ts`: 무지개 동산 한국어 제목을 `'비밀의 무지개 동산'`으로 정돈해 `390px` 헤더 말줄임 완전 해소.
  5. `src/quest/components/QuestModals.tsx` & `src/dia/DiaCharacterAndInventory.tsx`: 잔여 4개 버튼 `44px+` 확장 → **`src/quest/components/**` + `src/dia/**` 전체 `<44px` 버튼 0건 달성**.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) 슬롯머신·세계 지도·오델로·선술집·무지개 동산 재검증 통과 (`ovfX=false`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R13` (2026-12-28 00:52 KST) — Google Flow Nano Banana 3 (2K) 시네마틱 UI·전투 VFX 6종 신규 제작·연동 및 엘윈 선술집 390px 5인 NPC 풀프레임 완성 (Round 13)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, 16:9 2시트 #11A/#11B)**:
  - `public/dia-assets/ui-vfx/ui_act_divider_gold.webp` (`640×180`, 앤티크 황금 필리그리 사파이어 별 배너 장식)
  - `public/dia-assets/ui-vfx/vfx_kadan_star_shield.webp` (`256×256`, 카단 공전 성광 은빛-사파이어 카이트 룬 방패)
  - `public/dia-assets/ui-vfx/ui_levelup_crown_crest.webp` (`320×240`, 레벨업 날개 황금 왕관 별 문장)
  - `public/dia-assets/ui-vfx/vfx_rift_astrolabe.webp` (`512×512`, 천체 황동-사파이어 차원 균열 아스트롤라베 마법진)
  - `public/dia-assets/ui-vfx/vfx_meteor_impact_ring.webp` (`512×512`, 용암 균열 운석·공성 포격 낙하 마법진)
  - `public/dia-assets/ui-vfx/vfx_quake_shock_ring.webp` (`512×512`, 그림리 지진 충격파 황금 룬 파편 링)
- **주요 수정 내역**:
  1. **Act 배너 & 차원 균열 보스 전환 2K 아트워크 교체 (`ActSummaryTransitionModal.tsx`, `WhirlwindTransitionOverlay.tsx`, `QuestApp.tsx`)**:
     - Act 1~4 배너의 수작업 SVG 선·점 장식을 2K 황금 필리그리 장식(`ui_act_divider_gold.webp`)으로 교체.
     - 보스·타워·무지개 동산 진입 전환 오버레이의 얇은 캔버스 원호를 이중 역회전 `vfx_rift_astrolabe.webp`로 업그레이드하고, `whirlwindReq` 활성 중 `ActFloralTitleBanner` 중복 노출 차단.
  2. **카단 초기 공전 방패·운석/공성 낙하·지진 충격파·레벨업 문장 2K 교체 (`arenaQuarterViewPatch.ts`, `QuestArenaOverlay.tsx`, `diaUiVfxAssets.ts`)**:
     - EP 1~3 카단 공전 평면 청록 다각형 방패 → `vfx_kadan_star_shield.webp` + 은은한 성광 후광.
     - 이그니스 운석/공성 포탄 바닥 `ctx.arc` 경고 원 → 회전 `vfx_meteor_impact_ring.webp`.
     - 그림리 `quake_slam` 노란 선 원 → `vfx_quake_shock_ring.webp`.
     - 아레나 레벨업 모달 헤더 아이콘 → `ui_levelup_crown_crest.webp`.
  3. **엘윈 선술집(홈) 390px 모바일 5인 NPC + 벽난로 + 트리 완벽 구도 (`elwinHubData.ts`, `engine.ts`, `quarterViewPatch.ts`)**:
     - 실내 진입 시 `TAVERN_NPCS` 스프라이트 즉시 프리로드 추가 및 `drawNameplateAndHp` 오프스크린 컷(`±12px`) 강화.
     - 여관주 발리안·실리아·그림리·제빵사 브루노·음유시인 카제 및 벽난로·홀리 리스·대형 트리를 아이소메트릭 `390×844` 중앙 카펫 프레임 안에 조화롭게 재배치해 입장 즉시 전 요소 100% 가시화.
  4. **Service Worker 캐시 갱신 (`public/sw.js`)**: `v39-20261228-r13-cinematic-vfx` 반영.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) & `1280×800` 신규 6종 2K WebP 전량 로드 및 Act 배너·카단 방패·아스트롤라베 전환·선술집 5인 NPC 실검증 통과 (`ovfX=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R14` (2026-12-28 01:02 KST) — 전 8직업 서브 빌드 라이브 검수, D2 물약/룬/보석/참 스마트 드랍 태그, 아레나 드랍 라벨 측버튼 회피, 승리 모달 2줄 제목 & 대도서관 2사서 모바일 구도 (Round 14)
- **점검 및 발견 결함 (`390×844` 8직업 대체 빌드 + Act 1~4 보스/승리 모달 + 대도서관 라이브 감사)**:
  1. 8직업 대체 빌드(`체인 라이트닝`, `피스트딘`, `포이즌 노바`, `소용돌이`, `활아마존`, `화염 덫 암살자`, `늑대 드루이드`, `종말 악마술사`) 실전 전투 검수 중, 물약 획득 시 플로팅 문구가 `[장비] 치유 물약`으로 잘못 표기되고 아레나 드랍 라벨이 우측 `필살기` 버튼 영역과 겹칠 수 있음을 포착.
  2. EP 40 보스전 승리 전리품 모달에서 긴 에피소드 제목(`EP 40 · 영웅이라 불리지 않는 자` / `One Who Is Not Called a Hero`)이 1줄 `truncate`로 말줄임 잘림.
  3. 엘윈 대도서관(`LIBRARY_LIBRARIANS`) 오른쪽 사서 엘리아나(`x: 18, y: 7`)가 `390px` 아이소메트릭 화면 우측 바깥에 배치되고 입장 시 스프라이트 프리로드가 누락됨.
- **주요 수정 내역**:
  1. `src/quest/arenaEngine.ts`: 획득 드랍의 `__diaDrop` 메타를 판별해 `[물약]`/`[Potion]`, `[룬]`/`[Rune]`, `[보석]`/`[Gem]`, `[참]`/`[Charm]`, `[장비]`/`[Gear]` 구분 태그 및 D2 정통 등급별 색상 적용.
  2. `src/dia/arenaQuarterViewPatch.ts`: 모바일(`w < 540`) 중앙 좌우 버튼(`AUTO`/`필살기`) 높이 대역에서 바닥 드랍 라벨을 좌우 `68px` 안전 여백 내부로 자동 클램핑.
  3. `src/quest/components/QuestArenaOverlay.tsx`: 승리 전리품 모달 제목 `truncate` → `line-clamp-2 leading-snug`로 전환해 한·영 40화 전체 제목 무잘림 표시.
  4. `src/quest/elwinHubData.ts`, `src/quest/engine.ts`, `src/quest/QuestApp.tsx`: 대도서관 2사서(아리아 `7,8`, 엘리아나 `11,7`)를 `390px` 모바일 중앙 프레임으로 재배치 및 입장 즉시 스프라이트 프리로드 추가.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` 전 8직업 대체 빌드·EP 40 한/영 승리 모달(`victoryTitle` 무잘림)·엘윈 대도서관 실검증 통과 (`ovfX=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R15` (2026-12-28 01:10 KST) — Google Flow Nano Banana 3 (2K) 엘윈 대도서관 3종 가구 프롭 신규 제작·실내 디오라마 완성 & 고유 사서 스프라이트 분리 (Round 15)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, 16:9 Sheet #12, 녹색 장정 보존 BFS 추출)**:
  - `public/dia-assets/ui-vfx/prop_lib_bookshelf.webp` (`384×384`, 중세 다크오크 황금 문장 대형 서가)
  - `public/dia-assets/ui-vfx/prop_lib_lectern.webp` (`320×320`, 부유 마도서 아이보리 석재-황금 독서대)
  - `public/dia-assets/ui-vfx/prop_lib_candelabra.webp` (`256×384`, 3구 황동 스탠딩 촛대 및 사파이어 펜던트)
- **주요 수정 내역**:
  1. **엘윈 대도서관 실내 2K 디오라마 구축 (`src/dia/quarterViewPatch.ts`, `src/dia/diaUiVfxAssets.ts`)**:
     - 기존 텅 빈 보라색 타일 실내에 북·서쪽 벽면 대형 서가 5기, 중앙 회전 룬 마법진(`vfx_waypoint_circle`) 위 부유 마도서 독서대, 좌우 대칭 일렁이는 촛불 광원 스탠딩 황동 촛대 2기를 배치해 `390×844` 모바일·`1280×800` 데스크톱 모두 한눈에 들어오는 로열 도서관 완성.
  2. **사서 2인 고유 HD 스프라이트 분리 (`src/quest/elwinHubData.ts`)**:
     - 동일 클론 `villagegirl` → 왼쪽 사서 아리아(`npc_villager_scholar`) · 오른쪽 사서 엘리아나(`npc_sylphid`, 위치 `11,8` 대칭 교정)로 캐릭터 개성 극대화.
  3. **엘윈 시설 모달 전수 모바일 검수 & Service Worker 캐시 갱신 (`public/sw.js`)**:
     - 3D 영화관·금고·무기고·제단·대장간 상점 한/영 `390×844` 검수 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`) 및 `v40-20261228-r15-library-diorama` 반영.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) & `1280×800` 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R16` (2026-12-28 01:22 KST) — 대장간·콜로세움 HUD/등장 콜아웃·랭킹탑/보급소 카피·햄버거 배지·마을 경영 미니바 모바일 완성도 개선 (Round 16)
- **실플레이 진단 항목 (`390×844` 한/영 & `1280×800`)**:
  1. 대장간·물약 상점(`ElwinFacilityModals.tsx`) 모바일 영문 뷰에서 우상단 골드(`105\nG`)가 2줄로 줄바꿈되고, 물약 설명이 `truncate`로 1줄 말줄임 잘림, 대장간 `Swords` 아이콘이 가로로 찌그러짐.
  2. 콜로세움 무한 투기장(`QuestArenaOverlay.tsx`, `arenaEngine.ts`) 영문 모바일 상단 타이틀이 `EP 1 · Colosseum Endless Ar...`로 잘리고, 연승 바의 상대 이름도 `Initiate Gladiator Ky...`로 잘리며, 등장 플로팅 콜아웃(`Initiate Gladiator Kyle Enters! (100%)`)이 영웅 스프라이트·데미지 숫자·좌측 `AUTO` 버튼과 충돌.
  3. 햄버거 메뉴 드로어 오픈 시 뒤쪽 버튼의 노란 상자 개수 배지(`hamburger-chest-badge`)가 드로어 우상단 모서리 뒤로 삐져나옴.
  4. 엘윈 마을 경영 미니 컨트롤 바(`KingsmarchMapOverlay.tsx`)가 `bottom-[64px]`로 모바일 하단 HP/MP 오브·스킬바(`QuestBottomHud`)와 겹치며 원시 이모지(`🏛️/⛏️/🌾/⛵`) 노출.
  5. 랭킹탑의 `WebSocket 실시간 랭킹 동기화` 및 보급소 보상형 광고의 `Watch H5 Ad` / `Google H5 Games 공식 Opt-In` 등 개발자 기술 용어 노출.
- **주요 수정 내역**:
  1. `src/quest/components/ElwinFacilityModals.tsx`: 골드 칩 `whitespace-nowrap shrink-0`, 물약 설명 `line-clamp-2 leading-snug`, `Swords` 아이콘 `shrink-0`, 랭킹탑 문구를 `실시간 글로벌 랭킹 동기화` / `Live Global Ranking Sync`로 상용화.
  2. `src/quest/components/QuestArenaOverlay.tsx`: `colosseum`·`whimsydale`·`siege` 모드 상단 HUD에서 불필요한 `EP 1 · ` 접두사를 제거하고, 콜로세움 상대명 `max-w-[180px] truncate`를 해제해 한·영 전 문자열 무잘림 표시.
  3. `src/quest/arenaEngine.ts`: 콜로세움 상대 등장 콜아웃 Y 오프셋 상향(`y - 84`) 및 간결화 + 아레나 광폭 플로팅 콜아웃(`drawW > 90`)에 모바일 좌우 `AUTO`/`필살기` 버튼 `74px` 안전 여백 클램핑·자동 축소 로직 도입.
  4. `src/quest/QuestApp.tsx`: `menuOpen` 상태에서 `hamburger-chest-badge` 숨김 처리.
  5. `src/quest/components/KingsmarchMapOverlay.tsx`: 하단 미니바를 `bottom-[max(100px,calc(96px+env(safe-area-inset-bottom)))]`로 상향해 하단 오브/스킬바와 0겹침 확보, 원시 이모지를 건물 스프라이트 썸네일(`town_hall`/`frost_mine`/`elwin_farm`/`harbor_trade`)로 교체 및 토스트 이모지 제거.
  6. `src/quest/components/QuestSupplyShopModal.tsx`: 보상형 광고 카드 카피를 `Watch Rewarded Ad` / `공식 보상형 광고 시청`으로 자연스럽게 정비.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) & `1280×800` (EN) 15개 화면 실검증 전수 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R17` (2026-12-28 01:35 KST) — Google Flow Nano Banana 3 (2K) 무지개 포탈·성광 노바·실리아 돌풍 VFX 3종 제작, 궁극기 배너/흔들림·D2 룬 설명·보급소 스킨·슬라임 그랑프리/슬롯/도서관 모바일 완성도 개선 (Round 17)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, 16:9 Sheet #13, 정밀 크로마키·내부 주머니 제거·황금 광원 매팅)**:
  - `public/dia-assets/ui-vfx/vfx_whimsy_portal.webp` (`384×384`, 햇빛 구름·무지개 아치·은하 소용돌이 무지개 동산 포탈)
  - `public/dia-assets/ui-vfx/vfx_holy_nova_ring.webp` (`384×384`, 성기사·성광 계열 태양 필리그리 룬 폭발 링)
  - `public/dia-assets/ui-vfx/vfx_silia_gale_vortex.webp` (`384×384`, 실리아 바람의 노래·질풍 소용돌이 에메랄드-청록 회오리 VFX)
- **주요 수정 내역**:
  1. **2K 포탈·스킬 VFX 실게임 연동 (`src/dia/diaUiVfxAssets.ts`, `src/dia/quarterViewPatch.ts`, `src/quest/engine.ts`, `src/dia/arenaQuarterViewPatch.ts`, `public/sw.js` `v41`)**:
     - 엘윈 허브/필드 무지개 동산 포탈을 평면 아치에서 2K `vfx_whimsy_portal`로 승격(부유 애니메이션·높이 정렬).
     - 실리아 궁극기(`wind_song`)에 2중 역회전 `vfx_silia_gale_vortex` 적용 및 성광/바람 충격파 링(`vfx_holy_nova_ring`, `vfx_silia_gale_vortex`) 분기 추가.
  2. **아레나 궁극기 배너 겹침·화면 흔들림 틈새·소탕전 타이틀 개선 (`src/quest/components/QuestUltimateFxOverlay.tsx`, `src/quest/components/QuestArenaOverlay.tsx`, `src/quest/components/WhirlwindTransitionOverlay.tsx`)**:
     - `QuestUltimateFxOverlay` 위치를 `top-[106px] sm:top-[76px]`로 조정해 모바일 `Boss in 10s` 타이머·콜로세움 연승 바와의 겹침 원천 제거.
     - 화면 흔들림(`quest-ult-shake-a/b`)을 외부 `fixed inset-0` 컨테이너에서 내부 `<canvas>`로 이동해 흔들림 시 좌측 뷰포트 끝 밝은 틈새 노출 제거.
     - 차원 전환 오버레이(`WhirlwindTransitionOverlay`)에서 `[NG+0]`/`[0환생]` 원시 태그를 제거하고, `field_skirmish` 아레나 상단 HUD 제목을 간결화해 말줄임 해소.
  3. **D2 룬/보석 설명 무잘림 & 보급소 스킨 카탈로그 정화 (`src/dia/DiaCharacterAndInventory.tsx`, `src/quest/components/QuestSupplyShopModal.tsx`)**:
     - 33종 D2 룬·35종 보석 카드의 `line-clamp-2`를 해제해 `#2 Eld Rune` 등 긴 무기/방어구 옵션이 끝까지 표시되도록 개선.
     - 보급소 스킨/광고제거 탭에서 `/game & /card` 내부 경로 문구를 `눈히어로 전 모드`/`all SNSHero modes`로 정화하고 썸네일 아이콘 웰 추가.
  4. **아케이드·도서관 단독 페이지 모바일 UX & 오타 수정 (`src/quest/standalone/QuestSlimeRacePage.tsx`, `QuestSlotPage.tsx`, `QuestLibraryPage.tsx`, `src/quest/engine.ts`)**:
     - 슬라임 그랑프리 순위 티커 영문 오타(`2st`/`3st` → `2nd`/`3rd`, 한국어 `1위/2위/3위`) 수정, 3종 서킷 탭 모바일 단축 라벨(`Meadow`/`Glacier`/`Volcano`, `엘윈 초원`/`오로라 빙원`/`흑요석 화산`) 적용, 컬러 이모지 10종 전량 제거, `MY PICK` 시작선 겹침 완화.
     - 5릴 슬롯 `(Spacebar ready)`를 데스크톱 전용(`hidden sm:inline`)으로 분리하고 도서관/포탈 `Click` 문구를 모바일 터치 문구(`Tap`)로 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN) & `1280×800` (EN) 전 화면 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R18` (2026-12-28 01:43 KST) — Google Flow Nano Banana 3 (2K) 카단 전용 스킨 3종 초상화·보물상자 개봉 2K 천체 제단 승격·`375×812` 소형 모바일/사망 모달/세이브 영속성 검증 (Round 18)
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, 16:9 Sheet #14, 젤다 치비 화풍 + BFS·내부 크로마 포켓 제거)**:
  - `public/dia-assets/ui-vfx/ui_skin_kadan_santa.webp` (`256×256`, 산타 모자·붉은 털망토·눈송이 산타 카단)
  - `public/dia-assets/ui-vfx/ui_skin_kadan_alexander.webp` (`256×256`, 루비 황금 왕관·황금 견갑 알렉산더 카단)
  - `public/dia-assets/ui-vfx/ui_skin_kadan_panda.webp` (`256×256`, 복슬복슬 판다 후드·대나무 풍경 판다 카단)
- **주요 수정 내역**:
  1. **보급소 스킨 스토어 2K 전용 프리뷰 적용 (`src/quest/components/QuestSupplyShopModal.tsx`, `src/dia/diaUiVfxAssets.ts`, `public/sw.js` `v42`)**:
     - 기존 동일 기본 아이콘으로 표시되던 유료 스킨 3종(산타·알렉산더·판다)에 실제 인게임 외형(`kadanSkinRenderer.ts`)과 1:1 일치하는 2K 전용 초상화를 적용하고, 광고 영구 제거 VIP 패스에 `ui_levelup_crown_crest` 황금 날개 왕관 문장 배치.
  2. **보물상자 개봉 제단 2K 천체 광륜 승격 (`src/quest/components/QuestChestOpeningStage.tsx`)**:
     - 평면 SVG 점선·삼각형 와이어프레임을 2K `vfx_holy_nova_ring`(동/황금상자) 및 `vfx_rift_astrolabe`(은상자) 회전 천체 링으로 교체하고 상단 제단 배지 간격(`mb-12`)을 확보해 겹침 제거.
  3. **`375×812` 소형 모바일·사망 모달·터치 카피 일괄 정화 (`src/quest/QuestApp.tsx`, `src/dia/DiaCharacterAndInventory.tsx`, `src/dia/DiaRpgOverlay.tsx`)**:
     - 사망 모달의 잔존 `Watch H5 Ad` / `H5 광고` 개발자 문구를 `Watch Rewarded Ad` / `보상형 광고`로 정화.
     - `375px` 소형 스마트폰 장착 슬롯에서 `DEF 12 · 0/2os`가 말줄임 없이 표시되도록 패딩 및 줄바꿈 최적화, 공성전·인벤토리·룬/보석 소켓·AI 빌드 픽커의 데스크톱 `클릭`/`Click` 문구를 모바일 `터치`/`Tap`으로 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812` (KO/EN) & `1280×800` (EN) 실검증 및 새로고침 골드 세이브 영속성(`7,497G === 7,497G`) 확인 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R19` (2026-12-28 01:58 KST) — 월드 레이드 AI 10인 고유 클래스 스프라이트 1:1 분리·보스 전장 바위 제거·2K 피격 스파크·배너 지역명·눈보라 정교화 및 `setTimeOfDay` 가드 (Round 19)
- **실플레이 진단 항목 (`390×844` Lv.28 월드 레이드 & 탈것/야간/설원 & Act 1 보스 실전)**:
  1. 월드 레이드 합류 AI 4인(`Knight Vallen`, `Archmage Luna`, `Berserker Thor`, `Saintess Sera`)이 모두 동일한 카단 기본 스프라이트 클론으로 렌더링되며, `engine.ts` 업데이트 루프에서 인덱스 순번으로 이름을 덮어써 아군 ID와 스프라이트가 어긋남.
  2. `강철 거대전투골렘` 스폰 지점 어깨 뒤를 대형 바위가 뚫고 나오고, 월드 레이드 보스 피격 시 원시 노란색 와이어프레임 원(`ctx.arc`)이 보스 위로 그려짐.
  3. 하단 월드 레이드 배너에서 `Sun-Gate Volcanic Plain` 지역명이 `Sun-Gate Volcani...`로 잘리고, 레이드 출현 토스트에 `🔥` 이모지가 잔존.
  4. `engine.setTimeOfDay('day')` 등 비표준 인자 전달 시 `worldClockHour`가 `undefined`가 되어 `getHudSnapshot`이 예외를 발생시키며, 야간 설원 눈송이가 큰 불투명 흰 원으로 과하게 시야를 가림.
- **주요 수정 내역**:
  1. `src/quest/worldRaidBoss.ts`, `src/quest/engine.ts`, `src/dia/diaEngineBridge.ts`: AI 레이드 아군 10인에게 고유 8×3 젤다 치비 스프라이트(`aleksandar`, `npc_sylphid`, `companion_grimli`, `companion_celia`, `kaze`, `mistassassin`, `gawain`, `companion_ignis`, `blood_knight`, `hercul_spar`)를 매핑하고 프리로드 추가, `ai.id` 기반 프로필 1:1 매칭 및 `picks = [0, 1, 2, 3]` 통일로 발렌(기사)·루나(마도사)·토르(광전사)·세라(성녀) 완벽 일치 달성.
  2. `src/dia/quarterViewPatch.ts`: 3대 월드 레이드 보스 스폰 좌표 및 라이브 `worldRaid` 반경 `6.4`타일 내 바위/나무 클러스터 제거, 보스 피격 와이어프레임 노란 원을 2K `vfx_hit_spark` 가산 스파크로 교체, 설원 눈송이를 다층 반투명 미세 입자(`radiusBase 1.15 + layer*0.82`, `alpha 0.34~0.72`)로 정교화.
  3. `src/quest/QuestApp.tsx`, `src/quest/engine.ts`: 월드 레이드 배너 메타 줄 `flex-wrap` 전환으로 지역명 무잘림 표시, 레이드 출현 토스트 `🔥` 이모지 제거 및 `setTimeOfDay` 기본값(`13.0`) 가드 추가.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN, Act 1 보스전 실전 포함) & `1280×800` (EN) 전 화면 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R20` (2026-12-28 02:09 KST) — 중앙 성채 공성전 선봉대 고유 클래스 8×3 영웅 승격·2K 화염 포탄 VFX·타이틀 무잘림·`430px`/`768px` 태블릿 상단 광고바 정렬 개선 (Round 20)
- **실플레이 진단 항목 (`390×844` 공성전 실전 · `430×932` 프로맥스 · `768×1024` 태블릿 · `1280×800`)**:
  1. 공성전 아레나 상단 HUD에 `⚔️` 기호가 노출되며 `Central Citadel Sie...`로 말줄임 잘림.
  2. 공성전 아군 AI 3인이 `Kadan AI #1~#3` 봇 이름과 동일한 카단 클론 스프라이트로 렌더링되고, 낙하 포탄이 단색 검정 원(`ctx.arc`)으로 그려짐.
  3. `430×932` 프로맥스 및 `768×1024` 태블릿 뷰포트에서 상단 `#adsense-mobile-top`의 `AD제거` 버튼이 빈 배너 슬롯 왼쪽에 어색하게 떠 있음.
  4. 차원 전환 오버레이에서 `FIELD TOWER SKIRMISH · CRIMSON RAIDER PACK`이 불필요한 `TOWER` 단어로 2줄 분리되며, 인벤토리 허리띠 문구(`클릭`)·골드 공백(`+455 G`) 불일치 잔존.
- **주요 수정 내역**:
  1. `src/quest/arenaEngine.ts`: 공성전 아군 3인을 고유 8×3 영웅(`기사단장 발렌`/`aleksandar`, `마도사 루나`/`npc_sylphid`, `광전사 토르`/`companion_grimli`)으로 교체하고 온라인 동료에도 `companion_celia`·`kaze` 등 다양한 클래스 스프라이트 적용 및 프리로드 보강.
  2. `src/quest/rpgData.ts`: 공성전 타이틀에서 `⚔️` 제거 및 `중앙 성채 공성전` / `Central Citadel Siege`로 간결화해 `390px` HUD 무잘림 표시.
  3. `src/dia/arenaQuarterViewPatch.ts`: 공성전 낙하 포탄을 단색 원에서 2K `vfx_proj_flame` 회전 화염 투사체로 승격.
  4. `src/quest/components/QuestAdSenseShell.tsx`: 상단 배너 내 `AD제거` 버튼을 `absolute right-1.5` 우측 고정으로 재배치해 `430px`/`768px` 대칭 정렬 확보.
  5. `src/quest/components/WhirlwindTransitionOverlay.tsx`, `src/dia/DiaCharacterAndInventory.tsx`: `Field Tower Skirmish` → `Field Skirmish` 정리, 허리띠 `터치 · Q/E` 문구 및 골드 `+455G` 표기 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` (KO/EN)·`430×932`·`768×1024`·`1280×800` 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R21` (2026-12-28 02:20 KST) — 소켓/성배 도감 저항 부호 정규화·모바일 44px 소켓/시너지 터치 타깃·강령술사 스킬트리 한/영 누수 및 잘림 수정·공성 화살 2K VFX 승격 (Round 21)
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN)**:
  1. 모바일 아이템 상세 팝업 내 `룬·보석·주얼 장착` / `헬(#15) 제거` 버튼이 `min-h-[34px]`로 44px 터치 규격 미달.
  2. 안다리엘의 두개골·파괴참 등 음수 저항 옵션이 `화염 저항 +-30%` / `Fire Res +-30%` 이중 부호로 표시됨.
  3. `375px` 소형 모바일에서 `Necromancer Skill Tree` 헤더가 `Necromancer Skill T...`로, `Raise Skeletal Mage` 노드 라벨이 `Raise Skeletal...`로 잘리며, 영문 스킬 상세·테스트 카탈로그·레이드 드랍 토스트에 한글(`(해골 되살리기)`, `★신화★`)이 누수됨.
  4. 공성전 비행 화살(`siegeArrows`)이 단색 2px 갈색 선분으로 렌더링됨.
- **주요 수정 내역**:
  1. `src/dia/DiaCharacterAndInventory.tsx`, `src/quest/components/QuestModals.tsx`: 음수 저항 부호 정규화(`Fire Res -30%`) 및 모바일 소켓 장착/제거 버튼 `min-h-[44px] px-3` 승격.
  2. `src/dia/DiaRpgOverlay.tsx`, `src/dia/DiaSkillTreePanel.tsx`, `src/quest/engine.ts`: 스킬트리 헤더 무잘림 타이포(`text-[13px] leading-tight sm:text-base`), `1 PT` / `39 PTS` 단복수 일치, 스킬 라벨 폭 `max-w-[104px]` 확장으로 `Raise Skeletal Mage` 무잘림 표시, 선행/연계/시너지 점프 필 `min-h-[44px]` 보강, 영문 모드 한글 누수 3종(스킬 인스펙터 괄호 한글·테스트 카탈로그 보조명·월드 레이드 신화/전설 드랍 토스트) 완전 제거.
  3. `src/dia/arenaQuarterViewPatch.ts`: 공성전 비행 화살을 2K `vfx_proj_arrow.webp` (+ 화염 화살 시 가산 `vfx_proj_flame.webp` 촉광)로 승격.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`1280×800`(EN) 전 화면 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R22` (2026-12-28 02:30 KST) — 월드맵 전투 텍스트 침범 차단·오델로 375px 64칸 44px 규격 달성·실시간 채팅/OST/은행/우편함/빌드/파밍 제단 상용 UX 완성 (Round 22)
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN 14개 모달 전수 감사)**:
  1. 월드 레이드 활성 상태에서 전체 월드맵을 열면 AI 전투 플로팅 텍스트(`BLIZZARD` 등)가 `Mist Lake`/`Flame Court` 위로 겹쳐 그려짐.
  2. 캐릭터 AI 오델로 8×8 보드 64칸이 `375×812` 소형 모바일에서 `39×39px`로 44px 터치 규격 미달 (`smallCount=64`).
  3. 실시간 채팅에 `🔥`/`🏰`/`⚡` 이모지 및 `[WORLD RAID] [WORLD RAID!]` 이중 접두사가 노출되고, `375px` 입력창 안내문이 잘리며 `ESC` 키로 닫히지 않음.
  4. OST 앨범에 내부 제작 태그(`FLOW MUSIC (Inst.)`, `(Local preview)`) 및 단독 줄바꿈 `·` 점이 노출됨.
  5. 엘윈 은행 직접 입력 행의 `Withdraw` 버튼이 모바일에서 홀로 줄바꿈되며, 우편함 `Browser Push Token Opt-In` 개발자 용어·`Claim All` 행 여백 불균형·파밍 제단 `NoDrop 0%`·빌드 선택기 활성 카드 CTA·인벤토리 피드백 닫기 링크(`<44px`)·골드 표기 공백(`50,150 G` vs `50,150G`) 불일치 발견.
- **주요 수정 내역**:
  1. `src/quest/engine.ts`: `this.floatingTexts` 렌더에 `!this.worldMapOverview` 가드 추가, 2D 레이드 보스 폴백 명판 `👑` → `★`, 실시간 채팅 이벤트 알림 이모지(`🔥`/`🏰`/`⚡`) 및 중복 `[WORLD RAID!]`/`[SIEGE BEGUN!]` 접두사 제거.
  2. `src/quest/components/CharacterOthelloModal.tsx`: 모바일 외곽·보드 여백 최적화(`p-0 sm:p-4`, `px-1 py-2.5 sm:p-4`, `gap-px p-[2px]`)로 `375×812` 8×8 64칸 전수 `>= 44×44px` (`smallCount=0`, `ovfX=false`) 달성.
  3. `src/quest/components/LiveChatPanel.tsx`: 전역 `Escape` 닫기 리스너 추가 및 `375px` 무잘림 입력 안내문(`Message all adventurers...` / `모험가에게 메시지 입력...`) 적용.
  4. `src/quest/components/OstAlbumModal.tsx`: 상용 라벨(`ORIGINAL BGM` / `VOCAL CAROL` / `INSTRUMENTAL MR`), `(Local preview)` 제거, 단독 `·` 점 제거 후 2단 메타 정렬.
  5. `src/quest/components/ElwinFacilityModals.tsx`, `ElwinMailboxModal.tsx`, `FarmAltarModal.tsx`, `src/dia/DiaRpgOverlay.tsx`, `DiaCharacterAndInventory.tsx`: 은행 모바일 2열 대칭 `[예치/출금]`, 우편함 `Browser Push Alerts` 및 1행 균형 `Claim All`, 파밍 제단 `100% Boss Drop`, 빌드 선택기 활성 빌드 녹색 확인 문구, 인벤토리 피드백 닫기 버튼 `min-h-[44px]` 및 골드 표기(`50,150G`) 전수 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`1280×800`(EN) 전 화면 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R23` (2026-12-28 02:46 KST) — Google Flow Nano Banana 3 2K 선술집 디오라마 3종 + 2K 회화 초승달 참격 VFX 3종 제작·액트 보스전 드랍 라벨 비중첩 정리·모바일 HUD 파티 배지 (Round 23)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 6종 (누적 54종)**:
  - **Sheet #15 (`RPG_furniture_prop_asset_sheet_adc40a81.jpg`)** → `prop_tavern_bar.webp`(참나무 주점 바 카운터·맥주잔·랜턴), `prop_tavern_table.webp`(통닭·빵·촛불·스툴 연회 테이블), `prop_tavern_kegs.webp`(철테 맥주 오크통·보급 상자).
  - **Sheet #16 (`Fantasy_action_RPG_slash_VFX_1b842ffa.jpg`)** → `vfx_slash_gold.webp`(황금 성광 참격), `vfx_slash_emerald.webp`(에메랄드 질풍 참격), `vfx_slash_crimson.webp`(진홍 심연화염 참격).
- **실플레이 진단 항목 (`390×844` KO/EN · `1280×800` EN)**:
  1. 엘윈 선술집(홈) 내부에 주점 가구가 전무하며, `카단` 스폰이 `Exit Tavern` 명판을 가리고 `그림리`가 `여관주 발리안` 하반신과 겹쳐 노출됨.
  2. 아레나 근접·동료·보스 참격이 단색 벡터 `ctx.arc` 호로 그려지고, Act 3/4 보스전 시 15개 이상의 D2 드랍 라벨(`Stamina Potion`, `Socketed Flail (1os) [1]` 등)이 보스 얼굴 위를 통째로 덮음.
  3. 모바일 상단 HUD 2행에서 `Grimli·Ce... +1`로 동료명이 잘리고, `ACT 1 BEGINS` 배너가 전체창 채팅 위로 겹치며, 대화 자동 선택 타이머가 `in 1s` / `0.0s`로 불일치하고 2D 클래식 모드 눈송이가 과도하게 큼.
- **주요 수정 내역**:
  1. `src/dia/diaUiVfxAssets.ts`, `public/sw.js` (`v43`): 신규 2K 에셋 6종 등록 및 캐시 버전 갱신.
  2. `src/quest/elwinHubData.ts`, `src/dia/quarterViewPatch.ts`: 선술집 카단 스폰 `(10,11)`·그림리 `(12,6)` 재배치로 5인 NPC·카단·`Exit Tavern` 전원 비중첩 확보 및 2K 주점 바 카운터(발리안 정면·랜턴 광원)·연회 테이블 2조(촛불 광원)·오크통 디오라마 배치(`390px` 모바일 전 요소 100% 프레임 내 수납).
  3. `src/dia/arenaQuarterViewPatch.ts`: 단색 `ctx.arc` 참격을 속성 색상에 맞춘 2K `vfx_slash_{gold,emerald,crimson}` 가산 텍스처로 전면 승격, 바닥 드랍 라벨에 `[1]` 제거·등급 우선순위 정렬·모바일 보스전 저등급 포션/일반 라벨 억제·Y축 충돌 회피 및 보스 본체 회피 배치 구현.
  4. `src/quest/components/QuestTopLeftHudCard.tsx`, `QuestApp.tsx`, `QuestModals.tsx`, `engine.ts`: 모바일 상단 HUD `Party 3`/`동료 3` 무잘림 표시 및 `터치` 카피 통일, `ActFloralTitleBanner` `!chatOpen` 가드 추가, 자동 선택 `0s`/`0.0s` 일치, 2D 클래식 눈송이 반투명 정교화.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844`(KO/EN)·`1280×800`(EN) 선술집·Act 2/3/4 실전 보스전 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R24` (2026-12-28 03:09 KST) — P0 모바일 스킬 상세 팝업 세로 붕괴 복구·소켓 룬 44px/ESC 닫기·Google Flow Nano Banana 3 2K 오픈월드 프롭 3종(오벨리스크·선인장·봉인문 파일런)·아레나 2K 빔 VFX·배너 충돌 차단 (Round 24)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 3종 (누적 57종)**:
  - **Sheet #17 (`Fantasy_RPG_environment_prop_assets_88cb4d6f.jpg`, `#FF00FF` 마젠타 크로마키)** → `prop_world_obelisk.webp`(고대 시안 룬 석조 오벨리스크), `prop_desert_cactus.webp`(황금 꽃봉오리 사막 선인장), `prop_sealed_gate_pillar.webp`(흑요석·황금 수정 봉인문 파일런).
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN)**:
  1. **[P0 치명 결함]** `375px` 모바일에서 스킬 노드를 탭해 `스킬 상세 정보(dia-skill-detail-popup)`를 열면 가로 `flex-wrap` 레이아웃에서 우측 액션 컬럼이 좌측 설명 컬럼을 `18px` 폭으로 압착해 텍스트가 1글자씩 세로로 무너지고 `Assign Slot:`이 `Physical` 배지와 겹침.
  2. 모바일 스킬 상세 팝업·아이템 상세 팝업이 `Escape` 키로 닫히지 않으며, 소켓 드로어 보유 룬 버튼(`ownedRunes`)이 `min-h-[44px]` 누락(`~26px`), 드루이드 스킬트리 상단 요약에서 `Summoning:`과 `0`이 줄바꿈 분리됨.
  3. `ACT 1 BEGINS` 액트 개막 배너 하단이 월드 레이드 하단 배너(`Ancient One-Eyed Giant / JOIN RAID`)와 겹쳐 판독 불가.
  4. 오픈월드 검은 성전(`tid 101/121`)과 붉은 사막(`tid 332..353`)에 16×16 저해상도 회색 기둥·선인장 레거시 클러스터가 흐릿하게 확대 노출되며, 아레나 `beam` 효과가 8각 단색 폴리곤으로 렌더링됨.
- **주요 수정 내역**:
  1. `src/dia/DiaSkillTreePanel.tsx`: 스킬 인스펙터 `flex-col lg:flex-row` 전환 및 모바일 하단 액션 섹션 분리로 `375px` 세로 붕괴·겹침 완전 해소, `mobileSkillPopupOpen` 전역 `Escape` 닫기 추가, 상단 트리 요약 `whitespace-nowrap` 적용.
  2. `src/dia/DiaCharacterAndInventory.tsx`: 소켓 드로어 `ownedRunes` 버튼 `min-h-[44px] px-3` 승격 및 `mobileItemPopupOpen` 전역 `Escape` 닫기 추가.
  3. `src/quest/QuestApp.tsx`: 월드 레이드 하단 배너에 `!actFloralBanner` 가드 추가(액트 개막 배너 충돌 원천 차단).
  4. `src/dia/arenaQuarterViewPatch.ts`: `ef.kind === 'beam'` 단색 8각 폴리곤을 2K `vfx_fire_beam` / `vfx_lightning_beam` 텍스처로 전면 승격.
  5. `src/dia/diaUiVfxAssets.ts`, `src/dia/quarterViewPatch.ts`, `public/sw.js` (`v44`): 신규 2K 프롭 3종 등록, 오픈월드 `obeliskHits`(`tid 101/121`)→2K `prop_world_obelisk`·`cactusHits`(`tid 332..353`)→2K `prop_desert_cactus`·봉인문(`2c. Sealed Gates`)→2K `prop_sealed_gate_pillar` + 황금 수정 오라 전면 교체.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN, 스킬 상세·소켓·드루이드·사막 선인장·검은 성전 오벨리스크 실플레이)·`1280×800`(EN) 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `stillOpen=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R25` (2026-12-28 03:20 KST) — Google Flow Nano Banana 3 2K 아키텍처 프롭 3종(지하묘지 아치·대리석 신전 기둥·엘윈 광장 별빛 분수대) 제작·오픈월드 레거시 16×16 100% HD 교체 완료·말풍선 단어 단위 줄바꿈·모달 마감 + 밸런스 12/12 통과 (Round 25)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 3종 (누적 60종 달성!)**:
  - **Sheet #18 (`Fantasy_RPG_architecture_prop_sheet_936fe213.jpg`)** → `prop_crypt_archway.webp`(횃불이 비치는 목조·석조 지하묘지 아치 입구), `prop_marble_column.webp`(황금 장식 대리석 신전 기둥), `prop_elwin_fountain.webp`(엘윈 베이스 마을 중앙 광장 2단 별빛 분수대).
- **실플레이 진단 항목 (`390×844` KO/EN · `1280×800` EN)**:
  1. 검은 성전(`tid 1857..1919`, `r=92..95, c=16..18`)·신전 기둥(`r=80..83, c=0..3`)·해변 야자수(`r=92..95, c=0..3`)·마을 오두막(`r=80..81, c=12..18`) 등 잔여 레거시 16×16 스탠딩 클러스터가 저해상도로 노출됨.
  2. 3D 아이소메트릭 말풍선이 글자 단위로 잘려 `Halt, challen / ger!`처럼 영문 단어 중간이 끊김.
  3. 엘윈 베이스 마을 중앙 석조 광장에 시선을 잡아끄는 상징 조형물이 부재하며, `ActSummaryWebtoonModal` 진행 바가 `aria-hidden="true"` 내부에 `6px` `<button>`을 포함하고 `OnlinePlayersModal`에 `font-mono`가 누락됨.
- **주요 수정 내역**:
  1. `src/dia/diaUiVfxAssets.ts`, `public/sw.js` (`v45`): 신규 2K 에셋 3종 등록 및 캐시 버전 갱신.
  2. `src/dia/quarterViewPatch.ts`: 잔여 레거시 클러스터 4종(`cryptArchHits`→`prop_crypt_archway`, `marbleColHits`→`prop_marble_column`, 해변 야자수→`prop_desert_palm`, 잔여 오두막→HD 코티지) 100% HD 교체 완료, 심리스 오픈월드 엘윈 베이스 마을 광장(`hubSpawn - 4.0, -1.8`) 및 허브 내부에 2K 별빛 분수대 + 푸른 수면 광채 배치, 3D 말풍선 단어 경계(`split(/(\s+)/)`) 줄바꿈 전면 개선.
  3. `src/quest/components/ActSummaryTransitionModal.tsx`, `OnlinePlayersModal.tsx`, `QuestApp.tsx`: 웹툰 요약 10슬라이드 진행 바를 비대화형 `<div>`로 전환(접근성·44px 위반 동시 해소), 온라인 모험가 모달 `font-mono` 통일 및 스탯 `flex-wrap`, `Tap`/`터치` 카피 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, `node scripts/run_dia_balance_test.mjs --mode=smoke` **12/12 VICTORY**(밸런스 무결성 확인), Playwright `390×844`(KO/EN)·`1280×800`(EN) 엘윈 광장 분수대·검은 성전 지하묘지/오벨리스크/말풍선·온라인 모험가 모달 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R26` (2026-12-28 03:37 KST) — Google Flow Nano Banana 3 2K 엘윈 대도서관 파노라마 배경 제작·대도서관 서재 모바일 무잘림·슬라임 그랑프리 `MY PICK` 겹침 해소·라스트워/월드레이드 아군 명판 마감 (Round 26)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 1종 (누적 61종)**:
  - **Sheet #19 (`Grand_Library_fantasy_background…_b28202cd.jpg`)** → `public/dia-assets/ui-vfx/bg_elwin_grand_library.webp` (`1920×1080` 최적화 WebP `377 KB` — 달빛 고딕 스테인드글라스·황금 샹들리에·2층 원목 서재·붉은 양탄자 파노라마).
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN 신규 유저 퍼널·독립 아케이드/도서관·오픈월드 랜드마크 6종 전수 감사)**:
  1. 엘윈 대도서관(`/quest-library.html`) 로비·서재 배경이 평면 단색 갈색 사각형(Three.js 폴백 박스)으로 비어 보이며, `375px` 서재 페이지 바(`Prev 10` / `Volumes 1–10 / 40` / `Next 10`)가 2줄로 깨지고 전 40권 제목이 말줄임 잘림.
  2. 슬라임 그랑프리(`/quest-slime-race.html`) 1레인 시작선에서 `▼ MY PICK` 텍스트가 `0m` 거리 표시 및 1번 질풍 슬라임 얼굴과 겹침.
  3. 라스트 워(`/quest-lastwar.html`) 모바일 대기 화면에 데스크톱 전용 `(or A/D)` 안내가 노출되고, 월드 레이드 AI 아군(`Saintess Sera`·`Archmage Luna`) 명판이 서로 겹침.
- **주요 수정 내역**:
  1. `src/dia/diaUiVfxAssets.ts`, `public/sw.js` (`v46`): `bg_elwin_grand_library` 등록 및 캐시 버전 갱신.
  2. `src/quest/standalone/QuestLibraryPage.tsx`: 비-VR 로비·서재 화면에 2K 대도서관 파노라마 배경 + 웜 다크 비네팅 적용, 모바일 1줄 페이지네이션(`Prev` / `1–10 / 40` / `Next`), 전 40권 카드 `line-clamp-2 leading-snug` 전환으로 제목 무잘림 표시.
  3. `src/quest/standalone/QuestSlimeRacePage.tsx`: `MY PICK`을 황금 테두리 다크 캡슐 배지로 승격하고 선택 슬라임 우측(`sx + spriteSize * 0.52 + tw * 0.5 + 4`)에 배치해 `0m` 및 슬라임 얼굴 100% 비가림 확보.
  4. `src/quest/standalone/QuestLastWarPage.tsx`, `src/dia/quarterViewPatch.ts`: 모바일에서 `(or A/D)`/`(또는 A/D)` 숨김 처리, 월드 레이드 AI 아군(`isRaidAi`)에 `placedAiLabels` 명판 겹침 억제 적용.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`1280×800`(EN) 대도서관·슬라임 그랑프리·라스트워·신규 유저 튜토리얼 퍼널 전수 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R27` (2026-12-28 03:50 KST) — Google Flow Nano Banana 3 2K 라스트워 석교·엘윈 왕실 오페라 극장 파노라마 2종·모바일 극장 16:9 적응형 FOV·대도서관 모바일 단면 뷰어·액트 배너/클리어 모달 P0 겹침 해소·오픈월드 명판 Y축 충돌 분산 (Round 27)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 2종 (누적 63종)**:
  - **Sheet #20 (`Stone_fortress_bridge_at_twilight_81bc6aee.jpg`)** → `public/dia-assets/ui-vfx/bg_lastwar_bridge.webp` (`1920×1080` 최적화 WebP `233 KB` — 황혼 엘윈 성채 석교 방어전 파노라마).
  - **Sheet #21 (`Grand_Royal_Elwin_Opera_Hall_c36a2bb4.jpg`)** → `public/dia-assets/ui-vfx/bg_elwin_cinema.webp` (`1920×1080` 최적화 WebP `347 KB` — 별빛 천장·진홍 벨벳 커튼·황금 프로시니엄 아치 왕실 극장 파노라마).
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN 실측 스크린샷 진단)**:
  1. **P0 중첩**: `ACT 1 BEGINS` 꽃장식 액트 배너가 `EP 1 · Quest Completed!` 스테이지 클리어 모달 위에 겹쳐 출력돼 두 제목·타이머가 충돌함.
  2. **P0 모바일 극장 크롭**: `/quest-cinema.html` 착석(`Seat B3`) 시 고정 수직 FOV(`56°`)로 인해 `375px` 세로 화면에서 16:9 유튜브 스크린이 좌우로 약 150px씩 잘리고 하단 조작부가 좌측에 쏠림.
  3. **P1 모바일 대도서관 뷰어**: `375px` 모바일에서 양면 2단 책 펼침이 강제돼 웹소설 하단 텍스트 줄이 반 잘리고 웹툰 말풍선이 극소화되며 `Click to zoom` PC 문구가 노출됨.
  4. **P1 오픈월드 명판 충돌 & 루팅 텍스트 가독성**: 엘윈 마을 입구 밀집 구간(`EP0 Scarecrow Guide` · `Vanguard Commander Artus` · `Red Glass Halberdier`)에서 명판 3개가 겹치고, 모래 해변 위 저품질(`#9ca3af`) 획득 텍스트(`Cracked Short Sword`) 대비가 약함.
  5. **P1 타이머 불일치·이모지·터치 타깃**: 대화/클리어 모달 AUTO 타이머가 좌측 `1s`/`2s` vs 우측 `0.3s`/`1.2s`로 불일치하고, `DiaRpgOverlay` 스탯 자동분배 배너에 `⏱` 이모지 및 `min-h-[40px]` 버튼이 잔존하며, 모바일 공성전 배너의 `Enter` 단어가 2줄로 고립 줄바꿈됨.
- **주요 수정 내역**:
  1. `src/quest/standalone/QuestCinemaPage.tsx`: 세로 비율(`aspect < 1.15`)에 맞춰 카메라 수직 FOV를 동적 보정해 모바일에서도 16:9 스크린·금빛 액자·양쪽 벨벳 커튼이 100% 무잘림 노출되도록 개선, 프로젝터 빔·먼지 입자 완화, 모바일 하단 컨트롤 중앙 정렬, 좌석 선택 로비에 2K `bg_elwin_cinema.webp` 적용.
  2. `src/quest/standalone/QuestLibraryPage.tsx`: `< 640px` 모바일에서 풀폭 **단면 양장본 리더 모드**(`Prev Page` / `Next Page`, `Tap to zoom · Swipe to turn`)를 기본 제공해 웹소설 가독성 및 웹툰 2배 확대 실현(데스크톱/태블릿은 기존 2면 펼침 유지).
  3. `src/quest/standalone/QuestLastWarPage.tsx`: 대기 브리핑 화면 단색 배경을 2K `bg_lastwar_bridge.webp` 엘윈 석교 파노라마로 승격.
  4. `src/quest/QuestApp.tsx`: `ActFloralTitleBanner` 조건에 `!hud?.stageClearBanner && !hud?.bossCutin` 추가(P0 겹침 근절), 모바일 공성전 배너 1줄 컴팩트 표기(`SIEGE P{n}/3 ({t}) · Enter`).
  5. `src/quest/components/QuestModals.tsx`, `src/dia/DiaRpgOverlay.tsx`: 선택/대화/클리어 모달 AUTO 카운트다운을 단일 정밀 소수점 타이머로 통일, `dia-stat-auto-banner` `⏱` 이모지 제거 및 `min-h-[44px]` 승격.
  6. `src/dia/quarterViewPatch.ts`, `public/sw.js` (`v47`): `drawNameplateAndHp` 프레임별 바운딩박스 Y축 자동 충돌 분산 도입, `floatingTexts` 월드맵 가드·`lineJoin='round'` 4px 외곽선·저품질 회색 텍스트 명도 상향(`#f3f4f6`), SW 캐시 `v47` 갱신.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`1280×800`(EN) 극장 로비/착석·도서관 소설/웹툰·라스트워·마을 명판/대화·스테이지 클리어 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R28` (2026-12-28 04:06 KST) — Google Flow Nano Banana 3 2K 엘윈마을 일출 타이틀 키아트·엔딩 크레딧/환생 모달 상용 레이아웃·모닥불 클래스 선택 모바일 단일 스크롤·보트 낚시 이모지/배너 겹침 제거·도서관 문장 분할·극장 원형 보케 별빛 (Round 28)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 1종 (누적 64종)**:
  - **Sheet #22 (`Fantasy_village_landscape_panorama_2dbef1ba.jpg`)** → `public/dia-assets/ui-vfx/bg_elwin_title_keyart.webp` (`1920×1080` 최적화 WebP `345 KB` — 엘윈마을 황금 일출·돔 대도서관·별빛 분수 광장·물레방아·목조 다리 키아트 파노라마).
- **실플레이 진단 항목 (`360×740`·`375×812`·`844×390`·`768×1024`·`1280×800` 극단 뷰포트 및 미검증 모달 전수 감사)**:
  1. 타이틀 화면(`QuestStartScreen.tsx`) 엘윈마을 일러스트 영역이 단색 CSS 사각형 언덕 3개 + 정사각형 해(`#fff1b7`)로 구성돼 첫인상이 아마추어스러움.
  2. 제40화 엔딩 크레딧(`QuestEndingCreditsOverlay.tsx`) 텍스트가 왕의 황금 갑옷 아트워크 위 65%를 가리며 대비가 낮고, 환생 모달 4개 스탯 행이 모바일에서 좌/우 정렬이 뒤섞여 `HP)`가 우측에 홀로 뜸.
  3. 보트 항해 시 `Go Fishing` 버튼이 `ACT 1 BEGINS` 꽃장식 배너 밑에서 겹쳐 클릭을 방해하고, 낚시 결과 토스트/카드에 `🎣` 이모지가 남아 있음.
  4. 엘윈 대도서관 1페이지(`CHAPTER 01` 헤더 포함)에서 긴 첫 문단 때문에 모바일·데스크톱 모두 하단 마지막 줄이 3px 잘려 보임.
  5. 모닥불 클래스 선택(`DiaRpgOverlay.tsx`) 모바일에서 빌드 리스트의 중첩 `max-h-[40dvh]` 스크롤 때문에 이중 스크롤 발생, 극장 천장 별빛이 정사각형 점으로 렌더링, 태블릿(`768×1024`)에서 밀집 명판이 3px 스침.
- **주요 수정 내역**:
  1. `src/quest/components/QuestStartScreen.tsx`: 단색 CSS 언덕·사각 해 제거 → 2K `bg_elwin_title_keyart.webp` 엘윈마을 일출 키아트 파노라마 전면 적용.
  2. `src/quest/components/QuestEndingCreditsOverlay.tsx`: 16:9 컷신 하단에 전용 다크 시네마 레터박스 자막 영역 분리(아트워크 100% 비가림)·`rounded-sm` 통일, 환생 모달 4개 스탯 행 모바일 수직 스택 + 헤어라인 구분선(`divide-y`) 적용 및 제목 `Episode 40 · Reincarnation` 정리.
  3. `src/quest/QuestApp.tsx`, `src/quest/engine.ts`: `quest-boat-fish-btn`에 `!actFloralBanner` 가드 추가, `castBoatFishing` 내 모든 `🎣` 이모지 제거.
  4. `src/quest/standalone/QuestLibraryPage.tsx`: `paginateText`에 1페이지 전용 예산(`310`자) 및 문장 경계 분할 로직 추가해 모바일·데스크톱 전 페이지 하단 잘림 0건 달성.
  5. `src/quest/standalone/QuestCinemaPage.tsx`, `src/dia/quarterViewPatch.ts`, `src/dia/DiaRpgOverlay.tsx`, `public/sw.js` (`v48`): 천장 별빛 `softDotTex` 원형 보케 적용, 오픈월드 명판 충돌 분산 5단계·가로 여백 6px 확대, 모닥불 빌드 리스트 모바일 단일 스크롤(`sm:max-h-[40dvh] sm:overflow-y-auto`) 및 하단 덱 슬림화.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`768×1024`(EN)·`1280×800`(EN) 엔딩 크레딧/환생·모닥불 클래스 선택·대도서관 1페이지·극장 별빛·태블릿 명판 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R29` (2026-12-28 04:18 KST) — Google Flow Nano Banana 3 2K 왕실 아케이드 라운지·슬라임 히포드롬 스타디움 파노라마 2종(5대 독립 시설 100% 2K 파노라마 완성)·전직 제단 8직업 초상화 프리로드·연대기/음악연주장 헤더 정리·런타임 이모지 전면 제거 (Round 29)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 2종 (누적 66종)**:
  - **Sheet #23 (`Fantasy_RPG_interior_panorama_ar…_0ae5453e.jpg`)** → `public/dia-assets/ui-vfx/bg_elwin_arcade_tavern.webp` (`1920×1080` 최적화 WebP `429 KB` — 금박 참나무 아치·진홍 왕실 배너·크리스탈 샹들리에·보물상자 왕실 아케이드 라운지).
  - **Sheet #24 (`Fantasy_stadium_panorama_backgro…_b53c8fde.jpg`)** → `public/dia-assets/ui-vfx/bg_slime_stadium.webp` (`1920×1080` 최적화 WebP `387 KB` — 맑은 엘윈 왕실 슬라임 그랑프리 원형 경기장·관람석·만국기·원경 성채 파노라마).
- **실플레이 진단 항목 (`375×812` KO/EN · `1280×800` EN 실측 스크린샷 진단)**:
  1. 엘윈 로열 5릴 슬롯(`/quest-slot.html`)·슬라임 그랑프리(`/quest-slime-race.html`) 배경이 평면 단색 빈 여백으로 남아 있어 타 독립 시설(대도서관·극장·라스트워) 대비 몰입감이 떨어짐; 슬라임 카드 `<Zap>` 아이콘과 스킬명이 붙어 출력됨.
  2. 전직 제단(Class Altar) 모달 첫 진입 시 브라우저 6커넥션 제한으로 7·8번 직업(`Druid`·`Warlock`) 초상화가 빈 사각형으로 깜빡임.
  3. 성배 연대기(`Holy Grail Chronicle · / Diablo II`)·엘윈 음악연주장(`Elwin Concert Hall · Bard / Rick`) 제목에 고립 줄바꿈 발생.
  4. `engine.ts`·`diaRpgState.ts`·`QuestLastWarPage.tsx` 런타임 토스트·PK 결투·월드 레이드·공성전 성채·도서관 서가·AI 채팅에 잔존 이모지(`⚔️`, `🏆`, `🛡️`, `✨`, `💨`, `⚡`, `💀`, `🏰`, `⏳`, `📖`, `🎨`, `💪`) 및 `(Click to Enter)` PC 문구가 남아 있음.
- **주요 수정 내역**:
  1. `src/quest/standalone/QuestSlotPage.tsx`: 2K `bg_elwin_arcade_tavern.webp` 왕실 아케이드 파노라마 배경 + 다크 비네팅 적용 및 캐비닛/하단 덱 `z-10` 승격.
  2. `src/quest/standalone/QuestSlimeRacePage.tsx`: 2K `bg_slime_stadium.webp` 왕실 히포드롬 경기장 파노라마 적용, 미선택 서킷 탭·슬라임 카드에 `bg-[#faf7f0]/95` 고대비 크림 페이퍼 채움 및 `<Zap>` 스킬명 간격(`gap-1`) 정리.
  3. `src/dia/DiaRpgOverlay.tsx`: 마운트 시 8개 직업 마스터 초상화(`*_master.webp`) 일괄 프리로드 추가 → 전직 제단 진입 즉시 8직업 초상화 100% 무지연 노출.
  4. `src/quest/components/QuestModals.tsx`, `src/quest/QuestApp.tsx`: 연대기 헤더 `Diablo II · Holy Grail` 1줄화, 음악연주장 헤더 `Elwin Concert Hall` + `Bard Rick` 부제 분리.
  5. `src/quest/engine.ts`, `src/dia/diaRpgState.ts`, `src/quest/standalone/QuestLastWarPage.tsx`, `public/sw.js` (`v49`): 런타임 잔존 이모지 전수 제거, 공성전 성채 안내 `(Tap to Enter)`/`(터치 입장)` 모바일 통일, SW 캐시 `v49` 갱신.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN)·`1280×800`(EN) 로열 슬롯·슬라임 그랑프리·전직 제단 8직업·성배 연대기·음악연주장 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R30` (2026-12-28 04:34 KST) — Google Flow Nano Banana 3 2K 심리스 궁정 석판 바닥 타일(`red_palace`/`floor_palace`) 교체·보급 상자 2줄 아이템명·아레나 레벨업 빌드 선택기 EN 한글 누출 수정·전투 `BLOCKED!` 부유 텍스트 겹침 해소 (Round 30)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 1종 (누적 67종)**:
  - **Sheet #25 (`Fantasy_RPG_castle_floor_texture_64523c68.jpg`)** → `public/quest-assets/arena/floor_palace.webp` 및 `public/quest-assets/arena/ep_tiles/ep_tile_red_palace.webp` (`768×768` 최적화 WebP `88 KB`, 무미러 심리스 `H=3.1 / V=4.5`, 차분한 다크 슬레이트·앤티크 브론즈 필리그리 왕궁 석판).
- **실플레이 진단 항목 (`390×844` KO/EN · `1280×800` EN 실측 스크린샷 및 밸런스 스모크 테스트 진단)**:
  1. `EP 10` 왕궁 아레나(`ep_tile_red_palace.webp` / `floor_palace.webp`) 바닥이 고대비 적·백·금 체크보드 패턴으로 시선을 강하게 분산시켜 영웅·보스·스킬 VFX 실루엣 가독성을 해침.
  2. 브론즈/실버/골드 보급 상자 개봉 결과 카드(`QuestChestOpeningStage.tsx`)가 `truncate` 1줄 잘림으로 `Mechanic's Antlers...`, `Socketed Breast Pl...` 등 장비명이 잘리고 `(3 Items)` 제목이 어색하게 줄바꿈됨.
  3. 아레나 레벨업 빌드 선택 모달(`QuestArenaOverlay.tsx:1483`)의 영문(`?lang=en`) 모드에서 `{isKo ? preset.nameEn : preset.nameKo}` 역조건으로 인해 한글 빌드명이 그대로 노출(`koLeak`)되고 `Click for AI Auto-Skill` PC 문구가 남아 있음.
  4. 전투 중 `BLOCKED!` / `방패 막기!` 플로팅 텍스트가 피격 데미지 숫자와 같은 높이에 떠서 `B102!KED!`처럼 겹쳐 보임.
- **주요 수정 내역**:
  1. `public/quest-assets/arena/floor_palace.webp`, `public/quest-assets/arena/ep_tiles/ep_tile_red_palace.webp`, `public/sw.js` (`v50`): 차분한 2K 심리스 다크 슬레이트·브론즈 필리그리 왕궁 석판으로 교체해 영웅·스킬·보스 가시성 극대화.
  2. `src/quest/components/QuestChestOpeningStage.tsx`: 보상 카드 아이템명을 `line-clamp-2 min-h-[2.4em] leading-snug` 2줄 균등 높이로 전환해 영문/한글 긴 장비명 전문 표시 및 카드 스탯 구분선 정렬, `(3 Items)` 줄바꿈 및 부제 정비.
  3. `src/quest/components/QuestArenaOverlay.tsx`: 영문 모드 빌드 선택기 `preset.nameKo` 한글 누출 제거(`{isKo && <div>{preset.nameEn}</div>}`), `Tap for AI Auto-Skill` / `터치 시 AI 자동스킬` 모바일 문구 통일.
  4. `src/dia/diaArenaSkillsBridge.ts`, `src/dia/diaEngineBridge.ts`: `BLOCKED!` / `방패 막기!` 플로팅 텍스트 스폰 Y좌표를 14~20px 상향(`playerY - 54` / `player.y - 28`)해 데미지 숫자와 완전 분리.
- **검증**: `node scripts/run_dia_balance_test.mjs --mode=smoke` **12/12 VICTORY** (밸런스 회귀 0건), `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844`(KO/EN)·`1280×800`(EN) EP 10 왕궁 전투·보급 상자 개봉 전수 시각 검증 통과 (`ovfX=false`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R31` (2026-12-28 04:46 KST) — Google Flow Nano Banana 3 2K 무미러 심리스 아레나 바닥 3종(설원 석판·사막 사암 유적·고대 늪지 유적, 최소 오차 경계 퀼팅)·오픈월드 명판 후순위 패스(보스 겹침 근절)·산타 이벤트/튜토리얼 모달 중첩 가드·`EP 0` 잔존 문구 정리 (Round 31)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 3종 (누적 70종)**:
  - **Sheet #26 (`Winter_cobblestone_ground_texture_632a9de6.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_snow_bridge.webp` · `public/quest-assets/arena/floor_snow.webp` (`768×768` 최소 오차 경계 퀼팅 WebP `106 KB`, `lum=102.5` — 첫 진입 EP 1 설원 아레나의 미러 목재 판자 패턴을 차분한 청회색 서리 석판으로 전면 교체).
  - **Sheet #27 (`Fantasy_RPG_desert_ruin_texture_4d268494.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_sand_river.webp` · `public/quest-assets/arena/floor_desert.webp` (`768×768` 퀼팅 + 전투 시인성 톤 보정 WebP `66 KB`, `lum=128.3` — 대각선 X-미러 다리 판자를 따뜻한 고대 사막 사암 유적으로 전면 교체).
  - **Sheet #28 (`Swamp_ruin_ground_texture_7e80e086.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_venom_marsh.webp` · `public/quest-assets/arena/floor_swamp.webp` (`768×768` 퀼팅 WebP `90 KB`, `lum=55.3` — 4방향 미러 수로 패턴을 이끼 낀 고대 늪지 석판과 은은한 청록 웅덩이로 전면 교체).
- **실플레이 진단 항목 (`390×844` KO/EN 실측 스크린샷 및 전 16종 `ep_tiles` 2×2 접촉 시트 전수 감사)**:
  1. 기존 15종 `ep_tiles` 및 기본 `floor_*`가 미러-플립(만화경) 방식으로 제작되어 첫 진입 EP 1(`snow_bridge`), 사막(`sand_river`), 늪지(`venom_marsh`) 아레나에서 목재 판자·수로가 깨진 대칭 도형으로 반복 노출됨.
  2. 오픈월드에서 키가 큰 보스(`Vanguard Commander Artus`)가 카단 남쪽에 서면 보스 투구가 `[Kadan]` 명판 위를 덮어버림(`quarterViewPatch.ts`에서 Y-정렬 루프 도중 명판을 즉시 그리기 때문).
  3. 아레나 전투(`EP 31`) 및 레벨업 모달 도중에 `SantaGoblinEventModal`이 최상단으로 덮여 올라오고, `ScarecrowTutorialOverlay`도 월드맵·승리 요약·시설 모달 위로 중첩 노출됨.
  4. 시작 스테이지가 EP 1로 통합되었음에도 필드 NPC 명판(`EP0 Scarecrow Guide`)과 튜토리얼 본문(`Episode 0 Training`, `during EP 0`)에 구버전 `EP 0` 문구가 남아 있음.
- **주요 수정 내역**:
  1. `public/quest-assets/arena/{ep_tiles/ep_tile_snow_bridge,floor_snow,ep_tiles/ep_tile_sand_river,floor_desert,ep_tiles/ep_tile_venom_marsh,floor_swamp}.webp`, `public/sw.js` (`v51`): 2K Nano Banana 3 무미러 심리스 타일 3종(6파일) 교체 및 SW 캐시 `v51` 갱신.
  2. `src/dia/quarterViewPatch.ts`: `deferNameplates` / `deferredNameplateQueue` / `flushDeferredNameplates()` 도입으로 모든 엔티티·건물·공중 야생동물 렌더 완료 후 최상단 패스에서 명판과 HP바 일괄 출력 → 보스·NPC 스프라이트가 영웅 명판을 가리는 현상 원천 차단.
  3. `src/quest/QuestApp.tsx`, `src/quest/components/QuestArenaOverlay.tsx`: `SantaGoblinEventModal` 및 `ScarecrowTutorialOverlay`에 전투(`activeArenaReq`), 레벨업(`choices`), 승리 요약(`victorySummary`), 월드맵(`worldMapOverview`), 시설/이벤트 모달 배타 가드 추가.
  4. `src/quest/engine.ts`, `src/quest/components/ScarecrowTutorialOverlay.tsx`: `EP0 Scarecrow Guide` → `Scarecrow Guide` (`허수아비 교관`), `Episode 0 Training` → `Starter Training` (`입문 특훈`), `during EP 0` → `until EP 1 is cleared` (`EP 1 클리어 전까지`) 일관 정비.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844`(KO/EN) EP 1 설원 바닥·EP 31 사막 바닥·레벨업 모달·승리 요약·월드맵·오픈월드 명판 Z-순서·무기고·윔지데일 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R32` (2026-12-28 04:58 KST) — Google Flow Nano Banana 3 2K 심리스 바닥 3종(EP 2 해안 항구·EP 4~5 빙하 강변·바람섬 성소)·D2 인벤토리 2×2 모바일 툴바 & 허리띠 물약 코너 배지/2줄 전체명·대장간 물약 설명 잘림 해제·D2 모달 `Escape` 키 닫기 지원 (Round 32)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 3종 (누적 73종)**:
  - **Sheet #29 (`Stone_pier_ground_texture_0b2a8a21.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_harbor_dock.webp` (`768×768` 원본 심리스 WebP `115 KB`, `lum=99.0` — EP 2 해안 항구 아레나의 미러 수직 기둥을 차분한 해안 슬레이트 석판·목재 보강재로 전면 교체).
  - **Sheet #30 (`Frozen_riverbank_2D_RPG_texture_a8fc2bdd.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_ice_riverbank.webp` (`768×768` 최소 오차 퀼팅 WebP `94 KB`, `lum=89.4` — EP 4~5의 눈부신 백색 빙하 타일(`lum=170.5`)을 반투명 사파이어 빙판·서리 낀 강돌로 전면 교체).
  - **Sheet #31 (`Fantasy_RPG_island_ground_texture_fccf8f5d.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_wind_isle.webp` (`768×768` 심리스 WebP `94 KB`, `lum=106.0` — 전체 최명도 눈부심 타일(`lum=187.8`)을 차분한 세이지 잔디·바람 문양 석회암으로 전면 교체).
- **실플레이 진단 항목 (`375×812` KO/EN 소형 모바일 실측 스크린샷 감사)**:
  1. D2 인벤토리(`DiaCharacterAndInventory.tsx`)의 10슬롯 장착 장비 툴바가 3+1 불균형 줄바꿈을 만들고 제목 `Socket)`이 고립 줄바꿈되며, 4슬롯 허리띠 물약이 `[1] Light He...`, `[2] 하급 마나 ...`로 잘림.
  2. 대장간·상점(`ElwinFacilityModals.tsx`)의 디아블로 II 연금 물약 설명이 `line-clamp-2`로 공식 중간(`VIT...`, `+...`)에서 잘리고 `진열 새로고침` 버튼이 좌측에 홀로 남음.
  3. 디아블로 II 오버레이 모달(`DiaRpgOverlay.tsx`: 인벤토리·능력치·스킬트리·빌드 선택기·전직 제단)이 다른 게임 모달과 달리 `Escape` 키로 닫히지 않음.
- **주요 수정 내역**:
  1. `public/quest-assets/arena/ep_tiles/{ep_tile_harbor_dock,ep_tile_ice_riverbank,ep_tile_wind_isle}.webp`, `public/sw.js` (`v52`): 2K Nano Banana 3 무미러 심리스 바닥 3종 적용 및 SW 캐시 `v52` 갱신.
  2. `src/dia/DiaCharacterAndInventory.tsx`: 10슬롯 제목 1줄화 및 4대 액션 툴바 `grid-cols-2 sm:flex` 대칭 2×2 배치, 4슬롯 허리띠 물약 번호(`1~4`)를 아이콘 우상단 배지로 분리하고 `line-clamp-2`로 한·영 물약명 전문 표시.
  3. `src/quest/components/ElwinFacilityModals.tsx`: 물약 설명 `line-clamp-2` 제거(`break-keep` 전문 노출), `진열 새로고침` 버튼 모바일 전폭(`w-full sm:w-auto`) 정렬.
  4. `src/dia/DiaRpgOverlay.tsx`: `Escape` 키 전역 핸들러 추가(중첩 확인창/빌드 선택기 우선 닫기 → 활성 D2 모달 닫기).
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 인벤토리·`Escape` 닫기(`invLeft=0`)·대장간 상점·EP 2 해안 항구·EP 4 빙하 강변 전투 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R33` (2026-12-28 05:08 KST) — Google Flow Nano Banana 3 2K 심리스 고원 초원 바닥(`pegasus_valley`)·3D 음악연주장 모바일 네이티브 `44px+` 음악 데크 & 전체화면 OST 선택 모달 개편·라스트워 중세 석조 다리 & 게이트/통 숫자 아웃라인 보강·가로모드 모바일(`844×390`) 검증 (Round 33)
- **신규 Google Flow `Nano Banana 3 (2K, 사고 수준 높음)` 에셋 1종 (누적 74종)**:
  - **Sheet #32 (`Highland_meadow_game_ground_texture_fe5c61e8.jpg`)** → `public/quest-assets/arena/ep_tiles/ep_tile_pegasus_valley.webp` (`768×768` 최소 오차 퀼팅 WebP `88 KB`, `lum=120.5` — 고대비 황색 자갈 미러 타일(`std=52.3`)을 차분한 고원 클로버 초원·풍화 석판 교차로로 전면 교체).
- **실플레이 진단 항목 (`375×812` KO/EN · `390×844` · `844×390` 가로모드 실측 스크린샷 감사)**:
  1. 3D 음악연주장(`QuestCinemaPage.tsx?mode=concert`)의 곡 변경·이전·재생·다음 버튼 및 트랙 선택창이 3D CSS 원근 축소 스크린 내부에 들어가 있어 `375px` 모바일에서 `14×14px`~`32×9px` 초소형 버튼으로 쪼그라들어 터치가 사실상 불가능했고 `♪` 이모지가 잔존함.
  2. 라스트워 서바이벌(`QuestLastWarPage.tsx`) 실전투 화면에서 중세 성채·강 배경 한가운데에 현대식 남색 아스팔트 도로(`#1e293b`)가 떠 있고, 피격 플래시 중 게이트 숫자(`+2`, `+12`)와 무기 통 HP(`WP 105`)에 외곽선이 없어 배경과 겹쳐 가독성이 저하됨.
- **주요 수정 내역**:
  1. `public/quest-assets/arena/ep_tiles/ep_tile_pegasus_valley.webp`, `public/sw.js` (`v53`): 2K Nano Banana 3 퀼팅 고원 초원 타일 적용 및 SW 캐시 `v53` 갱신.
  2. `src/quest/standalone/QuestCinemaPage.tsx`: 3D 스크린은 순수 무대 디스플레이(`KADAN SYMPHONY HALL`, `<Music />` 아이콘, 이퀄라이저)로 정돈하고, 하단 네이티브 오버레이에 `44×44px+` 음악 제어 데크(`concert-music-dock`: 이전·재생/일시정지·다음·곡 변경)와 전체화면 OST 트랙 선택 모달(`concert-song-picker`, `min-h-[44px]` 행·`44×44px` 닫기 버튼) 구현 → 4개 초소형 버튼 및 `♪` 이모지 100% 해소.
  3. `src/quest/standalone/QuestLastWarPage.tsx`: 도로를 중세 성채 슬레이트 석판 다리(`#2a2521`→`#3b342d`→`#231f1b` + 교차 석재 이음매·브론즈 연석)로 교체하고 게이트 수식·통/상자 HP 숫자에 둥근 다크 아웃라인(`strokeText`) 적용.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 3D 음악연주장 데크·트랙 모달·라스트워 석조 다리 실전투, `390×844` EP 8 고원 초원, `844×390` 가로모드 모바일 아레나 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R34` (2026-12-28 05:18 KST) — 한국어 오타(`앵벌재단` → `앵벌 제단`) 5파일 전수 교정·상단 HUD 바 뒤 건물 명판 비침 제거·`FarmAltarModal` 중첩 방지 가드 & `/game` 전 시설·모달 통합 `Escape` 닫기·잔존 런타임 이모지(`⚠`/`✅`) 및 PC 문구 정리 (Round 34)
- **실플레이 진단 항목 (`375×812` KO/EN 소형 모바일 심층 실측 스크린샷 감사)**:
  1. 엘윈 기지마을 상단 반투명 HUD 바(`EP 15 · 엘윈 기지마을`) 뒤쪽으로 화면 상단 건물 명판(`Ranking` / `실시간 랭킹탑`)이 희미하게 비쳐 보임.
  2. `Farm Altar`의 한국어 명칭이 5개 파일에 걸쳐 `앵벌재단`(재단)으로 오기되어 `성진의 제단`·`전직 제단`과 어긋남.
  3. `FarmAltarModal`이 `Escape` 키로 닫히지 않고, 다른 시설(보급소)이나 아레나가 열릴 때도 뒤에 남아 이중 중첩됨; 우편함·보급소·오델로·낚시·산타 이벤트 등 주요 시설 모달도 전역 `Escape` 닫기에서 누락됨.
  4. `arenaEngine.ts`(`⚠ HORDE SURGE!`), `engine.ts`(`⚠️` 월드 레이드 경고, `✅` 마을 수령 배지)에 마지막 런타임 이모지가 남아 있고, D2 장비 창고 안내에 PC 문구(`click Stash`)가 잔존함.
- **주요 수정 내역**:
  1. `src/dia/quarterViewPatch.ts`: 모바일(`y < 64`)·데스크톱(`y < 46`) 상단 HUD 안전 영역으로 들어온 오픈월드 건물/NPC 명판을 컬링해 상단 헤더 뒤 명판 비침 100% 차단.
  2. `src/quest/elwinHubData.ts`, `src/quest/components/FarmAltarModal.tsx`, `src/quest/engine.ts`, `src/dia/diaEngineBridge.ts`, `src/quest/QuestApp.tsx`: `앵벌재단` → `앵벌 제단` 5개 파일 전수 교정.
  3. `src/quest/QuestApp.tsx`: `FarmAltarModal`에 `!activeArenaReq && !activeModal && (!hud?.pendingFacilityModal || hud.pendingFacilityModal === 'farm_altar')` 배타 가드 추가, 전역 `Escape` 키 핸들러를 확장해 산타 이벤트·PWA 안내·오델로·낚시·주점/도서관 확인창·앵벌 제단·시설 모달·마을 지구 패널·메뉴·모달·월드맵을 우선순위대로 닫도록 통합.
  4. `src/quest/arenaEngine.ts`, `src/quest/engine.ts`, `src/dia/DiaCharacterAndInventory.tsx`: 잔존 `⚠`/`⚠️`/`✅` 이모지 전면 제거(`적 대군 습격!` / `HORDE SURGE!`, `+...G` / `✓`), `Select any bag item and click Stash.` → `Tap any bag item and select Stash.` 모바일 문구 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 엘윈 기지마을 상단 HUD 클린 상태·`앵벌 제단` 명판/모달·`Escape` 닫기(`stillOpen=false`)·우편함·보급소(이중 중첩 0건) 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R35` (2026-12-28 05:27 KST) — 햄버거 `부가컨텐츠` 좌측 정렬·1줄화, 실시간 접속 모험가 `EP` 배지 개편(고립 `·` 제거), 도서관·3D 극장·하단 HUD 모바일 터치 문구 통일, OST 앨범 모달 및 4대 D2 직업 실전투 검증 (Round 35)
- **실플레이 진단 항목 (`375×812` KO/EN 소형 모바일 · `390×844` 멀티클래스 실전투 감사)**:
  1. 햄버거 메뉴 `부가컨텐츠` 아코디언 내 `OST Album (16 Tracks)`가 2줄로 중앙 정렬 줄바꿈되고 `Replay Tutorial`은 중앙 정렬, `Chronicle`은 좌측 정렬로 정렬 기준이 어긋남.
  2. `Online Adventurers`(`OnlinePlayersModal.tsx`) 영문 모바일 행에서 `EP 40 ·` 뒤에 고립된 가운뎃점(`·`)이 남아 `HP 1988/1988`과 2줄로 어색하게 갈라짐.
  3. 대도서관(`QuestLibraryPage.tsx`), 3D 극장(`ElwinCinema3DModal.tsx`), 도서관 회차 선택(`QuestApp.tsx`), 하단 스킬 HUD(`QuestBottomHud.tsx`)에 PC 기준 문구(`Click to zoom`, `Click any episode`, `클릭하여`, `짧게 클릭`)가 잔존함.
- **주요 수정 내역**:
  1. `src/quest/QuestApp.tsx`: `menu-ost-album-btn` 라벨 `OST Album (16)` / `OST 앨범 (16곡)` 1줄화 및 좌측 정렬, `quest-tutorial-help-btn` `justify-start` 좌측 정렬 통일, 도서관 안내 `터치하면`/`Tap any episode` 모바일화.
  2. `src/quest/components/OnlinePlayersModal.tsx`: `EP {stageId}`를 둥근 테두리 미니 배지로 분리하고 `HP {hp}/{maxHp}`에 `whitespace-nowrap` 적용해 고립 `·` 줄바꿈 제거.
  3. `src/quest/standalone/QuestLibraryPage.tsx`, `src/quest/components/ElwinCinema3DModal.tsx`, `src/quest/components/QuestBottomHud.tsx`: 잔존 PC 클릭 안내 문구를 한·영 모두 모바일 터치 문구(`Tap` / `터치`)로 일괄 정비.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 접속자 목록·부가컨텐츠 메뉴·OST 앨범 모달 및 `390×844` 원소술사·강령술사·드루이드·악마술사 4직업 실전투 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errors=0`, `404=0`).


---

### 회차 `GAME-MOB-R36` (2026-12-28 05:46 KST) — P0 첫 진입 `ActFloralTitleBanner ↔ bossCutin` 상호 교착(HUD 소실) 영구 해결·2D 클래식 오프스크린 추적기/말풍선/명판 뷰포트 클램핑·영문 `Silia → Celia` 10개 파일 전수 통일 (Round 36)
- **실플레이 진단 항목 (`390×844` · `375×812` KO/EN · `1280×800` 2D 클래식 & 주점·우편함·OST 감사)**:
  1. **P0 상호 교착 버그 발견**: 첫 진입 직후 `actFloralBanner = 1`과 `hud.bossCutin = true`(EP 1 아르투스 조우)가 동시에 활성화될 때, `<ActFloralTitleBanner>`는 `!hud.bossCutin` 때문에 미렌더되어 3.2초 타이머가 돌지 못하고, 동시에 `hasBlockingOverlay`는 raw `Boolean(actFloralBanner)`로 판단해 상단 HUD·햄버거·하단 HUD·채팅·보스 컷인이 모두 사라지는 상호 교착 발생.
  2. 2D 클래식 모드(`snshero_view_mode_v1='2d'`) 모바일에서 오프스크린 접속자 추적 배지(`● Kadan_...`)가 우하단 채팅 버튼·스토리 바와 겹치고, 마을 주민 말풍선·좌측 가장자리 NPC 명판(`Elwin Village Warden`)이 뷰포트 바깥으로 잘림.
  3. 영문 모드에서 동료 명칭 `Celia`(65회)와 일부 시설·우편함·OST·오락실·슬롯·궁극기 컷인의 `Silia`/`SILIA`(19회)가 혼재되어 엘윈 선술집 같은 방에 `[Celia]`와 `[Silia]`가 동시 노출됨.
- **주요 수정 내역**:
  1. `src/quest/QuestApp.tsx`: `isActFloralBannerVisible` 단일 진실 공급원 도입(`!hud?.bossCutin` 순환 제외 제거), `hasBlockingOverlay` 및 하단 위젯들이 실제 노출 여부(`isActFloralBannerVisible`)만 참조하도록 수정, 대화/아레나/월드맵 중 배너 발행 유예 및 아레나·실내·월드맵 진입 시 자동 해제 가드 추가.
  2. `src/quest/engine.ts`: 2D 클래식 모드 오프스크린 추적기 `padBottom`을 모바일 `218px`로 상향, 마을/주점 말풍선 `camPxX` 기준 수평 클램핑 및 오프스크린 컬링, 2D 액터 명판 수평 뷰포트 클램핑 및 상단 HUD 안전 영역(`58px`/`42px`) 컬링 적용.
  3. `src/quest/elwinHubData.ts`, `src/quest/mailboxStore.ts`, `src/quest/engine.ts`, `src/quest/ostCatalog.ts`, `src/quest/arenaEngine.ts`, `src/quest/components/ScarecrowTutorialOverlay.tsx`, `src/quest/components/ElwinArcadeModal.tsx`, `src/quest/components/TowerSlotMachineModal.tsx`, `src/quest/components/QuestUltimateFxOverlay.tsx`: 파일명·내부 ID 불변 유지하면서 가시적 영문 UI 텍스트 `Silia`/`SILIA` → `Celia`/`CELIA` 100% 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844`(EN)·`375×812`(KO)·`1280×800`(EN) 2D 클래식·선술집·우편함·OST 앨범 전수 실검증 통과 (`ovfX=false`, `smallCount=0`, `siliaCount=0`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R37` (2026-12-28 05:54 KST) — 선술집/도서관/기지마을 진입 시 탈것(선박·말·글라이더) 자동 하차 수정·바다 낚시 중복 토스트/하선바/채팅 버튼 가림 제거·한국어 `셀리아 → 실리아` 6곳 전수 통일·시네마틱/액트 요약 토큰 통일 (Round 37)
- **실플레이 진단 항목 (`375×812` KO/EN 월드맵·오델로·바다낚시·공성전·3×3 타워 슬롯·선술집 실플레이 감사)**:
  1. 바다에서 배(`ship`)나 필드 탈것에 탑승한 채 엘윈 선술집·대도서관·기지마을로 진입하면 탈것이 해제되지 않아 **선술집 실내 마룻바닥 위에서 카단이 범선을 타고 떠 있는 버그** 발생.
  2. `BoatFishingModal` 오픈 시 상단 HUD 토스트가 모달 내부 결과 배너와 동일한 문구를 중복 출력하고, 하단에 `[× 하선]`(`quest-vehicle-bar`)과 `[💬 1]` 채팅 토글이 모달 카드 밑으로 삐져나와 시선을 분산시킴.
  3. 한국어 UI 대부분(`62곳`)은 `실리아`인 반면 6곳(`i18n.ts`, `engine.ts`, `rpgData.ts` 2곳, `arenaEngine.ts`, `QuestEndingCreditsOverlay.tsx`)에만 `셀리아`가 남아 선술집 같은 방에 `[셀리아]`와 `[실리아]`가 동시 표시됨.
  4. 2D 선술집 실내 모바일(`390px`)에서 NPC 역할 부제(`Saint of Gale · Festival Guide` / `Iron Shield · Hearth Guardian`)가 서로 충돌하고, `ActSummaryWebtoonModal`·`PrologueRecapOverlay`에 레거시 `rounded-full`/`rounded-xl` 스타일이 잔존함.
- **주요 수정 내역**:
  1. `src/quest/engine.ts`: `enterElwinHub`, `enterTavernInterior`, `enterLibraryInterior` 진입 시 `activeVehicle`/`player.vehicle`/`gliderExpiresAt`/`gliderLaunchPos`/`gliderAltitude` 일괄 자동 하차 초기화; 2D 선술집 `viewportW < 540` 모바일에서는 장문 역할 부제 생략해 명판 충돌 차단.
  2. `src/quest/QuestApp.tsx`, `src/quest/components/BoatFishingModal.tsx`: `fishingGameOpen` 활성 시 상단 중복 토스트·하선 바(`quest-vehicle-bar`)·채팅 토글(`LiveChatPanel`) 숨김 및 모달 수직 정렬 최적화(`bottom-[152px] sm:bottom-[136px]`).
  3. `src/quest/i18n.ts`, `src/quest/engine.ts`, `src/quest/rpgData.ts`, `src/quest/arenaEngine.ts`, `src/quest/components/QuestEndingCreditsOverlay.tsx`: 잔존 한국어 `셀리아` 6곳을 `실리아`로 전수 통일 (한·영 `실리아` / `Celia` 100% 정합).
  4. `src/quest/components/ActSummaryTransitionModal.tsx`, `src/quest/components/StoryCinematicOverlay.tsx`: `rounded-sm` + `font-mono` 기반 플랫 시네마틱 토큰 통일.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, `셀리아` 잔존 0건, Playwright `375×812`(KO/EN)·`1280×800`(EN) 월드맵·오델로·공성전·3×3 슬롯·바다 낚시·선술집 실내(배 자동 하차 + `실리아`/`Celia` 통일) 전수 실검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R38` (2026-12-28 06:05 KST) — 일반 에피소드 보스 HP 바 2단 개편(`Vanguard Comman...` 잘림 완전 해소)·한국어 액트 보스 배지 현지화·전투 플로팅 콜아웃(스킬/물약/장비/버프) 수직 레인 충돌 해소·잔여 4대 D2 직업(아마존/암살자/야만용사/성기사) & EP 1/10/20/30/40 보스 실전투 검증 (Round 38)
- **실플레이 진단 항목 (`390×844` · `375×812` KO/EN · `1280×800` 4직업 + EP 1/10/20/30/40 보스전 실측 감사)**:
  1. 일반 에피소드 보스 HP 바(`arena-boss-hp-bar`)가 1줄에 초상화·`max-w-[115px]` 이름·체력바·수치를 모두 끼워 넣어 `Vanguard Commander Artus`가 **`Vanguard Comman...`** 으로 잘림(`bossTruncated: true`).
  2. 액트 보스 HP 바(`ACT 1 BOSS`)와 등장 팝업(`ACT 1 SPECIAL BOSS`)이 한국어 모드에서도 영문 표기로 남아 있음.
  3. 3D/2D 아레나 전투 중 스킬 발동·버프(`Battle Orders! Life/Mana +107%`, `[Jab]`)와 물약/장비 획득 콜아웃(`[Potion] Healing Potion`)이 영웅 머리 위 동일 좌표에서 겹쳐 판독이 어려워짐.
- **주요 수정 내역**:
  1. `src/quest/components/QuestArenaOverlay.tsx`: `arena-boss-hp-bar`를 2단 컴팩트 바(좌측 초상화 + 상단 `[BOSS]/[보스]` 배지·풀폭 보스명·수치 + 하단 25/50/75% 구간선 포함 풀폭 체력바)로 승격; 액트 보스 배지·등장 팝업 한국어(`ACT N 보스`, `ACT N 스페셜 보스`) 현지화.
  2. `src/dia/arenaQuarterViewPatch.ts`, `src/quest/arenaEngine.ts`: 비숫자 텍스트 콜아웃(`/[A-Za-z가-힣\[]/` 매칭)에 수직 레인 충돌 회피(`placedCallouts` 최대 4단 스태거링)를 적용해 스킬·버프·물약·장비 팝업 겹침 해소 (순수 데미지 숫자는 경량 고속 유지).
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright 아마존(EP 1 KO/EN)·암살자(EP 10 EN)·야만용사(EP 20 EN)·성기사(EP 30 KO / EP 40 EN & Desktop) 풀 4슬롯 스킬바 + 보스전 실전투 검증 통과 (`bossTruncated: false`, `ovfX=false`, `smallCount=0`, `koLeak=[]`, `404=0`).


---

### 회차 `GAME-MOB-R39` (2026-12-28 06:12 KST) — 34종 극한 반응형 스트레스 감사(`360×740`~`1280×800` × 본편/6대 독립 시설 × 한·영) & 모바일 가로(`844×390`) 채팅 버튼 MP 오브 침범 제거·상단 에피소드 제목 폭 복구(`E...` → `223px`)·채팅 아이콘 직관화·슬라임 경주 `내 선택` 현지화 (Round 39)
- **실플레이 진단 항목 (`360×740` · `430×932` · `844×390` 가로 · `768×1024` iPad · `1280×800` × `/game` 및 6대 독립 시설 한·영 34조합 전수 감사)**:
  1. 34개 조합 전수 `ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `404=0` 달성.
  2. 시각 검수에서 모바일 가로(`844×390`) 하단 우측 `[Full Chat 1]` 버튼이 `sm:bottom-3` 고정으로 인해 **파란 MP 오브 위를 덮어 가리는 충돌** 발견, 또한 닫힘 상태 채팅 버튼이 취소선 말풍선(`MessageSquareOff`) 아이콘을 써서 채팅 비활성처럼 오인됨.
  3. 모바일 가로(`844×390`) 상단 HUD 1줄에 줌 배지(`2.05x`)·`· List`·`Morning · Clear`가 모두 펼쳐지면서 에피소드 제목이 `E...` 한 글자로 찌그러짐.
  4. 스토리 내레이션 바(`sm:bottom-[102px]`)가 가로 화면에서 하단 물약 배지(`3 (Q)`) 상단과 근접하며, 슬라임 그랑프리 한국어 모드 캔버스에 `MY PICK` 영문 배지가 잔존함.
- **주요 수정 내역**:
  1. `src/quest/components/LiveChatPanel.tsx`: 닫힘 채팅 버튼 아이콘 `<MessageSquareOff>` → `<MessageSquare>` 교체, `min-[480px]:bottom-[106px] lg:right-3 lg:bottom-3` 및 텍스트 `hidden lg:inline` 조정으로 가로폰(`844×390`)·태블릿(`768×1024`) MP 오브 겹침 100% 해소 (`chatOverlapsMp=false`).
  2. `src/quest/components/QuestTopLeftHudCard.tsx`, `src/quest/QuestApp.tsx`: `quest-hud-zoom` 배지 `lg:inline-flex`, `· List`/`· 목록` 및 시간/날씨 텍스트를 `sm:hidden lg:inline`으로 최적화해 가로폰(`844×390`) 에피소드 제목 폭 `~14px → 223~238px` 확보 (`768×1024` iPad에서는 `329px` 풀타이틀 노출).
  3. `src/quest/components/StoryCinematicOverlay.tsx`: `StoryNarrationBar` `sm:bottom-[110px]` 상향으로 하단 물약 배지 간격 확보.
  4. `src/quest/standalone/QuestSlimeRacePage.tsx`: 캔버스 `MY PICK` 배지 한국어 `내 선택` 분기 적용.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `844×390`(KO/EN)·`768×1024`(EN)·`360×740`(KO)·`1280×800`(EN)·슬라임 그랑프리(KO) 실측 통과 (`chatOverlapsMp=false`, `stageW=213~329px`, `ovfX=false`, `smallCount=0`, `errs=0`).


---

### 회차 `GAME-MOB-R40` (2026-12-28 06:22 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 심리스 아레나 바닥 2종 추가(Sheet #33 심연 성채·Sheet #34 용암 감옥 · 4개 파일 갱신, 누적 78종 · `sw.js v54`)·성배 연대기 261종 스탯 칩 개편·물약 상점/실시간 랭킹탑 모바일 줄바꿈 정비·D2 스킬트리/스탯/인벤토리/콜로세움 전수 검증 (Round 40)
- **실플레이 진단 항목 (`375×812` KO/EN 모달 전수 + 잔존 아레나 바닥 2×2 타일링 시트 감사)**:
  1. 잔여 구형 아레나 바닥 8종 중 후반 핵심 전장인 `ep_tile_abyss_citadel`(EP 36~38 심연 성채)과 `ep_tile_lava_prison`(EP 11/24/33 용암 감옥)에 좌우/상하 반전 거울 대칭 이음매와 과도한 오렌지 발광 패턴이 남아 있음.
  2. `Diablo II · Holy Grail`(`RelicsModal`) 261개 아이템 카드에서 타이틀 위치가 들쭉날쭉하고, 스탯 문자열이 줄바꿈되며 `· MF +50%` / `패힛 +30% ·`처럼 고립 가운뎃점이 발생함.
  3. `Forge & Supply Shop` 물약 소제목이 `(Akara` / `· Lysander)`로 줄바꿈되며 헤더 골드와 중복 표시됨; `Live Ranking Tower`에서 `Grimli (Lv.1)`·`이그니스 (Lv.1)` 및 `최고 / 점수` 헤더가 2줄로 깨짐.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #33**: `ep_tile_abyss_citadel.webp` + `floor_abyss.webp` (`768×768`, `66.3 KB`, `raw_h=2.66`, `raw_v=5.20`, `lum=42.8` — 매트 흑요석 현무암 판석 + 은은한 심홍 균열)
  - **Sheet #34**: `ep_tile_lava_prison.webp` + `floor_lava.webp` (`768×768` Efros-Freeman Quilted, `95.6 KB`, `quilt_h=5.95`, `quilt_v=6.11`, `lum=61.9` — 어두운 화산 현무암 바닥 + 틈새 은은한 호박빛 마그마 맥)
- **주요 코드 수정 내역**:
  1. `src/quest/components/QuestModals.tsx`: `RelicsModal` 261개 카드에 상단 배지 행 / 전용 타이틀 행 / 개별 테두리 스탯 칩(`flex-wrap gap-1`) 적용으로 고립 `·` 0건 및 가독성 대폭 향상.
  2. `src/quest/components/ElwinFacilityModals.tsx`: 물약 상점 소제목 1줄화 및 중복 골드 제거, 랭킹탑 테이블 `whitespace-nowrap`·모바일 패딩 최적화 및 `ME` 배지 한국어 `나` 현지화.
  3. `public/sw.js`: 미디어/에셋 캐시 버전 `v54` 승격.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 성배 연대기·물약 상점·랭킹탑·실시간 채팅·설정·접속자·스킬트리·캐릭터 스탯·인벤토리·콜로세움 및 EP 38 심연 성채/EP 11 용암 감옥 실전투 시각 검증 전수 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R41` (2026-12-28 06:32 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 심리스 아레나 바닥 2종 추가(Sheet #35 암흑 성전·Sheet #36 삼나무 숲 · 4개 파일 갱신, 누적 82종 · `sw.js v55`)·인벤토리 보석/룬/물약 한국어 정비·보급소 스킨 2줄 설명 정리·잔존 PC `클릭` 문구 제거 (Round 41)
- **실플레이 진단 항목 (`375×812` KO/EN 보급소/스킨·보석/룬·물약·전직 제단 감사)**:
  1. 구형 거울 대칭 바닥 중 지하 성전(`ep_tile_dark_sanctum` / `floor_cave`)과 삼나무 숲(`ep_tile_cedar_forest` / `floor_forest`)에 4방향 거울 대칭 패턴이 남아 있음.
  2. D2 인벤토리 보석·룬 탭 한국어 제목에 PC 표현(`'창고 보관' 클릭`)이 잔존하고, 물약 탭 제목에 `· 특수 3 · 투척 화염/가스 6)` 고립 가운뎃점 줄바꿈 및 `디아블로2`/`디아블로 II` 표기 혼재가 있음.
  3. 보급소 스킨/VIP 카드 4종의 설명에서 1줄 끝에 고립된 `·`이 남고, `DiaClassSelectStage`·`ElwinLibrary3DModal`에 마지막 모바일 가시 `클릭`/`Click` 문구가 잔존함.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #35**: `ep_tile_dark_sanctum.webp` + `floor_cave.webp` (`768×768` Efros-Freeman Quilted, `68.4 KB`, `quilt_h=4.63`, `quilt_v=4.59`, `lum=68.2` — 풍화된 슬레이트 남색 고대 신전 판석 + 옅은 은청 비전 먼지)
  - **Sheet #36**: `ep_tile_cedar_forest.webp` + `floor_forest.webp` (`768×768` Efros-Freeman Quilted, `88.3 KB`, `quilt_h=4.79`, `quilt_v=4.68`, `lum=78.8` — 이끼 낀 삼나무 숲 잔디·흙길·솔잎·조약돌)
- **주요 코드 수정 내역**:
  1. `src/dia/DiaCharacterAndInventory.tsx`: 창고 제목 PC `클릭` 제거(`장비·부적 보관 창고 (0 / 60)`), 룬/물약 헤더 `디아블로 II` 표기 통일 및 물약 헤더 1줄화(고립 `·` 제거).
  2. `src/quest/components/QuestSupplyShopModal.tsx`: 스킨/VIP 설명 `' · '` 분할 2줄 레이아웃으로 고립 `·` 제거.
  3. `src/dia/DiaClassSelectStage.tsx`, `src/quest/components/ElwinLibrary3DModal.tsx`: 잔존 모바일 가시 `클릭`/`Click` → `터치`/`Tap` 정리.
  4. `public/sw.js`: 캐시 버전 `v55` 승격.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 보급소 홈/상자/스킨·보석/룬·물약·전직 제단·EP 23 암흑 성전/EP 13 삼나무 숲 실전투 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R42` (2026-12-28 06:44 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 심리스 아레나 바닥 2종 추가(Sheet #37 흑요석 절벽·Sheet #38 안개 호수 · 3개 파일 갱신, 누적 85종 · `sw.js v56`)·84종 룬어 도감 영문 `highlightEn` 완비·호라드림의 함/창고/인원수 44px 터치 규격 보강·드랍/상자 중복 `(무형)`/`(3홈)[3]` 제거·사망 모달/액트 요약 레터박스 정비 (Round 42)
- **실플레이 진단 항목 (`375×812` KO/EN 튜토리얼·보물상자 개봉·사망 모달·앵벌 제단·인벤토리/함/도감 감사)**:
  1. 잔여 구형 거울 대칭 바닥 중 `ep_tile_obsidian_cliff`(EP 22/34 흑요석 절벽)와 `ep_tile_mist_lake` + `floor_lake`(EP 14/15 안개 호수)에 4방향 거울 이음매가 잔존함.
  2. `src/dia/diaD2UniquesSetsRunewords.ts` 84종 룬어 정의에 `highlightEn`이 누락되어 `DiaCharacterAndInventory.tsx` 룬어 도감에서 영문 모드(`?lang=en`) 진입 시 한국어 효과 설명(`rw.highlightKo`)이 노출되는 결함 발견.
  3. `DiaCharacterAndInventory.tsx` 호라드림의 함 조합/드랍 생성기/창고/인원수(`/players 1~8`) 버튼 다수가 `30~34px` 높이로 모바일 `44px` 터치 규격에 미달함.
  4. `diaDropEngine.ts`(`wrapEquipToDropPayload`)가 이미 `무형 `/`(${sockets}홈)`을 포함한 장비명에 ` [${maxSockets}]`·` (무형)`을 중복 접합해 상자 개봉·드랍 시 `무형 흡혈의 본 완드 (무형)`, `홈 있는 배틀 스태프 (3홈) [3]`처럼 중복 표기됨.
  5. `QuestChestOpeningStage` 영문 개봉 헤더 `(3 Items)` 줄바꿈, `QuestApp` 사망 모달 영문 버튼(`Return to Elwin Hub & Auto-Upgrade Gear`) 고립 단어 줄바꿈 및 `Elwin Hub` 명칭 불일치, `ActSummaryTransitionModal` 16:9 웹툰 하단 자막 겹침 개선 필요.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #37**: `ep_tile_obsidian_cliff.webp` (`768×768` 네이티브 랩, `95.4 KB`, `raw_h=5.48`, `raw_v=6.42`, `lum=53.3` — 매트 흑요석 화산 판석과 옅은 회색 균열 틈새)
  - **Sheet #38**: `ep_tile_mist_lake.webp` + `floor_lake.webp` (`768×768` Efros-Freeman Quilted, `97.3 KB`, `quilt_h=5.03`, `quilt_v=7.26`, `lum=101.8` — 맑은 청록빛 얕은 호수 바닥·이끼 낀 디딤돌·잔잔한 물결)
- **주요 코드 수정 내역**:
  1. `src/dia/diaD2UniquesSetsRunewords.ts`: 84종 룬어 전수에 영문 `highlightEn` 추가.
  2. `src/dia/DiaCharacterAndInventory.tsx` · `src/dia/DiaTownServicesPanel.tsx`: 룬어 도감 `{ko ? rw.highlightKo : rw.highlightEn}` 분기 및 영문 검색 연동, 창고/호라드림의 함/드랍 시뮬레이터/인원수 버튼·검색창 `min-h-[44px]` 일괄 승격, 한국어 `디아블로 II` 표기 통일.
  3. `src/dia/diaDropEngine.ts`: `wrapEquipToDropPayload`에 소켓/무형 중복 접합 가드 적용.
  4. `src/quest/components/QuestChestOpeningStage.tsx`, `src/quest/QuestApp.tsx`, `src/quest/components/ActSummaryTransitionModal.tsx`: 상자 개봉 헤더 모바일 1줄화, 사망 모달 버튼 1줄 정리(`Elwin Village · Auto-Upgrade Gear` / `Watch Ad · Revive Here (5s)`), 액트 요약 웹툰 전용 하단 다크 시네마 레터박스 적용.
  5. `public/sw.js`: 캐시 버전 `v56` 승격.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 인벤토리·보석/룬·물약·앵벌 제단·사망 모달 및 모바일/데스크톱(`1280×800`) EP 22 흑요석 절벽·EP 14 안개 호수 실전투 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R43` (2026-12-28 06:51 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 심리스 아레나 바닥 최종 2종 완결(Sheet #39 별빛 성소·Sheet #40 버드나무 꿈 · 전 16개 에피소드 바닥 **16/16 = 100%** 완결 · 누적 87종 · `sw.js v57`)·산타 이벤트/패치 공지·우편함·마을 경영소·월드 레이드 실플레이 감사 및 마감 정비 (Round 43)
- **실플레이 진단 항목 (`375×812` KO/EN 산타 이벤트/패치 공지·우편함·월드맵·월드 레이드 실전투 + 잔여 2종 바닥 감사)**:
  1. 잔여 구형 거울 대칭 바닥 최후의 2종인 `ep_tile_starlight_shrine`(EP 12/39 별빛 성소)과 `ep_tile_willow_dream`(EP 32/35 버드나무 꿈)을 교체하면 전 40화(16개 에피소드 전용 타일 + 10개 기본 바이옴 타일)에서 거울 이음매 바닥을 **0건**으로 완결할 수 있음.
  2. `SantaGoblinEventModal` 패치 공지 헤더에 그라데이션(`bg-gradient-to-br`)과 `디아블로 2`/`Diablo 2` 표기가 잔존(`DiaCharacterAndInventory`·`DiaRpgOverlay`·`DiaSkillTreePanel` 3곳 포함).
  3. `ElwinMailboxModal` 모바일 `375px` 영문 탭(`Email · Push Alerts`)이 2줄로 접히고, `ElwinKingsmarchModal` 컨테이너에 `max-h-[90dvh] overflow-hidden` + `overscroll-contain` 보강 여지가 있음.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #39**: `ep_tile_starlight_shrine.webp` (`768×768` Efros-Freeman Quilted, `88.2 KB`, `quilt_h=6.69`, `quilt_v=4.55`, `lum=129.2` — 달빛 서린 슬레이트 남색 고대 신전 판석 + 옅은 룬 각인·이끼 틈새)
  - **Sheet #40**: `ep_tile_willow_dream.webp` (`768×768` Efros-Freeman Quilted, `99.0 KB`, `quilt_h=6.88`, `quilt_v=5.09`, `lum=131.6` — 황혼빛 청록·세이지 들판 + 연보라빛 디딤돌 + 흩날린 꽃잎)
  - **16/16 전수 증명**: 16종 `ep_tile_*.webp` 전체 2×2 타일링 4×4 컨택트 시트 육안 검증 완료 — **거울 대칭/과노출 바닥 0건 달성!**
- **주요 코드 수정 내역**:
  1. `src/quest/components/SantaGoblinEventModal.tsx`: 패치 공지 헤더 단일 잉크 플랫 서피스(`bg-[#241c17]`) 통일 및 `디아블로 II`/`Diablo II` 표기 통일.
  2. `src/quest/components/ElwinMailboxModal.tsx`: 모바일 2번째 탭 `Email · Push` / `이메일 · 푸시` 1줄화.
  3. `src/quest/components/ElwinKingsmarchModal.tsx`: `max-h-[90dvh] overflow-hidden` 및 `overscroll-contain` 보강.
  4. `src/dia/DiaCharacterAndInventory.tsx`, `src/dia/DiaRpgOverlay.tsx`, `src/dia/DiaSkillTreePanel.tsx`: 잔존 `디아블로2`/`Diablo 2` 표기 4건 → `디아블로 II`/`Diablo II` 완전 통일.
  5. `public/sw.js`: 캐시 버전 `v57` 승격.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) 산타 이벤트/패치 공지·우편함·월드맵·월드 레이드(`Ancient Flame Dragon Ignion`) 및 모바일/데스크톱(`1280×800`) EP 12 별빛 성소·EP 32 버드나무 꿈 실전투 전수 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R44` (2026-12-28 07:20 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 오픈월드 핵심 바닥 2종 + 무지개 동산 바닥 심리스 교체(Sheet #41 `meadow_grass`·Sheet #42 `whimsy_floor_tile`·Sheet #43 `village_cobble` · 누적 90종 · `sw.js v58`)·캐릭터 오델로 영문 1줄 정렬·독립 도서관 `터치`/`Tap` 정비·잔여 `디아블로 II` 표기 100% 통일 (Round 44)
- **실플레이 진단 항목 (`375×812` KO/EN 말 탑승 필드·오델로·무한탑·중앙 성채 공성전 + `public/dia-assets/world/tiles/*` & `whimsy_floor_tile` 2×2 타일링 감사)**:
  1. 오픈월드 최다 노출 바닥인 `meadow_grass.webp`(첫 화면·라이트헤븐 들판·엘윈 기지마을·8직업 모닥불 선택창), `village_cobble.webp`(엘윈 기지마을 광장·도로), 그리고 비밀 스테이지 `whimsy_floor_tile.webp`(무지개 동산)에 뚜렷한 직사각형 그리드 이음매가 노출됨.
  2. `CharacterOthelloModal` 모바일 `375px` 영문 화면에서 스코어보드(`Kadan: 2 vs AI: 2`) 폭 때문에 난이도 버튼(`Easy / Mid / Hard`)이 다음 줄로 밀려남(한국어는 1줄 정렬).
  3. 독립 대도서관(`QuestLibraryPage.tsx`)에 마지막 PC 문구(`클릭`/`Click`)가 잔존하고, `diaBuildPresets.ts`·`diaRpgState.ts`·`diaEngineBridge.ts`에 마지막 4건의 `디아블로2`/`디아블로 2` 표기가 남아 있음.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #41**: `public/dia-assets/world/tiles/meadow_grass.webp` (`512×512` 2-컷 Efros-Freeman Quilted, `41.3 KB`, `quilt_h=2.93`, `quilt_v=2.18`, `lum=107.1` — 따뜻한 햇살 아래 클로버·들꽃이 어우러진 젤다풍 초원 잔디)
  - **Sheet #42**: `public/quest-assets/arena/whimsy_floor_tile.webp` (`768×768` 2-컷 Efros-Freeman Quilted, `quilt_h=1.99`, `quilt_v=1.66` — 파스텔 꽃밭 무지개 동산 바닥 · 전 17/17 타일 아레나 바닥 100% 심리스 달성!)
  - **Sheet #43**: `public/dia-assets/world/tiles/village_cobble.webp` (`512×512` 2-컷 Efros-Freeman Quilted, `87.3 KB`, `quilt_h=4.77`, `quilt_v=3.58`, `lum=145.7` — 따뜻한 사암 엘윈 마을 광장 조약돌 바닥 + 틈새 작은 이끼)
- **주요 코드 수정 내역**:
  1. `src/quest/components/CharacterOthelloModal.tsx`: 모바일 스코어보드/난이도 패딩·아이콘 미세 조정으로 영문/한국어 모두 `375px` 1줄 정렬 달성.
  2. `src/quest/standalone/QuestLibraryPage.tsx`: 책 본문 `클릭`/`Click` → `터치`/`Tap` 정리(전 독립 시설 0건 달성).
  3. `src/dia/diaBuildPresets.ts`, `src/dia/diaRpgState.ts`, `src/dia/diaEngineBridge.ts`: 마지막 `디아블로2`/`디아블로 2` → `디아블로 II` 100% 통일.
  4. `public/sw.js`: 캐시 버전 `v58` 승격.
- **검증**: 정적 에셋 471개 전수 감사 `missing=0`, `./node_modules/.bin/tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `375×812`(KO/EN) + `1280×800` 필드·엘윈 기지마을·오델로·무한탑·중앙 성채 공성전·전직 제단 전수 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errs=0`, `404=0`).


---

### 회차 `GAME-MOB-R45` (2026-12-28 07:42 KST) — Google Flow `Nano Banana 3 (2K, 높음)` 오픈월드 잔여 바이옴 바닥 6종 전수 심리스 완결(Sheet #44 사막 모래길·Sheet #45 겨울 설원·Sheet #46 가을 초원·Sheet #47 고지대 흙돌·Sheet #48 고대 석회 성소·Sheet #49 수정 동굴 · 전 **25/25 = 100%** 타일 바닥 완결 · 누적 **96종** · `sw.js v59`)·NPC/보스 초상화 즉시 디코딩(`loading="eager" decoding="sync"`)·서장 요약 다크 시네마 레터박스 정비 (Round 45)
- **실플레이 진단 항목 (`390×844` KO/EN 오픈월드 8종 바이옴 타일 2×2 감사 & NPC 대화 전환 점검)**:
  1. `public/dia-assets/world/tiles/` 잔여 6종(`field_sand_path`·`field_snow_ground`·`field_autumn_grass`·`field_earth_cobble`·`sanctuary_stone`·`crystal_cavern`)에 직사각형 그리드 이음매와 과도한 시안 발광이 남아 있음.
  2. NPC 대화창(`1/5 → 2/5` 화자 전환)에서 `QuestNpcBust`가 `decoding="async"`만 사용해 화자 교체 직후 1프레임 암전(빈 상자)이 간헐 노출됨.
  3. `StoryCinematicOverlay`의 `PrologueRecapOverlay`가 16:9 웹툰 컷신 위에 하단 텍스트를 직접 중첩하고, `EpisodeStoryIntroCard`에 `rounded-md` 잔존.
- **에셋 생성 (Google Flow `Nano Banana 3`, `2K`, 사고 수준 `높음`, `1:1`)**:
  - **Sheet #44**: `field_sand_path.webp` (`512×512` Quilted, `46.9 KB`, `quilt=(4.58, 4.30)`) — 따뜻한 황금 모래·테라코타 흙길·디딤돌
  - **Sheet #45**: `field_snow_ground.webp` (`512×512` Quilted + 8% 쿨 매트 그레이딩, `lum=216.4`, `quilt=(1.27, 1.44)`) — 부드러운 눈더미·서리 조약돌 설원
  - **Sheet #46**: `field_autumn_grass.webp` (`512×512` Quilted, `53.2 KB`, `quilt=(3.60, 3.62)`, `lum=130.5`) — 황금·올리브 가을 초원 + 단풍잎
  - **Sheet #47**: `field_earth_cobble.webp` (`512×512` Quilted, `66.1 KB`, `quilt=(6.28, 6.84)`, `lum=96.4`) — 고지대 다진 흙·자연석
  - **Sheet #48**: `sanctuary_stone.webp` (`512×512` Quilted, `49.6 KB`, `quilt=(7.62, 4.70)`) — 따뜻한 고대 석회암 신전 판석 + 소용돌이 조각·이끼
  - **Sheet #49**: `crystal_cavern.webp` (`512×512` Quilted, `44.7 KB`, `quilt=(5.83, 3.26)`, `lum=79.2`) — 네온 발광 제거·매트 슬레이트 청록 지하 동굴 판석
  - **전 25/25 = 100% 완결 증명**: 16종 에피소드 아레나 바닥 + 무지개 동산 바닥 + 8종 오픈월드 바이옴 바닥 **전수 2×2 컨택트 시트 육안 검증 통과 (그리드/거울 이음매 0건)!**
- **주요 코드 수정 내역**:
  1. `src/quest/components/QuestSpriteIcon.tsx` (`QuestNpcBust`) & `src/quest/components/StoryCinematicOverlay.tsx` (`BossBottomDialogueBox`): `loading="eager" decoding="sync" fetchPriority="high"` 적용으로 화자 전환 암전 제거.
  2. `src/quest/components/StoryCinematicOverlay.tsx`: `PrologueRecapOverlay` 전용 하단 다크 시네마 레터박스 통일 및 `EpisodeStoryIntroCard` `rounded-sm` + `font-mono` 정비.
  3. `public/sw.js`: 캐시 버전 `v59` 승격.
- **검증**: `./node_modules/.bin/tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844`(KO/EN) + `1280×800` 필드·대화 초상화 즉시 표시·엘윈 기지마을(초원+사암광장+모래길 통합) 전수 시각 검증 통과 (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `errs=0`, `404=0`).


---

## 🏁 최종 11시간 마라톤 회귀 검증 및 종료 보고 (`2026-12-27 21:35 ~ 2026-12-28 07:47 KST` · 총 45 라운드 완결)

### 1. 최종 정량 지표 요약
- **총 완료 라운드 / 로컬 커밋**: **45 라운드** (`a4d5db32` ~ `b57475ef`, 원격 `git push` 미실행 · 사용자 수동 푸시 대기)
- **스코프 격리 준수**: 오직 `/game` 전용 영역(`game.html`, `src/quest/**`, `src/dia/**`, `public/dia-assets/**`, `public/quest-assets/**`, `public/sw.js`)만 수정 — `/stone.html`, `/card.html`, `/index.html`, `/dia.html`, `/book.html`, `/webtoon.html`, 110종 미니게임 및 공용 비-`/game` 컴포넌트 **0건 수정**
- **Google Flow `Nano Banana 3` (`2K`, 사고 수준 `높음`) 신규·교체 에셋**: 총 **96개 에셋** (49개 2K Flow 시트, 캐시 버전 `public/sw.js` `v59`)
  - **전 25/25 (100%) 타일 바닥 심리스 교체 완결**: 16/16 에피소드 아레나 바닥 + 1/1 무지개 동산 바닥 + 8/8 오픈월드 바이옴 바닥(초원·마을 조약돌·사막 모래길·겨울 설원·가을 초원·고지대 흙돌·고대 석회 성소·수정 동굴) 전수 2×2 무봉제 검증 완료
  - **보스/캐릭터 에셋**: 누락 보스 8×3 스프라이트 시트 5종 전수 제작(정적 에셋 404 **0건** 달성) + 보스 상반신 초상화 6종 + 카단 스킨 초상화 3종
  - **전투/시네마틱 VFX & HUD**: HUD/픽업/오라/타격/투사체/빔/봉인/초승달 베기/아스트롤라베 차원문/액트 금빛 필리그리/승리·패배 문장 등 40+종
  - **환경/배경/소품**: 엘윈마을 일출 타이틀 키아트 1종 + 5대 독립 시설 2K 파노라마(대도서관·극장·라스트워·로열 오락실·슬라임 스타디움) + 대도서관/선술집/오픈월드 3D 디오라마 소품(분수·오벨리스크·석조 아치 등)
- **모바일 UX & 다국어 완성도**:
  - 전 화면/모달/독립 시설 터치 타깃 `44×44px` 이상 100% 보장, 가로 오버플로우 0건, 가로모드(`844×390`) 채팅↔MP 오브 충돌 해소 및 에피소드 제목 폭 복구
  - 한·영(`?lang=ko` / `?lang=en`) 100% 정합: 84종 룬어 영문 `highlightEn` 완비, `실리아`/`Celia` 전수 통일, `디아블로 II`/`Diablo II` 통일, PC `클릭`/`Click` → `터치`/`Tap` 전수 통일, 런타임 컬러 이모지 0건
  - P0 첫 진입 `ActFloralTitleBanner ↔ bossCutin` HUD 소실 데드락 해결, 실내 진입 시 탈것(선박/말 등) 자동 하차, 2줄 상용 보스 HP 바 및 전투 콜아웃 수직 레인 분산, NPC/보스 초상화 즉시 디코딩(`loading="eager" decoding="sync"`)

### 2. 최종 회귀 검증 통과 결과 (`2026-12-28 07:42~07:45 KST`)
1. **TypeScript 타입 체크**: `./node_modules/.bin/tsc --noEmit` → **0 errors**
2. **프로덕션 빌드**: `vite build && node scripts/post-build.js` → 성공 (`dist/` + `public/sw.js v59` 반영)
3. **정적 에셋 전수 감사**: `src/quest/**` + `src/dia/**` 정적 에셋 참조 **471건 전수 검사 → `missing = 0`**
4. **7대 뷰포트 × 7대 라우트 × 한/영 실브라우저 회귀 매트릭스 (총 46개 케이스)**:
   - 대상 뷰포트: `360×740`, `375×812`, `390×844`(3D 필드·엘윈 기지마을·선술집·EP 10 아레나 보스·2D 클래식), `430×932`, `844×390`(가로모드), `768×1024`(iPad), `1280×800`(데스크톱) + 6대 독립 시설(`/quest-library`, `/quest-cinema`, `/quest-cinema?mode=concert`, `/quest-lastwar`, `/quest-slot`, `/quest-slime-race`)
   - 결과: **46/46 전수 통과** (`ovfX=false`, `smallCount=0`, `koLeak=[]`, `emojis=[]`, `chatOverlapsMp=false`, `bossTruncated=false`, `bad404=0`, 앱 런타임 에러 **0건**)
5. **공식 전투 밸런스 회귀 검증 (`--mode=smoke`)**:
   - 명령: `DIA_TEST_URL=http://127.0.0.1:3000/game node scripts/run_dia_balance_test.mjs --mode=smoke`
   - 결과: **12 / 12 VICTORY** (`35.9s`, `r0_afk` 4/4 · `r1_target` 4/4 · `r2_full` 4/4, 성기사·원소술사 EP 4·10 전승) — 기존 21시간 검증 전투 밸런스 및 `localStorage` 세이브 호환성 **100% 무손상 확인**.


---

## 추가 개선 — `2026-12-28 07:57 KST` | 시그니처 `AI Auto` 룬스톤 이미지 버튼 교체 (2K 나노바나나3)
- **요청/목표**: `/game`의 핵심 정체성인 AUTO 버튼을 일반 룬스톤(OFF, 정지) ↔ 푸른빛 발광 룬스톤(ON, 회전) 이미지 버튼으로 업그레이드하고, 중앙에 `AI Auto` 텍스트가 회전 없이 고정 표시되도록 개선.
- **Google Flow `Nano Banana 3` (`2K`, 사고 수준 `높음`) 생성 에셋**:
  - `public/dia-assets/ui-vfx/btn_ai_auto_off.webp` (`384×384` RGBA 투명 WebP) — 고대 조각 회색 룬스톤 원반
  - `public/dia-assets/ui-vfx/btn_ai_auto_on.webp` (`384×384` RGBA 투명 WebP) — OFF 룬스톤을 레퍼런스로 동일 석조 실루엣·12각 룬 문양에 선명한 사파이어-시안 푸른 발광을 입힌 활성 룬스톤
- **구현 내역**:
  - `src/dia/diaUiVfxAssets.ts`: `btn_ai_auto_off`, `btn_ai_auto_on` 키 등록
  - `src/quest/components/QuestAiAutoButton.tsx`: 필드/마을(`quest-auto-toggle`)과 탑/아레나/공성전(`arena-auto-btn`) 공용 원형 룬스톤 이미지 버튼 컴포넌트 신설 (`64×64px` 모바일 / `68×68px` 데스크톱, 마운트 시 양 이미지 프리로드로 0ms 전환, ON 시 룬스톤 이미지만 `5.5s linear` 회전 + 사파이어 오라, 중앙 `AI Auto` 텍스트는 형제 레이어로 고정 비회전, `prefers-reduced-motion` 존중, EP 1 잠금 배지 유지)
  - `src/quest/QuestApp.tsx`, `src/quest/components/QuestArenaOverlay.tsx`: 기존 사각/점선 AUTO 버튼을 `<QuestAiAutoButton>`으로 교체 및 미사용 아이콘 import 정리
  - `public/sw.js`: 캐시 버전 `v60-20261228-ai-auto-runestone` 갱신
- **검증**: `./node_modules/.bin/tsc --noEmit` 0 errors, `npm run build` 성공, Playwright 모바일(`390×844`, KO/EN 필드·아레나 OFF/ON) 및 데스크톱(`1280×800`, OFF/ON) 실플레이 스크린샷 시각 검증 통과(`imgLoaded=true`, OFF 정지 / ON 회전, `AI Auto` 텍스트 고정 비회전, `ovfX=false`, 앱 에러 0건, 404 0건). 로컬 커밋 전용(`git push` 미실행).


---

## 추가 개선 — `2026-12-28 08:56 KST` | 25분 집중 트리플AAA(AAA) 액션 RPG 전면 업그레이드 (전투 타격감·오디오·2.5D 조명·HUD 통일·나노바나나3 2K 4종)
- **목표**: 전투 밸런스 수치를 단 1%도 변경하지 않고, `/game`의 전투 타격감(Juice)·오디오·2.5D 분위기/조명·HUD 시각 통일성·보스/콤보/전리품 연출을 트리플AAA 액션 RPG 수준으로 일괄 격상.
- **Google Flow `Nano Banana 3` (`2K`, 사고 수준 `높음`) 생성 에셋 (4종, 제로 헤일로 투명 WebP)**:
  - `public/dia-assets/ui-vfx/ui_orb_bezel_hp.webp` (`360×287`) — 천사 날개·루비 보석 세공 HP 오브 금속 베젤
  - `public/dia-assets/ui-vfx/ui_orb_bezel_mp.webp` (`360×293`) — 쌍룡·사파이어 보석 세공 MP 오브 금속 베젤
  - `public/dia-assets/ui-vfx/ui_boss_slash_crest.webp` (`361×280`) — 보스 조우 쌍검·날개 진홍 보석 문장
  - `public/dia-assets/ui-vfx/ui_rampage_sss_crest.webp` (`280×280`) — S/SS/SSS 램페이지 황금 월계 별 훈장
- **핵심 구현 내역**:
  1. **전투 오디오 & 히트스톱·카메라 반동 (`src/quest/audio.ts`, `src/quest/arenaEngine.ts`, `src/dia/diaArenaSkillsBridge.ts`, `src/dia/diaBossPatternsPatch.ts`)**:
     - 기존 영구 음소거·누락 키(`hit`/`slash`/`parry`)로 무음에 가까웠던 전투음을 저역 서브떰프·피치 랜덤화(±12%)·동시발음 덕킹·쿨다운 스로틀을 갖춘 11종 절차적 WebAudio Foley(`hit`/`crit`/`kill`/`hurt`/`parry`/`slash`/`dash`/`boss_roar`/`loot_pickup`/`level_up`/`potion`)로 부활.
     - 치명타(`22ms`)·엘리트(`36ms`)·보스(`65ms`) 마이크로 히트스톱(`speedMult > 1` 및 `prefers-reduced-motion` 자동 바이패스), 방향성 카메라 반동(`__diaCamKickX/Y`), 피격/치명타 플래시, 데드 셰이크 버그 수정(`shakeTimer`→`triggerShake`), 32-링버퍼 바닥 전투 데칼, 드롭 포물선 2단 바운스(`spawnAt`/`arcHeight`), 스킬 시전 이벤트(`snshero:dia-skill-cast`) 추가.
  2. **2.5D 아레나·오픈월드 동적 조명·데칼·스파크·분위기 (`src/dia/arenaQuarterViewPatch.ts`, `src/dia/quarterViewPatch.ts`)**:
     - 아레나: 아이소메트릭 바닥 전투 데칼 5종(`scorch`/`frost`/`blood_rune`/`lightning`/`poison`), 포물선 드롭 바운스+고등급 착지 충격파 링, 속도 방향성 가산 스파크 스트릭, 플레이어/투사체/보스 동적 가산 광원 풀, 바이옴 부유 엠버/반딧불/눈/재 입자, 보스전 심홍/자수정 무드 비네트, 치명타 2패스 탄성 팝인 & 밀집 분산 데미지 타이포그래피.
     - 오픈월드: 야간·황혼·실내 플레이어/모닥불/가로등/NPC 동적 가산 광원 풀, 바이옴 깊이 비네트, 비(빗줄기+물결)·바람·반딧불이·꽃잎 대기 연출, 오픈월드 3단 대시 잔상, 반투명 다크 옵시디언 그라데이션 네임플레이트.
  3. **AAA HUD·액체 오브·보스 컷인·콤보·루트 토스트·스플래시 (`src/quest/quest.css`, `src/dia/diaRpg.css`, `src/quest/components/QuestBottomHud.tsx`, `src/quest/components/QuestTopLeftHudCard.tsx`, `src/quest/components/QuestArenaOverlay.tsx`, `src/quest/components/QuestModals.tsx`, `src/quest/QuestApp.tsx`, `src/dia/diaRpgState.ts`, `src/dia/DiaLootToastStack.tsx`, `src/dia/DiaRpgOverlay.tsx`, `src/dia/diaUiVfxAssets.ts`, `public/sw.js`)**:
     - 플로팅 인게임 HUD 전역(좌상단 상태카드·공성/웨이브 배너·보스 HP바·`?`/`X`·로딩 스플래시)을 다크 옵시디언·앤티크 골드 ARPG 테마로 통일(양피지 모달 유지).
     - 이중 파도 물결·상승 기포·물약 복용 플래시 링·나노바나나3 천사날개/쌍룡 베젤이 결합된 HP/MP 오브 + 30% 이하 저체력 심박 비네트.
     - 스킬 핫바·회피 질주 시계방향 원형(`conic-gradient`) 쿨다운 스윕·시전 리플·준비 광택 글림 + 단조 석재 소켓.
     - 전 아레나/필드 보스 HP바 잔상 데미지(Ghost-damage) 트레일 바 + 액트/일반 보스 시네마틱 조우 컷인(`ui_boss_slash_crest`) + 레벨업 황금 빛기둥 배너 + `C~SSS` 킬 콤보/램페이지 미터(`ui_rampage_sss_crest`) + 유니크/세트/룬/희귀 전리품 획득 토스트 스택(`DiaLootToastStack`) + 스테이지 클리어 승리 문장 장식.
     - `public/sw.js` 캐시 버전 `v61-20261228-aaa-upgrade` 갱신.
- **검증**: `npx tsc --noEmit` 0 errors, `npm run build` 성공(19.7s), 라이브 브라우저 데스크톱(`1280×800` KO 마을·아레나) 및 모바일(`390×844` KO/EN 마을·아레나) 실플레이 스크린샷 전수 검증 통과(`scrollWidth <= innerWidth`, JS 에러 0건, 게임 에셋 404 0건, 영문 모드 한글 누출 0건, 라이브 QA 4건 픽셀 보정 후 재빌드 완결). 로컬 커밋 전용(`git push` 미실행).


---

## 추가 개선 — `2026-12-28 09:08 KST` | iOS 보스 BGM 재생 제한 회피 + 모바일 상단 캐릭터 HUD 간략화/터치 상세 팝오버
- **문제 1 (iOS 보스 출현 시 BGM 무음)**: 기존 `QuestAudioManager.syncBgmTrack()`이 보스 출현 등 트랙 전환마다 기존 `HTMLAudioElement`를 폐기하고 `new Audio()`를 새로 생성해 iOS Safari 요소별 자동재생 제한(`NotAllowedError`)에 걸려 무음으로 고착되던 문제.
  - **해결**: `src/quest/audio.ts` · `src/quest/QuestApp.tsx`에서 단일 영구 `HTMLAudioElement` 동기 언락·재사용 + 데스크톱/안드로이드 볼륨 페이드 전환 + iOS `NotAllowedError`/정지/클록 프리징 감지 시 사전 예열된(`warmOstTrack`) 보스 OST를 언락된 `AudioContext` + `GainNode` 볼륨 크로스페이드(`playBgmViaWebAudio`, 1트랙 버퍼 상한)로 즉시 자동 전환 + 패시브 제스처/탭 복귀 자동 복구(`ensureBgmResumed`).
- **문제 2 (모바일 상단 캐릭터 정보창 화면 과점유)**: 모바일(`< 640px`)에서 2줄 캐릭터 정보창 + 접속자/날씨 2번째 행이 상단 영역을 과도하게 가리던 문제.
  - **해결**: `QuestTopLeftHudCard.tsx` · `QuestApp.tsx` · `QuestArenaOverlay.tsx` · `quest.css`에서 모바일 기본 상태를 1줄 `44px` 요약 바(`[초상화] Lv.N · EP N · 골드 ▾`)로 압축하고 접속자/메뉴와 단일 상단 행에 정렬, 터치 시 하단 오브와 1:1 일치하는 실시간 `HP/MP`·전투 스탯·4원소 저항·전체 지역/파티/날씨·`인벤토리/스킬` 바로가기를 담은 상세 팝오버(`quest-hud-detail-popover`) 표시.
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `360×740`·`390×844`(KO/EN 필드·아레나)·`1280×800` 스크린샷 육안 검증 및 iOS UA 보스 출현 `NotAllowedError` → Web Audio `GainNode` 폴백 실측 통과(`audioConstructedForBgm=1`, `webAudioLongSourcesStarted=1`, `ovfX=false`, `koLeak=[]`, `errs=0`, `404=0`). 로컬 커밋 전용(`git push` 미실행).


---

## 추가 개선 — `2026-12-28 10:14 KST` | 픽셀 모드 캐릭터 진행방향 응시 불일치 버그 수정
- **원인 & 조치**:
  1. `public/pixel-assets/quest-assets/snshero/hd-sprites/kadan_8x3.png`: Row 0(걷기 8프레임 전체)과 Row 1(공격 0·7번 프레임)이 좌측을 보고 있어 우측 이동 시 뒷걸음질치듯 반대편을 보던 현상을 전 24프레임 우측 통일(`32×32` 픽셀 블록 유지)로 수정하고, `src/dia/diaGraphicsMode.ts` (`pxv=32v3`) 및 `public/sw.js` (`v63-20261228-pixel-facing`) 캐시를 갱신.
  2. `src/quest/types.ts`, `src/quest/engine.ts`: `CharacterActor`/`CompanionActor`에 `facingLeft`를 도입(`updateActorFacingFromDelta`)해 2D 클래식·실내(기지마을/선술집/도서관) 대각선·수직 이동 시에도 수평 응시 방향이 어긋나지 않도록 교정.
  3. `src/dia/quarterViewPatch.ts`: 3D 쿼터뷰에서 제자리 공격(`animState === 'atk'`) 시에도 목표 방향으로 `facingLeft`를 즉시 동기화.
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` `3D 픽셀` & `2D 클래식 픽셀` 우/좌/좌하단 이동 스크린샷 시각 검증 통과(에러 0건, 404 0건). 로컬 커밋 전용(`git push` 미실행).


---

## 긴급 버그 수정 — `2026-12-28 10:56 KST` | `/game?lang=ko` 캐시 초기화(신규 방문) 순환 데드락 해제
- **증상**: `snshero.com/game?lang=ko` 및 로컬에서 캐시·스토리지 초기화 후 첫 진입 시 하단 HUD·대사·튜토리얼이 모두 뜨지 않고 캐릭터와 게임 진행이 완전히 멈추는 현상.
- **원인 & 조치**:
  - `src/quest/QuestApp.tsx`: `<ScarecrowTutorialOverlay>`의 `!hud?.bossCutin` 조건 제거(기존 `!tutorialMode` 기반 `<NpcDialogueOverlay>`, `<BossBottomDialogueBox>`, `uiOverlayPaused`와의 순환 데드락 완전 해소), 튜토리얼 2단계 스포트라이트 중 `<QuestBottomHud>` 표시 유지, 튜토리얼 종료 후 `SantaGoblinEventModal`·`ActFloralTitleBanner`·`NpcDialogueOverlay` 중첩 방지 가드 보강.
  - `src/quest/engine.ts`: `triggerArenaForCurrentStage()` 호출 시 잔여 `activeChoice`/`bossCutin` 정리 및 `storyNpcTalked = true` 동기화.
  - `public/sw.js`: 캐시 버전 `v64-20261228-tutorial-deadlock-fix` 갱신.
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright 신규(무스토리지) 컨텍스트 `390×844` KO/EN에서 튜토리얼 완주→타워 진입 및 튜토리얼 건너뛰기→대사 `1/5..5/5`→타워 자동 진행 전수 통과(`errs=0`, `404=0`). 로컬 커밋 전용(`git push` 미실행).


---

## 버그 수정 — `2026-12-28 13:34 KST` | 액트 클리어 웹툰 슬라이드쇼 중 자동모드 백그라운드 진행 차단
- **증상**: 액트 3(EP 30) 클리어 후 웹툰 요약 슬라이드쇼(`ActSummaryWebtoonModal`)를 감상하는 동안 AUTO 모드가 꺼지지 않은 상태에서 캐릭터가 백그라운드로 이동·전투를 진행하던 문제.
- **원인 & 조치**:
  - `src/quest/QuestApp.tsx`: `uiOverlayPaused` / `playfieldDisabled` / `onKeyDown`에 `pendingActSummary`, `isActFloralBannerVisible`, `whirlwindReq`, `ep4ModalOpen`, `showSantaEventModal`, `showPwaGuide` 추가 및 `handleNextStage`에서 `dismissStageClearBanner()` 직전에 `setUiOverlayPaused(true)` 동기 호출.
  - `src/quest/engine.ts`: `loop()`에서 `this.uiOverlayPaused`일 때 `update(dt, now)` 실행 차단(피어/애니메이션/렌더만 유지), `runAutoPlayAI()` 가드 추가, 일시정지 진입 시 키·조이스틱·이동 경로 초기화.
  - `public/sw.js`: 캐시 버전 `v65-20261228-act-summary-pause` 갱신.
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright EP 30 클리어 → 웹툰 슬라이드쇼 표시 4.5초 동안 이동 0px(`movedDuringWebtoon=false`, `errs=[]`) 및 액트 4(EP 31) 자동모드 재개 확인. 로컬 커밋 전용(`git push` 미실행).


---

## 추가 개선 — `2026-12-28 14:02 KST` | 야생동물 비행·서식지 슬롭 수정, 대형 태양·달 크기/주기 보정 및 로딩 직후 2D 플래시 제거
- **수정 내역**:
  1. `src/dia/diaLivingWorldWildlife.ts`: `air_butterfly` 0번 슬롭 프레임 배제(`[1, 2, 3, 2]` 측면 프레임 순환), 나비/파랑새/갈매기 지형·바이옴 분리(나비 바다·실내·위험 지역 진입 원천 차단), 3D 아이소메트릭 화면 수평 속도(`vx - vy`) 기준 응시 방향 계산 및 새 날갯짓-활공 시퀀스 보정, `seededRand` 무부호 범위 교정, 태양·달 크기 대폭 확대(모바일 `168px` / 데스크톱 `230px`) 및 표정·부유·낮밤(`360s`) 애니메이션 감속.
  2. `src/dia/quarterViewPatch.ts`: 지평선 태양·달을 지형 패스(Pass 1) 전에 그려 아이소메트릭 지평선 뒤 자연 가림 적용, `preloadDiaXmasAssets()` 추가.
  3. `src/dia/diaZeldaWorldAssets.ts`, `src/dia/diaUiVfxAssets.ts`, `src/quest/assets.ts`, `src/quest/engine.ts`, `src/quest/QuestApp.tsx`, `public/sw.js`: 젤다 지형 타일/프롭·건물·탈것·핵심 8×3 시트를 로딩 화면 완료 전 일괄 선디코딩하고 `attachCanvas` 동기 렌더 완료 후 로딩 화면을 해제해 구버전 2D 이미지·블랙 프레임 플래시 원천 제거(`sw.js` `v66-20261228-wildlife-sky-preload`).
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright 스로틀링 첫 진입(`t=0ms`/`t=500ms`) 2D 플래시 `0건` 및 모바일(`390×844` KO)·데스크톱(`1280×800` EN) 대형 태양/달 지평선·해안 야생동물 육안 검증 통과(`errs=0`). 로컬 커밋 전용(`git push` 미실행).


---

## 버그 수정 — `2026-12-28 16:08 KST` | 전체 화면 광고 닫기 버튼 미표시 및 게임플레이 중 무단 비네트 차단
- **원인 & 조치**:
  1. `src/quest/QuestApp.tsx`: 수동 사망 5초 카운트다운 후 무동의 자동 `requestQuestReviveAd()` 호출 제거(명시적 버튼 클릭 시에만 실행).
  2. `src/quest/quest.css`, `game.html`: 활성 H5 전체 광고(`snshero-h5-ad-active`)의 강제 `top`/`height`/`max-height` 클리핑 제거 및 `touch-action: auto` 보장(`game.html` `touch-action: none`은 `#quest-root`로 격리), 비상 닫기 버튼(`.snshero-h5-rescue-close-btn`) 스타일 추가.
  3. `src/quest/services/h5RewardedAds.ts`, `src/quest/components/QuestAdSenseShell.tsx`: 전체 광고 시 최상위 `44px+` `[✕ 광고 닫기]` 복구 버튼 마운트(`adViewed` 미충족 조기 종료 시 보상 미지급 원칙 준수) + `MutationObserver`/`hashchange` 기반 플레이 중 무허가 `#google_vignette`/고정 광고 즉시 제거(`dismissUnwantedGameplayVignettes`). `public/sw.js` `v67-20261228-ad-close-rescue` 갱신.
- **검증**: `tsc --noEmit` 0 errors, `npm run build` 성공, Playwright `390×844` 사망 무광고 확인·닫기 없는 전체 광고 비상 닫기 복구·강제 비네트 자동 제거 전수 통과(`errs=0`). 로컬 커밋 전용(`git push` 미실행).
