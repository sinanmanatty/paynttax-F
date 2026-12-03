// Laundry receipt, customer token and garment-tag printing (spec v5 section 11).
// Token modes (Laundry Settings, kept per order): "single" = one token slip for the order,
// "category" = one slip per garment category, "none" = no token slip (receipt only).
// Orders made before token modes ("piece") still print one tag per garment.
// Uses ONLY the existing print settings (thermalReceiptWidth, thermalShowQrCode,
// barcode label size) and the existing QZ Tray raw printing (printRawEscPos).
// Printer and scanner capabilities are NOT assumed (Q1/Q2 pending hardware
// verification): barcode on/off and the tag output are Laundry Settings, and a
// receipt QR is only sent as the printer's native ESC/POS QR command.
import JsBarcode from "jsbarcode";
import { printRawEscPos } from "./PrintService";
import { resolveTokenPrint, type LayoutBlock, type TokenPrintConfig } from "./tokenPrintProfiles";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

const ESC = "\x1B";
const GS = "\x1D";
export const CMD = {
  init: `${ESC}@`,
  codePage: `${ESC}t\x00`,
  left: `${ESC}a\x00`,
  center: `${ESC}a\x01`,
  boldOn: `${ESC}E\x01`,
  boldOff: `${ESC}E\x00`,
  normal: `${GS}!\x00`,
  double: `${GS}!\x11`,
  tall: `${GS}!\x01`,
  big: `${GS}!\x33`,
  cut: `${ESC}i`,
  feed: (n: number) => `${ESC}d${String.fromCharCode(n)}`,
};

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

const pad = (text: string, width: number) => (text.length >= width ? text.slice(0, width) : text + " ".repeat(width - text.length));
const padLeft = (text: string, width: number) => (text.length >= width ? text.slice(0, width) : " ".repeat(width - text.length) + text);
const money = (value: unknown) => Number(value || 0).toFixed(2);

export function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of ascii(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if ((line + " " + word).trim().length > width) {
        if (line) out.push(line);
        line = word.length > width ? word.slice(0, width) : word;
      } else {
        line = (line + " " + word).trim();
      }
    }
    out.push(line);
  }
  return out;
}

const rule = (cols: number) => "-".repeat(cols);
const twoCol = (left: string, right: string, cols: number) =>
  pad(ascii(left), cols - Math.max(right.length, 1) - 1) + " " + padLeft(ascii(right), Math.max(right.length, 1));

function code128(data: string): string {
  const payload = `{B${data}`;
  return `${GS}h\x50${GS}w\x02${GS}H\x00${GS}k\x49${String.fromCharCode(payload.length)}${payload}`;
}

function nativeQr(data: string): string {
  const len = data.length + 3;
  const pL = String.fromCharCode(len % 256);
  const pH = String.fromCharCode(Math.floor(len / 256));
  return (
    `${GS}(k\x04\x00\x31\x41\x32\x00` + // model 2
    `${GS}(k\x03\x00\x31\x43\x05` + // module size 5
    `${GS}(k\x03\x00\x31\x45\x31` + // error correction M
    `${GS}(k${pL}${pH}\x31\x50\x30${data}` + // store
    `${GS}(k\x03\x00\x31\x51\x30` // print
  );
}

export function buildReceiptEscPos(payload: Any): string {
  const r = payload.receipt;
  const thermal = payload.print?.thermal || {};
  const company = payload.print?.company || {};
  const cols = columnsFor(thermal.thermalReceiptWidth);
  const wide = cols >= 48;
  const out: string[] = [CMD.init, CMD.codePage, CMD.center, CMD.boldOn];
  if (!thermal.hideThermalHeader) {
    out.push(`${ascii(company.name || thermal.thermalHeaderText || "")}\n`, CMD.boldOff);
    for (const line of wrap(company.address || "", cols)) if (line) out.push(`${line}\n`);
    if (company.phone) out.push(`Ph ${ascii(company.phone)}\n`);
    if (company.tax_number) out.push(`${taxNumberText(payload)}\n`);
  }
  out.push(CMD.boldOff, `${rule(cols)}\n`);
  if ((r.tokens || []).length) {
    out.push("TOKENS\n", CMD.left);
    for (const t of r.tokens) out.push(CMD.double, `${ascii(t.token)} `, CMD.normal, `${ascii(t.label)} x${t.pieces}\n`);
    out.push(CMD.center);
  } else if (r.token) {
    out.push("TOKEN\n", CMD.big, `${ascii(r.token)}\n`, CMD.normal);
  } else {
    out.push("ORDER\n", CMD.double, `${ascii(r.order_no)}\n`, CMD.normal);
  }
  if (r.is_express) out.push(CMD.boldOn, "*** EXPRESS ***\n", CMD.boldOff);
  out.push(`${rule(cols)}\n`, CMD.left);
  out.push(`${twoCol(`Order: ${r.order_no}`, r.invoice_no ? `Inv: ${r.invoice_no}` : "", cols)}\n`);
  out.push(`In : ${ascii(String(r.received_at || "").replace("T", " "))}\n`);
  out.push(CMD.boldOn, `Due: ${ascii(String(r.promised_at || "").replace("T", " "))}\n`, CMD.boldOff);
  out.push(`Cust: ${ascii(r.customer_name)}\n`, `Mob : ${ascii(r.customer_mobile)}\n`, `${rule(cols)}\n`);
  if (wide) out.push(`${pad("Item / Service", 26)}${padLeft("Qty", 5)}${padLeft("Rate", 8)}${padLeft("Amt", 9)}\n`);
  else out.push(`${pad("Item / Service", 18)}${padLeft("Qty", 5)}${padLeft("Amt", 9)}\n`);
  for (const line of r.lines || []) {
    const qty = Number(line.qty) % 1 ? Number(line.qty).toFixed(3) : String(Number(line.qty));
    const name = ascii(line.description);
    if (wide) {
      out.push(`${pad(name, 26)}${padLeft(qty, 5)}${padLeft(money(line.rate), 8)}${padLeft(money(line.amount), 9)}\n`);
      if (name.length > 26) out.push(`  ${name.slice(26, 26 + cols - 2)}\n`);
    } else {
      out.push(`${pad(name, 18)}${padLeft(qty, 5)}${padLeft(money(line.amount), 9)}\n`);
      if (name.length > 18) out.push(`  ${name.slice(18, 18 + cols - 2)}\n`);
    }
  }
  for (const addon of r.addons || []) out.push(`${twoCol(`+ ${addon.name} x${Number(addon.qty)}`, money(addon.amount), cols)}\n`);
  out.push(`${rule(cols)}\n`);
  out.push(`${twoCol(`Pieces: ${r.pieces_total}   Total`, money(r.grand_total), cols)}\n`);
  if (Number(r.discount_amount)) out.push(`${twoCol("Discount", money(r.discount_amount), cols)}\n`);
  out.push(`${twoCol(`Tax (${r.tax_mode === "inclusive" ? "incl" : "excl"})`, money(r.tax_amount), cols)}\n`);
  out.push(`${twoCol("Paid", money(r.paid), cols)}\n`, CMD.boldOn, `${twoCol("BALANCE", money(r.balance), cols)}\n`, CMD.boldOff);
  if ((r.conditions || []).length) {
    out.push(`${rule(cols)}\n`, "Noted at receipt (pre-existing):\n");
    for (const c of r.conditions) {
      const notes = (c.conditions || []).map((x: Any) => [x.type, x.location].filter(Boolean).join(" - ")).join(", ");
      for (const line of wrap(`#${String(c.piece_seq).padStart(2, "0")} ${c.garment_label}: ${notes}`, cols)) out.push(`${line}\n`);
    }
  }
  out.push(`${rule(cols)}\n`, CMD.center);
  if (thermal.thermalShowQrCode && r.qr) out.push(nativeQr(r.qr), "\n");
  else out.push(CMD.double, `${ascii(r.order_no)}\n`, CMD.normal);
  for (const line of wrap(collectText(r), cols)) out.push(`${line}\n`);
  out.push(CMD.left);
  for (const line of wrap(r.terms || "", cols)) out.push(`${line}\n`);
  if (!thermal.hideThermalFooter && thermal.thermalFooterText) out.push(CMD.center, `${ascii(thermal.thermalFooterText)}\n`, CMD.left);
  out.push(CMD.feed(4), CMD.cut);
  return out.join("");
}

