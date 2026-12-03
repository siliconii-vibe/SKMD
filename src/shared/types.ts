// 화면·서버 공용 타입
import type { ErrorCode } from "./errors";


/** 스타일코리안 어드민에서 읽은 구성상품 1개 (sk.read) */
export type SkItem = {
  it_id: string;
  it_stock_qty: string;
  ca_id3: string;
  s2_product_code: string;
  s2_weight: string;
  s2_prod_measure: string;
  brandIdx: string;
  it_name: string;
  hs_code: string;
  hts_code: string;
  specifications: string;
  how_to_use: string;
  key_ingredients: string;
  ingredients: string;
  it_price: string;
  it_cust_price: string;
  desc: string;
  thumb: string;
  avail?: number | null | undefined;
};

/** 스타일코리안 어드민에 없어 건너뛴 구성품 (CMS 값만 있다) */
export type MissingPart = { code: string; qty: number; weight?: string | number | null | undefined; name?: string | undefined };

/** 번들을 만들 구성품 (코드·수량·CMS 중량 + 스타일코리안 값) */
export type BundlePart = { code: string; qty: number; weight?: string | number | null | undefined; sk: SkItem };

export type StockInfo = Record<string, { avail: number; salesRecent: number }>;

export type StockRow = { code: string; qty: number; avail: number; sales: number; reserve: number; net: number; rawSets: number; netSets: number };
export type StockResult = { qty: number; cap: number; by: string; rows: StockRow[]; warn: string[] };

type BundleFields = {
  s2_product_code: string;
  s2_weight: number | "";
  s2_prod_measure: number | "";
  hs_code: string;
  hts_code: string;
  specifications: string;
  how_to_use: string;
  key_ingredients: string;
  ingredients: string;
  it_price: number | "";
  it_cust_price: number | "";
  it_stock_qty: number | "";
  it_name?: string;
};

export type BundleDraft = {
  warn: string[];
  brand: string;
  stock: number | "";
  sellable: number | "";
  category: string;
  desc: string;
  links: string[];
  linkError?: string;
  /** 구성품 일부가 스타일코리안 어드민에 없어 가격 등을 비운 초안 (시험 입력만 가능, 실제 등록 불가) */
  partial?: boolean;
  fields: BundleFields;
};

/** CMS 목록 행 */
export type ProductRow = {
  prod_cd: string; prod_nm: string; prod_gbn: string; mnuf_nm: string; bar_code: string; brand_nm: string;
  line_nm: string; class1_nm: string; class2_nm: string; price: string; use_yn: string; rgst_user: string;
  /** 생성일자 YYYY-MM-DD (CMS 목록 응답에 없어 서버가 등록일 필터로 채운다. 못 찾으면 빈 문자열) */
  rgst_date?: string;
};
export type ProductsResponse = {
  rows: ProductRow[]; total: number; page: number; pages: number; size: number; scanned: number; full: boolean; capped: boolean; canMore: boolean;
};

type DetailSection = { title: string; fields: [string, string][] };
export type DetailResponse = { sections: DetailSection[] };

export type CmpsRow = {
  prod_cd: string; prod_nm: string; qty: string; mnuf_nm: string; brand_nm: string; line_nm: string;
  class1_nm: string; class2_nm: string; weight: string; price: string;
};
export type CmpsResponse = { rows: CmpsRow[] };

type MarginComp = { code: string; name: string; qty: number; ucost: number; skAvail: number | null; opoAvail: number | null; sales14: number };
export type MarginResponse = {
  sku: string; name: string; msrp: number | null; price: number | null; stock: number | null; ideal: number; idealBy: string;
  cost: number; costMissing: string[]; comps: MarginComp[];
};

/** 마진 여러 건 응답: 코드마다 결과 또는 실패 사유 */
export type MarginManyResponse = { rows: Record<string, MarginResponse | { error: string; detail?: string | undefined }> };

export type CostsRow = { cost: number; costMissing: string[]; comps: { code: string; name: string; qty: number; ucost: number }[]; none: boolean };
export type CostsResponse = { rows: Record<string, CostsRow> };

export type SetJobRow = { sku: string; name: string; price: number | null; msrp: number | null; stock: number | null; id: string | null };
export type SetJobState =
  | { state: "none" }
  | { state: "running"; phase: string; done: number; total: number; onSale: string; brand: string | null; skCount?: number; cmsCount?: number; cmsCapped?: boolean }
  | { state: "done"; phase: string; done: number; total: number; onSale: string; brand: string | null; rows: SetJobRow[]; skCount: number; cmsCount: number; cmsCapped: boolean }
  | { state: "error"; phase: string; done: number; total: number; onSale: string; brand: string | null; err: ErrorCode };

export type BundleForm = { sale: string | null; show: string | null; manual: string | null; stock: string; price: string; cust: string; name: string; sku: string; centered: string };
export type BundleResponse = {
  sku: string; brand: string; name: string; weight: number | ""; measure: number | ""; price: number | ""; cust: number | ""; stock: number | "";
  stockBy: string; sellable: number | ""; category: string; warn: string[];
  dry?: boolean; descImgs?: number; form?: BundleForm; clicked?: boolean; id?: string;
  /** 미리보기용: 상품설명 HTML 과 구성품(코드·수량·CMS 중량) */
  desc?: string; parts?: { code: string; qty: number; weight: string }[];
  /** 스타일코리안 어드민에 없어 건너뛴 구성품 코드 */
  missing?: string[];
};

/** 번들 현황판 1행: 입력한 단일 상품이 구성품으로 들어간 어드민(스타일코리안) 번들상품 */
export type BoardRow = {
  sku: string; name: string; itId: string; shop: string; thumb: string; cat1: string; cat2: string;
  price: number | null; msrp: number | null; pct: number | null; avail: number | null; total: number | null; hold: number | null;
  sale: boolean; show: boolean; manual: boolean; soldout: boolean;
  /** 그 번들에 이 상품이 몇 개 들어 있는지 / 번들의 구성품 종류 수 (CMS) */
  qty: number; cmps_cnt: number;
};
export type BoardJobState =
  | { state: "none" }
  | { state: "running"; code: string; phase: string; done: number; total: number }
  | { state: "done"; code: string; sub: { name: string; gbn: string; inSk: boolean }; cmsSets: number; rows: BoardRow[]; missing: string[] }
  | { state: "error"; code: string; err: ErrorCode };

export type PromoResponse = { id: string; before: string; after: string; saved: false };
export type BrandsResponse = { rows: { nm: string }[] };

/** 백그라운드 작업(번들 시험 입력·등록) 1건 */
export type JobView = {
  id: string; kind: "bundle"; cd: string; submit: boolean;
  /** 등록 작업이 근거로 삼은 미리보기 작업 id (등록은 성공한 미리보기가 있어야만 시작된다) */
  previewOf?: string | undefined; hasThumb?: boolean | undefined;
  /** 무컨펌 등록: 사용자가 [무컨펌]을 직접 켜고 요청해 미리보기·확인창 없이 시작한 실제 등록 (개발지침 §3 예외) */
  noConfirm?: boolean | undefined;
  state: "running" | "done" | "error"; phase: string; startedAt: number; endedAt: number | null;
  summary: string | null; error: { code: ErrorCode | "INTERRUPTED"; message: string } | null; result: BundleResponse | null;
};
