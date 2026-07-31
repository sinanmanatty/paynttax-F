import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { getPurchaseReturnReport, getReportErrorMessage } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function PurchaseReturnReportPage() {
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadPurchaseReturnReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getPurchaseReturnReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then(setData)
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load purchase return report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPurchaseReturnReport(initialFilters);
  }, [initialFilters]);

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
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadPurchaseReturnReport,
    loading,
    loadingMessage: "Loading purchase return report...",
    errorMessage,
    createRoute: "/inventory/purchase-return",
    expandable: true,
    actions: { print: true, edit: true },
    onActionClick: (type, row) => {
      if (type === "edit") {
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
