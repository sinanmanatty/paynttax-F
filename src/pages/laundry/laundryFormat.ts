import { numberLocale } from "../../utils/currency";
import { moneyDigits } from "../../utils/money";

// Display helpers for the Laundry pages.
export const money = (value: unknown) =>
  Number(value || 0).toLocaleString(numberLocale(), moneyDigits());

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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-01..." -> "1 Dec". Reads the text as written, so the browser time zone cannot shift it.
export const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? ""}`;

export const dayTime = (iso: string | null | undefined) => (iso ? `${dayLabel(iso)}, ${iso.slice(11, 16)}` : "-");

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Both values are company-local times from the server.
export const lateBy = (due: string | null | undefined, now: string | null | undefined) => {
  if (!due || !now) return "";
  const minutes = Math.floor((Date.parse(now) - Date.parse(due)) / 60000);
  if (!(minutes > 0)) return "";
  if (minutes < 60) return `${minutes} min late`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h late`;
  const days = Math.floor(minutes / 1440);
  return `${days} day${days > 1 ? "s" : ""} late`;
};

// Laundry Masters list helpers.
export const groupLabel = (code: string | null | undefined) => {
  const value = String(code || "other");
  return value.charAt(0).toUpperCase() + value.slice(1);
};

// "48" -> "48 h (2 days)".
export const hoursLabel = (hours: unknown) => {
  const h = Number(hours);
  if (!h) return "-";
  return h % 24 === 0 ? `${h} h (${h / 24} day${h === 24 ? "" : "s"})` : `${h} h`;
};

// Case-insensitive search over a few text fields.
export const matches = (query: string, ...values: unknown[]) => {
  const q = query.trim().toLowerCase();
  return !q || values.some((v) => String(v ?? "").toLowerCase().includes(q));
};

// Words shop staff use for each order status.
export const STATUS_LABEL: Record<string, string> = {
  RECEIVED: "In process",
  READY: "Ready for pickup",
  PARTIALLY_DELIVERED: "Partly delivered",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

// Pre-existing condition notes on a piece, noted at intake or added later.
export const CONDITION_TYPES = ["stain", "tear", "hole", "missing button", "colour fade", "burn", "shrink", "other"];
export const CONDITION_PLACES = ["", "collar", "cuff", "front", "back", "sleeve", "pocket", "hem"];

// A weighed line already names its weight ("Wash & Fold · 4.5 kg"), so the quantity is not repeated.
export const lineLabel = (line: { description?: string; qty?: number | string }) =>
  /· [\d.]+ kg$/.test(line.description || "") ? String(line.description) : `${line.description} × ${Number(line.qty)}`;
