import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { getTaxReport } from "../../services/reports/reportsService";

export default function TaxReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTaxReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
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
    amountKeys: ["taxAmount", "netAmount"],
    numberKeys: ["taxPercent"],
    totalKeys: ["taxPercent", "taxAmount", "netAmount"],
    expandable: true,
    actions: { print: true, delete: true },
  };

  return <ReportListPage config={config} />;
}