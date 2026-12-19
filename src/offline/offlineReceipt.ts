import { currencyDecimals, roundNearest } from "../utils/money";
// Receipt for bills saved offline. Pure string building so it is unit testable;
// printing goes through utils/printHtml.
const money = (n: number) => roundNearest(n + Number.EPSILON).toFixed(currencyDecimals());
const qtyText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, ""));
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const row = (l: string, r: string, cls = "") => `<div class="row${cls}"><span>${esc(l)}</span><span>${esc(r)}</span></div>`;

export interface ReceiptItem {
  product_name?: string;
  qty?: number;
  rate?: number;
  discount_pct?: number;
  tax_pct?: number;
}

export interface ReceiptInput {
  companyName?: string;
  invoiceNo: string;
  invoiceDate?: string;
  items: ReceiptItem[];
  discountAmount?: number;
  adjustmentAmount?: number;
  paymentMethod?: string;
}

/** Totals as printed: tax is exclusive and snapshotted from the payload at bill time. */
export function receiptTotals(input: Pick<ReceiptInput, "items" | "discountAmount" | "adjustmentAmount">) {
  let subtotal = 0;
  let tax = 0;
  for (const it of input.items) {
    const line = Number(it.qty || 0) * Number(it.rate || 0) * (1 - Number(it.discount_pct || 0) / 100);
    subtotal += line;
    tax += (line * Number(it.tax_pct || 0)) / 100;
  }
  const discount = Number(input.discountAmount || 0);
  const adjustment = Number(input.adjustmentAmount || 0);
  return { subtotal, tax, discount, adjustment, total: subtotal + tax - discount + adjustment };
}

export const OFFLINE_RECEIPT_CSS = `
  .off { padding: 1mm 0 6mm; line-height: 1.3; overflow-wrap: anywhere; }
  .off .row { display: flex; justify-content: space-between; gap: 2mm; }
  .off .row > span:last-child { white-space: nowrap; }
`;

export function buildOfflineReceiptHtml(input: ReceiptInput): string {
  const t = receiptTotals(input);
  const items = input.items.map((it) => {
    const line = Number(it.qty || 0) * Number(it.rate || 0) * (1 - Number(it.discount_pct || 0) / 100);
    return `<div>${esc(it.product_name || "Item")}</div>${row(`${qtyText(Number(it.qty || 0))} x ${money(Number(it.rate || 0))}`, money(line))}`;
  }).join("");
  return `<div class="off">
    <div class="c b big">${esc(input.companyName || "Receipt")}</div>
    <div class="c">OFFLINE BILL - pending sync</div><hr/>
    <div>Invoice: ${esc(input.invoiceNo)}</div>
    ${input.invoiceDate ? `<div>Date: ${esc(input.invoiceDate)}</div>` : ""}<hr/>
    ${items}<hr/>
    ${row("Subtotal", money(t.subtotal))}
    ${t.tax ? row("Tax", money(t.tax)) : ""}
    ${t.discount ? row("Discount", `-${money(t.discount)}`) : ""}
    ${t.adjustment ? row("Round off", money(t.adjustment)) : ""}
    ${row("TOTAL", money(t.total), " b big")}
    ${input.paymentMethod ? `<div>Paid: ${esc(input.paymentMethod)}</div>` : ""}<hr/>
    <div class="c">Thank you</div>
  </div>`;
}
