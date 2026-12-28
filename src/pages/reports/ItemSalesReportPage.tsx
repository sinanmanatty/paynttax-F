import { useEffect, useMemo, useRef, useState } from "react";

import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import { getItemSalesReport, getReportErrorMessage, type ItemSalesReport, type ItemSalesRow } from "../../services/reports/reportsService";
import { useAuthStore } from "../../store/authStore";
// @ts-ignore Branch scope store is JavaScript, matching the existing frontend runtime.
import { scopeForTenant, useBranchScopeStore } from "../../store/branchScopeStore.js";
// @ts-ignore Selector is JavaScript, matching the existing frontend runtime.
import AdminBranchSelector from "../../components/Dashboard/AdminBranchSelector.jsx";
import { formatMoney } from "../../utils/currency";
import { tenantToday } from "../../utils/timezoneFormat";

const amount = (key: keyof ItemSalesRow, label: string): Column<ItemSalesRow> =>
  ({ key, label, align: "right", render: (row) => formatMoney(Number(row[key])) });

const columns: Column<ItemSalesRow>[] = [
  { key: "itemName", label: "Item", render: (row) => (row.openItem ? `${row.itemName} (open item)` : row.itemName) },
  { key: "itemCode", label: "Code" },
  { key: "category", label: "Category" },
  { key: "soldQty", label: "Sold", align: "right" },
  { key: "returnQty", label: "Returned", align: "right" },
  { key: "netQty", label: "Net Qty", align: "right" },
  { key: "unit", label: "Unit" },
  { key: "bills", label: "Bills", align: "right" },
  amount("grossAmount", "Gross"),
  amount("discount", "Discount"),
  amount("returnAmount", "Returns"),
  amount("netSales", "Net Sales"),
  amount("tax", "Tax"),
  amount("total", "Total"),
  { key: "sharePercent", label: "Share %", align: "right" },
];

/** What each dish or product sold in the days picked, best seller first. */
export default function ItemSalesReportPage() {
  const tenantId = useAuthStore((state) => state.userId);
  const scope = useBranchScopeStore((state: { tenantId: number | null; scope: number | "all" | null }) => scopeForTenant(state, tenantId));
  const [filters, setFilters] = useState<{ fromDate?: string; toDate?: string }>(() => ({ fromDate: tenantToday(), toDate: tenantToday() }));
  const [category, setCategory] = useState("");
  const [report, setReport] = useState<ItemSalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const request = useRef(0);

  useEffect(() => {
    const current = ++request.current;
    setLoading(true);
    setErrorMessage(null);
    getItemSalesReport({ from_date: filters.fromDate || undefined, to_date: filters.toDate || undefined }, scope)
      .then((data) => { if (current === request.current) setReport(data); })
      .catch((error) => {
        if (current !== request.current) return;
        setReport(null);
        setErrorMessage(getReportErrorMessage(error, "Failed to load the item-wise sales report"));
      })
      .finally(() => { if (current === request.current) setLoading(false); });
  }, [filters.fromDate, filters.toDate, scope]);

  const categories = useMemo(() => [...new Set((report?.rows ?? []).map((r) => r.category))].filter((c) => c !== "-").sort(), [report]);
  const picked = categories.includes(category) ? category : "";
  const rows = useMemo(() => (report?.rows ?? []).filter((r) => !picked || r.category === picked), [report, picked]);

  const config: ReportPageConfig = {
    breadcrumbType: "item_sales_report",
    title: "Item-wise Sales Report",
    subtitle: scope === "all" ? "All branches" : "Selected branch",
    columns,
    data: rows,
    serverDateFilter: true,
    initialFilters: filters,
    onFilterChange: (next) => setFilters({ fromDate: next?.fromDate, toDate: next?.toDate }),
    totalKeys: ["grossAmount", "discount", "returnAmount", "netSales", "tax", "total"],
    filtersSlot: (
      <div className="flex flex-wrap items-center gap-2">
        <AdminBranchSelector />
        <select aria-label="Category" value={picked} onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
    ),
    footer: report && !picked && (report.totals.orderCharges !== 0 || report.totals.collectedFees !== 0) ? (
      <div className="px-3 py-2 text-sm text-slate-600">
        {report.totals.orderCharges !== 0 && <p>Order charges (packaging, delivery, service), not in the list: {formatMoney(report.totals.orderCharges)}</p>}
        {report.totals.collectedFees !== 0 && <p>Fees collected for others (such as a municipality fee), not sales: {formatMoney(report.totals.collectedFees)}</p>}
      </div>
    ) : undefined,
    loading,
    loadingMessage: "Loading item-wise sales...",
    errorMessage,
    emptyMessage: "Nothing was sold in these days.",
  };

  return <ReportListPage config={config} />;
}
