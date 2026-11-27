// Laundry Reports (spec v5 section 8.4). Rows come from the branch-scoped backend reports.
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import { apiErrorMessage } from "../../utils/apiError";
import { exportTableToExcel } from "../../utils/exportToExcel";
import { narrow } from "./laundryFormat";
import { laundryApi, type LaundryAny } from "../../services/laundry/laundryService";
import { Empty, LaundryShell, btnSecondary, tdCls, thCls } from "./LaundryCommon";

const REPORTS: Record<string, string> = {
  daily: "Daily Orders & Collections",
  pending: "Pending / Overdue",
  uncollected: "Ready & Uncollected",
  outstanding: "Pending Payments",
  "service-revenue": "Service-wise Revenue",
  "garment-volume": "Garment-wise Volume",
  cancelled: "Cancelled Orders",
  staff: "Staff Orders",
};
const HIDDEN = new Set(["id", "customer_id", "branch_id", "invoice_id", "version", "token_no", "is_cancelled"]);
const today = () => new Date().toLocaleDateString("en-CA");

export default function LaundryReportsPage() {
  const [params, setParams] = useSearchParams();
  const name = params.get("report") && REPORTS[params.get("report")!] ? params.get("report")! : "daily";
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
    exportTableToExcel(columns.map((c) => ({ key: c, label: c.replace(/_/g, " ") })), rows, `laundry-${name}-${from}-${to}`);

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
      {rows.length ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table id="laundry-report-table" className="w-full min-w-[720px]">
            <thead><tr>{columns.map((c) => <th key={c} className={thCls}>{c.replace(/_/g, " ")}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => (
              <tr key={i}>{columns.map((c) => <td key={c} className={tdCls}>{typeof r[c] === "number" ? r[c].toLocaleString(undefined, { maximumFractionDigits: 2 }) : String(r[c] ?? "")}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : <Empty>No rows for this period.</Empty>}
    </LaundryShell>
  );
}
