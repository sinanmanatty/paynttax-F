import { useEffect, useState } from "react";
import { X } from "lucide-react";
import toast from "react-hot-toast";
import { getOfflineDb, type OutboxBill } from "../../offline/offlineDb";
import { getTenantId } from "../../offline/offlineBilling";
import { receiptTotals, type ReceiptItem } from "../../offline/offlineReceipt";
import { listConflicts } from "../../offline/offlineSyncRunner";
import { formatMoney } from "../../utils/currency";

const REASONS: Record<string, string> = {
  NUMBER_VOIDED: "This invoice number was voided before the bill reached the server.",
  NUMBER_NOT_LEASED: "This number was not leased to this terminal.",
  NUMBER_TAKEN: "Another invoice already uses this number.",
};

function totalOf(bill: OutboxBill): number {
  const p = (bill.payload ?? {}) as { items?: ReceiptItem[]; discount_amount?: number; adjustment_amount?: number };
  return receiptTotals({ items: p.items ?? [], discountAmount: p.discount_amount, adjustmentAmount: p.adjustment_amount }).total;
}

/** Offline bills the server refused. The cashier/manager reviews them here and copies the details. */
export default function OfflineConflictsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [bills, setBills] = useState<OutboxBill[]>([]);

  useEffect(() => {
    const tenant = getTenantId();
    if (!open || !tenant) return;
    let alive = true;
    listConflicts(getOfflineDb(tenant)).then((rows) => alive && setBills(rows)).catch(() => undefined);
    return () => { alive = false; };
  }, [open]);

  if (!open) return null;

  const copy = async (bill: OutboxBill) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(bill, null, 2));
      toast.success("Bill details copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4" role="dialog" aria-label="Sync conflicts">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h3 className="text-base font-semibold text-gray-800">Offline bills needing review ({bills.length})</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-gray-100"><X size={18} /></button>
        </div>
        <div className="space-y-3 overflow-y-auto p-5">
          {bills.length === 0 && <p className="text-sm text-gray-500">No conflicts.</p>}
          {bills.map((bill) => (
            <div key={bill.clientMutationId} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{bill.invoiceNo}</span>
                <span className="text-gray-600">{formatMoney(totalOf(bill))}</span>
              </div>
              <div className="text-xs text-gray-500">{new Date(bill.createdAt).toLocaleString()}</div>
              <p className="mt-1 text-gray-800">{(bill.errorCode && REASONS[bill.errorCode]) || bill.lastError || "Rejected by the server."}</p>
              {bill.errorCode && <p className="text-xs text-gray-500">Code: {bill.errorCode}</p>}
              <button type="button" onClick={() => copy(bill)} className="mt-2 rounded bg-gray-800 px-2 py-1 text-xs font-medium text-white hover:bg-gray-700">
                Copy details
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
