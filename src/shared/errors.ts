// 오류 코드와 사용자용 문구
const ERROR_CODES = [
  "TIMEOUT", "BROWSER", "ASIDE_FAILED", "ASIDE_ERROR", "QUEUE_FULL", "NOT_FOUND", "CMS_ERROR", "BUSY",
  "CMPS_NONE", "CMPS_QTY", "THUMB", "SK_DUP", "SK_PARTIAL", "SK_FILL", "SK_SOURCE", "SK_UNCONFIRMED", "SK_NONE", "SK_MANY", "SK_TIMEOUT",
  "CMS_LOGIN_REQUIRED", "SK_LOGIN_REQUIRED", "ASIDE_DOWN", "ASIDE_LOGIN_REQUIRED", "ASIDE_APP_NOT_FOUND",
  "REGISTER_BLOCKED", "BAD_REQUEST", "FORBIDDEN",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERR: Record<ErrorCode, string> = {
  TIMEOUT: "CMS 응답이 없습니다.",
  BROWSER: "브라우저 자동화에 실패했습니다. 서버 PC의 Aside가 켜져 있는지 확인해주세요.",
  ASIDE_FAILED: "서버 PC의 Aside 실행에 실패했습니다. Aside가 켜져 있는지 확인해주세요.",
  ASIDE_ERROR: "서버 PC의 Aside 작업 중 오류가 났습니다.",
  QUEUE_FULL: "대기 중인 작업이 너무 많습니다(10건 초과). 잠시 후 다시 시도해주세요.",
  NOT_FOUND: "해당 상품을 찾을 수 없습니다.",
  CMS_ERROR: "CMS에서 오류를 반환했습니다.",
  BUSY: "이미 실행 중입니다.",
  CMPS_NONE: "상품구성이 없는 상품입니다.",
  CMPS_QTY: "구성 수량이 올바르지 않습니다.",
  THUMB: "번들 썸네일을 만들지 못해 등록하지 않았습니다.",
  SK_DUP: "스타일코리안에 이미 있는 SKU라 등록하지 않았습니다.",
  SK_PARTIAL: "구성품이 스타일코리안 어드민에 없어 실제 등록은 하지 않았습니다(시험 입력만 가능).",
  SK_FILL: "입력되지 않은 항목이 있어 등록하지 않았습니다.",
  SK_SOURCE: "구성상품의 필수 값이 비어 등록하지 않았습니다.",
  SK_UNCONFIRMED: "등록을 눌렀지만 완료를 확인하지 못했습니다. 다시 누르기 전에 스타일코리안 어드민 상품 목록을 확인해주세요.",
  SK_NONE: "스타일코리안에서 일치하는 상품코드를 찾지 못했습니다.",
  SK_MANY: "일치하는 상품이 여러 개라 중단했습니다.",
  SK_TIMEOUT: "스타일코리안 화면 응답이 없습니다.",
  CMS_LOGIN_REQUIRED: "CMS 로그인이 필요합니다. 상단바의 CMS 칩을 눌러 서버 PC의 Aside 창에서 로그인해 주세요.",
  SK_LOGIN_REQUIRED: "스타일코리안 어드민 로그인이 필요합니다. 상단바의 스타일코리안 칩을 눌러 서버 PC의 Aside 창에서 로그인해 주세요.",
  ASIDE_DOWN: "서버 PC의 Aside가 꺼져 있거나 브라우저가 연결되지 않았습니다. Aside 앱을 켜 주세요.",
  ASIDE_LOGIN_REQUIRED: "서버 PC의 Aside 계정 로그인이 필요합니다. Aside 앱에서 로그인해 주세요.",
  ASIDE_APP_NOT_FOUND: "서버 PC에서 Aside 앱을 찾지 못했습니다. 서버 PC에서 Aside 앱을 직접 켜거나, .env.local 에 ASIDE_APP(Aside 실행 파일 전체 경로)을 적어 주세요.",
  REGISTER_BLOCKED: "지금은 등록할 수 없습니다.",
  BAD_REQUEST: "요청이 올바르지 않습니다.",
  FORBIDDEN: "허용되지 않은 요청입니다.",
};

export function isErrorCode(v: unknown): v is ErrorCode {
  return typeof v === "string" && (ERROR_CODES as readonly string[]).includes(v);
}

/** 화면에 보여 줄 오류 문장. 문구는 이 함수 한 곳에서만 만든다. */
export function errorMessage(code: string | undefined, detail?: string): string {
  const base = code && isErrorCode(code) ? ERR[code] : "알 수 없는 오류";
  return base + (detail ? ` (${detail})` : "");
}

/** HTTP 상태: 로그인 계열 401, NOT_FOUND 404, QUEUE_FULL 429, 그 밖 502 */
export function httpStatusFor(code: ErrorCode): number {
  switch (code) {
    case "CMS_LOGIN_REQUIRED": case "SK_LOGIN_REQUIRED": return 401;
    case "REGISTER_BLOCKED": return 409;
    case "ASIDE_DOWN": case "ASIDE_LOGIN_REQUIRED": return 503;
    case "NOT_FOUND": return 404;
    case "QUEUE_FULL": return 429;
    case "BAD_REQUEST": return 400;
    case "FORBIDDEN": return 403;
    default: return 502;
  }
}
