import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { getTaxReport } from "../../services/reports/reportsService";

export default function TaxReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTaxReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLoading(true);
    getTaxReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTaxReport();
  }, []);

  if (loading) return <Layout>Loading tax report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "tax_report",
    title: "Tax Report",
    subtitle: "Tax calculation summary",
    subtitleSingle: "Selected tax report entry",
    columns: taxReportColumns,
    data,
    dateKey: "date",
    dateColumnKey: "date",
    amountKeys: ["taxableAmount", "taxAmount", "netAmount"],
    numberKeys: ["taxPercent"],
    totalKeys: ["taxableAmount", "taxAmount", "netAmount"],
    actions: { print: true },
    serverDateFilter: true,
    onFilterChange: loadTaxReport,
  };

  return <ReportListPage config={config} />;
}
