// Pure mapping helpers of the Purchase Return screen (kept out of the page so they are testable on their own).
import { previewSourceReturn, type SourceLine } from "./purchaseReturnSourcePreview";
import type { PresetItem } from "../components/Billing/ProductTable";
import type { PurchaseReturnItemCreate, ReturnableItem } from "../services/inventory/purchaseReturnService";
import { baseQtyToNumber, hasBaseSnapshot, requestBaseQty, scaleBaseQty, type SourceRequest } from "./purchaseReturnSourcePreview";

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
 *  returnable across the purchase. Returns the first violation message, or null. Backend stays authoritative.
 *  UOM: a line with a frozen unit snapshot is checked in its base unit, like the server (_assert_returnable_qty):
 *  25 KG and 0.25 Bag of a 100 KG Bag are the same 25 KG, rows in either unit add up, and the limit is
 *  returnable_base_qty (strict, as on the server). Lines without a snapshot are checked exactly as before. */
export function findOverReturn(
  lines: (Pick<ReturnableItem, "purchase_item_id" | "product_id" | "returnable_qty">
    & Partial<Pick<ReturnableItem, "entered_unit_id" | "base_unit_id" | "base_unit_name" | "conversion_factor"
      | "already_returned_base_qty" | "returnable_base_qty">>)[],
  items: {
    product_id: number; product_name?: string; qty: number; purchase_item_id?: number | null;
    return_unit_id?: number | null;
  }[],
): string | null {
  const EPS = 1e-6;
  const fmt = (n: number) => String(Math.round(n * 1e6) / 1e6);
  // Linked rows: total every row of the same purchase_item_id first, so the check (and the reported quantity) is the
  // cumulative request for that purchase line, not whichever row happens to cross the limit first.
  const linkedQty = new Map<number, number>();
  const linkedBase = new Map<number, bigint>();   // converted lines: requested base quantity (9 dp)
  const linkedName = new Map<number, string | undefined>();
  for (const item of items) {
    const id = Number(item.purchase_item_id) || 0;
    const line = id > 0 ? lines.find((l) => Number(l.purchase_item_id) === id) : undefined;
    if (line) {
      if (hasBaseSnapshot(line)) {
        const base = requestBaseQty(line, Number(item.qty || 0), item.return_unit_id);
        if (base === null) return `"${item.product_name}" return unit must be the purchased unit or its base unit`;
        linkedBase.set(id, (linkedBase.get(id) ?? 0n) + base);
      } else {
        linkedQty.set(id, (linkedQty.get(id) ?? 0) + Number(item.qty || 0));
      }
      if (!linkedName.has(id)) linkedName.set(id, item.product_name);
    }
  }
  for (const [id, total] of linkedQty) {
    const line = lines.find((l) => Number(l.purchase_item_id) === id)!;
    if (total > Number(line.returnable_qty) + EPS) {
      return `"${linkedName.get(id)}" return qty (${fmt(total)}) exceeds returnable qty (${fmt(Number(line.returnable_qty))})`;
    }
  }
  for (const [id, total] of linkedBase) {
    const line = lines.find((l) => Number(l.purchase_item_id) === id)!;
    const limit = scaleBaseQty(line.returnable_base_qty ?? 0);
    if (total > limit) {
      const unit = line.base_unit_name ? ` ${line.base_unit_name}` : " base units";
      return `"${linkedName.get(id)}" return qty (${baseQtyToNumber(total)}${unit}) exceeds returnable qty (${baseQtyToNumber(limit)}${unit})`;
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

/** Rows of the screen (ProductTable getItems) -> refund-preview requests: source-linked rows with a quantity, each in
 *  the unit it is entered in (the purchase unit, or the line's frozen base unit: 25 KG of a 100 KG Bag stays 25 KG,
 *  so the previewed header discount is that share of the line, not the whole Bag's). */
export function toSourceRequests(
  items: { product_id?: number | null; qty: number; purchase_item_id?: number | null; return_unit_id?: number | null }[],
): SourceRequest[] {
  return items
    .filter((r) => r.product_id && r.qty > 0 && r.purchase_item_id)
    .map((r) => ({
      purchase_item_id: Number(r.purchase_item_id), qty: Number(r.qty), return_unit_id: Number(r.return_unit_id) || null,
    }));
}

/** Value of the exact IMEI/serial units picked for return: they are not table rows, so the totals come from here. */
export function previewUnitReturn(
  lines: SourceLine[],
  units: { id: number; purchase_item_id: number }[],
  selectedIds: number[],
) {
  if (!selectedIds.length) return null;
  const requests = units
    .filter((unit) => selectedIds.includes(unit.id))
    .map((unit) => ({ purchase_item_id: unit.purchase_item_id, qty: 1 }));
  const { lines: values, headerDiscount } = previewSourceReturn(lines, requests);
  const sum = (key: "tax_amount" | "total") =>
    Math.round(Object.values(values).reduce((all, line) => all + line[key], 0) * 100) / 100;
  const total = sum("total");
  const tax = sum("tax_amount");
  return { total, tax, taxable: Math.round((total - tax) * 100) / 100, headerDiscount: headerDiscount ?? 0 };
}
