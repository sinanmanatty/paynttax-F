import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import DeleteConfirmPopup from "./DeleteConfirmPopup";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { businessDay, formatDisplayDate } from "../../utils/localDate";
import { formatMoney } from "../../utils/currency";

// ─── Types ─────────────────────────────────────────────────────────────────

export interface DraftRow {
  id: number;
  docNo: string;
  date: string;
  partyName: string;
  netAmount: number;
  createdBy?: string;
  updatedAt?: string;
}

interface DraftsModalProps {
  open: boolean;
  onClose: () => void;
  title?: string; // "Purchase Drafts", "Invoice Drafts", ...
  docNoLabel?: string; // "Purchase No", "Invoice No", ...
  partyLabel?: string; // "Supplier", "Customer", ...
  fetchDrafts: () => Promise<DraftRow[]>;
  onLoad: (id: number) => void;
  onDelete: (id: number) => Promise<void>;
}

// ─── Component ─────────────────────────────────────────────────────────────
// Shared across Purchase / Billing / Sales Return / Purchase Return — same
// centered-modal shell as CreateInvoiceFromModal, generic via props so it's
// one component instead of four near-identical copies.

export default function DraftsModal({
  open,
  onClose,
  title = "Drafts",
  docNoLabel = "Document No",
  partyLabel = "Party Name",
  fetchDrafts,
  onLoad,
  onDelete,
}: DraftsModalProps) {
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DraftRow | null>(null);

  // Lock body scroll while open (matches DeleteConfirmPopup / CreateInvoiceFromModal)
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const load = () => {
    setLoading(true);
    fetchDrafts()
      .then(setDrafts)
      .catch(() => {
        setDrafts([]);
        toast.error("Failed to load drafts");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!open) return;
    setQuery("");
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Instant client-side filter — no round trip per keystroke.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter(
      (d) =>
        d.docNo.toLowerCase().includes(q) ||
        (d.partyName || "").toLowerCase().includes(q),
    );
  }, [query, drafts]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await onDelete(deleteTarget.id);
      setDrafts((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      toast.success("Draft deleted");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to delete draft");
    }
  };

  if (!open) return null;

  return (
    <>
      <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h3 className="text-base font-semibold text-gray-800">{title}</h3>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          {/* Search */}
          <div className="px-6 py-3 border-b border-gray-100">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${docNoLabel}, ${partyLabel}...`}
              className="w-full h-9 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#0146AD] bg-white placeholder:text-gray-400"
            />
          </div>

          {/* Table */}
          <div className="flex-1 overflow-y-auto px-6 py-3">
            {loading ? (
              <div className="px-2 py-10 text-sm text-gray-400 text-center">
                Loading drafts...
              </div>
            ) : filtered.length === 0 ? (
              <div className="px-2 py-10 text-sm text-gray-400 text-center">
                {query ? `No drafts match "${query}"` : "No drafts yet"}
              </div>
            ) : (
              <table className="rt-cards w-full text-sm border-collapse">
                <thead className="bg-slate-50 text-slate-600 sticky top-0">
                  <tr>
                    <th className="border-b border-slate-200 p-2.5 text-left font-semibold whitespace-nowrap">{docNoLabel}</th>
                    <th className="border-b border-slate-200 p-2.5 text-left font-semibold whitespace-nowrap">Date</th>
                    <th className="border-b border-slate-200 p-2.5 text-left font-semibold">{partyLabel}</th>
                    <th className="border-b border-slate-200 p-2.5 text-right font-semibold whitespace-nowrap">Net Amount</th>
                    <th className="border-b border-slate-200 p-2.5 text-left font-semibold whitespace-nowrap">Created By</th>
                    <th className="border-b border-slate-200 p-2.5 text-left font-semibold whitespace-nowrap">Last Updated</th>
                    <th className="border-b border-slate-200 p-2.5 text-center font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2.5 text-slate-700 font-medium whitespace-nowrap">{d.docNo}</td>
                      <td className="p-2.5 text-slate-600 whitespace-nowrap">{formatDisplayDate(businessDay(d.date)) || "-"}</td>
                      <td className="p-2.5 text-slate-600">{d.partyName || "-"}</td>
                      <td className="p-2.5 text-slate-700 text-right whitespace-nowrap">{formatMoney(d.netAmount)}</td>
                      <td className="p-2.5 text-slate-500 whitespace-nowrap">{d.createdBy || "-"}</td>
                      <td className="p-2.5 text-slate-500 whitespace-nowrap">{d.updatedAt ? formatDisplayDate(d.updatedAt) : "-"}</td>
                      <td className="p-2.5">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => {
                              onLoad(d.id);
                              onClose();
                            }}
                            className="px-3 h-7 rounded-md bg-[#0146AD] text-white text-xs font-medium hover:bg-[#003f98] transition-colors"
                          >
                            Load
                          </button>
                          <button
                            onClick={() => setDeleteTarget(d)}
                            className="px-3 h-7 rounded-md border border-red-300 text-red-600 text-xs font-medium hover:bg-red-50 transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <DeleteConfirmPopup
        open={!!deleteTarget}
        title="Delete Draft"
        message={`Are you sure you want to delete draft ${deleteTarget?.docNo || ""}? This cannot be undone.`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
