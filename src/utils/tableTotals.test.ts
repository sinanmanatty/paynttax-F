import { describe, expect, it } from "vitest";
import { computeColumnTotals, parseTableAmount } from "./tableTotals";

type Row = {
  status: string;
  total: string;
  vat: string;
  discount: string;
  adjustment: string;
  grand: string;
  isSummary?: boolean;
};

const row = (status: string, total: number, vat: number, discount: number, adjustment: number): Row => ({
  status,
  total: `INR ${total.toFixed(2)}`,
  vat: `INR ${vat.toFixed(2)}`,
  discount: `INR ${discount.toFixed(2)}`,
  adjustment: `INR ${adjustment.toFixed(2)}`,
  // grand = total + vat - discount + adjustment (calc_tax_totals contract)
  grand: `INR ${(total + vat - discount + adjustment).toFixed(2)}`,
});

const KEYS = ["total", "vat", "discount", "adjustment", "grand"] as const;
const cancelled = (r: Row) => r.status === "CANCELLED";

describe("computeColumnTotals", () => {
  it("parses formatted money, including thousands separators and negatives", () => {
    expect(parseTableAmount("INR 3,000.50")).toBe(3000.5);
    expect(parseTableAmount("INR -100.00")).toBe(-100);
    expect(parseTableAmount(undefined)).toBe(0);
  });

  it("excludes cancelled rows from every footer total", () => {
    const rows = [row("POSTED", 1000, 0, 0, 0), row("CANCELLED", 2000, 0, 0, 0)];
    const t = computeColumnTotals(rows, [...KEYS], cancelled);
    expect(t.total).toBe(1000);
    expect(t.grand).toBe(1000);
  });

  it("keeps cancelled rows in the totals when no exclusion is supplied (default unchanged)", () => {
    const rows = [row("POSTED", 1000, 0, 0, 0), row("CANCELLED", 2000, 0, 0, 0)];
    expect(computeColumnTotals(rows, ["total"]).total).toBe(3000);
  });

  it("reconciles: total + vat - discount + adjustment == grand (the PINV-0004 100 case)", () => {
    const rows = [
      row("POSTED", 200740, 8640, 0, 0),
      row("COMPLETED", 440, 4, 0, 0),
      row("COMPLETED", 400, 0, 0, 100), // adjustment-only difference
      row("CANCELLED", 2000, 0, 0, 0),
    ];
    const t = computeColumnTotals(rows, [...KEYS], cancelled);
    expect(t.adjustment).toBe(100);
    expect(t.total + t.vat - t.discount + t.adjustment).toBeCloseTo(t.grand, 2);
    expect(t.total).toBe(201580);
    expect(t.grand).toBe(210324);
  });

  it("still skips summary rows", () => {
    const rows: Row[] = [{ ...row("POSTED", 500, 0, 0, 0), isSummary: true }, row("POSTED", 100, 0, 0, 0)];
    expect(computeColumnTotals(rows, ["total"]).total).toBe(100);
  });
});
