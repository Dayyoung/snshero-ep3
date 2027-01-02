# SNSHero Roblox 2.5D (HD-2D) 액션 RPG 컨버전 마스터 플랜

- **문서 버전**: v1.0 (2026-12-30)
- **상위 의도서**: [`docs/intent/roblox-25d-rpg-master.md`](../../docs/intent/roblox-25d-rpg-master.md)
- **작업 브랜치 및 격리 원칙**: `dev` 브랜치 전용 · 로블록스 모든 산출물은 `roblox/` 하위에 완전 격리 · 기존 웹 소스(`src/`, `public/`, `game.html` 등) 읽기 전용 참조(수정 0건) · 원격 자동 `git push` 금지
- **출시 모델 (v1.0)**: **100% 무료(Zero Robux · Zero P2W)** · 글로벌 영어 기본(`en`) + 한국어(`ko-kr`) 로컬라이제이션 · 모바일(스마트폰·태블릿) & PC 동시 지원 · Roblox 독립형 `DataStore` (외부 웹사이트 링크·외부 계정 연동 없음)

---

## 0. 의도서 준수 매트릭스 및 사전 환경 점검 결과

### 0.1 의도서(Intent) ↔ 설계 매핑 검증
| 항목 | 확정 요구사항 | 본 마스터 플랜 반영 위치 |
|---|---|---|
| **목표 (Why)** | HD-2D 하이브리드(3D 월드 + SNSHero 2D 스프라이트/VFX/아이콘/OST 재활용) 기반 글로벌 멀티플레이 2.5D ARPG 구축 및 신규 고객확보 채널 확보 | §1 전체 아키텍처, §2 에셋 분류, §3 파이프라인 |
| **대상 (Who)** | 로블록스 글로벌 모바일·PC 유저 (영어 기본 + 한국어 지원), 마을·필드·보스·타워 협동 유저 | §1.3 협동 구조, §1.5 한·영 i18n, §1.6 모바일/PC 입력 |
| **v1.0 범위** | 엘윈 마을(공유 허브) + Act 1 필드/던전 + 재상 루시안 보스 협동 + 보스 근처 타워모드 근접 합류 협동 + 바바리안/소서리스/아마존 3직업 + 드랍/장비/물약/DataStore | §5.2 Phase 1 (WP-1.1 ~ WP-1.10) |
| **Out of Scope (v1.0 제외)** | Act 2~4, 나머지 5직업, 룬워드/세트 전체·공성전·콜로세움·용병·마을경영·110종 미니게임, 캐릭터·몬스터 3D 모델링/리깅, Robux 수익화, 웹 계정 연동 | §5.3 Phase 2~4 로드맵 분리 / 3D 캐릭터·외부연동 영구 제외 |

### 0.2 실시간 MCP · 로컬 도구 점검 현황 (2026-12-30 실측)
| 점검 대상 | 현재 상태 | Phase 0 착수 전 필요 조치 |
|---|---|---|
| **Git 작업 트리** | `dev` 브랜치, `origin/main`(`14adef94`)과 최신 동기화 완료 (`src/`·`public/` 미수정) | `roblox/` 하위에만 파일 생성·커밋 |
| **`Roblox_Studio` MCP** | 연결 정상 (`Edit` 모드, 메모리 494MB). **주의: 현재 열린 플레이스가 기존 타 게임 `블루홀 : 풍선 파티 (placeId: 120297962590745)`임** | **필수**: 기존 플레이스 보호를 위해 SNSHero 전용 **신규 빈 플레이스(Experience)** 생성·오픈 후 착수 |
| **Roblox MCP 권한** | `asset:read`, `asset:write`, `universe-datastores.*`, `memory-store.*` 허용됨 / `upload_directories: []` (비어 있음), `universe.localization:read/write` 미허용 | **필수**: 신규 플레이스 생성 후 MCP 권한에서 `roblox/build/upload_ready` 폴더를 `upload_directories`에 승인, Game Settings → Security → `Enable Studio Access to API Services` 활성화 |
| **`blender_blender` MCP** | 연결 정상 (`status: ok`). **주의: 현재 미저장 씬(`VTuberCam`, `Mouth_f2_tongue` 등 기존 작업물)이 열려 있음** | **필수**: 기존 작업물 저장/종료 후 SNSHero 전용 새 `.blend` 씬으로 전환 (절대 `read_factory_settings()` 호출 금지) |
| **로컬 CLI 도구** | `python3`, `dwebp`, `cwebp`, `ffmpeg`, `sips`, `blender`, `node` 모두 설치됨 / `rojo`, `rokit`, `selene`, `stylua` 미설치 | 2D 변환(`dwebp`/`ffmpeg`/`python3`) 즉시 가능. Luau 스크립트는 `roblox/src/` Git 원본 유지 + `Roblox_Studio` MCP(`execute_luau`/`multi_edit`) 동기화 (선택적으로 Rojo 도입 가능) |

### 0.3 Roblox 공식 `2.5d-demo` 및 2026 최신 API 핵심 조사 결과
Roblox 공식 샘플(`Roblox/resources/experimental/2.5d-demo`)과 `Roblox_Studio` MCP(`list_roblox_skills`, `get_best_practices`)를 교차 검증한 결과, 설계에 반드시 반영해야 하는 **5가지 결정적 기술 팩트**를 확인했다.

1. **`AnimatedImage` / `AnimationPlayer` 모바일 미지원(Early Access) 및 미러링 제약**:
   - 공식 `2.5d-demo`의 `AnimatedSprites/init.luau` 및 `README.md` 실측 결과, **`AnimationPlayer`는 Early Access 기능으로 현재 모바일 앱 및 일부 빌드에서 동작하지 않으며**, 좌우 미러링(`mirror`)을 런타임에 지원하지 않는다.
   - **결정**: 공식 데모와 동일하게 `engineTakesClips()` 런타임 프로브를 두고, **전 플랫폼(모바일·PC·콘솔) 공통 기본 렌더러로 `BillboardGui` / `Lit Quad(MeshPart + SurfaceAppearance)` 기반 `ImageRectOffset`/`ImageRectSize` 플립북 엔진**을 구축한다(음수 `ImageRectSize.X`로 텍스처 중복 없이 좌우 반전 가능). 데스크톱에서 `AnimationPlayer`가 가용할 때만 `.aseprite` 기반 `AnimatedImage`를 점진적 향상(Progressive Enhancement) 옵션으로 활성화한다.
2. **`Orthographic` 카메라는 Studio Beta 전용 (퍼블리시 게임 미지원)**:
   - `get_best_practices(area="camera")` 및 공식 `2.5d-demo`의 `CameraFrame/init.luau` 확인 결과, 직교 투영(`Enum.ProjectionType.Orthographic`)은 Studio 베타 전용이며 출시된 게임에서 사용할 수 없다.
   - **결정**: 공식 `2.5d-demo`와 동일하게 **좁은 시야각(`FOV 24°~28°`) 고정 원근(Perspective) 카메라 + 원거리 배치(`distance 65~78 studs`) + `DepthOfFieldEffect` 틸트시프트 미니어처 포커스**로 HD-2D 원근 압축감을 구현한다.
3. **Server Authority (`Workspace.AuthorityMode = Enum.AuthorityMode.Server`) 필수 규칙**:
   - `rbx-server-authority` 스킬 규격상 모든 게임플레이 시뮬레이션은 `ReplicatedStorage/Simulation` 단일 진입 모듈의 `RunService:BindToSimulation()` 안에서만 실행된다.
   - 변경되는 게임플레이 상태는 Luau 변수가 아닌 **예측 인스턴스(`HumanoidRootPart`, 몬스터 `RootPart`)의 Attribute**에 저장(인스턴스당 최대 64개, 키·문자열 값 50자 제한; `Player` 객체 Attribute는 롤백 불가이므로 시뮬레이션 상태 저장 금지).
   - 시뮬레이션 내부에서 금지된 작업(`Humanoid.Health` 수정, `Destroy()`, `RemoteEvent`, `Sound/AudioPlayer`, `Transparency`/`Color`)은 Attribute 기록 후 **서버 `RunService.PostSimulation`** 및 **클라이언트 `RunService.RenderStepped`**로 엄격히 분리한다.
4. **Input Action System (`InputContext` / `InputAction` / `InputBinding`) + `PreferredInput`**:
   - 구형 `ContextActionService` 및 `UserInputService.TouchEnabled` 분기 금지.
   - 서버가 각 `Player` 하위에 단일 `InputContext("GameplayContext")`를 생성해 키보드·마우스(`KeyCode`), 게임패드(`KeyCode`), 모바일 터치(`UIButton` 링크)를 단일 `InputAction`으로 통합하고, UI 프롬프트 및 터치 클러스터 표시는 `UserInputService.PreferredInput`으로 전환한다.
5. **신규 Audio API · RTBF 자동 준수 DataStore · Party API**:
   - 오디오는 `AudioPlayer` + `Wire` + `AudioDeviceOutput`(2D BGM) / `AudioEmitter`(3D SFX) + `SoundService.DefaultListenerLocation`을 사용한다.
   - DataStore 키는 자동 RTBF(삭제권) 규격에 맞춰 `User_{UserId}` 패턴 + `{player.UserId}` 메타데이터를 강제한다.
   - 협동 파티는 `Player.PartyId` 및 `SocialService:GetPlayersByPartyId()`를 연동해 로블록스 파티로 함께 접속한 친구들이 자동으로 같은 보스전·타워 스테이지에 배정되도록 한다.

---

## 1. 전체 시스템 아키텍처 (System Architecture)

