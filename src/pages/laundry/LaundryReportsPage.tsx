// Laundry Reports (spec v5 section 8.4). Rows come from the branch-scoped backend reports.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { money, narrow, paymentLabel } from "./laundryFormat";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, STATUS_LABEL, btnSecondary, tdCls, thCls } from "./LaundryCommon";

const REPORTS: Record<string, string> = {
  summary: "Summary: orders and payments",
  daily: "Daily Orders & Collections",
  pending: "Orders in process / late",
  uncollected: "Ready, not yet collected",
  outstanding: "Money still to collect",
  "service-revenue": "Sales by service",
  "garment-volume": "Pieces by garment",
  cancelled: "Cancelled orders",
  staff: "Orders by staff",
  delivery: "Pickup & delivery orders",
  offers: "Offer usage",
};

// Plain column names for the report tables.
const COLUMN_LABELS: Record<string, string> = {
  date: "Date", orders: "Orders", pieces: "Pieces", order_value: "Order value", collections: "Money received",
  order_no: "Order no.", token_display: "Token", token_date: "Token date",
  branch_name: "Branch", customer_name: "Customer", customer_mobile: "Mobile", received_at: "Received",
  promised_at: "Delivery", is_express: "Express", status: "Status", pieces_total: "Pieces", pieces_ready: "Ready",
  pieces_delivered: "Delivered", grand_total: "Total", balance: "Balance", payment_status: "Payment",
  overdue: "Late", days_since_received: "Days since received", name: "Name", amount: "Amount", user: "Staff",
  handovers: "Handovers", cancel_reason: "Reason", cancelled_at: "Cancelled on",
  billed: "Billed", order_type: "Type", stage_label: "Pickup / delivery step", pickup_date: "Pickup date",
  pickup_slot: "Pickup slot", delivery_date: "Delivery date", delivery_slot: "Delivery slot", staff: "Staff",
  address: "Address", offer: "Offer", times_used: "Times used", total_discount: "Discount given",
  sales: "Sales through offer", start_date: "Starts", end_date: "Expires",
};
const columnLabel = (key: string) => COLUMN_LABELS[key] ?? key.replace(/_/g, " ");
const cellText = (key: string, value: unknown) => {
  if (typeof value === "boolean") return value ? "Yes" : "";
  if (key === "status" && typeof value === "string") return STATUS_LABEL[value] ?? value;
  if (key === "payment_status" && typeof value === "string") return paymentLabel({ payment_status: value });
  if (key === "order_type" && typeof value === "string") return ({ walk_in: "Walk-in", pickup: "Pickup", delivery: "Delivery", pickup_delivery: "Pickup & delivery" } as Record<string, string>)[value] ?? value;
  if (value !== null && typeof value === "object") return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return value.replace("T", " ").slice(0, 16);
  if (typeof value === "number") return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return String(value ?? "");
};
const HIDDEN = new Set(["id", "customer_id", "branch_id", "invoice_id", "version", "token_no", "is_cancelled", "token_mode",
  "trip", "billable", "billed_at", "logistics_status", "delivery_stage", "offer_name", "offer_discount"]);
const today = () => new Date().toLocaleDateString("en-CA");

export default function LaundryReportsPage() {
  const [params, setParams] = useSearchParams();
  const name = params.get("report") && REPORTS[params.get("report")!] ? params.get("report")! : "summary";
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [rows, setRows] = useState<LaundryAny[]>([]);

  useEffect(() => {
    laundryApi.report(name, { from_date: from, to_date: to })
      .then((data: LaundryAny) => setRows(data.rows || []))
      .catch((error) => toast.error(apiErrorMessage(error, "Could not load the report.")));
  }, [name, from, to]);

  const columns = rows.length ? Object.keys(rows[0]).filter((k) => !HIDDEN.has(k)) : [];
  const exportRows = () =>
    exportTableToExcel(columns.map((c) => ({ key: c, label: columnLabel(c) })), rows, `laundry-${name}-${from}-${to}`);

  return (
    <LaundryShell page="laundry_reports" tabs={null} title={REPORTS[name]}
      actions={<button type="button" className={btnSecondary} disabled={!rows.length} onClick={exportRows}>Export</button>}>
      <div className="mb-3 flex flex-wrap gap-2">
        <select className={`${narrow(selectCls)} w-64`} value={name} onChange={(e) => setParams({ report: e.target.value })}>
          {Object.entries(REPORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" className={`${narrow(inputCls)} w-40`} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input type="date" className={`${narrow(inputCls)} w-40`} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>
      {name === "summary" && rows.length ? <SummaryTiles data={rows[0]} /> : null}
      {name !== "summary" && rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table id="laundry-report-table" className="w-full min-w-[720px]">
            <thead><tr>{columns.map((c) => <th key={c} className={thCls}>{columnLabel(c)}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}>{columns.map((c) => <td key={c} className={tdCls}>{cellText(c, r[c])}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : name !== "summary" || !rows.length ? <Empty>No rows for this period.</Empty> : null}
    </LaundryShell>
  );
}

// Summary report: orders received in the chosen business dates; status and balance are as of now.
type Tile = [key: string, label: string, isMoney: boolean, hint?: string];
const SUMMARY_GROUPS: { title: string; tiles: Tile[] }[] = [
  { title: "Orders", tiles: [
    ["total_orders", "Orders in this period", false], ["received_today", "Received today", false],
    ["cancelled_orders", "Cancelled", false]] },
  { title: "Work status (now)", tiles: [
    ["pending", "Not started", false], ["processing", "Being processed", false, "some pieces ready"],
    ["ready", "Ready for pickup", false], ["partially_delivered", "Partly delivered", false],
    ["delivered", "Delivered", false]] },
  { title: "Money", tiles: [
    ["order_value", "Order value", true], ["amount_collected", "Money received", true],
    ["advance_collected", "Advance at order", true], ["later_payments", "Paid later", true],
    ["outstanding", "Still to collect", true]] },
  { title: "Payment status", tiles: [
    ["paid_orders", "Paid", false], ["partial_orders", "Part paid", false], ["unpaid_orders", "Not paid", false]] },
];

function SummaryTiles({ data }: { data: LaundryAny }) {
  return (
    <div className="space-y-4" data-testid="laundry-summary">
      {SUMMARY_GROUPS.map((group) => (
        <div key={group.title}>
          <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{group.title}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {group.tiles.map(([key, label, isMoney, hint]) => (
              <div key={key} className="rounded-lg border border-slate-200 bg-white p-3">
                <div className="text-xs text-slate-500">{label}</div>
                <div className="text-xl font-bold text-[#102c57]">{isMoney ? money(data[key]) : Number(data[key] ?? 0)}</div>
                {hint ? <div className="text-[11px] text-slate-400">{hint}</div> : null}
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-slate-500">
        Counts and money are for orders received between the chosen dates. Work status and money still to collect are as of now.
      </p>
    </div>
  );
}
