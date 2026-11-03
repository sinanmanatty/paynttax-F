import { describe, expect, it } from "vitest";

import { findProductByBarcode, normalizeBarcode } from "./barcodeMatch";

const products = [
  { id: 1, name: "Cola", barcode: "5449000001996" },
  { id: 2, name: "Tea", barcode: "Tea-001" },
  { id: 3, name: "No code", barcode: null },
  { id: 4, name: "Numeric", barcode: 12345 },
];

describe("POS barcode matching", () => {
  it("normalizes like the backend (trim + lowercase, empty -> null)", () => {
    expect(normalizeBarcode("  ABC-1 ")).toBe("abc-1");
    expect(normalizeBarcode("   ")).toBeNull();
    expect(normalizeBarcode(null)).toBeNull();
    expect(normalizeBarcode(undefined)).toBeNull();
  });

  it("matches exact, differently cased and whitespace-padded scans", () => {
    expect(findProductByBarcode(products, "5449000001996")?.id).toBe(1);
    expect(findProductByBarcode(products, "TEA-001")?.id).toBe(2);
    expect(findProductByBarcode(products, "  tea-001\n")?.id).toBe(2);
    expect(findProductByBarcode(products, "12345")?.id).toBe(4);
  });

  it("returns undefined for unknown, empty or blank scans so lookups fall through", () => {
    expect(findProductByBarcode(products, "ZZ-NOSUCH-000")).toBeUndefined();
    expect(findProductByBarcode(products, "")).toBeUndefined();
    expect(findProductByBarcode(products, "   ")).toBeUndefined();
  });

  it("never matches products without a barcode", () => {
    expect(findProductByBarcode(products, "null")).toBeUndefined();
  });

  it("returns a single product so one scan adds one cart line", () => {
    const dup = [...products, { id: 9, name: "Cola 2", barcode: "5449000001996" }];
    expect(findProductByBarcode(dup, "5449000001996")?.id).toBe(1);
  });
});
