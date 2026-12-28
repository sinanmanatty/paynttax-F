import { numberLocale } from "../../utils/currency";
import { moneyDigits, moneyTolerance, roundNearest } from "../../utils/money";

// Pure helpers for BalanceSheetReportPage. Display mapping only: every figure
// comes straight from the backend response (reportsRepository.get_balance_sheet);
// nothing here recomputes profit, inventory or the suspense adjustment.
//
// Backend shape (get_balance_sheet):
//   assets      { cashAndBank, cashInHand, bankAccounts, accountsReceivable,
//                 inventoryValue, otherAssets, total, customerDetails, bankDetails }
//   liabilities { accountsPayable, duesAndTaxes, otherLiabilities, otherLiabilityDetails, total, supplierDetails }
//   equity      { paidInCapital, retainedEarnings, total, note }
//   suspense    { asset, liability, difference, unclassifiedLedgerBalance }
//   totalLiabilitiesAndEquity, statementTotal
//
// Identities (backend): assets.total = cash+bank+AR+inventory+otherAssets;
// liabilities.total = AP+duesAndTaxes+otherLiabilities; equity.total =
// paidInCapital+retainedEarnings; statementTotal = max(assets.total+suspense.asset,
// liabilities.total+equity.total+suspense.liability).

export type BalanceDetail = {
  id?: number | string;
  name: string;
  amount: number;
};

export type BalanceSheetData = {
  asOf: string;
  assets: {
    cashAndBank?: number | null;
    cashInHand?: number | null;
    bankAccounts?: number | null;
    accountsReceivable?: number | null;
    inventoryValue?: number | null;
    otherAssets?: number | null;
    total?: number | null;
    customerDetails?: BalanceDetail[];
    bankDetails?: BalanceDetail[];
  };
  liabilities: {
    accountsPayable?: number | null;
    duesAndTaxes?: number | null;
    otherLiabilities?: number | null;
    otherLiabilityDetails?: BalanceDetail[];
    total?: number | null;
    supplierDetails?: BalanceDetail[];
  };
  equity: {
    paidInCapital?: number | null;
    retainedEarnings?: number | null;
    total?: number | null;
    note?: string;
  };
  totalLiabilitiesAndEquity?: number | null;
  suspense?: {
    asset?: number | null;
    liability?: number | null;
    difference?: number | null;
    unclassifiedLedgerBalance?: number | null;
  };
  statementTotal?: number | null;
};

export type BsLine = {
  key: string;
  label: string;
  /** undefined = heading row with no amount */
  amount?: number;
  indent: 0 | 1 | 2;
  bold?: boolean;
  blue?: boolean;
  warn?: boolean;
  action?: boolean;
  ledgerName?: string;
};

export type BalanceSheetModel = {
  left: BsLine[];
  right: BsLine[];
  leftTotal: number;
  rightTotal: number;
  /** sum of the account rows on each side (before any "unexplained" row) */
  leftExplained: number;
  rightExplained: number;
  unexplainedLeft: number;
  unexplainedRight: number;
  suspenseAsset: number;
  suspenseLiability: number;
  currentPeriodResult: number;
  warnings: string[];
};

// Negative amounts in accounting parentheses, e.g. "(8,814.50)".
export const fmt = (n: number | null | undefined) => {
  const num = n ?? 0;
  const abs = Math.abs(num).toLocaleString(numberLocale(), moneyDigits());
  return num < 0 ? `(${abs})` : abs;
};

const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const round2 = (n: number) => roundNearest(n + Number.EPSILON);
const nonZero = (n: number) => Math.abs(n) >= moneyTolerance();

