import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import { getPurchaseReport, getReportErrorMessage } from "../../services/reports/reportsService";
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
    data,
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
    actions: { print: true, returnSale: true, edit: true },
    onActionClick: (type, row) => {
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

  return <ReportListPage config={config} />;
}
