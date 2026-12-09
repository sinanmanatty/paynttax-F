// Tax summary fix test (billing-issues-implementation task, section 2):
// covers the replacement of the old broken `{ label: "Tax", type: "tax" }`
// row (rendered a bare disabled Select whenever taxComponents was empty --
// the confusing blank dropdown from the bug report) with a real "Taxable
// Amount" row plus a country-aware, optionally rate-suffixed "Tax
// Amount"/"GST Amount"/"VAT Amount" label. No math is exercised here --
// subTotal/taxAmount/grandTotal are passed straight through unchanged;
// only label/row-presence behavior is asserted.
import { describe, expect, it, afterEach, vi } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import SummaryCard from "./SummaryCard";

afterEach(cleanup);

const noop = () => {};

// The shared `Select` component (used by the old "tax" row's dropdown) has
// no native <select> and no ARIA "combobox" role for its non-multiple
// popover variant -- it's a <button aria-haspopup="listbox">. That
// attribute is the reliable marker for "the broken blank dropdown is (or
// isn't) present", independent of Select's own internal markup.
const hasBlankTaxDropdown = (container: HTMLElement) =>
  container.querySelector('[aria-haspopup="listbox"]') !== null;

describe("SummaryCard tax summary", () => {
  it("does not offer a new Sales Return discount or subtract one from the payable", () => {
    const onGrandTotalChange = vi.fn();
    render(
      <SummaryCard
        type="sales_return"
        subTotal={100}
        taxableAmount={100}
        taxAmount={18}
        itemsTotal={118}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={onGrandTotalChange}
      />,
    );
    expect(screen.queryByRole("button", { name: /Discount:/ })).toBeNull();
    expect(screen.getByText("Grand Total")).toBeTruthy();
    expect(screen.getByText("118.00")).toBeTruthy();
    expect(onGrandTotalChange).toHaveBeenCalledWith(118);
  });

  it("India: shows Taxable Amount + GST Amount, no blank Tax dropdown", () => {
    const { container } = render(
      <SummaryCard
        type="quotation"
        subTotal={593.22}
        taxAmount={106.78}
        itemsTotal={700}
        taxMode="exclusive"
        country="India"
        taxRate={18}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={noop}
      />,
    );
    expect(screen.getByText("Taxable Amount")).toBeTruthy();
    expect(screen.getByText("GST Amount (18%)")).toBeTruthy();
    // Sub Total AND Taxable Amount both legitimately show 593.22 --
    // ProductTable already reports subTotal net of tax in both tax
    // modes, so there is no separate gross figure to show instead (see
    // SummaryCard.tsx liveValue "taxableAmount" comment).
    expect(screen.getAllByText("593.22")).toHaveLength(2);
    expect(screen.getByText("106.78")).toBeTruthy();
    // quotation's summaryData config no longer carries the old "tax" row.
    expect(hasBlankTaxDropdown(container)).toBe(false);
  });

  it("UAE: shows Total Before VAT + VAT Amount", () => {
    render(
      <SummaryCard
        type="sales_order"
        subTotal={1000}
        taxAmount={50}
        itemsTotal={1050}
        taxMode="exclusive"
        country="United Arab Emirates"
        taxRate={5}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={noop}
      />,
    );
    expect(screen.getByText("Total Before VAT")).toBeTruthy();
    expect(screen.getByText("VAT Amount (5%)")).toBeTruthy();
  });

  it("generic country: Taxable Amount + Tax Amount, no rate shown when unset", () => {
    render(
      <SummaryCard
        type="delivery_note"
        subTotal={200}
        taxAmount={0}
        itemsTotal={200}
        taxMode="exclusive"
        country="Atlantis"
        taxRate={null}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={noop}
      />,
    );
    expect(screen.getByText("Taxable Amount")).toBeTruthy();
    expect(screen.getByText("Tax Amount")).toBeTruthy();
  });

  it("never fabricates a single rate when multiple distinct rates apply", () => {
    render(
      <SummaryCard
        type="proforma_invoice"
        subTotal={1000}
        taxAmount={140}
        itemsTotal={1140}
        taxMode="exclusive"
        country="India"
        taxRate="multiple"
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={noop}
      />,
    );
    // Plain "GST Amount", no invented "(X%)" suffix.
    expect(screen.getByText("GST Amount")).toBeTruthy();
    expect(screen.queryByText(/GST Amount \(/)).toBeNull();
  });

  it("without a country prop, Purchase shows Taxable Amount + static Tax Amt and no blank dropdown", () => {
    const { container } = render(
      <SummaryCard
        type="purchase"
        subTotal={500}
        taxAmount={25}
        itemsTotal={525}
        taxMode="exclusive"
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={noop}
      />,
    );
    expect(hasBlankTaxDropdown(container)).toBe(false);
    expect(screen.getByText("Taxable Amount")).toBeTruthy();
    expect(screen.getByText("Tax Amt")).toBeTruthy();
  });

  it.each([
    ["purchase", 118.01],
    ["purchase_return", 118.01],
    ["purchase_order", 118.01],
    ["quotation", 118.0059],
  ] as const)("%s payable is rounded like the saved total", (type, expected) => {
    const onGrandTotalChange = vi.fn();
    render(
      <SummaryCard
        type={type}
        subTotal={100.005}
        taxAmount={18.0009}
        itemsTotal={118.0059}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={onGrandTotalChange}
      />,
    );
    expect(onGrandTotalChange).toHaveBeenLastCalledWith(expected);
  });

  describe.each(["purchase", "purchase_return", "purchase_order"] as const)("%s summary", (type) => {
    const base = {
      discountAmount: 0,
      onDiscountChange: noop,
      adjustmentAmount: 0,
      onAdjustmentChange: noop,
      onGrandTotalChange: noop,
    };

    it("single 18% GST: Taxable Amount, 'GST Amount (18%)', components kept, total unchanged", () => {
      const onGrandTotalChange = vi.fn();
      const { container } = render(
        <SummaryCard
          {...base}
          type={type}
          subTotal={450}
          taxableAmount={450}
          taxAmount={81}
          itemsTotal={531}
          taxMode="exclusive"
          country="India"
          taxRate={18}
          taxComponents={[
            { component_name: "CGST 9%", amount: 40.5 },
            { component_name: "SGST 9%", amount: 40.5 },
          ]}
          onGrandTotalChange={onGrandTotalChange}
        />,
      );
      expect(screen.getByText("Taxable Amount")).toBeTruthy();
      expect(screen.getByText("GST Amount (18%)")).toBeTruthy();
      expect(screen.getByText("81.00")).toBeTruthy();
      expect(screen.getByText("CGST 9%")).toBeTruthy();
      expect(screen.getByText("SGST 9%")).toBeTruthy();
      expect(hasBlankTaxDropdown(container)).toBe(false);
      expect(onGrandTotalChange).toHaveBeenCalledWith(531);
    });

    it("tax-inclusive: Taxable Amount is the net figure, grand total is the passed items total", () => {
      const onGrandTotalChange = vi.fn();
      render(
        <SummaryCard
          {...base}
          type={type}
          subTotal={450}
          taxableAmount={450}
          taxAmount={81}
          itemsTotal={531}
          taxMode="inclusive"
          country="India"
          taxRate={18}
          onGrandTotalChange={onGrandTotalChange}
        />,
      );
      expect(screen.getAllByText("450.00").length).toBe(2); // Sub Total + Taxable Amount
      expect(onGrandTotalChange).toHaveBeenCalledWith(531);
    });

    it("multiple rates: no invented percentage", () => {
      render(
        <SummaryCard
          {...base}
          type={type}
          subTotal={1000}
          taxableAmount={1000}
          taxAmount={140}
          itemsTotal={1140}
          country="India"
          taxRate="multiple"
        />,
      );
      expect(screen.getByText("GST Amount")).toBeTruthy();
      expect(screen.queryByText(/GST Amount \(/)).toBeNull();
    });

    it("zero-tax items: no rate suffix, tax shows 0.00", () => {
      render(
        <SummaryCard
          {...base}
          type={type}
          subTotal={200}
          taxableAmount={200}
          taxAmount={0}
          itemsTotal={200}
          country="UAE"
          taxRate={null}
        />,
      );
      expect(screen.getByText("VAT Amount")).toBeTruthy();
      expect(screen.getAllByText("0.00").length).toBeGreaterThan(0); // Tax + Adjustment rows
    });
  });
});
