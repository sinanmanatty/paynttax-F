import type { PrintCompanyProfile } from "./printCompanyProfile";
import { printableDate } from "./savedInvoicePrint";
import type { AccountingVoucherRecord } from "../services/accounting/voucherService";
import type { VoucherLedgerEntry } from "../components/print/templates/voucher/AccountingVoucherPrintTemplate";

export type VoucherKind = "journal" | "receipt" | "payment" | "contra";

export type BankDetailsOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
  account_name?: string;
  iban?: string;
  swift?: string;
  branch_name?: string;
  branch?: string;
};

type Base = Pick<
  PrintCompanyProfile,
  "companyName" | "companyAddress" | "companyPhone" | "trn" | "currencySymbol" | "country"
>;

const VOUCHER_TITLES: Record<string, string> = {
  journal: "Journal Voucher",
  receipt: "Receipt Voucher",
  payment: "Payment Voucher",
  contra: "Contra Voucher",
};

export function voucherTitle(kind: string): string {
  const normalized = String(kind || "").trim().toLowerCase();
  if (VOUCHER_TITLES[normalized]) return VOUCHER_TITLES[normalized];
  if (!normalized) return "Voucher";
  return `${normalized.charAt(0).toUpperCase() + normalized.slice(1)} Voucher`;
}

/**
 * Builds an accounting voucher print snapshot from a saved AccountingVoucherRecord,
 * enabling Journal, Receipt, Payment, and Contra vouchers to reprint through
 * the shared PrintRenderer pipeline with dedicated Particulars | Debit | Credit layout
 * and no recalculation of saved financial amounts.
 */
export function buildSavedVoucherPrintSnapshot(
  voucher: AccountingVoucherRecord,
  base: Base,
  banks?: BankDetailsOption[] | null,
) {
  const kind = String(voucher.voucher_type || "").trim().toLowerCase();
  const title = voucherTitle(kind);
  const lines = Array.isArray(voucher.lines) ? voucher.lines : [];

  const isJournal = kind === "journal";
  const isPayment = kind === "payment";
  const isReceipt = kind === "receipt";
  const isContra = kind === "contra";

  // Dedicated structured ledger entries for accounting voucher presentation
  const ledgerEntries: VoucherLedgerEntry[] = lines.map((line, idx) => ({
    id: line.id ?? idx,
    ledgerId: line.ledger_id,
    ledgerName: line.ledger_name || "-",
    entryType: line.entry_type,
    debitAmount: line.entry_type === "Debit" ? Number(line.debit_amount || 0) : 0,
    creditAmount: line.entry_type === "Credit" ? Number(line.credit_amount || 0) : 0,
    narration: line.narration || null,
  }));

  const debitLines = ledgerEntries.filter((l) => l.entryType === "Debit");
  const creditLines = ledgerEntries.filter((l) => l.entryType === "Credit");

  const totalDebit = Number(
    voucher.debit_total ?? debitLines.reduce((sum, l) => sum + l.debitAmount, 0),
  );
  const totalCredit = Number(
    voucher.credit_total ?? creditLines.reduce((sum, l) => sum + l.creditAmount, 0),
  );

  // Voucher-specific counterparty and account resolution:
  // - Payment: party being paid is in Debit lines; paying cash/bank is in Credit lines
  // - Receipt: party paying is in Credit lines; receiving cash/bank is in Debit lines
  // - Contra: Source cash/bank is in Credit lines; Destination cash/bank is in Debit lines (no customer/supplier)
  // - Journal: no inferred counterparty or fake payment mode
  const partyLabel = isPayment
    ? ("Supplier" as const)
    : isReceipt
      ? ("Customer" as const)
      : undefined;

  const customerName = isPayment
    ? debitLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
    : isReceipt
      ? creditLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
      : "";

  const payingAccount = isPayment
    ? creditLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
    : undefined;
  const receivingAccount = isReceipt
    ? debitLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
    : undefined;
  const sourceAccount = isContra
    ? creditLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
    : undefined;
  const destinationAccount = isContra
    ? debitLines.map((l) => l.ledgerName).filter(Boolean).join(", ")
    : undefined;

  // Reference and Cheque formatting
  const references: string[] = [];
  if (voucher.ref_no) {
    references.push(String(voucher.ref_no).trim());
  }
  if (voucher.cheque_number) {
    const chqDate = voucher.cheque_date ? ` (${printableDate(voucher.cheque_date)})` : "";
    references.push(`Cheque #${voucher.cheque_number}${chqDate}`);
  }

  // Preserve saved status (reversed is distinguished from cancelled)
  const documentStatus = voucher.status || "posted";

  const totalAmount = Number(
    voucher.grand_total ?? totalDebit ?? totalCredit ?? 0,
  );
  const date = printableDate(voucher.voucher_date);

  // Bank details lookup if bank_id is linked to an eligible bank
  let matchedBankDetails: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    iban: string;
    swift: string;
    branch: string;
  } | null = null;

  if (voucher.bank_id && Array.isArray(banks) && banks.length > 0) {
    const foundBank = banks.find(
      (b) => b.id === voucher.bank_id || b.bank_id === voucher.bank_id,
    );
    if (foundBank) {
      matchedBankDetails = {
        bankName: foundBank.name || "",
        accountName: foundBank.account_name || "",
        accountNumber: foundBank.account_number || "",
        iban: foundBank.iban || "",
        swift: foundBank.swift || "",
        branch: foundBank.branch_name || foundBank.branch || "",
      };
    }
  }

  return {
    ...base,
    isVoucher: true,
    voucherType: kind,
    // Stored currency takes precedence over tenant profile currency
    currencySymbol: voucher.currency || base.currencySymbol,
    documentTitle: title,
    // Receipt / payment only; journal and contra have no single "amount"
    // (they carry separate debit / credit totals), so they keep the neutral
    // default.
    ...(kind === "receipt"
      ? { totalLabel: "Amount Received" }
      : kind === "payment"
        ? { totalLabel: "Amount Paid" }
        : {}),
    numberLabel: `${title} No`,
    invoiceNo: voucher.voucher_no,
    invoiceDate: date,
    dueDate: date,
    ...(references.length
      ? { referenceLabel: "Reference", referenceNo: references.join(" / ") }
      : {}),
    documentStatus,
    ...(partyLabel ? { partyLabel } : {}),
    customerName,
    ...(receivingAccount ? { receivingAccount } : {}),
    ...(payingAccount ? { payingAccount } : {}),
    ...(sourceAccount ? { sourceAccount } : {}),
    ...(destinationAccount ? { destinationAccount } : {}),
    customerPhone: "",
    customerAddress: "",
    // Journal & Contra vouchers do not have fake Payment: CASH
    paymentMode: isJournal ? (voucher.payment_mode || "") : (voucher.payment_mode || ""),
    salesman: voucher.employee || "",
    ledgerEntries,
    totalDebit,
    totalCredit,
    // Compatible items array for Thermal / Dot Matrix fallbacks
    items: ledgerEntries.map((entry) => {
      const amount = entry.debitAmount || entry.creditAmount;
      const side = entry.entryType === "Debit" ? "Dr" : "Cr";
      return {
        name: entry.ledgerName,
        description: entry.narration ? `${side} - ${entry.narration}` : side,
        qty: 1,
        price: amount,
        tax: 0,
        total: amount,
      };
    }),
    subtotal: totalAmount,
    taxAmount: 0,
    discount: 0,
    total: totalAmount,
    amountInWords: "",
    terms: voucher.narration || "",
    bankDetails: matchedBankDetails,
  };
}
