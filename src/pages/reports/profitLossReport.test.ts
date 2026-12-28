import { describe, expect, it } from "vitest";

import {
  buildCsvRows,
  buildPrintRows,
  computePnLFigures,
  computeTradingTotals,
  hasStockAdjustment,
  type PnLData,
} from "./profitLossReport";

// Known example from the October 2026 audit.
const base = (over: Partial<PnLData> = {}): PnLData => ({
  period: { from: "2026-01-01", to: "2026-10-20" },
  revenue: { grossSales: 62827.5, salesReturns: 56214.5, netRevenue: 6613 },
  tradingAccount: {
    openingStock: 0,
    purchases: 200740,
    purchaseReturns: 29795,
    netPurchase: 170945,
    closingStock: 119885.71,
    total: 170945,
  },
  costOfGoodsSold: 51059.29,
  grossProfit: -44446.29,
  grossMarginPct: 0,
  operatingExpenses: 14000,
  otherIncome: 2085.71,
  netProfit: -56360.58,
  ...over,
});

const amountOf = (rows: Record<string, string>[], name: string) =>
  rows.find((r) => r.particulars === name)?.amount;
const csvCell = (rows: string[][], label: string) => rows.find((r) => r[0] === label)?.[1];

describe("P&L Other Income", () => {
  it("both columns reconcile to 58446.29 for the audit example", () => {
    const f = computePnLFigures(base());
    expect(f.leftTotal).toBe(58446.29); // 44446.29 + 14000
    expect(f.rightTotal).toBe(58446.29); // 2085.71 + 56360.58
    expect(f.finalTotal).toBe(58446.29);
    expect(f.netProfit).toBe(-56360.58); // backend value preserved
  });

  it("keeps the backend netProfit; derives it (incl. other income) only when missing", () => {
    expect(computePnLFigures(base({ netProfit: -1 })).netProfit).toBe(-1);
    expect(computePnLFigures(base({ netProfit: null })).netProfit).toBeCloseTo(-56360.58, 2);
  });

  it("zero / missing other income leaves the old totals unchanged", () => {
    for (const otherIncome of [0, null, undefined]) {
      const f = computePnLFigures(base({ otherIncome, netProfit: -58446.29 }));
      expect(f.leftTotal).toBe(58446.29);
      expect(f.rightTotal).toBe(58446.29);
    }
  });

  it("net-debit (negative) other income sits on the expense side and still balances", () => {
    const f = computePnLFigures(base({ otherIncome: -500, netProfit: -58946.29 }));
    expect(f.leftTotal).toBe(58946.29); // 44446.29 + 14000 + 500
    expect(f.rightTotal).toBe(58946.29); // net loss only
  });

  it("balances with a gross profit and a net profit", () => {
    const f = computePnLFigures(
      base({ grossProfit: 10000, operatingExpenses: 3000, otherIncome: 500, netProfit: 7500 }),
    );
    expect(f.leftTotal).toBe(10500); // 3000 + net profit 7500
    expect(f.rightTotal).toBe(10500); // 10000 + 500
  });

  it("print output includes Other Income before Net Profit", () => {
    const rows = buildPrintRows(base(), computePnLFigures(base()));
    const names = rows.map((r) => r.particulars);
    expect(amountOf(rows, "Other Income")).toMatch(/2,?085\.71/);
    expect(names.indexOf("Other Income")).toBeGreaterThan(names.indexOf("Operating Expenses"));
    expect(names.indexOf("Other Income")).toBeLessThan(names.indexOf("Net Profit"));
  });

  it("print output omits Other Income when zero", () => {
    const d = base({ otherIncome: 0, netProfit: -58446.29 });
    expect(amountOf(buildPrintRows(d, computePnLFigures(d)), "Other Income")).toBeUndefined();
  });

  it("CSV export includes Other Income under Indirect Income", () => {
    const rows = buildCsvRows(base(), computePnLFigures(base()), "2026-01-01", "2026-10-20");
    const labels = rows.map((r) => r[0]);
    expect(labels).toContain("Indirect Income");
    expect(csvCell(rows, "Other Income")).toMatch(/2,?085\.71/);
    expect(csvCell(rows, "Net Loss")).toMatch(/56,?360\.58/);
  });

  it("CSV labels a negative other income as net debit with its absolute value", () => {
    const d = base({ otherIncome: -500, netProfit: -58946.29 });
    const rows = buildCsvRows(d, computePnLFigures(d), "", "");
    expect(csvCell(rows, "Other Income (net debit)")).toMatch(/500\.00/);
  });
});

// F-5: pure-legacy stock adjustment is exposed as a Trading Account row so the visible rows foot to the total.
const legacyGain = (over: Partial<PnLData> = {}): PnLData => ({
  period: { from: "2026-01-01", to: "2026-11-12" },
  revenue: { grossSales: 62827.5, salesReturns: 56214.5, netRevenue: 6613 },
  tradingAccount: {
    openingStock: 117800,
    purchases: 200740,
    purchaseReturns: 29795,
    netPurchase: 170945,
    stockAdjustment: 2085.71,
    closingStock: 119885.71,
    total: 290830.71,
  },
  costOfGoodsSold: 170945,
  grossProfit: -164332,
  grossMarginPct: 0,
  operatingExpenses: 14000,
  otherIncome: 2085.71,
  netProfit: -176246.29,
  ...over,
});

