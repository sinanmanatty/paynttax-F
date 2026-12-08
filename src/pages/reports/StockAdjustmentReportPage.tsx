import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import NormalTable, { type Column } from "../../components/Billing/NormalTable";
import { usePrintModal } from "../../context/PrintModalContext";
import { useLanguage } from "../../i18n";
import { isWithinLocalDateRange, toLocalDateInput } from "../../utils/localDate";
import {
  cancelStockAdjustment,
  getStockAdjustments,
  type StockAdjustmentListRow,
} from "../../services/inventory/stockAdjustmentService";
import Select from "../../components/common/Select";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import { currencyCode, numberLocale } from "../../utils/currency";
import { moneyDigits } from "../../utils/money";

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString(numberLocale(), moneyDigits());
const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

type SearchBy = "all" | "adjustmentNo" | "referenceNo" | "stockLocation" | "employeeName";
type SortBy = "all" | "date" | "adjustmentNo" | "amount";
type SortOrder = "asc" | "desc";

const searchByOptions: { value: SearchBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "adjustmentNo", label: "Adjustment No" },
  { value: "referenceNo", label: "Reference No" },
  { value: "stockLocation", label: "Stock Location" },
  { value: "employeeName", label: "Employee Name" },
];

const sortOptions: { value: SortBy; label: string }[] = [
  { value: "all", label: "All" },
  { value: "date", label: "Date" },
  { value: "adjustmentNo", label: "Adjustment No" },
  { value: "amount", label: "Amount" },
];

const printColumns = [
  { key: "adjustmentNo", label: "Stk. Adj. No" },
  { key: "date", label: "Date" },
  { key: "referenceNo", label: "Reference No" },
  { key: "stockLocation", label: "Stock Location" },
  { key: "employeeName", label: "Employee Name" },
  { key: "amount", label: "Amount", format: "currency" as const },
  { key: "status", label: "Status" },
];

// A cancelled adjustment is fully reversed (stock and ledger), so it is shown for the
// audit trail but must never count toward the report total.
const isCancelled = (row: StockAdjustmentListRow) => row.status === "Cancelled";

const columns: Column<StockAdjustmentListRow>[] = [
  { key: "adjustmentNo", label: "STK. ADJ. NO" },
  {
    key: "date",
    label: "DATE",
    render: (row) => formatDate(row.date),
  },
  { key: "referenceNo", label: "REFERENCE NO" },
  { key: "stockLocation", label: "STOCK LOCATION" },
  { key: "employeeName", label: "EMPLOYEE NAME" },
  {
    key: "amount",
    label: "AMOUNT",
    render: (row) =>
      isCancelled(row) ? (
        <span className="text-slate-400 line-through">{formatAmount(row.amount)} {currencyCode()}</span>
      ) : (
        <span className={row.amount < 0 ? "text-red-600" : "text-green-600"}>
          {formatAmount(row.amount)} {currencyCode()}
        </span>
      ),
    renderTotal: (total) => `${formatAmount(total)} ${currencyCode()}`,
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span className={isCancelled(row) ? "text-xs font-semibold text-red-600" : "text-xs font-semibold text-green-700"}>
        {isCancelled(row) ? "Cancelled" : "Completed"}
      </span>
    ),
  },
];

