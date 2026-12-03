// CMS 재고·판매 리포트 API 의 상품코드 조건은 앞부분 일치 검색이다 → 같은 앞부분(첫 '-'까지)을 가진 구성품은 공통 앞부분으로 한 번에 조회하고
// 돌아온 행에서 코드가 정확히 같은 것만 쓴다. 요청 수가 구성품 수 → 앞부분 묶음 수로 준다.

export type PrefixGroup = { prefix: string; codes: string[] };

/**
 * 코드들을 '첫 하이픈까지' 기준으로 묶고 묶음별 공통 앞부분을 구한다 (하이픈이 없으면 코드 하나가 한 묶음).
 * Aside 샌드박스로 문자열째 옮겨 쓰므로 바깥 함수·변수를 참조하지 않는다.
 */
export function prefixGroups(codes: string[]): PrefixGroup[] {
  const lcp = (a: string, b: string): string => {
    let i = 0;
    while (i < a.length && i < b.length && a[i]?.toLowerCase() === b[i]?.toLowerCase()) i++;
    return a.slice(0, i);
  };
  const m = new Map<string, string[]>();
  for (const c of codes) {
    const i = c.indexOf("-");
    const key = (i > 0 ? c.slice(0, i + 1) : c).toLowerCase();
    const g = m.get(key);
    if (g) { if (!g.includes(c)) g.push(c); } else m.set(key, [c]);
  }
  return [...m.values()].map((cs) => ({ prefix: cs.reduce((p, c) => lcp(p, c)), codes: cs }));
}
