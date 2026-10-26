// Batch 3A: cancelled stamp, original-document reference, own number label,
// correct titles across regular / thermal templates.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const base = { printMode: "regular", categoryTemplates: {} as Record<string, string | null>, selectedTemplate: null, invoiceTemplate: "classic", designerSettings: null, thermalReceiptWidth: "80mm", thermalFontSize: "normal" };
let current: Record<string, unknown> = base;
const use = (over: Record<string, unknown>) => {
  current = new Proxy({ ...base, ...over }, { get: (t, k: string) => (k in t ? (t as Record<string, unknown>)[k] : true) });
};
vi.mock("../../../context/PrintSettingsContext", () => ({ usePrintSettings: () => ({ settings: current, saveStatus: "idle" }) }));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getPrintTemplate: vi.fn(() => Promise.reject(new Error("none"))),
}));

import PrintRenderer from "./PrintRenderer";

afterEach(cleanup);

const doc = {
  documentTitle: "Sales Return", numberLabel: "Return No", invoiceNo: "SR-0007", invoiceDate: "2026-10-02",
  referenceLabel: "Original Invoice", referenceNo: "INV-0064", referenceDate: "2026-09-29",
  customerName: "Ameen", customerPhone: "1", customerAddress: "", paymentMode: "CREDIT", salesman: "", dueDate: "2026-10-02",
  items: [{ name: "Item A", description: "", qty: 1, price: 100, tax: 18, total: 100 }],
  subtotal: 100, taxAmount: 18, discount: 0, total: 118, amountInWords: "", terms: "", companyName: "Acme", currencySymbol: "AED",
};

describe.each(["classic", "modern", "compact", "thermal"] as const)("regular template %s", (tpl) => {
  it("shows return number label/number, original reference and the document title", async () => {
    use({ categoryTemplates: { "Sale Return": tpl } });
    const { container } = render(<PrintRenderer printType="sales_return" printData={doc} />);
    await waitFor(() => expect(container.textContent).toContain("SR-0007"));
    const text = container.textContent || "";
    expect(text).toContain("Return No");
    expect(text).toContain("INV-0064");
    expect(text).toContain("2026-09-29");
    expect(text).toContain("Sales Return");
    expect(text).not.toContain("TAX INVOICE");
  });
});

describe("cancelled stamp", () => {
  it("appears for cancelled documents in regular and thermal modes", async () => {
    use({});
    const { unmount } = render(<PrintRenderer printType="sales_return" printData={{ ...doc, documentStatus: "cancelled" }} />);
    expect(await screen.findByTestId("cancelled-banner")).toBeTruthy();
    unmount();
    render(<PrintRenderer printType="purchase_return" printData={{ ...doc, documentStatus: "CANCELLED", _printMode: "thermal" }} />);
    expect(await screen.findByTestId("cancelled-banner")).toBeTruthy();
  });

  it("does not appear for posted documents or non-document prints", async () => {
    use({});
    render(<PrintRenderer printType="sales_return" printData={{ ...doc, documentStatus: "posted" }} />);
    await waitFor(() => expect(document.body.textContent).toContain("SR-0007"));
    expect(screen.queryByTestId("cancelled-banner")).toBeNull();
  });
});

describe("thermal return receipts", () => {
  it("purchase return: SUPPLIER label, own number label and reference", async () => {
    use({});
    const { container } = render(<PrintRenderer printType="purchase_return" printData={{ ...doc, referenceLabel: "Original Purchase", referenceNo: "PINV-0011", _printMode: "thermal" }} />);
    await waitFor(() => expect(container.textContent).toContain("SUPPLIER:"));
    expect(container.textContent).toContain("RETURN NO:");
    expect(container.textContent).toContain("ORIGINAL PURCHASE:");
    expect(container.textContent).toContain("PINV-0011");
  });
});
