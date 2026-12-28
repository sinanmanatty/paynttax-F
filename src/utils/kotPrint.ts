// Kitchen ticket and delivery slip printing, both through the browser print dialog.
import { printHtmlDocument } from "./printHtml";
import { DEFAULT_KOT_PRINT, type KotPrintConfig } from "./kotPrintProfile";
import { DELIVERY_SLIP_CSS, buildDeliverySlipHtml, deliveryPresetBlocks, type DeliverySlipConfig } from "./deliverySlip";
import { KOT_SLIP_CSS, buildKotSlipHtml } from "./kotSlip";
import { slipCss } from "./laundryPrint";

export type KotPrintItem = {
  product_name?: string | null;
  product_code?: string | null;
  qty?: number | string | null;
  unit?: string | null;
  note?: string | null;
  specification?: string | null;
  preparation_note?: string | null;
  preparation_message?: string | null;
  bundle_name?: string | null;
  /** Printed indented under the dish before it. */
  is_addon?: boolean;
  /** The dish of an add-on whose dish is on another station's ticket. */
  addon_of?: string | null;
  /** Add-ons of this dish on another ticket, or on none. */
  other_addons?: string[];
  /** Kitchen station the line was routed to (snapshot on the KOT line); none = no station. */
  kitchen_id?: number | null;
};

export type KotPrintData = {
  company_name?: string | null;
  restaurant_name?: string | null;

  kot_no?: string | null;
  kot_date?: string | null;
  status?: string | null;

  order_type_name?: string | null;

  // Bold badge under the KOT No line -- "[TABLE 4]" / "[TAKEAWAY #T-3]" /
  // "[DELIVERY]" / "[ONLINE - SWIGGY]". Built by the caller
  // (RestaurantCafePOS.tsx::buildKotModeTag), same convention this type
  // has always used -- this stays a dumb renderer of whatever it's handed.
  mode_tag?: string | null;
  packaging_note?: string | null;

  floor_name?: string | null;
  section_name?: string | null;
  table_name?: string | null;
  table_no?: string | null;

  customer_name?: string | null;
  employee_name?: string | null;
  waiter_name?: string | null;

  narration?: string | null;
  preparation_note?: string | null;

  items?: KotPrintItem[];
};


// ─── Shared HTML-print helpers (KOT ticket and delivery slip) ────
const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const formatDate = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

// ─── Kitchen Order Ticket ───────────────────────────────────────────────────
const formatQty = (value?: number | string | null) => {
  const qty = Number(value || 0);
  if (!Number.isFinite(qty)) return String(value ?? 0);
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(3).replace(/0$/, ""); // 0.125 kg is not 0.13
};

const KOT_FONT_PX = {
  small: { row: 12, big: 16 },
  normal: { row: 14, big: 18 },
  large: { row: 17, big: 22 },
} as const;

/** Stylesheet of a kitchen ticket: the block layout's slip rules, or the original fixed layout's when no layout is set. */
export const kotCss = (cfg: KotPrintConfig) => (cfg.blocks ? `${slipCss(cfg)}${KOT_SLIP_CSS}${KOT_PAGE_CSS}` : kotClassicCss(cfg));

const KOT_PAGE_CSS = `
  .kot-page { break-after: page; page-break-after: always; }
  .kot-page:last-child { break-after: auto; page-break-after: auto; }
`;

