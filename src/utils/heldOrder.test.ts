import { describe, expect, it } from "vitest";
import { buildHeldBody, heldLabel, holdBlockedReason, restoreHeld } from "./heldOrder";

const line = (over: object = {}) => ({ product_name: "Tea", qty: 1, sentToKot: false, ...over }) as never;
const meta = (over: object = {}) => ({ tableName: null, tokenNumber: "", customerName: null, activeKotIds: [], ...over }) as never;

describe("holdBlockedReason", () => {
  it("empty cart, sent lines or an open KOT cannot be held; a plain unsent cart can", () => {
    expect(holdBlockedReason([], meta())).toBe("Nothing to hold");
    expect(holdBlockedReason([line({ sentToKot: true })], meta())).toMatch(/already sent/);
    expect(holdBlockedReason([line()], meta({ activeKotIds: [5] }))).toMatch(/already sent/);
    expect(holdBlockedReason([line()], meta())).toBeNull();
  });
});

describe("heldLabel", () => {
  it("table, token and customer come first", () => {
    expect(heldLabel([line()], meta({ tableName: "T4", customerName: "Ravi" }))).toBe("T4 · Ravi");
    expect(heldLabel([line()], meta({ tokenNumber: "12" }))).toBe("Token 12");
  });
  it("else the first two items and a count of the rest, fee lines ignored", () => {
    const cart = [line({ product_name: "Tea" }), line({ product_name: "Cake" }), line({ product_name: "Roll" }), line({ product_name: "Pack", isFeeLine: true })];
    expect(heldLabel(cart, meta())).toBe("Tea, Cake +1");
  });
});

describe("buildHeldBody / restoreHeld", () => {
  it("carries the cart with item notes and counts real items", () => {
    const b = buildHeldBody([line({ specification: "Cold" }), line({ isFeeLine: true })], meta(), "RESTAURANT");
    expect(b.item_count).toBe(1);
    expect((b.payload.cart[0] as { specification: string }).specification).toBe("Cold");
  });
  it("saved meta overrides the blank; missing fields keep the blank default", () => {
    expect(restoreHeld({ a: 1, b: 2 }, { b: 9 })).toEqual({ a: 1, b: 9 });
    expect(restoreHeld({ a: 1 }, undefined)).toEqual({ a: 1 });
  });
});
