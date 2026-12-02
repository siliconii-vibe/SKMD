"use client";
import * as React from "react";
import { ToastProvider } from "@/components/ui/toast";
import { SessionProvider } from "@/components/session-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <SessionProvider>{children}</SessionProvider>
    </ToastProvider>
  );
}
