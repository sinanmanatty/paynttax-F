// Kitchen ticket (KOT) as an HTML slip made from blocks (Print Settings > Thermal > Kitchen Ticket).
// Same idea as the restaurant bill and the laundry slips: a preset is a list of blocks, a shop's own layout is
// its own list (made in the Kitchen Ticket Studio) and the ticket prints the blocks in order. The shop's content
// switches (order type, customer, waiter, notes, printed-at) still hide their parts whatever the layout.
import { STRETCH_TYPES, boxHtml, layoutRows, partBox, withDividers } from "./laundryPrint";
import type { KotPrintConfig } from "./kotPrintProfile";
import type { KotPrintData, KotPrintItem } from "./kotPrint";
import { cleanBlocks, type BlockKind, type LayoutBlock } from "./tokenPrintProfiles";

export type KotSlipContext = {
  kot: KotPrintData;
  /** The items of this ticket (one kitchen station's lines). */
  items: KotPrintItem[];
  /** Station name; null for lines with no station. */
  station: string | null;
  cfg: Pick<KotPrintConfig, "company_name" | "title" | "footer" | "show_order_type" | "show_customer" | "show_waiter" | "show_notes" | "show_printed_at">;
  /** Time printed; defaults to now. */
  now?: string;
};

export const KOT_BLOCK_KINDS: BlockKind[] = [
  { type: "shop_name", label: "Shop name" },
  { type: "title", label: "Ticket title", styled: true },
  { type: "kot_no", label: "KOT number" },
  { type: "station", label: "Kitchen station" },
  { type: "mode_tag", label: "Order tag (table / takeaway / online)" },
  { type: "table", label: "Table" },
  { type: "order_type", label: "Order type" },
  { type: "customer", label: "Customer name" },
  { type: "waiter", label: "Waiter" },
  { type: "date", label: "Date and time" },
  { type: "items", label: "Items (qty x name, notes)" },
  { type: "order_note", label: "Order note" },
  { type: "footer", label: "Footer line" },
  { type: "printed_at", label: "Printed-at time" },
  { type: "text", label: "Your own text", styled: true, repeatable: true },
  { type: "line", label: "Line", repeatable: true },
];

export const KOT_BLOCK_TYPES: ReadonlySet<string> = new Set(KOT_BLOCK_KINDS.map((k) => k.type));

["kot_no", "station", "mode_tag", "table", "order_type", "customer", "waiter", "date", "items", "order_note", "footer", "printed_at", "line"]
  .forEach((type) => STRETCH_TYPES.add(type));

export type KotTemplate = { id: string; name: string; blocks: LayoutBlock[] };
export const MAX_KOT_TEMPLATES = 20;

/** Saved layouts, cleaned: unknown block kinds and empty layouts are dropped. */
export function cleanKotTemplates(value: unknown): KotTemplate[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_KOT_TEMPLATES).flatMap((raw): KotTemplate[] => {
    const t = (raw || {}) as Record<string, unknown>;
    if (!t.id) return [];
    const blocks = cleanBlocks(t.blocks, KOT_BLOCK_TYPES);
    if (!blocks.length) return [];
    return [{ id: String(t.id).slice(0, 40), name: String(t.name || "Custom layout").slice(0, 60), blocks }];
  });
}

const block = (type: string, extra: Partial<LayoutBlock> = {}): LayoutBlock => ({ id: type, type, visible: true, ...extra });

export type KotPresetId = "standard" | "large" | "compact";

export const KOT_PRESETS: { value: KotPresetId; label: string; hint: string }[] = [
  { value: "standard", label: "Standard ticket", hint: "Header, KOT number, table, details and items" },
  { value: "large", label: "Large print", hint: "Big KOT number, table and item names, for a busy pass" },
  { value: "compact", label: "Compact ticket", hint: "KOT number, table and items only, least paper" },
];

