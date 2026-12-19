// Laundry receipt, customer token and garment-tag printing (spec v5 section 11).
// Token modes (Laundry Settings, kept per order): "single" = one token slip for the order,
// "category" = one slip per garment category, "none" = no token slip (receipt only).
// Orders made before token modes ("piece") still print one tag per garment.
// Uses ONLY the existing print settings (thermalReceiptWidth, thermalShowQrCode,
// barcode label size). Everything prints as HTML through the browser print dialog.
// Printer and scanner capabilities are NOT assumed: barcode on/off and the tag
// output are Laundry Settings.
import JsBarcode from "jsbarcode";
import { printHtmlDocument } from "./printHtml";
import { qrSvg } from "./qrSvg";
import { resolveTokenPrint, type LayoutBlock, type TokenPrintConfig } from "./tokenPrintProfiles";
import { currencyDecimals, roundNearest, settledWithin } from "./money";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

export function columnsFor(width: string | null | undefined): number {
  return String(width || "").startsWith("80") ? 48 : 32;
}

// PC437 has no rupee sign; non-ASCII text falls back to plain ASCII.
export function ascii(text: unknown): string {
  return String(text ?? "")
    .replace(/₹/g, "Rs.")
    .replace(/[·•]/g, "-")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\n]/g, "");
}
const money = (value: unknown) => Number(value || 0).toFixed(currencyDecimals());

// ── HTML slips ──────────────────────────────

function collectText(r: Any): string {
  return r.token || (r.tokens || []).length ? "Show this receipt or token to collect." : "Show this receipt to collect.";
}

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

function pageWidthMm(payload: Any): number {
  return columnsFor(payload.print?.thermal?.thermalReceiptWidth) >= 48 ? 72 : 48;
}

export function buildReceiptHtml(payload: Any): string {
  const r = payload.receipt;
  const company = payload.print?.company || {};
  const lines = (r.lines || []).map((l: Any) =>
    `<tr><td>${esc(l.description)}</td><td class="n">${esc(Number(l.qty))}</td><td class="n">${money(l.amount)}</td></tr>`).join("");
  const addons = (r.addons || []).map((a: Any) =>
    `<tr><td>+ ${esc(a.name)}</td><td class="n">${esc(Number(a.qty))}</td><td class="n">${money(a.amount)}</td></tr>`).join("");
  const conditions = (r.conditions || []).map((c: Any) =>
    `<div>#${String(c.piece_seq).padStart(2, "0")} ${esc(c.garment_label)}: ${esc((c.conditions || []).map((x: Any) => [x.type, x.location].filter(Boolean).join(" - ")).join(", "))}</div>`).join("");
  return `<div class="sheet" data-laundry-print="receipt">
    <div class="c b">${esc(company.name)}</div>
    ${company.address ? `<div class="c">${esc(company.address)}</div>` : ""}
    ${company.tax_number ? `<div class="c">${esc(taxNumberText(payload))}</div>` : ""}
    <hr/>${tokenBlockHtml(r)}
    <hr/>
    <div>Order: <b>${esc(r.order_no)}</b>${r.invoice_no ? ` &nbsp; Inv: ${esc(r.invoice_no)}` : ""}</div>
    <div>In: ${esc(String(r.received_at || "").replace("T", " "))}</div>
    <div class="b">Due: ${esc(String(r.promised_at || "").replace("T", " "))}</div>
    <div>${esc(r.customer_name)} &nbsp; ${esc(r.customer_mobile)}</div><hr/>
    <table><thead><tr><th>Item / Service</th><th class="n">Qty</th><th class="n">Amt</th></tr></thead><tbody>${lines}${addons}</tbody></table><hr/>
    <table><tbody>
      <tr><td>Pieces ${esc(r.pieces_total)} &nbsp; Total</td><td class="n">${money(r.grand_total)}</td></tr>
      ${Number(r.discount_amount) ? `<tr><td>Discount</td><td class="n">${money(r.discount_amount)}</td></tr>` : ""}
      <tr><td>Tax (${r.tax_mode === "inclusive" ? "incl" : "excl"})</td><td class="n">${money(r.tax_amount)}</td></tr>
      <tr><td>Paid</td><td class="n">${money(r.paid)}</td></tr>
      <tr class="b"><td>BALANCE</td><td class="n">${money(r.balance)}</td></tr>
    </tbody></table>
    ${conditions ? `<hr/><div class="b">Noted at receipt (pre-existing):</div>${conditions}` : ""}
    <hr/><div class="c big">${esc(r.order_no)}</div><div class="c">${esc(collectText(r))}</div>
    <div class="terms">${esc(r.terms).replace(/\n/g, "<br/>")}</div>
  </div>`;
}

function tokenBlockHtml(r: Any): string {
  if ((r.tokens || []).length) {
    return `<div class="c">TOKENS</div>${r.tokens.map((t: Any) =>
      `<div class="row"><span class="big b">${esc(t.token)}</span><span>${esc(t.label)} x${esc(t.pieces)}</span></div>`).join("")}`;
  }
  if (r.token) return `<div class="c">TOKEN</div><div class="token c">${esc(r.token)}</div>`;
  return `<div class="c">ORDER</div><div class="c big b">${esc(r.order_no)}</div>`;
}

export function buildTokensHtml(payload: Any, reprint = false): string {
  return (payload.tokens || []).map((t: Any) => `<div class="tag" data-laundry-print="token">
      <div class="c">TOKEN${t.count > 1 ? ` ${esc(t.seq)}/${esc(t.count)}` : ""}${reprint ? " R" : ""}</div>
      <div class="token c">${esc(t.token)}</div>
      <div class="c b">${esc(String(t.label).toUpperCase())} &middot; ${esc(t.pieces)} pcs</div>
      <div>${esc(t.order_no)}</div>
      ${(t.items || []).map((i: Any) => `<div class="row"><span>${esc(i.label)}</span><span>x${esc(Number(i.qty))}</span></div>`).join("")}
      <div>Due ${esc(String(t.due || "").replace("T", " ").slice(5, 16))} &nbsp; ${esc(t.branch_name || "")}</div>
      ${t.customer_mobile ? `<div>${esc(t.customer_mobile)}</div>` : ""}
    </div>`).join("");
}

export function tagBarcodeSvg(code: string, moduleMm = 0.25, heightMm = 10): string {
  if (typeof document === "undefined") return "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  try {
    JsBarcode(svg, code, { format: "CODE128", width: 1, height: 40, margin: 10, displayValue: false });
  } catch {
    return "";
  }
  const modules = Number(svg.getAttribute("width")) || 0;
  if (modules) {
    svg.setAttribute("viewBox", `0 0 ${modules} 40`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("width", `${(modules * moduleMm).toFixed(1)}mm`);
    svg.setAttribute("height", `${heightMm}mm`);
  }
  return svg.outerHTML;
}

