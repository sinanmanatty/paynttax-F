// Restaurant bill rows on the shared thermal receipt (58mm + 80mm). Retail
// snapshots (no restaurant fields) must render exactly as before.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

let width: "58mm" | "80mm" = "80mm";
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      { thermalFontSize: "normal" } as Record<string, unknown>,
      {
        get: (target, key: string) =>
          key === "thermalReceiptWidth" ? width : key in target ? target[key] : true,
      },
    ),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

afterEach(() => {
  cleanup();
  width = "80mm";
});

const base: Partial<InvoiceTemplateProps> = {
  companyName: "Spice Garden",
  companyAddress: "12 Beach Rd",
  companyPhone: "000",
  trn: "T1",
  currencySymbol: "INR",
  invoiceNo: "INV-0009",
  invoiceDate: "2026-10-27",
  customerName: "Asha",
  customerPhone: "9000000001",
  paymentMode: "MULTIPLE",
  payments: [
    { mode: "CASH", amount: 120 },
    { mode: "BANK", amount: 300 },
  ],
  items: [
    { name: "Burger", description: "", qty: 1, price: 100, tax: 5, total: 105, comboName: "Lunch Combo" },
    { name: "Pasta", description: "", qty: 2, price: 200, tax: 5, total: 360, discountAmount: 60 },
    { name: "Packaging", description: "", qty: 1, price: 30, tax: 0, total: 30, isCharge: true },
  ],
  subtotal: 495,
  taxAmount: 20,
  discount: 60,
  total: 420,
};

describe("thermal restaurant bill", () => {
  for (const w of ["58mm", "80mm"] as const) {
    it(`${w}: dine-in header, combo, discount, charge line, split payment`, () => {
      width = w;
      const { container } = render(
        <ThermalReceiptPreview
          printData={{ ...base, orderTypeLabel: "Dine In", tableName: "T4" }}
        />,
      );
      const t = container.textContent ?? "";
      expect(t).toContain("ORDER TYPE:");
      expect(t).toContain("Dine In");
      expect(t).toContain("TABLE:");
      expect(t).toContain("T4");
      expect(t).toContain("Combo: Lunch Combo");
      expect(t).toContain("Disc: -60.00");
      expect(t).toContain("Packaging");
      expect(t).toContain("MULTIPLE");
      expect(t).toContain("CASH:");
      expect(t).toContain("BANK:");
      expect(t).toContain("INR 420.00");
    });
  }

  it("takeaway shows token; delivery shows address", () => {
    const take = render(
      <ThermalReceiptPreview printData={{ ...base, orderTypeLabel: "Takeaway", tokenNumber: "T-7" }} />,
    );
    expect(take.container.textContent).toContain("TOKEN:");
    expect(take.container.textContent).toContain("T-7");
    take.unmount();

    const del = render(
      <ThermalReceiptPreview
        printData={{ ...base, orderTypeLabel: "Delivery", deliveryAddress: "44 Hill St" }}
      />,
    );
    expect(del.container.textContent).toContain("ADDRESS:");
    expect(del.container.textContent).toContain("44 Hill St");
    expect(del.container.textContent).not.toContain("TABLE:");
  });

  it("phone row: shown when valid, hidden (never the key) when missing", () => {
    const withPhone = render(<ThermalReceiptPreview printData={base} />);
    expect(withPhone.container.textContent).toContain("PHONE:");
    expect(withPhone.container.textContent).toContain("9000000001");
    withPhone.unmount();

    for (const customerPhone of ["", "   ", undefined]) {
      const r = render(<ThermalReceiptPreview printData={{ ...base, customerPhone }} />);
      expect(r.container.textContent).not.toContain("PHONE:");
      expect(r.container.textContent).not.toContain("DETAILS.CUSTOMERPHONE");
      r.unmount();
    }

    // designer preview (no data) keeps its sample placeholder
    const preview = render(<ThermalReceiptPreview />);
    expect(preview.container.textContent).toContain("DETAILS.CUSTOMERPHONE");
  });

  it("covers: dine-in with positive count only", () => {
    const dine = render(
      <ThermalReceiptPreview printData={{ ...base, orderTypeLabel: "Dine In", coverCount: 3 }} />,
    );
    expect(dine.container.textContent).toContain("COVERS:");
    dine.unmount();
    for (const extra of [
      { orderTypeLabel: "Dine In", coverCount: 0 },
      { orderTypeLabel: "Dine In" },
      { orderTypeLabel: "Takeaway", coverCount: 3 },
      { orderTypeLabel: "Delivery", coverCount: 3 },
    ]) {
      const r = render(<ThermalReceiptPreview printData={{ ...base, ...extra }} />);
      expect(r.container.textContent).not.toContain("COVERS:");
      r.unmount();
    }
  });

  it("retail snapshot renders no restaurant rows", () => {
    const { container } = render(
      <ThermalReceiptPreview
        printData={{
          ...base,
          payments: undefined,
          paymentMode: "CASH",
          items: [{ name: "Shirt", description: "", qty: 1, price: 100, tax: 5, total: 105 }],
        }}
      />,
    );
    const t = container.textContent ?? "";
    for (const label of ["ORDER TYPE:", "TABLE:", "TOKEN:", "ADDRESS:", "Combo:", "Disc:"]) {
      expect(t).not.toContain(label);
    }
  });
});
