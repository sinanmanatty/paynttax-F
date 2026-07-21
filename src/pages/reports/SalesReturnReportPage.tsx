import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReturnReportColumns } from "../../components/columns/salesReturnReportColumns";
import { getSalesReturnReport } from "../../services/reports/reportsService";

export default function SalesReturnReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSalesReturnReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading sales return report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "sales_return_report",
    title: "Sales Return Report",
    subtitle: "Sales return transaction summary",
    subtitleSingle: "Selected sales return transaction",
    columns: salesReturnReportColumns,
    data,
    dateKey: "salesReturnDate",
    dateColumnKey: "salesReturnDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    createRoute: "/user/billing/return",
    expandable: true,
    actions: { print: true, delete: true },
  };

  return <ReportListPage config={config} />;
}