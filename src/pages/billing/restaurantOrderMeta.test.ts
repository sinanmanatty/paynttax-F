import { describe, expect, it } from "vitest";
import {
  KOT_UNCERTAIN_MSG,
  buildKotItems,
  buildKotModeTag,
  buildOrderMetaJson,
  buildOrderMetaJsonWithNarration,
  buildPackagingNote,
  isCodOrder,
  kotSendFailureMessage,
  linkedCustomerId,
  orderModeForMode,
} from "./restaurantOrderMeta";

const meta = (mode: string | null, over: any = {}): any => ({
  orderType: mode ? { order_mode: mode } : null,
  coverCount: null, tokenNumber: "", customerPhone: "", deliveryAddress: "", isCod: false,
  driverId: null, driverName: null, aggregatorPlatform: null, platformOrderId: "", riderPickupPin: "",
  tableName: null, narration: "",
  ...over,
});

describe("customer account of an order", () => {
  const linked = { customerId: 29, customerName: "QA Credit Customer" };
  it("typing another customer's name does not keep the first customer's account", () => {
    expect(linkedCustomerId(linked, "COD Test")).toBeNull();
    expect(linkedCustomerId(linked, "COD Test", 31)).toBe(31);
  });
  it("the same name, or no name typed, keeps it", () => {
    expect(linkedCustomerId(linked, " qa credit customer ")).toBe(29);
    expect(linkedCustomerId(linked, "")).toBe(29);
    expect(linkedCustomerId({ customerId: null, customerName: null }, "Ravi")).toBeNull();
  });
});

describe("cash on delivery", () => {
  it("a delivery is cash on delivery unless it was marked already paid", () => {
    expect(isCodOrder(meta("Delivery", { isCod: true }))).toBe(true);
    expect(isCodOrder(meta("Delivery", { isCod: null }))).toBe(true);
    expect(isCodOrder(meta("Delivery", { isCod: false }))).toBe(false);
    expect(buildOrderMetaJson(meta("Delivery", { isCod: null }))).toMatchObject({ is_cod: true });
  });
  it("never applies to the other order modes", () => {
    for (const mode of ["Dine In", "Takeaway", "Online"]) expect(isCodOrder(meta(mode, { isCod: true }))).toBe(false);
  });
});

describe("kotSendFailureMessage", () => {
  it("shows a KOT warning as is", () => {
    expect(kotSendFailureMessage({ kotWarning: true, message: "Heads up" })).toBe("Heads up");
  });
  it("explains an unconfirmed send", () => {
    expect(kotSendFailureMessage({ kotUncertain: true })).toBe(KOT_UNCERTAIN_MSG);
  });
  it("falls back to the shared KOT error text", () => {
    expect(typeof kotSendFailureMessage(new Error("boom"))).toBe("string");
  });
});

describe("buildKotItems", () => {
  const line = (over: any = {}) => ({ line_key: "k", product_id: 1, product_name: "Tea", qty: 2, unit: "Nos", rate: 10, tax_pct: 5, discount_pct: 0, sentToKot: false, ...over });
  it("skips fee lines and combo parents/components", () => {
    const out = buildKotItems([
      line(), line({ isFeeLine: true }), line({ isComboParent: true }), line({ isComboComponent: true }),
    ] as any);
    expect(out).toHaveLength(1);
  });
  it("never sends an empty-string package_content_qty (backend rejects it as an invalid decimal)", () => {
    const [item] = buildKotItems([line({ sales_unit_id: 1, package_content_qty: "" })] as any);
    expect(item.package_content_qty).toBeUndefined();
    const [kept] = buildKotItems([line({ sales_unit_id: 2, package_content_qty: "12" })] as any);
    expect(kept.package_content_qty).toBe("12");
  });
  it("keeps only the kitchen payload fields", () => {
    const [item] = buildKotItems([line({ kitchen_id: 3, sentToKot: true, line_key: "zzz" })] as any);
    expect(item).toEqual({
      line_key: "zzz", // names the dish for its add-ons
      product_id: 1, product_name: "Tea", product_code: undefined, qty: 2, unit: "Nos", rate: 10,
      sales_unit_id: undefined, package_content_qty: undefined, batch_allocations: undefined,
      tax_pct: 5, discount_pct: 0, kitchen_id: 3,
    });
  });
});

