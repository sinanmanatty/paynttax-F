import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const openPrintForm = vi.fn();
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm }) }));

let printSettings: Record<string, unknown> = { printMode: "regular", askPrinterType: true };
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: printSettings, saveStatus: "idle" }),
}));

vi.mock("../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: () =>
    Promise.resolve({
      companyName: "Acme Corp",
      companyAddress: "123 Business Way",
      companyPhone: "+971 4 000 0000",
      trn: "123456789",
      currencySymbol: "INR",
      country: "India",
    }),
}));

const getAccountingVouchers = vi.fn();
const cancelAccountingVoucher = vi.fn();
const getAccountingVoucherById = vi.fn();
vi.mock("../../services/accounting/voucherService", () => ({
  getAccountingVouchers: (type?: string) => getAccountingVouchers(type),
  cancelAccountingVoucher: (id: number) => cancelAccountingVoucher(id),
  getAccountingVoucherById: (id: number) => getAccountingVoucherById(id),
}));

vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => Promise.resolve({ data: { data: [] } }),
}));

import AccountingVoucherHistory from "./AccountingVoucherHistory";

afterEach(() => {
  printSettings = { printMode: "regular", askPrinterType: true };
  cleanup();
  openPrintForm.mockReset();
  getAccountingVouchers.mockReset();
  cancelAccountingVoucher.mockReset();
  getAccountingVoucherById.mockReset();
});

const sampleVoucher = (over = {}) => ({
  id: 1,
  voucher_no: "PV-0001",
  voucher_type: "payment",
  voucher_date: "2026-10-15T10:00:00Z",
  currency: "INR",
  ref_no: "REF-101",
  narration: "Office supplies payment",
  payment_mode: "CASH",
  grand_total: 750,
  debit_total: 750,
  credit_total: 750,
  status: "posted",
  lines: [
    {
      id: 1,
      ledger_id: 11,
      ledger_name: "Vendor Alpha",
      entry_type: "Debit",
      debit_amount: 750,
      credit_amount: 0,
      narration: "Stationery bill",
    },
    {
      id: 2,
      ledger_id: 12,
      ledger_name: "Cash",
      entry_type: "Credit",
      debit_amount: 0,
      credit_amount: 750,
      narration: null,
    },
  ],
  ...over,
});

describe("AccountingVoucherHistory", () => {
  it("renders table rows, status badge and triggers reprint through PrinterTypeDialog", async () => {
    getAccountingVouchers.mockResolvedValue({ data: { data: [sampleVoucher()] } });

    render(<AccountingVoucherHistory voucherType="payment" />);

    await screen.findByText("PV-0001");
    expect(screen.getByText("Vendor Alpha")).toBeTruthy();
    expect(screen.getByText("Cash")).toBeTruthy();
    expect(screen.getByText(/posted/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Print PV-0001"));
    expect(await screen.findByText("Select Printer Type")).toBeTruthy();

    fireEvent.click(screen.getByText("Thermal Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));

    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("voucher");
    expect(data).toMatchObject({
      documentTitle: "Payment Voucher",
      numberLabel: "Payment Voucher No",
      invoiceNo: "PV-0001",
      partyLabel: "Supplier",
      customerName: "Vendor Alpha",
      total: 750,
      currencySymbol: "INR",
      _printMode: "thermal",
    });
  });

  it("skips dialog and reprints directly when askPrinterType is false", async () => {
    printSettings = { printMode: "dot_matrix", askPrinterType: false };
    getAccountingVouchers.mockResolvedValue({ data: { data: [sampleVoucher()] } });

    render(<AccountingVoucherHistory voucherType="payment" />);

    await screen.findByText("PV-0001");
    fireEvent.click(screen.getByLabelText("Print PV-0001"));

    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Select Printer Type")).toBeNull();

    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("voucher");
    expect(data).toMatchObject({
      invoiceNo: "PV-0001",
      _printMode: "dot_matrix",
    });
  });

  it("displays empty state when no vouchers exist", async () => {
    getAccountingVouchers.mockResolvedValue({ data: { data: [] } });

    render(<AccountingVoucherHistory voucherType="journal" />);

    expect(await screen.findByText("No saved vouchers")).toBeTruthy();
  });

  it("does NOT render Cancel button on Journal, Receipt, or Payment histories", async () => {
    getAccountingVouchers.mockResolvedValue({ data: { data: [sampleVoucher()] } });

    // Payment history: Print present, Cancel ABSENT
    const r1 = render(<AccountingVoucherHistory voucherType="payment" />);
    await screen.findByText("PV-0001");
    expect(screen.getByLabelText("Print PV-0001")).toBeTruthy();
    expect(screen.queryByText("Cancel")).toBeNull();
    r1.unmount();

    // Receipt history: Print present, Cancel ABSENT
    getAccountingVouchers.mockResolvedValue({
      data: {
        data: [
          sampleVoucher({
            id: 2,
            voucher_no: "RV-0001",
            voucher_type: "receipt",
          }),
        ],
      },
    });
    const r2 = render(<AccountingVoucherHistory voucherType="receipt" />);
    await screen.findByText("RV-0001");
    expect(screen.getByLabelText("Print RV-0001")).toBeTruthy();
    expect(screen.queryByText("Cancel")).toBeNull();
    r2.unmount();

    // Journal history: Print present, Cancel ABSENT
    getAccountingVouchers.mockResolvedValue({
      data: {
        data: [
          sampleVoucher({
            id: 3,
            voucher_no: "JV-0001",
            voucher_type: "journal",
          }),
        ],
      },
    });
    const r3 = render(<AccountingVoucherHistory voucherType="journal" />);
    await screen.findByText("JV-0001");
    expect(screen.getByLabelText("Print JV-0001")).toBeTruthy();
    expect(screen.queryByText("Cancel")).toBeNull();
    r3.unmount();
  });

  it("preserves Contra cancellation button and handles reversal via popup", async () => {
    getAccountingVouchers.mockResolvedValue({
      data: {
        data: [
          sampleVoucher({
            id: 10,
            voucher_no: "CV-0001",
            voucher_type: "contra",
          }),
        ],
      },
    });
    cancelAccountingVoucher.mockResolvedValue({ data: { success: true } });

    render(<AccountingVoucherHistory voucherType="contra" />);

    await screen.findByText("CV-0001");
    // Contra history DOES expose Cancel
    const cancelBtn = screen.getByText("Cancel");
    expect(cancelBtn).toBeTruthy();

    fireEvent.click(cancelBtn);

    expect(await screen.findByText("Cancel Voucher")).toBeTruthy();
    fireEvent.click(screen.getByText("Yes"));

    await waitFor(() => {
      expect(cancelAccountingVoucher).toHaveBeenCalledWith(10);
    });
  });

  it("suppresses Cancel button on Contra history when voucher is already reversed", async () => {
    getAccountingVouchers.mockResolvedValue({
      data: {
        data: [
          sampleVoucher({
            id: 11,
            voucher_no: "CV-0002",
            voucher_type: "contra",
            status: "reversed",
          }),
        ],
      },
    });

    render(<AccountingVoucherHistory voucherType="contra" />);

    await screen.findByText("CV-0002");
    expect(screen.getByText("Reversed")).toBeTruthy();
    expect(screen.queryByText("Cancel")).toBeNull();

    // Print button should remain available
    expect(screen.getByLabelText("Print CV-0002")).toBeTruthy();
  });
});