const kotClassicCss = (cfg: KotPrintConfig) => `
  .kot { padding: 1mm 0 6mm; line-height: 1.3; overflow-wrap: anywhere; font-weight: 500; }
  .kot .c { text-align: center; }
  .kot .b { font-weight: 800; }
  .kot .meta { font-size: ${KOT_FONT_PX[cfg.font_size].row}px; }
  .kot .meta .k { font-weight: 500; }
  .kot .row { display: flex; justify-content: space-between; gap: 2mm; font-size: ${KOT_FONT_PX[cfg.font_size].row}px; }
  .kot .name { font-size: ${KOT_FONT_PX[cfg.font_size].big}px; font-weight: 800; line-height: 1.25; }
  .kot .note { font-size: ${KOT_FONT_PX[cfg.font_size].row}px; font-weight: 500; padding-left: 4mm; font-style: italic; }
  .kot .addon { padding-left: 5mm; font-size: ${KOT_FONT_PX[cfg.font_size].row + 1}px; }
  .kot .kotno { font-size: ${KOT_FONT_PX[cfg.font_size].row + 2}px; font-weight: 800; white-space: nowrap; }
  .kot .big { font-size: ${KOT_FONT_PX[cfg.font_size].big}px; }
  .kot .tag { border: 2px solid #000; text-align: center; font-weight: 800; padding: 0.6mm 1mm; margin: 1mm 0; font-size: ${KOT_FONT_PX[cfg.font_size].big}px; }
  .kot hr { border-top: 1px dashed #000; margin: 1.5mm 0; }
  .kot hr.solid { border-top: 2px solid #000; }
  .kot-page { break-after: page; page-break-after: always; }
  .kot-page:last-child { break-after: auto; page-break-after: auto; }
`;

/** The half of the order that is on another ticket. */
export const addonNote = (item: KotPrintItem, className: string): string =>
  (item.addon_of ? `<div class="${className}">Add-on of ${escapeHtml(item.addon_of)}</div>` : "")
  + (item.other_addons?.length ? `<div class="${className}">With ${escapeHtml(item.other_addons.join(", "))}</div>` : "");

// One station's ticket. `station` null = items with no kitchen station (or a single-station KOT with none).
// Layout follows kitchen-ticket practice: big KOT number and table up top, order details in a compact block,
// then the items with the quantity first and the item name large so it can be read across the pass.
function ticketHtml(kot: KotPrintData, items: KotPrintItem[], station: string | null, cfg: KotPrintConfig): string {
  const table = [kot.floor_name, kot.section_name, kot.table_name || kot.table_no].filter(Boolean).join(" / ");
  // Without a table name, table_no carries the takeaway token: it is not a table.
  const tableLabel = kot.table_name || !kot.table_no ? "Table" : "Token";
  const waiter = kot.employee_name || kot.waiter_name || "";
  const note = [kot.packaging_note, kot.preparation_note || kot.narration].filter(Boolean).join(" | ");
  const line = (label: string, value: string) => `<div class="meta"><span class="k">${escapeHtml(label)}:</span> <b>${escapeHtml(value)}</b></div>`;
  const rows = items.map((item) => {
    const extra = item.specification || item.preparation_note || item.preparation_message || item.note || "";
    const unit = item.unit && item.unit !== "Nos" ? ` ${item.unit}` : "";
    return `<div class="name${item.is_addon ? " addon" : ""}">${item.is_addon ? "+ " : ""}<b>${escapeHtml(formatQty(item.qty) + unit)} x</b> ${escapeHtml(item.product_name || "Item")}</div>`
      + addonNote(item, "note")
      + (item.bundle_name ? `<div class="note">[Combo: ${escapeHtml(item.bundle_name)}]</div>` : "")
      + (cfg.show_notes && extra ? `<div class="note">Note: ${escapeHtml(extra)}</div>` : "");
  }).join("");
  const details = [
    cfg.show_order_type && kot.order_type_name ? line("Order Type", kot.order_type_name) : "",
    cfg.show_customer && kot.customer_name ? line("Customer", kot.customer_name) : "",
    cfg.show_waiter && waiter ? line("Waiter", waiter) : "",
    line("Date", formatDate(kot.kot_date)),
  ].join("");
  return `<div class="kot">
    <div class="c b">${escapeHtml(cfg.company_name || kot.company_name || kot.restaurant_name)}</div>
    <div class="c">${escapeHtml(cfg.title)}</div><hr class="solid"/>
    <div class="kotno">KOT No: ${escapeHtml(kot.kot_no || "KOT")}</div>
    ${station ? `<div class="b big">Station: ${escapeHtml(station)}</div>` : ""}
    ${kot.mode_tag ? `<div class="tag">${escapeHtml(kot.mode_tag)}</div>` : ""}
    ${table ? `<div class="b big">${tableLabel}: ${escapeHtml(table)}</div>` : ""}
    ${details}<hr class="solid"/>
    ${rows || `<div class="meta">No items</div>`}
    ${cfg.show_notes && note ? `<hr/><div class="meta">Note: <b>${escapeHtml(note)}</b></div>` : ""}<hr class="solid"/>
    ${cfg.footer ? `<div class="c meta">${escapeHtml(cfg.footer)}</div>` : ""}
    ${cfg.show_printed_at ? `<div class="c meta">Printed at ${escapeHtml(formatDate(new Date().toISOString()))}</div>` : ""}
  </div>`;
}

