"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/misc";
import { histogram, lowestMargins, type Bin, type RowFact } from "./margin-facts";
import { pct } from "./margin-parts";

// 차트: 라이브러리 없이 SVG 로 직접 그린다. 색은 토큰만(파랑 = 보통, 위험색 = 적자), 글자는 토큰 글자 크기.
const BAR_MAX = 10;
const ROW_H = 26;
const AXIS_H = 26;

/** 칸 너비를 재서 그 너비 그대로 그린다 (글자가 늘어나지 않게) */
function useWidth() {
  const ref = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setW(Math.round(e.contentRect.width)); });
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

type Tip = { x: number; y: number; title: string; lines: string[]; loss?: boolean };

/** 마우스·키보드 초점이 닿은 표시 위에 뜨는 설명 */
function Tooltip({ tip, w }: { tip: Tip | null; w: number }) {
  if (!tip) return null;
  const left = Math.min(Math.max(tip.x, 90), Math.max(90, w - 90));
  return (
    <div role="status" className="pointer-events-none absolute z-(--z-dropdown) w-max max-w-44 -translate-x-1/2 -translate-y-full rounded-control border border-border bg-surface px-2.5 py-1.5 text-xs shadow-pop" style={{ left, top: Math.max(tip.y - 8, 4) }}>
      <div className="truncate font-mono text-2xs font-semibold text-text">{tip.title}</div>
      {tip.lines.map((l) => <div key={l} className={cn("text-text-2 tabular-nums", tip.loss && "first:font-semibold first:text-danger")}>{l}</div>)}
    </div>
  );
}

function ChartCard({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card", className)}>
      <div>
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** 보여 줄 데이터가 아직 없을 때 */
function Hollow({ text, loading }: { text: string; loading: boolean }) {
  return loading
    ? <div role="status" aria-busy="true" className="flex h-52 flex-col justify-end gap-3"><span className="visually-hidden">차트를 준비하는 중입니다</span>{[72, 54, 86, 40, 64].map((w) => <Skeleton key={w} className="h-4" style={{ width: `${w}%` }} />)}</div>
    : <div className="flex h-52 items-center justify-center rounded-control border border-dashed border-border-strong px-4 text-center text-sm text-muted">{text}</div>;
}

/** 보기 좋은 눈금: 10%p 단위에서 시작해 눈금이 maxTicks 개를 넘지 않게 넓힌다 */
function ticksFor(lo: number, hi: number, maxTicks: number): number[] {
  const span = (hi - lo) * 100;
  const step = [10, 20, 50, 100, 200].find((s) => span / s <= maxTicks) ?? 200;
  const out: number[] = [];
  for (let t = Math.ceil((lo * 100) / step) * step; t <= hi * 100 + 1e-9; t += step) out.push(t / 100);
  return out;
}

/** 번들별 마진율 가로 막대: 0% 기준선, 적자는 왼쪽으로 위험색. 낮은 순으로 최대 10개 */
export function MarginBars({ rows, loading, onOpen }: { rows: RowFact[]; loading: boolean; onOpen: (code: string) => void }) {
  const [ref, w] = useWidth();
  const [tip, setTip] = React.useState<Tip | null>(null);
  const items = React.useMemo(() => lowestMargins(rows, BAR_MAX), [rows]);
  const known = rows.filter((r) => r.margin != null).length;
  const sub = known > BAR_MAX ? `마진이 낮은 순 ${BAR_MAX}개 (계산된 ${known.toLocaleString()}개 중)` : "마진이 낮은 순";
  const body = (() => {
    if (!items.length) return <Hollow loading={loading} text="마진이 계산된 번들이 아직 없어요." />;
    const labelW = 112, valueW = 44, padR = 8;
    const x0 = labelW, x1 = Math.max(x0 + 40, w - valueW - padR);
    const min = Math.min(0, ...items.map((i) => i.margin)), max = Math.max(0.1, ...items.map((i) => i.margin));
    const sx = (v: number) => x0 + ((v - min) / (max - min)) * (x1 - x0);
    const zero = sx(0);
    const h = items.length * ROW_H + AXIS_H;
    const ticks = ticksFor(min, max, Math.max(2, Math.floor((x1 - x0) / 56)));
    return (
      <svg width={w} height={h} role="group" aria-label="번들별 마진율 가로 막대" className="block overflow-visible">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={0} y2={items.length * ROW_H} className="stroke-border" />
            <text x={sx(t)} y={items.length * ROW_H + 16} textAnchor="middle" className="fill-muted text-2xs tabular-nums">{pct(t)}</text>
          </g>
        ))}
        <line x1={zero} x2={zero} y1={0} y2={items.length * ROW_H} className="stroke-border-strong" />
        {items.map((it, i) => {
          const y = i * ROW_H, loss = it.margin < 0, xv = sx(it.margin);
          const bx = Math.min(zero, xv), bw = Math.max(2, Math.abs(xv - zero));
          const show = () => setTip({ x: xv, y: y + 4, title: it.code, lines: [loss ? `마진 ${pct(it.margin)} 적자` : `마진 ${pct(it.margin)}`, it.name], loss });
          return (
            <g key={it.code} tabIndex={0} role="button" aria-label={`${it.code} 마진 ${pct(it.margin)}${loss ? " 적자" : ""}. 누르면 상세`} className="cursor-pointer outline-none [&:focus-visible_rect.hit]:fill-row-hover"
              onPointerEnter={show} onPointerLeave={() => setTip(null)} onFocus={show} onBlur={() => setTip(null)} onClick={() => onOpen(it.code)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(it.code); } }}>
              <rect className="hit fill-transparent hover:fill-row-hover" x={0} y={y} width={w} height={ROW_H} />
              <text x={labelW - 8} y={y + ROW_H / 2 + 4} textAnchor="end" className="fill-text-2 font-mono text-2xs">{it.code.length > 14 ? it.code.slice(0, 13) + "…" : it.code}</text>
              <rect x={bx} y={y + 5} width={bw} height={ROW_H - 10} rx={3} className={loss ? "fill-danger" : "fill-(--chart-1)"} />
              <text x={loss ? bx - 4 : bx + bw + 4} y={y + ROW_H / 2 + 4} textAnchor={loss ? "end" : "start"} className={cn("text-2xs font-semibold tabular-nums", loss ? "fill-danger" : "fill-text")}>{pct(it.margin)}</text>
            </g>
          );
        })}
      </svg>
    );
  })();
  return (
    <ChartCard title="번들별 마진율" sub={sub}>
      <div ref={ref} className="relative min-h-52">{w > 0 && body}<Tooltip tip={tip} w={w} /></div>
    </ChartCard>
  );
}

