# 디자인 토큰 · UI 규격서

Silicon2 SRM 포털에서 실제로 쓰는 디자인 시스템의 값과 규칙을 옮긴 단일 규격서다.
이 문서 하나로 새 솔루션(다른 제품 · 다른 스택 포함)을 만들어도 같은 품질의 화면이 나오게 하는 것이 목적이다.

- **이 문서는 특정 언어 · 프레임워크 · 라이브러리를 가정하지 않는다.** 웹(어떤 프레임워크든 · 순수 HTML) · iOS · Android · Flutter 어디서든 쓸 수 있게, 기준은 **토큰 이름 + 값 + 용도**와 컴포넌트의 **해부도 · 크기 · 상태 · 동작 · 접근성 규칙**이다. 스택은 각 팀이 정하고 토큰을 그 스택에 매핑한다.
- 값 표기: 표의 값은 전부 운영 중인 포털의 실제 값이다. 거기에 없어서 이 문서가 보탠 것은 **권장(신규)** 라고 적었다.
- 표기 약속: 토큰은 `--color-surface` 처럼 적는다(이름일 뿐, 웹의 변수 문법을 강제하는 것이 아니다). 그림자 · 색 섞기 · 전환 같은 복합 값은 가장 널리 읽히는 CSS 식으로 적었다 — 값을 설명하는 표기이며 다른 플랫폼에서는 같은 결과가 나오게 옮긴다. `aria-…` · `role` 로 적은 접근성 규칙은 웹 기준 이름이고, 다른 플랫폼에서는 대응하는 접근성 속성(이름 · 역할 · 상태 · 실시간 알림)으로 옮긴다.
- 단위: 값은 px 로 적는다. 1px = Android 1dp = iOS 1pt = Flutter 논리 픽셀 1 이고, 웹에서 rem 으로 쓸 때는 px ÷ 16 이다(변환표 8.2).
- 이 문서는 SRM 업무 내용(API · 권한 · 발주)을 뺀 디자인 시스템만 담는다.
- 문서 안에 이모지 · 그림 문자를 쓰지 않는다(규칙 자체가 그렇다 — 0.2 참조).

목차

- 0. 사용법 · 계층 · 네이밍
- 1. 색
- 2. 타이포그래피
- 3. 간격 · 형태 · 층 · 레이아웃
- 4. 모션
- 5. 공통 컴포넌트 명세
- 6. 커스텀 컴포넌트 패턴
- 7. 접근성 · 품질 체크리스트 · 다크 모드 구현
- 8. 부록(토큰 정식 소스 DTCG JSON · 플랫폼 변환과 단위 · 웹 출력 예 · 토큰 추가 절차)

---

## 0. 사용법

### 0.1 사람이 쓸 때

1. 새 프로젝트를 시작하면 8.1 의 토큰 정식 소스(DTCG JSON)를 가져와, 쓰는 스택의 형식으로 변환해 전역에 한 번 싣는다(8.2). 웹이라면 8.3 의 출력 예를 그대로 써도 된다.
2. 화면을 만들 때는 5장에서 컴포넌트를 찾고, 그 표의 토큰만 쓴다. 표에 없는 값이 필요하면 8.4 절차로 토큰을 먼저 만든다.
3. 완성 전에 7.1 체크리스트를 통과시킨다. 대비는 눈이 아니라 계산으로 확인한다.

### 0.2 AI 코딩 도우미에게 넘길 때

이 파일 전체를 컨텍스트로 넘기거나, 아래 블록만 시스템 프롬프트(또는 `CLAUDE.md` · `AGENTS.md`)에 붙인다.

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

### 0.3 토큰 3계층

| 계층 | 뜻 | 이름 예 | 누가 참조하나 |
|---|---|---|---|
| 1. 원시(primitive) | 뜻 없는 날값. 팔레트 · 숫자 스케일 | `--gray-900: #18181B` | 의미 토큰만 |
| 2. 의미(semantic) | 역할을 가진 값. 테마가 바뀌면 값이 바뀐다 | `--color-text` · `--color-surface` · `--space-4` | 컴포넌트 · 화면 |
| 3. 컴포넌트(component) | 한 컴포넌트 · 한 용도 전용 | `--color-nav-active` · `--skeleton-base` · `--pagebar-h` | 그 컴포넌트만 |

이름은 플랫폼마다 그 관례로 바꿔 쓴다. 같은 토큰이 웹 변수로는 `--color-surface-2`, 정식 소스(JSON)에서는 `color.surface-2`, 코드 상수로는 `colorSurface2` 가 된다. 바뀌는 것은 표기뿐이고 묶음 · 역할 · 값은 같다.

원칙

- **컴포넌트는 의미 토큰만 참조한다.** 원시 값이 컴포넌트에 직접 닿으면 다크 모드와 리브랜딩이 깨진다.
- 컴포넌트 토큰은 의미 토큰으로 못 푸는 경우에만 만든다(대비 계산이 따로 필요한 상태 배경, 계산식 여럿이 공유하는 높이 등).
- 운영 중인 포털은 원시 계층을 따로 두지 않고 의미 토큰에 색 값을 바로 적는다(2계층 구조). 새 프로젝트에서 원시 계층을 분리하는 것은 **권장(신규)** 이며 8.1 의 정식 소스가 그 구조다. 분리하더라도 의미 토큰 이름은 그대로 유지한다.

### 0.4 네이밍 규칙

| 묶음 | 꼴 | 예 |
|---|---|---|
| 색 | `--color-<역할>[-<변형>]` | `--color-surface-2` · `--color-danger-soft` · `--color-on-accent` |
| 글자 위 색 | `--color-on-<채움>` | 채움 위에 얹는 글자 · 아이콘 색 |
| soft 짝 | `--color-<톤>` + `--color-<톤>-soft` | 글자색 + 옅은 배경이 항상 한 쌍 |
| 아이콘 팔레트 | `--icon-<색이름>[-soft]` | 장식 전용이라 색 이름으로 부른다 |
| 그라데이션 | `--grad-<용도>` | `--grad-loading` · `--grad-avatar` |
| 간격 | `--space-<4px 배수 번호>` | `--space-6` = 24px |
| 라운드 | `--radius-<대상>` | `--radius-control` · `--radius-card` |
| 글자 크기 | `--text-<티셔츠 사이즈>` | `--text-sm` = 13px |
| 그림자 | `--shadow-<대상>` | `--shadow-card` · `--shadow-pop` |
| 전환 | `--dur-<빠르기>` · `--ease-<곡선>` | `--dur-fast` · `--ease-out` |
| 층 | `--z-<층 이름>` | `--z-modal` · `--z-toast` |
| 레이아웃 상수 | `--<부위>-<치수>` | `--topbar-h` · `--sidebar-w` |

- 이름은 값이 아니라 역할로 짓는다(`--color-gray-light` 가 아니라 `--color-surface-2`). 예외는 장식 팔레트(`--icon-*` · `--chart-*`)뿐이다.
- 번호는 순서가 아니라 크기다. 사이에 끼울 일이 생기면 스케일 설계를 다시 본다.

---

## 1. 색

화면 전체가 무채색(모노크롬)이다. 색이 뜻을 갖는 자리는 상태 다섯 색 · 브랜드 레드(로고) · 로딩 진행바 · 아이콘 팔레트(장식)뿐이다.

### 1.1 표면 · 텍스트 · 보더

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-bg` | `#F5F6F8` | `#131316` | 페이지 바닥 · 페이지 바 |
| `--color-surface` | `#FFFFFF` | `#1A1A1E` | 카드 · 모달 · 표 · 상단바 · 사이드바 · 입력 |
| `--color-surface-2` | `#F1F2F5` | `#232327` | 한 단 들어간 면(트랙 · 축 라벨 · 스켈레톤 바탕) · 끝난 것(settled) |
| `--color-border` | `#ECEDF1` | `#2E2E34` | 기본 경계("있는 듯 없는 듯"이 의도인 자리 — 카드 테두리 · 행 구분선) |
| `--color-border-strong` | `#DEDFE6` | `#3A3A43` | 없으면 요소가 안 보이는 경계(빈 트랙 · 짧은 구분선 · 접힌 카드) |
| `--color-text` | `#18181B` | `#ECECEF` | 본문 · 제목 |
| `--color-text-2` | `#46464D` | `#B9B9C1` | 보조 텍스트 · 표 머리 · 라벨 |
| `--color-muted` | `#5F5F68` | `#8B8B94` | 메타 · 캡션 · placeholder(흰 표면 위 6.3:1) |

- 표면 단계는 셋이다: `bg`(바닥) → `surface`(판) → `surface-2`(판 안의 오목한 면). 더 만들지 않는다.
- 보더가 둘인 이유: `--color-border` 는 흰 표면 위 1.17:1 · 페이지 배경 위 1.08:1 로 일부러 거의 안 보인다. 경계가 사라지면 요소 자체가 없어 보이는 자리만 `--color-border-strong`(흰 표면 1.33:1 · 다크 1.54:1)을 쓴다. 보더 전체를 진하게 올리지 않는다.

### 1.2 액센트 · 액션

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-accent` | `#111114` | `#F4F4F5` | 링크 · 선택됨 채움 · 포커스 보더 · 체크 채움(모노크롬 정체성) |
| `--color-accent-hover` | `#000000` | `#FFFFFF` | 액센트 채움의 hover |
| `--color-accent-soft` | `#EAEBEE` | `#26262C` | 액센트 계열 옅은 배경(ghost · outline 버튼 hover) |
| `--color-on-accent` | `#FFFFFF` | `#121215` | 액센트 채움 위 글자 |
| `--color-action` | `#32323B` | `#4E4E5A` | primary 버튼 전용 채움 |
| `--color-action-hover` | `#212128` | `#5D5D6A` | primary 버튼 hover |
| `--color-on-action` | `#FFFFFF` | `#FFFFFF` | primary 버튼 글자 |

- 액션이 액센트와 따로인 이유: 순검정은 본문 글자색이라 버튼이 "행동"으로 안 읽히고, 목록에 버튼이 반복되면 검정 덩어리가 콘텐츠보다 먼저 보인다. 그래서 한 단 올린 차콜이다.
- 다크에서 액션만 흰색으로 뒤집지 않는다(의도된 예외). 흰 버튼은 어두운 표면에서 눈부심원이 된다. 다크 표면 대비 2.1:1, 흰 글자와 8.2:1.
- `--color-accent-soft` 를 "선택됨" 표시에 쓰지 않는다. `--color-surface-2` 와 대비가 1.05:1 이라 옆에 회색 면이 있으면 구별되지 않는다. 선택됨은 **액센트 채움 + `--color-on-accent` 글자** 또는 **`--color-nav-active` + 두 번째 신호**다.

### 1.3 브랜드(메인 컬러)

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-brand` | `#E6002D` | `#FF4D67` | CI 레드. 로고 워드마크 · 브랜드 모먼트 전용 |
| `--color-brand-soft` | `#FCE8EC` | `#331B21` | 브랜드 옅은 면(배지 채도 — 카드 면적에 깔지 않는다) |
| `--color-on-brand` | `#FFFFFF` | `#FFFFFF` | 브랜드 채움 위 글자 |

- 버튼 · 상태에 쓰지 않는다. 빨강의 상태 의미는 `danger` 가 따로 맡는다.
- 브랜드 온기를 넓은 면에 얹어야 하면 브랜드 색을 표면에 3~10% 섞은 파생 토큰을 따로 만든다(아래 1.8).

### 1.4 상태(시맨틱) — 다섯 색

| 톤 | 글자 · 점 (라이트 / 다크) | soft 배경 (라이트 / 다크) | 의미 |
|---|---|---|---|
| success | `#15803D` / `#4ADE80` | `#DCFAE6` / `#123320` | 완료 · 확정 |
| info | `#2563EB` / `#7CA6F5` | `#DCE8FF` / `#1C2B4E` | 처리 중 · 검토 필요(우리가 볼 차례) |
| warning | `#B45309` / `#FBBF24` | `#FBEFD5` / `#382C12` | 대기 · 재요청(상대가 할 차례) |
| danger | `#D42A3D` / `#FB7185` | `#FCE4E7` / `#3A1D23` | 실패 · 만료 · 폐기 · 되돌릴 수 없음 |
| neutral | `#52525B` / `#A1A1AA` | `#ECECF1` / `#26262B` | 비활성 · 미처리 · 남의 차례 |

보조 토큰

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-on-danger` | `#FFFFFF` | `#121215` | danger 채움 위 글자 |
| `--color-danger-soft-hover` | `color-mix(in oklab, var(--color-danger-soft) 80%, var(--color-danger))` | 같은 식 85% | dangerSoft 버튼 hover(soft 대비 1.28:1 · 다크 1.25:1) |

대비 실측(soft 배경 위 같은 톤 글자, 라이트)

| 조합 | 대비 | 비고 |
|---|---|---|
| success on success-soft | 4.50:1 | 통과 |
| warning on warning-soft | 4.40:1 | 경계 — 굵기 600 이상으로만 쓴다 |
| info on info-soft | 4.19:1 | 경계 — 굵기 600 이상으로만 쓴다 |
| danger on danger-soft | 4.14:1 | 경계 — 굵기 600 이상으로만 쓴다 |
| neutral on neutral-soft | 6.56:1 | 통과 |

- 흰 표면 위 글자로는 success 5.02 · warning 5.02 · danger 5.00 · info 5.17 로 한 줄에 선다. 다크는 5.65~8.18:1 로 전부 여유가 있다. **대비 문제는 라이트의 soft 위 글자에서만 난다.**
- 색 축 규칙: 색은 "좋다 · 나쁘다"보다 **"누가 처리할 차례인가"** 로 고른다. 파랑 = 우리 차례 · 주황 = 상대 차례 · 초록/빨강/회색 = 판정 끝.
- 상태가 다섯을 넘으면 공용 다섯 색을 재활용해 겹치게 하지 말고 그 용도의 전용 토큰을 만든다(1.9).

### 1.5 인터랙션 상태(선택 · hover · focus)

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-nav-active` | `#D0D1D7` | `#45454B` | 선택 · 활성 배경(메뉴 · 탭) |
| `--color-nav-active-bar` | `#111114` | `#F4F4F5` | 좌측 3px 인디케이터 바 |
| `--color-nav-active-text` | `#111114` | `#F4F4F5` | 활성 글자 |
| `--color-row-hover` | `#E2E3E9` | `#38383E` | 행 · 목록 항목 · 아이콘 버튼 hover |
| `--color-focus-ring` | `rgba(17, 17, 20, 0.16)` | `rgba(244, 244, 245, 0.24)` | 포커스 링(3px 바깥 그림자) |

대비 기준(그 요소가 실제로 얹힌 표면 `--color-surface` 기준)

| 역할 | 하한 | 라이트 실측 | 다크 실측 |
|---|---|---|---|
| 선택 · 활성 | 1.5:1 | 1.52 | 1.82 |
| hover | 1.25:1(활성보다 반드시 옅게) | 1.28 | 1.49 |

규칙

1. 대비는 페이지 배경이 아니라 **요소가 얹힌 판** 기준으로 잰다. 사이드바 항목은 사이드바 표면 위, 카드 안의 행은 카드 표면 위다.
2. 채움 하나로 끝내지 않는다. 보더 · 좌측 인셋 띠(`box-shadow: inset 3px 0 0`) · 글자 굵기 · 아이콘 · 체크 중 최소 하나를 더 얹는다.
3. 라이트 · 다크 양쪽에서 잰다. 다크에서 배경이 판 대비 1.25~1.45:1 구간이면 행 구분선(`--color-border`, 1.29:1)과 같은 밝기가 되어 선이 사라진다. 그 구간을 건너뛴다.
4. 회색 채움은 **settled**(끝난 것)의 어휘다. 중요한 것 · 선택된 것에 쓰지 않는다(1.6).
5. 공용 토큰(`--color-surface-2` · `--color-row-hover`)을 한 화면 목적으로 갈아끼우지 않는다. 용도 토큰을 새로 만든다.
6. 대비는 계산으로 확인하고 수치로 보고한다. 스크린샷으로 판단하지 않는다.

선택됨을 그리는 세 어휘(이 밖의 방식은 만들지 않는다)

| 어휘 | 구성 | 쓰는 곳 |
|---|---|---|
| 내비 선택 | `--color-nav-active` 채움 + 좌측 3px 바 + 굵기 600~700 | 사이드 메뉴 · 페이지 탭 |
| 액센트 채움 | `--color-accent` 채움 + `--color-on-accent` 글자 + 체크 또는 굵기 | 세그먼트 · 페이지네이션 현재 쪽 · 스위치 켜짐 · 체크박스 |
| 이중 보더 | `--color-accent` 1px 보더 + `inset 0 0 0 1px var(--color-accent)` | 필터 타일 · 필터 버튼(조건 걸림) |

### 1.6 settled — 회색의 뜻

| 상황 | 표현 |
|---|---|
| 끝난 카드 · 종결된 행 | 테두리를 `--color-border` 로 한 단 가라앉히고 면은 `--color-surface-2` 또는 그대로 |
| 비활성 · 미처리 배지 | `neutral` 톤 |
| 진행 중 · 내 차례 · 선택됨 | 회색 채움 금지 — 1.5 의 세 어휘나 1.8 의 강조 표면 |

"회색으로 칠해져 있다 = 더 볼 필요 없다"가 화면 전체에서 한 가지 뜻으로 읽혀야 한다.

### 1.7 아이콘 팔레트 — 장식 전용

| 토큰 | 라이트 (글리프 / soft) | 다크 (글리프 / soft) |
|---|---|---|
| `--icon-teal` | `#0E7466` / `#E0F0ED` | `#3CBBA8` / `#143430` |
| `--icon-blue` | `#2563EB` / `#E3ECFB` | `#7CA6F5` / `#1B2740` |
| `--icon-violet` | `#7C3AED` / `#EFE9FB` | `#B79AF2` / `#2A2140` |
| `--icon-green` | `#1D7A3E` / `#E3F2E8` | `#55C07C` / `#17301F` |
| `--icon-amber` | `#B45309` / `#F8EEDA` | `#E0A93E` / `#392E17` |
| `--icon-rose` | `#C2414F` / `#FAE7E9` | `#E58794` / `#3A2228` |
| `--icon-sky` | `#0369A1` / `#E1F0F8` | `#6BC1E8` / `#16303D` |
| `--icon-slate` | `#5A5A63` / `#EDEDF0` | `#9C9CA5` / `#26262B` |

| 보조 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--icon-glyph-mix` | `85%` | `100%` | 메뉴 글리프를 한 단 밝게 섞는 비율 |
| `--icon-glyph-base` | `#FFFFFF` | (라이트 값 상속) | 섞는 바탕색 |

- 내비게이션 · 페이지 탭 · 홈 칩 · 빈 상태 그림의 아이콘 색 전용이다. **상태 표현에 절대 쓰지 않는다.**
- 컴포넌트는 팔레트를 직접 읽지 않고 **톤 이름**(teal · blue · violet · green · amber · rose · sky · slate)으로 받는다. 톤 하나가 아래 세 값으로 풀린다.

| 컴포넌트가 쓰는 값 | 아이콘 톤일 때 | 상태 톤일 때 | 용도 |
|---|---|---|---|
| 전경(`--ico-fg`) | `--icon-<톤>` | `--color-<상태>` | 진한 글리프 · 고른 칸의 글자 · 채운 노드 |
| 옅은 전경(`--ico-fg-soft`) | `--icon-<톤>` 을 `--icon-glyph-mix` 비율로 `--icon-glyph-base` 와 섞은 색(oklab) | — | 메뉴 · 홈 칩의 글리프 |
| 배경(`--ico-bg`) | `--icon-<톤>-soft` | `--color-<상태>-soft` | 옅은 채움 |

- 아이콘 톤과 상태 톤이 같은 세 값으로 풀리므로 탭 · 칩 · 단계 표시기가 한 가지 색 문법을 쓴다.

- 메뉴 글리프(`--ico-fg-soft`)는 흰 표면 위 3.5:1 이상, 선택 행(`--color-nav-active`) 위 3:1 근처다.

