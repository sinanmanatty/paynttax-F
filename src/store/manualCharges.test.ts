import { beforeEach, describe, expect, it } from "vitest";
import { usePosOrderStore } from "./posOrderStore";
import { calcPreviewSalesInvoice } from "../utils/marginPreview";

describe("Manual Custom Additional Charges (Option A)", () => {
  beforeEach(() => {
    usePosOrderStore.getState().resetOrder();
  });

  it("adds custom charges with unique identifiers and isFeeLine: true", () => {
    const store = usePosOrderStore.getState();
    store.addManualCharge("Service Charge", 50.0);
    store.addManualCharge("Delivery Fee", 35.5);

    const { cart } = usePosOrderStore.getState();
    expect(cart).toHaveLength(2);

    const [c1, c2] = cart;
    expect(c1.product_name).toBe("Service Charge");
    expect(c1.rate).toBe(50.0);
    expect(c1.isFeeLine).toBe(true);
    expect(c1.product_id).toBeUndefined();
    expect(c1.qty).toBe(1);

    expect(c2.product_name).toBe("Delivery Fee");
    expect(c2.rate).toBe(35.5);
    expect(c2.isFeeLine).toBe(true);
    expect(c2.line_key).not.toBe(c1.line_key);
  });

  it("updates and removes custom charges independently", () => {
    const store = usePosOrderStore.getState();
    store.addManualCharge("Gift Wrap", 20.0);
    store.addManualCharge("Late Fee", 15.0);

    let { cart } = usePosOrderStore.getState();
    const giftWrapKey = cart[0].line_key;
    const lateFeeKey = cart[1].line_key;

    // Update gift wrap amount
    usePosOrderStore.getState().updateManualCharge(giftWrapKey, 25.0);
    cart = usePosOrderStore.getState().cart;
    expect(cart.find((l) => l.line_key === giftWrapKey)?.rate).toBe(25.0);
    expect(cart.find((l) => l.line_key === lateFeeKey)?.rate).toBe(15.0);

    // Remove late fee
    usePosOrderStore.getState().removeManualCharge(lateFeeKey);
    cart = usePosOrderStore.getState().cart;
    expect(cart).toHaveLength(1);
    expect(cart[0].line_key).toBe(giftWrapKey);
  });

  it("correctly includes manual charges in invoice grand_total and subtotal", () => {
    const store = usePosOrderStore.getState();
    store.addItem({
      id: 101,
      name: "Burger",
      price: 150.0,
      tax_pct: 5,
    });
    store.addManualCharge("Delivery Charge", 40.0);
    store.addManualCharge("Packaging Charge", 15.0);

    const { cart } = usePosOrderStore.getState();
    const { totals } = calcPreviewSalesInvoice(cart, "exclusive", 0);

    // Burger = 150 (subtotal), tax = 7.50
    // Fees = 40 + 15 = 55 (subtotal), tax = 0
    // Subtotal = 150 + 55 = 205
    // Grand Total = 205 + 7.50 = 212.50
    expect(totals.sub_total).toBe(205.0);
    expect(totals.grand_total).toBe(212.5);
  });

  it("separates products from charges so KOT building excludes fee lines", () => {
    const store = usePosOrderStore.getState();
    store.addItem({
      id: 101,
      name: "Pizza",
      price: 250.0,
    });
    store.addManualCharge("Service Charge", 25.0);

    const { cart } = usePosOrderStore.getState();
    // Replicating buildKotItems filtering:
    const kotItems = cart.filter((l) => !l.isFeeLine);
    expect(kotItems).toHaveLength(1);
    expect(kotItems[0].product_name).toBe("Pizza");

    // Product lines for CartPanel display
    const productGridLines = cart.filter((l) => !l.isFeeLine);
    expect(productGridLines).toHaveLength(1);
    expect(productGridLines[0].product_name).toBe("Pizza");
  });

  it("does not allow zero or negative amounts or blank names", () => {
    const store = usePosOrderStore.getState();
    store.addManualCharge("", 50.0);
    store.addManualCharge("Valid Charge", 0);
    store.addManualCharge("Negative Charge", -10.0);

    const { cart } = usePosOrderStore.getState();
    expect(cart).toHaveLength(0);
  });
});
