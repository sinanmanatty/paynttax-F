import { beforeEach, describe, expect, it } from "vitest";
import { usePosOrderStore } from "./posOrderStore";

const line = (extra: Record<string, unknown> = {}) => ({
  line_key: "L1", product_id: 7, product_name: "Rice", qty: 1, rate: 40, unit: "Kilogram",
  sentToKot: false, batch_allocations: [], ...extra,
});

// UOM v3 S4: a cart line is priced per entered unit.
describe("POS cart sale unit", () => {
  beforeEach(() => usePosOrderStore.setState({ cart: [line()] } as any));

  it("prices a fixed pack from the base-unit rate when the unit has no price", () => {
    usePosOrderStore.getState().setSaleUnit("L1", 15, "Bag", "", undefined, 50);
    expect(usePosOrderStore.getState().cart[0]).toMatchObject({ sales_unit_id: 15, rate: 2000, base_unit_rate: 40 });
    usePosOrderStore.getState().setSaleUnit("L1", 12, "Kilogram", "", undefined, 1);
    expect(usePosOrderStore.getState().cart[0].rate).toBe(40);   // back to the base rate, not 2000
  });

  it("uses the unit's own price when it has one", () => {
    usePosOrderStore.getState().setSaleUnit("L1", 15, "Bag", "", 1900, 50);
    expect(usePosOrderStore.getState().cart[0].rate).toBe(1900);
  });

  it("waits for variable content before repricing", () => {
    usePosOrderStore.getState().setSaleUnit("L1", 16, "Sack", "", undefined, undefined);
    expect(usePosOrderStore.getState().cart[0].rate).toBe(40);
    usePosOrderStore.getState().setSaleUnit("L1", 16, "Sack", "48", undefined, 48);
    expect(usePosOrderStore.getState().cart[0].rate).toBe(1920);
  });

  it("never changes a line already sent to the kitchen", () => {
    usePosOrderStore.setState({ cart: [line({ sentToKot: true })] } as any);
    usePosOrderStore.getState().setSaleUnit("L1", 15, "Bag", "", undefined, 50);
    expect(usePosOrderStore.getState().cart[0].rate).toBe(40);
  });
});

// UOM v3 S7: price lists in the restaurant / KOT POS.
describe("POS cart price list", () => {
  it("prices an unsent base-unit line that still has its added price", () => {
    usePosOrderStore.setState({ cart: [line(), line({ line_key: "L2", product_id: 8 })] } as any);
    usePosOrderStore.getState().applyListPrice(7, 40, 35);
    const [first, second] = usePosOrderStore.getState().cart;
    expect(first).toMatchObject({ rate: 35, price_source: "price_list" });
    expect(second.rate).toBe(40);
  });

  it("keeps edited, batch, non-base-unit and sent lines", () => {
    usePosOrderStore.setState({ cart: [
      line({ line_key: "edited", rate: 38 }),
      line({ line_key: "batch", batch_allocations: [{ batch_id: 1, base_qty: "1" }] }),
      line({ line_key: "bag", sales_conversion_factor: 50 }),
      line({ line_key: "sent", sentToKot: true }),
    ] } as any);
    usePosOrderStore.getState().applyListPrice(7, 40, 35);
    expect(usePosOrderStore.getState().cart.map((l: any) => l.rate)).toEqual([38, 40, 40, 40]);
  });
});

