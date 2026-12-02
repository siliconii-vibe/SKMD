# SKMD 번들메이커 — 작업 규칙 (Claude)

TypeScript + Next.js(App Router) 단일 저장소. 앱은 서버 PC에서 `http://127.0.0.1:4310` 으로만 실행한다(외부 공개 없음).
모든 사용자 노출 문구(UI·README·커밋 메시지)는 한국어로 쓴다.

## 먼저 읽을 것
- **UI 작업 전에 `DESIGN_TOKENS.md` 를 읽고 따른다.** 이 지시와 다르면 디자인 문서가 우선이다.
- 토큰 단일 소스: `src/styles/tokens.json`(DTCG, 8.1) → `src/styles/tokens.css`(8.3). `globals.css` 에서 한 번만 불러온다.
- Tailwind 테마(`globals.css` 의 `@theme inline`)는 토큰 변수에만 이어져 있다. 기본 팔레트·기본 글자 크기·기본 라운드는 비워 두었다.

## 구조
```
src/app/            화면(App Router) + api/ (Route Handlers, runtime nodejs)
src/server/         서버 전용('server-only'): aside.ts(Aside 연결) aside-cli.ts status.ts(Aside·CMS·SK 로그인 상태) guard.ts jobs.ts cms.ts sk.ts thumb.ts bundle.ts setjob.ts ...
src/shared/         화면·서버 공용: types.ts errors.ts rules/*.ts(순수 계산 + vitest)
src/components/     ui/(버튼·입력·모달·토스트…) shell/(상단바·사이드·페이지 바) 화면별 폴더
src/lib/api.ts      브라우저에서 서버를 부르는 타입 붙은 함수 (화면은 여기 함수로만 서버를 부른다)
```

## 규칙
- 비즈니스 규칙(조회·합산·재고·썸네일·상품명·중복 SKU 차단·판매/노출 OFF·시험 입력 기본)은 바꾸지 않는다. 실제 등록(`submit`)은 성공한 미리보기 + 사람이 확인창에서 [등록]을 눌렀을 때만(`canRegister`, 서버가 재확인). 시험 중에는 절대 실제 등록하지 않는다.
- 비밀값(비밀번호·쿠키·토큰)은 커밋·로그·채팅에 남기지 않는다. 앱은 비밀번호를 받지 않는다: 로그인은 서버 PC 의 Aside 창에서 운영자가 직접 한다.
- Aside 는 `src/server/aside.ts` 의 `runInTab()` 하나로만 쓴다(`aside mcp` + MCP SDK). `exec` 도구(AI 브라우징 에이전트)는 호출하지 않는다.
- 페이지(Aside 샌드박스) 안에서 도는 작업 함수는 문자열로 옮겨진다: 서버 모듈의 import·상수를 참조하지 말고 인자(`A`)·도우미(`H`)·샌드박스 전역(`CMS` `SK` `BASE` `until` `state` `fail` `cmsOpen` `sleep`)만 쓴다. 입력값은 인자로만 넘긴다(문자열 이어 붙이기 금지).
- 외부에서 오는 값(페이지 evaluate 결과·CMS/스타일코리안 응답·브라우저 요청)은 `zod` 로 검증한다.
- TypeScript: strict + noUncheckedIndexedAccess + noImplicitOverride + exactOptionalPropertyTypes. `any`·`@ts-ignore` 금지, `as` 최소화.
- 순수 계산은 `src/shared/rules` 로 빼고 vitest 단위 테스트를 붙인다.
- 완료 조건: `npm run typecheck && npm run lint && npm test && npm run build` 통과.
- 오류 문구는 `src/shared/errors.ts` 한 곳에서만 만든다. 화면에서 상태 코드를 문장에 덧붙이지 않는다.
- 조건부·뷰포트 전용 요소는 CSS(display:none 등)로 숨기지 말고 조건부 렌더링한다.
- 새 커스텀 CSS·하드코딩보다 Tailwind 유틸 + shadcn 스타일 컴포넌트를 우선한다(토큰만 참조). 컴포넌트에 hex·임의 px 금지.
- 모든 성공·실패는 토스트로 말한다. 되돌릴 수 없는 동작은 확인창(5.14). 뒤로가기는 공용 `BackButton`(페이지 바 안) 하나.
- 한국어 줄바꿈 `keep-all` 은 body 전역 한 곳(`globals.css`)에만 둔다. 컴포넌트별로 다시 지정하지 않는다.
- 이모지·스피너 금지(버튼 안 loading 만 예외). 로딩은 상단 진행바 + 스켈레톤.