export function buildTagsEscPos(payload: Any, reprint = false): string {
  const thermal = payload.print?.thermal || {};
  const cols = columnsFor(thermal.thermalReceiptWidth);
  const barcode = payload.settings?.tag_barcode !== false;
  const out: string[] = [CMD.init, CMD.codePage];
  for (const tag of payload.tags || []) {
    const seq = `${String(tag.piece_seq).padStart(2, "0")}/${tag.pieces_total}${reprint ? " R" : ""}`;
    out.push(CMD.left, CMD.double, `${ascii(tag.token)} `, CMD.normal, `${twoCol(ascii(tag.order_no), seq, cols - 8)}\n`);
    out.push(CMD.boldOn, `${ascii(tag.garment_label).toUpperCase()}${tag.is_express ? "  EXP" : ""}\n`, CMD.boldOff);
    out.push(`${ascii(tag.service).slice(0, cols)}\n`);
    out.push(`${twoCol(`Due ${ascii(String(tag.due || "").replace("T", " ").slice(5, 16))}`, ascii(tag.branch_name || ""), cols)}\n`);
    if (barcode) out.push(CMD.center, code128(tag.tag_code), "\n", ascii(tag.tag_code), "\n", CMD.left);
    else out.push(CMD.center, CMD.double, `${ascii(tag.tag_code)}\n`, CMD.normal, CMD.left);
    if ((tag.conditions || []).length) out.push(`! ${ascii(tag.conditions.join(", ")).slice(0, cols - 2)}\n`);
    out.push(CMD.feed(3), CMD.cut);
  }
  return out.join("");
}

export function buildTokensEscPos(payload: Any, reprint = false): string {
  const thermal = payload.print?.thermal || {};
  const cols = columnsFor(thermal.thermalReceiptWidth);
  const out: string[] = [CMD.init, CMD.codePage];
  for (const t of payload.tokens || []) {
    out.push(CMD.center, "TOKEN", t.count > 1 ? ` ${t.seq}/${t.count}` : "", reprint ? " R" : "", "\n");
    out.push(CMD.big, `${ascii(t.token)}\n`, CMD.normal, CMD.boldOn, `${ascii(t.label).toUpperCase()} - ${t.pieces} pcs\n`, CMD.boldOff);
    out.push(CMD.left, `${twoCol(ascii(t.order_no), t.is_express ? "EXPRESS" : "", cols)}\n`);
    for (const item of t.items || []) out.push(`${twoCol(ascii(item.label), `x${Number(item.qty)}`, cols)}\n`);
    out.push(`${twoCol(`Due ${ascii(String(t.due || "").replace("T", " ").slice(5, 16))}`, ascii(t.branch_name || ""), cols)}\n`);
    if (t.customer_mobile) out.push(`${ascii(t.customer_mobile)}\n`);
    out.push(CMD.feed(3), CMD.cut);
  }
  return out.join("");
}

// ── Browser fallback (existing OS print dialog) ──────────────────────────────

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
    ${r.is_express ? '<div class="c b">*** EXPRESS ***</div>' : ""}<hr/>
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
      <div class="row"><span>${esc(t.order_no)}</span><span class="b">${t.is_express ? "EXPRESS" : ""}</span></div>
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
      <div class="b">${esc(String(tag.garment_label).toUpperCase())}${tag.is_express ? " &middot; EXP" : ""}</div>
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
  return String(Number(n.toFixed(2)));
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

