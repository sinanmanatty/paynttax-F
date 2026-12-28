import { useEffect, useMemo, useState } from "react";
import { getAllSuppliers } from "../../services/creations/supplierService";
import {
  getPurchaseOrdersBySupplier,
  getGrnsBySupplier,
  type PurchaseSourceType,
} from "../../services/inventory/purchaseService";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { formatMoney } from "../../utils/currency";

// ─── Types ─────────────────────────────────────────────────────────────────

interface SupplierOption {
  id: number;
  name: string;
}

interface SourceDocOption {
  id: number;
  doc_no: string;
  date: string;
  amount: number;
  remaining?: number | null;
}

type Step = "source_type" | "supplier" | "documents";

interface CreatePurchaseFromModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (sourceType: PurchaseSourceType, supplierId: number, sourceId: number) => void;
}

const SOURCE_OPTIONS: { type: PurchaseSourceType; label: string }[] = [
  { type: "purchase_order",     label: "Purchase Order" },
];

// ─── Shared styles (match rest of app) ────────────────────────────────────

const inputCls =
  "w-full h-9 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#0146AD] bg-white placeholder:text-gray-400";

// ─── Component ─────────────────────────────────────────────────────────────

export default function CreatePurchaseFromModal({
  open,
  onClose,
  onConfirm,
}: CreatePurchaseFromModalProps) {
  const [step, setStep] = useState<Step>("source_type");
  const [sourceType, setSourceType] = useState<PurchaseSourceType | null>(null);

  // Step 2 — supplier search
  const [query, setQuery] = useState("");
  const [allSuppliers, setAllSuppliers] = useState<SupplierOption[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierOption | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Step 3 — documents for that supplier + source type (single-select)
  const [documents, setDocuments] = useState<SourceDocOption[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);

  // Reset everything whenever the modal is (re)opened
  useEffect(() => {
    if (!open) return;
    setStep("source_type");
    setSourceType(null);
    setQuery("");
    setSelectedSupplier(null);
    setDocuments([]);
    setSelectedDocId(null);
    setShowDropdown(false);
  }, [open]);

  // Load all suppliers once when modal opens (client-side filter)
  useEffect(() => {
    if (!open) return;
    setLoadingSuppliers(true);
    getAllSuppliers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setAllSuppliers(
          raw.map((s: any) => ({
            id: s.id,
            name: s.name ?? s.ledger_name ?? s.supplier_name ?? `Supplier #${s.id}`,
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoadingSuppliers(false));
  }, [open]);

  const filteredSuppliers = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.trim().toLowerCase();
    return allSuppliers.filter((s) => s.name.toLowerCase().includes(q)).slice(0, 20);
  }, [query, allSuppliers]);

  const handlePickSourceType = (type: PurchaseSourceType) => {
    setSourceType(type);
    setStep("supplier");
  };

  const fetchDocsFor = async (type: PurchaseSourceType, supplierId: number) => {
    switch (type) {
      case "purchase_order":
        return getPurchaseOrdersBySupplier(supplierId);
      case "grn":
        return getGrnsBySupplier(supplierId);
    }
  };

  const handlePickSupplier = async (supplier: SupplierOption) => {
    if (!sourceType) return;
    setSelectedSupplier(supplier);
    setQuery(supplier.name);
    setShowDropdown(false);
    setStep("documents");
    setLoadingDocs(true);
    try {
      const res = await fetchDocsFor(sourceType, supplier.id);
      const raw = res?.data?.data ?? res?.data ?? [];
      // Closed documents cannot be converted again: hide them instead of failing after "Done".
      const closed = new Set(["converted", "cancelled", "rejected"]);
      setDocuments(
        raw
          .filter((d: any) => !closed.has(String(d.status ?? "").toLowerCase()))
          .map((d: any) => ({
            id: d.id,
            doc_no: d.po_no ?? d.order_no ?? d.grn_no ?? `#${d.id}`,
            date: String(d.po_date ?? d.order_date ?? d.grn_date ?? d.date ?? "").split("T")[0],
            amount: Number(d.grand_total ?? d.amount ?? 0),
            // A partly received order: what is still to come (the bill loads only that).
            remaining: d.remaining_amount == null ? null : Number(d.remaining_amount),
          }))
      );
    } catch {
      setDocuments([]);
    } finally {
      setLoadingDocs(false);
    }
  };

  const handleBack = () => {
    if (step === "documents") {
      setStep("supplier");
      setDocuments([]);
      setSelectedDocId(null);
    } else if (step === "supplier") {
      setStep("source_type");
      setSourceType(null);
      setSelectedSupplier(null);
      setQuery("");
    }
  };

  const handleDone = () => {
    if (!sourceType || !selectedSupplier || selectedDocId == null) return;
    onConfirm(sourceType, selectedSupplier.id, selectedDocId);
    onClose();
  };

  if (!open) return null;

  const sourceLabel = SOURCE_OPTIONS.find((s) => s.type === sourceType)?.label ?? "";

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-800">Create Purchase From</h3>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 flex-1 overflow-y-auto">

          {/* Step 1 — choose source type */}
          {step === "source_type" && (
            <div className="space-y-3">
              {SOURCE_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  onClick={() => handlePickSourceType(opt.type)}
                  className="w-full text-left px-4 py-4 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:border-blue-500 hover:bg-blue-50 transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Step 2 — supplier search */}
          {step === "supplier" && (
            <div className="space-y-1 relative">
              <label className="text-sm font-medium text-gray-700">
                Supplier Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowDropdown(true);
                    if (selectedSupplier) setSelectedSupplier(null);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="Supplier Name"
                  className={inputCls}
                />
                {query && (
                  <button
                    onClick={() => {
                      setQuery("");
                      setSelectedSupplier(null);
                      setShowDropdown(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </button>
                )}
              </div>

              {showDropdown && (
                <div className="border border-gray-200 rounded-lg mt-1 max-h-60 overflow-y-auto">
                  {loadingSuppliers ? (
                    <div className="px-4 py-3 text-sm text-gray-400">Loading suppliers...</div>
                  ) : !query.trim() ? (
                    <div className="px-4 py-3 text-sm text-gray-400">Type to search</div>
                  ) : filteredSuppliers.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-400">No suppliers found</div>
                  ) : (
                    filteredSuppliers.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => handlePickSupplier(s)}
                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 transition-colors"
                      >
                        {s.name}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3 — single-select document */}
          {step === "documents" && (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Supplier Name <span className="text-red-500">*</span>
                </label>
                <input readOnly value={selectedSupplier?.name || ""} className={`${inputCls} bg-gray-50 text-gray-600 mt-1`} />
              </div>

              {loadingDocs ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">Loading {sourceLabel.toLowerCase()}s...</div>
              ) : documents.length === 0 ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">
                  No {sourceLabel.toLowerCase()}s found for this supplier.
                </div>
              ) : (
                <div className="space-y-2">
                  {documents.map((d) => {
                    const checked = selectedDocId === d.id;
                    return (
                      <label
                        key={d.id}
                        className={`flex items-start gap-3 border rounded-lg px-4 py-3 cursor-pointer transition-colors
                          ${checked ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`}
                      >
                        <input
                          type="radio"
                          name="purchase-source-doc"
                          checked={checked}
                          onChange={() => setSelectedDocId(d.id)}
                          className="mt-0.5 w-4 h-4 accent-blue-600"
                        />
                        <div className="text-sm text-gray-700 space-y-0.5">
                          <p>{sourceLabel} No : {d.doc_no}</p>
                          <p>Date : {d.date}</p>
                          <p>Amount : {formatMoney(d.amount)}</p>
                          {d.remaining != null && d.remaining < d.amount - 0.005 && (
                            <p className="font-medium text-amber-700">Still to receive : {formatMoney(d.remaining)}</p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100">
          {step !== "source_type" && (
            <button
              onClick={handleBack}
              className="px-5 h-9 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors"
            >
              Back
            </button>
          )}
          {step === "documents" && (
            <button
              onClick={handleDone}
              disabled={selectedDocId == null}
              className="px-5 h-9 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}