export default function StockAdjustmentReportPage() {
  const { openPrintForm } = usePrintModal();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [rows, setRows] = useState<StockAdjustmentListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchBy, setSearchBy] = useState<SearchBy>("all");
  const [fromDate, setFromDate] = useState(toLocalDateInput());
  const [toDate, setToDate] = useState(toLocalDateInput());
  const [sortBy, setSortBy] = useState<SortBy>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const role = useAuthStore((s) => s.role);
  const permissions = useAuthStore((s) => s.permissions);
  // Report-only users see the report but no Cancel; the backend enforces the same live rule.
  const canCancel = role === "admin" || hasPermission(permissions, "STOCK_ADJUSTMENT");
  const [cancelTarget, setCancelTarget] = useState<StockAdjustmentListRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await cancelStockAdjustment(cancelTarget.id);
      toast.success(t("Stock adjustment cancelled"));
      setCancelTarget(null);
      loadReport();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || t("Failed to cancel stock adjustment"));
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const loadReport = () => {
    setLoading(true);
    getStockAdjustments()
      .then((res) => {
        const raw: StockAdjustmentListRow[] = res?.data?.data ?? [];
        setRows(raw);
      })
      .catch(() => {
        setRows([]);
        toast.error(t("Failed to load stock adjustment report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadReport();
  }, []);

  const filteredRows = useMemo(() => {
    const loweredSearch = appliedSearch.trim().toLowerCase();

    const visible = rows.filter((row) => {
      if (!isWithinLocalDateRange(row.date, fromDate, toDate)) return false;

      if (!loweredSearch) return true;
      const searchableValues =
        searchBy === "all"
          ? [row.adjustmentNo, row.referenceNo, row.stockLocation, row.employeeName]
          : [String(row[searchBy])];
      return searchableValues.some((value) => value.toLowerCase().includes(loweredSearch));
    });

    if (sortBy === "all") return visible;
    return [...visible].sort((a, b) => {
      const direction = sortOrder === "asc" ? 1 : -1;
      if (sortBy === "amount") return (a.amount - b.amount) * direction;
      if (sortBy === "date") return (new Date(a.date).getTime() - new Date(b.date).getTime()) * direction;
      return String(a.adjustmentNo).localeCompare(String(b.adjustmentNo)) * direction;
    });
  }, [appliedSearch, fromDate, rows, searchBy, sortBy, sortOrder, toDate]);

  const totals = useMemo(
    () => ({ amount: filteredRows.reduce((sum, row) => sum + (isCancelled(row) ? 0 : row.amount), 0) }),
    [filteredRows],
  );

  const handlePrint = () => {
    openPrintForm("report", {
      title: "Stock Adjustment Report",
      subtitle: "Keep track of the Stock Adjustments",
      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
      rows: filteredRows,
      totals,
    });
  };

  const handleExport = () => {
    const headers = printColumns.map((column) => t(column.label));
    const csvRows = filteredRows.map((row) =>
      [row.adjustmentNo, row.date, row.referenceNo, row.stockLocation, row.employeeName, row.amount, row.status ?? "Completed"]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[headers.join(","), ...csvRows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "stock-adjustment-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setSearchBy("all");
    setFromDate(toLocalDateInput());
    setToDate(toLocalDateInput());
    setSortBy("all");
    setSortOrder("asc");
    setSearchTerm("");
    setAppliedSearch("");
  };

  return (
    <Layout>
      <div className="min-w-0 space-y-3">
        <Breadcrumb type="stock_adjustment_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="stock_adjustment_report"
            docNo={String(filteredRows.length)}
            onPrintClick={handlePrint}
            onCreateClick={() => navigate("/inventory/stock-adjustment")}
            onAction={(action) => {
              if (action === "export") handleExport();
            }}
          />

          <div className="border-b border-gray-200 px-4 py-3">
            <p className="mb-3 text-xs text-gray-500">{t("Keep track of the Stock Adjustments")}</p>

            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Search By")}</p>
                <Select
                  value={searchBy}
                  onChange={(event) => setSearchBy(event.target.value as SearchBy)}
                  className="h-7 min-w-[140px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                >
                  {searchByOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("From")}</p>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(event) => setFromDate(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("To")}</p>
                <input
                  type="date"
                  value={toDate}
                  onChange={(event) => setToDate(event.target.value)}
                  className="h-7 rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Sort By")}</p>
                <Select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as SortBy)}
                  className="h-7 min-w-[120px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Sort Order")}</p>
                <Select
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                  className="h-7 min-w-[120px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                >
                  <option value="asc">{t("Ascending")}</option>
                  <option value="desc">{t("Descending")}</option>
                </Select>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-[10px] text-gray-500">{t("Search")}</p>
                <input
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") setAppliedSearch(searchTerm);
                  }}
                  placeholder={t("Search...")}
                  className="h-7 min-w-[170px] rounded-md border border-slate-300 bg-gray-50 px-2 text-xs outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAppliedSearch(searchTerm)}
                  className="h-7 rounded bg-[#0146AD] px-4 text-xs text-white"
                >
                  {t("Show")}
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="h-7 rounded border border-gray-300 px-4 text-xs text-gray-600"
                >
                  {t("Clear")}
                </button>
              </div>
            </div>
          </div>

          <div className="min-w-0 p-4">
            {loading ? (
              <div className="py-10 text-center text-sm text-gray-400">
                {t("Loading stock adjustments...")}
              </div>
            ) : (
              <NormalTable<StockAdjustmentListRow>
                columns={columns}
                data={filteredRows}
                pagination
                showActions
                expandable
                actions={{ print: true, cancel: canCancel }}
                onActionClick={(type, row) => {
                  if (type === "cancel") {
                    setCancelTarget(row);
                    return;
                  }
                  if (type === "print") {
                    openPrintForm("report", {
                      title: "Stock Adjustment Report",
                      subtitle: `Adjustment ${row.adjustmentNo}`,
                      columns: printColumns.map((column) => ({ ...column, label: t(column.label) })),
                      rows: [row],
                    });
                  }
                }}
                showTotal
                totalKeys={["amount"]}
                excludeFromTotals={isCancelled}
              />
            )}
          </div>
        </MineWhiteBody>
      </div>
      <DeleteConfirmPopup
        open={cancelTarget !== null}
        title={t("Cancel Stock Adjustment")}
        message={`${t("Cancel")} ${cancelTarget?.adjustmentNo ?? ""}? ${t("Stock and accounting entries will be reversed.")}`}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        confirmLoading={cancelling}
      />
    </Layout>
  );
}
