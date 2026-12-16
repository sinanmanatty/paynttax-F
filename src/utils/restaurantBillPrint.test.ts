import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("./printCompanyProfile", () => ({
  createBasePrintSnapshot: async (b: Record<string, unknown>) => ({
    ...b,
    companyName: "Spice Garden",
    companyAddress: "12 Beach Rd",
    companyPhone: "+91 400 111",
    trn: "TRN1",
    currencySymbol: "INR",
    country: "India",
  }),
}));

const getKotById = vi.fn();
vi.mock("../services/creations/kotMasterService", () => ({
  getKotById: (id: number) => getKotById(id),
}));

import {
  buildRestaurantBillPrintSnapshot,
  isRestaurantInvoice,
  resolveRestaurantOrderMode,
  type RestaurantInvoice,
} from "./restaurantBillPrint";

const line = (over: Record<string, unknown> = {}) => ({
  id: 1,
  product_id: 10,
  product_name: "Butter Chicken",
  qty: 2,
  unit: "Nos",
  rate: 200,
  amount: 400,
  discount_pct: 0,
  discount_amt: 0,
  tax_pct: 5,
  tax_amt: 20,
  total: 420,
  taxable_base: 400,
  ...over,
});

const invoice = (over: Record<string, unknown> = {}): RestaurantInvoice =>
  ({
    id: 9,
    admin_id: 1,
    invoice_no: "INV-0009",
    invoice_date: "2026-10-27T10:00:00Z",
    customer_name: "Asha",
    phone: "9000000001",
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: "CASH",
    sub_total: 400,
    tax_amount: 20,
    discount_amount: 0,
    adjustment_amount: 0,
    grand_total: 420,
    status: "posted",
    created_at: "2026-10-27T10:00:00Z",
    order_meta_json: null,
    items: [line()],
    ...over,
  }) as unknown as RestaurantInvoice;

const deepFreeze = <T,>(o: T): T => {
  Object.values(o as object).forEach((v) => typeof v === "object" && v && deepFreeze(v));
  return Object.freeze(o);
};