/**
 * The kitchen ticket(s) of one KOT as a single print job: one ticket per kitchen station with only that
 * station's items (same KOT number and table on each), then the lines with no station, each ticket repeated
 * `cfg.copies` times and cut onto its own page. A KOT whose lines all go to one station (or none) is one ticket.
 * `stations` maps kitchen id to its name.
 */
export function buildKotTicketsHtml(
  kot: KotPrintData,
  cfg: KotPrintConfig = DEFAULT_KOT_PRINT,
  stations: Record<number, string> = {},
): string {
  return stationTickets(kot.items ?? [], stations)
    .flatMap((t) => Array.from({ length: cfg.copies }, () => t))
    .map((t) => `<div class="kot-page">${cfg.blocks
      ? buildKotSlipHtml({ kot, items: t.items, station: t.station, cfg }, cfg.blocks)
      : ticketHtml(kot, t.items, t.station, cfg)}</div>`)
    .join("");
}

/** The lines of each kitchen station, then those with no station. */
function stationTickets(items: KotPrintItem[], stations: Record<number, string>): { station: string | null; items: KotPrintItem[] }[] {
  const byStation = new Map<number, KotPrintItem[]>();
  const unstationed: KotPrintItem[] = [];
  for (const item of items) {
    if (item.kitchen_id == null) unstationed.push(item);
    else byStation.set(item.kitchen_id, [...(byStation.get(item.kitchen_id) ?? []), item]);
  }
  const tickets: { station: string | null; items: KotPrintItem[] }[] = [...byStation].map(([id, list]) => ({
    station: stations[id] || `Kitchen ${id}`,
    items: list,
  }));
  if (unstationed.length > 0 || tickets.length === 0) tickets.push({ station: null, items: unstationed });
  return tickets;
}

/**
 * "Stop cooking this": one slip per station with only the cancelled lines. Always in the plain layout with the big
 * boxed warning, whatever blocks the shop chose for its tickets, so it cannot be mistaken for a new order.
 */
export function buildKotCancellationHtml(
  kot: KotPrintData,
  cancelled: KotPrintItem[],
  reason: string,
  cfg: KotPrintConfig = DEFAULT_KOT_PRINT,
  stations: Record<number, string> = {},
  what: "KOT" | "REFIRE" = "KOT",
): string {
  const slip = {
    ...kot,
    mode_tag: `${what === "REFIRE" ? "REFIRE " : ""}CANCELLED - DO NOT PREPARE`,
    packaging_note: null,
    preparation_note: `Reason: ${reason}`,
    kot_date: new Date().toISOString(),
  };
  return stationTickets(cancelled, stations)
    .map((t) => `<div class="kot-page">${ticketHtml(slip, t.items, t.station, { ...cfg, title: `${what} CANCELLATION`, show_notes: true })}</div>`)
    .join("");
}

