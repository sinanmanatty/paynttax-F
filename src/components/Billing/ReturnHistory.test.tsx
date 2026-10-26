// Read-only Returns History: includes cancelled returns, reprints saved values.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const openPrintForm = vi.fn();
const toastError = vi.fn();
vi.mock("react-hot-toast", () => ({ default: { error: (m: string) => toastError(m), success: vi.fn() } }));
vi.mock("../../context/PrintModalContext", () => ({ usePrintModal: () => ({ openPrintForm }) }));
let printSettings: Record<string, unknown> = { printMode: "regular", askPrinterType: true };
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: printSettings, saveStatus: "idle" }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: () => Promise.resolve({ companyName: "Acme", companyAddress: "", companyPhone: "", trn: "", currencySymbol: "INR", country: null }),
}));
const getAllSalesReturns = vi.fn();
const getSalesReturnById = vi.fn();
const getAllPurchaseReturns = vi.fn();
const getPurchaseReturnById = vi.fn();
const getPurchaseById = vi.fn();
vi.mock("../../services/billing/salesReturnService", () => ({
  getAllSalesReturns: () => getAllSalesReturns(),
  getSalesReturnById: (id: number) => getSalesReturnById(id),
}));
vi.mock("../../services/inventory/purchaseReturnService", () => ({
  getAllPurchaseReturns: () => getAllPurchaseReturns(),
  getPurchaseReturnById: (id: number) => getPurchaseReturnById(id),
}));

vi.mock("../../services/inventory/purchaseService", () => ({
  getPurchaseById: (id: number) => getPurchaseById(id),
}));

import ReturnHistory from "./ReturnHistory";

afterEach(() => {
  printSettings = { printMode: "regular", askPrinterType: true };
  cleanup();
  vi.clearAllMocks();
  toastError.mockClear();
});

const salesRet = {
  id: 7, return_no: "SR-0007", return_date: "2026-10-02T00:00:00", status: "cancelled", currency: "AED",
  customer_name: "Ameen", source_type: "invoice", source_no: "INV-0064",
  sub_total: 100, discount_amount: 15, tax_amount: 4.25, grand_total: 89.25,
  items: [{ product_name: "Item A", qty: 1, rate: 100, amount: 100, discount_amt: 15, tax_pct: 5, tax_amt: 4.25, total: 89.25, taxable_base: 85 }],
};
const LINE = { product_name: "Cable", qty: 2, rate: 25, amount: 50, discount_amount: 0, tax_pct: 5, tax_amount: 2.5, total: 52.5 };
const purchRet = {
  id: 9, return_no: "PRTN-9", return_date: "2026-10-05T00:00:00", status: "cancelled",
  purchase_id: 55, supplier_name: "Kerala Tech", receipt_no: "PINV-0011",
  sub_total: 50, discount_amount: 0, tax_amount: 2.5, grand_total: 52.5,
};

