// Delivery slip (the rider's copy) as an HTML slip made from blocks (Print Settings > Thermal > Delivery Slip).
// Same idea as the restaurant bill and the kitchen ticket: a preset is a list of blocks, a shop's own layout is its own
// list (made in the Delivery Slip Studio) and the slip prints the blocks in order.
import { currencySign, formatMoney } from "./currency";
import type { DeliverySlipData } from "./kotPrint";
import { STRETCH_TYPES, boxHtml, layoutRows, partBox, withDividers } from "./laundryPrint";
import { cleanBlocks, type BlockKind, type LayoutBlock, type TokenFontSize } from "./tokenPrintProfiles";

export type DeliverySlipConfig = {
  /** Printable width of the paper in mm. */
  printable_mm: number;
  font_size: TokenFontSize;
  /** Header of the slip; empty falls back to the data's company name, then the app name. */
  company_name: string;
  blocks: LayoutBlock[];
};

export const DELIVERY_BLOCK_KINDS: BlockKind[] = [
  { type: "shop_name", label: "Shop name" },
  { type: "title", label: "Slip title", styled: true },
  { type: "mode_tag", label: "Order tag (delivery / online)" },
  { type: "kot_no", label: "KOT number" },
  { type: "invoice_no", label: "Invoice number" },
  { type: "date", label: "Date and time" },
  { type: "customer", label: "Customer name" },
  { type: "phone", label: "Customer phone" },
  { type: "address", label: "Delivery address" },
  { type: "platform", label: "Online platform and order ID" },
  { type: "rider_pin", label: "Rider pickup PIN" },
  { type: "item_count", label: "Number of items" },
  { type: "cod", label: "Cash on delivery box" },
  { type: "copy_label", label: "Copy label (Rider Copy)" },
  { type: "printed_at", label: "Printed-at time" },
  { type: "text", label: "Your own text", styled: true, repeatable: true },
  { type: "line", label: "Line", repeatable: true },
];

export const DELIVERY_BLOCK_TYPES: ReadonlySet<string> = new Set(DELIVERY_BLOCK_KINDS.map((k) => k.type));

["mode_tag", "kot_no", "invoice_no", "date", "customer", "phone", "address", "platform", "rider_pin", "item_count", "cod", "copy_label",
  "printed_at", "line"].forEach((type) => STRETCH_TYPES.add(type));

export type DeliveryTemplate = { id: string; name: string; blocks: LayoutBlock[] };
export const MAX_DELIVERY_TEMPLATES = 20;

/** Saved layouts, cleaned: unknown block kinds and empty layouts are dropped. */
export function cleanDeliveryTemplates(value: unknown): DeliveryTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_DELIVERY_TEMPLATES).flatMap((raw): DeliveryTemplate[] => {
    const t = (raw || {}) as Record<string, unknown>;
    if (!t.id) return [];
    const blocks = cleanBlocks(t.blocks, DELIVERY_BLOCK_TYPES);
    if (!blocks.length) return [];
    return [{ id: String(t.id).slice(0, 40), name: String(t.name || "Custom layout").slice(0, 60), blocks }];
  });
}

const block = (type: string, extra: Partial<LayoutBlock> = {}): LayoutBlock => ({ id: type, type, visible: true, ...extra });

export type DeliveryPresetId = "standard" | "compact" | "big_address";

export const DELIVERY_PRESETS: { value: DeliveryPresetId; label: string; hint: string }[] = [
  { value: "standard", label: "Standard slip", hint: "Order details, customer, address and the collect box" },
  { value: "compact", label: "Compact slip", hint: "Address, phone and the collect box only, least paper" },
  { value: "big_address", label: "Big address", hint: "Large address and phone so the rider reads it at a glance" },
];

/** Block lists of the built-in presets, copied so an edit never changes the preset itself. */
export function deliveryPresetBlocks(preset: string): LayoutBlock[] {
  switch (preset) {
    case "compact":
      return [
        block("kot_no"), block("customer", { dividerTop: true }), block("phone"), block("address"), block("platform"),
        block("cod", { dividerTop: true }), block("copy_label"),
      ];
    case "big_address":
      return [
        block("shop_name"), block("title", { text: "", dividerBottom: true }), block("mode_tag"), block("kot_no"), block("date", { dividerBottom: true }),
        block("customer", { fontSize: 15 }), block("phone", { fontSize: 15 }), block("address", { fontSize: 15 }), block("platform"), block("rider_pin"),
        block("cod", { dividerTop: true }), block("copy_label", { dividerTop: true }), block("printed_at"),
      ];
    default:
      return [
        block("shop_name"), block("title", { text: "", dividerBottom: true }), block("mode_tag", { dividerBottom: true }), block("kot_no"), block("invoice_no"),
        block("date", { dividerBottom: true }), block("customer"), block("phone"), block("address"), block("platform"), block("rider_pin"),
        block("item_count", { dividerBottom: true }), block("cod", { dividerBottom: true }), block("copy_label"), block("printed_at"),
      ];
  }
}

const esc = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const rowLabel = (b: LayoutBlock, fallback: string) => (b.label || "").trim() || fallback;
const meta = (label: string, value: unknown) =>
  value === null || value === undefined || String(value).trim() === "" ? "" : `<div class="dmeta"><b>${esc(label)}</b><span>${esc(value)}</span></div>`;

