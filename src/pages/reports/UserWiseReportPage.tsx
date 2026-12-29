import { useEffect, useState } from "react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import { getReportErrorMessage, getUserWiseDocuments, getUserWiseReport } from "../../services/reports/reportsService";
import { formatMoney } from "../../utils/currency";
import { tenderLabel } from "../../components/POS/till/ZReport";

/**
 * User-wise Report (2026-12-25): one row per person (the admin and every staff user) with what they did in the date
 * range. Open a row for every kind of document they made; open a kind for the documents themselves.
 */
const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const KIND_LABELS: Array<[string, string]> = [
  ["sales", "Bills"],
  ["cancelled_bills", "Cancelled bills"],
  ["sales_returns", "Sales returns"],
  ["purchases", "Purchases"],
  ["purchase_returns", "Purchase returns"],
  ["receipts", "Receipts"],
  ["payments", "Payments"],
  ["vouchers", "Journal / contra / vouchers"],
  ["credit_notes", "Credit notes"],
  ["debit_notes", "Debit notes"],
  ["stock_adjustments", "Stock adjustments"],
  ["petty_cash", "Petty cash expenses"],
  ["quotations", "Quotations"],
  ["sales_orders", "Sales orders"],
  ["delivery_notes", "Delivery notes"],
  ["stock_transfers", "Stock transfers"],
  ["shifts", "Counter shifts"],
];
// Figures that are a count only: a shift's money is its difference, a transfer moves stock, not money.
const COUNT_ONLY = new Set(["shifts", "stock_transfers"]);

const NO_MONEY = new Set(["CASH", "CREDIT", "CUSTOMER_CREDIT"]);

const flatten = (u: any) => {
  const tenders: Record<string, number> = u.tenders || {};
  const digital = Object.entries(tenders).filter(([m]) => !NO_MONEY.has(m)).reduce((s, [, v]) => s + Number(v || 0), 0);
  const other = ["vouchers", "credit_notes", "debit_notes", "stock_adjustments", "petty_cash", "quotations",
    "sales_orders", "delivery_notes", "stock_transfers"]
    .reduce((s, k) => s + Number(u[k]?.count || 0), 0);
  return {
    ...u,
    // Admin and staff ids can be the same number, so the row id is the person key.
    id: u.key,
    person: u.full_name && u.full_name !== u.name ? `${u.name} (${u.full_name})` : u.name,
    branch_label: u.role === "admin" ? "All" : u.branch || "-",
    bills: u.sales.count,
    sales_total: u.sales.total,
    cash: Number(tenders.CASH || 0),
    digital: Math.round(digital * 100) / 100,
    credit: Number(tenders.CREDIT || 0),
    returns_total: u.sales_returns.total,
    purchases_total: u.purchases.total,
    receipts_total: u.receipts.total,
    payments_total: u.payments.total,
    other_count: other,
    shift_count: u.shifts.count,
  };
};

const money = (key: string) => (row: any) => <span className="tabular-nums">{formatMoney(row[key])}</span>;
const moneyTotal = (total: number) => <span className="tabular-nums">{formatMoney(total)}</span>;

const columns: Column<any>[] = [
  { key: "person", label: "USER", render: (row) => <span className="font-medium">{row.person}</span> },
  { key: "branch_label", label: "BRANCH" },
  { key: "bills", label: "BILLS" },
  { key: "sales_total", label: "SALES", render: money("sales_total"), renderTotal: moneyTotal },
  { key: "cash", label: "CASH", render: money("cash"), renderTotal: moneyTotal },
  { key: "digital", label: "CARD / UPI / BANK", render: money("digital"), renderTotal: moneyTotal },
  { key: "credit", label: "CREDIT", render: money("credit"), renderTotal: moneyTotal },
  { key: "returns_total", label: "RETURNS", render: money("returns_total"), renderTotal: moneyTotal },
  { key: "purchases_total", label: "PURCHASES", render: money("purchases_total"), renderTotal: moneyTotal },
  { key: "receipts_total", label: "RECEIPTS", render: money("receipts_total"), renderTotal: moneyTotal },
  { key: "payments_total", label: "PAYMENTS", render: money("payments_total"), renderTotal: moneyTotal },
  { key: "other_count", label: "OTHER ENTRIES" },
  { key: "shift_count", label: "SHIFTS" },
];

const AMOUNTS = ["sales_total", "cash", "digital", "credit", "returns_total", "purchases_total", "receipts_total", "payments_total"];

