// A restaurant / cafe bill prints through its block layout when one is chosen; retail bills and the
// default ("classic") keep the shared thermal receipt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

let layout = "classic";
let width = "80mm";
const settings = () =>
  new Proxy(
    { printMode: "regular", categoryTemplates: {}, selectedTemplate: null, modeTemplates: {}, invoiceTemplate: "classic",
      designerSettings: null, thermalReceiptWidth: width, thermalFontSize: "normal", restaurantBillLayout: layout,
      restaurantBillTemplateId: null, restaurantBillTemplates: [], thermalLogo: "" } as Record<string, unknown>,
    { get: (t, k: string) => (k in t ? t[k] : true) },
  );
vi.mock("../../../context/PrintSettingsContext", () => ({ usePrintSettings: () => ({ settings: settings(), saveStatus: "idle" }) }));
vi.mock("../../../services/printSettingsService", () => ({ getPrintTemplates: vi.fn(), getPrintTemplate: vi.fn() }));

import { getPrintTemplates } from "../../../services/printSettingsService";
import PrintRenderer from "./PrintRenderer";

const mList = getPrintTemplates as unknown as ReturnType<typeof vi.fn>;

const bill = {
  documentTitle: "Invoice", invoiceNo: "INV-0042", invoiceDate: "2026-12-16", customerName: "Ravi", customerAddress: "",
  customerPhone: "", paymentMode: "CASH", salesman: "", dueDate: "", companyName: "Spice Garden", currencySymbol: "INR",
  items: [{ name: "Butter Chicken", description: "", qty: 2, price: 220, tax: 5, total: 462 }],
  subtotal: 440, taxAmount: 22, discount: 0, total: 462, amountInWords: "", terms: "", _printMode: "thermal",
};

beforeEach(() => {
  mList.mockReset();
  mList.mockResolvedValue({ data: { data: [] } });
  layout = "classic";
  width = "80mm";
});
afterEach(cleanup);

describe("restaurant bill layout in the print renderer", () => {
  it("classic: the shared thermal receipt (no block slip)", async () => {
    const onReady = vi.fn();
    const { container } = render(<PrintRenderer printType="invoice" printData={{ ...bill, orderTypeLabel: "Dine In", tableName: "T4" }} onReady={onReady} />);
    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(container.querySelector('[data-restaurant-bill="slip"]')).toBeNull();
    expect(container.textContent).toContain("INV-0042");
  });

  it("a chosen preset prints the block slip for a restaurant bill", async () => {
    layout = "dine_in";
    const onReady = vi.fn();
    const { container } = render(<PrintRenderer printType="invoice" printData={{ ...bill, orderTypeLabel: "Dine In", tableName: "T4", coverCount: 3 }} onReady={onReady} />);
    await waitFor(() => expect(onReady).toHaveBeenCalled());
    const slip = container.querySelector('[data-restaurant-bill="slip"]') as HTMLElement;
    expect(slip).not.toBeNull();
    expect(slip.style.width).toBe("72mm");
    expect(slip.textContent).toContain("Table");
    expect(slip.textContent).toContain("T4");
    expect(slip.textContent).toContain("Butter Chicken");
    expect(slip.textContent).toContain("GRAND TOTAL");
  });

  it("58mm paper narrows the slip", async () => {
    layout = "compact";
    width = "58mm";
    const { container } = render(<PrintRenderer printType="invoice" printData={{ ...bill, orderTypeLabel: "Takeaway", tokenNumber: "T-1" }} />);
    await waitFor(() => expect(container.querySelector('[data-restaurant-bill="slip"]')).not.toBeNull());
    expect((container.querySelector('[data-restaurant-bill="slip"]') as HTMLElement).style.width).toBe("48mm");
  });

  it("a retail bill (no order type) keeps the shared receipt even with a layout chosen", async () => {
    layout = "dine_in";
    const onReady = vi.fn();
    const { container } = render(<PrintRenderer printType="invoice" printData={bill} onReady={onReady} />);
    await waitFor(() => expect(onReady).toHaveBeenCalled());
    expect(container.querySelector('[data-restaurant-bill="slip"]')).toBeNull();
  });

  it("an escaped shop name stays text", async () => {
    layout = "compact";
    const { container } = render(<PrintRenderer printType="invoice" printData={{ ...bill, companyName: "<img src=x onerror=alert(1)>", orderTypeLabel: "Dine In" }} />);
    await waitFor(() => expect(container.querySelector('[data-restaurant-bill="slip"]')).not.toBeNull());
    expect(container.querySelector('[data-restaurant-bill="slip"] img')).toBeNull();
  });
});
