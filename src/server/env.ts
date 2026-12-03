import "server-only";
import path from "node:path";

const int = (v: string | undefined, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : d;
};

/** 서버 설정 (환경 변수 / .env.local). 비밀번호·토큰은 두지 않는다. */
export const env = {
  cms: (process.env.CMS_URL ?? "https://cms.siliconii.com").replace(/\/$/, ""),
  sk: (process.env.SK_URL ?? "https://www.stylekorean.com").replace(/\/$/, ""),
  imageHost: process.env.IMAGE_HOST ?? "d2c3d01lcpw2ui.cloudfront.net",
  maxItems: int(process.env.MAX_ITEMS, 30),
  asideBin: process.env.ASIDE_BIN ?? "aside",
  asideApp: process.env.ASIDE_APP ?? "",
  // 시험 단계: 1 이면 작업 탭을 앞에 띄우고 끝나도 닫지 않는다(작업 과정을 눈으로 확인). 비우면 백그라운드 탭을 쓰고 끝나면 닫는다.
  asideVisible: process.env.ASIDE_VISIBLE === "1",
  asideProfile: process.env.ASIDE_PROFILE ?? "",
  defaultRegistrant: process.env.DEFAULT_REGISTRANT ?? "",
  logDir: path.join(process.cwd(), "logs"),
  dataDir: process.env.BM_DATA_DIR ?? path.join(process.cwd(), ".data"),
} as const;

export const SK_BASE = env.sk + "/admin/products";
