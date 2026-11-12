// Pure mapping helpers of the Purchase Return screen (kept out of the page so they are testable on their own).
import type { PresetItem } from "../components/Billing/ProductTable";
import type { PurchaseReturnItemCreate, ReturnableItem } from "../services/inventory/purchaseReturnService";

/** Backend ReturnableItem -> ProductTable preset row. Keeps the source PurchaseItem id and its saved line discount. */
export function toPresetItems(items: ReturnableItem[]): PresetItem[] {
  return items
    .filter((i) => Number(i.returnable_qty) > 0 && !["serial", "imei"].includes(i.tracking_mode || "quantity"))
    .map((i) => ({
      purchase_item_id: i.purchase_item_id ?? null,
      dis_pct: Number(i.discount_pct || 0),
      product_id: i.product_id,
      product_name: i.product_name,
      product_code: i.product_code,
      qty: Number(i.returnable_qty),
      initial_qty: Number(i.returnable_qty),
      unit: i.unit,
      rate: i.rate,
      tax_pct: i.tax_pct,
      sub_label: `${i.product_code ? i.product_code + " · " : ""}Purchased ${i.purchased_qty} · Returned ${i.already_returned_qty} · Max ${i.returnable_qty}`,
    }));
}

/** One ProductTable row (as emitted by its getItems callback) -> the save payload line. */
export function toReturnItemPayload(r: any): PurchaseReturnItemCreate {
  return {
    product_id: r.product_id,
    product_name: r.product_name,
    product_code: r.product_code,
    specification: r.specification || undefined,
    purchased_qty: 0,
    qty: r.qty,
    unit: r.unit,
    rate: r.rate,
    discount_pct: r.discount_pct,
    tax_id: r.tax_id ?? null,
    tax_pct: r.tax_pct,
    components: r.components ?? [],
    batch_id: r.batch_id ? Number(r.batch_id) : undefined,
    purchase_item_id: r.purchase_item_id ? Number(r.purchase_item_id) : undefined,
  };
}

/** Over-return check for a source-linked return. Linked lines are checked per purchase_item_id, so two purchase
 *  lines of the same product keep separate returnable quantities; unlinked lines fall back to the product's total
 *  returnable across the purchase. Returns the first violation message, or null. Backend stays authoritative. */
export function findOverReturn(
  lines: Pick<ReturnableItem, "purchase_item_id" | "product_id" | "returnable_qty">[],
  items: { product_id: number; product_name?: string; qty: number; purchase_item_id?: number | null }[],
): string | null {
  const EPS = 1e-6;
  const fmt = (n: number) => String(Math.round(n * 1e6) / 1e6);
  // Linked rows: total every row of the same purchase_item_id first, so the check (and the reported quantity) is the
  // cumulative request for that purchase line, not whichever row happens to cross the limit first.
  const linkedQty = new Map<number, number>();
  const linkedName = new Map<number, string | undefined>();
  for (const item of items) {
    const id = Number(item.purchase_item_id) || 0;
    if (id > 0 && lines.some((l) => Number(l.purchase_item_id) === id)) {
      linkedQty.set(id, (linkedQty.get(id) ?? 0) + Number(item.qty || 0));
      if (!linkedName.has(id)) linkedName.set(id, item.product_name);
    }
  }
  for (const [id, total] of linkedQty) {
    const line = lines.find((l) => Number(l.purchase_item_id) === id)!;
    if (total > Number(line.returnable_qty) + EPS) {
      return `"${linkedName.get(id)}" return qty (${fmt(total)}) exceeds returnable qty (${fmt(Number(line.returnable_qty))})`;
    }
  }
  // Unlinked rows (standalone / legacy): unchanged, per row against the product's total returnable.
  for (const item of items) {
    if ((Number(item.purchase_item_id) || 0) > 0) continue;
    const max = lines
      .filter((l) => l.product_id === item.product_id)
      .reduce((sum, l) => sum + Number(l.returnable_qty || 0), 0);
    const known = lines.some((l) => l.product_id === item.product_id);
    if (known && Number(item.qty) > max + EPS) {
      return `"${item.product_name}" return qty (${fmt(Number(item.qty))}) exceeds returnable qty (${fmt(max)})`;
    }
  }
  return null;
}
