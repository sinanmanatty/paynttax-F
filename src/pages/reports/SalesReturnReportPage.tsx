import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesReturnReportColumns } from "../../components/columns/salesReturnReportColumns";
import { getReportErrorMessage, getSalesReturnReport } from "../../services/reports/reportsService";
import InspectSalesReturnModal from "../../components/Billing/InspectSalesReturnModal";
import { useAuthStore } from "../../store/authStore";

const localDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const reportReturnStatus = (row: any) => {
  const status = String(row?.paymentStatus || row?.status || "").trim().toLowerCase();
  const payMode = String(row?.payMode || "").trim().toUpperCase();

  if (status === "refunded" || status === "posted" || status === "cancelled") {
    return status.toUpperCase();
  }
  // "CREDIT" / "CREDIT NOTE" (space) are legacy refund_method values from
  // historical rows; "CREDIT_NOTE" (underscore) is the current backend enum
  // value (schemas/billing/salesReturnSchema.py :: SalesReturnCreate).
  if (payMode && payMode !== "CREDIT" && payMode !== "CREDIT NOTE" && payMode !== "CREDIT_NOTE") {
    return "REFUNDED";
  }
  return status ? status.toUpperCase() : "-";
};

const normalizeSalesReturnRows = (rows: any[]) =>
  rows.map((row) => ({
    ...row,
    paymentStatus: reportReturnStatus(row),
    status: reportReturnStatus(row),
  }));

export default function SalesReturnReportPage() {
  const navigate = useNavigate();
  const canInspectSerializedUnits = useAuthStore((s) => s.businessCategory) === "HYPERMARKET";
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Phase 3E.2 PART 7 -- inspection modal, opened via the "View" action
  // (see config.actions.view / onActionClick below).
  const [inspectReturnId, setInspectReturnId] = useState<number | null>(null);

  const loadSalesReturnReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setErrorMessage(null);
    setLoading(true);
    getSalesReturnReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    })
      .then((rows) => setData(Array.isArray(rows) ? normalizeSalesReturnRows(rows) : []))
      .catch((error) => {
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load sales return report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSalesReturnReport(initialFilters);
  }, [initialFilters]);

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
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadSalesReturnReport,
    loading,
    loadingMessage: "Loading sales return report...",
    errorMessage,
    createRoute: "/user/billing/return",
    expandable: true,
    // Phase 3E.2 PART 7 -- "view" reuses the existing TableActions.view
    // key (same pattern as BankBookReportPage.tsx/CashBookReportPage.tsx)
    // to open the inspection modal for this row's return, alongside its
    // existing expand-for-item-details behavior.
    actions: { print: true, edit: true, view: canInspectSerializedUnits },
    onActionClick: (type, row) => {
      if (type === "edit") {
        if (row?.canEdit === false || row?.isEditLocked) {
          toast.error("This sales return was already edited once and cannot be edited again.");
          return;
        }
        navigate("/billing/return", {
          state: {
            source: "sales-return-report-open",
            returnId: row.id,
            returnNo: row.salesReturnNo,
          },
        });
      }
      if (type === "view") {
        setInspectReturnId(row.id);
      }
    },
  };

  return (
    <>
      <ReportListPage config={config} />
      {canInspectSerializedUnits && (
        <InspectSalesReturnModal
          open={inspectReturnId !== null}
          onClose={() => setInspectReturnId(null)}
          returnId={inspectReturnId}
          onChanged={() => loadSalesReturnReport(initialFilters)}
        />
      )}
    </>
  );
}
