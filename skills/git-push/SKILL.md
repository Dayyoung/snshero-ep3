---
name: git-push
description: 사용자의 요청 시에만 로컬 커밋된 변경사항을(작업 브랜치인 경우 main에 병합 후) 원격 저장소(origin main)로 푸시(git push)하는 스킬
---

# /git-push 스킬 지침서

## 개요
이 스킬은 사용자가 `/git-push` 명령어를 입력하거나 명시적으로 원격 저장을 요청할 때만 실행됩니다. 현재 작업 중인 브랜치가 `main`이 아니라면 먼저 `main` 브랜치로 병합한 뒤, `git push origin main`으로 원격 저장소에 반영합니다.

## 절대 원칙
- 일반적인 코드 수정 및 작업 완료 시에는 **새 작업 브랜치에서 로컬 커밋(`git commit`)만 수행**하고 **원격 푸시는 절대 자동으로 실행하지 않습니다.**
- 오직 사용자가 `/git-push`를 직접 호출하거나 명시적으로 "푸시해줘"라고 요청할 때만 이 스킬의 병합·푸시 절차를 실행합니다.

## 수행 절차
1. **현재 브랜치 및 로컬 Git 상태 확인**:
   ```bash
   CURRENT_BRANCH=$(git branch --show-current)
   git status
   ```
   - 작업 브랜치에 커밋되지 않은 변경사항(이번 작업 파일)이 남아 있다면, 먼저 작업 브랜치에서 스테이징 및 `git commit`을 완료한 뒤 다음 단계로 넘어갑니다.

2. **작업 브랜치 조건부 `main` 병합 (`CURRENT_BRANCH != main`인 경우 필수)**:
   - **현재 브랜치가 `main`이 아닌 경우** (`feat/...`, `fix/...`, `style/...`, `docs/...` 등):
     ```bash
     git checkout main
     git pull --rebase --autostash origin main
     git merge "$CURRENT_BRANCH"
     ```
     - 충돌(conflict)이 발생하면 임의로 덮어쓰지 않고 최신 원격 변경사항과 작업 브랜치 변경사항을 모두 보존하도록 안전하게 해결한 뒤 병합 커밋을 완료합니다.
     - 병합 후 필요 시 로컬 작업 브랜치를 정리합니다(`git branch -d "$CURRENT_BRANCH"`).
   - **이미 현재 브랜치가 `main`인 경우**:
     ```bash
     git pull --rebase --autostash origin main
     ```

3. **원격 푸시 실행**:
   ```bash
   git push origin main
   ```

4. **결과 보고**:
   - 작업 브랜치에서 `main`으로 병합 수행 여부(브랜치명), 푸시 성공 여부, 최종 `origin/main` 커밋 해시/내역을 사용자에게 한국어로 안내합니다.
