// Restaurant / cafe bill as an HTML slip made from blocks (Print Settings > Restaurant Bill).
// Same idea as the laundry slips: a preset is a list of blocks, a shop's own layout is its own list
// (made in the Restaurant Bill Studio), and the page prints the blocks in order. Every amount comes
// from the saved bill (the print snapshot); nothing is recalculated here.
import { formatMoney, type InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";
import { receiptLineAmounts, receiptTaxParts } from "../components/print/templates/thermal/thermalReceiptMath";
import { STRETCH_TYPES, boxHtml, layoutRows, partBox, withDividers } from "./laundryPrint";
import { billPaymentLabel, isRestaurantBill, restaurantExtraRows, showPaymentBreakdown } from "./restaurantBillRows";
import { gccTaxInvoice } from "./gccTaxInvoice";
import { currencyDecimals, moneyDigits } from "./money";
import { qrSvg } from "./qrSvg";
import { getTaxProfile, printTaxNumberLabel } from "./taxLabels";
import { cleanBlocks, type BlockKind, type LayoutBlock } from "./tokenPrintProfiles";

type Data = Partial<InvoiceTemplateProps>;

export type RestaurantBillOptions = {
  /** Saved shop logo (Print Settings); only an embedded image is ever placed in the page. */
  logo?: string;
  /** Footer text used by "footer" blocks that carry no text of their own. */
  footer?: string;
};

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export const RESTAURANT_BLOCK_KINDS: BlockKind[] = [
  { type: "logo", label: "Logo" },
  { type: "shop_name", label: "Shop name" },
  { type: "shop_address", label: "Shop address" },
  { type: "shop_phone", label: "Shop phone" },
  { type: "shop_tax_id", label: "GSTIN / TRN" },
  { type: "title", label: "Title line", styled: true },
  { type: "bill_no", label: "Bill number and date" },
  { type: "order_type", label: "Order type" },
  { type: "table", label: "Table" },
  { type: "covers", label: "Covers (guests)" },
  { type: "token_big", label: "Token number (big)" },
  { type: "customer", label: "Customer name" },
  { type: "customer_phone", label: "Customer phone" },
  { type: "delivery_address", label: "Delivery address" },
  { type: "platform", label: "Online platform" },
  { type: "platform_order", label: "Platform order ID" },
  { type: "rider", label: "Delivery rider" },
  { type: "cod", label: "Cash on delivery" },
  { type: "items", label: "Item table (ITEM | QTY | RATE | AMT)" },
  { type: "subtotal", label: "Subtotal" },
  { type: "discount", label: "Discount" },
  { type: "tax_lines", label: "Tax lines" },
  { type: "round_off", label: "Round off" },
  { type: "grand_total", label: "Grand total" },
  { type: "payments", label: "Payment (Paid / Due / split)" },
  { type: "cashier", label: "Cashier and counter" },
  { type: "narration", label: "Order note" },
  { type: "text", label: "Your own text", styled: true, repeatable: true },
  { type: "line", label: "Line", repeatable: true },
];

export const RESTAURANT_BLOCK_TYPES: ReadonlySet<string> = new Set(RESTAURANT_BLOCK_KINDS.map((k) => k.type));

// Parts that span the line (amounts, tables, rows): a left offset indents them instead of shrinking them.
["items", "line", "subtotal", "discount", "tax_lines", "round_off", "grand_total", "payments", "bill_no", "order_type", "table",
  "covers", "customer", "customer_phone", "delivery_address", "platform", "platform_order", "rider", "cod", "cashier", "narration"]
  .forEach((type) => STRETCH_TYPES.add(type));

/** A shop's own named bill layout (saved in global_settings.restaurantBillTemplates). */
export type RestaurantBillTemplate = { id: string; name: string; blocks: LayoutBlock[] };

export const MAX_RESTAURANT_TEMPLATES = 20;

/** Saved templates, cleaned: unknown block kinds and empty layouts are dropped. */
export function cleanRestaurantTemplates(value: unknown): RestaurantBillTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_RESTAURANT_TEMPLATES).flatMap((raw): RestaurantBillTemplate[] => {
    const t = (raw || {}) as Record<string, unknown>;
    if (!t.id) return [];
    const blocks = cleanBlocks(t.blocks, RESTAURANT_BLOCK_TYPES);
    if (!blocks.length) return [];
    return [{ id: String(t.id).slice(0, 40), name: String(t.name || "Custom layout").slice(0, 60), blocks }];
  });
}

const block = (type: string, extra: Partial<LayoutBlock> = {}): LayoutBlock => ({ id: type, type, visible: true, ...extra });
const title = (text: string) => block("title", { text, bold: true, align: "center" });
const thanks = () => block("text", { id: "text-thanks", text: "Thank you, visit again", bold: true, align: "center" });