```mermaid
flowchart TB
    subgraph Client["Client Runtime (Mobile / PC)"]
        IAS_UI["HUD & Touch UIButton Cluster<br/>(PreferredInput + SafeArea)"]
        CAM["CameraRig & AreaMood<br/>(Narrow-FOV Fixed Perspective + DoF)"]
        SPR["HD-2D SpriteView & FxLibrary<br/>(Universal Flipbook Billboard/Lit Quad<br/>+ Optional AnimatedImage + Blob Shadow)"]
        AUD["Audio API Controller<br/>(AudioPlayer + Wire + Emitter/Output)"]
        SIM_C["Simulation Client Runner<br/>(BindToSimulation Prediction & Rollback)"]
    end

    subgraph Shared["ReplicatedStorage/Shared"]
        SIM_M["Simulation Entry Module<br/>(PlayerMovement / Combat / Projectiles /<br/>Enemies / BossAI / TowerSession / Loot)"]
        DATA["Static Tables<br/>(Classes, Skills, Items, Act1Mobs, AssetIds, I18n)"]
    end

    subgraph Server["Server Runtime (Authoritative)"]
        SIM_S["Simulation Server Runner<br/>(BindToSimulation Authoritative)"]
        POST["PostSimulation Commit<br/>(HP/Death, Destroy, Loot Spawn, UI Remotes)"]
        COOP["Co-op Director<br/>(Boss Staging + Boss-Nearby Tower Pad + Arena Pool)"]
        DS["DataStore & Leaderboard Service<br/>(User_{UserId} Session Lock + OrderedDataStore)"]
    end

    IAS_UI -->|"InputAction (under Player)"| SIM_C
    IAS_UI -->|"Replicated Input"| SIM_S
    SIM_C --> SIM_M
    SIM_S --> SIM_M
    SIM_M --> DATA
    SIM_S --> POST
    POST -->|"Attributes & Scoped Remotes"| SPR
    POST --> AUD
    POST --> COOP
    COOP --> SIM_S
    POST --> DS
```

### 1.1 HD-2D 렌더링 · 고정 카메라 · 라이팅 파이프라인

#### (1) HD-2D 듀얼패스 스프라이트 렌더러 (`SpriteView`)
- **캐릭터·몬스터·보스·NPC 표시 방식**:
  - 물리 리깅(`Humanoid` + `HumanoidRootPart`)은 `Transparency = 1`로 숨기고, `CollisionGroup = "Players"`(플레이어 간 충돌 비활성화, 지형·벽·트리거만 충돌) 및 `JumpPower = 0`(점프 버튼 자동 숨김 + 2.5D 지형 이탈 방지, 공식 `2.5d-demo`의 `Characters/init.luau` 검증 패턴)을 적용한다.
  - **Tier 1 (전 플랫폼 기본 — Mobile/PC/Console 100% 보장)**:
    - 기본 표시: `HumanoidRootPart` 발밑 `Attachment`에 부착된 카메라 대향 `BillboardGui` (`AlwaysOnTop = false`, `LightInfluence = 0.25~0.4`, `Size = UDim2.fromScale(studW, studH)`), 내부 `ImageLabel`의 `ImageRectOffset`/`ImageRectSize`로 6프레임(직업)/8프레임(몬스터·보스·NPC) 스텝 애니메이션 재생.
    - 좌우 반전: 바라보는 방향이 왼쪽일 때 `ImageRectSize = Vector2.new(-256, 256)`, `ImageRectOffset = Vector2.new((col + 1) * 256, row * 256)` 적용 → 별도 좌우 반전 텍스처 업로드 불필요.
    - 고급 라이팅 옵션(Lit Quad 모드): 캠프파이어·보스 화로·던전 광원이 중요한 구역(보스전·마을 광장)에서는 카메라 Y축 빌보드 `MeshPart` 평면 + `SurfaceAppearance`(AlphaMode `Transparency`)를 선택 적용해 엔진 실시간 광원·그림자를 자연스럽게 수신.
  - **Tier 2 (데스크톱 점진적 향상)**:
    - `engineTakesClips()` 프로브 성공 시에만 `.aseprite` 기반 `AnimatedImage` + `AnimationPlayer`로 자동 업그레이드. 실패(모바일 포함) 시 무중단으로 Tier 1 유지.
  - **발밑 그림자(Ground Contact Shadow)**:
    - 각 캐릭터·몬스터 발밑에 하향 Raycast로 지면 밀착 `Part` + 원형 소프트 블롭 `Decal` 배치 → 평면 스프라이트가 3D 바닥에 떠 보이는 현상 제거.
  - **피격/전투 피드백**:
    - 히트스톱(클라이언트 로컬 스프라이트 클럭 `0.04~0.07s` 일시 정지 + 짧은 카메라 흔들림), 피격 화이트 플래시(`ImageColor3` 보간), 크리티컬 플로팅 데미지 숫자(`BillboardGui` 풀링), `FxLibrary` 2D 스킬/보스 텔레그래프(`SurfaceGui` 바닥 장판 + `BillboardGui` 타격 VFX + 동적 `PointLight` 풀 최대 6개).

#### (2) HD-2D 액션 RPG 전용 고정 카메라 (`CameraRig` + `CameraFrame`)
- Roblox 공식 `2.5d-demo`의 `CameraRig` 구조(영역별 `CameraBounds`, `CameraDistance`, `CameraPitch`, 지수 보간 `focusRate`)를 횡스크롤(`pitch 15.9°`)에서 **디아블로/옥토패스 혼합형 HD-2D 액션 RPG 시점**으로 튜닝한다.
- **표준 카메라 파라미터 (`ViewConfig.luau`)**:
  - `ProjectionType`: `Enum.ProjectionType.Perspective` (퍼블리시 환경 100% 호환)
  - `FieldOfView`: **`26°`** (좁은 망원 렌즈로 직교에 가까운 미니어처 디오라마 느낌 확보)
  - `Pitch`: **`34°`** (엘윈 마을·필드 표준) / **`38°`** (보스전·타워모드 — 바닥 텔레그래프 장판 시인성 극대화)
  - `Yaw`: **`0°`** (고정 정면-남쪽 관측, 카메라 회전 잠금으로 2D 스프라이트 시선·방향 일관성 유지)
  - `Distance`: **`64 studs`** (필드·마을) / **`74 studs`** (보스·타워 광역 시야)
  - `LookHeight`: **`2.2 studs`**, `FocusRate`: **`8.0`** (부드러운 추적 + 포탈 이동 시 `CameraRig.snap()` 즉시 전환)
  - `DepthOfFieldEffect`: `FocusDistance = view.distance`, `InFocusRadius = 22`, `NearIntensity = 0.25`, `FarIntensity = 0.35` (과도한 블러 방지 + HD-2D 미니어처 입체감 유지; 저사양/모바일 품질 단계에서는 자동 경량화).

#### (3) 구역별 무드 라이팅 (`AreaMood` + `LookConfig.luau`)
- 공식 `2.5d-demo`의 핵심 조명 법칙 준수: **태양은 항상 씬 앞쪽-좌측(`ClockTime 15.8`, `GeographicLatitude 41.7`)에서 비춰 카메라를 향한 2D 스프라이트가 역광으로 어두워지지 않게 유지**.
- **v1.0 5대 무드 프리셋**:
  1. `ElwinTown`: 따뜻한 오후 설원·화롯가 황금빛 (`Ambient (130,135,150)`, 화로·가로등 `PointLight` 오렌지 글로우, 약한 `Bloom`).
  2. `NorthernWilds` (Act 1 필드): 맑고 청량한 북방 초원·눈길, 구름 그림자 이동(`cloud_shadow_1/2`).
  3. `RedGlassDungeon` (Act 1 던전): 어두운 흑요석 석조 + 진홍 횃불/용암 수로 반사광(`ColorCorrection` 대비 강화).
  4. `LucianSanctum` (Act 1 보스전): 붉은 유리 궁정 옥좌 + 에메랄드 독기/진홍 불꽃 대비 + 외곽 비네팅.
  5. `AbyssTower` (협동 타워모드): 보랏빛·청백색 별빛 아스트롤라베 조명, 5층 보스층마다 붉은 경고 틴트 전환.

---

### 1.2 서버 권위 멀티플레이 전투 아키텍처 (Server Authority)

- **엔진 설정**: `Workspace.AuthorityMode = Enum.AuthorityMode.Server` (자동 활성화되는 `StreamingEnabled`, `Deferred`, `NextGenerationReplication`, `UseFixedSimulation`, `PlayerScriptsUseInputActionSystem` 전제 하에 처음부터 네이티브 설계).
- **시뮬레이션 모듈 트리 (`ReplicatedStorage/Simulation`)**:
  - `Simulation` (Entry ModuleScript — 게임 전체 단일 `RunService:BindToSimulation(Simulate, Enum.StepFrequency.Hz60)` 또는 `Hz30` 바인딩)
    - `Client` (`Script`, `RunContext = Client`) → `require(script.Parent).Start()`
    - `Server` (`Script`, `RunContext = Server`) → `require(script.Parent).Start()`
    - `PlayerMovement` (이동·질주·대시/회피 I-Frame·지형 경계)
    - `Combat` (3직업 기본공격·4스킬 쿨다운·마나 소모·근접 판정·버프/오라)
    - `Projectiles` (소서리스 화염구/얼음보주·아마존 다발사격/투창·보스 5갈래 맹독탄 결정론적 이동/히트)
    - `Enemies` (필드·던전·타워 몹 어그로·추적·공격 텔레그래프·스폰 관리)
    - `BossAI` (재상 루시안 페이즈·3대 패턴 사이클·부활 서클)
    - `LootPickups` (드랍 오브젝트 근접 자동/버튼 획득 검증)
- **예측 인스턴스 Attribute 예산 관리 (인스턴스당 ≤ 64개, 이름/문자열 ≤ 50자 엄수)**:
  - `HumanoidRootPart` 핵심 Attribute (~26개 사용, 여유 38개):
    - 전투 상태: `ClassId`, `Hp`, `MaxHp`, `Mp`, `MaxMp`, `Level`, `FacingX`, `FacingZ`, `AnimState` (`idle`/`walk`/`atk`/`dead`), `AnimSeq` (공격 트리거 카운터)
    - 타이머(`time()` 기준): `DashEndsAt`, `DashReadyAt`, `GcdEndsAt`, `Skill1ReadyAt`..`Skill4ReadyAt`, `HpPotReadyAt`, `MpPotReadyAt`, `InvulnEndsAt`
    - 입력 에지 감지: `WasAtk`, `WasDash`, `WasS1`..`WasS4`
    - 세션 상태: `ZoneId`, `SessionSlot` (`0`=오픈월드, `1~4`=보스/타워 인스턴스 슬롯), `Downed`
