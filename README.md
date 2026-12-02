# SKMD 번들메이커

CMS 세트상품을 읽어 스타일코리안 어드민에 번들을 등록하고, 번들 마진을 계산하는 사내 도구입니다. TypeScript + Next.js(App Router)로 만들었습니다.
실제 등록은 사람이 확인창에서 눌러야만 진행됩니다. 기본 동작은 시험 입력(저장 안 함)입니다.

## 필요한 것
- Node.js 20 이상, npm
- Aside 앱과 Aside CLI(`aside`). **서버 PC 운영자 계정이 항상 로그인**되어 있어야 합니다(서버가 켜져 있는 동안).
- 앱은 서버 PC에서 `http://127.0.0.1:4310` 으로만 열립니다. 외부 공개·터널은 하지 않습니다.

## 실행
- 서버 PC(윈도우): `start.cmd`
- 맥/리눅스: `./start.sh` (백그라운드: `./start.sh --background`, 종료: `./stop.sh`)
- 직접: `npm run build && npm run start -- -H 127.0.0.1 -p 4310` / 개발 `npm run dev -- -H 127.0.0.1 -p 4310`
- 점검: `npm run typecheck && npm run lint && npm test && npm run build`

### 서버 PC 설정 (윈도우, 운영자가 한 번)
1. Aside 앱을 시작 프로그램에 등록하고 로그인 상태 유지로 한 번 로그인해 둡니다.
2. `start.cmd` 를 로그온 시 자동 실행에 등록합니다(예전 `start-share.cmd` 등록이 있으면 교체). 절전 방지 설정도 서버 PC에서 직접 합니다.
3. ngrok·cloudflared 가 켜져 있거나 자동 실행에 등록돼 있으면 끄고 등록을 지웁니다.
4. 작업용 Aside 공간은 하나입니다. 프로필 ID를 고르려면 `.env.local` 의 `ASIDE_PROFILE`(`aside host profiles`로 확인), 기본은 계정의 첫 프로필의 incognito 창입니다. 로그인 창은 서버 PC에 설치된 Chrome으로 열립니다(`playwright-core`, 브라우저는 따로 받지 않음).

## 구조 한눈에
- **로그인만 Playwright**(설치된 Chrome 창)로 한다. 사용자가 상단바의 "로그인 필요" 칩을 누르면 Chrome 창이 열리고, 그 창에서 직접 로그인(2차 인증 포함)한다. 우리 시스템은 비밀번호를 받지 않는다.
- 로그인되면 세션(쿠키)을 **사용자별로 암호화해 저장**한다(`.data/state`, AES-256-GCM, 키는 `.env.local`의 `SESSION_ENC_KEY` 또는 `.data/session.key`, 둘 다 커밋 금지). 로그아웃·8시간 미사용이면 지운다. 쿠키 값은 로그에 남기지 않는다.
- **Aside는 서버 관리자 한 명만 로그인**해 둔다(서버가 켜져 있는 동안, 1분마다 상태 확인). 사용자별 Aside 프로필·슬롯은 없고, 작업용 Aside 브라우저 공간은 **하나**다. 여러 사용자가 동시에 로그인해 있을 수 있다(세션은 우리 저장소에 있다).
- 조회·시험 입력·등록은 **백그라운드 작업**으로 서버 대기열(한 번에 한 건)에서 돈다. 상단바의 "작업 n건 진행 중" 칩에서 단계·경과·결과를 보고, 끝나면 토스트(탭이 가려져 있으면 브라우저 알림)로 알려 준다. 작업 결과는 세션별로 `.data/jobs.json`에 남아 새로고침해도 사라지지 않는다.

### Aside 작업의 사용자 세션 교체 (swap)
Aside 공간이 하나뿐이라, **Aside 페이지가 필요한 작업**은 직렬 대기열에서 이렇게 돈다: ① 그 사이트의 Aside 쿠키 삭제 → ② 작업 소유자의 저장된 세션을 넣음 → ③ Aside에서 로그인 확인 → ④ 작업 → ⑤ 다시 삭제(규칙은 `src/server/swap-core.ts`, 가짜 Aside로 시험: `swap-core.test.ts`). 한 번에 한 작업만 돌기 때문에 사용자끼리 세션이 섞이지 않는다.
- Aside `repl`에는 `addCookies`/`cdp`가 없어 페이지 안의 `document.cookie`로만 심고 지운다. **httpOnly 쿠키는 옮길 수도, 지울 수도 없다.** 그런 사이트는 사용자별 Aside 작업이 불가능해 `HANDOFF_FAILED`로 멈추고(관리자 세션으로 몰래 대체하지 않음), 지워지지 않는 로그인이 남으면 `SPACE_DIRTY`로 이후 작업을 막는다.
- 로그인 직후 자동으로 "옮겼다 지우기" 시험을 해서 결과를 상단바 칩 팝오버에 보여 준다(Aside 작업 가능/불가).

