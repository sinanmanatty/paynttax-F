// Maps a saved Sales Invoice (GET /sale/{id}) into ProductTable rows for the
// edit screen. Every line keeps its identity/configuration exactly as saved
// -- invoice_item_id, product, tax master (tax_id), lot (batch_id/batch_no),
// serial/IMEI units, qty, rate, discount, tax % -- so re-saving without
// touching a line re-sends it unchanged. Values the API doesn't return are
// left undefined (never guessed). Pure: unit-tested in
// invoiceEditMapping.test.ts.
import type { InitialItem } from "../../components/Billing/ProductTable";
import type { InvoiceItemOut } from "../../services/billing/invoiceService";

type LoadedInvoice = { status?: string | null; items?: InvoiceItemOut[] | null };

export function mapInvoiceItemsForEdit(loaded: LoadedInvoice): InitialItem[] {
  const frozen = loaded.status === "posted" || loaded.status === "paid";
  return (loaded.items || []).filter((item) => frozen || !item.promotion_snapshot?.auto_inserted).map((item) => {
    const unitIds =
      Array.isArray(item.selected_unit_ids) && item.selected_unit_ids.length > 0
        ? item.selected_unit_ids
        : Array.isArray(item.unit_ids) && item.unit_ids.length > 0
          ? item.unit_ids
          : [];
    return {
      invoice_item_id: item.id,
      bundle_id: item.bundle_id,
      bundle_instance_id: item.bundle_instance_id,
      bundle_name: item.bundle_name,
      bundle_price: item.bundle_price,
      product_id: item.product_id,
      product_name: item.product_name,
      product_code: item.product_code,
      tracking_mode: item.tracking_mode ?? undefined,
      qty: Number(item.qty || 0),
      unit: item.unit || "Nos",
      sales_unit_id: item.entered_unit_id ?? undefined,
      package_content_qty: item.package_content_qty ?? undefined,
      rate: Number(item.rate || 0),
      discount_pct: Number(item.discount_pct || 0),
      ...(!frozen && item.promotion_snapshot ? { offer_discount: true } : {}),
      ...(!frozen && (item.promotion_snapshot?.is_reward
        || item.promotion_snapshot?.promotions?.some((entry) => entry.is_reward)) ? { offer_reward: true } : {}),
      tax_id: item.tax_id ?? null,
      tax_pct: Number(item.tax_pct || 0),
      batch_id: item.batch_id ?? null,
      batch_no: item.batch_no ?? null,
      unit_ids: unitIds.map(Number),
      // Tax-on-Margin: a POSTED line keeps its frozen snapshot on edit
      // (backend matches it by invoice_item_id); a draft line re-resolves
      // like every other draft field.
      ...(frozen
        ? {
            frozen_margin_snapshot: true,
            is_tax_on_margin: Boolean(item.is_tax_on_margin),
            cost_basis: item.cost_basis ?? null,
          }
        : {}),
    };
  });
}
