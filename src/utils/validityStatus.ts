export type ValidityStatus = "Active" | "Scheduled" | "Expired" | "Inactive";

/** Display status from the saved flag plus the optional validity window.
 * start/end are naive company-local datetimes (e.g. "2026-09-18T00:00:00"). */
export function validityStatus(
  active: boolean,
  startAt?: string | null,
  endAt?: string | null,
  now: Date = new Date(),
): ValidityStatus {
  if (!active) return "Inactive";
  const start = startAt ? new Date(startAt) : null;
  const end = endAt ? new Date(endAt) : null;
  if (start && !Number.isNaN(start.getTime()) && now < start) return "Scheduled";
  if (end && !Number.isNaN(end.getTime()) && now > end) return "Expired";
  return "Active";
}

export const validityStatusClass: Record<ValidityStatus, string> = {
  Active: "bg-green-100 text-green-700",
  Scheduled: "bg-blue-100 text-blue-700",
  Expired: "bg-amber-100 text-amber-700",
  Inactive: "bg-red-100 text-red-700",
};
