"use client";
import * as React from "react";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";
import { jobThumbUrl } from "@/lib/api";
import type { JobView } from "@/shared/types";

// 번들 미리보기: 스타일코리안에 올리기 전에 우리 화면에서 전부 보여 준다. 여기서는 아무것도 등록하지 않는다.
// 아래 [등록]은 확인창을 한 번 더 연다(실제 등록은 그 확인창에서만 시작).
const won = (n: number | "") => (n === "" ? "-" : "₩" + Number(n).toLocaleString("ko-KR"));
const onoff = (v: string | null | undefined) => (v === "true" ? "ON" : "OFF");

export function BundlePreview({ job, open, onOpenChange, onRegister, registerLock }: {
  job: JobView | null; open: boolean; onOpenChange: (o: boolean) => void; onRegister: () => void; registerLock: string | null;
}) {
  const r = job?.result;
  const preview = !!job && !job.submit && job.state === "done" && !!r;
  return (
    <Modal open={open && !!job} onOpenChange={onOpenChange} size="xl" title={job ? `${job.cd} 미리보기` : "미리보기"} subtitle="아직 스타일코리안에 등록되지 않았습니다. [등록]을 누르고 확인창에서 한 번 더 확인해야 등록됩니다."
      footer={<>
        <Button variant="secondary" onClick={() => onOpenChange(false)}>닫기</Button>
        <Button variant="primary" disabled={!preview} lockedReason={preview ? registerLock : "성공한 미리보기가 있어야 등록할 수 있습니다."} onClick={onRegister}>등록</Button>
      </>}>
      {job && r && (
        <div className="space-y-5 p-4 text-sm text-text-2">
          {r.warn.length > 0 && (
            <div className="space-y-1 rounded-control border border-border bg-warning-soft p-3 text-warning" role="status">
              <div className="font-bold">확인할 내용 {r.warn.length}건</div>
              <ul className="list-disc space-y-0.5 pl-5">{r.warn.map((w) => <li key={w}>{w}</li>)}</ul>
            </div>
          )}
          <div className="grid gap-5 md:grid-cols-[240px_1fr]">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted">번들 썸네일 (합성)</div>
              {job.hasThumb
                // eslint-disable-next-line @next/next/no-img-element -- 서버가 만든 webp, 크기 최적화 대상 아님
                ? <img src={jobThumbUrl(job.id)} alt={`${job.cd} 번들 썸네일`} className="aspect-square w-full rounded-control border border-border bg-surface-2 object-contain" />
                : <div className="flex aspect-square w-full items-center justify-center rounded-control border border-border bg-surface-2 text-xs text-muted">썸네일 없음</div>}
            </div>
            <dl className="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1.5">
              <dt className="text-muted">상품명</dt><dd className="font-semibold text-text">{r.name}</dd>
              <dt className="text-muted">SKU</dt><dd className="text-text">{r.sku}</dd>
              <dt className="text-muted">브랜드</dt><dd className="text-text">{r.brand}</dd>
              <dt className="text-muted">카테고리</dt><dd className="text-text">{r.category}</dd>
              <dt className="text-muted">판매가·시중가</dt><dd className="text-text tabular-nums">{won(r.price)} · {won(r.cust)}</dd>
              <dt className="text-muted">총 중량·부피중량</dt><dd className="text-text tabular-nums">{r.weight === "" ? "-" : `${r.weight}g`} · {r.measure === "" ? "-" : r.measure}</dd>
              <dt className="text-muted">재고</dt><dd className="text-text tabular-nums">{String(r.stock)}{r.stockBy ? ` (기준: ${r.stockBy})` : ""}{r.sellable !== "" ? ` · 판매 가능 상한 ${r.sellable}` : ""}</dd>
              {r.form && (<><dt className="text-muted">스위치</dt><dd className="text-text">판매 {onoff(r.form.sale)} · 노출 {onoff(r.form.show)} · 수기재고 {onoff(r.form.manual)}</dd></>)}
              {r.form && (<><dt className="text-muted">입력 확인</dt><dd className="text-text">스타일코리안 폼에 값을 채워 확인했고 저장하지 않고 닫았습니다 (상품설명 정렬: {r.form.centered}, 설명 이미지 {r.descImgs ?? 0}개)</dd></>)}
            </dl>
          </div>
          {r.parts && r.parts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-muted">구성품 (CMS 상품구성)</div>
              <table className="w-full text-left">
                <thead className="text-xs text-muted"><tr><th className="py-1 pr-3 font-semibold">상품코드</th><th className="py-1 pr-3 text-right font-semibold">수량</th><th className="py-1 text-right font-semibold">CMS 중량(g)</th></tr></thead>
                <tbody>{r.parts.map((p) => <tr key={p.code} className="border-t border-border"><td className="py-1 pr-3 text-text">{p.code}</td><td className="py-1 pr-3 text-right tabular-nums">{p.qty}</td><td className="py-1 text-right tabular-nums">{p.weight || "-"}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          {r.desc && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-muted">상품설명 <Badge tone="neutral">합쳐진 HTML</Badge></div>
              <iframe title="상품설명 미리보기" sandbox="" srcDoc={r.desc} className="h-72 w-full rounded-control border border-border bg-surface" />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
