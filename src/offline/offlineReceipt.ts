import { currencyDecimals, roundNearest } from "../utils/money";
// Raw ESC/POS receipt for bills saved offline. Pure string building so it is unit testable;
// the QZ Tray hand-off lives in utils/PrintService.printRawEscPos.
const ESC = "\x1B";
const INIT = `${ESC}@`;
const CENTER = `${ESC}a\x01`;
const LEFT = `${ESC}a\x00`;
const BOLD_ON = `${ESC}E\x01`;
const BOLD_OFF = `${ESC}E\x00`;
const FEED = (n: number) => `${ESC}d${String.fromCharCode(n)}`;
const CUT = `${ESC}i`;

const money = (n: number) => roundNearest(n + Number.EPSILON).toFixed(currencyDecimals());
const qtyText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, ""));
const pad = (s: string, w: number) => (s.length >= w ? s.slice(0, w) : s + " ".repeat(w - s.length));
const row = (l: string, r: string, w: number) => pad(l, Math.max(1, w - r.length)) + r + "\n";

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
  width?: number;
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

export function buildOfflineReceipt(input: ReceiptInput): string {
  const w = input.width ?? 32;
  const rule = "-".repeat(w) + "\n";
  const t = receiptTotals(input);
  const out: string[] = [INIT, CENTER, BOLD_ON, `${input.companyName || "Receipt"}\n`, BOLD_OFF];
  out.push("OFFLINE BILL - pending sync\n", LEFT, rule);
  out.push(`Invoice: ${input.invoiceNo}\n`);
  if (input.invoiceDate) out.push(`Date: ${input.invoiceDate}\n`);
  out.push(rule);
  for (const it of input.items) {
    const line = Number(it.qty || 0) * Number(it.rate || 0) * (1 - Number(it.discount_pct || 0) / 100);
    out.push(`${it.product_name || "Item"}\n`);
    out.push(row(`  ${qtyText(Number(it.qty || 0))} x ${money(Number(it.rate || 0))}`, money(line), w));
  }
  out.push(rule, row("Subtotal", money(t.subtotal), w));
  if (t.tax) out.push(row("Tax", money(t.tax), w));
  if (t.discount) out.push(row("Discount", `-${money(t.discount)}`, w));
  if (t.adjustment) out.push(row("Round off", money(t.adjustment), w));
  out.push(BOLD_ON, row("TOTAL", money(t.total), w), BOLD_OFF);
  if (input.paymentMethod) out.push(`Paid: ${input.paymentMethod}\n`);
  out.push(rule, CENTER, "Thank you\n", LEFT, FEED(3), CUT);
  return out.join("");
}
