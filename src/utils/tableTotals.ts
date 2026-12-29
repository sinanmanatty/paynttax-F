import { roundNearest } from "./money";
/**
 * Footer totals for list tables.
 *
 * Extracted from NormalTable so the aggregation rules are unit-testable.
 * Rows flagged `isSummary` or matched by `excludeRow` (e.g. cancelled
 * documents, which carry no financial effect) never contribute to a total.
 */
/** The number in a table cell. A cell without one ("-" for "not known") counts as 0: one such row must not turn the
 *  whole total into NaN. */
export const parseTableAmount = (val: unknown): number => {
  const amount = Number(String(val).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(amount) ? amount : 0;
};

export function computeColumnTotals<T extends object>(
  rows: T[],
  keys: (keyof T | string)[],
  excludeRow?: (row: T) => boolean,
): Record<string, number> {
  const totals: Record<string, number> = {};
  keys.forEach((key) => {
    totals[key as string] = rows.reduce((sum, row: any) => {
      if (row.isSummary || excludeRow?.(row)) return sum;
      return sum + parseTableAmount(row[key as string]);
    }, 0);
  });
  return totals;
}

export interface DirectionTotals {
  totalReceived: number;
  totalIssued: number;
}

export function computeDirectionTotals<T extends object>(
  rows: T[],
  excludeRow?: (row: T) => boolean,
  amountKey: string = "amount",
  typeKey: string = "type",
): DirectionTotals {
  let totalReceived = 0;
  let totalIssued = 0;

  for (const row of rows) {
    if ((row as any).isSummary || excludeRow?.(row)) continue;
    const amount = parseTableAmount((row as any)[amountKey]);
    const rawType = String((row as any)[typeKey] || "").trim().toLowerCase();
    if (rawType === "received" || rawType === "receipt") {
      totalReceived += amount;
    } else if (rawType === "issued" || rawType === "payment") {
      totalIssued += amount;
    }
  }

  return {
    totalReceived: roundNearest(totalReceived),
    totalIssued: roundNearest(totalIssued),
  };
}