### 1.8 그 밖의 색 토큰

로딩 · 스켈레톤

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-loading-1` | `#E6002D` | `#FF4D67` | 상단 진행바 시작 |
| `--color-loading-2` | `#FF6B6B` | `#FF8A80` | 중간 |
| `--color-loading-3` | `#FFA25C` | `#FFC97A` | 끝 |
| `--grad-loading` | `linear-gradient(90deg, var(--color-loading-1) 0%, var(--color-loading-2) 48%, var(--color-loading-3) 100%)` | 같은 식 | 화면에서 유일하게 색이 흐르는 자리 |
| `--skeleton-base` | `var(--color-surface-2)` | 같음 | 스켈레톤 바탕 |
| `--skeleton-sheen` | `rgba(255, 255, 255, 0.72)` | `rgba(255, 255, 255, 0.06)` | 훑고 지나가는 광택 |

- 로딩 색은 진행바(와 AI 도우미 대기 줄) 밖에서 쓰지 않는다. danger · warning 과 색상환이 겹쳐 상태에 쓰면 뜻이 흐려진다.
- `surface-2` 배경 위에 스켈레톤을 놓으면 바탕과 같은 색이라 안 보인다. 그 영역에서만 `--skeleton-base` 를 `--color-border-strong` 으로 덮는다.

강조 표면("내 차례" 카드처럼 무채 표면 위에 온도만 얹는 자리)

| 토큰 | 라이트 | 다크 |
|---|---|---|
| `--color-focus-surface` | `color-mix(in srgb, var(--color-brand) 3%, var(--color-surface))` | `color-mix(in oklab, var(--color-brand) 4%, var(--color-surface-2))` |
| `--color-focus-border` | `color-mix(in srgb, var(--color-brand) 10%, var(--color-border-strong))` | `color-mix(in oklab, var(--color-brand) 20%, var(--color-border-strong))` |
| `--color-card-open-border` | `#B0B2BC`(흰 표면 2.11:1) | `#55555F`(표면 2.36:1) |

- 다크에서 브랜드 색을 표면에 섞을 때는 `surface` 가 아니라 `surface-2` 에, `in oklab` 으로 섞는다(sRGB 는 갈색 얼룩이 된다). 색 비율은 라이트보다 낮추고 색은 보더에 남긴다.
- 펼친 카드는 테두리(`--color-card-open-border`) + 좌측 3px 띠(`--color-nav-active-bar`) + 들뜸(`--shadow-pop`) 셋으로 말한다. 채움은 바꾸지 않는다.

검색어 강조

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--color-search-hit` | `#F9DD6E` | `#6B5514` | 검색어에 걸린 조각의 채움 |
| `--color-search-hit-text` | `#18181B` | `#FFF7D6` | 그 위 글자(채움 대비 13.16 / 6.65:1) |

차트 범주색(고정 순서 · 엔티티에 묶어 쓴다 · 글자색 금지)

| 토큰 | 라이트 | 다크 |
|---|---|---|
| `--chart-1` | `#2A78D6` | `#3987E5` |
| `--chart-2` | `#EB6834` | `#D95926` |
| `--chart-3` | `#1BAF7A` | `#199E70` |
| `--chart-ink` | `#121215` | `#121215` |

- 시리즈가 하나면 1번. 순위로 색이 바뀌지 않게 엔티티에 고정한다. 3번은 표면 대비 2.82:1 이라 값 라벨이나 표 보기를 짝으로 둔다.

아바타

| 토큰 | 라이트 | 다크 |
|---|---|---|
| `--grad-avatar` | `linear-gradient(135deg, #2C2C33, #111114)` | `linear-gradient(135deg, #FFFFFF, #CFCFD6)` |
| `--grad-avatar-admin` | `linear-gradient(135deg, #E8577A 0%, #B8274E 100%)` | 라이트 값 상속 |
| `--grad-avatar-g2` | `linear-gradient(135deg, #8E7CEB 0%, #5B49C7 100%)` | 라이트 값 상속 |
| `--grad-avatar-bm` | `linear-gradient(135deg, #D9774C 0%, #9E4426 100%)` | 라이트 값 상속 |
| `--grad-avatar-g3` | `linear-gradient(135deg, #3A9C84 0%, #17705F 100%)` | 라이트 값 상속 |
| `--avatar-ink` | `#FFFFFF` | 라이트 값 상속 |

- 역할별 그라데이션은 광택 없이 두 점 · 중간 채도다. 권한 높이로 진하기를 가르지 않는다. 흰 이니셜 대비는 가운데 색 4.4~4.7:1 · 어두운 끝 6:1 이상.

### 1.9 용도 전용 색을 만드는 패턴

공용 다섯 색 · 아이콘 팔레트로 표현이 안 되는 분류가 생기면 빌려 쓰지 말고 전용 토큰을 만든다. 운영 중인 포털의 실제 예(값은 실제 값, 이름은 원 토큰명):

| 용도 | 토큰 (글자 / soft) | 라이트 | 다크 | 모양으로 가르는 법 |
|---|---|---|---|---|
| 역할 칩 1 | `--color-grant-admin` / `-soft` | `#1D4ED8` / `#E3ECFB` | `#7CA6F5` / `#1B2740` | 알약 + 점 |
| 역할 칩 2 | `--color-grant-doc` / `-soft` | `#0E7466` / `#E0F0ED` | `#3CBBA8` / `#143430` | 알약 + 점 |
| 역할 칩 3 | `--color-grant-brand` / `-soft` | `#6D28D9` / `#EEE8FC` | `#B79AF2` / `#2A2140` | 알약 + 점 |
| 역할 칩 4 | `--color-grant-hnb` / `-soft` | `#A21CAF` / `#F8E7FA` | `#E59AF0` / `#3A1F3E` | 알약 + 점 |
| 역할 칩 5 | `--color-grant-user` / `-soft` | `#47720E` / `#ECF4DC` | `#A6CF6A` / `#232F17` | 알약 + 점 |
| 역할 칩 6 | `--color-grant-custom` / `-soft` | `#7C5A3A` / `#F2EAE2` | `#D6B08C` / `#33281E` | 알약 + 점 |
| 소속 칩 | `--color-team-chip` / `--color-team-chip-border` | `var(--color-text-2)` / `#A1A1AA` | `var(--color-text-2)` / `#63636D` | 채우지 않고 외곽선만(다른 축임을 모양으로) |
| 공동 표지 | `--color-shared` / `-soft` | `#A21CAF` / `#F8E7FA` | `#E59AF0` / `#3A1F3E` | 알약 |
| 선점 표지 | `--color-taken` / `-soft` | `#4338CA` / `#E9E8FB` | `#A9A4F5` / `#25224A` | 알약 |
| HTTP 메서드 꼬리표 | `--color-method-get` 등 5종 / `-soft` | GET `#1D4ED8`/`#E3ECFB` · POST `#126B33`/`#DFF3E6` · PUT `#A8500A`/`#FBEEDA` · PATCH `#0E7466`/`#DDF0EC` · DELETE `#C2283B`/`#FCE6E9` | GET `#8AB0F7`/`#1B2740` · POST `#5CCB86`/`#17301F` · PUT `#E8A54A`/`#392E17` · PATCH `#4CC3B0`/`#143430` · DELETE `#F2899A`/`#3A1D23` | 알약이 아니라 코드 꼬리표 모양 |

만들 때 지킬 것

- 글자 대 soft 대비를 라이트 4.5:1 이상 · 다크 6:1 근처로 맞춘다(위 값은 라이트 4.8~5.6 · 다크 6.2~7.0).
- 상태 색 · 아이콘 팔레트와 색상각이 겹치면 모양(외곽선 · 꼬리표 · 반만 찬 점)으로 한 번 더 가른다.
- 토큰 주석에 "어디에만 쓰는가"와 대비 수치를 적는다.

---

## 2. 타이포그래피

### 2.1 폰트 패밀리

```css
--font-sans: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo",
  Pretendard, "Malgun Gothic", "맑은 고딕", sans-serif;
```

| 환경 | 낙점되는 폰트 | 웹폰트 다운로드 |
|---|---|---|
| macOS · iOS | 시스템(SF) + Apple SD Gothic Neo | 없음 |
| Windows · Linux · Android | Pretendard | 화면에 나온 글자가 속한 조각만(unicode-range 분할) |

- **순서가 곧 분기다.** `Apple SD Gothic Neo` 가 `Pretendard` 앞에 있어야 맥이 시스템 폰트에서 끝나고 웹폰트를 받지 않는다.
- Pretendard 는 직접 호스팅한다(외부 CDN 에 기대지 않는다). 굵기별 정적 글꼴을 쓰고, 화면에 나온 글자가 속한 조각만 받게 분할본을 쓴다. 가변 글꼴은 힌팅이 없어 Windows 100% 배율에서 작은 글자가 번져 정적 글꼴로 바꿨다. 통짜 폰트를 미리 받지 않는다.
- 네이티브 앱(iOS · Android · Flutter)은 OS 시스템 글꼴을 쓰고, 굵기 500 · 600 · 700 과 고정폭 숫자를 지원하는지만 확인한다. 지원하지 않으면 Pretendard 를 앱에 넣는다.
- Pretendard 를 쓰는 이유: 500 · 600 굵기가 실제로 나오고(맑은 고딕은 400 · 700 뿐), `tabular-nums` 가 내장이고, 라틴(코드 · 영문 상품명)이 정돈돼 있다.
- 로고 전용 서체는 없다. 워드마크도 `--font-sans` 다.
- 고정폭 폰트 토큰은 운영 중인 포털에 없다. **권장(신규)**: `--font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;`

### 2.2 글자 크기 스케일

| 토큰 | 값 | 주 용도 |
|---|---|---|
| `--text-2xs` | 11px | 배지 안 건수 · 메타 · 날짜 부속 줄 |
| `--text-xs` | 12px | 배지 · 라벨 · 표 머리 · 보조 줄 · 작은 버튼 |
| `--text-sm` | 13px | 메뉴 · 표 본문 · 토스트 · 조밀한 본문 |
| `--text-base` | 14px | **본문 기준** · 버튼 · 입력 |
| `--text-md` | 16px | 카드 제목(강조) · 모바일 페이지 제목 |
| `--text-lg` | 18px | 페이지 제목 · 모달 제목 · 빈 상태 제목 |
| `--text-xl` | 20px | 큰 숫자 · 섹션 대제목 |
| `--text-2xl` | 24px | 로고 워드마크 · 최상위 숫자 |

- 정수 px 만 쓴다. 소수 px 는 Windows 에서 획 굵기를 흔들어 한글이 뭉갠다.
- `clamp()` 유동 타이포를 쓰지 않는다. 전 구간 고정 px 다.
- 스케일 밖 값(10 · 15 · 17 · 19px)을 끼워 넣지 않는다. 가장 가까운 단계로 흡수한다. 예외는 아이콘 글리프 크기뿐이다(텍스트가 아니다).
- 네이티브에서도 같은 숫자를 쓴다(Android 글자는 sp, iOS 는 pt). 사용자의 글자 크기 확대 설정은 막지 않는다.

### 2.3 굵기

| 값 | 용도 | 토큰 |
|---|---|---|
| 500 | 본문 기본(`body`) · 메뉴 · 입력 값 | 권장(신규) `--weight-medium: 500` |
| 600 | 버튼 · 배지 · 라벨 · 표 머리 · 활성 메뉴 · 카드 제목 | 권장(신규) `--weight-semibold: 600` |
| 700 | 페이지 제목 · 모달 제목 · 로고 · 건수 숫자 · 검색어 강조 · 선택된 탭 | 권장(신규) `--weight-bold: 700` |

- 운영 중인 포털은 굵기를 토큰 없이 숫자로 쓴다. 본문 기본이 400 이 아니라 **500** 인 점이 화면 인상의 핵심이다. 400 은 쓰지 않는다.
- 위계는 크기보다 굵기와 색(`text` → `text-2` → `muted`)으로 먼저 만든다.

### 2.4 줄 높이

운영 중인 포털에 줄 높이 토큰은 없고 아래 값이 실제로 쓰인다.

| 값 | 쓰는 곳 | 토큰 |
|---|---|---|
| 1 | 로고 · 숫자 알약 · 한 줄 버튼 라벨 | 권장(신규) `--leading-none: 1` |
| 1.2 | 페이지 제목 | 권장(신규) `--leading-tight: 1.2` |
| 1.45 | 토스트 본문 | — (1.5 로 흡수 권장) |
| 1.5 | 입력 · 텍스트영역 · 빈 상태 설명 | 권장(신규) `--leading-normal: 1.5` |
| 1.55 | 팝오버 · 확인창 본문 | 권장(신규) `--leading-relaxed: 1.55` |
| 1.6 · 1.7 | 긴 설명 목록 · 배지(높이 확보용) | — |

- `body` 에는 줄 높이를 지정하지 않는다(브라우저 `normal`). 여러 줄 글이 들어가는 자리에서만 1.5~1.6 을 건다.

### 2.5 자간

```css
--tracking: -0.2px;
```

- `body` 전역에 건다. `em` 이 아니라 px 고정이라 큰 글자일수록 상대적으로 느슨해진다.
- 대문자 라벨 · 필터 라벨처럼 작은 굵은 글자에는 `letter-spacing: 0.02em` 을 쓰는 자리가 한 곳 있다. 아바타 이니셜은 `0`.

### 2.6 용도별 텍스트 스타일

| 스타일 | 크기 | 굵기 | 색 | 줄 높이 · 그 밖 |
|---|---|---|---|---|
| 로고 워드마크 | `--text-2xl` | 700 | 브랜드 + `--color-text` | 1 |
| 페이지 제목(h1) | `--text-lg`(모바일 `--text-md`) | 700 | `--color-text` | 1.2 · 한 줄 말줄임 |
| 모달 제목(h2) | `--text-lg` | 700 | `--color-text` | — |
| 카드 제목(h2) | `--text-base` | 600 | `--color-text` | — |
| 본문 | `--text-base` | 500 | `--color-text` | normal |
| 조밀 본문 · 표 셀 | `--text-sm` | 500 | `--color-text` | 셀은 `white-space: nowrap` |
| 표 머리 | `--text-xs` | 600 | `--color-text-2` | — |
| 필드 라벨 | `--text-xs` | 600 | `--color-text-2` | — |
| 보조 줄(셀 아래 줄) | `--text-xs` | 500 | `--color-muted` | — |
| 캡션 · 메타 | `--text-2xs` | 500 | `--color-muted` | — |
| 배지 | 12px | 600 | 톤 색 | 1.7 |
| 버튼 | `--text-base`(sm 은 12px) | 600 | 변형별 | nowrap |
| 숫자(건수 · 금액 · 날짜) | 문맥 크기 | 600~700 | `--color-text` | `font-variant-numeric: tabular-nums` |
| 오류 문구 | `--text-xs` | 500~600 | `--color-danger` | — |

전역 본문 설정(실제 `body`)

```css
body {
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: var(--text-base);
  font-weight: 500;
  letter-spacing: var(--tracking);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
  word-break: keep-all;        /* 한국어: 어절 중간에서 끊지 않는다 */
  overflow-wrap: break-word;   /* 긴 영문 · 코드는 넘치기 전에 끊는다 */
}
```

---

## 3. 간격 · 형태 · 층 · 레이아웃

### 3.1 간격 스케일(4px)

| 토큰 | 값 | 대표 용도 |
|---|---|---|
| `--space-1` | 4px | 아이콘과 글자 사이 · 칩 안쪽 |
| `--space-2` | 8px | 컨트롤 사이 · 토스트 사이 · 버튼 묶음 |
| `--space-3` | 12px | 카드 머리 세로 여백 · 입력 좌우 여백 · 팝오버 안쪽 |
| `--space-4` | 16px | 카드 좌우 여백 · 폼 격자 간격 · 본문 위 여백 |
| `--space-5` | 20px | 스위치 트랙 높이 |
| `--space-6` | 24px | 본문 좌우 · 아래 여백 · 구역 사이 |
| `--space-8` | 32px | 도구 줄 컨트롤 높이 · 큰 구역 사이 |
| `--space-10` | 40px | 큰 여백 |
| `--space-12` | 48px | 빈 상태 위아래 여백 |

- 4px 미만(1 · 2 · 3px)은 토큰으로 만들지 않는다. 헤어라인 · 아이콘 미세 정렬용 리터럴로만 쓴다. 토큰으로 올리면 "간격을 1px 씩 조정해도 된다"는 신호가 된다.
- 간격은 의미 거리대로 다르게 준다. 한 덩어리(제목과 정보 아이콘)는 `--space-1`, 형제 컨트롤은 `--space-2`, 다른 묶음은 `--space-3` 이상.

### 3.2 라운드

| 토큰 | 값 | 용도 |
|---|---|---|
| `--radius-control` | 9px | 버튼 · 입력 · 셀렉트 · 메뉴 항목 · 토스트 · 작은 팝업 |
| `--radius-card` | 14px | 카드 · 모달 · 팝오버 · 표 감싼 카드 · 패널 |
| `--radius-pill` | 999px | 배지 · 칩 · 탭 트랙 · 건수 알약 |
| `--radius-tile` | 7px | 20~24px 정사각 아이콘 타일 · 목록 팝업의 항목 |
| `--radius-rail` | 5px | 좌측 3px 활성 띠를 인셋 그림자로 그리는 행 |
| `--radius-mark` | 3px | 글줄 안 형광 표시 |

- 인셋 그림자 띠는 요소의 라운드를 따라간다. 9px 에서는 띠가 초승달로 깎이므로 띠가 있는 행은 `--radius-rail` 을 쓴다. 라운드를 키우려면 띠를 가상 요소로 바꿔야 한다(둘은 한 쌍).
- 안쪽 요소의 라운드는 바깥보다 작게: 세그먼트 안 칸은 `calc(var(--radius-control) - 3px)`.

### 3.3 그림자(elevation)

| 토큰 | 라이트 | 다크 | 용도 |
|---|---|---|---|
| `--shadow-card` | `0 1px 2px rgba(24, 24, 27, 0.04), 0 4px 12px rgba(24, 24, 27, 0.05)` | `0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 14px rgba(0, 0, 0, 0.35)` | 카드 · 탭 트랙 · secondary 버튼 hover |
| `--shadow-pop` | `0 4px 12px rgba(24, 24, 27, 0.07), 0 18px 42px rgba(24, 24, 27, 0.12)` | `0 8px 24px rgba(0, 0, 0, 0.4), 0 20px 48px rgba(0, 0, 0, 0.55)` | 모달 · 팝오버 · 토스트 · 드롭다운 · 펼친 카드 |
| `--shadow-btn` | `0 2px 6px rgba(24, 24, 27, 0.10), 0 8px 20px rgba(24, 24, 27, 0.10)` | `0 2px 8px rgba(0, 0, 0, 0.45), 0 10px 24px rgba(0, 0, 0, 0.5)` | primary 버튼 hover 들뜸 |

- 넓고 옅게, 두 겹으로. 단계는 셋뿐이다(바닥 → 카드 → 떠 있는 것). 층위는 그림자보다 표면색 단계와 보더로 먼저 만든다.

### 3.4 z-index 층

| 토큰 | 값 | 대상 |
|---|---|---|
| `--z-sticky` | 10 | 표 머리 · 페이지 바처럼 스크롤에 붙는 것 |
| `--z-topbar` | 20 | 상단바(다른 sticky 보다 한 층 위) |
| `--z-guide` | 25 | 화면 위를 돌아다니는 가이드 요소(상단바 위 · 드롭다운 아래) |
| `--z-dropdown` | 30 | 컨트롤에 딸린 팝업(자동완성 · 알림 패널) |
| `--z-drawer-overlay` | 40 | 모바일 드로어의 딤 |
| `--z-drawer` | 50 | 모바일 사이드바 본체 · 도킹 패널 |
| `--z-modal-overlay` | 100 | 모달의 딤 |
| `--z-modal` | 110 | 모달 본체 |
| `--z-portal` | 130 | body 로 포털되는 팝업(셀렉트 목록 · 팝오버 · 툴팁) · 상단 진행바 |
| `--z-portal-nested` | 140 | 포털 팝업 안에서 또 열리는 포털 팝업(팝오버 안 달력) |
| `--z-toast` | 200 | 항상 최상위 |

