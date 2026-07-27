import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { getPurchaseReturnReport } from "../../services/reports/reportsService";

export default function PurchaseReturnReportPage() {
  const navigate = useNavigate();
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
    actions: { print: true, returnSale: true, edit: true },
    onActionClick: (type, row) => {
      if (type === "edit" || type === "returnSale") {
        navigate("/inventory/purchase-return", {
          state: {
            source: "purchase-return-report-open",
            returnId: row.id,
            returnNo: row.purchaseReturnNo,
          },
        });
      }
    },
  };

  return <ReportListPage config={config} />;
}
