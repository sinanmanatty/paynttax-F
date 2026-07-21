import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";
import { getSalesReport } from "../../services/reports/reportsService";

export default function SalesReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSalesReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading sales report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "sales_report",
    title: "Sales Report",
    subtitle: "Sales transaction summary",
    subtitleSingle: "Selected sales transaction",
    columns: salesReportColumns,
    data,
    dateKey: "salesDate",
    dateColumnKey: "salesDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    createRoute: "/user/billing",
    expandable: true,
    actions: { print: true, edit: true, delete: true },
  };

  return <ReportListPage config={config} />;
}