export type RestaurantPresetId = "dine_in" | "counter" | "delivery" | "compact";

export const RESTAURANT_PRESETS: { value: RestaurantPresetId; label: string; hint: string }[] = [
  { value: "dine_in", label: "Dine-in bill", hint: "Table, covers, full tax lines" },
  { value: "counter", label: "Counter bill", hint: "Big token first, for cafes and quick service" },
  { value: "delivery", label: "Delivery / Online bill", hint: "Address, platform, rider, cash on delivery" },
  { value: "compact", label: "Compact bill", hint: "Item lines and total, least paper" },
];

const HEADER = () => [block("logo"), block("shop_name"), block("shop_address"), block("shop_phone"), block("shop_tax_id")];

/** Block lists of the built-in presets, copied so an edit never changes the preset itself. */
export function restaurantPresetBlocks(preset: string): LayoutBlock[] {
  switch (preset) {
    case "counter":
      return [
        block("shop_name"), block("shop_phone"), title("BILL"), block("token_big", { dividerTop: true }),
        block("bill_no", { dividerTop: true }), block("order_type"), block("customer"), block("items", { dividerTop: true }),
        block("subtotal", { dividerTop: true }), block("discount"), block("tax_lines"), block("round_off"),
        block("grand_total", { dividerTop: true }), block("payments"), thanks(),
      ];
    case "delivery":
      return [
        ...HEADER(), title("BILL"), block("bill_no", { dividerTop: true }), block("order_type"), block("platform"),
        block("platform_order"), block("customer"), block("customer_phone"), block("delivery_address"), block("rider"),
        block("items", { dividerTop: true }), block("subtotal", { dividerTop: true }), block("discount"), block("tax_lines"),
        block("round_off"), block("grand_total", { dividerTop: true }), block("payments"), block("cod"), thanks(),
      ];
    case "compact":
      return [
        block("shop_name"), block("bill_no", { dividerTop: true }), block("order_type"), block("table"), block("items", { dividerTop: true }),
        block("grand_total", { dividerTop: true }), block("payments"), thanks(),
      ];
    default:
      return [
        ...HEADER(), title("BILL"), block("bill_no", { dividerTop: true }), block("order_type"), block("table"), block("covers"),
        block("customer"), block("customer_phone"), block("items", { dividerTop: true }), block("subtotal", { dividerTop: true }),
        block("discount"), block("tax_lines"), block("round_off"), block("grand_total", { dividerTop: true }), block("payments"),
        block("cashier"), thanks(),
      ];
  }
}

const money = (data: Data, value: unknown) => formatMoney(Number(value ?? 0), data.currencySymbol);
/** A figure in the item table: the currency's own decimals (1.125 in Bahrain, not 1.13), no symbol. */
const figure = (data: Data, value: unknown) =>
  Number(value ?? 0).toLocaleString("en-US", { ...moneyDigits(currencyDecimals(data.currencySymbol || undefined)), useGrouping: false });
