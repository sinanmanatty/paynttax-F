import { describe, expect, it } from "vitest";
import {
  addProductLine,
  changeLineQty,
  getUnsellableReason,
  isStockTracked,
  isUnitTracked,
  makeLineKey,
} from "./posCartRules";

describe("makeLineKey", () => {
  it("joins product and batch, with none when there is no batch", () => {
    expect(makeLineKey(5)).toBe("5::none");
    expect(makeLineKey(5, 9)).toBe("5::9");
    expect(makeLineKey(5, null)).toBe("5::none");
    expect(makeLineKey(5, 0)).toBe("5::none");
  });
});

describe("isStockTracked / isUnitTracked", () => {
  it("honours an explicit backend flag", () => {
    expect(isStockTracked({ is_inventory_tracked: false })).toBe(false);
    expect(isStockTracked({ is_inventory_tracked: true, item_type: "service" })).toBe(true);
  });
  it("falls back to item type and the non-inventory flag", () => {
    expect(isStockTracked({ item_type: "service" })).toBe(false);
    expect(isStockTracked({ item_type: "Service" })).toBe(false);
    expect(isStockTracked({ is_non_inventory: true })).toBe(false);
    expect(isStockTracked({})).toBe(true);
  });
  it("detects serial and imei tracking only", () => {
    expect(isUnitTracked({ tracking_mode: "serial" })).toBe(true);
    expect(isUnitTracked({ tracking_mode: "IMEI" })).toBe(true);
    expect(isUnitTracked({ tracking_mode: "quantity" })).toBe(false);
    expect(isUnitTracked({})).toBe(false);
  });
});

describe("getUnsellableReason", () => {
  it("blocks raw materials", () => {
    expect(getUnsellableReason({ name: "Flour", item_type: "raw_material", price: 5 })).toBe(
      "Flour is a Raw Material and cannot be sold directly",
    );
  });
  it("blocks a missing or zero price", () => {
    expect(getUnsellableReason({ name: "A", price: 0 })).toBe("A has no selling price set");
    expect(getUnsellableReason({ price: "x" })).toBe("Item has no selling price set");
  });
  it("blocks known out of stock for tracked items only", () => {
    expect(getUnsellableReason({ name: "B", price: 5, stock: 0 })).toBe("B is out of stock");
    expect(getUnsellableReason({ name: "B", price: 5, stock: 0, item_type: "service" })).toBeNull();
  });
  it("allows unknown stock and in-stock items", () => {
    expect(getUnsellableReason({ name: "C", price: 5, stock: null })).toBeNull();
    expect(getUnsellableReason({ name: "C", price: 5, stock: 3 })).toBeNull();
  });
});

describe("addProductLine", () => {
  const product = { id: 1, name: "Rice", price: 100, tax_pct: 5 };

  it("adds a fresh line with qty 1 and the base price remembered", () => {
    const r = addProductLine([], product);
    expect(r.isNew).toBe(true);
    expect(r.lineKey).toBe("1::none");
    expect(r.cart).toHaveLength(1);
    expect(r.cart[0]).toMatchObject({
      id: 1, name: "Rice", qty: 1, line_key: "1::none", batch_cost: 0, expiry_date: null,
      list_base_price: r.cart[0].price, list_base_rate: r.cart[0].rate,
    });
    expect(r.cart[0].batch_id).toBeUndefined();
  });

  it("increments the same line instead of adding another", () => {
    const first = addProductLine([], product).cart;
    const r = addProductLine(first, product);
    expect(r.isNew).toBe(false);
    expect(r.cart).toHaveLength(1);
    expect(r.cart[0].qty).toBe(2);
  });

  it("keeps different batches of one product on separate lines", () => {
    const a = addProductLine([], product, 10, "B10").cart;
    const r = addProductLine(a, product, 11, "B11");
    expect(r.cart.map((l: any) => l.line_key)).toEqual(["1::10", "1::11"]);
  });

  it("records batch details and cost", () => {
    const r = addProductLine([], product, 10, "B10", "2027-01-01", 60, { tax_excl_rate: 90, tax_incl_rate: 94.5 });
    expect(r.cart[0]).toMatchObject({
      batch_id: 10, batch_no: "B10", expiry_date: "2027-01-01", batch_cost: 60,
      batch_tax_excl_rate: 90, batch_tax_incl_rate: 94.5,
    });
  });

  it("does not change the cart it was given", () => {
    const start = addProductLine([], product).cart;
    const copy = JSON.stringify(start);
    addProductLine(start, product);
    expect(JSON.stringify(start)).toBe(copy);
  });
});

describe("changeLineQty", () => {
  const cart = [
    { line_key: "1::none", qty: 2 },
    { line_key: "2::none", qty: 1 },
  ] as any[];

  it("increases and decreases one line", () => {
    expect(changeLineQty(cart, "1::none", "inc")).toEqual({ kind: "cart", cart: [{ line_key: "1::none", qty: 3 }, cart[1]] });
    expect(changeLineQty(cart, "1::none", "dec")).toEqual({ kind: "cart", cart: [{ line_key: "1::none", qty: 1 }, cart[1]] });
  });
  it("drops a line that reaches zero", () => {
    expect(changeLineQty(cart, "2::none", "dec")).toEqual({ kind: "cart", cart: [cart[0]] });
  });
  it("removes a line on remove", () => {
    expect(changeLineQty(cart, "1::none", "remove")).toEqual({ kind: "cart", cart: [cart[1]] });
  });
  it("leaves other lines alone for an unknown key", () => {
    expect(changeLineQty(cart, "9::none", "inc")).toEqual({ kind: "cart", cart });
  });

  describe("serial / imei lines", () => {
    const unit = { line_key: "7::none", tracking_mode: "serial", qty: 2, unit_ids: [1, 2] };
    it("asks to reopen the picker on inc", () => {
      expect(changeLineQty([unit], "7::none", "inc")).toEqual({ kind: "reopen-picker", item: unit });
    });
    it("drops the last selected unit on dec", () => {
      const r: any = changeLineQty([unit], "7::none", "dec");
      expect(r.cart[0]).toMatchObject({ qty: 1, unit_ids: [1] });
    });
    it("removes the line when the last unit goes", () => {
      expect(changeLineQty([{ ...unit, qty: 1, unit_ids: [1] }], "7::none", "dec")).toEqual({ kind: "cart", cart: [] });
    });
    it("removes the line on remove", () => {
      expect(changeLineQty([unit], "7::none", "remove")).toEqual({ kind: "cart", cart: [] });
    });
  });
});
