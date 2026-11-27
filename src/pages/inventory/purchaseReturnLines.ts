import type { PresetItem } from "../../components/Billing/ProductTable";
import type { ReturnableItem } from "../../services/inventory/purchaseReturnService";
import type { PurchaseReturnItemCreate } from "../../services/inventory/purchaseReturnService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

export function toPurchaseReturnPayloadItems(rows: PurchaseOrderItemCreate[]): PurchaseReturnItemCreate[] {
  return rows.map((row) => ({
    purchase_item_id: row.purchase_item_id,
    return_unit_id: Number((row as any).return_unit_id) || undefined,
    product_id: row.product_id,
    product_name: row.product_name,
    product_code: row.product_code,
    specification: (row as any).specification || undefined,
    purchased_qty: Number((row as any).purchased_qty) || 0,
    qty: row.qty,
    unit: row.unit,
    rate: row.rate,
    discount_pct: row.discount_pct,
    tax_id: row.tax_id ?? null,
    tax_pct: row.tax_pct,
    components: row.components ?? [],
    batch_id: (row as any).batch_id ? Number((row as any).batch_id) : undefined,
  }));
}

export function toPresetItems(items: ReturnableItem[]): PresetItem[] {
  return items
    .filter((item) => Number(item.returnable_qty) > 0 && !["serial", "imei"].includes(item.tracking_mode || "quantity"))
    .map((item) => ({
      purchase_item_id: item.purchase_item_id,
      return_unit_id: item.entered_unit_id,
      entered_unit_id: item.entered_unit_id,
      base_unit_id: item.base_unit_id,
      base_unit_name: item.base_unit_name,
      returnable_base_qty: item.returnable_base_qty,
      batch_id: item.batch_id,
      product_id: item.product_id,
      product_name: item.product_name,
      product_code: item.product_code,
      qty: Number(item.returnable_qty),
      initial_qty: Number(item.returnable_qty),
      purchased_qty: Number(item.purchased_qty) || 0,
      unit: item.unit,
      rate: item.rate,
      conversion_factor: item.conversion_factor,
      package_content_qty: item.package_content_qty,
      tax_id: item.tax_id,
      tax_pct: item.tax_pct,
      dis_pct: Number(item.discount_pct || 0),
      sub_label: `${item.product_code ? item.product_code + " · " : ""}Purchased ${item.purchased_qty} ${item.entered_unit_name || item.unit || ""} · ${item.returnable_base_qty != null ? `Remaining ${item.returnable_base_qty} ${item.base_unit_name || "base units"}` : `Returned ${item.already_returned_qty} · Max ${item.returnable_qty}`}${item.conversion_factor ? ` · 1 ${item.entered_unit_name || item.unit} = ${item.conversion_factor} base units` : ""}${item.base_unit_cost != null ? ` · Base cost ${item.base_unit_cost}` : ""}`,
    }));
}
