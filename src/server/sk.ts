import "server-only";
// 스타일코리안 어드민 (읽기·입력·등록). 카탈로그(actions/sk/*.yaml)의 검증된 액션이 생기기 전까지는 실행하지 않는다.
// 이유: 저장된 쿠키만으로는 어드민 인증 API(/api/v2/admin/auth/me)가 401 이라, 브라우저 저장소 토큰까지 담은 사용자 세션으로
// 서버 관리자가 실제 요청(검색·읽기·등록·이미지 업로드)을 발견·기록해야 한다(scripts/discover-sk.ts). 관리자 세션으로 대신 실행하지 않는다.
import type { Fail } from "./aside";
import type { Ctx } from "./guard";
import type { BundleDraft, SetJobRow, SkItem } from "@/shared/types";

const missing = (): Fail => ({ error: "SK_CATALOG_MISSING" });

export async function find(_ctx: Ctx, _code: string): Promise<{ rows: { id: string | null; avail: number | null }[] } | Fail> { return missing(); }
export async function read(_ctx: Ctx, _code: string): Promise<SkItem | Fail> { return missing(); }
export type CreateResult = { dry: true; descImgs: number; form: import("@/shared/types").BundleForm } | { clicked: true; form: import("@/shared/types").BundleForm };
export async function create(_ctx: Ctx, _d: BundleDraft, _thumb: Buffer, _submit: boolean): Promise<CreateResult | Fail> { return missing(); }
export async function listManual(_ctx: Ctx, _onSale: string, _progress: ((done: number, total: number) => void) | null, _q: string | null, _field: string | null): Promise<{ rows: SetJobRow[]; total: number | null } | Fail> { return missing(); }
export async function brands(_ctx: Ctx): Promise<{ rows: string[] } | Fail> { return missing(); }
export async function fillPrice(_ctx: Ctx, _code: string, _price: string | null): Promise<{ id: string; before: string; after: string; saved: false } | Fail> { return missing(); }
