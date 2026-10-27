import { describe, expect, it } from "vitest";
import {
  documentTaxRates,
  isLegacyThermalTaxPlaceholder,
  taxSummaryLabel,
} from "./printTaxSummaryLabel";

describe("taxSummaryLabel", () => {
  it("single rate shows the tenant tax name and that rate", () => {
    expect(taxSummaryLabel({ country: "India", items: [{ tax: 18 }, { tax: 18 }] })).toBe("GST (18%):");
    expect(taxSummaryLabel({ country: "UAE", items: [{ tax: 5 }] })).toBe("VAT (5%):");
  });
  it("multiple rates never invent an overall percentage", () => {
    expect(taxSummaryLabel({ country: "India", items: [{ tax: 5 }, { tax: 18 }] })).toBe("GST:");
  });
  it("zero / no tax shows the name only", () => {
    expect(taxSummaryLabel({ country: "India", items: [{ tax: 0 }] })).toBe("GST:");
    expect(taxSummaryLabel({ country: "UAE", items: [] })).toBe("VAT:");
  });
  it("ignores untaxed lines beside one taxed rate", () => {
    expect(taxSummaryLabel({ country: "India", items: [{ tax: 0 }, { tax: 12 }] })).toBe("GST (12%):");
  });
  it("unknown country uses the generic name, string rates are read", () => {
    expect(taxSummaryLabel({ country: "Mars", items: [{ tax: "7.5" }] })).toBe("Tax (7.5%):");
  });
  it("collects distinct positive rates", () => {
    expect(documentTaxRates([{ tax: 18 }, { tax: null }, { tax: 5 }, { tax: 18 }, { tax: -1 }])).toEqual([5, 18]);
  });
});

describe("isLegacyThermalTaxPlaceholder", () => {
  it("matches only the untouched generated field", () => {
    expect(isLegacyThermalTaxPlaceholder({ id: "vat-label", label: "VAT (15%):" })).toBe(true);
    expect(isLegacyThermalTaxPlaceholder({ id: "vat-label", label: "VAT (5%):" })).toBe(false);
    expect(isLegacyThermalTaxPlaceholder({ id: "vat-label", label: "Tax incl.:" })).toBe(false);
    expect(isLegacyThermalTaxPlaceholder({ id: "other", label: "VAT (15%):" })).toBe(false);
    expect(isLegacyThermalTaxPlaceholder({ id: "vat-label", label: "VAT (15%):", binding: "details.taxAmount" })).toBe(false);
  });
});
