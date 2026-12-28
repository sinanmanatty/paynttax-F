import { useEffect, useMemo, useState } from "react";
import { getAllCustomers } from "../../services/creations/customerService";
import { getQuotationsByCustomer } from "../../services/billing/quotationService";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { formatDisplayDate } from "../../utils/localDate";
import { formatMoney } from "../../utils/currency";

// ─── Types ─────────────────────────────────────────────────────────────────

interface CustomerOption {
  id: number;
  name: string;
}

interface QuotationOption {
  id: number;
  quotation_no: string;
  date: string;
  amount: number;
}

type Step = "customer" | "quotations";

interface CreateSalesOrderFromModalProps {
  open: boolean;
  onClose: () => void;
  /** Called with the selected quotation IDs to merge into the Sales Order. */
  onConfirm: (customerId: number, quotationIds: number[]) => void;
}

// ─── Shared styles (match rest of app) ────────────────────────────────────

const inputCls =
  "w-full h-9 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#0146AD] bg-white placeholder:text-gray-400";

// ─── Component ─────────────────────────────────────────────────────────────

export default function CreateSalesOrderFromModal({
  open,
  onClose,
  onConfirm,
}: CreateSalesOrderFromModalProps) {
  const [step, setStep] = useState<Step>("customer");

  // Step 1 — customer search
  const [query, setQuery] = useState("");
  const [allCustomers, setAllCustomers] = useState<CustomerOption[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [selectedCustomer, setSelectedCustomer] =
    useState<CustomerOption | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // Step 2 — quotations for that customer
  const [quotations, setQuotations] = useState<QuotationOption[]>([]);
  const [loadingQuotations, setLoadingQuotations] = useState(false);
  const [selectedQuotationIds, setSelectedQuotationIds] = useState<Set<number>>(
    new Set(),
  );


  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  // Reset everything whenever the modal is (re)opened
  useEffect(() => {
    if (!open) return;
    setStep("customer");
    setQuery("");
    setSelectedCustomer(null);
    setQuotations([]);
    setSelectedQuotationIds(new Set());
    setShowDropdown(false);
  }, [open]);

  // Load all customers once when modal opens (client-side filter, per existing pattern)
  useEffect(() => {
    if (!open) return;
    setLoadingCustomers(true);
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setAllCustomers(
          raw.map((c: any) => ({
            id: c.id,
            name:
              c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`,
          })),
        );
      })
      .catch(() => {})
      .finally(() => setLoadingCustomers(false));
  }, [open]);

  const filteredCustomers = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.trim().toLowerCase();
    return allCustomers
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 20);
  }, [query, allCustomers]);

  const handlePickCustomer = async (customer: CustomerOption) => {
    setSelectedCustomer(customer);
    setQuery(customer.name);
    setShowDropdown(false);
    setStep("quotations");
    setLoadingQuotations(true);
    try {
      // Only quotations not yet billed or moved to another order / delivery note.
      const res = await getQuotationsByCustomer(customer.id, true);
      const raw = res?.data?.data ?? res?.data ?? [];
      setQuotations(
        raw.map((q: any) => ({
          id: q.id,
          quotation_no: q.quotation_no ?? `Quot.No : ${q.id}`,
          date: q.quotation_date ?? q.date ?? "",
          amount: Number(q.grand_total ?? q.amount ?? 0),
        })),
      );
    } catch {
      setQuotations([]);
    } finally {
      setLoadingQuotations(false);
    }
  };

  const toggleQuotation = (id: number) => {
    setSelectedQuotationIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBack = () => {
    setStep("customer");
    setQuotations([]);
    setSelectedQuotationIds(new Set());
  };

  const handleDone = () => {
    if (!selectedCustomer || selectedQuotationIds.size === 0) return;
    onConfirm(selectedCustomer.id, Array.from(selectedQuotationIds));
    onClose();
  };

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-base font-semibold text-gray-800">
            Create Sales Order From
          </h3>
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

              {showDropdown && (
                <div className="border border-gray-200 rounded-lg mt-1 max-h-60 overflow-y-auto">
                  {loadingCustomers ? (
                    <div className="px-4 py-3 text-sm text-gray-400">
                      Loading customers...
                    </div>
                  ) : !query.trim() ? (
                    <div className="px-4 py-3 text-sm text-gray-400">
                      Type to search
                    </div>
                  ) : filteredCustomers.length === 0 ? (
                    <div className="px-4 py-3 text-sm text-gray-400">
                      No customers found
                    </div>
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

          {step === "quotations" && (
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  readOnly
                  value={selectedCustomer?.name || ""}
                  className={`${inputCls} bg-gray-50 text-gray-600 mt-1`}
                />
              </div>

              {loadingQuotations ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">
                  Loading quotations...
                </div>
              ) : quotations.length === 0 ? (
                <div className="px-2 py-6 text-sm text-gray-400 text-center">
                  No quotations found for this customer.
                </div>
              ) : (
                <div className="space-y-2">
                  {quotations.map((q) => {
                    const checked = selectedQuotationIds.has(q.id);
                    return (
                      <label
                        key={q.id}
                        className={`flex items-start gap-3 border rounded-lg px-4 py-3 cursor-pointer transition-colors
                          ${checked ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:bg-gray-50"}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuotation(q.id)}
                          className="mt-0.5 w-4 h-4 accent-blue-600"
                        />
                        <div className="text-sm text-gray-700 space-y-0.5">
                          <p>Quot.No : {q.quotation_no}</p>
                          <p>Date : {formatDisplayDate(q.date) || "—"}</p>
                          <p>Amount : {formatMoney(q.amount)}</p>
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
          {step === "quotations" && (
            <button
              onClick={handleBack}
              className="px-5 h-9 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 transition-colors"
            >
              Back
            </button>
          )}
          <button
            onClick={handleDone}
            disabled={step !== "quotations" || selectedQuotationIds.size === 0}
            className="px-5 h-9 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
