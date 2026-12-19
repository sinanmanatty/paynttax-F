import { moneyTolerance } from "./money";
// Final-amount label for a print type. Only document families whose meaning
// is certain from the print type get a label; everything else keeps the
// neutral default ("Total" / legacy "NET AMOUNT"). Credit/Debit notes and
// receipt/payment vouchers set their own totalLabel in their snapshot
// builders (they print through the sales_return / purchase_return / voucher
// pipelines, so the print type alone cannot tell them apart). Never inferred
// from a document number. Sales Invoice and Retail/Restaurant POS share the
// "invoice" print type, so that type is deliberately left untouched.
const RETURN_TOTAL_LABEL = "Total Return Amount";

const TOTAL_LABEL_BY_PRINT_TYPE: Record<string, string> = {
  sales_return: RETURN_TOTAL_LABEL,
  purchase_return: RETURN_TOTAL_LABEL,
};

// Print types whose final row is "Grand Total" with a breakdown, "Total" without.
const GRAND_TOTAL_PRINT_TYPES = new Set(["purchase"]);

export function totalLabelForPrintType(
  printType: string | null | undefined,
): string | undefined {
  return printType ? TOTAL_LABEL_BY_PRINT_TYPE[printType] : undefined;
}

export function usesGrandTotalLabel(printType: string | null | undefined): boolean {
  return !!printType && GRAND_TOTAL_PRINT_TYPES.has(printType);
}

/** Adds totalLabel / grandTotalLabel when the snapshot did not set them (an
 *  explicit value always wins). Returns the same reference when nothing
 *  changes. */
export function withDefaultTotalLabel<T>(
  printType: string | null | undefined,
  printData: T,
): T {
  if (typeof printData !== "object" || printData === null) return printData;
  const data = printData as { totalLabel?: unknown; grandTotalLabel?: unknown };
  const patch: { totalLabel?: string; grandTotalLabel?: boolean } = {};
  const label = totalLabelForPrintType(printType);
  if (label && !data.totalLabel) patch.totalLabel = label;
  if (usesGrandTotalLabel(printType) && data.grandTotalLabel === undefined) {
    patch.grandTotalLabel = true;
  }
  return Object.keys(patch).length
    ? ({ ...(printData as object), ...patch } as T)
    : printData;
}

type SummaryAmounts = {
  subtotal?: number;
  taxAmount?: number;
  discount?: number;
  adjustment?: number;
  total?: number;
};

/** True when the persisted values contain any component beyond the total:
 *  tax, discount, adjustment, or an otherwise unexplained subtotal/total gap.
 *  Pure reading of saved values -- nothing is recalculated. */
export function hasFinancialBreakdown(d: SummaryAmounts): boolean {
  return (
    Number(d.taxAmount) > 0 ||
    Number(d.discount) > 0 ||
    (d.adjustment !== undefined && Number(d.adjustment) !== 0) ||
    Math.abs(Number(d.subtotal ?? 0) - Number(d.total ?? 0)) >= moneyTolerance()
  );
}

/** Final-row label for the A4 templates. */
export function finalTotalLabel(
  d: SummaryAmounts & { totalLabel?: string; grandTotalLabel?: boolean },
): string {
  if (d.totalLabel) return d.totalLabel;
  return d.grandTotalLabel && hasFinancialBreakdown(d) ? "Grand Total" : "Total";
}
