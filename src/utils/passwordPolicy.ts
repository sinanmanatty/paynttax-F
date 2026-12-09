import { COMMON_PLATFORM_PASSWORDS } from "./commonPasswords";

// Same rules as backend/utils/passwordPolicy.py.
// passwordPolicyError with PLATFORM_MIN_PASSWORD_LENGTH: any company password a
// platform operator sets. With TENANT_MIN_PASSWORD_LENGTH: a company owner
// changing their own. Administrator and Super Admin passwords follow the
// stronger platformPasswordError below (SA-08).
export const PLATFORM_MIN_PASSWORD_LENGTH = 12;
export const TENANT_MIN_PASSWORD_LENGTH = 8;
// bcrypt reads only the first 72 bytes; longer passwords are refused.
export const MAX_PASSWORD_BYTES = 72;

/** The reason the password is refused, or null when it is acceptable. */
export function passwordPolicyError(password: string | undefined | null, minLength: number): string | null {
  if (!password || !password.trim()) return "Password is required";
  // Count characters as Python's len() does (code points, not UTF-16 units).
  if (Array.from(password).length < minLength) return `Password must be at least ${minLength} characters`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return `Password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  return null;
}

// ── Platform accounts: Administrator and Super Admin (SA-08) ────────────────
// The same checks, in the same order and with the same messages, as the
// backend's platform_password_error (utils/passwordPolicy.py). The backend
// decides; this check only keeps a refused password from being sent.
// Platform passwords are hashed with bcrypt_sha256, so the 72-byte limit above
// does not apply to them.
export const PLATFORM_MAX_PASSWORD_LENGTH = 128;

const UPPERCASE = /\p{Lu}/u;
const LOWERCASE = /\p{Ll}/u;
const NUMBER = /\p{Nd}/u;
const SPECIAL = /[^\p{L}\p{N}\s]/u;
const COMMON_MESSAGE = "Password is too common; choose a less predictable one";

const characters = (value: string) => Array.from(value); // code points, as Python's len()

const joinRequirements = (items: string[]) =>
  items.length === 1 ? items[0] : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** The reason a new Administrator or Super Admin password is refused, or null. Nothing is trimmed. */
export function platformPasswordError(password: unknown): string | null {
  if (typeof password !== "string" || !password.trim()) return "Password is required";
  if (password !== password.trim()) return "Password cannot start or end with a space";
  const chars = characters(password);
  if (chars.length < PLATFORM_MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${PLATFORM_MIN_PASSWORD_LENGTH} characters`;
  }
  if (chars.length > PLATFORM_MAX_PASSWORD_LENGTH) {
    return `Password must be at most ${PLATFORM_MAX_PASSWORD_LENGTH} characters`;
  }
  if (new Set(chars).size === 1) return "Password cannot be one character repeated";
  const missing: string[] = [];
  if (!UPPERCASE.test(password)) missing.push("an uppercase letter");
  if (!LOWERCASE.test(password)) missing.push("a lowercase letter");
  if (!NUMBER.test(password)) missing.push("a number");
  if (!SPECIAL.test(password)) missing.push("a special character");
  if (missing.length) return `Password must include ${joinRequirements(missing)}`;
  if (COMMON_PLATFORM_PASSWORDS.has(password.toLowerCase())) return COMMON_MESSAGE;
  return null;
}

export type PasswordRequirement = { id: string; label: string; met: boolean };

/** The requirements shown next to a platform password field, each met or not yet. */
export function platformPasswordRequirements(password: string | undefined | null): PasswordRequirement[] {
  const value = password ?? "";
  const length = characters(value).length;
  const notCommon =
    value !== "" && new Set(characters(value)).size > 1 && !COMMON_PLATFORM_PASSWORDS.has(value.toLowerCase());
  return [
    {
      id: "length",
      label: `${PLATFORM_MIN_PASSWORD_LENGTH} to ${PLATFORM_MAX_PASSWORD_LENGTH} characters`,
      met: length >= PLATFORM_MIN_PASSWORD_LENGTH && length <= PLATFORM_MAX_PASSWORD_LENGTH,
    },
    { id: "uppercase", label: "An uppercase letter", met: UPPERCASE.test(value) },
    { id: "lowercase", label: "A lowercase letter", met: LOWERCASE.test(value) },
    { id: "number", label: "A number", met: NUMBER.test(value) },
    { id: "special", label: "A special character, such as ! @ # -", met: SPECIAL.test(value) },
    { id: "edges", label: "No space at the start or end", met: value !== "" && value === value.trim() },
    { id: "common", label: "Not a common password or one character repeated", met: notCommon },
  ];
}
