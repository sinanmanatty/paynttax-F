import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import type { Column } from "../../components/Billing/NormalTable";
import { getReportErrorMessage } from "../../services/reports/reportsService";
import toast from "react-hot-toast";
import { closeTill, getCounterShiftReport, getTillShift, type CounterShiftReport, type TillShift } from "../../services/billing/tillService";
import { useAuthStore } from "../../store/authStore";
import { tillError } from "../../components/POS/till/TillModals";
import { formatMoney } from "../../utils/currency";
import { usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { ZReportView, printZReport, when } from "../../components/POS/till/ZReport";

/**
 * Counter & Shift Report (2026-12-25): every counter shift in the date range, who ran it, what it sold and how its
 * cash count came out, with the totals of each counter on top. Open a shift for its Z report.
 */
const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const flatten = (s: TillShift) => {
  const expected = s.status === "closed" ? Number(s.expected_cash ?? 0) : s.running_expected_cash;
  return {
    ...s,
    counter_label: s.counter_code ? `${s.counter_name} (${s.counter_code})` : s.counter_name,
    opened_label: when(s.opened_at),
    closed_label: s.closed_at ? when(s.closed_at) : "Open",
    expected,
    counted: s.closing_counted,
    difference: s.status === "closed" ? Number(s.variance ?? 0) : null,
  };
};

const money = (key: string) => (row: any) =>
  row[key] == null ? <span className="text-gray-400">-</span> : <span className="tabular-nums">{formatMoney(row[key])}</span>;
const moneyTotal = (total: number) => <span className="tabular-nums">{formatMoney(total)}</span>;

const columns: Column<any>[] = [
  { key: "counter_label", label: "COUNTER", render: (row) => <span className="font-medium">{row.counter_label}</span> },
  { key: "opened_by_name", label: "CASHIER" },
  { key: "opened_label", label: "OPENED" },
  { key: "closed_label", label: "CLOSED" },
  { key: "bills", label: "BILLS" },
  { key: "sales_total", label: "SALES", render: money("sales_total"), renderTotal: moneyTotal },
  { key: "cash_sales", label: "CASH SALES", render: money("cash_sales"), renderTotal: moneyTotal },
  { key: "refund_total", label: "RETURNS", render: money("refund_total"), renderTotal: moneyTotal },
  { key: "expected", label: "CASH EXPECTED", render: money("expected") },
  { key: "counted", label: "CASH COUNTED", render: money("counted") },
  {
    key: "difference",
    label: "DIFFERENCE",
    render: (row) =>
      row.difference == null ? (
        <span className="text-gray-400">-</span>
      ) : (
        <span className={`tabular-nums font-semibold ${row.difference === 0 ? "text-green-700" : row.difference < 0 ? "text-red-600" : "text-amber-600"}`}>
          {formatMoney(row.difference)}
        </span>
      ),

    renderTotal: moneyTotal,
  },
  {
    key: "status",
    label: "STATUS",
    render: (row) => (
      <span className={`rounded px-2 py-0.5 text-xs font-semibold ${row.status === "open" ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
        {row.status === "open" ? "Open" : "Closed"}
      </span>
    ),
  },
];

function ShiftDetails({ row, companyName, onClosed }: { row: TillShift; companyName?: string; onClosed: () => void }) {
  const [detail, setDetail] = useState<TillShift | null>(null);
  const isAdmin = useAuthStore((state) => state.role) === "admin";
  const [counted, setCounted] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    getTillShift(row.id).then((d) => active && setDetail(d)).catch(() => active && setDetail(row));
    return () => { active = false; };
  }, [row]);
  const shift = detail ?? row;
  // A cashier who left without closing keeps the counter busy: the company admin closes it with the cash counted.
  const closeForCashier = async () => {
    const value = Number(counted);
    if (counted.trim() === "" || !Number.isFinite(value) || value < 0) return toast.error("Enter the cash counted in the drawer");
    setBusy(true);
    try {
      const closed = await closeTill(shift.id, { closing_counted: value, notes: "Closed from the Counter & Shift Report" });
      setDetail(closed);
      toast.success(`${shift.counter_name} closed`);
      onClosed();
    } catch (error) {
      toast.error(tillError(error, "Could not close the counter. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 bg-gray-50 p-3">
      <ZReportView shift={shift} />
      {isAdmin && shift.status === "open" && (
        <div className="flex flex-wrap items-end justify-end gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <span className="mr-auto text-amber-800">Still open. If {shift.opened_by_name} has left, count the drawer and close it here.</span>
          <label className="flex flex-col text-xs">
            Cash counted
            <input className="input w-32" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
          </label>
          <button type="button" disabled={busy} className="rounded-md bg-gray-900 px-3 py-2 font-semibold text-white disabled:opacity-50" onClick={() => void closeForCashier()}>
            {busy ? "Closing..." : "Close this counter"}
          </button>
        </div>
      )}
      <div className="flex justify-end">
        <button type="button" className="flex items-center gap-1 rounded-md border bg-white px-3 py-1.5 text-sm" onClick={() => void printZReport(shift, companyName)}>
          <Printer size={15} /> Print {shift.status === "closed" ? "Z" : "X"} report
        </button>
      </div>
    </div>
  );
}

export default function CounterShiftReportPage() {
  const today = localDate(new Date());
  const { companyName } = usePrintCompanyProfile();
  const [initialFilters] = useState(() => ({ fromDate: today, toDate: today }));
  const [report, setReport] = useState<CounterShiftReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [lastFilters, setLastFilters] = useState<{ fromDate?: string; toDate?: string } | null>(initialFilters);
  const load = (filters?: { fromDate?: string; toDate?: string } | null) => {
    setLastFilters(filters ?? null);
    setErrorMessage(null);
    setLoading(true);
    getCounterShiftReport({ from_date: filters?.fromDate || today, to_date: filters?.toDate || filters?.fromDate || today })
      .then(setReport)
      .catch((error) => {
        setReport(null);
        setErrorMessage(getReportErrorMessage(error, "Failed to load the counter and shift report"));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load(initialFilters);
  }, [initialFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const byCounter = report?.by_counter ?? [];
  const config: ReportPageConfig = {
    breadcrumbType: "counter_shift_report",
    title: "Counter & Shift Report",
    subtitle: "Every counter shift: cashier, bills, sales and the cash count",
    columns,
    data: (report?.shifts ?? []).map(flatten),
    amountKeys: ["sales_total", "cash_sales", "refund_total", "expected", "counted", "difference"],
    numberKeys: ["bills"],
    totalKeys: ["bills", "sales_total", "cash_sales", "refund_total", "difference"],
    initialFilters,
    serverDateFilter: true,
    onFilterChange: load,
    expandable: true,
    renderExpanded: (row) => <ShiftDetails row={row} companyName={companyName} onClosed={() => load(lastFilters)} />,
    filtersSlot: byCounter.length > 0 ? (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {byCounter.map((c) => (
          <div key={c.counter_id} className="rounded-lg border bg-white px-3 py-2 text-sm">
            <div className="font-semibold">{c.counter_name} <span className="font-mono text-xs text-gray-500">{c.counter_code}</span></div>
            <div className="text-xs text-gray-600">{c.shifts} shift(s) · {c.bills} bill(s)</div>
            <div className="tabular-nums">Sales {formatMoney(c.sales_total)} · Cash {formatMoney(c.cash_sales)}</div>
            <div className={`text-xs tabular-nums ${c.variance === 0 ? "text-green-700" : c.variance < 0 ? "text-red-600" : "text-amber-600"}`}>
              Cash difference {formatMoney(c.variance)}
            </div>
          </div>
        ))}
      </div>
    ) : undefined,
    actions: { print: true },
    loading,
    loadingMessage: "Loading the counter and shift report...",
    errorMessage,
    emptyMessage: "No counter shifts in these dates. Counters are added in Inventory, Counters.",
  };

  return <ReportListPage config={config} />;
}
