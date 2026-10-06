import { useEffect, useMemo, useState } from "react";
import { History as HistoryIcon } from "lucide-react";
import toast from "react-hot-toast";

import { getAllInvoices, getInvoiceById, type InvoiceOut } from "../../services/billing/invoiceService";
import { usePrintModal } from "../../context/PrintModalContext";
import { createBasePrintSnapshot } from "../../utils/printCompanyProfile";
import { getPrintablePaymentMode, resolvePrintBankDetails, usePrintableBanks } from "../../utils/printBankDetails";
import { backdropDismiss } from "../../utils/backdropDismiss";

interface InvoiceHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

// Backend's /sale list endpoint has no search param yet (limit/offset
// only), so this filters client-side over the most recent invoices --
// same tradeoff DraftsModal already makes for drafts. RECENT_INVOICE_LIMIT
// mirrors the backend's own MAX_LIST_LIMIT (200): not a full-history
// browser, but every invoice a cashier is realistically looking for today.
const RECENT_INVOICE_LIMIT = 200;

export default function InvoiceHistoryModal({ open, onClose }: InvoiceHistoryModalProps) {
  const [invoices, setInvoices] = useState<InvoiceOut[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const banks = usePrintableBanks();
  const { openPrintForm } = usePrintModal();

  // Lock body scroll while open (matches DraftsModal / CustomerModal).
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setLoading(true);
    getAllInvoices({ limit: RECENT_INVOICE_LIMIT })
      .then((res) => setInvoices(res?.data?.data || []))
      .catch(() => {
        setInvoices([]);
        toast.error("Failed to load invoices");
      })
      .finally(() => setLoading(false));
  }, [open]);

  // Instant client-side filter — no round trip per keystroke.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (invoice) =>
        (invoice.invoice_no || "").toLowerCase().includes(q) ||
        (invoice.customer_name || "").toLowerCase().includes(q),
    );
  }, [query, invoices]);

  // "Show the data" = the same invoice template every other document in the
  // app prints through (PrintModalContext/PrintPopupForm), built straight
  // from the saved invoice's own items/customer/totals — not the POS cart,
  // which is unrelated once an invoice is already posted. Re-fetches by id
  // instead of trusting the list row, since the list is a lighter summary.
  const handleView = async (invoice: InvoiceOut) => {
    setLoadingId(invoice.id);
    try {
      const res = await getInvoiceById(invoice.id);
      const full: InvoiceOut = res?.data?.data || invoice;
      const paymentMode = getPrintablePaymentMode(full, "CASH");
      const base = await createBasePrintSnapshot({
        documentTitle: "Invoice",
        invoiceNo: full.invoice_no || "",
        invoiceDate: full.invoice_date,
      });

      openPrintForm("invoice", {
        ...base,
        // Historical tax-country resolution (utils/taxLabels.ts::
        // resolvePrintTaxProfile order): this SAVED invoice's own
        // immutable tax_profile_key first (falls back to raw tax_country for
        // legacy rows), then current company profile country
        // (base.country) as the fallback for drafts/legacy rows that
        // never got one stamped. Without this override, reprinting an
        // old invoice through Invoice History would show whatever the
        // CURRENT company/tenant country's terminology is, not the one
        // it was actually posted under.
        country: full.tax_profile_key || full.tax_country || base.country,
        customerName: full.customer_name || "Cash Sale",
        customerPhone: full.phone || "",
        customerAddress: "",
        paymentMode,
        bankDetails: resolvePrintBankDetails(banks, paymentMode, full.bank_id),
        salesman: "",
        items: (full.items || []).map((item) => ({
          name: item.product_name || "Item",
          description: "",
          qty: Number(item.qty || 0),
          price: Number(item.rate || 0),
          tax: Number(item.tax_pct || 0),
          total: Number(item.total ?? item.amount ?? 0),
          components: [],
          // Saved taxable_base/tax_amt come back for every line (margin
          // or not) -- forward them always, never re-derive.
          taxableAmount: Number(item.taxable_base ?? 0),
          taxAmount: Number(item.tax_amt ?? 0),
        })),
        subtotal: full.sub_total,
        taxAmount: full.tax_amount,
        discount: full.discount_amount,
        total: full.grand_total,
        amountInWords: "",
        terms: "",
      });
      onClose();
    } catch {
      toast.error("Failed to load invoice");
    } finally {
      setLoadingId(null);
    }
  };

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="flex max-h-[80vh] w-[900px] flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <HistoryIcon size={16} />
            Previous Invoices
          </h3>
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
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Invoice No, Customer..."
            className="w-full h-9 px-3 border border-slate-300 rounded-md text-sm outline-none focus:border-[#0146AD] bg-white placeholder:text-gray-400"
          />
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto px-6 py-3">
          {loading ? (
            <div className="px-2 py-10 text-sm text-gray-400 text-center">
              Loading invoices...
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-2 py-10 text-sm text-gray-400 text-center">
              {query ? `No invoices match "${query}"` : "No invoices yet"}
            </div>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead className="bg-slate-50 text-slate-600 sticky top-0">
                <tr>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Invoice No</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Date</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Customer</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Payment</th>
                  <th className="border-b border-slate-200 p-2.5 text-right font-semibold">Grand Total</th>
                  <th className="border-b border-slate-200 p-2.5 text-center font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((invoice) => (
                  <tr key={invoice.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 text-slate-700 font-medium">{invoice.invoice_no || "Draft"}</td>
                    <td className="p-2.5 text-slate-600">{invoice.invoice_date}</td>
                    <td className="p-2.5 text-slate-600">{invoice.customer_name || "Cash Sale"}</td>
                    <td className="p-2.5 text-slate-600">{invoice.payment_method}</td>
                    <td className="p-2.5 text-slate-700 text-right">
                      {Number(invoice.grand_total || 0).toFixed(2)}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center justify-center">
                        <button
                          onClick={() => handleView(invoice)}
                          disabled={loadingId === invoice.id}
                          className="px-3 h-7 rounded-md bg-[#0146AD] text-white text-xs font-medium hover:bg-[#003f98] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {loadingId === invoice.id ? "Loading..." : "View"}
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
  );
}
