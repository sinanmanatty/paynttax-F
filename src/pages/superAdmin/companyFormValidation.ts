type CompanyFormMode = "create" | "edit";

export function validateCompanyForm(form: any, mode: CompanyFormMode, today = new Date()): string | null {
  if (mode === "edit") {
    return form?.email && form?.phone && form?.selectedRoles?.length &&
      form?.allowedUsers && form?.allowedBranches && form?.expiryDate
      ? null : "Please fill all required (*) fields before submitting.";
  }
  const required: [string, unknown][] = [
    ["Company name", form?.companyName],
    ["Company Admin", form?.adminName],
    ["Username", form?.username],
    ["Email", form?.email],
    ["Phone", form?.phone],
  ];
  for (const [label, value] of required) {
    if (typeof value !== "string" || !value.trim()) return `${label} is required.`;
  }
  if (!Array.isArray(form.selectedRoles) || form.selectedRoles.length === 0) {
    return "Select at least one role.";
  }
  for (const [label, value] of [["Allowed users", form.allowedUsers], ["Allowed branches", form.allowedBranches]] as const) {
    const count = Number(value);
    if (value === "" || !Number.isSafeInteger(count) || count <= 0) {
      return `${label} must be a positive whole number.`;
    }
  }
  const expiry = String(form.expiryDate ?? "");
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(expiry) ? new Date(`${expiry}T00:00:00`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) ||
      `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}` !== expiry) {
    return "Enter a valid expiry date.";
  }
  const currentDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (expiry < currentDate) return "Expiry date cannot be in the past.";

  const password = String(form.password ?? "");
  if (Array.from(password).length < 12 || !password.trim()) {
    return "Password must contain at least 12 characters.";
  }
  if (new TextEncoder().encode(password).length > 72) {
    return "Password exceeds bcrypt's 72-byte limit.";
  }
  return null;
}

export function companyApiError(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail.map((item) => {
      if (typeof item?.msg !== "string") return null;
      const field = Array.isArray(item.loc) ? item.loc.at(-1) : null;
      return typeof field === "string" ? `${field.replaceAll("_", " ")}: ${item.msg}` : item.msg;
    }).filter(Boolean);
    if (messages.length) return messages.join("; ");
  }
  return "Something went wrong";
}
