// Laundry Reports (Report > Laundry Reports in the laundry sidebar), each one a page like the Sales Report:
// the shared ReportListPage (breadcrumb, header card with Print / Export, date filter row, sortable table
// with totals and pagination). Which report is shown comes from ?report= (the sidebar links); rows come
// from the branch-scoped backend reports.
//   orders          Laundry Order Report   every order received in the chosen dates
//   pending         Pending Orders         orders still being worked on (filter by received date)
//   outstanding     Pending Payments       orders with money still to collect (filter by received date)
//   service-revenue Service Sales Report   sales and pieces by service in the chosen dates
//   cancelled       Cancelled Orders       orders cancelled in the chosen dates, with the reason
// Older report names (daily, cancelled ...) still open with plain columns, for saved links.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import type { Column } from "../../components/Billing/NormalTable";
import ReportListPage, { type ReportPageConfig } from "../../components/reports/ReportListPage";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { apiErrorMessage } from "../../utils/apiError";
import { STATUS_LABEL, money, paymentLabel } from "./laundryFormat";
import { numberLocale } from "../../utils/currency";
import { roundNearest } from "../../utils/money";

type ReportDef = {
  title: string;
  subtitle: string;
  /** Dates are sent to the server (orders received / sold in the period). Otherwise the list is as of now and the
   *  dates filter it by received date on the page (blank dates = all). */
  serverDates: boolean;
  columns?: string[];
};

const LAUNDRY_REPORTS: Record<string, ReportDef> = {
  orders: {
    title: "Laundry Order Report", subtitle: "Orders received in the selected dates", serverDates: true,
    columns: ["received_at", "order_no", "token_display", "customer_name", "customer_mobile", "pieces_total",
      "grand_total", "paid", "refunded", "returned", "balance", "payment_status", "status"],
  },
  pending: {
    title: "Pending Orders", subtitle: "Orders still being worked on", serverDates: false,
    columns: ["received_at", "promised_at", "order_no", "token_display", "customer_name", "customer_mobile",
      "pieces_total", "pieces_ready", "status", "overdue"],
  },
  outstanding: {
    title: "Pending Payments", subtitle: "Orders with money still to collect", serverDates: false,
    columns: ["received_at", "promised_at", "order_no", "token_display", "customer_name", "customer_mobile",
      "grand_total", "paid", "refunded", "returned", "balance", "status"],
  },
  "service-revenue": { title: "Service Sales Report", subtitle: "Sales by service in the selected dates", serverDates: true },
  daily: { title: "Daily Orders & Collections", subtitle: "Orders and money received per day", serverDates: true },
  uncollected: { title: "Ready, not yet collected", subtitle: "Ready pieces waiting for the customer", serverDates: false },
  "garment-volume": { title: "Pieces by garment", subtitle: "Pieces by garment in the selected dates", serverDates: true },
  cancelled: {
    title: "Cancelled Orders", subtitle: "Orders cancelled in the selected dates", serverDates: true,
    columns: ["cancelled_at", "received_at", "order_no", "token_display", "customer_name", "customer_mobile",
      "pieces_total", "grand_total", "cancel_reason"],
  },
  staff: { title: "Orders by staff", subtitle: "Orders taken by each staff member", serverDates: true },
  delivery: { title: "Pickup & delivery orders", subtitle: "Pickup and delivery orders", serverDates: true },
  offers: { title: "Offer usage", subtitle: "Offers used in the selected dates", serverDates: true },
};

const COLUMN_LABELS: Record<string, string> = {
  received_at: "Date", promised_at: "Delivery", order_no: "Order no", token_display: "Token", customer_name: "Customer",
  customer_mobile: "Mobile", pieces_total: "Pieces", pieces_ready: "Ready", grand_total: "Total", paid: "Paid",
  balance: "Balance", payment_status: "Payment", status: "Status", overdue: "Late",
  date: "Date", orders: "Orders", pieces: "Pieces", order_value: "Order value", collections: "Money received",
  token_date: "Token date", branch_name: "Branch", pieces_delivered: "Delivered",
  days_since_received: "Days since received", name: "Name", amount: "Amount", user: "Staff",
  handovers: "Handovers", cancel_reason: "Reason", cancelled_at: "Cancelled on",
  billed: "Billed", returned: "Returns / compensation", returned_value: "Returned", refunded: "Refunded", order_type: "Type", stage_label: "Pickup / delivery step", pickup_date: "Pickup date",
  pickup_slot: "Pickup slot", delivery_date: "Delivery date", delivery_slot: "Delivery slot", staff: "Staff",
  address: "Address", offer: "Offer", times_used: "Times used", total_discount: "Discount given",
  sales: "Sales through offer", start_date: "Starts", end_date: "Expires",
};
const columnLabel = (key: string) => (COLUMN_LABELS[key] ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));