- 사이에 끼워 넣지 않는다. 맞는 층이 없으면 층 설계가 잘못된 것이다.
- 딤은 자기가 가리는 것 바로 아래 층으로 짝짓는다. 둘을 하나로 뭉치면 본체가 자기 딤에 덮인다.
- 상단바와 페이지 바가 둘 다 sticky 라 같은 값이면 DOM 순서상 뒤에 오는 페이지 바가 이긴다. 그래서 상단바가 한 층 위다.
- 포털끼리 같은 z 면 DOM 순서가 이긴다. 포털 안의 포털은 `--z-portal-nested` 로 못박는다.

### 3.5 브레이크포인트

| 이름 | 값 | 뜻 |
|---|---|---|
| sm | 480px | 소형 폰 → 세로형 폰 |
| md | 768px | 태블릿 세로 · **셸이 드로어로 바뀌는 경계**(실제로 쓰이는 주 경계 — CSS 는 `max-width: 767.98px`) |
| lg | 1024px | 태블릿 가로 · 데스크톱 기준선 |
| xl | 1280px | 넓은 데스크톱 |

- 브레이크포인트는 운영 중인 포털에서 토큰이 아니라 고정 수치로 쓴다(웹의 미디어 조건은 변수를 읽지 못한다). 새 화면의 분기는 이 표의 값에서만 고른다. 정식 소스(8.1)에는 `breakpoint` 묶음으로 올려 두었다 — **권장(신규)**.
- 네이티브 앱은 같은 수치를 창 폭 등급의 경계로 쓴다(768 미만 = 좁음 · 768 이상 = 넓음).
- 컴포넌트 내부 배치는 뷰포트가 아니라 컨테이너 기준으로 접는다(페이지네이션이 `@container (max-width: 360px)` 로 쌓인다).
- 터치 환경은 폭이 아니라 `@media (pointer: coarse)` 로 판별한다.

### 3.6 레이아웃 상수

| 토큰 | 값 | 용도 |
|---|---|---|
| `--topbar-h` | 60px | 상단바 높이 |
| `--pagebar-h` | 48px | 상단바 아래 고정 페이지 바 높이 |
| `--sidebar-w` | 248px | 사이드 메뉴 폭 |
| `--sidebar-w-collapsed` | 64px | 접힌 사이드 메뉴(아이콘 레일) 폭 |
| `--asst-w` | 420px | 오른쪽 도킹 패널(AI 도우미) 폭 |
| `--drawer-w-lg` | 960px | 넓은 오른쪽 서랍 폭(보통 서랍은 720px) |
| `--content-max` | 2200px | 본문 컬럼 최대 폭 |
| `--control-h-touch` | 44px | 터치 환경 컨트롤 최소 높이(WCAG 2.5.5) |
| `--table-min` | 640px | 표 최소 폭(이하에서는 가로 스크롤) |

컨트롤 높이(토큰 없이 컴포넌트가 정한다)

| 높이 | 쓰는 곳 |
|---|---|
| 40px | 기본 버튼 · 입력 · 셀렉트 · 세그먼트(md) |
| 36px | 상단바 아이콘 버튼 |
| 32px | 작은 버튼 · 도구 줄의 모든 컨트롤 · 페이지 탭 칸 · 페이지네이션 · 필터 버튼 |
| 44px | 터치 환경 최소(위 높이를 덮는다) |

### 3.7 페이지 골격

```
+------------------------------------------------------------------ 상단바 60px (sticky · z-topbar) --+
| 로고 워드마크                                         [컨트롤][테마][알림][도우미][아바타]          |
+----------------+----------------------------------------------------------------+------------------+
| 사이드 메뉴    | 페이지 바 48px (sticky · z-sticky)                             | 도킹 패널 420px  |
| 248px          |  [뒤로] | 제목 (정보)        동적 사실        액션 버튼        | (열려 있을 때)   |
| (접힘 64px)    +----------------------------------------------------------------+                  |
| sticky         | 본문  padding: 16px 24px 24px                                  |                  |
|                |  카드 · 표 · 폼                                                |                  |
+----------------+----------------------------------------------------------------+------------------+
```

| 부위 | 규격 |
|---|---|
| 셸 | `min-height: 100dvh` · 세로 flex. 몸통은 가로 flex(사이드 메뉴 + 콘텐츠 컬럼) |
| 상단바 | 높이 `--topbar-h` · `--color-surface` · 아래 1px `--color-border` · 좌우 `--space-6` · `position: sticky; top: 0` |
| 상단바 자동 숨김 | 아래로 스크롤하면 `transform: translateY(-100%)`(`--dur-base`), 위로 일정 거리 올리면 다시 나온다. 사이드 메뉴 · 페이지 바 · 토스트가 같은 시간으로 따라 올라붙는다 |
| 사이드 메뉴 | 폭 `--sidebar-w` · `--color-surface` · 오른쪽 1px 보더 · 안쪽 `--space-4` `--space-2` · `position: sticky; top: var(--topbar-h); height: calc(100dvh - var(--topbar-h))` |
| 콘텐츠 컬럼 | `flex: 1; min-width: 0; max-width: var(--content-max)` · 세로 flex(페이지 바 + 본문) |
| 페이지 바 | 높이 `--pagebar-h` · 배경 `--color-bg`(본문과 같은 판 — 카드처럼 보이면 안 된다) · 아래 1px 보더 · 좌우 `--space-6` · 상단바가 숨으면 `top: 0` |
| 본문 | `padding: var(--space-4) var(--space-6) var(--space-6)`(위만 한 단 좁다 — 바로 위가 페이지 바) |
| 화면을 꽉 채우는 분할 화면 | `height: calc(100dvh - var(--topbar-h) - var(--pagebar-offset) - var(--space-4) - var(--space-6))` · 페이지 스크롤 없이 안쪽 목록만 스크롤. 높이 계산은 리터럴이 아니라 이 토큰들로만 쓴다 |
| 도킹 패널이 열리면 | 몸통과 상단바에 `padding-right: calc(var(--asst-w) + var(--space-2))` 를 준다(셸 전체에 주면 상단바 흰 바탕이 잘린다) |

본문 실폭(가정하지 말고 재라)

- 1440px 화면에서 도킹 패널이 열려 있으면 본문 실폭은 **714px** 이다(1440 − 사이드 메뉴 248 − 패널 420 + 8 − 본문 좌우 여백 48 − 테두리 · 스크롤바).
- 표 열 구성 · 가로 스크롤 여부는 이 폭에서 먼저 확인한다. 카드 폭을 1,100px 로 가정했다가 두 번 고친 전례가 있다. 폭 · 정렬 · 잘림은 추정하지 말고 DOM 에서 수치로 잰다.

좁은 폭(767.98px 이하)

| 부위 | 변화 |
|---|---|
| 사이드 메뉴 | 화면 밖 드로어(`width: min(280px, 82vw)` · `--z-drawer` · `--shadow-pop`) + 딤(`--z-drawer-overlay`). 상단바에 메뉴 버튼이 생긴다 |
| 본문 여백 | 사방 `--space-4` |
| 페이지 바 | 좌우 `--space-4` · 높이 auto(최소 `--pagebar-h`) · 액션은 둘째 줄로 흐른다 · 제목 `--text-md` |
| 모달 | 전체 화면 시트(라운드 · 보더 없음) |
| 표 | 주요 목록 표는 카드 보기로 바뀐다(행 = 카드, 셀 = 라벨 · 값 한 줄. 라벨은 `data-label`) |
| 토스트 | 좌우 `--space-3` 에 붙어 폭 auto |
| 도킹 패널 | 본문을 밀지 않고 위에 뜬다 |

### 3.8 그리드

| 패턴 | 규격 |
|---|---|
| 폼 격자 | `grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--space-4)` — 미디어쿼리 없이 접힌다. 한 줄을 다 쓰는 칸은 `grid-column: 1 / -1` |
| 2단 폼 | `repeat(auto-fit, minmax(max(220px, calc(50% - var(--space-4))), 1fr))` |
| 카드 격자 | `repeat(auto-fit, minmax(<카드 최소 폭>, 1fr))` · 간격 `--space-3`~`--space-4` — 권장(신규): 최소 폭 280px |
| 분할(목록 + 상세) | flex 가로. 양쪽 자식에 `min-width: 0` 필수(없으면 안쪽 내용의 최소 폭이 카드를 밖으로 민다) |
| 도구 줄 | flex + `flex-wrap` · 좁으면 줄이 바뀐다. 검색 칸 `flex: 1 1 280px; min-width: 200px; max-width: 440px` |

- 12열 그리드는 쓰지 않는다. 화면은 "카드를 세로로 쌓고, 카드 안에서 auto-fit" 이다.

---

## 4. 모션

### 4.1 토큰

| 토큰 | 값 | 언제 |
|---|---|---|
| `--dur-fast` | 0.14s | 색 · 배경처럼 즉각 반응해야 하는 것(hover · 활성 토글 · 포커스) |
| `--dur-base` | 0.2s | 이동 · 크기 · 그림자가 섞인 것(드롭다운 · 토스트 등장 · 상단바 숨김) |
| `--dur-slow` | 0.35s | 눈으로 따라가야 하는 변화(진척 바 채움 · 패널 · 서랍 슬라이드) |
| `--dur-stagger` | 0.03s | 전환이 아니라 **간격** — 목록이 한꺼번에 나타날 때 항목 사이 지연 한 칸 |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | 들어오는 움직임 · 누름 반응 |

- 새 전환은 반드시 위 셋(`fast` · `base` · `slow`)에서 고른다. 색 전환은 `ease`, 위치 · 크기 전환은 `--ease-out`.
- 스태거: `animation-delay: calc(var(--i) * var(--dur-stagger))`. 30ms 는 "차례로 떴다"가 느껴지는 하한이고 그보다 크면 마지막 항목이 늦게 온 것으로 읽힌다.

### 4.2 허용되는 움직임

| 움직임 | 규격 |
|---|---|
| hover · 포커스 색 전환 | `transition: background var(--dur-fast) ease, color var(--dur-fast) ease` |
| 누름 | 버튼 `scale(0.97)` · 아이콘 버튼 `scale(0.94)` |
| 등장(토스트 · 드롭다운 · 메시지) | `opacity 0 → 1` + `translateY(-6px ~ -10px) → 0` · `--dur-fast`~`--dur-base` · `--ease-out` |
| 서랍 · 패널 | `translateX` 슬라이드 · `--dur-slow` · `--ease-out` |
| 활성 인디케이터 | 좌측 바 높이 `0 → 58%` · `--dur-base` · `--ease-out` |
| 스켈레톤 광택 | 2s `linear` 무한 · 행마다 0.12s · 0.24s 어긋나게 |
| 상단 진행바 | 3px · 데이터 요청 수에 물려 자동 |
| 꺾쇠 회전 | 펼침 화살표 `rotate(90deg)` · `--dur-fast` |

### 4.3 금지

| 금지 | 이유 |
|---|---|
| 스피너(예외: 버튼의 `loading`) | 화면이 비는 자리는 스켈레톤이 맡는다. 스피너는 무엇이 올지 말해 주지 않는다 |
| 로딩 문구 애니메이션(shimmer · 흔들기 · 타이핑 · 글자 파도) | 한글은 획이 빽빽해 글자 위 효과가 깜빡임으로 읽힌다. 네 가지를 만들어 보고 전부 뺐다 |
| 범용 애니메이션 도구 · 스피너 묶음 | 움직임이 단순한 전환 몇 개뿐이라 플랫폼 기본 기능으로 충분하다 |
| 초 단위로 바뀌는 대기 카운터 | 대기 안내는 정적인 한 줄로만(20초를 넘기면 "오래 걸릴 수 있다" 한 줄) |
| 두 번째 진행바 | 진행바는 화면 맨 위 하나다 |
| 0.14 · 0.2 · 0.35s 밖의 전환 시간 | 의도는 셋뿐이다 |

예외 한 곳: AI 도우미 패널의 대기 한 줄은 로딩 색이 글자 위를 흐른다. 이 패널 밖으로 번지게 하지 않는다.

### 4.4 prefers-reduced-motion

모든 `transition` · `animation` 에 짝을 둔다. 전역 일괄 리셋이 아니라 컴포넌트마다 명시한다.

```css
.toast { animation: toast-in var(--dur-base) var(--ease-out); }
@media (prefers-reduced-motion: reduce) { .toast { animation: none; } }

.skel::after { animation: skel-sweep 2s linear infinite; }
@media (prefers-reduced-motion: reduce) { .skel::after { animation: none; display: none; } }
```

