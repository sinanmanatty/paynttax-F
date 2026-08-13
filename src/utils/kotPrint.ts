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

  const kotNote = kot.preparation_note || kot.narration || "";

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