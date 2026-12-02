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
  asideApp: process.env.ASIDE_APP ?? "Aside",
  idleMs: int(process.env.SESSION_IDLE_HOURS, 8) * 3600_000,
  healthMs: int(process.env.ASIDE_HEALTH_INTERVAL_MS, 60_000),
  logDir: path.join(process.cwd(), "logs"),
  dataDir: path.join(process.cwd(), ".data"),
} as const;

export const SK_BASE = env.sk + "/admin/products";