export function buildBalanceSheetModel(data: BalanceSheetData): BalanceSheetModel {
  const a = data.assets ?? {};
  const l = data.liabilities ?? {};
  const e = data.equity ?? {};

  const bankAccounts = num(a.bankAccounts);
  // cashInHand is sent by the backend; the fallback only matters for an older
  // payload that sent just cashAndBank (cash + bank).
  const cashInHand = a.cashInHand != null ? num(a.cashInHand) : round2(num(a.cashAndBank) - bankAccounts);
  const receivable = num(a.accountsReceivable);
  const inventory = num(a.inventoryValue);
  const otherAssets = num(a.otherAssets);

  const payable = num(l.accountsPayable);
  const duesAndTaxes = num(l.duesAndTaxes);
  const otherLiabilities = num(l.otherLiabilities);

  // paidInCapital = ledgers under Capital/Equity/Owner/Reserves groups
  // (includes Opening Stock Reserve / Opening Balance Equity). It is NOT
  // current-period profit; retainedEarnings (P&L netProfit) is shown apart.
  const reserveLedgers = num(e.paidInCapital);
  const periodResult = num(e.retainedEarnings);

  const suspenseAsset = num(data.suspense?.asset);
  const suspenseLiability = num(data.suspense?.liability);

  // ── Liabilities & Equity side ─────────────────────────────
  const left: BsLine[] = [{ key: "capital", label: "CAPITAL ACCOUNT", indent: 0, bold: true }];
  if (nonZero(reserveLedgers)) {
    left.push({ key: "reserves", label: "RESERVES & CAPITAL LEDGERS", amount: reserveLedgers, indent: 1, blue: true });
  }
  if (nonZero(periodResult)) {
    left.push({
      key: "period-result",
      label: periodResult < 0 ? "CURRENT PERIOD LOSS" : "CURRENT PERIOD PROFIT",
      amount: periodResult,
      indent: 1,
      blue: true,
    });
  }
  left.push({ key: "current-liabilities", label: "CURRENT LIABILITIES", indent: 0, bold: true });
  left.push({ key: "duties", label: "DUTIES & TAXES", amount: duesAndTaxes, indent: 1, blue: true });
  left.push({ key: "creditors", label: "SUNDRY CREDITORS", amount: payable, indent: 1, blue: true });
  for (const item of l.supplierDetails ?? []) {
    left.push({
      key: `supplier-${item.id ?? item.name}`,
      label: item.name,
      amount: item.amount,
      indent: 2,
      blue: true,
      action: true,
    });
  }
  // By ledger, so a fee collected for others (Municipality Fee Payable) shows what is still to be paid on.
  const otherLiabilityDetails = l.otherLiabilityDetails ?? [];
  if (nonZero(otherLiabilities) || otherLiabilityDetails.length > 0) {
    left.push({
      key: "other-liabilities",
      label: "OTHER LIABILITIES (LOANS, PROVISIONS, ACCRUALS)",
      amount: otherLiabilities,
      indent: 1,
      blue: true,
    });
    for (const item of otherLiabilityDetails) {
      left.push({ key: `other-liability-${item.id ?? item.name}`, label: item.name, amount: item.amount, indent: 2, blue: true, action: true });
    }
  }
  if (nonZero(suspenseLiability)) {
    left.push({ key: "suspense-l", label: "SUSPENSE A/C", amount: suspenseLiability, indent: 0, bold: true, warn: true });
  }

  const leftExplained = round2(
    reserveLedgers + periodResult + duesAndTaxes + payable + otherLiabilities + suspenseLiability,
  );

  // ── Assets side ───────────────────────────────────────────
  const right: BsLine[] = [{ key: "current-assets", label: "CURRENT ASSET", indent: 0, bold: true }];
  right.push({ key: "debtors", label: "SUNDRY DEBTORS", amount: receivable, indent: 1, blue: true });
  for (const item of a.customerDetails ?? []) {
    right.push({
      key: `customer-${item.id ?? item.name}`,
      label: item.name,
      amount: item.amount,
      indent: 2,
      blue: true,
      action: true,
    });
  }
  right.push({ key: "banks", label: "BANK ACCOUNTS", amount: bankAccounts, indent: 1, blue: true });
  for (const item of a.bankDetails ?? []) {
    right.push({
      key: `bank-${item.id ?? item.name}`,
      label: item.name,
      amount: item.amount,
      indent: 2,
      blue: true,
      action: true,
    });
  }
  right.push({
    key: "cash",
    label: "CASH-IN-HAND",
    amount: cashInHand,
    indent: 1,
    blue: true,
    action: true,
    ledgerName: "CASH",
  });
  right.push({ key: "stock", label: "STOCK IN HAND", amount: inventory, indent: 1, blue: true });
  if (nonZero(otherAssets)) {
    right.push({
      key: "other-assets",
      label: "OTHER ASSETS (FIXED ASSETS, DEPOSITS, ADVANCES)",
      amount: otherAssets,
      indent: 1,
      blue: true,
    });
  }
  if (nonZero(suspenseAsset)) {
    right.push({ key: "suspense-a", label: "SUSPENSE A/C", amount: suspenseAsset, indent: 0, bold: true, warn: true });
  }

  const rightExplained = round2(cashInHand + bankAccounts + receivable + inventory + otherAssets + suspenseAsset);

  // ── Totals: backend statementTotal for both footers (unchanged) ──
  const fallbackLeft = round2(
    (data.totalLiabilitiesAndEquity != null
      ? num(data.totalLiabilitiesAndEquity)
      : num(l.total) + num(e.total)) + suspenseLiability,
  );
  const fallbackRight = round2(num(a.total) + suspenseAsset);
  const leftTotal = data.statementTotal != null ? num(data.statementTotal) : fallbackLeft;
  const rightTotal = data.statementTotal != null ? num(data.statementTotal) : fallbackRight;

  // Anything in the footer that the visible rows do not explain is shown as
  // its own row instead of hiding inside the total.
  const unexplainedLeft = round2(leftTotal - leftExplained);
  const unexplainedRight = round2(rightTotal - rightExplained);
  if (nonZero(unexplainedLeft)) {
    left.push({ key: "unexplained-l", label: "UNEXPLAINED DIFFERENCE", amount: unexplainedLeft, indent: 0, bold: true, warn: true });
  }
  if (nonZero(unexplainedRight)) {
    right.push({ key: "unexplained-a", label: "UNEXPLAINED DIFFERENCE", amount: unexplainedRight, indent: 0, bold: true, warn: true });
  }

  const warnings: string[] = [];
  if (nonZero(suspenseAsset) || nonZero(suspenseLiability)) {
    warnings.push(
      `Suspense A/C of ${fmt(nonZero(suspenseAsset) ? suspenseAsset : suspenseLiability)} is a balancing figure, not a ledger balance. Review before relying on this statement.`,
    );
  }
  if (nonZero(unexplainedLeft)) {
    warnings.push(`Liabilities & Equity rows do not add up to the total; unexplained difference ${fmt(unexplainedLeft)}.`);
  }
  if (nonZero(unexplainedRight)) {
    warnings.push(`Asset rows do not add up to the total; unexplained difference ${fmt(unexplainedRight)}.`);
  }

  return {
    left,
    right,
    leftTotal,
    rightTotal,
    leftExplained,
    rightExplained,
    unexplainedLeft,
    unexplainedRight,
    suspenseAsset,
    suspenseLiability,
    currentPeriodResult: periodResult,
    warnings,
  };
}

