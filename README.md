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
4. 사용자별 브라우저 공간: Aside 앱에서 프로필을 미리 만들고(예: 사용자 슬롯 1~5) `.env.local` 의 `ASIDE_SLOTS` 에 프로필 ID를 적습니다(`aside host profiles`로 확인).

## 로그인 방식
| 항목 | 누구 계정 | 어디서 |
|---|---|---|
| Aside | 서버 PC 운영자 | 서버 PC에서 한 번(앱이 유지). 서버가 시작할 때와 1분마다 상태를 확인하고, 꺼지면 다시 실행을 1회 시도합니다. 안 되면 모든 작업 버튼을 잠그고 화면 위에 안내합니다. |
| CMS | **접속한 사용자 본인** | 홈 화면의 시작 전 체크리스트 |
| 스타일코리안 어드민 | **접속한 사용자 본인** | 홈 화면의 시작 전 체크리스트 |

- 사용자 비밀번호는 로그인에만 쓰고 바로 버립니다(저장·로그 없음). 서버는 모든 API 실행 전에 필요한 로그인을 다시 확인하고, 안 돼 있으면 `CMS_LOGIN_REQUIRED` / `SK_LOGIN_REQUIRED` 로 거절합니다.
- 접속하면 무작위 `sid`(httpOnly·SameSite=Lax 쿠키)가 발급되고, 로그인하는 순간 그 사용자 전용 Aside 브라우저 공간(슬롯)에 연결됩니다. 로그아웃하거나 8시간 쓰지 않으면 공간을 반납하며 사이트를 로그아웃합니다.
- 프로필이 하나뿐인 PC는 그 프로필의 incognito 창 하나(슬롯 1개)로 동작하고, 동시에 한 사용자만 쓸 수 있습니다. incognito 창이 없으면 서버가 한 번 열어 봅니다.
- 캡차·2단계 인증이 필요하면 체크리스트의 [Aside에서 직접 로그인]을 눌러 서버 PC 화면에서 로그인합니다.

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
src/server/      서버 전용: aside.ts(aside mcp + MCP SDK) session.ts slots.ts login.ts health.ts cms.ts sk.ts thumb.ts bundle.ts setjob.ts guard.ts
src/shared/      화면·서버 공용 타입·오류 문구·순수 규칙(rules/, vitest 시험)
src/components/  ui/ shell/ 와 화면별 컴포넌트
src/lib/api.ts   브라우저에서 서버를 부르는 함수
src/styles/      tokens.json(DTCG) tokens.css (디자인 토큰 단일 소스)
scripts/         로그인 폼 구조 확인, 썸네일 합성 비교 등 점검용
DESIGN_TOKENS.md UI 규격서, CLAUDE.md 작업 규칙
```
로그(`logs/`), 세션 기록(`.data/`), 기준 결과(`baseline/`)는 커밋하지 않습니다.