describe("P&L Stock Adjustment row (F-5)", () => {
  it("gain: left rows incl. Stock Adjustment foot to the displayed total (gross loss)", () => {
    const d = legacyGain();
    const t = computeTradingTotals(d, d.grossProfit);
    expect(t.leftTotal).toBe(290830.71); // 117800 + 170945 + 2085.71
    expect(t.rightTotal).toBe(290830.71); // 6613 + 119885.71 + 164332
    expect(t.total).toBe(290830.71);
  });

  it("without the adjustment the left rows would NOT foot (the original defect)", () => {
    const d = legacyGain();
    d.tradingAccount = { ...d.tradingAccount!, stockAdjustment: 0 };
    const t = computeTradingTotals(d, d.grossProfit);
    expect(t.leftTotal).toBe(288745);
    expect(t.rightTotal).toBe(290830.71);
  });

  it("loss: negative adjustment keeps both sides equal (gross profit)", () => {
    const d = legacyGain({
      revenue: { grossSales: 250, salesReturns: 0, netRevenue: 250 },
      tradingAccount: {
        openingStock: 0, purchases: 200, purchaseReturns: 0, netPurchase: 200,
        stockAdjustment: -50, closingStock: -50, total: 200,
      },
      costOfGoodsSold: 200, grossProfit: 50, operatingExpenses: 50, otherIncome: 0, netProfit: 0,
    });
    const t = computeTradingTotals(d, 50);
    expect(t.leftTotal).toBe(200); // 0 + 200 - 50 + 50
    expect(t.rightTotal).toBe(200); // 250 - 50
    expect(t.total).toBe(200);
  });

  it("zero / absent adjustment leaves totals unchanged and hides the row", () => {
    for (const stockAdjustment of [0, undefined]) {
      const d = base();
      d.tradingAccount = { ...d.tradingAccount!, stockAdjustment };
      const t = computeTradingTotals(d, d.grossProfit);
      expect(t.leftTotal).toBe(170945);
      expect(t.total).toBe(Math.max(170945, t.rightTotal));
      expect(hasStockAdjustment(stockAdjustment)).toBe(false);
      expect(amountOf(buildPrintRows(d, computePnLFigures(d)), "Trading Account — Stock Adjustment")).toBeUndefined();
      expect(csvCell(buildCsvRows(d, computePnLFigures(d), "", ""), "Stock Adjustment")).toBeUndefined();
    }
  });

  it("print and CSV include the Stock Adjustment row, signed, after Net Purchase", () => {
    const d = legacyGain();
    const f = computePnLFigures(d);
    const printed = buildPrintRows(d, f);
    const names = printed.map((r) => r.particulars);
    expect(amountOf(printed, "Trading Account — Stock Adjustment")).toMatch(/2,?085\.71/);
    expect(names.indexOf("Trading Account — Stock Adjustment")).toBe(names.indexOf("Trading Account — Net Purchase") + 1);
    expect(csvCell(buildCsvRows(d, f, "", ""), "Stock Adjustment")).toMatch(/2,?085\.71/);

    const loss = legacyGain();
    loss.tradingAccount = { ...loss.tradingAccount!, stockAdjustment: -50 };
    expect(amountOf(buildPrintRows(loss, computePnLFigures(loss)), "Trading Account — Stock Adjustment")).toMatch(/-50\.00/);
  });

  it("does not change gross profit, other income or net profit figures", () => {
    const f = computePnLFigures(legacyGain());
    expect(f.grossProfit).toBe(-164332);
    expect(f.otherIncome).toBe(2085.71);
    expect(f.netProfit).toBe(-176246.29);
    expect(f.leftTotal).toBe(f.rightTotal);
  });
});

describe("direct income beside SALE", () => {
  it("lists each ledger, and the columns still agree", () => {
    const data: PnLData = {
      period: {}, revenue: { grossSales: 100, salesReturns: 0, netRevenue: 165, directIncome: 65, directIncomeLedgers: [{ ledger: "SERVICE REVENUE", amount: 40 }, { ledger: "Hall rent", amount: 25 }] },
      tradingAccount: { openingStock: 0, purchases: 0, purchaseReturns: 0, netPurchase: 0, closingStock: 0, total: 165 },
      costOfGoodsSold: 0, grossProfit: 165, grossMarginPct: 100, operatingExpenses: 0, otherIncome: 5, netProfit: 170,
    };
    const figures = computePnLFigures(data);
    const trading = computeTradingTotals(data, 165);
    expect(trading.leftTotal).toBe(trading.rightTotal);
    expect(figures.leftTotal).toBe(figures.rightTotal);
    const csv = buildCsvRows(data, figures, "", "").map((r) => r[0]);
    expect(csv.slice(csv.indexOf("Sale"), csv.indexOf("Closing Stock"))).toEqual(["Sale", "(-) Sale Return", "SERVICE REVENUE", "Hall rent", "Net Direct Income"]);
    expect(buildPrintRows(data, figures).some((r) => r.particulars === "Direct Income — Hall rent")).toBe(true);
  });
});
