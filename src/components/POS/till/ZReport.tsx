import { formatMoney } from "../../../utils/currency";
import { printHtmlDocument } from "../../../utils/printHtml";
import { utcDate, type TillShift } from "../../../services/billing/tillService";

const TENDER_LABELS: Record<string, string> = {
  CASH: "Cash",
  BANK: "Bank",
  CARD: "Card",
  UPI: "UPI",
  "GOOGLE PAY": "Google Pay",
  GPAY: "Google Pay",
  PHONEPE: "PhonePe",
  PAYTM: "Paytm",
  CREDIT: "Credit (to collect)",
  CUSTOMER_CREDIT: "Customer advance used",
};

export const tenderLabel = (mode: string) =>
  TENDER_LABELS[mode] ?? mode.charAt(0) + mode.slice(1).toLowerCase();

export const when = (value?: string | null) => {
  const d = utcDate(value);
  return d ? d.toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
};

/** The lines of a shift's Z report, for the screen and for print. */
export function zReportLines(shift: TillShift) {
  const expected = shift.status === "closed" ? shift.expected_cash ?? 0 : shift.running_expected_cash;
  const tenders = Object.entries(shift.tenders || {}).map(([mode, amount]) => ({ label: tenderLabel(mode), amount }));
  return {
    expected,
    sales: [
      { label: "Bills", value: String(shift.bills), plain: true },
      { label: "Total sales", value: formatMoney(shift.sales_total) },
      ...tenders.map((t) => ({ label: `  ${t.label}`, value: formatMoney(t.amount) })),
      { label: "Cancelled bills", value: String(shift.cancelled_bills), plain: true },
      { label: `Returns (${shift.refund_count})`, value: formatMoney(shift.refund_total) },
    ],
    drawer: [
      { label: "Opening cash", value: formatMoney(shift.opening_float) },
      { label: "+ Cash sales", value: formatMoney(shift.cash_sales) },
      { label: "+ Cash in", value: formatMoney(shift.cash_in) },
      { label: "- Cash out to safe", value: formatMoney(shift.cash_out) },
      ...(shift.payouts ? [{ label: "- Expenses paid", value: formatMoney(shift.payouts) }] : []),
      { label: "- Cash refunds", value: formatMoney(shift.cash_refunds) },
      { label: "Cash expected", value: formatMoney(expected), strong: true },
      ...(shift.status === "closed"
        ? [
            { label: "Cash counted", value: formatMoney(shift.closing_counted ?? 0), strong: true },
            { label: "Difference", value: formatMoney(shift.variance ?? 0), strong: true },
          ]
        : []),
    ],
  };
}

export function ZReportView({ shift }: { shift: TillShift }) {
  const lines = zReportLines(shift);
  const difference = Number(shift.variance ?? 0);
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2 text-gray-600">
        <span>
          <b className="text-gray-900">{shift.counter_name}</b> ({shift.counter_code}) · {shift.opened_by_name}
        </span>
        <span>
          {when(shift.opened_at)} to {shift.closed_at ? when(shift.closed_at) : "now"}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <section className="rounded-lg border p-3">
          <h4 className="mb-2 font-semibold text-gray-800">Sales</h4>
          {lines.sales.map((line) => (
            <div key={line.label} className="flex justify-between py-0.5">
              <span className={line.label.startsWith("  ") ? "pl-3 text-gray-500" : "text-gray-700"}>{line.label.trim()}</span>
              <span className="tabular-nums">{line.value}</span>
            </div>
          ))}
        </section>
        <section className="rounded-lg border p-3">
          <h4 className="mb-2 font-semibold text-gray-800">Cash drawer</h4>
          {lines.drawer.map((line) => (
            <div
              key={line.label}
              className={`flex justify-between py-0.5 ${"strong" in line && line.strong ? "border-t font-semibold" : ""} ${
                line.label === "Difference" && difference !== 0 ? (difference < 0 ? "text-red-600" : "text-amber-600") : ""
              }`}
            >
              <span>{line.label}</span>
              <span className="tabular-nums">{line.value}</span>
            </div>
          ))}
        </section>
      </div>
      {shift.status === "closed" && (
        <p className={`text-xs ${difference === 0 ? "text-green-700" : difference < 0 ? "text-red-600" : "text-amber-600"}`}>
          {difference === 0
            ? "The drawer matched."
            : difference < 0
              ? `The drawer was short by ${formatMoney(-difference)}.`
              : `The drawer had ${formatMoney(difference)} more than expected.`}
        </p>
      )}
      {(shift.cash_movements?.length ?? 0) > 0 && (
        <section className="rounded-lg border p-3">
          <h4 className="mb-2 font-semibold text-gray-800">Cash in and out</h4>
          {shift.cash_movements!.map((m) => (
            <div key={m.id} className={`flex justify-between py-0.5 ${m.cancelled ? "text-gray-400 line-through" : ""}`}>
              <span>
                {when(m.created_at)} · {m.type === "payin" ? "Cash in" : m.type === "drop" ? "Cash out to safe" : "Expense"}
                {m.reason ? ` · ${m.reason}` : ""}
              </span>
              <span className="tabular-nums">{formatMoney(m.amount)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

const esc = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** Prints the Z report on the receipt printer (72 mm). */
export function printZReport(shift: TillShift, companyName?: string) {
  const lines = zReportLines(shift);
  const rows = (items: Array<{ label: string; value: string }>) =>
    items.map((l) => `<tr><td>${esc(l.label.trim())}</td><td class="n">${esc(l.value)}</td></tr>`).join("");
  const html = `
    <div class="c b big">${esc(shift.status === "closed" ? "Z REPORT" : "X REPORT (counter still open)")}</div>
    ${companyName ? `<div class="c">${esc(companyName)}</div>` : ""}
    <hr/>
    <table>
      <tr><td>Counter</td><td class="n">${esc(`${shift.counter_name ?? ""} (${shift.counter_code ?? ""})`)}</td></tr>
      <tr><td>Cashier</td><td class="n">${esc(shift.opened_by_name)}</td></tr>
      <tr><td>Opened</td><td class="n">${esc(when(shift.opened_at))}</td></tr>
      <tr><td>Closed</td><td class="n">${esc(shift.closed_at ? when(shift.closed_at) : "-")}</td></tr>
      ${shift.closed_by_name ? `<tr><td>Closed by</td><td class="n">${esc(shift.closed_by_name)}</td></tr>` : ""}
    </table>
    <hr/><div class="b">SALES</div><table>${rows(lines.sales)}</table>
    <hr/><div class="b">CASH DRAWER</div><table>${rows(lines.drawer)}</table>
    <hr/><div class="c">Shift #${shift.id} · printed ${esc(new Date().toLocaleString())}</div>
    <div class="terms">Cashier sign: ____________ &nbsp; Checked by: ____________</div>`;
  return printHtmlDocument(html, 72);
}
