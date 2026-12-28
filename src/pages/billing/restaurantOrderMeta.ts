import type { CartLine, OrderMeta } from "../../store/posOrderStore";
import type { OrderMode } from "../../components/POS/rc/OrderModeModal";
import { kotErrorMessage } from "../../utils/kotErrorMessage";
import { kotLineKeys, nestCart } from "../../utils/cartAddons";

// BILL-02: a KOT send whose outcome is unknown keeps its key + payload so a retry
// is replayed (not duplicated) by the backend.
export const KOT_UNCERTAIN_MSG =
  "KOT send not confirmed. Check the KOT list, then press Send again - the retry is safe and will not create a duplicate KOT.";

export function kotSendFailureMessage(err: any): string {
  if (err?.kotWarning) return err.message;
  if (err?.kotUncertain) return KOT_UNCERTAIN_MSG;
  return kotErrorMessage(err);
}

// Regular KOT items: Packaging/Delivery fee lines and combo parents/components are not sent.
export function buildKotItems(lines: CartLine[]) {
  const own = lines.filter((l) => !l.isFeeLine && !l.isComboParent && !l.isComboComponent);
  // Each dish with its add-ons right after it, which is also the order on the kitchen ticket.
  return nestCart(own, (l) => l.line_key)
    .map(({ line: l }) => ({
      ...kotLineKeys(l, (x) => x.line_key, own),
      product_id: l.product_id,
      product_name: l.product_name,
      product_code: l.product_code,
      qty: l.qty,
      unit: l.unit,
      rate: l.rate,
      sales_unit_id: l.sales_unit_id,
      package_content_qty: l.package_content_qty || undefined,
      batch_allocations: l.batch_allocations,
      tax_pct: l.tax_pct,
      discount_pct: l.discount_pct,
      kitchen_id: l.kitchen_id,
      specification: l.specification || undefined,
    }));
}

/** A delivery whose cash the rider still has to bring. Only an explicit "Already paid" switches it off. */
/**
 * Customer account of an order after its mode dialog is confirmed. The phone match wins. Typing another name than
 * the linked customer's unlinks the account: the bill, its credit and its loyalty would go to the wrong customer.
 */
export function linkedCustomerId(
  current: { customerId?: number | null; customerName?: string | null },
  typedName: string | null | undefined,
  phoneMatchId?: number | null,
): number | null {
  if (phoneMatchId) return phoneMatchId;
  const norm = (name?: string | null) => (name || "").trim().toLowerCase();
  if (norm(typedName) && norm(typedName) !== norm(current.customerName)) return null;
  return current.customerId ?? null;
}

export function isCodOrder(orderMeta: Pick<OrderMeta, "orderType" | "isCod">): boolean {
  return orderMeta.orderType?.order_mode === "Delivery" && orderMeta.isCod !== false;
}

// Order-mode metadata (cover_count/token_number/delivery_address/aggregator info) travels with the
// KOT/Invoice payload as one JSON blob (order_meta_json), see models/billing/KotModel.py. Only the
// fields of the *current* order_mode are included, so a stale cover_count from an earlier Dine In
// never leaks into a Takeaway order after switching modes mid-order.
export function buildOrderMetaJson(orderMeta: OrderMeta): Record<string, unknown> | undefined {
  const mode = orderMeta.orderType?.order_mode;
  if (mode === "Dine In") {
    return orderMeta.coverCount != null ? { cover_count: orderMeta.coverCount } : undefined;
  }
  if (mode === "Takeaway") {
    return {
      token_number: orderMeta.tokenNumber || undefined,
      customer_phone: orderMeta.customerPhone || undefined,
    };
  }
  if (mode === "Delivery") {
    return {
      customer_phone: orderMeta.customerPhone || undefined,
      delivery_address: orderMeta.deliveryAddress || undefined,
      is_cod: isCodOrder(orderMeta),
      driver_id: orderMeta.driverId ?? undefined,
      driver_name: orderMeta.driverName || undefined,
    };
  }
  if (mode === "Online") {
    return {
      aggregator_platform: orderMeta.aggregatorPlatform || undefined,
      platform_order_id: orderMeta.platformOrderId || undefined,
      rider_pickup_pin: orderMeta.riderPickupPin || undefined,
    };
  }
  return undefined;
}

// The narration rides alongside whatever the mode produced, and survives even when the mode has
// nothing else to report.
export function buildOrderMetaJsonWithNarration(orderMeta: OrderMeta): Record<string, unknown> | undefined {
  const base = buildOrderMetaJson(orderMeta);
  if (!orderMeta.narration) return base;
  return { ...(base ?? {}), narration: orderMeta.narration };
}

// "[TABLE 4]" / "[TAKEAWAY #T-3]" / "[DELIVERY]" / "[ONLINE - SWIGGY]": the mode tag printed on the
// KOT ticket and the delivery slip.
export function buildKotModeTag(orderMeta: OrderMeta): string | null {
  const mode = orderMeta.orderType?.order_mode;
  if (mode === "Dine In") {
    return orderMeta.tableName ? `[TABLE ${orderMeta.tableName.toUpperCase()}]` : "[DINE IN]";
  }
  if (mode === "Takeaway") {
    return orderMeta.tokenNumber ? `[TAKEAWAY #${orderMeta.tokenNumber}]` : "[TAKEAWAY]";
  }
  if (mode === "Delivery") return "[DELIVERY]";
  if (mode === "Online") {
    return orderMeta.aggregatorPlatform
      ? `[ONLINE - ${orderMeta.aggregatorPlatform.toUpperCase()}]`
      : "[ONLINE]";
  }
  return null;
}

// Automatic kitchen packaging instruction: Takeaway/Delivery only.
export function buildPackagingNote(orderMeta: OrderMeta): string | null {
  const mode = orderMeta.orderType?.order_mode;
  if (mode === "Takeaway") return "PACK FOR TAKEAWAY";
  if (mode === "Delivery") return "PACK FOR DELIVERY — SEAL CONTAINERS";
  return null;
}

// OrderType.order_mode ("Dine In" ...) -> OrderModeModal's OrderMode key.
export function orderModeForMode(mode?: string | null): OrderMode | null {
  if (mode === "Dine In") return "DINE_IN";
  if (mode === "Takeaway") return "TAKEAWAY";
  if (mode === "Delivery") return "DELIVERY";
  if (mode === "Online") return "ONLINE";
  return null;
}
