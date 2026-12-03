import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/shell/app-shell";
import { Providers } from "@/components/providers";

// Pretendard 직접 호스팅 (public/fonts). Apple SD Gothic Neo 가 앞에 있어 맥에서는 시스템 폰트가 먼저 낙점된다.
const pretendard = localFont({
  src: [
    { path: "../../public/fonts/Pretendard-Medium.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/Pretendard-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "../../public/fonts/Pretendard-Bold.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-pretendard-local",
  fallback: ["Malgun Gothic", "sans-serif"],
});

export const metadata: Metadata = {
  title: { default: "SK MD 업무포털", template: "%s · SK MD 업무포털" },
  description: "CMS 번들상품을 읽어 스타일코리안 어드민에 번들을 만드는 사내 도구",
};

// 첫 화면이 그려지기 전에 저장된 테마를 적용한다 (번쩍임 금지). 저장값이 없으면 OS 밝기를 따른다.
const THEME_SCRIPT = `try{var t=localStorage.getItem('app:theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}var d=document.documentElement;d.setAttribute('data-theme',t);d.style.colorScheme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="light" suppressHydrationWarning className={pretendard.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
