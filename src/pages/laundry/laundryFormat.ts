// Display helpers for the Laundry pages.
export const money = (value: unknown) =>
  Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const shortDateTime = (value: string | null | undefined) =>
  value ? String(value).replace("T", " ").slice(0, 16) : "-";

// Shared billing input/select classes are full width; drop that where a fixed width (w-24 ...) is given.
export const narrow = (cls: string) => cls.replace("w-full", "");

// Token text for an order: "Token 012", "Token 012-014" (category tokens), or nothing (no-token order).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const tokenSuffix = (order: any): string => (order?.token_display ? ` · Token ${order.token_display}` : "");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const printsTokens = (order: any): boolean => !!order && order.token_mode !== "none";
// Orders made before token modes print one tag per garment; newer orders print token slips.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const slipWord = (order: any): string => (order?.token_mode === "piece" ? "Tags" : "Tokens");

// Payment state of an order (backend order_summary.payment_status): PAID / PARTIAL / UNPAID / CANCELLED.
const PAYMENT_LABELS: Record<string, string> = { PAID: "Paid", PARTIAL: "Part paid", UNPAID: "Not paid", CANCELLED: "Cancelled" };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const paymentLabel = (order: any): string => PAYMENT_LABELS[order?.payment_status] ?? "-";
