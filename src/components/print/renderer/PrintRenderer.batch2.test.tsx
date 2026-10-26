// Task 2/4: saved template choices control real print output; purchase-side
// documents say SUPPLIER on thermal; sales documents still say CUSTOMER.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const state: { settings: Record<string, unknown> } = { settings: {} };
const base = {
  printMode: "regular",
  categoryTemplates: {} as Record<string, string | null>,
  selectedTemplate: null as string | null,
  invoiceTemplate: "classic",
  designerSettings: null,
  thermalReceiptWidth: "80mm",
  thermalFontSize: "normal",
};
const setSettings = (over: Record<string, unknown>) => {
  state.settings = new Proxy(
    { ...base, ...over },
    { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) },
  );
};

vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, saveStatus: "idle" }),
}));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getPrintTemplate: vi.fn(() => Promise.reject(new Error("none"))),
}));
vi.mock("../templates/invoice/ClassicTemplate", () => ({ default: () => <div data-testid="classic" /> }));
vi.mock("../templates/invoice/ModernTemplate", () => ({ default: () => <div data-testid="modern" /> }));
vi.mock("../templates/invoice/CompactTemplate", () => ({ default: () => <div data-testid="compact" /> }));

import PrintRenderer from "./PrintRenderer";

afterEach(cleanup);

const doc = {
  customerName: "Party One",
  customerPhone: "1",
  invoiceNo: "DOC-1",
  invoiceDate: "2026-09-30",
  items: [],
  subtotal: 10,
  taxAmount: 0,
  discount: 0,
  total: 10,
};

describe("regular print: saved template controls output", () => {
  it("Sales prints the category pick", async () => {
    setSettings({ categoryTemplates: { Invoice: "compact" }, invoiceTemplate: "compact" });
    render(<PrintRenderer printType="invoice" printData={doc} />);
    expect(await screen.findByTestId("compact")).toBeTruthy();
  });

  it("each category keeps its own template; unpicked ones use Classic", async () => {
    setSettings({ categoryTemplates: { Invoice: "compact", Purchase: "modern" }, invoiceTemplate: "compact" });
    const { unmount } = render(<PrintRenderer printType="purchase" printData={doc} />);
    expect(await screen.findByTestId("modern")).toBeTruthy();
    unmount();
    render(<PrintRenderer printType="purchase_order" printData={doc} />);
    expect(await screen.findByTestId("classic")).toBeTruthy();
  });

  it("global legacy pick drives Sales only", async () => {
    setSettings({ selectedTemplate: "modern", invoiceTemplate: "modern" });
    const { unmount } = render(<PrintRenderer printType="invoice" printData={doc} />);
    expect(await screen.findByTestId("modern")).toBeTruthy();
    unmount();
    render(<PrintRenderer printType="sales_return" printData={doc} />);
    expect(await screen.findByTestId("classic")).toBeTruthy();
  });

  it("a thermal selection stored globally does not hijack a regular print", async () => {
    setSettings({ selectedTemplate: "custom:thermal:3", invoiceTemplate: "compact" });
    render(<PrintRenderer printType="invoice" printData={doc} />);
    await waitFor(() => expect(screen.getByTestId("compact")).toBeTruthy());
  });
});

describe("thermal party label by document type", () => {
  const thermal = { ...doc, _printMode: "thermal" };
  it.each(["purchase_order", "purchase_return", "purchase"])("%s says SUPPLIER", async (type) => {
    setSettings({});
    const { container } = render(<PrintRenderer printType={type} printData={thermal} />);
    await waitFor(() => expect(container.textContent).toContain("SUPPLIER:"));
    expect(container.textContent).not.toContain("CUSTOMER:");
  });

  it.each(["invoice", "sales_return", "quotation", "sales_order", "delivery_note", "proforma_invoice"])(
    "%s still says CUSTOMER",
    async (type) => {
      setSettings({});
      const { container } = render(<PrintRenderer printType={type} printData={thermal} />);
      await waitFor(() => expect(container.textContent).toContain("CUSTOMER:"));
      expect(container.textContent).not.toContain("SUPPLIER:");
    },
  );
});
