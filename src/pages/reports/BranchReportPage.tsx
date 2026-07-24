import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import branchReportColumns from "../../components/columns/branchReportColumns";
import { getBranchReport } from "../../services/reports/reportsService";

export default function BranchReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getBranchReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading branch report...</Layout>;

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
    actions: { print: true },
  };

  return <ReportListPage config={config} />;
}
