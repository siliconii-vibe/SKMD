import type { FilterKey, SortKey } from "./margin-stats";

/** 세트코드 한 개의 최대 길이 (예전 칩 입력과 같다) */
const MAX_LEN = 60;
const SEP = /[\s,;]+/;

export type ChipId = "codes" | "filter" | "sort" | "query" | "lookup" | "sale";
type SaleSel = { Y: boolean; N: boolean };

/** 문장에서 읽어 낸 의도 (실제 AI 가 아니라 정해진 낱말·규칙으로만 읽는다) */
export type Intent = {
  codes: string[]; dup: number; tooLong: number;
  filter: FilterKey; sort: SortKey; query: string;
  /** 세트코드 전체조회를 원하는가 */
  lookup: boolean;
  /** 판매중 Y·N 선택 (말하지 않았으면 null → 저장된 옵션을 쓴다) */
  sale: SaleSel | null;
};
export type IntentChip = { id: ChipId; label: string };

/** 세트코드처럼 생긴 토큰: 영문·숫자·`._-` 만, 숫자나 `-` 가 하나는 있어야 한다 (일반 낱말과 구별) */
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const isCodeLike = (t: string): boolean => CODE_RE.test(t) && /[A-Za-z]/.test(t) && /[0-9-]/.test(t);

/** 질문 문장에서 뜻 없는 말(요청 어미·군말)은 검색어로 보지 않는다 */
const STOP_EXACT = new Set([
  "번들", "세트코드", "세트", "코드", "마진", "공급가", "단가", "상품", "전체", "조회", "목록", "판매", "판매중", "판매안함", "보기", "순", "순서", "순으로",
  "낮은", "높은", "적자", "누락", "실패", "재고", "적정재고", "없는", "없음", "있는", "모두", "다", "좀", "만", "중", "인", "것", "거", "그", "이", "저", "해줘", "해주세요", "해", "하기",
  "브랜드", "브랜드의", "이름", "줘", "주세요", "싶어", "싶어요", "알고", "에서", "하고", "및", "랑", "와", "과",
]);
const STOP_VERB = /^(찾|보여|알려|불러|가져|확인|계산|조회|정렬|골라|뽑|보고|봐|보자|해줘|해주)/;
/** 낱말 끝에 붙은 조사를 떼 낸다 (남는 글자가 2자 이상일 때만) */
const PARTICLE = /(에서|으로|까지|부터|이랑|만|은|는|이|가|을|를|의|도|와|과|로|에)$/;
const stripParticle = (w: string): string => { const s = w.replace(PARTICLE, ""); return s.length >= 2 ? s : w; };

const has = (s: string, re: RegExp): boolean => re.test(s);

/** 문장을 읽어 의도를 만든다 */
export function parsePrompt(text: string): Intent {
  const seen = new Set<string>();
  const codes: string[] = [];
  const words: string[] = [];
  let dup = 0, tooLong = 0;
  for (const raw of text.split(SEP)) {
    const t = raw.replace(/^[("'“‘[]+|[)"'”’\]?!.:]+$/g, "");
    if (!t) continue;
    if (isCodeLike(t) && t.length <= MAX_LEN) {
      if (seen.has(t)) dup++; else { seen.add(t); codes.push(t); }
    } else if (/^[A-Za-z0-9._-]{61,}$/.test(t)) tooLong++;
    else words.push(t);
  }
  const s = words.join(" ");

  const filter: FilterKey =
    has(s, /적자|마이너스/) ? "loss"
    : has(s, /(공급가|단가).{0,4}(누락|없|비어|빠)|누락/) ? "missing"
    : has(s, /(적정\s*)?재고\s*(가|는|이)?\s*(0|영|제로)|재고\s*(가\s*)?없/) ? "noIdeal"
    : has(s, /실패|불러오지\s*못|에러|오류/) ? "error" : "all";
  const sort: SortKey =
    has(s, /마진.{0,8}(낮은|적은|오름)|낮은\s*(마진|순)|오름차순/) ? "marginAsc"
    : has(s, /마진.{0,8}(높은|많은|내림)|높은\s*(마진|순)|내림차순/) ? "marginDesc" : "input";
  const hasN = has(s, /판매\s*안\s*함|판매\s*중지|판매\s*중\s*(이\s*)?아닌|비\s*판매/);
  const hasY = has(s.replace(/판매\s*중지|판매\s*중\s*(이\s*)?아닌/g, ""), /판매\s*중/);
  const sale: SaleSel | null = hasN || hasY ? { Y: hasY, N: hasN } : null;
  const lookup = has(s, /전체\s*(조회|목록|보기)|세트\s*코드\s*(전체|조회)/) || (sale !== null && codes.length === 0 && filter === "all");

  // 남은 낱말은 브랜드명·상품명 검색어
  const rest = words
    .map(stripParticle)
    .filter((w) => w.length >= 2 && !STOP_EXACT.has(w) && !STOP_VERB.test(w) && !/^(적자|마이너스|누락|실패|판매)/.test(w) && !/(적정)?재고$|^\d+$/.test(w));
  return { codes, dup, tooLong, filter, sort, query: rest.join(" "), lookup, sale };
}

const FILTER_LABEL: Record<Exclude<FilterKey, "all">, string> = { loss: "적자만", missing: "공급가 누락만", noIdeal: "적정재고 0만", error: "실패만" };
const SORT_LABEL: Record<Exclude<SortKey, "input">, string> = { marginAsc: "마진 낮은 순", marginDesc: "마진 높은 순", sku: "SKU 순" };
const saleLabel = (s: SaleSel): string => "판매중 " + (s.Y && s.N ? "Y·N" : s.Y ? "Y" : "N");

/** 입력창 아래 "이렇게 이해했어요" 칩 목록 */
export function intentChips(i: Intent): IntentChip[] {
  const out: IntentChip[] = [];
  if (i.lookup) out.push({ id: "lookup", label: "세트코드 전체조회" });
  if (i.lookup && i.sale) out.push({ id: "sale", label: saleLabel(i.sale) });
  if (i.codes.length) out.push({ id: "codes", label: `세트코드 ${i.codes.length.toLocaleString()}개` });
  if (i.filter !== "all") out.push({ id: "filter", label: FILTER_LABEL[i.filter] });
  if (i.sort !== "input") out.push({ id: "sort", label: SORT_LABEL[i.sort] });
  if (i.query) out.push({ id: "query", label: `“${i.query}” 검색` });
  return out;
}

/** 지운 칩은 해석에서 뺀다 */
export function without(i: Intent, off: ReadonlySet<ChipId>): Intent {
  return {
    ...i,
    codes: off.has("codes") ? [] : i.codes,
    filter: off.has("filter") ? "all" : i.filter,
    sort: off.has("sort") ? "input" : i.sort,
    query: off.has("query") ? "" : i.query,
    lookup: off.has("lookup") ? false : i.lookup,
    sale: off.has("sale") ? null : i.sale,
  };
}
