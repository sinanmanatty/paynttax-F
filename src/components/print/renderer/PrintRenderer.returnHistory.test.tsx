// Saved cancelled return snapshot -> real PrintRenderer shows CANCELLED banner,
// the return's own number/date and the saved amounts (no second subtraction).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const settings = { printMode: "regular", categoryTemplates: {}, selectedTemplate: null, invoiceTemplate: "classic", designerSettings: null, thermalReceiptWidth: "80mm", thermalFontSize: "normal" };
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: new Proxy(settings, { get: (t: any, k: string) => (k in t ? t[k] : true) }), saveStatus: "idle" }),
}));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(() => Promise.resolve({ data: { data: [] } })),
  getPrintTemplate: vi.fn(() => Promise.reject(new Error("none"))),
}));

import PrintRenderer from "./PrintRenderer";
import { buildSavedReturnPrintSnapshot } from "../../../utils/savedReturnPrint";

afterEach(cleanup);

const base = { companyName: "Acme", companyAddress: "", companyPhone: "", trn: "", currencySymbol: "INR", country: null } as any;

describe("cancelled return reprint through PrintRenderer", () => {
  it.each([
    ["sales", "sales_return", { id: 1, return_no: "SR-0007", return_date: "2026-10-02T00:00:00", status: "cancelled", currency: "AED", customer_name: "Ameen", source_no: "INV-0064", sub_total: 100, discount_amount: 15, tax_amount: 4.25, grand_total: 89.25, items: [{ product_name: "Item A", qty: 1, rate: 100, amount: 100, discount_amt: 15, tax_pct: 5, tax_amt: 4.25 }] }],
    ["purchase", "purchase_return", { id: 2, return_no: "PRTN-9", return_date: "2026-10-05T00:00:00", status: "cancelled", supplier_name: "Kerala Tech", receipt_no: "PINV-0011", sub_total: 100, discount_amount: 15, tax_amount: 4.25, grand_total: 89.25, items: [{ product_name: "Item A", qty: 1, rate: 100, amount: 100, discount_amount: 15, tax_pct: 5, tax_amount: 4.25 }] }],
  ] as const)("%s", async (kind, type, ret) => {
    const data: any = buildSavedReturnPrintSnapshot(kind, ret as any, base);
    const { container } = render(<PrintRenderer printType={type} printData={data} />);
    expect(await screen.findByTestId("cancelled-banner")).toBeTruthy();
    await waitFor(() => expect(container.textContent).toContain(ret.return_no));
    const text = container.textContent || "";
    expect(text).toContain("Return No");
    expect(text).toContain(kind === "sales" ? "INV-0064" : "PINV-0011");
    expect(text).toContain("89.25");
    expect(text).not.toContain("74.25"); // discount not subtracted twice
    expect(data.subtotal - data.discount + data.taxAmount).toBeCloseTo(data.total, 2);
  });
});