- 스켈레톤은 광택만 멈추고 바탕은 남긴다(로딩 중이라는 사실은 남아야 한다).
- 차트는 쓰는 차트 도구의 자동 설정(OS "동작 줄이기"를 따르는 옵션)을 쓴다.
- 권장(신규): 새 프로젝트는 안전망으로 전역 규칙도 하나 둔다.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
```

---

## 5. 공통 컴포넌트 명세

이 장은 구현이 아니라 규격이다 — 구성 요소(해부도) · 크기 · 상태 · 동작 · 접근성. 어떤 스택으로 만들든 이 규격을 만족하면 된다.

컴포넌트를 고르는 순서: 프로젝트가 이미 가진 공통 컴포넌트 → 쓰는 스택의 접근성 갖춘 기본 부품(포커스 가둠 · 키보드 조작이 이미 되는 것)에 이 규격의 토큰을 입힌 것 → 직접 작성. 같은 일을 하는 컴포넌트를 둘 만들지 않는다.

공통 상태 규칙(아래 표에서 따로 적지 않으면 이 값이다)

| 상태 | 규칙 |
|---|---|
| hover | 색 · 보더만 바뀐다. 전환 `--dur-fast` |
| active(누름) | `scale(0.97)`(아이콘 버튼 0.94) |
| focus-visible | 입력류 = 보더 `--color-accent` + `box-shadow: 0 0 0 3px var(--color-focus-ring)` / 그 밖 = `outline: 2px solid var(--color-accent); outline-offset: 2px` 또는 2px 포커스 링 그림자 |
| disabled | `opacity: 0.45~0.5` · `cursor: not-allowed` · 그림자 · 변형 없음 |
| 잠금(soft disabled) | 보이기는 disabled 와 같되 클릭을 받아 이유를 말한다(5.1) |
| error | 보더 `--color-danger` + 포커스 링 `--color-danger-soft` + 아래 오류 문구 |

### 5.1 버튼

변형

| 변형 | 쉼 | hover | active | 용도 |
|---|---|---|---|---|
| primary | 채움 `--color-action` · 글자 `--color-on-action` | `--color-action-hover` + `--shadow-btn` | 같은 채움 · 그림자 없음 | 화면의 주 동작. 한 구역에 하나 |
| secondary(기본값) | 채움 `--color-surface` · 글자 `--color-text` · 보더 `--color-border` | 보더 · 글자 `--color-accent` + `--shadow-card` | 채움 `--color-accent-soft` | 보조 동작 · 취소 |
| ghost | 투명 · 글자 `--color-text-2` | 채움 `--color-accent-soft` · 글자 `--color-text` | 글자 `--color-accent` | 도구 줄 · 덜 중요한 동작 |
| outline | 투명 · 글자 · 보더 `--color-accent` | 채움 `--color-accent-soft` | 같음 | 색 의미 없는 동작(다운로드 · 새 창) |
| danger | 투명 · 글자 · 보더 `--color-danger` | 채움 `--color-danger-soft` | 같음 | 삭제 · 확인창의 마지막 버튼 |
| dangerSoft | 채움 `--color-danger-soft` · 글자 · 보더 `--color-danger` | 채움 `--color-danger-soft-hover` + `--shadow-btn` | 채움 `--color-danger` · 글자 `--color-on-danger` | 되돌릴 수 없는 닫기 |
| success | 투명 · 글자 · 보더 `--color-success` | 채움 `--color-success-soft` | 같음 | 승인 · 확정 |
| info | 투명 · 글자 · 보더 `--color-info` | 채움 `--color-info-soft` | 같음 | 안내성 동작 |

크기

| 크기 | 높이 | 좌우 여백 | 글자 | 아이콘 |
|---|---|---|---|---|
| md(기본) | 40px | 18px | `--text-base` · 600 | 15~16px |
| sm | 32px | 13px | 12px · 600 | 13~14px |
| icon | 40 × 40px | 0 | — | 16px |
| icon-sm | 32 × 32px | 0 | — | 14px |

공통 토큰

| 속성 | 값 |
|---|---|
| 라운드 | `--radius-control` |
| 아이콘과 글자 간격 | 7px |
| 보더 | 1px(없는 변형은 `transparent` 로 자리만 잡는다 — 변형끼리 크기가 같다) |
| 전환 | background · border-color · color · transform · box-shadow, 0.15s, `--ease-out` 곡선(운영 중인 포털은 리터럴 — 새 구현은 `--dur-fast` 로 쓴다) |
| 누름 | `scale(0.97)` |
| disabled | `opacity: 0.45` · `pointer-events: none` |
| 터치 | `min-height: var(--control-h-touch)` |

상태

| 상태 | 규칙 |
|---|---|
| loading | 왼쪽 아이콘 자리에 회전하는 원호 아이콘(13 · 15px)이 서고 버튼은 비활성 · `aria-busy="true"`. 라벨은 바꾸지 않는다(폭이 흔들리지 않게). 화면에서 스피너가 허용되는 유일한 자리 |
| 잠금 + 이유 | 눌림 자체를 막지 않고 "비활성으로 보이는" 상태로 둔다(불투명도 0.45 · 금지 커서 · 그림자와 누름 변형 없음 · 보조 기술에는 비활성으로 알림 — 웹은 `aria-disabled="true"`). 누르면 동작 대신 이유를 토스트로 말하고, 툴팁으로도 이유 한 줄을 단다 |
| focus-visible | 운영 중인 포털은 버튼의 포커스 링을 꺼 두었다(`outline: none`). **권장(신규)**: `box-shadow: 0 0 0 3px var(--color-focus-ring)` 를 넣어 키보드 포커스를 보이게 한다 |
| 아이콘 전용 | `aria-label` 필수 |

Do / Don't

| Do | Don't |
|---|---|
| 한 구역에 primary 는 하나 | primary 를 목록 행마다 반복하지 않는다(행 동작은 secondary · ghost) |
| 권한 · 조건이 안 맞으면 잠그고 이유를 말한다 | 버튼을 숨기지 않는다(왜 못 하는지 알 길이 없어진다) |
| 되돌릴 수 없는 동작은 danger + 확인창 | 브랜드 레드를 버튼에 쓰지 않는다 |
| 확인창 버튼 순서는 [취소][확인] | 로딩 중 라벨을 "처리 중..."으로 바꾸지 않는다 |

### 5.2 링크

| 종류 | 규격 |
|---|---|
| 본문 링크(`a`) | 글자 `--color-accent` |
| 버튼형 링크(`.linklike`) | 배경 · 보더 없음 · 글자 `--color-accent` · 600 · 크기 상속 · `white-space: nowrap` · hover 밑줄 |
| 토스트 안 링크 | 버튼형 링크 · `--text-xs` · 본문 아래 한 줄 · 왼쪽 정렬 |

- 링크는 색이 아니라 굵기(600)와 hover 밑줄로 구별된다(액센트가 본문과 같은 검정 계열이라서다). 긴 문장 안의 링크는 **권장(신규)**: 항상 밑줄.
- 방문한 링크 색은 두지 않는다. 새 창으로 나가는 링크는 뒤에 바깥 화살표 아이콘을 붙인다.

### 5.3 텍스트 입력

| 속성 | 값 |
|---|---|
| 높이 | 40px(도구 줄 안에서는 32px) |
| 라운드 · 보더 | `--radius-control` · 1px `--color-border` |
| 배경 · 글자 | `--color-surface` · `--color-text` · `--text-base` |
| 안쪽 여백 · 간격 | 좌우 12px · 아이콘과 값 사이 8px |
| placeholder | `--color-muted` |
| 좌측 아이콘 | `--color-muted`, 포커스 시 `--color-accent` |

| 상태 | 규칙 |
|---|---|
| hover(포커스 아님) | 보더 `--color-muted` |
| focus | 보더 `--color-accent` + `box-shadow: 0 0 0 3px var(--color-focus-ring)` |
| error | 보더 `--color-danger`, hover · focus 에서도 유지, 포커스 링 `0 0 0 3px var(--color-danger-soft)` · `aria-invalid="true"` |
| disabled | `opacity: 0.5` · `cursor: not-allowed` |
| 값 있음 | 우측에 지우기 버튼(X). 검색 입력의 브라우저 기본 지우기 버튼은 감춘다 |

- 에러는 포커스하는 순간에도 빨강을 유지한다. 사라지면 고칠 칸을 잃는다.
- 포커스 링은 입력 자체가 아니라 감싼 상자에 `:focus-within` 으로 건다(아이콘 · 지우기 버튼이 같은 상자 안에 있다).

### 5.4 텍스트영역

| 속성 | 값 |
|---|---|
| 상자 | 텍스트 입력과 같은 보더 · 라운드 · 포커스 규칙 |
| 안쪽 여백 | 10px 12px |
| 최소 높이 | 76px · `resize: vertical` |
| 글자 | `--text-base` · 줄 높이 1.5 |
| 글자 수 | `maxLength` 가 있으면 우하단에 `현재 / 최대`(`--text-2xs` · `--color-muted` · `aria-hidden`) |
| 자동 높이 | 선택 — 입력에 따라 높이를 `scrollHeight` 로 맞춘다 |

### 5.5 셀렉트 · 콤보박스

셀렉트(고르기만)

| 부위 | 규격 |
|---|---|
| 트리거 | 텍스트 입력과 같은 높이 · 보더 · 라운드. 글자 `--text-base` · 500. 우측 꺾쇠 16px · 불투명도 0.5 |
| 트리거 상태 | hover 보더 `--color-muted` / focus 보더 `--color-accent` + 3px `--color-focus-ring` |
| 목록 | body 포털 · `--z-portal` · `--color-surface` · 1px 보더 · `--radius-control` · `--shadow-pop` · 안쪽 4px · 최대 높이 240px |
| 항목 | 좌 10px 우 32px · 세로 8px · `--radius-tile`(7px) · `--text-base` |
| 항목 상태 | 포커스(키보드 · hover) 배경 `--color-row-hover` / 선택됨 = 글자 `--color-accent` + 600 + 우측 체크 아이콘 / disabled `opacity: 0.5` |

콤보박스(쳐서 찾기)

| 부위 | 규격 |
|---|---|
| 입력 | 텍스트 입력 그대로 |
| 목록 | 입력 아래 4px · `--z-dropdown` · 보더 · `--radius-control` · `--shadow-pop` · 안쪽 4px · 최대 높이 264px |
| 항목 | 8px 10px · `--text-sm` · 7px 라운드 |
| 항목 상태 | hover · 키보드 활성 = `--color-row-hover` + 글자 `--color-nav-active-text`. 키보드로 움직이는 동안은 활성 줄에 `inset 0 0 0 2px var(--color-focus-ring)` 를 더하고 포인터가 얹힌 다른 줄의 hover 는 끈다(두 줄이 같이 칠해지지 않게) |
| 더 있음 | 목록 맨 아래 `--text-xs` · `--color-muted` 한 줄 |
| 검색어 | 항목 안에서 걸린 조각을 6.2 방식으로 강조 |

- 팝오버 안에 셀렉트를 넣으면 목록이 팝오버 DOM 밖(body)에 뜬다. 다른 포털 안을 누른 것을 "바깥 클릭"으로 치지 않게 처리한다.

### 5.6 체크박스 · 라디오 · 스위치 · 세그먼트

체크박스

| 속성 | 값 |
|---|---|
| 크기 · 모양 | 18 × 18px · **원형**(`border-radius: 999px`) |
| 쉼 | 투명 · 1.5px 보더 `--color-muted`(경계가 곧 그 자체라 `--color-border` 를 쓰지 않는다) |
| hover | 보더 `--color-accent` |
| 선택 · 부분 선택 | 채움 · 보더 `--color-accent` · 안에 12px 굵은(bold) 체크 / 빼기 아이콘(`--color-on-accent`) |
| focus-visible | `0 0 0 3px var(--color-focus-ring)` |
| disabled | `opacity: 0.5` |
| 라벨 | 간격 8px · `--text-sm` · `--color-text` · 라벨 전체가 클릭 영역 |

라디오

- 운영 중인 포털에는 라디오 컴포넌트가 없다. 하나 고르기는 **세그먼트**(선택지 2~5개) 또는 **셀렉트**(그 이상)로 푼다.
- 권장(신규): 라디오가 꼭 필요하면 체크박스와 같은 18px 원에 선택 시 가운데 8px 점(`--color-accent`)으로 그리고, 체크박스는 4px 라운드 사각형으로 바꿔 두 컨트롤을 모양으로 가른다.

스위치

| 속성 | 값 |
|---|---|
| 트랙 | 36 × 20px(`calc(var(--space-8) + var(--space-1))` × `--space-5`) · 알약 · 꺼짐 채움 `--color-surface-2` + 1px `--color-border-strong` |
| 손잡이 | 16px 원 · 꺼짐 `--color-text-2` |
| 켜짐 | 트랙 `--color-accent` · 손잡이 `--color-on-accent` |
| 상태 글자 | 트랙 옆에 현재 상태 낱말을 항상 그린다(`--text-sm` · 간격 8px) — 색에만 기대지 않는다 |
| 상태 톤(선택) | 꺼짐 자체가 경고인 상태(활성 / 비활성): 켜짐 `--color-success`, 꺼짐 트랙 `--color-danger-soft` + 보더 · 손잡이 · 글자 `--color-danger` · 글자 600 |
| 미답 | 답하지 않은 상태가 답과 달라야 하면 손잡이를 가운데에 두고 `--color-border-strong` 으로 흐리게 |
| focus-visible | 트랙에 `0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-accent)` |
| 전환 | `--dur-fast` · `--ease-out` |
| 접근성 | `role="switch"` · `aria-checked` · Space / Enter |

- 운영 중인 포털에는 스위치 모양이 둘 섞여 있다(상태 글자가 붙는 위 규격과, 켜짐 `--color-info` · 꺼짐 `--color-border-strong` 인 작은 스위치). 새 프로젝트는 위 규격 하나로 통일한다.

세그먼트(하나 고르기)

| 속성 | 값 |
|---|---|
| 상자 | 높이 40px(sm 32px) · 1px 보더 · `--radius-control` · 배경 `--color-surface` · 칸은 같은 폭 격자 · 칸 사이 1px 보더 |
| 칸 | `--text-sm` · 500 · 글자 `--color-text-2` · hover `--color-row-hover` |
| 고른 칸 | 채움 `--color-accent` · 글자 `--color-on-accent` · **700 + 앞에 13px 굵은 체크**(채움 외 신호 둘) |
| 접근성 | `role="group"` + `aria-label` · 칸마다 `aria-pressed` |
| 잠금 | 숨기지 않고 `disabled` + `title` 로 이유 |

### 5.7 폼 필드 레이아웃 · 오류 문구

```
라벨 *            ← --text-xs · 600 · --color-text-2 / 필수 별표는 --color-danger
[ 입력 ]          ← 라벨과 6px
도움말 또는 오류  ← --text-xs · --color-muted / 오류면 --color-danger
```

| 규칙 | 내용 |
|---|---|
| 배치 | 라벨은 항상 입력 위. 필드 안 세로 간격 6px, 필드 사이 `--space-4` |
| 격자 | 3.8 의 폼 격자(auto-fit 220px) |
| 오류 표시 | 오류가 있으면 도움말 자리를 오류 문구가 대신한다. 입력 보더도 danger 로. 문구는 `--dur-fast` 로 2px 내려오며 나타난다 |
| 접근성 | 문구에 `id` 를 주고 입력의 `aria-describedby` 로 잇는다. 필수 별표는 `aria-hidden` |
| 검증 시점 | 제출을 막지 말고, 잠긴 제출 버튼을 누르면 빠진 칸을 말하고 그 칸으로 포커스를 보낸다 |

오류 문구 쓰는 법

| Do | Don't |
|---|---|
| 무엇이 틀렸고 어떻게 고치는지 한 문장("마감일은 오늘 이후로 골라 주세요") | 서버 원문 · 상태 코드 · "실패했습니다"만 있는 문장 |
| 권한 없음 · 서버 장애 · 네트워크 끊김은 각각 고정 문구 하나 | 화면마다 다른 말투 |
| 문구는 한 곳(오류 문구 함수)에서 만든다 | 화면에서 상태 코드를 문장에 덧붙인다 |

### 5.8 카드

| 부위 | 규격 |
|---|---|
| 카드 | 배경 `--color-surface` · 1px `--color-border` · `--radius-card` · `--shadow-card` · `overflow: hidden` |
| 머리 | 안쪽 `--space-3` `--space-4` · 아래 1px 보더 · flex · 간격 `--space-3` · 제목 `--text-base` 600 · 우측 슬롯은 `margin-left: auto` |
| 바닥 | 안쪽 `--space-3` `--space-4` · 위 1px 보더(페이지네이션 자리) |
| 접힌 카드(목록) | 테두리 `--color-border-strong` — 바닥 위에서 그림자에만 기대지 않는다 |
| 펼친 카드 | 테두리 `--color-card-open-border` + 좌측 3px 띠 + `--shadow-pop`. 채움은 그대로 |
| 끝난 카드 | 테두리 `--color-border`, 한 단 가라앉힌다(settled) |

- 카드 안에 카드를 넣지 않는다. 안쪽 구획은 구분선 · `surface-2` 면으로 가른다.
- 카드 hover 로 떠오르는 효과는 클릭 가능한 카드에만 준다.

### 5.9 테이블 · 목록

| 부위 | 규격 |
|---|---|
| 표 | `border-collapse: collapse` · 폭 100% · `--text-sm` · `min-width: var(--table-min)` · 감싼 상자에 `overflow-x: auto` |
| 머리 `th` | **배경을 칠하지 않는다** — `--color-surface` + 아래 `2px solid var(--color-border-strong)` · `--text-xs` · 600 · `--color-text-2` · 안쪽 9px `--space-4` · 왼쪽 정렬 · nowrap |
| 셀 `td` | 안쪽 11px `--space-4` · 아래 1px `--color-border` · nowrap · 세로 가운데. 마지막 행은 선 없음 |
| 행 hover | `--color-row-hover` · `--dur-fast` |
| 정렬 | 머리 · 셀 전부 왼쪽 정렬. 숫자도 왼쪽이되 `tabular-nums` 로 자릿수를 맞춘다 |
| 셀 강조 · 보조 | 강조 600 / 보조 줄 `--text-xs` · `--color-muted` |
| 선택된 행 | `--color-row-hover` 가 아니라 좌측 3px 인셋 띠 + 굵기(라운드 `--radius-rail`) |
| 머리 고정 | 스크롤 상자 안에서 `position: sticky; top: 0; z-index: var(--z-sticky)` — 머리 배경이 불투명 흰색이라 그대로 동작한다 |
| 정렬 가능 열 | 머리에 버튼 + `aria-sort` |
| 모바일 | 주요 목록은 카드 보기(3.7) |
| 빈 표 | 빈 행을 그리지 말고 빈 상태 장면(5.18)으로 표를 통째로 바꾼다. 조건 없이 비었으면 도구 줄도 감춘다 |
| 로딩 | 실제 `thead` 아래에 스켈레톤 행(열 수만큼 셀)을 그린다 |

- 머리에 회색 띠를 깔지 않는 이유: 페이지 배경과 대비가 1.03:1 이라 머리가 배경처럼 읽히고, 더 진하게 칠하면 흰 카드 안에 회색 띠가 생겨 화면 톤이 무너진다.
- 건수를 모르면 숫자 자리를 비운다. 받은 행으로 대신 세지 않는다.

### 5.10 탭

페이지 탭(화면 자체를 바꾼다)

| 부위 | 규격 |
|---|---|
| 트랙 | `inline-flex` · 안쪽 3px · 칸 간격 2px · 1px 보더 · 알약 · 배경 `--color-surface` · `--shadow-card` · 넘치면 가로 스크롤 |
| 칸 | 높이 32px · 좌우 `--space-4` · 알약 · `--text-sm` · 600 · 글자 `--color-muted` · 아이콘 15px(톤 색) + 낱말 |
| hover | `--color-row-hover` · 글자 `--color-text` |
| 고른 칸 | 채움 `--color-nav-active` · 글자 `--color-nav-active-text` · **700**(두 신호). 아이콘은 한 단 진한 톤 색 |
| 상태 묶음 탭(아이콘 없는 칸) | 고르면 그 상태 톤으로: soft 채움 + 톤 글자 + `inset 0 0 0 1px` 톤 45% 테두리 + 굵기 |
| 건수 | 칸 오른쪽 알약(`--text-xs` · 700 · 배경 `--color-surface-2`). 고른 칸에서는 배경 `--color-surface`. 모르면 그리지 않는다 |
| focus-visible | `outline: 2px solid var(--color-focus-ring); outline-offset: 2px` |
| 접근성 | `role="tablist"` · 칸 `role="tab"` + `aria-selected` · 고른 칸만 `tabIndex=0` · 좌우 화살표로 이동 |

- 탭(화면 전환)과 필터(같은 목록 거르기)를 같은 모양으로 그리지 않는다. 필터는 6.4 다.
- 탭 상태는 주소(쿼리)에 둔다. 새로고침 · 뒤로가기에서 같은 탭이 열려야 한다.

### 5.11 배지 · 칩

상태 배지

| 속성 | 값 |
|---|---|
| 모양 | 알약(`--radius-pill`) · 안쪽 2px 10px · 12px · 600 · 줄 높이 1.7 · nowrap |
| 색 | 글자 = 톤 색, 배경 = 톤 soft |
| 선행 점 | 6px 원 · `currentColor` · 글자와 간격 6px |
| 점 없는 변형 | 상태가 아니라 분류를 칠할 때(점만 뺀다) |
| 외곽선 변형 | 다른 축(소속 등)임을 모양으로 말할 때 — 투명 배경 + 1px 보더 |
| 반만 찬 점 | 헷갈리는 두 상태를 색만으로 가르지 않을 때(예: 부분 완료) |

메뉴 건수 배지

| 속성 | 값 |
|---|---|
| 모양 | 알약 · 좌우 7px · 줄 높이 1.6 · `--text-2xs` · 700 |
| 색 | 글자 `--color-danger` · 배경 `--color-danger-soft` |

Do / Don't

| Do | Don't |
|---|---|
| 상태는 다섯 톤 + 낱말 | 색만으로 상태를 말하지 않는다(낱말이 항상 같이 있다) |
| 같은 뜻이면 화면이 달라도 같은 톤 | 뜻이 다른 배지가 한 화면에서 같은 색을 쓰지 않는다 |
| 배지는 읽는 것 | 배지를 버튼처럼 누르게 하지 않는다(누르는 것은 칩 버튼 · 필터) |
| | 배지 안 글자에 검색어 강조를 넣지 않는다(채움 위 채움) |

### 5.12 툴팁 · 설명 힌트

| 종류 | 규격 |
|---|---|
| 툴팁 | 지연 0 · 대상에서 6px · `--z-portal` · 배경 `--color-surface` · 1px 보더 · `--radius-control` · `--shadow-pop` · 안쪽 6px `--space-3` · `--text-xs` · nowrap |
| 설명 힌트(정보 아이콘 버튼) | 24 × 24px 버튼 · 16px 정보 아이콘 · 글자 `--color-muted` · `cursor: help` · hover / 열림 = 배경 `--color-row-hover` + 글자 `--color-text` |
| 힌트 팝오버 | 위쪽 가운데 · 최대 폭 `min(320px, 100vw - 48px)` · `--text-sm` · `--color-text-2` · 줄 높이 1.55 · 굵은 글자는 `--color-text` 700 |
| 여는 법 | 포인터 올림 · 키보드 포커스 · 터치 누름. 아이콘에서 팝오버로 옮기는 사이 닫히지 않게 닫기를 120ms 늦춘다 |

- 툴팁 · 힌트에는 **사용법**만 넣는다. 못 보면 화면을 오해하게 되는 내용(데이터 제약 · 정책 경고)은 그 값이 나오는 자리에 글자로 적는다.
- 판정 기준 한 줄: "이걸 못 보면 사용자가 화면을 오해하나?" 그렇다면 팝오버 금지.
- 정보 아이콘은 16px 로 그린다(14px 는 획이 뭉갠다).

### 5.13 토스트

| 속성 | 값 |
|---|---|
| 위치 | **우상단 · 상단바 바로 아래**: `top: calc(var(--topbar-h) + var(--space-4)); right: var(--space-6)` · `position: fixed` · `--z-toast` |
| 쌓임 | 아래로 쌓인다 · **새 것이 맨 위** · 간격 `--space-2` |
| 폭 | `min(380px, calc(100vw - 2 * var(--space-4)))` |
| 카드 | 배경 `--color-surface` · 1px 보더 + **왼쪽 3px 톤 띠** · `--radius-control` · `--shadow-pop` · 안쪽 `--space-3` · 아이콘 17px + 내용 + 닫기 |
| 종류 | success(`--color-success` · 체크 원) · error(`--color-danger` · 경고 원) · info(`--color-info` · 정보) |
| 글자 | 제목(선택) `--text-sm` 700 / 본문 `--text-sm` · `--color-text-2` · 줄 높이 1.45 |
| 지속 시간 | 기본 **3,800ms** · 링크(액션)가 붙으면 **7,000ms** · 호출부가 덮을 수 있다 |
| 등장 | `opacity 0 → 1` + `translateY(-10px) scale(0.98) → none` · `--dur-base` · `--ease-out` |
| 따라가기 | 상단바가 스크롤로 숨으면 같은 `transform` · 같은 시간으로 올라간다. 도킹 패널이 열리면 패널 폭만큼 왼쪽으로 비킨다 |
| 접근성 | 컨테이너 `role="region"` + `aria-live="polite"` · 카드 `role="status"` · 닫기 버튼 `aria-label` |
| 모바일 | 좌우 `--space-3` 에 붙고 폭 auto |

Do / Don't

| Do | Don't |
|---|---|
| 방금 한 일의 결과 한 문장 + 필요하면 "결과 보러 가기" 링크 하나 | 우하단 · 화면 가운데 · 페이지 바 아래로 옮기지 않는다 |
| 잠긴 버튼을 눌렀을 때 이유를 말하는 데 쓴다 | 못 보면 안 되는 정보(되돌릴 수 없는 경고)를 토스트에만 두지 않는다 |
| 오류는 사용자 말투의 문장 | `window.alert` · 서버 원문 · 상태 코드를 띄우지 않는다 |

### 5.14 모달 · 확인창

| 속성 | 값 |
|---|---|
| 딤 | `position: fixed; inset: 0` · `rgba(0, 0, 0, 0.45)` · `--z-modal-overlay`(운영 중인 포털은 리터럴 — 권장(신규) `--color-overlay`) |
| 창 | 화면 가운데 · 폭 `calc(100% - 2 * var(--space-4))` · 최대 높이 `calc(100dvh - 2 * var(--space-8))` · 배경 `--color-surface` · 1px 보더 · `--radius-card` · `--shadow-pop` · `--z-modal` · 세로 flex |
| 크기 | md 560px · lg 860px · xl 1080px(높이 `min(720px, …)`) |
| 머리 | 안쪽 `--space-4` · 아래 1px 보더 · 제목 `--text-lg` 700 · 부제 `--text-xs` `--color-muted`(제목 아래 3px) · 우측 닫기 아이콘 버튼(X 16px) |
| 몸통 | 안쪽 여백 0(내용이 정한다) · 세로 스크롤 · 표가 들어오면 표 상자가 스크롤을 맡고 머리 행을 고정 |
| 고정 줄(선택) | 몸통 아래 · 버튼 위에 스크롤 밖으로 고정하는 한 줄 |
| 바닥 | 안쪽 `--space-3` `--space-4` · 위 1px 보더 · 버튼 오른쪽 정렬 · 간격 `--space-2` · 왼쪽 슬롯은 `margin-right: auto` |
| 닫기 | X · Esc · 바깥 누름. 한 번만 보이는 값을 담는 창은 Esc · 바깥 누름을 막고 버튼으로만 닫는다 |
| 포커스 | 열릴 때 포커스를 가두고, 닫히면 연 버튼으로 돌려준다. 첫 포커스 칸을 지정할 수 있다 |
| 모바일 | 전체 화면 시트 |

오른쪽 서랍(같은 창을 오른쪽에 붙인 변형)

| 속성 | 값 |
|---|---|
| 위치 · 크기 | 오른쪽 · 화면 높이 · 폭 720px(넓은 것 `--drawer-w-lg` 960px) · 라운드는 왼쪽 두 모서리만 `--radius-card` |
| 등장 | `translateX(var(--space-6)) + opacity 0 → none` · `--dur-slow` · `--ease-out` |
| 쓰임 | 뒤 목록을 보면서 한 건을 편집할 때. 1440 화면에서 넓은 서랍 뒤로 목록이 480px 남는다 |

확인창

| 속성 | 값 |
|---|---|
| 크기 | md |
| 몸통 | 안쪽 `--space-4` · 문단 `--text-sm` · `--color-text-2` · 줄 높이 1.55 · 문단 아래 `--space-3` |
| 버튼 | [취소 = secondary] [확인 = primary / danger / success] · 확인 버튼에 `loading`, 진행 중에는 취소도 잠근다 |
| 필수 입력 | 사유 같은 필수 칸이 비면 확인을 잠그고, 누르면 이유를 말한다 |

Do / Don't

| Do | Don't |
|---|---|
| 되돌리기 어려운 동작 직전에만 확인창 | 되돌릴 수 있거나 결과가 바로 보이는 동작에 확인창을 넣지 않는다(토스트로 충분) |
| 확인 버튼 라벨은 동작 이름("삭제" · "승인") | "예 / 아니오" |
| 무엇이 어떻게 되는지 대상 이름과 함께 | 모달 안에서 또 모달을 열지 않는다 |

### 5.15 패널(도킹 패널 · AI 도우미)

| 속성 | 값 |
|---|---|
| 위치 | `position: fixed` · 화면 오른쪽 · 사방 `--space-1` 띄움 · 폭 `--asst-w` · `--z-drawer` |
| 표면 | 배경 `--color-surface` · 1px `--color-border-strong` · `--radius-card` · `--shadow-pop` |
| 열고 닫기 | `translateX(calc(100% + var(--space-2)))` ↔ `none` · `--dur-slow` · `--ease-out` · 닫힌 동안 `visibility: hidden` |
| 본문 밀기 | 데스크톱에서는 열리면 본문과 상단바를 패널 폭만큼 민다(덮지 않는다). 모바일은 위에 뜬다 |
| 머리 | 높이를 상단바에 맞춘다 · 좌우 `--space-3` · 아래 1px 보더 · 제목 `--text-sm` 600 · 아이콘 버튼 28px(hover `--color-row-hover`) |
| 몸통 | 안쪽 `--space-4` · 세로 스크롤 · 대화형이면 `flex-direction: column-reverse` 로 바닥에서 시작 |
| 바닥 | 입력 상자 + 보내기 · 포커스 시 상자에 포커스 링 |
| 대기 표시 | 답이 들어설 자리에 스켈레톤 세 줄(폭 92% · 76% · 48%) + 대기 한 줄. 점 · 스피너 · 타이핑 효과 금지 |
| 트리거 | 상단바 아이콘 버튼. 열려 있으면 버튼이 톤 색으로 채워진다 |

### 5.16 팝오버 · 필터

팝오버

| 속성 | 값 |
|---|---|
| 표면 | 배경 `--color-surface` · 1px `--color-border` · `--radius-card` · `--shadow-pop` · 안쪽 `--space-3` |
| 위치 | 기준 요소에서 6px · 기본 정렬 start · body 포털 · `--z-portal` |
| 닫기 | 바깥 누름 · Esc. 다른 포털(셀렉트 목록) 안을 누른 것은 바깥이 아니다 |

필터 버튼 + 필터 팝오버(조건을 한 버튼에 접는다)

| 부위 | 규격 |
|---|---|
| 버튼 | 높이 32px · 좌우 10px · 1px 보더 · `--radius-control` · 배경 `--color-surface` · `--text-xs` 600 · 조절 아이콘 14px + 낱말 + 꺾쇠 13px |
| 버튼 상태 | hover 보더 `--color-accent` / 열림 · 조건 걸림 = 액센트 이중 보더(1.5 의 세 번째 어휘) |
| 건수 뱃지 | 걸린 조건 수 — 16px 알약 · 배경 `--color-accent` · 글자 `--color-on-accent` · `--text-2xs` 700 |
| 팝오버 | 폭 320px(조건이 많으면 두 칸) · 세로 간격 `--space-3` · 조건 라벨 `--text-2xs` 700 `--color-muted` · 자간 0.02em |
| 바닥 | 조건이 걸렸을 때만: 요약 한 줄(`--text-xs` · 말줄임) + [전부 지우기](ghost · sm) · 위 1px 보더 |
| 포커스 | 열 때 첫 칸에 자동 포커스를 주지 않는다(첫 칸이 콤보면 목록이 판을 덮는다) |
| 접근성 | 버튼 `aria-label` 이 "조회 조건 N개 적용됨"으로 바뀐다 |

목록 도구 줄

| 부위 | 규격 |
|---|---|
| 줄 | 카드 표면 한 줄 · 1px 보더 · `--radius-card` · 안쪽 `--space-2` `--space-3` · 아래 `--space-3` · flex wrap |
| 왼쪽 | 검색 칸(돋보기 14px 굵은 아이콘 · 지우기 버튼) → 거르기 컨트롤. 안의 컨트롤은 전부 32px |
| 오른쪽 | 건수 문구 — 거르는 중 `N / 전체 M건`, 아니면 `전체 M건`(숫자만 `--color-text` 굵게 · 나머지 `--color-text-2` · `--text-sm`) |

- 필터 · 정렬 · 검색어는 목록 화면에만 두고 주소에 넣지 않는다(탭 · 열린 하위 화면만 주소에).
- "전체" 칸을 따로 두지 않는다. 고른 칸을 다시 누르면 해제된다.

### 5.17 페이지네이션

| 부위 | 규격 |
|---|---|
| 줄 | 양끝 정렬 — 왼쪽 범위 문구, 오른쪽 컨트롤 · 간격 `--space-3` · 컨테이너 폭 360px 이하면 세로로 쌓는다 |
| 범위 문구 | `시작–끝 / 전체건` · `--text-sm` · `--color-muted` · 범위 숫자만 `--color-text` 굵게 · 천 단위 구분 |
| 버튼 | 최소 32 × 32px · 좌우 8px · `--radius-control` · 1px 보더 · 배경 `--color-surface` · `--text-xs` 600 · 간격 4px |
| hover(현재 쪽 아님) | 보더 · 글자 `--color-accent` · 배경 `--color-accent-soft` |
| 현재 쪽 | 채움 · 보더 `--color-accent` · 글자 `--color-on-accent` · `aria-current="page"` |
| disabled | `opacity: 0.4` |
| 쪽 번호 | 처음 · 끝 · 현재 ±1 만 보이고 사이는 `…` |
| 터치 | 버튼 최소 40 × 40px |

- 계속 이어 보는 작업 목록은 페이지네이션 대신 커서 무한 스크롤(한 번에 20건)을 쓴다. 표 · 대량 조회는 페이지네이션이다.

### 5.18 빈 상태

| 장면 | 제목 기본값 | 톤 | 버튼 |
|---|---|---|---|
| 없음 | "아직 내용이 없어요" | blue | 다음 갈 곳(선택) |
| 조건에 걸려 없음 | "조건에 맞는 결과가 없어요" / "조건을 바꾸거나 모두 지워 보세요." | slate | [조건 모두 지우기] |
| 권한 없음 | "볼 수 있는 권한이 없어요" + 문의처 | slate | 없음 |
| 불러오기 실패 | "불러오지 못했어요" / "잠시 뒤 다시 시도해 주세요." | rose | [다시 시도](loading 가능) |
| 준비 중 | "아직 준비 중이에요" | amber | 없음 |

| 속성 | 값 |
|---|---|
| 상자 | 카드 표면(배경 · 보더 · `--radius-card` · `--shadow-card`) · 가운데 정렬 · 최소 높이 460px · 안쪽 `--space-12` `--space-6` · 요소 간격 `--space-6` |
| 그림 | 280 × 230px · 톤 색의 은은한 빛 + 천천히 도는 점선 궤도 + 가운데 모티프(선 아이콘 20~26px) · reduced-motion 이면 전부 멈춘다 |
| 글자 | 제목 `--text-lg` 700 · 설명 `--text-base` `--color-muted` 줄 높이 1.5 · 최대 폭 440px |
| 작은 변형 | 모달 · 서랍 · 카드 안: 그림 0.6배 · 카드 껍데기 없음 · 안쪽 `--space-6` `--space-4` · 제목 `--text-base` · 설명 `--text-sm` |
| 접근성 | 실패는 `role="alert"`, 그 밖은 `role="status"` · `aria-label` = 제목 |

- 빈 표 · 빈 줄 · 작은 점선 상자 대신 이 장면 하나를 쓴다.
- 오류 상태 코드로 장면을 고른다(403 권한 없음 · 404 준비 중 · 그 밖 실패). 단건 상세에서 404 는 "이 건이 없다"이므로 실패 장면을 직접 지정한다.
- 말투는 "~어요". 사용자를 탓하지 않고 다음 행동을 말한다.

### 5.19 로딩

로딩 표시는 둘뿐이다.

상단 진행바

| 속성 | 값 |
|---|---|
| 모양 | 화면 맨 위 · 높이 3px · 폭 100% · `position: fixed` · `--z-portal` · 배경 `--grad-loading` |
| 끝 빛 | 진행 방향 끝 100px 에 `box-shadow: 0 0 10px var(--color-loading-2), 0 0 5px var(--color-loading-3)` |
| 동작 | 진행 중인 데이터 요청 수가 1 이상이면 시작, 0 이면 완료. 화면마다 배선하지 않는다(전역 하나) |
| 설정값 | 최소 진행 0.12 · 흐름 간격 160ms · 완료 전환 320ms · 스피너 없음 |

스켈레톤

| 속성 | 값 |
|---|---|
| 조각 | 배경 `--skeleton-base` · 기본 높이 12px · 라운드: 줄 `calc(var(--radius-control) - 4px)` / 알약 `--radius-pill` / 카드 `--radius-card` |
| 광택 | `linear-gradient(110deg, transparent 35%, var(--skeleton-sheen) 50%, transparent 65%)` 가 2s `linear` 로 훑는다 |
| 어긋남 | 2번째마다 0.12s · 3번째마다 0.24s 지연(전 행이 동시에 번쩍이면 기계적으로 보인다) |
| 배치 | 실제 내용과 같은 폭 · 행 높이로 그린다. 줄 폭은 72% · 58% · 84% 식으로 흔든다 |
| 표 | 실제 `thead` 는 그대로 두고 `tbody` 에 골격 행을 넣는다 |
| 접근성 | 조각은 `aria-hidden`. 감싼 상자에 `role="status"` · `aria-live="polite"` · `aria-busy="true"` + 화면에 안 보이는 한 줄("…을 불러오는 중입니다") |
| 긴 대기 | 20초를 넘기면 정적인 안내 한 줄을 붙인다. 카운터 금지 |
| reduced-motion | 광택만 멈춘다 |

Do / Don't

| Do | Don't |
|---|---|
| 화면이 비는 자리는 스켈레톤 | 스피너 · 가운데 "로딩 중..." 글자 |
| 이미 있는 데이터를 다시 받을 때는 내용을 그대로 두고 진행바만 | 다시 받을 때마다 화면을 스켈레톤으로 덮는다 |
| `surface-2` 위에서는 `--skeleton-base` 를 한 단 진하게 | 로딩 색을 진행바 밖에서 쓴다 |

### 5.20 사이드 메뉴

메뉴 항목이 갖는 정보

| 항목 | 필수 | 뜻 |
|---|---|---|
| 화면 키 | 예 | 이 항목이 여는 화면 |
| 아이콘 | 예 | 선 글리프 하나. 사이드 메뉴 안에서 같은 글리프를 두 번 쓰지 않는다 |
| 이름 | 예 | 메뉴 낱말. 화면 제목과 같은 낱말을 쓴다(한 곳에서 읽는다) |
| 톤 | 예 | 아이콘 팔레트 톤 — 글리프 색만 칠한다(색 칸 · 타일 없음) |
| 건수 | 아니오 | 건수 배지. 모르면 넣지 않는다 |
| 그룹 | 아니오 | 속한 그룹 이름 — 직전 항목과 다르면 헤더가 끼워진다. 그룹 멤버 전원이 채운다 |
| 바닥 블록 여부 | 아니오 | 관리 성격의 항목. 그룹과 함께 쓰지 않는다 |

| 부위 | 규격 |
|---|---|
| 항목 | 안쪽 7px `--space-3` · `--radius-control` · `--text-sm` · 500 · 글자 `--color-text-2` · 아이콘과 간격 10px · 항목 사이 2px |
| 아이콘 | 상자 26px · 글리프 22px · 색 = 톤 색을 한 단 밝게 섞은 값(`--ico-fg-soft`) · 선 아이콘만 |
| hover | 배경 `--color-row-hover` · 글자 `--color-text`(`surface-2` 는 흰 표면 위 1.12:1 이라 쓰지 않는다) |
| focus-visible | 배경 `--color-row-hover` + `box-shadow: 0 0 0 2px var(--color-focus-ring)` |
| 활성 | 배경 `--color-nav-active` + **좌측 3px 바**(`--color-nav-active-bar` · 높이 58% · 항목 왼쪽 3px 지점 · 0 에서 자라난다 `--dur-base`) + **굵기 600** + 글자 `--color-nav-active-text`. 활성 항목은 hover 해도 그대로 |
| 그룹 헤더 | 안쪽 `--space-3` `--space-3` `--space-1` · `--text-xs` · 600 · `--color-muted` |
| 건수 배지 | 항목 오른쪽 끝(5.11 의 메뉴 건수 배지) |
| 바닥 블록 | 스페이서(`flex: 1`) → 구분선(1px `--color-border` · 여백 `--space-3` `--space-2`) → 관리 항목 → 접기 버튼. 헤더 없이 구분선으로 가른다 |
| 접기 버튼 | 사이드바 맨 아래 · 글자 `--color-muted` · hover 는 한 단 죽인 `--color-surface-2`(화면을 바꾸는 항목과 같은 무게가 되지 않게) · 화살표 선 아이콘 |
| 접힌 레일 | 폭 `--sidebar-w-collapsed` · 라벨 숨김 · 그룹 헤더는 구분선만 남김 · 건수 배지는 아이콘 모서리로 올라간다(지우지 않는다) |
| 모바일 | 드로어(3.7) |

분류 기준

- 그룹 = 같은 성격의 운영 메뉴 묶음(헤더). 바닥 블록 = 관리 메뉴(구분선). 기준은 "운영이냐 관리냐" 하나다.
- 건수 배지를 달려고 관리 항목을 위로 올리지 않는다.
- 배열 순서가 곧 화면 순서다. 사용자가 먼저 하는 일이 위다.
- 아이콘 글리프는 뜻이 먼저다. 색은 항목마다 다른 톤을 주되 같은 그룹은 가까운 톤으로 묶어도 된다.

### 5.21 상단바

| 부위 | 규격 |
|---|---|
| 바 | 높이 `--topbar-h` · 배경 `--color-surface` · 아래 1px 보더 · 좌우 `--space-6` · 요소 간격 `--space-4` · sticky · `--z-topbar` |
| 왼쪽 | (모바일만) 메뉴 버튼 → 로고 워드마크 |
| 오른쪽 | `margin-left: auto` · 간격 `--space-4` — 전역 컨트롤 → 테마 → 알림 → 도우미 → 계정 아바타 |
| 아이콘 버튼 | 36 × 36px · `--radius-control` · 글리프 15px · 기능마다 아이콘 팔레트 soft 배경 + 톤 글자(테마 violet · 알림 amber · 도우미 sky). 그 밖(닫기 등)은 `--color-surface-2` + `--color-text-2`, hover 는 `--color-danger-soft` + `--color-danger` |
| 아이콘 버튼 상태 | hover `translateY(-1px)` · 누름 `scale(0.94)` · 켜짐(도우미 열림) = 톤 색 채움 + 표면색 글리프 |
| 계정 아바타 | 32px 원 · `--grad-avatar`(역할별 변형) · 이니셜 `--text-xs` 700 · `--shadow-card` · hover 들뜸 |
| 드롭다운 패널(알림 등) | 버튼 아래 8px · 오른쪽 정렬 · 폭 360px · 표면 · 보더 · `--radius-card` · `--shadow-pop` · `--z-dropdown` · 등장 6px 내려오며 `--dur-fast` |
| 세그먼트 전환기 | 트랙 `--color-surface-2` + 1px 보더 · 안쪽 2px · 칸 5px 10px · `--text-xs` 600 · 고른 칸 = 액센트 채움 |
| 자동 숨김 | 3.7 참조. 숨어도 페이지 바(뒤로가기)는 남는다 |

- 상단바에 화면 제목을 넣지 않는다. 숨김 시 뒤로가기가 사라지고, 제목이 앱 이름과 경쟁한다.

### 5.22 페이지 바(화면 머리)

모든 화면의 최상단은 `뒤로가기 · 제목 · 설명(정보 아이콘) · 동적 사실 · 액션` 한 줄이다.

| 슬롯 | 규격 |
|---|---|
| 뒤로가기 | 껍데기 없는 아이콘 버튼 32 × 32px · 왼쪽 꺾쇠 18px · 글자 `--color-text-2` · hover 에서만 `--color-row-hover` 박스 · 이름은 `aria-label` · `title` |
| 구분선 | 1px × 16px · `--color-border-strong`(짧은 선이라 강한 보더) · 뒤로가기와 `--space-2`, 제목과 `--space-3` |
| 제목(h1) | `--text-lg` · 700 · 줄 높이 1.2 · 한 줄 말줄임(`title` 로 전문) |
| 설명 버튼 | 제목과 `--space-1`(한 덩어리) · 26 × 26px · 정보 아이콘 16px · `--color-muted` · 누르면 팝오버(최대 폭 460px · `--text-sm` · 줄 높이 1.55). 설명이 없으면 그리지 않는다 |
| 동적 사실 | 제목 오른쪽 칩 한 줄(조회한 번호 · 기준 시각 · 대기 건수). 넘치면 `+N` |
| 액션 | 맨 오른쪽 · 간격 `--space-2` · 화면의 주 버튼 |
| 빈 바 | 머리를 안 쓰는 화면(홈)은 바 자체가 서지 않는다(`:empty { display: none }`) |

설명 문장의 자리(3분류)

| 성격 | 예 | 자리 |
|---|---|---|
| 사용법 | "번호를 입력하면 관련 문서를 모아 옵니다" | 정보 아이콘 팝오버 |
| 데이터 제약 · 정책 경고 | "연결 안 된 항목은 나오지 않습니다" | 팝오버 금지 — 그 값이 나오는 자리(카드 머리 · 목록 바닥) |
| 동적 사실 | 조회한 번호 · 스냅샷 시각 | 페이지 바의 동적 사실 칩 |

Do / Don't

| Do | Don't |
|---|---|
| 돌아갈 상위가 없는 최상위 화면은 홈으로 보낸다 | 뒤로가기를 빼지 않는다 |
| 상세를 여는 화면은 "상세면 목록으로, 목록이면 홈으로" | 본문에 [목록으로] 버튼을 두지 않는다 |
| 제목이 길면 제목이 먼저 줄어든다 | 본문 안에 제목 · 설명 줄을 따로 세우지 않는다(세로 80~100px 을 잃는다) |

### 5.23 로고

| 규칙 | 내용 |
|---|---|
| 상단바 | 이미지 없이 글자 워드마크 — 회사명(`--color-brand`) + 제품명(`--color-text`) · 같은 폰트 · `--text-2xl` · 700 · 줄 높이 1 · 둘 사이 `--space-1` · 기준선 정렬 · `user-select: none` |
| 로고 이미지 | 로그인 같은 브랜드 모먼트 화면에서만. 공식 벡터(SVG)를 내려받아 둔 파일만 쓴다(핫링크 금지) — 레드판 · 흰색판 두 벌 |
| 금지 | 형태 · 비율 · 색 변경, PNG 대체, 로고 전용 서체 추가, 브랜드 레드를 로고 밖(버튼 · 상태 · 강조)으로 번지게 하기 |
| 다크 | 워드마크의 레드는 `--color-brand` 다크 값(`#FF4D67`)을 따른다. 이미지 로고는 어두운 바탕에 흰색판 |
| 여백 | 권장(신규): 로고 높이의 1/2 이상을 사방 보호 영역으로 둔다 |