- **시뮬레이션 외부(`PostSimulation` / `RenderStepped`) 분리**:
  - 서버 `PostSimulation`: `Hp`→`Humanoid.Health` 동기화, `Removed==true` 인스턴스 `Destroy()`, 몬스터 사망 시 서버 권위 드랍 롤 + 경험치/골드 지급 + `DataStore` 더티 플래그 마킹 + UI 알림용 `RemoteEvent` 발행(데미지 팝업, 루트 토스트, 퀘스트 갱신).
  - 클라이언트 `RenderStepped`: `AnimState`/`AnimSeq`/`FacingX` 읽어 `SpriteView` 프레임 재생, `FxLibrary` 이펙트, 히트스톱, Audio API SFX 재생.

---

### 1.3 실시간 멀티플레이 · 보스전 · 보스 근처 타워모드 협동 합류 구조

```mermaid
sequenceDiagram
    actor P1 as Player A (Boss Plaza)
    actor P2 as Player B (Nearby Boss/Field)
    participant Hub as Boss & Tower Staging Plaza
    participant Dir as Server CoopDirector
    participant Pool as Pooled Arena Slots (Same Server)

    P1->>Hub: 보스 게이트 또는 인접 타워 오벨리스크 입장 링 진입
    Hub->>Dir: RequestStage(mode="tower"|"lucian", PartyId)
    Dir-->>Hub: Open Lobby Ring (1/4, 15s 카운트다운)
    Dir-->>P2: 근접 알림 배너 + 월드 비콘 ("Player A 타워 도전 대기중 1/4 - 합류!")
    P2->>Hub: 걸어서 합류 또는 "근처 타워 합류" 원탭 버튼
    Hub->>Dir: JoinLobby(P2) -> 2/4 Ready
    Dir->>Pool: AllocateFreeArenaSlot(slotId)
    Dir->>Pool: Spawn Scaled Lucian / Tower Wave 1 (2P HP 1.65x)
    Pool-->>P1: Seamless CFrame 이동 + CameraRig.snap() + BGM 전환
    Pool-->>P2: Seamless CFrame 이동 + CameraRig.snap() + BGM 전환
    Note over P1,P2: 협동 전투 (개인 드랍 보장 · 3초 근접 부활 서클)
    Pool-->>Dir: Clear! -> 보상 지급 + Tower 계속/귀환 선택
    Dir-->>P1: Boss Plaza 복귀 (타워 랭킹 OrderedDataStore 갱신)
    Dir-->>P2: Boss Plaza 복귀
```

#### (1) 동일 서버 내 풀링 인스턴스 아레나 (Zero-Teleport-Latency Co-op)
- 한 서버 최대 **16명** 수용:
  - **공유 오픈 월드 구역**: 엘윈 마을 허브 + Act 1 북방 설원/들판 + 붉은 유리 궁정 외곽/던전 입구 + **보스·타워 공용 스테이징 광장(Red Glass Courtyard)**.
  - **풀링된 전용 아레나 슬롯 (월드 외곽 격리 좌표, `StreamingEnabled` 최적화)**:
    - `LucianArena_1` ~ `LucianArena_4` (최대 4개 팀 동시 보스전 가능)
    - `TowerArena_1` ~ `TowerArena_4` (최대 4개 팀 동시 무한의 탑 협동 가능)
  - 장점: `TeleportService`로 서버를 쪼개지 않아 **로딩 화면 없이 0.4초 페이드로 즉시 입장**, 클리어 후 같은 친구·같은 서버의 보스 광장으로 돌아와 자연스럽게 재도전·교류 유지.

#### (2) Act 1 보스 협동전 — 재상 루시안 (`Chancellor Lucian`)
- **입장 방식**: Red Glass Courtyard의 **진홍 보스 게이트 링**에 들어가면 1~4인 파티 스테이징 시작(10초 카운트다운 또는 전원 `[즉시 시작]`). `Player.PartyId`가 같은 로블록스 파티원은 1명이 입장 요청 시 자동 동반 초대 팝업 노출.
- **인원별 동적 밸런싱**:
  - `1인`: HP `1.0x`, DMG `1.0x`, 개인 드랍 기본
  - `2인`: HP `1.65x`, DMG `1.05x`, 드랍률(MF) `+15%`
  - `3인`: HP `2.25x`, DMG `1.10x`, 드랍률(MF) `+30%`
  - `4인`: HP `2.85x`, DMG `1.15x`, 드랍률(MF) `+45%`
- **전투 메커닉 (`diaActBossConfig.ts` & `diaBossPatternsPatch.ts` 100% 계승)**:
  - **패턴 1 — 독성 노바 (`Poison Nova`)**: 루시안 중심 반경 18 studs 에메랄드 독 링 1.1s 텔레그래프 후 360° 확산.
  - **패턴 2 — 5갈래 맹독탄 (`5-Way Venom Bolts`)**: 최다 어그로 대상 방향 부채꼴 5발 연사(투사체 회피/대시 통과 가능).
  - **패턴 3 — 진홍 처형 광선 (`Crimson Execution Beam`)**: 타겟 고정 직선 텔레그래프(1.25s) 후 고위력 진홍 빔 발사.
  - **협동 부활 서클**: 2인 이상 파티에서 HP 0 시 즉사 대신 `Downed` 상태(30초). 동료가 반경 5 studs 내에서 2.5초 유지하면 HP 50%로 부활(전원 Downed 시 실패 후 광장 복귀).

#### (3) 보스 근처 협동 타워모드 (`Nearby Co-op Infinite Tower`)
- **공간 배치 핵심**: **보스 게이트 바로 옆(도보 18 studs 거리)**에 보랏빛 별빛이 감도는 **고대 심연의 탑 오벨리스크(Tower Obelisk)**와 빛나는 **4인 협동 합류 링**을 배치해, 보스 사냥 전후에 유저들이 자연스럽게 시선을 두고 합류할 수 있게 동선을 설계한다. (엘윈 마을 `말퓨온` NPC 앞 포탈에서도 보스·타워 광장으로 원클릭 워프 제공.)
- **근접 자동 매칭 & 원탭 합류 루프**:
  1. 누구든 타워 링에 들어서면 **15초 공개 모집** 시작(최대 4인, `PartyId` 우선). 링 상공 3D 빌보드에 `"TOWER CO-OP [1/4] — 14s"` 표시.
  2. **반경 90 studs 내(보스 광장 및 인근 던전 입구)**에 있는 다른 대기 유저 화면 우상단에 방해되지 않는 슬림 배너 노출: *"[PlayerName] is entering Tower Co-op (1/4) — [Join]"*.
  3. 다른 유저가 `[Join]`을 누르거나 직접 링으로 걸어 들어가면 즉시 파티 합류(최대 4인 달성 시 3초 후 출발).
  4. **타워 진행 규칙**:
     - 시작 층 선택: 파티 내 참가자 중 해금된 공용 체크포인트(1층, 5층, 10층 단위) 선택 가능.
     - 일반 층(1~4, 6~9…): 2웨이브 몬스터 섬멸 (Act 1 9종 몹 + 랜덤 엘리트 버프 수식어).
     - 보스 층(5, 10, 15…): Act 1 네임드 보스 순환(아르투스 → 벨페고르 → 고르고 → 이그니스 → 강화 재상 루시안) + 층 클리어 보물상자 3D 드랍!
     - 매 층 클리어 후 6초 선택: **[다음 층 계속]**(전원 HP/MP 50% 회복) vs **[보상 챙겨 귀환]**.
     - 최고 도달 층은 서버 `OrderedDataStore("SNSHero_TowerBestFloor_v1")`에 자동 기록되어 로블록스 기본 리더보드(Friends/Global)에 실시간 반영.

---

### 1.4 DataStore 스키마 · 저장/복구 · RTBF 자동 준수

- **DataStore 명명 및 RTBF 규격**:
  - 메인 프로필 스토어: `DataStoreService:GetDataStore("SNSHero_PlayerProfile_v1")`
  - 키 규격: **`"User_" .. tostring(player.UserId)`** (Creator Hub → Data Stores Manager → RTBF Deletion에 `User_{UserId}` 템플릿 등록으로 삭제권 자동 처리).
  - 모든 `UpdateAsync` 콜백의 2번째 반환값에 `{ player.UserId }`를 반드시 전달해 `DataStoreKeyInfo:GetUserIds()` 유실 방지.
- **무결성 & 동시성 보호**:
  - **Session Locking**: `UpdateAsync`로 `meta.sessionLock = { jobId = game.JobId, lockedAt = os.time() }` 획득(타 서버 락이 300초 이상 stale이면 강제 회수), 퇴장 시 및 `game:BindToClose()` 시 락 해제 + 최종 저장, 플레이 중 60초마다 Dirty 체크 자동 저장, 최대 3회 지수 백오프 재시도.
