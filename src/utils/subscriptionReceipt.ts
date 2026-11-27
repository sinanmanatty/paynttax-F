import {
  PAYMENT_METHODS,
  formatDate,
  formatMoney,
  type SubscriptionPayment,
} from "../services/subscriptionService";

export type ReceiptBuyerInfo = {
  company_name?: string | null;
  full_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  company_address?: string | null;
  country?: string | null;
  tax_number?: string | null;
};

export type ReceiptDocumentInput = {
  payment: SubscriptionPayment;
  buyer?: ReceiptBuyerInfo | null;
  fallbackSellerName?: string | null;
};

const METHOD_LABELS: Record<string, string> = {
  ...Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label])),
  mock_card: "Card (Online)",
  mock_upi: "UPI / QR (Online)",
  mock_netbanking: "NetBanking (Online)",
};

export const receiptNumberFor = (payment: Pick<SubscriptionPayment, "id">): string =>
  `REC-${String(payment.id).padStart(5, "0")}`;

export const paymentMethodLabel = (method: string): string =>
  METHOD_LABELS[method] ?? method.replace(/_/g, " ");

export const receiptTitleFor = (payment: Pick<SubscriptionPayment, "tax_amount" | "tax_label">): string =>
  payment.tax_amount > 0 || Boolean(payment.tax_label) ? "Tax Invoice / Payment Receipt" : "Payment Receipt";

/** Normalize payment + buyer + seller fields once so modal preview and print HTML stay aligned. */
export function buildSubscriptionReceiptView({
  payment,
  buyer,
  fallbackSellerName,
}: ReceiptDocumentInput) {
  const hasTax = payment.tax_amount > 0 || Boolean(payment.tax_label);
  const rawDiscount = payment.discount_amount ?? payment.list_amount - payment.amount;
  const discountAmount = Math.max(0, Math.round(rawDiscount * 100) / 100);
  const hasDiscount = discountAmount > 0 && payment.list_amount > payment.amount;
  return {
    title: receiptTitleFor(payment),
    receiptNo: receiptNumberFor(payment),
    sellerName: payment.seller_name || fallbackSellerName || "PAYNTTAX",
    buyerName: buyer?.company_name || buyer?.full_name || "Subscriber",
    buyerAddress: buyer?.company_address || buyer?.address || buyer?.country || "",
    paidDate: formatDate(payment.paid_on ?? payment.created_at),
    periodRange: `${formatDate(payment.period_start)} – ${formatDate(payment.period_end)}`,
    methodLabel: paymentMethodLabel(payment.method),
    hasTax,
    hasDiscount,
    discountAmount,
    discountLabel: payment.offer_name ? `Offer (${payment.offer_name})` : "Discount",
    taxText: payment.tax_label
      ? `${payment.tax_label}${payment.tax_rate !== null ? ` (${payment.tax_rate}%)` : ""}`
      : "Tax",
  };
}

