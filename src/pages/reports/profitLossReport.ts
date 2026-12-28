import { numberLocale } from "../../utils/currency";
import { moneyDigits, moneyTolerance, roundNearest } from "../../utils/money";

// Pure helpers for ProfitLossReportPage (kept out of the component so the
// column totals, print rows and CSV rows can be unit-tested).

export type PnLData = {
  period: { from?: string; to?: string };
  revenue: {
    grossSales: number; salesReturns: number; netRevenue: number;
    /** Service revenue and other ledgers under SALE ACCOUNT / DIRECT INCOME, already inside netRevenue. */
    directIncome?: number;
    directIncomeLedgers?: { ledger: string; amount: number }[];
  };
  tradingAccount?: {
    openingStock: number;
    purchases: number;
    purchaseReturns: number;
    netPurchase: number;
    /** Pure-legacy stock adjustment already inside COGS (signed: + gain, - loss). 0 / absent otherwise. */
    stockAdjustment?: number;
    closingStock: number;
    total: number;
  };
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number | null;
  operatingExpensesNote?: string;
  // Credit-normal income ledgers (Discount Received, Stock Adjustment Gain,
  // Forex Gain, Round Off Plus, ...). Already included in the backend's
  // netProfit; negative means those ledgers net to a debit.
  otherIncome?: number | null;
  otherIncomeNote?: string | null;
  netProfit: number | null;
  netProfitNote?: string;
};

export const normalizeAmount = (value: number) => (Math.abs(value) < moneyTolerance() ? 0 : value);

export const fmt = (n: number | null | undefined) =>
  normalizeAmount(n ?? 0).toLocaleString(numberLocale(), moneyDigits());

const round2 = (n: number) => roundNearest(n + Number.EPSILON);

export type PnLFigures = {
  grossProfit: number;
  operatingExpenses: number;
  otherIncome: number;
  netProfit: number;
  /** Final (second-section) column totals. Always equal for consistent data. */
  leftTotal: number;
  rightTotal: number;
  finalTotal: number;
};

/**
 * netProfit is the backend value when present (unchanged); only when it is
 * missing is it derived as grossProfit - operatingExpenses + otherIncome.
 *
 * Final section, both columns:
 *   left  = Gross Loss b/d + Operating Expenses + (net-debit Other Income) + Net Profit
 *   right = Gross Profit b/d + Other Income (net credit) + Net Loss
 * which are equal because netProfit = grossProfit - opEx + otherIncome.
 */
export function computePnLFigures(data: PnLData | null): PnLFigures {
  const grossProfit = data?.grossProfit ?? 0;
  const operatingExpenses = data?.operatingExpenses ?? 0;
  const otherIncome = data?.otherIncome ?? 0;
  const netProfit = data?.netProfit ?? grossProfit - operatingExpenses + otherIncome;

  const leftTotal = round2(
    Math.max(-grossProfit, 0) + operatingExpenses + Math.max(-otherIncome, 0) + Math.max(netProfit, 0),
  );
  const rightTotal = round2(
    Math.max(grossProfit, 0) + Math.max(otherIncome, 0) + Math.max(-netProfit, 0),
  );
  return {
    grossProfit,
    operatingExpenses,
    otherIncome,
    netProfit,
    leftTotal,
    rightTotal,
    finalTotal: Math.max(leftTotal, rightTotal),
  };
}

export const hasOtherIncome = (otherIncome: number) => Math.abs(otherIncome) >= moneyTolerance();

export const hasStockAdjustment = (adjustment: number | null | undefined) =>
  Math.abs(adjustment ?? 0) >= moneyTolerance();

/**
 * Trading Account column totals. The visible left rows are
 *   Opening Stock + Net Purchase + Stock Adjustment (+ Gross Profit c/d when profit)
 * and the right rows are
 *   Net Sale + Closing Stock (+ Gross Loss c/d when loss),
 * which are equal because the backend COGS is opening + netPurchase + stockAdjustment - closing.
 */
export function computeTradingTotals(data: PnLData | null, grossProfit: number) {
  const account = data?.tradingAccount;
  const leftTotal = round2(
    (account?.openingStock ?? 0) +
      (account?.netPurchase ?? data?.costOfGoodsSold ?? 0) +
      (account?.stockAdjustment ?? 0) +
      Math.max(grossProfit, 0),
  );
  const rightTotal = round2(
    (data?.revenue.netRevenue ?? 0) + (account?.closingStock ?? 0) + Math.max(-grossProfit, 0),
  );
  return { leftTotal, rightTotal, total: round2(Math.max(account?.total ?? 0, leftTotal, rightTotal)) };
}

