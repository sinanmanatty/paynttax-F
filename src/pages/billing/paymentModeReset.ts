// Payment mode / bank / split are screen-local picks (not stored on the KOT or
// POS order), so they must not leak from one order to the next. Pure rule so it
// can be tested without React.
export type OrderIdentity = { firstKotId: number | null; tableId: number | null };

export function orderIdentity(activeKotIds: number[] | undefined, tableId: number | null | undefined): OrderIdentity {
  return { firstKotId: activeKotIds && activeKotIds.length > 0 ? activeKotIds[0] : null, tableId: tableId ?? null };
}

export function shouldResetPaymentSelection(prev: OrderIdentity, next: OrderIdentity): boolean {
  if (prev.firstKotId === next.firstKotId && prev.tableId === next.tableId) return false;
  // Same open order just got its first KOT: keep the cashier's pick.
  if (prev.firstKotId === null && next.firstKotId !== null && prev.tableId === next.tableId) return false;
  return true;
}

/**
 * Bank a bill settles to: the cashier's pick, else the primary bank (then the default one, same order as the server's
 * get_default_bank). Derived, not stored: a stored preselection was wiped by the reset between two bills, and the next
 * Cash + Bank split was refused.
 */
export function settlementBankId(
  pickedBankId: number | null,
  banks: { id: number; is_primary: boolean; is_default: boolean }[],
): number | null {
  return pickedBankId ?? (banks.find((b) => b.is_primary) ?? banks.find((b) => b.is_default))?.id ?? null;
}
