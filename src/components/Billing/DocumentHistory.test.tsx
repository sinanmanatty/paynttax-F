// Read-only saved-document history: SO / PO / Quotation / DN / Proforma.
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
const list = vi.fn();
const detail = vi.fn();
vi.mock("../../services/billing/salesOrderService", () => ({ getAllSalesOrders: () => list("sales_order"), getSalesOrderById: (id: number) => detail("sales_order", id) }));
vi.mock("../../services/billing/quotationService", () => ({ getAllQuotations: () => list("quotation"), getQuotationById: (id: number) => detail("quotation", id) }));
vi.mock("../../services/billing/deliveryNoteService", () => ({ getAllDeliveryNotes: () => list("delivery_note"), getDeliveryNoteById: (id: number) => detail("delivery_note", id) }));
vi.mock("../../services/billing/proformaInvoiceService", () => ({ getAllProformas: () => list("proforma_invoice"), getProformaById: (id: number) => detail("proforma_invoice", id) }));
vi.mock("../../services/inventory/purchaseOrderService", () => ({ getAllPurchaseOrders: () => list("purchase_order"), getPurchaseOrderById: (id: number) => detail("purchase_order", id) }));

import DocumentHistory from "./DocumentHistory";

afterEach(() => {
  printSettings = { printMode: "regular", askPrinterType: true };
  cleanup();
  vi.clearAllMocks();
});

const item = { product_name: "Cable", specification: "1m", qty: 2, rate: 50, amount: 100, discount_amt: 10, tax_pct: 5, tax_amt: 4.5 };
const totals = { sub_total: 100, discount_amount: 10, tax_amount: 4.5, grand_total: 94.5, currency: "AED", status: "cancelled", items: [item] };

const CASES = [
  { kind: "sales_order", no: "SO-1", rec: { id: 1, order_no: "SO-1", order_date: "2026-10-02T00:00:00", customer_name: "Ameen", quotation_no: "QT-5", ...totals }, title: "Sales Order", ref: { referenceLabel: "Quotation", referenceNo: "QT-5" } },
  { kind: "quotation", no: "QT-5", rec: { id: 2, quotation_no: "QT-5", quotation_date: "2026-10-02T00:00:00", customer_name: "Ameen", ...totals }, title: "Quotation", ref: {} },
  { kind: "delivery_note", no: "DN-3", rec: { id: 3, note_no: "DN-3", note_date: "2026-10-02T00:00:00", customer_name: "Ameen", source_type: "sales_order", source_nos: ["SO-1", "SO-2"], ...totals }, title: "Delivery Note", ref: { referenceLabel: "Sales Order", referenceNo: "SO-1, SO-2" } },
  { kind: "proforma_invoice", no: "PF-4", rec: { id: 4, proforma_no: "PF-4", proforma_date: "2026-10-02T00:00:00", customer_name: "Ameen", ...totals }, title: "Proforma Invoice", ref: {} },
  { kind: "purchase_order", no: "PO-6", rec: { id: 6, order_no: "PO-6", order_date: "2026-10-02T00:00:00", delivery_date: "2026-10-09T00:00:00", supplier_name: "Kerala Tech", ...totals }, title: "Purchase Order", ref: {} },
] as const;

describe("DocumentHistory", () => {
  for (const c of CASES) {
    it(`${c.kind}: lists cancelled doc and reprints saved values`, async () => {
      list.mockResolvedValue({ data: { data: [c.rec] } });
      render(<DocumentHistory kind={c.kind} />);
      await screen.findByText(c.no);
      expect(screen.getByText("cancelled")).toBeTruthy();
      expect(screen.getByText("AED 94.50")).toBeTruthy();
      fireEvent.click(screen.getByLabelText(`Print ${c.no}`));
      fireEvent.click(screen.getByText("Thermal Print"));
      await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
      const [type, data] = openPrintForm.mock.calls[0];
      expect(type).toBe(c.kind);
      expect(data).toMatchObject({
        documentTitle: c.title, invoiceNo: c.no, documentStatus: "cancelled", currencySymbol: "AED",
        subtotal: 100, discount: 10, taxAmount: 4.5, total: 94.5, _printMode: "thermal", ...c.ref,
      });
      expect(data.customerName).toBe(c.kind === "purchase_order" ? "Kerala Tech" : "Ameen");
      if (c.kind === "purchase_order") expect(data.partyLabel).toBe("Supplier");
      expect(data.items[0]).toMatchObject({ name: "Cable", description: "1m", qty: 2, price: 50, tax: 5, total: 90 });
      expect(detail).not.toHaveBeenCalled();
    });
  }

  it("fetches the tenant-scoped detail when the list carries no lines; refuses to print itemless documents", async () => {
    const noItems = { ...CASES[0].rec, items: undefined };
    list.mockResolvedValue({ data: { data: [noItems] } });
    detail.mockResolvedValue({ status: 200, data: { success: true, data: { ...noItems, items: [item] } } });
    render(<DocumentHistory kind="sales_order" />);
    await screen.findByText("SO-1");
    fireEvent.click(screen.getByLabelText("Print SO-1"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(detail).toHaveBeenCalledWith("sales_order", 1);

    openPrintForm.mockClear();
    detail.mockResolvedValue({ status: 200, data: { success: true, data: { ...noItems, items: [] } } });
    fireEvent.click(screen.getByLabelText("Print SO-1"));
    fireEvent.click(screen.getByText("A4 Print"));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(openPrintForm).not.toHaveBeenCalled();
  });

  it("askPrinterType OFF uses saved default mode without chooser", async () => {
    printSettings = { printMode: "dot_matrix", askPrinterType: false };
    list.mockResolvedValue({ data: { data: [CASES[1].rec] } });
    render(<DocumentHistory kind="quotation" />);
    await screen.findByText("QT-5");
    fireEvent.click(screen.getByLabelText("Print QT-5"));
    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("Select Printer Type")).toBeNull();
    expect(openPrintForm.mock.calls[0][1]).toMatchObject({ _printMode: "dot_matrix" });
  });
});
