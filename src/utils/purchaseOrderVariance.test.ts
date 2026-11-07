import { describe, expect, it } from "vitest";
import { buildPurchaseOrderVariance, purchaseOrderReferenceFromPrefill } from "./purchaseOrderVariance";

describe("purchaseOrderReferenceFromPrefill", () => {
  it("reads the reference figures and the version (null = legacy)", () => {
    expect(purchaseOrderReferenceFromPrefill({
      purchase_order_no: "PO-1", purchase_order_total: 1080, purchase_order_tax_amount: 180,
      purchase_order_tax_calc_version: null,
    })).toEqual({ orderNo: "PO-1", total: 1080, taxAmount: 180, taxCalcVersion: null });
    expect(purchaseOrderReferenceFromPrefill({
      purchase_order_no: "PO-2", purchase_order_total: 1062, purchase_order_tax_amount: 162,
      purchase_order_tax_calc_version: 2,
    })?.taxCalcVersion).toBe(2);
  });

  it("returns null when the response has no reference total", () => {
    expect(purchaseOrderReferenceFromPrefill({ purchase_order_no: "PO-3" })).toBeNull();
    expect(purchaseOrderReferenceFromPrefill(undefined)).toBeNull();
  });
});

describe("buildPurchaseOrderVariance", () => {
  it("legacy exclusive PO with a header discount: invoice payable is lower by discount x rate", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-1", total: 1080, taxAmount: 180, taxCalcVersion: null }, 1062, 162);
    expect(v.legacyOrder).toBe(true);
    expect(v.totalDifference).toBe(-18);
    expect(v.taxDifference).toBe(-18);
    expect(v.totalMatches).toBe(false);
  });

  it("legacy inclusive PO: payable unchanged, only VAT differs", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-4", total: 1062, taxAmount: 180, taxCalcVersion: null }, 1062, 162);
    expect(v.totalMatches).toBe(true);
    expect(v.taxMatches).toBe(false);
    expect(v.taxDifference).toBe(-18);
  });

  it("version-2 PO with identical inputs matches exactly", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-2", total: 1062, taxAmount: 162, taxCalcVersion: 2 }, 1062, 162);
    expect(v.legacyOrder).toBe(false);
    expect(v.totalMatches && v.taxMatches).toBe(true);
  });

  it("a version-2 PO is not assumed to match when the invoice inputs were changed", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-2", total: 1062, taxAmount: 162, taxCalcVersion: 2 }, 1168.2, 178.2);
    expect(v.legacyOrder).toBe(false);
    expect(v.totalMatches).toBe(false);
    expect(v.totalDifference).toBe(106.2);
  });

  it("sub-paisa noise (4dp PO total vs 2dp invoice total) is not reported as a variance", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-5", total: 194.40674, taxAmount: 20.4162, taxCalcVersion: 2 }, 194.41, 20.42);
    expect(v.totalMatches).toBe(true);
    expect(v.taxMatches).toBe(true);
  });

  it("VAT-only difference is reported separately from the payable", () => {
    const v = buildPurchaseOrderVariance({ orderNo: "PO-6", total: 500, taxAmount: 76.27, taxCalcVersion: null }, 500, 70.5);
    expect(v.totalMatches).toBe(true);
    expect(v.taxMatches).toBe(false);
    expect(v.taxDifference).toBe(-5.77);
  });
});
