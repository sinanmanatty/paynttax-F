import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import branchReportColumns from "../../components/columns/branchReportColumns";
import { getBranchReport, getReportErrorMessage } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function BranchReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadBranchReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getBranchReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load branch report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBranchReport(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "branch_report",
    title: "Branch Report",
    subtitle: "Branch activity report",
    subtitleSingle: "Selected branch report entry",
    columns: branchReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["totalSales", "totalReturns", "netSales"],
    numberKeys: ["invoiceCount", "salesReturnCount"],
    totalKeys: ["invoiceCount", "salesReturnCount", "totalSales", "totalReturns", "netSales"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadBranchReport,
    actions: { print: true },
    loading,
    loadingMessage: "Loading branch report...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