/** "Cook this again": only the refired dish, for its own station, in the same plain layout as a cancellation. */
export function buildKotRefireHtml(
  kot: KotPrintData,
  item: KotPrintItem,
  refire: { refire_no: string; reason: string; note?: string | null },
  cfg: KotPrintConfig = DEFAULT_KOT_PRINT,
  stations: Record<number, string> = {},
): string {
  const slip = {
    ...kot,
    mode_tag: `REFIRE - ${refire.reason.toUpperCase()}`,
    packaging_note: null,
    preparation_note: [`${refire.refire_no}: cook again, the guest is waiting`, refire.note].filter(Boolean).join(". "),
    kot_date: new Date().toISOString(),
  };
  return stationTickets([item], stations)
    .map((t) => `<div class="kot-page">${ticketHtml(slip, t.items, t.station, { ...cfg, title: "REFIRE", show_notes: true })}</div>`)
    .join("");
}

export function printRefireSlip(html: string, cfg: KotPrintConfig = DEFAULT_KOT_PRINT): void {
  if (html) void printHtmlDocument(html, cfg.printable_mm, kotClassicCss(cfg));
}

export type KotCancellation = { kot: KotPrintData; items: KotPrintItem[] };

/** All slips of one cancellation (a table may have several KOTs) as one print job. */
export function printKotCancellations(
  cancelled: KotCancellation[], reason: string,
  cfg: KotPrintConfig = DEFAULT_KOT_PRINT, stations: Record<number, string> = {},
): void {
  const html = cancelled
    .filter((c) => c.items.length > 0) // direct-service lines only: no kitchen ever saw them
    .map((c) => buildKotCancellationHtml(c.kot, c.items, reason, cfg, stations))
    .join("");
  if (html) void printHtmlDocument(html, cfg.printable_mm, kotClassicCss(cfg));
}

/** One ticket with every item (no station split), as the kitchen ticket always was. */
export function buildKotTicketHtml(kot: KotPrintData): string {
  return ticketHtml(kot, kot.items ?? [], null, DEFAULT_KOT_PRINT);
}

export function printKotTicket(kot: KotPrintData, cfg: KotPrintConfig = DEFAULT_KOT_PRINT, stations: Record<number, string> = {}): void {
  void printHtmlDocument(buildKotTicketsHtml(kot, cfg, stations), cfg.printable_mm, kotCss(cfg));
}

// ─── Delivery Slip ──────────────────────────────────────────────────────────
/** What the slip prints with when no settings are given: the Standard layout on 80mm paper. */
export const DEFAULT_DELIVERY_SLIP: DeliverySlipConfig = { printable_mm: 72, font_size: "normal", company_name: "", blocks: deliveryPresetBlocks("standard") };

// Separate from the KOT print above -- this is the rider-facing slip
// (customer address + COD amount), not the kitchen ticket. Deliberately
// its own #delivery-slip-print-root/-style ids so calling one right after
// the other (Delivery order: send to KOT, then print the slip) never has
// one wipe out the other mid-print.

export type DeliverySlipData = {
  company_name?: string | null;

  kot_no?: string | null;
  invoice_no?: string | null;
  order_date?: string | null;

  mode_tag?: string | null;

  customer_name?: string | null;
  customer_phone?: string | null;
  delivery_address?: string | null;

  // Online-aggregator orders reuse this same slip -- platform/rider fields
  // simply render blank when unset (Delivery-mode orders leave them null).
  aggregator_platform?: string | null;
  platform_order_id?: string | null;
  rider_pickup_pin?: string | null;

  is_cod?: boolean;
  grand_total?: number | null;

  item_count?: number | null;
};

/** Prints the rider's slip with the shop's delivery-slip layout, on the thermal paper width. */
export function printDeliverySlip(data: DeliverySlipData, cfg: DeliverySlipConfig = DEFAULT_DELIVERY_SLIP): Promise<boolean> {
  if (typeof document === "undefined" || typeof window === "undefined") return Promise.resolve(false);
  return printHtmlDocument(buildDeliverySlipHtml(data, cfg), cfg.printable_mm, `${slipCss(cfg)}${DELIVERY_SLIP_CSS}${KOT_PAGE_CSS}`);
}
