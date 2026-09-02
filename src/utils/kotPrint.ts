type KotPrintItem = {
  product_name?: string | null;
  product_code?: string | null;
  qty?: number | string | null;
  unit?: string | null;
  note?: string | null;
  specification?: string | null;
  preparation_note?: string | null;
  preparation_message?: string | null;
};

type KotPrintData = {
  company_name?: string | null;
  restaurant_name?: string | null;

  kot_no?: string | null;
  kot_date?: string | null;
  status?: string | null;

  order_type_name?: string | null;

  // Bold badge under the KOT No row -- "[TABLE 4]" / "[TAKEAWAY #T-3]" /
  // "[DELIVERY]" / "[ONLINE - SWIGGY]". Built by the caller
  // (RestaurantCafePOS.tsx::buildKotModeTag) from orderMeta, not derived
  // in here -- this formatter stays a dumb renderer of whatever fields
  // it's handed, same convention as every other field on this type.
  mode_tag?: string | null;
  // Auto kitchen packaging instruction for Takeaway/Delivery -- merged in
  // ahead of narration/specification under "Preparation Note".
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

const formatQty = (value?: number | string | null) => {
  const qty = Number(value || 0);

  if (!Number.isFinite(qty)) {
    return String(value ?? 0);
  }

  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2);
};

const normalizeStatus = (status?: string | null) =>
  String(status || "new")
    .replace(/_/g, " ")
    .toUpperCase();

const getItemNote = (item: KotPrintItem) =>
  item.specification ||
  item.preparation_note ||
  item.preparation_message ||
  item.note || "";