- **프로필 JSON 스키마 (`v1`)**:
```lua
export type PlayerProfileV1 = {
    schemaVersion: number, -- 1
    meta: {
        createdAt: number,
        lastSavedAt: number,
        sessionLock: { jobId: string, lockedAt: number }?,
    },
    settings: {
        lang: "auto" | "en" | "ko",
        bgmVol: number, -- 0..1
        sfxVol: number, -- 0..1
        lowFx: boolean,
    },
    activeClass: "barbarian" | "sorceress" | "amazon",
    gold: number,
    bankGold: number, -- 엘윈 금고 안전 예치금
    classes: {
        [string]: {
            level: number,
            xp: number,
            statPoints: number,
            skillPoints: number,
            stats: { str: number, dex: number, vit: number, ene: number },
            skillRanks: { [string]: number }, -- e.g. { bar_whirlwind = 3 }
            hotbar: { string }, -- 4 slots of skillId
            equipped: { [string]: ItemInstance? }, -- 10 slots (helm..boots)
            belt: { { potionId: string, qty: number }? }, -- 4 potion slots
        },
    },
    inventory: { ItemInstance }, -- max 40 slots (v1.0)
    stash: { ItemInstance },     -- max 30 shared bank slots
    consumables: { [string]: number }, -- hp1..hp5, mp1..mp5, rvs, rvl
    progress: {
        act1Episode: number,         -- 1..10
        lucianKills: number,
        towerBestFloor: number,
        unlockedCheckpoints: { number },
        starAltarLevels: { hp: number, atk: number, luck: number },
        relics: { [string]: boolean }, -- Act 1 성물 8종
    },
}
```

---

### 1.5 한·영 로컬라이제이션 (English Default + Korean)

- **자동 언어 감지 & 수동 전환**:
  - 1순위: 유저가 설정창에서 선택한 `settings.lang` (`"en"` | `"ko"`).
  - 2순위 (`"auto"`): `LocalizationService:GetTranslatorForPlayerAsync(player)` 및 `player.LocaleId` 확인 → `"ko-kr"`이면 한국어, **그 외 전 세계 모든 로케일 기본값은 영어(`en`)**.
- **이중 계층 번역 관리**:
  - 정적 UI/메뉴/HUD 라벨: Roblox `LocalizationTable` (`en` 소스 → `ko-kr` 번역) + `AutoLocalize` 활용.
  - 동적 콘텐츠(아이템 접두/접미사, 스킬 툴팁 수치 보간, 보스 대사, 드랍 토스트, 타워 알림): `ReplicatedStorage/Shared/I18n.luau`의 구조화 사전(`I18n.t(lang, key, args)`)으로 100% 누락 없이 렌더링.
  - 모든 데이터 모듈(`Classes`, `Skills`, `Items`, `Quests`, `Bosses`)은 SNSHero 원작(`src/dia/**`, `src/quest/**`)의 검증된 `nameKo`/`nameEn`, `descKo`/`descEn` 쌍을 그대로 포팅한다.

---

### 1.6 모바일 · PC 크로스플랫폼 입력 및 UI/UX

- **Input Action System 매핑 (`Player/GameplayContext`)**:

| `InputAction` | Type | PC (`KeyboardAndMouse`) | Gamepad | Mobile (`Touch`) |
|---|---|---|---|---|
| (기본 이동) | Built-in IAS | `W/A/S/D` / 방향키 | `Thumbstick1` | 기본 가상 조이스틱(좌하단) |
| `BasicAttack` | `Bool` | `MouseLeftButton` / `J` | `ButtonX` | 우하단 메인 공격 버튼 (`64×64px`) |
| `DashAction` | `Bool` | `Space` / `LeftShift` | `ButtonB` | 공격 버튼 좌측 회피 버튼 (`52×52px`) |
| `Skill1` ~ `Skill4` | `Bool` | `1, 2, 3, 4` (또는 `Q, E, R, F`) | `ButtonY`, `ButtonR1`, `ButtonL1`, `ButtonR2` | 공격 버튼 주위 부채꼴 4개 스킬 버튼 (`52×52px`) — `InputBinding.UIButton` 직결 |
| `PotionHp` / `PotionMp` | `Bool` | `Z` / `X` (또는 `5` / `6`) | `DPadLeft` / `DPadRight` | HP/MP 오브 인접 원탭 물약 버튼 (`48×48px`) |
| `AimDirection` | `Direction2D` (`Scriptable`) | 마우스 커서 지면 Raycast 방향 | `Thumbstick2` 또는 이동 방향 | **스마트 오토 타겟**(사거리 내 최인접 적 자동 조준) + 미탐지 시 이동 방향 |
| `InteractAction` | `Bool` | `E` | `ButtonA` | Roblox `ProximityPrompt` 원탭 + 루트 자동/버튼 줍기 |

- **UI/UX 모바일 안전 규격**:
  - 모든 `ScreenGui`에 `ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets`, `ClipToDeviceSafeArea = true` 적용.
  - `UserInputService.PreferredInput` 변경 감지(`GetPropertyChangedSignal("PreferredInput")`)로 Touch 시 우하단 스킬 아크 노출, KeyboardAndMouse 시 하단 디아블로형 HP/MP 오브 + 6슬롯 핫바 표시.
  - 모든 터치 타깃 최소 `48×48px` 이상, 인벤토리/스킬트리/상점은 `Scale` 레이아웃 + `UIAspectRatioConstraint`로 iPhone(노치/다이내믹 아일랜드), 저사양 안드로이드(Galaxy A 시리즈), iPad, 16:9 데스크톱 전수 검증(`rbx-device-simulator-lua`).

---

### 1.7 오디오 아키텍처 (Roblox Audio API)
- 레거시 `Sound`/`SoundGroup` 대신 최신 **`AudioPlayer` → `Wire` → `AudioDeviceOutput`(2D BGM) / `AudioEmitter`(3D SFX)** 채택 (`SoundService.DefaultListenerLocation = Enum.ListenerLocation.Character`).
- 구역 변경 시 `AudioPlayer.Volume` 1.2초 크로스페이드로 매끄러운 BGM 전환.

---

## 2. SNSHero 원작 리소스 전수 조사 및 2D/3D 제작 분리 목록

> 기존 웹 프로젝트(`public/`, `src/`)를 읽기 전용으로 전수 조사한 결과, **2D 스프라이트·아이콘·VFX·OST의 95% 이상이 이미 Zelda-chibi 통일 화풍으로 완성**되어 있어 로블록스 HD-2D 컨버전에 즉시 재활용 가능하다.

### 2.1 기존 SNSHero 2D & 오디오 재활용 목록 (캐릭터·몬스터 3D 모델링 0건)

| 자산군 | 원작 경로 (읽기 전용) | 원본 수량 · 규격 | v1.0 (Phase 1) 사용분 | Phase 2~4 확장분 |
|---|---|---|---|---|
| **플레이어블 직업 시트** | `public/dia-assets/classes/*_anim_6x3.webp` | 8직업 (`1536×768`, 6×3 @ 256px: Walk/Action/Idle) + `*_master.webp` (`512×512`) + `*.png` (`256×256`) | **3직업**: `barbarian`, `sorceress`, `amazon` (시트 3 + 초상화 3 + 마스터 3) | 나머지 5직업 (`paladin`, `necromancer`, `assassin`, `druid`, `warlock`) |
| **몬스터·보스·NPC HD 시트** | `public/quest-assets/snshero/hd-sprites/*_8x3.webp` | **74종** (`2048×768`, 8×3 @ 256px: Run/Attack/Idle) | **20종**: Act 1 몹 9종(`frostwolf`, `crimsonraider`, `redhorse_raider`, `necrotic_viper`, `redglass_lancer`, `palaceguard`, `iron_hound`, `mistassassin`, `managolem`) + Act 1 보스/중간보스 5종(`chancellor_lucian`, `deathknight`, `boss_belphegor`, `boss_gorgo`, `ignis`) + 엘윈 NPC 6종(`grimli`, `gawain`, `celia`, `npc_balian`, `villagegirl`, `sorcerer`) | 나머지 54종 (Act 2~4 보스 `boss_leviathan`, `boss_bargast`, `abyssal_lucian`, 월드 레이드 3종, 무지개 동산, 마을 주민 6종 등) |
| **스킬 아이콘** | `public/dia-assets/skill-icons/*.png` | **240종** (`128×128` PNG) | **3직업 핵심 스킬** (초기 36~45종 액티브/패시브 우선 → v1.0 내 3직업 90종 완비; 아틀라스 패킹으로 2~3장 업로드) | 나머지 5직업 150종 |
| **전투 투사체 & 소환물** | `public/dia-assets/combat/*.png`, `summon-sheets/*.png` | 투사체·오브젝트 55종 (`224–256px`), 소환수 4프레임 시트 26종 (`1024×256`) | v1.0 3직업 투사체/소환 14종 (`proj_fireball`, `proj_ice_bolt`, `proj_frozen_orb`, `proj_meteor`, `proj_lightning_bolt`, `proj_arrow`, `proj_fire_arrow`, `proj_ice_arrow`, `proj_magic_arrow`, `proj_javelin`, `proj_poison_javelin`, `obj_firewall_flame`, `sum_sor_hydra`, `sum_ama_valkyrie`) | 나머지 5직업 투사체 & 소환수 24종 (`summon-sheets`) |
| **스킬 · 보스 · UI VFX** | `public/dia-assets/skill-vfx/*.webp`, `world/vfx/*.webp`, `ui-vfx/*.webp` | 스킬 VFX 48종 + 월드 VFX 12종 + UI/보스 VFX 67종 | v1.0 핵심 28종 (`vfx_bar_whirlwind`, `vfx_bar_shout`, `vfx_bar_battle_orders`, `vfx_bar_warcry`, `vfx_sor_frost_nova`, `vfx_sor_lightning_nova`, `vfx_sor_meteor_flame`, `vfx_sor_blizzard`, `vfx_ama_lightning_fury`, `vfx_ama_frost_fire`, `vfx_boss_poison_ring`, `vfx_boss_telegraph_sigil`, `vfx_fire_beam`, `vfx_hit_slash_crit`, `vfx_hit_spark`, `vfx_portal_blue/red`, `vfx_waypoint_circle`, `vfx_levelup_pillar`, `ui_orb_bezel_hp/mp`, `ui_boss_skull_crest`, `ui_victory/defeat_crest` 등) | 나머지 5직업 오라·저주·변신 VFX |
| **장비 · 물약 · 성물 아이콘** | `public/dia-assets/items/*.png`, `quest-assets/items/*.webp`, `img/story/relics/*.png` | 133종 (`256×256` PNG) + 20종 (`256×256`) + 성물 | v1.0 장비 베이스 45종 + 물약 12종(`pot_heal_1~5`, `pot_mana_1~5`, `pot_rejuv_1~2`) + Act 1 성물 8종 (아틀라스 패킹 4~5장) | 33종 룬, 보석 5티어, 유니크/세트 전체, 참(Charm) |
| **바닥 타일 PBR 베이스 텍스처** | `public/dia-assets/world/tiles/*.webp`, `quest-assets/arena/ep_tiles/*.webp` | 8종 + 16종 (`512~768px`) | v1.0 6종 (`village_cobble`, `meadow_grass`, `field_snow_ground`, `sanctuary_stone`, `ep_tile_red_palace`, `ep_tile_starlight_shrine`) → 3D 메쉬/Terrain `SurfaceAppearance` 및 `MaterialVariant` 베이스로 활용 | 사막·호수·늪지·용암·심연 성채 타일 |
| **OST & SFX 오디오** | `public/quest-assets/ost/*.mp3`, `quest-assets/audio/sounds/*.mp3` | OST 16곡 + SFX 17종 | **OST 6곡**: `01_main_theme_mr`, `06_kaze_elwin_village`, `03_kadan_starlight`, `08_balian_crimson_order`, `07_hercul_iron_vanguard`(루시안 보스), `13_tower_rush_blade` + **SFX 14종** (`hit1/2`, `hurt`, `kill1/2`, `loot`, `chest`, `heal`, `teleport`, `death`, `revive`, `achievement`, `npc`, `npc-end`) | 나머지 OST 10곡 (겨울 캐롤, 타워 보스 14~16, Act 2~4 테마) |

