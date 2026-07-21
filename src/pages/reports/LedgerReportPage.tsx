import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";
import { getLedgerReport } from "../../services/reports/reportsService";

export default function LedgerReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLedgerReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading ledger report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "ledger_report",
    title: "Ledger Report",
    subtitle: "Ledger debit and credit summary",
    subtitleSingle: "Selected ledger entry",
    columns: ledgerReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["debit", "credit"],
    totalKeys: ["debit", "credit"],
    expandable: true,
    actions: { print: true, delete: true },
  };

  return <ReportListPage config={config} />;
}