export function printKotTicket(kot: KotPrintData) {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const companyName =
    kot.company_name || kot.restaurant_name || "PAYNTTAX";

  const tableText = [
    kot.floor_name,
    kot.section_name,
    kot.table_name || kot.table_no,
  ]
    .filter(Boolean)
    .join(" / ");

  const customerText = kot.customer_name || "Cash Sale";
  const employeeText = kot.employee_name || kot.waiter_name || "";

  const kotNote = [kot.packaging_note, kot.preparation_note || kot.narration]
    .filter(Boolean)
    .join("\n");

  const rows =
    kot.items && kot.items.length > 0
      ? kot.items
          .map((item, index) => {
            const itemNote = getItemNote(item);

            return `
              <tr>
                <td class="sl-no">${index + 1}</td>
                <td>
                  <div class="item-name">
                    ${escapeHtml(item.product_name || "Item")}
                  </div>
                  ${
                    item.product_code
                      ? `<div class="item-code">${escapeHtml(item.product_code)}</div>`
                      : ""
                  }
                  ${
                    itemNote
                      ? `<div class="item-note">Note: ${escapeHtml(itemNote)}</div>`
                      : ""
                  }
                </td>
                <td class="qty">
                  ${escapeHtml(formatQty(item.qty))}
                  ${
                    item.unit
                      ? `<span class="unit">${escapeHtml(item.unit)}</span>`
                      : ""
                  }
                </td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="3" class="empty">No items</td></tr>`;

  document.getElementById("kot-print-root")?.remove();
  document.getElementById("kot-print-style")?.remove();

  const root = document.createElement("div");
  root.id = "kot-print-root";

  root.innerHTML = `
    <div class="kot-ticket">
      <div class="center brand">${escapeHtml(companyName)}</div>
      <div class="center title">KITCHEN ORDER TICKET</div>

      <div class="line"></div>

      <div class="meta-row strong">
        <span>KOT No</span>
        <b>${escapeHtml(kot.kot_no || "KOT")}</b>
      </div>

      <div class="meta-row">
        <span>Date/Time</span>
        <b>${escapeHtml(formatDate(kot.kot_date))}</b>
      </div>

      <div class="meta-row">
        <span>Status</span>
        <b>${escapeHtml(normalizeStatus(kot.status))}</b>
      </div>

      ${
        kot.mode_tag
          ? `
            <div class="center mode-tag">${escapeHtml(kot.mode_tag)}</div>
          `
          : ""
      }

      <div class="line"></div>

      <div class="meta">
        <div>
          <b>Order Type</b>
          <span>${escapeHtml(kot.order_type_name || "-")}</span>
        </div>

        <div>
          <b>Table</b>
          <span>${escapeHtml(tableText || "-")}</span>
        </div>

        <div>
          <b>Customer</b>
          <span>${escapeHtml(customerText)}</span>
        </div>

        ${
          employeeText
            ? `
              <div>
                <b>Employee</b>
                <span>${escapeHtml(employeeText)}</span>
              </div>
            `
            : ""
        }
      </div>

      <div class="line"></div>

      <table>
        <thead>
          <tr>
            <th class="sl-no">#</th>
            <th>Item</th>
            <th class="qty">Qty</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      ${
        kotNote
          ? `
            <div class="line"></div>
            <div class="note">
              <b>Preparation Note</b>
              <div>${escapeHtml(kotNote)}</div>
            </div>
          `
          : ""
      }

      <div class="line"></div>

      <div class="footer">
        <div>Kitchen Copy</div>
        <small>Printed at ${escapeHtml(formatDate(new Date().toISOString()))}</small>
      </div>
    </div>
  `;

  const style = document.createElement("style");
  style.id = "kot-print-style";

  style.textContent = `
    #kot-print-root {
      display: none;
    }

    @media print {
      @page {
        size: 80mm auto;
        margin: 4mm;
      }

      body > *:not(#kot-print-root) {
        display: none !important;
      }

      #kot-print-root {
        display: block !important;
      }

      #kot-print-root,
      #kot-print-root * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }

      #kot-print-root .kot-ticket {
        width: 72mm;
        max-width: 100%;
        margin: 0 auto;
        color: #111827;
        font-family: Arial, Helvetica, sans-serif;
        font-size: 12px;
        line-height: 1.35;
      }

      #kot-print-root .center {
        text-align: center;
      }

      #kot-print-root .brand {
        font-size: 18px;
        font-weight: 900;
        letter-spacing: 0.7px;
        text-transform: uppercase;
      }

      #kot-print-root .title {
        margin-top: 4px;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.5px;
      }

      #kot-print-root .mode-tag {
        margin-top: 6px;
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.5px;
        border: 1.5px solid #111827;
        padding: 3px 0;
      }

      #kot-print-root .line {
        border-top: 1px dashed #111827;
        margin: 9px 0;
      }

      #kot-print-root .meta {
        display: grid;
        gap: 5px;
      }

      #kot-print-root .meta div {
        display: grid;
        grid-template-columns: 82px 1fr;
        gap: 6px;
      }

      #kot-print-root .meta b {
        font-weight: 800;
      }

      #kot-print-root .meta span {
        word-break: break-word;
      }

      #kot-print-root .meta-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 4px;
      }

      #kot-print-root .meta-row span {
        font-weight: 700;
      }

      #kot-print-root .meta-row b {
        text-align: right;
        font-weight: 900;
      }

      #kot-print-root .meta-row.strong {
        font-size: 15px;
      }

      #kot-print-root table {
        width: 100%;
        border-collapse: collapse;
      }

      #kot-print-root th,
      #kot-print-root td {
        padding: 6px 0;
        border-bottom: 1px dashed #d1d5db;
        vertical-align: top;
      }

      #kot-print-root th {
        font-size: 11px;
        text-align: left;
        text-transform: uppercase;
        font-weight: 900;
      }

      #kot-print-root .sl-no {
        width: 22px;
        padding-right: 6px;
        text-align: left;
      }

      #kot-print-root .qty {
        width: 48px;
        text-align: right;
        font-weight: 900;
      }

      #kot-print-root .unit {
        display: block;
        margin-top: 1px;
        font-size: 9px;
        font-weight: 600;
      }

      #kot-print-root .item-name {
        font-size: 13px;
        font-weight: 900;
        word-break: break-word;
      }

      #kot-print-root .item-code {
        margin-top: 1px;
        font-size: 10px;
        color: #4b5563;
      }

      #kot-print-root .item-note {
        margin-top: 3px;
        font-size: 10px;
        font-style: italic;
        color: #111827;
        word-break: break-word;
      }

      #kot-print-root .empty {
        padding: 12px 0;
        text-align: center;
        color: #6b7280;
      }

      #kot-print-root .note {
        margin-top: 10px;
        white-space: pre-wrap;
        word-break: break-word;
      }

      #kot-print-root .note b {
        display: block;
        margin-bottom: 4px;
        font-size: 11px;
        text-transform: uppercase;
      }

      #kot-print-root .footer {
        margin-top: 10px;
        text-align: center;
        font-weight: 800;
      }

      #kot-print-root .footer small {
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
      ? `COLLECT ₹${Number(data.grand_total).toFixed(2)} (COD)`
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
