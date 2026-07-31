import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import auditReportColumns from "../../components/columns/auditReportColumns";
import AuditReportExpandedDetails from "../../components/reports/AuditReportExpandedDetails";
import { getAuditReport, getReportErrorMessage } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AuditReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAuditReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getAuditReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load audit report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAuditReport(initialFilters);
  }, [initialFilters]);

  const config: ReportPageConfig = {
    breadcrumbType: "audit_report",
    title: "Audit Report",
    subtitle: "Audit activity report",
    subtitleSingle: "Selected audit activity",
    columns: auditReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadAuditReport,
    // Read-only: no per-row print icon / Actions column. Export (header
    // button, filtered-data CSV) is the only export/print affordance here.
    actions: {},
    expandable: true,
    renderExpanded: (row) => <AuditReportExpandedDetails row={row} />,
    loading,
    loadingMessage: "Loading audit report...",
    errorMessage,
  };

  return <ReportListPage config={config} />;
}
