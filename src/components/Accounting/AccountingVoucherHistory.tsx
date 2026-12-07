import { useCallback, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import toast from "react-hot-toast";

import PrinterTypeDialog from "../print/PrinterTypeDialog";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import { usePrintModal } from "../../context/PrintModalContext";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";
import { fetchCompanyProfile } from "../../utils/printCompanyProfile";
import {
  buildSavedVoucherPrintSnapshot,
  voucherTitle,
  type BankDetailsOption,
  type VoucherKind,
} from "../../utils/voucherReprint";
import { printableDate } from "../../utils/savedInvoicePrint";
import {
  cancelAccountingVoucher,
  getAccountingVoucherById,
  getAccountingVouchers,
  type AccountingVoucherRecord,
} from "../../services/accounting/voucherService";
import { getBanks } from "../../services/creations/bankService";
import { formatMoney } from "../../utils/currency";

const thClass = "border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-gray-500";
const tdClass = "border border-slate-200 px-3 py-2 text-xs text-[#102c57]";

const errorText = (err: any, fallback: string) => {
  const detail = err?.response?.data?.detail ?? err?.response?.data?.message;
  return typeof detail === "string" ? detail : fallback;
};

const names = (v: AccountingVoucherRecord, entry: "Debit" | "Credit") =>
  (Array.isArray(v.lines) ? v.lines : [])
    .filter((l) => l.entry_type === entry)
    .map((l) => l.ledger_name)
    .filter(Boolean)
    .join(", ") || "-";

/**
 * Reusable history component for Journal, Receipt, Payment, and Contra vouchers.
 * Displays saved vouchers with status and supports:
 * 1. Read-only reprinting via PrintRenderer (respecting Print Settings & PrinterTypeDialog).
 * 2. Voucher reversal/cancellation ONLY for Contra vouchers (preserved existing functionality).
 *    Journal, Receipt, and Payment histories remain strictly read-only reprinting.
 */
export default function AccountingVoucherHistory({
  voucherType,
  refreshKey = 0,
  allowCancel,
}: {
  voucherType: VoucherKind;
  refreshKey?: number;
  allowCancel?: boolean;
}) {
  const { openPrintForm } = usePrintModal();
  const [vouchers, setVouchers] = useState<AccountingVoucherRecord[]>([]);
  const [banks, setBanks] = useState<BankDetailsOption[]>([]);
  const [printVoucher, setPrintVoucher] = useState<AccountingVoucherRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AccountingVoucherRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const isContra = voucherType === "contra";
  const canCancel = allowCancel ?? isContra;

  const load = useCallback(async () => {
    try {
      const [vouchersRes, banksRes] = await Promise.all([
        getAccountingVouchers(voucherType),
        getBanks().catch(() => null),
      ]);
      setVouchers(getResponseList<AccountingVoucherRecord>(vouchersRes));
      setBanks(banksRes ? getResponseList<BankDetailsOption>(banksRes) : []);
    } catch {
      setVouchers([]);
      setBanks([]);
    }
  }, [voucherType]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handlePrint = async (printMode: PrintMode) => {
    let voucher = printVoucher;
    setPrintVoucher(null);
    if (!voucher) return;

    try {
      // Ensure lines are present; fall back to detail endpoint if necessary
      if (!Array.isArray(voucher.lines) || voucher.lines.length === 0) {
        const detailRes = await getAccountingVoucherById(voucher.id);
        voucher = getResponseObject<AccountingVoucherRecord>(detailRes, voucher);
      }

      const profile = await fetchCompanyProfile();
      const snapshot = buildSavedVoucherPrintSnapshot(voucher, profile, banks);
      openPrintForm("voucher", {
        ...snapshot,
        _printMode: printMode,
      });
    } catch {
      toast.error("Failed to prepare print");
    }
  };

  const confirmCancel = async () => {
    if (!canCancel || !cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelAccountingVoucher(cancelTarget.id);
      toast.success(`Voucher ${cancelTarget.voucher_no} cancelled`);
    } catch (err: any) {
      toast.error(errorText(err, "Failed to cancel voucher"));
    } finally {
      setCancelling(false);
      setCancelTarget(null);
      load();
    }
  };

  const title = `${voucherTitle(voucherType)} History`;

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-bold uppercase text-[#102c57]">{title}</h3>
      <div className="overflow-x-auto">
        <table className="rt-cards w-full min-w-[760px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-slate-100">
              <th className={thClass}>Date</th>
              <th className={thClass}>Voucher No</th>
              <th className={thClass}>Reference</th>
              <th className={thClass}>Debit</th>
              <th className={thClass}>Credit</th>
              <th className={`${thClass} text-right`}>Amount</th>
              <th className={thClass}>Status</th>
              <th className={thClass}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-xs text-slate-500">
                  No saved vouchers
                </td>
              </tr>
            ) : (
              vouchers.map((v) => {
                const reversed = String(v.status || "").toLowerCase() === "reversed";
                const ref = v.cheque_number
                  ? `Chq #${v.cheque_number}`
                  : v.ref_no || "-";
                const currency = v.currency ? `${v.currency} ` : "";
                const total = formatMoney(Number(v.grand_total || v.debit_total || v.credit_total || 0));

                return (
                  <tr key={v.id}>
                    <td className={tdClass}>{printableDate(v.voucher_date)}</td>
                    <td className={tdClass}>{v.voucher_no}</td>
                    <td className={tdClass}>{ref}</td>
                    <td className={tdClass}>{names(v, "Debit")}</td>
                    <td className={tdClass}>{names(v, "Credit")}</td>
                    <td className={`${tdClass} text-right`}>{`${currency}${total}`}</td>
                    <td className={tdClass}>
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          reversed ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
                        }`}
                      >
                        {reversed ? "Reversed" : v.status || "Posted"}
                      </span>
                    </td>
                    <td className={tdClass}>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Print ${v.voucher_no}`}
                          title="Print"
                          onClick={() => setPrintVoucher(v)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded border border-slate-300 text-[#0b74c4] hover:bg-slate-50"
                        >
                          <Printer size={14} />
                        </button>
                        {canCancel && !reversed && (
                          <button
                            type="button"
                            className="text-xs font-semibold text-red-600 hover:underline"
                            onClick={() => setCancelTarget(v)}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <PrinterTypeDialog
        open={Boolean(printVoucher)}
        onClose={() => setPrintVoucher(null)}
        onSelect={handlePrint}
      />

      {canCancel && (
        <DeleteConfirmPopup
          open={Boolean(cancelTarget)}
          title="Cancel Voucher"
          message={
            cancelTarget
              ? `Cancel ${voucherType} voucher ${cancelTarget.voucher_no}? A reversing entry will be posted; the original stays on record.`
              : ""
          }
          confirmLoading={cancelling}
          onClose={() => !cancelling && setCancelTarget(null)}
          onConfirm={confirmCancel}
        />
      )}
    </div>
  );
}
