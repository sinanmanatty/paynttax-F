// Who may change selling prices (mirrors backend services/inventory/pricePermission.py):
// the company admin always; a staff user only with the "Change Prices" (PRICE_CHANGE) permission.
export function canChangePrices(role: string | null | undefined, permissions: string[] | null | undefined): boolean {
  return String(role || "").toLowerCase() === "admin" || (permissions ?? []).includes("PRICE_CHANGE");
}

export const PRICE_LOCKED_TITLE = "Needs the Change Prices permission";
