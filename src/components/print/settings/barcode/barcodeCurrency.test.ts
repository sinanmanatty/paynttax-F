import { describe, expect, it } from "vitest";

import {
  applyCompanyCurrency,
  defaultBarcodeSettings,
  normalizeBarcodeSettings,
} from "./barcodeDesignerTypes";

const labelFor = (raw: Parameters<typeof normalizeBarcodeSettings>[0], symbol?: string) =>
  normalizeBarcodeSettings(raw, symbol).fields.cursymbol.label;

describe("Barcode Studio currency", () => {
  it("does not ship a hard-coded AED default", () => {
    expect(defaultBarcodeSettings.fields.cursymbol.label).not.toBe("AED");
  });

  it("seeds the default design from the tenant currency (INR vs AED)", () => {
    expect(labelFor(null, "INR")).toBe("INR");
    expect(labelFor(null, "AED")).toBe("AED");
    expect(labelFor(undefined, "INR")).toBe("INR");
  });

  it("seeds saved designs that have no currency label", () => {
    const saved = { fields: { cursymbol: { label: "" } } } as never;
    expect(labelFor(saved, "INR")).toBe("INR");
    expect(labelFor({ activeFields: [] } as never, "INR")).toBe("INR");
  });

  it("never overwrites a currency label the tenant saved", () => {
    const saved = { fields: { cursymbol: { label: "SAR" } } } as never;
    expect(labelFor(saved, "INR")).toBe("SAR");
    const legacyAed = { fields: { cursymbol: { label: "AED" } } } as never;
    expect(labelFor(legacyAed, "INR")).toBe("AED");
  });

  it("prints nothing extra when no currency is known yet", () => {
    expect(labelFor(null)).toBe("");
  });
});

describe("Use Company Currency action", () => {
  it("replaces only the currency label and leaves the rest of the design intact", () => {
    const design = normalizeBarcodeSettings(
      { fields: { cursymbol: { label: "AED" } } } as never,
    );
    const updated = applyCompanyCurrency(design, "INR");

    expect(updated.fields.cursymbol.label).toBe("INR");
    expect(updated.fields.cursymbol.fontSize).toBe(design.fields.cursymbol.fontSize);
    expect(updated.fields.price).toEqual(design.fields.price);
    expect(updated.activeFields).toEqual(design.activeFields);
  });

  it("does not mutate the saved design object", () => {
    const saved = normalizeBarcodeSettings({ fields: { cursymbol: { label: "AED" } } } as never);
    applyCompanyCurrency(saved, "INR");
    expect(saved.fields.cursymbol.label).toBe("AED");
  });

  it("ignores a blank currency", () => {
    const design = normalizeBarcodeSettings(null, "AED");
    expect(applyCompanyCurrency(design, "  ")).toBe(design);
  });
});
