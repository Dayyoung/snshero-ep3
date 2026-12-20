# Intent: SNSHero 메인 프로모션 11개 기능 카드 인게임 슬라이드쇼 업그레이드

- **확정일:** 2026-12-14
- **상태:** Confirmed

## 목표 (Outcome / Why)
`snshero.com` 메인 프로모션 페이지(`src/promo/PromoApp.tsx`)의 11개 기능 카드가 단일 정적 이미지 1장씩만 보여 단조로운 문제를 해결하고, 기능별 다양한 실제 인게임 장면을 슬라이드쇼로 생동감 있게 전달한다.

## 대상 (Who)
`snshero.com` 메인 랜딩 페이지에 접속하는 한국어·영어(글로벌) 방문자(PC 및 모바일).

## 배경 (Why now)
상단 히어로는 이미 타워모드 4장 슬라이더(`TowerHeroSlider`)로 움직이는 반면, 아래 11개 기능 카드만 정적 이미지 1장씩 고정돼 있어 게임의 풍부한 콘텐츠가 잘 드러나지 않음.

## 완료 기준 (Success)
1. **11개 기능 카드 × 각 3장 한·영 별도 WebP 캡처 (총 33장 × 2언어 = 66장):**
   - 대상 기능: `openworld`, `village`, `tower`, `party`, `story`, `mounts`, `fishing`, `worldboss`, `siege`, `arcade`, `card`
   - 기존 1장 활용 + 기능별 특색 있는 신규 인게임 장면 2장 이상 추가 캡처(`ko`/`en` 완전 분리, WebP 최적화).
2. **생동감 있는 슬라이드쇼 UX 구현 (`src/promo/PromoApp.tsx`):**
   - 뷰포트 진입 시(`IntersectionObserver`) 화면에 보이는 카드만 시차를 두고 부드러운 자동 크로스페이드(약 3.5~4초 간격).
   - 좌우 화살표 버튼, 하단 도트 인디케이터, 모바일 스와이프 지원.
   - 마우스 호버/포커스/터치 시 일시정지, `prefers-reduced-motion` 존중, 44px+ 터치 타깃 준수.
3. **데스크톱(`1280×800`) 및 모바일(`390×844`) 한·영 양방향 Playwright 검증 통과:**
   - 모든 슬라이드 이미지 로드 100%, 가로 스크롤 0, EN 화면 한글 미노출, 콘솔 오류 0건.

## 제약 조건 (Constraint)
- 경량 WebP + 지연 로딩(`loading="lazy"`)으로 모바일 성능 저하 방지.
- 기존 상단 히어로 슬라이더 디자인 톤(`#ddd7c2` · `#231e19` · `#9f1d20` · `#f5d27a`)과 시각적 일관성 유지.
- 한국어(`ko`) / 영어(`en`) 스크린샷 및 캡션 100% 분리.

## 하지 않을 것 (Out of scope)
- 상단 히어로 슬라이더(`TowerHeroSlider` 4장) 구성 변경
- 다른 서브 페이지(`/license`, `/game` 가이드 등) 수정
- MP4/GIF 영상 임베드 작업

## 주요 참조 경로
- 랜딩 페이지: `src/promo/PromoApp.tsx`
- 캡처·WebP·검증 스크립트: `scripts/promo_landing/scenes.py`, `scripts/promo_landing/capture.py`, `scripts/promo_landing/export_webp.py`, `scripts/promo_landing/verify_landing.py`
- 스크린샷 출력 경로: `public/promo-assets/screenshots/`
