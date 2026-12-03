// Aside 의 REPL 샌드박스 안에서만 존재하는 이름들 (서버 코드에서는 실행되지 않고 타입만 쓴다).
// 페이지 작업 함수(PageJob)는 문자열로 옮겨져 샌드박스에서 실행되므로, 서버 모듈의 import·상수를 참조하면 안 된다.
// 필요한 값은 인자(A)와 도우미(H)로만 받는다.
import type { Tab } from "./aside-types";

declare global {
  const CMS: string;
  const SK: string;
  const BASE: string;
  function sleep(ms: number): Promise<void>;
  function until<A, R>(page: Tab, fn: (arg: A) => R | Promise<R>, arg: A, n?: number, gap?: number): Promise<R | null>;
  function state(page: Tab, ready: () => boolean): Promise<"login" | "ok" | null>;
  function fail(st: "login" | "ok" | null): { error: "SK_LOGIN_REQUIRED" | "SK_TIMEOUT" };
  /** 사이트(origin)별로 열어 두고 다시 쓰는 API 전용 탭. 처음엔 origin+path 로 연다. */
  function apiTab(origin: string, path: string): Promise<Tab>;
  function cmsOpen(page: Tab, url: string): Promise<"CMS_LOGIN_REQUIRED" | "TIMEOUT" | null>;

  // CMS 페이지(브라우저 안)에 있는 전역들 — 페이지 작업 안에서만 쓴다.
  type PageRow = Record<string, unknown>;
  type PageJson = { data?: PageRow[]; err?: number | string; resultCode?: string; resultMessage?: string };
  const jQuery: { active: number; ajax(o: object): Promise<PageJson> };
  function gfnGetFlagName(kind: string, v: unknown): string | undefined;
  function getRequestParam(form: string, mode?: string): Record<string, unknown>;
  const enumApiType: { ims: unknown };
  const apiHelper: { setting(o: object): void; sendGet(): Promise<PageJson> };
}
export {};


