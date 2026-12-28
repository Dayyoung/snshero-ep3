# 프로젝트 지침 (SNSHero Revolution)

## 1. 브랜치 우선 작업 · 커밋 및 푸시 정책 (모든 세션 의무)
- **작업 시작 전 새 작업 브랜치 생성 필수**: 코드 수정, 기능 개발, 버그 수정, 문서 편집 등 어떠한 작업도 `main`에서 직접 수정·커밋하지 않습니다. 작업 착수 직전 최신 소스를 받은 뒤(`git pull --rebase --autostash origin main`) 즉시 새 작업 브랜치(`git checkout -b feat/...` 또는 `fix/...`, `docs/...`)를 생성해 그 위에서 작업하고 로컬 커밋(`git commit`)만 수행합니다.
- **원격 저장소 푸시(`git push`)는 절대 자동으로 실행하지 않습니다.** (`launchd`가 `main` 브랜치를 자동 감시하므로, 작업 브랜치를 유지해야 미완성/미승인 코드가 자동 푸시되지 않습니다.)
- 오직 사용자가 `/git-push` 명령을 입력하거나 명시적으로 푸시를 요청할 때만 **현재 작업 브랜치를 `main`에 병합(`git checkout main && git merge <branch>`)한 뒤 `git push origin main`을 실행**합니다.
- 커밋 메시지는 변경 사항을 명확하게 설명해야 합니다.

## 2. 디자인 지침 및 화면 미니멀리즘 원칙 (Progressive Disclosure)
- UI의 일관성과 사용자 경험을 최우선으로 고려합니다.
- **첫 화면 단순화 & 버튼 과밀 원천 방지**: 기능 추가 시 첫 화면에 무분별하게 버튼을 평면 나열하지 않습니다.
- **상위/하위 계층화 및 팝업 허브화**: 첫 화면은 3~4개의 핵심 상위 카테고리만 단순하게 표시하고, 세부 기능은 아코디언 메뉴 또는 팝업(모달 허브)으로 구성하여 짜임새 있는 UX를 유지합니다.
- OpenCode.ai Monospace 서체, 웜크림/잉크 팔레트, 1px hairline 보더, 0px/4px 모서리 반경의 플랫 디자인을 100% 준수합니다.

## 3. 다국어 지원 (i18n)
- 신규 텍스트 추가 또는 기존 텍스트 수정 시, 아래 12개 언어팩을 모두 업데이트해야 합니다:
  - 한국어 (`ko`)
  - 영어 (`en`/`gb`)
  - 일본어 (`ja`)
  - 중국어 간체 (`zh-CN`)
  - 중국어 번체 (`zh-TW`)
  - 독일어 (`de`)
  - 스페인어 (`es`)
  - 프랑스어 (`fr`)
  - 인도네시아어 (`id`)
  - 러시아어 (`ru`)
  - 태국어 (`th`)
  - 베트남어 (`vi`)
- 번역은 문맥에 맞게 정확하게 수행되어야 합니다.

## 4. 데이터 저장소 정책 (LocalStorage Only)
- 모든 변경, 수정, 삭제, 추가되는 게임 데이터(카드 인벤토리, 덱, 재화, 스탯, 아이템, 강화 레벨 등)는 100% 로컬스토리지(LocalStorage) 기반으로 동작 및 영구 보존됩니다.
- 클라우드 인증이나 네트워크 변경으로 인해 로컬스토리지 데이터가 초기화되거나 유실되지 않도록 보장합니다.

## 5. AI Studio 및 웹 샌드박스 환경 import-analysis 오류 방지 절대 원칙
- **디렉토리 직접 import 금지**: `from './lib/webMcp'`와 같이 폴더명만으로 import하지 마십시오. 반드시 `src/lib/webMcp.ts`와 같이 루트 단일 진입점 파일을 두고 import하거나, `from './lib/webMcp/index'`처럼 명확한 파일 경로를 지정하십시오.
- **App.tsx 정적/동적 import SPOF 원천 차단 (Glob 로더 필수)**: `App.tsx`에서 신규 뷰나 컴포넌트를 추가할 때 `import('./...')` 고정 경로 문자열을 직접 쓰면 파일 누락 시 Vite `import-analysis` AST 분석 단계에서 전체 앱이 Fatal Error로 다운됩니다.
  - 신규 뷰: 반드시 `safeLazy(loadViewSafely('ViewName'), 'ViewName')` (`import.meta.glob('./views/*.tsx')` 기반)
  - 신규 컴포넌트: 반드시 `safeLazy(loadComponentSafely('ComponentName'), 'ComponentName')` (`import.meta.glob('./components/*.tsx')` 기반)
  - 보조 라이브러리: `import.meta.glob` 또는 dynamic loader를 통해 파일 부재 시에도 0에러로 부드럽게 무시되도록 보호할 것.


