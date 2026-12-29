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
      companyName: "Acme Supermarket",
      companyAddress: "Sheikh Zayed Rd, Dubai",
      companyPhone: "+971 4 555 6666",
      trn: "100000000000003",
      currencySymbol: "AED",
      country: "UAE",
    }),
  createBasePrintSnapshot: async (b: Record<string, unknown>) => ({
    ...b,
    companyName: "Acme Supermarket",
    companyAddress: "Sheikh Zayed Rd, Dubai",
    companyPhone: "+971 4 555 6666",
    trn: "100000000000003",
    currencySymbol: "AED",
    country: "UAE",
  }),
  getTenantCurrency: () => Promise.resolve("AED"),
}));

// No server answers in these tests: the reachability check must not take the page offline (offline/serverReach.ts).
vi.mock("../../offline/serverReach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../offline/serverReach")>()),
  serverReachable: () => true,
}));

const createInvoice = vi.fn();
vi.mock("../../services/billing/invoiceService", () => ({
  createInvoice: (payload: any) => createInvoice(payload),
}));

vi.mock("../../services/creations/productService", () => ({
  getProductById: vi.fn().mockResolvedValue({ data: { data: { id: 1 } } }),
}));

vi.mock("../../services/creations/bankService", () => ({
  getBanks: () => Promise.resolve({ data: { data: [] } }),
  updateBank: vi.fn(),
}));

vi.mock("../../services/creations/ledgerService", () => ({
  getPaymentModeLedgers: () => Promise.resolve([]),
}));

import POSPaymentPage from "./POSPaymentPage";

afterEach(() => {
  printSettings = { printMode: "thermal", askPrinterType: true };
  cleanup();
  openPrintForm.mockReset();
  createInvoice.mockReset();
});

const sampleCart = [
  {
    id: 1,
    product_id: 1,
    name: "Apple Juice",
    qty: 2,
    price: 15,
    rate: 15,
    tax_pct: 5,
    total: 31.5,
  },
];

describe("POSPaymentPage Save & Print", () => {
  it("saves and prints thermal without the chooser, even when askPrinterType is true", async () => {
    printSettings = { printMode: "thermal", askPrinterType: true };
    createInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 55,
          invoice_no: "POS-0055",
          invoice_date: "2026-10-26",
          currency: "AED",
          payment_method: "CASH",
          sub_total: 30,
          tax_amount: 1.5,
          discount_amount: 0,
          grand_total: 31.5,
          status: "posted",
          items: [
            {
              product_name: "Apple Juice",
              qty: 2,
              rate: 15,
              tax_pct: 5,
              total: 31.5,
              tax_amt: 1.5,
              taxable_base: 30,
            },
          ],
        },
      },
    });

    const onSaved = vi.fn();

    render(
      <POSPaymentPage
        total={31.5}
        cart={sampleCart}
        customerName="Cash Sale"
        onBack={() => {}}
        onSaved={onSaved}
      />,
    );

    const saveAndPrintButton = screen.getByRole("button", { name: /Save & Print/i });
    fireEvent.click(saveAndPrintButton);

    await waitFor(() => {
      expect(createInvoice).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(openPrintForm).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText("Select Printer Type")).toBeNull();

    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("invoice");
    expect(data).toMatchObject({
      invoiceNo: "POS-0055",
      total: 31.5,
      subtotal: 30,
      taxAmount: 1.5,
      currencySymbol: "AED",
      _printMode: "thermal",
    });
  });

  it("prints thermal even when the saved default printMode is regular", async () => {
    printSettings = { printMode: "regular", askPrinterType: false };
    createInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 56,
          invoice_no: "POS-0056",
          invoice_date: "2026-10-26",
          currency: "AED",
          payment_method: "CASH",
          sub_total: 30,
          tax_amount: 1.5,
          discount_amount: 0,
          grand_total: 31.5,
          status: "posted",
          items: [
            {
              product_name: "Apple Juice",
              qty: 2,
              rate: 15,
              tax_pct: 5,
              total: 31.5,
              tax_amt: 1.5,
              taxable_base: 30,
            },
          ],
        },
      },
    });

    const onSaved = vi.fn();

    render(
      <POSPaymentPage
        total={31.5}
        cart={sampleCart}
        customerName="Cash Sale"
        onBack={() => {}}
        onSaved={onSaved}
      />,
    );

    const saveAndPrintButton = screen.getByRole("button", { name: /Save & Print/i });
    fireEvent.click(saveAndPrintButton);

    await waitFor(() => {
      expect(createInvoice).toHaveBeenCalledTimes(1);
      expect(openPrintForm).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    const [type, data] = openPrintForm.mock.calls[0];
    expect(type).toBe("invoice");
    expect(data).toMatchObject({
      invoiceNo: "POS-0056",
      total: 31.5,
      _printMode: "thermal",
    });
    // Dialog should never have been shown
    expect(screen.queryByText("Select Printer Type")).toBeNull();
  });

  it("first print carries the saved line discount and tax components", async () => {
    const components = [
      { component_name: "CGST", component_rate: 2.5, component_amount: 0.675 },
      { component_name: "SGST", component_rate: 2.5, component_amount: 0.675 },
    ];
    createInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 58, invoice_no: "POS-0058", invoice_date: "2026-10-26", currency: "AED", payment_method: "CASH",
          sub_total: 27, tax_amount: 1.35, discount_amount: 0, grand_total: 28.35, status: "posted",
          items: [{ product_name: "Apple Juice", qty: 2, rate: 15, tax_pct: 5, discount_pct: 10, discount_amt: 3,
            total: 28.35, tax_amt: 1.35, taxable_base: 27, components }],
        },
      },
    });

    render(
      <POSPaymentPage total={28.35} cart={sampleCart} customerName="Cash Sale" onBack={() => {}} onSaved={() => {}} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Save & Print/i }));

    await waitFor(() => expect(openPrintForm).toHaveBeenCalledTimes(1));
    expect(openPrintForm.mock.calls[0][1].items[0]).toMatchObject({
      price: 15, discountAmount: 3, discountPercent: 10, components,
    });
  });

  it("normal Save button saves without triggering print", async () => {
    createInvoice.mockResolvedValueOnce({
      data: {
        data: {
          id: 57,
          invoice_no: "POS-0057",
          status: "posted",
        },
      },
    });

    const onSaved = vi.fn();

    render(
      <POSPaymentPage
        total={31.5}
        cart={sampleCart}
        customerName="Cash Sale"
        onBack={() => {}}
        onSaved={onSaved}
      />,
    );

    const saveButton = screen.getByRole("button", { name: /^Save$/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(createInvoice).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
    });

    expect(openPrintForm).not.toHaveBeenCalled();
    expect(screen.queryByText("Select Printer Type")).toBeNull();
  });
});
