"use client";
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

// 5.1 버튼 — 변형·크기·loading·잠금(이유 말하기). 숨기지 않고 잠근다.
const variants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-[7px] whitespace-nowrap rounded-control border font-semibold leading-none transition-[background-color,border-color,color,transform,box-shadow] duration-(--dur-fast) ease-out active:scale-[0.97] focus-visible:shadow-[0_0_0_3px_var(--color-focus-ring)] aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:shadow-none aria-disabled:active:scale-100 disabled:pointer-events-none disabled:opacity-45",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-action text-on-action hover:bg-action-hover hover:shadow-btn",
        secondary: "border-border bg-surface text-text hover:border-accent hover:text-accent hover:shadow-card active:bg-accent-soft",
        ghost: "border-transparent bg-transparent text-text-2 hover:bg-accent-soft hover:text-text active:text-accent",
        outline: "border-accent bg-transparent text-accent hover:bg-accent-soft",
        danger: "border-danger bg-transparent text-danger hover:bg-danger-soft",
        dangerSoft: "border-danger bg-danger-soft text-danger hover:bg-danger-soft-hover hover:shadow-btn active:bg-danger active:text-on-danger",
      },
      size: {
        md: "h-10 px-[18px] text-base",
        sm: "h-8 px-[13px] text-xs",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof variants> & {
    asChild?: boolean;
    /** 버튼 안 loading: 왼쪽에 회전 아이콘, 버튼은 비활성·aria-busy. 라벨은 바꾸지 않는다. 화면에서 스피너가 허용되는 유일한 자리. */
    loading?: boolean;
    /** 권한·조건이 안 맞으면 숨기지 않고 잠근다. 누르면 동작 대신 이유를 토스트로 말한다. */
    lockedReason?: string | null | undefined;
  };

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild, loading, lockedReason, onClick, children, disabled, title, type, ...rest },
  ref,
) {
  const { toast } = useToast();
  const Comp = asChild ? Slot : "button";
  const locked = !!lockedReason;
  const iconSize = size === "sm" || size === "icon-sm" ? 13 : 15;
  return (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? "button")}
      className={cn(variants({ variant, size }), className)}
      aria-disabled={locked || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      title={locked ? (lockedReason ?? undefined) : title}
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        if (locked) { e.preventDefault(); toast(lockedReason ?? "", "info", { title: "지금은 할 수 없습니다" }); return; }
        onClick?.(e);
      }}
      {...rest}
    >
      {asChild ? children : (
        <>
          {loading && <Loader2 size={iconSize} className="btn-spin" aria-hidden />}
          {children}
        </>
      )}
    </Comp>
  );
});
