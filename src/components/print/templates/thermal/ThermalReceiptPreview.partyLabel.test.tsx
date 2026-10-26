// Purchase documents put the supplier in the customerName slot. The shared
// thermal receipt used to hardcode "CUSTOMER" for it.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      { thermalReceiptWidth: "80mm", thermalFontSize: "normal" },
      {
        get: (target, key: string) =>
          key in target ? (target as Record<string, unknown>)[key] : true,
      },
    ),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

afterEach(cleanup);

const data: Partial<InvoiceTemplateProps> = {
  companyName: "Acme",
  companyAddress: "1 Main St",
  companyPhone: "000",
  trn: "T1",
  invoiceNo: "PINV-0001",
  invoiceDate: "2026-09-30",
  customerName: "sajjad",
  customerPhone: "9876543210",
  items: [],
  subtotal: 100,
  taxAmount: 0,
  discount: 0,
  total: 100,
};

describe("ThermalReceiptPreview party label", () => {
  it("labels the party SUPPLIER for purchase snapshots", () => {
    const { container } = render(
      <ThermalReceiptPreview printData={{ ...data, partyLabel: "Supplier" }} />,
    );
    expect(container.textContent).toContain("SUPPLIER:");
    expect(container.textContent).not.toContain("CUSTOMER:");
  });

  it("keeps CUSTOMER for sales snapshots (default unchanged)", () => {
    const { container } = render(<ThermalReceiptPreview printData={data} />);
    expect(container.textContent).toContain("CUSTOMER:");
  });
});
