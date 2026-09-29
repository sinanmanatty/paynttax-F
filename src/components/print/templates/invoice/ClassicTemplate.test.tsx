// Legacy invoice template path test (task: "TEMPLATE TEST MATRIX", section
// 4). ClassicTemplate is one of the pre-existing print templates (not the
// newer Template Designer / DesignerCanvas path) -- it consumes
// InvoiceTemplateProps.country directly via getTaxProfile(), same resolver
// as everywhere else. Covers India / UAE / generic wording, plus switching
// between all three in one render sequence within a single test process.
import { describe, expect, it } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import ClassicTemplate from "./ClassicTemplate";
import type { InvoiceTemplateProps } from "./invoiceTemplateTypes";

afterEach(cleanup);

const baseProps: Partial<InvoiceTemplateProps> = {
  companyName: "Acme Retail",
  companyAddress: "1 Main St",
  companyPhone: "000",
  trn: "TESTREG123",
  items: [],
  subtotal: 100,
  taxAmount: 10,
  discount: 0,
  total: 110,
};

describe("ClassicTemplate print terminology", () => {
  it("shows GSTIN for India", () => {
    const { getByText } = render(<ClassicTemplate {...baseProps} country="India" />);
    expect(getByText(/GSTIN: TESTREG123/)).toBeTruthy();
  });

  it("shows TRN and Place of Supply for UAE", () => {
    const { getByText } = render(<ClassicTemplate {...baseProps} country="United Arab Emirates" />);
    expect(getByText(/TRN: TESTREG123/)).toBeTruthy();
    expect(getByText("Place of Supply: UAE")).toBeTruthy();
  });

  it("shows generic Tax Registration No. for any other/unset country, with no Place of Supply line", () => {
    const { getByText, queryByText } = render(<ClassicTemplate {...baseProps} country={null} />);
    expect(getByText(/Tax Registration No\.: TESTREG123/)).toBeTruthy();
    expect(queryByText(/Place of Supply/)).toBeNull();
  });

  it("switches India -> UAE -> generic across sequential renders in one process without stale terminology", () => {
    const r1 = render(<ClassicTemplate {...baseProps} country="India" />);
    expect(r1.getByText(/GSTIN: TESTREG123/)).toBeTruthy();
    r1.unmount();

    const r2 = render(<ClassicTemplate {...baseProps} country="United Arab Emirates" />);
    expect(r2.getByText(/TRN: TESTREG123/)).toBeTruthy();
    expect(r2.queryByText(/GSTIN/)).toBeNull();
    r2.unmount();

    const r3 = render(<ClassicTemplate {...baseProps} country="Atlantis" />);
    expect(r3.getByText(/Tax Registration No\.: TESTREG123/)).toBeTruthy();
    expect(r3.queryByText(/TRN|GSTIN/)).toBeNull();
    r3.unmount();
  });
});