function Details({ row, range }: { row: any; range: { from_date: string; to_date: string } }) {
  const [kind, setKind] = useState<string | null>(null);
  const [docs, setDocs] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!kind) return;
    let active = true;
    setDocs(null);
    setError(null);
    getUserWiseDocuments({ ...range, user: row.key, kind })
      .then((list) => active && setDocs(list))
      .catch((e) => active && setError(getReportErrorMessage(e, "Could not load the documents")));
    return () => { active = false; };
  }, [kind, row.key, range]);

  return (
    <div className="space-y-3 bg-gray-50 p-3 text-sm">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 lg:grid-cols-7">
        {KIND_LABELS.map(([key, label]) => {
          const figure = row[key] || { count: 0, total: 0 };
          return (
            <button
              key={key}
              type="button"
              disabled={!figure.count}
              onClick={() => setKind(kind === key ? null : key)}
              className={`rounded-lg border bg-white px-3 py-2 text-left disabled:opacity-50 ${kind === key ? "border-blue-500 ring-1 ring-blue-500" : "hover:border-blue-300"}`}
            >
              <div className="text-xs text-gray-500">{label}</div>
              <div className="font-semibold">{figure.count}</div>
              {!COUNT_ONLY.has(key) && <div className="text-xs tabular-nums text-gray-600">{formatMoney(figure.total)}</div>}
              {key === "shifts" && row.shift_variance !== 0 && (
                <div className={`text-xs ${row.shift_variance < 0 ? "text-red-600" : "text-amber-600"}`}>
                  Difference {formatMoney(row.shift_variance)}
                </div>
              )}
            </button>
          );
        })}
      </div>
      {Object.keys(row.tenders || {}).length > 0 && (
        <div className="flex flex-wrap gap-3 text-xs text-gray-600">
          <span className="font-semibold">Bills by payment:</span>
          {Object.entries(row.tenders).map(([mode, amount]) => (
            <span key={mode}>{tenderLabel(mode)} {formatMoney(amount)}</span>
          ))}
          {row.cash_refunds > 0 && <span>Cash refunds {formatMoney(row.cash_refunds)}</span>}
        </div>
      )}
      {kind && (
        <div className="overflow-x-auto rounded-lg border bg-white">
          {error && <p className="p-3 text-red-600">{error}</p>}
          {!error && docs === null && <p className="p-3 text-gray-500">Loading...</p>}
          {docs && docs.length === 0 && <p className="p-3 text-gray-500">No documents.</p>}
          {docs && docs.length > 0 && (
            <table className="w-full text-xs">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className="px-2 py-1">No</th><th className="px-2 py-1">Date</th><th className="px-2 py-1">Party / note</th>
                  <th className="px-2 py-1">Mode</th><th className="px-2 py-1">Counter</th><th className="px-2 py-1">Status</th>
                  <th className="px-2 py-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => (
                  <tr key={`${d.type}-${d.id}`} className="border-t">
                    <td className="px-2 py-1 font-medium">{d.no || "-"}</td>
                    <td className="px-2 py-1">{d.date ? new Date(d.date).toLocaleDateString() : "-"}</td>
                    <td className="px-2 py-1">{d.party || "-"}</td>
                    <td className="px-2 py-1">{kind === "shifts" ? "" : d.detail || "-"}</td>
                    <td className="px-2 py-1">{d.counter || "-"}</td>
                    <td className="px-2 py-1">{d.status || "-"}</td>
                    <td className="px-2 py-1 text-right tabular-nums">{d.amount == null ? "-" : formatMoney(d.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default function UserWiseReportPage() {
  const today = localDate(new Date());
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [range, setRange] = useState({ from_date: today, to_date: today });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const load = (filters?: { fromDate?: string; toDate?: string } | null) => {
    const next = { from_date: filters?.fromDate || today, to_date: filters?.toDate || filters?.fromDate || today };
    setRange(next);
    setErrorMessage(null);
    setLoading(true);
    getUserWiseReport(next)
      .then((data) => setRows((data?.users || []).map(flatten)))
      .catch((error) => {
        setRows([]);
        setErrorMessage(getReportErrorMessage(error, "Failed to load the user-wise report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(initialFilters);
  }, [initialFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const config: ReportPageConfig = {
    breadcrumbType: "user_wise_report",
    title: "User-wise Report",
    subtitle: "What each user did: bills, returns, purchases, receipts, payments and other entries",
    columns,
    data: rows,
    amountKeys: AMOUNTS,
    numberKeys: ["bills", "other_count", "shift_count"],
    totalKeys: [...AMOUNTS, "bills", "other_count", "shift_count"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: load,
    expandable: true,
    renderExpanded: (row) => <Details row={row} range={range} />,
    actions: { print: true },
    loading,
    loadingMessage: "Loading the user-wise report...",
    errorMessage,
    emptyMessage: "No users.",
  };

  return <ReportListPage config={config} />;
}
