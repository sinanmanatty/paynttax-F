import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const baseSettings = {
  printMode: "regular",
  categoryTemplates: {} as Record<string, string | null>,
  selectedTemplate: null,
  invoiceTemplate: "classic",
  designerSettings: null,
  thermalReceiptWidth: "80mm",
  thermalFontSize: "normal",
};
let currentSettings: Record<string, unknown> = baseSettings;
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: currentSettings, saveStatus: "idle" }),
}));
vi.mock("../../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getPrintTemplate: vi.fn(() => Promise.reject(new Error("none"))),
}));

import AccountingVoucherPrintTemplate from "./AccountingVoucherPrintTemplate";
import PrintRenderer from "../../renderer/PrintRenderer";

afterEach(() => {
  cleanup();
  currentSettings = baseSettings;
});

const baseCompany = {
  companyName: "Acme Enterprises LLC",
  companyAddress: "Business Bay, Dubai, UAE",
  companyPhone: "+971 4 123 4567",
  trn: "100200300400003",
  country: "United Arab Emirates",
  currencySymbol: "AED",
};

describe("AccountingVoucherPrintTemplate", () => {
  it("renders Journal Voucher with Particulars, Debit and Credit, and NO invoice columns", () => {
    const journalData = {
      ...baseCompany,
      isVoucher: true,
      voucherType: "journal",
      documentTitle: "Journal Voucher",
      numberLabel: "Journal Voucher No",
      invoiceNo: "JV-2026-0001",
      invoiceDate: "2026-10-15",
      terms: "Month-end adjustment",
      totalDebit: 4500,
      totalCredit: 4500,
      ledgerEntries: [
        {
          id: 1,
          ledgerName: "Rent Expense",
          entryType: "Debit" as const,
          debitAmount: 4500,
          creditAmount: 0,
          narration: "Office rent for Oct",
        },
        {
          id: 2,
          ledgerName: "Prepaid Rent",
          entryType: "Credit" as const,
          debitAmount: 0,
          creditAmount: 4500,
          narration: "Amortization",
        },
      ],
    };

    const { queryByText } = render(
      <AccountingVoucherPrintTemplate {...journalData} />,
    );

    // Verify voucher title and numbers
    expect(screen.getByRole("heading", { name: /journal voucher/i })).toBeTruthy();
    expect(screen.getByText("JV-2026-0001")).toBeTruthy();
    expect(screen.getByText("2026-10-15")).toBeTruthy();

    // Verify accounting columns: Particulars | Debit | Credit
    expect(screen.getByText("Particulars")).toBeTruthy();
    expect(screen.getByText(/Debit \(AED\)/i)).toBeTruthy();
    expect(screen.getByText(/Credit \(AED\)/i)).toBeTruthy();

    // Verify entries
    expect(screen.getByText("Rent Expense")).toBeTruthy();
    expect(screen.getByText("Office rent for Oct")).toBeTruthy();
    expect(screen.getByText("Prepaid Rent")).toBeTruthy();
    expect(screen.getByText("Amortization")).toBeTruthy();

    // Verify Debit and Credit values appear in separate columns
    expect(screen.getAllByText("4,500.00").length).toBeGreaterThanOrEqual(2);

    // NO invoice-specific columns or labels
    expect(queryByText("Qty")).toBeNull();
    expect(queryByText("Rate")).toBeNull();
    expect(queryByText("Tax %")).toBeNull();
    expect(queryByText("Subtotal")).toBeNull();
    expect(queryByText("Discount")).toBeNull();

    // No inferred customer/supplier or fake payment mode for Journal
    expect(queryByText("Customer:")).toBeNull();
    expect(queryByText("Supplier:")).toBeNull();
    expect(queryByText("Bill To")).toBeNull();
    expect(queryByText(/Payment Mode:\s*CASH/i)).toBeNull();

    // Signatures
    expect(screen.getByText("Prepared By")).toBeTruthy();
    expect(screen.getByText("Verified By")).toBeTruthy();
    expect(screen.getByText("Authorized Signature")).toBeTruthy();
  });

  it("renders Receipt Voucher layout with received-from party and receiving cash/bank ledger", () => {
    const receiptData = {
      ...baseCompany,
      isVoucher: true,
      voucherType: "receipt",
      documentTitle: "Receipt Voucher",
      numberLabel: "Receipt Voucher No",
      invoiceNo: "RV-2026-0042",
      invoiceDate: "2026-10-16",
      customerName: "Global Tech Solutions",
      receivingAccount: "Emirates NBD Current Account",
      paymentMode: "CHEQUE",
      referenceNo: "Cheque #889900",
      totalDebit: 10000,
      totalCredit: 10000,
      ledgerEntries: [
        {
          id: 1,
          ledgerName: "Emirates NBD Current Account",
          entryType: "Debit" as const,
          debitAmount: 10000,
          creditAmount: 0,
          narration: "Cheque deposited",
        },
        {
          id: 2,
          ledgerName: "Global Tech Solutions",
          entryType: "Credit" as const,
          debitAmount: 0,
          creditAmount: 10000,
          narration: "Invoice INV-0091 settlement",
        },
      ],
    };

    render(<AccountingVoucherPrintTemplate {...receiptData} />);

    expect(screen.getByRole("heading", { name: /receipt voucher/i })).toBeTruthy();
    expect(screen.getByText("RV-2026-0042")).toBeTruthy();
    expect(screen.getAllByText("Global Tech Solutions").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Emirates NBD Current Account").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Cheque #889900/).length).toBeGreaterThanOrEqual(1);

    // Both Dr and Cr entries preserved
    expect(screen.getByText("Cheque deposited")).toBeTruthy();
    expect(screen.getByText("Invoice INV-0091 settlement")).toBeTruthy();
  });

  it("renders Payment Voucher layout with paid-to party and payment cash/bank ledger", () => {
    const paymentData = {
      ...baseCompany,
      isVoucher: true,
      voucherType: "payment",
      documentTitle: "Payment Voucher",
      numberLabel: "Payment Voucher No",
      invoiceNo: "PV-2026-0088",
      invoiceDate: "2026-10-17",
      customerName: "Stationery Mart",
      payingAccount: "Main Cash",
      paymentMode: "CASH",
      totalDebit: 750,
      totalCredit: 750,
      ledgerEntries: [
        {
          id: 1,
          ledgerName: "Stationery Mart",
          entryType: "Debit" as const,
          debitAmount: 750,
          creditAmount: 0,
          narration: "Office supplies",
        },
        {
          id: 2,
          ledgerName: "Main Cash",
          entryType: "Credit" as const,
          debitAmount: 0,
          creditAmount: 750,
          narration: "Cash payment",
        },
      ],
    };

    render(<AccountingVoucherPrintTemplate {...paymentData} />);

    expect(screen.getByRole("heading", { name: /payment voucher/i })).toBeTruthy();
    expect(screen.getByText("PV-2026-0088")).toBeTruthy();
    expect(screen.getAllByText("Stationery Mart").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Main Cash").length).toBeGreaterThanOrEqual(1);
  });

  it("renders Contra Voucher layout with source and destination accounts without inferring customer/supplier", () => {
    const contraData = {
      ...baseCompany,
      isVoucher: true,
      voucherType: "contra",
      documentTitle: "Contra Voucher",
      numberLabel: "Contra Voucher No",
      invoiceNo: "CV-2026-0010",
      invoiceDate: "2026-10-18",
      sourceAccount: "Emirates NBD",
      destinationAccount: "Petty Cash",
      totalDebit: 3000,
      totalCredit: 3000,
      ledgerEntries: [
        {
          id: 1,
          ledgerName: "Petty Cash",
          entryType: "Debit" as const,
          debitAmount: 3000,
          creditAmount: 0,
          narration: "ATM cash withdrawal",
        },
        {
          id: 2,
          ledgerName: "Emirates NBD",
          entryType: "Credit" as const,
          debitAmount: 0,
          creditAmount: 3000,
        },
      ],
    };

    const { queryByText } = render(
      <AccountingVoucherPrintTemplate {...contraData} />,
    );

    expect(screen.getByRole("heading", { name: /contra voucher/i })).toBeTruthy();
    expect(screen.getByText("CV-2026-0010")).toBeTruthy();
    expect(screen.getAllByText("Petty Cash").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Emirates NBD").length).toBeGreaterThanOrEqual(1);

    // Does NOT infer customer or supplier
    expect(queryByText("Customer")).toBeNull();
    expect(queryByText("Supplier")).toBeNull();
    expect(queryByText("Bill To")).toBeNull();
  });

  describe("Reversal / Cancellation Presentation in PrintRenderer", () => {
    it("distinguishes REVERSED from CANCELLED when status is reversed", () => {
      const voucherData = {
        ...baseCompany,
        isVoucher: true,
        voucherType: "payment",
        invoiceNo: "PV-REV-01",
        documentStatus: "reversed",
        ledgerEntries: [],
      };

      render(<PrintRenderer printType="voucher" printData={voucherData} />);

      const banner = screen.getByTestId("cancelled-banner");
      expect(banner.textContent).toBe("REVERSED");
    });

    it("displays CANCELLED when documentStatus is cancelled", () => {
      const voucherData = {
        ...baseCompany,
        isVoucher: true,
        voucherType: "payment",
        invoiceNo: "PV-CANC-01",
        documentStatus: "cancelled",
        ledgerEntries: [],
      };

      render(<PrintRenderer printType="voucher" printData={voucherData} />);

      const banner = screen.getByTestId("cancelled-banner");
      expect(banner.textContent).toBe("CANCELLED");
    });

    it("does not display any banner when status is posted", () => {
      const voucherData = {
        ...baseCompany,
        isVoucher: true,
        voucherType: "payment",
        invoiceNo: "PV-OK-01",
        documentStatus: "posted",
        ledgerEntries: [],
      };

      render(<PrintRenderer printType="voucher" printData={voucherData} />);

      expect(screen.queryByTestId("cancelled-banner")).toBeNull();
    });
  });
});
