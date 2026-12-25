import { describe, expect, it } from "vitest";
import {
  addProductLine,
  changeLineQty,
  editedCartLine,
  getUnsellableReason,
  isStockTracked,
  isUnitTracked,
  makeLineKey,
  setComboLineQty,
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

// ── Combo lines ─────────────────────────────────────────────────────────────
// Test Combo Min: A (normally 15) + Soap (normally 40) for 33.
const a = { id: 38, name: "A", selling_price_exc_tax: 15, tax_pct: 0 };
const soap = { id: 15, name: "Soap", selling_price_exc_tax: 40, tax_pct: 18 };
const comboLine = (product: any, price: number, qty = 1, instance = "i1", more: any = {}) => ({
  ...product, price, rate: price, qty, line_key: `${makeLineKey(product.id, more.batch_id)}:bundle:${instance}`,
  list_base_price: product.selling_price_exc_tax, list_base_rate: product.selling_price_exc_tax,
  bundle_id: 5, bundle_instance_id: instance, bundle_name: "Test Combo Min", bundle_price: 33, ...more,
});
const combo = (instance = "i1") => [comboLine(a, 9, 1, instance), comboLine(soap, 24, 1, instance)];
const plain = (product: any, qty = 1, more: any = {}) =>
  ({ ...product, price: product.selling_price_exc_tax, rate: product.selling_price_exc_tax, qty,
    line_key: makeLineKey(product.id), ...more });
/** The server's check on every combo it is sent: all parts, in the same number of sets. */
const serverAccepts = (cart: any[], parts: Record<number, number> = { 38: 1, 15: 1 }) => {
  const groups = new Map<string, Record<number, number>>();
  cart.filter((line) => line.bundle_id).forEach((line) => {
    const group = groups.get(line.bundle_instance_id) || {};
    groups.set(line.bundle_instance_id, { ...group, [line.id]: (group[line.id] || 0) + line.qty });
  });
  return [...groups.values()].every((group) =>
    Object.keys(group).sort().join() === Object.keys(parts).sort().join()
    && new Set(Object.entries(parts).map(([id, qty]) => group[Number(id)] / qty)).size === 1);
};
const show = (cart: any[]) => cart.map((line) => [line.name, line.qty, line.price, line.bundle_id ? "combo" : "plain"]);
const keys = (cart: any[]) => cart.map((line) => line.line_key);
/** What pressing a line's button does to the cart. */
const press = (cart: any[], index: number, type: string, priceRemoved = false) => {
  const change = changeLineQty(cart, cart[index].line_key, type);
  if (change.kind !== "combo") throw new Error(`unexpected ${change.kind}`);
  const next = setComboLineQty(cart, change.item.line_key, change.qty, priceRemoved);
  expect(serverAccepts(next)).toBe(true);
  expect(new Set(keys(next)).size).toBe(next.length);
  return next;
};

describe("a combo's lines", () => {
  it("go back to the normal price when one of them is removed", () => {
    const next = press(combo(), 1, "remove");
    expect(show(next)).toEqual([["A", 1, 15, "plain"]]);
    expect(next[0]).toMatchObject({ rate: 15, line_key: "38::none", bundle_id: undefined, bundle_instance_id: undefined });
    expect(show(press(combo(), 0, "remove"))).toEqual([["Soap", 1, 40, "plain"]]);
    expect(show(press(combo(), 1, "dec"))).toEqual([["A", 1, 15, "plain"]]);
  });

  it("take the next tap on the same product once they are ordinary", () => {
    const next = press(combo(), 1, "remove");
    expect(show(addProductLine(next, a).cart)).toEqual([["A", 2, 15, "plain"]]);
  });

  it("stay as they are when one is raised: the extra is a line of its own at the normal price", () => {
    const once = press(combo(), 1, "inc");
    expect(show(once)).toEqual([["A", 1, 9, "combo"], ["Soap", 1, 24, "combo"], ["Soap", 1, 40, "plain"]]);
    expect(once[2].line_key).toBe("15::none");
    expect(show(press(once, 1, "inc"))).toEqual([["A", 1, 9, "combo"], ["Soap", 1, 24, "combo"], ["Soap", 2, 40, "plain"]]);
  });

  it("end when one is lowered below what the combo holds", () => {
    const breakfast = [comboLine({ id: 21, name: "Biscuit", selling_price_exc_tax: 10 }, 8.2873, 2),
      comboLine({ id: 17, name: "Tea", selling_price_exc_tax: 0.5 }, 0.4144, 250)];
    const next = setComboLineQty(breakfast, breakfast[0].line_key, 1, false);
    expect(show(next)).toEqual([["Biscuit", 1, 10, "plain"], ["Tea", 250, 0.5, "plain"]]);
    expect(show(setComboLineQty(breakfast, breakfast[1].line_key, 250.3, false))).toEqual([
      ["Biscuit", 2, 8.2873, "combo"], ["Tea", 250, 0.4144, "combo"], ["Tea", 0.3, 0.5, "plain"]]);
  });

  it("leave another combo of the same kind, and ordinary lines, alone", () => {
    const cart = [...combo("i1"), plain({ id: 7, name: "Milk", selling_price_exc_tax: 60 }), ...combo("i2")];
    expect(show(press(cart, 1, "remove"))).toEqual([["A", 1, 15, "plain"], ["Milk", 1, 60, "plain"],
      ["A", 1, 9, "combo"], ["Soap", 1, 24, "combo"]]);
  });

  it("join the cart's own line of the product, at that line's price list price", () => {
    const listed = plain(a, 2, { price: 13.5, rate: 13.5, price_source: "price_list" });
    expect(show(press([listed, ...combo()], 2, "remove"))).toEqual([["A", 3, 13.5, "plain"]]);
    expect(show(press([...combo(), listed], 0, "inc"))).toEqual([["A", 1, 9, "combo"], ["Soap", 1, 24, "combo"],
      ["A", 3, 13.5, "plain"]]);
  });

  it("do not take over, or lose, a price, discount or note the cashier typed", () => {
    for (const typed of [{ price: 12.5, rate: 12.5, price_source: "manual" }, { discount_pct: 10 }, { specification: "gift" }]) {
      const next = press([plain(a, 1, typed), ...combo()], 2, "remove");
      expect(next).toHaveLength(2);
      expect(next[0]).toMatchObject({ qty: 1, ...typed });
      expect(next[1]).toMatchObject({ qty: 1, price: 15 });
      expect(changeLineQty(next, next[1].line_key, "inc")).toMatchObject({ kind: "cart", cart: [{ qty: 1 }, { qty: 2 }] });
    }
  });

  it("forget a price or discount hidden behind the combo's price", () => {
    const [part, other] = combo();
    const next = press([{ ...part, price: 11, rate: 11, price_source: "manual", discount_pct: 5 }, other], 1, "remove");
    expect(next[0]).toMatchObject({ price: 15, rate: 15, price_source: undefined, discount_pct: 0 });
  });

  it("are ordinary products once the cashier took the combo's price off, and keep what was typed since", () => {
    const [part, other] = combo();
    const typed = { ...part, price: 11, rate: 11, price_source: "manual", discount_pct: 5 };
    expect(show(press([typed, other], 0, "inc", true))).toEqual([["A", 2, 11, "plain"], ["Soap", 1, 40, "plain"]]);
    expect(press([typed, other], 1, "remove", true)[0]).toMatchObject({ price: 11, price_source: "manual", discount_pct: 5 });
    expect(press([{ ...part, discount_pct: 5 }, other], 1, "remove", true)[0]).toMatchObject({ price: 15, discount_pct: 5 });
  });

  it("keep their batch, at the batch's own price", () => {
    const batch = { batch_id: 4, batch_no: "B4", list_base_price: 14, list_base_rate: 14 };
    const cart = [comboLine(a, 9, 1, "i1", batch), comboLine(soap, 24)];
    expect(press(cart, 1, "remove")[0]).toMatchObject({ price: 14, batch_id: 4, batch_no: "B4", line_key: "38::4" });
    expect(press(cart, 0, "inc")[2]).toMatchObject({ qty: 1, price: 14, batch_id: 4, line_key: "38::4" });
  });

  it("use the product's price in a sale that was held before the normal price was kept on the line", () => {
    const held = combo().map((line) => ({ ...line, list_base_price: undefined, list_base_rate: undefined }));
    expect(show(press(held, 1, "remove"))).toEqual([["A", 1, 15, "plain"]]);
  });

  it("send one more unit of a serial item to the unit picker as an ordinary item", () => {
    const phone = comboLine({ ...a, tracking_mode: "serial" }, 9);
    const change = changeLineQty([phone, comboLine(soap, 24)], phone.line_key, "inc");
    expect(change).toMatchObject({ kind: "reopen-picker", item: { id: 38, price: 15, bundle_id: undefined } });
  });
});

describe("editedCartLine", () => {
  it("keeps the combo's own line key, so a tap on the product does not raise the combo", () => {
    const cart = combo();
    const edited = editedCartLine(cart[0], { ...cart[0], specification: "gift" });
    expect(edited).toMatchObject({ line_key: cart[0].line_key, specification: "gift", qty: 1, price: 9, price_source: undefined });
    expect(show(addProductLine([edited, cart[1]], a).cart)).toEqual([["A", 1, 9, "combo"], ["Soap", 1, 24, "combo"], ["A", 1, 15, "plain"]]);
  });
  it("makes typed values safe and marks a typed price", () => {
    const line = plain(a);
    expect(editedCartLine(line, { ...line, price: 11 })).toMatchObject({ price: 11, rate: 11, price_source: "manual", line_key: "38::none" });
    expect(editedCartLine(line, { ...line, price: -5, qty: -1, discount_pct: 250 })).toMatchObject({ price: 0, qty: 0, discount_pct: 100 });
    expect(editedCartLine(line, { ...line, batch_id: 4 }).line_key).toBe("38::4");
  });
});