### 5.24 아이콘

| 규칙 | 내용 |
|---|---|
| 세트 | **선(outline) 아이콘 한 세트**만 쓴다. 굵기 변형(보통 · 굵게)이 있고 글리프 수가 넉넉한 세트를 고른다. 다른 세트 · 이모지를 섞지 않는다 |
| 굵기 | 기본은 보통(regular · 선만) · **13px 이하는 굵게(bold)**. 속을 채우는 변형(fill · 이중 톤)은 쓰지 않는다(빈 상태 그림의 반짝임 같은 순수 장식 조각만 예외) |
| 크기 | 본문 옆 14~16px · 버튼 15~16px(작은 버튼 13~14px) · 메뉴 22px · 탭 15px · 토스트 17px · 체크박스 안 12px |
| 색 | 놓인 자리의 글자색을 따른다. 기능 아이콘에 색을 줄 때만 아이콘 팔레트 톤 |
| 중복 | 사이드 메뉴 안에서 같은 글리프를 두 번 쓰지 않는다. 탭 아이콘도 메뉴와 겹치지 않게 고른다 |
| 뜻 | 글리프는 뜻이 먼저다. 예쁜 글리프를 뜻이 다른 자리에 쓰지 않는다 |
| 펼침 화살표 | 오른쪽 꺾쇠를 90도 돌리는 한 가지 패턴. 패널 · 사이드 메뉴 접기는 선 달린 화살표 |
| 접근성 | 장식 아이콘은 보조 기술에서 숨긴다. 아이콘만 있는 버튼은 접근성 이름을 반드시 준다 |

