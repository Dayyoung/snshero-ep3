# SNSHero Supabase 연동 · `/community` 게시판 · 게임/랭킹/길드 영구 저장 의도서

## 1. 목표 (Why)
- 기존 Supabase 프로젝트(`wejvbrmytnaplxweapag`, `https://supabase.com/dashboard/project/wejvbrmytnaplxweapag`)의 기존 데이터를 초기화하고 SNSHero 공식 백엔드로 연동한다.
- 검색엔진 및 AI 검색(GEO/SEO/AEO)에 노출되는 공식 `/community` 게시판과 실제 게임 스크린샷이 포함된 6대 전략 가이드를 구축해 신규 유저 유입과 커뮤니티 활성화를 도모한다.
- 게임정보·랭킹정보·길드정보를 Supabase에 영구 저장·동기화하되, 온라인 불안정·타임아웃 시 `localStorage`로 즉시 폴백해 데이터 유실과 화면 멈춤을 원천 차단한다.

## 2. 대상 (Who)
- 검색·AI 답변을 통해 유입되는 신규 방문자 및 공략을 찾는 플레이어
- 별도 회원가입 없이 간편하게 글·사진을 올리고 랭킹/길드 활동을 이어가고 싶은 모바일·PC 게이머

## 3. 핵심 포함 범위 (In Scope)
1. **Supabase DB & Storage 초기화 (`wejvbrmytnaplxweapag`)**
   - 기존 데이터 삭제·초기화 후 테이블(커뮤니티 게시글/댓글, 이미지 Storage 버킷, 게임정보 스냅샷, 글로벌 랭킹, 길드/길드원/길드채팅) 및 익명 접근용 RLS 정책 구축
   - 프로젝트 키(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) 확인 및 연동
2. **`/community` 페이지 신규 개발 및 홈(`/`) 연결**
   - 기존 SNSHero 디자인 가이드(`DESIGN.md` 및 기존 화면 스타일) 준수, 한·영(`ko`/`en`, `heroLang.ts`) 100% 지원, 모바일 우선(`360px~430px`, 터치 타깃 `44px+`, 광고 세이프존 `32px+`)
   - 비로그인 UX: 닉네임 + 비밀번호로 글/사진 게시·수정·삭제 및 댓글 작성
   - **GEO / SEO / AEO 최적화**: 시맨틱 HTML, `title`/`description`/`canonical`/OG/Twitter 메타, JSON-LD(`DiscussionForumPosting`, `Article`, `HowTo`, `FAQPage`), `sitemap.xml` 반영, 검색/AI 크롤러를 위한 정적 프리렌더링(또는 SSR/빌드 시 HTML 시드)
3. **6대 공식 전략 가이드 작성 & 실제 게임 스크린샷 첨부**
   - 게임시작가이드 / 게임중급가이드 / 게임고급가이드 / 종족별전략가이드 / 보가트공략가이드 / 실시간공략가이드
   - 실제 인게임 화면을 캡처해 첨부하며, 영문 모드에서는 영문 UI 스크린샷 분리 원칙(`AGENTS.md`) 준수
4. **게임정보 · 랭킹정보 · 길드정보 Supabase 저장 및 장애·용량초과·프로젝트 중단 폴백**
   - `localStorage`를 1차 원본으로 유지해 오프라인·오류 시 데이터 초기화·유실 절대 방지
   - 비로그인 `peerId` 기반 자동 동기화(프로필·레벨·재화·보유 카드/덱·여정 진행도·전적 스냅샷 + 선택적 기기 이전 복구 코드), 공식 글로벌 랭킹, 영구 길드/길드 채팅
   - **네트워크 장애/타임아웃 및 프로젝트 삭제·용량 초과 폴백 필수**:
     - 모든 Supabase 요청에 명시적 타임아웃(예: 3~5초)을 적용하고, 타임아웃·오프라인뿐만 아니라 **Supabase 프로젝트 삭제·일시정지·무료 용량/트래픽 초과(402/413/429/507/5xx/DNS 오류)로 서버가 완전히 작동하지 않는 경우에도** 에러 크래시 없이 자동으로 **로컬스토리지 단독 모드(Circuit Breaker + LocalStorage Fallback)**로 전환한다.
     - 폴백 상태에서도 게임정보·랭킹·길드 및 `/community`(정적 시드 6대 가이드 열람과 로컬 게시글·댓글·이미지 캐시)가 멈춤 없이 정상 작동하도록 보장하며, Supabase 복구 시 미동기화 로컬 데이터를 안전하게 재동기화한다.

## 4. 완료 기준 (Success Criteria)
- Supabase `wejvbrmytnaplxweapag` 초기화 및 스키마/Storage/RLS 정상 동작
- 홈(`/`)에서 `/community`로 이동 가능하며 글·사진 작성/수정/삭제/댓글 정상 동작
- 6대 공식 가이드가 실제 게임 스크린샷과 함께 게시되어 있으며, SEO/GEO/AEO 메타 및 JSON-LD 검증 통과
- 게임정보·랭킹·길드 데이터가 Supabase에 저장·조회되고, 네트워크 차단·타임아웃 및 Supabase 프로젝트 삭제/일시정지/용량 초과 시에도 `localStorage` 단독 모드로 매끄럽게 폴백·작동함을 Playwright(데스크톱 + 모바일, 한·영 양방향) 및 프로덕션 빌드로 검증
- 작업 전 `git pull`, 작업 후 로컬 `git commit` 및 `WORK_LOGS.md` 기록

## 5. 하지 않을 것 (Out of Scope)
- 이메일/OAuth 소셜 로그인 회원가입 시스템 도입
- 1:1 실시간 대전 턴 중계용 기존 WebSocket 서버를 Supabase로 전면 교체
- `/stone.html`(`src/stone/**`) 수정 및 수집 가능 카드 382장 동결 규칙 변경
- 자동 `git push` (사용자가 `/git-push`를 요청할 때만 푸시)