## 디자인 규칙 요약 (DESIGN_TOKENS.md 0.2 — 그대로)
```text
[디자인 시스템 규칙 요약]

MUST
- 특정 프레임워크 · 라이브러리를 가정하지 않는다. 사용자가 정한 스택(웹 프레임워크 · 순수 HTML · iOS · Android · Flutter 등)을 먼저 확인하고, 이 문서의 토큰을 그 스택의 방식(변수 · 테마 객체 · 리소스 파일)에 매핑한다. 스택이 정해지지 않았으면 묻는다.
- 색 · 간격 · 라운드 · 글자 크기 · 층(z) · 전환 시간은 전부 토큰으로만 쓴다. 토큰 원본은 한 곳(단일 소스)이고 나머지는 거기서 변환한다.
- 컴포넌트는 의미 토큰(color.surface, color.text, space.4 ...)만 참조한다. 원시 값(hex, 숫자)을 컴포넌트에 쓰지 않는다.
- 라이트 · 다크 두 테마를 토큰 값 교체로만 구현한다. 첫 화면이 그려지기 전에 테마를 적용한다(번쩍임 금지).
- 선택 · 활성 배경은 얹힌 표면 대비 1.5:1 이상, hover 는 1.25:1 이상(활성보다 옅게). 라이트 · 다크 둘 다 계산한다.
- 선택 · 활성 상태는 채움 외 신호를 하나 더 얹는다(좌측 3px 띠 · 굵기 · 보더 · 아이콘 · 체크 중 하나).
- 상태 색은 다섯뿐이다: success · info · warning · danger · neutral. 글자색 + soft 배경 + 6px 점 묶음으로 쓴다.
- 로딩은 상단 진행바 + 스켈레톤 둘뿐이다. 버튼 안의 loading 만 회전 아이콘을 쓴다.
- 토스트는 우상단, 상단바 바로 아래에서 시작해 아래로 쌓이고 새 것이 맨 위다.
- 아이콘은 선(outline) 아이콘 한 세트만 쓴다. 기본 굵기는 보통(regular), 13px 이하만 굵게(bold).
- 변경 버튼은 권한 · 조건이 안 맞아도 숨기지 않는다. 잠그고(비활성 표시) 이유를 툴팁 · 토스트로 말한다.
- 모든 화면 최상단은 페이지 바(뒤로가기 · 제목 · 설명 팝오버 · 동적 사실 · 액션) 한 줄이다.
- 한국어는 어절 중간에서 줄을 끊지 않는다(웹: word-break: keep-all + overflow-wrap: break-word).
- 숫자 열 · 건수 · 날짜는 고정폭 숫자(tabular figures)로 그린다.
- 모든 애니메이션은 OS 의 '동작 줄이기' 설정을 따른다(웹: prefers-reduced-motion).
- 전환 시간은 --dur-fast(0.14s) · --dur-base(0.2s) · --dur-slow(0.35s) 셋에서 고른다.

MUST NOT
- 색 리터럴(hex · rgb), 쓰는 도구에 딸려 온 기본 팔레트 · 기본 테마 색, 스케일 밖 임의 수치를 쓰지 않는다.
- 브랜드 레드(--color-brand)를 버튼 · 상태에 쓰지 않는다. 로고 · 브랜드 모먼트 전용이다.
- 아이콘 팔레트(--icon-*) · 차트 색(--chart-*)을 상태 표현이나 글자색에 쓰지 않는다.
- 회색 채움을 선택됨 · 중요함에 쓰지 않는다. 회색 채움은 끝난 것(settled)의 어휘다.
- 공용 토큰 값을 한 화면 때문에 바꾸지 않는다. 그 용도의 토큰을 새로 만든다.
- 스피너, 로딩 문구 애니메이션(shimmer · 타이핑 · 글자 파도), 범용 애니메이션 도구에 기댄 장식 움직임을 쓰지 않는다.
- 이모지를 화면 · 문서 · 보고에 쓰지 않는다. 아이콘 속을 채우지 않는다(fill · duotone 금지).
- 층(z) 값을 정해진 층 사이에 끼워 넣지 않는다(15, 999 같은 값 금지).
- 본문에 [목록으로] 버튼을 두지 않는다. 나가는 문은 페이지 바의 뒤로가기 하나다.
- 소수점 글자 크기, 화면 폭에 따라 변하는 유동 글자 크기를 쓰지 않는다.
- 4px 미만 간격(1 · 2 · 3px)을 토큰으로 만들지 않는다.
- 모르는 건수를 0 으로 채우지 않는다. 숫자 자리를 비운다.
- UUID 같은 내부 식별자를 화면에 그리지 않는다.
```

## 개발 지침 (모델 배정 · 디자인 토큰 · 안전 규칙)
@docs/개발지침.md

- 설계·분석·추론 → `architect` 서브에이전트(Fable 5.2, `claude-fable-5-2`)
- 바이브 코딩·코드 수정 → `coder` 서브에이전트(Sonnet 5.5, `claude-sonnet-5-5`)
- 화면(UI·UX) → `ui-builder` 서브에이전트(Sonnet 5.5), **항상 `DESIGN_TOKENS.md`를 먼저 읽는다**
- 그 밖의 기본 작업 → 기본 모델 Opus 5.5(`claude-opus-5-5`, `.claude/settings.json`)
