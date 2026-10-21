import { describe, expect, it } from "vitest";
import { resolveBatchPrice } from "./batchPricing";

describe("Retail Batch Pricing Rules & Resolution", () => {
  const baseProduct = {
    id: 1,
    name: "Basmati Rice 5kg",
    price: 100,
    selling_price_exc_tax: 100,
    selling_price_inc_tax: 118,
    min_selling_rate: 90,
    max_selling_rate: 200,
    tax_pct: 18,
  };

  const batch1 = {
    id: 101,
    batch_no: "B2026-01",
    purchase_cost: 80,
    margin_percent: 50,
    margin_amount: 40,
    tax_excl_rate: 120,
    tax_incl_rate: 141.6,
    msp: 110,
  };

  const batch2 = {
    id: 102,
    batch_no: "B2026-02",
    purchase_cost: 100,
    margin_percent: 50,
    margin_amount: 50,
    tax_excl_rate: 150,
    tax_incl_rate: 177.0,
    msp: 135,
  };

  describe("Task 1 & Task 2: Pricing Rules & Reproduction", () => {
    it("Normal product selection without batch falls back to product price (100)", () => {
      const res = resolveBatchPrice(null, baseProduct, "exclusive");
      expect(res.rate).toBe(100);
      expect(res.price).toBe(100);
      expect(res.isBatchRate).toBe(false);
    });

    it("Selecting Batch 1 applies Batch 1 authoritative selling price (120), NOT product price (100)", () => {
      const res = resolveBatchPrice(batch1, baseProduct, "exclusive");
      expect(res.rate).toBe(120);
      expect(res.price).toBe(120);
      expect(res.isBatchRate).toBe(true);
      expect(res.effectiveMsp).toBe(110);
    });

    it("Selecting Batch 2 applies Batch 2 authoritative selling price (150), NOT product price (100)", () => {
      const res = resolveBatchPrice(batch2, baseProduct, "exclusive");
      expect(res.rate).toBe(150);
      expect(res.price).toBe(150);
      expect(res.isBatchRate).toBe(true);
      expect(res.effectiveMsp).toBe(135);
    });

    it("Batch with zero selling rate and no MSP falls back to product selling price", () => {
      const zeroBatch = { ...batch1, tax_excl_rate: 0, tax_incl_rate: 0, msp: 0 };
      const res = resolveBatchPrice(zeroBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(100);
      expect(res.isBatchRate).toBe(false);
    });

    it("Batch with zero selling rate but higher MSP falls back to product price without silent clamping", () => {
      const zeroBatchWithMsp = { ...batch1, tax_excl_rate: 0, tax_incl_rate: 0, msp: 110 };
      const res = resolveBatchPrice(zeroBatchWithMsp, baseProduct, "exclusive");
      expect(res.rate).toBe(100);
      expect(res.isBatchRate).toBe(false);
      expect(res.effectiveMsp).toBe(110);
      expect(res.belowMsp).toBe(true);
    });
  });

  describe("Task 3: Tax Mode Handling", () => {
    it("Respects inclusive tax mode using batch.tax_incl_rate", () => {
      const res = resolveBatchPrice(batch1, baseProduct, "inclusive");
      expect(res.rate).toBe(141.6);
      expect(res.price).toBe(141.6);
      expect(res.isBatchRate).toBe(true);
    });

    it("In inclusive mode, converts tax_excl_rate when tax_incl_rate is zero", () => {
      const exclOnlyBatch = { ...batch1, tax_excl_rate: 120, tax_incl_rate: 0 };
      const res = resolveBatchPrice(exclOnlyBatch, baseProduct, "inclusive");
      expect(res.rate).toBe(141.6); // 120 * 1.18 = 141.6
      expect(res.isBatchRate).toBe(true);
    });

    it("In exclusive mode, converts tax_incl_rate when tax_excl_rate is zero", () => {
      const inclOnlyBatch = { ...batch1, tax_excl_rate: 0, tax_incl_rate: 141.6 };
      const res = resolveBatchPrice(inclOnlyBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(120); // 141.6 / 1.18 = 120
      expect(res.isBatchRate).toBe(true);
    });
  });

  describe("Task 3: MSP and Max Selling Rate Semantics (No Silent Clamping)", () => {
    it("Preserves configured batch rate below MSP without silent clamping and flags belowMsp", () => {
      const lowPriceBatch = { ...batch1, tax_excl_rate: 95, msp: 110 };
      const res = resolveBatchPrice(lowPriceBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(95);
      expect(res.belowMsp).toBe(true);
      expect(res.effectiveMsp).toBe(110);
    });

    it("Preserves below-cost clearance sales rate (below cost and below MSP)", () => {
      const belowCostBatch = { ...batch1, purchase_cost: 80, tax_excl_rate: 70, msp: 110 };
      const res = resolveBatchPrice(belowCostBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(70);
      expect(res.belowMsp).toBe(true);
      expect(res.effectiveMsp).toBe(110);
    });

    it("Falls back to product min_selling_rate advisory when batch has no specific MSP", () => {
      const noMspBatch = { ...batch1, tax_excl_rate: 85, msp: 0 };
      const res = resolveBatchPrice(noMspBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(85);
      expect(res.effectiveMsp).toBe(90); // Product min_selling_rate is 90
      expect(res.belowMsp).toBe(true);
    });

    it("Preserves configured batch rate above Max Selling Rate without silent clamping and flags aboveMaxRate", () => {
      const highPriceBatch = { ...batch1, tax_excl_rate: 250, tax_incl_rate: 295 };
      const res = resolveBatchPrice(highPriceBatch, baseProduct, "exclusive");
      expect(res.rate).toBe(250);
      expect(res.aboveMaxRate).toBe(true);
      expect(res.maxSellingRate).toBe(200);
    });
  });
});
