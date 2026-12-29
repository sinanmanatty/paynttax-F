import { useEffect, useState } from "react";
import { History as HistoryIcon } from "lucide-react";
import toast from "react-hot-toast";

import { getAllProformas, type ProformaOut } from "../../services/billing/proformaInvoiceService";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { formatMoney } from "../../utils/currency";
import { documentStatusLabel, documentStatusTone } from "../../utils/documentBillingStatus";

interface ProformaHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

// History display only: lists proformas from GET /proforma. Response shape
// is tolerated the same way the Drafts fetch on ProformaInvoicePage does
// (`res.data.data ?? res.data`).
export default function ProformaHistoryModal({ open, onClose }: ProformaHistoryModalProps) {
  const [proformas, setProformas] = useState<ProformaOut[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    getAllProformas()
      .then((res) => {
        if (cancelled) return;
        const rows = res?.data?.data ?? res?.data ?? [];
        setProformas(Array.isArray(rows) ? rows : []);
      })
      .catch(() => {
        if (cancelled) return;
        setProformas([]);
        setFailed(true);
        toast.error("Failed to load proforma invoices");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="flex max-h-[80vh] w-full max-w-[900px] flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="flex items-center gap-2 text-base font-semibold text-gray-800">
            <HistoryIcon size={16} />
            Previous Proforma Invoices
          </h3>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto px-6 py-3">
          {loading ? (
            <div className="px-2 py-10 text-sm text-gray-400 text-center">Loading proforma invoices...</div>
          ) : failed ? (
            <div className="px-2 py-10 text-sm text-red-500 text-center">Could not load proforma invoices.</div>
          ) : proformas.length === 0 ? (
            <div className="px-2 py-10 text-sm text-gray-400 text-center">No proforma invoices yet</div>
          ) : (
            <table className="rt-cards w-full min-w-[560px] text-sm border-collapse">
              <thead className="bg-slate-50 text-slate-600 sticky top-0">
                <tr>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Proforma No</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Date</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Customer</th>
                  <th className="border-b border-slate-200 p-2.5 text-left font-semibold">Status</th>
                  <th className="border-b border-slate-200 p-2.5 text-right font-semibold">Grand Total</th>
                </tr>
              </thead>
              <tbody>
                {proformas.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 text-slate-700 font-medium">{p.proforma_no || "-"}</td>
                    <td className="p-2.5 text-slate-600">{p.proforma_date}</td>
                    <td className="p-2.5 text-slate-600">{p.customer_name || "-"}</td>
                    <td className={`p-2.5 font-medium ${documentStatusTone(p)}`}>{documentStatusLabel(p)}</td>
                    <td className="p-2.5 text-slate-700 text-right">{formatMoney(Number(p.grand_total || 0))}</td>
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
