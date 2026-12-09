import { afterEach, describe, expect, it } from "vitest";
import { forceCurrencyForTests } from "../../utils/currency";
import { salesReportColumns } from "./salesReportColumns";
import { salesReturnReportColumns } from "./salesReturnReportColumns";
import { serviceReportColumns } from "./serviceReportColumns";

afterEach(() => forceCurrencyForTests("INR"));

const totalOf = (columns: any[], key: string, value: number) =>
  columns.find((c) => c.key === key).renderTotal(value, []);
const cellOf = (columns: any[], key: string, row: any) => columns.find((c) => c.key === key).render(row);

describe("report amount columns follow the currency decimals", () => {
  it.each([
    ["INR", 74.07, "74.07"],
    ["KWD", 74.07, "74.070"],
    ["JPY", 74, "74"],
  ])("%s total", (code, value, text) => {
    forceCurrencyForTests(code);
    expect(totalOf(salesReportColumns, "netAmount", value)).toBe(text);
    expect(totalOf(salesReturnReportColumns, "taxAmount", value)).toBe(text);
    expect(totalOf(serviceReportColumns, "taxableValue", value)).toBe(text);
  });
  it("KWD cell keeps three decimals", () => {
    forceCurrencyForTests("KWD");
    expect(cellOf(salesReportColumns, "netValue", { netValue: "37.035" })).toBe("37.035");
    expect(cellOf(salesReportColumns, "netValue", { netValue: "37.03" })).toBe("37.030");
  });
});