/** Block lists of the built-in presets, copied so an edit never changes the preset itself. */
export function kotPresetBlocks(preset: string): LayoutBlock[] {
  switch (preset) {
    case "large":
      return [
        block("shop_name"), block("title", { text: "", dividerBottom: true }), block("kot_no", { fontSize: 18 }), block("station", { fontSize: 15 }),
        block("mode_tag"), block("table", { fontSize: 15 }), block("order_type"), block("date", { dividerBottom: true }),
        block("items", { fontSize: 15 }), block("order_note", { dividerTop: true }), block("printed_at", { dividerTop: true }),
      ];
    case "compact":
      return [
        block("kot_no", { dividerBottom: true }), block("station"), block("table"), block("mode_tag"),
        block("items", { dividerTop: true }), block("order_note", { dividerTop: true }),
      ];
    default:
      return [
        block("shop_name"), block("title", { text: "", dividerBottom: true }), block("kot_no"), block("station"), block("mode_tag"), block("table"),
        block("order_type"), block("customer"), block("waiter"), block("date", { dividerBottom: true }), block("items"),
        block("order_note", { dividerTop: true }), block("footer", { dividerTop: true }), block("printed_at"),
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

const formatQty = (value?: number | string | null) => {
  const qty = Number(value || 0);
  if (!Number.isFinite(qty)) return String(value ?? 0);
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(3).replace(/0$/, ""); // 0.125 kg is not 0.13
};

const meta = (label: string, value: string) => `<div class="kmeta"><span>${esc(label)}:</span> <b>${esc(value)}</b></div>`;
const rowLabel = (b: LayoutBlock, fallback: string) => (b.label || "").trim() || fallback;

function styledText(b: LayoutBlock, text: string): string {
  if (!text.trim()) return "";
  const size = b.size === "double" ? "1.8em" : b.size === "tall" ? "1.3em" : "1em";
  return `<div class="txt${b.bold ? " strong" : ""}" style="text-align:${b.align || "center"};font-size:${size}">${esc(text.trim())}</div>`;
}

function itemsHtml(ctx: KotSlipContext): string {
  if (!ctx.items.length) return `<div class="kmeta">No items</div>`;
  return ctx.items.map((item) => {
    const extra = item.specification || item.preparation_note || item.preparation_message || item.note || "";
    const unit = item.unit && item.unit !== "Nos" ? ` ${item.unit}` : "";
    return `<div class="kname${item.is_addon ? " kaddon" : ""}">${item.is_addon ? "+ " : ""}<b>${esc(formatQty(item.qty) + unit)} x</b> ${esc(item.product_name || "Item")}</div>`
      + (item.addon_of ? `<div class="knote">Add-on of ${esc(item.addon_of)}</div>` : "")
      + (item.other_addons?.length ? `<div class="knote">With ${esc(item.other_addons.join(", "))}</div>` : "")
      + (item.bundle_name ? `<div class="knote">[Combo: ${esc(item.bundle_name)}]</div>` : "")
      + (ctx.cfg.show_notes && extra ? `<div class="knote">Note: ${esc(extra)}</div>` : "");
  }).join("");
}

/** HTML of one block (without dividers); "" when the ticket has nothing for it or the shop turned it off. */
export function kotBlockHtml(b: LayoutBlock, ctx: KotSlipContext): string {
  const { kot, cfg } = ctx;
  const table = [kot.floor_name, kot.section_name, kot.table_name || kot.table_no].filter(Boolean).join(" / ");
  const waiter = kot.employee_name || kot.waiter_name || "";
  const note = [kot.packaging_note, kot.preparation_note || kot.narration].filter(Boolean).join(" | ");
  switch (b.type) {
    case "shop_name": return `<div class="shop">${esc(cfg.company_name || kot.company_name || kot.restaurant_name)}</div>`;
    case "title": return styledText(b, b.text || cfg.title);
    case "text": return styledText(b, b.text || "");
    case "line": return `<hr class="${b.lineStyle === "dashed" ? "dashed" : b.lineStyle === "double" ? "double" : ""}"/>`.replace(' class=""', "");
    case "kot_no": return `<div class="kotno">${esc(rowLabel(b, "KOT No"))}: ${esc(kot.kot_no || "KOT")}</div>`;
    case "station": return ctx.station ? `<div class="kbig">${esc(rowLabel(b, "Station"))}: ${esc(ctx.station)}</div>` : "";
    case "mode_tag": return kot.mode_tag ? `<div class="state">${esc(kot.mode_tag)}</div>` : "";
    // Without a table name, table_no carries the takeaway token: "Token: TA-1" never reads as table T1.
    case "table": return table ? `<div class="kbig">${esc(kot.table_name || !kot.table_no ? rowLabel(b, "Table") : "Token")}: ${esc(table)}</div>` : "";
    case "order_type": return cfg.show_order_type && kot.order_type_name ? meta(rowLabel(b, "Order Type"), kot.order_type_name) : "";
    case "customer": return cfg.show_customer && kot.customer_name ? meta(rowLabel(b, "Customer"), kot.customer_name) : "";
    case "waiter": return cfg.show_waiter && waiter ? meta(rowLabel(b, "Waiter"), waiter) : "";
    case "date": return meta(rowLabel(b, "Date"), formatDate(kot.kot_date));
    case "items": return itemsHtml(ctx);
    case "order_note": return cfg.show_notes && note ? `<div class="kmeta">${esc(rowLabel(b, "Note"))}: <b>${esc(note)}</b></div>` : "";
    case "footer": return (b.text || cfg.footer) ? `<div class="kcenter kmeta">${esc(b.text || cfg.footer)}</div>` : "";
    case "printed_at": return cfg.show_printed_at ? `<div class="kcenter kmeta">Printed at ${esc(formatDate(ctx.now ?? new Date().toISOString()))}</div>` : "";
    default: return "";
  }
}

/** One block as it prints, with its dividers: the Studio canvas shows this for each part. */
export function kotBlockPreviewHtml(b: LayoutBlock, ctx: KotSlipContext): string {
  const body = kotBlockHtml(b, ctx);
  return body ? withDividers(b, body) : "";
}

/** The whole ticket: every visible block in order, positioned like the laundry slips. */
export function buildKotSlipHtml(ctx: KotSlipContext, blocks: LayoutBlock[]): string {
  const parts = layoutRows(blocks, (b) => kotBlockPreviewHtml(b, ctx)).map((row) => (row.length === 1
    ? boxHtml(row[0].body, partBox(row[0].block, false))
    : `<div class="row">${row.map((cell) => boxHtml(cell.body, partBox(cell.block, true))).join("")}</div>`));
  return `<div class="slip kot">${parts.join("")}</div>`;
}

/** Extra rules for the ticket's own parts, on top of the shared slip CSS (item names big enough to read across the pass). */
export const KOT_SLIP_CSS = `
      .slip .kotno { font-size: 1.2em; font-weight: 800; white-space: nowrap; }
      .slip .kbig { font-size: 1.5em; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; }
      .slip .kmeta { font-size: 1em; overflow-wrap: anywhere; } .slip .kmeta > span { font-weight: 500; }
      .slip .kcenter { text-align: center; }
      .slip .kname { font-size: 1.5em; font-weight: 800; line-height: 1.25; overflow-wrap: anywhere; }
      .slip .kaddon { font-size: 1.15em; padding-left: 5mm; }
      .slip .knote { font-size: 1em; font-weight: 500; padding-left: 4mm; font-style: italic; overflow-wrap: anywhere; }
      .slip.kot { page-break-after: auto; break-after: auto; }`;
