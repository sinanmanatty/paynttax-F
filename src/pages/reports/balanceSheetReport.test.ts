import { describe, expect, it } from "vitest";

import {
  buildBalanceSheetModel,
  buildCsvRows,
  buildPrintRows,
  fmt,
  type BalanceSheetData,
  type BsLine,
} from "./balanceSheetReport";

// Consistent backend payload (same identities as get_balance_sheet):
//   assets.total  = -4628 -21500 +10000 +119885.71 +5000      = 108757.71
//   liabilities   = 8000 + (-300) + 2000                      = 9700
//   equity        = 117800 + (-56360.58)                      = 61439.42
//   suspense.liab = 108757.71 - (9700 + 61439.42)             = 37618.29
const base = (over: Partial<BalanceSheetData> = {}): BalanceSheetData => ({
  asOf: "2026-10-20",
  assets: {
    cashAndBank: -26128,
    cashInHand: -4628,
    bankAccounts: -21500,
    accountsReceivable: 10000,
    inventoryValue: 119885.71,
    otherAssets: 5000,
    total: 108757.71,
    customerDetails: [{ id: 1, name: "Customer A", amount: 10000 }],
    bankDetails: [{ name: "BANK", amount: -21500 }],
  },
  liabilities: {
    accountsPayable: 8000,
    duesAndTaxes: -300,
    otherLiabilities: 2000,
    total: 9700,
    supplierDetails: [{ id: 2, name: "Supplier B", amount: 8000 }],
  },
  equity: { paidInCapital: 117800, retainedEarnings: -56360.58, total: 61439.42, note: "" },
  totalLiabilitiesAndEquity: 71139.42,
  suspense: { asset: 0, liability: 37618.29, difference: 37618.29, unclassifiedLedgerBalance: 0 },
  statementTotal: 108757.71,
  ...over,
});

const find = (lines: BsLine[], key: string) => lines.find((l) => l.key === key);
const sumRows = (lines: BsLine[]) =>
  Math.round(lines.reduce((s, l) => s + (l.amount !== undefined && l.indent < 2 ? l.amount : 0), 0) * 100) / 100;

