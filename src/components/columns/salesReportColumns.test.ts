import { describe, expect, it } from "vitest";
import { normalizeSalesRows } from "../../pages/reports/SalesReportPage";
import { salesColumnsFor, salesReportColumns } from "./salesReportColumns";

const row = (charges: string) => ({
  netValue: 140,
  taxAmount: 12.7,
  netAmount: 162.7,
  info: [{ label: "Additional Charges", value: charges }],
});

describe("sales report additional charges column", () => {
  it("shows the charge next to Net Value so the row adds up to Net Amount", () => {
    const rows = normalizeSalesRows([row("10.00 INR")]);
    const keys = salesColumnsFor(rows).map((column) => column.key);

    expect(keys.indexOf("additionalCharges")).toBe(keys.indexOf("netValue") + 1);
    expect(rows[0].netValue + rows[0].additionalCharges + rows[0].taxAmount).toBeCloseTo(rows[0].netAmount);
  });

  it("keeps the usual columns when no listed sale has a charge", () => {
    expect(salesColumnsFor(normalizeSalesRows([row("0.00 INR")]))).toBe(salesReportColumns);
  });
});
