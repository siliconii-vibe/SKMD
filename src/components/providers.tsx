"use client";
import * as React from "react";
import { ToastProvider } from "@/components/ui/toast";
import { SessionProvider } from "@/components/session-provider";
import { JobsProvider } from "@/components/jobs-provider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <SessionProvider><JobsProvider>{children}</JobsProvider></SessionProvider>
    </ToastProvider>
  );
}
