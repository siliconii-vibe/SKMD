// Aside(Playwright 형식) 탭 객체의 타입. 실제 객체는 샌드박스 안에서만 존재한다.
export type Locator = {
  click(): Promise<void>;
  fill(value: string): Promise<void>;
  setInputFiles(files: { name: string; mimeType: string; buffer: Buffer }[]): Promise<void>;
};

export type Tab = {
  goto(url: string, options?: { waitUntil?: "domcontentloaded" | "load" | "networkidle" }): Promise<unknown>;
  url(): string;
  title(): Promise<string>;
  evaluate<R>(fn: () => R | Promise<R>): Promise<R>;
  evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  locator(selector: string): Locator;
  keyboard: { press(key: string): Promise<void> };
  screenshot(options: { path: string }): Promise<unknown>;
};

/** 페이지 작업: 탭 하나와 인자(A), 도우미(H)를 받아 결과를 돌려준다. 자기 완결형이어야 한다. */
export type PageError = { error: string; detail?: string };
export type PageJob<A, R, H = object> = (t: Tab, A: A, H: H) => Promise<R | PageError>;
