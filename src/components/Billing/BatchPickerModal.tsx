import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { getBatches, type Batch } from "../../services/inventory/batchService";
import { isNetworkFailure } from "../../offline/offlineBilling";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { formatMoney } from "../../utils/currency";

interface BatchPickerModalProps {
  open: boolean;
  onClose: () => void;
  productId?: number | null;
  productName?: string;
  onSelect: (batch: Batch) => void;
  /** Retail POS without internet: the batches it may sell now (in stock, not expired), from what it keeps. */
  offlineBatches?: Batch[];
}

const formatExpiry = (value?: string | null) => {
  if (!value) return "No expiry";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No expiry";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

// Batches are already FEFO-sorted (nearest expiry first, no-expiry last) by
// the backend query (batchRepository.get_batches order_by expiry_date.asc
// .nulls_last()) — this just adds the visual status on top of that order.
const WARN_DAYS = 30;
type ExpiryStatus = "expired" | "soon" | "ok" | "none";
// A batch is good through its expiry day. The date is read as a calendar day in the user's time zone:
// new Date("2026-12-09") is UTC midnight and would call a batch expired part-way through its last day.
export const getExpiryStatus = (value?: string | null): ExpiryStatus => {
  if (!value) return "none";
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value);
  if (Number.isNaN(date.getTime())) return "none";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (days < 0) return "expired";
  if (days <= WARN_DAYS) return "soon";
  return "ok";
};
const expiryRowClass: Record<ExpiryStatus, string> = {
  expired: "border-red-300 bg-red-50/60 hover:border-red-400",
  soon: "border-amber-300 bg-amber-50/60 hover:border-amber-400",
  ok: "border-gray-200 hover:border-[#0146AD] hover:bg-blue-50/40",
  none: "border-gray-200 hover:border-[#0146AD] hover:bg-blue-50/40",
};
const expiryBadge: Record<ExpiryStatus, string> = {
  expired: "bg-red-100 text-red-700",
  soon: "bg-amber-100 text-amber-700",
  ok: "",
  none: "",
};
const expiryBadgeLabel: Record<ExpiryStatus, string> = {
  expired: "Expired",
  soon: "Expiring Soon",
  ok: "",
  none: "",
};

export default function BatchPickerModal({
  open,
  onClose,
  productId,
  productName,
  onSelect,
  offlineBatches,
}: BatchPickerModalProps) {
  const [search, setSearch] = useState("");
  const [includeOutOfStock, setIncludeOutOfStock] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    getBatches({
      product_id: productId ?? undefined,
      search: search.trim() || undefined,
      in_stock_only: !includeOutOfStock,
    })
      .then((res) => setBatches(res?.data?.data ?? []))
      .catch((error) => {
        const term = search.trim().toLowerCase();
        setBatches(offlineBatches && isNetworkFailure(error)
          ? offlineBatches.filter((batch) => !term || String(batch.batch_no).toLowerCase().includes(term))
          : []);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productId, search, includeOutOfStock]);

  useEffect(() => {
    if (!open) {
      setSearch("");
      setIncludeOutOfStock(false);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-2xl mx-4 rounded-lg bg-white shadow-xl overflow-hidden border border-[#0146AD]">
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#1e6fd9] to-[#0146AD] px-5 py-3">
          <h2 className="text-sm font-semibold text-white">
            Choose Batch{productName ? ` — ${productName}` : ""}
          </h2>
          <button
            onClick={onClose}
            className="flex h-6 w-6 items-center justify-center rounded bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X size={14} />
          </button>
        </div>

        {/* Search */}
        <div className="px-5 pt-4">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by batch number or product name..."
              className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0146AD]"
            />
          </div>
        </div>

        {/* Filter row */}
        <div className="flex items-center justify-between px-5 pt-3">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <span>Showing {batches.length} batches</span>
            <span className="rounded-full border border-[#0146AD] px-2 py-0.5 text-[11px] font-medium text-[#0146AD]">
              In Stock Only
            </span>
          </div>

          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
            <button
              type="button"
              onClick={() => setIncludeOutOfStock((v) => !v)}
              className={`relative h-5 w-9 rounded-full transition-colors ${includeOutOfStock ? "bg-[#0146AD]" : "bg-gray-300"}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${includeOutOfStock ? "translate-x-4" : "translate-x-0.5"}`}
              />
            </button>
            Include Out of Stock
          </label>
        </div>

        {/* List */}
        <div className="mt-3 max-h-80 overflow-y-auto border-t border-gray-100 px-5 py-3">
          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">Loading batches...</div>
          ) : batches.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-semibold text-gray-700">No batches found</p>
              <p className="mt-1 text-xs text-gray-400">
                Try adjusting your search terms or include out of stock items
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {batches.map((batch) => {
                const status = getExpiryStatus(batch.expiry_date);
                return (
                  <button
                    key={batch.id}
                    type="button"
                    onClick={() => {
                      onSelect(batch);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors ${expiryRowClass[status]}`}
                  >
                    <div>
                      <p className="font-medium text-gray-800">{batch.batch_no}</p>
                      <p className="flex items-center gap-2 text-xs text-gray-500">
                        Expiry: {formatExpiry(batch.expiry_date)}
                        {expiryBadgeLabel[status] && (
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${expiryBadge[status]}`}>
                            {expiryBadgeLabel[status]}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-xs font-semibold ${batch.quantity > 0 ? "text-green-600" : "text-red-500"}`}
                      >
                        {batch.quantity} in stock
                      </span>
                      {Number(batch.tax_excl_rate || batch.tax_incl_rate || 0) > 0 && (
                        <p className="text-xs font-semibold text-[#0146AD]">
                          Rate: {formatMoney(Number(batch.tax_excl_rate || batch.tax_incl_rate))}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