function styledText(b: LayoutBlock, text: string): string {
  if (!text.trim()) return "";
  const size = b.size === "double" ? "1.8em" : b.size === "tall" ? "1.3em" : "1em";
  return `<div class="txt${b.bold ? " strong" : ""}" style="text-align:${b.align || "center"};font-size:${size}">${esc(text.trim())}</div>`;
}

/** HTML of one block (without dividers); "" when the slip has nothing for it. */
export function deliveryBlockHtml(b: LayoutBlock, data: DeliverySlipData, cfg: Pick<DeliverySlipConfig, "company_name">, now?: string): string {
  switch (b.type) {
    case "shop_name": return `<div class="shop">${esc(cfg.company_name || data.company_name || "PAYNTTAX")}</div>`;
    case "title": return styledText(b, b.text || "DELIVERY SLIP");
    case "text": return styledText(b, b.text || "");
    case "line": return `<hr class="${b.lineStyle === "dashed" ? "dashed" : b.lineStyle === "double" ? "double" : ""}"/>`.replace(' class=""', "");
    case "mode_tag": return data.mode_tag ? `<div class="state">${esc(data.mode_tag)}</div>` : "";
    case "kot_no": return `<div class="drow"><span>${esc(rowLabel(b, "KOT No"))}</span><b>${esc(data.kot_no || "-")}</b></div>`;
    case "invoice_no": return data.invoice_no ? `<div class="drow"><span>${esc(rowLabel(b, "Invoice No"))}</span><b>${esc(data.invoice_no)}</b></div>` : "";
    case "date": return `<div class="drow"><span>${esc(rowLabel(b, "Date/Time"))}</span><b>${esc(formatDate(data.order_date))}</b></div>`;
    case "customer": return meta(rowLabel(b, "Customer"), data.customer_name || "-");
    case "phone": return meta(rowLabel(b, "Phone"), data.customer_phone || "-");
    case "address": return meta(rowLabel(b, "Address"), data.delivery_address || "-");
    case "platform":
      return data.aggregator_platform ? meta(rowLabel(b, "Platform"), `${data.aggregator_platform}${data.platform_order_id ? ` · ${data.platform_order_id}` : ""}`) : "";
    case "rider_pin": return data.rider_pickup_pin ? meta(rowLabel(b, "Rider PIN"), data.rider_pickup_pin) : "";
    case "item_count": return data.item_count != null ? meta(rowLabel(b, "Items"), data.item_count) : "";
    case "cod": {
      const text = data.is_cod && data.grand_total != null
        ? `COLLECT ${currencySign()}${formatMoney(Number(data.grand_total))} (COD)`
        : data.is_cod ? "COLLECT ON DELIVERY" : "PREPAID — NOTHING TO COLLECT";
      return `<div class="dcod">${esc(b.text || text)}</div>`;
    }
    case "copy_label": return `<div class="dcopy">${esc(b.text || "Rider Copy")}</div>`;
    case "printed_at": return `<div class="dcopy small">Printed at ${esc(formatDate(now ?? new Date().toISOString()))}</div>`;
    default: return "";
  }
}

/** One block as it prints, with its dividers: the Studio canvas shows this for each part. */
export function deliveryBlockPreviewHtml(b: LayoutBlock, data: DeliverySlipData, cfg: Pick<DeliverySlipConfig, "company_name">, now?: string): string {
  const body = deliveryBlockHtml(b, data, cfg, now);
  return body ? withDividers(b, body) : "";
}

/** The whole slip: every visible block in order, positioned like the laundry slips. */
export function buildDeliverySlipHtml(data: DeliverySlipData, cfg: Pick<DeliverySlipConfig, "company_name" | "blocks">, now?: string): string {
  const parts = layoutRows(cfg.blocks, (b) => deliveryBlockPreviewHtml(b, data, cfg, now)).map((row) => (row.length === 1
    ? boxHtml(row[0].body, partBox(row[0].block, false))
    : `<div class="row">${row.map((cell) => boxHtml(cell.body, partBox(cell.block, true))).join("")}</div>`));
  return `<div class="slip">${parts.join("")}</div>`;
}

/** Extra rules for the slip's own parts, on top of the shared slip CSS. */
export const DELIVERY_SLIP_CSS = `
      .slip .drow { display: flex; align-items: center; justify-content: space-between; gap: 2mm; margin-top: 0.8mm; }
      .slip .drow > span { font-weight: 700; } .slip .drow > b { text-align: right; font-weight: 900; }
      .slip .dmeta { display: grid; grid-template-columns: 22mm 1fr; gap: 1.5mm; margin-top: 0.8mm; }
      .slip .dmeta > b { font-weight: 800; } .slip .dmeta > span { overflow-wrap: anywhere; }
      .slip .dcod { text-align: center; font-size: 1.2em; font-weight: 900; border: 2px solid #000; padding: 2mm 1mm; overflow-wrap: anywhere; }
      .slip .dcopy { text-align: center; font-weight: 800; } .slip .dcopy.small { font-size: 0.85em; font-weight: 500; }`;
