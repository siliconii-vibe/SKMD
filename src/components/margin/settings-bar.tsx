"use client";
import * as React from "react";
import { Checkbox, Input } from "@/components/ui/inputs";
import * as Popover from "@radix-ui/react-popover";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clampPct } from "@/shared/rules/margin";

/** % 입력: 입력하는 즉시 반영하고, 입력 중에는 친 글자를 그대로 보여 준다 */
function PctInput({ value, onValue, label, disabled }: { value: number; onValue: (v: number) => void; label: string; disabled?: boolean }) {
  const [text, setText] = React.useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex w-20">
        <Input sm type="number" min={0} max={100} step={0.1} className="tabular-nums" aria-label={label} disabled={disabled}
          value={text ?? String(value)}
          onChange={(e) => { setText(e.target.value); const v = e.target.value === "" ? 0 : Number(e.target.value); if (Number.isFinite(v)) onValue(clampPct(v)); }}
          onBlur={() => setText(null)} />
      </span>
      <span className="text-sm text-text-2">%</span>
    </span>
  );
}

type Props = {
  site: number; onSite: (v: number) => void; useBrand: boolean; onUseBrand: (v: boolean) => void;
  brandAll: number; onBrandAll: (v: number) => void; showIdeal: boolean; onShowIdeal: (v: boolean) => void;
  /** 마진 낮음 기준(%) */
  low: number; onLow: (v: number) => void;
};

/** 계산 설정 팝오버: 사이트할인 · 브랜드할인 · 적정재고 열 · 마진 낮음 기준. 평소엔 한 줄 요약만 보인다 */
export function SettingsBar(p: Props) {
  const sum = `사이트 ${p.site}%` + (p.useBrand ? ` · 브랜드 ${p.brandAll}%` : "");
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button size="sm" variant="secondary" title="사이트할인·브랜드할인 등 계산 설정"><SlidersHorizontal size={13} aria-hidden />계산 설정<span className="font-medium text-muted tabular-nums">{sum}</span></Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="pop-in z-(--z-portal) w-[min(380px,100vw-32px)] space-y-4 rounded-card border border-border bg-surface p-4 shadow-pop">
          <div className="flex items-center justify-between gap-3 text-sm font-semibold text-text">
            <span>사이트할인</span>
            <PctInput value={p.site} onValue={p.onSite} label="사이트할인 %" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Checkbox label={<span className="font-semibold">브랜드할인</span>} checked={p.useBrand} onChange={(e) => p.onUseBrand(e.target.checked)} />
              <PctInput value={p.brandAll} onValue={p.onBrandAll} label="브랜드할인 공통 %" disabled={!p.useBrand} />
            </div>
            <p className="text-xs text-warning">로직 확인 필요 · 번들마다 따로 입력하면 그 값이 먼저 적용됩니다.</p>
          </div>
          <div className="flex items-center justify-between gap-3 text-sm font-semibold text-text">
            <span>마진 낮음 기준</span>
            <PctInput value={p.low} onValue={p.onLow} label="마진 낮음 기준 %" />
          </div>
          <Checkbox label={<span className="font-semibold">적정재고 열 보기</span>} checked={p.showIdeal} onChange={(e) => p.onShowIdeal(e.target.checked)} />
          <p className="text-xs text-muted">바꾸면 바로 반영됩니다. 이 브라우저에 저장됩니다.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
