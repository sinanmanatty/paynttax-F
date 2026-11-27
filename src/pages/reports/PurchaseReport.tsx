import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import toast from "react-hot-toast";
import { getPurchaseReport, getReportErrorMessage } from "../../services/reports/reportsService";
import { cancelPurchase } from "../../services/inventory/purchaseService";
import { canWrite } from "../../utils/permissionAliases";
import { useAuthStore } from "../../store/authStore";
// @ts-ignore Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function PurchaseReportPage() {
  const tenantId = useAuthStore((state) => state.userId);
  const role = useAuthStore((state) => state.role);
  const permissions = useAuthStore((state) => state.permissions);
  const canCancelPurchase = canWrite(role, permissions, "PURCHASE");
  const [cancelTarget, setCancelTarget] = useState<any | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  const requestId = useRef(0);
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Last date range the user applied: a branch switch reloads THAT range, never silently falls back to today.
  const appliedFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadPurchaseReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    appliedFilters.current = filters ?? null;
    const current = ++requestId.current;
    setErrorMessage(null);
    setData([]);
    setLoading(true);
    getPurchaseReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, selectedScope)
      .then((rows) => { if (current === requestId.current) setData(Array.isArray(rows) ? rows : []); })
      .catch((error) => {
        if (current !== requestId.current) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load purchase report"));
      })
      .finally(() => { if (current === requestId.current) setLoading(false); });
  };

  useEffect(() => {
    loadPurchaseReport(appliedFilters.current);
  }, [selectedScope]);

  const config: ReportPageConfig = {
    breadcrumbType: "purchase_report",
    title: "Purchase Report",
    subtitle: selectedScope === "all"
      ? "All branches"
      : "Selected branch",
    subtitleSingle: "Selected purchase transaction",
    columns: purchaseReportColumns,
    data: data.map((row) => ({
      ...row,
      isCancelled: String(row.status ?? "").toLowerCase() === "cancelled",
      canCancel: canCancelPurchase && String(row.status ?? "").toLowerCase() === "posted",
    })),
    dateKey: "purchaseDate",
    dateColumnKey: "purchaseDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadPurchaseReport,
    loading,
    loadingMessage: "Loading purchase report...",
    errorMessage,
    filtersSlot: <AdminBranchSelector />,
    createRoute: "/user/inventory/purchase",
    expandable: true,
    actions: { print: true, returnSale: true, edit: true, cancel: canCancelPurchase },
    onActionClick: (type, row) => {
      if (type === "cancel") {
        setCancelTarget(row);
        return;
      }
      if (type === "edit") {
        navigate("/inventory/purchase", {
          state: {
            source: "purchase-report-edit",
            purchaseId: row.id,
            purchaseNo: row.purchaseNo,
          },
        });
        return;
      }

      if (type === "returnSale") {
        navigate("/inventory/purchase-return", {
          state: {
            source: "purchase-report-return",
            purchaseId: row.id,
            purchaseNo: row.purchaseNo,
          },
        });
      }
    },
  };

  const confirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelPurchase(cancelTarget.id);
      toast.success("Purchase cancelled");
      setCancelTarget(null);
      loadPurchaseReport(appliedFilters.current);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      toast.error(typeof detail === "string" ? detail : "Failed to cancel purchase");
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <ReportListPage config={config} />
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
            <h2 className="text-base font-semibold text-gray-900">Cancel purchase?</h2>
            <p className="mt-2 text-sm text-gray-600">
              {cancelTarget.purchaseNo || `#${cancelTarget.id}`} will be reversed: stock and the supplier balance
              go back. This cannot be undone.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded border px-3 py-1.5 text-sm" disabled={cancelling}
                onClick={() => setCancelTarget(null)}>Keep</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1.5 text-sm text-white" disabled={cancelling}
                onClick={confirmCancel}>{cancelling ? "Cancelling..." : "Cancel purchase"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
