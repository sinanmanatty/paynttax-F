import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";
import { getReportErrorMessage, getSalesReport } from "../../services/reports/reportsService";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const reportPaymentStatus = (row: any) => {
  const status = String(row?.paymentStatus || row?.status || "").trim().toLowerCase();
  const payMode = String(row?.payMode || "").trim().toUpperCase();

  if (status === "paid" || status === "posted" || status === "cancelled") {
    return status.toUpperCase();
  }
  if (payMode && payMode !== "CREDIT" && payMode !== "CREDIT SALE") {
    return "PAID";
  }
  return status ? status.toUpperCase() : "-";
};

const normalizeSalesRows = (rows: any[]) =>
  rows.map((row) => ({
    ...row,
    paymentStatus: reportPaymentStatus(row),
    status: reportPaymentStatus(row),
  }));

export default function SalesReportPage() {
  const navigate = useNavigate();
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSalesReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    getSalesReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(Array.isArray(rows) ? normalizeSalesRows(rows) : []))
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load sales report"));
      })
  };

  useEffect(() => {
    loadSalesReport(initialFilters);
  }, [initialFilters]);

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
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadSalesReport,
    errorMessage,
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
