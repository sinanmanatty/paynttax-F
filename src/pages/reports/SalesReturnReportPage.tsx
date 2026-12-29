import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { salesMoneyKeys } from "../../components/columns/salesReportColumns";
import { salesReturnColumnsFor } from "../../components/columns/salesReturnReportColumns";
import { getReportErrorMessage, getSalesReturnReport } from "../../services/reports/reportsService";
import InspectSalesReturnModal from "../../components/Billing/InspectSalesReturnModal";
import { useAuthStore } from "../../store/authStore";
// @ts-ignore Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";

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

export const normalizeSalesReturnRows = (rows: any[]) =>
  rows.map((row) => ({
    ...row,
    paymentStatus: reportReturnStatus(row),
    status: reportReturnStatus(row),
  }));

export default function SalesReturnReportPage() {
  const tenantId = useAuthStore((state) => state.userId);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  const requestId = useRef(0);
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

  // Last date range the user applied: a branch switch reloads THAT range, never silently falls back to today.
  const appliedFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadSalesReturnReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    appliedFilters.current = filters ?? null;
    const current = ++requestId.current;
    setErrorMessage(null);
    setData([]);
    setLoading(true);
    getSalesReturnReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, selectedScope)
      .then((rows) => { if (current === requestId.current) setData(Array.isArray(rows) ? normalizeSalesReturnRows(rows) : []); })
      .catch((error) => {
        if (current !== requestId.current) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load sales return report"));
      })
      .finally(() => { if (current === requestId.current) setLoading(false); });
  };

  useEffect(() => {
    loadSalesReturnReport(appliedFilters.current);
  }, [selectedScope]);

  const config: ReportPageConfig = {
    breadcrumbType: "sales_return_report",
    title: "Sales Return Report",
    subtitle: selectedScope === "all"
      ? "All branches"
      : "Selected branch",
    subtitleSingle: "Selected sales return transaction",
    columns: salesReturnColumnsFor(data),
    data,
    dateKey: "salesReturnDate",
    dateColumnKey: "salesReturnDate",
    amountKeys: salesMoneyKeys,
    totalKeys: salesMoneyKeys,
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadSalesReturnReport,
    loading,
    loadingMessage: "Loading sales return report...",
    errorMessage,
    filtersSlot: <AdminBranchSelector />,
    createRoute: "/user/billing/return",
    expandable: true,
    // Phase 3E.2 PART 7 -- "view" reuses the existing TableActions.view
    // key (same pattern as BankBookReportPage.tsx/CashBookReportPage.tsx)
    // to open the inspection modal for this row's return, alongside its
    // existing expand-for-item-details behavior.
    actions: { print: true, edit: true, view: canInspectSerializedUnits, viewLabel: "View / Inspect" },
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
          onChanged={() => loadSalesReturnReport(appliedFilters.current)}
        />
      )}
    </>
  );
}