export function buildPrintRows(data: PnLData, figures: PnLFigures): Record<string, string>[] {
  const acct = data.tradingAccount;
  const rows: Record<string, string>[] = [
    { particulars: "Revenue — Gross Sales", amount: fmt(data.revenue.grossSales) },
    { particulars: "Less: Sales Returns", amount: fmt(Math.abs(data.revenue.salesReturns)) },
    ...(data.revenue.directIncomeLedgers ?? []).map((l) => ({ particulars: `Direct Income — ${l.ledger}`, amount: fmt(l.amount) })),
    { particulars: "Net Revenue", amount: fmt(data.revenue.netRevenue) },
  ];

  if (acct) {
    rows.push(
      { particulars: "Trading Account — Opening Stock", amount: fmt(acct.openingStock) },
      { particulars: "Trading Account — Purchases", amount: fmt(acct.purchases) },
      { particulars: "Trading Account — Less: Purchase Returns", amount: fmt(Math.abs(acct.purchaseReturns)) },
      { particulars: "Trading Account — Net Purchase", amount: fmt(acct.netPurchase) },
      ...(hasStockAdjustment(acct.stockAdjustment)
        ? [{ particulars: "Trading Account — Stock Adjustment", amount: fmt(acct.stockAdjustment) }]
        : []),
      { particulars: "Trading Account — Less: Closing Stock", amount: fmt(-Math.abs(acct.closingStock)) },
      { particulars: "Trading Account — Total", amount: fmt(acct.total) },
    );
  }

  rows.push(
    { particulars: "Cost of Goods Sold", amount: fmt(data.costOfGoodsSold) },
    { particulars: "Gross Profit", amount: fmt(data.grossProfit) },
    {
      particulars: "Gross Margin %",
      amount: `${normalizeAmount(data.grossMarginPct).toLocaleString(numberLocale(), { maximumFractionDigits: 2 })}%`,
    },
  );

  if (data.operatingExpenses != null) {
    rows.push({ particulars: "Operating Expenses", amount: fmt(data.operatingExpenses) });
  }
  if (hasOtherIncome(figures.otherIncome)) {
    // Signed: a net-debit income group prints as a negative figure.
    rows.push({ particulars: "Other Income", amount: fmt(figures.otherIncome) });
  }

  rows.push({ particulars: "Net Profit", amount: fmt(figures.netProfit) });
  return rows;
}

export function buildCsvRows(
  data: PnLData,
  figures: PnLFigures,
  fromDate: string,
  toDate: string,
): string[][] {
  const account = data.tradingAccount;
  const { grossProfit, operatingExpenses, otherIncome, netProfit } = figures;
  const rows: string[][] = [
    ["Profit & Loss Account"],
    ["From", fromDate || "Start", "To", toDate || "Today"],
    [],
    ["Direct Expense", ""],
    ["Opening Stock", fmt(account?.openingStock)],
    ["Purchase", fmt(account?.purchases)],
    ["(-) Purchase Return", fmt(account ? Math.abs(account.purchaseReturns) : 0)],
    ["Net Purchase", fmt(account?.netPurchase ?? data.costOfGoodsSold)],
    ...(hasStockAdjustment(account?.stockAdjustment)
      ? [["Stock Adjustment", fmt(account?.stockAdjustment)]]
      : []),
    ["Gross Profit c/d", fmt(Math.max(grossProfit, 0))],
    ["Direct Income", ""],
    ["Sale", fmt(data.revenue.grossSales)],
    ["(-) Sale Return", fmt(Math.abs(data.revenue.salesReturns))],
    ...(data.revenue.directIncomeLedgers ?? []).map((l) => [l.ledger, fmt(l.amount)]),
    [data.revenue.directIncomeLedgers?.length ? "Net Direct Income" : "Net Sale", fmt(data.revenue.netRevenue)],
    ["Closing Stock", fmt(account?.closingStock)],
    ["Gross Loss b/d", fmt(Math.max(-grossProfit, 0))],
    ["Gross Profit b/d", fmt(Math.max(grossProfit, 0))],
    ["Operating Expenses", fmt(operatingExpenses)],
  ];
  if (hasOtherIncome(otherIncome)) {
    rows.push(["Indirect Income", ""]);
    rows.push([
      otherIncome >= 0 ? "Other Income" : "Other Income (net debit)",
      fmt(Math.abs(otherIncome)),
    ]);
  }
  rows.push(["Net Loss", fmt(Math.max(-netProfit, 0))], ["Net Profit", fmt(Math.max(netProfit, 0))]);
  return rows;
}