const esc = (value: string | number | null | undefined): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function buildSubscriptionReceiptHtml(input: ReceiptDocumentInput): string {
  const { payment, buyer } = input;
  const view = buildSubscriptionReceiptView(input);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(view.receiptNo)} - ${esc(view.title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 13px;
      line-height: 1.5;
    }
    .sheet { max-width: 760px; margin: 0 auto; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0146AD;
      padding-bottom: 16px;
      margin-bottom: 20px;
      gap: 16px;
    }
    .brand { font-size: 20px; font-weight: 700; color: #0146AD; margin: 0; }
    .muted { color: #64748b; font-size: 12px; margin: 2px 0; }
    .doc-meta { text-align: right; }
    .doc-title { font-size: 16px; font-weight: 700; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    .badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .badge-paid { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .badge-void { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 20px;
    }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
      background: #f8fafc;
    }
    .box-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.05em;
      margin-bottom: 6px;
    }
    .box-title { font-weight: 700; font-size: 14px; margin: 0 0 3px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th {
      background: #f1f5f9;
      text-align: left;
      padding: 10px 12px;
      font-size: 11px;
      text-transform: uppercase;
      color: #475569;
      border-top: 1px solid #cbd5e1;
      border-bottom: 1px solid #cbd5e1;
    }
    td { padding: 12px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .totals { width: 290px; margin-left: auto; }
    .totals td { padding: 6px 10px; border-bottom: 1px solid #f1f5f9; }
    .totals tr.grand td {
      border-top: 2px solid #0f172a;
      border-bottom: 0;
      font-size: 15px;
      font-weight: 700;
      padding-top: 10px;
    }
    .note-box {
      margin-top: 16px;
      padding: 10px 12px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 12px;
      color: #475569;
    }
    .void-box {
      margin-top: 12px;
      padding: 10px 12px;
      border-radius: 6px;
      background: #fef2f2;
      border: 1px solid #fecaca;
      font-size: 12px;
      color: #991b1b;
    }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 11px;
      color: #64748b;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1 class="brand">${esc(view.sellerName)}</h1>
        ${payment.seller_tax_number ? `<p class="muted">Tax ID: ${esc(payment.seller_tax_number)}</p>` : ""}
      </div>
      <div class="doc-meta">
        <p class="doc-title">${esc(view.title)}</p>
        <span class="badge ${payment.voided ? "badge-void" : "badge-paid"}">${payment.voided ? "Voided" : "Paid"}</span>
        <p class="muted" style="margin-top: 6px;">Receipt No: <strong>${esc(view.receiptNo)}</strong></p>
        <p class="muted">Paid On: <strong>${esc(view.paidDate)}</strong></p>
      </div>
    </div>

    <div class="parties">
      <div class="box">
        <div class="box-label">Billed To</div>
        <p class="box-title">${esc(view.buyerName)}</p>
        ${view.buyerAddress ? `<p class="muted">${esc(view.buyerAddress)}</p>` : ""}
        ${buyer?.tax_number ? `<p class="muted">Tax ID: ${esc(buyer.tax_number)}</p>` : ""}
        ${buyer?.email ? `<p class="muted">${esc(buyer.email)}</p>` : ""}
        ${buyer?.phone ? `<p class="muted">${esc(buyer.phone)}</p>` : ""}
      </div>
      <div class="box">
        <div class="box-label">Payment Details</div>
        <p class="muted">Reference: <strong>${esc(payment.reference)}</strong></p>
        <p class="muted">Method: <strong>${esc(view.methodLabel)}</strong></p>
        <p class="muted">Currency: <strong>${esc(payment.currency)}</strong></p>
        ${payment.recorded_by_name ? `<p class="muted">Processed by: ${esc(payment.recorded_by_name)}</p>` : ""}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Service Period</th>
          <th class="num">Qty</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${esc(payment.plan_name)} Subscription</strong>
            <div class="muted">Billing cycle: ${esc(payment.billing_interval)}</div>
          </td>
          <td>${esc(view.periodRange)}</td>
          <td class="num">${esc(payment.periods)} × ${esc(payment.billing_interval)}</td>
          <td class="num">${esc(formatMoney(payment.amount, payment.currency))}</td>
        </tr>
      </tbody>
    </table>

    <table class="totals">
      <tbody>
        ${
          view.hasDiscount
            ? `<tr>
                <td class="muted">List Price</td>
                <td class="num">${esc(formatMoney(payment.list_amount, payment.currency))}</td>
              </tr>
              <tr>
                <td class="muted">${esc(view.discountLabel)}</td>
                <td class="num">- ${esc(formatMoney(view.discountAmount, payment.currency))}</td>
              </tr>`
            : ""
        }
        <tr>
          <td class="muted">Subtotal</td>
          <td class="num">${esc(formatMoney(payment.amount, payment.currency))}</td>
        </tr>
        ${
          view.hasTax
            ? `<tr>
                <td class="muted">${esc(view.taxText)}</td>
                <td class="num">${esc(formatMoney(payment.tax_amount, payment.currency))}</td>
              </tr>`
            : ""
        }
        <tr class="grand">
          <td>Total Paid</td>
          <td class="num">${esc(formatMoney(payment.total_amount, payment.currency))}</td>
        </tr>
      </tbody>
    </table>

    ${payment.note ? `<div class="note-box"><strong>Note:</strong> ${esc(payment.note)}</div>` : ""}
    ${payment.voided && payment.void_reason ? `<div class="void-box"><strong>Void Reason:</strong> ${esc(payment.void_reason)}</div>` : ""}

    <div class="footer">
      This is a computer-generated subscription payment receipt and does not require a physical signature.
    </div>
  </div>
</body>
</html>`;
}

/** Print or save as PDF using a temporary hidden iframe so app chrome never leaks into the output. */
export function printSubscriptionReceipt(input: ReceiptDocumentInput): void {
  const html = buildSubscriptionReceiptHtml(input);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  win.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(() => {
    win.focus();
    win.print();
    cleanup();
  }, 50);
}