참고: 운영 중인 포털은 Phosphor Icons 세트를 쓴다(보통 · 굵게 변형). 같은 조건을 만족하면 다른 선 아이콘 세트여도 된다.

---

## 6. 커스텀 컴포넌트 패턴

운영 중인 포털에서 따로 만든 컴포넌트를 다른 솔루션 · 다른 스택에서도 쓸 수 있게 패턴으로 일반화했다.

### 6.1 마감일 표기 — D-N / D+N

| 규칙 | 내용 |
|---|---|
| 계산은 한 곳 | 남은 일수 · 날짜 형식 · "급함" 판정을 유틸 하나에 둔다. 화면에서 `D-N` 문자열을 직접 만들지 않는다 |
| 표기 | 남았으면 `D-N`, 지났으면 `D+N`. 윗줄 = D 표기(`--text-sm` · 700), 아랫줄 = 날짜(`--text-2xs` · `--color-muted`) |
| 급함 | 남은 일수가 임계값(7일) 이하이거나 지났으면 D 표기를 `--color-danger` 로. 임계값은 상수 하나 — 화면마다 다르면 같은 건이 다른 색으로 보인다 |
| 끝난 건 | D 표기를 감춘다(이미 끝난 건의 남은 일수는 의미가 없다) |
| 날짜 형식 | 항상 `YYYY.MM.DD`(올해라도 연도를 줄이지 않는다). 시각 없이 날짜만 있는 값은 날짜 객체로 바꾸지 말고 글자만 바꾼다 — 날짜만 있는 값을 UTC 자정으로 읽으면 시차에 따라 하루가 밀린다 |
| 여러 날짜 | 이름표와 함께 여러 줄(`희망일 2026.10.30` · `예정일 2026.11.12`). D 표기는 기준 날짜 하나로만 센다 |
| 배치 | 데스크톱은 폭 104px 고정 열에 오른쪽 정렬 · 세로 두 줄, 좁으면 가로 한 줄 |

### 6.2 검색어 강조

웹 출력 예

```css
mark.hl {
  background: var(--color-search-hit);
  color: var(--color-search-hit-text);
  font-weight: 700;
  border-radius: var(--radius-mark);
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;   /* 줄이 꺾여도 조각마다 모서리를 다시 그린다 */
}
```

| 규칙 | 내용 |
|---|---|
| 한 곳 | 글자를 쪼개 `<mark>` 로 감싸는 컴포넌트는 하나. 화면마다 강조를 따로 만들지 않는다 |
| 두 신호 | 채움 + 굵기 700(형광 채움은 흰 표면 대비 1.35:1 뿐이라 색 하나로 끝내지 않는다) |
| 금지 자리 | 칩 · 배지 안 글자(채움 위 채움). 이름 · 코드 · 보조 줄 같은 맨 글자에만 |
| 색 | 전용 토큰. warning(앰버)을 빌리지 않는다 — 상태가 아니다 |
| 여러 검색어 | 검색어 배열을 받아 걸린 조각 전부를 비춘다. 걸린 게 없으면 원문 그대로 |

### 6.3 분류 이름 칩

| 규칙 | 내용 |
|---|---|
| 한 곳 | 같은 종류의 이름(문서종류 · 카테고리 · 태그)은 화면 어디서나 컴포넌트 하나로 그린다(크기 · 색 · 줄바꿈을 한 곳에서) |
| 모양 | 알약 · 배경 `--color-surface-2` · 글자 `--color-text-2` · 600 · 작은 것 `--text-2xs`(1px 6px) / 읽는 것 `--text-sm`(3px 10px) |
| 색 | 분류마다 색을 줄 때는 이름 → 톤 매핑 함수 하나로 정한다(같은 이름은 어디서나 같은 색) |
| 길이 | 목록의 작은 태그는 한 줄 말줄임 + `title`. 읽어야 하는 칩은 자르지 않고 줄바꿈(`white-space: normal; overflow-wrap: anywhere`) |

### 6.4 필터 칸 — 같은 목록 거르기

| 변형 | 모양 | 고른 칸 |
|---|---|---|
| tiles(기본) | 낱개 칸 · 1px 보더 · `--radius-control` · 6px 12px · 상태색 점 8px + 낱말 + 큰 건수 | 액센트 이중 보더 + 건수 글자 `--color-accent` |
| segmented | 한 상자에 붙은 칸 · 왼쪽에 축 이름(`--color-surface-2` · `--text-2xs` 700) | 액센트 채움 + `--color-on-accent` 글자(점에는 1px 링) |
| chips | 높이 32px 칩 · 앞에 상태색 점 6px · 뒤에 건수 | 상태 톤 soft 채움 + 톤 45% 테두리 + 굵은 톤 글자 + 톤으로 채운 건수 알약 |

| 규칙 | 내용 |
|---|---|
| 건수 | 모르면 그리지 않는다. 0 은 한 단 낮춘다(`--color-muted`) |
| 해제 | "전체" 칸을 두지 않고, 고른 칸을 다시 누르면 해제(선택 가능 옵션) |
| hover | 바탕만 `--color-row-hover`(tiles 는 보더 `--color-accent`) |
| 접근성 | `role="group"` + `aria-label` · 칸 `aria-pressed` |
| 탭과의 구분 | 화면을 바꾸면 탭(5.10), 같은 목록을 거르면 필터 타일 |

### 6.5 단계 표시기 — 긴 폼의 진행

| 규칙 | 내용 |
|---|---|
| 구조 | 카드 표면 한 줄 · 단계마다 노드(원) + 라벨 + `채운 칸 / 전체 칸` · 노드 사이 점선(2px `--color-border-strong`) |
| 순서 강제 없음 | 아무 노드나 바로 누를 수 있다(손에 있는 것부터 채운다) |
| 노드 | 안에 순번 숫자 대신 그 단계의 아이콘(14px) · 색은 아이콘 팔레트 톤 |
| 노드 상태 | 손 안 댐 = 1px 보더 + soft 배경 + 흐린 아이콘 / 손댐 = 2px 톤 보더 / 완료 · 현재 = 톤 채움 |
| 현재 | 28 → 32px 로 커지고 톤 색 링(2px · 오프셋 2px)이 붙는다 · `aria-current="step"` |
| 완료 | 노드 우하단에 14px 초록 체크 배지 |
| 주의 필요 | 노드 우상단에 8px `--color-warning` 점 + 건수 글자 warning 굵게. 라벨이 아니라 **노드**에 붙인다(좁은 화면에서 라벨을 접어도 남게) |
| 연결선 | 양쪽 단계가 모두 손댄 구간만 `--color-accent` 2px 로 채워진다(`--dur-base`). 구간 색은 톤이 아니라 액센트다 |
| 진척 | `채운 칸 / 전체 칸` 숫자가 곧 진척(상태색 없이도 읽힌다) |
| 좁은 폭 | 640px 미만은 라벨 · 건수를 접고 노드만. `aria-label` 에 단계 이름 · 진척 · 사유를 모두 담는다 |

### 6.6 하단 고정 작업줄

| 규칙 | 내용 |
|---|---|
| 역할 | 긴 폼에서 남은 입력 수를 말하고 다음 빈 칸으로 포커스를 보낸다. 칸을 숨기지 않는다 — 칸은 늘 본문에 있고 이 바는 길찾기다 |
| 위치 | `position: sticky; bottom: var(--space-3)` · 카드 표면 · 1px `--color-border-strong` · `--radius-card` · `--shadow-pop` · 안쪽 `--space-3` `--space-4` |
| 왼쪽 | 남은 입력 수(경고 원 16px + 숫자 · `--text-xs` 700 · `--color-danger`) + "다음: 칸 이름" + [이동] + [목록] |
| 다 채움 | "모두 준비됨"(`--color-success`) |
| 목록 | 바 위로 열리는 팝업 — 빈 칸 전부 · 잘못된 값은 warning 꼬리표 · 누르면 그 칸으로 포커스 · hover 는 `--color-row-hover` + 좌측 2px 액센트 띠 |
| 오른쪽 | 제출 버튼들. 잠긴 제출을 누르면 빠진 것을 말한다 |
| 접근성 | `role="region"` + `aria-label` · 남은 수에 `aria-live="polite"` |
| 좁은 폭 | 왼쪽 상태를 접고 버튼만 오른쪽 정렬 |

### 6.7 잠그고 이유 말하기(권한 · 조건)

| 규칙 | 내용 |
|---|---|
| 숨기지 않는다 | 변경 버튼 · 선택 칸은 조건이 안 맞아도 자리에 남긴다. 숨기면 "왜 없는지"를 물을 길이 없다 |
| 잠금 표현 | 비활성으로 보이게 흐리되 눌림은 받는다. 누르면 이유를 토스트로, 포인터를 올리면 툴팁으로 말한다 |
| 조회는 가리지 않는다 | 잠그는 것은 변경 동작뿐이다. 읽는 화면은 그대로 보인다 |
| 식별자 | 사람 · 대상은 이름으로 그린다. 내부 식별자(UUID)를 화면에 그리지 않는다 |

### 6.8 사유를 품은 배지 · 구역 머리

| 패턴 | 규칙 |
|---|---|
| 사유 배지 | 배지 자체가 버튼 — 누르면 사유 팝오버(폭 최대 360px). 배지 뒤에 작은 아이콘으로 "열린다"를 알린다 · `outline: 2px solid var(--color-focus-ring)` |
| 구역 머리 | 제목 + 건수 + 보조 설명 한 줄 · 접을 수 있으면 왼쪽 꺾쇠가 90도 돈다 · 우측에 구역 액션 |
| 사유 콜아웃 | 반려 · 경고처럼 반드시 봐야 하는 사유는 화면 맨 위 한 블록(톤 soft 배경 + 톤 글자). 토스트 · 툴팁에만 두지 않는다 |

---

## 7. 접근성 · 품질 체크리스트

### 7.1 출시 전 체크리스트

대비

- [ ] 본문 글자는 배경 대비 4.5:1 이상(`--color-muted` 는 흰 표면 위 6.3:1).
- [ ] soft 배경 위 톤 글자는 라이트에서 계산했다(4.14~4.50:1 — 굵기 600 이상으로만 쓴다).
- [ ] 선택 · 활성 배경 1.5:1 이상, hover 1.25:1 이상 — 얹힌 표면 기준, 라이트 · 다크 둘 다.
- [ ] 다크에서 상태 배경이 1.25~1.45:1 구간에 걸리지 않는다(행 구분선이 사라진다).
- [ ] 아이콘 · 그래픽 경계는 3:1 이상.
- [ ] 대비를 계산한 수치로 보고했다(스크린샷 판단 금지).

채움 외 보조 신호

- [ ] 선택 · 활성에 채움 말고 신호가 하나 더 있다(띠 · 굵기 · 보더 · 체크 · 아이콘).
- [ ] 상태를 색만으로 말하지 않는다(낱말이 같이 있다. 헷갈리는 짝은 모양도 다르다).
- [ ] 스위치 옆에 상태 낱말이 있다.
- [ ] 회색 채움을 선택 · 중요 표시에 쓰지 않았다.

포커스 · 키보드

- [ ] 모든 조작 요소가 Tab 으로 닿고 `:focus-visible` 표시가 보인다(입력 3px 링 · 그 밖 2px outline 또는 링).
- [ ] 탭은 좌우 화살표, 목록 팝업은 상하 화살표 + Enter, 모달 · 팝오버는 Esc 로 닫힌다.
- [ ] 모달은 포커스를 가두고 닫히면 연 버튼으로 돌려준다.
- [ ] 키보드로 목록을 움직이는 동안 포인터 hover 가 다른 줄을 같이 칠하지 않는다.
- [ ] 아이콘만 있는 버튼에 `aria-label` 이 있다.
- [ ] 터치 환경(`pointer: coarse`)에서 컨트롤 최소 높이 44px.

의미 구조

- [ ] 화면마다 `h1` 하나(페이지 바 제목). 모달 제목은 `h2`.
- [ ] 로딩 영역에 `role="status"` · `aria-busy`, 실패 장면에 `role="alert"`.
- [ ] 토스트 컨테이너 `aria-live="polite"`.
- [ ] 폼 오류 문구가 `aria-describedby` 로 입력과 이어져 있고 입력에 `aria-invalid`.
- [ ] 정렬 가능한 표 머리에 `aria-sort`, 현재 쪽에 `aria-current="page"`, 현재 단계에 `aria-current="step"`.
- [ ] 장식 아이콘 · 스켈레톤 조각은 `aria-hidden`.

글 · 줄바꿈

- [ ] `word-break: keep-all` + `overflow-wrap: break-word` 가 전역에 걸려 있다.
- [ ] 긴 값이 들어오는 자리는 한 줄 말줄임 + `title` 또는 줄바꿈 중 하나를 의도해서 골랐다.
- [ ] flex · grid 자식 중 내용이 길어질 수 있는 쪽에 `min-width: 0` 이 있다.
- [ ] 숫자 · 날짜 · 건수에 `tabular-nums`. 날짜는 `YYYY.MM.DD`.
- [ ] 모르는 건수를 0 으로 채우지 않았다.
- [ ] 이모지가 없다.

모션 · 로딩

- [ ] 모든 전환 · 애니메이션에 `prefers-reduced-motion` 분기가 있다.
- [ ] 스피너는 버튼 loading 뿐이다. 로딩 문구가 움직이지 않는다.
- [ ] 전환 시간이 세 토큰 중 하나다.

토큰

- [ ] 컴포넌트 · 화면 코드에 hex · rgb · 임의 px 리터럴이 없다(헤어라인 1~3px, 컴포넌트 고유 치수 제외).
- [ ] z-index 가 전부 `--z-*` 다.
- [ ] 새 토큰은 라이트 · 다크 값과 용도 주석을 함께 넣었다.

레이아웃

- [ ] 1440px(도킹 패널 열림 — 본문 714px) · 1280px · 768px 에서 가로 스크롤 · 잘림이 없다.
- [ ] 폭 · 정렬은 DOM 에서 재서 확인했다.
- [ ] 상단바가 숨은 뒤에도 뒤로가기가 보인다.
- [ ] 화면을 꽉 채우는 분할 화면에서 페이지 스크롤이 생기지 않는다(안쪽만 스크롤).

### 7.2 포커스 표시 규격

| 대상 | 표시 |
|---|---|
| 전역 기본 | `outline: 2px solid var(--color-accent); outline-offset: 2px` |
| 입력 · 셀렉트 · 텍스트영역 | 보더 `--color-accent` + `box-shadow: 0 0 0 3px var(--color-focus-ring)` |
| 체크박스 | `box-shadow: 0 0 0 3px var(--color-focus-ring)` |
| 스위치 | 트랙에 `0 0 0 2px var(--color-surface), 0 0 0 4px var(--color-accent)`(이중 링) |
| 메뉴 항목 | 배경 `--color-row-hover` + `0 0 0 2px var(--color-focus-ring)` |
| 탭 · 사유 배지 | `outline: 2px solid var(--color-focus-ring); outline-offset: 2px` |
| 목록 팝업의 키보드 활성 줄 | `inset 0 0 0 2px var(--color-focus-ring)` |
| 버튼 | 운영 중인 포털은 링 없음 — 권장(신규) `0 0 0 3px var(--color-focus-ring)` |

- `--color-focus-ring` 은 반투명(0.16 / 0.24)이라 단독으로는 3:1 에 못 미칠 수 있다. 운영 중인 포털은 보더 색 변화나 배경 변화와 **항상 짝**으로 쓴다. 새 구현에서 링만 쓰는 자리는 `--color-accent` 2px outline 으로 한다.

### 7.3 다크 모드 구현

플랫폼 공통 규칙

| 규칙 | 내용 |
|---|---|
| 방식 | 컴포넌트는 그대로 두고 **토큰 값만 테마별로 교체**한다. 컴포넌트 안에서 "다크면 이 색"을 분기하지 않는다 |
| 기본값 | 라이트. 사용자가 고른 테마는 기기에 저장한다(`light` / `dark`) |
| 첫 화면 전 적용 | 저장된 테마를 **첫 화면이 그려지기 전에** 읽어 적용한다. 화면이 뜬 뒤에 바꾸면 한 번 번쩍인다 |
| 토글 | 토큰 테마 · OS 기본 컨트롤의 색 구성(스크롤바 · 기본 입력) · 저장값 셋을 함께 바꾼다 |
| 토글 상태 | 토글 버튼의 현재 상태는 고정값이 아니라 실제 적용된 테마에서 읽는다 |
| 검증 | 화면 하나를 만들 때마다 두 테마에서 확인한다. 대비는 각각 계산한다 |

웹에서의 구현(한 가지 예)

| 항목 | 내용 |
|---|---|
| 스위치 | 문서 루트 요소의 속성 `data-theme="dark"`. 토큰의 `[data-theme='dark']` 블록이 값을 덮는다(8.3) |
| 기본값 | 루트 요소에 `data-theme="light"` 와 `color-scheme: light` |
| 저장 | 브라우저 저장소 한 키 |
| 첫 화면 전 적용 | 문서 머리 맨 앞의 **동기 인라인 스크립트**가 저장값을 읽어 속성을 덮는다. 화면 프레임워크가 뜬 뒤에 켜면 번쩍인다 |

