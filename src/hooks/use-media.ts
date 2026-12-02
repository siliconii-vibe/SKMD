"use client";
import * as React from "react";

/** 뷰포트 조건 전용 요소는 CSS 로 숨기지 않고 조건부 렌더링한다. 서버·첫 렌더는 false. */
export function useMedia(query: string): boolean {
  const [m, setM] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}
