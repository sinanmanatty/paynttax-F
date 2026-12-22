import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import CancelVoucherDialog from "../../components/common/CancelVoucherDialog";
import { cancelInvoice } from "../../services/billing/invoiceService";
import { salesColumnsFor } from "../../components/columns/salesReportColumns.ts";
import { getReportErrorMessage, getSalesReport } from "../../services/reports/reportsService";
import { useAuthStore } from "../../store/authStore";
import { canCancelInvoices } from "../../utils/invoicePermission";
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

const reportStatus = (value: any) => {
  const status = String(value || "").trim();
  return status ? status.toUpperCase() : "-";
};

export const normalizeSalesRows = (rows: any[]) =>
  rows.map((row) => ({
    ...row,
    paymentStatus: reportStatus(row.paymentStatus),
    paymentMode: reportStatus(row.paymentMode || row.payMode),
    status: reportStatus(row.paymentStatus || row.status),
    // Sent as display text ("10.00 INR") in the row details; the list needs it as a number.
    additionalCharges: Number.parseFloat(
      row.info?.find((item: any) => item?.label === "Additional Charges")?.value ?? "",
    ) || 0,
  }));

export default function SalesReportPage() {
  const tenantId = useAuthStore((state) => state.userId);
  const selectedScope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) =>
    scopeForTenant(state, tenantId));
  const requestId = useRef(0);
  const navigate = useNavigate();
  const canCancel = canCancelInvoices(useAuthStore((state) => state.role), useAuthStore((state) => state.permissions));
  const [cancelTarget, setCancelTarget] = useState<{ id: number; invoiceNo: string } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Last date range the user applied: a branch switch reloads THAT range, never silently falls back to today.
  const appliedFilters = useRef<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const loadSalesReport = (filters?: { fromDate?: string; toDate?: string } | null) => {
    appliedFilters.current = filters ?? null;
    const current = ++requestId.current;
    setErrorMessage(null);
    setData([]);
    setLoading(true);
    getSalesReport({
      from_date: filters?.fromDate || undefined,
      to_date: filters?.toDate || undefined,
    }, selectedScope)
      .then((rows) => { if (current === requestId.current) setData(Array.isArray(rows) ? normalizeSalesRows(rows) : []); })
      .catch((error) => {
        if (current !== requestId.current) return;
        setData([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load sales report"));
      })
      .finally(() => { if (current === requestId.current) setLoading(false); });
  };

  useEffect(() => {
    loadSalesReport(appliedFilters.current);
  }, [selectedScope]);

  const handleConfirmCancel = async (reason: string) => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelInvoice(cancelTarget.id, reason);
      toast.success(`${cancelTarget.invoiceNo} cancelled`);
      setCancelTarget(null);
      loadSalesReport(appliedFilters.current);
    } catch (error) {
      toast.error(getReportErrorMessage(error, "Failed to cancel invoice"));
    } finally {
      setCancelling(false);
    }
  };

  const config: ReportPageConfig = {
    breadcrumbType: "sales_report",
    title: "Sales Report",
    subtitle: selectedScope === "all"
      ? "All branches"
      : "Selected branch",
    subtitleSingle: "Selected sales transaction",
    columns: salesColumnsFor(data),
    data,
    dateKey: "invoiceDate",
    dateColumnKey: "invoiceDate",
    amountKeys: ["netValue", "additionalCharges", "taxAmount", "netAmount"],
    totalKeys: ["netValue", "additionalCharges", "taxAmount", "netAmount"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: loadSalesReport,
    errorMessage,
    loading,
    filtersSlot: <AdminBranchSelector />,
    createRoute: "/user/billing",
    expandable: true,
    actions: { print: true, returnSale: true, edit: true, cancel: canCancel },
    onActionClick: (type, row) => {
      if (type === "cancel") {
        setCancelTarget({ id: row.id, invoiceNo: row.invoiceNo });
        return;
      }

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

  return (
    <>
      <ReportListPage config={config} />
      {cancelTarget && (
        <CancelVoucherDialog
          voucherNo={cancelTarget.invoiceNo}
          busy={cancelling}
          onClose={() => !cancelling && setCancelTarget(null)}
          onConfirm={handleConfirmCancel}
          message="This reverses the accounting entries for this invoice and cannot be undone. A bill from a kitchen order goes back to that order: cancel its KOT to return the stock."
          keepLabel="Keep invoice"
          confirmLabel="Cancel invoice"
        />
      )}
    </>
  );
}
