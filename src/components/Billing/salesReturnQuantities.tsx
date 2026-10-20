export interface ReturnQuantitySnapshot {
  original_qty: number;
  returned_qty: number;
  remaining_qty: number;
}

export function SalesReturnQuantityInfo({ original_qty, returned_qty, remaining_qty }: ReturnQuantitySnapshot) {
  return (
    <div className="text-[11px] text-slate-600">
      Original {original_qty} · Returned {returned_qty} · Remaining {remaining_qty}
    </div>
  );
}