export function buildTagsHtml(payload: Any, reprint = false): string {
  const barcode = payload.settings?.tag_barcode !== false;
  const label = payload.settings?.tag_print_mode === "label_printer" ? payload.print?.barcode || {} : null;
  return (payload.tags || []).map((tag: Any) => `<div class="tag" data-laundry-print="tag"${
    label?.labelWidth ? ` style="width:${Number(label.labelWidth)}mm;min-height:${Number(label.labelHeight || 25)}mm"` : ""}>
      <div class="row"><span class="token">${esc(tag.token)}</span><span>${esc(tag.order_no)}</span>
      <span class="b">${String(tag.piece_seq).padStart(2, "0")}/${esc(tag.pieces_total)}${reprint ? " R" : ""}</span></div>
      <div class="b">${esc(String(tag.garment_label).toUpperCase())}</div>
      <div>${esc(tag.service)}</div>
      <div>Due ${esc(String(tag.due || "").replace("T", " ").slice(5, 16))} &nbsp; ${esc(tag.branch_name || "")}</div>
      ${barcode ? `<div class="c">${tagBarcodeSvg(tag.tag_code)}</div><div class="c code">${esc(tag.tag_code)}</div>`
        : `<div class="c big">${esc(tag.tag_code)}</div>`}
      ${(tag.conditions || []).length ? `<div>! ${esc(tag.conditions.join(", "))}</div>` : ""}
    </div>`).join("");
}

// ── Customer token slip and payment receipt (Print Settings > Thermal Print > Token Print) ──
// Short, shop-style slips on the token printer's configured paper (payload.print.token, normalised
// by the backend). The token slip is printed at intake (also for Pay Later); the payment receipt
// only for a payment that was actually recorded. Printing never writes a payment or a token.

const TOKEN_FONT_PX = { small: 11, normal: 12, large: 13 } as const;
const MAX_SLIP_ITEMS = 12;

export function tokenConfig(payload: Any): TokenPrintConfig {
  const t = payload?.print?.token;
  if (t && t.printable_mm) return t as TokenPrintConfig;
  return resolveTokenPrint({ thermalReceiptWidth: payload?.print?.thermal?.thermalReceiptWidth });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// 12 / 24-hour times (Print Settings > Token Print). Set by each slip builder from its payload before any
// date is formatted; slips are built synchronously, one at a time.
let clock24 = false;
const setClock = (payload: Any) => { clock24 = !!tokenConfig(payload).time_24h; };

const clock12 = (hh: string, mm: string) => {
  if (clock24) return `${hh}:${mm}`;
  const h = Number(hh);
  return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
};

/** "2026-12-03T13:24" -> "03-12-2026 1:24 PM" (12-hour, as stored; no timezone shift). */
const shortDate = (value: unknown) => {
  const text = String(value || "").replace("T", " ");
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/.exec(text);
  if (!m) return text;
  return `${m[3]}-${m[2]}-${m[1]}${m[4] ? ` ${clock12(m[4], m[5])}` : ""}`;
};

/** "2026-12-03T13:24" -> "03 Dec 1:24 PM", for the compact layouts. */
const dueShort = (value: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(value || ""));
  if (!m) return String(value || "");
  return `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? m[2]}${m[4] ? ` ${clock12(m[4], m[5])}` : ""}`;
};

