// Saved-bill reprint from Restaurant POS: InvoiceHistoryModal with the
// restaurant snapshot builder. Read-only -- the mocked invoice service has no
// write functions, so any create/update/cancel call would throw.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const openPrintForm = vi.fn();
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm }),
}));
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: { printMode: "thermal", askPrinterType: true },
    saveStatus: "idle",
  }),
}));
vi.mock("../../utils/printCompanyProfile", () => ({
  createBasePrintSnapshot: async (b: Record<string, unknown>) => ({
    ...b,
    companyName: "Spice Garden",
    companyAddress: "",
    companyPhone: "",
    trn: "",
    currencySymbol: "INR",
    country: "India",
  }),
}));

const getAllInvoices = vi.fn();
const getInvoiceById = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({
  getAllInvoices: (p: unknown) => getAllInvoices(p),
  getInvoiceById: (id: number) => getInvoiceById(id),
}));
vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => Promise.resolve({ data: { data: [] } }),
}));

import InvoiceHistoryModal from "./InvoiceHistoryModal";
import { buildRestaurantBillPrintSnapshot, isRestaurantInvoice } from "../../utils/restaurantBillPrint";

afterEach(() => {
  cleanup();
  openPrintForm.mockReset();
  getAllInvoices.mockReset();
  getInvoiceById.mockReset();
});

const row = { id: 7, invoice_no: "INV-0007", invoice_date: "2026-10-27", customer_name: "Asha", payment_method: "MULTIPLE", grand_total: 470, status: "posted" };

describe("Restaurant POS saved-bill reprint", () => {
  it("reprints the saved invoice with order type, charge line and split payments", async () => {
    getAllInvoices.mockResolvedValueOnce({ data: { data: [row] } });
    getInvoiceById.mockResolvedValueOnce({
      data: {
        data: {
          ...row,
          currency: "INR",
          sub_total: 450,
          tax_amount: 20,
          discount_amount: 0,
          order_meta_json: { delivery_address: "44 Hill St" },
          payments: [
            { mode: "CASH", amount: 170, bank_id: null },
            { mode: "BANK", amount: 300, bank_id: 1 },
          ],
          items: [
            { id: 1, product_id: 1, product_name: "Biryani", qty: 2, rate: 200, total: 420, tax_pct: 5, tax_amt: 20, taxable_base: 400, discount_amt: 0, discount_pct: 0 },
            { id: 2, product_id: null, product_name: "Delivery Charge", qty: 1, rate: 50, total: 50, tax_pct: 0, tax_amt: 0, taxable_base: 50, discount_amt: 0, discount_pct: 0 },
          ],
        },
      },
    });

    render(
      <InvoiceHistoryModal open onClose={() => {}} buildSnapshot={buildRestaurantBillPrintSnapshot} />,
    );
    await screen.findByText("INV-0007");
    fireEvent.click(screen.getAllByRole("button", { name: /Print/i })[0]);
    await screen.findByText("Select Printer Type");
    fireEvent.click(screen.getByText("Thermal Print"));

    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("invoice");
    expect(data).toMatchObject({
      invoiceNo: "INV-0007",
      orderTypeLabel: "Delivery",
      deliveryAddress: "44 Hill St",
      paymentMode: "MULTIPLE",
      total: 470,
      _printMode: "thermal",
    });
    expect(data.items[1]).toMatchObject({ name: "Delivery Charge", total: 50, isCharge: false });
    expect(data.payments).toHaveLength(2);
    expect(getInvoiceById).toHaveBeenCalledWith(7);
  });

  it("restaurant filter hides non-KOT invoices; default (retail) lists everything", async () => {
    const rows = [
      { ...row, id: 1, invoice_no: "R-1", source_type: "kot" },
      { ...row, id: 2, invoice_no: "S-2", source_type: undefined },
    ];
    getAllInvoices.mockResolvedValue({ data: { data: rows } });

    const r = render(<InvoiceHistoryModal open onClose={() => {}} invoiceFilter={isRestaurantInvoice} />);
    await screen.findByText("R-1");
    expect(screen.queryByText("S-2")).toBeNull();
    r.unmount();

    render(<InvoiceHistoryModal open onClose={() => {}} />);
    await screen.findByText("R-1");
    expect(screen.getByText("S-2")).toBeTruthy();
  });
});
