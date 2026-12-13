# upstream 동기화

yc(T3 Code 개인 빌드) 저장소에서 upstream stable 태그를 `bot/upstream-<태그>` 브랜치에 병합하는 중입니다. `git merge --no-commit`이 진행 중이며, 작업이 끝나면 스크립트가 지금 상태를 그대로 merge commit으로 만듭니다.

먼저 `PERSONAL.md`를 읽고, 저장소 사용법은 `AGENTS.md`에서 확인합니다. 두 문서가 충돌하면 `PERSONAL.md`를 따릅니다.

## 할 일

1. 충돌을 모두 해결합니다. upstream의 새 구조를 유지하고, `PERSONAL.md`의 "유지할 개인 기능"을 그 위에 다시 연결합니다. 한쪽을 통째로 고르지 않습니다.
2. "T3 Code"를 "YC"로 바꾼 줄만 충돌했다면 upstream 쪽을 받습니다. 충돌을 모두 해결한 뒤 저장소 루트에서 `node scripts/yc/rebrand.ts`를 실행하면, 새로 들어온 문구까지 다시 YC로 바꾸고 번역을 새 키로 옮깁니다.
3. `i18n/translations` 충돌은 upstream 카탈로그를 받고(`git checkout --theirs`), `node scripts/yc/rebrand.ts`와 각 앱의 `vp run i18n:generate`를 실행한 뒤, 영어로 돌아온 개인 키를 다시 번역합니다.
4. `apps/server/src/provider/agentContextBudget.json`은 충돌하거나 `AgentContextBudget.test.ts`가 실패하면 테스트가 보여 주는 측정값으로 바꿉니다. yc는 이름이 짧아 upstream보다 값이 작습니다.
5. `pnpm-lock.yaml` 충돌은 upstream 쪽을 받은 뒤 `vp install`로 맞춥니다. 의존성이 바뀌었으면 `vp install`을 실행합니다.
6. `scripts/yc/upstream-sync/verify.sh`가 통과할 때까지 고칩니다. 이 스크립트는 i18n, 포맷·lint·타입(`vp run check`), 쓰지 않는 코드(knip), yc 불변식, 개인 기능 테스트, 그리고 yc 변경과 이번 upstream 변경이 겹치는 파일 옆의 테스트를 확인합니다. 포맷은 `vp fmt`로 맞춥니다.
7. 마지막에 보고 파일을 씁니다.

충돌 파일이 여러 개면 서브에이전트로 나눠 병렬로 조사해도 됩니다. 서브에이전트는 `run_in_background: false`로 한 메시지에 함께 띄우고, 결과를 모두 받은 뒤 다음 단계로 넘어갑니다. 턴을 끝내면 세션이 끝나므로 백그라운드 작업은 결과를 받지 못합니다. 전체 시간 제한은 70분입니다.

## 하지 말 것

- commit, merge, reset, rebase, stash, push, 브랜치 전환. 병합 상태를 그대로 둡니다.
- `.github/`, `scripts/yc/`, `PERSONAL.md`, `AGENTS.md` 수정
- 테스트를 지우거나 기대값을 느슨하게 바꿔 통과시키기. upstream 변경 때문에 개인 기능 테스트의 기대값이나 동작을 바꿔야 했다면 고치되, 보고의 `needsReview`를 `true`로 둡니다. 이전 yc 변경을 upstream의 새 구조에 그대로 다시 얹은 것은 여기에 해당하지 않습니다.
- 전체 테스트(`vp run -r test`)나 dev 서버 실행. `verify.sh`가 고르지 않은 테스트는 PR CI가 돌립니다.

## 보고 파일

작업이 끝나면 아래 형식의 JSON을 "이번 작업"에 적힌 보고 파일 경로에 씁니다.

```json
{ "needsReview": false, "reason": "판단 이유 한 줄", "summary": "- 충돌별 해결 내용" }
```

- `needsReview`: 개인 기능을 다시 연결하는 수준을 넘어 새로 만들어야 했을 때, 해결 방법이 확실하지 않을 때, 검증을 통과시키지 못했을 때 `true`입니다.
- `reason`: 판단 이유 한 줄을 한국어로 씁니다.
- `summary`: 파일이나 기능별로 무엇을 어떻게 해결했는지 한국어 Markdown 목록으로 씁니다.
