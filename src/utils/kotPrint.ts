// Kitchen ticket and delivery slip printing, both through the browser print dialog.
import { currencySign, formatMoney } from "./currency";
import { printHtmlDocument } from "./printHtml";
import { DEFAULT_KOT_PRINT, type KotPrintConfig } from "./kotPrintProfile";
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
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2);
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
  .kot .kotno { font-size: ${KOT_FONT_PX[cfg.font_size].row + 2}px; font-weight: 800; white-space: nowrap; }
  .kot .big { font-size: ${KOT_FONT_PX[cfg.font_size].big}px; }
  .kot .tag { border: 2px solid #000; text-align: center; font-weight: 800; padding: 0.6mm 1mm; margin: 1mm 0; font-size: ${KOT_FONT_PX[cfg.font_size].big}px; }
  .kot hr { border-top: 1px dashed #000; margin: 1.5mm 0; }
  .kot hr.solid { border-top: 2px solid #000; }
  .kot-page { break-after: page; page-break-after: always; }
  .kot-page:last-child { break-after: auto; page-break-after: auto; }
`;

// One station's ticket. `station` null = items with no kitchen station (or a single-station KOT with none).
// Layout follows kitchen-ticket practice: big KOT number and table up top, order details in a compact block,
// then the items with the quantity first and the item name large so it can be read across the pass.
function ticketHtml(kot: KotPrintData, items: KotPrintItem[], station: string | null, cfg: KotPrintConfig): string {
  const table = [kot.floor_name, kot.section_name, kot.table_name || kot.table_no].filter(Boolean).join(" / ");
  const waiter = kot.employee_name || kot.waiter_name || "";
  const note = [kot.packaging_note, kot.preparation_note || kot.narration].filter(Boolean).join(" | ");
  const line = (label: string, value: string) => `<div class="meta"><span class="k">${escapeHtml(label)}:</span> <b>${escapeHtml(value)}</b></div>`;
  const rows = items.map((item) => {
    const extra = item.specification || item.preparation_note || item.preparation_message || item.note || "";
    const unit = item.unit && item.unit !== "Nos" ? ` ${item.unit}` : "";
    return `<div class="name"><b>${escapeHtml(formatQty(item.qty) + unit)} x</b> ${escapeHtml(item.product_name || "Item")}</div>`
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
    <div class="c b">${escapeHtml(cfg.company_name || kot.company_name || kot.restaurant_name || "PAYNTTAX")}</div>
    <div class="c">${escapeHtml(cfg.title)}</div><hr class="solid"/>
    <div class="kotno">KOT No: ${escapeHtml(kot.kot_no || "KOT")}</div>
    ${station ? `<div class="b big">Station: ${escapeHtml(station)}</div>` : ""}
    ${kot.mode_tag ? `<div class="tag">${escapeHtml(kot.mode_tag)}</div>` : ""}
    ${table ? `<div class="b big">Table: ${escapeHtml(table)}</div>` : ""}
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
  const items = kot.items ?? [];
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
  return tickets
    .flatMap((t) => Array.from({ length: cfg.copies }, () => t))
    .map((t) => `<div class="kot-page">${cfg.blocks
      ? buildKotSlipHtml({ kot, items: t.items, station: t.station, cfg }, cfg.blocks)
      : ticketHtml(kot, t.items, t.station, cfg)}</div>`)
    .join("");
}

/** One ticket with every item (no station split), as the kitchen ticket always was. */
export function buildKotTicketHtml(kot: KotPrintData): string {
  return ticketHtml(kot, kot.items ?? [], null, DEFAULT_KOT_PRINT);
}

export function printKotTicket(kot: KotPrintData, cfg: KotPrintConfig = DEFAULT_KOT_PRINT, stations: Record<number, string> = {}): void {
  void printHtmlDocument(buildKotTicketsHtml(kot, cfg, stations), cfg.printable_mm, kotCss(cfg));
}

// ─── Delivery Slip ──────────────────────────────────────────────────────────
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

export function printDeliverySlip(data: DeliverySlipData) {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const companyName = data.company_name || "PAYNTTAX";
  const codText =
    data.is_cod && data.grand_total != null
      ? `COLLECT ${currencySign()}${formatMoney(Number(data.grand_total))} (COD)`
      : data.is_cod
        ? "COLLECT ON DELIVERY"
        : "PREPAID — NOTHING TO COLLECT";

  document.getElementById("delivery-slip-print-root")?.remove();
  document.getElementById("delivery-slip-print-style")?.remove();

  const root = document.createElement("div");
  root.id = "delivery-slip-print-root";

  root.innerHTML = `
    <div class="slip-ticket">
      <div class="center brand">${escapeHtml(companyName)}</div>
      <div class="center title">DELIVERY SLIP</div>

      <div class="line"></div>

      ${data.mode_tag ? `<div class="center mode-tag">${escapeHtml(data.mode_tag)}</div><div class="line"></div>` : ""}

      <div class="meta-row">
        <span>KOT No</span>
        <b>${escapeHtml(data.kot_no || "-")}</b>
      </div>
      ${
        data.invoice_no
          ? `
            <div class="meta-row">
              <span>Invoice No</span>
              <b>${escapeHtml(data.invoice_no)}</b>
            </div>
          `
          : ""
      }
      <div class="meta-row">
        <span>Date/Time</span>
        <b>${escapeHtml(formatDate(data.order_date))}</b>
      </div>

      <div class="line"></div>

      <div class="meta">
        <div>
          <b>Customer</b>
          <span>${escapeHtml(data.customer_name || "-")}</span>
        </div>
        <div>
          <b>Phone</b>
          <span>${escapeHtml(data.customer_phone || "-")}</span>
        </div>
        <div>
          <b>Address</b>
          <span>${escapeHtml(data.delivery_address || "-")}</span>
        </div>
        ${
          data.aggregator_platform
            ? `
              <div>
                <b>Platform</b>
                <span>${escapeHtml(data.aggregator_platform)}${data.platform_order_id ? ` · ${escapeHtml(data.platform_order_id)}` : ""}</span>
              </div>
            `
            : ""
        }
        ${
          data.rider_pickup_pin
            ? `
              <div>
                <b>Rider PIN</b>
                <span>${escapeHtml(data.rider_pickup_pin)}</span>
              </div>
            `
            : ""
        }
        ${
          data.item_count != null
            ? `
              <div>
                <b>Items</b>
                <span>${escapeHtml(String(data.item_count))}</span>
              </div>
            `
            : ""
        }
      </div>

      <div class="line"></div>

      <div class="center cod-box">${escapeHtml(codText)}</div>

      <div class="line"></div>

      <div class="footer">
        <div>Rider Copy</div>
        <small>Printed at ${escapeHtml(formatDate(new Date().toISOString()))}</small>
      </div>
    </div>
  `;

  const style = document.createElement("style");
  style.id = "delivery-slip-print-style";

  style.textContent = `
    #delivery-slip-print-root {
      display: none;
    }

    @media print {
      @page {
        size: 80mm auto;
        margin: 4mm;
      }

      body > *:not(#delivery-slip-print-root) {
        display: none !important;
      }

      #delivery-slip-print-root {
        display: block !important;
      }

      #delivery-slip-print-root,
      #delivery-slip-print-root * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }

      #delivery-slip-print-root .slip-ticket {
        width: 72mm;
        max-width: 100%;
        margin: 0 auto;
        color: #111827;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 12px;
        line-height: 1.35;
      }

      #delivery-slip-print-root .center {
        text-align: center;
      }

      #delivery-slip-print-root .brand {
        font-size: 18px;
        font-weight: 900;
        letter-spacing: 0.7px;
        text-transform: uppercase;
      }

      #delivery-slip-print-root .title {
        margin-top: 4px;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.5px;
      }

      #delivery-slip-print-root .mode-tag {
        margin-top: 6px;
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.5px;
        border: 1.5px solid #111827;
        padding: 3px 0;
      }

      #delivery-slip-print-root .line {
        border-top: 1px dashed #111827;
        margin: 9px 0;
      }

      #delivery-slip-print-root .meta {
        display: grid;
        gap: 5px;
      }

      #delivery-slip-print-root .meta div {
        display: grid;
        grid-template-columns: 82px 1fr;
        gap: 6px;
      }

      #delivery-slip-print-root .meta b {
        font-weight: 800;
      }

      #delivery-slip-print-root .meta span {
        word-break: break-word;
      }

      #delivery-slip-print-root .meta-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 4px;
      }

      #delivery-slip-print-root .meta-row span {
        font-weight: 700;
      }

      #delivery-slip-print-root .meta-row b {
        text-align: right;
        font-weight: 900;
      }

      #delivery-slip-print-root .cod-box {
        font-size: 14px;
        font-weight: 900;
        letter-spacing: 0.3px;
        border: 2px solid #111827;
        padding: 8px 4px;
      }

      #delivery-slip-print-root .footer {
        margin-top: 10px;
        text-align: center;
        font-weight: 800;
      }

      #delivery-slip-print-root .footer small {
        display: block;
        margin-top: 3px;
        font-size: 10px;
        font-weight: 500;
        color: #4b5563;
      }
    }
  `;

  document.head.appendChild(style);
  document.body.appendChild(root);

  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;

    root.remove();
    style.remove();
    window.removeEventListener("afterprint", cleanup);
  };

  window.addEventListener("afterprint", cleanup);

  window.setTimeout(() => {
    window.print();
  }, 50);

  window.setTimeout(cleanup, 5000);
}