### 2.2 Blender MCP 3D 제작 목록 (통일 Zelda-Chibi 로우폴리 스타일라이즈드 키트)

> **아트 톤앤매너 원칙**: SNSHero 2D 스프라이트(따뜻한 손그림 채색, 둥글고 명쾌한 실루엣, 미니어처 ~3등신 비율)와 완벽히 어우러지도록, **과도한 실사 PBR 대신 부드러운 베벨·손그림 톤 색상·간결한 노멀맵의 스타일라이즈드 로우폴리(개체당 300 ~ 4,000 Tris, Roblox 상한 20,000 Tris 대비 1/5 이하)**로 제작한다.

| 카테고리 | 에셋 ID | 용도 · 배치 구역 | 목표 트라이앵글 | Phase |
|---|---|---|---|---|
| **A. 지형·건축 모듈** | `env_tile_cliff_wall` | 엘윈 마을 2단 테라스 석축 옹벽 및 돌계단 (`elwinHubData.ts` y=10 계단 구조 재현) | 600~1,200 | **Phase 0** → 1 |
| | `env_wooden_bridge` | 엘윈 마을 남쪽 개울 나무 다리 | 800 | Phase 1 |
| | `bldg_elwin_armory` | **기사단 무기고** (가웨인 NPC · 직업 전환) | 3,200 | Phase 1 |
| | `bldg_elwin_forge` | **그림리 대장간·상점** (모루·화덕·장비/물약 거래) | 3,000 | Phase 1 |
| | `bldg_elwin_bank` | **엘윈 금고** (엘윈 NPC · 골드 예치·공유 창고) | 2,600 | Phase 1 |
| | `bldg_elwin_altar` | **성진의 제단** (티타니아 NPC · 영구 축복) | 2,400 | Phase 1 |
| | `bldg_elwin_tavern` | **엘윈 선술집** (발리안 NPC · 휴식·파티 모임터) | 3,500 | Phase 1 |
| | `bldg_elwin_cottage` | 마을 배경 민가 (지붕 색상 변형 Red/Blue) | 1,800 | Phase 1 |
| | `bldg_return_portal` | 중앙 귀환 포탈 석조 제단 + 룬 아치 | 1,500 | Phase 1 |
| | `env_redglass_arch` | 붉은 유리 궁정 던전/보스 게이트 아치문 | 2,200 | Phase 1 |
| | `env_redglass_pillar` | 던전·보스전 진홍 흑요석 기둥 (파손 변형 포함) | 700 | **Phase 0** → 1 |
| | `env_lucian_throne` | 재상 루시안 보스 아레나 옥좌 & 붉은 스테인드글라스 배경벽 | 3,800 | Phase 1 |
| | `bldg_tower_obelisk` | **보스 근처 협동 타워모드 오벨리스크 + 4인 합류 룬 패드** | 2,800 | Phase 1 |
| | `env_tower_arena_ring` | 타워모드 팔각 석조 투기장 외곽 난간 & 부유 크리스탈 | 2,500 | Phase 1 |
| **B. 자연·소품 프롭** | `prop_pine_tree_snow` | 북방 설원/마을 스타일라이즈드 침엽수 | 900 | **Phase 0** → 1 |
| | `prop_oak_tree` | 엘윈 마을/들판 활엽수 | 1,100 | Phase 1 |
| | `prop_moss_boulder` | 필드 경계·장애물 이끼/눈 바위 2종 | 400 | **Phase 0** → 1 |
| | `prop_war_brazier` | 화로·화로대 (마을/던전/보스전 `PointLight` + 불꽃 파티클 거치) | 650 | **Phase 0** → 1 |
| | `prop_street_lantern` | 엘윈 마을 가로등 | 500 | Phase 1 |
| | `prop_barrel_crate` | 파괴 가능/장식용 나무통·상자 세트 | 450 | Phase 1 |
| | `prop_fence_signpost` | 목책 울타리 & 구역 이정표 | 400 | Phase 1 |
| | `prop_campfire_ring` | 필드 안전 거점 모닥불 & 통나무 의자 | 750 | Phase 1 |
| **C. 보물·드랍 오브젝트** | `loot_chest_tier` | **3D 보물상자** (뚜껑 분리 메쉬, Bronze/Silver/Gold 텍스처 변형) | 1,200 | Phase 1 |
| | `loot_drop_weapon` | 바닥 드랍 3D 검/무기 꾸러미 | 350 | Phase 1 |
| | `loot_drop_armor` | 바닥 드랍 3D 방어구 상자/갑주 | 400 | Phase 1 |
| | `loot_drop_gold` | 바닥 드랍 3D 금화 더미 | 300 | Phase 1 |
| | `loot_drop_potion` | 바닥 드랍 3D 유리 물약병 (HP Red / MP Blue / Rejuv Purple 컬러 공유) | 320 | Phase 1 |

---

## 3. 에셋 파이프라인 자동화 규격

### 3.1 SNSHero 2D 시트 → Roblox 업로드 자동화 파이프라인

> **핵심 제약 대응**: Roblox Open Cloud Assets API는 `.webp`를 거부하며(`.png`, `.jpg`, `.tga`, `.bmp`, `.aseprite`, `.glb`, `.fbx`, `.mp3`, `.ogg`, `.wav`만 허용), `ImageLabel`용 이미지 업로드 시 1024px 초과 텍스처 다운스케일에 따른 `ImageRectOffset` 좌표 오차 위험이 존재한다.

1. **전처리 변환 (`roblox/tools/prepare_2d_assets.py` — `dwebp` + `ffmpeg`/`python3`)**:
   - 원본 `public/`은 읽기 전용으로만 접근하고, 모든 출력물은 `roblox/build/upload_ready/images/`에 생성한다.
   - **캐릭터 `6×3` (`1536×768`) 리패킹 규격**:
     - 동작별 3장 분리: `walk`, `action`, `idle` 각각 **6프레임 → `3×2` 그리드 `768×512` PNG** (셀당 원본 `256×256` 무손실 유지, 양축 `<= 1024px` 100% 보장!).
   - **몬스터·보스·NPC `8×3` (`2048×768`) 리패킹 규격**:
     - 동작별 3장 분리: `walk`, `atk`, `idle` 각각 **8프레임 → `4×2` 그리드 `1024×512` PNG** (셀당 원본 `256×256` 무손실 유지, 양축 `<= 1024px` 100% 보장!).
   - **아이콘 아틀라스 패킹 (`roblox/tools/pack_icon_atlas.py`)**:
     - 스킬 아이콘(`128×128`) → `8×8` = **`1024×1024` PNG 아틀라스** (1장에 최대 64개 수납 → 3직업 90종을 단 **2장**으로 압축 업로드!).
     - 아이템/물약 아이콘(`256×256` → UI용 `128×128` 리샘플) → `8×8` = **`1024×1024` PNG 아틀라스** (v1.0 65종을 단 **2장**으로 업로드 → 클라이언트 프리로드 시간·모더레이션 대기 대폭 단축!).
   - **선택적 `.aseprite` 빌드 (`Phase 0 검증 후`)**:
     - 데스크톱 `AnimatedImage` 가용성이 확인되면 공식 `2.5d-demo`의 `make_animated.py` 방식으로 좌우 반전 트랙이 내장된 `.aseprite` 번들 생성 지원.
2. **멱등(Idempotent) Open Cloud 업로드 & 매니페스트 관리**:
   - 모든 파일의 `sha256` 해시를 `roblox/assets_manifest.json`에 기록해 **동일 파일 중복 영구 업로드 원천 차단**.
   - `open_cloud_invoke`로 `POST /assets/v1/assets` 호출:
     - **필수**: 이미지 업로드 시 `assetType = "Image"` 지정 (`"Decal"`은 `ImageLabel`/텍스처 속성에 직접 로드 불가).
     - 배치당 최대 5파일(파일당 ≤ 20MB), `creationContext.creator.userId` (또는 그룹 소유 시 `groupId`) 명시.
     - 반환된 `operationId`를 `GET /assets/v1/operations/{id}`로 폴링 → `moderationState == "Approved"` 확인 (`Reviewing` 시 재업로드 금지, `GET /assets/v1/assets/{assetId}` 대기 폴링).
   - 승인된 `rbxassetid://<id>`와 그리드 메타데이터를 `roblox/src/shared/AssetIds.luau`로 자동 코드 생성.

