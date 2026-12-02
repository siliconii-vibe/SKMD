// 액션 카탈로그(YAML) 스키마. 카탈로그 한 항목 = 화면의 버튼/기능 하나가 쏘는 요청의 모양.
// Aside 는 서버 관리자 로그인으로 화면을 탐색해 이 카탈로그를 만드는 데만 쓴다(발견용). 실행은 우리 서버가 요청한 사용자의 저장 세션으로 직접 HTTP 로 한다.
import { z } from "zod";

/** 값 자리표시자: "{page:int}" 필수, "{class1?:string}" 선택(없으면 그 항목을 보내지 않는다). 그 밖의 값은 그대로 보낸다. */
const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** 응답 모양(느슨한 구조 검증): 잎은 "any"|"string"|"number"|"boolean", 배열은 [모양], 객체는 { 키: 모양 } */
export type RespShape = "any" | "string" | "number" | "boolean" | RespShape[] | { [k: string]: RespShape };
const shape: z.ZodType<RespShape> = z.lazy(() => z.union([z.enum(["any", "string", "number", "boolean"]), z.array(shape).length(1), z.record(z.string(), shape)]));

const actionSchema = z.object({
  id: z.string().regex(/^(cms|sk)\.[a-z0-9.\-]+$/),
  title: z.string().min(1),
  site: z.enum(["cms", "sk"]),
  screen: z.string(),
  /** read = 읽기, write = 저장·등록·삭제 등 쓰기(실행 전에 사람의 확인이 필요) */
  effect: z.enum(["read", "write"]),
  /** 실제 로그인으로 요청·응답을 확인했는가 */
  verified: z.boolean(),
  /** http = 서버가 저장 세션으로 직접 요청, headless-page = 화면 JS 가 꼭 필요해 헤드리스 Chrome(저장 세션)에서 실행 */
  exec: z.enum(["http", "headless-page"]).default("http"),
  request: z.object({
    method: z.enum(["GET", "POST", "PUT", "DELETE"]),
    path: z.string().startsWith("/"),
    query: z.record(z.string(), scalar).optional(),
    /** POST 본문 필드 (form-urlencoded 또는 json) */
    body: z.record(z.string(), scalar).optional(),
    bodyFormat: z.enum(["form", "json", "multipart"]).optional(),
  }),
  auth: z.object({
    /** session = 사용자의 저장된 쿠키 */
    cookies: z.enum(["session", "none"]).default("session"),
    headers: z.record(z.string(), z.string()).optional(),
    /** 토큰이 필요하면 어디서 얻는지(예: localStorage 키, 첫 요청 응답 등) */
    token: z.string().optional(),
  }).default({ cookies: "session" }),
  response: z.object({
    format: z.enum(["json", "html", "text"]).default("json"),
    schema: shape.optional(),
    /** 우리가 쓰는 필드 */
    uses: z.array(z.string()).optional(),
  }).default({ format: "json" }),
  notes: z.string().optional(),
});
export type Action = z.infer<typeof actionSchema>;
export const catalogSchema = z.array(actionSchema);
