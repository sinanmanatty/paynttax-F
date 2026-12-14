import { useEffect, useState, useCallback } from "react";
import {
  Calendar,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  FileText,
  Lock,
  RefreshCw,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import { useAuthStore } from "../../store/authStore";
import {
  getPeriodicCloseStatus,
  postPeriodicClose,
  cancelPeriodicClose,
  getPeriodicCloseHistory,
  type PeriodicCloseStatusData,
  type PeriodicCloseVoucher,
} from "../../services/accounting/periodicCloseService";
import { currencyMark, currencySign, numberLocale } from "../../utils/currency";
import { moneyDigits, paymentSlack } from "../../utils/money";

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const today = () => formatLocalDate(new Date());

const money = (val: number | undefined | null) =>
  Number(val || 0).toLocaleString(numberLocale(), moneyDigits());

export default function PeriodicInventoryClosePage() {
  const [asOfDate, setAsOfDate] = useState(today());
  const [statusData, setStatusData] = useState<PeriodicCloseStatusData | null>(null);
  const [history, setHistory] = useState<PeriodicCloseVoucher[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [narration, setNarration] = useState("");
  const [reversingVoucherId, setReversingVoucherId] = useState<number | null>(null);

  const loadData = useCallback(async (dateStr: string) => {
    setLoading(true);
    try {
      const [statusRes, historyRes] = await Promise.all([
        getPeriodicCloseStatus(dateStr),
        getPeriodicCloseHistory(),
      ]);
      if (statusRes.data?.success) {
        setStatusData(statusRes.data.data);
      }
      if (historyRes.data?.success) {
        setHistory(historyRes.data.data);
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || "Failed to load closing status";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // "" while the date is cleared or half typed; a future period cannot be closed.
    if (!asOfDate || asOfDate > today()) return;
    loadData(asOfDate);
  }, [asOfDate, loadData]);

  const handlePostClose = async () => {
    if (!confirmChecked) {
      toast.error("Please confirm that the inventory valuation is verified.");
      return;
    }
    setActionLoading(true);
    try {
      const res = await postPeriodicClose({
        as_of: asOfDate,
        narration: narration.trim() || undefined,
        confirmed: true,
      });
      if (res.data?.success) {
        toast.success(res.data.message || "Period closed successfully");
        setShowConfirmModal(false);
        setConfirmChecked(false);
        setNarration("");
        loadData(asOfDate);
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || "Failed to post periodic close";
      toast.error(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReverseClose = async (voucherId: number) => {
    if (!window.confirm(`Are you sure you want to reverse periodic close voucher #${voucherId}?`)) {
      return;
    }
    setReversingVoucherId(voucherId);
    try {
      const res = await cancelPeriodicClose(voucherId);
      if (res.data?.success) {
        toast.success("Closing voucher reversed successfully");
        loadData(asOfDate);
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || "Failed to reverse closing voucher";
      toast.error(msg);
    } finally {
      setReversingVoucherId(null);
    }
  };

  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions) || [];
  const hasElevatedClosingAuthority =
    role === "admin" ||
    role === "administrator" ||
    role === "superAdmin" ||
    permissions.includes("ACCOUNTS");

  const isPerpetual = statusData?.accounting_model === "perpetual";
  const isPostClose = statusData?.status === "POST_CLOSE";
  const isInvalidated = statusData?.status === "INVALIDATED" || Boolean(statusData?.is_invalidated);
  const hasBlockers = Boolean(statusData?.blocking_exceptions && statusData.blocking_exceptions.length > 0);

  return (
    <Layout>
      <Breadcrumb type="journal" label="Periodic Inventory Close" />
      <ModuleTabs type="accounting" />

      <MineWhiteBody>
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <FileText className="h-6 w-6 text-[#0146AD]" />
              Periodic Inventory Closing
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Controlled period-end physical stock valuation and General Ledger Inventory Asset reconciliation.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5">
              <Calendar className="h-4 w-4 text-slate-500" />
              <label htmlFor="asOfInput" className="text-xs font-semibold text-slate-600">
                Accounting Period:
              </label>
              <input
                id="asOfInput"
                type="date"
                value={asOfDate}
                max={today()}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="bg-transparent text-sm font-medium text-slate-800 outline-none cursor-pointer"
              />
            </div>

            <button
              onClick={() => loadData(asOfDate)}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition"
              title="Refresh Status"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Read-Only Notice for Journal Users */}
        {!hasElevatedClosingAuthority && (
          <div className="mb-6 p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-start gap-3">
            <Lock className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-blue-800">
                Inspection Mode (Read-Only)
              </h3>
              <p className="text-xs text-blue-700 mt-1">
                You have view access to periodic close status. Elevated ACCOUNTS permission or Administrator role is required to post period closes or cancel closing vouchers.
              </p>
            </div>
          </div>
        )}

        {/* Invalidated Warning Banner */}
        {isInvalidated && (
          <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-rose-800">
                Periodic Close Invalidated by Subsequent Stock Movements
              </h3>
              <p className="text-xs text-rose-700 mt-1">
                A periodic close voucher exists for this period, but physical stock valuation ({currencySign()}{money(statusData?.physical_valuation)}) drifts from GL Inventory Asset ({currencySign()}{money(statusData?.gl_inventory_asset)}) by {currencySign()}{money(statusData?.unposted_difference)}. Re-closing this period will bring the General Ledger in sync.
              </p>
            </div>
          </div>
        )}

        {/* Perpetual Warning Banner */}
        {isPerpetual && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-amber-800">
                Perpetual Inventory Mode Active
              </h3>
              <p className="text-xs text-amber-700 mt-1">
                This tenant uses the Perpetual Inventory Accounting model. Real-time cost-of-goods-sold (COGS) and inventory asset tracking are automated on every transaction. Periodic manual closing adjustments are prohibited.
              </p>
            </div>
          </div>
        )}

        {/* Valuation Diagnostic Cards */}
        {statusData && !isPerpetual && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* Status Badge */}
              <div className="p-4 rounded-xl border bg-white shadow-sm flex flex-col justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Period Status
                </span>
                <div className="mt-2 flex items-center gap-2">
                  {isInvalidated ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      INVALIDATED (Drift)
                    </span>
                  ) : isPostClose ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      POST_CLOSE (Closed)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      PRE_CLOSE (Pending)
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 mt-2">
                  As of {asOfDate}
                </span>
              </div>

              {/* Physical Inventory Valuation */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Physical Stock Valuation
                </span>
                <div className="mt-2 text-2xl font-bold text-slate-800">
                  {currencySign()}{money(statusData.physical_valuation)}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Weighted MWA verified stock
                </span>
              </div>

              {/* Current GL Inventory Asset */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Current GL Inventory Asset
                </span>
                <div className="mt-2 text-2xl font-bold text-slate-800">
                  {currencySign()}{money(statusData.gl_inventory_asset)}
                </div>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  General Ledger signed balance
                </span>
              </div>

              {/* Proposed Adjustment */}
              <div className={`p-4 rounded-xl border shadow-sm ${
                Math.abs(statusData.unposted_difference) < paymentSlack()
                  ? "bg-emerald-50/50 border-emerald-200"
                  : "bg-blue-50/50 border-blue-200"
              }`}>
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Proposed Adjustment
                </span>
                <div className={`mt-2 text-2xl font-bold ${
                  Math.abs(statusData.unposted_difference) < paymentSlack() ? "text-emerald-700" : "text-[#0146AD]"
                }`}>
                  {statusData.unposted_difference >= 0 ? "+" : ""}
                  {currencySign()}{money(statusData.unposted_difference)}
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {statusData.unposted_difference > 0
                    ? "Dr Inventory Asset / Cr Closing Stock"
                    : statusData.unposted_difference < 0
                    ? "Dr Closing Stock / Cr Inventory Asset"
                    : "Fully Reconciled (No adjustment needed)"}
                </span>
              </div>
            </div>

            {/* Blockers alert if any */}
            {hasBlockers && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  Valuation Blockers Detected
                </h4>
                <p className="text-xs text-red-700 mt-1">
                  Periodic inventory close cannot be posted until unprovable stock exceptions are resolved:
                </p>
                <ul className="list-disc list-inside mt-2 text-xs text-red-700 space-y-1">
                  {statusData.blocking_exceptions.map((ex, idx) => (
                    <li key={idx}>
                      <span className="font-semibold">{ex.kind}</span>
                      {ex.product_name ? ` on ${ex.product_name}` : ""}
                      {ex.message ? `: ${ex.message}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <h4 className="text-sm font-semibold text-slate-800">
                  {isPostClose
                    ? "Period Closing Active"
                    : hasBlockers || !statusData.is_eligible_for_close
                      ? "Period Cannot Be Closed Yet"
                      : "Ready to Close Period"}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isPostClose
                    ? "A periodic inventory close voucher has already reconciled this period's stock valuation."
                    : hasBlockers || !statusData.is_eligible_for_close
                      ? "Resolve the issues shown above before closing this period."
                      : "Posting will acquire an exclusive concurrency lock and record the balancing voucher."}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {!isPostClose && (
                  <button
                    onClick={() => {
                      setConfirmChecked(false);
                      setShowConfirmModal(true);
                    }}
                    disabled={!hasElevatedClosingAuthority || hasBlockers || !statusData.is_eligible_for_close || loading}
                    title={!hasElevatedClosingAuthority ? "Admin or ACCOUNTS permission required to post close" : undefined}
                    className="flex items-center gap-2 px-4 py-2 bg-[#0146AD] hover:bg-[#00388A] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-lg shadow-sm transition"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Close Accounting Period</span>
                  </button>
                )}

                {isPostClose && statusData.active_voucher && (
                  <button
                    onClick={() => handleReverseClose(statusData.active_voucher!.id)}
                    disabled={!hasElevatedClosingAuthority || reversingVoucherId === statusData.active_voucher.id}
                    title={!hasElevatedClosingAuthority ? "Admin or ACCOUNTS permission required to reverse close" : undefined}
                    className="flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-lg shadow-sm transition"
                  >
                    <RotateCcw className={`h-4 w-4 ${reversingVoucherId ? "animate-spin" : ""}`} />
                    <span>Reverse Closing Voucher</span>
                  </button>
                )}
              </div>
            </div>

            {/* Active Voucher Detail Display */}
            {statusData.active_voucher && (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#0146AD]" />
                    <span className="font-bold text-sm text-slate-800">
                      Active Closing Voucher: {statusData.active_voucher.voucher_no}
                    </span>
                    <span className="text-xs px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold">
                      {statusData.active_voucher.status}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    Dated {statusData.active_voucher.voucher_date?.split("T")[0]}
                  </span>
                </div>
                <div className="p-4">
                  <p className="text-xs text-slate-600 italic mb-3">
                    {statusData.active_voucher.narration}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="rt-cards w-full text-xs text-left">
                      <thead className="bg-slate-100 text-slate-700 uppercase">
                        <tr>
                          <th className="px-3 py-2">Ledger</th>
                          <th className="px-3 py-2 text-center">Entry</th>
                          <th className="px-3 py-2 text-right">Debit ({currencyMark()})</th>
                          <th className="px-3 py-2 text-right">Credit ({currencyMark()})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {statusData.active_voucher.lines.map((l) => (
                          <tr key={l.id}>
                            <td className="px-3 py-2 font-medium text-slate-800">{l.ledger_name}</td>
                            <td className="px-3 py-2 text-center font-bold text-slate-600">{l.entry_type}</td>
                            <td className="px-3 py-2 text-right">{l.debit_amount ? money(l.debit_amount) : "-"}</td>
                            <td className="px-3 py-2 text-right">{l.credit_amount ? money(l.credit_amount) : "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Closing History */}
            <div className="mt-8">
              <h3 className="text-base font-bold text-slate-800 mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-600" />
                Periodic Closing History
              </h3>
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                {history.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    No periodic closing vouchers recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="rt-cards w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5">Voucher No</th>
                          <th className="px-3 py-2.5">Date</th>
                          <th className="px-3 py-2.5">Type</th>
                          <th className="px-3 py-2.5">Amount ({currencyMark()})</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5">Narration</th>
                          <th className="px-3 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {history.map((h) => (
                          <tr key={h.id} className="hover:bg-slate-50/50">
                            <td className="px-3 py-2.5 font-semibold text-slate-800">{h.voucher_no}</td>
                            <td className="px-3 py-2.5 text-slate-600">{h.voucher_date?.split("T")[0]}</td>
                            <td className="px-3 py-2.5 text-slate-600">{h.voucher_type}</td>
                            <td className="px-3 py-2.5 font-medium text-slate-800">{money(h.grand_total)}</td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  h.status === "posted"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {h.status}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-slate-500 max-w-xs truncate">{h.narration || "-"}</td>
                            <td className="px-3 py-2.5 text-right">
                              {h.status === "posted" && !h.is_reversal && (
                                <button
                                  onClick={() => handleReverseClose(h.id)}
                                  disabled={reversingVoucherId === h.id}
                                  className="text-rose-600 hover:text-rose-800 font-semibold inline-flex items-center gap-1 text-[11px]"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Reverse
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal */}
        {showConfirmModal && statusData && (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-100 space-y-4">
              <div className="flex items-center gap-3 text-slate-800">
                <div className="p-2.5 bg-blue-50 text-[#0146AD] rounded-xl">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Confirm Periodic Close
                  </h3>
                  <p className="text-xs text-slate-500">
                    Accounting Period ending {asOfDate}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-200 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Physical Stock Valuation:</span>
                  <span className="font-semibold text-slate-800">{currencySign()}{money(statusData.physical_valuation)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Current GL Inventory Asset:</span>
                  <span className="font-semibold text-slate-800">{currencySign()}{money(statusData.gl_inventory_asset)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-600 font-medium">Net GL Adjustment:</span>
                  <span className="font-bold text-[#0146AD]">
                    {statusData.unposted_difference >= 0 ? "+" : ""}
                    {currencySign()}{money(statusData.unposted_difference)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Closing Narration (Optional)
                </label>
                <input
                  type="text"
                  placeholder={`Periodic close as of ${asOfDate}`}
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg outline-none focus:border-[#0146AD]"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 select-none pt-1">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded text-[#0146AD] focus:ring-[#0146AD]"
                />
                <span>
                  I confirm that physical stock and purchase entries for this period are complete, and authorize posting this closing adjustment to the General Ledger.
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowConfirmModal(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePostClose}
                  disabled={!confirmChecked || actionLoading}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#0146AD] hover:bg-[#00388A] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg shadow-sm transition"
                >
                  {actionLoading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <ArrowRight className="h-3.5 w-3.5" />}
                  <span>Confirm & Post Close</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </MineWhiteBody>
    </Layout>
  );
}
