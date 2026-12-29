import { unitPrintLines } from "../../utils/unitPrintLines";
import type { InvoiceOut } from "../../services/billing/invoiceService";
import { printDay } from "../../utils/printCompanyProfile";

export const isHistoricalInvoice = (status?: string) => ["posted", "paid", "cancelled"].includes(status || "");

/** Finalization is permitted only by an explicit posted save intent. */
export async function completeInvoiceSave(
  intent: "draft" | "posted", saved: InvoiceOut,
  post: (id: number) => Promise<{ data?: { data?: InvoiceOut } }>,
): Promise<InvoiceOut> {
  if (!saved?.id) throw new Error("Invoice response did not include the persisted invoice ID");
  if (intent === "draft") {
    if (saved.status !== "draft") throw new Error("Draft save returned an unexpected invoice status");
    return saved;
  }
  if (saved.status === "draft") {
    const response = await post(saved.id);
    if (!response.data?.data) throw new Error("Invoice posting response was incomplete");
    saved = response.data.data;
  }
  if (!["posted", "paid"].includes(saved.status) || !saved.invoice_no) {
    throw new Error("Invoice was not successfully posted");
  }
  return saved;
}

/** Persisted document values only. No tax, discount or campaign recalculation. */
export function savedInvoicePrintFields(invoice: InvoiceOut) {
  return {
    invoiceNo: invoice.invoice_no || `Draft #${invoice.id}`,
    invoiceDate: printDay(invoice.invoice_date),
    customerName: invoice.customer_name || "Cash Sale",
    customerPhone: invoice.phone || "",
    paymentMode: invoice.payment_method,
    currencySymbol: invoice.currency,
    country: invoice.tax_profile_key || invoice.tax_country,
    items: invoice.items.map((item) => ({
      name: item.product_name, description: item.product_code || "",
      ...(item.inventory_units?.length ? { unitLines: unitPrintLines(item.inventory_units) } : {}),
      // Supermarket bill columns; absent when the line has none.
      ...(item.product_code ? { code: item.product_code } : {}),
      ...(item.mrp ? { mrp: Number(item.mrp) } : {}),
      qty: item.qty, price: item.rate, tax: item.tax_pct, total: item.total,
      taxableAmount: item.taxable_base ?? 0, taxAmount: item.tax_amt,
      components: item.components || [],
      discountAmount: item.discount_amt, discountPercent: item.discount_pct,
      bundleId: item.bundle_id, bundleInstanceId: item.bundle_instance_id,
      bundlePrice: item.bundle_price, promotionSnapshot: item.promotion_snapshot,
    })),
    subtotal: invoice.sub_total, taxAmount: invoice.tax_amount,
    discount: invoice.discount_amount, adjustment: invoice.adjustment_amount, total: invoice.grand_total,
  };
}

/** Same ProductTable row contract, populated from saved line snapshots. */
export function historicalInvoiceRows(invoice: InvoiceOut) {
  return invoice.items.map((item) => ({
    invoice_item_id: item.id, product_id: item.product_id || 0,
    product_name: item.product_name, product_code: item.product_code || "",
    code: item.product_name, qty: item.qty, unit: item.unit,
    rate: item.rate, amount: item.amount, dis_pct: item.discount_pct,
    dis_amt: item.discount_amt, tax_id: item.tax_id || 0,
    tax_pct: item.tax_pct, tax_amt: item.tax_amt, total: item.total,
    taxable_base: item.taxable_base ?? 0, margin_tax_preview: Boolean(item.is_tax_on_margin),
    components: item.components || [], batch_id: item.batch_id || 0,
    batch_no: item.batch_no || "", unit_ids: item.selected_unit_ids || item.unit_ids || [],
    bundle_id: item.bundle_id || 0, bundle_instance_id: item.bundle_instance_id || "",
    bundle_name: item.bundle_name || "", bundle_price: item.bundle_price ?? 0,
  }));
}
