import { useEffect, useState } from "react";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { getPurchaseReturnReport } from "../../services/reports/reportsService";

export default function PurchaseReturnReportPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPurchaseReturnReport()
      .then(setData)
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout>Loading purchase return report...</Layout>;

  const config: ReportPageConfig = {
    breadcrumbType: "purchase_return_report",
    title: "Purchase Return Report",
    subtitle: "Purchase return transaction summary",
    subtitleSingle: "Selected purchase return transaction",
    columns: purchaseReturnReportColumns,
    data,
    dateKey: "purchaseReturnDate",
    dateColumnKey: "purchaseReturnDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    createRoute: "/inventory/purchase-return",
    expandable: true,
    actions: { print: true, edit: true, delete: true },
  };

  return <ReportListPage config={config} />;
}