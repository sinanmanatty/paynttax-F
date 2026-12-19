// Sign-up email code answers (2026-12-10). The server sends a machine-readable
// `code` with every code-step error, so the page can say exactly what happened
// and count down to the next allowed request. See
// backend/route_handler/signupRouteHandler.py.
import axios from "axios";

export type OtpErrorCode =
  | "resend_cooldown"
  | "rate_limited"
  | "delivery_failed"
  | "delivery_unavailable"
  | "otp_incorrect"
  | "otp_expired"
  | "otp_attempts_exhausted";

export type OtpError = {
  code: OtpErrorCode;
  message: string;
  retryAfter: number; // seconds, 0 when the server gave none
  attemptsLeft: number | null;
};

const KNOWN: ReadonlySet<string> = new Set<OtpErrorCode>([
  "resend_cooldown",
  "rate_limited",
  "delivery_failed",
  "delivery_unavailable",
  "otp_incorrect",
  "otp_expired",
  "otp_attempts_exhausted",
]);

/** The structured code-step error in an axios error, or null for anything else. */
export const readOtpError = (err: unknown): OtpError | null => {
  if (!axios.isAxiosError(err) || !err.response) return null;
  const detail = (err.response.data as { detail?: unknown })?.detail;
  if (!detail || typeof detail !== "object" || Array.isArray(detail)) return null;
  const d = detail as Record<string, unknown>;
  if (typeof d.code !== "string" || !KNOWN.has(d.code)) return null;
  const header = Number(err.response.headers?.["retry-after"]);
  const retry = Number(d.retry_after);
  const retryAfter = Number.isFinite(retry) && retry > 0 ? retry : Number.isFinite(header) && header > 0 ? header : 0;
  return {
    code: d.code as OtpErrorCode,
    message: typeof d.message === "string" ? d.message : "",
    retryAfter: Math.ceil(retryAfter),
    attemptsLeft: typeof d.attempts_left === "number" ? d.attempts_left : null,
  };
};

/** "0:45", "14:59": a wait shown next to a disabled send button. */
export const formatWait = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A code that no longer works: the user must request a new one. */
export const needsNewCode = (code: OtpErrorCode) => code === "otp_expired" || code === "otp_attempts_exhausted";
