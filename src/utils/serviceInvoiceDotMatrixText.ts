// Fixed-width (80 column) text layout for a saved Service Invoice on a dot
// matrix printer. Used only when no dot-matrix template is saved for
// service_invoice itself (see PrintRenderer). Pure: every amount is the
// saved snapshot's own value -- nothing is recalculated here.
import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { printTaxNumberLabel } from "./taxLabels";
import { currencyCode, numberLocale } from "./currency";
import { currencyDecimals, moneyDigits } from "./money";

export const SERVICE_DOT_MATRIX_COLUMNS = 80;
const W = SERVICE_DOT_MATRIX_COLUMNS;

type Data = Partial<InvoiceTemplateProps>;

const money = (value: unknown, currency?: string) =>
  Number(value || 0).toLocaleString(numberLocale(currency || currencyCode()), moneyDigits(currencyDecimals(currency || currencyCode())));
const qtyText = (value: unknown) => {
  const n = Number(value || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};
const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const left = (text: string, width: number) => (text.length > width ? text.slice(0, width) : text.padEnd(width));
// Numbers are never cut: a value wider than its column pushes the line out
// instead of losing digits (columns below fit up to 99,99,99,999.99).
const right = (text: string, width: number) => text.padStart(width);
const center = (text: string) => {
  const t = text.slice(0, W);
  return " ".repeat(Math.floor((W - t.length) / 2)) + t;
};
const rule = (ch: string) => ch.repeat(W);

/** Word-wrap to `width`; a word longer than the width is split, never cut off. */
export function wrapText(text: string, width: number): string[] {
  const words = clean(text).split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let word of words) {
    while (word.length > width) {
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

// Two-column header block: label/value pairs, 40 columns each side.
const HALF = W / 2;
const LABEL = 12;
function pairRows(leftRows: [string, string][], rightRows: [string, string][]): string[] {
  const render = (rows: [string, string][]) =>
    rows.filter(([, v]) => clean(v)).flatMap(([label, value]) =>
      wrapText(value, HALF - LABEL - 3).map((part, i) =>
        `${left(i === 0 ? label : "", LABEL)}${i === 0 ? ":" : " "} ${part}`));
  const a = render(leftRows);
  const b = render(rightRows);
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) =>
    (left(a[i] || "", HALF) + (b[i] || "")).trimEnd());
}

// Item table columns: 74 characters + 6 single-space gaps = 80.
const COL = { sl: 3, desc: 26, qty: 5, rate: 12, disc: 11, tax: 5, amount: 12 } as const;
const row = (sl: string, desc: string, qty: string, rate: string, disc: string, tax: string, amount: string) =>
  [right(sl, COL.sl), left(desc, COL.desc), right(qty, COL.qty), right(rate, COL.rate),
    right(disc, COL.disc), right(tax, COL.tax), right(amount, COL.amount)].join(" ").trimEnd();

export function buildServiceInvoiceDotMatrixLines(data: Data): string[] {
  const currency = data.currencySymbol;
  const out: string[] = [];

  // Letterhead
  if (clean(data.companyName)) out.push(center(clean(data.companyName).toUpperCase()));
  for (const part of wrapText(clean(data.companyAddress), W - 4)) out.push(center(part));
  const contact = [
    clean(data.companyPhone) && `Ph: ${clean(data.companyPhone)}`,
    clean(data.trn) && `${printTaxNumberLabel(data.country)}: ${clean(data.trn)}`,
  ].filter(Boolean).join("   ");
  if (contact) out.push(center(contact));
  out.push(rule("="));
  out.push(center((clean(data.documentTitle) || "Service Invoice").toUpperCase()));
  out.push(rule("="));

  // Document + party details
  const extra = new Map((data.extraDetailRows || []).map((r) => [r.label, r.value]));
  out.push(...pairRows(
    [
      ["Invoice No", clean(data.invoiceNo)],
      ["Customer", clean(data.customerName)],
      ["Address", clean(data.customerAddress)],
      ["Phone", clean(data.customerPhone)],
      [printTaxNumberLabel(data.country), clean(data.customerTaxId)],
    ],
    [
      ["Date", clean(data.invoiceDate)],
      ["Salesman", clean(data.salesman)],
      ["Credit", clean(extra.get("Credit Period"))],
      ["Due Date", clean(extra.get("Due Date"))],
      ["Payment", clean(data.paymentMode)],
    ],
  ));

  // Items
  out.push(rule("-"));
  out.push(row("SL", "Service / Scope of Service", "Qty", "Rate", "Disc", "Tax%", "Amount"));
  out.push(rule("-"));
  (data.items || []).forEach((item, index) => {
    const names = wrapText(clean(item.name) || "-", COL.desc);
    const disc = Number(item.discountAmount || 0);
    out.push(row(String(index + 1), names[0] || "-", qtyText(item.qty), money(item.price, currency),
      disc > 0 ? money(disc, currency) : "", Number(item.tax || 0) ? `${Number(item.tax)}%` : "",
      money(item.total, currency)));
    for (const extraLine of names.slice(1)) out.push(row("", extraLine, "", "", "", "", ""));
    for (const scope of wrapText(clean(item.description), COL.desc + 1 + COL.qty + 1 + COL.rate))
      out.push(`${" ".repeat(COL.sl + 1)}${scope}`.trimEnd());
  });
  out.push(rule("-"));

  // Totals, right-aligned under the Amount column
  const TOTAL_LABEL = 26;
  const totalRow = (label: string, value: string) =>
    (" ".repeat(W - TOTAL_LABEL - 2 - COL.amount - 2) + left(label, TOTAL_LABEL) + ": " + right(value, COL.amount + 2)).trimEnd();
  out.push(totalRow("Sub Total", money(data.subtotal, currency)));
  if (Number(data.discount) > 0) out.push(totalRow("Less: Invoice Discount", money(data.discount, currency)));
  const breakdown = data.taxBreakdown || [];
  for (const tax of breakdown) out.push(totalRow(tax.label, money(tax.amount, currency)));
  if (Number(data.taxAmount) > 0) out.push(totalRow(breakdown.length ? "Total Tax" : "Tax", money(data.taxAmount, currency)));
  if (Number(data.adjustment || 0) !== 0) out.push(totalRow("Adjustment", money(data.adjustment, currency)));
  out.push(" ".repeat(W - TOTAL_LABEL - 2 - COL.amount - 2) + rule("=").slice(0, TOTAL_LABEL + 2 + COL.amount + 2));
  out.push(totalRow(`GRAND TOTAL${currency ? ` (${currency})` : ""}`, money(data.total, currency)));

  // Payment splits
  const payments = data.payments || [];
  if (payments.length > 1) {
    out.push("");
    out.push(...wrapText(`Payment: ${payments.map((p) => `${clean(p.mode).toUpperCase()} ${money(p.amount, currency)}`).join(" | ")}`, W));
  }
  if (clean(data.amountInWords)) {
    out.push("");
    out.push(...wrapText(`Amount in words: ${clean(data.amountInWords)}`, W));
  }
  if (clean(data.narration)) {
    out.push("");
    out.push(...wrapText(`Note: ${clean(data.narration)}`, W));
  }

  // Signatures
  out.push("", "", "");
  out.push(left("Customer Signature", W - 22) + "Authorised Signatory");
  return out;
}
