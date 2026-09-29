import { describe, expect, it } from "vitest";
import {
  CASH_SALE_NAME,
  hasReturnCustomer,
  isCashSaleSelection,
  resolveReturnCustomerId,
} from "./salesReturnCustomer";

const cash = { customer_id: "", customer_name: CASH_SALE_NAME };

describe("sales return customer selection", () => {
  it("explicit Cash Sale passes validation", () => {
    expect(isCashSaleSelection(cash)).toBe(true);
    expect(hasReturnCustomer(cash)).toBe(true);
  });

  it("Cash Sale payload has no customer_id (never 0)", () => {
    expect(resolveReturnCustomerId(cash)).toBeUndefined();
    expect(resolveReturnCustomerId(cash)).not.toBe(0);
  });

  it("real customer still sends numeric customer_id", () => {
    const s = { customer_id: "12", customer_name: "sajjad" };
    expect(hasReturnCustomer(s)).toBe(true);
    expect(resolveReturnCustomerId(s)).toBe(12);
  });

  it("linked-invoice load with numeric customer_id is unchanged", () => {
    expect(resolveReturnCustomerId({ customer_id: 7, customer_name: "x" })).toBe(7);
  });

  it("no selection still blocks save", () => {
    expect(hasReturnCustomer({ customer_id: "", customer_name: "" })).toBe(false);
    expect(hasReturnCustomer({})).toBe(false);
  });
});