### 3.2 Blender MCP 3D 모델링 → GLB → Roblox Studio 임포트 자동화 규격

`blender` 스킬과 `rbx-import-asset` 스킬의 4단계(**Export → Upload → Insert → Verify & Repair**)를 표준화한다.

1. **Blender 제작 규격 (`blender_blender` MCP)**:
   - 모든 작업은 `roblox/blender/<category>/<asset_id>.blend`에 저장(기존 미저장 씬 덮어쓰기 금지, `read_factory_settings()` 호출 금지).
   - **단위 기준**: `1 Roblox Stud = 0.28 m` (예: 2D 영웅 스프라이트 높이 `5.6 studs ≈ 1.57 m`, 마을 대장간 높이 `14 studs ≈ 3.92 m`, 나무 높이 `18 studs ≈ 5.04 m`).
   - **메쉬 요건**: 단일 UV 세트(`0..1`), 쿼드 위주 워터타이트(Watertight) 메쉬, 메쉬당 `<= 4,000 tris` 목표(하드 상한 `20,000`), 모든 메쉬·머티리얼에 고유 명칭 부여(`bldg_elwin_forge_roof` 등), 내보내기 전 Blender 뷰포트 렌더링(`render_viewport_to_path`)으로 육안 검수.
2. **익스포트 규격**:
   - **GLB (`.glb`) 최우선**(단일 바이너리에 PBR 텍스처 내장; 대안은 임베디드 FBX).
   - 메쉬만 익스포트(카메라·라이트·리그 제외), 원본 오브젝트를 훼손하지 않고 익스포터 옵션으로 모디파이어 적용.
   - 익스포트 직전 **검증 타깃 4종 기록**: (1) 메쉬 개수 및 각 트라이앵글 수, (2) 머티리얼별 텍스처/Linear BaseColor 값, (3) 월드 공간 실제 미터 크기 → 예상 stud 크기(`m ÷ 0.28`), (4) 비대칭 방향 기준 특징점 2개(예: 출입문은 `-Y`, 굴뚝은 `+X`).
   - 출력 경로: 승인된 단일 디렉토리 `roblox/build/upload_ready/models/<asset_id>.glb`.
3. **Open Cloud 업로드 & Studio 삽입**:
   - `open_cloud_invoke` (`POST /assets/v1/assets`, `assetType: "Model"`) → 오퍼레이션 폴링 → `insert_asset`으로 `ServerStorage/AssetPrefabs` 또는 `Workspace` 삽입.
4. **필수 6항목 임포트 사후 검증·수리 (`execute_luau` Edit 모드 + `screen_capture`)**:
   - **5a. Geometry**: 삽입된 `MeshPart` 개수 == 소스 메쉬 개수 대조.
   - **5b. Texture & Color**: `SurfaceAppearance.ColorMap` / `MeshPart.TextureID` 누락 시 개별 PNG 업로드 후 복구; 단색 BaseColor가 기본 회색 `(0.64, 0.64, 0.65)`로 초기화됐으면 Linear→sRGB 변환 공식 적용해 `MeshPart.Color` 복원.
   - **5c. Scale**: glTF(`1m = 1stud`, 3.57배 축소) / FBX(`1cm = 1stud`, 28배 확대) 오차를 월드 공간 버텍스 Y 범위로 실측해 `model:ScaleTo()` 정확 보정.
   - **5d. Anchoring**: 정적 환경·건물 모든 `BasePart.Anchored = true` 설정.
   - **5e. Orientation & Placement**: 비대칭 기준점 2개로 회전·미러링 검증 → 하향 Raycast 지면 밀착 + `GetPartsInPart` 겹침 검사 + `SpawnLocation` 침범 금지.
   - **5f. Visual Proof**: `screen_capture`로 텍스처·색감·비율·배치 최종 육안 검증 후 `ChangeHistoryService:SetWaypoint()`.

---

## 4. `roblox/` 전용 워크스페이스 디렉토리 구조

```text
roblox/
├── docs/
│   ├── MASTER_PLAN.md              # 본 마스터 플랜
│   └── QA_CHECKLIST_V1.md          # Phase 1 출시 전 QA·멀티·모바일 검증 리포트
├── assets_manifest.json            # SHA-256 ↔ rbxassetid:// 멱등 에셋 원장
├── default.project.json            # Studio DataModel 미러 구조 정의 (Rojo 호환)
├── src/
│   ├── shared/
│   │   ├── AssetIds.luau           # 자동 생성 에셋 ID 레지스트리
│   │   ├── I18n.luau               # EN 기본 + KO 이중 언어 사전
│   │   ├── ViewConfig.luau         # HD-2D 고정 카메라 파라미터
│   │   ├── LookConfig.luau         # 5대 구역 무드 라이팅 & DoF
│   │   ├── ClassesData.luau        # 바바리안·소서리스·아마존 스탯/스킬 트리
│   │   ├── ItemsData.luau          # 장비·접사·물약·드랍 테이블
│   │   ├── Act1Data.luau           # Act 1 EP 1~10, 몬스터 9종, 루시안, 타워 웨이브
│   │   └── Simulation/             # ★ Server Authority 단일 시뮬레이션
│   │       ├── init.luau           # BindToSimulation 진입점 + InputContext 생성
│   │       ├── Client.client.luau  # RunContext=Client 래퍼
│   │       ├── Server.server.luau  # RunContext=Server 래퍼
│   │       ├── PlayerMovement.luau
│   │       ├── Combat.luau
│   │       ├── Projectiles.luau
│   │       ├── Enemies.luau
│   │       ├── BossAI.luau
│   │       └── LootPickups.luau
│   ├── server/
│   │   ├── Main.server.luau        # 서버 부트스트랩 (CollisionGroup, Zone, Coop, DataStore)
│   │   ├── ProfileStore.luau       # User_{UserId} Session Lock DataStore & RTBF
│   │   ├── CoopDirector.luau       # 보스 스테이징 + 보스 근처 타워 합류 + Arena Pool
│   │   ├── LootService.luau        # 개인 드랍 생성·장착·강화·은행 거래
│   │   └── LeaderboardService.luau # OrderedDataStore 타워 랭킹
│   └── client/
│       ├── Main.client.luau        # 클라이언트 부트스트랩 (Player.Presence 대기)
│       ├── CameraRig.luau          # 고정 원근 카메라 + AreaBounds + 흔들림
│       ├── AreaMood.luau           # 구역별 라이팅·안개·DoF 적용
│       ├── SpriteView.luau         # 듀얼패스 2.5D 스프라이트 + 그림자 + 피격 플래시
│       ├── FxLibrary.luau          # 2D 스킬/보스 텔레그래프 VFX + PointLight 풀
│       ├── AudioController.luau    # 신규 Audio API BGM 크로스페이드 & 3D SFX
│       ├── AimDriver.luau          # PC 마우스 레이캐스트 / 모바일 스마트 오토 타겟 → Scriptable Binding
│       └── UI/                     # HUD(HP/MP 오브), Touch 클러스터, 인벤토리, 스킬, 상점, 타워 근접 합류 배너
├── tools/
│   ├── prepare_2d_assets.py        # WebP→PNG & <=1024px 6x3/8x3 무손실 리패커
│   ├── pack_icon_atlas.py          # 스킬·아이템 1024x1024 아틀라스 패커
│   └── generate_asset_ids_luau.py  # assets_manifest.json → AssetIds.luau 생성기
├── blender/                        # Blender .blend 원본 소스 (구역별 분리)
└── build/
    └── upload_ready/               # ★ Studio MCP upload_directories 단일 승인 대상
        ├── images/
        ├── models/
        └── audio/
```

---

## 5. 단계별 마일스톤 및 세부 작업 단위 (WBS)

### 5.1 Phase 0: 2.5D 기술 검증 스파이크 (Tech Validation Spike)

> **목표**: 전체 구현 전에 핵심 리스크(HD-2D 시각 품질, `<=1024px` 2D 시트 선명도, Blender→Roblox 임포트 정확도, Server Authority + Input Action System + 모바일 터치 동작)를 최소 단위로 실증한다.

| WBS | 작업 내용 | 주요 산출물 |
|---|---|---|
| **P0-1** | **신규 SNSHero 전용 Roblox Place 오픈 & MCP 환경 확정**: `AuthorityMode = Server` 활성화, `upload_directories` 승인(`roblox/build/upload_ready`), `Enable Studio Access to API Services` ON | 신규 빈 Place + 권한 체크 통과 |
| **P0-2** | **2D 파이프라인 스파이크**: `prepare_2d_assets.py` 작성 → `barbarian_anim_6x3.webp`(3장 `768×512`), `frostwolf_8x3.webp`(3장 `1024×512`), `vfx_bar_whirlwind.webp`, `vfx_hit_slash_crit.webp`, `meadow_grass.webp` 변환 및 Open Cloud `Image` 업로드 → `AssetIds.luau` 생성 | `prepare_2d_assets.py`, `assets_manifest.json`, `AssetIds.luau` |
| **P0-3** | **Blender MCP 3D 스파이크 (3종)**: 새 `.blend` 씬에서 `prop_pine_tree_snow`, `prop_moss_boulder`, `prop_war_brazier` 제작 → `.glb` 익스포트 → Open Cloud 업로드 → `insert_asset` → 6항목 검증·수리 → `30×30 stud` 테스트 디오라마 배치 | `roblox/blender/spike_env.blend`, 3D 테스트 스테이지 |
| **P0-4** | **HD-2D 카메라·라이팅·듀얼패스 SpriteView**: `CameraRig`(FOV 26°, Pitch 34°, Distance 64, DoF) + `AreaMood`(전방 좌측 태양 + 화로 `PointLight`) + `SpriteView`(Flipbook `ImageRectOffset` 좌우반전 + 발밑 그림자 + `AnimationPlayer` 프로브 로그) | `CameraRig.luau`, `AreaMood.luau`, `SpriteView.luau` |
| **P0-5** | **Server Authority 이동·근접공격·몬스터 전투 루프**: `ReplicatedStorage/Simulation` 구성 (`PlayerMovement`, `Combat`, `Enemies`) → 바바리안 이동/대시/기본공격/소용돌이 1종 + 서리늑대 1마리 추적·피격·HP 감소·사망·리스폰 + `PostSimulation` 동기화 | `Simulation/*` 프로토타입 |
| **P0-6** | **디바이스 & 멀티 검증 Gate**: `rbx-device-simulator-lua`로 Desktop + iPhone 17 Pro + 저사양 Android 레이아웃·터치 확인, `screen_capture` HD-2D 비주얼 검수, `get_console_output` 에러 0건 확인 | **Phase 0 Go/No-Go 검증 완료** |

