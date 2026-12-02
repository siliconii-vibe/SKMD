# SKMD 번들메이커

CMS 세트상품을 읽어 스타일코리안 어드민에 번들을 등록하고, 번들 마진을 계산하는 사내 도구입니다. TypeScript + Next.js(App Router)로 만들었습니다.
실제 등록은 사람이 확인창에서 눌러야만 진행됩니다. 기본 동작은 시험 입력(저장 안 함)입니다.

## 필요한 것
- Node.js 20 이상, npm
- Chrome(로그인 창·헤드리스 읽기). Aside 앱/CLI는 카탈로그 발견 때만 필요합니다(서버 관리자 로그인).
- 앱은 서버 PC에서 `http://127.0.0.1:4310` 으로만 열립니다. 외부 공개·터널은 하지 않습니다.

## 실행
- 서버 PC(윈도우): `start.cmd`
- 맥/리눅스: `./start.sh` (백그라운드: `./start.sh --background`, 종료: `./stop.sh`)
- 직접: `npm run build && npm run start -- -H 127.0.0.1 -p 4310` / 개발 `npm run dev -- -H 127.0.0.1 -p 4310`
- 점검: `npm run typecheck && npm run lint && npm test && npm run build`

### 서버 PC 설정 (윈도우, 운영자가 한 번)
1. (카탈로그를 갱신할 때만) Aside 앱에서 CMS·스타일코리안에 한 번 로그인해 둡니다.
2. `start.cmd` 를 로그온 시 자동 실행에 등록합니다(예전 `start-share.cmd` 등록이 있으면 교체). 절전 방지 설정도 서버 PC에서 직접 합니다.
3. ngrok·cloudflared 가 켜져 있거나 자동 실행에 등록돼 있으면 끄고 등록을 지웁니다.
4. 로그인 창은 서버 PC에 설치된 Chrome으로 열립니다(`playwright-core`, 브라우저는 따로 받지 않음). Aside는 카탈로그 발견 때만 쓰며 서버 관리자가 Aside에 로그인해 둡니다.

## 구조 한눈에
- **Aside = 발견 전용.** 서버 관리자가 Aside 안에서 CMS·스타일코리안에 한 번 로그인해 두고, Aside로 화면을 탐색해 버튼·API 요청·화면 JS가 하던 일을 **액션 카탈로그(`actions/**/*.yaml`)** 로 모은다(`scripts/refresh-catalog.ts`, 정밀 기록은 헤드리스 Chrome으로 `scripts/discover-cms.ts` · `discover-sk.ts`; 어느 쪽도 쓰기 요청은 전송 전에 차단).
- **실행 = 카탈로그 액션을 서버가 직접 HTTP로.** 요청한 **사용자 본인의 저장 세션**(Playwright 로그인에서 얻은 쿠키 + 브라우저 저장소)으로 보낸다. Aside·브라우저를 쓰지 않는다. 그래서 여러 사용자가 동시에 쓸 수 있고 Aside에 사용자 세션을 넣거나 지우는 일이 없다.
- 화면 JS가 꼭 필요한 단계(CMS 상품 상세의 선택·라디오 값)만 **저장 세션을 넣은 헤드리스 Chrome**에서 실행한다(관리자 세션 아님).
- **로그인은 Playwright**(설치된 Chrome 창). 상단바의 "로그인 필요" 칩을 누르면 창이 열리고 사용자가 직접 로그인(2차 인증 포함)한다. 우리 시스템은 비밀번호를 받지 않는다. 로그인되면 세션을 사용자별로 **암호화해 저장**(`.data/state`, AES-256-GCM, 키는 `.env.local`의 `SESSION_ENC_KEY` 또는 `.data/session.key`, 둘 다 커밋 금지)하고, 로그아웃·8시간 미사용이면 지운다. 쿠키 값·토큰은 로그에 남기지 않는다.
- 쓰기 액션(`effect: write`)은 사람의 확인 없이는 실행되지 않는다(러너가 거부). 시험 입력은 실제 요청을 보내지 않고 payload만 만들어 보여 주는 dry-run으로 한다.
- 조회·시험 입력·등록은 **백그라운드 작업**(상단바 "작업 n건 진행 중" 칩, 완료 시 토스트·브라우저 알림, 결과는 `.data/jobs.json`에 보관).

### 액션 카탈로그 (`actions/`)
항목: id · 제목 · site · screen · effect(read/write) · verified(실제 로그인으로 확인) · exec(http/headless-page) · request(method·path·query/body 자리표시자 `{name:int|string}`, 선택은 `{name?:type}`) · auth(쿠키·헤더·토큰 출처) · response(구조 스키마·쓰는 필드) · notes. 로드할 때 zod로 검증하고 id 중복·형식 오류는 파일 이름과 함께 멈춘다.