/** 마진율 분포 히스토그램: 10%p 묶음(보기용), 0% 아래 구간은 위험색 */
export function MarginHistogram({ rows, loading }: { rows: RowFact[]; loading: boolean }) {
  const [ref, w] = useWidth();
  const [tip, setTip] = React.useState<Tip | null>(null);
  const bins = React.useMemo(() => histogram(rows), [rows]);
  const body = (() => {
    if (!bins.length) return <Hollow loading={loading} text="마진이 계산된 번들이 아직 없어요." />;
    const padL = 28, padB = 26, padT = 8, h = 208;
    const maxC = Math.max(...bins.map((b) => b.count));
    const plotW = Math.max(40, w - padL - 4), plotH = h - padB - padT;
    const bw = plotW / bins.length;
    const sy = (c: number) => padT + plotH - (c / maxC) * plotH;
    const yTicks = maxC <= 4 ? Array.from({ length: maxC + 1 }, (_, i) => i) : [0, Math.round(maxC / 2), maxC];
    const every = bw < 30 ? 2 : 1;
    const show = (b: Bin, i: number) => setTip({ x: padL + i * bw + bw / 2, y: sy(b.count), title: `${b.lo <= -100 ? "-100% 이하" : `${b.lo}~${b.hi}%`}`, lines: [`${b.count.toLocaleString()}개`, ...b.codes.slice(0, 3)], loss: b.hi <= 0 });
    return (
      <svg width={w} height={h} role="group" aria-label="마진율 분포 히스토그램" className="block overflow-visible">
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={padL + plotW} y1={sy(t)} y2={sy(t)} className="stroke-border" />
            <text x={padL - 6} y={sy(t) + 3} textAnchor="end" className="fill-muted text-2xs tabular-nums">{t}</text>
          </g>
        ))}
        {bins.map((b, i) => {
          const x = padL + i * bw, loss = b.hi <= 0, top = sy(b.count);
          return (
            <g key={b.lo} tabIndex={0} role="img" aria-label={`마진 ${b.lo <= -100 ? "-100% 이하" : `${b.lo}%에서 ${b.hi}%`} 번들 ${b.count}개${loss ? ", 적자 구간" : ""}`} className="outline-none"
              onPointerEnter={() => show(b, i)} onPointerLeave={() => setTip(null)} onFocus={() => show(b, i)} onBlur={() => setTip(null)}>
              <rect x={x} y={padT} width={bw} height={plotH} className="fill-transparent hover:fill-row-hover" />
              {b.count > 0 && <rect x={x + 2} y={top} width={Math.max(2, bw - 4)} height={padT + plotH - top} rx={3} className={loss ? "fill-danger" : "fill-(--chart-1)"} />}
              {(i % every === 0) && <text x={x} y={h - 8} textAnchor="middle" className="fill-muted text-2xs tabular-nums">{b.lo <= -100 ? "≤-100" : b.lo}</text>}
              {b.count > 0 && bw >= 22 && <text x={x + bw / 2} y={top - 4} textAnchor="middle" className="fill-text text-2xs font-semibold tabular-nums">{b.count}</text>}
            </g>
          );
        })}
        <text x={padL + plotW} y={h - 8} textAnchor="middle" className="fill-muted text-2xs tabular-nums">{(bins[bins.length - 1]?.hi ?? 0)}</text>
      </svg>
    );
  })();
  return (
    <ChartCard title="마진율 분포" sub="10%p 구간별 번들 수 (보기용 묶음) · 가로 숫자는 마진 %">
      <div ref={ref} className="relative min-h-52">{w > 0 && body}<Tooltip tip={tip} w={w} /></div>
    </ChartCard>
  );
}