**Phase 0 완료 판정 기준 (Exit Gate)**:
1. `screen_capture` 육안 검증에서 3D 디오라마(나무·바위·화로·지면) 위에 2D 바바리안과 서리늑대가 어색한 떠 있음·클리핑·흐림 없이 HD-2D 화풍으로 자연스럽게 융합될 것.
2. `Workspace.AuthorityMode == Enum.AuthorityMode.Server` 상태에서 이동·대시·공격·피격이 고무줄 현상(rubber-banding)이나 콘솔 오류 없이 동작할 것.
3. 모바일 Device Simulator에서 가상 조이스틱 + 공격/대시 버튼 터치 조작이 정상 동작하고 노치/안전영역 침범이 없을 것.

---

### 5.2 Phase 1: v1.0 상용 출시 빌드 — Act 1 + 보스·타워 협동 모드

> **목표**: 의도서 §3(B)의 v1.0 완료 기준 5개 항목을 100% 충족하는 상용 수준 무료 출시 빌드 완성.

| WBS | 마일스톤 / 세부 작업 | 완료 기준 (DoD) |
|---|---|---|
| **WP-1.1** | **HD-2D Act 1 월드 & 3D 에셋 전체 구축**<br>- Blender MCP로 §2.2의 3D 건물 6종 + 던전/보스/타워 키트 + 프롭 8종 + 드랍/상자 5종 제작·임포트·검수<br>- 4개 핵심 존 조립: **① 엘윈 마을 허브**(2단 테라스·계단·개울·다리·5대 시설·중앙 포탈), **② Act 1 북방 설원/들판 사냥터**(3개 난이도 구역), **③ 붉은 유리 궁정 던전 & 보스·타워 스테이징 광장**, **④ 풀링 아레나 8개 슬롯**(`LucianArena_1..4`, `TowerArena_1..4`)<br>- 5대 `AreaMood` 라이팅 & 구역 경계(`CameraBounds`) 세팅 | 전 구역 이동·포탈·카메라 클램핑 정상, `SceneAnalysisService` 메모리/인스턴스 예산 통과 |
| **WP-1.2** | **3직업 전투 & 스킬 시스템 이식**<br>- 3직업(`Barbarian`, `Sorceress`, `Amazon`) `6×3` 시트, 스킬 아이콘 아틀라스(2장), 투사체 14종, VFX 28종 업로드<br>- **바바리안(근접)**: 기본 강타(`Bash`), 소용돌이(`Whirlwind`), 도약 공격(`Leap Attack`), 전투 지시(`Battle Orders` 파티 HP/MP 버프) + 패시브 숙련/저항<br>- **소서리스(마법)**: 화염구(`Fire Ball`), 서릿발(`Frost Nova` 둔화), 순간이동(`Teleport` 단거리 벽면 충돌 검증), 운석 낙하(`Meteor`) 또는 얼음 보주(`Frozen Orb`) + 온기 패시브<br>- **아마존(원거리)**: 다발 사격(`Multiple Shot`), 빙결 화살(`Freezing Arrow`), 번개의 격노(`Lightning Fury` 연쇄 분열), 발키리 소환(`Valkyrie`) + 치명타/관통 패시브<br>- 스킬 트리 UI(포인트 투자·시너지·핫바 장착) + 타격감(히트스톱·피격 플래시·크리티컬·스탯 공식) | 3직업 모두 PC/모바일 전투 쾌적, Server Authority 결정론 검증 통과 |
| **WP-1.3** | **Act 1 몬스터 생태계 & 캠페인 퀘스트 (EP 1~10)**<br>- Act 1 몬스터 9종 + 중간보스 4종 + 엘윈 NPC 6인 `8×3` 시트 업로드 및 배치<br>- 몬스터 AI(순찰·어그로 반경·원/근접 공격·리시 복귀·엘리트 수식어 3종: 화염/냉기/신속)<br>- 엘윈 마을 NPC 기능 연결: 가웨인(직업 전환), 그림리(장비/물약 상점 & +1~+10 강화), 엘윈(은행 골드 예치·공유 창고), 티타니아(성진의 제단 영구 축복), 발리안(선술집 휴식/HP·MP 전회복), 말퓨온(보스·타워 광장 워프 & 퀘스트 안내)<br>- Act 1 메인 퀘스트 라인(초반 사냥 → 중간보스 토벌 → 재상 루시안 격파 → 타워 해금) + 성물 8종 수집 보너스 | 신규 유저 5분 내 마을→사냥→레벨업→스킬습득→장비교체 동선 완결 |
| **WP-1.4** | **Act 1 보스 협동전 — 재상 루시안 (`Chancellor Lucian`)**<br>- 보스 게이트 스테이징 링(1~4인, `Player.PartyId` 자동 연동, 10초 대기/즉시 시작)<br>- `BossAI.luau`: 루시안 `chancellor_lucian_8x3` + 3대 시그니처 패턴(독성 노바 / 5갈래 맹독탄 / 진홍 처형 광선) + 바닥 텔레그래프 + HP 50% 광폭 페이즈<br>- 인원별 동적 스케일링 + 2인 이상 다운 시 2.5초 근접 부활 서클 + 보스 전용 드랍 테이블(레어/유니크 확정 1종 + 보물상자) | 1인 솔로 & 2~4인 멀티클라이언트 보스 격파·부활·보상 루프 무결 통과 |
| **WP-1.5** | **보스 근처 협동 타워모드 (`Nearby Co-op Infinite Tower`)**<br>- 보스 게이트 바로 옆 타워 오벨리스크 + 4인 합류 링 + 반경 90 studs 근접 알림 배너 & 원탭 `[Join]` 합류<br>- `TowerArena_1..4` 웨이브 스포너(일반 층 2웨이브, 5층마다 Act 1 보스전 + 3D 보물상자 드랍)<br>- 층간 6초 `[계속]`/`[귀환]` 선택 + 최고 층 `OrderedDataStore` 리더보드 등록 | 보스 광장에서 타 유저 타워 모집 인지 → 원탭 합류 → 협동 등반 → 보상 귀환 실증 |
| **WP-1.6** | **루트 · 장비 · 물약 · 인벤토리 · 은행 시스템**<br>- 몬스터·상자 처치 시 서버 권위 **개인 인스턴스 드랍**(3D 드랍 메쉬 + 희귀도별 빛기둥: 일반/매직/레어/유니크 + 라벨 빌보드)<br>- 10슬롯 장비 장착(무기·보조·투구·갑옷·장갑·벨트·부츠·목걸이·반지×2) & 실시간 전투 스탯 합산<br>- 물약 벨트 4슬롯(HP T1~5, MP T1~5, 활력/온전한 활력 물약) + 쿨다운/회복 연출<br>- 장비 분해/판매, 그림리 강화, 엘윈 금고(골드 예치·공유 창고 30슬롯) | 드랍→획득→장착→스탯 반영→은행 보관 전체 루프 서버 권위 검증 |
| **WP-1.7** | **DataStore 영구 저장 · RTBF · 애널리틱스**<br>- `ProfileStore.luau` (`User_{UserId}`, `{player.UserId}` 메타, Session Lock, `BindToClose`, 60초 자동 저장, 버전 마이그레이션)<br>- `rbx-instrument-analytics` 기반 `AnalyticsService` 핵심 퍼널 계측(온보딩 완료, 직업 선택, 첫 루시안 격파, 첫 타워 협동 합류, 골드 경제) | 재접속 시 캐릭터·장비·골드·퀘스트·타워 최고 층 100% 복구, 데이터 손실 0건 |
| **WP-1.8** | **한·영 로컬라이제이션 & 크로스플랫폼 UI/UX**<br>- `LocalizationTable` + `I18n.luau` 전수 검수(영어 기본, 한국어 100%, 미번역/깨짐 0건)<br>- `PreferredInput` 기반 모바일 터치 HUD & PC 키보드/마우스 HUD 완성, 디아블로형 HP/MP 오브 + 보스 HP 바 + 미니맵/구역 안내 + 설정(언어/볼륨/저사양 FX 토글) | EN/KR 전환 및 iPhone/Android/iPad/PC 4종 화면 레이아웃 깨짐 0건 |
| **WP-1.9** | **Audio API 통합 (OST + 3D SFX)**<br>- v1.0 OST 6곡 + SFX 14종 업로드 → `AudioController.luau` 구역별 크로스페이드 + 전투 3D `AudioEmitter` 풀링 | 마을·필드·던전·루시안·타워 각 BGM 및 타격/드랍 SFX 정상 재생 |
| **WP-1.10** | **통합 QA · 멀티플레이 · 네트워크/성능 검증 & v1.0 출시 준비**<br>- **2+ 클라이언트 Playtest** (`Test > Clients and Servers`): 마을 공유, 필드 사냥, 루시안 협동+부활, 보스 근처 타워 합류, 데이터 저장 동시 검증<br>- `rbx-network-simulator`: Home Wi-Fi / 4G LTE / 3G 지연 환경에서 예측·롤백·타격 판정 체감 검증<br>- `rbx-device-simulator-lua`: iPhone(노치), 저사양 Android(낮은 RAM 스트리밍), iPad, Desktop 전수 캡처 검수<br>- `rbx-scene-analysis` & `rbx-perf-profiling`: 프레임 스파이크/메모리 누수 제거<br>- **정책·제약 최종 감사**: Robux/결제 코드 0건, 외부 링크(`snshero.com`) 0건, `src/`·`public/` git diff 0건 | 모든 검증 항목 PASS → 사용자 확인 후 **File → Publish to Roblox** |