const SLIP_CSS = (cfg: TokenPrintConfig) => `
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
      .slip .escprev .bar { margin: 0.5mm 0; } .slip .esc-cut { border-top: 1px dashed #999; margin-top: 2mm; }
      .slip .row2 { display: flex; justify-content: space-between; gap: 1.5mm; } .slip .row2 > span:last-child { text-align: right; }
      .slip .note { text-align: center; font-weight: 800; margin-top: 1.2mm; overflow-wrap: anywhere; }
      .slip .copy { text-align: center; font-size: 0.85em; margin-top: 1mm; }
      .slip table.bill { width: 100%; border-collapse: collapse; }
      .slip table.bill th { font-size: 0.85em; text-align: right; border-bottom: 2px solid #000; padding-bottom: 0.4mm; }
      .slip table.bill th:first-child, .slip table.bill td:first-child { text-align: left; overflow-wrap: anywhere; }
      .slip table.bill td { vertical-align: top; padding: 0.3mm 0; }
      .slip table.bill td.n { text-align: right; white-space: nowrap; padding-left: 1.5mm; }
      .slip table.bill th:nth-child(2), .slip table.bill td:nth-child(2) { text-align: center; }`;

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
  if (balance <= 0.009) return "PAID IN FULL";
  return paid > 0.009 ? "PARTLY PAID" : "PAY LATER";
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
    const cgst = Math.round((tax * 100) / 2) / 100;
    const sgst = Math.round((tax - cgst) * 100) / 100;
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

/** Text centred in a fixed-width column (QTY sits under its header). */
const centre = (text: string, width: number) => {
  if (text.length >= width) return text.slice(0, width);
  const left = Math.ceil((width - text.length) / 2);
  return " ".repeat(left) + text + " ".repeat(width - text.length - left);
};

/** Bill table: ITEM | QTY | RATE | AMT. Narrow paper (58 mm) falls back to two lines per item. */
function billTableEsc(r: Any, cols: number): string[] {
  const rows = billRows(r);
  if (!rows.length) return [];
  const out: string[] = [`${rule(cols)}\n`];
  if (cols >= 40) {
    const nameW = cols - 27;
    out.push(CMD.boldOn, `${pad("ITEM", nameW)}${centre("QTY", 6)}${padLeft("RATE", 9)}${padLeft("AMT", 12)}\n`, CMD.boldOff, `${rule(cols)}\n`);
    for (const l of rows) {
      const parts = wrap(l.description, nameW - 1);
      out.push(`${pad(parts[0] || "", nameW)}${centre(rowQty(l), 6)}${padLeft(money(l.rate), 9)}${padLeft(money(l.amount), 12)}\n`);
      for (const part of parts.slice(1)) out.push(`  ${part}\n`);
    }
  } else {
    out.push(CMD.boldOn, `${twoCol("ITEM", "AMOUNT", cols)}\n`, CMD.boldOff);
    for (const l of rows) {
      for (const line of wrap(l.description, cols)) if (line) out.push(`${line}\n`);
      out.push(`${twoCol(`  ${rowQty(l)} x ${money(l.rate)}`, money(l.amount), cols)}\n`);
    }
  }
  return out;
}

function totalsEsc(r: Any, cols: number, totalLabel: string, india = true): string[] {
  const out: string[] = [`${rule(cols)}\n`];
  let others = false;
  for (const row of totalRows(r, totalLabel, india)) {
    if (row.strong) {
      if (others) out.push(`${rule(cols)}\n`);
      out.push(CMD.boldOn, `${twoCol(row.label, row.value, cols)}\n`, CMD.boldOff, `${rule(cols)}\n`);
    } else {
      others = true;
      out.push(`${twoCol(row.label, row.value, cols)}\n`);
    }
  }
  return out;
}

