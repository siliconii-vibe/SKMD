/** 세트코드 한 개의 최대 길이 */
const MAX_LEN = 60;
const SEP = /[\s,;]+/;
/** 세트코드처럼 생긴 토큰: 영문·숫자·`._-` 만, 글자와 (숫자 또는 `-`)가 함께 있어야 한다 */
const CODE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const isCodeLike = (t: string): boolean => CODE_RE.test(t) && /[A-Za-z]/.test(t) && /[0-9-]/.test(t);

export type ParsedCodes = { codes: string[]; dup: number; bad: number };

/** 붙여넣은 글에서 세트코드를 뽑는다 (띄어쓰기·줄바꿈·쉼표·세미콜론으로 구분). 중복은 합치고, 코드 모양이 아닌 것은 센다 */
export function parseCodes(text: string): ParsedCodes {
  const seen = new Set<string>();
  const codes: string[] = [];
  let dup = 0, bad = 0;
  for (const raw of text.split(SEP)) {
    const t = raw.replace(/^[("'“‘[]+|[)"'”’\]?!.:]+$/g, "");
    if (!t) continue;
    if (!isCodeLike(t) || t.length > MAX_LEN) bad++;
    else if (seen.has(t)) dup++;
    else { seen.add(t); codes.push(t); }
  }
  return { codes, dup, bad };
}