### 엔드포인트별 방식 (HTTP 저장 세션 vs Aside 페이지)
| 대상 | 방식 | 실제 로그인으로 확인 |
|---|---|---|
| CMS 상품구성 `/Sys/GetList` (USP_PROD R07) | HTTP 저장 세션 우선, 응답이 JSON이 아니면 Aside 페이지로 대체 | 미확인 |
| CMS 상품명 `/ProdProcess/List` (prod_cd 정확 일치) | HTTP 우선, 대체 있음 | 미확인 |
| CMS 공급가 계산용 구성품 목록(`/Sys/GetList`) | HTTP 우선, 대체 있음 | 미확인 |
| CMS 목록 스캔(`/ProdProcess/List` 전체), 상세 화면, 세트 여부 확인 | Aside 페이지 (`gfnGetFlagName` 등 화면 함수 필요) | 미확인 |
| CMS 재고·판매·평균단가 (`/ImsReport/*`, `apiHelper`) | Aside 페이지 (화면의 API 헬퍼·토큰 필요) | 미확인 |
| 스타일코리안 상품 검색·읽기·목록·브랜드 | Aside 페이지 (화면이 그려낸 표를 읽음) | 미확인 |
| 스타일코리안 상품 등록 폼(TipTap 에디터·이미지 업로드) | Aside 페이지 (렌더링 필요) | 미확인 |
| 로그인 유효성 확인 | CMS: HTTP JSON, 스타일코리안: HTTP HTML | 미확인 |

HTTP 방식은 요청 헤더(`X-Requested-With`, `Accept`, 쿠키)를 기존 화면의 jQuery ajax와 같게 보내고, 응답이 JSON 스키마에 맞지 않으면 자동으로 Aside 방식으로 대체하므로 결과는 이전과 같다. 로그인 후 `scripts/probe-session.ts`가 위 "미확인"을 실제로 확인해 준다.

### 로그인 시험 한 번으로 확인하기
`npx tsx --conditions react-server scripts/probe-session.ts both` — 열리는 Chrome 창에서 CMS, 이어서 스타일코리안에 로그인하면 쿠키 이름·도메인·httpOnly/secure 여부(값 제외), 이동 경로(호스트·경로·쿼리 이름만), 토큰처럼 보이는 쿼리 이름, 저장 세션으로 서버 HTTP 요청이 되는지, Aside로 세션을 옮겼다 지우는 시험 결과, 계정 이름이 보이는 위치 후보를 출력한다. 앱에서는 칩을 눌러 로그인하면 같은 일이 자동으로 일어난다.

### 로그인 화면 조사 결과 (로그아웃 상태에서 열어서 확인)
- CMS: `cms.siliconii.com` 에 로그인 없이 들어가면 `auth.siliconii.com` 로 이동합니다. 입력칸 `uid`, `pwd`, 버튼 `#login`. 로그인 여부는 CMS 주소로 들어갔을 때 로그인 화면으로 튕기는지로 판별합니다.
- 스타일코리안: `/admin/products` 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼 `loginForm`의 `mb_id`(이메일), `mb_password`, 제출 버튼. 로그인 여부는 그 안내 문구/"상품 목록" 표시로 판별합니다.
- 두 로그인 화면 모두 로그인 전에는 캡차·2단계 인증 요소가 보이지 않았습니다(제출 후 나타나는지는 확인하지 못했습니다).

## 설정
`.env.example` 을 `.env.local` 로 복사해 씁니다(커밋 금지). 비밀번호·토큰은 두지 않습니다.
- `DEV_OPERATOR_SESSION=1` **개발 전용**: 모든 접속을 운영자 기본 Aside 프로필에 연결해 기능(조회·마진·썸네일·시험 입력)을 확인합니다. 사용자별 로그인·로그아웃은 막힙니다. 운영에서는 켜지 않습니다.

## 폴더 구조
```
src/app/         화면(App Router) + api/ (Route Handlers)
src/server/      서버 전용: aside.ts(aside mcp + MCP SDK) swap*.ts(사용자 세션 교체) pw-login.ts(Playwright 로그인) session*.ts http-session.ts jobs.ts login.ts health.ts cms.ts sk.ts thumb.ts bundle.ts setjob.ts guard.ts
src/shared/      화면·서버 공용 타입·오류 문구·순수 규칙(rules/, vitest 시험)
src/components/  ui/ shell/ 와 화면별 컴포넌트
src/lib/api.ts   브라우저에서 서버를 부르는 함수
src/styles/      tokens.json(DTCG) tokens.css (디자인 토큰 단일 소스)
DESIGN_TOKENS.md UI 규격서, CLAUDE.md 작업 규칙
```
로그(`logs/`), 세션 기록(`.data/`), 기준 결과(`baseline/`)는 커밋하지 않습니다.
