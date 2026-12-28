import { describe, expect, it } from "vitest";
import { normalizeSalesRows } from "../../pages/reports/SalesReportPage";
import { branchColumnsFor } from "./branchReportColumns";
import branchReportColumns from "./branchReportColumns";
import { salesColumnsFor, salesMoneyKeys, salesReportColumns } from "./salesReportColumns";
import { salesReturnColumnsFor, salesReturnReportColumns } from "./salesReturnReportColumns";

const row = (additionalCharges: number, collectedFees = 0) => ({
  netValue: 140, additionalCharges, collectedFees, taxAmount: 12.7, netAmount: 152.7 + additionalCharges + collectedFees,
});
const keys = (columns: { key?: unknown }[]) => columns.map((column) => String(column.key));

describe("charges beside Net Value", () => {
  it("each has a column of its own, so every row adds up to Net Amount", () => {
    const rows = normalizeSalesRows([row(10, 7)]);
    for (const columns of [salesColumnsFor(rows), salesReturnColumnsFor(rows)]) {
      const shown = keys(columns).filter((key) => salesMoneyKeys.includes(key));
      expect(shown).toEqual(["netValue", "additionalCharges", "collectedFees", "taxAmount", "netAmount"]);
      const values = shown.map((key) => Number((rows[0] as Record<string, unknown>)[key]));
      expect(values.slice(0, -1).reduce((sum, value) => sum + value, 0)).toBeCloseTo(values[values.length - 1]);
    }
  });

  it("only the one that is used is shown, and the usual columns stay when no listed document has any", () => {
    expect(keys(salesColumnsFor([row(10)]))).not.toContain("collectedFees");
    expect(keys(salesColumnsFor([row(0, 7)]))).not.toContain("additionalCharges");
    expect(salesColumnsFor([row(0)])).toBe(salesReportColumns);
    expect(salesReturnColumnsFor([{}])).toBe(salesReturnReportColumns);
  });

  it("fees are formatted like the other amounts, in the rows and in the total", () => {
    const fees = salesColumnsFor([row(0, 7)]).find((column) => column.key === "collectedFees");
    expect([fees?.render?.(row(0, 7) as never), fees?.renderTotal?.(7, [])]).toEqual(["7.00", "7.00"]);
  });

  it("the branch report shows collected fees apart from its sales figures", () => {
    expect(branchColumnsFor([{ collectedFees: 0 }, {}])).toBe(branchReportColumns);
    expect(keys(branchColumnsFor([{ collectedFees: 3.5 }]))).toEqual([...keys(branchReportColumns), "collectedFees"]);
  });
});
