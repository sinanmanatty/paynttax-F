import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import { getPurchaseReport, getReportErrorMessage } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function PurchaseReportPage() {
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadPurchaseReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getPurchaseReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(Array.isArray(rows) ? rows : []))
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load purchase report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPurchaseReport(initialFilters);
  }, [initialFilters]);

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
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadPurchaseReport,
    loading,
    loadingMessage: "Loading purchase report...",
    errorMessage,
    createRoute: "/user/inventory/purchase",
    expandable: true,
    actions: { print: true, returnSale: true, edit: true },
    onActionClick: (type, row) => {
      if (type === "edit") {
        navigate("/inventory/purchase", {
          state: {
            source: "purchase-report-edit",
            purchaseId: row.id,
            purchaseNo: row.purchaseNo,
          },
        });
        return;
      }

      if (type === "returnSale") {
        navigate("/inventory/purchase-return", {
          state: {
            source: "purchase-report-return",
            purchaseId: row.id,
            purchaseNo: row.purchaseNo,
          },
        });
      }
    },
  };

  return <ReportListPage config={config} />;
}
