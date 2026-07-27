import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../../components/layout/Layout";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";
import { getSalesReport } from "../../services/reports/reportsService";

export default function SalesReportPage() {
  const navigate = useNavigate();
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
    dateKey: "invoiceDate",
    dateColumnKey: "invoiceDate",
    amountKeys: ["netValue", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "taxAmount", "netAmount"],
    createRoute: "/user/billing",
    expandable: true,
    actions: { print: true, returnSale: true, edit: true },
    onActionClick: (type, row) => {
      if (type === "edit") {
        navigate("/billing", {
          state: {
            source: "sales-report-edit",
            invoiceId: row.id,
            invoiceNo: row.invoiceNo,
          },
        });
        return;
      }

      if (type === "returnSale") {
        navigate("/billing/return", {
          state: {
            source: "sales-report-return",
            sourceType: "invoice",
            sourceId: row.id,
            sourceNo: row.invoiceNo,
          },
        });
      }
    },
  };

  return <ReportListPage config={config} />;
}
