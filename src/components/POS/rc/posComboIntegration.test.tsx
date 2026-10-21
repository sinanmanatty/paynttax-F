// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";
import { usePosOrderStore, type OrderType } from "../../../store/posOrderStore";
import { calcCartTotalsWithOffers } from "../../../utils/offerCartPreview";
import type { Bundle } from "../../../services/inventory/bundleService";
import type { OfferPreview } from "../../../services/billing/offerResolutionService";

afterEach(cleanup);

const sampleOrderTypes: OrderType[] = [
  { id: 1, name: "Dine In", order_mode: "Dine In" },
  { id: 2, name: "Takeaway", order_mode: "Takeaway" },
];

const burgerMealBundle: Bundle = {
  id: 10,
  name: "Burger Meal Combo",
  barcode: "BND-BURGER-01",
  price: 160.0,
  is_active: true,
  return_note_available: false,
  items: [
    { id: 1, product_id: 101, qty: 1, product_name: "Burger" },
    { id: 2, product_id: 102, qty: 1, product_name: "Coke" },
  ],
};

describe("PAYNTTAX Restaurant/Cafe POS Combo Integration (Phase 2)", () => {
  beforeEach(() => {
    usePosOrderStore.getState().resetOrder();
  });

  it("Scenario 1: allows cashier to select, edit quantity and remove combos before sending to kitchen", () => {
    const store = usePosOrderStore.getState();

    // 1. Add combo to cart
    store.addCombo(burgerMealBundle, 1);
    let cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(1);
    const comboLine = cart[0];
    expect(comboLine.isComboParent).toBe(true);
    expect(comboLine.product_name).toBe("Burger Meal Combo");
    expect(comboLine.rate).toBe(160.0);
    expect(comboLine.qty).toBe(1);
    expect(comboLine.sentToKot).toBe(false);
    expect(comboLine.comboComponents).toEqual([
      { product_id: 101, product_name: "Burger", qty: 1, unit: "Nos" },
      { product_id: 102, product_name: "Coke", qty: 1, unit: "Nos" },
    ]);

    // 2. Increase quantity
    store.updateQty(comboLine.line_key, 1);
    cart = usePosOrderStore.getState().cart;
    expect(cart[0].qty).toBe(2);

    // 3. Render CartPanel and check visual representation
    const { rerender } = render(
      <CartPanel
        cart={cart}
        orderTypes={sampleOrderTypes}
        activeOrderType={sampleOrderTypes[0]}
        onOrderTypeChange={() => {}}
        onUpdateQty={usePosOrderStore.getState().updateQty}
        onRemoveLine={usePosOrderStore.getState().removeLine}
        discountAmount={0}
        onDiscountClick={() => {}}
        splitMode={false}
        onToggleSplit={() => {}}
        customerName="Walk-in Customer"
        onCustomerClick={() => {}}
        itemStatusById={{}}
      />,
    );

    // Unsent combo parent should display combo name and badge
    expect(screen.getByText("Burger Meal Combo")).toBeDefined();
    expect(screen.getByText("Combo")).toBeDefined();

    // Included components scaled by combo qty (2 * 1 = 2)
    expect(screen.getAllByText("2×").length).toBe(2);
    expect(screen.getByText("Burger")).toBeDefined();
    expect(screen.getByText("Coke")).toBeDefined();

    // Price for 2 combos @ 160 = ₹320.00 (appears in line total, subtotal, and grand total)
    expect(screen.getAllByText("₹320.00").length).toBe(3);
    expect(screen.getByText("@ ₹160.00")).toBeDefined();

    // Critical: Unsent combo parent should NOT have a SENT badge or ↳ prefix
    expect(screen.queryByText("SENT")).toBeNull();
    expect(screen.queryByText("↳")).toBeNull();

    // 4. Remove combo
    store.removeLine(comboLine.line_key);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(0);

    rerender(
      <CartPanel
        cart={cart}
        orderTypes={sampleOrderTypes}
        activeOrderType={sampleOrderTypes[0]}
        onOrderTypeChange={() => {}}
        onUpdateQty={() => {}}
        onRemoveLine={() => {}}
        discountAmount={0}
        onDiscountClick={() => {}}
        splitMode={false}
        onToggleSplit={() => {}}
        customerName="Walk-in Customer"
        onCustomerClick={() => {}}
        itemStatusById={{}}
      />,
    );
    expect(screen.queryByText("Burger Meal Combo")).toBeNull();
  });

  it("Scenario 2: correct cart pricing for mixed combo + normal products with active offer", () => {
    const store = usePosOrderStore.getState();

    // 1 Combo @ 160.0 (Burger + Coke)
    store.addCombo(burgerMealBundle, 1);

    // 1 Standalone Pasta @ 200.0 (eligible for 50% offer -> 100.0)
    store.addItem({
      id: 201,
      product_name: "Pasta",
      product_code: "PST-01",
      price: 200.0,
      tax_pct: 5.0,
    });

    const cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(2);

    // Active offer on Pasta (id 201) and Burger (id 101)
    const offerPreviews: Record<number, OfferPreview> = {
      201: {
        applies: true,
        campaign_id: 1,
        campaign_name: "Pasta 50% Off",
        campaign_item_id: 11,
        normal_rate: 200.0,
        offer_rate: 100.0,
        offer_percent: 50.0,
        discount_type: "PERCENTAGE",
        eligible_qty: 1,
        normal_qty: 0,
        remaining_allowance: 10,
        reason: "ok",
        message: "",
      },
      // Offer on Burger (product_id 101) MUST NOT affect the combo
      101: {
        applies: true,
        campaign_id: 2,
        campaign_name: "Burger Fest 50% Off",
        campaign_item_id: 12,
        normal_rate: 150.0,
        offer_rate: 75.0,
        offer_percent: 50.0,
        discount_type: "PERCENTAGE",
        eligible_qty: 1,
        normal_qty: 0,
        remaining_allowance: 10,
        reason: "ok",
        message: "",
      },
    };

    const totalsResult = calcCartTotalsWithOffers(cart, offerPreviews);

    // Combo retains full rate 160.0 (undiscounted by offer)
    // Standalone pasta receives 50% discount: 100.0
    // Expected subtotal: 160.0 + 100.0 = 260.0
    expect(totalsResult.totals.sub_total).toBe(260.0);

    // Offer savings: 200 - 100 = 100.0 (only from Pasta, 0 from combo)
    expect(totalsResult.totalOfferSavings).toBe(100.0);

    // Line displays: combo line has hasOffer = false
    expect(totalsResult.lineDisplays[0].hasOffer).toBe(false);
    expect(totalsResult.lineDisplays[0].lineEffectiveTotal).toBe(160.0);

    // Pasta line has hasOffer = true
    expect(totalsResult.lineDisplays[1].hasOffer).toBe(true);
    expect(totalsResult.lineDisplays[1].lineEffectiveTotal).toBe(105.0); // 100 + 5% tax
  });

  it("Scenario 3: KOT payload sends dedicated combos array without duplicating components in items", () => {
    const store = usePosOrderStore.getState();

    // Add 2 Combos and 1 Normal Product
    store.addCombo(burgerMealBundle, 2);
    store.addItem({
      id: 301,
      product_name: "Ice Cream",
      price: 80.0,
      tax_pct: 5.0,
    });

    const cart = usePosOrderStore.getState().cart;
    const unsent = cart.filter((l) => !l.sentToKot);

    // Replicate buildKotItems and unsentCombos filtering from RestaurantCafePOS.tsx
    const unsentCombos = unsent
      .filter((l) => l.isComboParent && l.bundle_id != null)
      .map((l) => ({
        bundle_id: l.bundle_id as number,
        qty: l.qty,
      }));

    const kotItems = unsent
      .filter((l) => !l.isFeeLine && !l.isComboParent && !l.isComboComponent)
      .map((l) => ({
        product_id: l.product_id,
        product_name: l.product_name,
        qty: l.qty,
        rate: l.rate,
      }));

    // Combos sent through dedicated array with bundle_id and qty (no prices trusted)
    expect(unsentCombos).toEqual([{ bundle_id: 10, qty: 2 }]);

    // Normal items sent through items array without any combo components
    expect(kotItems).toEqual([
      {
        product_id: 301,
        product_name: "Ice Cream",
        qty: 1,
        rate: 80.0,
      },
    ]);

    // Total kotItems count is exactly 1 (no Burger or Coke duplicated)
    expect(kotItems.length).toBe(1);
  });

  it("Scenario 4: markCartSentToKot replaces combo parent with authoritative server components and preserves prices", () => {
    const store = usePosOrderStore.getState();

    store.addCombo(burgerMealBundle, 1);
    store.addItem({
      id: 301,
      product_name: "Ice Cream",
      price: 80.0,
      tax_pct: 5.0,
    });

    // Mock backend create_kot response
    const mockKotResponseItems = [
      {
        id: 501,
        product_id: 301,
        product_name: "Ice Cream",
        rate: 80.0,
        qty: 1,
        tax_pct: 5.0,
        discount_pct: 0,
        kitchen_id: 1,
      },
      // Server-expanded combo components
      {
        id: 502,
        product_id: 101,
        product_name: "Burger",
        rate: 120.0, // proportionally allocated rate
        qty: 1,
        tax_pct: 5.0,
        discount_pct: 0,
        kitchen_id: 2,
        bundle_id: 10,
        bundle_name: "Burger Meal Combo",
        bundle_instance_id: "bundle_10_abc12345",
      },
      {
        id: 503,
        product_id: 102,
        product_name: "Coke",
        rate: 40.0, // proportionally allocated rate (120 + 40 = 160)
        qty: 1,
        tax_pct: 5.0,
        discount_pct: 0,
        kitchen_id: 3,
        bundle_id: 10,
        bundle_name: "Burger Meal Combo",
        bundle_instance_id: "bundle_10_abc12345",
      },
    ];

    store.markCartSentToKot(101, "KOT-101", mockKotResponseItems);

    const updatedCart = usePosOrderStore.getState().cart;

    // Combo parent was removed and replaced by 2 server components + 1 normal item = 3 lines
    expect(updatedCart.length).toBe(3);
    expect(updatedCart.some((l) => l.isComboParent)).toBe(false);

    const burgerLine = updatedCart.find((l) => l.product_id === 101)!;
    const cokeLine = updatedCart.find((l) => l.product_id === 102)!;
    const iceCreamLine = updatedCart.find((l) => l.product_id === 301)!;

    expect(burgerLine.sentToKot).toBe(true);
    expect(burgerLine.kot_item_id).toBe(502);
    expect(burgerLine.rate).toBe(120.0);
    expect(burgerLine.bundle_id).toBe(10);
    expect(burgerLine.bundle_name).toBe("Burger Meal Combo");
    expect(burgerLine.bundle_instance_id).toBe("bundle_10_abc12345");
    expect(burgerLine.isComboComponent).toBe(true);

    expect(cokeLine.sentToKot).toBe(true);
    expect(cokeLine.kot_item_id).toBe(503);
    expect(cokeLine.rate).toBe(40.0);
    expect(cokeLine.bundle_id).toBe(10);
    expect(cokeLine.bundle_instance_id).toBe("bundle_10_abc12345");
    expect(cokeLine.isComboComponent).toBe(true);

    expect(iceCreamLine.sentToKot).toBe(true);
    expect(iceCreamLine.kot_item_id).toBe(501);
    expect(iceCreamLine.bundle_id).toBeUndefined();

    // Render in CartPanel
    render(
      <CartPanel
        cart={updatedCart}
        orderTypes={sampleOrderTypes}
        activeOrderType={sampleOrderTypes[0]}
        onOrderTypeChange={() => {}}
        onUpdateQty={() => {}}
        onRemoveLine={() => {}}
        discountAmount={0}
        onDiscountClick={() => {}}
        splitMode={false}
        onToggleSplit={() => {}}
        customerName="Walk-in Customer"
        onCustomerClick={() => {}}
        itemStatusById={{ 502: "in_progress", 503: "completed" }}
      />,
    );

    // Group header banner shows combo name, SENT, and group total (120 + 40 = 160)
    expect(screen.getByText("Burger Meal Combo")).toBeDefined();
    expect(screen.getByText("Total: ₹160.00")).toBeDefined();

    // Components rendered with arrow and live KDS status badges
    expect(screen.getAllByText("↳").length).toBe(2);
    expect(screen.getByText("COOKING")).toBeDefined(); // in_progress
    expect(screen.getByText("READY")).toBeDefined(); // completed
  });

  it("Scenario 5: resumeKot and resumeTableKots restore combo components and support multi-KOT rounds", () => {
    const store = usePosOrderStore.getState();

    // Mock Round 1 KOT (Combo 1)
    const mockKot1 = {
      id: 201,
      kot_no: "KOT-001",
      table_id: 5,
      table_name: "Table 5",
      order_type_id: 1,
      items: [
        {
          id: 601,
          product_id: 101,
          product_name: "Burger",
          qty: 1,
          billed_qty: 0,
          rate: 120.0,
          tax_pct: 5.0,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_rnd1",
        },
        {
          id: 602,
          product_id: 102,
          product_name: "Coke",
          qty: 1,
          billed_qty: 0,
          rate: 40.0,
          tax_pct: 5.0,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_rnd1",
        },
      ],
    };

    // Mock Round 2 KOT (Combo 2)
    const mockKot2 = {
      id: 202,
      kot_no: "KOT-002",
      table_id: 5,
      table_name: "Table 5",
      order_type_id: 1,
      items: [
        {
          id: 603,
          product_id: 103,
          product_name: "Pizza",
          qty: 1,
          billed_qty: 0,
          rate: 250.0,
          tax_pct: 5.0,
          bundle_id: 20,
          bundle_name: "Pizza Combo",
          bundle_instance_id: "bundle_20_rnd2",
        },
      ],
    };

    // Test single KOT resume
    store.resumeKot(mockKot1, sampleOrderTypes[0]);
    let cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(2);
    expect(cart[0].bundle_id).toBe(10);
    expect(cart[0].bundle_name).toBe("Burger Meal Combo");
    expect(cart[0].isComboComponent).toBe(true);
    expect(usePosOrderStore.getState().orderMeta.activeKotIds).toEqual([201]);

    // Test multi-round table KOT resume
    store.resumeTableKots([mockKot1, mockKot2], sampleOrderTypes[0]);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(3);
    expect(usePosOrderStore.getState().orderMeta.activeKotIds).toEqual([201, 202]);
    expect(usePosOrderStore.getState().orderMeta.activeKotNos).toEqual(["KOT-001", "KOT-002"]);

    // Verify settlement mapping from resumed multi-KOT rounds
    const kotItemsToBill = cart
      .filter((l) => l.kot_item_id != null)
      .map((l) => ({ id: l.kot_item_id as number, billed_qty: l.qty }));

    expect(kotItemsToBill).toEqual([
      { id: 601, billed_qty: 1 },
      { id: 602, billed_qty: 1 },
      { id: 603, billed_qty: 1 },
    ]);
  });

  it("Scenario 6: legacy items without bundle_instance_id do not infer combo identity", () => {
    const store = usePosOrderStore.getState();

    // Mock legacy KOT from before combo migration
    const legacyKot = {
      id: 301,
      kot_no: "LEGACY-KOT-001",
      table_id: 2,
      order_type_id: 1,
      items: [
        {
          id: 701,
          product_id: 101,
          product_name: "Legacy Burger",
          qty: 1,
          billed_qty: 0,
          rate: 150.0,
          tax_pct: 5.0,
          bundle_id: null,
          bundle_name: null,
          bundle_instance_id: null,
        },
      ],
    };

    store.resumeKot(legacyKot, sampleOrderTypes[0]);
    const cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(1);
    expect(cart[0].product_name).toBe("Legacy Burger");
    expect(cart[0].bundle_id).toBeUndefined();
    expect(cart[0].bundle_name).toBeUndefined();
    expect(cart[0].bundle_instance_id).toBeUndefined();
    expect(cart[0].isComboComponent).toBe(false);
    expect(cart[0].isComboParent).toBeUndefined();
  });

  it("Scenario 7: complete real-world combo billing flow across multiple KOT rounds to settlement", () => {
    const store = usePosOrderStore.getState();

    // ─── Step 1: Create initial order ───
    // 1. Combo A, quantity 2 (Burger Meal Combo @ 160.0 = 320.0)
    store.addCombo(burgerMealBundle, 2);
    // 2. Normal product (Coffee @ 50.0, 5% tax)
    store.addItem({
      id: 202,
      product_name: "Coffee",
      product_code: "COF-01",
      price: 50.0,
      tax_pct: 5.0,
    });
    // 3. Normal product with active offer (Pasta @ 200.0, 50% off -> 100.0, 5% tax)
    store.addItem({
      id: 201,
      product_name: "Pasta",
      product_code: "PST-01",
      price: 200.0,
      tax_pct: 5.0,
    });

    let cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(3);

    // Verify initial cart pricing with active offer
    const offerPreviews: Record<number, OfferPreview> = {
      201: {
        applies: true,
        campaign_id: 1,
        campaign_name: "Pasta 50% Off",
        campaign_item_id: 11,
        normal_rate: 200.0,
        offer_rate: 100.0,
        offer_percent: 50.0,
        discount_type: "PERCENTAGE",
        eligible_qty: 1,
        normal_qty: 0,
        remaining_allowance: 10,
        reason: "ok",
        message: "",
      },
    };

    const initialTotals = calcCartTotalsWithOffers(cart, offerPreviews);
    // 320 (2 Combos) + 50 (Coffee) + 100 (Pasta) = 470.0 subtotal
    expect(initialTotals.totals.sub_total).toBe(470.0);

    // ─── Step 2: Send First KOT (Round 1) ───
    const unsent1 = cart.filter((l) => !l.sentToKot);
    const unsentCombos1 = unsent1
      .filter((l) => l.isComboParent && l.bundle_id != null)
      .map((l) => ({ bundle_id: l.bundle_id as number, qty: l.qty }));
    const kotItems1 = unsent1
      .filter((l) => !l.isFeeLine && !l.isComboParent && !l.isComboComponent)
      .map((l) => ({ product_id: l.product_id, product_name: l.product_name, qty: l.qty, rate: l.rate }));

    // Verify KOT 1 payload
    expect(unsentCombos1).toEqual([{ bundle_id: 10, qty: 2 }]);
    expect(kotItems1.length).toBe(2);
    expect(kotItems1.map((i) => i.product_name)).toEqual(["Coffee", "Pasta"]);
    // Ensure combo components are NOT submitted in items
    expect(kotItems1.some((i) => i.product_name === "Burger" || i.product_name === "Coke")).toBe(false);

    // Backend creates KOT 1: expands 2 combos into 2 Burgers and 2 Cokes
    const mockKot1 = {
      id: 101,
      kot_no: "KOT-001",
      table_id: 4,
      table_name: "Table 4",
      order_type_id: 1,
      items: [
        {
          id: 801,
          product_id: 202,
          product_name: "Coffee",
          qty: 1,
          billed_qty: 0,
          rate: 50.0,
          tax_pct: 5.0,
          discount_pct: 0,
          kitchen_id: 1,
          bundle_id: null,
          bundle_name: null,
          bundle_instance_id: null,
        },
        {
          id: 802,
          product_id: 201,
          product_name: "Pasta",
          qty: 1,
          billed_qty: 0,
          rate: 100.0, // authoritative offer rate applied
          tax_pct: 5.0,
          discount_pct: 50.0,
          kitchen_id: 1,
          bundle_id: null,
          bundle_name: null,
          bundle_instance_id: null,
        },
        {
          id: 803,
          product_id: 101,
          product_name: "Burger",
          qty: 2,
          billed_qty: 0,
          rate: 120.0, // allocated combo rate
          tax_pct: 5.0,
          kitchen_id: 2,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_inst1",
        },
        {
          id: 804,
          product_id: 102,
          product_name: "Coke",
          qty: 2,
          billed_qty: 0,
          rate: 40.0, // allocated combo rate
          tax_pct: 5.0,
          kitchen_id: 3,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_inst1",
        },
      ],
    };

    store.markCartSentToKot(mockKot1.id, mockKot1.kot_no, mockKot1.items as any);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(4);
    expect(cart.every((l) => l.sentToKot)).toBe(true);

    // ─── Step 3: Resume the order ───
    store.resumeKot(mockKot1, sampleOrderTypes[0]);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(4);
    expect(usePosOrderStore.getState().orderMeta.activeKotIds).toEqual([101]);

    // ─── Step 4: Add Combo A again in a second KOT (quantity 1) ───
    store.addCombo(burgerMealBundle, 1);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(5);

    const unsent2 = cart.filter((l) => !l.sentToKot);
    expect(unsent2.length).toBe(1);
    expect(unsent2[0].isComboParent).toBe(true);
    expect(unsent2[0].qty).toBe(1);

    // ─── Step 5: Send the second KOT (Round 2) ───
    const unsentCombos2 = unsent2
      .filter((l) => l.isComboParent && l.bundle_id != null)
      .map((l) => ({ bundle_id: l.bundle_id as number, qty: l.qty }));
    const kotItems2 = unsent2
      .filter((l) => !l.isFeeLine && !l.isComboParent && !l.isComboComponent)
      .map((l) => ({ product_id: l.product_id, qty: l.qty }));

    expect(unsentCombos2).toEqual([{ bundle_id: 10, qty: 1 }]);
    expect(kotItems2).toEqual([]); // No standalone items in Round 2

    // Backend creates KOT 2: expands 1 combo into 1 Burger and 1 Coke with new bundle_instance_id
    const mockKot2 = {
      id: 102,
      kot_no: "KOT-002",
      table_id: 4,
      table_name: "Table 4",
      order_type_id: 1,
      items: [
        {
          id: 805,
          product_id: 101,
          product_name: "Burger",
          qty: 1,
          billed_qty: 0,
          rate: 120.0,
          tax_pct: 5.0,
          kitchen_id: 2,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_inst2",
        },
        {
          id: 806,
          product_id: 102,
          product_name: "Coke",
          qty: 1,
          billed_qty: 0,
          rate: 40.0,
          tax_pct: 5.0,
          kitchen_id: 3,
          bundle_id: 10,
          bundle_name: "Burger Meal Combo",
          bundle_instance_id: "bundle_10_inst2",
        },
      ],
    };

    store.markCartSentToKot(mockKot2.id, mockKot2.kot_no, mockKot2.items as any);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(6);
    expect(usePosOrderStore.getState().orderMeta.activeKotIds).toEqual([101, 102]);

    // ─── Step 6: Resume the combined order (Table 4) ───
    store.resumeTableKots([mockKot1, mockKot2], sampleOrderTypes[0]);
    cart = usePosOrderStore.getState().cart;
    expect(cart.length).toBe(6);
    expect(usePosOrderStore.getState().orderMeta.activeKotIds).toEqual([101, 102]);
    expect(usePosOrderStore.getState().orderMeta.activeKotNos).toEqual(["KOT-001", "KOT-002"]);

    // Verify combo components belong to their respective instances
    const inst1Items = cart.filter((l) => l.bundle_instance_id === "bundle_10_inst1");
    const inst2Items = cart.filter((l) => l.bundle_instance_id === "bundle_10_inst2");
    expect(inst1Items.length).toBe(2);
    expect(inst1Items.find((l) => l.product_id === 101)?.qty).toBe(2);
    expect(inst1Items.find((l) => l.product_id === 102)?.qty).toBe(2);

    expect(inst2Items.length).toBe(2);
    expect(inst2Items.find((l) => l.product_id === 101)?.qty).toBe(1);
    expect(inst2Items.find((l) => l.product_id === 102)?.qty).toBe(1);

    // ─── Step 7: Complete billing and settlement ───
    const kotItemsToBill = cart
      .filter((l) => l.kot_item_id != null)
      .map((l) => ({ id: l.kot_item_id as number, billed_qty: l.qty }));

    expect(kotItemsToBill).toEqual([
      { id: 801, billed_qty: 1 },
      { id: 802, billed_qty: 1 },
      { id: 803, billed_qty: 2 },
      { id: 804, billed_qty: 2 },
      { id: 805, billed_qty: 1 },
      { id: 806, billed_qty: 1 },
    ]);

    // Calculate final invoice totals across the 6 lines
    // Round 1 Combos: (120 * 2) + (40 * 2) = 320.0
    // Round 2 Combo: (120 * 1) + (40 * 1) = 160.0
    // Coffee: 50.0
    // Pasta (with offer): 100.0
    // Total Subtotal: 320 + 160 + 50 + 100 = 630.0
    const subtotal = cart.reduce((sum, l) => sum + l.rate * l.qty, 0);
    expect(subtotal).toBe(630.0);

    const taxAmount = cart.reduce((sum, l) => sum + (l.rate * l.qty * l.tax_pct) / 100, 0);
    expect(taxAmount).toBe(31.5); // 5% of 630.0 = 31.50

    const grandTotal = subtotal + taxAmount;
    expect(grandTotal).toBe(661.5); // 661.50

    // Verify invoice creation payload structure
    const invoicePayload = {
      customer_id: 1,
      status: "posted",
      payment_method: "CASH",
      source_type: "kot" as const,
      source_ids: usePosOrderStore.getState().orderMeta.activeKotIds,
      kot_items: kotItemsToBill,
      items: cart.map((l) => ({
        product_id: l.product_id,
        product_name: l.product_name,
        qty: l.qty,
        rate: l.rate,
        tax_pct: l.tax_pct,
      })),
    };

    expect(invoicePayload.source_ids).toEqual([101, 102]);
    expect(invoicePayload.kot_items.length).toBe(6);
    expect(invoicePayload.items.length).toBe(6);
  });
});

