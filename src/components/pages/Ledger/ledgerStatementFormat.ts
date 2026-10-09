// Presentation helpers for the GL ledger statement (LF-04 Phase 2).
// The backend owns every figure and every DR/CR side; nothing here sums or re-derives a balance.
import { formatMoney } from "../../../utils/currency";
import type { BalanceSide } from "../../../services/billing/ledgerService";

export const LEGACY_OPENING_WARNING =
  "Opening balance requires verification. This statement may contain overlapping historical opening entries.";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-01-05" -> "05 Jan 2026". Parsed from the string, so no timezone shift. */
export function formatIsoDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  if (!m) return iso ?? "";
  return `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

export function formatPeriod(from: string | null | undefined, to: string | null | undefined): string {
  if (from && to) return `${formatIsoDate(from)} – ${formatIsoDate(to)}`;
  if (from) return `From ${formatIsoDate(from)}`;
  if (to) return `Up to ${formatIsoDate(to)}`;
  return "All dates";
}

/** "1,234.50 DR". The side is the backend's; a nil balance (side null) is a neutral "0.00". */
export function formatAmountWithSide(amount: number | null | undefined, side: BalanceSide | undefined): string {
  const value = Number(amount) || 0;
  const text = formatMoney(Math.abs(value));
  return value !== 0 && side ? `${text} ${side}` : text;
}

/** User-facing text for a failed statement request. Never a balance. */
export function statementErrorMessage(error: unknown): string {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 400) return "Invalid date range. Please check the From and To dates.";
  if (status === 403) return "Access denied. You do not have permission to view this statement.";
  if (status === 404) return "Party not found.";
  return "Failed to load the statement.";
}
