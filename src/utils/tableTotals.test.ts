import { describe, expect, it } from "vitest";
import { computeColumnTotals, computeDirectionTotals, parseTableAmount } from "./tableTotals";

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

  it("counts a dash as 0, so one row without an amount does not spoil the total", () => {
    expect(parseTableAmount("-")).toBe(0);
    expect(computeColumnTotals([{ cost: "-" }, { cost: "42.50" }], ["cost"])).toEqual({ cost: 42.5 });
    expect(computeColumnTotals([{ cost: "-" }], ["cost"])).toEqual({ cost: 0 });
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

  it("correctly handles Cheque Report exclusion logic", () => {
    const chequePredicate = (r: any) =>
      r.status === "Cancelled" || r.status === "reversed" || r.isCancelled === true;

    const cheques = [
      { id: 1, type: "Received", status: "Cleared", amount: 1500.0, isCancelled: false },
      { id: 2, type: "Received", status: "PDC", amount: 2500.0, isCancelled: false },
      { id: 3, type: "Issued", status: "Pending", amount: 1200.0, isCancelled: false },
      { id: 4, type: "Issued", status: "Matured", amount: 800.0, isCancelled: false },
      { id: 5, type: "Received", status: "Cancelled", amount: 5000.0, isCancelled: true },
      { id: 6, type: "Issued", status: "reversed", amount: 3000.0, isCancelled: true },
    ];

    const totalsWithExclusion = computeColumnTotals(cheques, ["amount"], chequePredicate);
    // Active cheques = 1500 + 2500 + 1200 + 800 = 6000
    expect(totalsWithExclusion.amount).toBe(6000);

    // Without exclusion (default unchanged for other reports)
    const totalsWithoutExclusion = computeColumnTotals(cheques, ["amount"]);
    expect(totalsWithoutExclusion.amount).toBe(14000);
  });
});

describe("computeDirectionTotals", () => {
  const chequePredicate = (r: any) =>
    r.status === "Cancelled" || r.status === "reversed" || r.isCancelled === true;

  it("separates Total Received and Total Issued amounts and excludes cancelled cheques", () => {
    const cheques = [
      { id: 1, type: "Received", status: "Cleared", amount: 1500.0, isCancelled: false },
      { id: 2, type: "Received", status: "PDC", amount: 2500.5, isCancelled: false },
      { id: 3, type: "Issued", status: "Pending", amount: 1200.0, isCancelled: false },
      { id: 4, type: "Issued", status: "Matured", amount: 800.25, isCancelled: false },
      { id: 5, type: "Received", status: "Cancelled", amount: 5000.0, isCancelled: true },
      { id: 6, type: "Issued", status: "reversed", amount: 3000.0, isCancelled: true },
    ];

    const result = computeDirectionTotals(cheques, chequePredicate);
    // Received: 1500 + 2500.50 = 4000.50 (cancelled 5000 excluded)
    expect(result.totalReceived).toBe(4000.5);
    // Issued: 1200 + 800.25 = 2000.25 (reversed 3000 excluded)
    expect(result.totalIssued).toBe(2000.25);
  });

  it("handles string formatted money, mixed casing and alternative type labels", () => {
    const rows = [
      { type: "received", amount: "1,200.00 INR" },
      { type: "RECEIPT", amount: "300.50" },
      { type: "issued", amount: "500.00" },
      { type: "Payment", amount: "250.75" },
      { type: "Unknown", amount: "999.00" }, // unmapped direction ignored
      { type: "Received", amount: "100.00", isSummary: true }, // summary ignored
    ];

    const result = computeDirectionTotals(rows);
    expect(result.totalReceived).toBe(1500.5);
    expect(result.totalIssued).toBe(750.75);
  });

  it("returns zero for empty row lists", () => {
    const result = computeDirectionTotals([]);
    expect(result.totalReceived).toBe(0);
    expect(result.totalIssued).toBe(0);
  });
});
