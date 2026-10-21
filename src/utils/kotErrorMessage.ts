// User-facing text for a failed "Send to KOT". Expected business validation
// (HTTP 400/409/422 -- e.g. "Kitchen assignment missing for Burger") is shown
// as the backend wrote it; anything else (5xx, network, unknown shapes) and
// anything that looks like an internal/database error falls back to the generic
// text so tracebacks or SQL never reach the cashier.

const INTERNAL_PATTERN =
  /traceback|sqlalchemy|psycopg|asyncpg|integrityerror|operationalerror|programmingerror|\bselect\b.+\bfrom\b|\binsert\s+into\b|\bupdate\b.+\bset\b|\bdelete\s+from\b|file "|\.py\b|\bline \d+\b|duplicate key|violates|constraint|stack|exception/i;

const MAX_LEN = 200;
const SAFE_STATUS = new Set([400, 409, 422]);

export function kotErrorMessage(err: unknown, fallback = "Failed to send to KOT"): string {
  const resp = (err as any)?.response;
  const status = Number(resp?.status);
  if (!SAFE_STATUS.has(status)) return fallback;

  let detail: unknown = resp?.data?.detail ?? resp?.data?.message;
  if (Array.isArray(detail)) {
    detail = detail
      .map((d: any) => (typeof d === "string" ? d : d?.msg))
      .filter(Boolean)
      .join("; ");
  }
  if (typeof detail !== "string") return fallback;
  const text = detail.replace(/\s+/g, " ").trim();
  if (!text || text.length > MAX_LEN || INTERNAL_PATTERN.test(text)) return fallback;
  return text;
}