/** Arabic inside a label must not pull the figure after it to its other side. */
const isolated = (label: string) => (/[\u0590-\u08FF]/.test(label) ? `<bdi>${esc(label)}</bdi>` : esc(label));
const kv = (label: string, value: unknown) =>
  value === null || value === undefined || String(value).trim() === ""
    ? ""
    : `<div class="kv"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
const amt = (label: string, value: string, big = false) =>
  `<div class="amt${big ? " big" : ""}"><span>${esc(label)}</span><span>${value}</span></div>`;
const rowLabel = (b: LayoutBlock, fallback: string) => (b.label || "").trim() || fallback;

function styledText(b: LayoutBlock): string {
  const text = String(b.text ?? "").trim();
  if (!text) return "";
  const size = b.size === "double" ? "1.8em" : b.size === "tall" ? "1.3em" : "1em";
  return `<div class="txt${b.bold ? " strong" : ""}" style="text-align:${b.align || "left"};font-size:${size}">${esc(text)}</div>`;
}

const logoHtml = (src: string | undefined) =>
  src && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(src) ? `<div class="logo"><img src="${src}" alt=""/></div>` : "";

function itemsTable(data: Data, b: LayoutBlock): string {
  const items = data.items || [];
  if (!items.length) return "";
  const { amounts } = receiptLineAmounts(data);
  const labels = b.labels || {};
  const head = (key: string, fallback: string) => esc(labels[key] || fallback);
  const cols = (cells: string[]) => cells.join("");
  const rows = items.map((item, n) => {
    const note = [
      item.comboName ? `Combo: ${esc(item.comboName)}` : "",
      Number(item.discountAmount ?? 0) > 0 ? `Disc: -${esc(figure(data, item.discountAmount))}` : "",
    ].filter(Boolean).join(" ");
    const qty = Number.isInteger(Number(item.qty)) ? String(Number(item.qty)) : String(Number(item.qty));
    const local = item.nameLocal ? `<div dir="auto">${esc(item.nameLocal)}</div>` : "";
    return `<tr><td>${esc(item.name)}${local}${note ? `<div class="sub">${note}</div>` : ""}</td>` +
      cols([
        b.hideQty ? "" : `<td class="n q">${esc(qty)}</td>`,
        b.hideRate ? "" : `<td class="n">${esc(figure(data, item.price))}</td>`,
        `<td class="n">${esc(figure(data, amounts[n]))}</td>`,
      ]) + "</tr>";
  });
  return `<table class="bill"><thead><tr><th>${head("item", "ITEM")}</th>${
    cols([b.hideQty ? "" : `<th class="q">${head("qty", "QTY")}</th>`, b.hideRate ? "" : `<th>${head("rate", "RATE")}</th>`, `<th>${head("amt", "AMT")}</th>`])
  }</tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function taxLines(data: Data): string {
  const tax = Number(data.taxAmount ?? 0);
  if (!(tax > 0)) return "";
  const parts = receiptTaxParts(data);
  if (parts.length) return parts.map((p) => amt(p.name, money(data, p.amount))).join("");
  return amt(gccTaxInvoice(data)?.taxLabel ?? getTaxProfile(data.country).taxLabel, money(data, tax));
}

function paymentsHtml(data: Data): string {
  const restaurant = isRestaurantBill(data);
  const payments = data.payments?.length
    ? data.payments
    : data.paymentMode ? [{ mode: data.paymentMode, amount: Number(data.total ?? 0) }] : [];
  if (!payments.length) return "";
  if (!showPaymentBreakdown(payments, restaurant)) return kv("Paid", billPaymentLabel(payments[0].mode, restaurant));
  return payments.map((p) => amt(billPaymentLabel(p.mode, restaurant), money(data, p.amount))).join("");
}

/** HTML of one block (without dividers); "" when the bill has nothing for it. */
export function restaurantBlockHtml(b: LayoutBlock, data: Data, opts: RestaurantBillOptions = {}): string {
  switch (b.type) {
    case "logo": return logoHtml(opts.logo);
    case "shop_name": return data.companyName ? `<div class="shop">${esc(data.companyName)}</div>` : "";
    case "shop_address": return data.companyAddress ? `<div class="addr">${esc(data.companyAddress)}</div>` : "";
    case "shop_phone": return data.companyPhone ? `<div class="phone">${esc(data.companyPhone)}</div>` : "";
    case "shop_tax_id": return data.trn ? `<div class="phone">${isolated(rowLabel(b, gccTaxInvoice(data)?.idLabel ?? printTaxNumberLabel(data.country)))}: ${esc(data.trn)}</div>` : "";
    case "title": return styledText(b);
    case "text": return styledText(b);
    case "line": return `<hr class="${b.lineStyle === "dashed" ? "dashed" : b.lineStyle === "double" ? "double" : ""}"/>`.replace(' class=""', "");
    case "bill_no": {
      const when = [String(data.invoiceDate ?? "").replace(/^(\d{4}-\d{2}-\d{2})T.*$/, "$1"), data.invoiceTime].filter(Boolean).join(" ");
      return !data.invoiceNo && !when ? "" : `<div class="row2"><span>${esc(rowLabel(b, "No"))}: ${esc(data.invoiceNo ?? "")}</span><span>${esc(when)}</span></div>`;
    }
    case "order_type": return kv(rowLabel(b, "Order Type"), data.orderTypeLabel);
    case "table": return kv(rowLabel(b, "Table"), data.tableName);
    case "covers": return data.orderTypeLabel === "Dine In" && Number(data.coverCount) > 0 ? kv(rowLabel(b, "Covers"), data.coverCount) : "";
    case "token_big":
      return data.tokenNumber ? `<div class="note">${esc(rowLabel(b, "TOKEN"))}</div><div class="tok">${esc(data.tokenNumber)}</div>` : "";
    case "customer": return data.customerName && data.customerName !== "Cash Sale" ? kv(rowLabel(b, "Customer"), data.customerName) : "";
    case "customer_phone": return kv(rowLabel(b, "Phone"), String(data.customerPhone ?? "").trim());
    case "delivery_address": return kv(rowLabel(b, "Address"), data.deliveryAddress);
    case "platform": return kv(rowLabel(b, "Platform"), restaurantExtraRows(data).find((r) => r.key === "platform")?.value);
    case "platform_order": return kv(rowLabel(b, "Platform Order ID"), restaurantExtraRows(data).find((r) => r.key === "platform-order")?.value);
    case "rider": return kv(rowLabel(b, "Rider"), restaurantExtraRows(data).find((r) => r.key === "rider")?.value);
    case "cod": return restaurantExtraRows(data).some((r) => r.key === "cod") ? `<div class="note">${esc(rowLabel(b, "CASH ON DELIVERY"))}</div>` : "";
    case "items": return itemsTable(data, b);
    case "subtotal": return amt(rowLabel(b, receiptLineAmounts(data).subtotalLabel), money(data, data.subtotal));
    case "discount": return Number(data.discount ?? 0) > 0 ? amt(rowLabel(b, "Discount"), `-${money(data, data.discount)}`) : "";
    case "tax_lines": return taxLines(data);
    case "round_off": return Number(data.adjustment ?? 0) !== 0 ? amt(rowLabel(b, "Round off"), money(data, data.adjustment)) : "";
    case "grand_total": return amt(rowLabel(b, gccTaxInvoice(data)?.totalLabel ?? "GRAND TOTAL"), money(data, data.total), true);
    case "payments": return paymentsHtml(data);
    case "cashier": return kv(rowLabel(b, "Cashier"), [data.cashierName, data.counterName].filter(Boolean).join(" / "));
    case "narration": return kv(rowLabel(b, "Note"), data.narration);
    default: return "";
  }
}

