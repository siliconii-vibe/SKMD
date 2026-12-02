// 오류 코드와 사용자용 문구 (기존 docs/index.html 의 ERR 표 + 새 로그인 코드)
const ERROR_CODES = [
  "TIMEOUT", "BROWSER", "ASIDE_FAILED", "ASIDE_ERROR", "QUEUE_FULL", "NOT_FOUND", "CMS_ERROR", "BUSY",
  "CMPS_NONE", "CMPS_QTY", "THUMB", "SK_DUP", "SK_FILL", "SK_SOURCE", "SK_UNCONFIRMED", "SK_NONE", "SK_MANY", "SK_TIMEOUT",
  "CMS_LOGIN_REQUIRED", "SK_LOGIN_REQUIRED", "LOGIN_FAILED", "LOGIN_MANUAL", "ASIDE_DOWN", "ASIDE_LOGIN_REQUIRED",
  // 이 이식에서 더한 코드 (사용자 세션 인계·잘못된 요청)
  "HANDOFF_FAILED", "SPACE_DIRTY", "BAD_REQUEST", "FORBIDDEN",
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
  SK_FILL: "입력되지 않은 항목이 있어 등록하지 않았습니다.",
  SK_SOURCE: "구성상품의 필수 값이 비어 등록하지 않았습니다.",
  SK_UNCONFIRMED: "등록을 눌렀지만 완료를 확인하지 못했습니다. 다시 누르기 전에 스타일코리안 어드민 상품 목록을 확인해주세요.",
  SK_NONE: "스타일코리안에서 일치하는 상품코드를 찾지 못했습니다.",
  SK_MANY: "일치하는 상품이 여러 개라 중단했습니다.",
  SK_TIMEOUT: "스타일코리안 화면 응답이 없습니다.",
  CMS_LOGIN_REQUIRED: "CMS 로그인이 필요합니다. 화면의 시작 전 체크리스트에서 본인 계정으로 로그인해 주세요.",
  SK_LOGIN_REQUIRED: "스타일코리안 어드민 로그인이 필요합니다. 화면의 시작 전 체크리스트에서 본인 계정으로 로그인해 주세요.",
  LOGIN_FAILED: "로그인을 확인하지 못했습니다. 다시 시도해 주세요.",
  LOGIN_MANUAL: "브라우저 창에서 직접 로그인해 주세요.",
  ASIDE_DOWN: "서버 PC의 Aside가 꺼져 있습니다. 서버 PC 운영자에게 알려 주세요.",
  ASIDE_LOGIN_REQUIRED: "서버 PC Aside 로그인이 필요합니다. 서버 PC 운영자에게 알려 주세요.",
  HANDOFF_FAILED: "이 사이트의 사용자 로그인 세션을 서버 PC의 Aside로 옮기지 못해 이 작업을 할 수 없습니다. 다시 로그인하거나 서버 PC 운영자에게 알려 주세요.",
  SPACE_DIRTY: "서버 PC의 Aside에 이전 작업의 로그인이 남아 있어 안전을 위해 작업을 멈췄습니다. 서버 PC 운영자에게 알려 주세요.",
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
    case "CMS_LOGIN_REQUIRED": case "SK_LOGIN_REQUIRED": case "LOGIN_MANUAL": case "LOGIN_FAILED": return 401;
    case "ASIDE_DOWN": case "ASIDE_LOGIN_REQUIRED": return 503;
    case "NOT_FOUND": return 404;
    case "QUEUE_FULL": return 429;
    case "BAD_REQUEST": return 400;
    case "FORBIDDEN": return 403;
    case "HANDOFF_FAILED": case "SPACE_DIRTY": return 409;
    default: return 502;
  }
}
