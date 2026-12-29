type ValidationDetail = { msg?: unknown; loc?: unknown[] };

// A server rule answers "SOME_RULE_CODE: readable message". The code is for programs and support,
// not for the person at the counter: it must have an underscore, so "GST: ..." stays as written.
const SERVER_CODE_PREFIX = /^([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+):\s+/;

/**
 * Move a leading rule code out of a string `detail` into `error_code`, so every screen shows
 * the readable message only (Sales, Purchase and Stock pages read `detail` straight).
 * Changes nothing else; returns the same error for chaining.
 */
export function stripServerErrorCode<T>(error: T): T {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== "object") return error;
  const body = data as { detail?: unknown; error_code?: unknown };
  if (typeof body.detail !== "string") return error;
  const match = body.detail.match(SERVER_CODE_PREFIX);
  if (!match) return error;
  if (body.error_code === undefined) body.error_code = match[1];
  body.detail = body.detail.slice(match[0].length);
  return error;
}

const text = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

// One FastAPI 422 item: { loc: ["body", "email"], msg: "Value error, ..." }.
function validationItemMessage(item: ValidationDetail | unknown): string {
  if (typeof item === "string") return item.trim();
  if (!item || typeof item !== "object") return "";
  const validation = item as ValidationDetail & { message?: unknown };
  const message = (text(validation.msg) || text(validation.message)).replace(/^Value error, /, "");
  const field = Array.isArray(validation.loc)
    ? validation.loc.filter((part) => part !== "body").join(".")
    : "";
  return field && message ? `${field}: ${message}` : message;
}

// An object `detail`: { message } / { msg } / { detail } / { error }, or a
// field map such as { email: "Already used", phone: ["Too long"] }.
function objectDetailMessage(detail: object): string {
  const record = detail as Record<string, unknown>;
  for (const key of ["message", "msg", "detail", "error"]) {
    const value = record[key];
    if (text(value)) return text(value);
    if (Array.isArray(value)) {
      const joined = value.map(validationItemMessage).filter(Boolean).join("; ");
      if (joined) return joined;
    }
  }
  return Object.entries(record)
    .map(([field, value]) => {
      const message = Array.isArray(value)
        ? value.map(validationItemMessage).filter(Boolean).join(", ")
        : text(value);
      return message ? `${field}: ${message}` : "";
    })
    .filter(Boolean)
    .join("; ");
}

/**
 * A readable, always-string message for an API error, safe to render in React.
 * Handles a FastAPI `detail` that is a string, a 422 validation list or an
 * object, a plain-text body, and a request that never reached the server.
 * Shows `fallback` rather than axios's own "Request failed with status code N".
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const response = (error as { response?: { data?: unknown } })?.response;
  const responseData = response?.data;
  const body =
    responseData && typeof responseData === "object"
      ? (responseData as { detail?: unknown; message?: unknown })
      : undefined;
  const detail = body?.detail ?? body?.message;

  if (text(detail)) return text(detail);
  if (Array.isArray(detail)) {
    const messages = detail.map(validationItemMessage).filter(Boolean);
    if (messages.length) return messages.join("; ");
  }
  if (detail && typeof detail === "object") {
    const message = objectDetailMessage(detail);
    if (message) return message;
  }
  // A plain-text error body (not an HTML error page).
  if (text(responseData) && !text(responseData).startsWith("<") && text(responseData).length <= 300) {
    return text(responseData);
  }
  if (response) return fallback;

  const code = (error as { code?: unknown })?.code;
  if ((error as { isAxiosError?: boolean })?.isAxiosError && (code === "ERR_NETWORK" || code === "ECONNABORTED")) {
    return code === "ECONNABORTED"
      ? "The server took too long to answer. Please try again."
      : "Cannot reach the server. Check your connection and try again.";
  }
  const localMessage = (error as { message?: unknown })?.message;
  return text(localMessage) || fallback;
}

/**
 * Field-level messages from a FastAPI error whose `detail` is a list of
 * { loc: ["body", field], msg } items (a 422, or a 409 duplicate), keyed by
 * field name: { email: "Enter a valid email address" }. Empty when the
 * error carries no field-level detail.
 */
export function apiFieldErrors(error: unknown): Record<string, string> {
  const data = (error as { response?: { data?: { detail?: unknown } } })?.response?.data;
  const detail = data && typeof data === "object" ? data.detail : undefined;
  const fields: Record<string, string> = {};
  if (!Array.isArray(detail)) return fields;
  for (const item of detail) {
    if (!item || typeof item !== "object") continue;
    const { loc, msg } = item as ValidationDetail;
    // Only request-body fields ({ loc: ["body", "email"] }); a query or path
    // problem is not something the user can fix in a form field.
    const field = Array.isArray(loc) && loc[0] === "body" && loc.length >= 2 ? loc[loc.length - 1] : undefined;
    const message = text(msg).replace(/^Value error, /, "");
    if (typeof field === "string" && message && !fields[field]) {
      fields[field] = message;
    }
  }
  return fields;
}