function billTableHtml(r: Any): string {
  const rows = billRows(r);
  if (!rows.length) return "";
  return `<hr/><table class="bill"><thead><tr><th>ITEM</th><th>QTY</th><th>RATE</th><th>AMT</th></tr></thead><tbody>${rows.map((l) =>
    `<tr><td>${esc(l.description)}</td><td class="n">${esc(rowQty(l))}</td><td class="n">${money(l.rate)}</td><td class="n">${money(l.amount)}</td></tr>`).join("")}</tbody></table>`;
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
  return { state, paid, balance, stamp: RECEIPT_STATE[state] || "", paidLabel: method && paid > 0.009 ? `${base} (${method})` : base };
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
    const one = () => `<div class="slip" data-laundry-print="token-slip" data-layout="custom">${escToHtml(renderBlocksEsc(payload, customBlocks(cfg, "bag")!, "bag", !!opts.reprint), cfg)}</div>`;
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
      ${r.is_express ? '<div class="kind">*** EXPRESS ***</div>' : ""}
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
      ${r.is_express ? '<div class="kind">*** EXPRESS ***</div>' : ""}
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
  if (custom) return `<div class="slip" data-laundry-print="order-receipt" data-layout="custom">${escToHtml(renderBlocksEsc(payload, custom, "receipt", !!opts.reprint), cfg)}</div>`;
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
      ${r.is_express ? '<div class="kind">*** EXPRESS ***</div>' : ""}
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
  const paidInFull = Number(payment.balance_after) <= 0.009;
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

/** "Label    value" rows. wrap() collapses spaces, so only the value is wrapped (hanging indent). */
const kvLines = (label: string, value: unknown, cols: number): string[] =>
  value === null || value === undefined || value === ""
    ? []
    : wrap(String(value), Math.max(cols - 9, 8)).map((line, i) => `${i === 0 ? pad(label, 9) : " ".repeat(9)}${line}`);

/** Feed enough paper for the last line to clear the cutter (about 19 mm), then cut. */
const slipEnd = () => [CMD.feed(5), CMD.cut];

/** Shop name (double size when it fits), phone; full header adds address and tax number. Centred. */
function shopHeaderEsc(payload: Any, cols: number, full: boolean): string[] {
  const company = payload.print?.company || {};
  const name = ascii(shopName(payload)).trim();
  const out: string[] = [CMD.center];
  if (name && name.length * 2 <= cols) out.push(CMD.boldOn, CMD.double, `${name}\n`, CMD.normal, CMD.boldOff);
  else {
    out.push(CMD.boldOn);
    for (const line of wrap(name, cols)) if (line) out.push(`${line}\n`);
    out.push(CMD.boldOff);
  }
  if (full) for (const line of wrap(company.address || "", cols)) if (line) out.push(`${line}\n`);
  if (company.phone) out.push(`Ph ${ascii(company.phone)}\n`);
  if (full) for (const line of wrap(taxNumberText(payload), cols)) if (line) out.push(`${line}\n`);
  return out;
}

/** One item row: label wrapped to the paper, quantity right-aligned on the first line. */
function itemRowsEsc(label: string, qty: string, cols: number): string[] {
  const parts = wrap(label, Math.max(cols - qty.length - 1, 8));
  const rows = [twoCol(parts[0] || "", qty, cols)];
  for (const part of parts.slice(1)) rows.push(`  ${part}`);
  return rows;
}

/** Terms, left aligned, each point on its own line (wrapped lines indent under the point). */
function termsEsc(r: Any, cols: number): string[] {
  const out: string[] = [];
  for (const term of termsLines(r)) wrap(term, cols - 2).forEach((line, i) => { if (line) out.push(`${i ? "  " : ""}${line}\n`); });
  return out.length ? [CMD.left, ...out] : [];
}

export function buildTokenSlipEscPos(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  setClock(payload);
  const custom = customBlocks(cfg, "bag");
  if (custom) {
    const one = () => renderBlocksEsc(payload, custom, "bag", !!opts.reprint) + slipEnd().join("");
    return CMD.init + CMD.codePage + (cfg.copies === 2 ? one() + one() : one());
  }
  const cols = cfg.columns;
  const heavy = "=".repeat(cols);
  const head = slipHeadline(r);
  const { items, more } = slipItems(r);
  const title = `** STORE / BAG COPY **${opts.reprint ? " REPRINT" : ""}\n`;
  const itemRows = () => {
    const out: string[] = [];
    if (!cfg.show_items || !items.length) return out;
    out.push(`${rule(cols)}\n`);
    for (const i of items) for (const row of itemRowsEsc(i.label, i.qty, cols)) out.push(`${row}\n`);
    if (more) out.push(`+ ${more} more\n`);
    return out;
  };
  const mini = () => {
    const out: string[] = [CMD.center, title, `${head.title}\n`];
    out.push(CMD.boldOn, CMD.big, `${ascii(head.big)}\n`, CMD.normal);
    if (r.is_express) out.push("*** EXPRESS ***\n");
    out.push(CMD.tall, `Due: ${dueShort(r.promised_at)}\n`, CMD.normal, CMD.boldOff, CMD.left);
    out.push(`${twoCol(ascii(r.customer_name || "").slice(0, cols - 12), head.title === "ORDER SLIP" ? "" : ascii(r.order_no || ""), cols)}\n`);
    out.push(...itemRows());
    out.push(`${rule(cols)}\n`, CMD.boldOn, `${twoCol("Pcs", String(r.pieces_total ?? ""), cols)}\n`, CMD.boldOff, ...slipEnd());
    return out.join("");
  };
  const standard = () => {
    const out: string[] = [...shopHeaderEsc(payload, cols, false), CMD.boldOn, title, CMD.boldOff, `${heavy}\n`];
    out.push(`${head.title}\n`);
    out.push(CMD.boldOn, CMD.big, `${ascii(head.big)}\n`, CMD.normal, `${slipDate(r)}\n`, CMD.boldOff);
    if (r.is_express) out.push(CMD.boldOn, "*** EXPRESS ***\n", CMD.boldOff);
    out.push(CMD.left);
    for (const t of head.extra) out.push(`${twoCol(`${t.token} ${t.label}`, `${t.pieces} pcs`, cols)}\n`);
    out.push(`${heavy}\n`);
    const rows = [
      ...(head.title === "ORDER SLIP" ? [] : kvLines("Order", r.order_no, cols)),
      ...kvLines("Name", r.customer_name, cols),
      ...(cfg.show_mobile ? kvLines("Mobile", r.customer_mobile, cols) : []),
      ...kvLines("Received", shortDate(r.received_at), cols),
    ];
    for (const line of rows) out.push(`${line}\n`);
    const delivery = kvLines("Delivery", shortDate(r.promised_at), cols);
    if (delivery.length) out.push(CMD.boldOn, ...delivery.map((line) => `${line}\n`), CMD.boldOff);
    out.push(...itemRows());
    out.push(`${rule(cols)}\n`, CMD.boldOn, `${twoCol("Pieces", String(r.pieces_total ?? ""), cols)}\n`, CMD.boldOff, ...slipEnd());
    return out.join("");
  };
  const one = isMini(cfg) ? mini : standard;
  return CMD.init + CMD.codePage + (cfg.copies === 2 ? one() + one() : one());
}

export function buildPaymentReceiptEscPos(payload: Any, payment: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  setClock(payload);
  const cfg = tokenConfig(payload);
  const cols = cfg.columns;
  const heavy = "=".repeat(cols);
  const out: string[] = [CMD.init, CMD.codePage, ...shopHeaderEsc(payload, cols, true), `${heavy}\n`];
  out.push(CMD.boldOn, `PAYMENT RECEIPT${opts.reprint ? " - REPRINT" : ""}\n`, CMD.boldOff, `${heavy}\n`, CMD.left);
  const rows: [string, unknown][] = [
    ["Receipt", paymentRef(r, payment)], ["Date", shortDate(payment.at_local)], ["Token", tokenText(r)],
    ["Order", r.order_no], ["Name", r.customer_name], ["Mobile", r.customer_mobile],
    ["Received", shortDate(r.received_at)], ["Delivery", shortDate(r.promised_at)],
  ];
  for (const [label, value] of rows) for (const line of kvLines(label, value, cols)) out.push(`${line}\n`);
  out.push(...billTableEsc(r, cols), ...totalsEsc(r, cols, "Order total", isIndia(payload)));
  out.push(CMD.boldOn, CMD.tall, `${twoCol("RECEIVED", money(payment.amount), cols)}\n`, CMD.normal, CMD.boldOff);
  for (const line of kvLines("Method", methodText(payment.method), cols)) out.push(`${line}\n`);
  out.push(`${twoCol("Paid before", money(payment.previously_paid), cols)}\n`);
  out.push(CMD.boldOn, CMD.tall, `${twoCol("BALANCE", money(payment.balance_after), cols)}\n`, CMD.normal, CMD.boldOff);
  out.push(CMD.center, CMD.boldOn, Number(payment.balance_after) <= 0.009 ? "[ PAID IN FULL ]\n" : "[ PARTIALLY PAID ]\n", CMD.boldOff);
  if (showBarcode(cfg) && r.order_no) out.push("\n", code128(String(r.order_no)), "\n", `${ascii(r.order_no)}\n`);
  out.push(`${rule(cols)}\n`);
  if (showTerms(cfg)) out.push(...termsEsc(r, cols));
  out.push(CMD.center, CMD.boldOn, "Thank you, visit again\n", CMD.boldOff, CMD.left, ...slipEnd());
  return out.join("");
}

export function buildOrderReceiptEscPos(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  setClock(payload);
  const custom = customBlocks(cfg, "receipt");
  if (custom) return CMD.init + CMD.codePage + renderBlocksEsc(payload, custom, "receipt", !!opts.reprint) + slipEnd().join("");
  const cols = cfg.columns;
  const heavy = "=".repeat(cols);
  const head = slipHeadline(r);
  const due = dueInfo(r);
  const reprint = opts.reprint ? " - REPRINT" : "";
  const dueBlock = () => {
    if (!due.state) return [];
    return [`${twoCol(due.paidLabel, money(due.paid), cols)}\n`,
      CMD.boldOn, CMD.tall, `${twoCol("BALANCE DUE", money(due.balance), cols)}\n`, CMD.normal, CMD.boldOff,
      CMD.center, CMD.boldOn, `[ ${due.stamp} ]\n`, CMD.boldOff];
  };
  const barcode = () => (showBarcode(cfg) && r.order_no ? [CMD.center, "\n", code128(String(r.order_no)), "\n", `${ascii(r.order_no)}\n`] : []);
  if (isCompact(cfg)) {
    const company = payload.print?.company || {};
    const out: string[] = [CMD.init, CMD.codePage, CMD.center, CMD.boldOn];
    for (const line of wrap(shopName(payload), cols)) if (line) out.push(`${line}\n`);
    out.push(CMD.boldOff);
    const sub = [company.phone ? `Ph ${ascii(company.phone)}` : "", Number(r.tax_amount) > 0 ? taxNumberText(payload) : ""].filter(Boolean).join(" | ");
    for (const line of wrap(sub, cols)) if (line) out.push(`${line}\n`);
    out.push(`${heavy}\n`, CMD.boldOn, CMD.double, `${head.title === "ORDER SLIP" ? "ORDER" : head.title} ${ascii(head.big)}`.slice(0, Math.floor(cols / 2)), "\n", CMD.normal);
    if (reprint) out.push("REPRINT\n");
    out.push(CMD.boldOff, CMD.left);
    out.push(CMD.boldOn, `${twoCol(head.title === "ORDER SLIP" ? "" : ascii(r.order_no || ""), `Due: ${dueShort(r.promised_at)}`, cols)}\n`, CMD.boldOff);
    const who = `${ascii(r.customer_name || "")}${cfg.show_mobile && r.customer_mobile ? ` (${ascii(r.customer_mobile)})` : ""}`;
    for (const line of wrap(who, cols)) if (line) out.push(`${line}\n`);
    out.push(...billTableEsc(r, cols), `${rule(cols)}\n`);
    for (const row of compactTotals(payload, r)) out.push(`${twoCol(row.label, row.value, cols)}\n`);
    out.push(CMD.boldOn, `${twoCol(`Pcs: ${r.pieces_total ?? ""}`, `TOTAL ${money(r.grand_total)}`, cols)}\n`, CMD.boldOff, `${rule(cols)}\n`);
    out.push(...dueBlock(), ...barcode());
    out.push(CMD.center, CMD.boldOn, "Thank you, visit again\n", CMD.boldOff, CMD.left, ...slipEnd());
    return out.join("");
  }
  const out: string[] = [CMD.init, CMD.codePage, ...shopHeaderEsc(payload, cols, true), `${heavy}\n`];
  out.push(CMD.boldOn, `ORDER RECEIPT${reprint}\n`, CMD.boldOff);
  if (head.title !== "ORDER SLIP") out.push(`${head.title}\n`);
  out.push(CMD.boldOn, CMD.big, `${ascii(head.big)}\n`, CMD.normal, `${slipDate(r)}\n`, CMD.boldOff);
  if (r.is_express) out.push(CMD.boldOn, "*** EXPRESS ***\n", CMD.boldOff);
  out.push(CMD.left);
  for (const t of head.extra) out.push(`${twoCol(`${t.token} ${t.label}`, `${t.pieces} pcs`, cols)}\n`);
  out.push(`${heavy}\n`);
  const rows = [
    ...(head.title === "ORDER SLIP" ? [] : kvLines("Order", r.order_no, cols)),
    ...kvLines("Name", r.customer_name, cols),
    ...(cfg.show_mobile ? kvLines("Mobile", r.customer_mobile, cols) : []),
    ...kvLines("Received", shortDate(r.received_at), cols),
  ];
  for (const line of rows) out.push(`${line}\n`);
  const delivery = kvLines("Delivery", shortDate(r.promised_at), cols);
  if (delivery.length) out.push(CMD.boldOn, ...delivery.map((line) => `${line}\n`), CMD.boldOff);
  out.push(...billTableEsc(r, cols));
  out.push(`${rule(cols)}\n`, CMD.boldOn, `${twoCol("Pieces", String(r.pieces_total ?? ""), cols)}\n`, CMD.boldOff);
  out.push(...totalsEsc(r, cols, "TOTAL", isIndia(payload)));
  out.push(...dueBlock(), ...barcode(), CMD.center, `${rule(cols)}\n`);
  if (showTerms(cfg)) out.push(...termsEsc(r, cols));
  out.push(CMD.center, CMD.boldOn);
  for (const line of wrap("Thank you, visit again", cols)) if (line) out.push(`${line}\n`);
  out.push(CMD.boldOff, CMD.left, ...slipEnd());
  return out.join("");
}

/* ── Custom layouts: blocks printed in the shop's order (Print Settings > Token Print > Custom) ── */

const SIZE_CMD: Record<string, string> = { normal: CMD.normal, tall: CMD.tall, double: CMD.double };
const ALIGN_CMD: Record<string, string> = { left: CMD.left, center: CMD.center, right: `${ESC}a\x02` };

/** A styled free-text block: alignment, bold and size, wrapped to the paper (half the columns when double). */
function styledTextEsc(b: LayoutBlock, text: string, cols: number): string[] {
  if (!text.trim()) return [];
  const width = b.size === "double" ? Math.floor(cols / 2) : cols;
  const out: string[] = [ALIGN_CMD[b.align || "left"] || CMD.left, b.bold ? CMD.boldOn : CMD.boldOff, SIZE_CMD[b.size || "normal"] || CMD.normal];
  for (const raw of text.split("\n")) for (const line of wrap(raw, width)) if (line) out.push(`${line}\n`);
  return out;
}

/** Shop name and phone, the short header (bag copy, compact receipt). GSTIN only on a taxed bill. */
function shopShortEsc(payload: Any, r: Any, cols: number, withTax: boolean): string[] {
  const company = payload.print?.company || {};
  const out: string[] = [CMD.center, CMD.boldOn];
  for (const line of wrap(shopName(payload), cols)) if (line) out.push(`${line}\n`);
  out.push(CMD.boldOff);
  const sub = [company.phone ? `Ph ${ascii(company.phone)}` : "", withTax && Number(r.tax_amount) > 0 ? taxNumberText(payload) : ""].filter(Boolean).join(" | ");
  for (const line of wrap(sub, cols)) if (line) out.push(`${line}\n`);
  return out;
}

function paymentEsc(r: Any, cols: number): string[] {
  const due = dueInfo(r);
  if (!due.state) return [];
  return [CMD.left, `${twoCol(due.paidLabel, money(due.paid), cols)}\n`,
    CMD.boldOn, CMD.tall, `${twoCol("BALANCE DUE", money(due.balance), cols)}\n`, CMD.normal, CMD.boldOff,
    CMD.center, CMD.boldOn, `[ ${due.stamp} ]\n`, CMD.boldOff];
}

const barcodeEsc = (r: Any) => (r.order_no ? [CMD.center, "\n", code128(String(r.order_no)), "\n", `${ascii(r.order_no)}\n`] : []);

/** Clothes list with quantities, no prices (bag copy). */
function clothesEsc(r: Any, cols: number, withRule: boolean): string[] {
  const { items, more } = slipItems(r);
  if (!items.length) return [];
  const out: string[] = withRule ? [`${rule(cols)}\n`] : [];
  for (const i of items) for (const row of itemRowsEsc(i.label, i.qty, cols)) out.push(`${row}\n`);
  if (more) out.push(`+ ${more} more\n`);
  return out;
}

function detailsEsc(r: Any, cfg: TokenPrintConfig, cols: number): string[] {
  const head = slipHeadline(r);
  const out: string[] = [CMD.left];
  const rows = [
    ...(head.title === "ORDER SLIP" ? [] : kvLines("Order", r.order_no, cols)),
    ...kvLines("Name", r.customer_name, cols),
    ...(cfg.show_mobile ? kvLines("Mobile", r.customer_mobile, cols) : []),
    ...kvLines("Received", shortDate(r.received_at), cols),
  ];
  for (const line of rows) out.push(`${line}\n`);
  const delivery = kvLines("Delivery", shortDate(r.promised_at), cols);
  if (delivery.length) out.push(CMD.boldOn, ...delivery.map((line) => `${line}\n`), CMD.boldOff);
  return out;
}

function tokenBlockEsc(r: Any, cols: number): string[] {
  const head = slipHeadline(r);
  const out: string[] = [CMD.center, `${head.title}\n`, CMD.boldOn, CMD.big, `${ascii(head.big)}\n`, CMD.normal, `${slipDate(r)}\n`, CMD.boldOff];
  if (r.is_express) out.push(CMD.boldOn, "*** EXPRESS ***\n", CMD.boldOff);
  out.push(CMD.left);
  for (const t of head.extra) out.push(`${twoCol(`${t.token} ${t.label}`, `${t.pieces} pcs`, cols)}\n`);
  return out;
}

function blockEsc(b: LayoutBlock, payload: Any, slip: "receipt" | "bag"): string[] {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  const cols = cfg.columns;
  const head = slipHeadline(r);
  const customer = `${ascii(r.customer_name || "")}${cfg.show_mobile && r.customer_mobile ? ` (${ascii(r.customer_mobile)})` : ""}`;
  switch (b.type) {
    case "shop": return shopHeaderEsc(payload, cols, true);
    case "shop_short": return shopShortEsc(payload, r, cols, slip === "receipt");
    case "title": return styledTextEsc(b, b.text ?? "", cols);
    case "text": return styledTextEsc(b, b.text ?? "", cols);
    case "token": return tokenBlockEsc(r, cols);
    case "token_line":
      return [CMD.center, CMD.boldOn, CMD.double, `${head.title === "ORDER SLIP" ? "ORDER" : head.title} ${ascii(head.big)}`.slice(0, Math.floor(cols / 2)), "\n", CMD.normal,
        CMD.left, `${twoCol(head.title === "ORDER SLIP" ? "" : ascii(r.order_no || ""), `Due: ${dueShort(r.promised_at)}`, cols)}\n`, CMD.boldOff];
    case "due": return [CMD.center, CMD.boldOn, CMD.tall, `Due: ${dueShort(r.promised_at)}\n`, CMD.normal, CMD.boldOff];
    case "details": return detailsEsc(r, cfg, cols);
    case "customer_line": return [CMD.left, ...wrap(customer, cols).filter(Boolean).map((line) => `${line}\n`)];
    case "items": return slip === "receipt" ? billTableEsc(r, cols) : cfg.show_items ? clothesEsc(r, cols, false) : [];
    case "pieces": return [CMD.left, CMD.boldOn, `${twoCol("Pieces", String(r.pieces_total ?? ""), cols)}\n`, CMD.boldOff];
    case "totals": return totalsEsc(r, cols, "TOTAL", isIndia(payload)).slice(1);
    case "totals_short": {
      const out: string[] = [CMD.left];
      for (const row of compactTotals(payload, r)) out.push(`${twoCol(row.label, row.value, cols)}\n`);
      out.push(CMD.boldOn, `${twoCol(`Pcs: ${r.pieces_total ?? ""}`, `TOTAL ${money(r.grand_total)}`, cols)}\n`, CMD.boldOff);
      return out;
    }
    case "payment": return paymentEsc(r, cols);
    case "barcode": return barcodeEsc(r);
    case "terms": return termsEsc(r, cols);
    default: return [];
  }
}

/** A custom slip: every visible block in order, with its dividers; printer state reset after each block. */
function renderBlocksEsc(payload: Any, blocks: LayoutBlock[], slip: "receipt" | "bag", reprint: boolean): string {
  const cols = tokenConfig(payload).columns;
  const out: string[] = [];
  if (reprint) out.push(CMD.center, CMD.boldOn, "- REPRINT -\n", CMD.boldOff, CMD.left);
  for (const b of blocks) {
    if (!b.visible) continue;
    const body = blockEsc(b, payload, slip);
    if (!body.length) continue;
    if (b.dividerTop) out.push(CMD.left, `${rule(cols)}\n`);
    out.push(...body, CMD.normal, CMD.boldOff, CMD.left);
    if (b.dividerBottom) out.push(`${rule(cols)}\n`);
  }
  return out.join("");
}

/** One block of a custom layout as it prints, for the Laundry Print Studio canvas (click to select). */
export function blockPreviewHtml(payload: Any, b: LayoutBlock, slip: "receipt" | "bag"): string {
  const cfg = tokenConfig(payload);
  setClock(payload);
  const cols = cfg.columns;
  const parts: string[] = [CMD.init];
  if (b.dividerTop) parts.push(`${rule(cols)}\n`);
  parts.push(...blockEsc(b, payload, slip), CMD.normal, CMD.boldOff, CMD.left);
  if (b.dividerBottom) parts.push(`${rule(cols)}\n`);
  return escToHtml(parts.join(""), cfg);
}

const customBlocks = (cfg: TokenPrintConfig, slip: "receipt" | "bag"): LayoutBlock[] | null => {
  if (slip === "receipt") return cfg.receipt_layout === "custom" && cfg.receipt_blocks?.length ? cfg.receipt_blocks : null;
  return cfg.token_layout === "custom" && cfg.token_blocks?.length ? cfg.token_blocks : null;
};

/**
 * Screen / browser copy of an ESC/POS slip, drawn from the very bytes sent to the printer (monospace, the
 * paper's column count), so the preview of a custom layout cannot drift from the print. Handles the
 * commands these builders use: reset, align, bold, character size, Code128 barcode, feed, cut.
 */
export function escToHtml(raw: string, cfg: TokenPrintConfig): string {
  type Style = { align: string; bold: boolean; w: number; h: number };
  let style: Style = { align: "left", bold: false, w: 1, h: 1 };
  let lineStyle: Style | null = null;
  let buf = "";
  const parts: string[] = [];
  const flush = () => {
    const st = lineStyle || style;
    const text = buf ? esc(buf) : "&nbsp;";
    parts.push(`<div class="el" style="text-align:${st.align};font-weight:${st.bold ? 800 : 400};height:${st.h * 1.2}em">`
      + `<span style="display:inline-block;white-space:pre;transform:scale(${st.w},${st.h});transform-origin:top ${st.align}">${text}</span></div>`);
    buf = "";
    lineStyle = null;
  };
  for (let i = 0; i < raw.length; i += 1) {
    const c = raw[i];
    if (c === ESC) {
      const n = raw[i + 1];
      const v = raw.charCodeAt(i + 2);
      if (n === "@") { style = { align: "left", bold: false, w: 1, h: 1 }; i += 1; }
      else if (n === "a") { style = { ...style, align: v === 1 ? "center" : v === 2 ? "right" : "left" }; i += 2; }
      else if (n === "E") { style = { ...style, bold: v === 1 }; i += 2; }
      else if (n === "t" || n === "d") i += 2;
      else if (n === "i") { if (buf) flush(); parts.push('<div class="esc-cut"></div>'); i += 1; }
      else i += 1;
      continue;
    }
    if (c === GS) {
      const n = raw[i + 1];
      if (n === "!") { const v = raw.charCodeAt(i + 2); style = { ...style, w: (v >> 4) + 1, h: (v & 15) + 1 }; i += 2; }
      else if (n === "h" || n === "w" || n === "H") i += 2;
      else if (n === "k") {
        const len = raw.charCodeAt(i + 3);
        const data = raw.slice(i + 4, i + 4 + len).replace(/^\{B/, "");
        parts.push(`<div class="bar" style="display:flex;justify-content:center;margin:1mm 0">${tagBarcodeSvg(data, 0.3, 9)}</div>`);
        i += 3 + len;
      } else if (n === "(") i += 4 + raw.charCodeAt(i + 3) + raw.charCodeAt(i + 4) * 256;
      else i += 1;
      continue;
    }
    if (c === "\n") { flush(); continue; }
    if (!lineStyle) lineStyle = style;
    buf += c;
  }
  if (buf) flush();
  // Courier is 0.6 em per character; the slip box keeps 1.5 mm padding each side, so the columns fill the rest.
  const fontMm = (cfg.printable_mm - 3) / (cfg.columns * 0.602);
  return `<div class="escprev" style="font-family:'Courier New',Courier,monospace;font-size:${fontMm.toFixed(3)}mm;line-height:1.2;overflow:hidden">${parts.join("")}</div>`;
}

/** True for a payment that may be printed as a receipt: recorded, above zero, not cancelled. */
export function isPrintablePayment(payment: Any): boolean {
  return !!payment && Number(payment.amount) > 0 && !payment.cancelled && payment.kind !== "credit";
}

/** Print the customer order receipt (works for every order, also with nothing paid yet). */
export async function printOrderReceipt(payload: Any, channel: PrintChannel, reprint = false): Promise<boolean> {
  const cfg = tokenConfig(payload);
  if (channel === "qz") return printRawEscPos(buildOrderReceiptEscPos(payload, { reprint }));
  return printHtmlDocument(buildOrderReceiptHtml(payload, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** Print the customer token / order slip. Works in every token mode and with no payment. */
export async function printTokenSlip(payload: Any, channel: PrintChannel, reprint = false): Promise<boolean> {
  const cfg = tokenConfig(payload);
  if (channel === "qz") return printRawEscPos(buildTokenSlipEscPos(payload, { reprint }));
  return printHtmlDocument(buildTokenSlipHtml(payload, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** Print the receipt of one recorded payment. Refuses a zero or cancelled payment. */
export async function printPaymentReceipt(payload: Any, payment: Any, channel: PrintChannel, reprint = false): Promise<boolean> {
  if (!isPrintablePayment(payment)) return false;
  const cfg = tokenConfig(payload);
  if (channel === "qz") return printRawEscPos(buildPaymentReceiptEscPos(payload, payment, { reprint }));
  return printHtmlDocument(buildPaymentReceiptHtml(payload, payment, { reprint }), cfg.printable_mm, SLIP_CSS(cfg));
}

/** CSS for the on-screen preview of a slip (same rules as on paper). */
export function slipCss(cfg: TokenPrintConfig): string {
  return SLIP_CSS(cfg);
}

export function printHtmlDocument(bodyHtml: string, widthMm: number, extraCss = ""): Promise<boolean> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc || !frame.contentWindow) {
      frame.remove();
      resolve(false);
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Laundry print</title><style>
      @page { margin: 0; size: auto; }
      *, *::before, *::after { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #fff; min-width: 0; }
      body { width: ${widthMm}mm; max-width: 100%; padding: 0 1.5mm; overflow: hidden; font-family: Arial, Helvetica, sans-serif; font-size: 12px; font-weight: 700; color: #000; }
      * { color: #000; }
      hr { border: 0; border-top: 2px solid #000; margin: 2mm 0; }
      table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: 0.3mm 0; vertical-align: top; }
      .n { text-align: right; white-space: nowrap; } .c { text-align: center; } .b { font-weight: 800; }
      .token { font-size: 40px; line-height: 1.05; } .big { font-size: 18px; } .terms { font-size: 11px; margin-top: 2mm; }
      .tag { border-bottom: 2px dashed #000; padding: 2mm 0; page-break-after: always; break-after: page; }
      .tag .row { display: flex; justify-content: space-between; align-items: center; } .tag .token { font-size: 24px; }
      .code { font-family: "Courier New", monospace; } svg { display: block; margin: 1mm auto 0; shape-rendering: crispEdges; }
      ${extraCss}
    </style></head><body>${bodyHtml}</body></html>`);
    doc.close();
    window.setTimeout(() => {
      try {
        frame.contentWindow!.focus();
        frame.contentWindow!.print();
        resolve(true);
      } catch {
        resolve(false);
      } finally {
        window.setTimeout(() => frame.remove(), 1000);
      }
    }, 250);
  });
}

export type PrintChannel = "qz" | "browser";

export async function printLaundryReceipt(payload: Any, channel: PrintChannel): Promise<boolean> {
  if (channel === "qz") return printRawEscPos(buildReceiptEscPos(payload));
  return printHtmlDocument(buildReceiptHtml(payload), pageWidthMm(payload));
}

// Prints the order's customer token slips, or for orders made before token modes, one tag per
// garment. Nothing to print (no-token order, or output set to "none") counts as done.
export async function printLaundryTags(payload: Any, channel: PrintChannel, reprint = false): Promise<boolean> {
  const tokens = (payload.tokens || []).length > 0;
  if ((!tokens && !(payload.tags || []).length) || payload.settings?.tag_print_mode === "none") return true;
  if (channel === "qz" && payload.settings?.tag_print_mode === "receipt_printer") {
    return printRawEscPos(tokens ? buildTokensEscPos(payload, reprint) : buildTagsEscPos(payload, reprint));
  }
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

export function buildInvoiceEscPos(payload: Any, opts: { reprint?: boolean } = {}): string {
  const v = payload.invoice || {};
  const company = payload.print?.company || {};
  const cols = columnsFor(payload.print?.thermal?.thermalReceiptWidth);
  const out: string[] = [CMD.init, CMD.codePage, CMD.center, CMD.boldOn];
  for (const line of wrap(company.name || shopName(payload), cols)) if (line) out.push(`${line}\n`);
  out.push(CMD.boldOff);
  for (const extra of [company.address, company.phone ? `Ph ${company.phone}` : "", company.tax_number]) {
    for (const line of wrap(extra || "", cols)) if (line) out.push(`${line}\n`);
  }
  out.push(`${rule(cols)}\n`, CMD.boldOn, `INVOICE${opts.reprint ? " - REPRINT" : ""}\n`, CMD.boldOff, CMD.left);
  const head: [string, unknown][] = [
    ["Invoice", v.invoice_no || "-"], ["Date", shortDate(v.invoice_date)], ["Order", v.order_no],
    ["Token", v.token ? `${v.token} - ${longDate(v.token_date)}` : ""], ["Customer", v.customer_name], ["Mobile", v.customer_mobile],
  ];
  for (const [label, value] of head) if (value) out.push(`${twoCol(label, ascii(value), cols)}\n`);
  out.push(`${rule(cols)}\n`);
  for (const l of v.lines || []) {
    for (const line of wrap(l.description, cols)) out.push(`${line}\n`);
    out.push(`${twoCol(`  ${qtyLabel(l.qty, l.unit)} x ${money(l.rate)}`, money(l.amount), cols)}\n`);
  }
  out.push(`Pieces: ${v.pieces_total}\n`, `${rule(cols)}\n`);
  for (const [label, value, bold] of invoiceTotals(v)) {
    if (bold) out.push(CMD.boldOn);
    out.push(`${twoCol(label, value, cols)}\n`);
    if (bold) out.push(CMD.boldOff);
  }
  out.push(`${rule(cols)}\n`, CMD.center, `${PAY_STATUS[v.payment_status] || v.payment_status || ""}\n`);
  if ((v.payment_methods || []).length) out.push(`Paid by ${(v.payment_methods || []).join(", ")}\n`);
  out.push("Thank you\n", CMD.left, CMD.feed(3), CMD.cut);
  return out.join("");
}

export async function printLaundryInvoice(payload: Any, channel: PrintChannel, reprint = false): Promise<boolean> {
  if (channel === "qz") return printRawEscPos(buildInvoiceEscPos(payload, { reprint }));
  return printHtmlDocument(buildInvoiceHtml(payload, { reprint }), pageWidthMm(payload), INVOICE_CSS);
}

// Label left, value right; a long value wraps inside the paper width instead of being cut off.
export const INVOICE_CSS = `
  .iv { display: flex; justify-content: space-between; align-items: flex-start; gap: 2mm; }
  .iv > span:first-child { flex: 0 0 auto; }
  .iv > span:last-child { text-align: right; min-width: 0; overflow-wrap: anywhere; }
  .il { padding: 0.5mm 0; overflow-wrap: anywhere; }
`;
