# 타워모드 전용 전투 OST 4곡 제작 · 유튜브 업로드 · 인게임 연동 의도서

- 확정일: 2026-12-22

## 1. 목표 (Outcome / Why)
- 기존 타워모드 전투에서도 서정적인 OST가 재생되어 전투 텐션과 어울리지 않는 문제를 해결한다.
- Google Flow Music으로 가사 없는(Instrumental) 전투 OST 4곡(**일반 웨이브용 2곡 + 보스전용 2곡**)을 제작한다.
- 각 곡의 영문 16:9 썸네일(Google Flow Nano Banana 3)을 제작해 `@snshero` 유튜브에 Track 13~16으로 업로드하고 기존 공식 OST 플레이리스트에 등록한다.
- 완료 후 메인 게임(`src/quest/`)의 타워모드 전투에 일반 웨이브(2곡 순환) ↔ 보스전(2곡 순환) 자동 전환 BGM으로 적용하고, 인게임 OST 앨범(`src/quest/ostCatalog.ts`)에도 Track 13~16으로 등록한다.

## 2. 대상 (User)
- 타워모드 전투를 플레이하는 SNSHero 유저 및 `@snshero` 유튜브 OST 청취자.

## 3. 완료 기준 (Success)
1. 가사 없는 전투 OST 4곡(일반 웨이브 2곡: 빠르고 경쾌한 액션 전투 톤 / 보스전 2곡: 웅장하고 긴박한 보스 배틀 톤) 생성 및 웹 최적화 오디오(`public/quest-assets/ost/`) 저장
2. Google Flow Nano Banana 3로 영문 16:9 썸네일 4종 제작 및 16:9 OST 영상 4편 렌더링
3. `@snshero` 유튜브 채널에 영문 제목·설명·영문 썸네일로 Track 13~16 업로드 및 기존 공식 OST 플레이리스트 등록 완료
4. 메인 게임(`src/quest/`) 타워모드 전투에서 일반 웨이브 2곡 / 보스전 2곡 상황별 로테이션 및 자동 전환 동작 확인
5. 인게임 OST 앨범(`src/quest/ostCatalog.ts`)에 Track 13~16 등록 및 한·영 메타데이터 반영
6. 프로덕션 빌드 및 동작 검증 통과 후 로컬 `git commit` 완료 (자동 `git push` 금지)

## 4. 제약 조건 (Constraint)
- 작업 착수 전 `git pull` 필수 (`AGENTS.md` 준수)
- 가사 없는 인스트루멘탈(Google Flow Music) 필수
- `@snshero` 유튜브 100% 영문 원칙(영어 제목, 영어 설명, 영어 텍스트 전용 썸네일) 준수
- 썸네일 이미지는 반드시 Google Flow `Nano Banana 3` 프로젝트(`https://flow.google.com/project/cc5830fc-ffd9-4f7d-a544-47b9d4a8e5f8`)에서 생성
- `heroLang.ts` 한·영 이중 언어 준수, 자동 `git push` 금지(로컬 커밋만)

## 5. 하지 않을 것 (Out of scope)
- 필드모드의 기존 서정적 OST 변경
- 별도 바벨탑 페이지(`src/tower/`) BGM 교체
- 보컬(가사) 버전 제작
- 9:16 쇼츠 별도 제작·업로드
- 원격 `git push`