| id | effect | 방식 | 실제 로그인 확인 |
|---|---|---|---|
| cms.prod.list (`/ProdProcess/List`) | read | http | 확인(예전 화면 호출과 결과 같음: 등록자 harrison 목록 2건, 1,000건 스캔) |
| cms.prod.cmps (`/Sys/GetList` R07) | read | http | 확인(같음) |
| cms.code.all (`/Scripts/jsonDatas/cmsCode.json`) | read | http | 확인(기능구분1 목록의 원천, 화면 69개 중 68개 일치) |
| cms.ims.stock (`/ImsApi/.../stocks`) | read | http | 확인(평균단가·SK/오포 가용재고 같음) |
| cms.ims.sales-seq-prod (`/ImsApi/.../seq-prod`) | read | http | 확인(14일 판매수량 같음) |
| cms.prod.detail-page (`/Code/ProdEdit`) | read | headless-page | 확인(12/12·10/10 필드 읽힘) |
| sk.auth.me (`/api/v2/admin/auth/me`) | read | http | 미확인: 쿠키만으로는 401 |
| 스타일코리안 검색·읽기·브랜드·목록·등록·이미지 업로드·판매가 입력 | read/write | — | **미작성**: 아래 참고 |

### 스타일코리안: 아직 못 한 것
저장된 쿠키 2개(httpOnly 아님, www.stylekorean.com)만으로는 어드민 인증 API가 401이라 인증이 브라우저 저장소 토큰/헤더에 있는 것으로 보인다. 로그인 때 저장소까지 저장하도록 바꿔 두었으니, **스타일코리안에 다시 로그인한 뒤** `npx tsx --conditions react-server scripts/discover-sk.ts <세션해시>` 로 인증 요청·검색·읽기·등록 요청의 모양을 기록해 `actions/sk/*.yaml`을 채우면 된다(등록·업로드 요청은 전송 전에 차단되어 모양만 기록). 그 전까지 스타일코리안이 필요한 기능(번들 시험 입력·등록, 마진, 세트코드 조회, 판매가 입력, 브랜드 검색)은 `SK_CATALOG_MISSING` 으로 멈춘다 — 관리자 세션으로 대신 실행하지 않는다.

### 점검 스크립트
- `scripts/parity-cms.ts <세션해시> [상품코드] [등록자]`: 예전 방식(화면 안 호출)과 새 카탈로그 방식의 CMS 결과를 같은 상품으로 비교.
- `scripts/probe-session.ts [cms|sk|both]`: 로그인 한 번으로 쿠키 이름·플래그(값 제외), 이동 경로, 브라우저 저장소 키 이름, 저장 세션 요청 가능 여부, 계정 정보 위치 후보를 출력.

### 로그인 화면 조사 결과 (로그아웃 상태에서 열어서 확인)
- CMS: `cms.siliconii.com` 에 로그인 없이 들어가면 `auth.siliconii.com` 로 이동합니다. 입력칸 `uid`, `pwd`, 버튼 `#login`. 로그인 여부는 CMS 주소로 들어갔을 때 로그인 화면으로 튕기는지로 판별합니다.
- 스타일코리안: `/admin/products` 에 로그인 없이 들어가면 "로그인이 필요합니다" 안내. 로그인 폼 `loginForm`의 `mb_id`(이메일), `mb_password`, 제출 버튼. 로그인 여부는 그 안내 문구/"상품 목록" 표시로 판별합니다.
- 두 로그인 화면 모두 로그인 전에는 캡차·2단계 인증 요소가 보이지 않았습니다(제출 후 나타나는지는 확인하지 못했습니다).

## 설정
`.env.example` 을 `.env.local` 로 복사해 씁니다(커밋 금지). 비밀번호·토큰은 두지 않습니다.

## 폴더 구조
```
src/app/         화면(App Router) + api/ (Route Handlers)
src/server/      서버 전용: catalog/(스키마·로더·러너·헤드리스) pw-login.ts(Playwright 로그인) session*.ts jobs.ts login.ts cms.ts sk.ts thumb.ts bundle.ts setjob.ts guard.ts aside.ts(발견 전용)
actions/         액션 카탈로그 YAML (cms/ sk/)
src/shared/      화면·서버 공용 타입·오류 문구·순수 규칙(rules/, vitest 시험)
src/components/  ui/ shell/ 와 화면별 컴포넌트
src/lib/api.ts   브라우저에서 서버를 부르는 함수
src/styles/      tokens.json(DTCG) tokens.css (디자인 토큰 단일 소스)
DESIGN_TOKENS.md UI 규격서, CLAUDE.md 작업 규칙
```
로그(`logs/`), 세션 기록(`.data/`), 기준 결과(`baseline/`)는 커밋하지 않습니다.