describe("buildOrderMetaJson", () => {
  it("dine in: cover count only when set", () => {
    expect(buildOrderMetaJson(meta("Dine In", { coverCount: 4 }))).toEqual({ cover_count: 4 });
    expect(buildOrderMetaJson(meta("Dine In"))).toBeUndefined();
  });
  it("takeaway: token and phone, empty ones left out", () => {
    expect(buildOrderMetaJson(meta("Takeaway", { tokenNumber: "T-3" }))).toEqual({ token_number: "T-3", customer_phone: undefined });
  });
  it("delivery: address, cod flag and driver", () => {
    expect(buildOrderMetaJson(meta("Delivery", { deliveryAddress: "A", isCod: true, driverId: 7, driverName: "Raj", customerPhone: "9" }))).toEqual({
      customer_phone: "9", delivery_address: "A", is_cod: true, driver_id: 7, driver_name: "Raj",
    });
  });
  it("online: platform, order id and pin", () => {
    expect(buildOrderMetaJson(meta("Online", { aggregatorPlatform: "Swiggy", platformOrderId: "P1", riderPickupPin: "1234" }))).toEqual({
      aggregator_platform: "Swiggy", platform_order_id: "P1", rider_pickup_pin: "1234",
    });
  });
  it("does not leak fields of another mode", () => {
    expect(buildOrderMetaJson(meta("Takeaway", { coverCount: 9 }))).not.toHaveProperty("cover_count");
  });
  it("is undefined with no mode", () => {
    expect(buildOrderMetaJson(meta(null))).toBeUndefined();
  });
});

describe("buildOrderMetaJsonWithNarration", () => {
  it("adds narration to the mode data", () => {
    expect(buildOrderMetaJsonWithNarration(meta("Dine In", { coverCount: 2, narration: "no onion" }))).toEqual({ cover_count: 2, narration: "no onion" });
  });
  it("keeps narration when the mode has nothing else", () => {
    expect(buildOrderMetaJsonWithNarration(meta("Dine In", { narration: "hurry" }))).toEqual({ narration: "hurry" });
  });
  it("returns the plain data without narration", () => {
    expect(buildOrderMetaJsonWithNarration(meta("Dine In", { coverCount: 2 }))).toEqual({ cover_count: 2 });
  });
});

describe("buildKotModeTag", () => {
  it("names each mode", () => {
    expect(buildKotModeTag(meta("Dine In", { tableName: "t4" }))).toBe("[TABLE T4]");
    expect(buildKotModeTag(meta("Dine In"))).toBe("[DINE IN]");
    expect(buildKotModeTag(meta("Takeaway", { tokenNumber: "T-3" }))).toBe("[TAKEAWAY #T-3]");
    expect(buildKotModeTag(meta("Takeaway"))).toBe("[TAKEAWAY]");
    expect(buildKotModeTag(meta("Delivery"))).toBe("[DELIVERY]");
    expect(buildKotModeTag(meta("Online", { aggregatorPlatform: "swiggy" }))).toBe("[ONLINE - SWIGGY]");
    expect(buildKotModeTag(meta("Online"))).toBe("[ONLINE]");
    expect(buildKotModeTag(meta(null))).toBeNull();
  });
});

describe("buildPackagingNote / orderModeForMode", () => {
  it("packs takeaway and delivery only", () => {
    expect(buildPackagingNote(meta("Takeaway"))).toBe("PACK FOR TAKEAWAY");
    expect(buildPackagingNote(meta("Delivery"))).toBe("PACK FOR DELIVERY — SEAL CONTAINERS");
    expect(buildPackagingNote(meta("Dine In"))).toBeNull();
    expect(buildPackagingNote(meta("Online"))).toBeNull();
  });
  it("maps order types to modal keys", () => {
    expect(orderModeForMode("Dine In")).toBe("DINE_IN");
    expect(orderModeForMode("Takeaway")).toBe("TAKEAWAY");
    expect(orderModeForMode("Delivery")).toBe("DELIVERY");
    expect(orderModeForMode("Online")).toBe("ONLINE");
    expect(orderModeForMode("x")).toBeNull();
    expect(orderModeForMode(undefined)).toBeNull();
  });
});
