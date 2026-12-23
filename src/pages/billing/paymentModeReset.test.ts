import { describe, expect, it } from "vitest";
import { orderIdentity, settlementBankId, shouldResetPaymentSelection as reset } from "./paymentModeReset";

describe("shouldResetPaymentSelection", () => {
  it("keeps the pick while the same order continues", () => {
    expect(reset(orderIdentity([5], 2), orderIdentity([5, 6], 2))).toBe(false);
  });
  it("keeps the pick when a fresh order gets its first KOT", () => {
    expect(reset(orderIdentity([], 2), orderIdentity([7], 2))).toBe(false);
  });
  it("resets when switching to another running order", () => {
    expect(reset(orderIdentity([5], 2), orderIdentity([9], 3))).toBe(true);
  });
  it("resets when the order is cleared", () => {
    expect(reset(orderIdentity([5], 2), orderIdentity([], null))).toBe(true);
  });
  it("resets when a fresh order moves to another table", () => {
    expect(reset(orderIdentity([], 2), orderIdentity([], 3))).toBe(true);
  });
  it("resets when a resumed order replaces a fresh one on a different table", () => {
    expect(reset(orderIdentity([], 2), orderIdentity([9], 3))).toBe(true);
  });
});

describe("settlementBankId", () => {
  const bank = (id: number, over = {}) => ({ id, is_primary: false, is_default: false, ...over });
  it("falls back to the primary bank after a reset cleared the pick", () => {
    expect(settlementBankId(null, [bank(3, { is_default: true }), bank(19, { is_primary: true })])).toBe(19);
    expect(settlementBankId(null, [bank(3), bank(4, { is_default: true })])).toBe(4);
  });
  it("never replaces the cashier's pick", () => {
    expect(settlementBankId(3, [bank(3), bank(19, { is_primary: true })])).toBe(3);
  });
  it("stays empty when no bank is primary or default", () => {
    expect(settlementBankId(null, [bank(3)])).toBeNull();
    expect(settlementBankId(null, [])).toBeNull();
  });
});
