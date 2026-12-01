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
import { resolveTokenPrint, type TokenPrintConfig } from "./tokenPrintProfiles";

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
    if (company.tax_number) out.push(`${ascii(company.tax_number)}\n`);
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
    ${company.tax_number ? `<div class="c">${esc(company.tax_number)}</div>` : ""}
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
const MAX_SLIP_ITEMS = 6;

export function tokenConfig(payload: Any): TokenPrintConfig {
  const t = payload?.print?.token;
  if (t && t.printable_mm) return t as TokenPrintConfig;
  return resolveTokenPrint({ thermalReceiptWidth: payload?.print?.thermal?.thermalReceiptWidth });
}

const shortDate = (value: unknown) => {
  const text = String(value || "").replace("T", " ");
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(text);
  if (!m) return text;
  return `${m[3]}-${m[2]}-${m[1]}${m[4] ? ` ${m[4]}` : ""}`;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
      .slip { font-size: ${TOKEN_FONT_PX[cfg.font_size] || 12}px; line-height: 1.25; padding: 1mm 0 3mm; page-break-after: always; break-after: page; }
      .slip:last-child { page-break-after: auto; break-after: auto; }
      .slip .shop { font-size: 1.15em; text-align: center; font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
      .slip .phone { text-align: center; font-size: 0.9em; }
      .slip .kind { text-align: center; font-size: 0.9em; letter-spacing: 0.08em; margin-top: 0.8mm; }
      .slip .tok { text-align: center; font-size: 2.1em; font-weight: 800; line-height: 1; margin-top: 0.3mm; overflow-wrap: anywhere; }
      .slip .tok.order { font-size: 1.5em; }
      .slip .tdate { text-align: center; font-size: 0.95em; margin-top: 0.3mm; }
      .slip hr { border: 0; border-top: 2px solid #000; margin: 1mm 0; }
      .slip .kv { display: flex; gap: 1.5mm; } .slip .kv > span:first-child { flex: 0 0 14mm; }
      .slip .kv > span:last-child { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
      .slip .it { display: flex; gap: 1.5mm; } .slip .it > span:first-child { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
      .slip .it > span:last-child { flex: 0 0 auto; white-space: nowrap; }
      .slip .amt { display: flex; justify-content: space-between; gap: 1.5mm; } .slip .amt > span:last-child { white-space: nowrap; }
      .slip .big { font-size: 1.3em; font-weight: 800; }
      .slip .note { text-align: center; margin-top: 1mm; overflow-wrap: anywhere; }
      .slip .copy { text-align: center; font-size: 0.85em; margin-top: 1mm; }`;

const kv = (label: string, value: unknown) =>
  value === null || value === undefined || value === ""
    ? ""
    : `<div class="kv"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;

function shopName(payload: Any): string {
  return payload.print?.company?.name || payload.print?.thermal?.thermalHeaderText || "";
}

export function buildTokenSlipHtml(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  const head = slipHeadline(r);
  const { items, more } = slipItems(r);
  const phone = payload.print?.company?.phone;
  const one = (copy: string) => `<div class="slip" data-laundry-print="token-slip">
      <div class="shop">${esc(shopName(payload))}</div>
      ${phone ? `<div class="phone">Ph ${esc(phone)}</div>` : ""}
      <div class="kind">${head.title}${opts.reprint ? " &middot; REPRINT" : ""}</div>
      <div class="tok${head.title === "ORDER SLIP" ? " order" : ""}">${esc(head.big)}</div>
      <div class="tdate" data-slip-part="token-date">${esc(slipDate(r))}</div>
      ${r.is_express ? '<div class="kind">*** EXPRESS ***</div>' : ""}
      ${head.extra.map((t) => `<div class="it"><span>${esc(t.token)} ${esc(t.label)}</span><span>${esc(t.pieces)} pcs</span></div>`).join("")}
      <hr/>
      ${head.title === "ORDER SLIP" ? "" : kv("Order", r.order_no)}
      ${kv("Name", r.customer_name)}
      ${cfg.show_mobile ? kv("Mobile", r.customer_mobile) : ""}
      ${kv("Received", shortDate(r.received_at))}
      ${kv("Delivery", shortDate(r.promised_at))}
      ${kv("Pieces", r.pieces_total)}
      ${cfg.show_items && items.length
        ? `<hr/>${items.map((i) => `<div class="it"><span>${esc(i.label)}</span><span>${esc(i.qty)}</span></div>`).join("")}${more ? `<div>+ ${more} more</div>` : ""}`
        : ""}
      <hr/>
      <div class="note">${esc(cfg.footer)}</div>
      ${copy ? `<div class="copy">${copy}</div>` : ""}
    </div>`;
  return cfg.copies === 2 ? one("CUSTOMER COPY") + one("SHOP COPY") : one("");
}

function paymentRef(r: Any, payment: Any): string {
  if (payment.receipt_no) return payment.receipt_no;
  if (payment.kind === "advance") return `${r.invoice_no || r.order_no} (at order)`;
  return `#${payment.ref_id}`;
}

export function buildPaymentReceiptHtml(payload: Any, payment: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const currency = payload.print?.company?.currency;
  const cur = currency ? `${currency} ` : "";
  const paidInFull = Number(payment.balance_after) <= 0.009;
  return `<div class="slip" data-laundry-print="payment-receipt">
      <div class="shop">${esc(shopName(payload))}</div>
      <div class="kind">PAYMENT RECEIPT${opts.reprint ? " &middot; REPRINT" : ""}</div>
      <hr/>
      ${kv("Receipt", paymentRef(r, payment))}
      ${kv("Date", shortDate(payment.at_local))}
      ${kv("Token", tokenText(r))}
      ${kv("Order", r.order_no)}
      ${kv("Name", r.customer_name)}
      <hr/>
      <div class="amt big"><span>RECEIVED</span><span>${esc(cur)}${money(payment.amount)}</span></div>
      ${kv("Method", payment.method)}
      <hr/>
      <div class="amt"><span>Order total</span><span>${money(r.grand_total)}</span></div>
      <div class="amt"><span>Paid before</span><span>${money(payment.previously_paid)}</span></div>
      <div class="amt"><span>This payment</span><span>${money(payment.amount)}</span></div>
      <div class="amt big"><span>Balance</span><span>${money(payment.balance_after)}</span></div>
      <div class="note">${paidInFull ? "PAID IN FULL" : "PARTIALLY PAID"}</div>
      <hr/>
      <div class="note">Thank you</div>
    </div>`;
}

const kvLines = (label: string, value: unknown, cols: number): string[] =>
  value === null || value === undefined || value === "" ? [] : wrap(`${pad(label, 9)}${ascii(value)}`, cols);

export function buildTokenSlipEscPos(payload: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cfg = tokenConfig(payload);
  const cols = cfg.columns;
  const head = slipHeadline(r);
  const { items, more } = slipItems(r);
  const one = (copy: string) => {
    const out: string[] = [CMD.center, CMD.boldOn];
    for (const line of wrap(shopName(payload), cols)) if (line) out.push(`${line}\n`);
    out.push(CMD.boldOff);
    if (payload.print?.company?.phone) out.push(`Ph ${ascii(payload.print.company.phone)}\n`);
    out.push(`${head.title}${opts.reprint ? " - REPRINT" : ""}\n`);
    out.push(CMD.boldOn, CMD.double, `${ascii(head.big)}\n`, CMD.normal, `${slipDate(r)}\n`, CMD.boldOff);
    if (r.is_express) out.push(CMD.boldOn, "*** EXPRESS ***\n", CMD.boldOff);
    out.push(CMD.left);
    for (const t of head.extra) out.push(`${twoCol(`${t.token} ${t.label}`, `${t.pieces} pcs`, cols)}\n`);
    out.push(`${rule(cols)}\n`);
    const rows = [
      ...(head.title === "ORDER SLIP" ? [] : kvLines("Order", r.order_no, cols)),
      ...kvLines("Name", r.customer_name, cols),
      ...(cfg.show_mobile ? kvLines("Mobile", r.customer_mobile, cols) : []),
      ...kvLines("Received", shortDate(r.received_at), cols),
      ...kvLines("Delivery", shortDate(r.promised_at), cols),
      ...kvLines("Pieces", r.pieces_total, cols),
    ];
    for (const line of rows) out.push(`${line}\n`);
    if (cfg.show_items && items.length) {
      out.push(`${rule(cols)}\n`);
      for (const i of items) out.push(`${twoCol(ascii(i.label).slice(0, cols - i.qty.length - 1), i.qty, cols)}\n`);
      if (more) out.push(`+ ${more} more\n`);
    }
    out.push(`${rule(cols)}\n`, CMD.center);
    for (const line of wrap(cfg.footer, cols)) out.push(`${line}\n`);
    if (copy) out.push(`${copy}\n`);
    out.push(CMD.left, CMD.feed(3), CMD.cut);
    return out.join("");
  };
  return CMD.init + CMD.codePage + (cfg.copies === 2 ? one("CUSTOMER COPY") + one("SHOP COPY") : one(""));
}

export function buildPaymentReceiptEscPos(payload: Any, payment: Any, opts: { reprint?: boolean } = {}): string {
  const r = payload.receipt || {};
  const cols = tokenConfig(payload).columns;
  const out: string[] = [CMD.init, CMD.codePage, CMD.center, CMD.boldOn];
  for (const line of wrap(shopName(payload), cols)) if (line) out.push(`${line}\n`);
  out.push(CMD.boldOff, `PAYMENT RECEIPT${opts.reprint ? " - REPRINT" : ""}\n`, CMD.left, `${rule(cols)}\n`);
  const rows: [string, unknown][] = [
    ["Receipt", paymentRef(r, payment)], ["Date", shortDate(payment.at_local)], ["Token", tokenText(r)],
    ["Order", r.order_no], ["Name", r.customer_name],
  ];
  for (const [label, value] of rows) for (const line of kvLines(label, value, cols)) out.push(`${line}\n`);
  out.push(`${rule(cols)}\n`, CMD.boldOn, `${twoCol("RECEIVED", money(payment.amount), cols)}\n`, CMD.boldOff);
  for (const line of kvLines("Method", payment.method, cols)) out.push(`${line}\n`);
  out.push(`${rule(cols)}\n`);
  out.push(`${twoCol("Order total", money(r.grand_total), cols)}\n`, `${twoCol("Paid before", money(payment.previously_paid), cols)}\n`);
  out.push(`${twoCol("This payment", money(payment.amount), cols)}\n`);
  out.push(CMD.boldOn, `${twoCol("BALANCE", money(payment.balance_after), cols)}\n`, CMD.boldOff);
  out.push(CMD.center, Number(payment.balance_after) <= 0.009 ? "PAID IN FULL\n" : "PARTIALLY PAID\n");
  out.push(`${rule(cols)}\n`, "Thank you\n", CMD.left, CMD.feed(3), CMD.cut);
  return out.join("");
}

/** True for a payment that may be printed as a receipt: recorded, above zero, not cancelled. */
export function isPrintablePayment(payment: Any): boolean {
  return !!payment && Number(payment.amount) > 0 && !payment.cancelled;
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
