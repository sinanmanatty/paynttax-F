import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";
import { getLedgerReport } from "../../services/reports/reportsService";

export default function LedgerReportPage() {
  const location = useLocation();
  const routeState = location.state as
    | { ledgerName?: string; fromDate?: string; toDate?: string; source?: string }
    | null;
  const query = new URLSearchParams(location.search);
  const selectedLedger = query.get("ledger") || routeState?.ledgerName || "";
  const selectedFromDate = query.get("from_date") || routeState?.fromDate || "";
  const selectedToDate = query.get("to_date") || routeState?.toDate || "";
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLedgerReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLoading(true);
    getLedgerReport({
      from_date: filters?.fromDate || selectedFromDate || undefined,
      to_date: filters?.toDate || selectedToDate || undefined,
      ledger_name: selectedLedger || undefined,
    })
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLedgerReport();
  }, [selectedLedger, selectedFromDate, selectedToDate]);

  if (loading) return <Layout>Loading ledger report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "ledger_report",
    title: "Ledger Report",
    docNo: selectedLedger || undefined,
    subtitle: selectedLedger ? `Ledger entries for ${selectedLedger}` : "Ledger debit and credit summary",
    subtitleSingle: "Selected ledger entry",
    columns: ledgerReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["debit", "credit"],
    totalKeys: ["debit", "credit"],
    actions: { print: true },
    serverDateFilter: true,
    onFilterChange: loadLedgerReport,
  };

  return <ReportListPage config={config} />;
}
