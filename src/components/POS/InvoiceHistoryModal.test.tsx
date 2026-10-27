import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const openPrintForm = vi.fn();
vi.mock("../../context/PrintModalContext", () => ({
  usePrintModal: () => ({ openPrintForm }),
}));

let printSettings: Record<string, unknown> = {
  printMode: "thermal",
  askPrinterType: true,
};
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: printSettings, saveStatus: "idle" }),
}));

vi.mock("../../utils/printCompanyProfile", () => ({
  fetchCompanyProfile: () =>
    Promise.resolve({
      companyName: "Acme Retail Store",
      companyAddress: "Main Street, Dubai",
      companyPhone: "+971 4 111 2222",
      trn: "100000000000003",
      currencySymbol: "AED",
      country: "UAE",
    }),
  createBasePrintSnapshot: async (b: Record<string, unknown>) => ({
    ...b,
    companyName: "Acme Retail Store",
    companyAddress: "Main Street, Dubai",
    companyPhone: "+971 4 111 2222",
    trn: "100000000000003",
    currencySymbol: "AED",
    country: "UAE",
  }),
}));

const getAllInvoices = vi.fn();
const getInvoiceById = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({
  getAllInvoices: (params: any) => getAllInvoices(params),
  getInvoiceById: (id: number) => getInvoiceById(id),
}));

vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => Promise.resolve({ data: { data: [] } }),
}));

import InvoiceHistoryModal from "./InvoiceHistoryModal";

afterEach(() => {
  printSettings = { printMode: "thermal", askPrinterType: true };
  cleanup();
  openPrintForm.mockReset();
  getAllInvoices.mockReset();
  getInvoiceById.mockReset();
});

const sampleInvoices = [
  {
    id: 101,
    invoice_no: "POS-00101",
    invoice_date: "2026-10-25",
    customer_name: "Walk-in Customer",
    payment_method: "CASH",
    grand_total: 150.0,
    status: "posted",
  },
  {
    id: 102,
    invoice_no: "POS-00102",
    invoice_date: "2026-10-26",
    customer_name: "John Doe",
    payment_method: "MULTIPLE",
    grand_total: 420.5,
    status: "posted",
  },
];

describe("InvoiceHistoryModal", () => {
  it("loads and displays previous invoices", async () => {
    getAllInvoices.mockResolvedValueOnce({ data: { data: sampleInvoices } });

    render(<InvoiceHistoryModal open={true} onClose={() => {}} />);

    await screen.findByText("POS-00101");
    expect(screen.getByText("POS-00102")).toBeTruthy();
    expect(screen.getByText("John Doe")).toBeTruthy();
  });

  it("shows invoice dates as readable DD-MM-YYYY, never the raw ISO string", async () => {
    getAllInvoices.mockResolvedValueOnce({
      data: {
        data: [
          { ...sampleInvoices[0], invoice_date: "2026-09-29T00:00:00Z" },
          { ...sampleInvoices[1], invoice_date: "2026-10-26" },
        ],
      },
    });

    render(<InvoiceHistoryModal open={true} onClose={() => {}} />);

    await screen.findByText("POS-00101");
    expect(screen.getByText("29-09-2026")).toBeTruthy();
    expect(screen.getByText("26-10-2026")).toBeTruthy();
    expect(screen.queryByText("2026-09-29T00:00:00Z")).toBeNull();
  });

  it("filters invoices instantly via search input", async () => {
    getAllInvoices.mockResolvedValueOnce({ data: { data: sampleInvoices } });

    render(<InvoiceHistoryModal open={true} onClose={() => {}} />);

    await screen.findByText("POS-00101");

    const searchInput = screen.getByPlaceholderText("Search Invoice No, Customer...");
    fireEvent.change(searchInput, { target: { value: "John" } });

    expect(screen.queryByText("POS-00101")).toBeNull();
    expect(screen.getByText("POS-00102")).toBeTruthy();
  });

  it("triggers reprint through PrinterTypeDialog when askPrinterType is true", async () => {
    printSettings = { printMode: "thermal", askPrinterType: true };
    getAllInvoices.mockResolvedValueOnce({ data: { data: sampleInvoices } });
    getInvoiceById.mockResolvedValueOnce({
      data: {
        data: {
          ...sampleInvoices[0],
          currency: "AED",
          sub_total: 142.86,
          tax_amount: 7.14,
          discount_amount: 0,
          items: [
            {
              product_name: "Coffee",
              qty: 2,
              rate: 71.43,
              tax_pct: 5,
              total: 150,
              tax_amt: 7.14,
              taxable_base: 142.86,
            },
          ],
        },
      },
    });

    render(<InvoiceHistoryModal open={true} onClose={() => {}} />);

    await screen.findByText("POS-00101");

    const printButtons = screen.getAllByRole("button", { name: /Print/i });
    fireEvent.click(printButtons[0]);

    await screen.findByText("Select Printer Type");
    expect(getInvoiceById).toHaveBeenCalledWith(101);

    // Cashier chooses Thermal Print
    fireEvent.click(screen.getByText("Thermal Print"));

    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("invoice");
    expect(data).toMatchObject({
      invoiceNo: "POS-00101",
      total: 150.0,
      currencySymbol: "AED",
      _printMode: "thermal",
    });
  });

  it("automatically reprints with saved default printMode when askPrinterType is false", async () => {
    printSettings = { printMode: "regular", askPrinterType: false };
    getAllInvoices.mockResolvedValueOnce({ data: { data: sampleInvoices } });
    getInvoiceById.mockResolvedValueOnce({
      data: {
        data: {
          ...sampleInvoices[1],
          currency: "AED",
          sub_total: 400.0,
          tax_amount: 20.5,
          discount_amount: 0,
          items: [
            {
              product_name: "Shirt",
              qty: 1,
              rate: 400,
              tax_pct: 5,
              total: 420.5,
              tax_amt: 20.5,
              taxable_base: 400,
            },
          ],
        },
      },
    });

    render(<InvoiceHistoryModal open={true} onClose={() => {}} />);

    await screen.findByText("POS-00102");

    const printButtons = screen.getAllByRole("button", { name: /Print/i });
    fireEvent.click(printButtons[1]);

    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(getInvoiceById).toHaveBeenCalledWith(102);
    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("invoice");
    expect(data).toMatchObject({
      invoiceNo: "POS-00102",
      total: 420.5,
      _printMode: "regular",
    });
  });
});
