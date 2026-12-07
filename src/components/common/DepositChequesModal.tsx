import React, { useState, useEffect } from "react";
import { Landmark, AlertCircle, Loader2 } from "lucide-react";
import { currencyCode, numberLocale } from "../../utils/currency";

export interface DepositChequeItem {
  id: string | number;
  rawId: number;
  chequeNo: string;
  chequeDate: string;
  partyName: string;
  bankName: string;
  bankId: number;
  amount: number;
  currency?: string;
}

interface DepositChequesModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (depositDate: string, remarks?: string) => Promise<void>;
  cheques: DepositChequeItem[];
  loading?: boolean;
  errorMessage?: string | null;
}

const localToday = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatMoney = (val: number) =>
  Number(val || 0).toLocaleString(numberLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function DepositChequesModal({
  open,
  onClose,
  onConfirm,
  cheques,
  loading = false,
  errorMessage = null,
}: DepositChequesModalProps) {
  const [depositDate, setDepositDate] = useState(localToday());
  const [remarks, setRemarks] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDepositDate(localToday());
      setRemarks("");
      setLocalError(null);
    }
  }, [open]);

  if (!open || cheques.length === 0) return null;

  const totalAmount = cheques.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
  const currency = cheques[0]?.currency || currencyCode();
  const bankName = cheques[0]?.bankName || "-";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositDate) {
      setLocalError("Deposit date is required");
      return;
    }
    // Check future-dated cheque dates against deposit date
    for (const c of cheques) {
      if (c.chequeDate && c.chequeDate > depositDate) {
        setLocalError(
          `Cheque ${c.chequeNo} dated ${c.chequeDate} cannot be deposited before its cheque date.`
        );
        return;
      }
    }
    setLocalError(null);
    await onConfirm(depositDate, remarks.trim() || undefined);
  };

  const activeError = localError || errorMessage;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="deposit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4"
    >
      <div className="relative w-full max-w-lg rounded-xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Landmark size={20} />
          </div>
          <div>
            <h2 id="deposit-modal-title" className="text-base font-semibold text-slate-800">
              Create Bank Deposit Slip
            </h2>
            <p className="text-xs text-slate-500">
              Record physical cheque deposit into company bank account
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-6 py-5">
            {/* Error Banner */}
            {activeError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
                <span>{activeError}</span>
              </div>
            )}

            {/* Deposit Summary Cards */}
            <div className="grid grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-center">
              <div>
                <span className="block text-[11px] font-medium text-slate-500">Receiving Bank</span>
                <span className="text-xs font-semibold text-slate-800">{bankName}</span>
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-500">Total Amount</span>
                <span className="text-xs font-semibold text-emerald-700">
                  {formatMoney(totalAmount)} {currency}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-500">Cheques</span>
                <span className="text-xs font-semibold text-slate-800">{cheques.length}</span>
              </div>
            </div>

            {/* Included Cheques List */}
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-[11px] font-medium text-slate-600">
                  <tr>
                    <th className="px-3 py-1.5">Cheque No</th>
                    <th className="px-3 py-1.5">Cheque Date</th>
                    <th className="px-3 py-1.5">Party</th>
                    <th className="px-3 py-1.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cheques.map((c, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-3 py-1.5 font-medium text-slate-800">{c.chequeNo}</td>
                      <td className="px-3 py-1.5 text-slate-600">{c.chequeDate || "-"}</td>
                      <td className="px-3 py-1.5 text-slate-600">{c.partyName || "-"}</td>
                      <td className="px-3 py-1.5 text-right font-medium text-slate-800">
                        {formatMoney(c.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Deposit Date */}
            <div>
              <label htmlFor="deposit-date" className="block text-xs font-medium text-slate-700 mb-1">
                Deposit Date <span className="text-red-500">*</span>
              </label>
              <input
                id="deposit-date"
                type="date"
                value={depositDate}
                onChange={(e) => setDepositDate(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Remarks */}
            <div>
              <label htmlFor="deposit-remarks" className="block text-xs font-medium text-slate-700 mb-1">
                Deposit Remarks (Optional)
              </label>
              <textarea
                id="deposit-remarks"
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Deposited via branch drop-box, slip batch 1"
                className="w-full rounded-md border border-slate-300 p-2 text-xs focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/50 px-6 py-3 rounded-b-xl">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {loading && <Loader2 size={14} className="animate-spin" />}
              {loading ? "Depositing..." : "Confirm Deposit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
