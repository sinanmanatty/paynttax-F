// Service Report rows from SAVED (server) Service Invoices. Pure: every figure
// is the persisted one -- nothing is recalculated and nothing is read from
// browser storage. Unit-tested in serviceReportRows.test.ts.
import type { ServiceReportRow } from "../../components/columns/serviceReportColumns";
import type { ServiceInvoiceOut } from "../../services/billing/serviceInvoiceService";
import { printableDate } from "../../utils/savedInvoicePrint";
import { currencyDecimals, roundNearest } from "../../utils/money";

export const displayDate = (value: string) => {
  if (!value) return "";
  const [year, month, day] = value.split("T")[0].split("-");
  return year && month && day ? `${day}-${month}-${year}` : value;
};

const money = (value: unknown) => roundNearest(Number(value) || 0);

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  paid: "Paid",
  partial: "Partially Paid",
  unpaid: "Unpaid",
  unknown: "Unknown",
};

/** Taxable value after the invoice discount: the figure the tax was charged on. */
export const taxableValueOf = (invoice: Pick<ServiceInvoiceOut, "grand_total" | "tax_amount" | "adjustment_amount">) =>
  money(Number(invoice.grand_total) - Number(invoice.tax_amount) - Number(invoice.adjustment_amount || 0));

export const serviceNames = (invoice: ServiceInvoiceOut) => {
  const names = (invoice.items || []).map((item) => item.product_name).filter(Boolean);
  if (names.length <= 2) return names.join(", ") || "-";
  return `${names.slice(0, 2).join(", ")} +${names.length - 2} more`;
};

export function buildServiceReportRows(invoices: ServiceInvoiceOut[]): ServiceReportRow[] {
  return invoices.map((invoice) => {
    const date = displayDate(printableDate(invoice.invoice_date));
    const status = PAYMENT_STATUS_LABEL[invoice.payment_status] ?? "Unknown";
    const currency = invoice.currency || "";
    const taxable = taxableValueOf(invoice);
    return {
      id: invoice.id,
      invoiceNo: invoice.invoice_no || "-",
      invoiceDate: date,
      customerName: invoice.customer_name || "-",
      services: serviceNames(invoice),
      payMode: String(invoice.payment_method || "-").toUpperCase(),
      paymentStatus: status,
      taxableValue: taxable,
      taxAmount: money(invoice.tax_amount),
      netAmount: money(invoice.grand_total),
      info: [
        { label: "Invoice No", value: invoice.invoice_no || "-" },
        { label: "Invoice Date", value: date },
        { label: "Customer Name", value: invoice.customer_name || "-" },
        { label: "TRN No", value: invoice.trn_no || "-" },
        { label: "Phone Number", value: invoice.phone || "-" },
        { label: "Email", value: invoice.email || "-" },
        { label: "Payment Mode", value: String(invoice.payment_method || "-").toUpperCase() },
        { label: "Payment Status", value: status },
        { label: "Discount", value: `${money(invoice.discount_amount).toFixed(currencyDecimals())} ${currency}`.trim() },
        { label: "Taxable Value", value: `${taxable.toFixed(currencyDecimals())} ${currency}`.trim() },
        { label: "Tax Amount", value: `${money(invoice.tax_amount).toFixed(currencyDecimals())} ${currency}`.trim() },
        { label: "Net Amount", value: `${money(invoice.grand_total).toFixed(currencyDecimals())} ${currency}`.trim() },
      ],
      details: (invoice.items || []).map((item, index) => ({
        slNo: index + 1,
        itemCode: item.product_code || "-",
        itemName: item.product_name || "-",
        scope: item.scope_of_service || "-",
        qty: Number(item.qty || 0),
        rate: Number(item.rate || 0).toFixed(currencyDecimals()),
        tax: `${Number(item.tax_pct || 0).toFixed(2)}%`,
        taxAmount: Number(item.tax_amt || 0).toFixed(currencyDecimals()),
        netAmount: Number(item.total || 0).toFixed(currencyDecimals()),
      })),
    } as ServiceReportRow;
  });
}