```html
<script>
try{var t=localStorage.getItem('app:theme');if(t==='dark'||t==='light'){var d=document.documentElement;d.setAttribute('data-theme',t);d.style.colorScheme=t}}catch(e){}
</script>
```

네이티브 앱은 앱 시작 시 저장값을 읽어 테마 객체(라이트 · 다크 두 벌의 토큰)를 고른 뒤 첫 화면을 그린다.

다크 값을 정하는 원칙

| 원칙 | 내용 |
|---|---|
| 액센트는 반전 | 검정 → 흰색 계열. 그 위 글자(`on-accent`)도 반전 |
| 액션은 반전하지 않음 | primary 버튼은 미드 차콜 유지(눈부심 방지) |
| 상태 색 | 채도를 낮추고 명도를 올린다. soft 는 어두운 톤 배경 |
| 표면 강조 | 색을 더 넣지 말고 표면을 들어올린다(`surface` → `surface-2`). 색은 보더에 남긴다 |
| 색 섞기 | 지각 균등 색 공간(oklab)에서 섞는다. sRGB 로 섞으면 갈색 얼룩이 된다. 색 섞기 기능이 없는 플랫폼은 섞은 결과색을 미리 계산해 토큰 값으로 넣는다 |
| 그림자 | 더 깊고 진하게(불투명도 0.3~0.55) |
| 스켈레톤 광택 | 반투명 흰색의 불투명도만 낮춘다(0.72 → 0.06) |
| 검증 | 대비는 라이트 · 다크 각각 계산한다. 다크는 1.25~1.45:1 함정이 따로 있다 |

- OS 설정 자동 추종은 운영 중인 포털에 없다(라이트 기본 + 사용자 선택). **권장(신규)**: 저장값이 없을 때만 OS 의 밝기 설정을 따르게 한다.

### 7.4 깨지기 쉬운 곳

| 함정 | 대책 |
|---|---|
| 기본 컨트롤(버튼 · 입력 · 셀렉트)은 플랫폼 기본 글꼴 · 색 · 크기를 갖고 있어 본문 글꼴을 따르지 않는다 | 전역에서 컨트롤이 본문 글꼴 · 자간을 따르게 하고, 배경 없는 버튼의 기본 회색을 지운다 |
| 스타일 우선순위가 섞이면 나중에 얹은 토큰 값이 안 먹는다 | 전역 기본 규칙 → 컴포넌트 → 화면 순으로 층을 정하고, 요소를 새 방식으로 옮길 때 옛 규칙을 함께 지운다 |
| 쓰는 UI 도구에 딸려 온 기본 팔레트 · 기본 테마가 토큰과 같은 이름을 쓰거나 값을 덮는다 | 기본 팔레트를 끄거나 토큰으로 덮어쓰고, 빌드 결과에 실제 토큰 값이 들어갔는지 확인한다 |
| 차트 도구가 색 설정으로 전역 색을 덮는다 | 차트 색은 전역 설정이 아니라 각 도형의 채움 값으로 넘긴다 |
| 소스 파일을 다른 인코딩으로 저장하면 한글이 깨지거나 빌드가 실패한다 | UTF-8(BOM 없음) · 줄바꿈 LF 로만 쓴다 |
| 가로로 나란한 영역에서 긴 내용이 상자를 밖으로 민다 | 줄어들어야 하는 쪽에 최소 폭 0 을 준다 |
| 폭을 가정하고 열을 짠다 | 실제 화면에서 폭을 잰다(3.7 의 본문 실폭) |

---

## 8. 부록

### 8.1 토큰 정식 소스 — W3C DTCG JSON

토큰의 원본은 **플랫폼 중립 JSON 한 벌**로 둔다. 형식은 W3C Design Tokens Community Group(DTCG) 규격이다(`$value` · `$type` · `$description`, 참조는 `{묶음.이름}`). 모든 플랫폼의 토큰 파일은 이 원본에서 변환해 만든다(8.2).

- 값은 운영 중인 포털의 실제 값이다. JSON 이라는 형식과 원시 계층(`primitive`) · `breakpoint` · `weight` · `leading` · `overlay` 묶음은 **권장(신규)** 다(운영 중인 포털은 웹 변수 파일이 원본이다).
- 아래는 핵심 묶음이다. 표에 있는 나머지 토큰(1.8 · 1.9)도 같은 꼴로 더한다.

기본(라이트) 파일

```json
{
  "primitive": {
    "$description": "뜻 없는 날값. 의미 토큰만 참조한다 — 컴포넌트에서 직접 쓰지 않는다",
    "gray": {
      "$type": "color",
      "0": { "$value": "#FFFFFF" },
      "50": { "$value": "#F5F6F8" },
      "100": { "$value": "#F1F2F5" },
      "150": { "$value": "#ECEDF1" },
      "200": { "$value": "#DEDFE6" },
      "250": { "$value": "#E2E3E9" },
      "300": { "$value": "#D0D1D7" },
      "600": { "$value": "#5F5F68" },
      "700": { "$value": "#46464D" },
      "800": { "$value": "#32323B" },
      "850": { "$value": "#212128" },
      "900": { "$value": "#18181B" },
      "950": { "$value": "#111114" },
      "1000": { "$value": "#000000" }
    },
    "red": { "$type": "color", "500": { "$value": "#E6002D" } }
  },

  "color": {
    "$type": "color",
    "bg": { "$value": "{primitive.gray.50}", "$description": "페이지 바닥" },
    "surface": { "$value": "{primitive.gray.0}", "$description": "카드 · 모달 · 표 · 상단바 · 사이드 메뉴" },
    "surface-2": { "$value": "{primitive.gray.100}", "$description": "한 단 들어간 면 · 끝난 것(settled)" },
    "border": { "$value": "{primitive.gray.150}", "$description": "기본 경계 — 일부러 거의 안 보인다" },
    "border-strong": { "$value": "{primitive.gray.200}", "$description": "없으면 요소가 안 보이는 경계" },
    "text": { "$value": "{primitive.gray.900}" },
    "text-2": { "$value": "{primitive.gray.700}" },
    "muted": { "$value": "{primitive.gray.600}", "$description": "메타 · 캡션. 표면 위 6.3:1" },

    "accent": { "$value": "{primitive.gray.950}", "$description": "링크 · 선택됨 채움 · 포커스 보더" },
    "accent-hover": { "$value": "{primitive.gray.1000}" },
    "accent-soft": { "$value": "#EAEBEE", "$description": "선택됨 표시에 쓰지 않는다" },
    "on-accent": { "$value": "{primitive.gray.0}" },
    "action": { "$value": "{primitive.gray.800}", "$description": "주 버튼 전용" },
    "action-hover": { "$value": "{primitive.gray.850}" },
    "on-action": { "$value": "#FFFFFF" },

    "nav-active": { "$value": "{primitive.gray.300}", "$description": "선택 · 활성 배경. 표면 대비 1.52:1" },
    "nav-active-bar": { "$value": "{primitive.gray.950}" },
    "nav-active-text": { "$value": "{primitive.gray.950}" },
    "row-hover": { "$value": "{primitive.gray.250}", "$description": "hover 배경. 표면 대비 1.28:1" },
    "focus-ring": { "$value": "#11111429", "$description": "rgba(17, 17, 20, 0.16)" },
    "overlay": { "$value": "#00000073", "$description": "모달 · 서랍의 딤. rgba(0, 0, 0, 0.45)" },

    "brand": { "$value": "{primitive.red.500}", "$description": "로고 · 브랜드 모먼트 전용. 버튼 · 상태 금지" },
    "brand-soft": { "$value": "#FCE8EC" },
    "on-brand": { "$value": "#FFFFFF" },

    "success": { "$value": "#15803D" },
    "success-soft": { "$value": "#DCFAE6" },
    "info": { "$value": "#2563EB" },
    "info-soft": { "$value": "#DCE8FF" },
    "warning": { "$value": "#B45309" },
    "warning-soft": { "$value": "#FBEFD5" },
    "danger": { "$value": "#D42A3D" },
    "danger-soft": { "$value": "#FCE4E7" },
    "on-danger": { "$value": "#FFFFFF" },
    "neutral": { "$value": "#52525B" },
    "neutral-soft": { "$value": "#ECECF1" },

    "loading-1": { "$value": "#E6002D", "$description": "상단 진행바 전용" },
    "loading-2": { "$value": "#FF6B6B" },
    "loading-3": { "$value": "#FFA25C" },

    "search-hit": { "$value": "#F9DD6E" },
    "search-hit-text": { "$value": "#18181B" },
    "card-open-border": { "$value": "#B0B2BC" }
  },

  "icon": {
    "$type": "color",
    "$description": "장식 전용 팔레트. 상태 표현 금지",
    "teal": { "$value": "#0E7466" },     "teal-soft": { "$value": "#E0F0ED" },
    "blue": { "$value": "#2563EB" },     "blue-soft": { "$value": "#E3ECFB" },
    "violet": { "$value": "#7C3AED" },   "violet-soft": { "$value": "#EFE9FB" },
    "green": { "$value": "#1D7A3E" },    "green-soft": { "$value": "#E3F2E8" },
    "amber": { "$value": "#B45309" },    "amber-soft": { "$value": "#F8EEDA" },
    "rose": { "$value": "#C2414F" },     "rose-soft": { "$value": "#FAE7E9" },
    "sky": { "$value": "#0369A1" },      "sky-soft": { "$value": "#E1F0F8" },
    "slate": { "$value": "#5A5A63" },    "slate-soft": { "$value": "#EDEDF0" }
  },

  "chart": {
    "$type": "color",
    "1": { "$value": "#2A78D6" },
    "2": { "$value": "#EB6834" },
    "3": { "$value": "#1BAF7A" },
    "ink": { "$value": "#121215" }
  },

  "space": {
    "$type": "dimension",
    "1": { "$value": { "value": 4, "unit": "px" } },
    "2": { "$value": { "value": 8, "unit": "px" } },
    "3": { "$value": { "value": 12, "unit": "px" } },
    "4": { "$value": { "value": 16, "unit": "px" } },
    "5": { "$value": { "value": 20, "unit": "px" } },
    "6": { "$value": { "value": 24, "unit": "px" } },
    "8": { "$value": { "value": 32, "unit": "px" } },
    "10": { "$value": { "value": 40, "unit": "px" } },
    "12": { "$value": { "value": 48, "unit": "px" } }
  },

  "radius": {
    "$type": "dimension",
    "control": { "$value": { "value": 9, "unit": "px" } },
    "card": { "$value": { "value": 14, "unit": "px" } },
    "pill": { "$value": { "value": 999, "unit": "px" } },
    "tile": { "$value": { "value": 7, "unit": "px" } },
    "rail": { "$value": { "value": 5, "unit": "px" } },
    "mark": { "$value": { "value": 3, "unit": "px" } }
  },

  "font": {
    "sans": {
      "$type": "fontFamily",
      "$value": ["-apple-system", "BlinkMacSystemFont", "Apple SD Gothic Neo", "Pretendard", "Malgun Gothic", "맑은 고딕", "sans-serif"]
    },
    "size": {
      "$type": "dimension",
      "2xs": { "$value": { "value": 11, "unit": "px" } },
      "xs": { "$value": { "value": 12, "unit": "px" } },
      "sm": { "$value": { "value": 13, "unit": "px" } },
      "base": { "$value": { "value": 14, "unit": "px" }, "$description": "본문 기준" },
      "md": { "$value": { "value": 16, "unit": "px" } },
      "lg": { "$value": { "value": 18, "unit": "px" } },
      "xl": { "$value": { "value": 20, "unit": "px" } },
      "2xl": { "$value": { "value": 24, "unit": "px" } }
    },
    "weight": {
      "$type": "fontWeight",
      "medium": { "$value": 500, "$description": "본문 기본" },
      "semibold": { "$value": 600 },
      "bold": { "$value": 700 }
    },
    "leading": {
      "$type": "number",
      "none": { "$value": 1 },
      "tight": { "$value": 1.2 },
      "normal": { "$value": 1.5 },
      "relaxed": { "$value": 1.55 }
    },
    "tracking": { "$type": "dimension", "$value": { "value": -0.2, "unit": "px" } }
  },

  "shadow": {
    "$type": "shadow",
    "card": {
      "$value": [
        { "color": "#18181B0A", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 1, "unit": "px" }, "blur": { "value": 2, "unit": "px" }, "spread": { "value": 0, "unit": "px" } },
        { "color": "#18181B0D", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 4, "unit": "px" }, "blur": { "value": 12, "unit": "px" }, "spread": { "value": 0, "unit": "px" } }
      ]
    },
    "pop": {
      "$value": [
        { "color": "#18181B12", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 4, "unit": "px" }, "blur": { "value": 12, "unit": "px" }, "spread": { "value": 0, "unit": "px" } },
        { "color": "#18181B1F", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 18, "unit": "px" }, "blur": { "value": 42, "unit": "px" }, "spread": { "value": 0, "unit": "px" } }
      ]
    },
    "btn": {
      "$value": [
        { "color": "#18181B1A", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 2, "unit": "px" }, "blur": { "value": 6, "unit": "px" }, "spread": { "value": 0, "unit": "px" } },
        { "color": "#18181B1A", "offsetX": { "value": 0, "unit": "px" }, "offsetY": { "value": 8, "unit": "px" }, "blur": { "value": 20, "unit": "px" }, "spread": { "value": 0, "unit": "px" } }
      ]
    }
  },

  "motion": {
    "duration": {
      "$type": "duration",
      "fast": { "$value": { "value": 140, "unit": "ms" } },
      "base": { "$value": { "value": 200, "unit": "ms" } },
      "slow": { "$value": { "value": 350, "unit": "ms" } },
      "stagger": { "$value": { "value": 30, "unit": "ms" }, "$description": "전환이 아니라 항목 사이 지연 한 칸" }
    },
    "ease-out": { "$type": "cubicBezier", "$value": [0.16, 1, 0.3, 1] }
  },

  "z": {
    "$type": "number",
    "sticky": { "$value": 10 },
    "topbar": { "$value": 20 },
    "guide": { "$value": 25 },
    "dropdown": { "$value": 30 },
    "drawer-overlay": { "$value": 40 },
    "drawer": { "$value": 50 },
    "modal-overlay": { "$value": 100 },
    "modal": { "$value": 110 },
    "portal": { "$value": 130 },
    "portal-nested": { "$value": 140 },
    "toast": { "$value": 200 }
  },

  "layout": {
    "$type": "dimension",
    "topbar-h": { "$value": { "value": 60, "unit": "px" } },
    "pagebar-h": { "$value": { "value": 48, "unit": "px" } },
    "sidebar-w": { "$value": { "value": 248, "unit": "px" } },
    "sidebar-w-collapsed": { "$value": { "value": 64, "unit": "px" } },
    "panel-w": { "$value": { "value": 420, "unit": "px" }, "$description": "오른쪽 도킹 패널(웹 변수 이름 --asst-w)" },
    "drawer-w-lg": { "$value": { "value": 960, "unit": "px" } },
    "content-max": { "$value": { "value": 2200, "unit": "px" } },
    "control-h-touch": { "$value": { "value": 44, "unit": "px" } },
    "table-min": { "$value": { "value": 640, "unit": "px" } }
  },

  "breakpoint": {
    "$type": "dimension",
    "sm": { "$value": { "value": 480, "unit": "px" } },
    "md": { "$value": { "value": 768, "unit": "px" }, "$description": "셸이 드로어로 바뀌는 주 경계" },
    "lg": { "$value": { "value": 1024, "unit": "px" } },
    "xl": { "$value": { "value": 1280, "unit": "px" } }
  },

  "component": {
    "$description": "컴포넌트 토큰은 의미 토큰만 참조한다",
    "button": {
      "primary": {
        "background": { "$type": "color", "$value": "{color.action}" },
        "background-hover": { "$type": "color", "$value": "{color.action-hover}" },
        "text": { "$type": "color", "$value": "{color.on-action}" },
        "radius": { "$type": "dimension", "$value": "{radius.control}" }
      }
    },
    "skeleton": {
      "base": { "$type": "color", "$value": "{color.surface-2}" },
      "sheen": { "$type": "color", "$value": "#FFFFFFB8", "$description": "rgba(255, 255, 255, 0.72)" }
    }
  }
}
```

다크 테마 파일(같은 경로의 값만 덮는다 — 없는 항목은 기본 파일 값을 쓴다)

```json
{
  "color": {
    "$type": "color",
    "bg": { "$value": "#131316" },
    "surface": { "$value": "#1A1A1E" },
    "surface-2": { "$value": "#232327" },
    "border": { "$value": "#2E2E34" },
    "border-strong": { "$value": "#3A3A43" },
    "text": { "$value": "#ECECEF" },
    "text-2": { "$value": "#B9B9C1" },
    "muted": { "$value": "#8B8B94" },
    "accent": { "$value": "#F4F4F5" },
    "accent-hover": { "$value": "#FFFFFF" },
    "accent-soft": { "$value": "#26262C" },
    "on-accent": { "$value": "#121215" },
    "action": { "$value": "#4E4E5A", "$description": "흰색으로 뒤집지 않는다(의도된 예외)" },
    "action-hover": { "$value": "#5D5D6A" },
    "nav-active": { "$value": "#45454B", "$description": "표면 대비 1.82:1" },
    "nav-active-bar": { "$value": "#F4F4F5" },
    "nav-active-text": { "$value": "#F4F4F5" },
    "row-hover": { "$value": "#38383E", "$description": "표면 대비 1.49:1" },
    "focus-ring": { "$value": "#F4F4F53D", "$description": "rgba(244, 244, 245, 0.24)" },
    "brand": { "$value": "#FF4D67" },
    "brand-soft": { "$value": "#331B21" },
    "success": { "$value": "#4ADE80" },
    "success-soft": { "$value": "#123320" },
    "info": { "$value": "#7CA6F5" },
    "info-soft": { "$value": "#1C2B4E" },
    "warning": { "$value": "#FBBF24" },
    "warning-soft": { "$value": "#382C12" },
    "danger": { "$value": "#FB7185" },
    "danger-soft": { "$value": "#3A1D23" },
    "on-danger": { "$value": "#121215" },
    "neutral": { "$value": "#A1A1AA" },
    "neutral-soft": { "$value": "#26262B" },
    "loading-1": { "$value": "#FF4D67" },
    "loading-2": { "$value": "#FF8A80" },
    "loading-3": { "$value": "#FFC97A" },
    "search-hit": { "$value": "#6B5514" },
    "search-hit-text": { "$value": "#FFF7D6" },
    "card-open-border": { "$value": "#55555F" }
  },
  "icon": {
    "$type": "color",
    "teal": { "$value": "#3CBBA8" },     "teal-soft": { "$value": "#143430" },
    "blue": { "$value": "#7CA6F5" },     "blue-soft": { "$value": "#1B2740" },
    "violet": { "$value": "#B79AF2" },   "violet-soft": { "$value": "#2A2140" },
    "green": { "$value": "#55C07C" },    "green-soft": { "$value": "#17301F" },
    "amber": { "$value": "#E0A93E" },    "amber-soft": { "$value": "#392E17" },
    "rose": { "$value": "#E58794" },     "rose-soft": { "$value": "#3A2228" },
    "sky": { "$value": "#6BC1E8" },      "sky-soft": { "$value": "#16303D" },
    "slate": { "$value": "#9C9CA5" },    "slate-soft": { "$value": "#26262B" }
  },
  "chart": {
    "$type": "color",
    "1": { "$value": "#3987E5" },
    "2": { "$value": "#D95926" },
    "3": { "$value": "#199E70" }
  },
  "component": {
    "skeleton": { "sheen": { "$type": "color", "$value": "#FFFFFF0F", "$description": "rgba(255, 255, 255, 0.06)" } }
  }
}
```