---

### 5.3 Phase 2 ~ Phase 4 전체 비전 확장 로드맵 (v1.0 이후)

| Phase | 목표 및 핵심 콘텐츠 | 주요 기술·에셋 확장 |
|---|---|---|
| **Phase 2**<br>*(직업 풀 확장 + Act 2)* | - **나머지 5직업 추가** (`Paladin`, `Necromancer`, `Assassin`, `Druid`, `Warlock`) → 총 8직업 완비<br>- **소환수·변신 시스템**: `summon-sheets/*.png` 26종(해골·골렘·히드라·발키리·늑대/곰 변신·어쌔신 트랩)<br>- **Act 2 지역 & 캠페인(EP 11~20)**: 제7 지하 감옥, 안개 호수, 바람 속삭임 섬<br>- **Act 2 보스 협동전**: **심연용 리바이어던** (`boss_leviathan_8x3` — 홀리 프리즈 오라, 심연 돌진, 빙결 해일 십자포)<br>- 타워모드 20층+ 확장 (Act 2 몬스터·보스 편입) | `Enemies` 그룹에 아군 소환수 AI 추가, Blender 안개 호수/해안/부두 3D 키트, 5직업 스킬 아틀라스 3장 추가 |
| **Phase 3**<br>*(Act 3~4 완결 + 코어 엔드게임)* | - **Act 3(EP 21~30)**: 사이렌 해협·네 수문 & **반역 맹장 바르가스트** (`boss_bargast_8x3`)<br>- **Act 4(EP 31~40)**: 검은 늪·검은 성채 & **심연화신 루시안** (`abyssal_lucian_8x3` — 붉은 번개 브레스, 파이어스톰, 대종말 십자화염)<br>- **엔드게임 아이템화**: 33종 룬 & 12종 룬워드, 호라드릭 큐브 조합, 전설 세트 아이템, **악몽(Nightmare)/지옥(Hell)** 난이도 전환<br>- **서버 공개 월드 레이드 보스 3종**: `raid_flame_dragon`, `raid_iron_golem`, `raid_cyclops_giant` (서버 전체 16인 협동 토벌) | `DataStore` v2 마이그레이션(룬/소켓/난이도), Act 3~4 Blender 3D 키트(용암·늪·검은 성채), 타워모드 50층+ |
| **Phase 4**<br>*(소셜 확장 · 라이브옵스 · 선택적 공정 수익화)* | - **엘윈 콜로세움 PvP**(밸런싱 분리), **길드/월드 공성전**, **용병(동료 AI)**<br>- **라이브옵스**: `ConfigService`(`rbx-configs-experimentation`) 기반 무중단 드랍률/보스 밸런싱 + 시즌 이벤트(산타 고블린 & 무지개 동산 `whimsy_*` 시크릿 던전)<br>- **선택적 비-P2W 수익화**(v1.0 성과 검증 후 별도 승인 시 도입): 외형 스킨(카단 산타/알렉산더/팬더 등), 오라/포탈 코스메틱, 편의성 창고 탭 확장 (`PolicyService` 랜덤 아이템 규정 준수) | `ConfigService` 라이브 피처 플래그, `open_cloud_invoke` 상품 관리(사전 승인 필수) |

---

## 6. 핵심 리스크 매트릭스 및 완화 전략

| # | 리스크 영역 | 위험 내용 | 심각도 | 완화 전략 |
|---|---|---|---|---|
| **R1** | **기존 오픈 프로젝트 오염** | 현재 Studio에 `블루홀 : 풍선 파티`, Blender에 미저장 씬이 열려 있어 실수 수정 위험 | **치명** | Phase 0 착수 전 **신규 빈 Roblox Place** 및 **신규 `.blend` 파일** 전환을 하드 게이트로 강제. `list_roblox_studios`의 `name`이 SNSHero 전용 플레이스일 때만 쓰기 수행 |
| **R2** | **`AnimatedImage` 모바일 미지원 & `>1024px` 다운스케일** | `AnimationPlayer`는 모바일 미지원이며, `1536×768`·`2048×768` 시트 직접 업로드 시 `ImageRectOffset` 좌표 밀림 가능 | **높음** | 전 플랫폼 기본 렌더러를 **Flipbook `BillboardGui`/`Lit Quad`**로 채택하고, 모든 시트를 **`<=1024px` (`768×512` / `1024×512`) 무손실 리패킹**해 업로드. Phase 0에서 모바일 시뮬레이터 실증 |
| **R3** | **Server Authority 학습/설계 제약** | 시뮬레이션 내부에서 `Humanoid.Health`/`Destroy`/`RemoteEvent`/`math.random` 호출 시 런타임 오류 또는 롤백 불일치(고무줄 현상) 발생 | **높음** | `rbx-server-authority` 단일 진입 템플릿을 Phase 0부터 엄격 적용. 모든 상태는 `HumanoidRootPart` Attribute(≤64개), 랜덤은 `time()` 시드, 시각/사운드/HP 적용은 `PostSimulation`·`RenderStepped` 완전 분리 |
| **R4** | **다수 2D/3D 에셋 모더레이션 지연 & 중복 영구 업로드** | Open Cloud 업로드는 영구 자산이며 수십 개 개별 업로드 시 모더레이션 대기/거절로 병목 발생 | **중간** | (1) 스킬·아이템 아이콘은 **`1024×1024` 아틀라스 패킹**으로 업로드 건수를 150+ → ~6건으로 95% 절감, (2) `assets_manifest.json` SHA-256 캐시로 중복 업로드 원천 차단, (3) Phase 0에서 최소 10건 이하로 파이프라인 선검증 |
| **R5** | **Blender → Roblox 스케일·회전·색상 왜곡** | glTF(3.57× 축소), FBX(28× 확대), Linear→sRGB 누락, 비고정(Unanchored) 낙하 빈발 | **중간** | 모든 3D 모델에 `rbx-import-asset` 6항목 자동 검증 스크립트(`ScaleTo`, sRGB 보정, `Anchored=true`, 비대칭 방향 체크, `screen_capture`)를 의무화 |
| **R6** | **모바일 저사양 성능 & 터치 조작성** | `StreamingEnabled` 저메모리 단말에서 다수 파티클·조명·고폴리 메쉬 시 프레임 저하, 노치/하단바 UI 가림 | **중간** | 3D 메쉬 `<=4,000 tris` 예산, 동적 `PointLight` 풀 최대 6개, `DeviceSafeInsets` + 최소 `48×48px` 터치 버튼, `lowFx` 토글 제공 및 `rbx-device-simulator-lua` 저사양 Android 검증 |
| **R7** | **오디오 업로드 쿼터 & 저작권 심사** | Roblox 계정의 월간 Audio 업로드 한도(인증 계정 기준) 및 자동 저작권 필터링 변수 | **낮음~중간** | SNSHero 자체 제작 OST(Flow Music) 중 v1.0 핵심 6곡 + 필수 SFX 14종만 엄선 업로드하고, Phase 1 초반에 오디오 승인 상태를 선점검 |

---

## 7. Phase 0 착수 전 준비 사항 (사용자 확인 체크리스트)

Phase 0 구현에 들어가기 전에 아래 **4가지 환경 준비 및 확인**이 필요합니다.

1. **신규 빈 Roblox Place 생성 및 오픈**:
   - 현재 Studio에 열려 있는 `블루홀 : 풍선 파티 (placeId: 120297962590745)`는 안전하게 닫거나 별도 창으로 두고, **SNSHero 전용 신규 빈 Experience(Place)**를 생성·저장(Publish to Roblox — Private/Unlisted 상태)해 열어 주세요.
   - *(권장)* 신규 Place 생성 후 아래 2가지 Studio 설정을 켜 주세요(또는 제가 안내하며 설정):
     - `Workspace.AuthorityMode = Enum.AuthorityMode.Server`
     - `Game Settings → Security → Enable Studio Access to API Services = ON`
2. **Studio MCP 업로드 디렉토리 승인 (`upload_directories`)**:
   - `Start Page → Background agents → Permissions`에서 로컬 업로드 허용 폴더에 **`/Users/dayyoung/project/snshero/roblox/build/upload_ready`** (또는 `/Users/dayyoung/project/snshero/roblox`)를 추가해 주세요. (Phase 0 착수 시 해당 폴더를 생성해 두겠습니다.)
   - 추가 권장 스코프: 향후 Localization Table 자동화용 `universe.localization:read/write`, 플레이스 정보 조회용 `universe:read` (현재 `asset:read/write`, `datastores.*`, `memory-store.*`는 이미 허용됨).
3. **Blender 씬 정리**:
   - 현재 Blender에 열려 있는 미저장 씬(`VTuberCam` 등)을 필요 시 별도 저장한 뒤, SNSHero 3D 에셋 제작용 빈 씬(또는 새 `.blend` 전환 허용 여부)을 알려 주세요.
4. **에셋 영구 업로드 사전 동의 (Phase 0 범위)**:
   - Roblox Open Cloud에 업로드된 `Image`/`Model` 자산은 사용자 계정(또는 지정 Group ID)에 영구 생성됩니다. Phase 0에서는 **테스트용 2D 이미지 약 8장 + 3D GLB 모델 3개(총 ~11건)**만 최소 업로드하여 파이프라인을 검증할 예정입니다. 업로드를 어느 계정(**개인 계정** vs **특정 그룹 ID**)으로 진행할지 확정해 주세요.

---

*본 문서는 Phase 0 완료 및 각 Phase 마일스톤 종료 시 실측 결과에 따라 업데이트됩니다.*
