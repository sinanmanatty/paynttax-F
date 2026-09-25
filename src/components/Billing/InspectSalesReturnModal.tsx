import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { X, Loader2, CheckCircle2, AlertTriangle, ShieldAlert, Clock } from "lucide-react";
import {
  getSalesReturnById,
  inspectSalesReturn,
  type SalesReturnInspectionResolution,
  type SalesReturnItemResponse,
} from "../../services/billing/salesReturnService";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface InspectSalesReturnModalProps {
  open: boolean;
  onClose: () => void;
  returnId: number | null;
  /** Called after a successful inspection call, so the report list (and
   * any other stock/unit views) can refresh. */
  onChanged?: () => void;
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  returned: { label: "Pending Inspection", className: "bg-amber-50 text-amber-700 border-amber-200" },
  available: { label: "Available (Sellable)", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  damaged: { label: "Damaged", className: "bg-red-50 text-red-700 border-red-200" },
  warranty: { label: "Sent to Warranty", className: "bg-blue-50 text-blue-700 border-blue-200" },
};

type InspectableSalesReturn = {
  return_no?: string;
  customer_name?: string;
  status: string;
  items?: SalesReturnItemResponse[];
};

const apiErrorDetail = (error: unknown, fallback: string) =>
  (error as { response?: { data?: { detail?: string } } })?.response?.data?.detail || fallback;

function UnitLine({ item }: { item: SalesReturnItemResponse }) {
  const ids = [
    item.unit_serial_number ? `SN: ${item.unit_serial_number}` : null,
    item.unit_imei1 ? `IMEI1: ${item.unit_imei1}` : null,
    item.unit_imei2 ? `IMEI2: ${item.unit_imei2}` : null,
  ].filter(Boolean);
  const unitStatus = item.unit_status || "";
  const meta = STATUS_META[unitStatus] || { label: unitStatus || "—", className: "bg-gray-50 text-gray-600 border-gray-200" };
  return (
    <div className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2">
      <div>
        <div className="text-sm font-medium text-gray-800">{item.product_name}</div>
        <div className="text-xs text-gray-500">{ids.join(" · ") || "—"}</div>
      </div>
      <span className={`text-xs font-medium uppercase tracking-wide rounded-full border px-2 py-1 ${meta.className}`}>
        {meta.label}
      </span>
    </div>
  );
}

/**
 * Phase 3E.2 PART 7 -- inspection UI for a posted Sales Return's
 * RETURNED (not yet resolved) tracked units. Triggered from the
 * "View" action on SalesReturnReportPage.tsx (reusing the existing
 * TableActions.view key, the same pattern BankBookReportPage.tsx/
 * CashBookReportPage.tsx already use -- no shared-component changes).
 *
 * Phase 3E.1's POST /sales-return/{id}/inspect resolves EVERY currently
 * RETURNED unit on the return to the SAME resolution in one call (see
 * services/billing/salesReturnInventoryUnitService.py::
 * resolve_inventory_unit_inspection) -- there is no per-line resolution
 * endpoint, so this UI mirrors that: one set of three actions
 * (Mark Sellable / Mark Damaged / Send to Warranty) applies to every
 * still-pending unit on this return together, not to a single row.
 */
export default function InspectSalesReturnModal({
  open,
  onClose,
  returnId,
  onChanged,
}: InspectSalesReturnModalProps) {
  const [loading, setLoading] = useState(false);
  const [ret, setRet] = useState<InspectableSalesReturn | null>(null);
  const [resolving, setResolving] = useState<SalesReturnInspectionResolution | null>(null);

  const load = () => {
    if (!returnId) return;
    setLoading(true);
    getSalesReturnById(returnId)
      .then((res) => setRet((res?.data?.data as InspectableSalesReturn | undefined) ?? null))
      .catch(() => toast.error("Failed to load sales return"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (open && returnId) load();
    if (!open) {
      setRet(null);
      setResolving(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, returnId]);

  if (!open) return null;

  const items: SalesReturnItemResponse[] = ret?.items || [];
  const trackedItems = items.filter((i) => i.inventory_unit_id);
  const pendingItems = trackedItems.filter((i) => i.unit_status === "returned");
  const resolvedItems = trackedItems.filter((i) => i.unit_status && i.unit_status !== "returned");
  const isPosted = ret?.status === "posted";
  const canInspect = isPosted && pendingItems.length > 0;

  const handleResolve = async (resolution: SalesReturnInspectionResolution) => {
    if (!returnId) return;
    setResolving(resolution);
    try {
      const res = await inspectSalesReturn(returnId, resolution);
      toast.success(res?.data?.message || "Inspection resolved");
      onChanged?.();
      load();
    } catch (error: unknown) {
      toast.error(apiErrorDetail(error, "Failed to resolve inspection"));
    } finally {
      setResolving(null);
    }
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-lg mx-4 rounded-lg bg-white shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-white">
              Inspect Return{ret?.return_no ? ` — ${ret.return_no}` : ""}
            </h2>
            {ret?.customer_name && (
              <p className="text-xs text-white/80 mt-0.5">{ret.customer_name}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
          {loading && (
            <div className="flex items-center gap-2 text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          )}

          {!loading && ret && !isPosted && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-700 flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              Only a posted Sales Return can be inspected — this one is {ret.status}.
            </div>
          )}

          {!loading && ret && trackedItems.length === 0 && (
            <p className="text-gray-400 text-sm">
              This return has no serial/IMEI-tracked units — nothing to inspect.
            </p>
          )}

          {!loading && pendingItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Pending Inspection ({pendingItems.length})
              </div>
              {pendingItems.map((item) => (
                <UnitLine key={item.id} item={item} />
              ))}
            </div>
          )}

          {!loading && resolvedItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Already Resolved ({resolvedItems.length})
              </div>
              {resolvedItems.map((item) => (
                <UnitLine key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-gray-200 px-5 py-3 space-y-2">
          {canInspect && (
            <p className="text-xs text-gray-500">
              Applies to all {pendingItems.length} unit(s) still pending inspection on this return.
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-gray-300 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50"
          >
              Close
            </button>
            <button
              type="button"
              onClick={() => handleResolve("DAMAGED")}
              disabled={!canInspect || resolving !== null}
              className="flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              {resolving === "DAMAGED" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              Mark Damaged
            </button>
            <button
              type="button"
              onClick={() => handleResolve("WARRANTY")}
              disabled={!canInspect || resolving !== null}
              className="flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              {resolving === "WARRANTY" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              Send to Warranty
            </button>
            <button
              type="button"
              onClick={() => handleResolve("AVAILABLE")}
              disabled={!canInspect || resolving !== null}
              className="flex items-center gap-1.5 rounded-md bg-[#0146AD] px-4 py-2 text-sm font-medium text-white hover:bg-[#003f98] disabled:opacity-60"
            >
              {resolving === "AVAILABLE" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Mark Sellable
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