// Money columns: right aligned, two decimals, totalled. Count columns: right aligned, totalled.
const MONEY_KEYS = new Set(["grand_total", "paid", "balance", "order_value", "collections", "amount", "total_discount", "sales", "returned", "returned_value", "refunded", "billed"]);
// "billed" is an amount in the sales reports and a yes / no on order rows.
const isMoneyColumn = (key: string, rows: LaundryAny[]) => MONEY_KEYS.has(key) && typeof rows[0]?.[key] !== "boolean";
const COUNT_KEYS = new Set(["pieces_total", "pieces_ready", "orders", "pieces", "pieces_delivered", "handovers", "times_used"]);

const cellText = (key: string, value: unknown) => {
  if (typeof value === "boolean") return value ? "Yes" : "";
  if (MONEY_KEYS.has(key)) return value === null || value === undefined || value === "" ? "" : money(value);
  if (key === "status" && typeof value === "string") return STATUS_LABEL[value] ?? value;
  if (key === "payment_status" && typeof value === "string") return paymentLabel({ payment_status: value });
  if (key === "order_type" && typeof value === "string") return ({ walk_in: "Walk-in", pickup: "Pickup", delivery: "Delivery", pickup_delivery: "Pickup & delivery" } as Record<string, string>)[value] ?? value;
  if (value !== null && typeof value === "object") return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return value.replace("T", " ").slice(0, 16);
  if (typeof value === "number") return value.toLocaleString(numberLocale(), { maximumFractionDigits: 2 });
  return String(value ?? "");
};
const HIDDEN = new Set(["id", "customer_id", "branch_id", "invoice_id", "version", "token_no", "is_cancelled", "token_mode",
  "trip", "billable", "billed_at", "logistics_status", "delivery_stage", "offer_name", "offer_discount"]);

const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

type Filters = { fromDate?: string; toDate?: string } | null | undefined;

export default function LaundryReportsPage() {
  const [params] = useSearchParams();
  const asked = params.get("report") || "";
  const name = LAUNDRY_REPORTS[asked] && asked !== "summary" ? asked : "orders";
  const def = LAUNDRY_REPORTS[name];
  const today = localDate(new Date());
  // Server-dated reports open on the last 7 days; as-of-now lists open on everything (blank dates).
  const weekAgo = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return localDate(d); })();
  const initialFilters = useMemo(() => (def.serverDates ? { fromDate: weekAgo, toDate: today } : { fromDate: "", toDate: "" }),
    [def.serverDates, today, weekAgo]);
  const [rows, setRows] = useState<LaundryAny[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Only the latest request may write the rows (a slow older one must not overwrite a newer report).
  const requestId = useRef(0);

  const load = useCallback((report: string, filters: Filters) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    laundryApi.report(report, { from_date: filters?.fromDate || undefined, to_date: filters?.toDate || undefined })
      .then((data: LaundryAny) => {
        if (id !== requestId.current) return;
        const list: LaundryAny[] = Array.isArray(data?.rows) ? data.rows : [];
        // The server's "paid" is money actually received; only rows without it fall back to total minus balance.
        setRows(list.map((r) => (!("paid" in r) && "grand_total" in r && "balance" in r
          ? { ...r, paid: roundNearest(Number(r.grand_total || 0) - Number(r.balance || 0)) }
          : r)));
      })
      .catch((err) => {
        if (id !== requestId.current) return;
        setRows([]);
        setError(apiErrorMessage(err, "Could not load the report."));
      })
      .finally(() => { if (id === requestId.current) setLoading(false); });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => load(name, initialFilters), 0);
    return () => window.clearTimeout(timer);
  }, [name, initialFilters, load]);

  const columns = useMemo<Column<LaundryAny>[]>(() => {
    const keys = def.columns ?? (rows.length ? Object.keys(rows[0]).filter((key) => !HIDDEN.has(key)) : []);
    return keys.map((key) => {
      const isMoney = isMoneyColumn(key, rows);
      return {
        key,
        label: columnLabel(key),
        sortable: false,
        align: isMoney || COUNT_KEYS.has(key) ? "right" as const : "left" as const,
        render: (row: LaundryAny) => cellText(key, row[key]),
        ...(isMoney ? { renderTotal: (total: number) => money(total) } : {}),
      };
    });
  }, [def.columns, rows]);
  const keys = columns.map((c) => String(c.key));
  const moneyKeys = keys.filter((k) => isMoneyColumn(k, rows));
  const countKeys = keys.filter((k) => COUNT_KEYS.has(k));

  const config: ReportPageConfig = {
    breadcrumbType: "laundry_reports",
    title: def.title,
    subtitle: def.subtitle,
    columns,
    data: rows,
    loading,
    loadingMessage: "Loading the report...",
    errorMessage: error,
    emptyMessage: "No orders for the selected dates.",
    dateKey: def.serverDates ? undefined : "received_at",
    dateColumnKey: "received_at",
    amountKeys: moneyKeys,
    numberKeys: countKeys,
    totalKeys: [...countKeys, ...moneyKeys],
    initialFilters,
    serverDateFilter: def.serverDates,
    onFilterChange: def.serverDates ? (filters: Filters) => load(name, filters) : undefined,
    // Report rows are figures, not documents: no per-row print.
    actions: {},
  };

  // key: a new report starts with its own filters and sort.
  return <ReportListPage key={name} config={config} />;
}
