"use client";
import * as React from "react";
import { Checkbox, Input } from "@/components/ui/inputs";
import { Card } from "@/components/ui/misc";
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
};

/** 맨 위 설정 줄: 사이트할인 · 브랜드할인 · 적정재고 열 */
export function SettingsBar(p: Props) {
  return (
    <Card className="flex flex-wrap items-center gap-x-8 gap-y-3 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-text">
        <span>사이트할인</span>
        <PctInput value={p.site} onValue={p.onSite} label="사이트할인 %" />
      </div>
      <div className="flex items-center gap-3">
        <Checkbox label={<span className="font-semibold">브랜드할인</span>} checked={p.useBrand} onChange={(e) => p.onUseBrand(e.target.checked)} />
        <PctInput value={p.brandAll} onValue={p.onBrandAll} label="브랜드할인 공통 %" disabled={!p.useBrand} />
        <span className="text-xs text-warning">(로직 확인 필요)</span>
      </div>
      <Checkbox label={<span className="font-semibold">적정재고</span>} checked={p.showIdeal} onChange={(e) => p.onShowIdeal(e.target.checked)} />
    </Card>
  );
}
