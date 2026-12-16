import type { InvoiceTemplateProps } from "../components/print/templates/invoice/invoiceTemplateTypes";

type RestaurantFields = Pick<
  Partial<InvoiceTemplateProps>,
  "orderTypeLabel" | "platformName" | "platformOrderId" | "driverName" | "isCod"
>;

export type BillRow = { key: string; label: string; value: string };

/** True only for a restaurant bill; retail snapshots carry no order type. */
export function isRestaurantBill(data: Pick<Partial<InvoiceTemplateProps>, "orderTypeLabel">): boolean {
  return Boolean(data.orderTypeLabel);
}

/**
 * Extra order rows that follow Order Type / Table / Token on a restaurant bill:
 * Online platform and its order id, Delivery rider, cash on delivery. Empty for
 * a retail bill and for anything the order did not capture.
 */
export function restaurantExtraRows(data: RestaurantFields): BillRow[] {
  if (!data.orderTypeLabel) return [];
  const rows: BillRow[] = [];
  const platform = (data.platformName ?? "").trim();
  const platformOrderId = (data.platformOrderId ?? "").trim();
  const driver = (data.driverName ?? "").trim();
  if (data.orderTypeLabel === "Online") {
    if (platform) rows.push({ key: "platform", label: "Platform", value: platform });
    if (platformOrderId) rows.push({ key: "platform-order", label: "Platform Order ID", value: platformOrderId });
  }
  if (data.orderTypeLabel === "Delivery") {
    if (driver) rows.push({ key: "rider", label: "Rider", value: driver });
    if (data.isCod) rows.push({ key: "cod", label: "Payment", value: "Cash on delivery" });
  }
  return rows;
}

/** A credit (on account) settlement reads "Due" on a restaurant bill, not "CREDIT". */
export function billPaymentLabel(mode: string | undefined | null, restaurant: boolean): string {
  const text = String(mode ?? "");
  if (restaurant && text.trim().toUpperCase() === "CREDIT") return "Due";
  return text;
}

/** One row per payment instead of a single "Paid:" line when something is on credit. */
export function showPaymentBreakdown(
  payments: Array<{ mode: string }> | undefined,
  restaurant: boolean,
): boolean {
  if (!payments || payments.length === 0) return false;
  if (payments.length > 1) return true;
  return restaurant && payments.some((p) => String(p.mode).trim().toUpperCase() === "CREDIT");
}
