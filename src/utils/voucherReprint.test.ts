import { describe, expect, it } from "vitest";
import {
  buildSavedVoucherPrintSnapshot,
  voucherTitle,
} from "./voucherReprint";
import type { AccountingVoucherRecord } from "../services/accounting/voucherService";

const baseProfile = {
  companyName: "Acme Enterprises",
  companyAddress: "Building 12, Main Street",
  companyPhone: "+971 4 123 4567",
  trn: "100200300400003",
  currencySymbol: "INR",
  country: "India",
};

const mockBanks = [
  {
    id: 10,
    name: "Emirates NBD",
    account_name: "Acme Operations",
    account_number: "1234567890",
    iban: "AE000001234567890",
    swift: "EBILAEAD",
    branch_name: "Business Bay",
  },
];

describe("voucherReprint", () => {
  describe("voucherTitle", () => {
    it("returns standard voucher titles for known voucher types", () => {
      expect(voucherTitle("journal")).toBe("Journal Voucher");
      expect(voucherTitle("receipt")).toBe("Receipt Voucher");
      expect(voucherTitle("payment")).toBe("Payment Voucher");
      expect(voucherTitle("contra")).toBe("Contra Voucher");
    });

    it("handles fallback voucher title for custom or unknown types", () => {
      expect(voucherTitle("petty_cash")).toBe("Petty_cash Voucher");
      expect(voucherTitle("")).toBe("Voucher");
    });
  });

  describe("buildSavedVoucherPrintSnapshot", () => {
    it("builds snapshot for Payment Voucher with Supplier partyLabel and Debit ledger party", () => {
      const voucher: AccountingVoucherRecord = {
        id: 101,
        voucher_no: "PV-2026-0001",
        voucher_type: "payment",
        voucher_date: "2026-10-15",
        currency: "INR",
        ref_no: "REF-9988",
        narration: "Office supplies payment",
        payment_mode: "CASH",
        debit_total: 1500,
        credit_total: 1500,
        grand_total: 1500,
        status: "posted",
        is_system_generated: false,
        is_reversal: false,
        lines: [
          {
            ledger_id: 1,
            ledger_name: "Stationery Mart",
            entry_type: "Debit",
            debit_amount: 1500,
            credit_amount: 0,
            narration: "Invoice 441",
          },
          {
            ledger_id: 2,
            ledger_name: "Petty Cash",
            entry_type: "Credit",
            debit_amount: 0,
            credit_amount: 1500,
            narration: "Cash disbursed",
          },
        ],
      };

      const snapshot = buildSavedVoucherPrintSnapshot(voucher, baseProfile);

      expect(snapshot).toMatchObject({
        documentTitle: "Payment Voucher",
        numberLabel: "Payment Voucher No",
        invoiceNo: "PV-2026-0001",
        partyLabel: "Supplier",
        customerName: "Stationery Mart",
        paymentMode: "CASH",
        terms: "Office supplies payment",
        subtotal: 1500,
        total: 1500,
        currencySymbol: "INR",
        documentStatus: "posted",
        referenceNo: "REF-9988",
      });

      expect(snapshot.items).toHaveLength(2);
      expect(snapshot.items[0]).toEqual({
        name: "Stationery Mart",
        description: "Dr - Invoice 441",
        qty: 1,
        price: 1500,
        tax: 0,
        total: 1500,
      });
      expect(snapshot.items[1]).toEqual({
        name: "Petty Cash",
        description: "Cr - Cash disbursed",
        qty: 1,
        price: 1500,
        tax: 0,
        total: 1500,
      });
    });

    it("builds snapshot for Receipt Voucher with Customer partyLabel and Credit ledger party", () => {
      const voucher: AccountingVoucherRecord = {
        id: 102,
        voucher_no: "RV-2026-0042",
        voucher_type: "receipt",
        voucher_date: "2026-10-16",
        currency: "AED",
        payment_mode: "CHEQUE",
        bank_id: 10,
        cheque_number: "889900",
        cheque_date: "2026-10-20",
        debit_total: 5000,
        credit_total: 5000,
        grand_total: 5000,
        status: "posted",
        is_system_generated: false,
        is_reversal: false,
        lines: [
          {
            ledger_id: 10,
            ledger_name: "Emirates NBD Current",
            entry_type: "Debit",
            debit_amount: 5000,
            credit_amount: 0,
          },
          {
            ledger_id: 20,
            ledger_name: "Global Trading LLC",
            entry_type: "Credit",
            debit_amount: 0,
            credit_amount: 5000,
            narration: "Advance payment",
          },
        ],
      };

      const snapshot = buildSavedVoucherPrintSnapshot(voucher, baseProfile, mockBanks);

      expect(snapshot).toMatchObject({
        documentTitle: "Receipt Voucher",
        numberLabel: "Receipt Voucher No",
        invoiceNo: "RV-2026-0042",
        partyLabel: "Customer",
        customerName: "Global Trading LLC",
        currencySymbol: "AED",
        paymentMode: "CHEQUE",
        documentStatus: "posted",
        referenceNo: "Cheque #889900 (2026-10-20)",
      });

      expect(snapshot.bankDetails).toEqual({
        bankName: "Emirates NBD",
        accountName: "Acme Operations",
        accountNumber: "1234567890",
        iban: "AE000001234567890",
        swift: "EBILAEAD",
        branch: "Business Bay",
      });
    });

    it("builds snapshot for Journal Voucher without partyLabel and formats Dr/Cr tags", () => {
      const voucher: AccountingVoucherRecord = {
        id: 103,
        voucher_no: "JV-2026-0005",
        voucher_type: "journal",
        voucher_date: "2026-10-17",
        narration: "Month-end depreciation",
        debit_total: 1200,
        credit_total: 1200,
        grand_total: 1200,
        status: "posted",
        is_system_generated: false,
        is_reversal: false,
        lines: [
          {
            ledger_id: 30,
            ledger_name: "Depreciation Expense",
            entry_type: "Debit",
            debit_amount: 1200,
            credit_amount: 0,
          },
          {
            ledger_id: 31,
            ledger_name: "Accumulated Depreciation",
            entry_type: "Credit",
            debit_amount: 0,
            credit_amount: 1200,
          },
        ],
      };

      const snapshot = buildSavedVoucherPrintSnapshot(voucher, baseProfile);

      expect(snapshot).toMatchObject({
        documentTitle: "Journal Voucher",
        numberLabel: "Journal Voucher No",
        invoiceNo: "JV-2026-0005",
        customerName: "",
        terms: "Month-end depreciation",
        subtotal: 1200,
        total: 1200,
      });
      expect(snapshot.partyLabel).toBeUndefined();
      expect(snapshot.items[0].description).toBe("Dr");
      expect(snapshot.items[1].description).toBe("Cr");
    });

    it("builds snapshot for Contra Voucher and preserves reversed status", () => {
      const voucher: AccountingVoucherRecord = {
        id: 104,
        voucher_no: "CV-2026-0012",
        voucher_type: "contra",
        voucher_date: "2026-10-18",
        narration: "Cash withdrawal from bank",
        debit_total: 2000,
        credit_total: 2000,
        grand_total: 2000,
        status: "reversed",
        is_system_generated: false,
        is_reversal: false,
        lines: [
          {
            ledger_id: 2,
            ledger_name: "Main Cash",
            entry_type: "Debit",
            debit_amount: 2000,
            credit_amount: 0,
          },
          {
            ledger_id: 10,
            ledger_name: "Bank Account",
            entry_type: "Credit",
            debit_amount: 0,
            credit_amount: 2000,
          },
        ],
      };

      const snapshot = buildSavedVoucherPrintSnapshot(voucher, baseProfile);

      expect(snapshot).toMatchObject({
        documentTitle: "Contra Voucher",
        numberLabel: "Contra Voucher No",
        invoiceNo: "CV-2026-0012",
        customerName: "",
        documentStatus: "reversed",
        total: 2000,
      });
      expect(snapshot.partyLabel).toBeUndefined();
    });
  });
});
