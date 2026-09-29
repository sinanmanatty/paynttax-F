export function isValidOptionalEmail(input: unknown): boolean {
  const email = String(input ?? "").trim();
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