const lineAmount = (line: BsLine) => (line.amount === undefined ? "" : fmt(line.amount));
const pad = (line: BsLine) => `${"   ".repeat(line.indent)}${line.label}`;

/** Same lines and figures as the screen, flattened for the shared print form. */
export function buildPrintRows(model: BalanceSheetModel): Record<string, string>[] {
  const rows: Record<string, string>[] = [{ particulars: "LIABILITIES & EQUITY", amount: "" }];
  for (const line of model.left) rows.push({ particulars: pad(line), amount: lineAmount(line) });
  rows.push({ particulars: "Total Liabilities & Equity", amount: fmt(model.leftTotal) });
  rows.push({ particulars: "ASSETS", amount: "" });
  for (const line of model.right) rows.push({ particulars: pad(line), amount: lineAmount(line) });
  rows.push({ particulars: "Total Assets", amount: fmt(model.rightTotal) });
  for (const warning of model.warnings) rows.push({ particulars: `NOTE: ${warning}`, amount: "" });
  return rows;
}

/** Same lines and figures as the screen, as CSV rows. */
export function buildCsvRows(model: BalanceSheetModel, fromDate: string, toDate: string): string[][] {
  const rows: string[][] = [
    ["Balance Sheet"],
    ["From", fromDate || "Start", "To", toDate],
    [],
    ["Liabilities & Equity", ""],
  ];
  for (const line of model.left) rows.push([pad(line), lineAmount(line)]);
  rows.push(["Total", fmt(model.leftTotal)], [], ["Assets", ""]);
  for (const line of model.right) rows.push([pad(line), lineAmount(line)]);
  rows.push(["Total", fmt(model.rightTotal)]);
  if (model.warnings.length) {
    rows.push([]);
    for (const warning of model.warnings) rows.push([`NOTE: ${warning}`, ""]);
  }
  return rows;
}