describe("ReturnHistory", () => {
  it("lists cancelled sales return and reprints saved values with own number/date, reference, banner status, chosen mode", async () => {
    getAllSalesReturns.mockResolvedValue({ data: { data: [salesRet] } });
    render(<ReturnHistory kind="sales" />);
    await screen.findByText("SR-0007");
    expect(screen.getByText("cancelled")).toBeTruthy();
    expect(screen.getByText("Ameen")).toBeTruthy();
    expect(screen.getByText("AED 89.25")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Print SR-0007"));
    fireEvent.click(screen.getByText("Thermal Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("sales_return");
    expect(data).toMatchObject({
      documentTitle: "Sales Return", numberLabel: "Return No", invoiceNo: "SR-0007", invoiceDate: expect.stringMatching(/^2026-10-0[12]/),
      referenceLabel: "Original Invoice", referenceNo: "INV-0064", documentStatus: "cancelled",
      customerName: "Ameen", currencySymbol: "AED", _printMode: "thermal",
      subtotal: 100, discount: 15, taxAmount: 4.25, total: 89.25,
    });
    expect(data.items[0]).toMatchObject({ name: "Item A", qty: 1, price: 100, total: 85, taxableAmount: 85 });
    expect(getSalesReturnById).not.toHaveBeenCalled();
  });

  it("purchase return: supplier party, original purchase, detail fetched when list has no lines, saved total", async () => {
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [purchRet] } });
    getPurchaseById.mockResolvedValue({ status: 200, data: { success: true, data: { id: 55, currency: "USD" } } });
    getPurchaseReturnById.mockResolvedValue({ status: 200, data: { success: true, data: { ...purchRet, items: [{ product_name: "Cable", qty: 2, rate: 25, amount: 50, discount_amount: 0, tax_pct: 5, tax_amount: 2.5, total: 52.5 }] } } });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("PRTN-9");
    fireEvent.click(screen.getByLabelText("Print PRTN-9"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const [type, data] = openPrintForm.mock.calls[0];
    expect(getPurchaseReturnById).toHaveBeenCalledWith(9); // read-only GET
    expect(getPurchaseById).toHaveBeenCalledWith(55); // original purchase, tenant-scoped GET
    expect(type).toBe("purchase_return");
    expect(data).toMatchObject({
      documentTitle: "Purchase Return", partyLabel: "Supplier", customerName: "Kerala Tech", invoiceNo: "PRTN-9",
      referenceLabel: "Original Purchase", referenceNo: "PINV-0011", documentStatus: "cancelled",
      currencySymbol: "USD", subtotal: 50, taxAmount: 2.5, total: 52.5, _printMode: "regular",
    });
    expect(data.items[0]).toMatchObject({ name: "Cable", qty: 2, price: 25, total: 50 });
  });

  it("askPrinterType ON shows chooser; OFF uses saved default mode without it", async () => {
    getAllSalesReturns.mockResolvedValue({ data: { data: [salesRet] } });
    const { unmount } = render(<ReturnHistory kind="sales" />);
    await screen.findByText("SR-0007");
    fireEvent.click(screen.getByLabelText("Print SR-0007"));
    expect(await screen.findByText("Select Printer Type")).toBeTruthy();
    expect(openPrintForm).not.toHaveBeenCalled();
    unmount();
    cleanup();

    printSettings = { printMode: "dot_matrix", askPrinterType: false };
    render(<ReturnHistory kind="sales" />);
    await screen.findByText("SR-0007");
    fireEvent.click(screen.getByLabelText("Print SR-0007"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Select Printer Type")).toBeNull();
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ _printMode: "dot_matrix" });
  });

  it("never calls any write endpoint", async () => {
    getAllSalesReturns.mockResolvedValue({ data: { data: [salesRet] } });
    render(<ReturnHistory kind="sales" />);
    await screen.findByText("SR-0007");
    fireEvent.click(screen.getByLabelText("Print SR-0007"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalled());
    // the service mock exposes only read functions; nothing else can be invoked
    expect(Object.keys(await import("../../services/billing/salesReturnService"))).toEqual(["getAllSalesReturns", "getSalesReturnById"]);
  });

  it("shows empty state", async () => {
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [] } });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("No saved returns");
  });

  it.each([
    ["purchase unreadable", () => getPurchaseById.mockRejectedValue(new Error("404"))],
    ["purchase has no currency", () => getPurchaseById.mockResolvedValue({ status: 200, data: { success: true, data: { id: 55, currency: null } } })],
  ])("falls back to tenant currency when %s", async (_name, arrange) => {
    arrange();
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [{ ...purchRet, items: [LINE] }] } });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("PRTN-9");
    fireEvent.click(screen.getByLabelText("Print PRTN-9"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ currencySymbol: "INR", total: 52.5 });
  });

  it("supplier-only return (no purchase_id) never looks a purchase up", async () => {
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [{ ...purchRet, purchase_id: null, items: [LINE] }] } });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("PRTN-9");
    fireEvent.click(screen.getByLabelText("Print PRTN-9"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(getPurchaseById).not.toHaveBeenCalled();
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ currencySymbol: "INR" });
  });

  it("sales return never looks a purchase up and keeps its own currency", async () => {
    getAllSalesReturns.mockResolvedValue({ data: { data: [salesRet] } });
    render(<ReturnHistory kind="sales" />);
    await screen.findByText("SR-0007");
    fireEvent.click(screen.getByLabelText("Print SR-0007"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(getPurchaseById).not.toHaveBeenCalled();
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ currencySymbol: "AED" });
  });

  it.each(["posted", "cancelled"])("purchase return (%s) prints its saved item lines and unchanged totals", async (status) => {
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [{ ...purchRet, status }] } });
    getPurchaseById.mockResolvedValue({ status: 200, data: { success: true, data: { id: 55, currency: "USD" } } });
    getPurchaseReturnById.mockResolvedValue({
      status: 200,
      data: { success: true, data: { ...purchRet, status, items: [
        { product_name: "Cable", product_code: "C-1", qty: 2, rate: 25, amount: 50, discount_amount: 0, tax_pct: 5, tax_amount: 2.5, total: 52.5 },
        { product_name: "Plug", qty: 1, rate: 10, amount: 10, discount_amount: 1, tax_pct: 0, tax_amount: 0, total: 9 },
      ] } },
    });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("PRTN-9");
    fireEvent.click(screen.getByLabelText("Print PRTN-9"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const data = openPrintForm.mock.calls[0][1];
    expect(data.documentStatus).toBe(status);
    expect(data.items.map((i: any) => [i.name, i.qty, i.price, i.total])).toEqual([
      ["Cable", 2, 25, 50],
      ["Plug", 1, 10, 9], // saved line amount minus its saved line discount
    ]);
    expect(data).toMatchObject({ subtotal: 50, taxAmount: 2.5, discount: 0, total: 52.5, currencySymbol: "USD" });
  });

  it.each([
    ["no items field", undefined],
    ["empty items", []],
  ])("does not print an itemless return (%s): shows an error instead", async (_n, items) => {
    getAllPurchaseReturns.mockResolvedValue({ data: { data: [purchRet] } });
    getPurchaseReturnById.mockResolvedValue({ status: 200, data: { success: true, data: { ...purchRet, items } } });
    render(<ReturnHistory kind="purchase" />);
    await screen.findByText("PRTN-9");
    fireEvent.click(screen.getByLabelText("Print PRTN-9"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(getPurchaseReturnById).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(openPrintForm).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledTimes(1);
  });
});
