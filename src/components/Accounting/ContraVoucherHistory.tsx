import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import DeleteConfirmPopup from "../common/DeleteConfirmPopup";
import { getResponseList } from "../../utils/apiResponse";
import {
  cancelAccountingVoucher,
  getAccountingVouchers,
  type AccountingVoucherRecord,
} from "../../services/accounting/voucherService";

const thClass = "border border-slate-200 px-3 py-2 text-left text-xs font-semibold text-gray-500";
const tdClass = "border border-slate-200 px-3 py-2 text-xs text-[#102c57]";

const errorText = (err: any, fallback: string) => {
  const detail = err?.response?.data?.detail ?? err?.response?.data?.message;
  return typeof detail === "string" ? detail : fallback;
};

const names = (v: AccountingVoucherRecord, entry: "Debit" | "Credit") =>
  v.lines.filter((l) => l.entry_type === entry).map((l) => l.ledger_name).join(", ") || "-";

/** Contra voucher history: Posted/Reversed status + confirmed cancellation. */
export default function ContraVoucherHistory({ refreshKey }: { refreshKey: number }) {
  const [vouchers, setVouchers] = useState<AccountingVoucherRecord[]>([]);
  const [target, setTarget] = useState<AccountingVoucherRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getAccountingVouchers("contra");
      setVouchers(getResponseList<AccountingVoucherRecord>(res));
    } catch {
      setVouchers([]);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const confirmCancel = async () => {
    if (!target || cancelling) return;
    setCancelling(true);
    try {
      await cancelAccountingVoucher(target.id);
      toast.success(`Voucher ${target.voucher_no} cancelled`);
    } catch (err: any) {
      toast.error(errorText(err, "Failed to cancel voucher"));
    } finally {
      setCancelling(false);
      setTarget(null);
      load();
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="mb-3 text-sm font-bold uppercase text-[#102c57]">Contra Voucher History</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse border border-slate-200">
          <thead>
            <tr className="bg-slate-100">
              {["Date", "Voucher No", "Debit", "Credit", "Amount", "Status", ""].map((h) => (
                <th key={h} className={thClass}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vouchers.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-500">No contra vouchers yet</td></tr>
            )}
            {vouchers.map((v) => {
              const reversed = v.status === "reversed";
              return (
                <tr key={v.id}>
                  <td className={tdClass}>{v.voucher_date ? new Date(v.voucher_date).toLocaleDateString() : "-"}</td>
                  <td className={tdClass}>{v.voucher_no}</td>
                  <td className={tdClass}>{names(v, "Debit")}</td>
                  <td className={tdClass}>{names(v, "Credit")}</td>
                  <td className={`${tdClass} text-right`}>{Number(v.grand_total || 0).toFixed(2)}</td>
                  <td className={tdClass}>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      reversed ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                      {reversed ? "Reversed" : "Posted"}
                    </span>
                  </td>
                  <td className={`${tdClass} text-center`}>
                    {!reversed && (
                      <button type="button" className="text-xs font-semibold text-red-600 hover:underline"
                        onClick={() => setTarget(v)}>Cancel</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <DeleteConfirmPopup
        open={!!target}
        title="Cancel Voucher"
        message={target
          ? `Cancel contra voucher ${target.voucher_no}? A reversing entry will be posted; the original stays on record.`
          : ""}
        confirmLoading={cancelling}
        onClose={() => !cancelling && setTarget(null)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
