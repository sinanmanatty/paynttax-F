// Which label the party slot (customerName) carries for a print type.
// Purchase-side documents put the SUPPLIER in that slot; the shared
// invoice-shaped print pipeline has no separate supplier field.
const SUPPLIER_PRINT_TYPES = new Set([
  "purchase",
  "purchase_order",
  "purchase_return",
]);

export function partyLabelForPrintType(
  printType: string | null | undefined,
): "Supplier" | undefined {
  return printType && SUPPLIER_PRINT_TYPES.has(printType)
    ? "Supplier"
    : undefined;
}

/** Adds partyLabel when the caller did not set one (an explicit value,
 *  including "Customer", always wins). Returns the same reference when
 *  nothing changes. */
export function withDefaultPartyLabel<T>(
  printType: string | null | undefined,
  printData: T,
): T {
  const label = partyLabelForPrintType(printType);
  if (
    !label ||
    typeof printData !== "object" ||
    printData === null ||
    (printData as { partyLabel?: unknown }).partyLabel
  ) {
    return printData;
  }
  return { ...(printData as object), partyLabel: label } as T;
}
