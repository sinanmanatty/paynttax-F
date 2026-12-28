import { useEffect, useRef, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { branchColumnsFor } from "../../components/columns/branchReportColumns";
import { getBranchReport, getReportErrorMessage } from "../../services/reports/reportsService";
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

export default function BranchReportPage() {
  const tenantId = useAuthStore((state) => state.userId);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestId = useRef(0);

  // Last date range the user applied: a branch switch reloads THAT range, never silently falls back to today.
  const appliedFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadBranchReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    appliedFilters.current = filters ?? null;
    const current = ++requestId.current;
    setErrorMessage(null);
    setData([]);
    setLoading(true);
    getBranchReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, selectedScope)
      .then((rows) => { if (current === requestId.current) setData(rows); })
      .catch((error) => {
        if (current !== requestId.current) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load branch report"));
      })
      .finally(() => { if (current === requestId.current) setLoading(false); });
  };

  useEffect(() => {
    loadBranchReport(appliedFilters.current);
  }, [selectedScope]);

  const config: ReportPageConfig = {
    breadcrumbType: "branch_report",
    title: "Branch Report",
    subtitle: "Branch activity report",
    subtitleSingle: "Selected branch report entry",
    columns: branchColumnsFor(data),
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["totalSales", "totalReturns", "netSales", "collectedFees"],
    numberKeys: ["invoiceCount", "salesReturnCount"],
    totalKeys: ["invoiceCount", "salesReturnCount", "totalSales", "totalReturns", "netSales", "collectedFees"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadBranchReport,
    actions: { print: true },
    loading,
    loadingMessage: "Loading branch report...",
    errorMessage,
    filtersSlot: <AdminBranchSelector />,
  };

  return <ReportListPage config={config} />;
}
