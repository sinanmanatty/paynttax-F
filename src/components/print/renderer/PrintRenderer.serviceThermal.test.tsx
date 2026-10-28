// Service Invoice thermal / dot matrix never borrow the shared sales
// template: only a service_invoice default is used, otherwise the built-in
// (thermal) or fixed-width text (dot matrix) layout. Sales selection is
// unchanged.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const settings = new Proxy(
  { printMode: "regular", categoryTemplates: {}, selectedTemplate: null, modeTemplates: { thermal: "custom:thermal:12", dot_matrix: "custom:dot_matrix:14" },
    invoiceTemplate: "classic", designerSettings: null, thermalReceiptWidth: "80mm", thermalFontSize: "normal" } as Record<string, unknown>,
  { get: (t, k: string) => (k in t ? t[k] : true) },
);
vi.mock("../../../context/PrintSettingsContext", () => ({ usePrintSettings: () => ({ settings, saveStatus: "idle" }) }));
vi.mock("../../../services/printSettingsService", () => ({ getPrintTemplates: vi.fn(), getPrintTemplate: vi.fn() }));

import { getPrintTemplate, getPrintTemplates } from "../../../services/printSettingsService";
import PrintRenderer from "./PrintRenderer";

const mGet = getPrintTemplate as unknown as ReturnType<typeof vi.fn>;
const mList = getPrintTemplates as unknown as ReturnType<typeof vi.fn>;

const shared = {
  id: 12, admin_id: 1, template_name: "super", print_type: "receipt", print_mode: "thermal", selected_template: "thermal_custom",
  is_default: true, is_active: true,
  settings: { name: "super", widthCm: 8, heightCm: 28, elements: [
    { id: "t", type: "text", label: "SIMPLIFIED TAX INVOICE", x: 0, y: 1, width: 8 },
  ] },
};
const doc = {
  documentTitle: "Service Invoice", invoiceNo: "SRV-0002", invoiceDate: "2026-10-28", customerName: "Rahman",
  customerAddress: "", customerPhone: "", paymentMode: "CASH", salesman: "", dueDate: "", companyName: "Acme",
  currencySymbol: "INR", items: [{ name: "AC Repair", description: "Visit", qty: 1, price: 100, tax: 0, total: 100 }],
  subtotal: 100, taxAmount: 0, discount: 0, total: 100, amountInWords: "", terms: "", _printMode: "thermal",
};

beforeEach(() => {
  mGet.mockReset(); mList.mockReset();
  mGet.mockResolvedValue({ data: { data: shared } });
  mList.mockResolvedValue({ data: { data: [shared] } });
});
afterEach(cleanup);

describe("Service Invoice thermal template selection", () => {
  it("ignores the shared receipt pick/default and prints the built-in layout", async () => {
    const onReady = vi.fn();
    const { container } = render(<PrintRenderer printType="service_invoice" printData={doc} onReady={onReady} />);
    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(mGet).not.toHaveBeenCalled();
    expect(mList).toHaveBeenCalledWith({ print_type: "service_invoice", print_mode: "thermal" });
    expect(mList).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain("SIMPLIFIED TAX INVOICE");
    expect(container.textContent).toContain("SRV-0002");
  });

  it("uses a default template saved for service_invoice itself", async () => {
    mList.mockResolvedValue({ data: { data: [{ ...shared, id: 30, print_type: "service_invoice",
      settings: { ...shared.settings, elements: [{ id: "t", type: "text", label: "MY SERVICE BILL", x: 0, y: 1, width: 8 }] } }] } });
    const { findByText } = render(<PrintRenderer printType="service_invoice" printData={doc} />);
    expect(await findByText("MY SERVICE BILL")).toBeTruthy();
  });

  it("Sales Invoice thermal still uses the shared receipt pick", async () => {
    const { findByText } = render(<PrintRenderer printType="invoice" printData={{ ...doc, documentTitle: "Tax Invoice" }} />);
    expect(await findByText("SIMPLIFIED TAX INVOICE")).toBeTruthy();
    expect(mGet).toHaveBeenCalledWith(12);
  });
});

const stationery = {
  id: 14, admin_id: 1, template_name: "its a sample", print_type: "sales_invoice", print_mode: "dot_matrix",
  selected_template: "dot_matrix_custom", is_default: true, is_active: true,
  settings: { pageSettings: { paperWidth: 24.2, paperHeight: 28 }, designerFields: [{ id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130 }] },
};
const dmDoc = { ...doc, _printMode: "dot_matrix", dotMatrixTextLayout: true };

describe("Service Invoice dot-matrix template selection", () => {
  it("ignores the shared sales stationery pick and prints the text invoice", async () => {
    mGet.mockResolvedValue({ data: { data: stationery } });
    mList.mockResolvedValue({ data: { data: [stationery] } });
    const onPage = vi.fn();
    const { container } = render(<PrintRenderer printType="service_invoice" printData={dmDoc} onDotMatrixPage={onPage} />);
    await waitFor(() => expect(onPage).toHaveBeenCalledWith(null));            // default paper, not the sales form's
    expect(mGet).not.toHaveBeenCalled();
    expect(mList).toHaveBeenCalledWith({ print_type: "service_invoice", print_mode: "dot_matrix" });
    expect(container.querySelector("pre")?.textContent).toContain("SERVICE INVOICE");
  });

  it("a dot-matrix default saved for service_invoice is used", async () => {
    mList.mockResolvedValue({ data: { data: [{ ...stationery, id: 40, print_type: "service_invoice",
      settings: { ...stationery.settings, designerFields: [{ id: "invoice", label: "INVOICE NO", x: 5, y: 5, width: 90 }] } }] } });
    const { container } = render(<PrintRenderer printType="service_invoice" printData={dmDoc} />);
    await waitFor(() => expect(container.textContent).toContain("SRV-0002"));
    expect(container.querySelector("pre")).toBeNull();
  });

  it("Sales Invoice dot matrix still uses the shared pick", async () => {
    mGet.mockResolvedValue({ data: { data: stationery } });
    render(<PrintRenderer printType="invoice" printData={{ ...doc, _printMode: "dot_matrix", documentTitle: "Tax Invoice" }} />);
    await waitFor(() => expect(mGet).toHaveBeenCalledWith(14));
  });
});
