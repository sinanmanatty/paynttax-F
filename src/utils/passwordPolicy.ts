// Same rule as backend/utils/passwordPolicy.py.
// Platform: Administrator and Super Admin passwords, and any company password
// a platform operator sets. Tenant: a company owner changing their own.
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
