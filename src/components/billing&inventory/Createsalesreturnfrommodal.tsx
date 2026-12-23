import { useEffect, useMemo, useState } from "react";
import { getAllCustomers } from "../../services/creations/customerService";
import {
  getInvoicesByCustomer,
  getDeliveryNotesByCustomer,
  type SalesReturnSourceType,
} from "../../services/billing/salesReturnService";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { businessDay, formatDisplayDate } from "../../utils/localDate";
import { formatMoney } from "../../utils/currency";

// ─── Types ─────────────────────────────────────────────────────────────────

interface CustomerOption {
  id: number;
  name: string;
}

interface SourceDocOption {
  id: number;
  doc_no: string;
  date: string;
  amount: number;
}

type Step = "source_type" | "customer" | "documents";

interface CreateSalesReturnFromModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (sourceType: SalesReturnSourceType, customerId: number, sourceId: number) => void;
}

// New account-adjustment returns require the original customer invoice.
const SOURCE_OPTIONS: { type: SalesReturnSourceType; label: string }[] = [
  { type: "invoice",       label: "Sales Invoice" },
];

// ─── Shared styles (match rest of app) ────────────────────────────────────

const inputCls =
  "w-full h-9 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#0146AD] bg-white placeholder:text-gray-400";

// ─── Component ─────────────────────────────────────────────────────────────

export default function CreateSalesReturnFromModal({
  open,
  onClose,
  onConfirm,
}: CreateSalesReturnFromModalProps) {
  const [step, setStep] = useState<Step>("source_type");
  const [sourceType, setSourceType] = useState<SalesReturnSourceType | null>(null);

  // Step 2 — customer search
  const [query, setQuery] = useState("");
  const [allCustomers, setAllCustomers] = useState<CustomerOption[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Step 3 — documents for that customer + source type (single-select)
  const [documents, setDocuments] = useState<SourceDocOption[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);


  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Reset everything whenever the modal is (re)opened
  useEffect(() => {
    if (!open) return;
    setStep("source_type");
    setSourceType(null);
    setQuery("");
    setSelectedCustomer(null);
    setDocuments([]);
    setSelectedDocId(null);
    setShowDropdown(false);
  }, [open]);

  // Load all customers once when modal opens (client-side filter)
  useEffect(() => {
    if (!open) return;
    setLoadingCustomers(true);
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setAllCustomers(
          raw.map((c: any) => ({
            id: c.id,
            name: c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`,
          }))
        );
      })
      .catch(() => {})
      .finally(() => setLoadingCustomers(false));
  }, [open]);

  // Walk-in (Cash Sale) invoices have no customer record; id 0 asks the server for exactly those invoices.
  const WALK_IN: CustomerOption = { id: 0, name: "Cash Sale (walk-in)" };
  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const walkIn = sourceType === "invoice" && (WALK_IN.name.toLowerCase().includes(q) || "walk".startsWith(q)) ? [WALK_IN] : [];
    return [...walkIn, ...allCustomers.filter((c) => c.name.toLowerCase().includes(q))].slice(0, 20);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, allCustomers, sourceType]);

  const handlePickSourceType = (type: SalesReturnSourceType) => {
    setSourceType(type);
    setStep("customer");
  };

  const fetchDocsFor = async (type: SalesReturnSourceType, customerId: number) => {
    switch (type) {
      case "invoice":
        return getInvoicesByCustomer(customerId);
      case "delivery_note":
        return getDeliveryNotesByCustomer(customerId);
    }
  };

  const handlePickCustomer = async (customer: CustomerOption) => {
    if (!sourceType) return;
    setSelectedCustomer(customer);
    setQuery(customer.name);
    setShowDropdown(false);
    setStep("documents");
    setLoadingDocs(true);
    try {
      const res = await fetchDocsFor(sourceType, customer.id);
      const raw = res?.data?.data ?? res?.data ?? [];
      setDocuments(
        raw.map((d: any) => ({
          id: d.id,
          doc_no: d.invoice_no ?? d.note_no ?? `#${d.id}`,
          date: d.invoice_date ?? d.note_date ?? d.date ?? "",
          amount: Number(d.grand_total ?? d.amount ?? 0),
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
      setStep("customer");
      setDocuments([]);
      setSelectedDocId(null);
    } else if (step === "customer") {
      setStep("source_type");
      setSourceType(null);
      setSelectedCustomer(null);
      setQuery("");
    }
  };

  const handleDone = () => {
    if (!sourceType || !selectedCustomer || selectedDocId == null) return;
    onConfirm(sourceType, selectedCustomer.id, selectedDocId);
    onClose();
  };

  if (!open) return null;

  const sourceLabel = SOURCE_OPTIONS.find((s) => s.type === sourceType)?.label ?? "";

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-800">Create Sales Return From</h3>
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

          {/* Step 2 — customer search */}
          {step === "customer" && (
            <div className="space-y-1 relative">
              <label className="text-sm font-medium text-gray-700">
                Customer Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setShowDropdown(true);
                    if (selectedCustomer) setSelectedCustomer(null);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="Customer Name"
                  className={inputCls}
                />
                {query && (
                  <button
                    onClick={() => {
                      setQuery("");
                      setSelectedCustomer(null);
                      setShowDropdown(false);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    ✕
                  </button>
                )}
              </div>

              <p className="text-xs text-gray-500">Walk-in bill with no customer? Type walk-in.</p>

              {showDropdown && (
                <div className="border border-gray-200 rounded-lg mt-1 max-h-60 overflow-y-auto">
                  {loadingCustomers ? (
                    <div className="px-4 py-3 text-sm text-gray-400">Loading customers...</div>
                  ) : !query.trim() ? (
                    <div className="px-4 py-3 text-sm text-gray-400">Type to search</div>
                  ) : filteredCustomers.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-400">No customers found</div>
                  ) : (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handlePickCustomer(c)}
                        className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-blue-50 transition-colors"
                      >
                        {c.name}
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
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input readOnly value={selectedCustomer?.name || ""} className={`${inputCls} bg-gray-50 text-gray-600 mt-1`} />
              </div>

              {loadingDocs ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">Loading {sourceLabel.toLowerCase()}s...</div>
              ) : documents.length === 0 ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">
                  No {sourceLabel.toLowerCase()}s found for this customer.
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
                          name="sales-return-source-doc"
                          checked={checked}
                          onChange={() => setSelectedDocId(d.id)}
                          className="mt-0.5 w-4 h-4 accent-blue-600"
                        />
                        <div className="text-sm text-gray-700 space-y-0.5">
                          <p>{sourceLabel} No : {d.doc_no}</p>
                          <p>Date : {formatDisplayDate(businessDay(d.date)) || d.date || "—"}</p>
                          <p>Amount : {formatMoney(d.amount)}</p>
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
