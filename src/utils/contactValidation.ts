// Email and phone checks for Super Admin (seller) accounts. Same rules and
// messages as the backend (backend/utils/contactValidation.py); the server
// stays the authority (it also rejects reserved domains such as .test).

export const EMAIL_REQUIRED = "Email is required";
export const EMAIL_INVALID = "Enter a valid email address, e.g. name@company.com";
export const PHONE_INVALID = "Enter a valid phone number with country code, e.g. +91 98765 43210";

// Same pattern as the company signup phone: optional "+", then 7-20 digits, spaces or hyphens.
const PHONE_PATTERN = /^\+?[0-9][0-9 -]{6,19}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Message for a blank or malformed email; "" when it is valid. */
export function emailError(value: unknown): string {
  const email = String(value ?? "").trim();
  if (!email) return EMAIL_REQUIRED;
  return EMAIL_PATTERN.test(email) ? "" : EMAIL_INVALID;
}

/** Message for a malformed phone; "" when valid or blank (phone is optional). */
export function phoneError(value: unknown): string {
  const phone = String(value ?? "").trim();
  if (!phone) return "";
  return PHONE_PATTERN.test(phone) ? "" : PHONE_INVALID;
}

// The Super Admin form: an email or phone that differs from the loaded record
// is checked; an unchanged stored value is left to the server, so an older
// account can still save its other fields.
export function superAdminContactErrors(
  form: { email?: string; phone?: string },
  initial?: { email?: string | null; phone?: string | null } | null,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const same = (a: unknown, b: unknown) =>
    String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
  const email = String(form.email ?? "");
  if (!(initial && email.trim() && same(email, initial.email))) {
    const message = emailError(email);
    if (message) errors.email = message;
  }
  if (!(initial && same(form.phone, initial.phone))) {
    const message = phoneError(form.phone);
    if (message) errors.phone = message;
  }
  return errors;
}