/** One block as it prints, with its dividers: the Studio canvas shows this for each part. */
export function restaurantBlockPreviewHtml(b: LayoutBlock, data: Data, opts: RestaurantBillOptions = {}): string {
  const body = restaurantBlockHtml(b, data, opts);
  return body ? withDividers(b, body) : "";
}

const gccTitle = (data: Data): string => {
  const gcc = gccTaxInvoice(data);
  return gcc ? `<div class="txt strong gcc-title" style="text-align:center" dir="auto">${esc(gcc.title)}</div>` : "";
};

/** What the law asks for and the shop's layout leaves out (the compact bill has no tax lines), then the ZATCA code. */
function gccRest(data: Data, blocks: LayoutBlock[]): string {
  const gcc = gccTaxInvoice(data);
  if (!gcc) return "";
  const has = (type: string) => blocks.some((b) => b.type === type && b.visible !== false);
  return [
    has("shop_name") ? "" : `<div class="phone">${esc(data.companyName)}</div>`,
    has("shop_tax_id") ? "" : `<div class="phone">${isolated(gcc.idLabel)}: ${esc(data.trn)}</div>`,
    has("tax_lines") && Number(data.taxAmount) > 0 ? "" : amt(gcc.taxLabel, money(data, data.taxAmount)),
    gcc.qr ? `<div class="zatca" data-thermal-part="zatca-qr">${qrSvg(gcc.qr)}</div>` : "",
  ].join("");
}

/** The whole bill: every visible block in order, positioned like the laundry slips. */
export function buildRestaurantBillHtml(data: Data, blocks: LayoutBlock[], opts: RestaurantBillOptions = {}): string {
  // On a Gulf VAT invoice the legal title takes the place of the shop's own title line ("BILL").
  const shown = gccTaxInvoice(data) ? blocks.filter((b) => b.type !== "title") : blocks;
  const parts = layoutRows(shown, (b) => restaurantBlockPreviewHtml(b, data, opts)).map((row) => (row.length === 1
    ? boxHtml(row[0].body, partBox(row[0].block, false))
    : `<div class="row">${row.map((cell) => boxHtml(cell.body, partBox(cell.block, true))).join("")}</div>`));
  return `<div class="slip">${gccTitle(data)}${parts.join("")}${gccRest(data, blocks)}</div>`;
}

/** Extra rules for the bill's own parts, on top of the shared slip CSS. */
export const RESTAURANT_BILL_CSS = `
      /* Narrow paper: "Order Type" and "GRAND TOTAL" stay on one line instead of wrapping under their value. */
      .slip .kv > span:first-child { flex: 0 0 auto; white-space: nowrap; }
      .slip .amt > span:first-child { white-space: nowrap; }
      .slip .amt.big { font-size: 1.15em; }
      .slip .gcc-title { font-size: 1.05em; }
      .slip .zatca { width: 3cm; height: 3cm; margin: 2mm auto 0; break-inside: avoid; }
      .slip .zatca svg { width: 100%; height: 100%; }
      .slip table.bill .sub { font-size: 0.8em; font-weight: 600; }`;