/** "2026-11-30" -> "30 Nov 2026" (the token's business date, as stored; no timezone shift). */
export const longDate = (value: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}` : "";
};

/** Business date printed under the token: the token date, else the order's received date. */
const slipDate = (r: Any) => longDate(r.token_date || r.received_at);

const qtyText = (value: unknown) => {
  const n = Number(value || 0);
  return String(Number(n.toFixed(3)));   // weights are kept to 3 decimals
};

type SlipItem = { label: string; qty: string };

function slipItems(r: Any): { items: SlipItem[]; more: number } {
  const all: SlipItem[] = (r.lines || []).map((l: Any) => ({
    label: String(l.description || ""),
    qty: l.pricing_basis === "per_kg" ? `${qtyText(l.qty)}kg` : `x${qtyText(l.piece_count || l.qty)}`,
  }));
  return { items: all.slice(0, MAX_SLIP_ITEMS), more: Math.max(0, all.length - MAX_SLIP_ITEMS) };
}

type SlipHead = { title: string; big: string; extra: { token: string; label: string; pieces: number }[] };

/** The customer's reference on the slip: token(s), or the order number for a no-token order. */
function slipHeadline(r: Any): SlipHead {
  if ((r.tokens || []).length > 1) {
    const first = r.tokens[0].token;
    const last = r.tokens[r.tokens.length - 1].token;
    return { title: "TOKENS", big: `${first}-${last}`, extra: r.tokens };
  }
  if ((r.tokens || []).length === 1) return { title: "TOKEN", big: String(r.tokens[0].token), extra: [] };
  if (r.token) return { title: "TOKEN", big: String(r.token), extra: [] };
  return { title: "ORDER SLIP", big: String(r.order_no || ""), extra: [] };
}

function tokenText(r: Any): string {
  if ((r.tokens || []).length > 1) return `${r.tokens[0].token}-${r.tokens[r.tokens.length - 1].token}`;
  return r.token || "";
}

const SLIP_CSS = (cfg: Pick<TokenPrintConfig, "font_size">) => `
      .slip { font-size: ${TOKEN_FONT_PX[cfg.font_size] || 12}px; line-height: 1.3; padding: 1mm 0 6mm; page-break-after: always; break-after: page; }
      .slip:last-child { page-break-after: auto; break-after: auto; }
      .slip .shop { font-size: 1.5em; text-align: center; font-weight: 800; line-height: 1.1; overflow-wrap: anywhere; }
      .slip .addr { text-align: center; font-size: 0.9em; font-weight: 600; overflow-wrap: anywhere; }
      .slip .phone { text-align: center; font-size: 0.9em; }
      .slip .kind { text-align: center; font-size: 0.95em; letter-spacing: 0.12em; margin-top: 1mm; }
      .slip .tok { text-align: center; font-size: 2.1em; font-weight: 800; line-height: 1; margin-top: 0.5mm; overflow-wrap: anywhere; }
      .slip .tok.order { font-size: 1.6em; }
      .slip .tdate { text-align: center; font-size: 0.95em; margin-top: 0.5mm; }
      .slip hr { border: 0; border-top: 2px solid #000; margin: 1.2mm 0; }
      .slip hr.heavy { border-top: 4px double #000; }
      .slip .kv { display: flex; gap: 1.5mm; } .slip .kv > span:first-child { flex: 0 0 15mm; font-weight: 600; }
      .slip .kv > span:last-child { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
      .slip .kv.strong > span:last-child { font-weight: 800; }
      .slip .it { display: flex; gap: 1.5mm; } .slip .it > span:first-child { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
      .slip .it > span:last-child { flex: 0 0 auto; white-space: nowrap; }
      .slip .it.head { font-size: 0.85em; letter-spacing: 0.08em; }
      .slip .amt { display: flex; justify-content: space-between; gap: 1.5mm; } .slip .amt > span:last-child { white-space: nowrap; }
      .slip .big { font-size: 1.3em; font-weight: 800; }
      .slip .state { text-align: center; font-weight: 800; letter-spacing: 0.1em; border: 2px solid #000; margin: 1.2mm 8mm 0; padding: 0.4mm 0; }
      .slip .bar { text-align: center; margin-top: 1.5mm; } .slip .bar svg { margin: 0 auto; }
      .slip .code { text-align: center; font-size: 0.9em; letter-spacing: 0.1em; }
      .slip .terms { font-size: 0.8em; font-weight: 600; text-align: left; margin-top: 1.2mm; overflow-wrap: anywhere; }
      .slip .txt { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.2; }
      .slip .txt.strong { font-weight: 800; -webkit-text-stroke: 0.25px #000; }
      .slip .note.due { font-size: 1.3em; }
      .slip .row2 { display: flex; justify-content: space-between; gap: 1.5mm; } .slip .row2 > span:last-child { text-align: right; }
      .slip .note { text-align: center; font-weight: 800; margin-top: 1.2mm; overflow-wrap: anywhere; }
      .slip .copy { text-align: center; font-size: 0.85em; margin-top: 1mm; }
      .slip table.bill { width: 100%; border-collapse: collapse; }
      .slip table.bill th { font-size: 0.85em; text-align: right; border-bottom: 2px solid #000; padding-bottom: 0.4mm; }
      .slip table.bill th:first-child, .slip table.bill td:first-child { text-align: left; overflow-wrap: anywhere; }
      .slip table.bill td { vertical-align: top; padding: 0.3mm 0; }
      .slip table.bill td.n { text-align: right; white-space: nowrap; padding-left: 1.5mm; }
      .slip table.bill th.q, .slip table.bill td.q { text-align: center; }
      .slip .part.al-left > * { text-align: left; } .slip .part.al-center > * { text-align: center; } .slip .part.al-right > * { text-align: right; }
      .slip .part.al-left svg, .slip .part.al-left img { margin-left: 0; margin-right: auto; }
      .slip .part.al-right svg, .slip .part.al-right img { margin-left: auto; margin-right: 0; }
      .slip .part.w-bold, .slip .part.w-bold * { font-weight: 900; -webkit-text-stroke: 0.25px #000; }
      .slip .part.w-normal, .slip .part.w-normal * { font-weight: 500; -webkit-text-stroke: 0; }
      .slip .logo img { display: block; margin: 0 auto; max-width: 100%; max-height: 20mm; }
      .slip .qr svg { display: block; margin: 1mm auto 0; width: 24mm; height: 24mm; }
      .slip hr.dashed { border-top: 2px dashed #000; } .slip hr.double { border-top: 4px double #000; }
      .slip .row { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 1.5mm; }
      .slip .row > .cell { flex: 0 1 auto; min-width: 0; max-width: 100%; overflow-wrap: anywhere; }
      .slip .row > .cell.stretch { flex: 1 1 0; }
      .slip .row > .cell.ar { margin-left: auto; } .slip .row > .cell.ac { margin-left: auto; margin-right: auto; }`;

const kv = (label: string, value: unknown, strong = false) =>
  value === null || value === undefined || value === ""
    ? ""
    : `<div class="kv${strong ? " strong" : ""}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;

function shopName(payload: Any): string {
  return payload.print?.company?.name || payload.print?.thermal?.thermalHeaderText || "";
}

/** Payment state: PAID IN FULL / PARTLY PAID / PAY LATER ("" = no bill). */
function payState(r: Any): string {
  const total = Number(r.grand_total || 0);
  if (total <= 0) return "";
  const paid = Number(r.paid || 0);
  const balance = Number(r.balance ?? total - paid);
  if (balance <= settledWithin()) return "PAID IN FULL";
  return paid > settledWithin() ? "PARTLY PAID" : "PAY LATER";
}

/**
 * Terms as the shop typed them, one entry per point (numbered points start their own line). An indented line
 * continues the point above it, so the printer re-wraps the whole point to the paper. No mid-word cut.
 */
function termsLines(r: Any): string[] {
  const points: string[] = [];
  for (const raw of ascii(String(r.terms || "")).split("\n")) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) continue;
    if (/^\s/.test(raw) && points.length) points[points.length - 1] += ` ${text}`;
    else points.push(text);
  }
  return points.slice(0, 20).map((l) => l.slice(0, 400));
}

/** India splits GST into CGST + SGST and labels the number GSTIN; elsewhere (VAT) one tax line and TRN. */
function isIndia(payload: Any): boolean {
  const company = payload.print?.company || {};
  const country = String(company.country || "").trim().toLowerCase();
  if (country) return country === "in" || country === "ind" || country.includes("india");
  return !company.currency || /rs|inr|₹/i.test(String(company.currency));
}

/** Tax number with its label ("GSTIN: ..." / "TRN: ..."); a value already labelled is kept as typed. */
function taxNumberText(payload: Any): string {
  const value = ascii(payload.print?.company?.tax_number || "").trim();
  if (!value) return "";
  if (/^(gst|trn|vat|tax)/i.test(value)) return value;
  return `${isIndia(payload) ? "GSTIN" : "TRN"}: ${value}`;
}

/** Bag copy header is short (name + phone); receipts carry the full bill header. */
function shopHeaderHtml(payload: Any, full: boolean): string {
  const company = payload.print?.company || {};
  const taxNo = taxNumberText(payload);
  return `<div class="shop">${esc(shopName(payload))}</div>
      ${full && company.address ? `<div class="addr">${esc(company.address)}</div>` : ""}
      ${company.phone ? `<div class="phone">Ph ${esc(company.phone)}</div>` : ""}
      ${full && taxNo ? `<div class="phone">${esc(taxNo)}</div>` : ""}`;
}

const termsHtml = (r: Any) => {
  const lines = termsLines(r);
  return lines.length ? `<div class="terms">${lines.map((l) => esc(l)).join("<br/>")}</div>` : "";
};

type BillRow = { description: string; qty: unknown; rate: unknown; amount: unknown; kg: boolean };

/** Priced lines plus add-ons, one shape for every bill layout. */
function billRows(r: Any): BillRow[] {
  const lines = (r.lines || []).map((l: Any) => ({ description: String(l.description || ""), qty: l.qty, rate: l.rate, amount: l.amount, kg: l.pricing_basis === "per_kg" }));
  const addons = (r.addons || []).map((a: Any) => ({ description: `+ ${a.name}`, qty: a.qty, rate: Number(a.qty) ? Number(a.amount) / Number(a.qty) : a.amount, amount: a.amount, kg: false }));
  return [...lines, ...addons];
}

const rowQty = (l: BillRow) => `${qtyText(l.qty)}${l.kg ? "kg" : ""}`;

type TotalRow = { label: string; value: string; strong?: boolean };

/**
 * Subtotal / discount / taxable value / CGST / SGST / total. Tax rows only when tax > 0. The rate is derived
 * from the amounts (the order carries no tax %), shown only when it is a clean half-percent step; the split is
 * half-half so taxable + CGST + SGST always equals the total.
 */
function totalRows(r: Any, totalLabel: string, india = true): TotalRow[] {
  const total = Number(r.grand_total || 0);
  const tax = Number(r.tax_amount || 0);
  const discount = Number(r.discount_amount || 0);
  const rows: TotalRow[] = [];
  if (discount > 0 || tax > 0) rows.push({ label: "Subtotal", value: money(r.sub_total) });
  if (discount > 0) rows.push({ label: "Discount", value: `-${money(discount)}` });
  if (tax > 0) {
    const taxable = total - tax;
    const factor = 10 ** currencyDecimals();
    const cgst = Math.round((tax * factor) / 2) / factor;
    const sgst = roundNearest(tax - cgst);
    const pctOf = (part: number) => {
      if (taxable <= 0) return "";
      const raw = (part / taxable) * 100;
      const nearest = Math.round(raw * 2) / 2;
      return Math.abs(raw - nearest) < 0.06 ? ` ${nearest}%` : "";
    };
    rows.push({ label: "Taxable value", value: money(taxable) });
    if (india) rows.push({ label: `CGST${pctOf(tax / 2)}`, value: money(cgst) }, { label: `SGST${pctOf(tax / 2)}`, value: money(sgst) });
    else rows.push({ label: `Tax${pctOf(tax)}`, value: money(tax) });
  }
  rows.push({ label: totalLabel, value: money(total), strong: true });
  return rows;
}

function billTableHtml(r: Any, b?: LayoutBlock): string {
  const rows = billRows(r);
  if (!rows.length) return "";
  const head = (key: string, fallback: string) => esc(b?.labels?.[key] || fallback);
  const qty = !b?.hideQty;
  const rate = !b?.hideRate;
  return `<hr/><table class="bill"><thead><tr><th>${head("item", "ITEM")}</th>${qty ? `<th class="q">${head("qty", "QTY")}</th>` : ""}${rate ? `<th>${head("rate", "RATE")}</th>` : ""}<th>${head("amt", "AMT")}</th></tr></thead><tbody>${rows.map((l) =>
    `<tr><td>${esc(l.description)}</td>${qty ? `<td class="n q">${esc(rowQty(l))}</td>` : ""}${rate ? `<td class="n">${money(l.rate)}</td>` : ""}<td class="n">${money(l.amount)}</td></tr>`).join("")}</tbody></table>`;
}

function totalsHtml(r: Any, totalLabel: string, india = true): string {
  return `<hr/>${totalRows(r, totalLabel, india).map((row) =>
    `<div class="amt${row.strong ? " big" : ""}"><span>${esc(row.label)}</span><span>${row.value}</span></div>`).join("")}<hr/>`;
}

/** What the customer still owes, for the drop-off order receipt (Pay Later = nothing paid yet). */
const RECEIPT_STATE: Record<string, string> = { "PAID IN FULL": "PAID IN FULL", "PARTLY PAID": "PARTIALLY PAID", "PAY LATER": "UNPAID" };

/** "CASH" -> "Cash", "BANK_TRANSFER" -> "Bank Transfer", "UPI" / "NEFT" stay as they are. */
const methodText = (value: unknown) => {
  const t = ascii(value).trim();
  if (!t) return "";
  if (/^(upi|neft|rtgs|imps|pos|eft|ach)$/i.test(t)) return t.toUpperCase();
  return t.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
};

function dueInfo(r: Any) {
  const total = Number(r.grand_total || 0);
  const paid = Number(r.paid || 0);
  const balance = Math.max(Number(r.balance ?? total - paid), 0);
  const state = payState(r);
  const method = methodText(r.paid_method);
  const base = state === "PAID IN FULL" ? "Paid" : "Advance paid";
  return { state, paid, balance, stamp: RECEIPT_STATE[state] || "", paidLabel: method && paid > settledWithin() ? `${base} (${method})` : base };
}

const isCompact = (cfg: Any) => cfg?.receipt_layout === "compact";
const isMini = (cfg: Any) => cfg?.token_layout === "mini";
const showBarcode = (cfg: Any) => cfg?.show_barcode !== false;
const showTerms = (cfg: Any) => cfg?.show_terms !== false;

/** Compact receipt totals: discount and one tax line ("GST 5%" / "Tax 5%"), no subtotal / taxable rows. */
function compactTotals(payload: Any, r: Any): TotalRow[] {
  const india = isIndia(payload);
  return totalRows(r, "TOTAL", false)
    .filter((row) => !row.strong && row.label !== "Subtotal" && row.label !== "Taxable value")
    .map((row) => (india && row.label.startsWith("Tax") ? { ...row, label: row.label.replace(/^Tax/, "GST") } : row));
}

/**
 * Store / bag copy: the short money-free slip that goes with the garments to the wash and iron area.
 * "standard" = shop name, token, order and customer details, clothes, pieces; "mini" = token, due date,
 * clothes and pieces only (a tag to staple on the bag). The customer gets the order receipt instead.
 */
export function buildTokenSlipHtml(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  setClock(payload);
  if (customBlocks(cfg, "bag")) {
    const one = () => `<div class="slip" data-laundry-print="token-slip" data-layout="custom">${renderBlocksHtml(payload, customBlocks(cfg, "bag")!, "bag", !!opts.reprint)}</div>`;
    return cfg.copies === 2 ? one() + one() : one();
  }
  const head = slipHeadline(r);
  const { items, more } = slipItems(r);
  const title = `** STORE / BAG COPY **${opts.reprint ? " &middot; REPRINT" : ""}`;
  const itemsHtml = cfg.show_items && items.length
    ? `<hr/>${items.map((i) => `<div class="it"><span>${esc(i.label)}</span><span>${esc(i.qty)}</span></div>`).join("")}${more ? `<div>+ ${more} more</div>` : ""}`
    : "";
  const one = () => isMini(cfg)
    ? `<div class="slip" data-laundry-print="token-slip" data-layout="mini">
      <div class="kind">${title}</div>
      <div class="kind">${head.title}</div>
      <div class="tok${head.title === "ORDER SLIP" ? " order" : ""}">${esc(head.big)}</div>
      <div class="note">Due: ${esc(dueShort(r.promised_at))}</div>
      <div class="row2"><span>${esc(r.customer_name || "")}</span><span>${head.title === "ORDER SLIP" ? "" : esc(r.order_no || "")}</span></div>
      ${itemsHtml}
      <hr/>
      ${kv("Pcs", r.pieces_total, true)}
    </div>`
    : `<div class="slip" data-laundry-print="token-slip" data-layout="standard">
      ${shopHeaderHtml(payload, false)}
      <div class="kind">${title}</div>
      <hr class="heavy"/>
      <div class="kind">${head.title}</div>
      <div class="tok${head.title === "ORDER SLIP" ? " order" : ""}">${esc(head.big)}</div>
      <div class="tdate" data-slip-part="token-date">${esc(slipDate(r))}</div>
      ${head.extra.map((t) => `<div class="it"><span>${esc(t.token)} ${esc(t.label)}</span><span>${esc(t.pieces)} pcs</span></div>`).join("")}
      <hr class="heavy"/>
      ${head.title === "ORDER SLIP" ? "" : kv("Order", r.order_no)}
      ${kv("Name", r.customer_name)}
      ${cfg.show_mobile ? kv("Mobile", r.customer_mobile) : ""}
      ${kv("Received", shortDate(r.received_at))}
      ${kv("Delivery", shortDate(r.promised_at), true)}
      ${itemsHtml}
      <hr/>
      ${kv("Pieces", r.pieces_total, true)}
    </div>`;
  return cfg.copies === 2 ? one() + one() : one();
}

/**
 * Customer order receipt, printed at drop-off for every order (paid, advance or Pay Later); it is the claim
 * ticket and the bill. "standard" = full bill with GST split and terms; "compact" = same essentials on less paper.
 */
export function buildOrderReceiptHtml(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  setClock(payload);
  const custom = customBlocks(cfg, "receipt");
  if (custom) return `<div class="slip" data-laundry-print="order-receipt" data-layout="custom">${renderBlocksHtml(payload, custom, "receipt", !!opts.reprint)}</div>`;
  const head = slipHeadline(r);
  const due = dueInfo(r);
  const barcode = showBarcode(cfg) && r.order_no ? `<div class="bar">${tagBarcodeSvg(String(r.order_no), 0.3, 9)}</div><div class="code">${esc(r.order_no)}</div>` : "";
  const dueBlock = due.state ? `<div class="amt"><span>${esc(due.paidLabel)}</span><span>${money(due.paid)}</span></div>
      <div class="amt big"><span>BALANCE DUE</span><span>${money(due.balance)}</span></div>
      <div class="state">${due.stamp}</div>` : "";
  const reprint = opts.reprint ? " &middot; REPRINT" : "";
  if (isCompact(cfg)) {
    const company = payload.print?.company || {};
    const taxNo = taxNumberText(payload);
    const sub = [company.phone ? `Ph ${company.phone}` : "", Number(r.tax_amount) > 0 ? taxNo : ""].filter(Boolean).join(" | ");
    return `<div class="slip" data-laundry-print="order-receipt" data-layout="compact">
      <div class="shop">${esc(shopName(payload))}</div>
      ${sub ? `<div class="phone">${esc(sub)}</div>` : ""}
      <hr class="heavy"/>
      <div class="kind">${head.title === "ORDER SLIP" ? "ORDER" : head.title} ${esc(head.big)}${reprint}</div>
      <div class="row2"><span>${head.title === "ORDER SLIP" ? "" : esc(r.order_no || "")}</span><span><b>Due: ${esc(dueShort(r.promised_at))}</b></span></div>
      <div>${esc(r.customer_name || "")}${cfg.show_mobile && r.customer_mobile ? ` (${esc(r.customer_mobile)})` : ""}</div>
      ${billTableHtml(r)}
      <hr/>
      ${compactTotals(payload, r).map((row) => `<div class="amt"><span>${esc(row.label)}</span><span>${row.value}</span></div>`).join("")}
      <div class="amt big"><span>Pcs: ${esc(r.pieces_total ?? "")} &nbsp; TOTAL</span><span>${money(r.grand_total)}</span></div>
      ${dueBlock}
      ${barcode}
      <div class="note">Thank you, visit again</div>
    </div>`;
  }
  return `<div class="slip" data-laundry-print="order-receipt" data-layout="standard">
      ${shopHeaderHtml(payload, true)}
      <hr class="heavy"/>
      <div class="kind">ORDER RECEIPT${reprint}</div>
      ${head.title === "ORDER SLIP" ? "" : `<div class="kind">${head.title}</div>`}
      <div class="tok${head.title === "ORDER SLIP" ? " order" : ""}">${esc(head.big)}</div>
      <div class="tdate">${esc(slipDate(r))}</div>
      ${head.extra.map((t) => `<div class="it"><span>${esc(t.token)} ${esc(t.label)}</span><span>${esc(t.pieces)} pcs</span></div>`).join("")}
      <hr class="heavy"/>
      ${head.title === "ORDER SLIP" ? "" : kv("Order", r.order_no)}
      ${kv("Name", r.customer_name)}
      ${cfg.show_mobile ? kv("Mobile", r.customer_mobile) : ""}
      ${kv("Received", shortDate(r.received_at))}
      ${kv("Delivery", shortDate(r.promised_at), true)}
      ${billTableHtml(r)}
      <hr/>
      ${kv("Pieces", r.pieces_total, true)}
      ${totalsHtml(r, "TOTAL", isIndia(payload))}
      ${dueBlock}
      ${barcode}
      <hr/>
      ${showTerms(cfg) ? termsHtml(r) : ""}
      <div class="note">Thank you, visit again</div>
    </div>`;
}

function paymentRef(r: Any, payment: Any): string {
  if (payment.receipt_no) return payment.receipt_no;
  if (payment.kind === "advance") return `${r.invoice_no || r.order_no} (at order)`;
  return `#${payment.ref_id}`;
}

export function buildPaymentReceiptHtml(payload: Any, payment: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  setClock(payload);
  const currency = payload.print?.company?.currency;
  const cur = currency ? `${currency} ` : "";
  const paidInFull = Number(payment.balance_after) <= settledWithin();
  const cfg = tokenConfig(payload);
  const barcode = showBarcode(cfg) && r.order_no ? tagBarcodeSvg(String(r.order_no), 0.3, 9) : "";
  return `<div class="slip" data-laundry-print="payment-receipt">
      ${shopHeaderHtml(payload, true)}
      <hr class="heavy"/>
      <div class="kind">PAYMENT RECEIPT${opts.reprint ? " &middot; REPRINT" : ""}</div>
      <hr class="heavy"/>
      ${kv("Receipt", paymentRef(r, payment))}
      ${kv("Date", shortDate(payment.at_local))}
      ${kv("Token", tokenText(r))}
      ${kv("Order", r.order_no)}
      ${kv("Name", r.customer_name)}
      ${kv("Mobile", r.customer_mobile)}
      ${kv("Received", shortDate(r.received_at))}
      ${kv("Delivery", shortDate(r.promised_at))}
      ${billTableHtml(r)}
      ${totalsHtml(r, "Order total", isIndia(payload))}
      <div class="amt big"><span>RECEIVED</span><span>${esc(cur)}${money(payment.amount)}</span></div>
      ${kv("Method", methodText(payment.method))}
      <div class="amt"><span>Paid before</span><span>${money(payment.previously_paid)}</span></div>
      <div class="amt big"><span>Balance</span><span>${money(payment.balance_after)}</span></div>
      <div class="state">${paidInFull ? "PAID IN FULL" : "PARTIALLY PAID"}</div>
      ${barcode ? `<div class="bar">${barcode}</div><div class="code">${esc(r.order_no)}</div>` : ""}
      <hr/>
      ${showTerms(cfg) ? termsHtml(r) : ""}
      <div class="note">Thank you, visit again</div>
    </div>`;
}

/* ── Custom layouts in the browser: same Arial classes as the presets (thin monospace printed badly) ── */

const amtRow = (label: string, value: string, big = false) =>
  `<div class="amt${big ? " big" : ""}"><span>${esc(label)}</span><span>${value}</span></div>`;

/** A styled free-text block. Every weight stays heavy for thermal heads; "bold" adds a stroke on top. */
function styledTextHtml(b: LayoutBlock): string {
  const text = String(b.text ?? "").trim();
  if (!text) return "";
  const size = b.size === "double" ? "1.8em" : b.size === "tall" ? "1.3em" : "1em";
  return `<div class="txt${b.bold ? " strong" : ""}" style="text-align:${b.align || "left"};font-size:${size}">${esc(text)}</div>`;
}

/** Saved shop logo (Print Settings); only an embedded image is ever placed in the page. */
const logoHtml = (payload: Any) => {
  const src = String(payload.print?.thermal?.thermalLogo || "");
  return /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) ? `<div class="logo"><img src="${src}" alt=""/></div>` : "";
};

/** HTML of one custom block; the same content and order as blockEsc() sends to a raw printer. */
function blockHtml(b: LayoutBlock, payload: Any, slip: "receipt" | "bag"): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  const head = slipHeadline(r);
  const orderSlip = head.title === "ORDER SLIP";
  const label = (key: string, fallback: string) => b.labels?.[key] || fallback;
  switch (b.type) {
    case "logo": return logoHtml(payload);
    case "qr": {
      const svg = qrSvg(String(b.text ?? "").trim() || String(r.order_no || ""));
      return svg ? `<div class="qr">${svg}</div>` : "";
    }
    case "line": return `<hr class="${b.lineStyle || "solid"}"/>`;
    case "shop_name": return `<div class="shop">${esc(shopName(payload))}</div>`;
    case "shop_address": return payload.print?.company?.address ? `<div class="addr">${esc(payload.print.company.address)}</div>` : "";
    case "shop_phone": return payload.print?.company?.phone ? `<div class="phone">Ph ${esc(payload.print.company.phone)}</div>` : "";
    case "shop_gstin": return taxNumberText(payload) ? `<div class="phone">${esc(taxNumberText(payload))}</div>` : "";
    case "token_head": return `<div class="kind">${orderSlip ? "ORDER" : esc(label("token", head.title))} ${esc(head.big)}</div>`;
    case "token_big":
      return `<div class="kind">${orderSlip ? head.title : esc(label("token", head.title))}</div><div class="tok${orderSlip ? " order" : ""}">${esc(head.big)}</div>`
        + head.extra.map((t) => `<div class="it"><span>${esc(t.token)} ${esc(t.label)}</span><span>${esc(t.pieces)} pcs</span></div>`).join("");
    case "token_date": return slipDate(r) ? `<div class="tdate">${esc(slipDate(r))}</div>` : "";
    case "order_no": return !orderSlip && r.order_no ? `<div>${esc(r.order_no)}</div>` : "";
    case "due_line": return `<div><b>${esc(label("due", "Due:"))} ${esc(dueShort(r.promised_at))}</b></div>`;
    case "order_row": return orderSlip ? "" : kv("Order", r.order_no);
    case "name_row": return kv("Name", r.customer_name);
    case "mobile_row": return cfg.show_mobile ? kv("Mobile", r.customer_mobile) : "";
    case "received_row": return kv("Received", shortDate(r.received_at));
    case "delivery_row": return kv("Delivery", shortDate(r.promised_at), true);
    case "customer_name": return r.customer_name ? `<div>${esc(r.customer_name)}</div>` : "";
    case "customer_mobile": return cfg.show_mobile && r.customer_mobile ? `<div>(${esc(r.customer_mobile)})</div>` : "";
    case "tax_lines": return totalRows(r, "TOTAL", isIndia(payload)).filter((row) => !row.strong).map((row) => amtRow(row.label, row.value)).join("");
    case "grand_total": return amtRow(label("total", "TOTAL"), money(r.grand_total), true);
    case "tax_short": return compactTotals(payload, r).map((row) => amtRow(row.label, row.value)).join("");
    case "total_short":
      return `<div class="amt big"><span>Pcs: ${esc(r.pieces_total ?? "")} &nbsp; ${esc(label("total", "TOTAL"))}</span><span>${money(r.grand_total)}</span></div>`;
    case "paid_line": {
      const due = dueInfo(r);
      return due.state ? amtRow(label("paid", due.paidLabel), money(due.paid)) : "";
    }
    case "balance_line": {
      const due = dueInfo(r);
      return due.state ? amtRow(label("balance", "BALANCE DUE"), money(due.balance), true) : "";
    }
    case "pay_stamp": return dueInfo(r).state ? `<div class="state">${dueInfo(r).stamp}</div>` : "";
    case "shop": return shopHeaderHtml(payload, true);
    case "shop_short": {
      const company = payload.print?.company || {};
      const taxNo = slip === "receipt" && Number(r.tax_amount) > 0 ? taxNumberText(payload) : "";
      const sub = [company.phone ? `Ph ${company.phone}` : "", taxNo].filter(Boolean).join(" | ");
      return `<div class="shop">${esc(shopName(payload))}</div>${sub ? `<div class="phone">${esc(sub)}</div>` : ""}`;
    }
    case "title":
    case "text": return styledTextHtml(b);
    case "token":
      return `<div class="kind">${orderSlip ? head.title : esc(label("token", head.title))}</div><div class="tok${orderSlip ? " order" : ""}">${esc(head.big)}</div><div class="tdate">${esc(slipDate(r))}</div>`
        + head.extra.map((t) => `<div class="it"><span>${esc(t.token)} ${esc(t.label)}</span><span>${esc(t.pieces)} pcs</span></div>`).join("");
    case "token_line":
      return `<div class="kind">${orderSlip ? "ORDER" : esc(label("token", head.title))} ${esc(head.big)}</div>`
        + `<div class="row2"><span>${orderSlip ? "" : esc(r.order_no || "")}</span><span><b>${esc(label("due", "Due:"))} ${esc(dueShort(r.promised_at))}</b></span></div>`;
    case "due": return `<div class="note due">${esc(label("due", "Due:"))} ${esc(dueShort(r.promised_at))}</div>`;
    case "details":
      return [
        orderSlip ? "" : kv("Order", r.order_no), kv("Name", r.customer_name), cfg.show_mobile ? kv("Mobile", r.customer_mobile) : "",
        kv("Received", shortDate(r.received_at)), kv("Delivery", shortDate(r.promised_at), true),
      ].join("");
    case "customer_line": {
      const who = `${r.customer_name || ""}${cfg.show_mobile && r.customer_mobile ? ` (${r.customer_mobile})` : ""}`;
      return who ? `<div>${esc(who)}</div>` : "";
    }
    case "items": {
      if (slip === "receipt") return billTableHtml(r, b);
      const { items, more } = slipItems(r);
      if (!cfg.show_items || !items.length) return "";
      return items.map((i) => `<div class="it"><span>${esc(i.label)}</span><span>${esc(i.qty)}</span></div>`).join("") + (more ? `<div>+ ${more} more</div>` : "");
    }
    case "pieces": return kv(label("pieces", "Pieces"), r.pieces_total, true);
    case "totals": {
      const rows = totalRows(r, label("total", "TOTAL"), isIndia(payload));
      return rows.map((row) => (row.strong && rows.length > 1 ? "<hr/>" : "") + amtRow(row.label, row.value, row.strong)).join("") + "<hr/>";
    }
    case "totals_short":
      return compactTotals(payload, r).map((row) => amtRow(row.label, row.value)).join("")
        + `<div class="amt big"><span>Pcs: ${esc(r.pieces_total ?? "")} &nbsp; ${esc(label("total", "TOTAL"))}</span><span>${money(r.grand_total)}</span></div>`;
    case "payment": {
      const due = dueInfo(r);
      if (!due.state) return "";
      return amtRow(label("paid", due.paidLabel), money(due.paid)) + amtRow(label("balance", "BALANCE DUE"), money(due.balance), true) + `<div class="state">${due.stamp}</div>`;
    }
    case "barcode": return r.order_no ? `<div class="bar">${tagBarcodeSvg(String(r.order_no), 0.3, 9)}</div><div class="code">${esc(r.order_no)}</div>` : "";
    case "terms": return termsHtml(r);
    default: return "";
  }
}

/** The part with its own size / alignment / weight (nothing added when all are automatic), then its lines. */
export function withDividers(b: LayoutBlock, body: string): string {
  const cls = [b.textAlign ? `al-${b.textAlign}` : "", b.weight ? `w-${b.weight}` : ""].filter(Boolean).join(" ");
  const size = Number(b.fontSize) > 0 ? ` style="font-size:${Number(b.fontSize)}px"` : "";
  const part = body && (cls || size) ? `<div class="part${cls ? ` ${cls}` : ""}"${size}>${body}</div>` : body;
  return `${b.dividerTop ? "<hr/>" : ""}${part}${b.dividerBottom ? "<hr/>" : ""}`;
}

/** Parts that span the line (amounts, tables, rows): a left offset indents them instead of shrinking them. */
export const STRETCH_TYPES = new Set(["items", "line", "totals", "totals_short", "tax_lines", "tax_short", "grand_total", "total_short",
  "payment", "paid_line", "balance_line", "pay_stamp", "details", "order_row", "name_row", "mobile_row", "received_row", "delivery_row", "terms"]);

export type PartBox = { className: string; style: { marginTop?: string; marginLeft?: string; width?: string; maxWidth?: string } };

/** Where a part sits. Only margins and flex lines are used, so parts can never overlap however long the bill is. */
export function partBox(b: LayoutBlock, inRow: boolean): PartBox {
  const style: PartBox["style"] = {};
  if (b.gap) style.marginTop = `${b.gap}px`;
  if (b.x) {
    style.marginLeft = `${b.x}%`;
    if (!STRETCH_TYPES.has(b.type)) Object.assign(style, { width: "max-content", maxWidth: `${100 - b.x}%` });
  }
  const align = b.textAlign || (b.type === "title" || b.type === "text" ? b.align : "");
  const classes = inRow ? ["cell", STRETCH_TYPES.has(b.type) ? "stretch" : "", !b.x && align === "right" ? "ar" : "", !b.x && align === "center" ? "ac" : ""] : [];
  return { className: classes.filter(Boolean).join(" "), style };
}

/** Visible parts that print something, grouped into lines ("sameRow" joins the line above). */
export function layoutRows(blocks: LayoutBlock[], bodyOf: (b: LayoutBlock) => string): { block: LayoutBlock; index: number; body: string }[][] {
  const rows: { block: LayoutBlock; index: number; body: string }[][] = [];
  let open = false;
  blocks.forEach((block, index) => {
    const body = block.visible ? bodyOf(block) : "";
    if (!body) {
      if (!block.sameRow) open = false;   // its followers start their own line
      return;
    }
    if (block.sameRow && open) rows[rows.length - 1].push({ block, index, body });
    else rows.push([{ block, index, body }]);
    open = true;
  });
  return rows;
}

export const boxHtml = (body: string, box: PartBox) => {
  const style = Object.entries(box.style).map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`).join(";");
  return box.className || style ? `<div${box.className ? ` class="${box.className}"` : ""}${style ? ` style="${style}"` : ""}>${body}</div>` : body;
};

/** A custom slip for browser printing: every visible block in order, with its dividers. */
function renderBlocksHtml(payload: Any, blocks: LayoutBlock[], slip: "receipt" | "bag", reprint: boolean): string {
  const bodyOf = (b: LayoutBlock) => {
    const body = blockHtml(b, payload, slip);
    return body ? withDividers(b, body) : "";
  };
  const parts = layoutRows(blocks, bodyOf).map((row) => (row.length === 1
    ? boxHtml(row[0].body, partBox(row[0].block, false))
    : `<div class="row">${row.map((cell) => boxHtml(cell.body, partBox(cell.block, true))).join("")}</div>`));
  return (reprint ? '<div class="note">- REPRINT -</div>' : "") + parts.join("");
}

/** A whole custom receipt body (no reprint mark). */
export function blockLayoutHtml(payload: Any, blocks: LayoutBlock[]): string {
  setClock(payload);
  return renderBlocksHtml(payload, blocks, "receipt", false);
}

/** One block of a custom layout as it prints, for the Laundry Print Studio canvas (click to select). */
export function blockPreviewHtml(payload: Any, b: LayoutBlock, slip: "receipt" | "bag"): string {
  setClock(payload);
  return withDividers(b, blockHtml(b, payload, slip));
}

const customBlocks = (cfg: TokenPrintConfig, slip: "receipt" | "bag"): LayoutBlock[] | null => {
  if (slip === "receipt") return cfg.receipt_layout === "custom" && cfg.receipt_blocks?.length ? cfg.receipt_blocks : null;
  return cfg.token_layout === "custom" && cfg.token_blocks?.length ? cfg.token_blocks : null;
};

/** True for a payment that may be printed as a receipt: recorded, above zero, not cancelled. */
export function isPrintablePayment(payment: Any): boolean {
  return !!payment && Number(payment.amount) > 0 && !payment.cancelled && payment.kind !== "credit";
}

/** Print the customer order receipt (works for every order, also with nothing paid yet). */
export async function printOrderReceipt(payload: Any, reprint = false): Promise<boolean> {
  const cfg = tokenConfig(payload);
  return printHtmlDocument(buildOrderReceiptHtml(payload, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** Print the customer token / order slip. Works in every token mode and with no payment. */
export async function printTokenSlip(payload: Any, reprint = false): Promise<boolean> {
  const cfg = tokenConfig(payload);
  return printHtmlDocument(buildTokenSlipHtml(payload, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** Print the receipt of one recorded payment. Refuses a zero or cancelled payment. */
export async function printPaymentReceipt(payload: Any, payment: Any, reprint = false): Promise<boolean> {
  if (!isPrintablePayment(payment)) return false;
  const cfg = tokenConfig(payload);
  return printHtmlDocument(buildPaymentReceiptHtml(payload, payment, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** CSS for the on-screen preview of a slip (same rules as on paper). */
export function slipCss(cfg: Pick<TokenPrintConfig, "font_size">): string {
  return SLIP_CSS(cfg);
}

export async function printLaundryReceipt(payload: Any): Promise<boolean> {
  return printHtmlDocument(buildReceiptHtml(payload), pageWidthMm(payload));
}

// Prints the order's customer token slips, or for orders made before token modes, one tag per
// garment. Nothing to print (no-token order, or output set to "none") counts as done.
export async function printLaundryTags(payload: Any, reprint = false): Promise<boolean> {
  const tokens = (payload.tokens || []).length > 0;
  if ((!tokens && !(payload.tags || []).length) || payload.settings?.tag_print_mode === "none") return true;
  const label = payload.settings?.tag_print_mode === "label_printer" ? Number(payload.print?.barcode?.labelWidth || 0) : 0;
  return printHtmlDocument(tokens ? buildTokensHtml(payload, reprint) : buildTagsHtml(payload, reprint), label || pageWidthMm(payload));
}

// ── Customer invoice (Billing page) ─────────────────────────────────────────
// A separate document from the token: the token never shows amounts, the invoice does.
// Built from GET /laundry/orders/:id/invoice (read only), so a reprint never records a payment.

const PAY_STATUS: Record<string, string> = { PAID: "PAID", PARTIAL: "PARTIALLY PAID", UNPAID: "NOT PAID" };
const qtyLabel = (value: unknown, unit?: string) => {
  const n = Number(value || 0);
  const text = Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  return unit && unit !== "Nos" ? `${text} ${unit}` : text;
};

function invoiceTotals(v: Any): [string, string, boolean][] {
  const rows: [string, string, boolean][] = [["Sub-total", money(v.sub_total), false]];
  if (Number(v.discount)) rows.push([v.offer_name ? `Discount (${v.offer_name})` : "Discount", `-${money(v.discount)}`, false]);
  for (const t of v.taxes || []) rows.push([`Tax ${Number(t.rate)}%${v.tax_mode === "inclusive" ? " (incl)" : ""}`, money(t.amount), false]);
  rows.push(["TOTAL", money(v.order_total), true]);
  if (Number(v.advance_paid)) rows.push(["Advance paid", money(v.advance_paid), false]);
  if (Number(v.previously_paid)) rows.push(["Paid earlier", money(v.previously_paid), false]);
  rows.push([`Paid now${v.collected_now_method ? ` (${v.collected_now_method})` : ""}`, money(v.collected_at_billing), false]);
  rows.push(["BALANCE", money(v.amount_due), true]);
  return rows;
}

export function buildInvoiceHtml(payload: Any, opts: { reprint?: boolean } = {}): string {
  const v = payload.invoice || {};
  const company = payload.print?.company || {};
  // One line per item: the description wraps on its own line, qty x rate and amount below it, so long
  // names and the numbers never run into each other or past the paper edge.
  const lines = (v.lines || []).map((l: Any) =>
    `<div class="il"><div>${esc(l.description)}</div><div class="iv"><span>${esc(qtyLabel(l.qty, l.unit))} x ${money(l.rate)}</span><span>${money(l.amount)}</span></div></div>`).join("");
  const totals = invoiceTotals(v).map(([label, value, bold]) =>
    `<div class="iv${bold ? " b big" : ""}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`).join("");
  const head = (label: string, value: unknown, bold = false) =>
    value === null || value === undefined || value === "" ? ""
      : `<div class="iv"><span>${esc(label)}</span><span${bold ? ' class="b"' : ""}>${esc(value)}</span></div>`;
  return `<div class="sheet" data-laundry-print="invoice">
    <div class="c b big">${esc(company.name || shopName(payload))}</div>
    ${company.address ? `<div class="c">${esc(company.address)}</div>` : ""}
    ${company.phone ? `<div class="c">Ph ${esc(company.phone)}</div>` : ""}
    ${company.tax_number ? `<div class="c">${esc(company.tax_number)}</div>` : ""}
    <hr/><div class="c b">INVOICE${opts.reprint ? " - REPRINT" : ""}</div>
    ${head("Invoice", v.invoice_no || "-", true)}
    ${head("Date", shortDate(v.invoice_date))}
    ${head("Order", v.order_no)}
    ${v.token ? head("Token", `${v.token} \u00b7 ${longDate(v.token_date)}`, true) : ""}
    ${head("Customer", v.customer_name)}
    ${head("Mobile", v.customer_mobile)}
    <hr/><div class="iv b"><span>Item</span><span>Amount</span></div>${lines}
    <div>Pieces: ${esc(v.pieces_total)}</div><hr/>
    ${totals}<hr/>
    <div class="c b">${esc(PAY_STATUS[v.payment_status] || v.payment_status || "")}</div>
    ${(v.payment_methods || []).length ? `<div class="c">Paid by ${esc((v.payment_methods || []).join(", "))}</div>` : ""}
    <div class="c">Thank you</div>
  </div>`;
}

export async function printLaundryInvoice(payload: Any, reprint = false): Promise<boolean> {
  return printHtmlDocument(buildInvoiceHtml(payload, { reprint }), pageWidthMm(payload), INVOICE_CSS);
}

// Label left, value right; a long value wraps inside the paper width instead of being cut off.
export const INVOICE_CSS = `
  .iv { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; }
  .iv > span:first-child { flex: 0 0 auto; }
  .iv > span:last-child { text-align: right; min-width: 0; overflow-wrap: anywhere; }
  .il { padding: 0.5mm 0; overflow-wrap: anywhere; }
`;
