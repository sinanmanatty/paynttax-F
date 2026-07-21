import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import { getPurchaseReport } from "../../services/reports/reportsService";

export default function PurchaseReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPurchaseReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading purchase report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "purchase_report",
    title: "Purchase Report",
    subtitle: "Purchase transaction summary",
    subtitleSingle: "Selected purchase transaction",
    columns: purchaseReportColumns,
    data,
    dateKey: "purchaseDate",
    dateColumnKey: "purchaseDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    createRoute: "/user/inventory/purchase",
    expandable: true,
    actions: { print: true, edit: true},
  };

  return <ReportListPage config={config} />;
}