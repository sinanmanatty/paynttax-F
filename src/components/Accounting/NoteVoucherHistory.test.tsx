// Reprint of saved Credit / Debit Notes: read-only, goes through openPrintForm.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const openPrintForm = vi.fn();
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm }) }));
let printSettings: Record<string, unknown> = { printMode: "regular", askPrinterType: true };
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: printSettings, saveStatus: "idle" }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: () => Promise.resolve({ companyName: "Acme", companyAddress: "", companyPhone: "", trn: "", currencySymbol: "INR", country: null }),
}));
const getAllCreditNotes = vi.fn();
const getAllDebitNotes = vi.fn();
vi.mock("../../services/billing/creditNoteService", () => ({ getAllCreditNotes: () => getAllCreditNotes() }));
vi.mock("../../services/inventory/debitNoteService", () => ({ getAllDebitNotes: () => getAllDebitNotes() }));
vi.mock("../../services/billing/salesReturnService", () => ({
  getAllSalesReturns: () => Promise.resolve({ data: { data: [{ id: 5, return_no: "SR-0007", customer_name: "Ameen" }] } }),
}));
vi.mock("../../services/inventory/purchaseReturnService", () => ({
  getAllPurchaseReturns: () => Promise.resolve({ data: { data: [] } }),
}));

import NoteVoucherHistory from "./NoteVoucherHistory";

afterEach(() => {
  printSettings = { printMode: "regular", askPrinterType: true };
  cleanup();
  openPrintForm.mockReset();
});

const note = (over = {}) => ({
  id: 1, voucher_no: "CN-0001", voucher_date: "2026-10-03T08:30:00Z", currency: "AED", ref_inv_no: "INV-1",
  narration: null, payment_mode: "CREDIT", source_type: "sales_return", source_id: 5, grand_total: 10, status: "cancelled",
  lines: [{ debit_credit: "Credit", ledger_name: "Ameen", narration: null, debit_amount: 0, credit_amount: 10 }], ...over,
});

describe("NoteVoucherHistory", () => {
  it("lists saved notes incl. cancelled and reprints through the dialog with the chosen mode", async () => {
    getAllCreditNotes.mockResolvedValue({ data: { data: [note()] } });
    render(<NoteVoucherHistory kind="credit" />);
    await screen.findByText("CN-0001");
    expect(screen.getByText("cancelled")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Print CN-0001"));
    fireEvent.click(screen.getByText("Thermal Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("sales_return");
    expect(data).toMatchObject({
      invoiceNo: "CN-0001", documentTitle: "Credit Note", documentStatus: "cancelled",
      customerName: "Ameen", total: 10, currencySymbol: "AED", _printMode: "thermal",
    });
  });

  it("debit notes reprint as purchase_return", async () => {
    getAllDebitNotes.mockResolvedValue({ data: { data: [note({ id: 2, voucher_no: "DN-0001", source_id: null, status: "posted",
      lines: [{ debit_credit: "Debit", ledger_name: "Kerala Tech", narration: null, debit_amount: 10, credit_amount: 0 }] })] } });
    render(<NoteVoucherHistory kind="debit" />);
    await screen.findByText("DN-0001");
    fireEvent.click(screen.getByLabelText("Print DN-0001"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalled());
    expect(openPrintForm.mock.calls[0][0]).toBe("purchase_return");
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ partyLabel: "Supplier", customerName: "Kerala Tech", documentTitle: "Debit Note" });
  });

  it("shows an empty state when there are no notes", async () => {
    getAllCreditNotes.mockResolvedValue({ data: { data: [] } });
    render(<NoteVoucherHistory kind="credit" />);
    await screen.findByText("No saved notes");
  });

  it("askPrinterType ON shows the chooser and does not print until a type is picked", async () => {
    getAllCreditNotes.mockResolvedValue({ data: { data: [note()] } });
    render(<NoteVoucherHistory kind="credit" />);
    await screen.findByText("CN-0001");
    fireEvent.click(screen.getByLabelText("Print CN-0001"));
    expect(await screen.findByText("Select Printer Type")).toBeTruthy();
    expect(openPrintForm).not.toHaveBeenCalled();
  });

  it("askPrinterType OFF skips the chooser and prints with the saved default mode", async () => {
    printSettings = { printMode: "dot_matrix", askPrinterType: false };
    getAllCreditNotes.mockResolvedValue({ data: { data: [note()] } });
    render(<NoteVoucherHistory kind="credit" />);
    await screen.findByText("CN-0001");
    fireEvent.click(screen.getByLabelText("Print CN-0001"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Select Printer Type")).toBeNull();
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ _printMode: "dot_matrix", invoiceNo: "CN-0001" });
  });
});
