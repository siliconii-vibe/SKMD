# SK MD 업무포털 — 작업 규칙 (Claude)

TypeScript + Next.js(App Router) 단일 저장소. 서버 PC에서 `http://127.0.0.1:4310` 으로만 실행한다(외부 공개 없음). 운영자가 서버 PC의 Aside 에 CMS·스타일코리안을 로그인해 두면, 앱이 Aside 백그라운드 탭으로 조회·입력·등록을 대신한다.
사용자에게 보이는 문구(UI·README·커밋 메시지)와 코드 주석은 한국어로 쓴다.

## 구조
```
src/app/            화면(App Router) + api/ (Route Handlers, runtime nodejs)
src/server/         서버 전용('server-only'): aside.ts(Aside 연결) aside-cli.ts status.ts guard.ts jobs.ts cms.ts sk.ts thumb.ts bundle.ts setjob.ts
src/shared/         화면·서버 공용: types.ts errors.ts rules/(순수 계산 + vitest)
src/components/     ui/ shell/ jobs/ + 화면별 폴더
src/lib/api.ts      브라우저에서 서버를 부르는 함수 (화면은 여기 함수로만 서버를 부른다)
src/styles/         tokens.json(DTCG 단일 소스) → tokens.css
```

## 꼭 지킬 것
- 실제 등록은 성공한 미리보기 + 확인창 [등록] 뒤에만 시작한다(`canRegister`, 서버가 재확인). 개발·시험 중에는 등록·저장을 하지 않는다. CMS는 조회만 한다. (예외: 사용자가 화면에서 직접 켠 [무컨펌] — 개발지침 §3, 과장님 승인 전 운영 사용 금지)
- 비즈니스 규칙(조회·합산·재고·썸네일·상품명·중복 SKU 차단·판매/노출 OFF)은 바꾸지 않는다.
- 비밀값(비밀번호·쿠키·토큰)은 커밋·로그·채팅에 남기지 않는다. 앱은 비밀번호를 받지 않는다.
- Aside 는 `src/server/aside.ts` 의 `runInTab()` 하나로만 쓴다. `exec`(AI 브라우징)는 호출하지 않는다.
- 페이지(Aside 샌드박스) 안에서 도는 작업 함수는 문자열로 옮겨진다: 서버 모듈의 import·상수를 참조하지 말고 인자(`A`)·도우미(`H`)·샌드박스 전역만 쓴다. 입력값은 인자로만 넘긴다.
- 외부 입력은 `zod` 로 검증한다. 오류 문구는 `src/shared/errors.ts` 한 곳에서만 만든다.
- UI는 `src/styles/tokens.css` 의 토큰만 쓴다. `DESIGN_TOKENS.md` 는 통째로 읽지 말고, 새 토큰·새 컴포넌트가 필요하거나 규칙이 헷갈릴 때 해당 절만 찾아 본다.
- 완료 조건: `npm run typecheck && npm run lint && npm test && npm run build` (+ `npm run knip`).

세부 규칙(모델 배정·UI·안전·비밀값·코드·Git)은 아래 지침이 전부다.

@docs/개발지침.md

## 모델 배정 요약
- 설계·분석·추론 → `architect`(Fable 5.2) / 코드 수정 → `coder`(Sonnet 5.5) / 화면 → `ui-builder`(Sonnet 5.5) / 그 밖 → 기본 Opus 5.5(`.claude/settings.json`)