- 색은 읽기 쉽게 hex 문자열(투명도는 8자리 hex)로 적었다. 쓰는 변환 도구가 색을 객체 꼴(색 공간 + 성분)로 요구하면 그 형식으로 바꾼다.
- 다크 그림자 값은 3.3 의 표를 같은 꼴로 옮긴다. 색 섞기로 정의한 토큰(1.8 의 강조 표면 등)은 JSON 에 식을 담을 수 없으므로 섞은 결과색을 계산해 넣거나, 변환 단계에서 식으로 풀어 준다.

### 8.2 플랫폼별 변환과 단위

정식 소스 한 벌에서 각 플랫폼의 토큰 파일을 **변환해서** 만든다. 손으로 두 벌을 맞추지 않는다. 변환에는 Style Dictionary 같은 토큰 변환 도구를 쓸 수 있다(특정 도구를 강제하지 않는다 — DTCG 형식을 읽고 원하는 출력으로 쓸 수 있으면 된다).

| 대상 | 출력 형식의 예 | 이름 표기의 예 |
|---|---|---|
| 웹 | CSS 변수(8.3) · SCSS 변수 · 스크립트 상수 | `--color-surface-2` · `$color-surface-2` |
| iOS | 색 · 치수 상수(코드) 또는 에셋 카탈로그 | `colorSurface2` |
| Android | 리소스 XML(색 · 치수) 또는 테마 객체 | `color_surface_2` · `colorSurface2` |
| Flutter | 테마 확장 · 상수 클래스 | `colorSurface2` |
| 디자인 도구 | 변수 · 스타일 | `color/surface-2` |

- 플랫폼이 달라져도 **묶음 · 역할 · 값은 같고 이름 표기만 그 플랫폼 관례**를 따른다.
- 라이트 · 다크는 플랫폼마다 그 방식의 테마 전환에 싣는다(웹은 루트 속성, 네이티브는 테마 객체 · 리소스 한정자).
- 변환 결과물은 손으로 고치지 않는다. 고칠 일이 생기면 정식 소스를 고치고 다시 변환한다.

단위 변환 기준

| 정식 소스 | 웹 | Android | iOS | Flutter |
|---|---|---|---|---|
| 치수 1px | 1px(rem 으로 쓸 때 px ÷ 16 — 16px = 1rem · 14px = 0.875rem) | 1dp | 1pt | 논리 픽셀 1.0 |
| 글자 크기 1px | 1px(또는 px ÷ 16 rem) | 1sp | 1pt | 1.0 |
| 시간 140ms | 0.14s | 140ms | 0.14초 | 140ms |
| 굵기 500 · 600 · 700 | 같은 숫자 | medium · semibold · bold | medium · semibold · bold | w500 · w600 · w700 |
| 색 `#RRGGBB` · `#RRGGBBAA` | 그대로 | `#AARRGGBB`(투명도가 앞) | 0~1 성분 | `0xAARRGGBB` |
| 이징 `[0.16, 1, 0.3, 1]` | 3차 베지어 | 같은 네 제어값의 경로 보간 | 같은 네 제어값의 타이밍 곡선 | 같은 네 제어값의 3차 곡선 |
| 층(z) | 쌓임 순서 값 | 화면 계층 순서(오버레이 · 대화상자 · 스낵바 순) | 같음 | 같음 |

- 헤어라인(1px 보더)은 네이티브에서도 1dp · 1pt 로 둔다(기기 픽셀 1칸으로 줄이지 않는다 — 대비 계산이 달라진다).
- 그림자는 플랫폼마다 표현이 다르다. 네이티브에서 두 겹 그림자가 안 되면 넓은 쪽 한 겹으로 옮기고, 층위는 표면색 단계 · 보더로 보완한다.
- 웹에서 rem 을 쓰더라도 글자 크기 스케일의 숫자는 그대로 유지한다(루트 16px 기준).

### 8.3 웹에서 쓸 때의 출력 예 — CSS 변수

8.1 의 정식 소스를 웹용으로 변환하면 이런 모양이 된다. **여러 출력 형식 중 하나일 뿐이다** — 다른 플랫폼은 8.2 의 방법으로 자기 형식을 뽑는다. 값은 운영 중인 포털의 실제 값이고, `/* 권장(신규) */` 가 붙은 줄만 새로 보탠 값이다. 업무 전용 토큰(업무 상태 · 역할 칩 · 통계 장식 등)은 뺐다 — 필요하면 1.9 의 패턴으로 다시 만든다.

```css
:root {
  /* ── 표면 · 텍스트 · 보더 ── */
  --color-bg: #F5F6F8;
  --color-surface: #FFFFFF;
  --color-surface-2: #F1F2F5;
  --color-border: #ECEDF1;
  --color-border-strong: #DEDFE6;
  --color-text: #18181B;
  --color-text-2: #46464D;
  --color-muted: #5F5F68;

  /* ── 액센트(모노크롬) · 액션(primary 버튼 전용) ── */
  --color-accent: #111114;
  --color-accent-hover: #000000;
  --color-accent-soft: #EAEBEE;
  --color-on-accent: #FFFFFF;
  --color-action: #32323B;
  --color-action-hover: #212128;
  --color-on-action: #FFFFFF;

  /* ── 인터랙션 상태 — 얹힌 표면 기준 선택 1.5:1 · hover 1.25:1 ── */
  --color-nav-active: #D0D1D7;
  --color-nav-active-bar: #111114;
  --color-nav-active-text: #111114;
  --color-row-hover: #E2E3E9;
  --color-focus-ring: rgba(17, 17, 20, 0.16);

  /* ── 브랜드 — 로고 · 브랜드 모먼트 전용(버튼 · 상태 금지) ── */
  --color-brand: #E6002D;
  --color-brand-soft: #FCE8EC;
  --color-on-brand: #FFFFFF;

  /* ── 강조 표면(무채 표면 위에 온도만) · 펼친 카드 테두리 ── */
  --color-focus-surface: color-mix(in srgb, var(--color-brand) 3%, var(--color-surface));
  --color-focus-border: color-mix(in srgb, var(--color-brand) 10%, var(--color-border-strong));
  --color-card-open-border: #B0B2BC;

  /* ── 로딩 — 상단 진행바 전용 ── */
  --color-loading-1: #E6002D;
  --color-loading-2: #FF6B6B;
  --color-loading-3: #FFA25C;
  --grad-loading: linear-gradient(90deg, var(--color-loading-1) 0%, var(--color-loading-2) 48%, var(--color-loading-3) 100%);

  /* ── 상태(시맨틱) ── */
  --color-danger: #D42A3D;
  --color-danger-soft: #FCE4E7;
  --color-danger-soft-hover: color-mix(in oklab, var(--color-danger-soft) 80%, var(--color-danger));
  --color-on-danger: #FFFFFF;
  --color-warning: #B45309;
  --color-warning-soft: #FBEFD5;
  --color-success: #15803D;
  --color-success-soft: #DCFAE6;
  --color-info: #2563EB;
  --color-info-soft: #DCE8FF;
  --color-neutral: #52525B;
  --color-neutral-soft: #ECECF1;

  /* ── 아이콘 팔레트 — 장식 전용(상태 금지) ── */
  --icon-teal: #0E7466;      --icon-teal-soft: #E0F0ED;
  --icon-blue: #2563EB;      --icon-blue-soft: #E3ECFB;
  --icon-violet: #7C3AED;    --icon-violet-soft: #EFE9FB;
  --icon-green: #1D7A3E;     --icon-green-soft: #E3F2E8;
  --icon-amber: #B45309;     --icon-amber-soft: #F8EEDA;
  --icon-rose: #C2414F;      --icon-rose-soft: #FAE7E9;
  --icon-sky: #0369A1;       --icon-sky-soft: #E1F0F8;
  --icon-slate: #5A5A63;     --icon-slate-soft: #EDEDF0;
  --icon-glyph-mix: 85%;
  --icon-glyph-base: #FFFFFF;

  /* ── 차트 범주색 — 고정 순서 · 글자색 금지 ── */
  --chart-1: #2A78D6;
  --chart-2: #EB6834;
  --chart-3: #1BAF7A;
  --chart-ink: #121215;

  /* ── 검색어 강조 ── */
  --color-search-hit: #F9DD6E;
  --color-search-hit-text: #18181B;

  /* ── 아바타 ── */
  --grad-avatar: linear-gradient(135deg, #2C2C33, #111114);
  --grad-avatar-admin: linear-gradient(135deg, #E8577A 0%, #B8274E 100%);
  --grad-avatar-g2: linear-gradient(135deg, #8E7CEB 0%, #5B49C7 100%);
  --grad-avatar-bm: linear-gradient(135deg, #D9774C 0%, #9E4426 100%);
  --grad-avatar-g3: linear-gradient(135deg, #3A9C84 0%, #17705F 100%);
  --avatar-ink: #FFFFFF;

  /* ── 스켈레톤 ── */
  --skeleton-base: var(--color-surface-2);
  --skeleton-sheen: rgba(255, 255, 255, 0.72);

  /* ── 딤 ── */
  --color-overlay: rgba(0, 0, 0, 0.45);   /* 권장(신규) — 운영 중인 포털은 같은 값을 리터럴로 쓴다 */

  /* ── 그림자 ── */
  --shadow-card: 0 1px 2px rgba(24, 24, 27, 0.04), 0 4px 12px rgba(24, 24, 27, 0.05);
  --shadow-pop: 0 4px 12px rgba(24, 24, 27, 0.07), 0 18px 42px rgba(24, 24, 27, 0.12);
  --shadow-btn: 0 2px 6px rgba(24, 24, 27, 0.10), 0 8px 20px rgba(24, 24, 27, 0.10);

  /* ── 라운드 ── */
  --radius-control: 9px;
  --radius-card: 14px;
  --radius-pill: 999px;
  --radius-tile: 7px;
  --radius-rail: 5px;
  --radius-mark: 3px;

  /* ── 간격(4px 스케일) ── */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  /* ── 타이포 ── */
  --font-sans: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo",
    Pretendard, "Malgun Gothic", "맑은 고딕", sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, monospace;   /* 권장(신규) */
  --tracking: -0.2px;
  --text-2xs: 11px;
  --text-xs: 12px;
  --text-sm: 13px;
  --text-base: 14px;
  --text-md: 16px;
  --text-lg: 18px;
  --text-xl: 20px;
  --text-2xl: 24px;
  --weight-medium: 500;      /* 권장(신규) — 본문 기본 */
  --weight-semibold: 600;    /* 권장(신규) */
  --weight-bold: 700;        /* 권장(신규) */
  --leading-none: 1;         /* 권장(신규) */
  --leading-tight: 1.2;      /* 권장(신규) */
  --leading-normal: 1.5;     /* 권장(신규) */
  --leading-relaxed: 1.55;   /* 권장(신규) */

  /* ── 레이아웃 ── */
  --topbar-h: 60px;
  --pagebar-h: 48px;
  --sidebar-w: 248px;
  --sidebar-w-collapsed: 64px;
  --asst-w: 420px;
  --drawer-w-lg: 960px;
  --content-max: 2200px;
  --control-h-touch: 44px;
  --table-min: 640px;

  /* ── 모션 ── */
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --dur-fast: 0.14s;
  --dur-base: 0.2s;
  --dur-slow: 0.35s;
  --dur-stagger: 0.03s;

  /* ── 층 — 사이에 끼워 넣지 않는다 ── */
  --z-sticky: 10;
  --z-topbar: 20;
  --z-guide: 25;
  --z-dropdown: 30;
  --z-drawer-overlay: 40;
  --z-drawer: 50;
  --z-modal-overlay: 100;
  --z-modal: 110;
  --z-portal: 130;
  --z-portal-nested: 140;
  --z-toast: 200;
}

[data-theme='dark'] {
  --color-bg: #131316;
  --color-surface: #1A1A1E;
  --color-surface-2: #232327;
  --color-border: #2E2E34;
  --color-border-strong: #3A3A43;
  --color-text: #ECECEF;
  --color-text-2: #B9B9C1;
  --color-muted: #8B8B94;

  --color-accent: #F4F4F5;
  --color-accent-hover: #FFFFFF;
  --color-accent-soft: #26262C;
  --color-on-accent: #121215;
  /* 액션은 흰색으로 뒤집지 않는다(의도된 예외) */
  --color-action: #4E4E5A;
  --color-action-hover: #5D5D6A;
  --color-on-action: #FFFFFF;

  --color-nav-active: #45454B;
  --color-nav-active-bar: #F4F4F5;
  --color-nav-active-text: #F4F4F5;
  --color-row-hover: #38383E;
  --color-focus-ring: rgba(244, 244, 245, 0.24);

  --color-brand: #FF4D67;
  --color-brand-soft: #331B21;
  --color-on-brand: #FFFFFF;

  /* 다크는 색을 더 넣지 않고 표면을 들어올린다 · oklab 로 섞는다 */
  --color-focus-surface: color-mix(in oklab, var(--color-brand) 4%, var(--color-surface-2));
  --color-focus-border: color-mix(in oklab, var(--color-brand) 20%, var(--color-border-strong));
  --color-card-open-border: #55555F;

  --color-loading-1: #FF4D67;
  --color-loading-2: #FF8A80;
  --color-loading-3: #FFC97A;

  --color-danger: #FB7185;
  --color-danger-soft: #3A1D23;
  --color-danger-soft-hover: color-mix(in oklab, var(--color-danger-soft) 85%, var(--color-danger));
  --color-on-danger: #121215;
  --color-warning: #FBBF24;
  --color-warning-soft: #382C12;
  --color-success: #4ADE80;
  --color-success-soft: #123320;
  --color-info: #7CA6F5;
  --color-info-soft: #1C2B4E;
  --color-neutral: #A1A1AA;
  --color-neutral-soft: #26262B;

  --icon-teal: #3CBBA8;      --icon-teal-soft: #143430;
  --icon-blue: #7CA6F5;      --icon-blue-soft: #1B2740;
  --icon-violet: #B79AF2;    --icon-violet-soft: #2A2140;
  --icon-green: #55C07C;     --icon-green-soft: #17301F;
  --icon-amber: #E0A93E;     --icon-amber-soft: #392E17;
  --icon-rose: #E58794;      --icon-rose-soft: #3A2228;
  --icon-sky: #6BC1E8;       --icon-sky-soft: #16303D;
  --icon-slate: #9C9CA5;     --icon-slate-soft: #26262B;
  --icon-glyph-mix: 100%;

  --chart-1: #3987E5;
  --chart-2: #D95926;
  --chart-3: #199E70;
  --chart-ink: #121215;

  --color-search-hit: #6B5514;
  --color-search-hit-text: #FFF7D6;

  --grad-avatar: linear-gradient(135deg, #FFFFFF, #CFCFD6);

  --skeleton-base: var(--color-surface-2);
  --skeleton-sheen: rgba(255, 255, 255, 0.06);

  --color-overlay: rgba(0, 0, 0, 0.45);   /* 권장(신규) */

  --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.3), 0 4px 14px rgba(0, 0, 0, 0.35);
  --shadow-pop: 0 8px 24px rgba(0, 0, 0, 0.4), 0 20px 48px rgba(0, 0, 0, 0.55);
  --shadow-btn: 0 2px 8px rgba(0, 0, 0, 0.45), 0 10px 24px rgba(0, 0, 0, 0.5);
}
```

함께 넣는 전역 기본 규칙(실제 구현에서 옮김)

```css
@layer base {
  * { box-sizing: border-box; margin: 0; }
  *, ::before, ::after { border-width: 0; }
  ul, ol { padding: 0; list-style: none; }
  button, input, select, textarea { font: inherit; letter-spacing: inherit; }
  button:not(:disabled), [role='button']:not([aria-disabled='true']), summary, select:not(:disabled) { cursor: pointer; }
  button:disabled, [aria-disabled='true'], select:disabled { cursor: not-allowed; }
  button { background-color: transparent; }
}

body {
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: var(--text-base);
  font-weight: 500;
  letter-spacing: var(--tracking);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  -webkit-text-size-adjust: 100%;
  text-size-adjust: 100%;
  word-break: keep-all;
  overflow-wrap: break-word;
}
a { color: var(--color-accent); }
:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
svg { flex: none; }

.visually-hidden {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

@media (pointer: coarse) {
  button, [role='button'], select { min-height: var(--control-h-touch); }   /* 권장(신규) — 운영 중인 포털은 컴포넌트별로 건다 */
}
```

원시 계층을 웹 변수로 풀었을 때 — 권장(신규)

```css
/* 값은 위 의미 토큰의 실제 값 그대로. 이름만 새로 붙였다 */
:root {
  --gray-0: #FFFFFF;
  --gray-50: #F5F6F8;
  --gray-100: #F1F2F5;
  --gray-150: #ECEDF1;
  --gray-200: #DEDFE6;
  --gray-300: #D0D1D7;
  --gray-600: #5F5F68;
  --gray-700: #46464D;
  --gray-800: #32323B;
  --gray-900: #18181B;
  --gray-950: #111114;
  --red-500: #E6002D;

  /* 의미 토큰은 원시 토큰만 참조한다 */
  --color-bg: var(--gray-50);
  --color-surface: var(--gray-0);
  --color-text: var(--gray-900);
  --color-brand: var(--red-500);
}
```

### 8.4 새 토큰 추가 절차

1. **먼저 있는 토큰으로 풀 수 있는지 본다.** 값이 비슷하다는 이유가 아니라 **용도가 같은지**로 판단한다(같은 용도 = 같은 토큰, 다른 용도 = 값이 같아도 다른 토큰).
2. **공용 토큰의 값을 바꾸지 않는다.** `--color-surface-2` · `--color-row-hover` 같은 토큰은 수십 곳이 쓴다. 한 화면을 위해 값을 올리면 무관한 화면이 전부 따라 움직인다. 그 용도의 토큰을 새로 만든다.
3. **이름을 0.4 규칙대로 짓는다.** 역할 이름 · 소문자 · 하이픈. soft 짝이 있으면 함께 만든다.
4. **라이트 · 다크 값을 동시에 넣는다.** 한쪽만 넣으면 다른 테마에서 라이트 값이 그대로 새어 나온다.
5. **대비를 계산한다.** 글자 · 배경이면 4.5:1(soft 위는 굵기 조건), 상태 배경이면 1.5 / 1.25:1(얹힌 표면 기준 · 다크 1.25~1.45 구간 회피), 그래픽이면 3:1. WCAG 상대 휘도 공식을 그대로 쓴다.
6. **토큰 옆 주석에 세 가지를 적는다**: 어디에만 쓰는가 · 왜 기존 토큰으로 안 되는가 · 대비 수치.
7. **규격서(이 문서의 해당 표)에 한 줄을 더한다.**
8. **정식 소스(8.1)에 넣고 플랫폼 파일을 다시 변환한다.** 그리고 빌드 결과물에 실제로 들어갔는지 확인한다. 선언만 보고 넘어가면 이름 충돌로 덮인 경우를 놓친다.
9. **쓰이지 않게 된 토큰은 지운다.** 짝 토큰 중 한쪽만 살아 있으면 "둘 다 써야 하나" 하고 헷갈린다.

토큰을 만들지 않는 경우

| 경우 | 대신 |
|---|---|
| 4px 미만 간격 | 리터럴(헤어라인 · 미세 정렬) |
| 한 컴포넌트 안에서만 쓰는 고유 치수(버튼 좌우 18px 등) | 컴포넌트 안 리터럴. 두 번째 컴포넌트가 같은 값을 쓰게 되면 그때 올린다 |
| 화면 폭 분기 조건 | 고정 수치 — 3.5 의 값에서만 고른다 |
| 한 번 쓰는 그림 · 일러스트 색 | 그 컴포넌트 범위의 지역 변수 |

대비 계산식(참고)

```
상대 휘도 L = 0.2126 R + 0.7152 G + 0.0722 B
  각 채널 c(0~1): c <= 0.04045 이면 c / 12.92, 아니면 ((c + 0.055) / 1.055) ^ 2.4
대비 = (밝은 쪽 L + 0.05) / (어두운 쪽 L + 0.05)
```

- 반투명 색 · 섞은 색은 얹힌 표면과 합성한 결과색으로 계산한다.