describe("Balance Sheet display mapping", () => {
  it("reads duesAndTaxes (not taxPayable) and keeps its sign", () => {
    const m = buildBalanceSheetModel(base());
    expect(find(m.left, "duties")?.amount).toBe(-300);
    expect(fmt(find(m.left, "duties")?.amount)).toBe("(300.00)");
  });

  it("names the ledgers behind other liabilities, so a fee still to be paid on can be seen and opened", () => {
    const liabilities = { ...base().liabilities, otherLiabilities: 2000, otherLiabilityDetails: [
      { id: 7, name: "Bank Loan", amount: 1993 }, { id: 9, name: "Municipality Fee Payable", amount: 7 }] };
    const m = buildBalanceSheetModel(base({ liabilities }));
    const at = m.left.findIndex((l) => l.key === "other-liabilities");
    expect(m.left.slice(at + 1, at + 3).map((l) => [l.label, l.amount, l.indent, l.action])).toEqual([
      ["Bank Loan", 1993, 2, true], ["Municipality Fee Payable", 7, 2, true]]);
    expect(sumRows(m.left)).toBe(sumRows(buildBalanceSheetModel(base()).left));       // named, never counted twice
    // Two that cancel each other out are still shown.
    const even = { ...liabilities, otherLiabilities: 0, otherLiabilityDetails: [{ name: "A", amount: 5 }, { name: "B", amount: -5 }] };
    expect(find(buildBalanceSheetModel(base({ liabilities: even })).left, "other-liabilities")?.amount).toBe(0);
  });

  it("displays otherAssets and otherLiabilities when non-zero, omits them when zero", () => {
    const m = buildBalanceSheetModel(base());
    expect(find(m.right, "other-assets")?.amount).toBe(5000);
    expect(find(m.left, "other-liabilities")?.amount).toBe(2000);
    const z = buildBalanceSheetModel(
      base({
        assets: { ...base().assets, otherAssets: 0, total: 103757.71 },
        liabilities: { ...base().liabilities, otherLiabilities: 0, total: 7700 },
        statementTotal: 103757.71,
        suspense: { asset: 0, liability: 34618.29 },
      }),
    );
    expect(find(z.right, "other-assets")).toBeUndefined();
    expect(find(z.left, "other-liabilities")).toBeUndefined();
  });

  it("separates reserve ledgers from current-period result without double counting", () => {
    const m = buildBalanceSheetModel(base());
    expect(find(m.left, "reserves")?.amount).toBe(117800);
    const result = find(m.left, "period-result");
    expect(result?.label).toBe("CURRENT PERIOD LOSS");
    expect(result?.amount).toBe(-56360.58);
    // reserves + result = equity.total exactly; no third equity row
    expect(Math.round((117800 + -56360.58) * 100) / 100).toBe(61439.42);
    expect(m.left.filter((l) => /RESERVES|CURRENT PERIOD/.test(l.label))).toHaveLength(2);
  });

  it("labels a positive result as profit", () => {
    const m = buildBalanceSheetModel(base({ equity: { paidInCapital: 0, retainedEarnings: 100, total: 100 } }));
    expect(find(m.left, "period-result")?.label).toBe("CURRENT PERIOD PROFIT");
    expect(find(m.left, "reserves")).toBeUndefined();
  });

  it("visible rows explain both footers; no unexplained row for a consistent payload", () => {
    const m = buildBalanceSheetModel(base());
    expect(m.unexplainedLeft).toBe(0);
    expect(m.unexplainedRight).toBe(0);
    expect(sumRows(m.left.filter((l) => l.key !== "capital"))).toBe(m.leftTotal);
    expect(sumRows(m.right)).toBe(m.rightTotal);
    expect(m.leftTotal).toBe(108757.71);
    expect(m.rightTotal).toBe(108757.71);
    expect(find(m.left, "unexplained-l")).toBeUndefined();
    expect(find(m.right, "unexplained-a")).toBeUndefined();
  });

  it("keeps the suspense adjustment and flags it", () => {
    const m = buildBalanceSheetModel(base());
    expect(find(m.left, "suspense-l")?.amount).toBe(37618.29);
    expect(m.warnings.some((w) => w.includes("Suspense A/C"))).toBe(true);
  });

  it("shows an unexplained row when the footer is not explained by the rows", () => {
    // backend total includes 1,000 that no returned field accounts for
    const m = buildBalanceSheetModel(base({ statementTotal: 109757.71 }));
    expect(m.unexplainedLeft).toBe(1000);
    expect(m.unexplainedRight).toBe(1000);
    expect(find(m.left, "unexplained-l")?.amount).toBe(1000);
    expect(find(m.right, "unexplained-a")?.amount).toBe(1000);
    expect(m.warnings.some((w) => w.includes("unexplained difference"))).toBe(true);
  });

  it("print and CSV carry the same figures as the screen", () => {
    const m = buildBalanceSheetModel(base());
    const print = buildPrintRows(m);
    const csv = buildCsvRows(m, "2026-01-01", "2026-10-20");
    for (const line of [...m.left, ...m.right]) {
      if (line.amount === undefined) continue;
      const printed = print.find((r) => r.particulars.trim() === line.label && r.amount === fmt(line.amount));
      const exported = csv.find((r) => (r[0] ?? "").trim() === line.label && r[1] === fmt(line.amount));
      expect(printed, `print ${line.label}`).toBeTruthy();
      expect(exported, `csv ${line.label}`).toBeTruthy();
    }
    expect(print.find((r) => r.particulars === "Total Assets")?.amount).toBe(fmt(m.rightTotal));
    expect(print.find((r) => r.particulars === "Total Liabilities & Equity")?.amount).toBe(fmt(m.leftTotal));
    expect(csv.filter((r) => r[0] === "Total").map((r) => r[1])).toEqual([fmt(m.leftTotal), fmt(m.rightTotal)]);
    expect(print.some((r) => r.particulars.startsWith("NOTE:"))).toBe(true);
  });

  it("negative bank and cash stay in parentheses on the asset side", () => {
    const m = buildBalanceSheetModel(base());
    expect(fmt(find(m.right, "banks")?.amount)).toBe("(21,500.00)");
    expect(fmt(find(m.right, "cash")?.amount)).toBe("(4,628.00)");
  });

  it("tolerates missing optional fields", () => {
    const m = buildBalanceSheetModel({
      asOf: "2026-10-20",
      assets: {},
      liabilities: {},
      equity: {},
    });
    expect(m.leftTotal).toBe(0);
    expect(m.rightTotal).toBe(0);
    expect(m.warnings).toEqual([]);
  });
});
