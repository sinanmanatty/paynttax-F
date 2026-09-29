// Template Designer canvas test (task: "TEMPLATE TEST MATRIX", section 4).
// DesignerCanvas is the resolver call site that also needs the
// localStorage-fallback behavior verified ("localStorage must remain
// fallback-only"): with real printData.country present, that value wins
// even when localStorage's tenant country disagrees; only when printData
// is entirely absent does the localStorage fallback (getTenantCountry())
// take over -- see the resolver comment directly above `const country =`
// in DesignerCanvas.tsx.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DesignerCanvas from "./DesignerCanvas";
import { defaultDesignerSettings } from "./templateDesignerConfig";
import type { InvoiceTemplateProps } from "../templates/invoice/invoiceTemplateTypes";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const basePrintData: InvoiceTemplateProps = {
  companyName: "Acme Retail",
  companyAddress: "1 Main St",
  companyPhone: "000",
  trn: "REG123",
  customerName: "Cust",
  customerAddress: "",
  customerPhone: "",
  invoiceNo: "INV-0001",
  invoiceDate: "2026-01-01",
  dueDate: "2026-01-01",
  paymentMode: "CASH",
  salesman: "",
  items: [],
  subtotal: 100,
  taxAmount: 10,
  discount: 0,
  total: 110,
  amountInWords: "",
  terms: "",
};

describe("DesignerCanvas tax terminology resolution", () => {
  it("India printData.country -> GSTIN, even with a UAE localStorage tenant fallback present", () => {
    window.localStorage.setItem("user", JSON.stringify({ country: "United Arab Emirates" }));
    const { container } = render(
      <DesignerCanvas settings={defaultDesignerSettings} printData={{ ...basePrintData, country: "India" }} />,
    );
    expect(container.textContent).toContain("GSTIN");
    expect(container.textContent).not.toContain("VAT TB");
  });

  it("UAE printData.country -> TRN/VAT", () => {
    const { container } = render(
      <DesignerCanvas
        settings={defaultDesignerSettings}
        printData={{ ...basePrintData, country: "United Arab Emirates" }}
      />,
    );
    expect(container.textContent).toContain("TRN");
  });

  it("no printData at all falls back to localStorage tenant country (Template Designer preview only)", () => {
    window.localStorage.setItem("user", JSON.stringify({ country: "India" }));
    const { container } = render(<DesignerCanvas settings={defaultDesignerSettings} printData={null} />);
    expect(container.textContent).toContain("GSTIN");
  });

  it("no printData and no localStorage tenant country falls back to the generic profile", () => {
    const { container } = render(<DesignerCanvas settings={defaultDesignerSettings} printData={null} />);
    expect(container.textContent).toContain("Tax Registration No.");
  });
});