describe("restaurant bill snapshot", () => {
  it("dine-in: order type, table and covers", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ order_meta_json: { cover_count: 3 } }),
      [],
      { orderMode: "Dine In", tableName: "T4", coverCount: 3 },
    );
    expect(snap.orderTypeLabel).toBe("Dine In");
    expect(snap.tableName).toBe("T4");
    expect(snap.coverCount).toBe(3);
    expect(snap.tokenNumber).toBeUndefined();
    expect(snap.deliveryAddress).toBeUndefined();
  });

  it("takeaway: token and meta phone fallback, no table", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ phone: undefined, order_meta_json: { token_number: "T-7", customer_phone: "9111" } }),
      [],
      { orderMode: "Takeaway", tableName: "STALE" },
    );
    expect(snap.orderTypeLabel).toBe("Takeaway");
    expect(snap.tokenNumber).toBe("T-7");
    expect(snap.customerPhone).toBe("9111");
    expect(snap.tableName).toBeUndefined();
  });

  it("delivery: address from the saved invoice, no table/token", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ order_meta_json: { delivery_address: "44 Hill St", is_cod: true } }),
      [],
    );
    expect(snap.orderTypeLabel).toBe("Delivery");
    expect(snap.deliveryAddress).toBe("44 Hill St");
    expect(snap.customerAddress).toBe("44 Hill St");
    expect(snap.tableName).toBeUndefined();
    expect(snap.tokenNumber).toBeUndefined();
  });

  it("online: platform and platform order id from the saved invoice, not for other modes", async () => {
    const online = await buildRestaurantBillPrintSnapshot(
      invoice({ order_meta_json: { aggregator_platform: "Swiggy", platform_order_id: "SW-77" } }),
      [],
    );
    expect(online.orderTypeLabel).toBe("Online");
    expect(online.platformName).toBe("Swiggy");
    expect(online.platformOrderId).toBe("SW-77");
    expect(online.driverName).toBeUndefined();
    expect(online.isCod).toBeUndefined();
  });

  it("online just settled: live meta fills platform when nothing is saved", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(invoice({ order_meta_json: {} }), [], {
      orderMode: "Online",
      aggregatorPlatform: "Zomato",
      platformOrderId: "Z-9",
    });
    expect(snap.platformName).toBe("Zomato");
    expect(snap.platformOrderId).toBe("Z-9");
  });

  it("delivery: rider and cash on delivery; never the pickup pin", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({
        order_meta_json: { delivery_address: "44 Hill St", driver_name: "Ravi", is_cod: true, rider_pickup_pin: "1234" },
      }),
      [],
    );
    expect(snap.driverName).toBe("Ravi");
    expect(snap.isCod).toBe(true);
    expect(JSON.stringify(snap)).not.toContain("1234");
    expect(snap.platformName).toBeUndefined();
  });

  it("delivery without COD: isCod stays unset", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ order_meta_json: { delivery_address: "44 Hill St", is_cod: false } }),
      [],
    );
    expect(snap.isCod).toBeUndefined();
  });

  it("dine-in carries no platform, rider or COD even if the meta has them", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ order_meta_json: { cover_count: 2, driver_name: "Ravi", aggregator_platform: "X", is_cod: true } }),
      [],
      { orderMode: "Dine In", tableName: "T1" },
    );
    expect(snap.platformName).toBeUndefined();
    expect(snap.driverName).toBeUndefined();
    expect(snap.isCod).toBeUndefined();
  });

  it("combo lines keep their persisted combo name; amounts untouched", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({
        items: [
          line({ product_name: "Burger", bundle_name: "Lunch Combo", bundle_instance_id: "a", rate: 100, total: 105, amount: 100, tax_amt: 5 }),
          line({ id: 2, product_name: "Fries", bundle_name: "Lunch Combo", bundle_instance_id: "a", rate: 0, total: 0, amount: 0, tax_amt: 0 }),
          line({ id: 3, product_name: "Tea" }),
        ],
      }),
      [],
    );
    expect(snap.items.map((i) => i.comboName)).toEqual(["Lunch Combo", "Lunch Combo", undefined]);
    expect(snap.items[0].total).toBe(105);
    expect(snap.items[1].total).toBe(0);
  });

  it("additional charges: only persisted product-less lines, totals are persisted", async () => {
    const withCharges = invoice({
      sub_total: 450,
      tax_amount: 20,
      grand_total: 470,
      items: [
        line(),
        line({ id: 2, product_id: null, product_name: "Packaging", qty: 1, rate: 30, amount: 30, tax_pct: 0, tax_amt: 0, total: 30, taxable_base: 30 }),
        line({ id: 3, product_id: null, product_name: "Delivery Charge", qty: 1, rate: 20, amount: 20, tax_pct: 0, tax_amt: 0, total: 20, taxable_base: 20 }),
      ],
    });
    const snap = await buildRestaurantBillPrintSnapshot(withCharges, []);
    // product-less lines are NOT assumed to be charges (open items are too);
    // they print as ordinary persisted lines, flagged only by an explicit id.
    expect(snap.items.map((i) => i.isCharge)).toEqual([false, false, false]);
    expect(snap.items.map((i) => i.name)).toEqual(["Butter Chicken", "Packaging", "Delivery Charge"]);
    expect([snap.subtotal, snap.taxAmount, snap.total]).toEqual([450, 20, 470]);

    const none = await buildRestaurantBillPrintSnapshot(invoice({ order_meta_json: { token_number: "T-1" } }), []);
    expect(none.items).toHaveLength(1);
    expect(none.items.some((i) => i.isCharge)).toBe(false);

    const flagged = await buildRestaurantBillPrintSnapshot(
      invoice({ items: [line(), line({ id: 2, product_id: null, product_name: "Packaging", pos_order_charge_id: 77 })] }),
      [],
    );
    expect(flagged.items.map((i) => i.isCharge)).toEqual([false, true]);
    expect(none.total).toBe(420);
  });

  it("persisted line discount is forwarded, not recomputed", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ discount_amount: 40, items: [line({ discount_pct: 10, discount_amt: 40 })] }),
      [],
    );
    expect(snap.items[0].discountAmount).toBe(40);
    expect(snap.items[0].discountPercent).toBe(10);
    expect(snap.discount).toBe(40);
  });

  it("split payments: persisted legs only, mode MULTIPLE", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({
        payment_method: "MULTIPLE",
        payments: [
          { id: 1, mode: "CASH", amount: 120, bank_id: null },
          { id: 2, mode: "BANK", amount: 300, bank_id: 5 },
        ],
      }),
      [{ id: 5, name: "HDFC", account_name: "Spice", account_number: "1" }],
    );
    expect(snap.paymentMode).toBe("MULTIPLE");
    expect(snap.payments).toEqual([
      { id: 1, mode: "CASH", amount: 120, bank_id: null },
      { id: 2, mode: "BANK", amount: 300, bank_id: 5 },
    ]);
  });

  it("single payment is not split into invented legs", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(invoice({ payments: [] }), []);
    expect(snap.paymentMode).toBe("CASH");
    expect(snap.payments).toEqual([{ mode: "CASH", amount: 420 }]);
  });

  it("saved-bill reprint uses only the saved invoice and never mutates it", async () => {
    const saved = deepFreeze(
      invoice({ order_meta_json: { token_number: "T-9" }, grand_total: 420 }),
    );
    const snap = await buildRestaurantBillPrintSnapshot(saved, []);
    expect(snap.invoiceNo).toBe("INV-0009");
    expect(snap.orderTypeLabel).toBe("Takeaway");
    expect(snap.tableName).toBeUndefined(); // not persisted -> never invented
    expect(snap.total).toBe(420);
    expect(snap.documentStatus).toBe("posted");
  });

  it("non-restaurant invoice gets no restaurant header fields", async () => {
    const snap = await buildRestaurantBillPrintSnapshot(invoice(), []);
    expect(snap.orderTypeLabel).toBeUndefined();
    expect(snap.tableName).toBeUndefined();
    expect(snap.deliveryAddress).toBeUndefined();
  });

  it("isRestaurantInvoice keys on persisted source_type kot only", () => {
    expect(isRestaurantInvoice({ source_type: "kot" })).toBe(true);
    expect(isRestaurantInvoice({ source_type: "sales_order" })).toBe(false);
    expect(isRestaurantInvoice({})).toBe(false);
  });

  it("saved dine-in reprint recovers the table from the source KOT (read-only GET)", async () => {
    getKotById.mockReset();
    getKotById.mockResolvedValueOnce({ data: { data: { table_name: "T9", order_meta_json: null } } });
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ source_type: "kot", source_ids: [31] }),
      [],
    );
    expect(getKotById).toHaveBeenCalledWith(31);
    expect(snap.orderTypeLabel).toBe("Dine In");
    expect(snap.tableName).toBe("T9");
  });

  it("several different source tables: table omitted, never guessed", async () => {
    getKotById.mockReset();
    getKotById
      .mockResolvedValueOnce({ data: { data: { table_name: "T1" } } })
      .mockResolvedValueOnce({ data: { data: { table_name: "T2" } } });
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ source_type: "kot", source_ids: [1, 2], order_meta_json: { cover_count: 2 } }),
      [],
    );
    expect(snap.orderTypeLabel).toBe("Dine In");
    expect(snap.tableName).toBeUndefined();
  });

  it("KOT fetch failure: no table, bill still builds", async () => {
    getKotById.mockReset();
    getKotById.mockRejectedValueOnce(new Error("net"));
    const snap = await buildRestaurantBillPrintSnapshot(
      invoice({ source_type: "kot", source_ids: [5], order_meta_json: { token_number: "T-2" } }),
      [],
    );
    expect(snap.tableName).toBeUndefined();
    expect(snap.orderTypeLabel).toBe("Takeaway");
    expect(snap.total).toBe(420);
  });

  it("resolveRestaurantOrderMode: live wins, meta infers, empty is null", () => {
    expect(resolveRestaurantOrderMode({ token_number: "1" }, { orderMode: "Delivery" })).toBe("Delivery");
    expect(resolveRestaurantOrderMode({ aggregator_platform: "Swiggy" })).toBe("Online");
    expect(resolveRestaurantOrderMode({})).toBeNull();
    expect(resolveRestaurantOrderMode(null)).toBeNull();
  });

  it("builder is read-only: no invoice/payment write service is referenced", () => {
    const src = readFileSync("src/utils/restaurantBillPrint.ts", "utf8");
    expect(src).not.toMatch(/createInvoice|updateInvoice|postInvoice|payInvoice|cancelInvoice|api\.(post|put|delete)/);
  });
});
