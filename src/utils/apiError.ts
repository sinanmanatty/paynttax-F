type ValidationDetail = { msg?: unknown; loc?: unknown[] };

export function apiErrorMessage(error: unknown, fallback: string): string {
  const responseData = (error as { response?: { data?: { detail?: unknown; message?: unknown } } })
    ?.response?.data;
  const detail = responseData?.detail ?? responseData?.message;

  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map((item: ValidationDetail | unknown) => {
      if (typeof item === "string") return item;
      if (!item || typeof item !== "object") return "";
      const validation = item as ValidationDetail;
      const message = typeof validation.msg === "string"
        ? validation.msg.replace(/^Value error, /, "")
        : "";
      const field = Array.isArray(validation.loc)
        ? validation.loc.filter((part) => part !== "body").join(".")
        : "";
      return field && message ? `${field}: ${message}` : message;
    }).filter(Boolean);
    if (messages.length) return messages.join("; ");
  }
  if (detail && typeof detail === "object") {
    const message = (detail as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  const localMessage = (error as { message?: unknown })?.message;
  return typeof localMessage === "string" && localMessage.trim() ? localMessage : fallback;
}
