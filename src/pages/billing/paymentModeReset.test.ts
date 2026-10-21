import { describe, expect, it } from "vitest";
import { orderIdentity, shouldResetPaymentSelection as reset } from "./paymentModeReset";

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
