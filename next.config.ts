import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // 127.0.0.1 에서만 실행한다. 외부 공개·터널은 이번 범위가 아니다.
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname),
  reactStrictMode: true,
  // 구 주소(/detail?prod_cd=, ?detail=, ?page=) 호환
  async redirects() {
    return [
      { source: "/detail", has: [{ type: "query", key: "prod_cd", value: "(?<cd>.+)" }], destination: "/detail/:cd", permanent: false },
      { source: "/detail", has: [{ type: "query", key: "detail", value: "(?<cd>.+)" }], destination: "/detail/:cd", permanent: false },
      { source: "/", has: [{ type: "query", key: "detail", value: "(?<cd>.+)" }], destination: "/detail/:cd", permanent: false },
      { source: "/", has: [{ type: "query", key: "prod_cd", value: "(?<cd>.+)" }], destination: "/detail/:cd", permanent: false },
      { source: "/", has: [{ type: "query", key: "page", value: "(?<page>oneclick|cms|admin|margin)" }], destination: "/:page", permanent: false },
      { source: "/index.html", destination: "/", permanent: false },
    ];
  },
};

export default nextConfig;
