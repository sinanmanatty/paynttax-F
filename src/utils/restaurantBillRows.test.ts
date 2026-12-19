import { describe, expect, it } from "vitest";
import {
  billPaymentLabel,
  restaurantExtraRows,
  showPaymentBreakdown,
} from "./restaurantBillRows";

describe("restaurantExtraRows", () => {
  it("retail bill (no order type): nothing", () => {
    expect(restaurantExtraRows({ platformName: "Zomato", driverName: "Ravi", isCod: true })).toEqual([]);
  });
  it("Online: platform and platform order id", () => {
    expect(
      restaurantExtraRows({ orderTypeLabel: "Online", platformName: "Swiggy", platformOrderId: "SW-77" }),
    ).toEqual([
      { key: "platform", label: "Platform", value: "Swiggy" },
      { key: "platform-order", label: "Platform Order ID", value: "SW-77" },
    ]);
  });
  it("Online without an order id: platform only", () => {
    const rows = restaurantExtraRows({ orderTypeLabel: "Online", platformName: "Zomato" });
    expect(rows.map((r) => r.key)).toEqual(["platform"]);
  });
  it("Delivery: rider and cash on delivery", () => {
    const rows = restaurantExtraRows({ orderTypeLabel: "Delivery", driverName: "Ravi", isCod: true });
    expect(rows.map((r) => r.value)).toEqual(["Ravi", "Cash on delivery"]);
  });
  it("Delivery without rider or COD: nothing", () => {
    expect(restaurantExtraRows({ orderTypeLabel: "Delivery" })).toEqual([]);
  });
  it("Dine In / Takeaway never show platform, rider or COD", () => {
    for (const orderTypeLabel of ["Dine In", "Takeaway"]) {
      expect(
        restaurantExtraRows({ orderTypeLabel, platformName: "X", platformOrderId: "1", driverName: "R", isCod: true }),
      ).toEqual([]);
    }
  });
});

describe("billPaymentLabel", () => {
  it("restaurant credit reads Due", () => {
    expect(billPaymentLabel("CREDIT", true)).toBe("Due");
    expect(billPaymentLabel("credit", true)).toBe("Due");
  });
  it("other modes and retail stay as they are", () => {
    expect(billPaymentLabel("CASH", true)).toBe("CASH");
    expect(billPaymentLabel("BANK", true)).toBe("BANK");
    expect(billPaymentLabel("CREDIT", false)).toBe("CREDIT");
    expect(billPaymentLabel(undefined, true)).toBe("");
  });
});

describe("showPaymentBreakdown", () => {
  it("split always shows rows", () => {
    expect(showPaymentBreakdown([{ mode: "CASH" }, { mode: "BANK" }], false)).toBe(true);
  });
  it("single cash keeps the one-line Paid", () => {
    expect(showPaymentBreakdown([{ mode: "CASH" }], true)).toBe(false);
  });
  it("single credit on a restaurant bill shows the Due row; retail unchanged", () => {
    expect(showPaymentBreakdown([{ mode: "CREDIT" }], true)).toBe(true);
    expect(showPaymentBreakdown([{ mode: "CREDIT" }], false)).toBe(false);
  });
  it("no payments: no breakdown", () => {
    expect(showPaymentBreakdown(undefined, true)).toBe(false);
    expect(showPaymentBreakdown([], true)).toBe(false);
  });
});