/** 할인율 대비 마진 산점도: 한 점이 번들 하나, 0% 기준선, 적자는 위험색 */
export function DiscountScatter({ rows, loading, onOpen }: { rows: RowFact[]; loading: boolean; onOpen: (code: string) => void }) {
  const [ref, w] = useWidth();
  const [tip, setTip] = React.useState<Tip | null>(null);
  const pts = React.useMemo(() => rows.flatMap((r) => (r.margin != null && r.disc != null ? [{ code: r.code, name: r.name, m: r.margin, d: r.disc }] : [])), [rows]);
  const body = (() => {
    if (!pts.length) return <Hollow loading={loading} text="할인율과 마진이 모두 계산된 번들이 아직 없어요." />;
    const padL = 40, padB = 26, padT = 8, padR = 10, h = 208;
    const dMin = Math.min(0, ...pts.map((p) => p.d)), dMax = Math.max(0.1, ...pts.map((p) => p.d));
    const mMin = Math.min(0, ...pts.map((p) => p.m)), mMax = Math.max(0.1, ...pts.map((p) => p.m));
    const plotW = Math.max(40, w - padL - padR), plotH = h - padB - padT;
    const sx = (v: number) => padL + ((v - dMin) / (dMax - dMin)) * plotW;
    const sy = (v: number) => padT + plotH - ((v - mMin) / (mMax - mMin)) * plotH;
    const xt = ticksFor(dMin, dMax, Math.max(2, Math.floor(plotW / 56))), yt = ticksFor(mMin, mMax, Math.max(2, Math.floor(plotH / 32)));
    return (
      <svg width={w} height={h} role="group" aria-label="할인율 대비 마진 산점도" className="block overflow-visible">
        {yt.map((t) => (
          <g key={`y${t}`}>
            <line x1={padL} x2={padL + plotW} y1={sy(t)} y2={sy(t)} className={t === 0 ? "stroke-border-strong" : "stroke-border"} />
            <text x={padL - 6} y={sy(t) + 3} textAnchor="end" className="fill-muted text-2xs tabular-nums">{pct(t)}</text>
          </g>
        ))}
        {xt.map((t) => <text key={`x${t}`} x={sx(t)} y={h - 8} textAnchor="middle" className="fill-muted text-2xs tabular-nums">{pct(t)}</text>)}
        {pts.map((p) => {
          const loss = p.m < 0;
          const show = () => setTip({ x: sx(p.d), y: sy(p.m) - 6, title: p.code, lines: [loss ? `마진 ${pct(p.m)} 적자` : `마진 ${pct(p.m)}`, `할인율 ${pct(p.d)}`, p.name], loss });
          return (
            <g key={p.code} tabIndex={0} role="button" aria-label={`${p.code} 할인율 ${pct(p.d)}, 마진 ${pct(p.m)}${loss ? " 적자" : ""}. 누르면 상세`} className="cursor-pointer outline-none [&:focus-visible_circle.ring]:stroke-focus-ring"
              onPointerEnter={show} onPointerLeave={() => setTip(null)} onFocus={show} onBlur={() => setTip(null)} onClick={() => onOpen(p.code)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(p.code); } }}>
              <circle className="ring fill-transparent stroke-transparent stroke-[3px]" cx={sx(p.d)} cy={sy(p.m)} r={8} />
              <circle cx={sx(p.d)} cy={sy(p.m)} r={5} className={cn("stroke-surface stroke-[1.5px]", loss ? "fill-danger" : "fill-(--chart-1)")} />
            </g>
          );
        })}
      </svg>
    );
  })();
  return (
    <ChartCard title="할인율과 마진" sub="가로 할인율 · 세로 마진 (점 하나가 번들 하나)">
      <div ref={ref} className="relative min-h-52">{w > 0 && body}<Tooltip tip={tip} w={w} /></div>
    </ChartCard>
  );
}
